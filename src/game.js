import { villagers, meet, buy } from './errands.js'
import { places, at, chapters, kit, veitKit, guidePages, ranks, skyRings, braziers } from './tale.js'
import { DOORWAYS } from './interiors.js'
import { DE_CHAPTERS } from './i18n.js'

export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const bearing = (a, b) => Math.atan2(a.x - b.x, a.z - b.z)
export const sameZone = (a, b) => !!a?.home === !!b?.home && (a?.interior || null) === (b?.interior || null)

const lerpAngle = (a, b, t) => {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
  return a + d * t
}

const setRemoteTarget = (ent, x, z, alt, dir, move, yaw, now, snapDist = 18) => {
  const nx = Number.isFinite(x) ? x : ent.x
  const nz = Number.isFinite(z) ? z : ent.z
  const nalt = Number.isFinite(alt) ? alt : ent.alt || 0
  const ndir = Number.isFinite(dir) ? dir : ent.dir || 0
  const nyaw = Number.isFinite(yaw) ? yaw : null
  const nmove = Number.isFinite(move) ? move : 0
  const prev = ent._net
  if (!prev || Math.hypot(nx - ent.x, nz - ent.z) > snapDist || Math.abs(nalt - (ent.alt || 0)) > snapDist) {
    ent.x = nx
    ent.z = nz
    ent.alt = nalt
    ent.dir = ndir
    if (nyaw !== null) ent.yaw = nyaw
    ent.move = nmove
    ent._net = { x: nx, z: nz, alt: nalt, dir: ndir, yaw: nyaw, move: nmove, vx: 0, vz: 0, valt: 0, t: now }
    return
  }
  const dtNet = clamp(now - prev.t, 0.016, 0.25)
  let vx = nmove > 0.01 ? (nx - prev.x) / dtNet : 0
  let vz = nmove > 0.01 ? (nz - prev.z) / dtNet : 0
  let valt = nmove > 0.01 || ent.flying ? (nalt - prev.alt) / dtNet : 0
  const maxSpd = ent.flying ? 68 : 18
  const spd = Math.hypot(vx, vz)
  if (spd > maxSpd) {
    vx = (vx / spd) * maxSpd
    vz = (vz / spd) * maxSpd
  }
  valt = clamp(valt, -36, 36)
  ent.move = nmove
  ent._net = { x: nx, z: nz, alt: nalt, dir: ndir, yaw: nyaw, move: nmove, vx, vz, valt, t: now }
}

const stepRemote = (ent, dt, now, rate = 20) => {
  const n = ent._net
  if (!n) return
  const lead = n.move > 0.01 ? clamp(now - n.t, 0, 0.06) : 0
  const tx = n.x + n.vx * lead
  const tz = n.z + n.vz * lead
  const talt = n.alt + n.valt * lead
  const k = 1 - Math.exp(-dt * rate)
  const kr = 1 - Math.exp(-dt * 22)
  ent.x += (tx - ent.x) * k
  ent.z += (tz - ent.z) * k
  ent.alt = (ent.alt || 0) + (talt - (ent.alt || 0)) * k
  ent.dir = lerpAngle(ent.dir || 0, n.dir, kr)
  if (n.yaw !== null && ent.yaw !== undefined) ent.yaw = lerpAngle(ent.yaw, n.yaw, kr)
  if (n.move <= 0.01 && Math.hypot(n.x - ent.x, n.z - ent.z) < 0.004 && Math.abs(n.alt - (ent.alt || 0)) < 0.004) {
    ent.x = n.x
    ent.z = n.z
    ent.alt = n.alt
  }
}

const pair = ([x, z]) => ({ x, z })
const foe = (kind, x, z, life, gate = 0) => ({
  kind,
  x,
  z,
  base: { x, z },
  life,
  max: life,
  gate,
  cd: 1,
  ice: 0,
  mark: 0,
  sealed: 0,
  attuned: 0,
  stagger: 0,
  wind: 0,
  dir: 0,
  move: 0,
  swing: 0,
  hit: 0,
  alt: 0,
  aggroHero: 0,
  aggroVeit: 0,
})

const caches = [
  [-14, 1.7, 'cloak'],
  [-20, 46, 'armor'],
  [126, 60, 'herb'],
  [-25, 259, 'herb'],
  [-376, 13, 'letter'],
  [-606, 57, 'herb'],
  [-715, 41, 'helm'],
  [-955, 35, 'herb'],
  [-1234, 10, 'letter'],
  [-1615, 0, 'spear'],
  [-1462, 3, 'herb'],
  [-668, -200, 'herb'],
  [-991, -119, 'herb'],
]

export class Game {
  constructor(world, home, emit = () => {}, saved = null, interiors = {}) {
    this.world = world
    this.house = home
    this.interiors = interiors
    this.emit = emit
    this.time = 0
    this.cd = {}
    this.barkCd = {}
    this.combo = 0
    this.comboTimer = 0
    this.locked = null
    this.guestLocked = null
    this.keys = new Set()
    this.flyTo = null
    this.pin = null
    this.coopRole = 'solo' // 'solo' | 'host' | 'guest'
    this.coopConnected = false
    this.coopHarmonic = null // { by: 'mara'|'veit', timer, x, z, alt }
    this.coopPing = null // { by, x, z, alt, label, timer, home, interior }
    this.coopSpar = false
    this.buffer = null
    this.shockwave = null
    this.diveCharge = 0
    this.castDur = 0.48
    this.inDialog = false
    this.rematch = false
    this._mZoneSeq = 0
    this._mTeleport = null
    this._lastMTeleportSeq = 0
    this._coopSynced = false
    this._lastRallyTap = 0

    this.p = {
      ...pair(home.spots.spawn),
      yaw: 0.12,
      dir: 0.12,
      pitch: 0.2,
      hp: 100,
      mp: 100,
      home: true,
      interior: null,
      flying: false,
      alt: 0,
      move: 0,
      down: false,
      downTimer: 0,
    }
    this.story = {
      step: 0,
      burn: [],
      bag: ['sword'],
      wear: { weapon: 'sword' },
      veitBag: ['staff'],
      veitWear: { weapon: 'staff' },
      veitUpgrade: 0,
      veitStance: 'free', // 'free' | 'guard' | 'hold'
      gold: 0,
      herbs: 1,
      potions: 3,
      tonics: 0,
      oils: 0,
      opened: [],
      letters: 0,
      lamps: 0,
      dead: [],
      seen: ['hall'],
      side: false,
      paid: false,
      trained: false,
      upgrade: 0,
      following: true,
      dragon: 'dragon',
      surge: 0,
      xp: 0,
      pages: [],
      interiorsDone: [],
      rings: [],
      braziers: [],
    }
    if (saved) {
      Object.assign(this.story, saved.story)
      Object.assign(this.p, saved.p)
    }
    if (!Array.isArray(this.story.pages)) this.story.pages = []
    if (!Array.isArray(this.story.interiorsDone)) this.story.interiorsDone = []
    if (!Array.isArray(this.story.rings)) this.story.rings = []
    if (!Array.isArray(this.story.braziers)) this.story.braziers = []
    if (!Array.isArray(this.story.veitBag)) this.story.veitBag = ['staff']
    if (!this.story.veitWear || typeof this.story.veitWear !== 'object') this.story.veitWear = { weapon: 'staff' }
    if (!this.story.veitWear.weapon) this.story.veitWear.weapon = 'staff'
    if (!Number.isFinite(this.story.veitUpgrade)) this.story.veitUpgrade = 0
    if (!['free', 'guard', 'hold'].includes(this.story.veitStance)) {
      this.story.veitStance = this.story.following ? 'free' : 'hold'
    }
    if (!Number.isFinite(this.story.tonics)) this.story.tonics = 0
    if (!Number.isFinite(this.story.oils)) this.story.oils = 0
    if (this.p.interior && !this.interiors[this.p.interior]) this.p.interior = null
    if (this.p.down) {
      this.p.down = false
      this.p.downTimer = 0
      this.p.hp = Math.max(this.p.hp || 0, Math.round(this.maxHP * 0.5))
    }
    if (!Number.isFinite(this.story.surge)) this.story.surge = 0
    if (!Number.isFinite(this.story.xp)) this.story.xp = 0

    const s = this.story
    this.mentor = {
      ...pair(home.spots.mentor),
      dir: Math.PI,
      yaw: Math.PI,
      pitch: 0.18,
      home: !!this.p.home,
      interior: this.p.interior || null,
      move: 0,
      cd: 0,
      cast: 0,
      castType: '',
      hp: this.veitMaxHP,
      maxHp: this.veitMaxHP,
      mp: 100,
      flying: false,
      alt: 0,
      evade: 0,
      hit: 0,
      ward: 0,
      deflect: 0,
      hurtCd: 0,
      tonic: 0,
      oil: 0,
      boost: 0,
      gust: 0,
      diveCharge: 0,
      fire: 0,
      combo: 0,
      comboTimer: 0,
      down: false,
      downTimer: 0,
      pin: null,
      flyTo: null,
      aiGoal: null,
      aiScoutCd: 4,
      aiHealCd: 0,
      aiFreezeCd: 2.5,
      aiWardCd: 0,
      aiStrafe: 1,
      aiStrafeTimer: 2,
      aiRecover: 0,
    }
    this.enemies = [
      foe('guard', -21, 265, 80, 2),
      Object.assign(foe('guard', -27, 265, 80, 2), { ranged: true }),
      foe('guard', -1576, 0, 105, 5),
      Object.assign(foe('guard', -1564, 0, 105, 5), { ranged: true }),
      foe('guard', -379, 16, 105),
      foe('guard', -1226, 12, 105),
      foe('wild', -660, -192, 180),
      foe('wild', -910, 160, 185),
      foe('wild', 220, -215, 175),
      foe('boss', -1000, -140, 520, 8),
      Object.assign(foe('guard', -490, 52, 145, 0), { role: 'captain' }),
      Object.assign(foe('guard', -1140, 22, 125, 0), { role: 'inquisitor', ranged: true }),
      Object.assign(foe('guard', -765, 22, 150, 0), { role: 'captain' }),
    ]
    this.boss = this.enemies.find((f) => f.kind === 'boss')
    this.enemies.forEach((f, i) => {
      f.id = i
      if (f.kind === 'wild') f.alt = 18
      else Object.assign(f, this.clear(f.x, f.z), { dir: Math.PI })
      f.base = { x: f.x, z: f.z }
      if (s.dead.includes(i)) f.life = 0
    })
    this.items = caches.map(([x, z, id], i) => ({ ...this.clear(x, z), id, i }))
    this.seals = [
      [-718, 40],
      [-700, 30],
      [-698, 51],
    ].map((loc, i) => ({ ...pair(loc), i }))
    this.loc = Object.fromEntries(Object.entries(home.spots).map(([id, a]) => [id, pair(a)]))
    if (!this.p.home) this.call(true)
  }

  clear(x, z) {
    if (!this.world.blocked(x, z, 0.55)) return { x, z }
    for (let i = 1; i < 110; i++) {
      const px = x + Math.sin(i * 2.4) * i * 0.25,
        pz = z + Math.cos(i * 2.4) * i * 0.25
      if (!this.world.blocked(px, pz, 0.55)) return { x: px, z: pz }
    }
    return { x, z }
  }

  actorIndoors(actor) {
    return !!(actor?.home || (actor?.interior && this.interiors[actor.interior]))
  }

  actorTerrain(actor) {
    if (actor?.home) return this.house
    if (actor?.interior && this.interiors[actor.interior]) return this.interiors[actor.interior]
    return this.world
  }

  get viewer() {
    return this.coopRole === 'guest' ? this.mentor : this.p
  }
  get viewerIndoors() {
    return this.actorIndoors(this.viewer)
  }
  get viewerTerrain() {
    return this.actorTerrain(this.viewer)
  }
  get indoors() {
    return this.actorIndoors(this.p)
  }
  get terrain() {
    return this.actorTerrain(this.p)
  }
  get maxHP() {
    return this.story.wear.head ? 135 : 100
  }
  get veitMaxHP() {
    return this.story.veitWear?.head ? 135 : 100
  }
  get veitPower() {
    return this.story.veitWear?.neck ? 1.4 : 1
  }
  get veitWeapon() {
    return veitKit[this.story.veitWear?.weapon] || veitKit.staff
  }
  get power() {
    return this.story.wear.neck ? 1.4 : 1
  }
  get level() {
    return Math.min(10, 1 + Math.floor((this.story.xp || 0) / 100))
  }
  get xpProgress() {
    const xp = this.story.xp || 0
    return this.level >= 10
      ? { cur: 100, needed: 100, frac: 1 }
      : { cur: xp % 100, needed: 100, frac: (xp % 100) / 100 }
  }
  get rankTitle() {
    return ranks[Math.min(ranks.length - 1, Math.floor((this.level - 1) / 1.6))]
  }
  get active() {
    return this.story.step
  }
  get combat() {
    return (this.cd.combat || 0) > 0 || this.duel
  }
  get aiming() {
    return this.aimingFor(this.viewer)
  }
  aimingFor(actor = this.p) {
    const isVeit = actor === this.mentor
    const pin = isVeit ? this.mentor.pin : this.pin
    if (this.actorIndoors(actor) || this.duel) return this.goalFor(actor)
    return pin || this.goalFor(actor)
  }
  get goalId() {
    return chapters[this.active][2]
  }
  get duel() {
    return !!(this.inPit && (this.active === 8 || this.rematch))
  }
  get nearby() {
    const v = this.viewer
    return this.actorIndoors(v) ? 'home' : v.x < -1380 ? 'roof' : v.x > -280 ? 'hall' : 'shrine'
  }
  get loaded() {
    return { version: 1, story: this.story, p: this.p }
  }

  goal() {
    return this.goalFor(this.p)
  }
  goalFor(actor = this.p) {
    const id = this.goalId
    if (actor.home) return id === 'mentor' && actor === this.p ? this.mentor : this.loc.exit
    if (actor.interior && this.interiors[actor.interior]) return pair(this.interiors[actor.interior].spots.exit)
    if (this.active === 9) return at('hall')
    if (id === 'mentor') return actor === this.mentor ? this.p : this.mentor
    if (this.active === 3) return this.seals.find((b) => !this.story.burn.includes(b.i)) || at('shrine')
    if (this.duel) return this.boss
    return at(id)
  }

  reminder(forActor = this.viewer, lang = 'en') {
    const n = this.active,
      a = forActor,
      isVeit = a === this.mentor,
      de = lang === 'de'
    const pin = isVeit ? this.mentor.pin : this.pin
    if (this.coopHarmonic && this.coopConnected) {
      const waiting = (this.coopHarmonic.by === 'mara') === isVeit
      if (waiting)
        return de
          ? 'HARMONIE-FENSTER! Drücke Z für den Zwillings-Akkord!'
          : 'HARMONIC WINDOW! Press Z now to unleash the Twin Eighth Chord!'
    }
    if (pin && !a.home && !this.duel)
      return de
        ? 'Folge ' + (pin.name || 'deinem Wegpunkt') + '. Karte öffnen für die Geschichte.'
        : 'Following ' + (pin.name || 'your waypoint') + '. Open the map to track the story.'
    if (n === 10 && this.story.tamed)
      return de
        ? 'Der Berg ist befriedet. Besuche die Menschen im Tal.'
        : 'The mountain is settled. Seek out the people of the valley.'
    if (a.home && (this.goalId !== 'mentor' || isVeit))
      return de
        ? 'Nutze die Haustür oder drücke H, um nach Hall hinauszutreten.'
        : 'Use the front door or press H to step into Hall.'
    if (!a.home && n === 9)
      return de
        ? 'Drücke H, um heimzukehren und über das Erbe zu entscheiden.'
        : 'Press H to return home and decide the valley’s fate.'
    if (a.flying && n === 8 && distance(a, this.boss.base) < 32)
      return de
        ? 'Drücke V, um im Schmelzofen zu landen und Ruprecht zu stellen.'
        : 'Press V to land in the furnace and face Ruprecht.'
    if (a.flying && [2, 5, 6].includes(n) && distance(a, this.goalFor(a)) < 7)
      return de ? 'Drücke V, um zu landen und zu untersuchen.' : 'Press V to land and investigate.'
    if (n === 1 && distance(a, this.goalFor(a)) < 10)
      return de ? 'Drücke R, um das Geheimnis der Münze zu enthüllen.' : 'Press R to reveal the coin’s secret.'
    if ([2, 5].includes(n) && !this.enemies.some((f) => f.gate === n && f.life > 0))
      return n === 2
        ? de ? 'Untersuche den Prägestempel auf Burg Hasegg.' : 'Inspect the die at Burg Hasegg.'
        : de ? 'Birg das Wachssiegel von der Brücke.' : 'Recover the seal from the bridge.'
    if (n === 3)
      return de
        ? 'Drachenfeuer  ·  ' + this.story.burn.length + '/3 Siegel  ·  V rufen, F halten'
        : 'Dragon fire  ·  ' + this.story.burn.length + '/3 seals  ·  V to mount, hold F to burn'
    if (this.duel) {
      if (this.boss.kneel) {
        if (this.boss.mark)
          return isVeit
            ? de ? 'Die Naht ist offen — schütze Mara beim Biss!' : 'The seam is open — guard Mara while she bites his neck!'
            : de ? 'Tritt nah heran und drücke E für den Biss.' : 'Get close and press E to bite his neck.'
        return de ? 'Wirke Revelio (R), um die Naht zu enthüllen.' : 'Cast Revelio (R) to expose the seam.'
      }
      if (this.boss.shield)
        return de ? 'Sein Silber reflektiert Angriffe. Wirke Revelio (R).' : 'His silver reflects attacks. Cast Revelio (R).'
      return de
        ? 'Weiche roten Kreisen & Wellen aus. Pariere beim goldenen Aufblitzen (X).'
        : 'Dodge the red circles & waves. Parry on the golden glint (X).'
    }
    return (de ? DE_CHAPTERS[n] : chapters[n])[1]
  }

