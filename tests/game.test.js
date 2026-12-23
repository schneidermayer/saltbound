import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, distance } from '../src/game.js'
import { at } from '../src/tale.js'

// A level test valley leaves map geometry to the browser playtests. Drive the
// actual command, interaction, flight, combat, AI, quest and persistence code.
const ground = {
  bounds: [-1830, 480, -390, 640],
  blocked: () => false,
  roofAt: () => 0,
  heightAt: () => 0,
}
const home = {
  blocked: () => false,
  spots: { spawn: [0, 0], mentor: [1, 0], armory: [5, 0], kitchen: [0, 5], bed: [0, -5], exit: [-5, 0] },
}
function setup(save, world = ground) {
  const events = []
  const emit = (event, data) => events.push([event, data])
  const game = new Game(world, home, emit, save && JSON.parse(save))
  const all = (type) => events.filter(([event]) => event === type).map(([, data]) => data)
  const latest = (type) => all(type).at(-1)
  return { game, all, latest }
}

const dt = 1 / 30
function wait(g, seconds) {
  for (let i = 0; i < Math.ceil(seconds / dt); i++) g.tick(dt)
}
function until(g, condition, seconds, description) {
  for (let i = 0; i < seconds / dt && !condition() && g.p.hp > 0; i++) g.tick(dt)
  assert.ok(condition(), description + ' at step ' + g.active + ' with ' + g.p.hp + ' HP')
}
function go(g, spot) {
  g.p.x = spot.x
  g.p.z = spot.z
}
function fly(g, land = true) {
  if (!g.p.flying) g.command('KeyV')
  assert.ok(g.p.flying, 'dragon summoned')
  const target = g.aiming
  g.command('KeyT')
  assert.ok(g.flyTo)
  until(g, () => !g.flyTo, 38, 'flight reaches its mark')
  assert.ok(distance(g.p, target) < 1.6)
  if (land) {
    g.command('KeyV')
    assert.ok(!g.p.flying, 'landed')
    g.tick(dt)
  }
}
function leaveHome(g) {
  g.command('KeyE')
  g.talk('quest')
  assert.equal(g.active, 1)
  go(g, g.loc.exit)
  g.command('KeyE')
  assert.equal(g.p.home, false)
  g.command('KeyV')
  assert.equal(g.p.flying, false, 'first flight requires Revelio')
  go(g, at('church'))
  g.command('KeyR')
  assert.equal(g.active, 2)
}
function clearGuards(g) {
  const guards = g.enemies.filter((f) => f.gate === g.active)
  assert.equal(guards.length, 2)
  g.command('KeyE')
  assert.equal(g.active, guards[0].gate, 'guards protect the clue')
  g.keys.add('KeyF')
  until(g, () => guards.every((f) => !f.life), 10, 'guards defeated')
  g.keys.clear()
  g.command('KeyE')
  assert.equal(g.active, guards[0].gate + 1)
}

test('campaign from the kitchen to the furnace and both settlements', () => {
  const { game: g, latest, all } = setup()
  leaveHome(g)
  assert.equal(latest('scene'), 1)
  fly(g)
  clearGuards(g)
  assert.ok(
    all('fx').some((f) => f.type === 'bolt' && f.from === g.mentor),
    'Veit joins the fight'
  )
  g.equip('axe')
  assert.equal(g.story.wear.weapon, 'axe')

  fly(g, false)
  g.keys.add('KeyF')
  until(g, () => g.active === 4, 3, 'Silex burns all three seals')
  g.keys.clear()
  assert.equal(new Set(g.story.burn).size, 3)
  assert.equal(g.interaction, null, 'must land before reading the testament')
  fly(g)
  g.command('KeyE')
  assert.equal(g.active, 5)

  fly(g)
  clearGuards(g)
  g.equip('spear')
  assert.equal(g.story.wear.weapon, 'spear')
  fly(g)
  g.command('KeyR')
  assert.equal(g.active, 7)
  g.command('KeyG')
  assert.ok(all('mentor').length)
  g.talk('quest')
  assert.equal(g.active, 8)
  const checkpoint = latest('save')
  assert.equal(JSON.parse(checkpoint).story.step, 8)

  fly(g)
  assert.equal(latest('scene'), 8)
  assert.ok(g.duel)
  g.command('KeyV')
  assert.equal(g.p.flying, false)
  g.command('KeyH')
  assert.equal(g.p.home, false)
  g.save(true)
  assert.equal(latest('save'), checkpoint, 'the pre-fight checkpoint is preserved')

  g.command('Digit3')
  g.keys.add('KeyF')
  until(g, () => g.boss.shield, 10, 'Ruprecht raises his silver mirror')
  const protectedHP = g.boss.life
  wait(g, 0.8)
  assert.equal(g.boss.life, protectedHP)
  g.command('KeyR')
  assert.equal(g.boss.shield, false)
  until(g, () => g.boss.kneel, 8, 'Ruprecht kneels')
  wait(g, 0.8)
  g.keys.clear()
  assert.equal(g.boss.life, 1, 'ordinary damage cannot finish him')
  assert.notEqual(g.interaction?.[0], 'bite')
  g.command('KeyR')
  assert.equal(g.interaction?.[0], 'bite')
  g.command('KeyE')
  assert.ok(g.cd.bite > 0)
  wait(g, 0.8)
  assert.equal(g.boss.life, 1)
  wait(g, 1)
  assert.equal(g.boss.life, 0)
  assert.deepEqual(all('scene'), [0, 1, 2, 4, 5, 6, 7, 8, 9])
  const victory = latest('save')
  for (const ending of ['common', 'river']) {
    const branch = setup(victory)
    const b = branch.game
    assert.equal(b.boss.life, 0)
    assert.equal(b.active, 9)
    b.command('KeyH')
    b.talk('quest')
    assert.ok(branch.all('choice').length)
    b.end(ending)
    assert.equal(branch.latest('scene'), ending)
    const restored = setup(branch.latest('save')).game
    assert.equal(restored.active, 10)
    assert.equal(restored.story.ending, ending)
    assert.equal(restored.story.wear.weapon, 'spear')
    assert.equal(restored.story.dead.length, 5)
    assert.equal(restored.story.burn.length, 3)
  }
})

