import { defineConfig } from 'vite'
import { attachCoopRelay, getLanIps } from './scripts/lan-server.mjs'

function saltboundCoopPlugin() {
  return {
    name: 'saltbound-coop-relay',
    configureServer(server) {
      const relay = server.httpServer ? attachCoopRelay(server.httpServer, { matchAllUpgrades: false }) : null
      server.middlewares.use('/api/lan-info', (_req, res) => {
        const addr = server.httpServer?.address()
        const body = JSON.stringify({
          ips: getLanIps(),
          port: typeof addr === 'object' && addr ? addr.port : 5173,
          nativeHost: false,
          ...(relay ? relay.getState() : { hostConnected: false, guestConnected: false }),
        })
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        res.end(body)
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [saltboundCoopPlugin()],
  build: { target: 'safari17', chunkSizeWarningLimit: 1100, modulePreload: false },
})
