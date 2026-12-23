import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'

// Place Mara on each interactable on the real terrain, then use the same
// commands as the player. The separate campaign test traverses the actual routes.
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0] + '?playtest')
  await page.locator('[data-do="new"]').click()
  const results = await page.evaluate(async () => {
    const { game: g, home, ui, world } = window.salt
    const logs = []
    function visit(where, expected) {
      const { x, z } = where
      if (g.terrain.blocked(x, z, 0.35)) throw Error('Blocked at ' + JSON.stringify(where))
      Object.assign(g.p, { x, z })
      g.tick(1 / 60)
      const action = g.interaction?.[0]
      if (action !== expected)
        throw Error('Expected ' + expected + ' at ' + JSON.stringify(where) + ', got ' + action)
      g.command('KeyE')
      logs.push([expected, ui.mode])
    }
    for (const id of ['bed', 'kitchen', 'armory', 'mentor']) {
      const [x, z] = home.spots[id]
      visit({ x, z }, id)
      if (id === 'mentor') ui.action('talk:letters')
      ui.close()
    }
    g.talk('quest')
    ui.close()
    visit(g.loc.exit, 'exit')
    for (let i = 0; i < 4; i++) {
      ui.action('journal')
      ui.action('errand')
      visit(g.pin, 'town')
      if (ui.mode !== 'dialog') throw Error('Missing local dialogue')
      ui.close()
    }
    const letters = g.items.filter((it) => it.id === 'letter')
    for (const letter of letters) {
      ui.action('journal')
      ui.action('letter:' + letter.i)
      if (g.pin.i !== letter.i) throw Error('Could not track letter')
      Object.assign(g.p, { x: letter.x, z: letter.z })
      for (let j = 0; j < 175; j++) g.tick(1 / 60)
      g.command('KeyR')
      visit(letter, 'loot')
    }
    g.command('KeyG')
    ui.action('talk:letters')
    ui.close()
    g.equip('charm')
    g.save()
    return {
      lamps: g.story.lamps,
      paid: g.story.paid,
      neck: g.story.wear.neck,
      logs,
      accessible: g.items.every((i) => !world.blocked(i.x, i.z, 0.34)),
    }
  })
  console.log(results)
  assert.equal(results.lamps, 4)
  assert.equal(results.paid, true)
  assert.equal(results.neck, 'charm')
  assert.equal(results.accessible, true)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
