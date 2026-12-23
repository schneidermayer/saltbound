import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = server.resolvedUrls.local[0] + '?playtest'
const browser = process.env.WEBKIT
  ? await webkit.launch({ executablePath: process.env.WEBKIT === '1' ? undefined : process.env.WEBKIT })
  : await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
p.setDefaultTimeout(20000)
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text())
  }
})
const press = (k) => p.keyboard.press(k)
const click = (a) =>
  p
    .locator('[data-do="' + a + '"]:visible')
    .first()
    .click()
const until = (fn, timeout = 20000) => p.waitForFunction(fn, null, { timeout })
const shot = async (n) => {
  await p.waitForTimeout(170)
  await p.screenshot({ path: '.work/play/' + n + '.png' })
}
const step = async (n) => {
  const state = await p.evaluate(() => [salt.game.active, salt.ui.mode, Math.round(salt.game.p.hp)])
  console.log('Chapter', ...state)
  assert.equal(state[0], n)
}
const skip = async () => {
  if (await p.evaluate(() => salt.ui.mode === 'dialog')) await press('Escape')
}
const fly = async (land = true, photo = false) => {
  if (!(await p.evaluate(() => salt.game.p.flying))) await press('v')
  await until(() => salt.game.p.flying)
  await press('t')
  if (photo) {
    await p.waitForTimeout(2000)
    await shot('flight')
  }
  await until(() => !salt.game.flyTo, 45000)
  if (land) {
    await press('v')
    await until(() => !salt.game.p.flying)
  }
}
const guards = async () => {
  await p.keyboard.down('f')
  await until(() => !salt.game.enemies.some((f) => f.life && f.gate === salt.game.active))
  await p.keyboard.up('f')
  await press('e')
}
try {
  await mkdir('.work/play', { recursive: true })
  await p.goto(url)
  await until(() => window.salt)
  await shot('title')
  await click('new')
  await p.waitForTimeout(3100)
  await shot('home')
  await press('g')
  await press('e')
  await shot('story')
  for (let i = 0; i < 5; i++) await press('Enter')
  await step(1)
  await press('h')
  await shot('hall')
  await p.keyboard.down('w')
  await until(() => salt.game.p.x < -14)
  await p.keyboard.up('w')
  await press('r')
  await step(2)
  await skip()
  await press('e')
  await press('i')
  await click('wear:cloak')
  await shot('gear')
  await press('Escape')
  await fly(true, true)
  await shot('mint')
  await guards()
  await step(3)
  await skip()
  await press('i')
  await click('wear:axe')
  await press('Escape')
  await fly(false)
  await p.keyboard.down('f')
  await shot('seals')
  await until(() => salt.game.active === 4)
  await p.keyboard.up('f')
  await fly()
  await press('e')
  await step(5)
  await skip()
  await fly()
  await shot('bridge')
  await guards()
  await step(6)
  await skip()
  await fly()
  await shot('golden')
  await press('r')
  await step(7)
  await skip()
  await press('g')
  await press('e')
  await step(8)
  await skip()
  await press('m')
  await shot('map')
  await press('Escape')
  await press('j')
  await shot('journal')
  await press('Escape')
  await p.reload()
  await click('continue')
  await step(8)
  await fly()
  await until(() => salt.ui.mode === 'dialog')
  await skip()
  await press('3')
  await p.keyboard.down('f')
  await until(() => salt.game.boss.shield)
  await shot('boss')
  await press('r')
  await until(() => salt.game.boss.kneel)
  await p.keyboard.up('f')
  await until(() => !salt.game.cd.revealLock)
  await press('r')
  await until(() => salt.game.interaction?.[0] === 'bite')
  await press('e')
  await p.waitForTimeout(560)
  await shot('bite')
  await until(() => salt.game.active === 9)
  await skip()
  await press('h')
  await press('g')
  await press('e')
  await click('end:common')
  await step(10)
  await skip()
  await press('h')
  await press('m')
  await click('mark:roost')
  await fly(false)
  await shot('wild')
  await p.keyboard.down('f')
  await until(() => salt.game.story.tamed)
  await p.keyboard.up('f')
  await press('i')
  await click('dragon')
  await press('Escape')
  await press('Escape')
  await click('manual')
  await p.reload()
  await click('continue')
  assert.deepEqual(await p.evaluate(() => [salt.game.active, salt.game.story.tamed, salt.game.story.dragon]), [
    10,
    true,
    'dragon',
  ])
  assert.deepEqual(errors, [])
  console.log('PASS · full live route, combat, dragon taming and save/reload')
} catch (e) {
  console.error(
    await p.evaluate(() => {
      const g = window.salt?.game
      return [
        window.salt?.ui.mode,
        g?.active,
        g?.p,
        g?.goal(),
        g?.interaction,
        g?.boss,
        document.querySelector('#start').textContent,
      ]
    })
  )
  await shot('failure')
  throw e
} finally {
  await browser.close()
  await server.close()
}
