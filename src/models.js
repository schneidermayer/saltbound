import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

const loader = new GLTFLoader()
const bank = new Map()
const baseUrl = () => (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/')
const _vA = new T.Vector3()
const _vB = new T.Vector3()
const _vC = new T.Vector3()
const _vD = new T.Vector3()
const _qA = new T.Quaternion()
const _qB = new T.Quaternion()
const _qC = new T.Quaternion()

function aimBoneToward(bone, childBone, targetWorld, blend) {
  if (!bone || !childBone || blend <= 0.001) return
  bone.getWorldPosition(_vA)
  childBone.getWorldPosition(_vB)
  _vC.subVectors(_vB, _vA)
  _vD.subVectors(targetWorld, _vA)
  if (_vC.lengthSq() < 1e-6 || _vD.lengthSq() < 1e-6) return
  _vC.normalize()
  _vD.normalize()
  _qA.setFromUnitVectors(_vC, _vD)
  bone.parent.getWorldQuaternion(_qB)
  _qC.copy(_qB).invert().multiply(_qA).multiply(_qB).multiply(bone.quaternion)
  bone.quaternion.slerp(_qC, blend)
}

const MODEL_SPECS = {
  mara: { height: 1.72, human: true },
  veit: { height: 1.8, human: true },
  ruprecht: { height: 2.18, human: true },
  guard: { height: 1.82, human: true },
  elsbeth: { height: 1.66, human: true },
  jorg: { height: 1.78, human: true },
  leni: { height: 1.68, human: true },
  silex: { span: 11.5, human: false },
  cinder: { span: 12.2, human: false },
}

const KIND_TO_MODEL = {
  hero: 'mara',
  mentor: 'veit',
  boss: 'ruprecht',
  guard: 'guard',
  dragon: 'silex',
  wild: 'cinder',
}

export async function loadModels() {
  if (typeof fetch === 'undefined') return
  await Promise.all(
    Object.keys(MODEL_SPECS).map(async (id) => {
      if (bank.has(id)) return
      try {
        bank.set(id, await loader.loadAsync(baseUrl() + 'models/' + id + '.glb'))
      } catch (e) {
        console.warn('Model load fallback for', id, e?.message || e)
      }
    })
  )
}

export function hasModel(id) {
  return bank.has(id)
}

function findBone(root, exactList, fallbackSubstrings = []) {
  let found = null
  root.traverse((o) => {
    if (found || !o.isBone) return
    const n = o.name.toLowerCase().replace(/^mixamorig:?/, '')
    if (exactList.includes(n)) found = o
  })
  if (found || !fallbackSubstrings.length) return found
  root.traverse((o) => {
    if (found || !o.isBone) return
    const n = o.name.toLowerCase()
    for (const p of fallbackSubstrings) {
      if (n.includes(p)) {
        found = o
        return
      }
    }
  })
  return found
}

function enhanceCharacterMaterial(m, rimHex = 0xffe2b0, rimStrength = 0.24) {
  if (!m || !m.isMeshStandardMaterial) return
  m.envMapIntensity = 0.96
  m.side = T.DoubleSide
  const rimCol = new T.Color(rimHex)
  m.customProgramCacheKey = () => 'saltbound-char-rim-v1'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol }
    shader.uniforms.uRimStrength = { value: rimStrength }
    shader.fragmentShader =
      'uniform vec3 uRimColor; uniform float uRimStrength;\n' +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 viewDirN = normalize(vViewPosition);
        float rimF = pow(1.0 - max(0.0, dot(normalize(normal), viewDirN)), 3.2);
        gl_FragColor.rgb += uRimColor * rimF * uRimStrength;
        #include <dithering_fragment>`
      )
  }
  m.needsUpdate = true
}

