// Orchestral score, character voice acting with automatic music ducking, and WebAudio SFX.
const TRACKS = { title: 'title', home: 'hearth', valley: 'valley', flight: 'flight', pit: 'furnace' }
const hz = (n) => 440 * 2 ** ((n - 69) / 12)
const cooldown = { wing: 0.44, step: 0.15, hit: 0.07, hurt: 0.16, fire: 0.18, click: 0.04, telegraph: 0.25, gust: 0.3 }
const played = new Map()
const buffers = new Map()
const pending = new Map()

let ctx,
  master,
  dry,
  musicBus,
  voiceBus,
  ambienceBus,
  warmAmb,
  windAmb,
  riverAmb,
  hiss,
  waves,
  place = 'title',
  enabled = true,
  musicEnabled = true,
  voiceEnabled = true,
  sfxEnabled = true,
  activeMusic = null,
  activeTrack = null,
  activeVoice = null,
  activeVoicePriority = 'normal',
  musicToken = 0,
  voiceToken = 0,
  lastAmb = null,
  masterVol = 0.78,
  musicVol = 0.72,
  sfxVol = 0.85,
  voiceVol = 0.92
const trackOffsets = new Map()

const rand = (a, b) => a + (b - a) * Math.random()
const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0))
const loadAudioPrefs = () => {
  try {
    if (typeof localStorage === 'undefined') return
    const p = JSON.parse(localStorage.getItem('saltbound-prefs') || '{}')
    if (typeof p.audio === 'boolean') enabled = p.audio
    if (typeof p.music === 'boolean') musicEnabled = p.music
    if (typeof p.voice === 'boolean') voiceEnabled = p.voice
    if (typeof p.sfx === 'boolean') sfxEnabled = p.sfx
    if (typeof p.masterVol === 'number') masterVol = clamp01(p.masterVol)
    if (typeof p.musicVol === 'number') musicVol = clamp01(p.musicVol)
    if (typeof p.sfxVol === 'number') sfxVol = clamp01(p.sfxVol)
    if (typeof p.voiceVol === 'number') voiceVol = clamp01(p.voiceVol)
  } catch {}
}
const saveAudioPrefs = () => {
  try {
    if (typeof localStorage === 'undefined') return
    const p = JSON.parse(localStorage.getItem('saltbound-prefs') || '{}')
    localStorage.setItem(
      'saltbound-prefs',
      JSON.stringify({
        ...p,
        audio: enabled,
        music: musicEnabled,
        voice: voiceEnabled,
        sfx: sfxEnabled,
        masterVol,
        musicVol,
        sfxVol,
        voiceVol,
      })
    )
  } catch {}
}
loadAudioPrefs()
const assetUrl = (rel) => {
  const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/'
  return base + rel.replace(/^\/+/, '')
}

