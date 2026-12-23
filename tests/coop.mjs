import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { startLanServer } from '../scripts/lan-server.mjs'

const { server, port } = await startLanServer(0)
const url = `http://127.0.0.1:${port}/?playtest`
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []

const ctxA = await browser.newContext({ viewport: { width: 1024, height: 640 } })
const ctxB = await browser.newContext({ viewport: { width: 1024, height: 640 } })
const hostPage = await ctxA.newPage()
const guestPage = await ctxB.newPage()

for (const [label, pg] of [
  ['host', hostPage],
  ['guest', guestPage],
]) {
  pg.on('pageerror', (e) => errors.push(`${label}: ${e.message}`))
  pg.on('console', (m) => {
    if (m.type() === 'error') errors.push(`${label}: ${m.text()}`)
  })
}

try {
  // Check /api/lan-info before host connects
  const infoBefore = await fetch(`http://127.0.0.1:${port}/api/lan-info`).then((r) => r.json())
  assert.equal(infoBefore.port, port)
  assert.equal(infoBefore.hostConnected, false)

  // Host opens with ?host=1 -> auto-starts and hosts as Mara
  await hostPage.goto(`${url}&host=1`)
  await hostPage.waitForFunction(() => !!window.salt?.game && window.salt.coop.listening === true, null, { timeout: 45000 })

  // Verify /api/lan-info reports live host and Co-op panel shows copyable browser join link
  const infoHost = await fetch(`http://127.0.0.1:${port}/api/lan-info`).then((r) => r.json())
  assert.equal(infoHost.hostConnected, true)
  const hasJoinLink = await hostPage.evaluate(() => (document.querySelector('.coop-urls code')?.textContent || '').includes('?join=1'))
  assert.equal(hasJoinLink, true, 'Host Co-op modal should display browser ?join=1 link')

  // Guest opens browser join link directly (?join=1) -> auto-joins Mara as Veit with zero clicks
  await guestPage.goto(`${url}&join=1`)
  await guestPage.waitForFunction(() => !!window.salt?.game, null, { timeout: 45000 })

  // Both report connected and Co-op modals auto-close into live gameplay
  await Promise.all([
    hostPage.waitForFunction(() => salt.game.coopConnected === true && salt.ui.mode === '', null, { timeout: 10000 }),
    guestPage.waitForFunction(() => salt.game.coopConnected === true && salt.ui.mode === '', null, { timeout: 10000 }),
  ])

  // Verify Guest HUD shows Veit's asymmetric Salt Seer spell bar
  await guestPage.waitForFunction(
    () => (document.querySelector('#spells')?.textContent || '').includes('Brine Seal'),
    null,
    { timeout: 10000 }
  )

  // Spatial Independence: Host steps outside into Hall -> Guest Veit stays in Hearth (NOT yanked!)
  await hostPage.keyboard.press('h')
  await guestPage.waitForFunction(() => salt.game.p.home === false, null, { timeout: 10000 })
  const veitStillHome = await guestPage.evaluate(() => salt.game.mentor.home === true)
  assert.equal(veitStillHome, true, 'Host leaving Home must NOT forcibly yank Veit out of Hearth')

  // Veit exercises own will and steps outside into Hall independently via H
  await guestPage.keyboard.press('h')
  await Promise.all([
    guestPage.waitForFunction(() => salt.game.mentor.home === false, null, { timeout: 10000 }),
    hostPage.waitForFunction(() => salt.game.mentor.home === false, null, { timeout: 10000 }),
  ])

  // Non-freezing co-op menus: Host opens Map while Guest moves Veit -> Host STILL receives live Veit movement!
  await hostPage.keyboard.press('m')
  const beforePos = await hostPage.evaluate(() => [salt.game.mentor.x, salt.game.mentor.z])
  await guestPage.keyboard.down('w')
  await guestPage.waitForTimeout(450)
  await guestPage.keyboard.up('w')
  await hostPage.waitForFunction(
    ([bx, bz]) => Math.hypot(salt.game.mentor.x - bx, salt.game.mentor.z - bz) > 0.3,
    beforePos,
    { timeout: 10000 }
  )
  await hostPage.keyboard.press('Escape')

  // Veit casts Sanctuary Ward (3 -> shields BOTH Veit & Mara) & Mending Tide (4 -> heals Mara!)
  await hostPage.evaluate(() => {
    salt.game.p.hp = 50
  })
  await guestPage.keyboard.press('3')
  await hostPage.waitForFunction(() => salt.game.mentor.ward > 0 && salt.game.cd.ward > 0, null, { timeout: 10000 })
  await guestPage.keyboard.press('4')
  await hostPage.waitForFunction(() => salt.game.p.hp > 50, null, { timeout: 10000 })

  // Co-op World Ping (N): Guest pings -> Host sees coopPing & #pingTag
  await guestPage.keyboard.press('n')
  await hostPage.waitForFunction(() => !!salt.game.coopPing && !document.getElementById('pingTag').hidden, null, { timeout: 10000 })

  // Harmonic Twin Eighth Chord: Surge 100 -> Host presses Z -> Guest sees Harmonic Banner -> Guest presses Z!
  await hostPage.evaluate(() => {
    salt.game.story.surge = 100
    salt.game.p.hp = 60
  })
  await hostPage.keyboard.press('z')
  await guestPage.waitForFunction(() => !document.getElementById('harmonicBanner').hidden, null, { timeout: 10000 })
  await guestPage.keyboard.press('z')
  await hostPage.waitForFunction(() => salt.game.coopHarmonic === null && salt.game.p.hp >= 80, null, { timeout: 10000 })

  // Guest summons Cinder to fly in Co-op!
  await guestPage.keyboard.press('v')
  await hostPage.waitForFunction(() => salt.game.mentor.flying === true, null, { timeout: 10000 })

  // Verify floating partner tag is visible on Host screen
  const tagVisible = await hostPage.evaluate(() => !document.getElementById('partnerTag').hidden)
  assert.equal(tagVisible, true, 'Partner world marker should be visible')

  // Test Co-op Downed -> Revive over live WebSocket!
  await guestPage.keyboard.press('v') // land
  await hostPage.evaluate(() => {
    salt.game.p.down = true
    salt.game.p.hp = 1
    salt.game.mentor.x = salt.game.p.x + 1.2
    salt.game.mentor.z = salt.game.p.z
  })
  await guestPage.waitForFunction(() => salt.game.p.down === true, null, { timeout: 10000 })
  await guestPage.evaluate(() => {
    salt.game.mentor.x = salt.game.p.x + 1.2
    salt.game.mentor.z = salt.game.p.z
  })
  await guestPage.keyboard.press('e')
  await hostPage.waitForFunction(() => salt.game.p.down === false && salt.game.p.hp >= 50, null, { timeout: 10000 })

  // Test Co-op Party Wipe -> Wake at last memory preserves active co-op session for BOTH players!
  await hostPage.evaluate(() => {
    salt.game.p.down = true
    salt.game.mentor.down = true
  })
  await Promise.all([
    hostPage.waitForFunction(() => salt.ui.mode === 'down', null, { timeout: 10000 }),
    guestPage.waitForFunction(() => salt.ui.mode === 'down', null, { timeout: 10000 }),
  ])
  await hostPage.locator('[data-do="continue"]').click()
  await Promise.all([
    hostPage.waitForFunction(() => salt.ui.mode === '' && salt.game.coopConnected === true && salt.game.p.hp > 0, null, { timeout: 10000 }),
    guestPage.waitForFunction(() => salt.ui.mode === '' && salt.game.coopConnected === true, null, { timeout: 10000 }),
  ])

  // Test Guest browser reload (F5) cleanly reconnects to live host!
  await guestPage.reload()
  await guestPage.waitForFunction(() => !!window.salt?.game && salt.game.coopConnected === true && salt.ui.mode === '', null, { timeout: 45000 })
  await hostPage.waitForFunction(() => salt.game.coopConnected === true, null, { timeout: 10000 })

  assert.deepEqual(errors, [])
  console.log(
    'PASS · 2-player LAN Co-op (independent rooms, non-freezing menus, Salt Seer kit, Sanctuary/Mending Tide, Ping, Harmonic Twin Chord, Cinder flight, downed/revive, wipe recovery, reload reconnect)'
  )
} finally {
  await browser.close()
  server.close()
}