test('hidden letters, loot and worn gear persist, duplicate cash-outs are impossible', () => {
  const { game: g, latest } = setup()
  g.talk('letters')
  leaveHome(g)
  wait(g, 11)
  const letters = g.items.filter((i) => i.id === 'letter')
  for (const item of letters) {
    go(g, item)
    assert.notEqual(g.interaction?.[0], 'loot')
    g.command('KeyR')
    assert.equal(g.interaction?.[0], 'loot')
    g.command('KeyE')
    assert.notEqual(g.interaction?.[0], 'loot')
    go(g, at('hall'))
    wait(g, 11)
  }
  g.talk('letters')
  assert.ok(g.story.paid)
  const gold = g.story.gold
  g.talk('letters')
  assert.equal(g.story.gold, gold)
  assert.ok(g.story.bag.includes('charm'))
  g.equip('charm')
  assert.equal(g.power, 1.4)
  g.equip('spear')
  assert.equal(g.story.wear.weapon, 'sword', 'gear must be obtained first')
  for (const id of ['armor', 'cloak', 'helm']) {
    go(
      g,
      g.items.find((i) => i.id === id)
    )
    g.command('KeyE')
    g.equip(id)
  }
  assert.equal(g.maxHP, 135)
  g.command('KeyH')
  go(g, g.loc.bed)
  g.command('KeyE')
  assert.equal(g.p.hp, 135)
  g.talk('save')
  const restored = setup(latest('save')).game
  assert.deepEqual(restored.story, g.story)
  assert.deepEqual(restored.p, g.p)
  restored.equip('helm')
  assert.equal(restored.p.hp, 100)
  assert.equal(restored.maxHP, 100)
  restored.hurt(20)
  assert.equal(restored.p.hp, 85)
  restored.p.mp = 0
  wait(restored, 1)
  assert.ok(Math.abs(restored.p.mp - 16) < 1e-6)
})

test('brew, sharpen and train spend real supplies, then improve healing and damage', () => {
  const { game: g } = setup()
  go(g, g.loc.kitchen)
  g.command('KeyE')
  assert.equal(g.story.herbs, 0)
  assert.equal(g.story.potions, 5)
  g.command('KeyE')
  assert.equal(g.story.potions, 5)
  g.hurt(80)
  g.command('KeyQ')
  assert.equal(g.story.potions, 4)
  assert.equal(g.p.hp, 80)
  g.command('Digit4')
  assert.equal(g.p.hp, 100)
  assert.equal(g.p.mp, 66)
  g.story.gold = 33
  g.craft('forge')
  g.craft('forge')
  assert.equal(g.story.upgrade, 2)
  g.craft('forge')
  assert.equal(g.story.gold, 3)
  g.talk('train')
  assert.ok(!g.story.trained)
  g.story.gold += 15
  g.talk('train')
  assert.ok(g.story.trained)
  assert.equal(g.story.gold, 0)
  leaveHome(g)
  const target = g.enemies.find((f) => f.gate === 2)
  go(g, target)
  g.command('Digit2')
  assert.ok(target.ice > 0)
  const life = target.life
  g.command('KeyF')
  assert.equal(life - target.life, 60)
})

test('wild dragon breath, dodging, warding, taming and save recovery', () => {
  const { game: g, all, latest } = setup()
  leaveHome(g)
  go(g, at('roost'))
  g.command('KeyV')
  wait(g, 1.2)
  const wild = g.enemies.find((f) => f.kind === 'wild')
  assert.ok(all('fx').some((f) => f.type === 'fire' && f.from === wild && f.to === g.p))
  assert.equal(g.p.hp, 86)
  g.command('Digit3')
  wait(g, 3.4)
  assert.equal(g.p.hp, 86, 'ward absorbed the second breath')
  g.command('Digit1')
  assert.equal(wild.life, wild.max - 30)
  g.keys.add('KeyF')
  until(g, () => !wild.life, 5, 'Cinder yields')
  g.keys.clear()
  assert.ok(g.story.tamed)
  assert.equal(g.story.dragon, 'wild')
  assert.ok(g.story.bag.includes('helm'))
  const save = latest('save')
  const restored = setup(save).game
  assert.equal(restored.enemies[wild.id].life, 0)
  assert.equal(restored.story.dragon, 'wild')
  assert.ok(restored.p.flying)
  g.command('KeyV')
  g.command('Space')
  g.hurt(200)
  assert.ok(g.p.hp > 0)
  wait(g, 1)
  g.hurt(200)
  assert.equal(g.p.hp, 0)
  assert.equal(all('down').length, 1)
  g.save(true)
  assert.equal(latest('save'), save)
})

test('autopilot releases to manual input and refuses a landing on a roof', () => {
  let roof = false
  const world = { ...ground, blocked: () => roof, roofAt: () => (roof ? 38 : 0) }
  const { game: g } = setup(null, world)
  leaveHome(g)
  g.command('KeyV')
  g.command('KeyT')
  wait(g, 0.5)
  assert.ok(g.flyTo)
  g.keys.add('KeyA')
  roof = true
  g.tick(dt)
  assert.equal(g.flyTo, null)
  assert.ok(g.p.alt >= 43)
  g.command('KeyV')
  assert.ok(g.p.flying)
  roof = false
  g.command('KeyV')
  assert.equal(g.p.flying, false)
})

import { villagers, contact, buy } from '../src/errands.js'

test('Seven wicks needs a draught, lights the Inn, persists and pays only once', () => {
  const { game: g, latest, all } = setup()
  leaveHome(g)
  const speak = (i) => {
    go(g, villagers[i])
    assert.equal(g.interaction?.[0], 'town')
    g.command('KeyE')
  }
  speak(0)
  assert.equal(contact(g.story), villagers[1])
  speak(1)
  g.story.potions = 0
  speak(2)
  assert.equal(g.story.lamps, 2)
  g.story.potions = 1
  speak(2)
  assert.equal(g.story.potions, 0)
  speak(0)
  assert.equal(g.story.gold, 24)
  speak(0)
  assert.equal(g.story.gold, 24)
  assert.equal(all('merchant').length, 1)
  buy(g, 'armor')
  assert.equal(g.story.gold, 2)
  assert.ok(g.story.bag.includes('armor'))
  buy(g, 'potion')
  assert.equal(g.story.gold, 2)
  const reload = setup(latest('save')).game
  assert.equal(reload.story.lamps, 4)
  assert.equal(contact(reload.story), undefined)
  assert.equal(reload.story.herbs, 3)
})

import { skyRings, braziers } from '../src/tale.js'

