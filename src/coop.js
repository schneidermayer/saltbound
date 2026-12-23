// Unified LAN & Browser Co-op transport: uses native macOS Network.framework
// (HTTP + WebSocket + Bonjour) inside Saltbound.app, and standard WebSocket in browsers.
const native = () => (typeof window !== 'undefined' ? window.webkit?.messageHandlers?.salt : null)
const isHttp = () => typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')

class CoopClient {
  constructor() {
    this.role = 'solo' // 'solo' | 'host' | 'guest'
    this.connected = false
    this.listening = false
    this.ips = []
    this.port = 47820
    this.peers = []
    this.serverInfo = null
    this.statusText = 'Offline'
    this.ws = null
    this.pingMs = null
    this._pingTimer = null
    this._reconnectTimer = null
    this._reconnectTries = 0
    this._lastWsUrl = null
    this._lastWsRole = null
    this.listeners = new Map()
    this._lastStatusSig = ''
    this._lastInfoSig = ''
    this._fetchingInfo = null

    if (typeof window !== 'undefined') {
      window.saltLan = {
        onStatus: (raw) => {
          try {
            const s = typeof raw === 'string' ? JSON.parse(raw) : raw
            const nextRole = s.role || this.role
            const nextConn = !!s.connected
            const nextListen = !!s.listening
            const nextIps = Array.isArray(s.ips) ? s.ips : this.ips
            const nextPort = s.port || this.port
            const nextText =
              s.text || (nextConn ? 'Connected' : nextListen ? 'Waiting for Veit…' : 'Offline')
            const sig = JSON.stringify([nextRole, nextConn, nextListen, nextIps, nextPort, nextText])
            if (sig === this._lastStatusSig) return
            this._lastStatusSig = sig
            this.role = nextRole
            this.connected = nextConn
            this.listening = nextListen
            this.ips = nextIps
            this.port = nextPort
            this.statusText = nextText
            if (nextConn) this._startHeartbeat()
            else this._stopHeartbeat()
            this.emit('status', s)
          } catch {}
        },
        onPeers: (raw) => {
          try {
            this.peers = typeof raw === 'string' ? JSON.parse(raw) : raw
            this.emit('peers', this.peers)
          } catch {}
        },
        onMessage: (raw) => {
          try {
            const msg = typeof raw === 'string' ? JSON.parse(raw) : raw
            if (this._handleHeartbeat(msg)) return
            this.emit('message', msg)
          } catch {}
        },
      }
    }
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set())
    this.listeners.get(event).add(fn)
    return () => this.listeners.get(event)?.delete(fn)
  }

  emit(event, data) {
    for (const fn of this.listeners.get(event) || []) fn(data)
  }

  get isNative() {
    return !!native()
  }

  get joinUrls() {
    if (this.ips.length) return this.ips.map((ip) => `http://${ip}:${this.port}/?join=1`)
    if (!this.isNative && isHttp() && location.hostname && !['127.0.0.1', 'localhost'].includes(location.hostname)) {
      return [`${location.origin}/?join=1`]
    }
    return []
  }

  get primaryJoinUrl() {
    if (this.joinUrls.length) return this.joinUrls[0]
    if (!this.isNative && isHttp()) return `${location.origin}/?join=1`
    return `http://127.0.0.1:${this.port}/?join=1`
  }

  normalizeWsUrl(target, role) {
    const clean = String(target || '').trim()
    if (!clean) {
      if (isHttp()) {
        const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
        return `${proto}//${location.host}/ws?role=${role}`
      }
      return `ws://127.0.0.1:${this.port}/ws?role=${role}`
    }
    if (/^wss?:\/\//i.test(clean)) return clean
    if (/^https?:\/\//i.test(clean)) {
      try {
        const u = new URL(clean)
        const proto = u.protocol === 'https:' ? 'wss:' : 'ws:'
        return `${proto}//${u.host}/ws?role=${role}`
      } catch {}
    }
    const authority = clean.split(/[/?#]/)[0]
    const hostPort = authority.includes(':') ? authority : `${authority}:${this.port}`
    return `ws://${hostPort}/ws?role=${role}`
  }

  async fetchServerInfo() {
    if (this.isNative || !isHttp()) return null
    if (this._fetchingInfo) return this._fetchingInfo
    this._fetchingInfo = fetch('./api/lan-info', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (!info || typeof info !== 'object') return null
        if (Array.isArray(info.ips) && info.ips.length) this.ips = info.ips
        if (info.port) this.port = info.port
        this.serverInfo = info
        const sig = JSON.stringify([this.ips, this.port, !!info.hostConnected, !!info.guestConnected, !!info.nativeHost])
        if (sig !== this._lastInfoSig) {
          this._lastInfoSig = sig
          this.emit('info', info)
        }
        return info
      })
      .catch(() => null)
      .finally(() => {
        this._fetchingInfo = null
      })
    return this._fetchingInfo
  }

  openBrowser(url = null) {
    const target = url || this.primaryJoinUrl
    if (this.isNative) {
      native().postMessage({ type: 'openUrl', value: target })
    } else if (typeof window !== 'undefined') {
      window.open(target, '_blank', 'noopener')
    }
  }

  host(wsUrl = null) {
    this.disconnect()
    this.role = 'host'
    if (this.isNative && !wsUrl) {
      this.listening = true
      this.statusText = 'Starting LAN & browser host…'
      this._lastStatusSig = ''
      native().postMessage({ type: 'lanHost', value: String(this.port) })
      this.emit('status', { role: 'host', connected: false, listening: true, text: this.statusText })
      return
    }
    this.fetchServerInfo()
    this._openWs(this.normalizeWsUrl(wsUrl, 'host'), 'host')
  }

  browse() {
    if (this.isNative) native().postMessage({ type: 'lanBrowse', value: '' })
    else this.fetchServerInfo()
  }

  join(target) {
    this.disconnect()
    this.role = 'guest'
    const clean = String(target || '').trim()
    if (this.isNative && !/^wss?:\/\//i.test(clean)) {
      this.statusText = 'Connecting to ' + (clean || 'host') + '…'
      this._lastStatusSig = ''
      native().postMessage({ type: 'lanJoin', value: clean })
      this.emit('status', { role: 'guest', connected: false, text: this.statusText })
      return
    }
    this._openWs(this.normalizeWsUrl(clean, 'guest'), 'guest')
  }

  _handleHeartbeat(msg) {
    if (!msg) return false
    if (msg.t === 'ping') {
      this.send({ t: 'pong', ts: msg.ts })
      return true
    }
    if (msg.t === 'pong' && typeof msg.ts === 'number') {
      this.pingMs = Math.max(1, Math.round(performance.now() - msg.ts))
      return true
    }
    return false
  }

  _startHeartbeat() {
    this._stopHeartbeat()
    this._pingTimer = setInterval(() => {
      if (this.connected) this.send({ t: 'ping', ts: performance.now() })
    }, 2500)
  }

  _stopHeartbeat() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer)
      this._pingTimer = null
    }
    this.pingMs = null
  }

  _openWs(url, role, isRetry = false) {
    this._lastWsUrl = url
    this._lastWsRole = role
    if (!isRetry) this._reconnectTries = 0
    clearTimeout(this._reconnectTimer)
    this.statusText = isRetry
      ? 'Reconnecting…'
      : role === 'host'
        ? 'Connecting to browser relay…'
        : 'Joining as Veit…'
    this.emit('status', { role, connected: false, listening: role === 'host', text: this.statusText })
    try {
      const ws = new WebSocket(url)
      this.ws = ws
      ws.onopen = () => {
        this._reconnectTries = 0
        this.listening = role === 'host'
        this.statusText = role === 'host' ? 'Waiting for Veit to join…' : 'Connected — waiting for Mara…'
        this.emit('status', { role, connected: this.connected, listening: this.listening, text: this.statusText })
      }
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data)
          if (msg.t === 'sys') {
            this.connected = !!msg.connected
            if (this.connected) this._startHeartbeat()
            else this._stopHeartbeat()
            this.statusText = this.connected
              ? role === 'host'
                ? 'Veit connected!'
                : 'Connected to Mara!'
              : role === 'host'
                ? 'Waiting for Veit to join…'
                : 'Waiting for Mara…'
            this.emit('status', { role: this.role, connected: this.connected, listening: this.listening, text: this.statusText })
          } else if (!this._handleHeartbeat(msg)) {
            this.emit('message', msg)
          }
        } catch {}
      }
      ws.onerror = () => {
        this.statusText = 'Connection failed — check host link or run npm run coop'
        this.emit('status', { role: this.role, connected: false, text: this.statusText })
      }
      ws.onclose = () => {
        if (this.ws !== ws) return
        this.ws = null
        this._stopHeartbeat()
        this.connected = false
        this.listening = false
        if (this.role !== 'solo' && this._lastWsUrl && this._reconnectTries < 3) {
          this._reconnectTries++
          this.statusText = `Connection lost — retrying (${this._reconnectTries}/3)…`
          this.emit('status', { role: this.role, connected: false, listening: false, text: this.statusText })
          this._reconnectTimer = setTimeout(() => {
            if (this.role !== 'solo' && this._lastWsUrl) this._openWs(this._lastWsUrl, this._lastWsRole, true)
          }, 1500)
          return
        }
        this.statusText = 'Disconnected'
        this.emit('status', { role: this.role, connected: false, listening: false, text: this.statusText })
      }
    } catch (e) {
      this.statusText = 'Invalid address: ' + (e?.message || e)
      this.emit('status', { role, connected: false, text: this.statusText })
    }
  }

  send(obj) {
    if (!this.connected) return
    const raw = JSON.stringify(obj)
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(raw)
    } else if (this.isNative) {
      native().postMessage({ type: 'lanSend', value: raw })
    }
  }

  disconnect() {
    clearTimeout(this._reconnectTimer)
    this._stopHeartbeat()
    this._lastWsUrl = null
    this._lastWsRole = null
    this._reconnectTries = 0
    if (this.ws) {
      const old = this.ws
      this.ws = null
      try {
        old.close()
      } catch {}
    }
    if (this.isNative && (this.role !== 'solo' || this.listening || this.connected)) {
      native().postMessage({ type: 'lanStop', value: '' })
    }
    this.role = 'solo'
    this.connected = false
    this.listening = false
    this.statusText = 'Offline'
    this._lastStatusSig = ''
    this.emit('status', { role: 'solo', connected: false, listening: false, text: 'Offline' })
  }
}

export const coop = new CoopClient()