function makeWeapons() {
  const g = new T.Group()
  const steel = new T.MeshStandardMaterial({
    color: 0xd8e6ec,
    metalness: 0.9,
    roughness: 0.2,
    emissive: 0x000000,
    emissiveIntensity: 0,
  })
  const brass = new T.MeshStandardMaterial({ color: 0xe3b45e, metalness: 0.86, roughness: 0.25 })
  const leather = new T.MeshStandardMaterial({ color: 0x4b2c1e, roughness: 0.82 })
  const jade = new T.MeshStandardMaterial({
    color: 0x4ef2d8,
    emissive: 0x1b8a78,
    emissiveIntensity: 0.8,
    roughness: 0.18,
  })

  const sword = new T.Group()
  const sGrip = new T.Mesh(new T.CylinderGeometry(0.015, 0.017, 0.22, 8), leather)
  const sGuard = new T.Mesh(new T.BoxGeometry(0.22, 0.024, 0.032), brass)
  sGuard.position.y = 0.11
  const sBlade = new T.Mesh(new T.BoxGeometry(0.038, 0.86, 0.012), steel)
  sBlade.position.y = 0.54
  const sTip = new T.Mesh(new T.ConeGeometry(0.022, 0.14, 4), steel)
  sTip.position.y = 1.04
  const sGem = new T.Mesh(new T.OctahedronGeometry(0.022), jade)
  sGem.position.y = -0.12
  const sBase = new T.Object3D()
  sBase.position.y = 0.14
  const sTipM = new T.Object3D()
  sTipM.position.y = 1.08
  sword.add(sGrip, sGuard, sBlade, sTip, sGem, sBase, sTipM)
  sword.userData = { base: sBase, tip: sTipM }

  const axe = new T.Group()
  const aHaft = new T.Mesh(new T.CylinderGeometry(0.017, 0.019, 0.96, 8), leather)
  aHaft.position.y = 0.34
  const aHead = new T.Mesh(new T.BoxGeometry(0.26, 0.22, 0.028), steel)
  aHead.position.set(0.1, 0.72, 0)
  const aTrim = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.13, 8), brass)
  aTrim.position.y = 0.72
  const aBase = new T.Object3D()
  aBase.position.y = 0.48
  const aTipM = new T.Object3D()
  aTipM.position.set(0.2, 0.86, 0)
  axe.add(aHaft, aHead, aTrim, aBase, aTipM)
  axe.userData = { base: aBase, tip: aTipM }

  const spear = new T.Group()
  const pHaft = new T.Mesh(new T.CylinderGeometry(0.015, 0.017, 1.72, 8), leather)
  pHaft.position.y = 0.45
  const pHead = new T.Mesh(new T.ConeGeometry(0.04, 0.32, 6), steel)
  pHead.position.y = 1.46
  const pBase = new T.Object3D()
  pBase.position.y = 0.92
  const pTipM = new T.Object3D()
  pTipM.position.y = 1.62
  spear.add(pHaft, pHead, pBase, pTipM)
  spear.userData = { base: pBase, tip: pTipM }

  // Align weapons cleanly downward-forward out of Mixamo RightHand palm
  for (const w of [sword, axe, spear]) {
    w.position.set(0.01, 0.07, 0.02)
    w.rotation.set(0.22, 0.05, -0.14)
  }
  g.add(sword, axe, spear)
  return { group: g, sword, axe, spear, steel }
}

function makeStaves() {
  const g = new T.Group()
  const wood = new T.MeshStandardMaterial({ color: 0x4e3322, roughness: 0.85 })
  const birch = new T.MeshStandardMaterial({ color: 0xbcb6aa, roughness: 0.52, metalness: 0.25 })
  const brass = new T.MeshStandardMaterial({ color: 0xdca852, metalness: 0.85, roughness: 0.26 })
  const silver = new T.MeshStandardMaterial({ color: 0xd8eaf2, metalness: 0.9, roughness: 0.18 })
  const gemTeal = new T.MeshStandardMaterial({
    color: 0x62ffea,
    emissive: 0x20b8a4,
    emissiveIntensity: 1.1,
    roughness: 0.15,
  })
  const gemQuartz = new T.MeshStandardMaterial({
    color: 0x8ee8ff,
    emissive: 0x2b9ce8,
    emissiveIntensity: 1.35,
    roughness: 0.1,
  })
  const gemBell = new T.MeshStandardMaterial({
    color: 0xffe89c,
    emissive: 0xffa83c,
    emissiveIntensity: 1.45,
    roughness: 0.14,
  })

  // 1. Ruewood staff (default heirloom)
  const staff = new T.Group()
  const s1 = new T.Mesh(new T.CylinderGeometry(0.02, 0.025, 1.78, 8), wood)
  s1.position.y = -0.05
  const c1 = new T.Mesh(new T.CylinderGeometry(0.042, 0.03, 0.14, 8), brass)
  c1.position.y = -0.92
  const o1 = new T.Mesh(new T.OctahedronGeometry(0.08), gemTeal)
  o1.position.y = -1.05
  staff.add(s1, c1, o1)

  // 2. Innsbruck crystal staff (silver-bound quartz spire with twin prongs)
  const crystalStaff = new T.Group()
  const s2 = new T.Mesh(new T.CylinderGeometry(0.02, 0.025, 1.82, 8), birch)
  s2.position.y = -0.05
  const c2 = new T.Mesh(new T.CylinderGeometry(0.048, 0.032, 0.16, 8), silver)
  c2.position.y = -0.93
  const spire = new T.Mesh(new T.ConeGeometry(0.075, 0.34, 6), gemQuartz)
  spire.rotation.x = Math.PI
  spire.position.y = -1.14
  for (const sx of [-1, 1]) {
    const prong = new T.Mesh(new T.BoxGeometry(0.018, 0.24, 0.018), silver)
    prong.position.set(sx * 0.075, -1.04, 0)
    prong.rotation.z = sx * 0.26
    crystalStaff.add(prong)
  }
  crystalStaff.add(s2, c2, spire)

  // 3. Saltspire scepter (gilded eighth-bell tuning-fork crown with golden core)
  const scepter = new T.Group()
  const s3 = new T.Mesh(new T.CylinderGeometry(0.022, 0.026, 1.86, 8), brass)
  s3.position.y = -0.05
  const ring = new T.Mesh(new T.TorusGeometry(0.11, 0.018, 8, 20), brass)
  ring.position.y = -1.06
  const core = new T.Mesh(new T.OctahedronGeometry(0.072), gemBell)
  core.position.y = -1.06
  for (const sx of [-1, 1]) {
    const tine = new T.Mesh(new T.CylinderGeometry(0.01, 0.016, 0.3, 6), brass)
    tine.position.set(sx * 0.11, -1.16, 0)
    scepter.add(tine)
  }
  scepter.add(s3, ring, core)

  // Upright grip in Mixamo RightHand (-Y points skyward when arm rests at side)
  for (const st of [staff, crystalStaff, scepter]) {
    st.position.set(0.02, 0.06, 0.03)
    st.rotation.set(-0.22, 0, 0.08)
  }
  crystalStaff.visible = false
  scepter.visible = false
  g.add(staff, crystalStaff, scepter)
  return { group: g, staff, crystalStaff, scepter }
}