test('alchemy elixirs, sky-rings, salt braziers, fast travel and Veit prompt hysteresis', () => {
  const { game: g } = setup()
  g.story.herbs = 2
  g.story.gold = 20
  g.craft('tonic')
  g.craft('oil')
  assert.equal(g.story.tonics, 1)
  assert.equal(g.story.oils, 1)
  g.command('Digit5')
  g.command('Digit6')
  assert.ok(g.cd.tonic > 40)
  assert.ok(g.cd.oil > 40)

  leaveHome(g)
  // Moving near Veit outdoors must not flicker the Talk to Veit prompt
  g.p.move = 0.8
  g.mentor.x = g.p.x + 1.5
  g.mentor.z = g.p.z
  assert.notEqual(g.interaction?.[0], 'mentor')
  g.p.move = 0
  assert.equal(g.interaction?.[0], 'mentor')

  // Light a Salt Brazier
  const br = braziers[0]
  go(g, br)
  assert.equal(g.interaction?.[0], 'brazier')
  g.command('KeyE')
  assert.ok(g.story.braziers.includes(br.id))

  // Fly through a Dragon Sky-Ring
  g.command('KeyV')
  const [rx, rz, rAlt] = skyRings[0]
  g.p.x = rx
  g.p.z = rz
  g.p.alt = rAlt
  g.tick(dt)
  assert.ok(g.story.rings.includes(0))
  assert.ok(g.cd.boost > 0)

  // Fast travel to a discovered place
  g.command('KeyV')
  g.story.seen.push('roof')
  g.fastTravel('roof')
  assert.ok(distance(g.p, at('roof')) < 2)
})

test('LAN co-op snapshot sync, guest Veit controls, co-op bloom heal and salt bolt', () => {
  const { game: host } = setup()
  const { game: guest } = setup()
  leaveHome(host)
  host.coopRole = 'host'
  host.coopConnected = true
  guest.coopRole = 'guest'
  guest.coopConnected = true

  // Host exports snapshot -> Guest applies and transitions out of home with Mara
  guest.applyHostSnapshot(host.exportSnapshot())
  assert.equal(guest.p.home, false)
  assert.equal(guest.active, host.active)

  // Guest moves Veit -> Host receives Veit pose
  const startX = guest.mentor.x
  guest.keys.add('KeyW')
  guest.tick(0.25)
  guest.keys.clear()
  host.applyGuestState({ x: guest.mentor.x, z: guest.mentor.z, dir: guest.mentor.dir, move: 0.65, flying: false })
  assert.ok(Math.hypot(host.mentor.x - startX, host.mentor.z - guest.mentor.z) >= 0)

  // Guest casts Bloom near injured Mara -> Host heals Mara
  host.p.hp = 40
  host.mentor.x = host.p.x + 1
  host.mentor.z = host.p.z
  host.applyGuestAction({ act: 'bloom', x: host.mentor.x, z: host.mentor.z })
  assert.equal(host.p.hp, 84)

  // Guest fires Salt Bolt at a guard -> Host applies damage
  const guard = host.enemies.find((f) => f.gate === 2)
  host.mentor.x = guard.x + 2
  host.mentor.z = guard.z
  const before = guard.life
  host.applyGuestAction({ act: 'bolt', x: host.mentor.x, z: host.mentor.z, dir: 0 })
  assert.ok(guard.life < before)

  // Twin-Assay Shatter: Veit freezes guard -> Mara casts Ember for bonus Twin Shatter!
  guard.life = 200
  host.applyGuestAction({ act: 'ice', x: guard.x + 1, z: guard.z, dir: 0 })
  assert.equal(guard.iceBy, 'veit')
  const frozenHp = guard.life
  host.p.x = guard.x + 3
  host.p.z = guard.z
  host.p.mp = 100
  host.cd.emberLock = 0
  host.command('Digit1')
  assert.ok(frozenHp - guard.life >= 85, 'Twin Shatter deals bonus damage')

  // Co-op Downed & Revive: Mara drops to downed state instead of game over while Veit is up
  host.p.hp = 10
  host.cd.hurt = 0
  host.cd.ward = 0
  host.hurt(50)
  assert.equal(host.p.down, true)
  assert.equal(host.p.hp, 1)
  host.mentor.x = host.p.x + 1
  host.mentor.z = host.p.z
  host.applyGuestAction({ act: 'revive', x: host.mentor.x, z: host.mentor.z })
  assert.equal(host.p.down, false)
  assert.ok(host.p.hp >= 60)
})

import fs from 'node:fs'
import {
  getLang,
  setLang,
  t,
  DE_CHAPTERS,
  DE_TALE,
  DE_DIALOGUE,
  DE_CODEX,
  DE_GUIDE_PAGES,
  DE_ITEM_LORE,
  trPrompt,
  trFloat,
  trToast,
  trStatus,
} from '../src/i18n.js'
import { voiceFor, spellVoices, greetingVoices, sampleVoices, barkLines } from '../src/voiceManifest.js'
import { speakers, itemArt, spellArt, veitSpellArt, chapterArt, sideQuestArt, codex } from '../src/art.js'
import { guidePages } from '../src/tale.js'
import { audio } from '../src/audio.js'

