import { makeWorld } from './valley/world.js'
import { makeHome } from './hearth.js'
import { makeInteriors } from './interiors.js'
import { Stage } from './stage.js'
import { loadModels } from './models.js'
import { Game, clamp, sameZone } from './game.js'
import { UI, notice } from './interface.js'
import { tale } from './tale.js'
import { audio } from './audio.js'
import { measure } from './measure.js'
import { spellVoices, barkLines, localizeVoice } from './voiceManifest.js'
import { coop } from './coop.js'
import { getLang, t, DE_BARKS } from './i18n.js'

const canvas = document.querySelector('#world'),
  fps = document.querySelector('#fps')
const native = window.webkit?.messageHandlers?.salt
const report = (type, value) => native?.postMessage({ type, value })
const test = new URLSearchParams(location.search)
const benchmark = window.saltBenchmark || test.has('benchmark')
const logError = (e) => {
  const message = e?.stack || e?.message || String(e)
  document.querySelector('#start').textContent = message
  report('error', message)
  console.error(message)
}
window.addEventListener('error', (e) => logError(e.error || e.message))
window.addEventListener('unhandledrejection', (e) => logError(e.reason))
function readSave() {
  try {
    const v = native ? window.saltSave : JSON.parse(localStorage.getItem('saltbound-v1'))
    if (v?.version === 1 && v.story?.bag && Number.isInteger(v.story.step) && v.p?.hp > 0) return v
  } catch {}
  return null
}
let save = readSave(),
  game,
  world,
  stage,
  home,
  interiors
let quality = 1,
  camSens = 1,
  invertY = false,
  frames = 0,
  lastMeter = 0,
  lastHUD = 0,
  lastStep = 0,
  lastNet = 0,
  hitstop = 0
const resolutions = ['Performance', 'Balanced', 'Retina']
const readPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem('saltbound-prefs') || '{}')
  } catch {
    return {}
  }
}
const writePref = (patch) => {
  if (benchmark || test.has('playtest')) return
  try {
    localStorage.setItem('saltbound-prefs', JSON.stringify({ ...readPrefs(), ...patch }))
  } catch {}
}
if (!benchmark && !test.has('playtest')) {
  const prefs = readPrefs()
  if (Number.isInteger(prefs.quality) && prefs.quality >= 0 && prefs.quality <= 2) quality = prefs.quality
  if (typeof prefs.camSens === 'number' && prefs.camSens >= 0.4 && prefs.camSens <= 2.0) camSens = prefs.camSens
  if (typeof prefs.invertY === 'boolean') invertY = prefs.invertY
}
function resize() {
  const ratio = Math.min(
    devicePixelRatio,
    Math.sqrt([1340000, 2450000, 4900000][quality] / (innerWidth * innerHeight)),
    [1, 1.5, 2][quality]
  )
  world.renderer.setPixelRatio(ratio)
  world.setBloom(quality > 0)
  world.resize()
  // The animation loop sleeps in menus, including during a fullscreen transition.
  if (ui.mode && ui.g) stage.update(0)
}
const ui = new UI({
  start,
  hasSave: () => !!save,
  quality: () => resolutions[quality],
  camSens: () => camSens,
  setCamSens(v) {
    camSens = clamp(Number(v) || 1, 0.4, 2.0)
    writePref({ camSens })
  },
  invertY: () => invertY,
  toggleInvertY() {
    invertY = !invertY
    writePref({ invertY })
  },
  atmosphere: () => world?.atmosphereLabel?.() || 'Golden Hour',
  cycleAtmosphere() {
    world?.cycleAtmosphere?.()
    if (world?.getAtmosphere) writePref({ atmosphere: world.getAtmosphere() })
    if (game?.coopRole === 'host' && game.coopConnected) {
      coop.send({ t: 'atmo', key: world?.getAtmosphere?.() })
    }
    if (ui.mode && ui.g) stage.update(0)
  },
  cycle() {
    quality = (quality + 1) % 3
    writePref({ quality })
    resize()
  },
  async fullscreen() {
    if (native) return report('fullscreen', 'toggle')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notice('Use your browser’s full screen command.')
    }
  },
  coopHost(wsUrl = null) {
    if (!game) start(!!save)
    game.coopRole = 'host'
    game.coopConnected = false
    coop.host(wsUrl)
  },
  coopJoin(target) {
    if (!game) start(false)
    game.coopRole = 'guest'
    game.coopConnected = false
    coop.join(target)
  },
  coopDisconnect() {
    coop.disconnect()
    if (game) {
      game.coopRole = 'solo'
      game.coopConnected = false
      if (game.p.down) {
        game.p.down = false
        game.p.downTimer = 0
        game.p.hp = Math.max(game.p.hp || 0, Math.round(game.maxHP * 0.5))
      }
      if (game.mentor.down) {
        game.mentor.down = false
        game.mentor.downTimer = 0
        game.mentor.hp = Math.max(game.mentor.hp || 0, Math.round(game.veitMaxHP * 0.5))
      }
      game.clearNetInterpolation?.()
    }
  },
})