function makeSheathedSword() {
  const g = new T.Group()
  const scabbard = new T.MeshStandardMaterial({ color: 0x2a1c17, roughness: 0.78 })
  const brass = new T.MeshStandardMaterial({ color: 0xe3b45e, metalness: 0.86, roughness: 0.25 })
  const leather = new T.MeshStandardMaterial({ color: 0x4b2c1e, roughness: 0.82 })
  const sheath = new T.Mesh(new T.CylinderGeometry(0.022, 0.014, 0.9, 8), scabbard)
  sheath.position.y = -0.35
  const chape = new T.Mesh(new T.ConeGeometry(0.016, 0.09, 6), brass)
  chape.rotation.x = Math.PI
  chape.position.y = -0.83
  const locket = new T.Mesh(new T.CylinderGeometry(0.026, 0.025, 0.08, 8), brass)
  locket.position.y = 0.08
  const guard = new T.Mesh(new T.BoxGeometry(0.2, 0.024, 0.03), brass)
  guard.position.y = 0.13
  const grip = new T.Mesh(new T.CylinderGeometry(0.015, 0.017, 0.2, 8), leather)
  grip.position.y = 0.23
  const pommel = new T.Mesh(new T.OctahedronGeometry(0.024), brass)
  pommel.position.y = 0.34
  g.add(sheath, chape, locket, guard, grip, pommel)
  g.position.set(0.18, -0.05, 0.03)
  g.rotation.set(-0.55, 0.12, -0.18)
  return g
}

function makeGuardWeapon() {
  const g = new T.Group()
  const steel = new T.MeshStandardMaterial({ color: 0xbfc8d0, metalness: 0.85, roughness: 0.28 })
  const iron = new T.MeshStandardMaterial({ color: 0x3b3d42, metalness: 0.72, roughness: 0.42 })
  const oak = new T.MeshStandardMaterial({ color: 0x4b3120, roughness: 0.86 })
  const haft = new T.Mesh(new T.CylinderGeometry(0.017, 0.02, 1.85, 8), oak)
  haft.position.y = 0.52
  const blade = new T.Mesh(new T.BoxGeometry(0.24, 0.3, 0.024), steel)
  blade.position.set(0.09, 1.24, 0)
  const spike = new T.Mesh(new T.ConeGeometry(0.032, 0.36, 4), steel)
  spike.position.y = 1.6
  const collar = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.18, 8), iron)
  collar.position.y = 1.24
  g.add(haft, blade, spike, collar)
  g.position.set(0.01, 0.07, 0.02)
  g.rotation.set(0.22, 0.05, -0.14)
  return g
}

