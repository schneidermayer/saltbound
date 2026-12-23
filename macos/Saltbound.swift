import AppKit
import CryptoKit
import Network
import WebKit

enum GameAssets {
    static let root = Bundle.main.resourceURL!.appendingPathComponent("Game").standardizedFileURL
    static let types: [String: String] = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "json": "application/json",
        "png": "image/png", "webp": "image/webp", "jpg": "image/jpeg", "svg": "image/svg+xml",
        "mp3": "audio/mpeg", "mp4": "video/mp4", "glb": "model/gltf-binary",
        "woff2": "font/woff2", "bin": "application/octet-stream",
    ]

    enum LoadResult {
        case ok(type: String, data: Data, total: Int)
        case partial(type: String, slice: Data, start: Int, end: Int, total: Int)
        case rangeInvalid(total: Int)
        case notFound
    }

    static func load(path rawPath: String, rangeHeader: String?) -> LoadResult {
        let rel = rawPath.isEmpty || rawPath == "/" ? "/index.html" : rawPath
        let cleanRel = rel.hasPrefix("/") ? String(rel.dropFirst()) : rel
        let file = root.appendingPathComponent(cleanRel).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"),
              let type = types[file.pathExtension.lowercased()],
              let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            return .notFound
        }
        let total = data.count
        if total > 0, let rangeHeader, rangeHeader.hasPrefix("bytes=") {
            let parts = rangeHeader.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
            let start: Int
            let end: Int
            if parts.first?.isEmpty == true, parts.count > 1, let suffix = Int(parts[1]), suffix > 0 {
                start = max(0, total - suffix)
                end = total - 1
            } else {
                start = Int(parts.first ?? "") ?? -1
                let requestedEnd = parts.count > 1 && !parts[1].isEmpty ? (Int(parts[1]) ?? (total - 1)) : (total - 1)
                end = min(total - 1, requestedEnd)
            }
            if start < 0 || start >= total || start > end {
                return .rangeInvalid(total: total)
            }
            return .partial(type: type, slice: data.subdata(in: start..<(end + 1)), start: start, end: end, total: total)
        }
        return .ok(type: type, data: data, total: total)
    }
}

// The custom scheme serves only the resources inside this app. No server or network port.
final class Assets: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == "game" else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        switch GameAssets.load(path: url.path, rangeHeader: task.request.value(forHTTPHeaderField: "Range")) {
        case .notFound:
            task.didFailWithError(URLError(.fileDoesNotExist))
        case .rangeInvalid(let total):
            let headers = ["Content-Range": "bytes */\(total)"]
            task.didReceive(HTTPURLResponse(url: url, statusCode: 416, httpVersion: "HTTP/1.1", headerFields: headers)!)
            task.didFinish()
        case .partial(let type, let slice, let start, let end, let total):
            let headers = [
                "Content-Type": type,
                "Content-Length": String(slice.count),
                "Content-Range": "bytes \(start)-\(end)/\(total)",
                "Accept-Ranges": "bytes",
            ]
            task.didReceive(HTTPURLResponse(url: url, statusCode: 206, httpVersion: "HTTP/1.1", headerFields: headers)!)
            task.didReceive(slice)
            task.didFinish()
        case .ok(let type, let data, let total):
            let headers = ["Content-Type": type, "Content-Length": String(total), "Accept-Ranges": "bytes"]
            task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
            task.didReceive(data)
            task.didFinish()
        }
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

// WebKit gets first chance at input. Keep any leftover game keys from ringing
// the system bell at the end of the AppKit responder chain.
final class GameWindow: NSWindow {
    override func keyDown(with event: NSEvent) {
        if !event.modifierFlags.isDisjoint(with: [.command, .control, .option]) {
            super.keyDown(with: event)
        }
    }
}

// RFC 6455 WebSocket peer over a raw TCP NWConnection (confined to `queue`).
final class RawWebSocketPeer: @unchecked Sendable {
    let id = UUID()
    private let conn: NWConnection
    private let queue: DispatchQueue
    private let onText: @Sendable (String) -> Void
    private let onClose: @Sendable (UUID) -> Void
    private var buf = Data()
    private var frag = Data()
    private var inFrag = false
    private var closed = false
    private let maxBuf = 1024 * 1024

    init(conn: NWConnection, initial: Data, queue: DispatchQueue,
         onText: @escaping @Sendable (String) -> Void,
         onClose: @escaping @Sendable (UUID) -> Void) {
        self.conn = conn
        self.queue = queue
        self.buf = initial
        self.onText = onText
        self.onClose = onClose
    }