coop.on('status', (s) => {
  if (game) {
    const wasConn = game.coopConnected
    game.coopRole = s.role || 'solo'
    game.coopConnected = !!s.connected
    if (game.coopConnected && !wasConn) {
      notice(
        game.coopRole === 'host'
          ? 'Veit joined your co-op game! Both players roam & fight freely.'
          : 'Joined Mara’s co-op game as Veit — explore, fly Cinder & fight freely!'
      )
      if (ui.mode === 'coop') ui.close()
      if (game.coopRole === 'host') {
        game.onCoopJoinHost()
        coop.send(game.exportSnapshot())
        if (world?.getAtmosphere) coop.send({ t: 'atmo', key: world.getAtmosphere() })
      }
    } else if (!game.coopConnected && wasConn) {
      game.coopSpar = false
      game.coopHarmonic = null
      if (game.p.down) {
        game.p.down = false
        game.p.downTimer = 0
        game.p.hp = Math.max(game.p.hp || 0, Math.round(game.maxHP * 0.5))
      }
      if (game.mentor.down) {
        game.mentor.down = false
        game.mentor.downTimer = 0
        game.mentor.hp = Math.max(game.mentor.hp || 0, Math.round(game.veitMaxHP * 0.5))
      }
      game.clearNetInterpolation?.()
    }
  }
  if (ui.mode === 'coop') ui.renderCoop()
})
coop.on('peers', () => {
  if (ui.mode === 'coop') ui.renderCoop()
})
coop.on('info', () => {
  if (ui.mode === 'coop') ui.renderCoop()
  else if (ui.mode === 'title') ui.title(!!save)
})
coop.on('message', (msg) => {
  if (!game || !msg) return
  if (game.coopRole === 'host') {
    if (msg.t === 'veit') game.applyGuestState(msg)
    else if (msg.t === 'act') game.applyGuestAction(msg)
  } else if (game.coopRole === 'guest') {
    if (msg.t === 'snap') game.applyHostSnapshot(msg)
    else if (msg.t === 'fx') {
      const f = msg.data?.from
      const sameZ = !f || f.home === undefined || sameZone(game.mentor, f)
      if (sameZ) {
        stage?.effect(msg.data)
        audio.play(msg.data.type)
      }
    } else if (msg.t === 'float') {
      const pos = msg.data?.pos
      const sameZ = !pos || pos.home === undefined || sameZone(game.mentor, pos)
      if (stage && sameZ) ui.floatNumber(msg.data.text, stage.project(pos), msg.data.tone)
    } else if (msg.t === 'sound') {
      audio.play(msg.data)
    } else if (msg.t === 'hitstop') {
      if (!benchmark) hitstop = Math.max(hitstop, msg.data)
    } else if (msg.t === 'toast') {
      notice(msg.data)
    } else if (msg.t === 'atmo' && msg.key) {
      world?.setAtmosphere?.(msg.key)
    } else if (msg.t === 'menu' && msg.mode) {
      ui.action(msg.mode)
    } else if (msg.t === 'conv' && Array.isArray(msg.lines)) {
      ui.dialog(msg.lines)
    } else if (msg.t === 'veitMp') {
      if (typeof msg.set === 'number') game.mentor.mp = clamp(msg.set, 0, 100)
      else if (typeof msg.add === 'number') game.mentor.mp = clamp((game.mentor.mp || 0) + msg.add, 0, 100)
    } else if (msg.t === 'down') {
      ui.action('down')
    } else if (msg.t === 'wake') {
      game.clearNetInterpolation?.()
      if (ui.mode === 'down') ui.close()
    } else if (msg.t === 'scene' && tale[msg.id]) {
      document.body.classList.remove('cinema')
      ui.dialog(tale[msg.id], 0, msg.id)
    }
  }
})
function serActor(o) {
  if (!o) return null
  const who = o === game?.p ? 'hero' : o === game?.mentor ? 'veit' : typeof o.id === 'number' ? 'foe:' + o.id : null
  return {
    x: o.x,
    z: o.z,
    alt: o.alt || 0,
    dir: o.dir || 0,
    who,
    home: typeof o.home === 'boolean' ? o.home : undefined,
    interior: o.interior || null,
  }
}
function emit(type, data, target = 'both') {
  if (type === 'coopAction') {
    coop.send({ t: 'act', ...data })
    return
  }
  if (type === 'guestMenu') {
    if (game?.coopRole === 'host' && game.coopConnected) coop.send({ t: 'menu', mode: data })
    return
  }
  if (type === 'guestConversation') {
    if (game?.coopRole === 'host' && game.coopConnected) coop.send({ t: 'conv', lines: data })
    return
  }
  if (type === 'guestMp') {
    if (game?.coopRole === 'host' && game.coopConnected) coop.send({ t: 'veitMp', ...data })
    return
  }
  if (type === 'fx') {
    const f = data.from
    const showLocal = !f || f.home === undefined || sameZone(game.viewer, f)
    if (showLocal) {
      stage.effect(data)
      audio.play(data.type)
    }
    if (game?.coopRole === 'host' && game.coopConnected) {
      coop.send({ t: 'fx', data: { type: data.type, from: serActor(data.from), to: serActor(data.to) } })
    }
  } else if (type === 'save') {
    if (benchmark) return
    save = JSON.parse(data)
    if (native) report('save', data)
    else
      try {
        localStorage.setItem('saltbound-v1', data)
      } catch {
        notice('Storage unavailable. Memory lasts until you quit.')
      }
  } else if (type === 'world') stage.sync()
  else if (type === 'sound') {
    audio.play(data)
    if (game?.coopRole === 'host' && game.coopConnected) coop.send({ t: 'sound', data })
  } else if (type === 'spellVoice') {
    if (!benchmark && spellVoices[data]) audio.speak(localizeVoice(spellVoices[data]))
  } else if (type === 'bark') {
    if (benchmark || ui.mode) return
    const entry = barkLines[data]
    const idx = Array.isArray(entry) ? Math.floor(Math.random() * entry.length) : 0
    const pick = Array.isArray(entry) ? entry[idx] : entry
    if (pick) {
      const deEntry = getLang() === 'de' ? DE_BARKS[data] : null
      const text = Array.isArray(deEntry) ? deEntry[idx % deEntry.length] : deEntry || pick.text
      ui.subtitle(pick.speaker, text)
      audio.speak(localizeVoice(pick.file), null, 'bark')
    }
  } else if (type === 'clearSubtitle') {
    ui.clearSubtitle()
  } else if (type === 'float') {
    const pos = data.pos
    if (!benchmark && stage && (!pos || pos.home === undefined || sameZone(game.viewer, pos))) {
      ui.floatNumber(data.text, stage.project(pos), data.tone)
    }
    if (game?.coopRole === 'host' && game.coopConnected) {
      coop.send({ t: 'float', data: { text: data.text, pos: serActor(pos), tone: data.tone } })
    }
  } else if (type === 'hitstop') {
    if (!benchmark) hitstop = Math.max(hitstop, data)
    if (game?.coopRole === 'host' && game.coopConnected && sameZone(game.p, game.mentor)) {
      coop.send({ t: 'hitstop', data })
    }
  } else if (type === 'toast') {
    if (target !== 'guest') notice(data)
    if (game?.coopRole === 'host' && game.coopConnected && target !== 'host') {
      coop.send({ t: 'toast', data })
    }
  } else if (type === 'conversation') ui.dialog(data)
  else if (type === 'scene') {
    document.body.classList.remove('cinema')
    ui.dialog(tale[data], 0, data)
    if (game?.coopRole === 'host' && game.coopConnected) coop.send({ t: 'scene', id: data })
  } else {
    if (type === 'down' && game?.coopRole === 'host' && game.coopConnected) coop.send({ t: 'down' })
    ui.action(type)
  }
}
function start(resume = false) {
  document.body.classList.remove('scenic', 'cinema')
  stage.scenic = false
  const keepHost = coop.role === 'host' && (coop.connected || coop.listening)
  game = new Game(world, home, emit, resume ? save : null, interiors)
  if (keepHost) {
    game.coopRole = 'host'
    game.coopConnected = !!coop.connected
  }
  ui.g = game
  stage.bind(game)
  ui.close()
  stage.update(0)
  audio.place('home')
  audio.play('bell')
  if (keepHost && game.coopConnected) {
    game.onCoopJoinHost()
    coop.send({ t: 'wake' })
    coop.send(game.exportSnapshot())
    if (world?.getAtmosphere) coop.send({ t: 'atmo', key: world.getAtmosphere() })
  }
  if (!resume) {
    game.save()
    notice('Press G to speak to Veit, or walk to him and press E.')
  }
}
const keys = { KeyI: 'pack', KeyM: 'map', KeyJ: 'journal', Escape: 'pause' }
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || benchmark) return
  const code = e.code
  if (code === 'Tab') {
    if (!ui.mode && game) {
      e.preventDefault()
      game.cycleTarget()
    }
    return
  }
  if (e.target.matches?.('input, textarea')) return
  const enter = code === 'Enter' || code === 'Space' || code === 'KeyE'
  if (e.target.matches?.('button:focus-visible') && code === 'Enter') return
  // WebKit can forward uncancelled keystrokes to AppKit, even held-key repeats.
  e.preventDefault()
  if (e.repeat || !stage) return
  audio.start()
  const mode = ui.mode
  if (code === 'KeyB' && !mode) {
    stage.scenic = document.body.classList.toggle('scenic')
    if (stage.scenic) {
      notice(getLang() === 'de' ? 'Fotomodus · Ziehen Drehen · Mausrad Zoom · O Himmel · B Beenden' : 'Photo Mode · Drag orbit · Scroll zoom · O sky · B exit')
    }
    return
  }
  if (code === 'KeyP') {
    fps.hidden = !fps.hidden
    return
  }
  if (code === 'KeyO' && !mode && world) {
    const label = world.cycleAtmosphere()
    writePref({ atmosphere: world.getAtmosphere() })
    if (game?.coopRole === 'host' && game.coopConnected) {
      coop.send({ t: 'atmo', key: world.getAtmosphere() })
    }
    const de = getLang() === 'de'
    notice((de ? t('atmosphere') : 'Atmosphere') + '  ·  ' + (de ? t(label) : label))
    return
  }
  if (mode === 'title') {
    if (enter) start(!!save)
    return
  }
  if (mode === 'down') {
    if (enter && !(game?.coopRole === 'guest' && game?.coopConnected)) start(true)
    return
  }
  if (mode === 'dialog' && enter) {
    ui.action('next')
    return
  }
  if (mode === 'mentor' && enter) {
    ui.action('talk:quest')
    return
  }
  if (mode) {
    if (code === 'Escape' || keys[code] === mode) ui.close()
    return
  }
  if (game.cd.bite) return
  if (keys[code]) {
    ui.action(keys[code])
    return
  }
  game.keys.add(code)
  game.command(code)
})
window.addEventListener('keyup', (e) => game?.keys.delete(e.code))
let drag
canvas.onpointerdown = (e) => {
  if (ui.mode || benchmark) return
  audio.start()
  if (e.button === 2) {
    game.command('KeyX')
    return
  }
  canvas.setPointerCapture(e.pointerId)
  drag = { x: e.clientX, y: e.clientY, moved: false }
}
canvas.onpointermove = (e) => {
  if (!drag || ui.mode || game.cd.bite) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (!drag.moved && Math.hypot(dx, dy) < 3) return
  drag = { x: e.clientX, y: e.clientY, moved: true }
  const camTarget = game.coopRole === 'guest' ? game.mentor : game.p
  const ySign = invertY ? -1 : 1
  camTarget.yaw -= dx * 0.005 * camSens
  camTarget.pitch = clamp(camTarget.pitch + dy * 0.004 * camSens * ySign, -0.32, 1.08)
}
canvas.onpointerup = (e) => {
  if (drag && !drag.moved && !ui.mode && e.button === 0) game.command('KeyF')
  drag = null
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.addEventListener(
  'wheel',
  (e) => {
    if (ui.mode || benchmark || !stage) return
    e.preventDefault()
    stage.adjustZoom(Math.sign(e.deltaY) * 0.45)
  },
  { passive: false }
)
const gpPrev = new Set()
const gpHeld = new Set()
let gpNavCd = 0
function releaseGpHeld() {
  if (!gpHeld.size || !game) return
  for (const k of gpHeld) game.keys.delete(k)
  gpHeld.clear()
}
function pollGamepad(dt) {
  if (benchmark || !navigator.getGamepads) return
  const gp = Array.from(navigator.getGamepads()).find((g) => g && g.connected)
  if (!gp) {
    releaseGpHeld()
    gpPrev.clear()
    return
  }
  const justPressed = (idx) => {
    const down = !!gp.buttons[idx]?.pressed
    const was = gpPrev.has(idx)
    if (down && !was) {
      gpPrev.add(idx)
      return true
    }
    if (!down && was) gpPrev.delete(idx)
    return false
  }
  // Menu / dialog gamepad navigation
  if (ui.mode) {
    releaseGpHeld()
    gpNavCd = Math.max(0, gpNavCd - dt)
    const ay = Math.abs(gp.axes[1] || 0) > 0.45 ? gp.axes[1] : 0
    const navDir = justPressed(12) || (ay < -0.5 && gpNavCd <= 0) ? -1 : justPressed(13) || (ay > 0.5 && gpNavCd <= 0) ? 1 : 0
    if (navDir) {
      gpNavCd = 0.2
      const root = ui.mode === 'title' ? document.querySelector('#start') : document.querySelector('#menu')
      const btns = Array.from(root?.querySelectorAll('button:not(:disabled)') || []).filter((b) => b.offsetParent !== null)
      if (btns.length) {
        const cur = btns.indexOf(document.activeElement)
        btns[(cur + navDir + btns.length) % btns.length].focus()
      }
    }
    if (justPressed(0)) {
      audio.start()
      const focused = document.activeElement
      if (focused?.matches?.('#menu button, #start button')) focused.click()
      else if (ui.mode === 'title') start(!!save)
      else if (ui.mode === 'down' && !(game?.coopRole === 'guest' && game?.coopConnected)) start(true)
      else if (ui.mode === 'dialog') ui.action('next')
      else if (ui.mode === 'mentor') ui.action('talk:quest')
    }
    if (justPressed(1) || justPressed(9)) {
      if (ui.mode !== 'title' && ui.mode !== 'down') ui.close()
    }
    // Keep other button states synchronized
    for (let i = 2; i < 16; i++) if (i !== 9 && i !== 12 && i !== 13) justPressed(i)
    return
  }
  if (!game) return
  const actor = game.viewer
  const ax = Math.abs(gp.axes[0] || 0) > 0.22 ? gp.axes[0] : 0
  const ay = Math.abs(gp.axes[1] || 0) > 0.22 ? gp.axes[1] : 0
  const rx = Math.abs(gp.axes[2] || 0) > 0.22 ? gp.axes[2] : 0
  const ry = Math.abs(gp.axes[3] || 0) > 0.22 ? gp.axes[3] : 0
  const setKey = (k, on) => {
    if (on) {
      gpHeld.add(k)
      game.keys.add(k)
    } else if (gpHeld.has(k)) {
      gpHeld.delete(k)
      game.keys.delete(k)
    }
  }
  setKey('KeyW', ay < -0.25)
  setKey('KeyS', ay > 0.25)
  setKey('KeyA', ax < -0.25)
  setKey('KeyD', ax > 0.25)
  setKey('ShiftLeft', !!gp.buttons[10]?.pressed)
  setKey('Space', !!actor.flying && !!gp.buttons[1]?.pressed)
  setKey('KeyC', !!actor.flying && !!gp.buttons[11]?.pressed)
  const ySign = invertY ? -1 : 1
  if (rx) actor.yaw -= rx * dt * 2.5 * camSens
  if (ry) actor.pitch = clamp(actor.pitch + ry * dt * 1.4 * camSens * ySign, -0.32, 1.08)
  const mapBtn = [
    [0, 'KeyE'],
    [1, 'Space'],
    [2, 'KeyF'],
    [3, 'KeyR'],
    [4, 'KeyX'],
    [5, 'Digit1'],
    [6, 'Digit2'],
    [7, 'Digit4'],
    [8, 'Digit3'],
    [9, 'Escape'],
    [11, 'Tab'],
    [12, 'KeyV'],
    [13, 'KeyQ'],
    [14, 'KeyG'],
    [15, 'KeyZ'],
  ]
  for (const [idx, code] of mapBtn) {
    if (justPressed(idx)) {
      if (code === 'Escape') ui.action('pause')
      else if (code === 'Tab') {
        if (!actor.flying) game.cycleTarget()
      } else if (!(actor.flying && code === 'Space')) {
        game.command(code)
      }
    }
  }
}
window.addEventListener('blur', () => {
  drag = null
  game?.keys.clear()
  if (!ui.mode && !benchmark && !test.has('playtest') && (!game || game.coopRole === 'solo')) ui.action('pause')
})
let previous = 0
function frame(now) {
  requestAnimationFrame(frame)
  const dt = clamp((now - previous) / 1000, 0, 0.065)
  previous = now
  if (!game) {
    pollGamepad(dt)
    return
  }
  const liveCoop = !!game.coopConnected
  if (ui.mode && !liveCoop) {
    pollGamepad(dt)
    if (stage) stage.inDialog = ui.mode === 'dialog' || ui.mode === 'mentor'
    game.inDialog = ui.mode === 'dialog' || ui.mode === 'choice'
    return
  }
  stage.inDialog = ui.mode === 'dialog' || ui.mode === 'mentor'
  game.inDialog = ui.mode === 'dialog' || ui.mode === 'choice'
  if (hitstop > 0) {
    hitstop = Math.max(0, hitstop - dt)
    stage.update(dt * 0.08)
    return
  }
  pollGamepad(dt)
  // Substeps prevent crossing small obstacles on a missed display refresh.
  for (let n = dt; n > 0 && (!ui.mode || liveCoop); n -= 1 / 60) game.tick(Math.min(n, 1 / 60))
  stage.update(dt)
  const { mentor: m } = game
  const activeActor = game.viewer
  const actorIn = game.viewerIndoors
  const region = actorIn ? 'home' : game.duel && !actorIn ? 'pit' : activeActor.flying ? 'flight' : 'valley'
  const riverDist = Math.min(
    Math.abs(activeActor.x + 1570),
    activeActor.x > -1570 && activeActor.x < 480 ? Math.abs(activeActor.z - (365 - (activeActor.x + 1570) * 0.04)) : 999
  )
  const riverProx = actorIn ? 0 : (1 - clamp(riverDist / 145, 0, 1)) * (1 - clamp((activeActor.alt || 0) / 38, 0, 1))
  audio.place(region)
  audio.updateAmbience(region, activeActor.alt || 0, !!(activeActor.flying && activeActor.move > 0.85), riverProx, activeActor.interior || null)
  if (!ui.mode && (game.time - lastStep > (activeActor.flying ? 0.83 : 0.39) || game.time < lastStep)) {
    if (activeActor.move || activeActor.flying) {
      const surface =
        activeActor.home || activeActor.interior === 'shop'
          ? 'wood'
          : game.duel || activeActor.interior === 'church' || activeActor.interior === 'mint'
            ? 'stone'
            : 'cobble'
      audio.play(activeActor.flying ? 'wing' : 'step', surface)
    }
    lastStep = game.time
  }
  if (game.coopConnected && now - lastNet > 32) {
    lastNet = now
    if (game.coopRole === 'host') coop.send(game.exportSnapshot())
    else if (game.coopRole === 'guest')
      coop.send({
        t: 'veit',
        x: m.x,
        z: m.z,
        alt: m.alt || 0,
        dir: m.dir,
        yaw: m.yaw,
        move: m.move,
        flying: !!m.flying,
        home: !!m.home,
        interior: m.interior || null,
        cast: m.cast || 0,
        castType: m.castType || '',
        evade: m.evade || 0,
        gust: m.gust || 0,
        fire: m.fire || 0,
      })
  }
  if (now - lastHUD > 48 && !ui.mode) {
    ui.hud(stage)
    lastHUD = now
  }
  if (!fps.hidden) {
    frames++
    if (now - lastMeter > 750) {
      fps.textContent =
        Math.round((1000 * frames) / (now - lastMeter)) +
        ' fps   ·   ' +
        canvas.width +
        ' × ' +
        canvas.height +
        '   ·   ' +
        world.renderer.info.render.calls +
        ' draws'
      lastMeter = now
      frames = 0
    }
  }
}
let emberRaf = 0
function startEmbers() {
  const c = document.getElementById('embers')
  if (!c || emberRaf) return
  const ctx = c.getContext('2d')
  const pts = Array.from({ length: 55 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 2.4,
    vx: 0.008 + Math.random() * 0.018,
    vy: -0.014 - Math.random() * 0.028,
    a: 0.25 + Math.random() * 0.65,
    gold: Math.random() > 0.35,
  }))
  const draw = () => {
    if (ui.mode !== 'title') {
      emberRaf = 0
      return
    }
    emberRaf = requestAnimationFrame(draw)
    if (c.width !== innerWidth || c.height !== innerHeight) {
      c.width = innerWidth
      c.height = innerHeight
    }
    ctx.clearRect(0, 0, c.width, c.height)
    for (const pt of pts) {
      pt.x = (pt.x + pt.vx * 0.016) % 1
      pt.y = (pt.y + pt.vy * 0.016 + 1) % 1
      ctx.beginPath()
      ctx.arc(pt.x * c.width, pt.y * c.height, pt.r, 0, Math.PI * 2)
      ctx.fillStyle = pt.gold ? `rgba(255, 214, 130, ${pt.a})` : `rgba(145, 240, 232, ${pt.a * 0.7})`
      ctx.fill()
    }
  }
  draw()
}
ui.onTitle = startEmbers
async function boot() {
  startEmbers()
  await new Promise((resolve) => setTimeout(resolve, 34))
  await loadModels()
  world = await makeWorld(canvas)
  if (!benchmark && !test.has('playtest')) {
    const savedAtmo = readPrefs().atmosphere
    if (savedAtmo) world.setAtmosphere(savedAtmo)
  }
  home = makeHome()
  interiors = makeInteriors(world.envMap)
  stage = new Stage(world, home, interiors)
  world.precompile?.()
  resize()
  addEventListener('resize', resize)
  ui.title(!!save)
  report('ready', 'Loaded')
  if (benchmark) {
    start(false)
    const result = await measure(game, stage, ui, (name) => report('progress', name))
    window.benchmarkResult = result
    report('result', JSON.stringify(result))
    return
  }
  if (test.has('playtest')) {
    window.salt = {
      get game() {
        return game
      },
      stage,
      ui,
      world,
      home,
      coop,
    }
  }
  const coopParam = test.get('coop')
  if (test.has('join') || coopParam === 'join') {
    ui.action('coopJoinHere')
  } else if (test.has('host') || coopParam === 'host') {
    ui.action('coopHost')
  } else if (!native && !test.has('playtest')) {
    coop.fetchServerInfo()
  }
  requestAnimationFrame(frame)
}
boot().catch(logError)