function makeBossScepter() {
  const g = new T.Group()
  const darkIron = new T.MeshStandardMaterial({ color: 0x2b2528, metalness: 0.84, roughness: 0.34 })
  const gold = new T.MeshStandardMaterial({ color: 0xe2a84b, metalness: 0.9, roughness: 0.22 })
  const molten = new T.MeshStandardMaterial({
    color: 0xffb347,
    emissive: 0xff5a18,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  })
  const haft = new T.Mesh(new T.CylinderGeometry(0.024, 0.028, 1.72, 8), darkIron)
  haft.position.y = 0.45
  const crown = new T.Mesh(new T.CylinderGeometry(0.08, 0.045, 0.22, 8), gold)
  crown.position.y = 1.24
  const core = new T.Mesh(new T.OctahedronGeometry(0.11), molten)
  core.position.y = 1.44
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    const flange = new T.Mesh(new T.BoxGeometry(0.22, 0.34, 0.028), gold)
    flange.position.set(Math.cos(a) * 0.08, 1.44, Math.sin(a) * 0.08)
    flange.rotation.y = a
    g.add(flange)
  }
  const pommel = new T.Mesh(new T.OctahedronGeometry(0.045), gold)
  pommel.position.y = -0.42
  g.add(haft, crown, core, pommel)
  g.position.set(0.01, 0.08, 0.02)
  g.rotation.set(0.2, 0.04, -0.14)
  return g
}