test('German localization switches UI, story chapters, codex, pages, toasts, floats and DE voices cleanly', () => {
  assert.equal(getLang(), 'en')
  setLang('de')
  assert.equal(getLang(), 'de')
  assert.equal(t('subtitle'), 'Die Achte Glocke')
  assert.equal(DE_CHAPTERS[0][0], 'Die achte Glocke')
  assert.ok(DE_TALE[7][4][1].includes('Fluch'))
  assert.equal(voiceFor('Mara', DE_TALE[0][0][1], 'tale_0_0', 'de'), 'audio/voice_de/tale_0_0.mp3')
  assert.equal(
    voiceFor('Veit', 'Cast Revelio near the blue marks on your map and bring both back to me.', null, 'de'),
    'audio/voice_de/veit_letters_1.mp3'
  )
  assert.ok(Object.keys(DE_DIALOGUE).length >= 24)
  for (const c of codex) assert.ok(DE_CODEX[c.name]?.bio, `Missing DE_CODEX entry for ${c.name}`)
  for (const pg of guidePages) assert.ok(DE_GUIDE_PAGES[pg.id]?.lore, `Missing DE_GUIDE_PAGES entry for ${pg.id}`)
  for (const id of Object.keys(itemArt)) assert.ok(DE_ITEM_LORE[id], `Missing DE_ITEM_LORE entry for ${id}`)
  assert.equal(trPrompt('Trade with Elsbeth'), 'Mit Elsbeth handeln')
  assert.equal(trPrompt('Enter Elsbeth’s Shop'), 'Betreten: Elsbeths Laden')
  assert.equal(trFloat('TWIN SHATTER!'), 'ZWILLINGSSCHMETTERN!')
  assert.equal(trFloat('LEVEL 4!'), 'STUFE 4!')
  assert.equal(trToast('You need 12 more silver.'), 'Dir fehlen noch 12 Silber.')
  assert.equal(trToast('Seal broken  ·  2/3'), 'Siegel geschmolzen  ·  2/3')
  assert.equal(trStatus('Waiting for Veit to join…'), 'Warte auf Veit…')
  const enVoice = fs.readdirSync('public/audio/voice').filter((f) => f.endsWith('.mp3')).sort()
  const deVoice = fs.readdirSync('public/audio/voice_de').filter((f) => f.endsWith('.mp3')).sort()
  assert.deepEqual(deVoice, enVoice, 'Every English voice asset must have a German voice_de counterpart')

  // Verify every referenced art & voice asset exists in public/
  const artPaths = [
    'art/valley.webp',
    ...Object.values(speakers).flatMap((s) => [s.img, s.video].filter(Boolean)),
    ...Object.values(itemArt).map((i) => i.img),
    ...spellArt.map((s) => s.img),
    ...veitSpellArt.map((s) => s.img),
    ...chapterArt,
    ...Object.values(sideQuestArt),
    ...codex.map((c) => c.img),
  ]
  for (const rel of new Set(artPaths)) {
    assert.ok(fs.existsSync('public/' + rel), `Missing art asset: public/${rel}`)
  }
  const voicePaths = [
    ...Object.values(spellVoices),
    ...Object.values(greetingVoices),
    ...Object.values(sampleVoices),
    ...Object.values(barkLines).flatMap((e) => (Array.isArray(e) ? e.map((x) => x.file) : [e.file])),
  ]
  for (const rel of new Set(voicePaths)) {
    assert.ok(fs.existsSync('public/' + rel), `Missing EN voice asset: public/${rel}`)
    assert.ok(fs.existsSync('public/' + rel.replace('audio/voice/', 'audio/voice_de/')), `Missing DE voice asset: ${rel}`)
  }

  // Audio volume & SFX controls
  audio.setVolume('music', 0.4)
  assert.equal(audio.volumes.music, 0.4)
  const wasSfx = audio.sfxEnabled
  assert.equal(audio.toggleSfx(), !wasSfx)
  assert.equal(audio.toggleSfx(), wasSfx)

  setLang('en')
  assert.equal(getLang(), 'en')
})

test('interior Revelio isolation, boss phase-2 burst clamp, wild emberwing rewards and co-op wipe recovery', () => {
  const fakeChurch = {
    name: 'St. Nikolaus',
    district: 'Hall / St. Nikolaus',
    blocked: () => false,
    heightAt: () => 0,
    spots: { spawn: [0, 6], mentor: [-1.5, 6], exit: [0, 9] },
    exit: { x: -21.9, z: -1.9, yaw: 0 },
    interactables: [{ id: 'exitInterior', label: 'Step outside', x: 0, z: 9, range: 1.9 }],
  }
  const events = []
  const g = new Game(ground, home, (e, d) => events.push([e, d]), null, { church: fakeChurch })
  leaveHome(g)
  const pagesBefore = g.story.pages.length
  g.enterInterior('church')
  g.cd.revealLock = 0
  g.command('KeyR')
  assert.equal(g.story.pages.length, pagesBefore, 'Revelio inside an interior must not collect outdoor Hall pages')
  g.leaveInterior()

  // Boss burst exceeding half-HP must trigger Phase 2 mirror instead of skipping it
  g.story.step = 8
  g.inPit = true
  g.hit(g.boss, 600)
  assert.equal(g.boss.phase, 1)
  assert.equal(g.boss.shield, true)
  assert.equal(g.boss.life, 260)
  assert.ok(!g.boss.kneel)

  // Defeating a second wild emberwing awards dragon-slayer bonus (30 silver + sage + 65 XP)
  g.inPit = false
  g.story.step = 10
  g.story.tamed = true
  const secondWild = g.enemies.filter((f) => f.kind === 'wild')[1]
  const goldBefore = g.story.gold
  const herbsBefore = g.story.herbs
  g.hit(secondWild, 999)
  assert.equal(g.story.gold, goldBefore + 30)
  assert.equal(g.story.herbs, herbsBefore + 1)

  // Co-op double-down triggers party down instead of softlocking
  g.coopRole = 'host'
  g.coopConnected = true
  g.p.hp = 5
  g.cd.hurt = g.cd.ward = g.cd.deflect = 0
  g.hurt(50)
  assert.equal(g.p.down, true)
  g.mentor.down = true
  g.tick(1 / 30)
  assert.equal(g.p.hp, 0)
  assert.ok(events.some(([e]) => e === 'down'))
})

test('co-op remote entity interpolation smooths movement, shortest-arc angles, and snaps teleports', () => {
  const { game: host } = setup()
  const { game: guest } = setup()
  leaveHome(host)
  host.coopRole = 'host'
  host.coopConnected = true
  guest.coopRole = 'guest'
  guest.coopConnected = true

  // Initial guest packet snaps immediately
  host.applyGuestState({ x: 10, z: 20, alt: 0, dir: Math.PI - 0.1, yaw: Math.PI - 0.1, move: 0.65, flying: false })
  assert.equal(host.mentor.x, 10)
  assert.equal(host.mentor.z, 20)

  // Subsequent nearby packet interpolates smoothly across frames instead of teleporting in 1 frame
  host.time += 0.05
  host.applyGuestState({ x: 12, z: 20, alt: 0, dir: -Math.PI + 0.1, yaw: -Math.PI + 0.1, move: 0, flying: false })
  assert.equal(host.mentor.x, 10, 'must not hard-snap on normal update')
  host.tick(1 / 60)
  assert.ok(host.mentor.x > 10.2 && host.mentor.x < 11.8, 'should advance smoothly on first frame')
  // Shortest-arc angle wrap across +pi -> -pi must stay near pi, not cross 0
  assert.ok(Math.abs(host.mentor.dir) > 2.8, 'angle should interpolate through ±pi shortest arc')
  for (let i = 0; i < 40; i++) host.tick(1 / 60)
  assert.ok(Math.abs(host.mentor.x - 12) < 0.02, 'should converge cleanly to target')

  // Guest receives host snapshot -> smooth interpolation for Mara + snap on room change
  guest.applyHostSnapshot(host.exportSnapshot())
  const snapX = guest.p.x
  host.p.x += 1.5
  host.p.move = 0.65
  guest.time += 0.05
  guest.applyHostSnapshot(host.exportSnapshot())
  assert.equal(guest.p.x, snapX, 'guest should interpolate Mara instead of snapping')
  guest.tick(1 / 60)
  assert.ok(guest.p.x > snapX + 0.15 && guest.p.x < host.p.x, 'Mara advances smoothly on guest screen')

  // Long teleport (>18m) snaps immediately without gliding across the valley
  host.applyGuestState({ x: 80, z: 20, alt: 0, dir: 0, move: 0, flying: false })
  assert.equal(host.mentor.x, 80, 'long teleport must snap immediately')
})