    func start() {
        queue.async { [self] in
            if !buf.isEmpty { parseFrames() }
            if !closed { receiveMore() }
        }
    }

    func sendText(_ text: String) {
        let frame = Self.encodeFrame(opcode: 0x81, payload: Data(text.utf8))
        queue.async { [self] in
            guard !closed else { return }
            conn.send(content: frame, completion: .idempotent)
        }
    }

    func close() {
        queue.async { [self] in finish() }
    }

    private func finish() {
        guard !closed else { return }
        closed = true
        conn.cancel()
        onClose(id)
    }

    private func receiveMore() {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, err in
            guard let self, !self.closed else { return }
            if let data, !data.isEmpty {
                if self.buf.count + data.count > self.maxBuf {
                    self.finish()
                    return
                }
                self.buf.append(data)
                self.parseFrames()
            }
            if isComplete || err != nil {
                self.finish()
            } else if !self.closed {
                self.receiveMore()
            }
        }
    }

    private func parseFrames() {
        while buf.count >= 2 && !closed {
            let b0 = buf[buf.startIndex]
            let b1 = buf[buf.startIndex + 1]
            let fin = (b0 & 0x80) != 0
            let opcode = b0 & 0x0f
            let masked = (b1 & 0x80) != 0
            var len = Int(b1 & 0x7f)
            var off = 2
            if len == 126 {
                if buf.count < 4 { return }
                len = (Int(buf[buf.startIndex + 2]) << 8) | Int(buf[buf.startIndex + 3])
                off = 4
            } else if len == 127 {
                if buf.count < 10 { return }
                var v: UInt64 = 0
                for i in 0..<8 { v = (v << 8) | UInt64(buf[buf.startIndex + 2 + i]) }
                if v > UInt64(maxBuf) { finish(); return }
                len = Int(v)
                off = 10
            }
            if len > maxBuf { finish(); return }
            let need = off + (masked ? 4 : 0) + len
            if buf.count < need { return }

            let payloadStart = buf.startIndex + off + (masked ? 4 : 0)
            var payload = Data(buf[payloadStart..<(payloadStart + len)])
            if masked {
                let m0 = buf[buf.startIndex + off]
                let m1 = buf[buf.startIndex + off + 1]
                let m2 = buf[buf.startIndex + off + 2]
                let m3 = buf[buf.startIndex + off + 3]
                let mask = [m0, m1, m2, m3]
                payload.withUnsafeMutableBytes { raw in
                    guard let ptr = raw.bindMemory(to: UInt8.self).baseAddress else { return }
                    for i in 0..<len { ptr[i] ^= mask[i & 3] }
                }
            }
            buf.removeSubrange(buf.startIndex..<(buf.startIndex + need))

            switch opcode {
            case 0x8: // Close
                conn.send(content: Data([0x88, 0x00]), completion: .contentProcessed { [weak self] _ in
                    self?.finish()
                })
                return
            case 0x9: // Ping
                let pong = Self.encodeFrame(opcode: 0x8a, payload: Data(payload.prefix(125)))
                conn.send(content: pong, completion: .idempotent)
            case 0x1: // Text
                if fin {
                    inFrag = false
                    frag.removeAll(keepingCapacity: true)
                    if let s = String(data: payload, encoding: .utf8) { onText(s) }
                } else {
                    inFrag = true
                    frag = payload
                }
            case 0x0 where inFrag: // Continuation
                if frag.count + payload.count > maxBuf { finish(); return }
                frag.append(payload)
                if fin {
                    inFrag = false
                    let full = frag
                    frag.removeAll(keepingCapacity: true)
                    if let s = String(data: full, encoding: .utf8) { onText(s) }
                }
            default:
                break
            }
        }
    }

    static func encodeFrame(opcode: UInt8, payload: Data) -> Data {
        let len = payload.count
        var out = Data()
        out.reserveCapacity(10 + len)
        out.append(opcode)
        if len < 126 {
            out.append(UInt8(len))
        } else if len < 65536 {
            out.append(126)
            out.append(UInt8((len >> 8) & 0xff))
            out.append(UInt8(len & 0xff))
        } else {
            out.append(127)
            let v = UInt64(len)
            for shift in stride(from: 56, through: 0, by: -8) {
                out.append(UInt8((v >> shift) & 0xff))
            }
        }
        out.append(payload)
        return out
    }
}

