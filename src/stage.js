import { villagers, contact } from './errands.js'
import * as T from 'three'
import { createActor, createTownsfolk } from './models.js'
import { clamp, distance, sameZone } from './game.js'
import { Batch, canvasTexture } from './valley/geometry.js'
import { pbrSet } from './valley/pbr.js'
import { at, skyRings, braziers } from './tale.js'
import { DOORWAYS } from './interiors.js'

const V = T.Vector3,
  sin = Math.sin,
  cos = Math.cos
const _tint = new T.Color(),
  _tmpA = new V(),
  _tmpB = new V(),
  _tmpC = new V()

function flat(g, color, opacity = 1) {
  return new T.Mesh(
    g,
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })
  )
}
const ringGeoCache = new Map()
function halo(color, inner = 0.92, opacity = 0.88) {
  let geo = ringGeoCache.get(inner)
  if (!geo) {
    geo = new T.RingGeometry(inner, 1, 72)
    ringGeoCache.set(inner, geo)
  }
  const ring = flat(geo, color, opacity)
  ring.rotation.x = -Math.PI / 2
  return ring
}

let shade, shadeGeo, shadeMat
function stamp(parent, scale) {
  if (!shadeGeo) {
    shadeGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    shadeMat = new T.MeshBasicMaterial({
      color: 0x1a121b,
      map: shade,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  }
  const mesh = new T.Mesh(shadeGeo, shadeMat)
  mesh.scale.setScalar(scale)
  parent.add(mesh)
  return mesh
}

function relic(type, woodPbr, stonePbr) {
  const b = new Batch()
  if (type === 'chest') {
    b.box(0, 0.27, 0, 0.98, 0.46, 0.54, 0x6b3a1c)
    b.box(0, 0.55, 0, 1.02, 0.16, 0.58, 0x944d2d)
    b.box(0, 0.43, 0.305, 0.15, 0.19, 0.04, 0xffd18c)
    for (const x of [-0.35, 0.35]) b.box(x, 0.33, 0, 0.08, 0.64, 0.62, 0xc7994f)
  } else {
    b.cylinder(0, 0, 0, 0.56, 0.45, 0.22, 8, 0x6a6771)
    b.cylinder(0, 0.18, 0, 0.35, 0.23, 1, 8, 0x393038)
    b.cylinder(0, 1, 0, 0.29, 0.45, 0.22, 8, 0xd7ad60)
    b.cylinder(0, 1.24, 0, 0.21, 0, 0.53, 5, 0xf2c478)
  }
  const group = new T.Group()
  const pbr = type === 'chest' ? woodPbr : stonePbr
  b.mesh(group, pbr.map, false, {
    normalMap: pbr.normalMap,
    roughnessMap: pbr.roughnessMap,
    normalScale: new T.Vector2(0.7, 0.7),
    roughness: 0.72,
    metalness: 0.12,
  })
  const crystal = flat(new T.OctahedronGeometry(0.18), type === 'chest' ? 0xffdc81 : 0x9ffffc)
  crystal.position.y = type === 'chest' ? 1.12 : 2.22
  crystal.scale.y = 1.6
  group.add(crystal)
  return group
}

function makeBrazierMesh(stonePbr) {
  const b = new Batch()
  b.cylinder(0, 0, 0, 0.55, 0.42, 0.25, 8, 0x5c575c)
  b.cylinder(0, 0.25, 0, 0.3, 0.24, 0.85, 8, 0x48444a)
  b.cylinder(0, 1.05, 0, 0.26, 0.54, 0.36, 10, 0x38343a)
  b.cylinder(0, 1.38, 0, 0.56, 0.56, 0.08, 10, 0xd8a852)
  const g = new T.Group()
  b.mesh(g, stonePbr.map, true, {
    normalMap: stonePbr.normalMap,
    roughnessMap: stonePbr.roughnessMap,
    roughness: 0.76,
    metalness: 0.18,
  })
  const flame = flat(new T.OctahedronGeometry(0.28), 0xffc862, 0.94)
  flame.scale.set(0.9, 1.9, 0.9)
  flame.position.y = 1.68
  flame.visible = false
  const marker = halo(0xffcb6b, 0.76, 0.55)
  marker.scale.setScalar(1.2)
  marker.position.y = 0.08
  g.add(flame, marker)
  g.userData = { flame, marker }
  return g
}

const palette = {
  pulse: 0x7efce8,
  ice: 0x76d6ff,
  ward: 0x78b8ff,
  bloom: 0x72ff9a,
  ember: 0xff6d26,
  fire: 0xff8424,
  swing: 0xffe094,
  finisher: 0xffa438,
  parry: 0xfff099,
  deflect: 0x9cf2ff,
  shatter: 0x7ae8ff,
  ancient: 0x88fff2,
  dodge: 0x7bf5e8,
  trail: 0xffd875,
  hurt: 0xfb4c3a,
  hit: 0xffdb8b,
  seal: 0xffc661,
  loot: 0xffce56,
  bolt: 0x80ffc9,
  blast: 0xff4218,
  spray: 0xd8f8ff,
}

class Vfx {
  constructor(parent) {
    const n = (this.count = 2048)
    this.i = 0
    this.active = false
    this.velocity = new Float32Array(n * 3)
    this.grav = new Float32Array(n)
    this.ttl = new Float32Array(n)
    this.maxTtl = new Float32Array(n)
    this.sizes = new Float32Array(n)
    const geo = (this.geo = new T.BufferGeometry())
    for (const [name, size] of [
      ['position', 3],
      ['shade', 3],
      ['radius', 1],
    ])
      geo.setAttribute(name, new T.BufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage))
    const material = new T.ShaderMaterial({
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
      vertexShader: `attribute vec3 shade; attribute float radius; varying vec3 hue;
      void main(){hue=shade;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(360.*radius/max(.22,-p.z),0.,26.);if(radius<=0.001)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `varying vec3 hue;
        void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);
        if(d>=1.0)discard;float a=1.-d;float core=pow(a,6.5);float glow=pow(a,2.6);
        gl_FragColor=vec4(clamp(hue*(0.45+glow*0.85)+core*0.75,0.,2.0),glow*0.72);}`,
    })
    this.cloud = new T.Points(geo, material)
    this.cloud.frustumCulled = false
    this.cloud.visible = false
    parent.add(this.cloud)
  }
  burst(type, origin, end) {
    const beam = !!end,
      fire = type === 'fire',
      big = type === 'blast' || type === 'seal' || type === 'ancient' || type === 'shatter'
    _tint.setHex(palette[type] || 0xffdb8b)
    const a = this.geo.attributes
    const n = fire ? 95 : beam ? 54 : big ? 78 : type === 'bloom' ? 42 : 22
    const gravVal = type === 'bloom' || type === 'pulse' || type === 'ancient' ? 1.4 : fire ? 1.2 : -3.8
    for (let i = 0; i < n; i++) {
      const index = this.i++ % this.count
      const u = Math.random(),
        angle = u * 6.283,
        k = index * 3
      const t = beam ? Math.random() : 0
      const r = beam ? (fire ? 1.15 : 0.22) * t * u : big ? 3.2 * u : type === 'swing' ? 1.15 : 0.52
      const h = beam ? 0 : Math.random() * (big ? 1.8 : 0.75)
      a.position.setXYZ(
        index,
        origin.x + (beam ? (end.x - origin.x) * t : 0) + r * cos(angle),
        origin.y + (beam ? (end.y - origin.y) * t : 0) + h,
        origin.z + (beam ? (end.z - origin.z) * t : 0) + r * sin(angle)
      )
      const warmShift = fire ? 0.55 + Math.random() * 0.55 : 0.72 + Math.random() * 0.35
      a.shade.setXYZ(index, _tint.r, _tint.g * warmShift, _tint.b)
      const life = (beam ? 0.28 : big ? 0.72 : 0.54) * (0.65 + Math.random() * 0.7)
      this.ttl[index] = this.maxTtl[index] = life
      this.grav[index] = gravVal
      this.sizes[index] = fire ? (0.24 + 0.95 * t) * (0.4 + u * 0.6) : beam ? 0.16 : big ? 0.28 : 0.13
      const speed = beam ? 0.45 : big ? 3.8 * (0.4 + u) : 1.75
      this.velocity[k] = cos(angle) * speed
      this.velocity[k + 1] = Math.random() * (big ? 5.2 : 2.2) + (type === 'bloom' ? 1.4 : 0)
      this.velocity[k + 2] = sin(angle) * speed
    }
    a.shade.needsUpdate = true
    this.active = true
    this.cloud.visible = true
  }
  clear() {
    this.ttl.fill(0)
    this.geo.attributes.radius.array.fill(0)
    this.geo.attributes.radius.needsUpdate = true
    this.active = false
    this.cloud.visible = false
  }
  tick(dt) {
    if (!this.active) return
    const { position, radius } = this.geo.attributes
    const drag = Math.exp(-dt * 2.2)
    let visible = false
    for (let i = 0; i < this.count; i++) {
      if (this.ttl[i] <= 0) continue
      this.ttl[i] -= dt
      if (this.ttl[i] <= 0) {
        radius.array[i] = 0
        continue
      }
      visible = true
      const frac = clamp(this.ttl[i] / Math.max(0.01, this.maxTtl[i]), 0, 1)
      radius.array[i] = this.sizes[i] * Math.sin(frac * Math.PI * 0.5)
      const k = i * 3
      this.velocity[k] *= drag
      this.velocity[k + 1] = this.velocity[k + 1] * drag + this.grav[i] * dt
      this.velocity[k + 2] *= drag
      position.array[k] += this.velocity[k] * dt
      position.array[k + 1] += this.velocity[k + 1] * dt
      position.array[k + 2] += this.velocity[k + 2] * dt
    }
    this.active = visible
    this.cloud.visible = visible
    position.needsUpdate = radius.needsUpdate = true
  }
}

export class Stage {
  constructor(w, home, interiors = {}) {
    this.w = w
    this.home = home
    this.interiors = interiors
    if (w.envMap) {
      home.scene.environment = w.envMap
      home.scene.environmentIntensity = 0.38
    }
    shade = canvasTexture(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 1, 32, 32, 32)
      g.addColorStop(0, 'black')
      g.addColorStop(1, 'transparent')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    })
    shade.wrapS = shade.wrapT = T.ClampToEdgeWrapping

    const group = (this.group = new T.Group())
    this.hero = createActor('hero', true)
    this.veit = createActor('mentor', true)
    this.mounts = [createActor('dragon', true), createActor('wild', true)]
    this.veitMount = createActor('wild', true)
    this.veitMount.visible = false
    this.shade = stamp(group, 1.2)
    this.shadeM = stamp(group, 1.1)
    this.light = new T.PointLight(0xffcd75, 0, 8)
    this.boltLight = new T.PointLight(0xff7d32, 0, 12)
    this.biteLight = new T.PointLight(0xff6b2b, 0, 14)

    // Real 3D Weapon Ribbon Trail tracking Mara's blade tip & base in world space
    const trailSegs = 14
    const ribbonPos = new Float32Array(trailSegs * 2 * 3)
    const ribbonCol = new Float32Array(trailSegs * 2 * 3)
    const ribbonIdx = []
    for (let i = 0; i < trailSegs - 1; i++) {
      const a = i * 2
      ribbonIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const ribbonGeo = new T.BufferGeometry()
    ribbonGeo.setAttribute('position', new T.BufferAttribute(ribbonPos, 3).setUsage(T.DynamicDrawUsage))
    ribbonGeo.setAttribute('color', new T.BufferAttribute(ribbonCol, 3).setUsage(T.DynamicDrawUsage))
    ribbonGeo.setIndex(ribbonIdx)
    this.swordRibbon = new T.Mesh(
      ribbonGeo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      })
    )
    this.swordRibbon.frustumCulled = false
    this.swordRibbon.visible = false
    this.ribbonHist = []
    this.ribbonFade = 0

    // 8 slender luminous spirit wisps spiraling skyward above Ruprecht during the Neck Bite
    const voiceGeo = new T.OctahedronGeometry(0.042, 1)
    const voiceGoldMat = new T.MeshBasicMaterial({
      color: 0xffdf88,
      transparent: true,
      opacity: 0.72,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    const voiceEighthMat = new T.MeshBasicMaterial({
      color: 0x8ef8f0,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
    this.voices = Array.from({ length: 8 }, (_, idx) => {
      const m = new T.Mesh(voiceGeo, idx === 7 ? voiceEighthMat : voiceGoldMat)
      m.scale.set(0.85, 2.2, 0.85)
      m.visible = false
      return m
    })
    this.biteShattered = false
    this.collarGlow = new T.Mesh(
      new T.TorusGeometry(0.115, 0.008, 8, 28),
      new T.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.58, blending: T.AdditiveBlending, depthWrite: false })
    )
    this.collarGlow.rotation.x = Math.PI / 2
    this.collarGlow.visible = false

    const makeShell = (opacity = 0.78, ringBHex = 0x9b82ff) => {
      const sh = new T.Group()
      const uni = { uTime: { value: 0 }, uColor: { value: new T.Color(0x88b4ff) }, uOpacity: { value: opacity } }
      const d = new T.Mesh(
        new T.IcosahedronGeometry(1.32, 3),
        new T.ShaderMaterial({
          uniforms: uni,
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          side: T.FrontSide,
          vertexShader: `varying vec3 vNorm; varying vec3 vView; varying vec3 vPos;
            void main(){ vPos=position; vec4 mv=modelViewMatrix*vec4(position,1.0);
            vNorm=normalize(normalMatrix*normal); vView=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
          fragmentShader: `uniform float uTime; uniform vec3 uColor; uniform float uOpacity; varying vec3 vNorm; varying vec3 vView; varying vec3 vPos;
            void main(){
              float fres = pow(1.0 - max(0.0, dot(normalize(vNorm), normalize(vView))), 2.8);
              float bands = 0.5 + 0.5 * sin(vPos.y * 16.0 - uTime * 5.0) * cos(atan(vPos.z, vPos.x) * 6.0 + uTime * 2.0);
              float alpha = clamp((fres * 0.72 + bands * fres * 0.32) * uOpacity, 0.0, 0.78);
              gl_FragColor = vec4(uColor * (0.78 + bands * 0.45), alpha);
            }`,
        })
      )
      const rA = halo(0xf3c978, 0.91, 0.78)
      rA.scale.setScalar(1.42)
      const rB = halo(ringBHex, 0.93, 0.65)
      rB.scale.setScalar(1.36)
      rB.rotation.set(Math.PI / 3, 0, 0)
      sh.add(d, rA, rB)
      sh.userData = { runeA: rA, runeB: rB, uniforms: uni }
      sh.visible = false
      return sh
    }
    this.shell = makeShell()
    this.shellUniforms = this.shell.userData.uniforms
    this.veitShell = makeShell()
    this.veitShellUniforms = this.veitShell.userData.uniforms
    this.makeMirrorShell = makeShell

    // Expanding Phase-2 Molten Furnace Shockwave Ring (Ruprecht)
    this.moltenWave = new T.Group()
    const mwOuter = halo(0xff6b22, 0.86, 0.92)
    const mwCore = halo(0xffe69c, 0.94, 0.95)
    mwCore.position.y = 0.03
    this.moltenWave.add(mwOuter, mwCore)
    this.moltenWave.visible = false

    this.sonarUniforms = { uAlpha: { value: 0 } }
    this.sonar = new T.Mesh(
      new T.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
      new T.ShaderMaterial({
        uniforms: this.sonarUniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH;
          void main(){ vH=position.y; vec4 mv=modelViewMatrix*vec4(position,1.0);
          vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform float uAlpha; varying vec3 vN; varying vec3 vV; varying float vH;
          void main(){
            float groundBand = (1.0 - smoothstep(0.0, 0.14, vH)) * 0.58;
            float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 5.5) * (1.0 - smoothstep(0.28, 0.75, vH));
            float a = clamp((rim * 0.36 + groundBand) * uAlpha, 0.0, 0.24);
            vec3 col = mix(vec3(0.32, 0.88, 0.86), vec3(0.98, 0.82, 0.46), rim);
            gl_FragColor = vec4(col, a);
          }`,
      })
    )
    this.sonar.visible = false

    // Bloom rising twin light helices (separate for Mara & Veit)
    const makeBloomHelix = () => {
      const h = new T.Group()
      for (let k = 0; k < 2; k++) {
        const hr = halo(k === 0 ? 0x78ffaa : 0xffe48c, 0.82, 0.8)
        hr.scale.setScalar(1.15 - k * 0.2)
        h.add(hr)
      }
      h.visible = false
      h.userData = { t: 1, dur: 0.9 }
      return h
    }
    this.bloomHelix = makeBloomHelix()
    this.veitBloom = makeBloomHelix()

    // Harmonic Resonance Bond Beam (links Mara & Veit during Twin Eighth Chord window)
    const bondPos = new Float32Array(24 * 3)
    const bondGeo = new T.BufferGeometry()
    bondGeo.setAttribute('position', new T.BufferAttribute(bondPos, 3).setUsage(T.DynamicDrawUsage))
    this.bondBeam = new T.Points(
      bondGeo,
      new T.PointsMaterial({
        size: 0.52,
        color: 0x8efcf0,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    )
    this.bondBeam.frustumCulled = false
    this.bondBeam.visible = false

    // Co-op 3D World Ping Beacon (sky-spire + pulsing ground ring)
    this.pingBeacon = new T.Group()
    const pingBeam = new T.Mesh(
      new T.CylinderGeometry(0.16, 0.42, 36, 10, 1, true),
      new T.MeshBasicMaterial({
        color: 0x7efce8,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      })
    )
    pingBeam.position.y = 18
    const pingRing = halo(0xffe08a, 0.72, 0.88)
    pingRing.scale.setScalar(2.4)
    pingRing.position.y = 0.16
    const pingGem = flat(new T.OctahedronGeometry(0.32), 0xffe8a0, 0.95)
    pingGem.scale.y = 1.65
    pingGem.position.y = 3.2
    this.pingBeacon.add(pingBeam, pingRing, pingGem)
    this.pingBeacon.userData = { pingBeam, pingRing, pingGem }
    this.pingBeacon.visible = false

    // Ember & Veit comet orbs
    const orbGeo = new T.SphereGeometry(0.22, 10, 8)
    const orbCore = new T.SphereGeometry(0.11, 8, 6)
    this.bolts = Array.from({ length: 6 }, () => {
      const b = new T.Group()
      b.add(
        new T.Mesh(
          orbGeo,
          new T.MeshBasicMaterial({ color: 0xff7028, transparent: true, opacity: 0.88, blending: T.AdditiveBlending, depthWrite: false })
        ),
        new T.Mesh(orbCore, new T.MeshBasicMaterial({ color: 0xfff7d4 }))
      )
      b.visible = false
      b.userData = { t: 1, dur: 0.26, a: new V(), b: new V(), type: 'ember' }
      return b
    })

    this.marker = new T.Group()
    const diamond = flat(new T.OctahedronGeometry(0.14), 0xffcf6d)
    diamond.scale.y = 1.6
    diamond.material.depthTest = false
    diamond.renderOrder = 10
    this.marker.add(diamond)

    // Sleek tapered 3D crescent blade-arc ribbon
    const slashGeo = new T.RingGeometry(0.86, 1.36, 32, 1, -1.25, 2.5)
    this.slashUniforms = { uColor: { value: new T.Color(0xffe49e) }, uAlpha: { value: 0 } }
    this.slash = new T.Mesh(
      slashGeo,
      new T.ShaderMaterial({
        uniforms: this.slashUniforms,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        vertexShader: `varying vec2 vPos;
          void main(){ vPos=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying vec2 vPos;
          void main(){
            float ang = atan(vPos.y, vPos.x);
            float arc = clamp((ang + 1.25) / 2.5, 0.0, 1.0);
            float r = clamp((length(vPos) - 0.86) / 0.50, 0.0, 1.0);
            float edge = sin(r * 3.14159) * pow(arc, 1.6) * (1.0 - smoothstep(0.88, 1.0, arc));
            vec3 col = mix(uColor, vec3(1.0, 0.98, 0.9), r * arc);
            gl_FragColor = vec4(col * 1.35, edge * uAlpha);
          }`,
      })
    )
    this.slash.visible = false
    this.slash.userData = { t: 1, dur: 0.22, finisher: false, combo: 1 }

    // 3D Ancient Salt Magic Sky Pillar ("The Eighth Chord")
    this.pillar = new T.Group()
    const pOuter = new T.Mesh(
      new T.CylinderGeometry(1.35, 2.2, 34, 16, 1, true),
      new T.MeshBasicMaterial({
        color: 0x7efce8,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      })
    )
    const pCore = new T.Mesh(
      new T.CylinderGeometry(0.38, 0.68, 34, 12, 1, true),
      new T.MeshBasicMaterial({
        color: 0xfff5d4,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      })
    )
    const pSigil = halo(0xffe08a, 0.78, 0.9)
    pSigil.scale.setScalar(4.2)
    pSigil.position.y = 0.14
    pOuter.position.y = pCore.position.y = 17
    this.pillar.add(pOuter, pCore, pSigil)
    this.pillar.visible = false
    this.pillar.userData = { t: 1, dur: 0.95 }

    // Charmed Golden Guide Trail
    const trailCount = 44
    const trailPos = new Float32Array(trailCount * 3)
    const trailGeo = new T.BufferGeometry()
    trailGeo.setAttribute('position', new T.BufferAttribute(trailPos, 3).setUsage(T.DynamicDrawUsage))
    const trailTex = canvasTexture(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 1, 32, 32, 30)
      g.addColorStop(0, 'rgba(255,250,220,1)')
      g.addColorStop(0.4, 'rgba(255,208,110,0.75)')
      g.addColorStop(1, 'rgba(255,180,60,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    })
    this.trail = new T.Points(
      trailGeo,
      new T.PointsMaterial({
        map: trailTex,
        size: 0.56,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: T.AdditiveBlending,
        color: 0xffe494,
      })
    )
    this.trail.frustumCulled = false
    this.trail.visible = false
    this.trail.userData = { t: 1, dur: 6.0, from: new V(), to: new V() }

    this.punch = 0
    this.rings = Array.from({ length: 6 }, () => halo(0x82e9fc))
    group.add(
      this.hero,
      this.veit,
      ...this.mounts,
      this.veitMount,
      this.swordRibbon,
      this.collarGlow,
      ...this.voices,
      ...this.rings,
      ...this.bolts,
      this.sonar,
      this.bloomHelix,
      this.veitBloom,
      this.bondBeam,
      this.pingBeacon,
      this.moltenWave,
      this.slash,
      this.pillar,
      this.trail,
      this.marker,
      this.shell,
      this.veitShell,
      this.light,
      this.boltLight,
      this.biteLight
    )
    this.sparks = new Vfx(group)
    w.scene.add(group)

    this.townsfolk = villagers.map((npc) => {
      const slug = npc.name === 'Jörg' ? 'jorg' : npc.name.toLowerCase()
      const actor = createTownsfolk(npc.model, slug) || { group: createActor('guard', false), update() {} }
      actor.group.position.set(npc.x, w.heightAt(npc.x, npc.z), npc.z)
      const mark = flat(new T.OctahedronGeometry(0.12), 0x6bfadb)
      mark.position.y = 2.24
      mark.scale.y = 1.6
      actor.group.add(mark)
      actor.mark = mark
      actor.blob = stamp(w.scene, 1.1)
      actor.blob.position.copy(actor.group.position)
      actor.blob.position.y += 0.035
      w.scene.add(actor.group)
      return actor
    })

    this.lamps = Array.from({ length: 7 }, (_, i) => {
      const lamp = new T.Group()
      const shell = flat(new T.CylinderGeometry(0.38, 0.23, 0.22, 10), 0xaa5734)
      const wick = flat(new T.OctahedronGeometry(0.21), 0xffec80)
      wick.scale.y = 2
      wick.position.y = 0.35
      const light = flat(new T.PlaneGeometry(3, 3), 0xffb042, 0.83)
      light.material.map = shade
      light.material.blending = T.AdditiveBlending
      light.rotation.x = -Math.PI / 2
      lamp.add(shell, wick, light)
      lamp.position.set(-1592 + i * 6, w.heightAt(-1592 + i * 6, 10) + 0.14, 10 + Math.cos(i * 3) * 2)
      w.scene.add(lamp)
      return lamp
    })

    this.doorBeacons = DOORWAYS.map((dr) => {
      const g = new T.Group()
      const ring = halo(0xffcf72, 0.72, 0.62)
      ring.scale.setScalar(1.05)
      const gem = flat(new T.OctahedronGeometry(0.15), 0xffe49c, 0.92)
      gem.scale.y = 1.65
      gem.position.y = 2.05
      g.add(ring, gem)
      g.position.set(dr.x, w.heightAt(dr.x, dr.z) + 0.08, dr.z)
      w.scene.add(g)
      return { g, gem, dr }
    })

    // 8 Dragon Sky-Rings across the Inn Valley
    const ringGeo = new T.TorusGeometry(4.4, 0.22, 10, 32)
    this.skyRingMeshes = skyRings.map(([rx, rz, rAlt], i) => {
      const m = new T.Mesh(
        ringGeo,
        new T.MeshStandardMaterial({
          color: 0xffd272,
          emissive: 0xd89634,
          emissiveIntensity: 0.75,
          metalness: 0.75,
          roughness: 0.25,
        })
      )
      m.position.set(rx, w.heightAt(rx, rz) + rAlt, rz)
      m.rotation.y = i * 0.7
      w.scene.add(m)
      return m
    })

    // 4 Ancient Salt Braziers sharing one always-visible pooled PointLight so NUM_POINT_LIGHTS never changes.
    this.woodPbr = pbrSet('timber')
    this.stonePbr = pbrSet('stone')
    this.brazierLight = new T.PointLight(0xff9c42, 0, 18, 1.6)
    w.scene.add(this.brazierLight)
    this.brazierMeshes = braziers.map((br) => {
      const m = makeBrazierMesh(this.stonePbr)
      m.position.set(br.x, w.heightAt(br.x, br.z), br.z)
      w.scene.add(m)
      return m
    })

    this.foes = []
    this.items = []
    this.elapsed = 0
    this.lastZoom = 4
    this.zoomOffset = 0
    this.proj = new V()
    w.renderer.info.autoReset = false
  }
  adjustZoom(delta) {
    this.zoomOffset = clamp(this.zoomOffset + delta, -1.6, 3.2)
  }
  bind(game) {
    this.game = game
    this.bank = 0
    this.flightPitch = 0
    this.lastYaw = game.p.yaw
    this.lastHeight = game.p.alt
    this.vBank = 0
    this.vPitch = 0
    this.vLastYaw = game.mentor.yaw
    this.vLastHeight = game.mentor.alt || 0
    this.prevVeitFlying = !!game.mentor.flying
    this.sparks.ttl.fill(0)
    this.sparks.geo.attributes.radius.array.fill(0)
    if (!this.foes.length) {
      const shardGeo = new T.ConeGeometry(0.24, 1.35, 5)
      const shardMat = new T.MeshStandardMaterial({
        color: 0x9cf0ff,
        emissive: 0x2a88c8,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.76,
        roughness: 0.14,
        metalness: 0.12,
      })
      const glintBarGeo = new T.PlaneGeometry(0.11, 1.15)
      const glintMat = new T.MeshBasicMaterial({
        color: 0xfff5c0,
        transparent: true,
        opacity: 0.95,
        blending: T.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: T.DoubleSide,
      })
      for (const f of game.enemies) {
        const body = createActor(f.kind, f.kind === 'boss')
        const warning = halo(0xff4529, 0.84),
          area = halo(0xff3322, 0, 0.18)
        const warning2 = f.kind === 'boss' ? halo(0xff8e2b, 0.84) : null
        const area2 = f.kind === 'boss' ? halo(0xff6b22, 0, 0.18) : null
        const focus = halo(0x89ecff, 0.9)
        const glint = new T.Group()
        const gA = new T.Mesh(glintBarGeo, glintMat)
        const gB = new T.Mesh(glintBarGeo, glintMat)
        gB.rotation.z = Math.PI / 2
        const gCore = new T.Mesh(new T.OctahedronGeometry(0.16), glintMat)
        glint.add(gA, gB, gCore)
        glint.renderOrder = 12
        glint.visible = false
        const mirror = f.kind === 'boss' || f.role === 'inquisitor' ? this.makeMirrorShell(f.kind === 'boss' ? 0.44 : 0.62, f.kind === 'boss' ? 0xd2e4ef : 0x9b82ff) : null
        if (mirror) {
          mirror.scale.setScalar(f.kind === 'boss' ? 1.44 : 1.08)
          mirror.userData.uniforms.uColor.value.setHex(f.kind === 'boss' ? 0xa4c6dc : 0xa58cff)
          this.w.scene.add(mirror)
        }
        const ice = new T.Group()
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2
          const s = new T.Mesh(shardGeo, shardMat)
          s.position.set(Math.cos(ang) * 0.58, 0.62, Math.sin(ang) * 0.58)
          s.rotation.set(Math.sin(ang) * 0.35, ang, -Math.cos(ang) * 0.35)
          ice.add(s)
        }
        ice.visible = false
        const blob = stamp(this.w.scene, f.kind === 'wild' ? 7.5 : 1.3)
        this.w.scene.add(body, warning, area, focus, glint, ice)
        if (warning2 && area2) {
          warning2.visible = area2.visible = false
          this.w.scene.add(warning2, area2)
        }
        this.foes.push({ body, warning, area, warning2, area2, focus, glint, mirror, ice, blob })
      }
      const beamGeo = new T.CylinderGeometry(0.08, 0.28, 5.2, 10, 1, true)
      const makeBeamMat = (hex) =>
        new T.ShaderMaterial({
          uniforms: { uColor: { value: new T.Color(hex) } },
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          side: T.DoubleSide,
          vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader: `uniform vec3 uColor; varying vec2 vUv;
            void main(){
              float fade = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 1.85);
              gl_FragColor = vec4(uColor, fade * 0.24);
            }`,
        })
      const goldBeamMat = makeBeamMat(0xffdf80)
      const letterBeamMat = makeBeamMat(0x8be4ff)
      for (const it of [...game.items, ...game.seals, at('mint'), at('bridge'), at('shrine')]) {
        const obj = relic(it.id ? 'chest' : 'seal', this.woodPbr, this.stonePbr)
        const beam = new T.Mesh(beamGeo, it.id === 'letter' ? letterBeamMat : goldBeamMat)
        beam.position.y = 2.7
        beam.visible = false
        obj.add(beam)
        obj.userData.beam = beam
        obj.position.set(it.x, this.w.heightAt(it.x, it.z), it.z)
        this.w.scene.add(obj)
        this.items.push(obj)
      }
    }
    this.sync()
  }
  sync() {
    const g = this.game
    g.viewerTerrain.scene.add(this.group)
    this.rings.forEach((r) => (r.visible = false))
    this.bolts.forEach((b) => (b.visible = false))
    this.sonar.visible = false
    this.bloomHelix.visible = false
    this.veitBloom.visible = false
    this.bondBeam.visible = false
    this.pingBeacon.visible = false
    this.moltenWave.visible = false
    this.slash.visible = false
    this.pillar.visible = false
    this.trail.visible = false
    this.punch = 0
    this.sparks.clear()
    this.lastZoom = g.viewerIndoors ? 3.15 : 4.7
    this.light.intensity = 0
    this.boltLight.intensity = 0
  }
  project(obj, h = 1.65) {
    const pt = this.worldPoint(obj, h, this.proj)
    pt.project(this.w.camera)
    if (pt.z < -1 || pt.z > 1) return null
    return {
      x: (pt.x * 0.5 + 0.5) * innerWidth,
      y: (-pt.y * 0.5 + 0.5) * innerHeight,
    }
  }
  projectEdge(obj, h = 2.05) {
    const pt = this.worldPoint(obj, h, this.proj)
    pt.project(this.w.camera)
    let sx = (pt.x * 0.5 + 0.5) * innerWidth
    let sy = (-pt.y * 0.5 + 0.5) * innerHeight
    const behind = pt.z > 1
    if (behind) {
      sx = innerWidth - sx
      sy = innerHeight - sy
    }
    const pad = 48
    const onScreen = !behind && sx > pad && sx < innerWidth - pad && sy > pad && sy < innerHeight - pad
    const cx = clamp(sx, pad, innerWidth - pad)
    const cy = clamp(sy, pad, innerHeight - pad)
    return { x: cx, y: cy, onScreen }
  }
  worldPoint(obj, h = 0, out = new V()) {
    return out.set(obj.x, this.game.viewerTerrain.heightAt(obj.x, obj.z) + (obj.alt || 0) + h, obj.z)
  }
  effect({ type, from, to }) {
    const g = this.game,
      p = g.p,
      m = g.mentor
    if (!from) return
    const isHero = from === p || from.who === 'hero'
    const isVeit = from === m || from.who === 'veit'
    const foeId = typeof from.id === 'number' ? from.id : from.who?.startsWith('foe:') ? Number(from.who.slice(4)) : null
    let a = this.worldPoint(from, type === 'blast' ? 0.05 : 1),
      b
    if (type === 'fire') {
      const model = isHero ? this.mount : isVeit ? this.veitMount : foeId !== null ? this.foes[foeId]?.body : null
      if (model?.visible) model.userData.mouth.getWorldPosition(a)
    }
    if (['ember', 'fire', 'bolt'].includes(type)) {
      b = to
        ? this.worldPoint(to, 1)
        : a.clone().add(new V(-sin(from.dir || 0) * 21, type === 'fire' ? -9 : 0, -cos(from.dir || 0) * 21))
      if (type === 'ember' || type === 'bolt') {
        const bolt = this.bolts.find((o) => !o.visible) || this.bolts[0]
        bolt.visible = true
        bolt.children[0].material.color.setHex(type === 'ember' ? 0xff6d24 : 0x7afce0)
        bolt.position.copy(a)
        bolt.userData = { t: 0, dur: 0.24, a: a.clone(), b: b.clone(), type }
      }
    }
    if (type === 'trail' && to) {
      this.trail.visible = true
      this.trail.userData = {
        t: 0,
        dur: 6.0,
        from: this.worldPoint(from, 1.35),
        to: this.worldPoint(to, 1.8),
      }
      return
    }
    if (type === 'bloom') {
      const hx = isVeit ? this.veitBloom : this.bloomHelix
      hx.visible = true
      hx.position.copy(this.worldPoint(from, 0.15))
      hx.userData = { t: 0, dur: 0.9 }
    }
    if (type === 'swing' || type === 'finisher') {
      const fin = type === 'finisher'
      const combo = g.combo || 1
      this.slash.visible = true
      this.slash.position.copy(this.worldPoint(from, 1.15))
      const tilt = combo === 1 ? 0.34 : combo === 2 ? -0.34 : 0.14
      this.slash.rotation.set(-Math.PI / 2 + tilt, 0, from.dir + Math.PI / 2)
      this.slashUniforms.uColor.value.setHex(fin ? 0xff9b36 : g.cd.oil > 0 ? 0x8be8ff : 0xffe49e)
      this.slash.scale.setScalar(fin ? 1.28 : 1.0)
      this.slash.userData = { t: 0, dur: fin ? 0.28 : 0.2, finisher: fin, combo }
      if (fin) this.punch = Math.max(this.punch, 0.22)
    }
    if (type === 'ancient') {
      const targetPos = this.worldPoint(to || from, 0.05)
      this.pillar.visible = true
      this.pillar.position.copy(targetPos)
      this.pillar.userData = { t: 0, dur: 1.05 }
      this.punch = 0.48
      this.sparks.burst('blast', targetPos)
      this.sparks.burst('pulse', targetPos)
      this.sparks.burst('ancient', targetPos)
    }
    if (type === 'parry' || type === 'shatter' || type === 'blast') {
      this.punch = Math.max(this.punch, type === 'parry' ? 0.28 : 0.32)
    }
    if (['pulse', 'blast', 'ice', 'ward', 'bloom', 'seal', 'finisher', 'parry', 'deflect', 'shatter', 'ancient', 'dodge'].includes(type)) {
      const r = this.rings.find((o) => !o.visible) || this.rings[0]
      r.position.copy(this.worldPoint(type === 'ancient' && to ? to : from, 0.18))
      r.material.color.setHex(palette[type] || 0xffe08a)
      r.visible = true
      r.userData = {
        spawn: g.time,
        max: type === 'pulse' ? 32 : type === 'ancient' ? 18 : type === 'ice' ? 15 : type === 'shatter' ? 10 : 5.5,
      }
      if (type === 'pulse') {
        this.sonar.position.copy(this.worldPoint(from, 0.1))
        this.sonar.visible = true
        this.sonar.userData = { spawn: g.time, max: 30 }
      }
    }
    if (type !== 'hit') {
      this.light.position.set(a.x, a.y + (type === 'fire' ? 0.9 : 0.8), a.z)
      this.light.intensity = type === 'ancient' ? 18 : type === 'fire' ? 14 : 7
      this.light.color.setHex(palette[type] || 0xffcd75)
    }
    this.sparks.burst(palette[type] ? type : 'hit', a, b)
  }
  update(dt) {
    const g = this.game,
      { p, mentor: m, story: s, cd, time: t } = g
    const isGuest = g.coopRole === 'guest'
    const viewer = g.viewer
    const viewerIn = g.viewerIndoors
    const ground = g.viewerTerrain.heightAt
    const partnerHere = sameZone(p, m)
    const heroInView = !isGuest || (partnerHere && distance(m, p) < 420)
    const veitInView = isGuest || (partnerHere && (!p.flying || !!m.flying || g.coopConnected) && distance(m, p) < 420)

    const ht = heroInView ? ground(p.x, p.z) : 0,
      y = ht + (p.alt || 0)
    const group = this.group,
      h = this.hero
    const dragon = (this.mount = this.mounts[Number(s.dragon === 'wild')])
    const wasFlying = this.prevFlying
    this.prevFlying = !!p.flying
    if (p.flying && !wasFlying) dragon.userData.triggerTakeoff?.()
    if (!isGuest && wasFlying && !p.flying) {
      this.camY = ht + 1.24
      this.lastZoom = 4.6
    }
    for (const mount of this.mounts) mount.visible = heroInView && !g.actorIndoors(p) && p.flying && mount === dragon
    const turn = clamp((sin(p.yaw - this.lastYaw) / Math.max(dt, 0.01)) * 0.35, -1, 1)
    if (p.flying && heroInView && !g.actorIndoors(p)) {
      dragon.position.set(p.x, y + 0.27 * sin(t * 3), p.z)
      const climb = clamp(((p.alt - this.lastHeight) / Math.max(dt, 0.01)) * 0.008, -0.24, 0.24)
      const k = 1 - Math.exp(-dt * 5.4)
      this.bank += (turn * 0.42 - this.bank) * k
      this.flightPitch += (climb - this.flightPitch) * k
      const roll = cd.gust > 0 ? (1 - cd.gust / 0.44) * Math.PI * 2 : 0
      dragon.rotation.set(this.flightPitch, p.dir, this.bank + roll, 'YXZ')
      dragon.userData.animate(t, { move: p.move, fire: !!cd.fire, tamed: true, turn: clamp(this.bank * 2.2, -1, 1) })
      if (h.parent !== dragon.userData.saddle) dragon.userData.saddle.add(h)
      h.position.set(0, 0, 0)
      h.rotation.y = 0
      // Low-altitude Inn River skimming water-spray wake!
      if (p.alt < 12 && p.move > 0.2 && p.x < -1525 && p.x > -1625 && Math.random() < 0.55) {
        this.sparks.burst('spray', _tmpA.set(p.x + sin(p.dir) * 2.5, ht + 0.4, p.z + cos(p.dir) * 2.5))
      }
    } else {
      this.bank = this.flightPitch = 0
      if (h.parent !== group) group.add(h)
      h.position.set(p.x, y, p.z)
      h.rotation.y = p.dir
    }
    this.lastYaw = p.yaw
    this.lastHeight = p.alt
    h.visible = heroInView
    if (heroInView) {
      const hostileNear = !g.actorIndoors(p) && g.targets(22, p).length > 0
      const sheathed = g.actorIndoors(p) || (!g.combat && !hostileNear && !cd.attack && !cd.cast && !cd.deflect && !p.flying)
      h.userData.animate(t, {
        move: p.move,
        turn,
        combat: g.combat,
        sheathed,
        riding: p.flying,
        evade: !!cd.evade,
        combo: g.combo || 1,
        weapon: s.wear.weapon,
        oil: !!(cd.oil > 0),
        tonic: !!(cd.tonic > 0),
        hit: cd.hurt ? 1 : 0,
        attack: cd.attack && !p.flying && g.swingTime ? 1 - cd.attack / g.swingTime : 0,
        cast: cd.cast ? clamp(1 - cd.cast / (g.castDur || 0.48), 0.02, 1) : 0,
        castType: g.castType || '',
        bite: cd.bite ? 1 - cd.bite / 1.6 : 0,
        kneel: !!p.down,
        dead: p.hp ? 0 : 1,
      })
    }

    // Real 3D Sword Ribbon Trail sampling Mara's world-space weapon tip & base
    const wObj = h.userData.weapons?.[s.wear.weapon]
    if (heroInView && cd.attack > 0 && !p.flying && wObj?.visible && wObj.userData?.tip) {
      wObj.userData.tip.getWorldPosition(_tmpA)
      wObj.userData.base.getWorldPosition(_tmpB)
      const slot = this.ribbonHist.length >= 14 ? this.ribbonHist.pop() : { tip: new V(), base: new V() }
      slot.tip.copy(_tmpA)
      slot.base.copy(_tmpB)
      this.ribbonHist.unshift(slot)
      this.ribbonFade = 1
    } else {
      this.ribbonFade = Math.max(0, this.ribbonFade - dt * 6.5)
      if (this.ribbonFade <= 0.01) this.ribbonHist.length = 0
    }
    if (this.ribbonHist.length >= 2 && this.ribbonFade > 0.01) {
      this.swordRibbon.visible = true
      const posA = this.swordRibbon.geometry.attributes.position.array
      const colA = this.swordRibbon.geometry.attributes.color.array
      _tint.setHex(cd.oil > 0 ? 0x7ceeff : g.combo === 3 || cd.tonic > 0 ? 0xffa640 : 0xffe8a8)
      const n = this.ribbonHist.length
      for (let i = 0; i < 14; i++) {
        const sample = this.ribbonHist[Math.min(i, n - 1)]
        const fade = Math.max(0, 1 - i / Math.max(2, n - 1)) * this.ribbonFade
        const k = i * 6
        posA[k] = sample.base.x; posA[k + 1] = sample.base.y; posA[k + 2] = sample.base.z
        posA[k + 3] = sample.tip.x; posA[k + 4] = sample.tip.y; posA[k + 5] = sample.tip.z
        colA[k] = _tint.r * fade * 0.35; colA[k + 1] = _tint.g * fade * 0.35; colA[k + 2] = _tint.b * fade * 0.35
        colA[k + 3] = _tint.r * fade * 1.25; colA[k + 4] = _tint.g * fade * 1.25; colA[k + 5] = _tint.b * fade * 1.25
      }
      this.swordRibbon.geometry.attributes.position.needsUpdate = true
      this.swordRibbon.geometry.attributes.color.needsUpdate = true
    } else {
      this.swordRibbon.visible = false
    }

    // Bouguereau "Dante & Virgil in Hell" 3-Cut Cinematic Neck Bite Choreography
    if (cd.bite > 0) {
      document.body.classList.add('cinema')
      const bp = 1 - cd.bite / 1.6
      const bPos = this.worldPoint(g.boss, 1.05, _tmpA)
      this.biteLight.position.set(bPos.x + sin(p.dir + 0.5) * 1.9, bPos.y + 1.05, bPos.z + cos(p.dir + 0.5) * 1.9)
      this.biteLight.intensity = 16 + 10 * Math.sin(bp * Math.PI)
      // Delicate glowing cursed silver seam around Ruprecht's collar flaring before shatter
      this.collarGlow.visible = bp < 0.48
      if (this.collarGlow.visible) {
        this.collarGlow.position.set(bPos.x, bPos.y + 0.19, bPos.z)
        const flare = bp > 0.34 ? 1 + (bp - 0.34) * 1.1 : 1
        this.collarGlow.scale.setScalar(flare)
        this.collarGlow.material.color.setHex(bp > 0.4 ? 0xfff0c8 : 0x7ef2ff)
      }
      if (bp >= 0.45 && !this.biteShattered) {
        this.biteShattered = true
        this.punch = 0.52
        this.sparks.burst('shatter', bPos)
        this.sparks.burst('seal', bPos)
        this.sparks.burst('ancient', bPos)
        g.emit('sound', 'shatter')
        g.emit('sound', 'bell')
      }
      const voiceT = Math.max(0, (bp - 0.46) / 0.54)
      for (let i = 0; i < this.voices.length; i++) {
        const v = this.voices[i]
        v.visible = voiceT > 0.01
        if (v.visible) {
          const ang = i * (Math.PI / 4) + voiceT * 6.2
          const rad = 0.52 + voiceT * (1.25 + (i % 3) * 0.42)
          v.position.set(bPos.x + cos(ang) * rad, bPos.y + 0.48 + voiceT * (4.6 + i * 0.35), bPos.z + sin(ang) * rad)
          const pulse = 0.65 + 0.45 * Math.sin(voiceT * Math.PI)
          v.scale.set(0.8 * pulse, 2.2 * pulse, 0.8 * pulse)
        }
      }
    } else {
      if (this.biteShattered || document.body.classList.contains('cinema')) {
        document.body.classList.remove('cinema')
        this.biteShattered = false
        this.collarGlow.visible = false
        for (const v of this.voices) v.visible = false
      }
      this.biteLight.intensity *= Math.exp(-dt * 10)
    }

    const onStairs = p.home && p.x > 1.3 && p.z < -0.2 && p.z > -3.1
    this.shade.visible = heroInView && !onStairs
    this.shade.position.set(p.x, ht + 0.03, p.z)
    this.shade.scale.setScalar(p.flying ? 5.4 : 1.2)

    const veitFly = !!m.flying && !g.actorIndoors(m) && veitInView
    const wasVeitFly = this.prevVeitFlying
    this.prevVeitFlying = veitFly
    if (veitFly && !wasVeitFly) this.veitMount.userData.triggerTakeoff?.()
    if (isGuest && wasVeitFly && !veitFly) {
      this.camY = ground(m.x, m.z) + 1.24
      this.lastZoom = 4.6
    }
    this.veitMount.visible = veitFly
    const vOnStairs = m.home && m.x > 1.3 && m.z < -0.2 && m.z > -3.1
    this.shadeM.visible = veitInView && !vOnStairs
    this.veit.visible = veitInView
    const vTurn = clamp((sin((m.yaw ?? m.dir) - (this.vLastYaw ?? m.dir)) / Math.max(dt, 0.01)) * 0.35, -1, 1)
    const mGround = veitInView ? ground(m.x, m.z) : 0
    const my = mGround + (veitFly ? m.alt || 14 : 0)
    if (this.veit.visible) {
      if (veitFly) {
        this.veitMount.position.set(m.x, my + 0.25 * sin(t * 3 + 1), m.z)
        const vClimb = clamp((((m.alt || 14) - (this.vLastHeight || 14)) / Math.max(dt, 0.01)) * 0.008, -0.24, 0.24)
        const vk = 1 - Math.exp(-dt * 5.4)
        this.vBank = (this.vBank || 0) + (vTurn * 0.42 - (this.vBank || 0)) * vk
        this.vPitch = (this.vPitch || 0) + (vClimb - (this.vPitch || 0)) * vk
        const vRoll = m.gust > 0 ? (1 - m.gust / 0.44) * Math.PI * 2 : 0
        this.veitMount.rotation.set(this.vPitch, m.dir, this.vBank + vRoll, 'YXZ')
        this.veitMount.userData.animate(t, { move: m.move, fire: !!(m.fire > 0 || m.cast > 0), tamed: true, turn: clamp(this.vBank * 2.2, -1, 1) })
        if (this.veit.parent !== this.veitMount.userData.saddle) this.veitMount.userData.saddle.add(this.veit)
        this.veit.position.set(0, 0, 0)
        this.veit.rotation.y = 0
        if (m.move > 0.85 && Math.random() < 0.45) {
          const cx = Math.cos(m.dir) * 2.8, cz = -Math.sin(m.dir) * 2.8
          this.sparks.burst('ember', _tmpA.set(m.x + cx, my + 0.5, m.z + cz))
          this.sparks.burst('ember', _tmpB.set(m.x - cx, my + 0.5, m.z - cz))
        }
        if ((m.alt || 14) < 12 && m.move > 0.2 && m.x < -1525 && m.x > -1625 && Math.random() < 0.55) {
          this.sparks.burst('spray', _tmpA.set(m.x + sin(m.dir) * 2.5, mGround + 0.4, m.z + cos(m.dir) * 2.5))
        }
      } else {
        this.vBank = this.vPitch = 0
        if (this.veit.parent !== group) group.add(this.veit)
        if (cd.bite > 0 && partnerHere) {
          // Place Veit at dramatic side vigil (like Virgil in Bouguereau's painting), clear of Mara's arm
          const vx = g.boss.x - cos(p.dir) * 3.15 + sin(p.dir) * 1.15
          const vz = g.boss.z + sin(p.dir) * 3.15 + cos(p.dir) * 1.15
          this.veit.position.set(vx, ground(vx, vz), vz)
          this.veit.rotation.y = Math.atan2(vx - g.boss.x, vz - g.boss.z)
        } else {
          this.veit.position.set(m.x, my, m.z)
          this.veit.rotation.y = m.dir
        }
      }
      this.shadeM.position.set(m.x, mGround + 0.032, m.z)
      this.shadeM.scale.setScalar(veitFly ? 4.95 : 1.1)
      this.veit.userData.animate(t, {
        move: cd.bite > 0 ? 0 : m.move,
        turn: vTurn,
        combat: g.combat || cd.bite > 0,
        riding: veitFly,
        veitWeapon: s.veitWear?.weapon || 'staff',
        evade: !!(m.evade > 0),
        hit: m.hit > 0 ? 1 : 0,
        cast: m.cast ? 1 - m.cast / 0.65 : 0,
        castType: m.castType || 'ember',
        kneel: !!m.down,
        talking: !veitFly && !cd.bite && !m.down && !!this.inDialog && distance(m, p) < 6,
      })
    }
    this.vLastYaw = m.yaw ?? m.dir
    this.vLastHeight = m.alt || 0

    // Mara's Aegis / Deflect Shell
    this.shell.visible = heroInView && !cd.bite && !!(cd.ward || cd.deflect)
    if (this.shell.visible) {
      this.shell.position.set(p.x, y + 1.05, p.z)
      this.shell.rotation.y = t * (cd.deflect ? 2.4 : 0.85)
      this.shellUniforms.uTime.value = t
      this.shellUniforms.uColor.value.setHex(cd.deflect ? 0x8ef8ff : 0x8d7eff)
      this.shell.userData.runeA.rotation.z = t * 2.2
      this.shell.userData.runeB.rotation.z = -t * 1.9
    }
    // Veit's Sanctuary Ward / Salt Parry Shell
    this.veitShell.visible = veitInView && !cd.bite && !!(m.ward > 0 || m.deflect > 0)
    if (this.veitShell.visible) {
      this.veitShell.position.set(m.x, my + 1.05, m.z)
      this.veitShell.rotation.y = t * (m.deflect > 0 ? 2.6 : 0.95)
      this.veitShellUniforms.uTime.value = t
      this.veitShellUniforms.uColor.value.setHex(m.deflect > 0 ? 0x9cfef4 : 0x62e8c6)
      this.veitShell.userData.runeA.rotation.z = -t * 2.4
      this.veitShell.userData.runeB.rotation.z = t * 1.9
    }

    // Mara & Veit Bloom Helixes
    for (const [hx, ax, ay, az, ok] of [
      [this.bloomHelix, p.x, y, p.z, heroInView],
      [this.veitBloom, m.x, my, m.z, veitInView],
    ]) {
      if (hx.visible) {
        const u = hx.userData
        u.t += dt / u.dur
        hx.visible = ok && u.t < 1
        if (hx.visible) {
          hx.position.set(ax, ay + 0.2 + u.t * 1.9, az)
          hx.rotation.y = t * 6.5
          const op = Math.sin(u.t * Math.PI) * 0.85
          hx.children.forEach((r, idx) => {
            r.material.opacity = op
            r.position.y = idx * 0.35 * u.t
          })
        }
      }
    }

    // Harmonic Resonance Bond Beam between Mara & Veit when Twin Eighth Chord window is open
    this.bondBeam.visible = !!(g.coopHarmonic && g.coopConnected && partnerHere && !cd.bite)
    if (this.bondBeam.visible) {
      const arr = this.bondBeam.geometry.attributes.position.array
      const n = arr.length / 3
      const p1x = p.x, p1y = y + 1.25, p1z = p.z
      const p2x = m.x, p2y = my + 1.25, p2z = m.z
      for (let i = 0; i < n; i++) {
        const frac = i / (n - 1)
        const wave = Math.sin(frac * Math.PI) * 0.45 * Math.sin(t * 10 + frac * 8)
        arr[i * 3] = p1x + (p2x - p1x) * frac
        arr[i * 3 + 1] = p1y + (p2y - p1y) * frac + Math.sin(frac * Math.PI) * 0.75 + wave
        arr[i * 3 + 2] = p1z + (p2z - p1z) * frac
      }
      this.bondBeam.geometry.attributes.position.needsUpdate = true
      this.bondBeam.material.color.setHex(g.coopHarmonic.by === 'mara' ? 0xffe08a : 0x7efce8)
    }

    // Co-op 3D World Ping Beacon
    const ping = g.coopPing
    this.pingBeacon.visible = !!(ping && sameZone(viewer, ping) && !this.scenic && !cd.bite)
    if (this.pingBeacon.visible) {
      const py = ground(ping.x, ping.z) + (ping.alt || 0)
      this.pingBeacon.position.set(ping.x, py, ping.z)
      const { pingBeam, pingRing, pingGem } = this.pingBeacon.userData
      const col = ping.by === 'veit' ? 0x7efce8 : 0xffd875
      pingBeam.material.color.setHex(col)
      pingRing.material.color.setHex(col)
      pingGem.material.color.setHex(col)
      pingRing.scale.setScalar(1.8 + 0.9 * (0.5 + 0.5 * sin(t * 5)))
      pingGem.rotation.y = t * 2.4
      pingGem.position.y = 3.0 + sin(t * 3.5) * 0.3
    }
    if (this.slash.visible) {
      const u = this.slash.userData
      u.t += dt / u.dur
      this.slash.visible = u.t < 1
      if (this.slash.visible) {
        this.slashUniforms.uAlpha.value = Math.sin(u.t * Math.PI) * (u.finisher ? 0.95 : 0.8)
        this.slash.scale.setScalar((u.finisher ? 1.18 : 0.94) + u.t * 0.35)
        this.slash.rotation.z += dt * (u.combo === 2 ? -10 : u.finisher ? 12 : 9)
      }
    }
    if (this.pillar.visible) {
      const u = this.pillar.userData
      u.t += dt / u.dur
      this.pillar.visible = u.t < 1
      if (this.pillar.visible) {
        const s = Math.sin(u.t * Math.PI)
        this.pillar.scale.set(0.45 + s * 0.9, 1, 0.45 + s * 0.9)
        this.pillar.rotation.y = t * 5.2
        this.pillar.children[0].material.opacity = 0.24 * s
        this.pillar.children[1].material.opacity = 0.56 * s
        this.pillar.children[2].material.opacity = 0.72 * s
      }
    }
    if (this.trail.visible) {
      const u = this.trail.userData
      u.t += dt / u.dur
      this.trail.visible = !cd.bite && u.t < 1
      if (this.trail.visible) {
        const arr = this.trail.geometry.attributes.position.array
        const n = arr.length / 3
        _tmpC.subVectors(u.to, u.from)
        const dist = Math.min(28, _tmpC.length())
        _tmpC.normalize()
        for (let i = 0; i < n; i++) {
          const frac = (i / n + u.t * 2.2) % 1
          const d = frac * dist
          const wave = Math.sin(frac * 9 - t * 6) * 0.35
          const lift = Math.sin(frac * Math.PI) * 1.65
          arr[i * 3] = u.from.x + _tmpC.x * d - _tmpC.z * wave
          arr[i * 3 + 1] = u.from.y + _tmpC.y * d + lift
          arr[i * 3 + 2] = u.from.z + _tmpC.z * d + _tmpC.x * wave
        }
        this.trail.geometry.attributes.position.needsUpdate = true
        this.trail.material.opacity = Math.min(1, (1 - u.t) * 3) * 0.92
      }
    }
    if (heroInView && p.flying && (p.move > 0.85 || cd.boost > 0) && Math.random() < 0.45) {
      const wingOff = 2.8
      const cx = Math.cos(p.dir) * wingOff,
        cz = -Math.sin(p.dir) * wingOff
      this.sparks.burst(cd.gust > 0 ? 'dodge' : 'ember', _tmpA.set(p.x + cx, y + 0.5, p.z + cz))
      this.sparks.burst(cd.gust > 0 ? 'dodge' : 'ember', _tmpB.set(p.x - cx, y + 0.5, p.z - cz))
    }
    if (heroInView && !p.flying && cd.evade > 0 && Math.random() < 0.7) {
      this.sparks.burst('dodge', _tmpA.set(p.x, y + 0.75, p.z))
    }
    // Expanding Phase-2 Molten Furnace Shockwave Ring
    const sw = g.shockwave
    this.moltenWave.visible = !!(sw && !viewerIn && !cd.bite)
    if (this.moltenWave.visible) {
      this.moltenWave.position.set(sw.x, ground(sw.x, sw.z) + 0.14, sw.z)
      this.moltenWave.scale.setScalar(Math.max(0.5, sw.r))
      const fade = clamp(1 - sw.r / Math.max(1, sw.maxR), 0.15, 1)
      this.moltenWave.children[0].material.opacity = 0.85 * fade
      this.moltenWave.children[1].material.opacity = 0.95 * fade
    }
    this.punch = Math.max(0, this.punch - dt * 1.4)
    if (this.sonar.visible) {
      const f = (t - this.sonar.userData.spawn) / 1.15
      this.sonar.visible = f < 1
      this.sonar.scale.setScalar(0.5 + f * this.sonar.userData.max)
      this.sonarUniforms.uAlpha.value = (1 - f) * (1 - f)
    }
    let activeBolt = null
    for (const bolt of this.bolts) {
      if (!bolt.visible) continue
      const u = bolt.userData
      u.t += dt / u.dur
      if (u.t >= 1) {
        bolt.visible = false
        this.sparks.burst(u.type === 'ember' ? 'fire' : 'bolt', u.b)
      } else {
        bolt.position.lerpVectors(u.a, u.b, u.t)
        bolt.position.y += Math.sin(u.t * Math.PI) * 0.45
        bolt.scale.setScalar(1 + 0.25 * Math.sin(t * 40))
        if (Math.random() < 0.65) this.sparks.burst(u.type === 'ember' ? 'ember' : 'bolt', bolt.position)
        activeBolt = bolt
      }
    }
    if (activeBolt) {
      this.boltLight.position.set(activeBolt.position.x, activeBolt.position.y + 0.5, activeBolt.position.z)
      this.boltLight.color.setHex(activeBolt.userData.type === 'ember' ? 0xff7629 : 0x7efce8)
      this.boltLight.intensity = 9
    } else {
      this.boltLight.intensity *= Math.exp(-dt * 12)
    }
    this.light.intensity *= Math.exp(-dt * 5)
    this.sparks.tick(dt)
    for (const r of this.rings)
      if (r.visible) {
        const f = (t - r.userData.spawn) / 1.25
        r.visible = f < 1
        r.scale.setScalar(0.2 + f * r.userData.max)
        r.material.opacity = 0.95 * (1 - f)
      }
    if (!viewerIn) this.exterior(g, t, dt, viewer)
    const target = g.aiming,
      d = distance(viewer, target)
    const vPin = isGuest ? m.pin : g.pin
    this.marker.visible = !this.scenic && !viewer.interior && d < 70 && d > 3 && !g.duel && (s.step !== 10 || !!vPin)
    if (this.marker.visible) {
      const atPos = this.marker.position
      atPos.set(target.x, ground(target.x, target.z) + 2.35 + sin(t * 2.7) * 0.09, target.z)
      this.marker.rotation.y = t
      this.marker.scale.setScalar(Math.max(1, d * 0.12))
    }
    this.camera(g, dt, isGuest ? my : y)
    const { renderer } = this.w
    renderer.info.reset()
    if (viewer.home) {
      this.home.update(t)
      this.w.renderHome(this.home.scene)
    } else if (viewer.interior && this.interiors[viewer.interior]) {
      const room = this.interiors[viewer.interior]
      room.update(t, dt, s.interiorsDone)
      this.w.renderHome(room.scene)
    } else this.w.render(g.combat)
  }
  exterior(g, t, dt, viewer = g.p) {
    const { story: s, cd } = g
    const p = viewer
    for (const b of this.doorBeacons) {
      const d = distance(p, b.dr)
      b.g.visible = !this.scenic && d < 65
      if (b.g.visible) {
        b.gem.rotation.y = t * 1.6
        b.gem.position.y = 2.05 + sin(t * 2.4 + b.dr.x) * 0.12
      }
    }
    for (let i = 0; i < this.skyRingMeshes.length; i++) {
      const m = this.skyRingMeshes[i]
      const done = s.rings?.includes(i)
      m.visible = !this.scenic && (p.flying || distance(p, m.position) < 180)
      if (!m.visible) continue
      m.rotation.y = t * 0.75 + i
      m.material.color.setHex(done ? 0x5be8c8 : 0xffd272)
      m.material.emissive.setHex(done ? 0x1e8f7a : 0xd89634)
      m.material.emissiveIntensity = done ? 0.35 : 0.78 + 0.22 * sin(t * 3 + i)
    }
    let nearLit = null,
      nearLitDist = 45,
      nearLitIdx = 0
    for (let i = 0; i < this.brazierMeshes.length; i++) {
      const m = this.brazierMeshes[i]
      const lit = s.braziers?.includes(braziers[i].id)
      const dist = distance(p, m.position)
      m.visible = dist < 220
      if (!m.visible) continue
      const { flame, marker } = m.userData
      flame.visible = !!lit
      marker.visible = !this.scenic && !lit
      if (lit) {
        flame.rotation.y = t * 4
        flame.scale.y = 1.85 + 0.28 * sin(t * 11 + i)
        if (dist < nearLitDist) {
          nearLitDist = dist
          nearLit = m
          nearLitIdx = i
        }
      }
    }
    if (nearLit) {
      this.brazierLight.position.set(nearLit.position.x, nearLit.position.y + 2.0, nearLit.position.z)
      this.brazierLight.intensity = 16 + 3 * sin(t * 9 + nearLitIdx)
    } else {
      this.brazierLight.intensity = 0
    }
    for (let i = 0; i < villagers.length; i++) {
      const npc = villagers[i],
        a = this.townsfolk[i]
      const d = distance(p, npc)
      a.group.visible = a.blob.visible = d < 99
      if (!a.group.visible) continue
      a.group.rotation.y = d < 9 ? Math.atan2(npc.x - p.x, npc.z - p.z) : 0
      a.mark.visible = !this.scenic && (npc === contact(s) || npc === villagers[0])
      a.mark.rotation.y = t * 1.6
      a.update(dt, 0, d < 6)
    }
    for (const [i, lamp] of this.lamps.entries()) {
      lamp.visible = s.lamps >= 3 && Math.abs(p.x + 1570) < 160
      if (lamp.visible) {
        lamp.rotation.z = 0.115 * sin(i + t)
        lamp.position.z = 10 + cos(i * 3) * 2 + 0.8 * sin(t * 0.4 + i * 4)
      }
    }
    for (let i = 0; i < g.enemies.length; i++) {
      const f = g.enemies[i],
        { body, warning, area, warning2, area2, focus, glint, mirror, ice, blob } = this.foes[i]
      body.visible = blob.visible = (g.alive(f, viewer) || !!f.death) && distance(f, p) < (f.kind === 'wild' ? 460 : 124)
      area.visible = warning.visible = body.visible && !!f.wind && !!f.life
      if (warning2 && area2) {
        warning2.visible = area2.visible = body.visible && !!f.wind && !!f.life && !!f.aimVeit
      }
      if (mirror) mirror.visible = body.visible && !!f.shield && f.life > 0
      focus.visible = body.visible && !f.shield && !!(f.mark || f.ice || f.attuned || f.sealed)
      glint.visible = body.visible && f.life > 0 && f.wind > 0 && f.wind <= 0.48
      ice.visible = body.visible && f.ice > 0 && f.life > 0
      if (!body.visible) continue
      const y = this.w.heightAt(f.x, f.z)
      body.position.set(f.x, y + f.alt, f.z)
      body.rotation.y = f.dir
      if (ice.visible) {
        ice.position.copy(body.position)
        ice.rotation.y = t * 0.4
      }
      if (mirror && mirror.visible) {
        mirror.position.set(f.x, y + (f.kind === 'boss' ? 1.35 : 1.05), f.z)
        mirror.rotation.y = t * 1.15
        mirror.userData.uniforms.uTime.value = t
        mirror.userData.runeA.rotation.z = t * 2.1
        mirror.userData.runeB.rotation.z = -t * 1.7
      }
      if (glint.visible) {
        const gf = clamp(1 - f.wind / 0.48, 0, 1)
        const pulse = Math.sin(gf * Math.PI) * (f.kind === 'boss' ? 1.55 : 1.15)
        glint.position.set(f.x, y + (f.kind === 'boss' ? 1.95 : 1.55), f.z)
        glint.lookAt(this.w.camera.position)
        glint.rotation.z = gf * 1.8
        glint.scale.setScalar(Math.max(0.1, pulse))
      }
      body.userData.animate(t, {
        move: f.move,
        combat: true,
        hit: f.hit,
        fire: f.swing > 0,
        attack: f.swing ? Math.max(0, 1 - f.swing / 0.55) : 0,
        kneel: f.kneel,
        bitten: f === g.boss && cd.bite ? 1 - cd.bite / 1.6 : 0,
        dead: f.death ? 1 - f.death : 0,
      })
      blob.position.set(f.x, y + 0.035, f.z)
      if (warning.visible) {
        warning.position.set(f.aim.x, this.w.heightAt(f.aim.x, f.aim.z) + 0.1, f.aim.z)
        const baseScale = f === g.boss ? 4.8 : f.role === 'captain' ? 3.2 : 2.5
        const urgency = clamp(1 - f.wind, 0, 1)
        warning.scale.setScalar(baseScale * (0.94 + 0.06 * Math.sin(t * 18)))
        warning.material.color.setHex(urgency > 0.65 ? 0xffd268 : 0xff4529)
        area.position.copy(warning.position)
        area.scale.setScalar(baseScale * (0.25 + 0.75 * urgency))
        area.material.opacity = 0.14 + 0.24 * urgency
        if (warning2 && area2 && warning2.visible && f.aimVeit) {
          warning2.position.set(f.aimVeit.x, this.w.heightAt(f.aimVeit.x, f.aimVeit.z) + 0.12, f.aimVeit.z)
          warning2.scale.setScalar(4.6 * (0.94 + 0.06 * Math.sin(t * 18 + 1)))
          warning2.material.color.setHex(urgency > 0.65 ? 0xffe484 : 0xff7824)
          area2.position.copy(warning2.position)
          area2.scale.setScalar(4.6 * (0.25 + 0.75 * urgency))
          area2.material.opacity = 0.14 + 0.24 * urgency
        }
      }
      if (focus.visible) {
        focus.position.copy(body.position)
        focus.position.y += f.shield ? 1 : 0.11
        focus.scale.setScalar(f.shield ? 2 : f.attuned ? 1.38 : 1.15)
        focus.material.color.setHex(
          f.shield ? 0xffcd6f : f.attuned ? 0x62ffea : f.sealed ? 0xc58aff : 0x7be6ff
        )
      }
    }
    const l = g.items.length
    for (let i = 0; i < this.items.length; i++) {
      const obj = this.items[i],
        it = g.items[i]
      const visible = it
        ? !s.opened.includes(i) && (it.id !== 'letter' || cd.reveal)
        : i < l + 3
          ? s.step === 3 && !s.burn.includes(i - l)
          : s.step === [2, 5, 4][i - l - 3]
      const d = distance(p, obj.position)
      obj.visible = !!visible && d < 150 && (i < l + 3 || d > 1.8)
      if (obj.visible) {
        const jewel = obj.children[1]
        jewel.visible = !this.scenic
        jewel.rotation.y = t * 1.7
        jewel.position.y = (it ? 1.1 : 2.22) + sin(3 * t) * 0.13
        jewel.material.depthTest = !it || !cd.reveal
        jewel.scale.setScalar(it && cd.reveal ? 1.6 : 0.85)
        jewel.scale.y *= 1.6
        if (obj.userData.beam) obj.userData.beam.visible = !this.scenic && !!it && !!cd.reveal
      }
    }
  }
  camera(g, dt, y) {
    const isGuest = g.coopRole === 'guest'
    const { cd } = g,
      c = this.w.camera
    const bite = !!cd.bite && !g.viewerIndoors
    const p = isGuest && !bite ? g.mentor : g.p
    const terr = g.actorTerrain(p)
    const inRoom = g.actorIndoors(p)
    const baseY = isGuest && !bite ? terr.heightAt(p.x, p.z) + (p.flying ? p.alt || 14 : 0) : y
    const bp = bite ? 1 - cd.bite / 1.6 : 0
    // 3 cinematic camera cuts during the Bouguereau Neck Bite
    let biteYaw = p.yaw,
      bitePitch = p.pitch,
      biteBack = 2.4,
      biteFov = 45,
      biteH = 1.2
    if (bite) {
      if (bp < 0.36) {
        biteYaw = p.dir + 1.05 - bp * 0.2
        bitePitch = 0.08
        biteBack = 2.65
        biteFov = 46
        biteH = 1.18
      } else if (bp < 0.72) {
        biteYaw = p.dir + 0.72 + (bp - 0.36) * 0.25
        bitePitch = 0.02
        biteBack = 1.68
        biteFov = 38
        biteH = 1.12
      } else {
        const u = (bp - 0.72) / 0.28
        biteYaw = p.dir + 1.25 + u * 0.35
        bitePitch = -0.14 - u * 0.14
        biteBack = 2.9 + u * 0.6
        biteFov = 50
        biteH = 1.35 + u * 0.55
      }
    }
    const yaw = bite ? biteYaw : p.yaw,
      pitch = bite ? bitePitch : p.pitch
    const zOff = this.zoomOffset || 0
    const back = p.flying ? clamp(14.5 + zOff * 2.2, 10, 22) : inRoom ? clamp(3.16 + zOff * 0.4, 2.2, 4.2) : bite ? biteBack : clamp(4.45 + zOff, 2.8, 7.6)
    const dx = sin(yaw) * cos(pitch),
      dz = cos(yaw) * cos(pitch)
    const targetY = baseY + (p.flying ? 1.15 : bite ? biteH : 1.24)
    if (this.camY == null || p.flying || bite) this.camY = targetY
    else this.camY += (targetY - this.camY) * (1 - Math.exp(-dt * 12))
    const height = this.camY
    let extent = back
    if (!p.flying) {
      for (let r = 0.3; r <= back; r += 0.12) {
        if (terr.blocked(p.x + r * dx, p.z + r * dz, 0.3)) {
          extent = Math.max(0.42, r - 0.28)
          break
        }
      }
    } else if (terr.roofAt) {
      for (let r = 1.2; r <= back; r += 0.5) {
        const rx = p.x + r * dx,
          rz = p.z + r * dz
        const ry = height + r * sin(pitch)
        const obst = Math.max(terr.heightAt(rx, rz) + 0.6, terr.roofAt(rx, rz) + 1.0)
        if (ry < obst) {
          extent = Math.max(4.5, r - 0.8)
          break
        }
      }
    }
    if (bite) this.lastZoom = back
    else if (extent < this.lastZoom) this.lastZoom = extent
    else this.lastZoom += (extent - this.lastZoom) * (1 - Math.exp(-dt * (p.flying ? 5.5 : 8)))
    const zoom = this.lastZoom
    if (!isGuest) {
      const showSelf = this.hero.visible && zoom > 1.05
      this.hero.visible = showSelf
      if (!showSelf) {
        this.shell.visible = false
        this.swordRibbon.visible = false
      }
    } else {
      const showSelf = this.veit.visible && zoom > 1.05
      this.veit.visible = showSelf
      if (!showSelf) this.veitShell.visible = false
    }
    const hurtShake = isGuest ? (g.mentor.hit > 0 ? 0.05 : 0) : cd.hurt ? 0.05 : 0
    const shake = hurtShake * sin(g.time * 69) + this.punch * 0.14 * sin(g.time * 92)
    const x = p.x + dx * zoom,
      z = p.z + dz * zoom
    const ceil = p.home ? 3.73 : p.interior && this.interiors[p.interior] ? this.interiors[p.interior].ceiling : 999
    const floorMin =
      p.flying && terr.roofAt
        ? Math.max(terr.heightAt(x, z) + 0.6, terr.roofAt(x, z) + 1.0)
        : terr.heightAt(x, z) + 0.3
    const cy = clamp(height + zoom * sin(pitch) + shake, floorMin, ceil)
    const dodgeKick = !p.flying && ((isGuest ? g.mentor.evade : cd.evade) > 0) ? 3.5 : 0
    const gustKick = p.flying && ((isGuest ? g.mentor.gust : cd.gust) > 0) ? 4.5 : 0
    const fov = bite ? biteFov : p.flying ? 61 + gustKick + (p.move > 0.85 || cd.boost > 0 || (isGuest && g.mentor.boost > 0) ? 8 : p.move * 4) : (g.duel && !inRoom ? 60 : 54) + dodgeKick
    if (Math.abs(c.fov - fov) > 0.032) {
      c.fov += (fov - c.fov) * (1 - Math.exp(-dt * 7))
      c.updateProjectionMatrix()
    }
    c.position.set(x, cy, z)
    if (!bite && !inRoom) {
      const otherMesh = isGuest ? this.hero : this.veit
      const otherShade = isGuest ? this.shade : this.shadeM
      if (otherMesh.visible) {
        const offsetX = otherMesh.position.x - p.x,
          offsetZ = otherMesh.position.z - p.z
        if (offsetX * dx + offsetZ * dz > 0 && Math.abs(offsetX * cos(yaw) - offsetZ * sin(yaw)) < 0.7)
          otherMesh.visible = otherShade.visible = false
      }
    }
    c.lookAt(
      p.x - dx * 0.7 - (bite ? sin(p.dir) * 0.45 : 0),
      height - sin(pitch) * 0.7,
      p.z - dz * 0.7 - (bite ? cos(p.dir) * 0.45 : 0)
    )
  }
}
