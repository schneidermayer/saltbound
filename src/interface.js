import { villagers, contact, errand, buy } from './errands.js'
import { chapters, tale, places, at, kit, veitKit, controls, guidePages, skyRings, braziers } from './tale.js'
import { DOORWAYS } from './interiors.js'
import { bearing, distance, clamp, sameZone } from './game.js'
import { audio } from './audio.js'
import { speakerMeta, itemArt, spellArt, veitSpellArt, chapterArt, sideQuestArt, codex } from './art.js'
import { voiceFor, greetingVoices, sampleVoices, localizeVoice } from './voiceManifest.js'
import { coop } from './coop.js'
import {
  getLang,
  setLang,
  t,
  DE_CHAPTERS,
  DE_TALE,
  DE_DIALOGUE,
  DE_SPEAKERS,
  DE_SPELLS,
  DE_VEIT_SPELLS,
  DE_KIT,
  DE_VEIT_KIT,
  DE_CONTROLS,
  DE_ERRANDS,
  DE_PLACES,
  DE_RANKS,
  DE_CODEX,
  DE_GUIDE_PAGES,
  DE_ITEM_LORE,
  DE_DOORWAYS,
  DE_DISTRICTS,
  DE_BRAZIERS,
  trPrompt,
  trFloat,
  trStatus,
  trToast,
} from './i18n.js'

const $ = (id) => document.getElementById(id)
const btn = (action, text, cls = '') => `<button class="${cls}" data-do="${action}">${text}</button>`
const tag = (x) => `<small>${x}</small>`
const grid = (values) =>
  `<div class="keylist">${values.map(([k, v]) => `<kbd>${k}</kbd><span>${v}</span>`).join('')}</div>`
const lines = (items) => `<div class="rows">${items.join('')}</div>`
const artUrl = (p) => '/' + p.replace(/^\/+/, '')

function meter(id, value) {
  $(id).style.transform = 'scaleX(' + clamp(value, 0, 1) + ')'
}
function assign(id, str) {
  const el = $(id)
  if (el && el.textContent !== str) el.textContent = str
}
export function notice(str) {
  $('toast').hidden = false
  $('toast').textContent = trToast(str)
  clearTimeout(notice.timer)
  notice.timer = setTimeout(() => ($('toast').hidden = true), 2800)
}