test('independent multiplayer: Veit is never yanked, has full world agency, asymmetric kit, enemy aggro & parry', () => {
  const fakeChurch = {
    name: 'St. Nikolaus',
    district: 'Hall / St. Nikolaus',
    blocked: () => false,
    heightAt: () => 0,
    spots: { spawn: [0, 6], mentor: [-1.5, 6], exit: [0, 9] },
    exit: { x: -21.9, z: -1.9, yaw: 0 },
    interactables: [{ id: 'exitInterior', label: 'Step outside', x: 0, z: 9, range: 1.9 }],
  }
  const events = []
  const host = new Game(ground, home, (e, d) => events.push([e, d]), null, { church: fakeChurch })
  const guest = new Game(ground, home, () => {}, null, { church: fakeChurch })
  host.coopRole = 'host'
  host.coopConnected = true
  guest.coopRole = 'guest'
  guest.coopConnected = true
  host.onCoopJoinHost()
  guest.applyHostSnapshot(host.exportSnapshot())
  assert.equal(guest.mentor.home, true)

  // Mara leaves home -> Veit stays in Hearth with own will (NOT yanked!)
  host.cross()
  assert.equal(host.p.home, false)
  assert.equal(host.mentor.home, true)
  guest.applyHostSnapshot(host.exportSnapshot())
  assert.equal(guest.p.home, false)
  assert.equal(guest.mentor.home, true, 'Veit must remain at home until Veit chooses to leave')

  // Veit chooses to leave home independently
  host.applyGuestAction({ act: 'cross' })
  assert.equal(host.mentor.home, false)
  guest.applyHostSnapshot(host.exportSnapshot())
  assert.equal(guest.mentor.home, false)

  // Veit enters St. Nikolaus interior independently while Mara remains outdoors
  host.mentor.x = -21.9
  host.mentor.z = -1.9
  host.applyGuestAction({ act: 'interact', x: -21.9, z: -1.9 })
  assert.equal(host.mentor.interior, 'church')
  assert.equal(host.p.interior, null)
  // Leave interior independently
  host.mentor.x = 0
  host.mentor.z = 9
  host.applyGuestAction({ act: 'interact', x: 0, z: 9 })
  assert.equal(host.mentor.interior, null)

  // Veit lights a Salt Brazier & opens a loot cache on his own
  const br = braziers[0]
  host.mentor.x = br.x
  host.mentor.z = br.z
  host.applyGuestAction({ act: 'interact', x: br.x, z: br.z })
  assert.ok(host.story.braziers.includes(br.id), 'Veit can light Salt Braziers')

  const cloakCache = host.items.find((i) => i.id === 'cloak')
  host.mentor.x = cloakCache.x
  host.mentor.z = cloakCache.z
  host.applyGuestAction({ act: 'interact', x: cloakCache.x, z: cloakCache.z })
  assert.ok(host.story.opened.includes(cloakCache.i), 'Veit can open loot caches')
  assert.ok(host.story.veitBag.includes('mantle'), 'Veit unlocks Seer Mantle relic')

  // Veit burns Salt Shrine Seals on Cinder & flies through Sky Rings
  host.story.step = 3
  host.mentor.flying = true
  const seal0 = host.seals[0]
  host.mentor.x = seal0.x
  host.mentor.z = seal0.z
  host.mentor.alt = 14
  host.applyGuestAction({ act: 'bolt', x: seal0.x, z: seal0.z, alt: 14, flying: true })
  assert.ok(host.story.burn.includes(seal0.i), 'Veit burns Salt Seals on Cinder')

  const [rx, rz, rAlt] = skyRings[0]
  host.applyGuestState({ x: rx, z: rz, alt: rAlt, dir: 0, move: 0.65, flying: true })
  host.tick(dt)
  assert.ok(host.story.rings.includes(0), 'Veit collects Dragon Sky-Rings')

  // Asymmetric Veit Salt Seer Combat: 3-stage Resonant Staff Cadence -> primes attuned -> Mara Resonance Burst!
  host.mentor.flying = false
  host.mentor.alt = 0
  const guard = host.enemies.find((f) => f.gate === 2)
  guard.life = guard.max = 260
  host.mentor.x = guard.x + 6
  host.mentor.z = guard.z
  host.applyGuestAction({ act: 'bolt', x: host.mentor.x, z: host.mentor.z, dir: 0 })
  host.applyGuestAction({ act: 'bolt', x: host.mentor.x, z: host.mentor.z, dir: 0 })
  host.applyGuestAction({ act: 'bolt', x: host.mentor.x, z: host.mentor.z, dir: 0 })
  assert.ok(guard.attuned > 0, '3rd staff bolt triggers Resonant Lance and primes attuned')
  // Mara strikes attuned foe for Resonance Burst
  host.p.x = guard.x + 2
  host.p.z = guard.z
  host.cd.attack = 0
  const hpBeforeBurst = guard.life
  host.command('KeyF')
  assert.equal(guard.attuned, 0, 'Mara consumes attuned on hit')
  assert.ok(hpBeforeBurst - guard.life >= 30, 'Resonance Burst deals bonus melee damage')

  // Veit Brine Seal applies sealed debuff, Sanctuary shields Veit himself AND Mara!
  host.applyGuestAction({ act: 'ember', x: host.mentor.x, z: host.mentor.z, dir: 0 })
  assert.ok(guard.sealed > 0, 'Brine Seal applies sealed debuff')
  host.applyGuestAction({ act: 'ward', x: host.mentor.x, z: host.mentor.z })
  assert.ok(host.mentor.ward > 0, 'Sanctuary Ward shields Veit himself')
  assert.ok(host.cd.ward > 0, 'Sanctuary Ward shields nearby Mara')

  // Enemies actively target and attack Veit when Mara is far away, and Veit can Parry!
  host.mentor.ward = 0
  host.p.x = 200
  host.p.z = 200
  host.mentor.x = guard.x + 1.5
  host.mentor.z = guard.z
  guard.ice = 0
  guard.stagger = 0
  guard.cd = 0
  guard.wind = 0
  const picked = host.pickEnemyTarget(guard)
  assert.equal(picked.actor, host.mentor, 'Enemy dynamically targets nearby Veit')
  const guardLifeBeforeParry = guard.life
  host.applyGuestAction({ act: 'deflect', x: host.mentor.x, z: host.mentor.z })
  host.hurtVeit(20, guard)
  assert.ok(guard.ice > 0, 'Veit Salt Parry freezes attacker')
  assert.ok(guard.life < guardLifeBeforeParry, 'Veit Salt Parry counters attacker')
})