function buildHumanFromGlb(id, castShadow = false) {
  const gltf = bank.get(id)
  if (!gltf) return null
  const spec = MODEL_SPECS[id]
  const clone = SkeletonUtils.clone(gltf.scene)

  clone.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(clone)
  const size = box.getSize(new T.Vector3())
  const scale = size.y > 0.01 ? spec.height / size.y : 1
  clone.scale.setScalar(scale)
  clone.rotation.y = Math.PI
  clone.updateMatrixWorld(true)
  const box2 = new T.Box3().setFromObject(clone)
  const center = box2.getCenter(new T.Vector3())
  clone.position.set(-center.x, -box2.min.y, -center.z)

  const matsList = []
  const clonedMats = new Map()
  const rimHex = id === 'ruprecht' ? 0xff9a52 : id === 'veit' ? 0x9ef6f0 : 0xffdfb0
  const rimStr = id === 'ruprecht' ? 0.34 : 0.22
  clone.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false
      o.castShadow = castShadow
      o.receiveShadow = true
      if (castShadow) o.layers.enable(2)
      const cloneMat = (orig) => {
        if (!orig || !orig.isMeshStandardMaterial) return orig
        if (clonedMats.has(orig)) return clonedMats.get(orig)
        const m = orig.clone()
        enhanceCharacterMaterial(m, rimHex, rimStr)
        const hasBaseEmissive = m.emissive.r + m.emissive.g + m.emissive.b > 0.01
        matsList.push({
          mat: m,
          baseEmissive: m.emissive.clone(),
          baseIntensity: m.emissiveIntensity || 0,
          effIntensity: hasBaseEmissive ? m.emissiveIntensity || 0 : 0,
        })
        clonedMats.set(orig, m)
        return m
      }
      o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material)
    }
  })

  const root = new T.Group()
  root.add(clone)
  root.updateMatrixWorld(true)

  const rHand = findBone(clone, ['righthand'], ['hand_r'])
  const lHand = findBone(clone, ['lefthand'], ['hand_l'])
  const lArm = findBone(clone, ['leftarm'], ['upperarm_l'])
  const rArm = findBone(clone, ['rightarm'], ['upperarm_r'])
  const lForeArm = findBone(clone, ['leftforearm'], ['lowerarm_l'])
  const rForeArm = findBone(clone, ['rightforearm'], ['lowerarm_r'])
  const hips = findBone(clone, ['hips'], ['pelvis'])
  const head = findBone(clone, ['head'], ['head'])

  let weapons = null
  let sheath = null
  let staves = null
  let foeWeapon = null
  if (id === 'mara' && rHand) {
    weapons = makeWeapons()
    weapons.group.scale.setScalar(1 / scale)
    rHand.add(weapons.group)
    if (hips) {
      sheath = makeSheathedSword()
      sheath.scale.setScalar(1 / scale)
      hips.add(sheath)
    }
  } else if (id === 'veit' && rHand) {
    staves = makeStaves()
    staves.group.scale.setScalar(1 / scale)
    rHand.add(staves.group)
  } else if (id === 'guard' && rHand) {
    foeWeapon = makeGuardWeapon()
    foeWeapon.scale.setScalar(1 / scale)
    rHand.add(foeWeapon)
  } else if (id === 'ruprecht' && rHand) {
    foeWeapon = makeBossScepter()
    foeWeapon.scale.setScalar(1 / scale)
    rHand.add(foeWeapon)
  }

  // AnimationMixer + canonical clip map
  const mixer = new T.AnimationMixer(clone)
  const clips = {}
  const actions = {}
  for (const clip of gltf.animations || []) {
    const key = clip.name.toLowerCase()
    clips[key] = clip
    const act = mixer.clipAction(clip)
    actions[key] = act
  }

  const pickAction = (...names) => {
    for (const n of names) {
      if (actions[n]) return { name: n, action: actions[n] }
    }
    const first = Object.keys(actions)[0]
    return first ? { name: first, action: actions[first] } : null
  }

  let current = null
  let currentName = ''
  let oneshot = null
  let oneshotTimer = 0
  let prevAttack = 0
  let prevCast = 0
  let prevHit = 0
  let prevEvade = false
  let prevBite = 0
  let prevBitten = 0
  let kneelFrozen = false

  function switchTo(target, fade = 0.18, loop = T.LoopRepeat, timeScale = 1, forceReset = false) {
    if (!target) return
    const { name, action } = target
    if (current === action && !forceReset) {
      action.setEffectiveTimeScale(timeScale)
      return
    }
    action.enabled = true
    action.setLoop(loop, loop === T.LoopOnce ? 1 : Infinity)
    action.clampWhenFinished = loop === T.LoopOnce
    action.setEffectiveTimeScale(timeScale)
    action.setEffectiveWeight(1)
    if (forceReset || current !== action) action.reset()
    if (current && current !== action) {
      current.crossFadeTo(action, fade, false)
    } else {
      action.fadeIn(fade)
    }
    action.play()
    current = action
    currentName = name
  }

  function triggerOneShot(target, durationSec, fade = 0.08, minSpeed = 0.75) {
    if (!target) return
    const clipDur = target.action.getClip().duration || 0.8
    const speed = durationSec > 0.05 ? Math.max(minSpeed, Math.min(2.4, clipDur / durationSec)) : 1.2
    switchTo(target, fade, T.LoopOnce, speed, true)
    oneshot = target.action
    oneshotTimer = Math.max(durationSec > 0.05 ? durationSec : 0.18, clipDur / speed)
  }

  const baseY = clone.position.y
  const baseX = clone.position.x
  let time = 0,
    moveB = 0,
    turnB = 0,
    hitFlash = 0,
    wasFlashing = false,
    rideB = 0

  // Start in idle immediately so frame 0 is never a T-pose
  const initIdle = pickAction('idle', 'combat_idle', 'idle_alt')
  if (initIdle) {
    switchTo(initIdle, 0, T.LoopRepeat, 1, true)
    mixer.update(0.02)
  }

  const hasActions = Object.keys(actions).length > 0
  root.userData.hand = rHand || root
  root.userData.neck = head || root
  root.userData.mouth = head || root
  root.userData.weapons = weapons
  root.userData.hasClips = hasActions

  root.userData.animate = (t, state = {}) => {
    const {
      move = 0,
      turn = 0,
      combat = false,
      attack = 0,
      combo = 1,
      cast = 0,
      castType = '',
      riding = false,
      evade = false,
      bite = 0,
      bitten = 0,
      hit = 0,
      talking = false,
      dead = 0,
      kneel = false,
      sheathed = false,
      weapon = 'sword',
      veitWeapon = 'staff',
      oil = false,
      tonic = false,
    } = state

    const dt = Math.max(0, Math.min(0.1, t - time))
    time = t

    const kMove = 1 - Math.exp(-dt * 12)
    const targetWalk = riding || kneel || dead ? 0 : move
    moveB += (targetWalk - moveB) * kMove
    turnB += (Math.max(-1, Math.min(1, turn)) - turnB) * kMove
    rideB += ((riding ? 1 : 0) - rideB) * (1 - Math.exp(-dt * 9))

    if (hit > 0 && prevHit === 0) hitFlash = 1
    hitFlash = Math.max(0, hitFlash - dt * 5.2)

    if (weapons) {
      const show = !riding && !bite && !dead && !sheathed
      weapons.sword.visible = show && weapon === 'sword'
      weapons.axe.visible = show && weapon === 'axe'
      weapons.spear.visible = show && weapon === 'spear'
      if (sheath) sheath.visible = !riding && !dead && sheathed
      if (oil) {
        weapons.steel.emissive.setHex(0x45c8ff)
        weapons.steel.emissiveIntensity = 0.55 + 0.25 * Math.sin(t * 5)
      } else if (tonic) {
        weapons.steel.emissive.setHex(0xffb444)
        weapons.steel.emissiveIntensity = 0.45 + 0.2 * Math.sin(t * 5)
      } else {
        weapons.steel.emissiveIntensity = 0
      }
    }
    if (foeWeapon) {
      foeWeapon.visible = !dead && !kneel && !bitten
    }
    if (staves) {
      const show = !riding && !dead
      staves.staff.visible = show && veitWeapon === 'staff'
      staves.crystalStaff.visible = show && veitWeapon === 'crystalStaff'
      staves.scepter.visible = show && veitWeapon === 'scepter'
    }

    // Crisp warm emissive hit flash on struck actors (never adds 1.0 default GLTF emissiveIntensity).
    if (hitFlash > 0.01) {
      wasFlashing = true
      for (const entry of matsList) {
        entry.mat.emissive.setHex(0xff8c38)
        entry.mat.emissiveIntensity = entry.effIntensity + hitFlash * 0.28
      }
    } else if (wasFlashing) {
      wasFlashing = false
      for (const entry of matsList) {
        entry.mat.emissive.copy(entry.baseEmissive)
        entry.mat.emissiveIntensity = entry.baseIntensity
      }
    }

    // Root adjustments: saddle seat offset when riding, subtle turn lean while running
    const sprint = Math.max(0, (moveB - 0.62) / 0.38)
    clone.position.x = baseX
    clone.position.y = baseY - rideB * 0.34
    clone.rotation.x = bite > 0 && !actions.bite_grapple ? Math.sin(Math.min(1, bite * 1.4) * Math.PI) * 0.34 : 0
    clone.rotation.z = -turnB * (0.07 + 0.07 * sprint) * moveB

    if (hasActions) {
      if (oneshotTimer > 0) oneshotTimer -= dt

      // Priority state machine
      if (dead > 0.01) {
        oneshot = null
        oneshotTimer = 0
        kneelFrozen = false
        switchTo(pickAction('dead', 'hit', 'idle'), 0.14, T.LoopOnce, 1.0)
      } else if (bitten > 0.01 && actions.bite_recoil) {
        oneshot = null
        oneshotTimer = 0
        kneelFrozen = false
        if (prevBitten <= 0.01) {
          switchTo(pickAction('bite_recoil'), 0.08, T.LoopOnce, 1.0, true)
        }
      } else if (kneel) {
        oneshot = null
        oneshotTimer = 0
        const kAct = pickAction('kneel', 'dead', 'idle')
        if (kAct && current !== kAct.action) {
          kneelFrozen = false
          switchTo(kAct, 0.2, T.LoopOnce, 1.0, true)
        }
        // Hold Kneel_on_One_Knee_and_Stand at the lowest kneeling pose (~13.5% through clip)
        if (kAct && currentName === 'kneel') {
          const holdAt = (kAct.action.getClip().duration || 2.53) * 0.135
          if (kAct.action.time >= holdAt) {
            kAct.action.time = holdAt
            kAct.action.setEffectiveTimeScale(0)
            kneelFrozen = true
          }
        }
      } else if (riding) {
        oneshot = null
        oneshotTimer = 0
        kneelFrozen = false
        switchTo(pickAction('ride', 'idle'), 0.2, T.LoopRepeat, 0.85)
      } else {
        kneelFrozen = false
        // Rising-edge one-shot triggers
        if (bite > 0.01 && prevBite <= 0.01) {
          triggerOneShot(pickAction('bite_grapple', 'cast_heavy', 'attack3'), 1.6, 0.08, 0.5)
        } else if (evade && !prevEvade) {
          triggerOneShot(pickAction('dodge', 'run'), 0.42, 0.06)
        } else if (attack > 0.01 && (prevAttack <= 0.01 || attack < prevAttack - 0.25)) {
          const atk =
            combo === 3
              ? pickAction('attack3', 'attack1')
              : combo === 2
                ? pickAction('attack2', 'attack1')
                : pickAction('attack1', 'attack2')
          triggerOneShot(atk, combo === 3 ? 0.65 : 0.48, 0.07)
        } else if (cast > 0.01 && (prevCast <= 0.01 || cast < prevCast - 0.25)) {
          const cst =
            castType === 'deflect'
              ? pickAction('parry', 'cast')
              : castType === 'ancient' || castType === 'bloom' || castType === 'ice'
                ? pickAction('cast_heavy', 'cast')
                : pickAction('cast', 'cast_heavy')
          triggerOneShot(cst, castType === 'deflect' ? 0.42 : 0.52, 0.08)
        } else if (hit > 0 && prevHit === 0 && oneshotTimer <= 0) {
          triggerOneShot(pickAction('hit', 'combat_idle', 'idle'), 0.38, 0.06)
        }

        // Base locomotion / idle when no one-shot is active
        if (oneshotTimer <= 0) {
          oneshot = null
          if (moveB > 0.66) {
            const runAct = pickAction('run', 'walk', 'idle')
            switchTo(runAct, 0.16, T.LoopRepeat, 0.88 + 0.32 * sprint)
          } else if (moveB > 0.08) {
            const walkAct = pickAction('walk', 'run', 'idle')
            switchTo(walkAct, 0.18, T.LoopRepeat, 0.72 + 0.68 * Math.min(1, moveB / 0.66))
          } else if (talking && actions.talk) {
            switchTo(pickAction('talk', 'idle'), 0.28, T.LoopRepeat, 0.92)
          } else if (combat && actions.combat_idle) {
            switchTo(pickAction('combat_idle', 'idle'), 0.22, T.LoopRepeat, 1.0)
          } else {
            switchTo(pickAction('idle', 'idle_alt'), 0.26, T.LoopRepeat, 1.0)
          }
        }
      }

      if (!kneelFrozen) mixer.update(dt)

      // Wrap Mara's arms forward onto Ruprecht's shoulders during the Neck Bite (fixes wide T-pose arms in clip)
      if (id === 'mara' && bite > 0.01 && lArm && rArm && lForeArm && rForeArm && lHand && rHand) {
        const w = Math.min(1, bite * 5.5) * Math.min(1, (1 - bite) * 5.5 + 0.2)
        if (w > 0.01) {
          root.updateMatrixWorld(true)
          const lElbow = _vA.set(-0.22, 1.12, -0.32).applyMatrix4(root.matrixWorld).clone()
          const rElbow = _vA.set(0.32, 1.12, -0.24).applyMatrix4(root.matrixWorld).clone()
          const lGrip = _vA.set(0.06, 1.24, -0.58).applyMatrix4(root.matrixWorld).clone()
          const rGrip = _vA.set(0.3, 1.24, -0.52).applyMatrix4(root.matrixWorld).clone()
          aimBoneToward(lArm, lForeArm, lElbow, w)
          aimBoneToward(rArm, rForeArm, rElbow, w)
          root.updateMatrixWorld(true)
          aimBoneToward(lForeArm, lHand, lGrip, w)
          aimBoneToward(rForeArm, rHand, rGrip, w)
        }
      }
    }

    prevAttack = attack
    prevCast = cast
    prevHit = hit
    prevEvade = evade
    prevBite = bite
    prevBitten = bitten
  }

  root.userData.animate(0)
  return root
}