function createGraph() {
  ctx = new AudioContext({ latencyHint: 'interactive' })
  master = ctx.createGain()
  master.gain.value = masterVol * 0.8
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.knee.value = 12
  limiter.ratio.value = 5
  limiter.attack.value = 0.004
  limiter.release.value = 0.18
  master.connect(limiter).connect(ctx.destination)

  dry = ctx.createGain()
  dry.gain.value = sfxEnabled ? sfxVol : 0
  dry.connect(master)

  musicBus = ctx.createGain()
  musicBus.gain.value = musicEnabled ? musicVol * 0.72 : 0
  musicBus.connect(master)

  voiceBus = ctx.createGain()
  voiceBus.gain.value = voiceEnabled ? voiceVol * 1.25 : 0
  voiceBus.connect(master)

  const room = ctx.createConvolver(),
    wet = ctx.createGain(),
    sr = ctx.sampleRate
  const ir = ctx.createBuffer(2, Math.floor(sr * 1.48), sr)
  for (let n = 0; n < 2; n++) {
    const ch = ir.getChannelData(n)
    for (let i = Math.floor(sr * 0.026); i < ch.length; i++) ch[i] = rand(-1, 1) * (1 - i / ch.length) ** 3.6
  }
  room.buffer = ir
  wet.gain.value = 0.34
  dry.connect(room).connect(wet).connect(master)

  hiss = ctx.createBuffer(1, 2 * sr, sr)
  const data = hiss.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = rand(-1, 1)

  // Spatial procedural ambient beds (hearth/furnace warmth + valley/high-altitude wind)
  ambienceBus = ctx.createGain()
  ambienceBus.gain.value = sfxEnabled ? sfxVol * 0.28 : 0
  ambienceBus.connect(master)

  const makeBed = (type, freq, q) => {
    const src = ctx.createBufferSource()
    src.buffer = hiss
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const gain = ctx.createGain()
    gain.gain.value = 0.0001
    src.connect(filter).connect(gain).connect(ambienceBus)
    src.start()
    return { filter, gain }
  }
  warmAmb = makeBed('lowpass', 240, 0.7)
  windAmb = makeBed('bandpass', 620, 1.4)
  riverAmb = makeBed('bandpass', 880, 0.65)
  const wave = (partials) => ctx.createPeriodicWave(new Float32Array(partials.length), Float32Array.from(partials))
  waves = {
    flute: wave([0, 1, 0.115, 0.091, 0.027, 0.008]),
    lute: wave([0, 1, 0.427, 0.233, 0.128, 0.09, 0.033, 0.024, 0.016]),
    horn: wave([0, 0.71, 1, 0.63, 0.36, 0.15, 0.187, 0.041, 0.067, 0.017]),
    gong: wave([0, 1, 0.08, 0.28, 0.036, 0.14]),
  }
}

async function loadBuffer(relPath) {
  if (!ctx || typeof fetch === 'undefined') return null
  if (buffers.has(relPath)) return buffers.get(relPath)
  if (pending.has(relPath)) return pending.get(relPath)
  const p = (async () => {
    try {
      const res = await fetch(assetUrl(relPath))
      if (!res.ok) return null
      const decoded = await ctx.decodeAudioData(await res.arrayBuffer())
      buffers.set(relPath, decoded)
      return decoded
    } catch {
      return null
    } finally {
      pending.delete(relPath)
    }
  })()
  pending.set(relPath, p)
  return p
}

function duckMusic(ducked) {
  if (!ctx || !musicBus) return
  const t = ctx.currentTime
  const base = musicVol * 0.72
  const target = !musicEnabled ? 0 : ducked ? base * 0.32 : base
  musicBus.gain.cancelScheduledValues(t)
  musicBus.gain.setValueAtTime(musicBus.gain.value, t)
  musicBus.gain.linearRampToValueAtTime(target, t + (ducked ? 0.18 : 0.48))
}

async function switchMusic(region) {
  let track = TRACKS[region] || 'valley'
  if (!ctx || !enabled || !musicEnabled || document.hidden) return
  if (activeTrack === track && activeMusic) return
  const token = ++musicToken
  let buf = await loadBuffer(`audio/music/${track}.mp3`)
  if (token !== musicToken) return
  if (!buf && track === 'flight') {
    track = 'valley'
    if (activeTrack === track && activeMusic) return
    buf = await loadBuffer('audio/music/valley.mp3')
    if (token !== musicToken) return
  }
  if (!buf || !enabled || !musicEnabled || document.hidden || token !== musicToken) return
  activeTrack = track
  const t = ctx.currentTime
  if (activeMusic) {
    const prev = activeMusic
    if (prev.dur > 0) {
      trackOffsets.set(prev.track, (prev.offset + Math.max(0, t - prev.startedAt)) % prev.dur)
    }
    prev.gain.gain.cancelScheduledValues(t)
    prev.gain.gain.setValueAtTime(prev.gain.gain.value, t)
    prev.gain.gain.linearRampToValueAtTime(0.0001, t + 1.4)
    try {
      prev.src.stop(t + 1.45)
    } catch {}
  }
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  const resumeAt = track === 'title' ? 0 : (trackOffsets.get(track) || 0) % Math.max(0.1, buf.duration)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.linearRampToValueAtTime(1, t + 1.5)
  src.connect(gain).connect(musicBus)
  src.start(t, resumeAt)
  activeMusic = { src, gain, track, startedAt: t, offset: resumeAt, dur: buf.duration }
}