  gainXP(amount) {
    const prev = this.level
    this.story.xp = (this.story.xp || 0) + amount
    if (this.level > prev) {
      this.emit('sound', 'levelup')
      this.emit('float', { text: 'LEVEL ' + this.level + '!', pos: this.p, tone: 'gold' })
      this.say('RANK UP  ·  ' + this.rankTitle + '  ·  Level ' + this.level)
    }
  }

  addSurge(amount) {
    const mult = 1 + (this.level - 1) * 0.2 + (this.story.braziers?.length || 0) * 0.06
    const before = this.story.surge || 0
    this.story.surge = clamp(before + amount * mult, 0, 100)
    if (before < 100 && this.story.surge >= 100) {
      this.emit('sound', 'chime')
      this.say(this.coopConnected ? 'HARMONIC CHORD READY  ·  Press Z (Chain with partner!)' : 'THE EIGHTH CHORD READY  ·  Press Z')
    }
  }

  cycleTarget() {
    if (this.coopRole === 'guest') {
      const list = this.targets(42, this.mentor)
      if (!list.length) {
        this.guestLocked = null
        return
      }
      const idx = list.indexOf(this.guestLocked)
      this.guestLocked = list[(idx + 1) % list.length]
      return
    }
    const list = this.targets(36, this.p)
    if (!list.length) {
      this.locked = null
      return
    }
    const idx = list.indexOf(this.locked)
    this.locked = list[(idx + 1) % list.length]
  }

  activeTarget(range = 36) {
    return this.activeTargetFor(this.p, range)
  }

  activeTargetFor(actor = this.p, range = 36) {
    const isVeit = actor === this.mentor
    const cur = isVeit ? this.guestLocked : this.locked
    if (cur && this.alive(cur, actor) && !cur.kneel && distance(actor, cur) < range) return cur
    if (isVeit) this.guestLocked = null
    else this.locked = null
    if (this.duel && !this.actorIndoors(actor) && distance(actor, this.boss) < range + 12) return this.boss
    return this.targets(range, actor)[0] || null
  }

  say(text, target = 'both') {
    this.emit('toast', text, target)
  }
  fx(type, from, to) {
    this.emit('fx', { type, from, to })
  }
  save(manual = false) {
    if (this.coopRole === 'guest') return
    if (this.duel || this.cd.bite || this.p.hp <= 0 || this.p.down) {
      return this.say(this.p.down ? 'Recover before binding a memory.' : 'Finish the duel before binding a memory.')
    }
    this.emit('save', JSON.stringify(this.loaded))
    if (manual) this.say('Memory bound  ·  Progress saved')
  }
  advance(step, show = true) {
    this.story.step = step
    this.pin = this.flyTo = this.mentor.flyTo = null
    this.save()
    this.emit('sound', 'chime')
    if (show) this.emit('scene', step === 10 ? this.story.ending : step - 1)
  }

  markMentorTeleport() {
    this._mZoneSeq++
    const m = this.mentor
    this._mTeleport = {
      seq: this._mZoneSeq,
      x: m.x,
      z: m.z,
      alt: m.alt || 0,
      yaw: m.yaw,
      dir: m.dir,
      home: !!m.home,
      interior: m.interior || null,
      flying: !!m.flying,
    }
    m._net = null
  }

  onCoopJoinHost() {
    // Place Veit in Mara's current zone on initial join so partners start together,
    // after which both players have complete spatial freedom.
    const p = this.p,
      m = this.mentor
    m.home = !!p.home
    m.interior = p.interior || null
    m.flying = false
    m.alt = 0
    m.hp = this.veitMaxHP
    m.maxHp = this.veitMaxHP
    m.down = false
    m.downTimer = 0
    const pos = p.home
      ? this.loc.mentor
      : p.interior && this.interiors[p.interior]
        ? pair(this.interiors[p.interior].spots.mentor)
        : this.clear(p.x + 1.8, p.z + 1.2)
    Object.assign(m, pos, { dir: bearing(pos, p), yaw: bearing(pos, p) })
    this.markMentorTeleport()
  }

  crossFor(actor = this.p) {
    const isVeit = actor === this.mentor
    if (!isVeit && this.combat) return this.say('Lose your pursuers first.')
    if (isVeit && this.duel && sameZone(actor, this.p)) return this.say('The furnace binds you until the duel ends.', 'guest')
    if (actor.interior) {
      actor.interior = null
      actor.home = true
    } else {
      actor.home = !actor.home
    }
    const dest = actor.home ? (isVeit ? this.loc.mentor : this.loc.spawn) : isVeit ? this.clear(at('hall').x + 1.6, at('hall').z + 1.2) : at('hall')
    Object.assign(actor, dest, {
      flying: false,
      alt: 0,
      yaw: actor.home ? (isVeit ? Math.PI : 0.12) : Math.PI / 2,
      pitch: 0.2,
      move: 0,
      down: false,
      downTimer: 0,
    })
    actor.dir = actor.yaw
    if (isVeit) {
      actor.flyTo = null
      this.markMentorTeleport()
      this.say(actor.home ? 'Veit returned to the Hearth.' : 'Veit stepped out into Hall.')
    } else {
      this.flyTo = null
      this.cd.attack = this.cd.fire = 0
      if (!this.coopConnected && this.story.following) this.call(true)
      else if (this.coopConnected)
        this.say(actor.home ? 'Mara returned to the Hearth (press H to join or keep exploring).' : 'Mara stepped into Hall (press H to step outside too).', 'guest')
      this.emit('world')
      this.save()
    }
  }

  cross() {
    this.crossFor(this.p)
  }

  enterInteriorFor(id, actor = this.p) {
    const room = this.interiors[id]
    if (!room) return
    const isVeit = actor === this.mentor
    if (!isVeit && this.combat) return this.say('Lose your pursuers first.')
    if (actor.flying) return this.say('Land before entering.', isVeit ? 'guest' : 'host')
    actor.home = false
    actor.interior = id
    const spot = isVeit && room.spots.mentor ? pair(room.spots.mentor) : pair(room.spots.spawn)
    Object.assign(actor, spot, { flying: false, alt: 0, yaw: 0, dir: 0, pitch: 0.12, move: 0, down: false, downTimer: 0 })
    if (isVeit) {
      actor.flyTo = null
      this.markMentorTeleport()
      this.emit('sound', 'equip')
      this.say('Veit entered ' + room.name)
    } else {
      this.flyTo = null
      this.cd.attack = this.cd.fire = 0
      if (!this.coopConnected && this.story.following) this.call(true)
      this.emit('world')
      this.emit('sound', 'equip')
      this.say('Entered ' + room.name)
      this.save()
    }
  }

  enterInterior(id) {
    this.enterInteriorFor(id, this.p)
  }

  leaveInteriorFor(actor = this.p) {
    const room = actor.interior && this.interiors[actor.interior]
    if (!room) return
    const isVeit = actor === this.mentor
    actor.interior = null
    const ex = isVeit ? this.clear(room.exit.x + 1.2, room.exit.z + 0.9) : { x: room.exit.x, z: room.exit.z }
    Object.assign(actor, { x: ex.x, z: ex.z, flying: false, alt: 0, yaw: room.exit.yaw || 0, pitch: 0.18, move: 0 })
    actor.dir = actor.yaw
    if (isVeit) {
      actor.flyTo = null
      this.markMentorTeleport()
      this.emit('sound', 'equip')
    } else {
      this.flyTo = null
      if (!this.coopConnected && this.story.following) this.call(true)
      this.emit('world')
      this.emit('sound', 'equip')
      this.save()
    }
  }

  leaveInterior() {
    this.leaveInteriorFor(this.p)
  }

  call(silent = false) {
    const p = this.p,
      m = this.mentor
    // In co-op, NEVER forcibly yank Player 2! Pressing G sends a Salt Ring Call or voluntary rally.
    if (this.coopConnected) {
      if (silent) return
      return this.coopRally('mara')
    }
    if (p.flying && !silent) return this.say('Land to speak with Veit.')
    m.home = !!p.home
    m.interior = p.interior || null
    m.flying = false
    m.alt = 0
    const pos = p.home
      ? this.loc.mentor
      : p.interior && this.interiors[p.interior]
        ? pair(this.interiors[p.interior].spots.mentor)
        : this.clear(p.x + 1.6 * Math.cos(p.yaw) - Math.sin(p.yaw), p.z - 1.6 * Math.sin(p.yaw) - Math.cos(p.yaw))
    Object.assign(m, pos, { dir: bearing(pos, p) })
    if (!silent) {
      this.fx('pulse', m)
      this.emit('mentor')
    }
  }

  coopRally(who, step = false) {
    const isVeit = who === 'veit'
    const self = isVeit ? this.mentor : this.p
    const partner = isVeit ? this.p : this.mentor
    const selfName = isVeit ? 'Veit' : 'Mara'
    const partnerName = isVeit ? 'Mara' : 'Veit'

    // Close range -> Salt Bond focus pulse!
    if (sameZone(self, partner) && distance(self, partner) < 9 && !step) {
      if ((this.cd.bond || 0) > 0) return this.say('Salt Bond recharging…', isVeit ? 'guest' : 'host')
      this.cd.bond = 12
      this.p.mp = Math.min(100, this.p.mp + 20)
      this.mentor.mp = Math.min(100, (this.mentor.mp || 100) + 20)
      this.emit('guestMp', { add: 20 })
      this.addSurge(12)
      this.fx('pulse', self)
      this.fx('pulse', partner)
      this.emit('sound', 'chime')
      this.emit('float', { text: 'SALT BOND +20 MP', pos: self, tone: 'ward' })
      this.say('Salt Bond resonates between Mara & Veit!')
      return
    }

    if (step) {
      const selfInDuel = this.duel && !this.actorIndoors(self) && distance(self, this.boss.base) <= 36
      const partnerInDuel = this.duel && !this.actorIndoors(partner) && distance(partner, this.boss.base) <= 36
      if (selfInDuel && !partnerInDuel) {
        return this.say('The furnace binds you until the duel ends.', isVeit ? 'guest' : 'host')
      }
      if (!partnerInDuel && this.combat && !sameZone(self, partner)) {
        return this.say('Finish nearby combat before Salt-Stepping across zones.', isVeit ? 'guest' : 'host')
      }
      self.home = !!partner.home
      self.interior = partner.interior || null
      self.flying = !!partner.flying && !this.actorIndoors(partner)
      self.alt = self.flying ? Math.max(14, partner.alt || 16) : 0
      const pos = partner.home
        ? isVeit ? this.loc.mentor : this.loc.spawn
        : partner.interior && this.interiors[partner.interior]
          ? pair(this.interiors[partner.interior].spots[isVeit ? 'mentor' : 'spawn'])
          : self.flying
            ? { x: partner.x + 5, z: partner.z + 5 }
            : this.clear(partner.x + 1.8, partner.z + 1.4)
      Object.assign(self, pos, { dir: bearing(pos, partner), move: 0 })
      if (isVeit) {
        self.flyTo = null
        this.markMentorTeleport()
      } else {
        this.flyTo = null
        this.emit('world')
      }
      this.fx('pulse', self)
      this.emit('sound', 'chime')
      this.say(selfName + ' Salt-Stepped to ' + partnerName + '!')
      return
    }

    // First tap -> drop a Rally Ping beacon on caller so partner knows where you are!
    this.setCoopPing(who, self.x, self.z, self.alt || 0, selfName + ' calls!')
    this.emit('sound', 'bell')
    this.say(selfName + ' rings the Salt Bell! (Tap G again to Salt-Step to ' + partnerName + ')')
  }

  setCoopPing(who, x, z, alt = 0, label = '') {
    const actor = who === 'veit' ? this.mentor : this.p
    this.coopPing = {
      by: who,
      x,
      z,
      alt: alt || 0,
      home: !!actor.home,
      interior: actor.interior || null,
      label: label || (who === 'veit' ? 'Veit pinged here' : 'Mara pinged here'),
      timer: 14,
    }
    this.fx('pulse', { x, z, alt: alt || 0 })
    this.emit('sound', 'trail')
  }

  toggleSpar() {
    if (!this.coopConnected) return this.say('Connect in Co-op first.')
    if (this.duel || this.actorIndoors(this.p) || this.actorIndoors(this.mentor)) {
      return this.say('Both players must be outdoors outside the furnace to spar.')
    }
    this.coopSpar = !this.coopSpar
    if (this.coopSpar) {
      this.p.hp = this.maxHP
      this.mentor.hp = this.veitMaxHP
      this.p.down = this.mentor.down = false
      this.emit('sound', 'bell')
      this.say('✦ FRIENDLY SPAR ACTIVE · Mara vs. Veit! First to yield loses.')
    } else {
      this.say('Friendly Spar ended · Back to Co-op.')
    }
  }

  talk(action) {
    const s = this.story
    if (action === 'quest') {
      if (this.active === 0 || this.active === 7) this.advance(this.active + 1)
      else if (this.active === 9 && this.p.home) this.emit('choice')
      else this.say(this.reminder())
    } else if (action === 'letters') {
      if (!s.side) {
        s.side = true
        this.emit('letters')
      } else if (s.letters === 2 && !s.paid) {
        s.paid = true
        this.reward('charm')
        this.rewardVeit('brooch', true)
        this.emit('thanks')
      } else this.say('Look for two lost letters west of Hall. Cast Revelio near their marks on the map.')
    } else if (action === 'train') {
      if (s.gold >= 18 && !s.trained) {
        s.gold -= 18
        s.trained = true
        this.say('Veit teaches you to strike twice as deep on frozen targets.')
      } else this.say('Training costs 18 silver.')
    } else if (action === 'follow') {
      // Backwards-compatible toggle between active following & hold
      s.following = !s.following
      s.veitStance = s.following ? 'free' : 'hold'
      this.say(s.following ? 'Veit acts with free will — scouting, freezing, and fighting beside you.' : 'Veit waits here. Call him with G.')
    } else if (action === 'stance:free' || action === 'stance:guard' || action === 'stance:hold') {
      const next = action.split(':')[1]
      s.veitStance = next
      s.following = next !== 'hold'
      this.say(
        next === 'free'
          ? 'Veit: Free Will — scouts landmarks, flanks foes & chains Shatter combos.'
          : next === 'guard'
            ? 'Veit: Guardian — protects Mara closely with Sanctuary Wards & Mending Tide.'
            : 'Veit waits here. Call him with G.'
      )
    } else if (action === 'respawn') {
      this.respawnPatrols()
      return
    } else if (action === 'rematch') {
      this.startRematch()
      return
    } else if (action === 'save') this.save(true)
    if (['train', 'letters', 'follow', 'stance:free', 'stance:guard', 'stance:hold'].includes(action)) this.save()
  }

  respawnPatrols() {
    if (this.duel) return this.say('Finish the duel first.')
    const s = this.story
    const keepBoss = s.dead.includes(this.boss.id)
    s.dead = keepBoss ? [this.boss.id] : []
    for (const f of this.enemies) {
      if (f === this.boss) continue
      f.life = f.max
      f.death = 0
      f.wind = 0
      f.glintSent = false
      f.ice = 0
      f.mark = 0
      f.sealed = 0
      f.attuned = 0
      f.stagger = 0
      f.shield = false
      f.didShield = false
      f.aggroHero = 0
      f.aggroVeit = 0
      f.x = f.base.x
      f.z = f.base.z
      f.alt = f.kind === 'wild' ? 18 : 0
    }
    this.emit('sound', 'bell')
    this.say('Valley patrols & wild emberwings stir across the Inn Valley!')
    this.save()
  }

  startRematch() {
    if (this.story.step < 10) return this.say('Complete the campaign to unlock the Furnace Rematch.')
    if (this.duel) return
    const bossSpot = this.clear(-1000, -140)
    const bossId = this.boss.id
    const targetMax = this.coopConnected ? 740 : 540
    Object.assign(this.boss, foe('boss', bossSpot.x, bossSpot.z, targetMax, 8), {
      id: bossId,
      base: { ...bossSpot },
      kneel: false,
      shield: false,
      phase: 0,
      death: 0,
    })
    this.rematch = true
    this.inPit = true
    this.coopSpar = false
    this.pin = null
    this.flyTo = null
    this.p.home = false
    this.p.interior = null
    this.p.flying = false
    this.p.alt = 0
    const entry = this.clear(-1000, -118)
    Object.assign(this.p, entry, { dir: Math.PI, yaw: Math.PI, pitch: 0.16, move: 0, hp: this.maxHP, mp: 100, down: false, downTimer: 0 })
    if (!this.coopConnected && this.story.following) this.call(true)
    this.emit('world')
    this.emit('sound', 'bell')
    this.say('Echo of the Eighth Furnace  ·  Face Ruprecht once more!')
    if (this.coopConnected) {
      this.say('Mara entered the Furnace Rematch! Press G twice to Salt-Step to the fight!', 'guest')
    }
  }

  end(id) {
    this.story.ending = id
    this.advance(10)
  }