function buildDragonFromGlb(id, castShadow = false) {
  const gltf = bank.get(id)
  if (!gltf) return null
  const spec = MODEL_SPECS[id]
  const clone = SkeletonUtils.clone(gltf.scene)
  clone.updateMatrixWorld(true)
  const box = new T.Box3().setFromObject(clone)
  const size = box.getSize(new T.Vector3())
  const maxDim = Math.max(size.x, size.z, 0.01)
  const scale = spec.span / maxDim
  clone.scale.setScalar(scale)
  clone.rotation.y = Math.PI
  clone.updateMatrixWorld(true)
  const box2 = new T.Box3().setFromObject(clone)
  const center = box2.getCenter(new T.Vector3())
  clone.position.set(-center.x, -box2.min.y, -center.z)

  const hasRig = (gltf.animations?.length || 0) > 0
  const fireUniform = { value: 0 }
  const rimCol = new T.Color(id === 'cinder' ? 0xff8c44 : 0x7ef2e8)
  const clonedDragonMats = new Map()

  clone.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false
      o.castShadow = castShadow
      o.receiveShadow = true
      if (castShadow) o.layers.enable(2)
      const cloneMat = (orig) => {
        if (!orig || !orig.isMeshStandardMaterial) return orig
        if (clonedDragonMats.has(orig)) return clonedDragonMats.get(orig)
        const m = orig.clone()
        m.envMapIntensity = 1.08
        m.side = T.DoubleSide
        m.customProgramCacheKey = () => 'saltbound-dragon-fire-v1'
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uFire = fireUniform
          shader.uniforms.uRimColor = { value: rimCol }
          shader.uniforms.uHalfLen = { value: Math.max(0.4, size.z * 0.5) }
          shader.uniforms.uHalfSpan = { value: Math.max(0.5, size.x * 0.5) }
          shader.vertexShader =
            'uniform float uHalfLen, uHalfSpan;\n' +
            'varying float vThroatGlow;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
              vThroatGlow = smoothstep(0.18, 0.78, transformed.z / uHalfLen) * (1.0 - smoothstep(0.16, 0.42, abs(transformed.x) / uHalfSpan));`
            )
          shader.fragmentShader =
            'uniform float uFire; uniform vec3 uRimColor;\n' +
            'varying float vThroatGlow;\n' +
            shader.fragmentShader
              .replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
                totalEmissiveRadiance += vec3(0.72, 0.24, 0.04) * uFire * (0.04 + 0.68 * vThroatGlow);`
              )
              .replace(
                '#include <dithering_fragment>',
                `float rimF = pow(1.0 - max(0.0, dot(normalize(normal), normalize(vViewPosition))), 3.0);
                gl_FragColor.rgb += uRimColor * rimF * 0.22;
                #include <dithering_fragment>`
              )
        }
        m.needsUpdate = true
        clonedDragonMats.set(orig, m)
        return m
      }
      o.material = Array.isArray(o.material) ? o.material.map(cloneMat) : cloneMat(o.material)
    }
  })

  const root = new T.Group()
  root.add(clone)

  const chestBone = hasRig ? findBone(clone, ['chest', 'spine']) : null
  const headBone = hasRig ? findBone(clone, ['head', 'neck']) : null

  const saddle = new T.Group()
  if (chestBone) {
    saddle.scale.setScalar(1 / scale)
    saddle.position.set(0, 0.16, -0.08)
    saddle.rotation.y = Math.PI
    chestBone.add(saddle)
  } else {
    saddle.position.set(0, (box2.max.y - box2.min.y) * 0.72, -0.15)
    root.add(saddle)
  }

  const mouth = new T.Group()
  if (headBone) {
    mouth.position.set(0, 0.02, 0.28)
    headBone.add(mouth)
  } else {
    mouth.position.set(0, (box2.max.y - box2.min.y) * 0.62, -(box2.max.z - box2.min.z) * 0.45)
    root.add(mouth)
  }

  const mixer = hasRig ? new T.AnimationMixer(clone) : null
  const actions = {}
  if (mixer) {
    for (const clip of gltf.animations) actions[clip.name.toLowerCase()] = mixer.clipAction(clip)
  }
  let curAct = null
  const switchClip = (name, fade = 0.26, speed = 1) => {
    const next = actions[name] || actions.fly
    if (!next) return
    if (curAct === next) {
      next.setEffectiveTimeScale(speed)
      return
    }
    next.enabled = true
    next.setLoop(T.LoopRepeat, Infinity)
    next.setEffectiveTimeScale(speed)
    next.setEffectiveWeight(1)
    next.reset()
    if (curAct) curAct.crossFadeTo(next, fade, false)
    else next.fadeIn(fade)
    next.play()
    curAct = next
  }
  if (mixer) {
    switchClip('fly', 0, 1)
    mixer.update(0.02)
  }

  let lastT = 0,
    fireB = 0,
    cruiseClock = 0,
    mountAge = 9

  root.userData.saddle = saddle
  root.userData.mouth = mouth
  root.userData.triggerTakeoff = () => {
    mountAge = 0
  }
  root.userData.animate = (t, state = {}) => {
    const dt = Math.max(0, Math.min(0.1, t - lastT))
    lastT = t
    mountAge += dt
    fireB += ((state.fire ? 1 : 0) - fireB) * (1 - Math.exp(-dt * 14))
    fireUniform.value = fireB

    if (mixer) {
      const isBoost = state.move > 0.85
      const cruising = state.move > 0.25 && !isBoost && !state.fire
      cruiseClock = cruising ? (cruiseClock + dt) % 5.0 : 0
      if (mountAge < 0.72 && actions.takeoff) {
        switchClip('takeoff', 0.12, 1.15)
      } else if (state.fire && actions.roar) {
        switchClip('roar', 0.16, 1.1)
      } else if (cruising && cruiseClock > 2.0 && cruiseClock < 4.3 && actions.glide) {
        switchClip('glide', 0.35, 0.9)
      } else if (state.move > 0.12) {
        switchClip('fly', 0.24, isBoost ? 1.38 : 1.0)
      } else {
        switchClip('hover', 0.28, 0.95)
      }
      mixer.update(dt)
    }
  }
  root.userData.animate(0)
  return root
}