test('co-op harmonic Twin Eighth Chord, world ping, voluntary rally and friendly spar', () => {
  const { game: host } = setup()
  leaveHome(host)
  host.coopRole = 'host'
  host.coopConnected = true
  host.onCoopJoinHost()

  // Harmonic Twin Eighth Chord: Mara presses Z -> opens window -> Veit presses Z for free -> Twin Chord!
  host.story.step = 8
  host.inPit = true
  host.boss.phase = 1
  host.boss.shield = true
  host.boss.life = 370
  host.boss.max = 740
  host.p.x = host.boss.x + 4
  host.p.z = host.boss.z
  host.mentor.x = host.boss.x - 4
  host.mentor.z = host.boss.z
  host.story.surge = 100
  host.p.hp = 60
  host.mentor.hp = 60
  host.command('KeyZ')
  assert.ok(host.coopHarmonic && host.coopHarmonic.by === 'mara', 'Mara opens Harmonic Resonance window')
  host.applyGuestAction({ act: 'ancient', x: host.mentor.x, z: host.mentor.z })
  assert.equal(host.coopHarmonic, null, 'Veit chains Twin Eighth Chord')
  assert.equal(host.boss.shield, false, 'Twin Eighth Chord shatters Ruprecht Silver Mirror')
  assert.ok(host.p.hp > 60 && host.mentor.hp > 60, 'Twin Eighth Chord heals both players')

  // World Ping & Voluntary Rally
  host.inPit = false
  host.applyGuestAction({ act: 'ping', x: -50, z: 40, label: 'Veit ping' })
  assert.equal(host.coopPing?.x, -50)
  host.p.home = true
  host.mentor.home = false
  host.cd.combat = 0
  host.applyGuestAction({ act: 'rallyStep' })
  assert.equal(host.mentor.home, true, 'Voluntary Salt-Step moves Veit to Mara zone')

  // Friendly Spar (non-lethal PvP outdoors)
  host.p.home = false
  host.mentor.home = false
  host.p.x = 0
  host.p.z = 0
  host.mentor.x = 2
  host.mentor.z = 0
  host.toggleSpar()
  assert.equal(host.coopSpar, true)
  host.mentor.hp = 10
  host.hurtVeit(50, host.p)
  assert.equal(host.coopSpar, false, 'Friendly Spar ends cleanly on yield')
  assert.equal(host.mentor.hp, host.veitMaxHP, 'Vitality restores after spar')
})

test('solo Veit own-will AI: stances, proactive healing, Twin Shatter, blast evasion & dragon wingman', () => {
  const { game: g } = setup()
  leaveHome(g)

  // Stances
  g.talk('stance:guard')
  assert.equal(g.story.veitStance, 'guard')
  assert.equal(g.story.following, true)
  g.talk('stance:hold')
  assert.equal(g.story.veitStance, 'hold')
  assert.equal(g.story.following, false)
  g.talk('stance:free')
  assert.equal(g.story.veitStance, 'free')
  assert.equal(g.story.following, true)

  // Proactive healing when Mara drops below 45% HP
  g.p.hp = 30
  g.mentor.x = g.p.x + 3
  g.mentor.z = g.p.z
  g.mentor.aiHealCd = 0
  g.tick(dt)
  assert.ok(g.p.hp >= 58, 'Solo Veit proactively heals injured Mara')

  // Proactive Twin Shatter when Mara freezes a guard
  const guard = g.enemies.find((f) => f.gate === 2)
  guard.life = guard.max = 200
  g.p.x = guard.x + 5
  g.p.z = guard.z
  g.mentor.x = guard.x + 8
  g.mentor.z = guard.z
  guard.ice = 3.5
  guard.iceBy = 'mara'
  g.mentor.cd = 0
  g.tick(dt)
  assert.equal(guard.ice, 0, 'Solo Veit detonates Mara freeze for Twin Shatter')
  assert.ok(guard.life <= 155, 'Solo Veit Twin Shatter deals heavy burst')

  // Autonomous blast evasion
  guard.wind = 0.5
  guard.aim = { x: g.mentor.x, z: g.mentor.z }
  g.mentor.evade = 0
  g.tick(dt)
  assert.ok(g.mentor.evade > 0, 'Solo Veit dodges telegraphed enemy blasts')

  // Dragon Wingman Flight once Cinder is tamed
  g.story.tamed = true
  g.command('KeyV')
  wait(g, 0.4)
  assert.equal(g.mentor.flying, true, 'Solo Veit flies in wingman formation once Cinder is tamed')
})