  reward(id) {
    const s = this.story
    if (id === 'letter') s.letters++
    else if (id === 'herb') s.herbs++
    else if (!s.bag.includes(id)) s.bag.push(id)
    else {
      s.gold += 12
      return this.say('Sold spare equipment  ·  +12 silver')
    }
    // Mirror iconic milestone relics for Veit's Salt Seer kit
    if (id === 'cloak') this.rewardVeit('mantle', true)
    if (id === 'helm') this.rewardVeit('signet', true)
    if (id === 'axe') this.rewardVeit('crystalStaff', true)
    if (id === 'spear') this.rewardVeit('scepter', true)
    this.say(
      id === 'letter'
        ? 'Letter recovered  ·  ' + s.letters + '/2'
        : id === 'herb'
          ? 'Mountain sage  ·  Brew draughts at home'
          : kit[id][0] + '  ·  I to equip'
    )
  }

  rewardVeit(id, silent = false) {
    const s = this.story
    if (!veitKit[id]) return
    if (!s.veitBag.includes(id)) {
      s.veitBag.push(id)
      // Auto-equip first relic in an empty slot for convenience
      const slot = veitKit[id][1]
      if (!s.veitWear[slot]) {
        s.veitWear[slot] = id
        this.mentor.maxHp = this.veitMaxHP
      }
      if (!silent) this.say('Veit received ' + veitKit[id][0] + '  ·  I to equip')
    }
  }

  equip(id) {
    const s = this.story
    if (!s.bag.includes(id)) return
    const slot = kit[id][1]
    if (slot !== 'weapon' && s.wear[slot] === id) delete s.wear[slot]
    else s.wear[slot] = id
    this.p.hp = Math.min(this.maxHP, this.p.hp)
    this.emit('sound', 'equip')
  }

  equipVeit(id) {
    const s = this.story
    if (!s.veitBag.includes(id) || !veitKit[id]) return
    const slot = veitKit[id][1]
    if (slot !== 'weapon' && s.veitWear[slot] === id) delete s.veitWear[slot]
    else s.veitWear[slot] = id
    this.mentor.maxHp = this.veitMaxHP
    this.mentor.hp = Math.min(this.veitMaxHP, this.mentor.hp)
    this.emit('sound', 'equip')
  }

  fastTravelFor(id, actor = this.p) {
    if (!places[id]) return
    const isVeit = actor === this.mentor
    if (!isVeit && (this.combat || this.duel)) return this.say('Lose your pursuers first.')
    if (isVeit && this.duel && sameZone(actor, this.p)) return this.say('Cannot fast travel during the furnace duel.', 'guest')
    if (!this.story.seen.includes(id)) return this.say('Discover ' + places[id][0] + ' first.', isVeit ? 'guest' : 'host')
    const dest = this.clear(...places[id].slice(1))
    actor.home = false
    actor.interior = null
    actor.flying = false
    actor.alt = 0
    actor.x = dest.x + (isVeit ? 1.4 : 0)
    actor.z = dest.z + (isVeit ? 0.8 : 0)
    actor.move = 0
    actor.down = false
    actor.downTimer = 0
    if (isVeit) {
      actor.flyTo = null
      this.markMentorTeleport()
      this.emit('sound', 'chime')
      this.fx('pulse', actor)
      this.say('Veit arrived at ' + places[id][0])
    } else {
      this.flyTo = null
      if (!this.coopConnected && this.story.following) this.call(true)
      this.emit('world')
      this.emit('sound', 'chime')
      this.fx('pulse', actor)
      this.say('Arrived at ' + places[id][0])
      this.save()
    }
  }

  fastTravel(id) {
    if (this.coopRole === 'guest') {
      this.emit('coopAction', { act: 'fastTravel', id })
      return
    }
    this.fastTravelFor(id, this.p)
  }

  lightBrazier(br, actor = this.p) {
    const s = this.story
    if (s.braziers.includes(br.id)) return
    s.braziers.push(br.id)
    if (!this.p.down && sameZone(this.p, actor) && distance(this.p, br) < 35) {
      this.p.hp = this.maxHP
      this.p.mp = 100
    }
    if (!this.mentor.down && sameZone(this.mentor, actor) && distance(this.mentor, br) < 35) {
      this.mentor.hp = this.veitMaxHP
      this.mentor.mp = 100
      this.emit('guestMp', { set: 100 })
    }
    this.gainXP(35)
    this.addSurge(20)
    this.emit('sound', 'bell')
    this.fx('fire', br)
    this.emit('float', { text: 'BRAZIER LIT', pos: br, tone: 'gold' })
    this.say(br.name + ' lit  ·  ' + s.braziers.length + '/' + braziers.length)
    this.save()
  }

  craft(id, actor = this.p) {
    const s = this.story
    const isVeit = actor === this.mentor
    if (!this.actorIndoors(actor)) return
    if (id === 'brew' && s.herbs) {
      s.herbs--
      s.potions += 2
      this.say('Brewed 2 healing draughts.')
    } else if (id === 'tonic' && s.herbs) {
      s.herbs--
      s.tonics++
      this.say('Brewed Salt Tonic (+35% ATK & focus, 45s).')
    } else if (id === 'oil' && s.gold >= 10) {
      s.gold -= 10
      s.oils++
      this.say('Crafted Frost Oil (chilling strikes, 45s).')
    } else if (id === 'forge' && s.gold >= 15 && (isVeit ? s.veitUpgrade < 3 : s.upgrade < 3)) {
      s.gold -= 15
      if (isVeit) {
        s.veitUpgrade++
        this.say('Veit’s staff attuned  ·  +5 bolt & rune power')
      } else {
        s.upgrade++
        this.say('Weapons honed  ·  +5 damage')
      }
    } else if (id === 'rest') {
      if (isVeit) {
        this.mentor.hp = this.veitMaxHP
        this.mentor.mp = 100
        this.mentor.down = false
        this.mentor.downTimer = 0
        this.emit('guestMp', { set: 100 })
        this.say('Veit rested by the fire.')
      } else {
        this.p.hp = this.maxHP
        this.p.mp = 100
        this.p.down = false
        this.p.downTimer = 0
        this.say('Rested by the fire. Memory bound.')
      }
    } else return this.say('You lack the supplies for this.', isVeit ? 'guest' : 'host')
    this.save()
  }

  interactionFor(actor = this.p) {
    const isVeit = actor === this.mentor
    const partner = isVeit ? this.p : this.mentor
    const n = this.active,
      d = (obj) => distance(actor, obj)
    if (actor.flying || actor.down) return null

    // Priority 1: Revive downed partner in same zone!
    if (this.coopConnected && partner.down && sameZone(actor, partner) && d(partner) < 3.8) {
      return ['revive', isVeit ? 'Revive Mara' : 'Revive Veit']
    }

    if (actor.home) {
      const labels = isVeit
        ? {
            armory: 'Attune Seer gear',
            kitchen: 'Brew draughts',
            bed: 'Rest by the fire',
            exit: 'Step into Hall',
          }
        : {
            armory: 'Use the armory',
            kitchen: 'Brew draughts',
            bed: 'Rest & save',
            exit: 'Step into Hall',
            mentor: 'Talk to Veit',
          }
      const spotOf = (k) => (k === 'mentor' ? this.mentor : this.loc[k])
      const keys = Object.keys(labels).filter(
        (k) => k !== 'mentor' || !this.coopConnected || sameZone(this.p, this.mentor)
      )
      const id = keys.sort((a, b) => d(spotOf(a)) - d(spotOf(b)))[0]
      if (!id) return null
      return d(spotOf(id)) < 2.6 ? [id, labels[id]] : null
    }

    if (actor.interior && this.interiors[actor.interior]) {
      const room = this.interiors[actor.interior]
      const list = room.interactables.filter((it) => !it.key || !this.story.interiorsDone.includes(it.key))
      const near = list.sort((a, b) => d(a) - d(b))[0]
      if (near && d(near) < (near.range || 2.7)) return [near.id, near.label, near]
      if (!isVeit && !this.coopConnected && d(this.mentor) < 2.3) return ['mentor', 'Talk to Veit']
      return null
    }

    // Exterior: Neck Bite climax (Mara only — her tooth-marked die!)
    if (!isVeit && this.duel && this.boss.kneel && this.boss.mark && d(this.boss) < 3.3) return ['bite', 'Bite his neck']
    if (this.duel && d(this.boss.base) < 36) return null

    // Story Clues (BOTH Mara and Veit can inspect!)
    if ([2, 4, 5].includes(n) && d(this.goalFor(actor)) < 6 && !this.enemies.some((f) => f.gate === n && f.life))
      return ['clue', { 2: 'Inspect the mint die', 4: 'Read the will', 5: 'Recover the seal' }[n]]

    const candidates = []
    for (const i of this.items) {
      if (!this.story.opened.includes(i.i) && (i.id !== 'letter' || this.cd.reveal)) {
        const dist = d(i)
        if (dist < 3.3) candidates.push([dist, ['loot', 'Open cache', i]])
      }
    }
    for (const npc of villagers) {
      const dist = d(npc)
      if (dist < 3.4) candidates.push([dist, ['town', 'Speak to ' + npc.name, npc]])
    }
    if (!isVeit && !this.coopConnected && actor.move < 0.15 && (!this.combat || n === 7)) {
      const dist = d(this.mentor)
      if (dist < 2.2) candidates.push([dist + 0.35, ['mentor', 'Talk to Veit']])
    }
    // In co-op, allow Mara to speak with Veit outdoors (for Missing Post, Training & Chapter 7 confession)
    if (!isVeit && this.coopConnected && sameZone(actor, this.mentor) && actor.move < 0.15 && (!this.combat || n === 7)) {
      const dist = d(this.mentor)
      if (dist < (n === 7 ? 3.2 : 2.6)) {
        candidates.push([dist + (n === 7 ? 0 : 0.35), ['mentor', n === 7 ? 'Confront Veit' : 'Talk to Veit']])
      }
    }
    const hallDist = d(at('hall'))
    if (hallDist < 4) candidates.push([hallDist, ['door', 'Go home']])
    for (const br of braziers) {
      if (!this.story.braziers.includes(br.id)) {
        const dist = d(br)
        if (dist < 3.4) candidates.push([dist, ['brazier', 'Light ' + br.name, br]])
      }
    }
    for (const dr of DOORWAYS) {
      if (this.interiors[dr.id]) {
        const dist = d(dr)
        if (dist < 3.6) candidates.push([dist, ['enter', 'Enter ' + dr.name, dr]])
      }
    }
    if (!candidates.length) return null
    candidates.sort((a, b) => a[0] - b[0])
    return candidates[0][1]
  }

  get interaction() {
    return this.interactionFor(this.viewer)
  }

  interactFor(actor = this.p) {
    const isVeit = actor === this.mentor
    const [id, , item] = this.interactionFor(actor) || [],
      s = this.story,
      n = this.active
    if (id === 'revive') this.revivePartner(isVeit ? 'hero' : 'mentor')
    else if (id === 'mentor') {
      if (!isVeit) this.emit('mentor')
    } else if (id === 'armory') {
      if (isVeit) this.emit('guestMenu', 'armory')
      else this.emit('armory')
    } else if (id === 'enter') this.enterInteriorFor(item.id, actor)
    else if (id === 'brazier') this.lightBrazier(item, actor)
    else if (id === 'exitInterior') this.leaveInteriorFor(actor)
    else if (id === 'interiorMerchant') {
      if (isVeit) this.emit('guestMenu', 'merchant')
      else this.emit('merchant')
    } else if (id === 'interiorBrew') this.craft('brew', actor)
    else if (id === 'interiorForge') this.craft('forge', actor)
    else if (id === 'shrine') {
      if (isVeit) {
        this.mentor.hp = this.veitMaxHP
        this.mentor.mp = 100
        this.emit('guestMp', { set: 100 })
      } else {
        this.p.hp = this.maxHP
        this.p.mp = 100
      }
      this.addSurge(40)
      this.emit('sound', 'bell')
      this.fx('bloom', actor)
      if (!s.interiorsDone.includes('church_shrine')) {
        s.interiorsDone.push('church_shrine')
        this.gainXP(45)
      }
      this.say('The Eighth Bell resonates  ·  Vitality & Focus restored')
      this.save()
    } else if (id === 'interiorChest' && item?.key && !s.interiorsDone.includes(item.key)) {
      s.interiorsDone.push(item.key)
      if (item.gold) s.gold += item.gold
      if (item.herbs) s.herbs += item.herbs
      if (item.potions) s.potions += item.potions
      this.gainXP(25)
      this.fx('loot', item)
      this.emit('sound', 'loot')
      this.say(
        '+' +
          (item.gold || 0) +
          ' silver' +
          (item.herbs ? '  ·  +1 sage' : '') +
          (item.potions ? '  ·  +1 draught' : '')
      )
      this.save()
    } else if (id === 'interiorLore' && item?.key) {
      if (!s.interiorsDone.includes(item.key)) {
        s.interiorsDone.push(item.key)
        this.gainXP(35)
        this.save()
      }
      this.say(item.text)
    } else if (id === 'town') {
      if (isVeit) {
        // Intercept merchant/conversation emit for guest
        const prevEmit = this.emit
        this.emit = (t, d) => {
          if (t === 'merchant') prevEmit('guestMenu', 'merchant')
          else if (t === 'conversation') prevEmit('guestConversation', d)
          else prevEmit(t, d)
        }
        try {
          meet(this, item)
        } finally {
          this.emit = prevEmit
        }
      } else {
        meet(this, item)
      }
    } else if (id === 'door' || id === 'exit') this.crossFor(actor)
    else if (id === 'kitchen' || id === 'bed') this.craft(id === 'bed' ? 'rest' : 'brew', actor)
    else if (id === 'bite' && !isVeit) {
      const b = this.boss
      this.cd.bite = 1.6
      this.p.dir = bearing(this.p, b)
      b.dir = this.p.dir + Math.PI
      this.p.x = b.x + Math.sin(this.p.dir) * 0.72 - Math.cos(this.p.dir) * 0.21
      this.p.z = b.z + Math.cos(this.p.dir) * 0.72 + Math.sin(this.p.dir) * 0.21
      this.fx('seal', b)
    } else if (id === 'loot') {
      s.opened.push(item.i)
      s.gold += 6
      this.reward(item.id)
      this.gainXP(20)
      this.fx('loot', item)
      this.save()
    } else if (id === 'clue') {
      if (this.enemies.some((f) => f.gate === n && f.life > 0))
        return this.say('Defeat the guards first. Hold F or cast Salt Arts.', isVeit ? 'guest' : 'host')
      if (n === 2) this.reward('axe')
      if (n === 5) this.reward('spear')
      this.advance(n + 1)
    } else this.say(this.reminder(actor), isVeit ? 'guest' : 'host')
  }

  interact() {
    this.interactFor(this.p)
  }

  mount() {
    const p = this.p
    if (this.indoors || this.active < 2) return this.say('Silex will answer outdoors after the first Revelio.')
    if (this.duel) return this.say('The furnace binds you to the earth.')
    if (p.flying && this.world.blocked(p.x, p.z, 0.6))
      return this.say('Find clear ground to land. T guides you to your mark.')
    p.flying = !p.flying
    this.cd.attack = this.cd.fire = 0
    p.alt = p.flying ? Math.max(14, this.clearance()) : 0
    p.pitch = p.flying ? 0.19 : 0.17
    if (!p.flying) {
      if (distance(p, at('roof')) < 12) {
        p.yaw = 0
        p.pitch = -0.219
      }
      if (distance(p, at('mint')) < 8) {
        p.yaw = 0.22
        p.pitch = 0.16
      }
      if (distance(p, at('pit')) < 6) {
        p.yaw = bearing(p, this.boss)
        p.pitch = 0.16
      }
    }
    p.dir = p.yaw
    this.flyTo = null
    this.diveCharge = 0
    this.fx('pulse', p)
    this.emit('sound', p.flying ? 'takeoff' : 'land')
    if (!p.flying && this.story.following && !this.coopConnected) this.call(true)
    if (p.flying) {
      if (!this.barkCd.mount || this.time - this.barkCd.mount > 30) {
        this.barkCd.mount = this.time
        this.emit('bark', this.story.dragon === 'wild' ? 'mount_wild' : 'mount_dragon')
      }
    } else {
      this.emit('clearSubtitle')
    }
    this.say(p.flying ? 'Space rise · C dive-boost · X wing-gust · T autopilot' : 'Landed   ·   V to summon')
  }

  clearance() {
    return this.clearanceAt(this.p.x, this.p.z)
  }

  clearanceAt(x, z) {
    return Math.max(5, this.world.roofAt(x, z) - this.world.heightAt(x, z) + 5)
  }

  revivePartner(who) {
    if (who === 'mentor') {
      this.mentor.down = false
      this.mentor.downTimer = 0
      this.mentor.hp = Math.round(this.veitMaxHP * 0.65)
      this.fx('bloom', this.mentor)
      this.fx('pulse', this.mentor)
      this.emit('float', { text: 'REVIVED!', pos: this.mentor, tone: 'gold' })
      this.say('Veit rises back into the fray!')
    } else {
      this.p.down = false
      this.p.downTimer = 0
      this.p.hp = Math.round(this.maxHP * 0.6)
      this.fx('bloom', this.p)
      this.fx('pulse', this.p)
      this.emit('float', { text: 'REVIVED!', pos: this.p, tone: 'gold' })
      this.say('Veit revived Mara!')
    }
    this.addSurge(25)
    this.emit('sound', 'chime')
  }