function fallbackActor(kind) {
  const root = new T.Group()
  const isDragon = kind === 'dragon' || kind === 'wild'
  const mesh = new T.Mesh(
    isDragon ? new T.BoxGeometry(4, 1.2, 5) : new T.CylinderGeometry(0.25, 0.3, 1.7, 8),
    new T.MeshStandardMaterial({ color: isDragon ? 0x2c5c64 : 0x55483d, roughness: 0.75 })
  )
  mesh.position.y = isDragon ? 1.5 : 0.85
  root.add(mesh)
  root.userData = { saddle: root, mouth: root, hand: root, neck: root, animate() {} }
  return root
}

export function createActor(kind, castShadow = false) {
  const id = KIND_TO_MODEL[kind] || kind
  const spec = MODEL_SPECS[id]
  if (spec && bank.has(id)) {
    const built = spec.human ? buildHumanFromGlb(id, castShadow) : buildDragonFromGlb(id, castShadow)
    if (built) {
      built.name = kind
      return built
    }
  }
  return fallbackActor(kind)
}

const TOWN_IDS = ['elsbeth', 'jorg', 'leni']
export function createTownsfolk(index, namedId = null) {
  const id = namedId && bank.has(namedId) ? namedId : TOWN_IDS[index % TOWN_IDS.length]
  if (!bank.has(id)) return null
  const actor = buildHumanFromGlb(id, false)
  if (!actor) return null
  let time = (index * 1.7) % 6.28
  return {
    group: actor,
    update(dt, speed = 0, talking = false) {
      time += dt
      actor.userData.animate(time, { move: Math.min(1, speed / 1.5), talking })
    },
  }
}
