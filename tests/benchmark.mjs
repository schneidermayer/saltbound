import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
const web = process.env.WEBKIT
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = web
  ? await webkit.launch({ executablePath: web === '1' ? undefined : web })
  : await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
  p.on('pageerror', console.error)
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await p.goto(server.resolvedUrls.local[0] + '?benchmark')
  await p.waitForFunction(() => window.benchmarkResult, null, { timeout: 120000 })
  const result = await p.evaluate(() => window.benchmarkResult)
  await mkdir('.work', { recursive: true })
  const path = '.work/' + (web ? 'webkit' : 'chrome') + '.json'
  await writeFile(path, JSON.stringify(result, null, 2))
  console.log(result.renderer, result.resolution, path)
  console.table(result.routes)
} finally {
  await browser.close()
  await server.close()
}