  command(key) {
    if (this.coopRole === 'guest') return this.guestCommand(key)
    const p = this.p,
      s = this.story
    if (this.cd.bite || p.hp <= 0 || p.down) return
    if (key === 'KeyE') this.interact()
    if (key === 'KeyG') {
      if (this.coopConnected) {
        const now = this.time
        const dbl = now - this._lastRallyTap < 2.5
        this._lastRallyTap = dbl ? 0 : now
        this.coopRally('mara', dbl)
      } else {
        this.call()
      }
    }
    if (key === 'KeyH') this.cross()
    if (key === 'KeyV') this.mount()
    if (key === 'KeyT' && p.flying) {
      this.flyTo = this.flyTo ? null : { ...this.aimingFor(p) }
      this.say(this.flyTo ? 'Following the wind  ·  WASD to steer' : 'Free flight')
    }
    if (key === 'KeyQ' && !this.cd.potion && s.potions && p.hp < this.maxHP) {
      s.potions--
      this.cd.potion = 1.2
      p.hp = Math.min(this.maxHP, p.hp + 60)
      this.fx('bloom', p)
      this.emit('float', { text: '+60 HP', pos: p, tone: 'heal' })
    }
    if (key === 'Digit5' && s.tonics > 0) {
      s.tonics--
      this.cd.tonic = 45
      this.fx('bloom', p)
      this.emit('sound', 'chime')
      this.emit('float', { text: 'SALT TONIC', pos: p, tone: 'gold' })
    }
    if (key === 'Digit6' && s.oils > 0) {
      s.oils--
      this.cd.oil = 45
      this.fx('ice', p)
      this.emit('sound', 'equip')
      this.emit('float', { text: 'FROST OIL', pos: p, tone: 'ice' })
    }
    if (key === 'Space' && !p.flying) {
      if (this.cd.dash) {
        this.buffer = { key: 'Space', ttl: 0.16 }
      } else {
        this.cd.dash = 1.1
        this.cd.evade = 0.32
        p.dir = p.move ? p.dir : p.yaw
        this.fx('dodge', p)
      }
    }
    if (key === 'KeyX') {
      if (!p.flying && this.cd.deflectLock) this.buffer = { key: 'KeyX', ttl: 0.16 }
      else this.deflect()
    }
    if (key === 'KeyZ') this.ancientMagic('mara')
    if (key === 'KeyN') {
      this.fx('trail', p, this.aimingFor(p))
      if (this.coopConnected) this.setCoopPing('mara', p.x, p.z, p.alt || 0, 'Mara pinged here')
    }
    if (key === 'KeyR' || ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(key)) this.cast(key)
    if (key === 'KeyF') {
      if (this.cd.attack && !p.flying) this.buffer = { key: 'KeyF', ttl: 0.16 }
      else this.attack()
    }
  }

  deflect() {
    const p = this.p,
      cd = this.cd
    if (this.indoors || cd.bite) return
    if (p.flying) {
      if (cd.gustLock) return
      cd.gust = 0.44
      cd.evade = Math.max(cd.evade || 0, 0.44)
      cd.gustLock = 1.8
      cd.boost = Math.max(cd.boost || 0, 0.95)
      this.fx('dodge', p)
      this.emit('sound', 'gust')
      this.emit('float', { text: 'WING GUST', pos: p, tone: 'ice' })
      for (const f of this.targets(18, p)) {
        f.stagger = Math.max(f.stagger || 0, 0.8)
        this.hit(f, 16 * this.power, 'mara')
        this.addSurge(10)
      }
      return
    }
    if (cd.deflectLock) return
    if (p.mp < 8) return this.say('Let your focus recover.')
    p.mp -= 8
    cd.deflect = 0.55
    cd.deflectLock = 1.25
    cd.cast = this.castDur = 0.32
    this.castType = 'deflect'
    this.fx('deflect', p)
  }

  ancientMagic(who = 'mara') {
    const isVeit = who === 'veit'
    const actor = isVeit ? this.mentor : this.p
    const partner = isVeit ? this.p : this.mentor
    const s = this.story
    if (this.actorIndoors(actor) || this.cd.bite) return

    // Harmonic Resonance Chain! If partner just opened a window, fire THE TWIN EIGHTH CHORD for free!
    if (this.coopConnected && this.coopHarmonic && this.coopHarmonic.by !== who && !partner.down && sameZone(actor, partner)) {
      this.coopHarmonic = null
      const f = this.activeTargetFor(actor, 44) || this.activeTargetFor(partner, 44)
      const origin = f || actor
      if (f) {
        actor.dir = bearing(actor, f)
        partner.dir = bearing(partner, f)
      }
      this.cd.cast = this.castDur = 0.65
      this.castType = 'ancient'
      this.mentor.cast = 0.65
      this.mentor.castType = 'ancient'
      this.fx('ancient', this.p, origin)
      this.fx('ancient', this.mentor, origin)
      this.fx('shatter', origin)
      this.emit('sound', 'bell')
      this.emit('sound', 'blast')
      this.emit('hitstop', 0.13)
      this.emit('float', { text: '✦ TWIN EIGHTH CHORD!', pos: origin, tone: 'gold' })
      this.say('✦ HARMONIC RESONANCE · THE TWIN EIGHTH CHORD!')
      // Shatter boss silver mirror and blast all nearby enemies
      if (this.duel && this.boss.shield) this.boss.shield = false
      const scale = 1.65 * Math.max(this.power, this.veitPower)
      if (f) {
        this.hit(f, 130 * scale, who)
        for (const other of this.targets(12, f)) {
          if (other !== f) this.hit(other, 60 * scale, who)
        }
      } else {
        for (const other of this.targets(16, origin)) this.hit(other, 95 * scale, who)
      }
      // Harmonic heal +25 HP to both!
      if (!this.p.down) this.p.hp = Math.min(this.maxHP, this.p.hp + 25)
      if (!this.mentor.down) this.mentor.hp = Math.min(this.veitMaxHP, this.mentor.hp + 25)
      this.fx('bloom', this.p)
      this.fx('bloom', this.mentor)
      return
    }

    if ((s.surge || 0) < 100) {
      this.say('Charge Ancient Magic (' + Math.floor(s.surge || 0) + '%) with combos & parries.', isVeit ? 'guest' : 'host')
      return
    }
    s.surge = 0
    if (isVeit) {
      this.mentor.cast = 0.62
      this.mentor.castType = 'ancient'
    } else {
      this.cd.cast = this.castDur = 0.6
      this.castType = 'ancient'
    }
    const f = this.activeTargetFor(actor, 40)
    const origin = f || actor
    if (f) actor.dir = bearing(actor, f)

    // Open Harmonic Resonance Window if partner is alive in same zone!
    const canChain = this.coopConnected && !partner.down && sameZone(actor, partner)
    if (canChain) {
      this.coopHarmonic = { by: who, timer: 3.6, x: origin.x, z: origin.z, alt: origin.alt || 0 }
      this.say((isVeit ? 'Veit' : 'Mara') + ' struck the Chord! ' + (isVeit ? 'Mara' : 'Veit') + ' — press Z within 3.5s for TWIN EIGHTH CHORD!')
    }

    this.fx('ancient', actor, origin)
    this.emit('sound', 'bell')
    this.emit('sound', 'blast')
    this.emit('hitstop', 0.11)

    if (isVeit) {
      // Veit's Salt Convergence: freezes + blasts AoE + mends nearby ally!
      this.emit('float', { text: 'SALT CONVERGENCE', pos: origin, tone: 'ice' })
      const pwr = this.veitPower
      if (f) {
        f.ice = Math.max(f.ice || 0, f.kind === 'boss' ? 1.0 : 4.0)
        f.iceBy = 'veit'
        f.attuned = 8
        this.hit(f, 110 * pwr, 'veit')
        for (const other of this.targets(10, f)) {
          if (other !== f) {
            other.ice = Math.max(other.ice || 0, 3.2)
            other.iceBy = 'veit'
            this.hit(other, 50 * pwr, 'veit')
          }
        }
      } else {
        for (const other of this.targets(14, actor)) {
          other.ice = Math.max(other.ice || 0, 3.2)
          other.iceBy = 'veit'
          this.hit(other, 75 * pwr, 'veit')
        }
      }
      if (sameZone(this.p, this.mentor) && distance(this.p, this.mentor) < 22 && !this.p.down) {
        if (this.coopSpar) {
          this.hurt(42 * pwr, this.mentor)
        } else {
          this.p.hp = Math.min(this.maxHP, this.p.hp + 20)
          this.fx('bloom', this.p)
        }
      }
    } else {
      const twin = canChain
      const bonus = twin ? 1.15 : 1
      this.emit('float', { text: 'THE EIGHTH CHORD', pos: origin, tone: 'gold' })
      if (f) {
        this.hit(f, 120 * this.power * bonus, 'mara')
        for (const other of this.targets(8, f)) {
          if (other !== f) this.hit(other, 45 * this.power * bonus, 'mara')
        }
      } else {
        for (const other of this.targets(12, actor)) this.hit(other, 75 * this.power * bonus, 'mara')
      }
      if (this.coopSpar && sameZone(this.p, this.mentor) && distance(this.p, this.mentor) < 22 && !this.mentor.down) {
        this.hurtVeit(44 * this.power, this.p)
      }
    }
  }

  cast(key) {
    const p = this.p,
      cd = this.cd,
      n = this.active
    const [id, cost, delay] =
      {
        KeyR: ['reveal', 0, 2.4],
        Digit1: ['ember', 16, 0.85],
        Digit2: ['ice', 24, 4],
        Digit3: ['ward', 26, 9],
        Digit4: ['bloom', 34, 7],
      }[key] || []
    if (!id || cd[id + 'Lock']) return
    if (this.indoors && ['ember', 'ice', 'ward'].includes(id)) return this.say('Leave battle arts for outside.')
    if (p.mp < cost) return this.say('Let your focus recover.')
    cd[id + 'Lock'] = delay
    cd.cast = this.castDur = 0.48
    this.castType = id
    p.mp -= cost
    if (id !== 'ember' || !this.barkCd.ember || this.time - this.barkCd.ember > 3.5) {
      if (id === 'ember') this.barkCd.ember = this.time
      this.emit('spellVoice', id)
    }
    if (id === 'reveal') {
      this.doRevealFor(p)
    } else if (id === 'bloom') {
      p.hp = Math.min(this.maxHP, p.hp + 44)
      this.fx(id, p)
      this.emit('float', { text: '+44 HP', pos: p, tone: 'heal' })
      // In co-op, Mara's Bloom also helps nearby Veit!
      if (this.coopConnected && sameZone(p, this.mentor) && distance(p, this.mentor) < 12) {
        if (this.mentor.down) {
          this.revivePartner('mentor')
        } else {
          this.mentor.hp = Math.min(this.veitMaxHP, this.mentor.hp + 28)
          this.fx('bloom', this.mentor)
          this.emit('float', { text: '+28 CO-OP HEAL', pos: this.mentor, tone: 'heal' })
        }
      }
    } else if (id === 'ward') {
      cd.ward = 4
      this.fx(id, p)
      this.emit('float', { text: 'AEGIS', pos: p, tone: 'ward' })
    } else if (id === 'ice') {
      this.fx('ice', p)
      this.addSurge(10)
      for (const f of this.targets(15, p)) {
        f.ice = f.kind === 'boss' ? 0.85 : 3.6
        f.iceBy = 'mara'
        this.emit('float', { text: 'FROZEN', pos: f, tone: 'ice' })
        this.hit(f, 15 * this.power, 'mara')
      }
      if (this.coopSpar && sameZone(p, this.mentor) && distance(p, this.mentor) < 12) {
        this.hurtVeit(14 * this.power, p)
      }
    } else {
      const f = this.activeTargetFor(p, 43)
      if (f) {
        p.dir = bearing(p, f)
        if (f.ice > 0) {
          const twin = f.iceBy === 'veit'
          f.ice = 0
          f.iceBy = null
          f.stagger = 0.6
          this.hit(f, (twin ? 92 : 66) * this.power, 'mara')
          for (const other of this.targets(6, f)) {
            if (other !== f) this.hit(other, (twin ? 30 : 22) * this.power, 'mara')
          }
          this.fx('shatter', f)
          this.emit('hitstop', twin ? 0.085 : 0.065)
          this.emit('float', { text: twin ? 'TWIN SHATTER!' : 'SHATTER!', pos: f, tone: twin ? 'gold' : 'crit' })
          this.addSurge(twin ? 42 : 28)
        } else if (f.attuned > 0) {
          f.attuned = 0
          this.hit(f, 52 * this.power, 'mara')
          this.fx('shatter', f)
          this.emit('hitstop', 0.06)
          this.emit('float', { text: 'RESONANCE BURST!', pos: f, tone: 'gold' })
          this.addSurge(24)
        } else {
          this.hit(f, 30 * this.power, 'mara')
          this.addSurge(10)
        }
      } else if (this.coopSpar && sameZone(p, this.mentor) && distance(p, this.mentor) < 34) {
        p.dir = bearing(p, this.mentor)
        this.hurtVeit(24 * this.power, p)
        this.fx('ember', p, this.mentor)
        return
      } else if (!this.indoors) {
        const br = braziers.find((b) => !this.story.braziers.includes(b.id) && distance(p, b) < 12)
        if (br) this.lightBrazier(br, p)
      }
      this.fx('ember', p, f)
    }
  }

  doRevealFor(actor = this.p) {
    const isVeit = actor === this.mentor
    const n = this.active
    this.cd.reveal = 10
    this.fx('pulse', actor)
    this.fx('trail', actor, this.aimingFor(actor))
    if (!actor.interior) {
      for (const page of guidePages) {
        if (!!page.home !== !!actor.home || this.story.pages.includes(page.id)) continue
        if (distance(actor, page) < 18) {
          this.story.pages.push(page.id)
          this.addSurge(25)
          this.gainXP(40)
          this.fx('loot', page)
          this.emit('float', { text: 'PAGE FOUND', pos: page, tone: 'gold' })
          this.say('Field Guide Page  ·  ' + page.title + ' (' + this.story.pages.length + '/' + guidePages.length + ')')
          this.save()
        }
      }
    }
    if (!this.actorIndoors(actor)) {
      for (const f of this.targets(34, actor)) {
        f.mark = 9
        if (f.role === 'inquisitor' && f.shield) {
          f.shield = false
          this.emit('float', { text: 'WARD BROKEN!', pos: f, tone: 'gold' })
        }
      }
      if ([1, 6].includes(n) && distance(actor, this.goalFor(actor)) < (n === 1 ? 10 : 12) && !actor.flying) {
        this.advance(n + 1)
      } else if (this.duel && distance(actor, this.boss) < 42) {
        this.boss.mark = 12
        this.boss.shield = false
        this.emit('float', { text: 'UNBOUND', pos: this.boss, tone: 'gold' })
        this.say(this.boss.kneel ? 'The seam is open. Mara — approach and press E.' : 'Silver unbound  ·  Strike now')
      } else {
        this.say('Revelio  ·  Hidden things & golden trail revealed', isVeit ? 'guest' : 'host')
      }
    }
  }

  alive(f, forActor = null) {
    if (!(f.life > 0 && (this.active >= f.gate || (f === this.boss && this.rematch)) && (f.kind !== 'boss' || this.active === 8 || this.rematch)))
      return false
    if (forActor) return !this.actorIndoors(forActor)
    if (this.coopConnected) return !this.actorIndoors(this.p) || !this.actorIndoors(this.mentor)
    return !this.actorIndoors(this.p)
  }

  targets(range, origin = this.p) {
    const checkActor = origin === this.p || origin === this.mentor ? origin : null
    return this.enemies
      .filter((f) => this.alive(f, checkActor) && !f.kneel && Math.hypot(distance(f, origin), f.alt - (origin.alt || 0)) < range)
      .sort((a, b) => distance(a, origin) - distance(b, origin))
  }

  burnSealsFor(actor) {
    const s = this.story
    if (this.active !== 3) return null
    const seal = this.seals.find((a) => !s.burn.includes(a.i) && Math.hypot(distance(actor, a), actor.alt || 0) < 33)
    if (!seal) return null
    s.burn.push(seal.i)
    this.fx('seal', seal)
    if (actor === this.p) this.flyTo = null
    else actor.flyTo = null
    if (s.burn.length === 3) {
      this.advance(4, false)
      this.say('All seals broken  ·  Land and read the will')
    } else {
      this.say('Seal broken  ·  ' + s.burn.length + '/3')
    }
    return seal
  }

