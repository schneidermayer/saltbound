#!/usr/bin/env node
// Zero-dependency LAN & Browser Co-op server: serves dist/ over HTTP,
// exposes /api/lan-info, and relays 2-player Mara (Host) <-> Veit (Guest)
// WebSocket messages on port 47820 (or PORT env).
import http from 'node:http'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'

const PORT = Number(process.env.PORT || 47820)
const DIST = path.resolve(process.cwd(), 'dist')
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
}

export function getLanIps() {
  const ips = []
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list || []) if (n.family === 'IPv4' && !n.internal && !ips.includes(n.address)) ips.push(n.address)
  }
  return ips
}

function sendFrame(sock, str) {
  if (!sock || sock.destroyed || sock.writableEnded || !sock.writable) return
  const payload = Buffer.from(str, 'utf8')
  const len = payload.length
  let header
  if (len < 126) {
    header = Buffer.from([0x81, len])
  } else if (len < 65536) {
    header = Buffer.alloc(4)
    header[0] = 0x81
    header[1] = 126
    header.writeUInt16BE(len, 2)
  } else {
    header = Buffer.alloc(10)
    header[0] = 0x81
    header[1] = 127
    header.writeBigUInt64BE(BigInt(len), 2)
  }
  sock.write(Buffer.concat([header, payload]))
}

const MAX_WS_BUF = 1024 * 1024

function attachWs(sock, onMessage, onClose) {
  let buf = Buffer.alloc(0)
  let fragChunks = null
  sock.on('data', (chunk) => {
    if (buf.length + chunk.length > MAX_WS_BUF) {
      sock.destroy()
      return
    }
    buf = Buffer.concat([buf, chunk])
    while (buf.length >= 2) {
      const b0 = buf[0]
      const b1 = buf[1]
      const fin = (b0 & 0x80) !== 0
      const opcode = b0 & 0x0f
      const masked = (b1 & 0x80) !== 0
      let len = b1 & 0x7f
      let off = 2
      if (len === 126) {
        if (buf.length < 4) return
        len = buf.readUInt16BE(2)
        off = 4
      } else if (len === 127) {
        if (buf.length < 10) return
        len = Number(buf.readBigUInt64BE(2))
        off = 10
      }
      if (len > MAX_WS_BUF) {
        sock.destroy()
        return
      }
      const need = off + (masked ? 4 : 0) + len
      if (buf.length < need) return
      let payload = buf.subarray(off + (masked ? 4 : 0), need)
      if (masked) {
        const mask = buf.subarray(off, off + 4)
        const out = Buffer.alloc(len)
        for (let i = 0; i < len; i++) out[i] = payload[i] ^ mask[i & 3]
        payload = out
      }
      buf = buf.subarray(need)
      if (opcode === 0x8) {
        sock.write(Buffer.from([0x88, 0x00]))
        sock.end()
        return
      }
      if (opcode === 0x9) {
        const pong = payload.subarray(0, 125)
        sock.write(Buffer.concat([Buffer.from([0x8a, pong.length]), pong]))
        continue
      }
      if (opcode === 0x1) {
        if (fin) {
          fragChunks = null
          onMessage(payload.toString('utf8'))
        } else {
          fragChunks = [payload]
        }
      } else if (opcode === 0x0 && fragChunks) {
        fragChunks.push(payload)
        if (fin) {
          const full = Buffer.concat(fragChunks)
          fragChunks = null
          onMessage(full.toString('utf8'))
        }
      }
    }
  })
  sock.on('close', onClose)
  sock.on('error', onClose)
}