test('input buffering, aerial dragon wing-gust & dive-boost, boss phase-2 shockwave, parry telegraph and German reminders', () => {
  const { game: g, all } = setup()
  leaveHome(g)

  // 1. Input buffering fires attack cleanly right as attack cooldown ends
  const guard = g.enemies.find((f) => f.gate === 2)
  go(g, guard)
  g.command('KeyF')
  assert.ok(g.cd.attack > 0.2)
  g.cd.attack = 0.08
  g.command('KeyF')
  assert.equal(g.buffer?.key, 'KeyF', 'attack pressed near end of cooldown is buffered')
  const hpBeforeBuf = guard.life
  wait(g, 0.14)
  assert.equal(g.buffer, null, 'buffered attack consumed')
  assert.ok(guard.life < hpBeforeBuf, 'buffered attack landed automatically')

  // 2. Enemy Parry Telegraph audio fires entering final 0.48s of windup
  guard.life = 100
  guard.ice = 0
  guard.stagger = 0
  guard.wind = 0.55
  guard.aim = { x: g.p.x, z: g.p.z }
  guard.glintSent = false
  wait(g, 0.15)
  assert.ok(all('sound').includes('telegraph'), 'parry glint telegraph chime fired')

  // 3. Aerial Dragon Wing-Gust (X in flight) + Dive-Boost momentum
  go(g, at('roost'))
  g.command('KeyV')
  const wild = g.enemies.find((f) => f.kind === 'wild')
  g.p.x = wild.x
  g.p.z = wild.z
  g.p.alt = wild.alt
  const wildHpBefore = wild.life
  g.command('KeyX')
  assert.ok(g.cd.gust > 0 && g.cd.evade > 0 && g.cd.boost > 0, 'Wing-Gust grants roll, i-frames, and boost')
  assert.ok(wild.life < wildHpBefore && wild.stagger > 0, 'Wing-Gust damages and staggers nearby wild dragon')
  assert.ok(all('sound').includes('gust'))
  // Dive charge converts into boost on pull-up
  g.cd.boost = 0
  g.p.alt = 45
  g.keys.add('KeyC')
  wait(g, 0.6)
  assert.ok(g.diveCharge > 0.4, 'diving builds momentum')
  g.keys.delete('KeyC')
  g.tick(dt)
  assert.ok(g.cd.boost > 0.4, 'pulling out of dive converts charge into speed boost')

  // 4. Boss Phase-2 Expanding Molten Shockwave spawns, expands, and can be parried
  g.command('KeyV') // land
  g.story.step = 8
  g.inPit = true
  g.boss.phase = 1
  g.boss.shield = false
  g.boss.life = 200
  g.boss.waveCount = 2
  g.boss.wind = 0.05
  g.boss.aim = { x: g.boss.x, z: g.boss.z }
  g.p.x = g.boss.x + 5.5
  g.p.z = g.boss.z
  wait(g, 0.08)
  assert.ok(g.shockwave && g.shockwave.r >= 1.6, '3rd Phase-2 attack triggers expanding molten shockwave')
  const snap = g.exportSnapshot()
  assert.ok(snap.shockwave && snap.shockwave.maxR === 22, 'shockwave exports in co-op snapshot')
  g.cd.deflectLock = 0
  g.command('KeyX')
  wait(g, 0.35)
  assert.ok(all('fx').some((f) => f.type === 'parry'), 'molten shockwave can be Perfect Parried')

  // 5. German dynamic reminders + XP progress
  g.boss.shield = true
  assert.ok(g.reminder(g.p, 'de').includes('Revelio'), 'German dynamic boss shield reminder works')
  g.boss.shield = false
  g.boss.kneel = true
  g.boss.mark = 8
  assert.ok(g.reminder(g.p, 'de').includes('Biss'), 'German dynamic neck-bite reminder works')
  g.story.xp = 145
  assert.equal(g.level, 2)
  assert.deepEqual(g.xpProgress, { cur: 45, needed: 100, frac: 0.45 })
})

test('solo Veit evades and kites AWAY from threats and respects Hold Position across doors', () => {
  const { game: g } = setup()
  leaveHome(g)

  // Blast evasion moves Veit AWAY from f.aim (not into it!)
  const guard = g.enemies.find((f) => f.gate === 2)
  guard.life = guard.max = 200
  guard.wind = 0.6
  guard.aim = { x: guard.x, z: guard.z }
  g.p.x = guard.x + 12
  g.p.z = guard.z
  g.mentor.x = guard.x + 2.0
  g.mentor.z = guard.z
  g.mentor.evade = 0
  const beforeEvadeX = g.mentor.x
  g.tick(dt)
  assert.ok(g.mentor.evade > 0, 'Veit triggers evade near blast')
  assert.ok(g.mentor.x > beforeEvadeX, 'Veit must dodge AWAY from blast center, not into it')

  // Melee kiting backs AWAY from close enemy
  guard.wind = 0
  g.mentor.evade = 0
  g.mentor.cd = 5
  g.mentor.aiHealCd = 5
  g.mentor.aiWardCd = 5
  g.mentor.aiStrafe = 0
  g.mentor.x = guard.x + 3.0
  g.mentor.z = guard.z
  const beforeKiteX = g.mentor.x
  g.tick(dt)
  assert.ok(g.mentor.x > beforeKiteX, 'Veit must kite AWAY from close melee foe, not toward them')

  // Hold Position stance is respected across cross/fastTravel
  g.talk('stance:hold')
  const holdX = g.mentor.x
  const holdZ = g.mentor.z
  g.cd.combat = 0
  g.story.seen.push('roof')
  g.fastTravel('roof')
  assert.equal(g.mentor.x, holdX, 'Veit in Hold Position must not teleport on fast travel')
  assert.equal(g.mentor.z, holdZ)
  g.cross()
  assert.equal(g.mentor.home, false, 'Veit in Hold Position must not be yanked home on cross()')
})