  attack() {
    const p = this.p,
      s = this.story
    if (this.cd.attack || this.cd.bite || this.indoors) return
    if (p.flying) {
      this.cd.attack = 0.19
      this.cd.fire = 0.32
      let target = this.burnSealsFor(p)
      const f = this.targets(40, p)[0]
      if (!target && f) {
        target = f
        this.hit(f, s.dragon === 'wild' ? 19 : 14, 'mara')
      }
      if (target) p.dir = bearing(p, target)
      this.fx('fire', p, target)
    } else {
      const [, , , damage, cooldown, range] = kit[s.wear.weapon]
      this.combo = this.comboTimer > 0 ? (this.combo % 3) + 1 : 1
      this.comboTimer = 1.45
      const finisher = this.combo === 3
      const dashStrike = (this.cd.evade > 0 || p.move >= 0.95) && this.combo >= 2
      this.cd.attack = this.swingTime = cooldown

      // Subtle forward melee lunge toward close enemy so swings feel crisp and responsive
      const lungeTarget = this.targets(range + 1.8, p)[0]
      if (lungeTarget && distance(p, lungeTarget) > range * 0.72) {
        p.dir = bearing(p, lungeTarget)
        const step = Math.min(0.68, distance(p, lungeTarget) - range * 0.6)
        this.steer(p, -Math.sin(p.dir) * step, -Math.cos(p.dir) * step)
      }

      const foes = this.targets(finisher ? range + 1.2 : range, p)
      if (foes.length) p.dir = bearing(p, foes[0])
      this.fx(finisher ? 'finisher' : 'swing', p)
      const rankBonus =
        (finisher ? 1.45 + (this.level - 1) * 0.08 : dashStrike ? 1.2 : 1) * (this.cd.tonic > 0 ? 1.35 : 1)
      for (const f of foes) {
        if (this.cd.oil > 0) {
          f.ice = Math.max(f.ice || 0, 1.5)
          f.iceBy = 'mara'
        }
        let mult = (s.trained && f.ice ? 2 : 1) * rankBonus
        if (f.attuned > 0) {
          f.attuned = 0
          mult *= 1.5
          this.fx('shatter', f)
          this.emit('float', { text: 'RESONANCE BURST!', pos: f, tone: 'gold' })
          this.addSurge(18)
        }
        if (finisher) f.stagger = Math.max(f.stagger || 0, 0.45)
        this.hit(f, (damage + s.upgrade * 5) * mult, 'mara')
        this.addSurge(finisher ? 18 : 8)
      }
      if (finisher && foes.length) {
        this.emit('hitstop', 0.045)
        this.emit('float', { text: 'FINISHER!', pos: foes[0], tone: 'gold' })
      } else if (dashStrike && foes.length) {
        this.emit('float', { text: 'DASH STRIKE', pos: foes[0], tone: 'gold' })
      }
      if (this.coopSpar && sameZone(p, this.mentor) && distance(p, this.mentor) < range + 0.6) {
        p.dir = bearing(p, this.mentor)
        this.hurtVeit((damage + s.upgrade * 5) * (finisher ? 1.25 : 0.85), p)
      }
    }
  }

  hit(f, amount, source = 'mara') {
    if (f.kneel || !f.life || (f === this.boss && (!this.duel || f.shield))) return
    if (f.role === 'inquisitor' && f.shield) {
      this.emit('float', { text: 'WARDED · R', pos: f, tone: 'ward' })
      return
    }
    const s = this.story
    const sealBonus = f.sealed > 0 && source === 'mara' ? 1.3 : 1
    const dealt = amount * (f.mark ? 1.25 : 1) * sealBonus
    f.life = Math.max(0, f.life - dealt)
    f.hit = 0.18
    if (source === 'veit') f.aggroVeit = (f.aggroVeit || 0) + dealt * 1.15
    else f.aggroHero = (f.aggroHero || 0) + dealt
    this.fx('hit', f)
    this.emit('float', {
      text: (dealt >= 50 ? 'CRIT ' : '') + '-' + Math.round(dealt),
      pos: f,
      tone: dealt >= 50 ? 'crit' : 'hit',
    })
    if (f === this.boss) {
      const half = Math.round(f.max * 0.5)
      if (!f.phase && f.life <= half) {
        f.phase = 1
        f.life = Math.max(f.life, half)
        f.shield = true
        f.mark = 0
        this.fx('seal', f)
        this.say('Silver mirror  ·  Shatter it with Revelio (R)')
        return
      }
      if (!f.life) {
        f.life = 1
        f.kneel = true
        f.mark = 0
        f.wind = 0
        this.say('He kneels  ·  R to see the seam at his neck')
      }
    } else if (!f.life) {
      f.death = 1
      s.dead.push(f.id)
      s.potions++
      if (f.kind === 'wild' && !s.tamed) {
        s.gold += 9
        s.tamed = true
        s.dragon = 'wild'
        this.reward('helm')
        this.gainXP(100)
        this.say('Cinder yields  ·  Second mount unlocked. Switch with I.')
      } else if (f.kind === 'wild') {
        s.gold += 30
        s.herbs++
        this.gainXP(65)
        this.emit('float', { text: 'EMBERWING SLAIN', pos: f, tone: 'gold' })
        this.say('+30 silver  ·  +1 mountain sage  ·  Healing draught')
      } else if (f.role === 'captain' || f.role === 'inquisitor') {
        s.gold += 18
        if (f.role === 'inquisitor') s.tonics++
        else s.herbs++
        this.gainXP(50)
        this.emit('float', { text: f.role === 'captain' ? 'CAPTAIN DEFEATED' : 'INQUISITOR DEFEATED', pos: f, tone: 'gold' })
        this.say('+18 silver  ·  ' + (f.role === 'inquisitor' ? '+1 Salt Tonic' : '+1 mountain sage'))
      } else {
        s.gold += 9
        this.gainXP(35)
        this.say('+9 silver  ·  Healing draught')
      }
      if (!this.duel) this.save()
    }
  }

  hurt(damage, attacker = null) {
    if (this.cd.evade || this.cd.bite || this.cd.hurt) return
    if (this.cd.deflect > 0 || this.cd.ward > 3.55) {
      this.cd.deflect = 0
      this.p.mp = Math.min(100, this.p.mp + 25)
      this.addSurge(32)
      this.fx('parry', this.p, attacker)
      this.emit('sound', 'chime')
      this.emit('hitstop', 0.085)
      this.emit('float', { text: 'PARRY!', pos: this.p, tone: 'gold' })
      if (attacker && attacker !== this.mentor && attacker.life > 0 && !attacker.kneel) {
        attacker.ice = Math.max(attacker.ice || 0, 2.0)
        attacker.iceBy = 'mara'
        attacker.stagger = 0.7
        this.hit(attacker, 35 * this.power, 'mara')
      }
      return
    }
    if (this.cd.ward) return
    const p = this.p
    this.cd.hurt = 0.48
    const sealedMult = attacker?.sealed > 0 ? 0.75 : 1
    const nextHp = p.hp - damage * sealedMult * (this.story.wear.body ? 0.75 : 1)
    if (nextHp <= 0 && this.coopSpar && attacker === this.mentor) {
      this.coopSpar = false
      p.hp = this.maxHP
      this.mentor.hp = this.veitMaxHP
      this.fx('pulse', this.mentor)
      this.emit('sound', 'bell')
      this.emit('float', { text: 'VEIT WINS SPAR!', pos: this.mentor, tone: 'gold' })
      this.say('✦ VEIT WINS THE FRIENDLY SPAR! Vitality restored.')
      return
    }
    if (nextHp <= 0 && this.coopConnected && !this.mentor.down) {
      p.hp = 1
      p.down = true
      p.downTimer = 30
      this.fx('hurt', p)
      this.emit('float', { text: 'DOWNED!', pos: p, tone: 'crit' })
      this.say('Mara is downed! Veit — approach and press E or cast Mending Tide (4) to revive.')
      return
    }
    p.hp = Math.max(0, nextHp)
    this.fx('hurt', p)
    if (!p.hp) this.emit('down')
  }

  hurtVeit(damage, attacker = null) {
    const m = this.mentor
    if (m.down || m.evade > 0 || m.hurtCd > 0 || this.cd.bite) return
    if (m.deflect > 0) {
      m.deflect = 0
      m.mp = Math.min(100, (m.mp || 100) + 25)
      this.emit('guestMp', { add: 25 })
      this.p.mp = Math.min(100, this.p.mp + 15)
      this.addSurge(32)
      this.fx('parry', m, attacker)
      this.emit('sound', 'chime')
      this.emit('hitstop', 0.08)
      this.emit('float', { text: 'VEIT PARRY!', pos: m, tone: 'gold' })
      if (attacker && attacker !== this.p && attacker.life > 0 && !attacker.kneel) {
        attacker.ice = Math.max(attacker.ice || 0, 2.2)
        attacker.iceBy = 'veit'
        attacker.stagger = 0.7
        this.hit(attacker, 36 * this.veitPower, 'veit')
      }
      return
    }
    if (m.ward > 0) return
    m.hurtCd = 0.48
    m.hit = 0.2
    const sealedMult = attacker?.sealed > 0 ? 0.75 : 1
    const mantleMit = this.story.veitWear?.back ? 0.85 : 1
    const nextHp = (m.hp || this.veitMaxHP) - damage * sealedMult * mantleMit
    if (nextHp <= 0 && this.coopSpar && attacker === this.p) {
      this.coopSpar = false
      this.p.hp = this.maxHP
      m.hp = this.veitMaxHP
      this.fx('pulse', this.p)
      this.emit('sound', 'bell')
      this.emit('float', { text: 'MARA WINS SPAR!', pos: this.p, tone: 'gold' })
      this.say('✦ MARA WINS THE FRIENDLY SPAR! Vitality restored.')
      return
    }
    if (!this.coopConnected) {
      // Solo Veit catches his breath with a brief Salt Barrier instead of dying unfairly
      if (nextHp <= 10) {
        m.hp = Math.round(this.veitMaxHP * 0.45)
        m.ward = 3.5
        m.aiRecover = 4.0
        this.fx('ward', m)
        this.emit('float', { text: 'SALT BARRIER', pos: m, tone: 'ward' })
      } else {
        m.hp = nextHp
      }
      return
    }
    if (nextHp <= 0) {
      m.hp = 1
      m.down = true
      m.downTimer = 30
      this.fx('hurt', m)
      this.emit('float', { text: 'VEIT DOWNED!', pos: m, tone: 'crit' })
      if (this.p.down) {
        this.p.down = false
        this.p.hp = 0
        this.emit('down')
      } else {
        this.say('Veit is downed! Mara — approach and press E or cast Bloom (4) to revive him.')
      }
      return
    }
    m.hp = nextHp
    this.fx('hurt', m)
  }

  steer(o, dx, dz) {
    const t = this.actorTerrain(o),
      inRoom = this.actorIndoors(o),
      [l, r, a, b] = this.world.bounds
    const x = inRoom ? o.x + dx : clamp(o.x + dx, l + 2, r - 2)
    const z = inRoom ? o.z + dz : clamp(o.z + dz, a + 2, b - 2)
    if (o.flying || !t.blocked(x, o.z, 0.33)) o.x = x
    if (o.flying || !t.blocked(o.x, z, 0.33)) o.z = z
  }

  move(dt) {
    const p = this.p,
      k = (key) => Number(this.keys.has(key)),
      flight = p.flying
    p.yaw += (k('ArrowLeft') - k('ArrowRight')) * dt * 2.35
    p.pitch = clamp(p.pitch + (k('ArrowDown') - k('ArrowUp')) * dt * 1.35, -0.32, 1.08)
    let w = k('KeyW') - k('KeyS'),
      d = k('KeyD') - k('KeyA')
    if (w || d) this.flyTo = null
    const auto = this.flyTo
    if (auto) {
      if (distance(p, auto) < 1.5) {
        this.flyTo = null
        this.say(this.active === 3 ? 'Hold F to burn the seals' : 'Over your mark  ·  V to land')
      } else {
        p.yaw = bearing(p, auto)
        p.pitch = 0.18 + 0.29 * clamp((90 - distance(p, auto)) / 90, 0, 1)
        w = 1
      }
    }
    const fast = k('ShiftLeft') || k('ShiftRight')
    p.move = d || w ? (fast ? 1 : 0.65) : 0
    if (p.move && !this.cd.evade) p.dir = p.yaw + Math.atan2(-d, w)
    if (flight && !p.move && !this.cd.fire) p.dir = p.yaw
    if (p.move || this.cd.evade) {
      const speed = flight
        ? (auto ? Math.min(54, distance(p, auto) * 3) : fast ? 56 : 30) * (this.cd.boost > 0 ? 1.24 : 1)
        : this.cd.evade
          ? 14
          : this.indoors
            ? 4.2
            : fast
              ? 9
              : 5.2
      this.steer(p, -Math.sin(p.dir) * speed * dt, -Math.cos(p.dir) * speed * dt)
    }
    if (flight) {
      const lift = k('Space') - k('KeyC')
      if (!auto) {
        if (lift < 0 && p.alt > this.clearance() + 2) {
          this.diveCharge = clamp((this.diveCharge || 0) + dt * 0.95, 0, 1)
        } else if (this.diveCharge > 0.35) {
          this.cd.boost = Math.max(this.cd.boost || 0, 1.35 * this.diveCharge)
          this.diveCharge = 0
          this.emit('sound', 'gust')
        } else {
          this.diveCharge = Math.max(0, (this.diveCharge || 0) - dt * 1.4)
        }
      }
      const target = auto ? Math.min(52, 12 + distance(p, auto) * 0.32) : p.alt + lift * dt * 23
      p.alt = clamp(auto ? p.alt + clamp(target - p.alt, -25 * dt, 25 * dt) : target, this.clearance(), 155)
    }
  }

  guestCommand(key) {
    const m = this.mentor
    if (m.hp <= 0 || m.down) return
    if (key === 'KeyE') {
      const inter = this.interactionFor(m)
      if (!inter) return this.say(this.reminder(m))
      if (inter[0] === 'revive') {
        this.emit('coopAction', { act: 'revive', x: m.x, z: m.z })
      } else {
        this.emit('coopAction', { act: 'interact', x: m.x, z: m.z, alt: m.alt || 0, dir: m.dir, home: !!m.home, interior: m.interior || null })
      }
      return
    }
    if (key === 'KeyH') {
      this.emit('coopAction', { act: 'cross', x: m.x, z: m.z })
      return
    }
    if (key === 'KeyG') {
      const now = this.time
      const dbl = now - this._lastRallyTap < 2.5
      this._lastRallyTap = dbl ? 0 : now
      this.emit('coopAction', { act: dbl ? 'rallyStep' : 'rallyCall', x: m.x, z: m.z, alt: m.alt || 0 })
      return
    }
    if (key === 'KeyN') {
      this.fx('trail', m, this.aimingFor(m))
      this.emit('coopAction', { act: 'ping', x: m.x, z: m.z, alt: m.alt || 0 })
      return
    }
    if (key === 'KeyT' && m.flying) {
      m.flyTo = m.flyTo ? null : { ...this.aimingFor(m) }
      this.say(m.flyTo ? 'Cinder follows your mark  ·  WASD to steer' : 'Free flight')
      return
    }
    if (key === 'KeyV') {
      if (this.actorIndoors(m) || (this.duel && sameZone(m, this.p))) return this.say('Cannot summon Cinder here.')
      if (m.flying && this.world.blocked(m.x, m.z, 0.6)) return this.say('Find clear ground to land.')
      m.flying = !m.flying
      m.alt = m.flying ? Math.max(14, this.clearanceAt(m.x, m.z)) : 0
      m.pitch = m.flying ? 0.19 : 0.17
      m.flyTo = null
      m.diveCharge = 0
      this.fx('pulse', m)
      this.emit('sound', m.flying ? 'takeoff' : 'land')
      this.emit('coopAction', { act: 'mount', flying: m.flying, alt: m.alt, x: m.x, z: m.z })
      this.say(m.flying ? 'Cinder answers Veit  ·  Space rise · C dive · X gust · T auto' : 'Landed  ·  V to summon Cinder')
      return
    }
    if (key === 'Space' && !m.flying && !this.cd.vDash) {
      this.cd.vDash = 1.0
      m.evade = 0.34
      m.dir = m.move ? m.dir : m.yaw
      this.fx('dodge', m)
      return
    }
    if (key === 'KeyQ' && !this.cd.v_potion && this.story.potions > 0 && (m.hp || 100) < this.veitMaxHP) {
      this.cd.v_potion = 1.2
      this.emit('coopAction', { act: 'potion', x: m.x, z: m.z })
      return
    }
    if (key === 'Digit5' && this.story.tonics > 0) {
      this.emit('coopAction', { act: 'tonic', x: m.x, z: m.z })
      return
    }
    if (key === 'Digit6' && this.story.oils > 0) {
      this.emit('coopAction', { act: 'oil', x: m.x, z: m.z })
      return
    }
    const weaponCd = m.flying ? 0.19 : this.veitWeapon[4]
    const actMap = {
      KeyF: ['bolt', 0, weaponCd],
      KeyX: ['deflect', m.flying ? 0 : 8, m.flying ? 1.8 : 1.25],
      Digit1: ['ember', 13, 0.58],
      Digit2: ['ice', 24, 4.0],
      Digit3: ['ward', 26, 9.0],
      Digit4: ['bloom', 34, 7.0],
      KeyR: ['reveal', 0, 2.4],
      KeyZ: ['ancient', 0, 1.2],
    }
    const entry = actMap[key]
    if (!entry) return
    const [act, cost, delay] = entry
    if (this.cd['v_' + act]) return
    if (this.actorIndoors(m) && ['bolt', 'ember', 'ice', 'ward'].includes(act)) return this.say('Leave battle arts for outside.')
    if (act === 'ancient') {
      const canChain = this.coopHarmonic && this.coopHarmonic.by === 'mara'
      if (!canChain && (this.story.surge || 0) < 100) {
        return this.say('Charge Ancient Magic (' + Math.floor(this.story.surge || 0) + '%) with combos & parries.')
      }
    }
    if (m.mp < cost) return this.say('Let your focus recover.')
    m.mp -= cost
    this.cd['v_' + act] = delay
    if (act === 'deflect' && m.flying) {
      m.gust = 0.44
      m.evade = Math.max(m.evade || 0, 0.44)
      m.boost = Math.max(m.boost || 0, 0.95)
      this.fx('dodge', m)
      this.emit('sound', 'gust')
    } else {
      m.cast = 0.46
      m.castType = act === 'bolt' ? 'ember' : act
      if (act === 'bolt' && m.flying) m.fire = 0.32
    }
    const target = this.guestLocked && this.alive(this.guestLocked, m) ? this.guestLocked.id : null
    this.emit('coopAction', { act, x: m.x, z: m.z, alt: m.alt || 0, dir: m.dir, flying: !!m.flying, targetId: target })
  }