export function attachCoopRelay(server, { matchAllUpgrades = false } = {}) {
  let hostSock = null
  let guestSock = null

  server.on('upgrade', (req, sock) => {
    const rawUrl = req.url || '/'
    if (!matchAllUpgrades && !rawUrl.startsWith('/ws')) return
    const key = req.headers['sec-websocket-key']
    if (!key) return sock.destroy()
    const accept = crypto
      .createHash('sha1')
      .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64')
    sock.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    )
    const q = new URL(rawUrl, 'http://localhost').searchParams
    const wantRole = q.get('role')
    const role = wantRole === 'host' || (!wantRole && !hostSock) ? 'host' : 'guest'
    if (role === 'host') {
      if (hostSock && !hostSock.destroyed) hostSock.end()
      hostSock = sock
      sendFrame(sock, JSON.stringify({ t: 'sys', role: 'host', connected: !!guestSock }))
      if (guestSock) sendFrame(guestSock, JSON.stringify({ t: 'sys', role: 'guest', connected: true }))
    } else {
      if (guestSock && !guestSock.destroyed) guestSock.end()
      guestSock = sock
      sendFrame(sock, JSON.stringify({ t: 'sys', role: 'guest', connected: !!hostSock }))
      if (hostSock) sendFrame(hostSock, JSON.stringify({ t: 'sys', role: 'host', connected: true }))
    }
    attachWs(
      sock,
      (msg) => {
        const peer = role === 'host' ? guestSock : hostSock
        if (peer && !peer.destroyed) sendFrame(peer, msg)
      },
      () => {
        if (role === 'host' && hostSock === sock) {
          hostSock = null
          if (guestSock) sendFrame(guestSock, JSON.stringify({ t: 'sys', role: 'guest', connected: false }))
        }
        if (role === 'guest' && guestSock === sock) {
          guestSock = null
          if (hostSock) sendFrame(hostSock, JSON.stringify({ t: 'sys', role: 'host', connected: false }))
        }
      }
    )
  })

  return {
    getState: () => ({ hostConnected: !!hostSock, guestConnected: !!guestSock }),
  }
}

export function startLanServer(port = PORT) {
  let relay
  const server = http.createServer((req, res) => {
    let clean
    try {
      clean = decodeURIComponent((req.url || '/').split('?')[0])
    } catch {
      res.writeHead(400)
      res.end('Bad request')
      return
    }
    if (clean === '/api/lan-info') {
      const addr = server.address()
      const state = relay ? relay.getState() : { hostConnected: false, guestConnected: false }
      const body = JSON.stringify({
        ips: getLanIps(),
        port: typeof addr === 'object' && addr ? addr.port : port,
        nativeHost: false,
        ...state,
      })
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Content-Length': Buffer.byteLength(body),
      })
      res.end(body)
      return
    }
    const rel = clean === '/' ? '/index.html' : clean
    const file = path.resolve(DIST, '.' + rel)
    if (
      (file !== DIST && !file.startsWith(DIST + path.sep)) ||
      !fs.existsSync(file) ||
      fs.statSync(file).isDirectory()
    ) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    const stat = fs.statSync(file)
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream'
    const pipeFile = (opts) => {
      const stream = fs.createReadStream(file, opts)
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500)
        res.end()
      })
      stream.pipe(res)
    }
    const range = req.headers.range
    if (range && range.startsWith('bytes=') && stat.size > 0) {
      const [s, e] = range.slice(6).split('-')
      let start, end
      if (s === '' && e) {
        const suffix = Math.max(0, Number(e) || 0)
        start = Math.max(0, stat.size - suffix)
        end = stat.size - 1
      } else {
        start = Number(s)
        end = e ? Math.min(stat.size - 1, Number(e)) : stat.size - 1
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= stat.size || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` })
        res.end()
        return
      }
      res.writeHead(206, {
        'Content-Type': type,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
      })
      pipeFile({ start, end })
      return
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes' })
    pipeFile()
  })

  relay = attachCoopRelay(server, { matchAllUpgrades: true })

  return new Promise((resolve) => {
    server.listen(port, '0.0.0.0', () => {
      const addr = server.address()
      resolve({ server, port: addr.port, ips: getLanIps() })
    })
  })
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('Missing dist/index.html — run `npm run build` or `npm run coop` first.')
    process.exit(1)
  }
  const shouldOpen = process.argv.includes('--open')
  startLanServer(PORT).then(({ port, ips }) => {
    const hostUrl = `http://127.0.0.1:${port}/?host=1`
    console.log('Saltbound Browser & LAN Co-op Server ready:')
    console.log(`  Host (Browser Mara):       ${hostUrl}`)
    if (ips.length) {
      for (const ip of ips) console.log(`  Co-player (Browser Veit):  http://${ip}:${port}/?join=1`)
    } else {
      console.log(`  Co-player (Local Veit):    http://127.0.0.1:${port}/?join=1`)
    }
    if (shouldOpen) {
      const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open'
      const args = process.platform === 'win32' ? ['/c', 'start', '', hostUrl] : [hostUrl]
      spawn(cmd, args, { detached: true, stdio: 'ignore' }).unref()
    }
  })
}