export class UI {
  constructor(actions) {
    this.actions = actions
    this.mode = 'title'
    this.journalTab = 'quests'
    this.currentVoice = null
    this.atlasBase = null
    this.spellRefs = []
    this.dom = {
      hud: $('hud'),
      toast: $('toast'),
      glass: $('glass'),
      compass: $('compass'),
      needle: $('needle'),
      compassCard: $('compassCard'),
      questThumb: $('questThumb'),
      foe: $('foe'),
      foePic: $('foePic'),
      reticle: $('reticle'),
      enemyBars: $('enemyBars'),
      xpArc: $('xpArc'),
      medal: document.querySelector('.medal'),
      partnerPill: $('partnerPill'),
      partnerTag: $('partnerTag'),
      pingTag: $('pingTag'),
      harmonicBanner: $('harmonicBanner'),
      surgeBtn: $('surgeBtn'),
      combo: $('combo'),
      prompt: $('prompt'),
      supply: $('supply'),
      buffs: $('buffs'),
    }
    this.lastGuestMode = false
    this.enemyBarPool = Array.from({ length: 5 }, () => {
      const el = document.createElement('div')
      el.className = 'eb'
      el.hidden = true
      el.innerHTML = '<div class="eb-bar"><i></i></div><span class="eb-pip"></span>'
      this.dom.enemyBars?.appendChild(el)
      return { el, fill: el.querySelector('i'), pip: el.querySelector('.eb-pip') }
    })
    this.renderSpells(false)
    document.addEventListener('click', (e) => {
      const action = e.target.closest('button')?.dataset.do
      if (action) {
        audio.start()
        audio.play('click')
        this.action(action)
      }
    })
    document.addEventListener('input', (e) => {
      const el = e.target
      if (!el?.dataset?.slider) return
      const kind = el.dataset.slider
      const val = Number(el.value)
      if (kind === 'camSens') {
        this.actions.setCamSens?.(val)
        const out = el.parentElement?.querySelector('output')
        if (out) out.textContent = Math.round(val * 100) + '%'
      } else {
        audio.start()
        audio.setVolume(kind, val)
        const out = el.parentElement?.querySelector('output')
        if (out) out.textContent = Math.round(val * 100) + '%'
      }
    })
  }
  renderSpells(isVeit = this.g?.coopRole === 'guest') {
    const de = getLang() === 'de'
    const host = $('spells')
    const list = isVeit ? veitSpellArt : spellArt
    const locMap = isVeit ? DE_VEIT_SPELLS : DE_SPELLS
    this.lastGuestMode = !!isVeit
    host.innerHTML = list
      .map((sp, i) => {
        const name = (de && locMap[sp.id]?.name) || sp.name
        const summary = (de && locMap[sp.id]?.summary) || sp.summary
        const costLabel = sp.cost ? `${sp.cost} ${de ? t('focus') : 'focus'}` : de ? t('free') : 'Free'
        return `<button data-do="spell${i}" title="${name} (${sp.key}) · ${costLabel} — ${summary}">
            <span class="spell-orb" style="--tone:${sp.tone}">
              <img src="${artUrl(sp.img)}" alt="${name}" />
              <svg class="cd-ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20"/></svg>
              <kbd>${sp.key}</kbd>
            </span>
            <em class="spell-label">${name}</em>
          </button>`
      })
      .join('')
    this.spellRefs = Array.from(host.children, (el, i) => ({
      el,
      sp: list[i],
      name: (de && locMap[list[i].id]?.name) || list[i].name,
      ring: el.querySelector('.cd-ring circle'),
      lbl: el.querySelector('.spell-label'),
    }))
  }
  applyLocaleChrome() {
    const de = getLang() === 'de'
    document.documentElement.lang = de ? 'de' : 'en'
    document.title = de ? t('title') : 'Saltbound · The Eighth Bell'
    const sub = document.querySelector('#splash .subtitle')
    if (sub) sub.textContent = de ? t('subtitle') : 'The Eighth Bell'
    const cred = document.querySelector('#splash .credits')
    if (cred) cred.textContent = de ? t('credits') : 'Tyrol   ◆   A tale of the Inn Valley'
    assign('btnCoop', de ? t('coopBtn') : 'Co-op')
    assign('btnGuide', de ? t('guideBtn') : 'Guide')
    assign('btnMap', de ? t('mapBtn') : 'Map')
    assign('btnGear', de ? t('gearBtn') : 'Gear')
    assign('btnChord', de ? t('chordBtn') : 'Chord')
    const coopBtn = document.querySelector('[data-do="coop"]')
    if (coopBtn) coopBtn.title = de ? '2-Spieler LAN-Koop' : '2-Player LAN Co-op'
    const pauseBtn = document.querySelector('[data-do="pause"]')
    if (pauseBtn) pauseBtn.setAttribute('aria-label', de ? t('paused') : 'Pause')
    const surgeWrap = document.querySelector('.surge-wrap')
    if (surgeWrap) surgeWrap.title = de ? 'Achter Akkord · Taste Z wenn voll' : 'Eighth Chord · Press Z when full'
    this.renderSpells()
  }
  title(hasSave) {
    audio.stopVoice()
    audio.place('title')
    this.mode = 'title'
    this.clearSubtitle()
    this.applyLocaleChrome()
    const de = getLang() === 'de'
    $('splash').hidden = false
    $('splashVideo')?.play?.().catch(() => {})
    $('hud').hidden = true
    $('menu').innerHTML = ''
    const liveBrowserHost = !coop.isNative && coop.serverInfo?.hostConnected
    $('start').innerHTML =
      (liveBrowserHost ? btn('coopJoinHere', de ? t('coopJoinBrowserLive') : '✦ Join Mara in Browser (Veit)', 'primary') : '') +
      (hasSave ? btn('continue', de ? t('continue') : 'Continue journey') : '') +
      btn(hasSave ? 'confirm' : 'new', de ? t('newJourney') : 'New journey') +
      btn('coop', de ? t('coopLan') : 'Co-op · LAN & Browser (Mara & Veit)') +
      btn('guide', de ? t('controls') : 'Controls') +
      btn('lang', de ? 'Sprache · Deutsch ⇄ EN' : 'Language · English ⇄ DE')
    this.onTitle?.()
  }
  renderCoop() {
    const de = getLang() === 'de'
    const prevInput = $('coopAddr')
    const hadFocus = document.activeElement === prevInput
    const defaultAddr =
      !coop.isNative && location.hostname && !['127.0.0.1', 'localhost'].includes(location.hostname)
        ? location.host
        : ''
    const savedVal = prevInput ? prevInput.value : defaultAddr
    const urls = coop.joinUrls
    const primaryUrl = coop.primaryJoinUrl
    const showLinkBox = (coop.role === 'host' && coop.listening) || urls.length > 0
    const linkListHtml = (urls.length ? urls : [primaryUrl]).map((u) => `<code>${u}</code>`).join('')
    const liveBrowserHost = !coop.isNative && coop.serverInfo?.hostConnected && coop.role !== 'host'
    const peersHtml = coop.isNative
      ? coop.peers.length
        ? coop.peers.map((name) => btn('coopJoin:' + name, (de ? '✦ Beitreten: ' : '✦ Join ') + name + ' (Veit)', 'primary')).join('')
        : `<p class="detail">${de ? t('coopScan') : 'Scanning local network for nearby Saltbound Macs…'}</p>`
      : liveBrowserHost
        ? btn('coopJoinHere', de ? t('coopJoinBrowserLive') : '✦ Join Mara in Browser (Veit)', 'primary')
        : `<p class="detail">${de ? t('coopBrowserJoinHint') : 'Open the host’s browser join link, or paste their IP / link below.'}</p>`
    const hostDesc = coop.isNative
      ? de
        ? t('coopHostDesc')
        : 'Host your world on this Mac. Your co-player joins as <b>Veit</b> from another Mac app or <b>any web browser</b> on the same Wi-Fi.'
      : de
        ? t('coopHostDescBrowser')
        : 'Host your world in this browser as <b>Mara</b>. Share the browser link so your co-player joins as <b>Veit</b>.'
    const hasQuickJoin = (coop.isNative && coop.peers.length > 0) || liveBrowserHost
    const pingText = coop.connected && coop.pingMs ? ` · ${coop.pingMs} ms` : ''
    const sparOn = !!this.g?.coopSpar
    const liveActions = coop.connected
      ? `<div class="coop-live-bar">
          ${btn('coopRally', de ? t('coopRallyBtn') : '✦ Salt-Step to Partner (2×G)', 'primary')}
          ${btn('coopSpar', sparOn ? (de ? t('coopSparStopBtn') : '⚔ End Friendly Spar') : de ? t('coopSparBtn') : '⚔ Start Friendly Spar (PvP)')}
          ${btn('coopDisconnect', de ? t('coopDisconnect') : 'Disconnect Co-op')}
        </div>`
      : ''
    this.card(
      'coop',
      de ? t('coopTitle') : 'Co-op · LAN & Browser (Mara & Veit)',
      `<div class="coop-status">${coop.role.toUpperCase()} · ${trStatus(coop.statusText)}${pingText}</div>
      ${liveActions}
      <div class="coop-roles">
        <div>${de ? t('coopRoleMara') : '<b>Mara · Silver Assayer</b> — 3-hit melee combo, Perfect Parry, Ember Shatter, Silex flight & Curse-Bite.'}</div>
        <div>${de ? t('coopRoleVeit') : '<b>Veit · Salt Seer</b> — Roams valley & interiors freely, 3-stage Resonant Staff, Brine Seal, Glacial Bind, Shared Sanctuary, Mending Tide & Cinder dragon fire.'}</div>
      </div>
      <div class="two">
        <section class="rows">
          ${tag(de ? t('coopHostTag') : 'Host (Play as Mara)')}
          <p class="detail">${hostDesc}</p>
          ${btn('coopHost', coop.role === 'host' && coop.listening ? (de ? t('coopHostingBtn') : 'Hosting as Mara ✓') : de ? t('coopHostBtn') : 'Host Game (Mara)', 'primary')}
          ${coop.role !== 'host' ? btn('coopHostBrowser', de ? t('coopHostOpenBrowser') : 'Host & Open Browser Tab (Veit)') : ''}
          ${
            showLinkBox
              ? `<div class="coop-link-box">
                  <small>${de ? t('coopBrowserLinkLabel') : 'Browser co-player link (any device on same Wi-Fi)'}</small>
                  <div class="coop-urls">${linkListHtml}</div>
                  <div class="coop-link-actions">
                    ${btn('coopCopy', de ? t('coopCopyLink') : 'Copy Browser Link')}
                    ${btn('coopOpenBrowser', de ? t('coopOpenBrowser') : 'Open in Browser')}
                  </div>
                </div>`
              : ''
          }
          ${coop.role !== 'solo' ? btn('coopDisconnect', de ? t('coopDisconnect') : 'Disconnect Co-op') : ''}
        </section>
        <section class="rows">
          ${tag(de ? t('coopJoinTag') : 'Join (Play as Veit)')}
          ${peersHtml}
          <input id="coopAddr" class="coop-input" type="text" placeholder="${de ? t('coopAddrPlaceholder') : 'Host IP or http://… join link'}" />
          ${btn('coopJoinInput', de ? t('coopJoinIp') : 'Join as Veit', hasQuickJoin ? '' : 'primary')}
        </section>
      </div>`
    )
    const input = $('coopAddr')
    if (input) {
      input.value = savedVal
      if (hadFocus) {
        input.focus()
        try {
          input.setSelectionRange(savedVal.length, savedVal.length)
        } catch {}
      }
    }
  }
  close() {
    audio.stopVoice()
    if (!this.g) return this.title(this.actions.hasSave())
    this.mode = ''
    $('splash').hidden = $('toast').hidden = true
    $('splashVideo')?.pause?.()
    $('menu').innerHTML = ''
    $('hud').hidden = false
    this.g.keys.clear()
    this.hud()
  }
  open(mode, html, chat = false) {
    this.mode = mode
    this.clearSubtitle()
    this.g?.keys.clear()
    $('hud').hidden = $('toast').hidden = true
    $('menu').className = chat ? 'dialog' : ''
    $('menu').innerHTML = html
  }
  card(mode, name, body, narrow = false, canClose = true) {
    this.open(
      mode,
      `<div class="card ${narrow ? 'narrow' : ''}"><header><h2>${name}</h2>${canClose ? btn('close', '<kbd>Esc</kbd>') : ''}</header>${body}</div>`
    )
  }
  speakLine(relPath) {
    this.currentVoice = relPath
    const wave = $('voiceWave')
    if (wave) wave.classList.toggle('speaking', !!relPath && audio.enabled && audio.voiceEnabled)
    if (!relPath) return
    audio.speak(relPath, () => {
      const w = $('voiceWave')
      if (w) w.classList.remove('speaking')
    })
  }
  clearSubtitle() {
    clearTimeout(this.subTimer)
    const el = $('subtitle')
    if (el) el.hidden = true
  }
  subtitle(speaker, text) {
    const el = $('subtitle')
    if (!el) return
    const meta = speakerMeta(speaker)
    const de = getLang() === 'de'
    const displaySpeaker = (de && DE_SPEAKERS[speaker]?.name) || speaker
    el.hidden = false
    el.innerHTML = `<img src="${artUrl(meta.img)}" alt="" /><div><strong>${displaySpeaker}</strong><span>${text}</span></div>`
    clearTimeout(this.subTimer)
    this.subTimer = setTimeout(() => {
      el.hidden = true
    }, 3600)
  }
  floatNumber(text, screenPos, tone = 'hit') {
    if (!screenPos || this.mode) return
    const host = $('floats')
    if (!host) return
    const el = document.createElement('span')
    el.className = 'flt ' + tone
    el.textContent = trFloat(text)
    el.style.left = Math.round(screenPos.x + (Math.random() - 0.5) * 26) + 'px'
    el.style.top = Math.round(screenPos.y - 10) + 'px'
    host.appendChild(el)
    setTimeout(() => el.remove(), 950)
  }
  dialog(pages, i = 0, sceneId = null) {
    const de = getLang() === 'de'
    const localized = de && sceneId != null && DE_TALE[sceneId] ? DE_TALE[sceneId] : pages
    this.pages = localized
    this.sceneId = sceneId
    this.page = i
    const [speaker, rawLine] = localized[i]
    const normKey =
      speaker +
      '::' +
      String(rawLine || '')
        .replace(/[’‘]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s+/g, ' ')
        .trim()
    const line = de && sceneId == null && DE_DIALOGUE[normKey] ? DE_DIALOGUE[normKey] : rawLine
    const meta = speakerMeta(speaker)
    const spDe = de && DE_SPEAKERS[speaker]
    const displaySpeaker = spDe ? spDe.name : speaker
    const displayRole = spDe ? spDe.role : meta.role
    const voiceKey = sceneId != null ? `tale_${sceneId}_${i}` : null
    const clip = voiceFor(speaker, rawLine, voiceKey)
    this.open(
      'dialog',
      `<div class="card chat">
      <div class="portrait-frame ${meta.kind === 'scene' ? 'scene' : ''}">
        ${
          meta.video
            ? `<video src="${artUrl(meta.video)}" poster="${artUrl(meta.img)}" autoplay loop muted playsinline></video>`
            : `<img src="${artUrl(meta.img)}" alt="${displaySpeaker}" />`
        }
      </div>
      <section>
        <div class="chat-head">
          <div>${tag(displaySpeaker)}<span class="speaker-role">${displayRole}</span></div>
          <div class="voice-controls">
            <span id="voiceWave" class="voice-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            ${clip ? btn('replayVoice', '🔊', 'voice-btn') : ''}
          </div>
        </div>
        <p>${line}</p>
        <footer>
          ${tag(i + 1 + ' / ' + localized.length)}
          ${btn('next', i === localized.length - 1 ? (de ? t('done') : 'Done ↵') : (de ? t('next') : 'Next ↵'), 'primary')}
        </footer>
      </section></div>`,
      true
    )
    this.speakLine(clip)
  }
  action(action) {
    const g = this.g,
      s = g?.story,
      de = getLang() === 'de'
    if (action === 'replayVoice') return this.currentVoice && this.speakLine(this.currentVoice)
    if (action.startsWith('sample:')) {
      const name = action.slice(7)
      const clip = sampleVoices[name]
      if (clip) audio.speak(localizeVoice(clip) || clip)
      return
    }
    if (action === 'new' || action === 'continue') return this.actions.start(action === 'continue')
    if (action === 'confirm')
      return this.card(
        'confirm',
        de ? t('confirmTitle') : 'New journey?',
        `<p class="detail">${de ? t('confirmCopy') : 'Starting fresh replaces your saved memory.'}</p>` +
          lines([btn('new', de ? t('startNew') : 'Start new journey', 'primary')]),
        true
      )
    if (action === 'next')
      return this.page + 1 >= this.pages.length ? this.close() : this.dialog(this.pages, this.page + 1, this.sceneId)
    if (action === 'lang') {
      setLang(getLang() === 'de' ? 'en' : 'de')
      this.applyLocaleChrome()
      if (this.mode === 'title') return this.title(this.actions.hasSave())
      return this.action('pause')
    }
    if (action === 'close') return this.close()
    if (action === 'guide') {
      const de = getLang() === 'de'
      const isVeit = g?.coopRole === 'guest'
      const list = isVeit ? veitSpellArt : spellArt
      const locMap = isVeit ? DE_VEIT_SPELLS : DE_SPELLS
      return this.card(
        action,
        de ? t('controls') : 'Controls',
        `<div class="two">
          <div>${tag(de ? t('keybinds') : 'Keybinds')}${grid(de ? DE_CONTROLS : controls)}</div>
          <section>
            ${tag(de ? t('saltArts') : 'Salt Arts')}
            <div class="guide-spells">${list
              .map((sp) => {
                const name = (de && locMap[sp.id]?.name) || sp.name
                return `<div class="guide-spell">
                    <img src="${artUrl(sp.img)}" alt="${name}" />
                    <div><b><kbd>${sp.key}</kbd> ${name}</b><div class="detail">${sp.cost ? sp.cost + (de ? ' Fokus · ' : ' focus · ') : de ? 'Frei · ' : 'Free · '}${sp.cd}s</div></div>
                  </div>`
              })
              .join('')}</div>
          </section>
        </div>`
      )
    }
    if (action === 'pause') {
      audio.stopVoice()
      const de = getLang() === 'de'
      const vols = audio.volumes
      const camSens = this.actions.camSens?.() ?? 1
      const invY = this.actions.invertY?.() ?? false
      const sliderRow = (kind, label, val, min = 0, max = 1, step = 0.05) =>
        `<label class="slider-row"><span>${label}</span><input type="range" data-slider="${kind}" min="${min}" max="${max}" step="${step}" value="${val.toFixed(2)}" /><output>${Math.round(val * 100)}%</output></label>`
      return this.card(
        'pause',
        de ? t('paused') : 'Paused',
        `<div class="two">
          <section class="rows">
            ${btn('close', de ? t('resume') : 'Resume', 'primary')}
            ${btn('manual', de ? t('saveMemory') : 'Save memory')}
            ${btn('pack', de ? t('gearAlchemy') : 'Gear & alchemy')}
            ${btn('journal', de ? t('fieldGuide') : 'Field guide')}
            ${btn('map', de ? t('valleyMap') : 'Valley map')}
            ${btn('coop', de ? t('coopLan') : 'Co-op · LAN & Browser (Mara & Veit)')}
            ${btn('fullscreen', de ? t('fullscreen') : 'Toggle full screen')}
            ${btn('guide', de ? t('controls') : 'Controls')}
            ${btn('title', de ? t('titleScreen') : 'Title screen')}
          </section>
          <section class="rows">
            ${tag(de ? t('settings') : 'Settings')}
            ${btn('lang', de ? 'Sprache · Deutsch ⇄ EN' : 'Language · English ⇄ DE')}
            ${btn('atmosphere', (de ? t('atmosphere') : 'Atmosphere') + ' · ' + (de ? t(this.actions.atmosphere()) : this.actions.atmosphere()))}
            ${btn('quality', (de ? t('resolution') : 'Resolution') + ' · ' + (de ? t(this.actions.quality()) : this.actions.quality()))}
            ${btn('invertY', (de ? t('invertY') : 'Invert Y-axis') + ' · ' + (invY ? (de ? t('on') : 'On') : de ? t('off') : 'Off'))}
            ${sliderRow('camSens', de ? t('camSens') : 'Camera Speed', camSens, 0.4, 2.0, 0.05)}
            <div class="toggle-row">
              ${btn('sound', (de ? t('audio') : 'Audio') + ': ' + (audio.enabled ? (de ? t('on') : 'On') : de ? t('off') : 'Off'), 'mini-btn')}
              ${btn('music', (de ? t('music') : 'Music') + ': ' + (audio.musicEnabled ? (de ? t('on') : 'On') : de ? t('off') : 'Off'), 'mini-btn')}
              ${btn('sfx', (de ? t('sfx') : 'SFX') + ': ' + (audio.sfxEnabled ? (de ? t('on') : 'On') : de ? t('off') : 'Off'), 'mini-btn')}
              ${btn('voice', (de ? t('voices') : 'Voices') + ': ' + (audio.voiceEnabled ? (de ? t('on') : 'On') : de ? t('off') : 'Off'), 'mini-btn')}
            </div>
            ${sliderRow('master', de ? t('volumeMaster') : 'Master', vols.master)}
            ${sliderRow('music', de ? t('volumeMusic') : 'Music', vols.music)}
            ${sliderRow('sfx', de ? t('volumeSfx') : 'SFX', vols.sfx)}
            ${sliderRow('voice', de ? t('volumeVoice') : 'Voice', vols.voice)}
          </section>
        </div>`
      )
    }
    if (action === 'coop') {
      coop.browse()
      return this.renderCoop()
    }
    if (action === 'coopHost') {
      if (!this.g) this.actions.start(this.actions.hasSave())
      this.actions.coopHost?.()
      return this.renderCoop()
    }
    if (action === 'coopHostBrowser') {
      if (!this.g) this.actions.start(this.actions.hasSave())
      this.actions.coopHost?.()
      this.renderCoop()
      setTimeout(() => coop.openBrowser(), 220)
      return
    }
    if (action === 'coopCopy') {
      const url = coop.primaryJoinUrl
      const done = () => notice(de ? t('coopCopied') : 'Browser join link copied: ' + url)
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(() => {
          const ta = document.createElement('textarea')
          ta.value = url
          ta.style.cssText = 'position:fixed;opacity:0'
          document.body.appendChild(ta)
          ta.select()
          try {
            document.execCommand('copy')
          } catch {}
          ta.remove()
          done()
        })
      } else {
        const ta = document.createElement('textarea')
        ta.value = url
        ta.style.cssText = 'position:fixed;opacity:0'
        document.body.appendChild(ta)
        ta.select()
        try {
          document.execCommand('copy')
        } catch {}
        ta.remove()
        done()
      }
      return
    }
    if (action === 'coopOpenBrowser') {
      if (coop.isNative && coop.role !== 'host') {
        if (!this.g) this.actions.start(this.actions.hasSave())
        this.actions.coopHost?.()
        this.renderCoop()
        setTimeout(() => coop.openBrowser(), 220)
        return
      }
      coop.openBrowser()
      return
    }
    if (action === 'coopJoinHere') {
      if (!this.g) this.actions.start(false)
      this.actions.coopJoin?.('')
      return this.renderCoop()
    }
    if (action === 'coopJoinInput') {
      const addr = $('coopAddr')?.value?.trim() || ''
      if (!this.g) this.actions.start(false)
      this.actions.coopJoin?.(addr)
      return this.renderCoop()
    }
    if (action.startsWith('coopJoin:')) {
      const target = action.slice(9)
      if (!this.g) this.actions.start(false)
      this.actions.coopJoin?.(target)
      return this.renderCoop()
    }
    if (action === 'coopDisconnect') {
      this.actions.coopDisconnect?.()
      return this.renderCoop()
    }
    if (action === 'coopRally') {
      this.close()
      if (g?.coopRole === 'guest') g.emit('coopAction', { act: 'rallyStep', x: g.mentor.x, z: g.mentor.z })
      else g?.coopRally('mara', true)
      return
    }
    if (action === 'coopSpar') {
      this.close()
      if (g?.coopRole === 'guest') g.emit('coopAction', { act: 'toggleSpar' })
      else g?.toggleSpar()
      return
    }
    if (action === 'title') {
      this.g = null
      this.title(this.actions.hasSave())
      return
    }
    if (action === 'fullscreen') return this.actions.fullscreen()
    if (action === 'quality') {
      this.actions.cycle()
      return this.action('pause')
    }
    if (action === 'atmosphere') {
      this.actions.cycleAtmosphere()
      return this.action('pause')
    }
    if (action === 'ancient') return g?.command('KeyZ')
    if (action === 'sound') {
      audio.toggle()
      return this.action('pause')
    }
    if (action === 'music') {
      audio.toggleMusic()
      return this.action('pause')
    }
    if (action === 'voice') {
      audio.toggleVoice()
      return this.action('pause')
    }
    if (action === 'sfx') {
      audio.toggleSfx()
      return this.action('pause')
    }
    if (action === 'invertY') {
      this.actions.toggleInvertY?.()
      return this.action('pause')
    }
    if (action === 'manual') {
      this.close()
      return g.save(true)
    }
    if (action === 'down') {
      audio.stopVoice()
      const waitingHost = g?.coopRole === 'guest' && g?.coopConnected
      return this.card(
        'down',
        de ? t('downTitle') : 'The bell falls silent',
        `<div class="npc-banner"><img src="${artUrl('art/portraits/veit.webp')}" alt="Veit" /><p class="folio">${
          waitingHost
            ? de ? 'Warte darauf, dass Mara an der letzten Erinnerung erwacht…' : 'Waiting for Mara to wake at the last memory…'
            : de ? t('downCopy') : 'Veit holds your last memory in salt.'
        }</p></div>` +
          (waitingHost ? '' : lines([btn('continue', de ? t('wakeLast') : 'Wake at last memory', 'primary')])),
        true,
        false
      )
    }
    if (action === 'mentor') {
      const story = [0, 7].includes(s.step) || (s.step === 9 && g.p.home)
      const chapTitle = (de ? DE_CHAPTERS[s.step] : chapters[s.step])[0]
      const errands = s.paid
        ? de ? t('missingPostDone') : 'Missing post · Done'
        : s.side
          ? (de ? 'Vermisste Post · ' : 'Missing post · ') + s.letters + '/2'
          : de ? t('missingPostAsk') : 'Ask about the missing post'
      const curStance = s.veitStance || (s.following ? 'free' : 'hold')
      const stanceRows = g.coopConnected
        ? []
        : [
            tag(de ? t('stanceTag') : 'Companion Stance (Own Will)'),
            btn('talk:stance:free', de ? t('stanceFree') : '✦ Free Will · Scouts, flanks, freezes & heals', 'stance-btn' + (curStance === 'free' ? ' active' : '')),
            btn('talk:stance:guard', de ? t('stanceGuard') : '🛡 Guardian · Stays close, shields & heals Mara', 'stance-btn' + (curStance === 'guard' ? ' active' : '')),
            btn('talk:stance:hold', de ? t('stanceHold') : '◇ Hold Position · Waits until called (G)', 'stance-btn' + (curStance === 'hold' ? ' active' : '')),
          ]
      this.card(
        'mentor',
        'Veit',
        `<div class="npc-banner">
          <img src="${artUrl('art/portraits/veit.webp')}" alt="Veit" />
          <p class="folio">${de ? t('veitGreet') : '“Shall I hold this moment in salt?”'}</p>
        </div>` +
          lines([
            btn('talk:quest', story ? '◆ ' + chapTitle : de ? t('askDir') : 'Ask for direction', 'primary'),
            btn('talk:save', de ? t('saveMemory') : 'Save memory'),
            !s.paid ? btn('talk:letters', errands) : '',
            !s.trained ? btn('talk:train', de ? t('learnShatter') : 'Learn Shattering Blow · 18 silver') : '',
            s.dead?.some((id) => id !== g.boss?.id)
              ? btn('talk:respawn', de ? '⚔ Talpatrouillen & Glutflügel neu fordern' : '⚔ Call Valley Patrols & Emberwings')
              : '',
            s.step >= 10
              ? btn('talk:rematch', de ? '🔥 Echo des Achten Ofens (Ruprecht-Rückkampf)' : '🔥 Echo of the Eighth Furnace (Boss Rematch)')
              : '',
            ...stanceRows,
          ]),
        true
      )
      audio.speak(localizeVoice(greetingVoices.mentor))
      return
    }
    if (action === 'merchant') {
      const isVeit = g.coopRole === 'guest'
      const stock = isVeit
        ? { potion: 5, crystalStaff: 22, mantle: 16, signet: 24, brooch: 26 }
        : { potion: 5, armor: 22, cloak: 16, helm: 27 }
      const owned = isVeit ? s.veitBag || [] : s.bag
      const kitSrc = isVeit ? veitKit : kit
      const deKitSrc = isVeit ? DE_VEIT_KIT : DE_KIT
      const items = Object.entries(stock)
        .filter(([id]) => id === 'potion' || !owned.includes(id))
        .map(([id, cost]) => {
          const meta = itemArt[id]
          const kEntry = (de && deKitSrc[id]) || kitSrc[id]
          const title = kEntry?.[0] || (de ? 'Heiltrank' : 'Healing draught')
          const hint = kEntry?.[2] || (de ? '+60 LP · Taste Q' : '+60 HP · Press Q')
          return btn(
            'buy:' + id,
            `<img class="shop-img" src="${artUrl(meta.img)}" alt="${title}" />
             <div class="shop-copy"><b>${title}</b><div class="detail">${hint}</div></div>
             <span class="shop-price">${cost} Ag</span>`,
            'shop-item'
          )
        })
      this.card(
        action,
        de ? t('elsbethTitle') : 'Elsbeth’s Stall',
        `<div class="npc-banner">
          <img src="${artUrl('art/portraits/elsbeth.webp')}" alt="Elsbeth" />
          <div>
            <p class="folio">${de ? t('elsbethQuote') : '“Steel, wool, and mountain tinctures.”'}</p>
            <div class="purse-pill"><img src="${artUrl('art/items/silver.webp')}" alt="" /> ${s.gold} ${de ? t('silver') : 'silver'}</div>
          </div>
        </div>` + (items.length ? lines(items) : `<p class="detail">${de ? t('soldOut') : 'Sold out.'}</p>`),
        true
      )
      audio.speak(localizeVoice(greetingVoices.merchant))
      return
    }
    if (action.startsWith('buy:')) {
      const id = action.slice(4)
      this.close()
      if (g.coopRole === 'guest') {
        g.emit('coopAction', { act: 'buy', id })
        return
      }
      return buy(g, id)
    }
    if (action === 'errand') {
      const target = contact(s)
      if (g.coopRole === 'guest') {
        g.mentor.pin = target
        g.mentor.flyTo = null
      } else {
        g.pin = target
        g.flyTo = null
      }
      this.close()
      notice('Tracking ' + target.name)
      return
    }
    if (action.startsWith('letter:')) {
      const pinObj = { ...g.items[Number(action.slice(7))], name: 'Veiled letter' }
      if (g.coopRole === 'guest') {
        g.mentor.pin = pinObj
        g.mentor.flyTo = null
      } else {
        g.pin = pinObj
        g.flyTo = null
      }
      this.close()
      return
    }
    if (action === 'letters')
      return this.dialog([
        ['Veit', 'I gave the courier two letters for my sisters. He hid them in wayside chests on the west road.'],
        ['Veit', 'Cast Revelio near the blue marks on your map and bring both back to me.'],
      ])
    if (action === 'thanks')
      return this.dialog([['Veit', 'Thank you. Take my mother’s silver star — it strengthens every salt art.']])
    if (action.startsWith('talk:')) {
      this.close()
      return g.talk(action.slice(5))
    }
    if (action === 'choice') {
      this.card(
        'choice',
        de ? t('inheritance') : 'The Inheritance',
        `<div class="npc-banner">
          <img src="${artUrl('art/portraits/veit.webp')}" alt="Veit" />
          <p class="folio">${de ? t('sevenFamilies') : 'The seven families wait on the stairs.'}</p>
        </div>` +
          lines([
            btn('end:common', de ? t('endCommon') : 'Share the mine among the families', 'primary'),
            btn('end:river', de ? t('endRiver') : 'Close the mine and build the ferry'),
          ]),
        true
      )
      audio.speak(localizeVoice(greetingVoices.choice))
      return
    }
    if (action.startsWith('end:')) return g.end(action.slice(4))
    if (action.startsWith('wear:')) {
      const id = action.slice(5)
      if (g.coopRole === 'guest') {
        g.equipVeit(id)
        g.emit('coopAction', { act: 'equipVeit', id })
      } else {
        g.equip(id)
      }
      return this.action(this.mode)
    }
    if (action === 'drinkInMenu') {
      g.command('KeyQ')
      return this.action(this.mode)
    }
    if (action === 'useTonic') {
      g.command('Digit5')
      return this.action(this.mode)
    }
    if (action === 'useOil') {
      g.command('Digit6')
      return this.action(this.mode)
    }
    if (action === 'brewInMenu' || action === 'craftTonic' || action === 'craftOil') {
      const cid = action === 'brewInMenu' ? 'brew' : action === 'craftTonic' ? 'tonic' : 'oil'
      if (g.coopRole === 'guest') g.emit('coopAction', { act: 'craft', id: cid })
      else g.craft(cid)
      return this.action(this.mode)
    }
    if (action === 'dragon') {
      s.dragon = s.dragon === 'dragon' ? 'wild' : 'dragon'
      return this.action('pack')
    }
    if (action === 'forge') {
      this.close()
      if (g.coopRole === 'guest') g.emit('coopAction', { act: 'craft', id: 'forge' })
      else g.craft('forge')
      return
    }
    if (action === 'pack' || action === 'armory') {
      const armor = action === 'armory'
      const isVeit = g.coopRole === 'guest'
      const curActor = g.viewer
      const actorIn = g.viewerIndoors
      const activeBag = isVeit ? s.veitBag || ['staff'] : s.bag
      const activeWear = isVeit ? s.veitWear || { weapon: 'staff' } : s.wear
      const activeKit = isVeit ? veitKit : kit
      const activeDeKit = isVeit ? DE_VEIT_KIT : DE_KIT
      const curWeapon = activeKit[activeWear.weapon] || (isVeit ? veitKit.staff : kit.sword)
      const upg = isVeit ? s.veitUpgrade || 0 : s.upgrade || 0
      const atk = curWeapon[3] + upg * 5
      const def = isVeit ? (activeWear.back ? 15 : 0) : activeWear.body ? 25 : 0
      const spPow = activeWear.neck ? 140 : 100
      const slotDefs = isVeit
        ? de
          ? [
              ['head', 'Kopf'],
              ['neck', 'Hals'],
              ['back', 'Umhang'],
              ['weapon', 'Stab'],
            ]
          : [
              ['head', 'Head'],
              ['neck', 'Neck'],
              ['back', 'Back'],
              ['weapon', 'Staff'],
            ]
        : de
          ? [
              ['head', 'Kopf'],
              ['neck', 'Hals'],
              ['body', 'Körper'],
              ['back', 'Umhang'],
              ['weapon', 'Waffe'],
            ]
          : [
              ['head', 'Head'],
              ['neck', 'Neck'],
              ['body', 'Body'],
              ['back', 'Back'],
              ['weapon', 'Weapon'],
            ]
      const mount = itemArt[isVeit ? 'wild' : s.dragon === 'wild' ? 'wild' : 'dragon']
      const rankIdx = Math.min(DE_RANKS.length - 1, Math.floor((g.level - 1) / 1.6))
      const rankTitle = isVeit ? (de ? 'Salzseher' : 'Salt Seer') : de ? DE_RANKS[rankIdx] : g.rankTitle
      const curHp = Math.ceil(isVeit ? curActor.hp || g.veitMaxHP : curActor.hp)
      const curMaxHp = isVeit ? g.veitMaxHP : g.maxHP

      return this.card(
        action,
        armor
          ? isVeit
            ? de ? 'Seher-Rüstkammer' : 'Seer Attunement'
            : de ? t('armory') : 'Armory'
          : isVeit
            ? de ? 'Veits Ausrüstung & Alchemie' : 'Veit’s Gear & Alchemy'
            : de ? t('gearAlchemy') : 'Gear & Alchemy',
        `<div class="gear-layout">
          <section class="hero-pane">
            <div class="hero-showcase">
              <img class="hero-portrait" src="${artUrl(isVeit ? 'art/portraits/veit.webp' : 'art/portraits/mara.webp')}" alt="${isVeit ? 'Veit' : 'Mara'}" />
              <div class="hero-stats">
                ${tag((de ? 'Stufe ' : 'Lvl ') + g.level + ' · ' + rankTitle)}
                <div class="stat-grid">
                  <div class="stat-pill"><span>${de ? 'LP' : 'HP'}</span><b>${curHp}/${curMaxHp}</b></div>
                  <div class="stat-pill"><span>${de ? 'ANG' : 'ATK'}</span><b>${atk}</b></div>
                  <div class="stat-pill"><span>${de ? 'SCH' : 'DEF'}</span><b>${def}%</b></div>
                  <div class="stat-pill"><span>${de ? 'KUNST' : 'ARTS'}</span><b>${spPow}%</b></div>
                </div>
                <div class="xp-line">
                  <div class="xp-track"><i style="width:${Math.round(g.xpProgress.frac * 100)}%"></i></div>
                  <small>${g.level >= 10 ? (de ? 'MAX STUFE' : 'MAX RANK') : `XP ${g.xpProgress.cur}/${g.xpProgress.needed}`} · ${de ? 'Finisher' : 'Finisher'} +${Math.round(45 + (g.level - 1) * 8)}% · ${de ? 'Akkord' : 'Chord'} +${Math.round((g.level - 1) * 20)}%</small>
                </div>
              </div>
            </div>

            <div class="slot-row" style="grid-template-columns:repeat(${slotDefs.length},1fr)">
              ${slotDefs
                .map(([slot, label]) => {
                  const eq = activeWear[slot]
                  const meta = eq ? itemArt[eq] : null
                  const eqName = eq ? (de && activeDeKit[eq]?.[0]) || activeKit[eq]?.[0] || eq : ''
                  const eqLore = eq ? (de && DE_ITEM_LORE[eq]) || meta?.lore || '' : ''
                  return `<div class="equip-slot ${eq ? 'filled' : ''}" title="${eq ? eqName + (eqLore ? ' · ' + eqLore : '') : label}">
                    ${meta ? `<img src="${artUrl(meta.img)}" alt="${eqName}" />` : `<span class="slot-empty">◇</span>`}
                    <small>${label}</small>
                  </div>`
                })
                .join('')}
            </div>

            <div class="mount-card">
              <img src="${artUrl(mount.img)}" alt="${mount.name}" />
              <div>
                <b>${mount.name}</b>
                <div class="detail">${de ? (isVeit || s.dragon === 'wild' ? 'Wilder Glutflügel' : 'Petrolblauer Alpendrache') : mount.title}</div>
                ${!isVeit && s.tamed ? btn('dragon', (de ? 'Wechseln zu ' : 'Switch to ') + (s.dragon === 'wild' ? 'Silex' : 'Cinder'), 'mini-btn') : ''}
              </div>
            </div>
          </section>

          <section class="pack-pane">
            ${tag(de ? t('satchel') : 'Satchel · click to equip')}
            <div class="item-grid">
              ${activeBag
                .map((id) => {
                  if (!activeKit[id]) return ''
                  const [, slot] = activeKit[id]
                  const [name, slotLbl, hint] = (de && activeDeKit[id]) || activeKit[id]
                  const wear = activeWear[slot] === id
                  const loreTip = (de && DE_ITEM_LORE[id]) || itemArt[id]?.lore || ''
                  return `<button class="item-tile ${wear ? 'active' : ''}" data-do="wear:${id}" title="${loreTip}">
                    <img src="${artUrl(itemArt[id].img)}" alt="${name}" />
                    <div class="tile-body"><b>${name}</b><div class="detail">${hint}</div></div>
                    <span class="tile-tag">${wear ? (de ? t('worn') : 'Worn') : slotLbl}</span>
                  </button>`
                })
                .join('')}
            </div>

            ${tag(de ? t('suppliesAlchemy') : 'Supplies & Alchemy')}
            <div class="supply-grid">
              <div class="supply-card">
                <img src="${artUrl('art/items/silver.webp')}" alt="" />
                <div><b>${s.gold}</b><small>${de ? t('silver') : 'Silver'}</small></div>
              </div>
              <div class="supply-card">
                <img src="${artUrl('art/items/potion.webp')}" alt="" />
                <div><b>${s.potions}</b><small>${de ? t('draught') : 'Draught'}</small></div>
                ${s.potions > 0 && curHp < curMaxHp ? btn('drinkInMenu', 'Q', 'mini-btn') : ''}
              </div>
              <div class="supply-card">
                <img src="${artUrl('art/items/herb.webp')}" alt="" />
                <div><b>${s.herbs}</b><small>${de ? t('sage') : 'Sage'}</small></div>
                ${actorIn && s.herbs > 0 ? btn('brewInMenu', '+2', 'mini-btn') : ''}
              </div>
              <div class="supply-card">
                <img src="${artUrl('art/spells/bloom.webp')}" alt="" />
                <div><b>${s.tonics || 0}</b><small>${de ? t('tonic') : 'Tonic'}</small></div>
                ${s.tonics > 0 ? btn('useTonic', '5', 'mini-btn') : actorIn && s.herbs > 0 ? btn('craftTonic', de ? '1 Salbei' : '1 sage', 'mini-btn') : ''}
              </div>
              <div class="supply-card">
                <img src="${artUrl('art/spells/ice.webp')}" alt="" />
                <div><b>${s.oils || 0}</b><small>${de ? t('frostOil') : 'Frost Oil'}</small></div>
                ${s.oils > 0 ? btn('useOil', '6', 'mini-btn') : actorIn && s.gold >= 10 ? btn('craftOil', '10 Ag', 'mini-btn') : ''}
              </div>
            </div>

            ${
              armor && upg < 3
                ? `<div class="armory-bar"><span>${isVeit ? (de ? 'Stabresonanz +' : 'Staff attunement +') : de ? 'Klingenschliff +' : 'Blade edge +'}${upg * 5}</span>${btn('forge', isVeit ? (de ? 'Abstimmen · 15 Ag' : 'Attune · 15 Ag') : de ? t('sharpen') : 'Sharpen · 15 Ag', 'primary')}</div>`
                : ''
            }
          </section>
        </div>`
      )
    }
    if (action.startsWith('jtab:')) {
      this.journalTab = action.slice(5)
      return this.action('journal')
    }
    if (action === 'journal') {
      const tab = this.journalTab || 'quests'
      const tabBar = `<div class="tabs">
        ${btn('jtab:quests', de ? t('quests') : 'Quests', tab === 'quests' ? 'tab active' : 'tab')}
        ${btn('jtab:spells', de ? t('arts') : 'Arts', tab === 'spells' ? 'tab active' : 'tab')}
        ${btn('jtab:codex', de ? t('people') : 'People', tab === 'codex' ? 'tab active' : 'tab')}
        ${btn('jtab:memories', de ? t('lore') : 'Lore', tab === 'memories' ? 'tab active' : 'tab')}
      </div>`

      let body = ''
      if (tab === 'quests') {
        const pct = Math.round((Math.min(s.step, 10) / 10) * 100)
        const unfoundLetters = s.side ? g.items.filter((i) => i.id === 'letter' && !s.opened.includes(i.i)) : []
        const chap = de ? DE_CHAPTERS[s.step] : chapters[s.step]
        const err = de ? DE_ERRANDS[s.lamps || 0] : errand(s)
        body = `
          <div class="quest-hero">
            <img src="${artUrl(chapterArt[s.step] || chapterArt[0])}" alt="" />
            <div class="quest-hero-copy">
              <div class="inspect-top">${tag((de ? t('chapter') : 'Chapter') + ' ' + (s.step + 1) + ' / 11')}<span class="badge-worn">${pct}%</span></div>
              <h3>${chap[0]}</h3>
              <p class="detail">${g.reminder(g.viewer, de ? 'de' : 'en')}</p>
              <div class="progress-track"><i style="width:${pct}%"></i></div>
              <div class="names">${btn('map', de ? t('valleyMap') : 'Valley map', 'primary')}${btn('guide', de ? t('controls') : 'Controls')}</div>
            </div>
          </div>

          <div class="side-grid">
            <div class="side-card">
              <img src="${artUrl(sideQuestArt.wicks)}" alt="" />
              <div class="side-copy">
                <div class="inspect-top"><b>${err[0]}</b><span class="side-prog">${s.lamps >= 4 ? (de ? 'Fertig' : 'Done') : (s.lamps || 0) + '/4'}</span></div>
                <div class="detail">${err[1]}</div>
                ${contact(s) ? btn('errand', (de ? 'Verfolgen: ' : 'Track ') + contact(s).name, 'mini-btn') : ''}
              </div>
            </div>

            <div class="side-card">
              <img src="${artUrl(sideQuestArt.post)}" alt="" />
              <div class="side-copy">
                <div class="inspect-top"><b>${de ? 'Die vermisste Post' : 'The missing post'}</b><span class="side-prog">${s.paid ? (de ? 'Fertig' : 'Done') : s.side ? s.letters + '/2' : 'Veit'}</span></div>
                <div class="detail">${s.paid ? (de ? 'Stern der Witwe erhalten.' : 'Widow’s star earned.') : s.side ? (de ? 'Enthülle verhüllte Briefe westlich von Hall.' : 'Reveal veiled letters west of Hall.') : de ? 'Frag Veit nach dem Boten.' : 'Ask Veit about the courier.'}</div>
                <div class="names">${unfoundLetters.map((i) => btn('letter:' + i.i, i.x < -900 ? (de ? 'West' : 'West') : de ? 'Ost' : 'East', 'mini-btn')).join('')}</div>
              </div>
            </div>

            <div class="side-card">
              <img src="${artUrl(sideQuestArt.aerie)}" alt="" />
              <div class="side-copy">
                <div class="inspect-top"><b>${de ? DE_PLACES.roost : 'Red Aerie'}</b><span class="side-prog">${s.tamed ? (de ? 'Gezähmt' : 'Tamed') : 'Wild'}</span></div>
                <div class="detail">${s.tamed ? (de ? 'Cinder in Ausrüstung freigeschaltet.' : 'Cinder unlocked in Gear.') : de ? 'Besiege einen wilden Glutflügel.' : 'Defeat a wild emberwing.'}</div>
                ${!s.tamed ? btn('mark:roost', de ? 'Verfolgen' : 'Track', 'mini-btn') : ''}
              </div>
            </div>

            <div class="side-card">
              <img src="${artUrl(sideQuestArt.caches)}" alt="" />
              <div class="side-copy">
                <div class="inspect-top"><b>${de ? 'Talfortschritt' : 'Valley Progress'}</b></div>
                <div class="prog-pills">
                  <span>${de ? 'Truhen' : 'Caches'} ${s.opened.length}/${g.items.length}</span>
                  <span>${de ? 'Ringe' : 'Rings'} ${s.rings?.length || 0}/${skyRings.length}</span>
                  <span>${de ? 'Feuerschalen' : 'Braziers'} ${s.braziers?.length || 0}/${braziers.length}</span>
                  <span>${de ? 'Seiten' : 'Pages'} ${s.pages?.length || 0}/${guidePages.length}</span>
                </div>
                ${
                  g.coopRole !== 'guest' && (s.step >= 10 || s.dead?.some((id) => id !== g.boss?.id))
                    ? `<div class="names">${
                        s.dead?.some((id) => id !== g.boss?.id)
                          ? btn('talk:respawn', de ? 'Patrouillen rufen' : 'Call Patrols', 'mini-btn')
                          : ''
                      }${s.step >= 10 ? btn('talk:rematch', de ? 'Ofen-Rückkampf' : 'Furnace Rematch', 'mini-btn') : ''}</div>`
                    : ''
                }
              </div>
            </div>
          </div>`
      } else if (tab === 'spells') {
        const isVeit = g.coopRole === 'guest'
        const list = isVeit ? veitSpellArt : spellArt
        const locMap = isVeit ? DE_VEIT_SPELLS : DE_SPELLS
        body = `<div class="spell-grimoire">${list
          .map((sp) => {
            const loc = de && locMap[sp.id]
            const name = loc?.name || sp.name
            const summary = loc?.summary || sp.summary
            return `<div class="grimoire-card" style="--tone:${sp.tone}">
              <div class="grimoire-art"><img src="${artUrl(sp.img)}" alt="${name}" /><kbd>${sp.key}</kbd></div>
              <div>
                <div class="inspect-top"><b>${name}</b><span class="side-prog">${sp.cost ? sp.cost + (de ? ' Fokus · ' : ' MP · ') : (de ? t('free') : 'Free') + ' · '}${sp.cd}s</span></div>
                <div class="detail">${summary}</div>
                ${!de && sp.lore ? `<div class="codex-bio">${sp.lore}</div>` : ''}
              </div>
            </div>`
          })
          .join('')}</div>`
      } else if (tab === 'codex') {
        body = `<div class="codex-grid">${codex
          .map((c) => {
            const cDe = de && DE_CODEX[c.name]
            const spDe = de && DE_SPEAKERS[c.name]
            const name = cDe?.name || spDe?.name || c.name
            const role = cDe?.role || spDe?.role || c.role
            const bio = cDe?.bio || c.bio
            return `<div class="codex-card">
              <img src="${artUrl(c.img)}" alt="${name}" />
              <div class="codex-copy">
                <div class="inspect-top"><b>${name}</b>${sampleVoices[c.name] ? btn('sample:' + c.name, '🔊', 'voice-btn') : ''}</div>
                <div class="detail">${role}</div>
                ${bio ? `<p class="codex-bio">${bio}</p>` : ''}
              </div>
            </div>`
          })
          .join('')}</div>`
      } else {
        const unlocked = Object.keys(tale).filter(
          (id) => id === s.ending || (+id < s.step && id !== '9') || (id === '9' && s.step >= 9)
        )
        body = `<div class="two">
          <section>
            ${tag(de ? t('replayScenes') : 'Replay Scenes')}
            <div class="rows">${
              unlocked
                .map((id) => btn('read:' + id, '◆ ' + ((de ? DE_CHAPTERS[id]?.[0] : chapters[id]?.[0]) || (de ? 'Epilog' : 'Epilogue'))))
                .join('') || `<p class="detail">${de ? 'Sprich mit Veit, um zu beginnen.' : 'Speak with Veit to begin.'}</p>`
            }</div>
          </section>
          <section>
            ${tag((de ? t('landmarkPages') : 'Landmark Pages') + ' · ' + (s.pages?.length || 0) + '/' + guidePages.length)}
            <div class="rows">${guidePages
              .map((pg) => {
                const found = s.pages?.includes(pg.id)
                const pgDe = de && DE_GUIDE_PAGES[pg.id]
                const pgTitle = pgDe?.title || pg.title
                const pgLore = pgDe?.lore || pg.lore
                return `<div class="page-entry ${found ? 'found' : ''}"><b>${found ? '✦ ' + pgTitle : '◇ ' + (de ? t('undiscovered') : 'Undiscovered')}</b>${found ? `<div class="detail">${pgLore}</div>` : ''}</div>`
              })
              .join('')}</div>
          </section>
        </div>`
      }

      return this.card(action, de ? t('fieldGuide') : 'Field Guide', tabBar + body)
    }
    if (action.startsWith('read:')) {
      const id = action.slice(5)
      return this.dialog(tale[id], 0, id)
    }
    if (action.startsWith('spell')) return g.command(['KeyR', 'Digit1', 'Digit2', 'Digit3', 'Digit4'][+action.at(-1)])
    if (action.startsWith('mark:')) {
      const targetPin = action === 'mark:quest' ? null : at(action.slice(5))
      if (g.coopRole === 'guest') {
        g.mentor.pin = targetPin
        g.mentor.flyTo = null
      } else {
        g.pin = targetPin
        g.flyTo = null
      }
      this.close()
      return notice(targetPin ? 'Tracking ' + targetPin.name : 'Tracking story')
    }
    if (action.startsWith('travel:')) {
      this.close()
      return g.fastTravel(action.slice(7))
    }
    if (action === 'map') return this.map()
  }
  map() {
    const g = this.g,
      world = g.world,
      s = g.story,
      de = getLang() === 'de'
    const placeName = (id) => (de && DE_PLACES[id]) || places[id][0]
    const travelBtns = Object.keys(places)
      .filter((id) => s.seen.includes(id))
      .map((id) => btn('travel:' + id, '✦ ' + placeName(id), 'mini-btn'))
      .join('')
    this.card(
      'map',
      de ? t('innValley') : 'Inn Valley',
      `<div class="atlas-wrap"><canvas id="atlas" width="1848" height="824"></canvas><div id="mapTip" hidden></div></div>
      <div class="names">${btn('mark:quest', de ? t('trackStory') : '◆ Track story', 'primary')}${contact(s) ? btn('errand', (de ? 'Verfolgen: ' : 'Track ') + contact(s).name) : ''}${Object.keys(
        places
      )
        .map((id) => btn('mark:' + id, placeName(id)))
        .join('')}</div>
      ${travelBtns && !g.combat ? `<div class="travel-row">${tag(de ? t('fastTravel') : 'Fast travel')}${travelBtns}</div>` : ''}
      <div class="foot"><span class="detail">${de ? t('mapFoot') : 'Click to pin · Shift+Click to Ping partner · Gold Story · Flame Brazier · White Mara · Aqua Veit'}</span>${tag('© OSM · BEV · Mapzen')}</div>`
    )
    const c = $('atlas'),
      ctx = c.getContext('2d')
    const [xmin, xmax, zmin, zmax] = world.bounds
    const x = (v) => ((v - xmin) / (xmax - xmin)) * c.width,
      z = (v) => ((v - zmin) / (zmax - zmin)) * c.height
    const dot = (o, r, col) => {
      ctx.beginPath()
      ctx.arc(x(o.x), z(o.z), r, 0, Math.PI * 2)
      ctx.fillStyle = col
      ctx.fill()
      ctx.strokeStyle = '#051419'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    // Render the static OSM terrain/streets/buildings basemap once and blit on subsequent opens.
    if (!this.atlasBase) {
      const base = document.createElement('canvas')
      base.width = c.width
      base.height = c.height
      const bctx = base.getContext('2d')
      const path = (ps) => {
        bctx.beginPath()
        for (const [a, b] of ps) bctx.lineTo(x(a), z(b))
      }
      const a = bctx.createRadialGradient(940, 380, 70, 940, 380, 1080)
      a.addColorStop(0, '#294544')
      a.addColorStop(1, '#0d1b22')
      bctx.fillStyle = a
      bctx.fillRect(0, 0, base.width, base.height)
      for (const area of world.data.areas)
        if (area.tags.natural === 'water') {
          path(area.outer)
          bctx.fillStyle = '#387c8a'
          bctx.fill()
        }
      for (const street of world.data.streets) {
        path(street.points)
        bctx.strokeStyle = '#d5bc8d72'
        bctx.lineWidth = 2
        bctx.stroke()
      }
      for (const building of world.data.buildings) {
        path(building.outer)
        bctx.fillStyle = '#a7997b'
        bctx.fill()
      }
      this.atlasBase = base
    }
    ctx.drawImage(this.atlasBase, 0, 0)
    // Dragon Sky-Rings
    for (let i = 0; i < skyRings.length; i++) {
      const [rx, rz] = skyRings[i]
      const done = s.rings?.includes(i)
      ctx.beginPath()
      ctx.arc(x(rx), z(rz), 9, 0, Math.PI * 2)
      ctx.strokeStyle = done ? '#5be8c8bb' : '#ffd272cc'
      ctx.lineWidth = 3
      ctx.stroke()
    }
    // Ancient Salt Braziers (amber diamond, glowing gold when lit)
    for (const br of braziers) {
      const lit = s.braziers?.includes(br.id)
      const bx = x(br.x), bz = z(br.z)
      ctx.beginPath()
      ctx.moveTo(bx, bz - 10)
      ctx.lineTo(bx + 8, bz)
      ctx.lineTo(bx, bz + 10)
      ctx.lineTo(bx - 8, bz)
      ctx.closePath()
      ctx.fillStyle = lit ? '#ffad42' : '#2a221c'
      ctx.fill()
      ctx.strokeStyle = lit ? '#fff0b0' : '#e0a952'
      ctx.lineWidth = 2.4
      ctx.stroke()
    }
    for (const npc of villagers) dot(npc, 9, '#73dac9')
    for (const dr of DOORWAYS) {
      ctx.fillStyle = '#ffdf88'
      ctx.strokeStyle = '#051419'
      ctx.lineWidth = 2
      ctx.fillRect(x(dr.x) - 5, z(dr.z) - 5, 10, 10)
      ctx.strokeRect(x(dr.x) - 5, z(dr.z) - 5, 10, 10)
    }
    for (const it of g.items)
      if (it.id === 'letter' && s.side && !s.opened.includes(it.i)) dot(it, 12, '#8bd9ff')
    for (const id in places) {
      const o = at(id)
      const discovered = s.seen?.includes(id)
      dot(o, 7, discovered ? '#f0c66c' : '#8a7e64')
      if (['bank', 'church', 'bridge'].includes(id)) continue
      ctx.font = '600 34px Quill, Georgia'
      ctx.textAlign = 'center'
      ctx.shadowColor = '#030b11'
      ctx.shadowBlur = 6
      ctx.fillStyle = discovered ? '#fff0ca' : '#c6bca4'
      ctx.fillText(placeName(id), x(o.x), z(o.z) - 20)
    }
    ctx.shadowBlur = 0
    const goal = g.viewer.home ? at(g.goalId === 'mentor' ? 'hall' : g.goalId) : g.goalFor(g.viewer)
    dot(goal, 15, '#f8be50')
    const drawHeading = (o, dir, col) => {
      const ox = x(o.x), oz = z(o.z)
      const ang = Math.atan2(-Math.cos(dir), -Math.sin(dir))
      ctx.beginPath()
      ctx.moveTo(ox, oz)
      ctx.arc(ox, oz, 32, ang - 0.36, ang + 0.36)
      ctx.closePath()
      ctx.fillStyle = col
      ctx.fill()
    }
    const maraMapPos = g.p.home ? at('hall') : g.p.interior && g.interiors[g.p.interior] ? g.interiors[g.p.interior].exit : g.p
    drawHeading(maraMapPos, g.p.yaw, 'rgba(255,255,255,0.22)')
    dot(maraMapPos, 9, '#fff')
    if (g.coopConnected || !g.p.home) {
      const mp = g.mentor.home
        ? at('hall')
        : g.mentor.interior && g.interiors[g.mentor.interior]
          ? g.interiors[g.mentor.interior].exit
          : g.mentor
      drawHeading(mp, g.mentor.yaw ?? g.mentor.dir, 'rgba(98,255,234,0.22)')
      dot(mp, 9, '#62ffea')
    }
    if (g.coopPing && !g.coopPing.home && !g.coopPing.interior) {
      dot(g.coopPing, 12, '#ffe08a')
    }
    const myPin = g.coopRole === 'guest' ? g.mentor.pin : g.pin
    if (myPin) dot(myPin, 10, '#72ffda')
    // Hover tooltip showing nearest landmark, brazier, doorway or villager + distance
    const tip = $('mapTip')
    const pois = [
      ...Object.keys(places).map((id) => ({ ...at(id), label: placeName(id) + (s.seen?.includes(id) ? '' : de ? ' (Unentdeckt)' : ' (Undiscovered)') })),
      ...braziers.map((br) => ({ x: br.x, z: br.z, label: ((de && DE_BRAZIERS[br.id]) || br.name) + (s.braziers?.includes(br.id) ? (de ? ' · Entzündet' : ' · Lit') : '') })),
      ...villagers.map((v) => ({ x: v.x, z: v.z, label: v.name })),
      ...DOORWAYS.map((dr) => ({ x: dr.x, z: dr.z, label: (de && DE_DOORWAYS[dr.id]) || dr.name })),
    ]
    const viewerOrigin = g.viewer.home ? at('hall') : g.viewer.interior && g.interiors[g.viewer.interior] ? g.interiors[g.viewer.interior].exit : g.viewer
    c.onpointermove = (e) => {
      if (!tip) return
      const r = c.getBoundingClientRect()
      const mx = e.clientX - r.left, my = e.clientY - r.top
      const wx = xmin + ((xmax - xmin) * mx) / r.width
      const wz = zmin + ((zmax - zmin) * my) / r.height
      let best = null, bestD = 58
      for (const poi of pois) {
        const dd = Math.hypot(poi.x - wx, poi.z - wz)
        if (dd < bestD) { bestD = dd; best = poi }
      }
      if (best) {
        tip.hidden = false
        tip.style.left = Math.round(mx) + 'px'
        tip.style.top = Math.round(my) + 'px'
        tip.textContent = `${best.label} · ${Math.round(Math.hypot(best.x - viewerOrigin.x, best.z - viewerOrigin.z))} m`
      } else {
        tip.hidden = true
      }
    }
    c.onpointerleave = () => { if (tip) tip.hidden = true }
    c.onclick = (e) => {
      const r = c.getBoundingClientRect()
      const px = clamp(xmin + ((xmax - xmin) * (e.clientX - r.left)) / r.width, xmin + 2, xmax - 2)
      const pz = clamp(zmin + ((zmax - zmin) * (e.clientY - r.top)) / r.height, zmin + 2, zmax - 2)
      if (e.shiftKey && g.coopConnected) {
        const label = g.coopRole === 'guest' ? (de ? 'Veit Karten-Ping' : 'Veit map ping') : de ? 'Mara Karten-Ping' : 'Mara map ping'
        if (g.coopRole === 'guest') g.emit('coopAction', { act: 'ping', x: px, z: pz, label })
        else g.setCoopPing('mara', px, pz, 0, label)
        this.close()
        notice(de ? 'Koop-Ping auf der Karte gesetzt' : 'Co-op map ping dropped!')
        return
      }
      if (g.coopRole === 'guest') {
        g.mentor.pin = { x: px, z: pz }
        g.mentor.flyTo = null
      } else {
        g.pin = { x: px, z: pz }
        g.flyTo = null
      }
      this.close()
      notice(de ? 'Wegpunkt gesetzt' : 'Waypoint pinned')
    }
  }
  hud(stage = null) {
    const g = this.g,
      { p, story: s, cd } = g,
      dom = this.dom
    dom.hud.hidden = !!cd.bite
    if (cd.bite) dom.toast.hidden = true
    document.body.classList.toggle('cinema', !!cd.bite)
    if (cd.bite) return
    const isGuest = g.coopRole === 'guest'
    if (this.lastGuestMode !== isGuest) this.renderSpells(isGuest)
    const actor = isGuest ? g.mentor : p
    const de = getLang() === 'de'
    const aim = g.aiming
    const d = distance(actor, aim)
    const zoneLabel = (who) =>
      who.home
        ? de ? 'Hall · Herd' : 'Hall · Hearth'
        : who.interior && g.interiors[who.interior]
          ? (de && DE_DOORWAYS[who.interior]) || g.interiors[who.interior].name
          : g.duel && !g.actorIndoors(who)
            ? de ? 'Achter Schmelzofen' : 'Eighth Furnace'
            : who.x < -1390
              ? 'Innsbruck'
              : who.x > -285
                ? 'Hall in Tirol'
                : de ? 'Inntal' : 'Inn Valley'
    assign(
      'district',
      actor.home
        ? de ? 'Hall · Herd' : 'Hall · Hearth'
        : actor.interior && g.interiors[actor.interior]
          ? (de && DE_DISTRICTS[g.interiors[actor.interior].district]) || g.interiors[actor.interior].district
          : zoneLabel(actor)
    )
    assign('chapter', (de ? DE_CHAPTERS[s.step] : chapters[s.step])[0])
    assign('objective', g.reminder(actor, de ? 'de' : 'en'))
    const wantThumb = artUrl(chapterArt[s.step] || chapterArt[0])
    if (dom.questThumb && !dom.questThumb.src.endsWith(wantThumb)) dom.questThumb.src = wantThumb
    const myPin = isGuest ? g.mentor.pin : g.pin
    dom.compass.hidden = (g.duel && !g.actorIndoors(actor)) || (s.step === 10 && !myPin)
    dom.needle.style.transform = 'rotate(' + (actor.yaw - bearing(actor, aim) - Math.PI / 2) + 'rad)'
    if (dom.compassCard) {
      const dirs = de ? ['N', 'NW', 'W', 'SW', 'S', 'SO', 'O', 'NO'] : ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE']
      const normYaw = ((actor.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      const card = dirs[Math.round(normYaw / (Math.PI / 4)) % 8]
      if (dom.compassCard.textContent !== card) dom.compassCard.textContent = card
    }
    assign('range', (myPin ? (de ? 'Marke ' : 'Pin ') : '') + Math.round(d) + ' m')

    const target = g.activeTargetFor(actor, 36)
    dom.foe.hidden = !target
    document.body.classList.toggle('has-foe', !!target)
    if (dom.reticle) {
      const pos = target && stage ? stage.project(target, target.kind === 'wild' ? 2.4 : 1.35) : null
      dom.reticle.hidden = !pos
      if (pos) {
        dom.reticle.style.transform = `translate3d(${Math.round(pos.x)}px,${Math.round(pos.y)}px,0) translate(-50%,-50%)`
        assign(
          'retStatus',
          target.shield
            ? de ? 'SCHILD · R' : 'SHIELDED · R'
            : target.ice > 0
              ? de ? 'GEFROREN · 1' : 'FROZEN · 1'
              : target.attuned > 0
                ? de ? 'RESONANZ · F' : 'ATTUNED · F'
                : target.sealed > 0
                  ? de ? 'VERSIEGELT' : 'SEALED'
                  : target.mark > 0
                    ? de ? 'ENTBLÖSST' : 'EXPOSED'
                    : ''
        )
      }
    }
    if (target) {
      meter('life', target.life / target.max)
      assign(
        'foeName',
        target === g.boss
          ? de ? 'Ruprecht · Der falsche Erbe' : 'Ruprecht · The False Heir'
          : target.kind === 'wild'
            ? de ? 'Wilder Glutflügel' : 'Wild Emberwing'
            : target.role === 'captain'
              ? de ? 'Münzhauptmann' : 'Mint Captain'
              : target.role === 'inquisitor'
                ? de ? 'Salz-Inquisitor' : 'Salt Inquisitor'
                : de ? 'Münzwache' : 'Mint Guard'
      )
      const wantFoe = artUrl(
        target === g.boss ? 'art/portraits/ruprecht.webp' : target.kind === 'wild' ? 'art/items/cinder.webp' : 'art/items/armor.webp'
      )
      if (dom.foePic && !dom.foePic.src.endsWith(wantFoe)) dom.foePic.src = wantFoe
    }
    // Floating mini health/status bars over nearby damaged or afflicted non-boss foes
    if (this.enemyBarPool?.length) {
      let used = 0
      if (stage && !g.actorIndoors(actor) && !cd.bite) {
        for (const f of g.enemies) {
          if (used >= this.enemyBarPool.length) break
          if (f === g.boss || f === target || !g.alive(f, actor) || f.kneel) continue
          const afflicted = f.life < f.max || f.ice > 0 || f.attuned > 0 || f.sealed > 0 || f.shield
          if (!afflicted || distance(actor, f) > 30) continue
          const pos = stage.project(f, f.kind === 'wild' ? 3.5 : 2.2)
          if (!pos) continue
          const slot = this.enemyBarPool[used++]
          slot.el.hidden = false
          slot.el.style.transform = `translate3d(${Math.round(pos.x)}px,${Math.round(pos.y)}px,0) translate(-50%,-100%)`
          slot.fill.style.transform = 'scaleX(' + clamp(f.life / f.max, 0, 1) + ')'
          const pipTxt = f.shield
            ? de ? 'SCHILD' : 'WARD'
            : f.ice > 0
              ? de ? 'EIS' : 'ICE'
              : f.attuned > 0
                ? de ? 'RESONANZ' : 'ATTUNED'
                : f.sealed > 0
                  ? de ? 'SIEGEL' : 'SEAL'
                  : ''
          if (slot.pip.textContent !== pipTxt) slot.pip.textContent = pipTxt
        }
      }
      for (let i = used; i < this.enemyBarPool.length; i++) this.enemyBarPool[i].el.hidden = true
    }
    if (dom.medal) {
      dom.medal.classList.toggle('veit-mode', isGuest)
      dom.medal.title = isGuest
        ? de ? 'Veit · Salzseher' : 'Veit · Salt Seer'
        : de ? 'Mara · Silberprobiererin' : 'Mara · Silver Assayer'
    }
    const partner = isGuest ? p : g.mentor
    const together = sameZone(p, g.mentor)
    if (dom.partnerPill) {
      dom.partnerPill.hidden = !g.coopConnected
      dom.partnerPill.classList.toggle('spar', !!g.coopSpar)
      if (g.coopConnected) {
        const dist = Math.round(distance(p, g.mentor))
        const downSec = Math.ceil(partner.downTimer || 0)
        const downStr = (de ? 'AM BODEN' : 'DOWNED') + (downSec > 0 ? ` ${downSec}s` : '!')
        const pingStr = coop.pingMs ? ` · ${coop.pingMs}ms` : ''
        const sparStr = g.coopSpar ? (de ? ' · ⚔ DUELL' : ' · ⚔ SPAR') : ''
        const locStr = together ? `${dist}m` : zoneLabel(partner)
        const pName = isGuest ? 'Mara' : 'Veit'
        const hpStr = partner.down ? downStr : `${Math.round(partner.hp || 100)} ${de ? 'LP' : 'HP'}`
        dom.partnerPill.textContent = `${pName} · ${hpStr} · ${locStr}${sparStr}${pingStr}`
      }
    }
    if (dom.partnerTag) {
      const showTag = g.coopConnected && stage && !cd.bite && together
      dom.partnerTag.hidden = !showTag
      if (showTag) {
        const pos = stage.projectEdge(partner, partner.flying ? 3.2 : 2.1)
        const dist = Math.round(distance(p, g.mentor))
        const downed = !!partner.down
        const downSec = Math.ceil(partner.downTimer || 0)
        dom.partnerTag.classList.toggle('downed', downed)
        dom.partnerTag.style.transform = `translate3d(${Math.round(pos.x)}px,${Math.round(pos.y)}px,0) translate(-50%,-50%)`
        assign(
          'ptLabel',
          downed
            ? `${de ? 'WIEDERBELEBEN' : 'REVIVE'} ${isGuest ? 'MARA' : 'VEIT'} (E)${downSec > 0 ? ' · ' + downSec + 's' : ''}`
            : `${isGuest ? 'Mara' : 'Veit'} · ${dist}m`
        )
      }
    }
    if (dom.pingTag) {
      const ping = g.coopPing
      const showPing = !!(ping && sameZone(actor, ping) && stage && !cd.bite)
      dom.pingTag.hidden = !showPing
      if (showPing) {
        const pos = stage.projectEdge(ping, 3.4)
        const pd = Math.round(distance(actor, ping))
        dom.pingTag.style.transform = `translate3d(${Math.round(pos.x)}px,${Math.round(pos.y)}px,0) translate(-50%,-50%)`
        assign('pingLabel', `${ping.label} · ${pd}m`)
      }
    }
    if (dom.harmonicBanner) {
      const h = g.coopHarmonic
      const showH = !!(h && g.coopConnected && !cd.bite && (h.by === 'mara') === isGuest)
      dom.harmonicBanner.hidden = !showH
      if (showH) {
        dom.harmonicBanner.textContent = de
          ? `✦ HARMONIE-FENSTER · DRÜCKE Z FÜR ZWILLINGS-AKKORD (${h.timer.toFixed(1)}s)`
          : `✦ HARMONIC RESONANCE · PRESS Z FOR TWIN EIGHTH CHORD (${h.timer.toFixed(1)}s)`
      }
    }
    meter('hp', isGuest ? (actor.hp || 100) / (g.veitMaxHP || 100) : p.hp / g.maxHP)
    meter('mp', (actor.mp ?? 100) / 100)
    meter('surge', (s.surge || 0) / 100)
    const harmonicReady = !!(g.coopHarmonic && (g.coopHarmonic.by === 'mara') === isGuest)
    if (dom.surgeBtn) dom.surgeBtn.classList.toggle('ready', (s.surge || 0) >= 100 || harmonicReady)
    assign('rankBadge', String(g.level))
    if (dom.xpArc) {
      dom.xpArc.style.strokeDashoffset = (232.5 * (1 - g.xpProgress.frac)).toFixed(1)
    }

    if (dom.combo) {
      if (isGuest) {
        dom.combo.hidden = !(g.mentor.combo > 1 && g.mentor.comboTimer > 0)
        if (!dom.combo.hidden) {
          dom.combo.textContent =
            g.mentor.combo === 3
              ? de ? '✦ 3× RESONANZLANZE!' : '✦ 3× RESONANT LANCE!'
              : g.mentor.combo + (de ? '× RESONANZ' : '× RESONANCE')
        }
      } else {
        dom.combo.hidden = !(g.combo > 1 && g.comboTimer > 0)
        if (!dom.combo.hidden)
          dom.combo.textContent = g.combo === 3 ? '✦ 3× FINISHER' : g.combo + (de ? '× KOMBO' : '× COMBO')
      }
    }
    document.body.classList.toggle('boosting', !!(actor.flying && (actor.move > 0.85 || (isGuest ? actor.boost > 0 : cd.boost > 0))))
    const hurtTint = isGuest ? actor.hit > 0 : !!cd.hurt
    const wardTint = isGuest ? actor.ward > 0 || actor.deflect > 0 : !!(cd.ward || cd.deflect)
    const tint = hurtTint ? 'hurt' : wardTint ? 'ward' : ''
    if (this.lastTint !== tint) {
      dom.glass.dataset.tint = tint
      this.lastTint = tint
    }

    const rawHint = g.interaction?.[1]
    const hint = trPrompt(rawHint)
    if (this.lastHint !== hint) {
      dom.prompt.innerHTML = hint ? '<kbd>E</kbd>' + hint : ''
      this.lastHint = hint
    }

    const supplyStr =
      `<span class="chip"><img class="mini-icon" src="${artUrl('art/items/potion.webp')}" alt="" /><kbd>Q</kbd>${s.potions}</span>` +
      (s.tonics > 0 ? `<span class="chip"><kbd>5</kbd>${s.tonics}</span>` : '') +
      (s.oils > 0 ? `<span class="chip"><kbd>6</kbd>${s.oils}</span>` : '') +
      `<span class="chip"><img class="mini-icon" src="${artUrl('art/items/silver.webp')}" alt="" />${s.gold}</span>`
    if (this.lastSupply !== supplyStr) {
      dom.supply.innerHTML = supplyStr
      this.lastSupply = supplyStr
    }

    if (dom.buffs) {
      const ton = isGuest ? actor.tonic || 0 : cd.tonic || 0
      const oil = isGuest ? actor.oil || 0 : cd.oil || 0
      const bStr =
        (ton > 0 ? `<span class="buff-pill gold">${de ? 'Tonikum' : 'Tonic'} ${Math.ceil(ton)}s</span>` : '') +
        (oil > 0 ? `<span class="buff-pill ice">${de ? 'Frost' : 'Frost'} ${Math.ceil(oil)}s</span>` : '')
      if (this.lastBuffs !== bStr) {
        dom.buffs.innerHTML = bStr
        this.lastBuffs = bStr
      }
    }

    assign(
      'hints',
      g.duel && !g.actorIndoors(actor)
        ? g.boss.kneel
          ? g.boss.mark
            ? isGuest
              ? de ? 'Mara beißt die Naht · Beschütze sie!' : 'Seam open · Guard Mara!'
              : de ? 'E Naht beißen' : 'E Bite his neck'
            : de ? 'R Revelio wirken · Naht enthüllen' : 'R Revelio · Expose neck seam'
          : g.boss.shield
            ? de ? 'R Silberspiegel brechen · Leertaste Ausweichen' : 'R Shatter silver mirror · Space Dodge'
            : isGuest
              ? de ? 'F Resonanzstab · 1 Siegel · 2 Eis · 3 Zuflucht · RMB Parade' : 'F Resonant Staff · 1 Seal · 2 Bind · 3 Sanctuary · RMB Parry'
              : de ? 'F Angriff · Rechtsklick Parade · Leertaste Ausweichen' : 'F Strike · RMB Parry · Space Dodge'
        : actor.flying
          ? (de ? 'F Feuer · X Böe · V Landen · T ' : 'F Fire · X Gust · V Land · T ') +
            ((isGuest ? actor.flyTo : g.flyTo) ? (de ? 'Manuell' : 'Manual') : 'Auto') +
            ' · ' +
            Math.round(actor.alt) +
            'm'
          : actor.home
            ? isGuest
              ? de ? 'H Hall · E Herd/Werkbank · 2×G Zu Mara' : 'H Hall · E Craft/Rest · 2×G Rally'
              : de ? 'G Veit · H Hall' : 'G Veit · H Hall'
            : actor.interior
              ? de ? 'E Interagieren · H Heim' : 'E Interact · H Home'
              : isGuest
                ? de ? 'F Resonanzstab · 1 Siegel · 2 Eis · 3 Zuflucht · 4 Heilflut · V Cinder · N Ping · 2×G Rally' : 'F Staff · 1 Seal · 2 Bind · 3 Sanctuary · 4 Tide · V Cinder · N Ping · 2×G Rally'
                : (s.step >= 2 ? (de ? 'V Drache · ' : 'V Mount · ') : '') +
                  (g.coopConnected
                    ? de ? 'N Ping · 2×G Rally · O Himmel · H Heim' : 'N Ping · 2×G Rally · O Sky · H Home'
                    : de ? 'G Veit · O Himmel · H Heim' : 'G Veit · O Sky · H Home')
    )

    for (const ref of this.spellRefs) {
      const { el, sp, name, ring, lbl } = ref
      const left = isGuest ? cd['v_' + sp.id] || 0 : cd[sp.id + 'Lock'] || 0
      const active =
        (sp.id === 'reveal' && cd.reveal > 0) ||
        (sp.id === 'ward' && (isGuest ? actor.ward > 0 : cd.ward > 0))
      const lowMp = (actor.mp ?? 100) < sp.cost
      el.classList.toggle('cooling', left > 0)
      el.classList.toggle('active-spell', active)
      el.classList.toggle('low-mp', !left && lowMp)
      if (ring) {
        const frac = left > 0 ? clamp(left / sp.cd, 0, 1) : 0
        ring.style.strokeDashoffset = (125.6 * (1 - frac)).toFixed(1)
      }
      const text = left > 0 ? Math.ceil(left) + 's' : name
      if (lbl && lbl.textContent !== text) lbl.textContent = text
    }
  }
}