function stopVoice() {
  voiceToken++
  if (activeVoice) {
    try {
      activeVoice.src.onended = null
      activeVoice.src.stop()
    } catch {}
    activeVoice = null
    activeVoicePriority = 'normal'
  }
  duckMusic(false)
}

async function speak(relPath, onEnd, priority = 'normal') {
  if (priority === 'bark' && activeVoice && activeVoicePriority !== 'bark') {
    onEnd?.()
    return
  }
  stopVoice()
  if (!relPath || !enabled || !voiceEnabled || document.hidden) {
    onEnd?.()
    return
  }
  start()
  if (!ctx) {
    onEnd?.()
    return
  }
  const token = ++voiceToken
  const buf = await loadBuffer(relPath)
  if (!buf || token !== voiceToken || !enabled || !voiceEnabled || document.hidden) {
    onEnd?.()
    return
  }
  if (ctx.state !== 'running') {
    try {
      await ctx.resume()
    } catch {
      onEnd?.()
      return
    }
  }
  if (token !== voiceToken) return
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.connect(voiceBus)
  duckMusic(true)
  activeVoice = { src, token }
  activeVoicePriority = priority
  src.onended = () => {
    if (activeVoice?.token === token) {
      activeVoice = null
      activeVoicePriority = 'normal'
      duckMusic(false)
      onEnd?.()
    }
  }
  try {
    src.start(ctx.currentTime + 0.02)
  } catch {
    activeVoice = null
    activeVoicePriority = 'normal'
    duckMusic(false)
    onEnd?.()
  }
}

function shape(node, t, life, attack, volume, pan = 0) {
  const level = ctx.createGain(),
    g = level.gain
  g.setValueAtTime(0, t)
  g.linearRampToValueAtTime(volume, t + attack)
  g.exponentialRampToValueAtTime(0.00001, t + life)
  node.connect(level)
  if (pan && ctx.createStereoPanner) {
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    level.connect(stereo).connect(dry)
  } else level.connect(dry)
}
function note(wave, t, f, life, gain, attack = 0.012, end = f, pan = 0) {
  const osc = ctx.createOscillator()
  if (waves[wave]) osc.setPeriodicWave(waves[wave])
  else osc.type = wave
  osc.frequency.setValueAtTime(Math.max(1, f), t)
  if (end !== f) osc.frequency.exponentialRampToValueAtTime(Math.max(1, end), t + life * 0.84)
  shape(osc, t, life, attack, gain, pan)
  osc.start(t)
  osc.stop(t + life + 0.005)
}
function noise(t, life, f, end, gain, attack = 0.01, pan = 0, q = 0.82) {
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter()
  src.buffer = hiss
  src.loop = true
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(f, t)
  filter.frequency.exponentialRampToValueAtTime(end, t + life)
  filter.Q.value = q
  src.connect(filter)
  shape(filter, t, life, attack, gain, pan)
  src.start(t, rand(0, 1.8))
  src.stop(t + life + 0.005)
}
function chime(t, f, volume, life, pan = 0) {
  note('sine', t, f, life, volume, 0.007, f, pan)
  note('sine', t, f * 2.013, life * 0.55, volume * 0.34, 0.006, f * 2, pan)
  note('sine', t, f * 3.147, life * 0.34, volume * 0.16, 0.004, f * 3.14, -pan)
}