  applyGuestState(msg) {
    const m = this.mentor
    if (!msg) return
    if (typeof msg.home === 'boolean' && msg.home === m.home && (msg.interior || null) === (m.interior || null)) {
      m.flying = !!msg.flying
      setRemoteTarget(m, msg.x, msg.z, msg.alt, msg.dir, msg.move, msg.yaw, this.time)
    } else if (msg.home === undefined) {
      // Backwards-compatible minimal state packet (e.g. unit tests)
      m.flying = !!msg.flying
      setRemoteTarget(m, msg.x, msg.z, msg.alt, msg.dir, msg.move, msg.yaw, this.time)
    }
    if (Number.isFinite(msg.cast) && msg.cast > m.cast) m.cast = msg.cast
    if (msg.castType) m.castType = msg.castType
    if (Number.isFinite(msg.evade)) m.evade = msg.evade
    if (Number.isFinite(msg.gust)) m.gust = msg.gust
    if (Number.isFinite(msg.fire)) m.fire = msg.fire
  }

  applyGuestAction(msg) {
    const m = this.mentor
    if (!msg || !msg.act) return
    const act = msg.act
    const sameClientZone =
      msg.home === undefined || (!!msg.home === !!m.home && (msg.interior || null) === (m.interior || null))
    if (sameClientZone && Number.isFinite(msg.x) && Number.isFinite(msg.z)) {
      const jump = Math.hypot(msg.x - m.x, msg.z - m.z)
      if (jump <= 18) {
        m.x = msg.x
        m.z = msg.z
        if (Number.isFinite(msg.alt)) m.alt = msg.alt
        if (Number.isFinite(msg.dir)) m.dir = msg.dir
        m._net = {
          x: m.x,
          z: m.z,
          alt: m.alt || 0,
          dir: m.dir || 0,
          yaw: m.yaw ?? null,
          move: m.move || 0,
          vx: 0,
          vz: 0,
          valt: 0,
          t: this.time,
        }
      } else {
        setRemoteTarget(m, msg.x, msg.z, msg.alt, msg.dir, m.move, null, this.time)
      }
    }
    if (act !== 'mount' && typeof msg.flying === 'boolean' && !this.actorIndoors(m) && !(this.duel && sameZone(m, this.p))) {
      m.flying = msg.flying
    }
    if (act === 'interact') return this.interactFor(m)
    if (act === 'cross') return this.crossFor(m)
    if (act === 'fastTravel') return this.fastTravelFor(msg.id, m)
    if (act === 'rallyCall') return this.coopRally('veit', false)
    if (act === 'rallyStep') return this.coopRally('veit', true)
    if (act === 'ping') return this.setCoopPing('veit', msg.x ?? m.x, msg.z ?? m.z, msg.alt || 0, msg.label || 'Veit pinged here')
    if (act === 'toggleSpar') return this.toggleSpar()
    if (act === 'equipVeit') return this.equipVeit(msg.id)
    if (act === 'buy') return buy(this, msg.id, true)
    if (act === 'craft') return this.craft(msg.id, m)
    if (act === 'revive') {
      if (this.p.down && sameZone(m, this.p) && distance(m, this.p) < 4.8) this.revivePartner('hero')
      return
    }
    if (act === 'potion') {
      if (this.story.potions > 0 && (m.hp || 100) < this.veitMaxHP) {
        this.story.potions--
        m.hp = Math.min(this.veitMaxHP, (m.hp || 100) + 60)
        this.fx('bloom', m)
        this.emit('float', { text: '+60 HP', pos: m, tone: 'heal' })
      }
      return
    }
    if (act === 'tonic') {
      if (this.story.tonics > 0) {
        this.story.tonics--
        m.tonic = 45
        this.fx('bloom', m)
        this.emit('sound', 'chime')
        this.emit('float', { text: 'SALT TONIC', pos: m, tone: 'gold' })
      }
      return
    }
    if (act === 'oil') {
      if (this.story.oils > 0) {
        this.story.oils--
        m.oil = 45
        this.fx('ice', m)
        this.emit('sound', 'equip')
        this.emit('float', { text: 'FROST OIL', pos: m, tone: 'ice' })
      }
      return
    }
    if (act === 'deflect') {
      if (m.flying) {
        m.gust = 0.44
        m.evade = Math.max(m.evade || 0, 0.44)
        m.boost = Math.max(m.boost || 0, 0.95)
        this.fx('dodge', m)
        this.emit('sound', 'gust')
        this.emit('float', { text: 'WING GUST', pos: m, tone: 'ice' })
        for (const f of this.targets(18, m)) {
          f.stagger = Math.max(f.stagger || 0, 0.8)
          this.hit(f, 16 * this.veitPower, 'veit')
          this.addSurge(10)
        }
        return
      }
      m.deflect = 0.58
      m.cast = 0.34
      m.castType = 'deflect'
      this.fx('deflect', m)
      return
    }
    if (act === 'mount') {
      if (this.actorIndoors(m) || (this.duel && sameZone(m, this.p))) return
      m.flying = !!msg.flying
      m.alt = m.flying ? Math.max(14, msg.alt || this.clearanceAt(m.x, m.z)) : 0
      this.fx('pulse', m)
      this.emit('sound', m.flying ? 'takeoff' : 'land')
      return
    }

    const lockedTarget =
      typeof msg.targetId === 'number' && this.enemies[msg.targetId] && this.alive(this.enemies[msg.targetId], m)
        ? this.enemies[msg.targetId]
        : null
    const pickFoe = (range) =>
      lockedTarget && distance(m, lockedTarget) < range ? lockedTarget : this.targets(range, m)[0] || null

    m.cast = 0.52
    m.castType = act === 'bolt' ? 'ember' : act

    if (act === 'bolt') {
      if (m.flying) {
        m.fire = 0.32
        let target = this.burnSealsFor(m)
        const f = pickFoe(42)
        if (!target && f) {
          target = f
          this.hit(f, 19 * (m.tonic > 0 ? 1.35 : 1), 'veit')
        }
        if (target) m.dir = bearing(m, target)
        this.fx('fire', m, target)
        return
      }
      // 3-Stage Salt Staff Cadence!
      m.combo = m.comboTimer > 0 ? (m.combo % 3) + 1 : 1
      m.comboTimer = 1.6
      const lance = m.combo === 3
      const baseDmg = (this.veitWeapon[3] + (this.story.veitUpgrade || 0) * 5) * (m.tonic > 0 ? 1.35 : 1)
      const f = pickFoe(this.veitWeapon[5])
      if (f) {
        m.dir = bearing(m, f)
        if (m.oil > 0) {
          f.ice = Math.max(f.ice || 0, 1.5)
          f.iceBy = 'veit'
        }
        if (lance) {
          f.attuned = 7
          f.stagger = Math.max(f.stagger || 0, 0.5)
          this.hit(f, baseDmg * 1.5 * this.veitPower, 'veit')
          for (const other of this.targets(6, f)) {
            if (other !== f) {
              other.attuned = 6
              this.hit(other, baseDmg * 0.65 * this.veitPower, 'veit')
            }
          }
          this.fx('pulse', f)
          this.emit('float', { text: '✦ RESONANT LANCE!', pos: f, tone: 'ice' })
          this.addSurge(16)
        } else {
          this.hit(f, baseDmg * this.veitPower, 'veit')
          this.addSurge(8)
        }
      } else if (this.coopSpar && sameZone(m, this.p) && distance(m, this.p) < 36) {
        m.dir = bearing(m, this.p)
        this.hurt(baseDmg * (lance ? 1.15 : 0.75), m)
        this.fx('bolt', m, this.p)
        return
      }
      this.fx('bolt', m, f)
    } else if (act === 'ember') {
      // Veit's Brine Seal (Rune Bolt + Twin Shatter detonate + Salt Seal debuff!)
      const runeBonus = (this.story.veitUpgrade || 0) * 4
      const f = pickFoe(44)
      if (f) {
        m.dir = bearing(m, f)
        const twin = f.ice > 0 && f.iceBy === 'mara'
        if (f.ice > 0) {
          f.ice = 0
          f.iceBy = null
          f.stagger = 0.6
          this.hit(f, ((twin ? 92 : 64) + runeBonus) * this.veitPower, 'veit')
          for (const other of this.targets(6, f)) {
            if (other !== f) this.hit(other, ((twin ? 30 : 22) + runeBonus * 0.5) * this.veitPower, 'veit')
          }
          this.fx('shatter', f)
          this.emit('hitstop', twin ? 0.085 : 0.06)
          this.emit('float', { text: twin ? 'TWIN SHATTER!' : 'SHATTER!', pos: f, tone: twin ? 'gold' : 'crit' })
          this.addSurge(twin ? 38 : 24)
        } else {
          f.sealed = 6.5
          this.hit(f, (28 + runeBonus) * this.veitPower, 'veit')
          this.emit('float', { text: 'BRINE SEAL', pos: f, tone: 'ward' })
          this.addSurge(12)
        }
      } else if (this.coopSpar && sameZone(m, this.p) && distance(m, this.p) < 36) {
        m.dir = bearing(m, this.p)
        this.hurt((24 + runeBonus * 0.6) * this.veitPower, m)
        this.fx('ember', m, this.p)
        return
      } else if (!this.actorIndoors(m)) {
        const br = braziers.find((b) => !this.story.braziers.includes(b.id) && distance(m, b) < 12)
        if (br) this.lightBrazier(br, m)
      }
      this.fx('ember', m, f)
    } else if (act === 'ice') {
      // Veit's Glacial Bind (18m wide alpine frost nova!)
      const runeBonus = (this.story.veitUpgrade || 0) * 4
      this.fx('ice', m)
      this.addSurge(10)
      for (const f of this.targets(18, m)) {
        f.ice = f.kind === 'boss' ? 0.95 : 3.8
        f.iceBy = 'veit'
        this.emit('float', { text: 'GLACIAL BIND', pos: f, tone: 'ice' })
        this.hit(f, (16 + runeBonus * 0.6) * this.veitPower, 'veit')
      }
      if (this.coopSpar && sameZone(m, this.p) && distance(m, this.p) < 14) {
        this.hurt(14 * this.veitPower, m)
      }
    } else if (act === 'bloom') {
      // Veit's Mending Tide (heals Veit + Mara within 22m + ranged revive up to 16m!)
      const healAmt = Math.round(44 * (this.story.veitWear?.neck ? 1.25 : 1))
      m.hp = Math.min(this.veitMaxHP, (m.hp || 100) + healAmt)
      this.fx('bloom', m)
      this.emit('float', { text: '+' + healAmt + ' HP', pos: m, tone: 'heal' })
      if (sameZone(m, this.p) && distance(m, this.p) < 22) {
        if (this.p.down && distance(m, this.p) < 16) {
          this.revivePartner('hero')
        } else if (!this.p.down) {
          this.p.hp = Math.min(this.maxHP, this.p.hp + healAmt)
          this.fx('bloom', this.p)
          this.emit('float', { text: '+' + healAmt + ' MENDING TIDE', pos: this.p, tone: 'heal' })
        }
      }
    } else if (act === 'ward') {
      // Veit's Sanctuary Ward (shields VEIT HIMSELF + Mara within 22m + restores Focus!)
      m.ward = 4.5
      m.mp = Math.min(100, (m.mp || 100) + 15)
      this.emit('guestMp', { add: 15 })
      this.fx('ward', m)
      this.emit('float', { text: 'SANCTUARY', pos: m, tone: 'ward' })
      if (sameZone(m, this.p) && distance(m, this.p) < 22) {
        this.cd.ward = Math.max(this.cd.ward || 0, 4.0)
        this.p.mp = Math.min(100, this.p.mp + 15)
        this.fx('ward', this.p)
        this.emit('float', { text: 'TWIN AEGIS', pos: this.p, tone: 'ward' })
      }
    } else if (act === 'reveal') {
      this.doRevealFor(m)
    } else if (act === 'ancient') {
      this.ancientMagic('veit')
    }
  }

  exportSnapshot() {
    const p = this.p,
      m = this.mentor,
      s = this.story
    return {
      t: 'snap',
      p: {
        x: p.x,
        z: p.z,
        alt: p.alt,
        dir: p.dir,
        yaw: p.yaw,
        move: p.move,
        hp: p.hp,
        mp: p.mp,
        flying: p.flying,
        home: p.home,
        interior: p.interior,
        down: !!p.down,
        downTimer: p.downTimer || 0,
      },
      mHp: m.hp,
      mMaxHp: this.veitMaxHP,
      mDown: !!m.down,
      mDownTimer: m.downTimer || 0,
      mWard: m.ward || 0,
      mDeflect: m.deflect || 0,
      mTonic: m.tonic || 0,
      mOil: m.oil || 0,
      mBoost: m.boost || 0,
      mGust: m.gust || 0,
      mCombo: m.combo || 0,
      mComboTimer: m.comboTimer || 0,
      mHit: m.hit || 0,
      mTeleport: this._mTeleport,
      cd: {
        attack: this.cd.attack || 0,
        cast: this.cd.cast || 0,
        evade: this.cd.evade || 0,
        ward: this.cd.ward || 0,
        deflect: this.cd.deflect || 0,
        bite: this.cd.bite || 0,
        fire: this.cd.fire || 0,
        hurt: this.cd.hurt || 0,
        reveal: this.cd.reveal || 0,
        tonic: this.cd.tonic || 0,
        oil: this.cd.oil || 0,
        gust: this.cd.gust || 0,
        boost: this.cd.boost || 0,
      },
      combo: this.combo,
      castType: this.castType || '',
      castDur: this.castDur || 0.48,
      duel: this.duel,
      shockwave: this.shockwave ? { x: this.shockwave.x, z: this.shockwave.z, r: this.shockwave.r, maxR: this.shockwave.maxR } : null,
      harmonic: this.coopHarmonic ? { ...this.coopHarmonic } : null,
      ping: this.coopPing ? { ...this.coopPing } : null,
      spar: !!this.coopSpar,
      story: {
        step: s.step,
        burn: s.burn,
        rings: s.rings,
        braziers: s.braziers,
        surge: s.surge,
        dragon: s.dragon,
        wear: s.wear,
        bag: s.bag,
        veitBag: s.veitBag,
        veitWear: s.veitWear,
        veitUpgrade: s.veitUpgrade,
        dead: s.dead,
        xp: s.xp,
        gold: s.gold,
        herbs: s.herbs,
        potions: s.potions,
        tonics: s.tonics,
        oils: s.oils,
        pages: s.pages,
        opened: s.opened,
        interiorsDone: s.interiorsDone,
        lamps: s.lamps,
        letters: s.letters,
        seen: s.seen,
        tamed: !!s.tamed,
        side: !!s.side,
        paid: !!s.paid,
        trained: !!s.trained,
        upgrade: s.upgrade || 0,
        ending: s.ending || null,
      },
      enemies: this.enemies.map((f) => [
        f.id,
        f.x,
        f.z,
        f.alt,
        f.dir,
        f.move,
        f.life,
        f.max,
        f.wind,
        f.ice,
        f.mark,
        f.shield ? 1 : 0,
        f.kneel ? 1 : 0,
        f.death || 0,
        f.swing,
        f.hit,
        f.aim?.x || 0,
        f.aim?.z || 0,
        f.aimVeit ? 1 : 0,
        f.aimVeit?.x || 0,
        f.aimVeit?.z || 0,
        f.sealed || 0,
        f.attuned || 0,
      ]),
    }
  }