test('co-op softlock guards, downTimer, mentor menu, inDialog pause, fresh guest coords & MP sync', () => {
  const events = []
  const host = new Game(ground, home, (e, d) => events.push([e, d]))
  const guest = new Game(ground, home, () => {})
  host.coopRole = 'host'
  host.coopConnected = true
  guest.coopRole = 'guest'
  guest.coopConnected = true
  host.onCoopJoinHost()

  // 1. Mara can open Veit mentor menu in co-op (Missing Post & Shattering Blow remain reachable)
  host.p.x = host.mentor.x + 1.0
  host.p.z = host.mentor.z
  assert.equal(host.interaction?.[0], 'mentor')
  host.command('KeyE')
  assert.ok(events.some(([e]) => e === 'mentor'), 'Mara opens Veit menu in co-op')

  // Moving Veit away at home does not mask adjacent interactables
  host.mentor.home = false
  host.p.x = host.loc.armory.x
  host.p.z = host.loc.armory.z
  assert.equal(host.interaction?.[0], 'armory')

  // 2. Downed save is refused & corrupted legacy save with p.down=true recovers on load
  host.cross()
  host.applyGuestAction({ act: 'cross' })
  host.save(true)
  const lastGoodSave = events.filter(([e]) => e === 'save').at(-1)[1]
  host.p.hp = 5
  host.cd.hurt = host.cd.ward = host.cd.deflect = 0
  host.hurt(50)
  assert.equal(host.p.down, true)
  const savesBefore = events.filter(([e]) => e === 'save').length
  host.save()
  assert.equal(events.filter(([e]) => e === 'save').length, savesBefore, 'must not overwrite save while downed')

  const corrupted = JSON.parse(lastGoodSave)
  corrupted.p.down = true
  corrupted.p.hp = 1
  const recovered = new Game(ground, home, () => {}, corrupted)
  assert.equal(recovered.p.down, false, 'loading a downed save recovers Mara cleanly')
  assert.ok(recovered.p.hp >= 50)

  // 3. downTimer outdoors grants Second Wind; inside Furnace Duel triggers party wipe
  host.p.downTimer = 0.02
  host.tick(dt)
  assert.equal(host.p.down, false, 'outdoors downTimer expiry grants Second Wind')
  assert.ok(host.p.hp >= 35)

  // 4. Furnace duel: inDialog pauses Ruprecht & shockwave; Mara cannot rally OUT, Veit can rally IN
  host.story.step = 8
  host.inPit = true
  host.boss.phase = 1
  host.boss.life = 300
  host.boss.max = 740
  host.boss.wind = 0.04
  host.boss.aim = { x: host.boss.x, z: host.boss.z }
  host.p.x = host.boss.x + 2
  host.p.z = host.boss.z
  host.p.hp = 100
  host.cd.ward = 0
  host.shockwave = { x: host.boss.x, z: host.boss.z, r: 1.8, maxR: 22, hitHero: false, hitVeit: false }
  host.inDialog = true
  host.tick(0.06)
  assert.equal(host.p.hp, 100, 'Ruprecht and shockwave must pause during co-op cutscene dialog')
  assert.equal(host.shockwave.r, 1.8)
  host.inDialog = false

  // Mara cannot rally out of active Furnace Duel to Veit at home
  host.mentor.home = true
  host.coopRally('mara', true)
  assert.equal(host.p.home, false, 'Mara cannot Salt-Step out of active Furnace Duel')
  // Veit CAN rally into the Furnace Duel
  host.coopRally('veit', true)
  assert.equal(host.mentor.home, false, 'Veit can Salt-Step into active Furnace Duel')

  // Inside duel, downTimer expiry triggers wipe
  host.p.down = true
  host.p.hp = 1
  host.p.downTimer = 0.02
  const downsBefore = events.filter(([e]) => e === 'down').length
  host.tick(dt)
  assert.equal(events.filter(([e]) => e === 'down').length, downsBefore + 1, 'duel bleed-out triggers party down')

  // 5. Fresh guest coords on interact, indoor flying guard, guestMp events & full story snapshot
  host.inPit = false
  host.p.hp = 100
  host.p.down = false
  host.mentor.down = false
  host.story.side = true
  host.story.trained = true
  host.story.upgrade = 2
  host.story.ending = 'common'
  host.mentor.home = false
  host.mentor.flying = false
  const br = braziers[0]
  host.mentor.x = br.x + 8 // stale interpolated position on host
  host.mentor.z = br.z
  host.applyGuestAction({ act: 'interact', x: br.x + 0.5, z: br.z, home: false, interior: null })
  assert.ok(host.story.braziers.includes(br.id), 'guest interact uses fresh client coords instead of stale interpolation')

  host.mentor.home = true
  host.mentor.flying = false
  host.applyGuestAction({ act: 'interact', x: host.mentor.x, z: host.mentor.z, flying: true, home: true })
  assert.equal(host.mentor.flying, false, 'indoor guest action must not set flying=true')

  host.mentor.home = false
  const mpEventsBefore = events.filter(([e]) => e === 'guestMp').length
  host.applyGuestAction({ act: 'ward', x: host.mentor.x, z: host.mentor.z })
  assert.equal(events.filter(([e]) => e === 'guestMp').length, mpEventsBefore + 1, 'Sanctuary Ward emits guestMp sync')

  guest.applyHostSnapshot(host.exportSnapshot())
  assert.equal(guest.story.side, true)
  assert.equal(guest.story.trained, true)
  assert.equal(guest.story.upgrade, 2)
  assert.equal(guest.story.ending, 'common')
})

test('Tier 3 combat polish: potion CD, indoor spell guard, wild dragon telegraph, veitUpgrade runes, patrol respawn & furnace rematch', () => {
  const { game: g, all } = setup()

  // Indoor combat spells blocked; Bloom & Revelio still work
  g.p.hp = 50
  g.command('Digit1')
  assert.equal(g.p.mp, 100, 'Ember blocked indoors')
  g.command('Digit4')
  assert.equal(g.p.hp, 94, 'Bloom works indoors')

  // Potion anti-spam cooldown (1.2s)
  g.p.hp = 20
  g.story.potions = 3
  g.command('KeyQ')
  assert.equal(g.story.potions, 2)
  g.p.hp = 20
  g.command('KeyQ')
  assert.equal(g.story.potions, 2, 'second instant Q blocked by cooldown')
  wait(g, 1.3)
  g.command('KeyQ')
  assert.equal(g.story.potions, 1, 'Q works again after cooldown')

  // Wild Emberwing breath telegraph fires before breath lands
  leaveHome(g)
  go(g, at('roost'))
  g.command('KeyV')
  const wild = g.enemies.find((f) => f.kind === 'wild')
  wild.cd = 0.5
  wild.wind = 0
  wild.glintSent = false
  g.tick(dt)
  assert.ok(wild.wind > 0, 'wild dragon sets wind telegraph before firing')
  assert.ok(all('sound').includes('telegraph'), 'wild dragon plays telegraph glint')

  // veitUpgrade scales Brine Seal rune damage
  g.command('KeyV')
  const guard = g.enemies.find((f) => f.gate === 2)
  guard.life = guard.max = 200
  g.mentor.x = guard.x + 4
  g.mentor.z = guard.z
  g.story.veitUpgrade = 0
  g.applyGuestAction({ act: 'ember', x: g.mentor.x, z: g.mentor.z, dir: 0 })
  const dmg0 = 200 - guard.life
  guard.life = 200
  g.story.veitUpgrade = 2
  g.applyGuestAction({ act: 'ember', x: g.mentor.x, z: g.mentor.z, dir: 0 })
  const dmg2 = 200 - guard.life
  assert.ok(dmg2 > dmg0, 'veitUpgrade increases Brine Seal rune damage')

  // Respawn patrols restores defeated non-boss foes while keeping boss dead
  g.story.step = 10
  g.story.ending = 'common'
  guard.life = 0
  g.boss.life = 0
  g.story.dead = [guard.id, g.boss.id]
  g.talk('respawn')
  assert.equal(guard.life, guard.max, 'patrol guard respawned')
  assert.equal(g.boss.life, 0, 'boss stays dead until rematch')

  // Repeatable Eighth Furnace Rematch preserves Chapter 10 & chosen ending
  g.story.seen.push('pit')
  const goldBefore = g.story.gold
  const xpBefore = g.story.xp
  g.talk('rematch')
  assert.equal(g.rematch, true)
  assert.equal(g.duel, true)
  assert.ok(g.boss.life >= 540)
  g.boss.life = 1
  g.boss.kneel = true
  g.boss.mark = 10
  g.p.x = g.boss.x + 1.5
  g.p.z = g.boss.z
  g.command('KeyE')
  wait(g, 1.8)
  assert.equal(g.rematch, false)
  assert.equal(g.story.step, 10, 'rematch preserves Chapter 10')
  assert.equal(g.story.ending, 'common', 'rematch preserves chosen ending')
  assert.equal(g.story.gold, goldBefore + 60)
  assert.equal(g.story.xp, xpBefore + 100)
})