function sync() {
  if (!enabled || document.hidden) {
    stopVoice()
    if (ctx.state === 'running') ctx.suspend().catch(() => {})
    return
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  if (musicEnabled) switchMusic(place)
  else if (musicBus) musicBus.gain.value = 0
}
function start() {
  if (!enabled || typeof AudioContext === 'undefined') return
  if (!ctx) {
    try {
      createGraph()
    } catch {
      enabled = false
      return
    }
    document.addEventListener('visibilitychange', sync)
    sync()
  } else if (!document.hidden && ctx.state !== 'running') sync()
  else if (musicEnabled && !activeMusic) switchMusic(place)
}
function toggle() {
  enabled = !enabled
  saveAudioPrefs()
  if (!enabled) stopVoice()
  if (ctx) sync()
  else if (enabled) start()
  return enabled
}
function toggleMusic() {
  musicEnabled = !musicEnabled
  saveAudioPrefs()
  if (ctx && musicBus) {
    duckMusic(!!activeVoice)
    if (musicEnabled && enabled) switchMusic(place)
  }
  return musicEnabled
}
function toggleVoice() {
  voiceEnabled = !voiceEnabled
  saveAudioPrefs()
  if (!voiceEnabled) stopVoice()
  if (ctx && voiceBus) voiceBus.gain.value = voiceEnabled ? voiceVol * 1.25 : 0
  return voiceEnabled
}
function toggleSfx() {
  sfxEnabled = !sfxEnabled
  saveAudioPrefs()
  if (ctx && dry) dry.gain.value = sfxEnabled ? sfxVol : 0
  if (ctx && ambienceBus) ambienceBus.gain.value = sfxEnabled ? sfxVol * 0.28 : 0
  return sfxEnabled
}
function setVolume(kind, value) {
  const v = clamp01(value)
  if (kind === 'master') {
    masterVol = v
    if (ctx && master) master.gain.value = masterVol * 0.8
  } else if (kind === 'music') {
    musicVol = v
    if (ctx && musicBus) duckMusic(!!activeVoice)
  } else if (kind === 'sfx') {
    sfxVol = v
    if (ctx && dry) dry.gain.value = sfxEnabled ? sfxVol : 0
    if (ctx && ambienceBus) ambienceBus.gain.value = sfxEnabled ? sfxVol * 0.28 : 0
  } else if (kind === 'voice') {
    voiceVol = v
    if (ctx && voiceBus) voiceBus.gain.value = voiceEnabled ? voiceVol * 1.25 : 0
  }
  saveAudioPrefs()
}

function play(name, detail = '') {
  if (!enabled || !sfxEnabled || !ctx || document.hidden) return
  const t = ctx.currentTime + 0.006
  if (t - (played.get(name) ?? -1) < (cooldown[name] ?? 0.025)) return
  played.set(name, t)
  switch (name) {
    case 'click':
      note('lute', t, 744, 0.124, 0.061, 0.003, 675)
      break
    case 'step':
      if (detail === 'wood' || (!detail && place === 'home')) {
        noise(t, 0.13, 390, 120, 0.125, 0.006)
        note('sine', t, rand(92, 118), 0.14, 0.062, 0.006, 58)
      } else if (detail === 'stone' || place === 'pit') {
        noise(t, 0.15, 1650, 260, 0.145, 0.004)
        note('triangle', t, rand(145, 185), 0.11, 0.048, 0.004, 82)
      } else {
        noise(t, 0.14, 1280, 180, 0.135, 0.005)
        note('sine', t, rand(112, 146), 0.12, 0.054, 0.006, 69)
      }
      break
    case 'swing':
    case 'finisher':
      noise(t, 0.345, 688, 3201, name === 'finisher' ? 0.36 : 0.28, 0.082, rand(-0.34, 0.34))
      note('sine', t + 0.024, 196, 0.251, 0.06, 0.044, 540)
      break
    case 'hit':
      noise(t, 0.23, 2010, 184, 0.337, 0.003)
      note('triangle', t, 213, 0.34, 0.228, 0.002, 41)
      chime(t + 0.016, 1145, 0.064, 0.423)
      break
    case 'hurt':
      note('horn', t, 157, 0.544, 0.224, 0.017, 66)
      noise(t, 0.39, 364, 118, 0.365, 0.035)
      break
    case 'bolt':
      note('flute', t, 1143, 0.38, 0.081, 0.017, 184, -0.2)
      noise(t, 0.29, 4100, 430, 0.103, 0.015, 0.1)
      break
    case 'blast':
    case 'ancient':
      noise(t, 1.49, 820, 70, 0.55, 0.013)
      note('sine', t, 141, 1.17, 0.264, 0.006, 37)
      note('gong', t + 0.078, 73, 2.1, 0.178, 0.035, 51)
      break
    case 'fire':
    case 'ember': {
      const strong = name === 'fire'
      noise(t, strong ? 1.641 : 0.84, 692, 116, 0.616, 0.093)
      noise(t + 0.139, strong ? 1.146 : 0.59, 2519, 258, 0.228, 0.073, 0.27)
      note('horn', t, 126, strong ? 1.19 : 0.694, 0.119, 0.101, 39, -0.14)
      break
    }
    case 'wing':
      noise(t, 0.719, 175, 729, 0.29, 0.118, 0.3)
      noise(t + 0.16, 0.51, 608, 101, 0.194, 0.093, -0.31)
      note('sine', t, 105, 0.605, 0.083, 0.086, 53)
      break
    case 'pulse':
      note('sine', t, 147, 1.344, 0.131, 0.066, 730)
      noise(t, 0.971, 587, 2805, 0.094, 0.116)
      for (let j = 0; j < 4; j++) chime(t + j * 0.085, hz([62, 69, 74, 81][j]), 0.089, 1.86, (j - 1.5) * 0.33)
      break
    case 'ward':
    case 'deflect':
    case 'parry':
      if (name === 'parry') {
        // Crisp metallic steel-on-steel parry clash + salt harmonic ring
        noise(t, 0.16, 4600, 1850, 0.34, 0.002, 0, 2.2)
        chime(t, 1640, 0.14, 1.35, -0.18)
        chime(t + 0.02, 2320, 0.095, 1.1, 0.18)
        note('gong', t, 294, 1.1, 0.09, 0.004, 286)
      } else {
        note('flute', t, 196, 1.43, 0.123, 0.073, 391)
        note('flute', t + 0.042, 293, 1.36, 0.097, 0.092, 587)
        chime(t + 0.12, 1175, 0.09, 1.6)
      }
      break
    case 'roar':
    case 'takeoff':
      note('horn', t, 98, 1.25, 0.24, 0.06, 48, -0.1)
      note('gong', t + 0.05, 68, 1.4, 0.16, 0.05, 42, 0.1)
      noise(t, 0.95, 420, 110, 0.34, 0.08)
      break
    case 'ice':
    case 'shatter':
      noise(t, 0.414, 3354, 7319, name === 'shatter' ? 0.18 : 0.102)
      for (let j = 0; j < 5; j++) chime(t + 0.049 * j, hz(97 - 3 * j), 0.06, 0.706, rand(-0.5, 0.5))
      break
    case 'bloom':
      for (let j = 0; j < 5; j++) note('flute', t + j * 0.103, hz([65, 69, 72, 77, 81][j]), 1.77, 0.079, 0.084)
      break
    case 'chime':
    case 'loot':
      for (let j = 0; j < 3; j++)
        chime(t + j * 0.088, hz((name === 'loot' ? [76, 79, 84] : [69, 74, 81])[j]), 0.077, 1.481)
      break
    case 'trail':
      chime(t, hz(74), 0.06, 1.2, -0.15)
      chime(t + 0.09, hz(81), 0.055, 1.3, 0.15)
      break
    case 'equip':
    case 'dodge':
      noise(t, 0.153, 1524, 313, 0.148)
      chime(t + 0.064, 811, 0.071, 0.423)
      break
    case 'bell':
      chime(t, 294, 0.153, 4.7)
      note('gong', t, 147, 5.263, 0.132, 0.013, 146.58)
      break
    case 'seal':
      note('gong', t, 76, 0.93, 0.231, 0.011, 51)
      noise(t, 0.372, 880, 125, 0.349)
      chime(t + 0.223, 440, 0.102, 2.54)
      chime(t + 0.283, 659, 0.067, 2.76)
      break
    case 'telegraph':
      // Subtle high crystalline glint cueing the Perfect Parry window
      chime(t, 2120, 0.055, 0.32, 0.08)
      note('sine', t + 0.02, 1480, 0.16, 0.04, 0.005, 1960, -0.08)
      break
    case 'gust':
      // Dragon aerial wing-gust / dive-boost whoosh
      noise(t, 0.56, 320, 1650, 0.38, 0.04, -0.22, 0.9)
      noise(t + 0.08, 0.44, 1400, 260, 0.28, 0.03, 0.22, 0.75)
      note('sine', t, 138, 0.38, 0.14, 0.018, 52)
      break
    case 'land':
      // Weighty dragon touchdown thump + gravel scatter
      note('sine', t, 98, 0.28, 0.22, 0.005, 34)
      noise(t, 0.22, 540, 140, 0.24, 0.008)
      break
    case 'shockwave':
      // Expanding molten furnace shockwave
      note('gong', t, 82, 1.55, 0.22, 0.018, 44)
      noise(t, 1.15, 620, 110, 0.42, 0.02)
      break
    case 'levelup':
      // Tyrolean alpine horn fifth + ascending eighth-bell chord
      note('horn', t, hz(50), 1.35, 0.15, 0.04, hz(50), -0.15)
      note('horn', t + 0.06, hz(57), 1.3, 0.14, 0.04, hz(57), 0.15)
      for (let j = 0; j < 4; j++) chime(t + j * 0.09, hz([62, 69, 74, 81][j]), 0.088, 1.75, (j - 1.5) * 0.26)
      break
  }
}

function updateAmbience(region, alt = 0, boost = false, riverProx = 0, interior = null) {
  if (!ctx || !warmAmb || !windAmb || !riverAmb || !enabled || document.hidden) return
  const isHome = region === 'home'
  const isPit = region === 'pit'
  const isFlight = region === 'flight'
  const warmTarget = isPit
    ? 0.22
    : interior === 'mint' || interior === 'smithy'
      ? 0.14
      : interior === 'church'
        ? 0.015
        : isHome
          ? 0.11
          : 0.0001
  const warmFreq = isPit ? 145 : interior === 'mint' || interior === 'smithy' ? 185 : interior === 'church' ? 420 : 290
  const altF = Math.min(1, Math.max(0, Math.round(alt / 5) * 5 / 60))
  const windTarget = isFlight ? 0.14 + altF * 0.16 + (boost ? 0.12 : 0) : region === 'valley' ? 0.045 : 0.0001
  const windFreq = isFlight ? 460 + altF * 480 + (boost ? 340 : 0) : 520
  const riv = isHome || isPit ? 0 : Math.round(Math.max(0, Math.min(1, riverProx)) * 10) / 10
  const riverTarget = riv > 0.05 ? 0.02 + riv * 0.15 : 0.0001
  const riverFreq = 680 + riv * 420
  const key = `${region}:${interior || ''}:${altF}:${boost}:${riv}`
  if (lastAmb === key) return
  lastAmb = key
  const t = ctx.currentTime
  warmAmb.gain.gain.setTargetAtTime(warmTarget, t, 0.45)
  warmAmb.filter.frequency.setTargetAtTime(warmFreq, t, 0.45)
  windAmb.gain.gain.setTargetAtTime(windTarget, t, 0.35)
  windAmb.filter.frequency.setTargetAtTime(windFreq, t, 0.35)
  riverAmb.gain.gain.setTargetAtTime(riverTarget, t, 0.45)
  riverAmb.filter.frequency.setTargetAtTime(riverFreq, t, 0.45)
}

export const audio = {
  start,
  play,
  speak,
  stopVoice,
  updateAmbience,
  toggle,
  toggleMusic,
  toggleVoice,
  toggleSfx,
  setVolume,
  isSpeaking: () => !!activeVoice,
  get enabled() {
    return enabled
  },
  get musicEnabled() {
    return musicEnabled
  },
  get voiceEnabled() {
    return voiceEnabled
  },
  get sfxEnabled() {
    return sfxEnabled
  },
  get volumes() {
    return { master: masterVol, music: musicVol, sfx: sfxVol, voice: voiceVol }
  },
  place(region) {
    if (region === place) return
    place = region
    if (ctx && enabled && musicEnabled) switchMusic(region)
  },
}