  applyHostSnapshot(snap) {
    if (!snap || snap.t !== 'snap') return
    const prevPHome = this.p.home,
      prevPInt = this.p.interior
    const prevMHome = this.mentor.home,
      prevMInt = this.mentor.interior
    const ps = snap.p
    if (ps) {
      this.p.hp = ps.hp
      this.p.mp = ps.mp
      this.p.flying = !!ps.flying
      this.p.home = !!ps.home
      this.p.interior = ps.interior || null
      this.p.down = !!ps.down
      this.p.downTimer = ps.downTimer || 0
    }
    const maraRoomChanged = prevPHome !== this.p.home || prevPInt !== this.p.interior
    if (maraRoomChanged) this.p._net = null
    if (ps) setRemoteTarget(this.p, ps.x, ps.z, ps.alt, ps.dir, ps.move, ps.yaw, this.time)

    if (Number.isFinite(snap.mHp)) this.mentor.hp = snap.mHp
    if (Number.isFinite(snap.mMaxHp)) this.mentor.maxHp = snap.mMaxHp
    if (typeof snap.mDown === 'boolean') this.mentor.down = snap.mDown
    if (Number.isFinite(snap.mDownTimer)) this.mentor.downTimer = snap.mDownTimer
    if (Number.isFinite(snap.mWard)) this.mentor.ward = snap.mWard
    if (Number.isFinite(snap.mDeflect)) this.mentor.deflect = snap.mDeflect
    if (Number.isFinite(snap.mTonic)) this.mentor.tonic = snap.mTonic
    if (Number.isFinite(snap.mOil)) this.mentor.oil = snap.mOil
    if (Number.isFinite(snap.mBoost)) this.mentor.boost = snap.mBoost
    if (Number.isFinite(snap.mGust)) this.mentor.gust = snap.mGust
    if (Number.isFinite(snap.mCombo)) this.mentor.combo = snap.mCombo
    if (Number.isFinite(snap.mComboTimer)) this.mentor.comboTimer = snap.mComboTimer
    if (Number.isFinite(snap.mHit)) this.mentor.hit = snap.mHit

    Object.assign(this.cd, snap.cd)
    this.combo = snap.combo || 0
    this.castType = snap.castType || ''
    this.castDur = snap.castDur || 0.48
    this.inPit = !!snap.duel
    this.shockwave = snap.shockwave ? { ...snap.shockwave } : null
    this.coopHarmonic = snap.harmonic || null
    this.coopPing = snap.ping || null
    this.coopSpar = !!snap.spar
    if (snap.story) Object.assign(this.story, snap.story)
    if (Array.isArray(snap.enemies)) {
      for (const e of snap.enemies) {
        const f = this.enemies[e[0]]
        if (!f) continue
        f.life = e[6]
        f.max = e[7] || f.max
        f.wind = e[8]
        f.ice = e[9]
        f.mark = e[10]
        f.shield = !!e[11]
        f.kneel = !!e[12]
        f.death = e[13]
        f.swing = e[14]
        f.hit = e[15]
        if (f.wind > 0) {
          f.aim = { x: e[16], z: e[17] }
          f.aimVeit = e[18] ? { x: e[19], z: e[20] } : null
        } else {
          f.aimVeit = null
        }
        f.sealed = e[21] || 0
        f.attuned = e[22] || 0
        setRemoteTarget(f, e[1], e[2], e[3], e[4], e[5], null, this.time)
      }
    }

    // Apply authoritative teleport/zone change for Veit ONLY on initial connect or explicit Veit zone/rally action!
    const mt = snap.mTeleport
    if (mt && mt.seq !== this._lastMTeleportSeq) {
      this._lastMTeleportSeq = mt.seq
      this._coopSynced = true
      Object.assign(this.mentor, {
        x: mt.x,
        z: mt.z,
        alt: mt.alt || 0,
        yaw: Number.isFinite(mt.yaw) ? mt.yaw : this.mentor.yaw,
        dir: Number.isFinite(mt.dir) ? mt.dir : this.mentor.dir,
        home: !!mt.home,
        interior: mt.interior || null,
        flying: !!mt.flying,
        flyTo: null,
      })
    } else if (!this._coopSynced) {
      // First snapshot from a host without an explicit mTeleport (e.g. unit test)
      this._coopSynced = true
      this.mentor.home = !!this.p.home
      this.mentor.interior = this.p.interior || null
      this.mentor.flying = false
      this.mentor.alt = 0
      const pos = this.p.home
        ? this.loc.mentor
        : this.p.interior && this.interiors[this.p.interior]
          ? pair(this.interiors[this.p.interior].spots.mentor)
          : this.clear(this.p.x + 1.8, this.p.z + 1.2)
      Object.assign(this.mentor, pos)
    }

    const veitRoomChanged = prevMHome !== this.mentor.home || prevMInt !== this.mentor.interior
    if (veitRoomChanged) {
      for (const f of this.enemies) f._net = null
      this.emit('world')
    }
  }

  clearNetInterpolation() {
    this.p._net = null
    this.mentor._net = null
    this._coopSynced = false
    this._lastMTeleportSeq = 0
    this.coopHarmonic = null
    this.coopPing = null
    this.coopSpar = false
    for (const f of this.enemies) f._net = null
  }

  interpolateRemote(dt) {
    if (this.coopRole === 'host' && this.coopConnected) {
      stepRemote(this.mentor, dt, this.time, 20)
      this.mentor.cast = Math.max(0, (this.mentor.cast || 0) - dt)
      this.mentor.evade = Math.max(0, (this.mentor.evade || 0) - dt)
      this.mentor.fire = Math.max(0, (this.mentor.fire || 0) - dt)
    } else if (this.coopRole === 'guest') {
      stepRemote(this.p, dt, this.time, 20)
      for (const k of ['attack', 'cast', 'evade', 'bite', 'hurt', 'fire']) {
        if (this.cd[k] > 0) this.cd[k] = Math.max(0, this.cd[k] - dt)
      }
      for (const f of this.enemies) {
        if (f._net) stepRemote(f, dt, this.time, 18)
        if (f.swing > 0) f.swing = Math.max(0, f.swing - dt)
        if (f.hit > 0) f.hit = Math.max(0, f.hit - dt)
        if (f.death > 0) f.death = Math.max(0, f.death - dt)
      }
    }
  }

  moveGuest(dt) {
    const m = this.mentor,
      k = (key) => Number(this.keys.has(key)),
      flight = !!m.flying
    m.yaw += (k('ArrowLeft') - k('ArrowRight')) * dt * 2.35
    m.pitch = clamp(m.pitch + (k('ArrowDown') - k('ArrowUp')) * dt * 1.35, -0.32, 1.08)
    if (m.down) {
      m.move = 0
      return
    }
    let w = k('KeyW') - k('KeyS'),
      d = k('KeyD') - k('KeyA')
    if (w || d) m.flyTo = null
    const auto = m.flyTo
    if (auto && flight) {
      if (distance(m, auto) < 1.5) {
        m.flyTo = null
        this.say(this.active === 3 ? 'Hold F to burn the seals with Cinder' : 'Over your mark  ·  V to land')
      } else {
        m.yaw = bearing(m, auto)
        m.pitch = 0.18 + 0.29 * clamp((90 - distance(m, auto)) / 90, 0, 1)
        w = 1
      }
    }
    const fast = k('ShiftLeft') || k('ShiftRight')
    m.move = d || w ? (fast ? 1 : 0.65) : 0
    if (m.move && !(m.evade > 0)) m.dir = m.yaw + Math.atan2(-d, w)
    if (flight && !m.move && !(m.fire > 0)) m.dir = m.yaw
    if (m.move || m.evade > 0) {
      const speed = flight
        ? (auto ? Math.min(54, distance(m, auto) * 3) : fast ? 56 : 30) * (m.boost > 0 ? 1.24 : 1)
        : m.evade > 0
          ? 14
          : this.actorIndoors(m)
            ? 4.2
            : fast
              ? 9
              : 5.2
      this.steer(m, -Math.sin(m.dir) * speed * dt, -Math.cos(m.dir) * speed * dt)
    }
    if (flight) {
      const lift = k('Space') - k('KeyC')
      if (!auto) {
        if (lift < 0 && (m.alt || 14) > this.clearanceAt(m.x, m.z) + 2) {
          m.diveCharge = clamp((m.diveCharge || 0) + dt * 0.95, 0, 1)
        } else if ((m.diveCharge || 0) > 0.35) {
          m.boost = Math.max(m.boost || 0, 1.35 * m.diveCharge)
          m.diveCharge = 0
          this.emit('sound', 'gust')
        } else {
          m.diveCharge = Math.max(0, (m.diveCharge || 0) - dt * 1.4)
        }
      }
      const target = auto ? Math.min(52, 12 + distance(m, auto) * 0.32) : (m.alt || 14) + lift * dt * 23
      m.alt = clamp(auto ? (m.alt || 14) + clamp(target - (m.alt || 14), -25 * dt, 25 * dt) : target, this.clearanceAt(m.x, m.z), 155)
    }
    const mpRate = (this.story.veitWear?.back ? 18 : 11) * (m.tonic > 0 ? 1.35 : 1)
    m.mp = Math.min(100, (m.mp || 100) + dt * mpRate)
    m.evade = Math.max(0, (m.evade || 0) - dt)
    m.cast = Math.max(0, (m.cast || 0) - dt)
    m.fire = Math.max(0, (m.fire || 0) - dt)
    m.boost = Math.max(0, (m.boost || 0) - dt)
    m.gust = Math.max(0, (m.gust || 0) - dt)
    for (const id in this.cd) if (id.startsWith('v')) this.cd[id] = Math.max(0, this.cd[id] - dt)
    if (this.keys.has('KeyF')) this.guestCommand('KeyF')
  }

  checkOutdoorActor(actor, dt) {
    const s = this.story
    const isVeit = actor === this.mentor
    if (actor.flying) {
      for (let i = 0; i < skyRings.length; i++) {
        if (s.rings.includes(i)) continue
        const [rx, rz, rAlt] = skyRings[i]
        if (Math.hypot(actor.x - rx, actor.z - rz, (actor.alt || 0) - rAlt) < 6.8) {
          s.rings.push(i)
          actor.mp = 100
          if (isVeit) actor.boost = 2.5
          else this.cd.boost = 2.5
          this.addSurge(25)
          this.gainXP(30)
          this.emit('sound', 'chime')
          this.fx('pulse', actor)
          this.emit('float', { text: 'SKY RING ' + s.rings.length + '/' + skyRings.length, pos: actor, tone: 'gold' })
          this.say('Sky Ring  ·  ' + s.rings.length + '/' + skyRings.length)
          this.save()
        }
      }
    } else {
      for (const id in places) {
        if (!s.seen.includes(id) && distance(actor, at(id)) < 14) {
          s.seen.push(id)
          this.gainXP(25)
          this.say(places[id][0] + '  ·  Discovered')
        }
      }
      if (!isVeit && !this.combat) {
        for (const npc of villagers) {
          if (distance(actor, npc) < 7.2 && (!this.barkCd[npc.name] || this.time - this.barkCd[npc.name] > 32)) {
            this.barkCd[npc.name] = this.time
            this.emit('bark', npc.name)
            break
          }
        }
      }
    }
  }

  tickSoloVeit(dt) {
    const p = this.p,
      m = this.mentor,
      s = this.story
    m.cd = Math.max(0, (m.cd || 0) - dt)
    m.cast = Math.max(0, (m.cast || 0) - dt)
    m.evade = Math.max(0, (m.evade || 0) - dt)
    m.fire = Math.max(0, (m.fire || 0) - dt)
    m.aiScoutCd = Math.max(0, (m.aiScoutCd || 0) - dt)
    m.aiHealCd = Math.max(0, (m.aiHealCd || 0) - dt)
    m.aiFreezeCd = Math.max(0, (m.aiFreezeCd || 0) - dt)
    m.aiWardCd = Math.max(0, (m.aiWardCd || 0) - dt)
    m.aiRecover = Math.max(0, (m.aiRecover || 0) - dt)
    m.aiStrafeTimer = (m.aiStrafeTimer || 0) - dt
    if (m.aiStrafeTimer <= 0) {
      m.aiStrafe = Math.random() < 0.5 ? -1 : 1
      m.aiStrafeTimer = 1.6 + Math.random() * 1.8
    }
    m.move = 0
    if (!s.following || s.veitStance === 'hold') {
      m.flying = false
      m.alt = 0
      return
    }

    // Autonomous Dragon Wingman Flight once Cinder is tamed!
    if (p.flying) {
      if (s.tamed) {
        m.flying = true
        const wingAngle = p.dir + Math.PI * 0.62
        const tx = p.x + Math.sin(wingAngle) * 11
        const tz = p.z + Math.cos(wingAngle) * 11
        const tAlt = Math.max(this.clearanceAt(tx, tz), p.alt + 2.5)
        const k = 1 - Math.exp(-dt * 3.8)
        m.x += (tx - m.x) * k
        m.z += (tz - m.z) * k
        m.alt = (m.alt || p.alt) + (tAlt - (m.alt || p.alt)) * k
        m.dir = lerpAngle(m.dir, p.dir, 1 - Math.exp(-dt * 5))
        m.move = Math.max(0.5, p.move)
        const skyFoe = this.targets(42, m)[0]
        if (skyFoe && m.cd <= 0) {
          m.cd = 2.6
          m.fire = 0.4
          m.dir = bearing(m, skyFoe)
          this.fx('fire', m, skyFoe)
          this.hit(skyFoe, 14, 'veit')
        }
      } else {
        m.flying = false
        m.alt = 0
      }
      return
    }
    if (m.flying) {
      m.flying = false
      m.alt = 0
    }

    // Evade incoming telegraphed blasts!
    for (const f of this.enemies) {
      if (!this.alive(f, m) || !f.wind || !f.aim) continue
      const danger = distance(m, f.aim) < (f.kind === 'boss' ? 5.2 : 3.2)
      if (danger && m.evade <= 0) {
        m.evade = 0.34
        m.dir = bearing(f.aim, m)
        this.fx('dodge', m)
        break
      }
    }
    if (m.evade > 0) {
      m.move = 1
      this.steer(m, -Math.sin(m.dir) * dt * 12, -Math.cos(m.dir) * dt * 12)
      return
    }

    const guardMode = s.veitStance === 'guard'
    const threat = this.targets(26, m)[0] || this.targets(22, p)[0]

    // Proactive Support: Heal Mara when hurt & Ward in danger!
    const healThreshold = guardMode ? 0.62 : 0.45
    if (p.hp < this.maxHP * healThreshold && m.aiHealCd <= 0 && distance(m, p) < 20) {
      m.aiHealCd = 16
      m.cast = 0.55
      m.castType = 'bloom'
      p.hp = Math.min(this.maxHP, p.hp + 28)
      this.fx('bloom', p)
      this.emit('float', { text: '+28 VEIT HEAL', pos: p, tone: 'heal' })
      this.say('Veit weaves Mending Tide to restore your strength!')
      return
    }
    if (threat && m.aiWardCd <= 0 && distance(m, p) < 16 && (guardMode || p.hp < this.maxHP * 0.35 || this.duel)) {
      m.aiWardCd = 22
      m.cast = 0.5
      m.castType = 'ward'
      m.ward = 3.5
      this.cd.ward = Math.max(this.cd.ward || 0, 2.6)
      this.fx('ward', p)
      this.fx('ward', m)
      this.emit('float', { text: 'VEIT AEGIS', pos: p, tone: 'ward' })
      return
    }

    // Tactical Combat AI: flank, maintain caster range, detonate Mara's freeze or freeze foes for Mara!
    if (threat && (!this.duel || threat.life > 30) && m.aiRecover <= 0) {
      const df = distance(m, threat)
      const desiredMin = guardMode ? 5.5 : 7.5
      const desiredMax = guardMode ? 11 : 14
      if (df < desiredMin) {
        // Backstep / kite away from melee threat
        m.move = 0.85
        m.dir = bearing(threat, m) + m.aiStrafe * 0.45
        this.steer(m, -Math.sin(m.dir) * dt * 5.8, -Math.cos(m.dir) * dt * 5.8)
      } else if (df > desiredMax) {
        m.move = 0.78
        m.dir = bearing(m, threat)
        this.steer(m, -Math.sin(m.dir) * dt * 6.0, -Math.cos(m.dir) * dt * 6.0)
      } else {
        // Subtle flanking strafe around foe
        m.move = 0.52
        const flank = bearing(m, threat) + m.aiStrafe * (Math.PI / 2)
        m.dir = bearing(m, threat)
        this.steer(m, -Math.sin(flank) * dt * 3.0, -Math.cos(flank) * dt * 3.0)
      }

      if (m.cd <= 0) {
        m.dir = bearing(m, threat)
        // 1) If Mara froze an enemy -> Detonate TWIN SHATTER!
        const frozenByMara = this.targets(26, m).find((f) => f.ice > 0 && f.iceBy === 'mara')
        if (frozenByMara) {
          frozenByMara.ice = 0
          frozenByMara.iceBy = null
          m.cast = 0.62
          m.castType = 'ember'
          m.cd = 2.6
          this.fx('ember', m, frozenByMara)
          this.fx('shatter', frozenByMara)
          this.hit(frozenByMara, 48 * this.veitPower, 'veit')
          this.emit('float', { text: 'TWIN SHATTER!', pos: frozenByMara, tone: 'gold' })
          this.addSurge(20)
          return
        }
        // 2) Proactive Glacial Bind to set up Mara's Shatter after opening engagement!
        if (m.aiFreezeCd <= 0 && (m.combo || 0) >= 1 && !threat.ice && df < 14 && threat.kind !== 'boss') {
          m.aiFreezeCd = 11
          m.cast = 0.62
          m.castType = 'ice'
          m.cd = 2.4
          threat.ice = 3.2
          threat.iceBy = 'veit'
          this.fx('ice', m)
          this.emit('float', { text: 'VEIT FREEZE · 1!', pos: threat, tone: 'ice' })
          this.hit(threat, 12, 'veit')
          return
        }
        // 3) 3-hit Salt Staff Cadence (primes attuned on 3rd bolt!)
        m.combo = (m.combo || 0) % 3 + 1
        const lance = m.combo === 3
        m.cast = 0.65
        m.castType = 'ember'
        m.cd = 2.4
        this.fx('bolt', m, threat)
        if (lance) {
          threat.attuned = 6
          this.emit('float', { text: 'ATTUNED!', pos: threat, tone: 'ice' })
        }
        this.hit(threat, lance ? 18 : 10, 'veit')
      }
      return
    }

    // Out-of-Combat Autonomous Exploration & Curiosity ("Own Will")
    const dHero = distance(m, p)
    if (dHero > 34) {
      this.call(true)
      return
    }
    // Look for interesting nearby landmarks/caches/braziers/pages in Free Will stance
    if (!guardMode && dHero < 18 && p.move < 0.7 && !this.duel) {
      let interest = null
      for (const br of braziers) {
        if (!s.braziers.includes(br.id) && distance(p, br) < 22) {
          interest = { x: br.x, z: br.z, msg: 'Veit inspects an unlit Salt Brazier nearby.' }
          break
        }
      }
      if (!interest) {
        for (const it of this.items) {
          if (!s.opened.includes(it.i) && distance(p, it) < 22) {
            interest = {
              x: it.x,
              z: it.z,
              msg: it.id === 'letter' ? 'Veit senses veiled wax nearby — try Revelio (R).' : 'Veit spots an unopened cache nearby.',
            }
            break
          }
        }
      }
      if (interest) {
        const di = distance(m, interest)
        if (di > 2.4) {
          m.move = 0.62
          m.dir = bearing(m, interest)
          this.steer(m, -Math.sin(m.dir) * dt * 4.4, -Math.cos(m.dir) * dt * 4.4)
        } else {
          m.dir = bearing(m, interest)
          if (m.aiScoutCd <= 0) {
            m.aiScoutCd = 26
            this.fx('pulse', interest)
            this.say(interest.msg)
          }
        }
        return
      }
    }

    // Natural smooth companion pacing (no harsh rubber-banding!)
    const followDist = guardMode ? 2.8 : 4.8
    if (dHero > followDist) {
      m.move = dHero > 12 ? 0.95 : 0.72
      const flankPos = { x: p.x + 2.0 * Math.cos(p.yaw), z: p.z - 2.0 * Math.sin(p.yaw) }
      m.dir = bearing(m, flankPos)
      const spd = dHero > 12 ? 8.2 : 5.8
      this.steer(m, -Math.sin(m.dir) * dt * spd, -Math.cos(m.dir) * dt * spd)
    } else if (!m.cast && dHero < 3.2 && p.move < 0.05) {
      m.dir = lerpAngle(m.dir, bearing(m, p), 1 - Math.exp(-dt * 4))
    }
  }