@MainActor
final class LanManager {
    private var listener: NWListener?
    private var browser: NWBrowser?
    private var guestConn: NWConnection?
    private var guestMsgBuf = Data()
    private var hostPeer: RawWebSocketPeer?
    private var discovered: [String: NWEndpoint] = [:]
    private let queue = DispatchQueue(label: "saltbound.lan")
    private var role = "solo"
    private var portNum: UInt16 = 47820
    var onStatus: ((String) -> Void)?
    var onPeers: ((String) -> Void)?
    var onMessage: ((String) -> Void)?

    private nonisolated static func localIPs() -> [String] {
        var primary: [String] = []
        var fallback: [String] = []
        let skipPrefixes = ["utun", "awdl", "llw", "bridge", "vmnet", "lo", "anpi", "ap", "gif", "stf", "pdp_ip"]
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifaddr) == 0, let first = ifaddr else { return [] }
        defer { freeifaddrs(ifaddr) }
        var ptr: UnsafeMutablePointer<ifaddrs>? = first
        while let cur = ptr {
            let flags = Int32(cur.pointee.ifa_flags)
            let up = (flags & (IFF_UP | IFF_RUNNING)) == (IFF_UP | IFF_RUNNING)
            let loopback = (flags & IFF_LOOPBACK) != 0
            let name = cur.pointee.ifa_name.map { String(cString: $0) } ?? ""
            let isVirtual = skipPrefixes.contains { name.hasPrefix($0) }
            if up, !loopback, !isVirtual, let addr = cur.pointee.ifa_addr, addr.pointee.sa_family == UInt8(AF_INET) {
                var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
                if getnameinfo(addr, socklen_t(addr.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 {
                    let bytes = host.prefix { $0 != 0 }.map { UInt8(bitPattern: $0) }
                    let ip = String(decoding: bytes, as: UTF8.self)
                    if !ip.hasPrefix("169.254.") {
                        if name.hasPrefix("en") {
                            if !primary.contains(ip) { primary.append(ip) }
                        } else if !fallback.contains(ip) {
                            fallback.append(ip)
                        }
                    }
                }
            }
            ptr = cur.pointee.ifa_next
        }
        return primary + fallback.filter { !primary.contains($0) }
    }

    private func emitStatus(connected: Bool, listening: Bool, text: String) {
        let obj: [String: Any] = [
            "role": role,
            "connected": connected,
            "listening": listening,
            "ips": Self.localIPs(),
            "port": Int(portNum),
            "text": text,
        ]
        if let data = try? JSONSerialization.data(withJSONObject: obj),
           let s = String(data: data, encoding: .utf8) {
            onStatus?(s)
        }
    }

    private func wsParameters() -> NWParameters {
        let params = NWParameters.tcp
        let ws = NWProtocolWebSocket.Options()
        ws.autoReplyPing = true
        params.defaultProtocolStack.applicationProtocols.insert(ws, at: 0)
        return params
    }

    func host(port: UInt16 = 47820) {
        stop()
        role = "host"
        portNum = port
        do {
            guard let nwPort = NWEndpoint.Port(rawValue: port) else { return }
            let params = NWParameters.tcp
            params.allowLocalEndpointReuse = true
            let l = try NWListener(using: params, on: nwPort)
            let name = Host.current().localizedName ?? "Saltbound Mac"
            l.service = NWListener.Service(name: name, type: "_saltbound._tcp")
            l.stateUpdateHandler = { [weak self] state in
                Task { @MainActor in
                    guard let self, self.listener === l else { return }
                    switch state {
                    case .ready:
                        self.emitStatus(connected: self.hostPeer != nil, listening: true,
                                        text: "Hosting LAN & Browser — waiting for Veit…")
                    case .failed(let err):
                        self.emitStatus(connected: false, listening: false, text: "Host failed: \(err.localizedDescription)")
                    default: break
                    }
                }
            }
            l.newConnectionHandler = { [weak self] incoming in
                guard let self else { incoming.cancel(); return }
                self.acceptIncoming(incoming, port: Int(port))
            }
            listener = l
            l.start(queue: queue)
            emitStatus(connected: false, listening: true, text: "Starting LAN & browser host…")
        } catch {
            emitStatus(connected: false, listening: false, text: "Host error: \(error.localizedDescription)")
        }
    }

    private nonisolated func acceptIncoming(_ conn: NWConnection, port: Int) {
        conn.start(queue: queue)
        readHttpHead(conn: conn, acc: Data(), port: port)
    }

    private nonisolated func readHttpHead(conn: NWConnection, acc: Data, port: Int) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] data, _, isComplete, err in
            guard let self else { conn.cancel(); return }
            var buf = acc
            if let data, !data.isEmpty { buf.append(data) }
            let sep = Data("\r\n\r\n".utf8)
            if let range = buf.range(of: sep) {
                let headData = buf[buf.startIndex..<range.lowerBound]
                let rest = Data(buf[range.upperBound..<buf.endIndex])
                self.handleHttpRequest(conn: conn, headData: headData, rest: rest, port: port)
                return
            }
            if buf.count > 16384 || isComplete || err != nil {
                conn.cancel()
                return
            }
            self.readHttpHead(conn: conn, acc: buf, port: port)
        }
    }

    private nonisolated func handleHttpRequest(conn: NWConnection, headData: Data, rest: Data, port: Int) {
        guard let headStr = String(data: headData, encoding: .utf8) else {
            conn.cancel()
            return
        }
        let lines = headStr.split(separator: "\r\n", omittingEmptySubsequences: false)
        guard let reqLine = lines.first else { conn.cancel(); return }
        let parts = reqLine.split(separator: " ", maxSplits: 2)
        guard parts.count >= 2 else { conn.cancel(); return }
        let method = String(parts[0]).uppercased()
        let rawTarget = String(parts[1])
        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            if let colon = line.firstIndex(of: ":") {
                let k = line[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
                let v = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
                headers[k] = v
            }
        }

        // RFC 6455 WebSocket upgrade (serves both Browser guests and Saltbound.app guests)
        if headers["upgrade"]?.lowercased() == "websocket", let wsKey = headers["sec-websocket-key"] {
            let digest = Insecure.SHA1.hash(data: Data((wsKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").utf8))
            let accept = Data(digest).base64EncodedString()
            Task { @MainActor [weak self] in
                guard let self, self.role == "host" else {
                    conn.cancel()
                    return
                }
                if let oldPeer = self.hostPeer {
                    self.hostPeer = nil
                    oldPeer.close()
                }
                let handshake =
                    "HTTP/1.1 101 Switching Protocols\r\n" +
                    "Upgrade: websocket\r\n" +
                    "Connection: Upgrade\r\n" +
                    "Sec-WebSocket-Accept: \(accept)\r\n\r\n"
                let peer = RawWebSocketPeer(
                    conn: conn,
                    initial: rest,
                    queue: self.queue,
                    onText: { [weak self] str in
                        Task { @MainActor in self?.onMessage?(str) }
                    },
                    onClose: { [weak self] closedId in
                        Task { @MainActor in
                            guard let self, self.hostPeer?.id == closedId else { return }
                            self.hostPeer = nil
                            if self.role == "host" {
                                self.emitStatus(connected: false, listening: self.listener != nil,
                                                text: "Veit disconnected — waiting for Veit…")
                            }
                        }
                    }
                )
                self.hostPeer = peer
                conn.send(content: Data(handshake.utf8), completion: .contentProcessed { [weak self] err in
                    if err != nil {
                        peer.close()
                        return
                    }
                    // Notify browser guests immediately that Mara is live on this host.
                    peer.sendText("{\"t\":\"sys\",\"role\":\"guest\",\"connected\":true}")
                    peer.start()
                    Task { @MainActor in
                        guard let self, self.hostPeer === peer else { return }
                        self.emitStatus(connected: true, listening: true, text: "Veit connected!")
                    }
                })
            }
            return
        }

        guard method == "GET" || method == "HEAD" else {
            sendSimpleHttp(conn: conn, status: "405 Method Not Allowed", body: "Method not allowed.")
            return
        }

        let pathOnly = rawTarget.split(separator: "?", maxSplits: 1).first.map(String.init) ?? "/"
        guard let decoded = pathOnly.removingPercentEncoding else {
            sendSimpleHttp(conn: conn, status: "400 Bad Request", body: "Bad request.")
            return
        }

        if decoded == "/api/lan-info" {
            Task { @MainActor in
                let info: [String: Any] = [
                    "ips": Self.localIPs(),
                    "port": port,
                    "nativeHost": true,
                    "hostConnected": self.role == "host",
                    "guestConnected": self.hostPeer != nil,
                ]
                let body = (try? JSONSerialization.data(withJSONObject: info)) ?? Data("{}".utf8)
                let head =
                    "HTTP/1.1 200 OK\r\n" +
                    "Content-Type: application/json\r\n" +
                    "Cache-Control: no-store\r\n" +
                    "Content-Length: \(body.count)\r\n" +
                    "Connection: close\r\n\r\n"
                self.sendHttpResponse(conn: conn, head: Data(head.utf8), body: method == "HEAD" ? Data() : body)
            }
            return
        }

        switch GameAssets.load(path: decoded, rangeHeader: headers["range"]) {
        case .notFound:
            sendSimpleHttp(conn: conn, status: "404 Not Found", body: "Not found.")
        case .rangeInvalid(let total):
            let head =
                "HTTP/1.1 416 Range Not Satisfiable\r\n" +
                "Content-Range: bytes */\(total)\r\n" +
                "Content-Length: 0\r\n" +
                "Connection: close\r\n\r\n"
            sendHttpResponse(conn: conn, head: Data(head.utf8), body: Data())
        case .partial(let type, let slice, let start, let end, let total):
            let head =
                "HTTP/1.1 206 Partial Content\r\n" +
                "Content-Type: \(type)\r\n" +
                "Content-Length: \(slice.count)\r\n" +
                "Content-Range: bytes \(start)-\(end)/\(total)\r\n" +
                "Accept-Ranges: bytes\r\n" +
                "Connection: close\r\n\r\n"
            sendHttpResponse(conn: conn, head: Data(head.utf8), body: method == "HEAD" ? Data() : slice)
        case .ok(let type, let data, let total):
            let cache = decoded.hasPrefix("/assets/") ? "public, max-age=3600" : "no-cache"
            let head =
                "HTTP/1.1 200 OK\r\n" +
                "Content-Type: \(type)\r\n" +
                "Content-Length: \(total)\r\n" +
                "Accept-Ranges: bytes\r\n" +
                "Cache-Control: \(cache)\r\n" +
                "Connection: close\r\n\r\n"
            sendHttpResponse(conn: conn, head: Data(head.utf8), body: method == "HEAD" ? Data() : data)
        }
    }

    private nonisolated func sendSimpleHttp(conn: NWConnection, status: String, body: String) {
        let bodyData = Data(body.utf8)
        let head =
            "HTTP/1.1 \(status)\r\n" +
            "Content-Type: text/plain; charset=utf-8\r\n" +
            "Content-Length: \(bodyData.count)\r\n" +
            "Connection: close\r\n\r\n"
        sendHttpResponse(conn: conn, head: Data(head.utf8), body: bodyData)
    }

    private nonisolated func sendHttpResponse(conn: NWConnection, head: Data, body: Data) {
        conn.send(content: head, isComplete: body.isEmpty, completion: .contentProcessed { [weak self] err in
            if err != nil || body.isEmpty {
                conn.cancel()
                return
            }
            self?.sendChunks(conn: conn, data: body, offset: 0)
        })
    }

    private nonisolated func sendChunks(conn: NWConnection, data: Data, offset: Int) {
        let chunkSize = 262_144
        let end = min(offset + chunkSize, data.count)
        let slice = data.subdata(in: offset..<end)
        let isLast = end >= data.count
        conn.send(content: slice, isComplete: isLast, completion: .contentProcessed { [weak self] err in
            if err != nil || isLast {
                conn.cancel()
                return
            }
            self?.sendChunks(conn: conn, data: data, offset: end)
        })
    }

    func browse() {
        browser?.cancel()
        discovered.removeAll()
        let b = NWBrowser(for: .bonjour(type: "_saltbound._tcp", domain: nil), using: .tcp)
        b.browseResultsChangedHandler = { [weak self] results, _ in
            var map: [String: NWEndpoint] = [:]
            var names: [String] = []
            for r in results {
                if case .service(let name, _, _, _) = r.endpoint {
                    map[name] = r.endpoint
                    names.append(name)
                }
            }
            let sorted = names.sorted()
            Task { @MainActor in
                guard let self else { return }
                self.discovered = map
                if let data = try? JSONSerialization.data(withJSONObject: sorted),
                   let s = String(data: data, encoding: .utf8) {
                    self.onPeers?(s)
                }
            }
        }
        browser = b
        b.start(queue: queue)
        let isConn = role == "host" ? hostPeer != nil : guestConn?.state == .ready
        emitStatus(
            connected: isConn,
            listening: listener != nil,
            text: role == "solo" ? "Offline" : (isConn ? "Connected" : (role == "guest" ? "Waiting for Mara…" : "Waiting for Veit…"))
        )
    }

    func join(target: String) {
        stop()
        role = "guest"
        let trimmed = target.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            emitStatus(connected: false, listening: false, text: "Enter a host IP, browser URL, or choose a nearby Mac.")
            return
        }
        let endpoint: NWEndpoint
        if let bonjour = discovered[trimmed] {
            endpoint = bonjour
        } else {
            var cleaned = trimmed
            for prefix in ["http://", "https://", "ws://", "wss://"] {
                if cleaned.lowercased().hasPrefix(prefix) {
                    cleaned = String(cleaned.dropFirst(prefix.count))
                    break
                }
            }
            if let slash = cleaned.firstIndex(of: "/") { cleaned = String(cleaned[..<slash]) }
            if let query = cleaned.firstIndex(of: "?") { cleaned = String(cleaned[..<query]) }
            let parts = cleaned.split(separator: ":")
            let hostStr = String(parts.first ?? "")
            let portVal = parts.count > 1 ? (UInt16(parts[1]) ?? 47820) : 47820
            guard !hostStr.isEmpty, portVal > 0, let nwPort = NWEndpoint.Port(rawValue: portVal) else {
                emitStatus(connected: false, listening: false, text: "Invalid host address or port.")
                return
            }
            if let wsURL = URL(string: "ws://\(hostStr):\(portVal)/ws?role=guest") {
                endpoint = NWEndpoint.url(wsURL)
            } else {
                endpoint = NWEndpoint.hostPort(host: NWEndpoint.Host(hostStr), port: nwPort)
            }
        }
        let c = NWConnection(to: endpoint, using: wsParameters())
        emitStatus(connected: false, listening: false, text: "Connecting to \(trimmed)…")
        attachGuest(c)
    }

    private func attachGuest(_ c: NWConnection) {
        guestConn?.cancel()
        guestMsgBuf.removeAll(keepingCapacity: true)
        guestConn = c
        c.stateUpdateHandler = { [weak self] state in
            Task { @MainActor in
                guard let self, self.guestConn === c else { return }
                switch state {
                case .ready:
                    self.emitStatus(connected: true, listening: false, text: "Connected to Mara!")
                    self.receiveGuestLoop(c)
                case .failed(let err):
                    self.guestConn = nil
                    self.emitStatus(connected: false, listening: false, text: "Connection lost: \(err.localizedDescription)")
                case .cancelled:
                    self.guestConn = nil
                    self.emitStatus(connected: false, listening: false, text: "Disconnected")
                default: break
                }
            }
        }
        c.start(queue: queue)
    }

    private func receiveGuestLoop(_ c: NWConnection) {
        c.receiveMessage { [weak self] data, context, isComplete, err in
            if let wsMeta = context?.protocolMetadata(definition: NWProtocolWebSocket.definition) as? NWProtocolWebSocket.Metadata,
               wsMeta.opcode == .close {
                Task { @MainActor in
                    guard let self, self.guestConn === c else { return }
                    c.cancel()
                }
                return
            }
            Task { @MainActor in
                guard let self, self.guestConn === c else { return }
                if let data, !data.isEmpty {
                    if self.guestMsgBuf.count + data.count > 1024 * 1024 {
                        self.guestMsgBuf.removeAll(keepingCapacity: true)
                        c.cancel()
                        return
                    }
                    self.guestMsgBuf.append(data)
                }
                if isComplete && !self.guestMsgBuf.isEmpty {
                    let full = self.guestMsgBuf
                    self.guestMsgBuf.removeAll(keepingCapacity: true)
                    if let str = String(data: full, encoding: .utf8) {
                        self.onMessage?(str)
                    }
                }
                if err == nil {
                    self.receiveGuestLoop(c)
                } else {
                    c.cancel()
                }
            }
        }
    }

    func send(_ text: String) {
        if role == "host" {
            hostPeer?.sendText(text)
            return
        }
        guard let c = guestConn, let data = text.data(using: .utf8) else { return }
        let meta = NWProtocolWebSocket.Metadata(opcode: .text)
        let ctx = NWConnection.ContentContext(identifier: "text", metadata: [meta])
        c.send(content: data, contentContext: ctx, isComplete: true, completion: .idempotent)
    }

    func stop() {
        guestConn?.cancel()
        guestConn = nil
        guestMsgBuf.removeAll(keepingCapacity: true)
        hostPeer?.close()
        hostPeer = nil
        listener?.cancel()
        listener = nil
        browser?.cancel()
        browser = nil
        role = "solo"
    }
}

@MainActor
final class GameApp: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    private var window: NSWindow!
    private var view: WKWebView!
    private let lan = LanManager()
    private let bench = CommandLine.arguments.contains("--benchmark")
    private let check = CommandLine.arguments.contains("--smoke")
    private lazy var folder: URL = check ? FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) :
        FileManager.default.urls(for:.applicationSupportDirectory, in:.userDomainMask)[0].appendingPathComponent("Saltbound")
    private var reloading = false
    private var memory: URL { folder.appendingPathComponent("Memory.json") }

    private func jsString(_ s: String) -> String {
        s.replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "'", with: "\\'")
            .replacingOccurrences(of: "\n", with: "\\n")
            .replacingOccurrences(of: "\r", with: "\\r")
            .replacingOccurrences(of: "\u{2028}", with: "\\u2028")
            .replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Assets(), forURLScheme:"salt")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name:"salt")
        if check { config.websiteDataStore = .nonPersistent() }
        if bench || check { config.preferences.inactiveSchedulingPolicy = .none }
        installScripts(config.userContentController)
        let size = NSRect(x:0,y:0,width:1280,height:800)
        window = GameWindow(contentRect:size,styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        window.title = bench ? "Saltbound • Benchmark" : "Saltbound • The Eighth Bell"
        window.contentMinSize = NSSize(width:930,height:590)
        window.collectionBehavior = [.fullScreenPrimary]
        window.center()
        if bench || check { window.level = .floating }
        view = WKWebView(frame:size,configuration:config)
        view.navigationDelegate = self
        view.allowsBackForwardNavigationGestures = false
        window.contentView = view
        lan.onStatus = { [weak self] json in
            guard let self else { return }
            self.view.evaluateJavaScript("window.saltLan?.onStatus('\(self.jsString(json))')")
        }
        lan.onPeers = { [weak self] json in
            guard let self else { return }
            self.view.evaluateJavaScript("window.saltLan?.onPeers('\(self.jsString(json))')")
        }
        lan.onMessage = { [weak self] json in
            guard let self else { return }
            self.view.evaluateJavaScript("window.saltLan?.onMessage('\(self.jsString(json))')")
        }
        let bar = NSMenu(), appItem = NSMenuItem(), menu = NSMenu()
        bar.addItem(appItem)
        appItem.submenu = menu
        menu.addItem(withTitle:"About Saltbound",action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        menu.addItem(.separator())
        let fullscreen = menu.addItem(withTitle:"Toggle Full Screen",action:#selector(NSWindow.toggleFullScreen(_:)),keyEquivalent:"f")
        fullscreen.target = window
        fullscreen.keyEquivalentModifierMask = [.control,.command]
        menu.addItem(withTitle:"Minimize",action:#selector(NSWindow.miniaturize(_:)),keyEquivalent:"m")
        menu.addItem(withTitle:"Hide Saltbound",action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        menu.addItem(withTitle: version.isEmpty ? "Quit Saltbound" : "Quit Saltbound \(version)", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        if check && !version.contains("-") { fail("Expected git version <tag>-<commits>, got '\(version)'") }
        let editItem = NSMenuItem(), editMenu = NSMenu(title:"Edit")
        editItem.submenu = editMenu
        editMenu.addItem(withTitle:"Cut",action:#selector(NSText.cut(_:)),keyEquivalent:"x")
        editMenu.addItem(withTitle:"Copy",action:#selector(NSText.copy(_:)),keyEquivalent:"c")
        editMenu.addItem(withTitle:"Paste",action:#selector(NSText.paste(_:)),keyEquivalent:"v")
        editMenu.addItem(withTitle:"Select All",action:#selector(NSResponder.selectAll(_:)),keyEquivalent:"a")
        bar.addItem(editItem)
        NSApp.mainMenu = bar
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(view)
        NSApp.activate(ignoringOtherApps:true)
        if bench || check { window.orderFrontRegardless() }
        view.load(URLRequest(url:URL(string:"salt://game/index.html" + (bench ? "?benchmark" : ""))!))
        if bench || check {
            DispatchQueue.main.asyncAfter(deadline:.now()+90) { self.fail("Timed out while running game") }
        } else {
            DispatchQueue.main.async {
                if !self.window.styleMask.contains(.fullScreen) { self.window.toggleFullScreen(nil) }
            }
        }
    }
    private func installScripts(_ controller:WKUserContentController) {
        controller.removeAllUserScripts()
        if bench {
            controller.addUserScript(WKUserScript(source:"window.saltBenchmark=true",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        } else if let data = try? Data(contentsOf: memory), (try? JSONSerialization.jsonObject(with:data)) != nil {
            let code = "window.saltSave = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('\(data.base64EncodedString())'),c=>c.charCodeAt(0))))"
            controller.addUserScript(WKUserScript(source:code,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        }
        let errors = "window.addEventListener('error',e=>{if(e.target.src)webkit.messageHandlers.salt.postMessage({type:'error',value:'Failed to load '+e.target.src})},true)"
        controller.addUserScript(WKUserScript(source:errors,injectionTime:.atDocumentStart,forMainFrameOnly:true))
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { lan.stop() }
    func webView(_ webView:WKWebView, decidePolicyFor navigationAction:WKNavigationAction, decisionHandler:@escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        let allowed = navigationAction.request.url?.scheme == "salt" && navigationAction.request.url?.host == "game"
        decisionHandler(allowed ? .allow : .cancel)
    }
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){fail(error.localizedDescription)}
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView){fail("The graphics process stopped. Reopen Saltbound to resume.")}
    private func fail(_ message:String){
        if check { try? FileManager.default.removeItem(at:folder) }
        FileHandle.standardError.write(Data((message+"\n").utf8))
        if bench || check { exit(1) }
        let alert = NSAlert()
        alert.messageText = "Saltbound"
        alert.informativeText = message
        alert.runModal()
    }
    private func testOpening() {
        // Exercise the same native window and web view as a physical keypress.
        let script = """
        document.querySelector('[data-do=new]').click()
        window.addEventListener('keydown', event => {
            const quest = document.querySelector('[data-do="talk:quest"]')
            if (event.code !== 'KeyG' || !event.defaultPrevented || !quest) {
                throw new Error('Smoke check failed: code=' + event.code + ' prev=' + event.defaultPrevented + ' quest=' + !!quest + ' mode=' + document.querySelector('#menu').innerHTML.slice(0,80))
            }
            quest.click()
            webkit.messageHandlers.salt.postMessage({type:'openingPlayed',value:'G'})
        }, {once:true})
        """
        view.evaluateJavaScript(script) { _,err in
            if let err { self.fail(err.localizedDescription); return }
            for type in [NSEvent.EventType.keyDown, .keyUp] {
                guard let event = NSEvent.keyEvent(with:type, location:.zero, modifierFlags:[],
                    timestamp:ProcessInfo.processInfo.systemUptime, windowNumber:self.window.windowNumber,
                    context:nil, characters:"g", charactersIgnoringModifiers:"g", isARepeat:false, keyCode:5)
                else { self.fail("Could not build keyboard event"); return }
                self.window.sendEvent(event)
            }
        }
    }
    func userContentController(_ handler:WKUserContentController,didReceive message:WKScriptMessage){
        guard let body = message.body as? [String:String], let value = body["value"] else { return }
        switch body["type"] {
        case "fullscreen": window.toggleFullScreen(nil)
        case "lanHost": lan.host(port: UInt16(value) ?? 47820)
        case "lanBrowse": lan.browse()
        case "lanJoin": lan.join(target: value)
        case "lanSend": lan.send(value)
        case "lanStop": lan.stop()
        case "openUrl":
            if let url = URL(string: value), let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" {
                NSWorkspace.shared.open(url)
            }
        case "save" where !bench:
            do {
                try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
                try Data(value.utf8).write(to:memory,options:.atomic)
                installScripts(view.configuration.userContentController)
            } catch { fail("Could not save your game. " + error.localizedDescription) }
        case "error": fail(value)
        case "ready" where bench, "progress" where bench:
            FileHandle.standardError.write(Data((value+"\n").utf8))
        case "ready" where check:
            if reloading {
                view.evaluateJavaScript("document.querySelector('[data-do=continue]').click(); document.querySelector('#chapter').textContent") { text,err in
                    guard let name=text as? String, name == "The hollow coin" else { self.fail(err?.localizedDescription ?? "Save not restored"); return }
                    try? FileManager.default.removeItem(at:self.memory)
                    try? FileManager.default.removeItem(at:self.folder)
                    print("Consumed native G, played the opening, wrote an isolated save and resumed chapter two.")
                    NSApp.terminate(nil)
                }
            } else {
                testOpening()
            }
        case "openingPlayed" where check:
            DispatchQueue.main.asyncAfter(deadline:.now()+1) {
                self.reloading = true
                self.installScripts(self.view.configuration.userContentController)
                self.view.reload()
            }
        case "result" where bench:
            print(value)
            NSApp.terminate(nil)
        default: break
        }
    }
}
let app = NSApplication.shared
let delegate = GameApp()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