  tick(dt) {
    if (this.coopRole === 'guest') {
      this.time += dt
      this.moveGuest(dt)
      this.interpolateRemote(dt)
      if (this.coopHarmonic) {
        this.coopHarmonic.timer -= dt
        if (this.coopHarmonic.timer <= 0) this.coopHarmonic = null
      }
      if (this.coopPing) {
        this.coopPing.timer -= dt
        if (this.coopPing.timer <= 0) this.coopPing = null
      }
      return
    }

    if (this.p.down && this.coopConnected && this.mentor.down) {
      this.p.down = false
      this.p.hp = 0
      this.emit('down')
      return
    }
    if (this.p.hp <= 0) return
    this.time += dt
    const p = this.p,
      s = this.story,
      m = this.mentor,
      cd = this.cd

    const biting = cd.bite
    for (const id in cd) cd[id] = Math.max(0, cd[id] - dt)
    for (const k of ['deflect', 'ward', 'hurtCd', 'tonic', 'oil', 'boost', 'gust', 'hit', 'comboTimer']) {
      if (m[k] > 0) m[k] = Math.max(0, m[k] - dt)
    }
    if (this.buffer) {
      this.buffer.ttl -= dt
      if (this.buffer.ttl <= 0 || biting || p.down || this.indoors) {
        this.buffer = null
      } else {
        const bk = this.buffer.key
        const ready =
          (bk === 'KeyF' && !cd.attack) ||
          (bk === 'Space' && !cd.dash) ||
          (bk === 'KeyX' && !cd.deflectLock)
        if (ready) {
          this.buffer = null
          this.command(bk)
        }
      }
    }
    if (this.shockwave && !this.inDialog) {
      const sw = this.shockwave
      sw.r += dt * 15.5
      if (!this.duel || biting || sw.r >= sw.maxR) {
        this.shockwave = null
      } else {
        if (!p.down && !this.actorIndoors(p) && !sw.hitHero && Math.abs(distance(p, sw) - sw.r) < 1.35) {
          sw.hitHero = true
          this.hurt(24, this.boss)
        }
        if (
          this.coopConnected &&
          !m.down &&
          !this.actorIndoors(m) &&
          !sw.hitVeit &&
          Math.abs(distance(m, sw) - sw.r) < 1.35
        ) {
          sw.hitVeit = true
          this.hurtVeit(24, this.boss)
        }
      }
    }
    if (!m.comboTimer) m.combo = 0
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt)
      if (!this.comboTimer) this.combo = 0
    }
    if (this.coopHarmonic) {
      this.coopHarmonic.timer -= dt
      if (this.coopHarmonic.timer <= 0) this.coopHarmonic = null
    }
    if (this.coopPing) {
      this.coopPing.timer -= dt
      if (this.coopPing.timer <= 0) this.coopPing = null
    }
    if (this.coopConnected && !this.inDialog) {
      if (p.down) {
        p.downTimer = Math.max(0, (p.downTimer || 30) - dt)
        if (p.downTimer <= 0) {
          if (this.duel) {
            p.down = false
            p.hp = 0
            this.emit('down')
            return
          }
          p.down = false
          p.hp = Math.round(this.maxHP * 0.35)
          cd.ward = 2.5
          this.fx('bloom', p)
          this.emit('float', { text: 'SECOND WIND', pos: p, tone: 'heal' })
          this.say('Second wind  ·  Mara catches her breath')
        }
      }
      if (m.down) {
        m.downTimer = Math.max(0, (m.downTimer || 30) - dt)
        if (m.downTimer <= 0) {
          if (this.duel) {
            p.down = false
            m.down = false
            p.hp = 0
            this.emit('down')
            return
          }
          m.down = false
          m.hp = Math.round(this.veitMaxHP * 0.35)
          m.ward = 2.5
          this.fx('bloom', m)
          this.emit('float', { text: 'SECOND WIND', pos: m, tone: 'heal' })
          this.say('Second wind  ·  Veit catches his breath')
        }
      }
    }

    if (biting) {
      this.shockwave = null
      if (!cd.bite) {
        const wasRematch = this.rematch
        this.boss.life = 0
        this.boss.death = 1
        if (!s.dead.includes(this.boss.id)) s.dead.push(this.boss.id)
        this.inPit = false
        this.rematch = false
        cd.combat = 0
        if (m.down) {
          m.down = false
          m.downTimer = 0
          m.hp = Math.max(m.hp || 0, Math.round(this.veitMaxHP * 0.6))
        }
        if (wasRematch) {
          s.gold += 60
          this.gainXP(100)
          this.emit('sound', 'bell')
          this.say('Echo of Ruprecht vanquished  ·  +60 silver · +100 XP')
          this.save()
        } else {
          s.gold += 50
          this.advance(9, false)
          this.emit('scene', 9)
        }
      }
      return
    }

    p.mp = Math.min(100, p.mp + dt * (s.wear.back ? 16 : 8) * (cd.tonic > 0 ? 1.35 : 1))
    const regenRate = 2 + (s.braziers?.length || 0) * 0.4
    if (!this.combat && !p.down) p.hp = Math.min(this.maxHP, p.hp + dt * regenRate)
    if (!this.combat && !m.down) m.hp = Math.min(this.veitMaxHP, (m.hp || this.veitMaxHP) + dt * regenRate)

    if (this.p.down) {
      this.p.move = 0
    } else {
      this.move(dt)
      if (this.keys.has('KeyF')) this.attack()
    }

    if (this.coopRole === 'host' && this.coopConnected) {
      this.interpolateRemote(dt)
    }

    const maraOut = !this.actorIndoors(p)
    const veitOut = this.coopConnected && !this.actorIndoors(m)
    if (!maraOut && !veitOut) return

    if (maraOut) this.checkOutdoorActor(p, dt)
    if (veitOut) this.checkOutdoorActor(m, dt)

    // Boss duel entry & reset checks (either Mara or Veit can trigger when arriving on foot)
    const maraEntered = maraOut && !p.flying && distance(p, this.boss.base) < 32
    const veitEntered = veitOut && !m.flying && distance(m, this.boss.base) < 28
    if (this.active === 8 && !this.duel && (maraEntered || veitEntered)) {
      this.inPit = true
      this.pin = null
      this.coopSpar = false
      // Scale Ruprecht for 2-player co-op challenge!
      const targetMax = this.coopConnected ? 740 : 520
      if (this.boss.max !== targetMax && this.boss.life === this.boss.max) {
        this.boss.max = this.boss.life = targetMax
      }
      this.emit('scene', 8)
      if (this.coopConnected) {
        if (maraEntered && (!veitOut || distance(m, this.boss.base) > 42)) {
          this.say('Mara entered the Eighth Furnace! Press G twice to Salt-Step to the fight!', 'guest')
        } else if (veitEntered && (!maraOut || distance(p, this.boss.base) > 42)) {
          this.say('Veit entered the Eighth Furnace! Press G twice to Salt-Step to the fight!', 'host')
        }
      }
      return
    }
    if (this.duel) {
      const maraInPit = maraOut && distance(p, this.boss.base) <= 36
      const veitInPit = veitOut && distance(m, this.boss.base) <= 36
      if (!maraInPit && !veitInPit) {
        this.inPit = false
        const wasRematch = this.rematch
        this.rematch = false
        this.shockwave = null
        if (wasRematch) {
          this.boss.life = 0
          this.say('You left the Furnace Rematch.')
        } else {
          const bossSpot = this.clear(-1000, -140)
          const bossId = this.boss.id
          Object.assign(this.boss, foe('boss', bossSpot.x, bossSpot.z, 520, 8), {
            id: bossId,
            base: { ...bossSpot },
            kneel: false,
            shield: false,
            phase: 0,
          })
          this.say('You fled the furnace. Ruprecht has recovered.')
        }
      }
    }

    if (!(this.coopRole === 'host' && this.coopConnected) && maraOut) {
      this.tickSoloVeit(dt)
    }

    for (const f of this.enemies) {
      if (f.death) f.death = Math.max(0, f.death - dt)
      if (!this.inDialog && this.alive(f)) this.enemy(f, dt)
    }
  }

  pickEnemyTarget(f) {
    const candidates = []
    if (!this.actorIndoors(this.p) && !this.p.down && this.p.hp > 0) {
      candidates.push({ actor: this.p, d: distance(f, this.p), aggro: f.aggroHero || 0 })
    }
    if (this.coopConnected && !this.actorIndoors(this.mentor) && !this.mentor.down && (this.mentor.hp || 0) > 0) {
      candidates.push({ actor: this.mentor, d: distance(f, this.mentor), aggro: f.aggroVeit || 0 })
    } else if (!this.coopConnected && this.story.following && !this.actorIndoors(this.p) && !this.p.flying && (f.aggroVeit || 0) > (f.aggroHero || 0) + 25) {
      // Solo Veit can briefly draw aggro when blasting hard
      candidates.push({ actor: this.mentor, d: distance(f, this.mentor), aggro: f.aggroVeit || 0 })
    }
    if (!candidates.length) return null
    if (candidates.length === 1) return candidates[0]
    // Score by proximity + accumulated threat
    candidates.sort((a, b) => a.d - a.aggro * 0.08 - (b.d - b.aggro * 0.08))
    return candidates[0]
  }

  enemy(f, dt) {
    const boss = f.kind === 'boss',
      wild = f.kind === 'wild'
    f.hit = Math.max(0, f.hit - dt)
    f.mark = Math.max(0, f.mark - dt)
    f.ice = Math.max(0, f.ice - dt)
    f.sealed = Math.max(0, (f.sealed || 0) - dt)
    f.attuned = Math.max(0, (f.attuned || 0) - dt)
    f.stagger = Math.max(0, (f.stagger || 0) - dt)
    f.swing = Math.max(0, f.swing - dt)
    f.aggroHero = Math.max(0, (f.aggroHero || 0) - dt * 6)
    f.aggroVeit = Math.max(0, (f.aggroVeit || 0) - dt * 6)
    f.move = 0
    if (f.kneel || f.ice || f.stagger || (boss && !this.duel) || (this.coopSpar && !boss)) return
    f.cd -= dt

    const picked = this.pickEnemyTarget(f)
    if (!picked) return
    const tgt = picked.actor
    const d = picked.d
    const tgtIsVeit = tgt === this.mentor
    const hurtTarget = (amt) => (tgtIsVeit ? this.hurtVeit(amt, f) : this.hurt(amt, f))

    if (wild) {
      const a = this.time * 0.36 + f.id
      f.x = f.base.x + 13 * Math.cos(a)
      f.z = f.base.z + 13 * Math.sin(a)
      f.alt = 14 + 4 * Math.sin(a * 2)
      f.dir = d < 48 ? bearing(f, tgt) : Math.PI - a
      if (d < 44 && Math.abs(f.alt - (tgt.alt || 0)) < 36) {
        this.cd.combat = 2.5
        if (f.cd > 0 && f.cd <= 0.65) {
          f.wind = f.cd
          f.aim = { x: tgt.x, z: tgt.z }
          if (!f.glintSent) {
            f.glintSent = true
            this.emit('sound', 'telegraph')
          }
        } else if (f.cd <= 0) {
          f.cd = 3.3
          f.wind = 0
          f.glintSent = false
          f.swing = 0.75
          this.fx('fire', f, tgt)
          hurtTarget(14)
        }
      } else {
        f.wind = 0
        f.glintSent = false
      }
      return
    }

    if (!boss && (d > 22 || tgt.flying || distance(f, f.base) > 28)) {
      f.wind = 0
      if (distance(f, f.base) > 1) {
        f.dir = bearing(f, f.base)
        f.move = 0.5
        this.steer(f, -Math.sin(f.dir) * dt * 3, -Math.cos(f.dir) * dt * 3)
      }
      return
    }

    this.cd.combat = 3
    f.dir = bearing(f, tgt)

    // Salt Inquisitor occasionally raises a salt shield (shatterable with Revelio!)
    if (f.role === 'inquisitor' && !f.shield && f.life < f.max * 0.65 && !f.didShield) {
      f.didShield = true
      f.shield = true
      this.fx('ward', f)
      this.emit('float', { text: 'SALT WARD · R', pos: f, tone: 'ward' })
    }

    if (f.wind > 0) {
      f.wind = Math.max(0, f.wind - dt)
      if (f.wind > 0 && f.wind <= 0.48 && !f.glintSent) {
        f.glintSent = true
        this.emit('sound', 'telegraph')
      }
      if (!f.wind) {
        f.glintSent = false
        f.swing = 0.55
        if (boss) {
          if (f.phase && ((f.waveCount = (f.waveCount || 0) + 1) % 3 === 0)) {
            this.shockwave = { x: f.x, z: f.z, r: 1.6, maxR: 22, hitHero: false, hitVeit: false }
            this.fx('blast', f)
            this.emit('sound', 'shockwave')
            this.emit('float', { text: 'MOLTEN WAVE · SPACE/X', pos: f, tone: 'crit' })
          } else {
            this.fx('blast', f.aim)
            if (f.aimVeit) {
              this.fx('blast', f.aimVeit)
              const other = tgtIsVeit ? this.p : this.mentor
              if (!other.down && distance(other, f.aimVeit) < 4.6) {
                if (other === this.mentor) this.hurtVeit(24, f)
                else this.hurt(24, f)
              }
            }
          }
        } else if (f.rangedShot) {
          f.rangedShot = false
          this.fx('bolt', f, tgt)
        }
        const hitRad = boss ? 4.8 : f.role === 'captain' ? 3.2 : 2.6
        const dmg = boss ? (f.phase ? 32 : 25) : f.role === 'captain' ? 16 : 11
        if (!(boss && f.phase && f.waveCount % 3 === 0)) {
          if (distance(tgt, f.aim) < hitRad) hurtTarget(dmg)
          // Splash check on the other player if standing inside the blast ring!
          if (this.coopConnected) {
            const bystander = tgtIsVeit ? this.p : this.mentor
            if (sameZone(tgt, bystander) && !bystander.down && distance(bystander, f.aim) < hitRad) {
              if (bystander === this.mentor) this.hurtVeit(dmg, f)
              else this.hurt(dmg, f)
            }
          }
        }
        f.cd = boss ? (f.phase ? 0.85 : 1.55) : f.ranged ? 2.1 : f.role === 'captain' ? 1.85 : 1.6
      }
    } else if (f.cd <= 0 && (boss || d < (f.role === 'captain' ? 2.7 : 2.2) || (f.ranged && d > 4.2 && d < 16))) {
      f.glintSent = false
      f.rangedShot = !boss && !!f.ranged && d >= 4.2
      f.wind = boss ? 1.15 : f.rangedShot ? 0.72 : f.role === 'captain' ? 0.78 : 0.56
      f.aim = { x: tgt.x, z: tgt.z }
      if (boss && f.phase) {
        const other = tgtIsVeit ? this.p : this.mentor
        if (this.coopConnected && !this.actorIndoors(other) && !other.down && distance(other, this.boss.base) < 38) {
          f.aimVeit = { x: other.x, z: other.z }
        } else {
          // Solo Phase 2: offset twin molten ring to reward agile dodging!
          const ang = f.dir + 0.9
          f.aimVeit = { x: tgt.x + Math.sin(ang) * 5.2, z: tgt.z + Math.cos(ang) * 5.2 }
        }
      } else {
        f.aimVeit = null
      }
    } else if (d > 1.7) {
      f.move = 0.8
      const step = dt * (boss ? 4.2 : f.role === 'captain' ? 2.8 : 3.1)
      this.steer(f, -Math.sin(f.dir) * step, -Math.cos(f.dir) * step)
    }
  }
}
