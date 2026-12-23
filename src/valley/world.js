import * as T from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { trees } from './trees.js'
import { town } from './buildings.js'
import { createLandmarks } from './landmarks.js'
import { createProps } from './props.js'
import { landscape } from './landscape.js'
import { clamp, heightAt, canvasTexture } from './geometry.js'
import { prepareRegion, arena, bounds } from './terrain.js'
import { navigation } from './navigation.js'
import { innsbruck } from './innsbruck.js'
import { sanctuary } from './sanctuary.js'
import { passers } from './passers.js'
import { meadow } from './meadow.js'
import { festival } from './festival.js'
import { viewport } from './culling.js'

class DualScenePass extends Pass {
  constructor(drawFn) {
    super()
    this.drawFn = drawFn
    this.needsSwap = false
  }
  render(renderer, writeBuffer, readBuffer) {
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer)
    this.drawFn(renderer)
  }
}

const ATMOSPHERES = {
  golden: {
    label: 'Golden Hour',
    sun: 0xffd494,
    sunInt: 3.65,
    sky: 0xb0d4f0,
    ground: 0x9c7868,
    hemiInt: 1.32,
    fog: 0xd0c2b4,
    fogDensity: 0.0014,
    sunOffset: [-380, 210, 175],
    bloom: 0.24,
    exposure: 1.08,
  },
  noon: {
    label: 'Alpine Noon',
    sun: 0xffe4c4,
    sunInt: 3.45,
    sky: 0xeaf6ff,
    ground: 0xdcbba8,
    hemiInt: 1.42,
    fog: 0xc8d8dc,
    fogDensity: 0.00155,
    sunOffset: [-350, 287, 155],
    bloom: 0.2,
    exposure: 1.05,
  },
  dusk: {
    label: 'Lantern Dusk',
    sun: 0xffa062,
    sunInt: 2.25,
    sky: 0x6a8cb8,
    ground: 0x45343d,
    hemiInt: 0.92,
    fog: 0x435670,
    fogDensity: 0.00205,
    sunOffset: [-420, 125, 195],
    bloom: 0.36,
    exposure: 1.04,
  },
}

export async function makeWorld(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.autoClear = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = ATMOSPHERES.golden.exposure
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap

  const pmrem = new T.PMREMGenerator(renderer)
  const roomEnv = new RoomEnvironment()
  const envMap = pmrem.fromScene(roomEnv, 0.04).texture
  roomEnv.dispose()
  let goldenEnv = null
  let duskEnv = null
  let atmosphereKey = 'golden'
  const scene = new T.Scene()
  scene.environment = envMap
  scene.environmentIntensity = 0.65
  const bakeSkyEnv = (key, tex) => {
    setTimeout(() => {
      if (!tex?.image?.width) return
      const rtEnv = pmrem.fromEquirectangular(tex)
      if (key === 'golden') {
        goldenEnv = rtEnv.texture
        if (atmosphereKey !== 'dusk') scene.environment = goldenEnv
      } else {
        duskEnv = rtEnv.texture
        if (atmosphereKey === 'dusk') scene.environment = duskEnv
      }
    }, 0)
  }
  const camera = new T.PerspectiveCamera(54, 1, 0.12, 2400)
  const distant = camera.clone()
  scene.fog = new T.FogExp2(ATMOSPHERES.golden.fog, ATMOSPHERES.golden.fogDensity)

  const sun = new T.DirectionalLight(ATMOSPHERES.golden.sun, ATMOSPHERES.golden.sunInt)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.055
  sun.shadow.bias = -0.00018
  sun.shadow.radius = 2.2
  const hemisphere = new T.HemisphereLight(ATMOSPHERES.golden.sky, ATMOSPHERES.golden.ground, ATMOSPHERES.golden.hemiInt)
  scene.add(sun, sun.target, hemisphere)

  const [data, levels, heights] = await Promise.all(
    ['hall.json', 'alps.bin', 'heights.json'].map(async (path) => {
      const response = await fetch(import.meta.env.BASE_URL + 'data/' + path)
      if (!response.ok) throw Error('Missing ' + path)
      return path.endsWith('bin') ? new Int16Array(await response.arrayBuffer()) : response.json()
    })
  )
  const landmarks = createLandmarks(data, heightAt)
  const houses = town(data, landmarks.skipIds, heights)
  const hallCount = data.buildings.length
  const props = createProps(data)
  prepareRegion(data, heights)
  const west = innsbruck(data, heights)
  const hamlets = town({ buildings: data.buildings.slice(hallCount) }, west.skipIds, heights, houses.maps)
  const { background, ground, clock, eclipse, duskMix, mistCol, sunCol, sunDir } = landscape(
    scene,
    levels,
    data,
    bakeSkyEnv
  )
  const hall = new T.Group(),
    inns = new T.Group()
  hall.add(houses.group, landmarks.group)
  scene.add(props.group)
  inns.add(west.group, hamlets.group)
  scene.add(hall, inns, west.bridges)
  const obstacles = trees(scene, data, clock).concat(props.obstacles)
  const cull = viewport(scene, background, ground, [houses.group, hamlets.group, props.group])
  const ash = sanctuary(scene, obstacles)
  festival(scene, clock)
  const { blocked, roofAt } = navigation(data, heights, obstacles)
  scene.traverse((o) => {
    if (o.castShadow) o.layers.enable(2)
  })
  sun.shadow.camera.layers.set(2)
  const market = passers(scene, blocked)
  const turf = meadow(scene, ground, clock)

  // Soaring Alpine Swifts & Eagles circling over Hall spires, Burg Hasegg, the Shrine, and Inn River (1 GPU draw call)
  const birdOrbits = [
    [0, 56, 0, 38, 0.22], [12, 66, -15, 48, 0.18], [-24, 62, 265, 42, 0.21], [-18, 72, 250, 52, 0.16],
    [-420, 52, 42, 56, 0.17], [-705, 56, 40, 44, 0.2], [-690, 66, 25, 55, 0.15],
    [-1180, 52, 18, 60, 0.16], [-1450, 62, 12, 46, 0.21], [-1465, 72, -10, 54, 0.17],
    [-1565, 44, 8, 40, 0.23], [-1585, 52, -25, 48, 0.19], [-660, 74, -190, 50, 0.18],
    [120, 58, 45, 55, 0.16], [-280, 60, -40, 52, 0.17], [-1000, 68, -120, 58, 0.15],
  ]
  const birdGeo = new T.BufferGeometry()
  birdGeo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, 0.55,  0, 0, -0.55,  -1.15, 0.08, -0.1,
        0, 0, 0.55,  1.15, 0.08, -0.1,  0, 0, -0.55,
      ],
      3
    )
  )
  birdGeo.setAttribute('aWing', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 0], 1))
  const birdInst = new T.InstancedBufferGeometry()
  birdInst.attributes = birdGeo.attributes
  birdInst.instanceCount = birdOrbits.length
  const orbitArr = new Float32Array(birdOrbits.length * 4)
  const phaseArr = new Float32Array(birdOrbits.length * 2)
  birdOrbits.forEach(([cx, cy, cz, rad, spd], i) => {
    orbitArr[i * 4] = cx
    orbitArr[i * 4 + 1] = cy
    orbitArr[i * 4 + 2] = cz
    orbitArr[i * 4 + 3] = rad
    phaseArr[i * 2] = spd * (i % 2 ? 1 : -1)
    phaseArr[i * 2 + 1] = i * 1.37
  })
  birdInst.setAttribute('aOrbit', new T.InstancedBufferAttribute(orbitArr, 4))
  birdInst.setAttribute('aPhase', new T.InstancedBufferAttribute(phaseArr, 2))
  const birds = new T.Mesh(
    birdInst,
    new T.ShaderMaterial({
      uniforms: { uClock: clock, uDusk: duskMix },
      side: T.DoubleSide,
      vertexShader: `attribute float aWing; attribute vec4 aOrbit; attribute vec2 aPhase; uniform float uClock;
        varying float vShade;
        void main(){
          float ang = uClock * aPhase.x + aPhase.y;
          float dir = aPhase.x >= 0.0 ? 1.0 : -1.0;
          vec3 center = vec3(aOrbit.x + cos(ang) * aOrbit.w, aOrbit.y + sin(uClock * 0.45 + aPhase.y) * 3.5, aOrbit.z + sin(ang) * aOrbit.w);
          vec2 fwd = normalize(vec2(-sin(ang) * dir, cos(ang) * dir));
          vec2 right = vec2(fwd.y, -fwd.x);
          float flapGate = smoothstep(-0.15, 0.35, sin(uClock * 0.55 + aPhase.y * 2.1));
          float flap = sin(uClock * 7.8 + aPhase.y * 5.0) * 0.42 * flapGate + 0.08;
          vec3 p = position;
          p.y += aWing * flap;
          vec3 worldP = center + vec3(right.x * p.x + fwd.x * p.z, p.y, right.y * p.x + fwd.y * p.z);
          vShade = 0.65 + 0.35 * aWing;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
        }`,
      fragmentShader: `uniform float uDusk; varying float vShade;
        void main(){
          vec3 col = mix(vec3(0.18, 0.16, 0.15), vec3(0.12, 0.13, 0.18), uDusk) * vShade;
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  )
  birds.frustumCulled = false
  scene.add(birds)

  // Soft volumetric radial glow texture for alpine sun-motes, snow flurries, chimney smoke, and embers.
  const moteTex = canvasTexture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 30)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,244,210,0.65)')
    g.addColorStop(1, 'rgba(255,220,160,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })

  // Chimney smoke wisps animated entirely on the GPU (zero per-frame CPU uploads).
  const allSmoke = houses.smoke.concat(hamlets.smoke)
  const smokePer = 5
  const smokeCount = allSmoke.length * smokePer
  const smokePos = new Float32Array(smokeCount * 3)
  const smokePhase = new Float32Array(smokeCount)
  for (let i = 0; i < allSmoke.length; i++) {
    const [cx, cy, cz] = allSmoke[i]
    for (let j = 0; j < smokePer; j++) {
      const idx = i * smokePer + j
      smokePhase[idx] = j / smokePer
      smokePos[idx * 3] = cx
      smokePos[idx * 3 + 1] = cy
      smokePos[idx * 3 + 2] = cz
    }
  }
  const smokeGeo = new T.BufferGeometry()
  smokeGeo.setAttribute('position', new T.BufferAttribute(smokePos, 3))
  smokeGeo.setAttribute('aPhase', new T.BufferAttribute(smokePhase, 1))
  const smokeCloud = new T.Points(
    smokeGeo,
    new T.ShaderMaterial({
      uniforms: { uClock: clock, uMap: { value: moteTex } },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float aPhase; uniform float uClock; varying float vAlpha;
        void main(){
          float a = fract(aPhase + uClock * 0.14);
          vec3 p = position + vec3(a * 2.2 + sin(uClock * 0.9 + aPhase * 17.0) * 0.45 * a, a * 9.5, a * 1.1);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(820.0 * (0.7 + a * 0.85) / max(1.0, -mv.z), 0.0, 56.0);
          vAlpha = sin(a * 3.14159) * 0.24 * smoothstep(260.0, 60.0, -mv.z);
        }`,
      fragmentShader: `uniform sampler2D uMap; varying float vAlpha;
        void main(){
          if (vAlpha <= 0.004) discard;
          vec4 t = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vec3(0.85, 0.87, 0.89), t.a * vAlpha);
        }`,
    })
  )
  smokeCloud.frustumCulled = false
  if (smokeCount) scene.add(smokeCloud)

  // Warm market lantern glow pools (brighten at Lantern Dusk)
  const lanternCoords = [
    [-7, 10], [-2, 10.5], [7, -5.5], [-18, -2], [3, -4],
    [-1459, 11.4], [-1459, 16.9], [-1440, -12.2], [-1450, 5],
  ]
  const lanternGroup = new T.Group()
  const lanternMat = new T.MeshBasicMaterial({
    map: moteTex,
    color: 0xffb85c,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  const lanternGeo = new T.PlaneGeometry(5.5, 5.5).rotateX(-Math.PI / 2)
  for (const [lx, lz] of lanternCoords) {
    const m = new T.Mesh(lanternGeo, lanternMat)
    m.position.set(lx, heightAt(lx, lz) + 0.08, lz)
    lanternGroup.add(m)
  }
  scene.add(lanternGroup)

  // Pooled flickering town lantern PointLights (2 always-visible lights track the nearest lanterns).
  const townLightSpots = [
    [3.5, -3.5],
    [-13.5, 9.2],
    [-1450, 10],
    [-1568, 2],
  ].map(([lx, lz], i) => ({ x: lx, y: heightAt(lx, lz) + 3.4, z: lz, seed: i * 2.3 }))
  const townLights = Array.from({ length: 2 }, () => {
    const l = new T.PointLight(0xffb454, 0, 22, 1.6)
    scene.add(l)
    return l
  })

  // Ambient alpine motes / snow flurries / furnace ash animated on the GPU.
  const moteCount = 240
  const motePos = new Float32Array(moteCount * 3)
  const moteSeed = new Float32Array(moteCount)
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 44
    motePos[i * 3 + 1] = Math.random() * 18
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 44
    moteSeed[i] = Math.random() * 6.283
  }
  const moteGeo = new T.BufferGeometry()
  moteGeo.setAttribute('position', new T.BufferAttribute(motePos, 3))
  moteGeo.setAttribute('aSeed', new T.BufferAttribute(moteSeed, 1))
  const moteColor = new T.Color(0xffecc0)
  const moteUniforms = {
    uClock: clock,
    uMap: { value: moteTex },
    uColor: { value: moteColor },
    uOpacity: { value: 0.52 },
    uSize: { value: 0.34 },
    uDrift: { value: 0.45 },
    uFall: { value: -0.35 },
  }
  const motes = new T.Points(
    moteGeo,
    new T.ShaderMaterial({
      uniforms: moteUniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uClock, uSize, uDrift, uFall;
        void main(){
          vec3 p = position;
          p.x += sin(uClock * 0.6 + aSeed) * uDrift * 2.4;
          p.y = mod(p.y + uClock * uFall, 18.0);
          p.z += cos(uClock * 0.52 + aSeed * 1.3) * uDrift * 1.8;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(320.0 * uSize / max(0.3, -mv.z), 1.0, 20.0);
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uColor; uniform float uOpacity;
        void main(){
          vec4 t = texture2D(uMap, gl_PointCoord);
          if (t.a < 0.02) discard;
          gl_FragColor = vec4(uColor, t.a * uOpacity);
        }`,
    })
  )
  motes.frustumCulled = false
  scene.add(motes)
  const moteWarm = new T.Color(0xffecc0),
    moteSnow = new T.Color(0xd8eeff),
    moteAsh = new T.Color(0xff7d3b)

  // Dual-pass HDR EffectComposer: HDR scene target -> true half-res UnrealBloomPass -> unified ACES + Grade + fast FXAA + sRGB final pass.
  let activeHomeScene = null
  let bloomEnabled = true
  const rt = new T.WebGLRenderTarget(Math.max(1, innerWidth), Math.max(1, innerHeight), {
    type: T.HalfFloatType,
    samples: 0,
  })
  const composer = new EffectComposer(renderer, rt)
  const scenePass = new DualScenePass((r) => {
    r.clear(true, true, true)
    if (activeHomeScene) {
      r.render(activeHomeScene, camera)
    } else {
      r.render(background, distant)
      r.clearDepth()
      r.render(scene, camera)
    }
  })
  const bloomPass = new UnrealBloomPass(
    new T.Vector2(Math.max(1, Math.floor(innerWidth / 2)), Math.max(1, Math.floor(innerHeight / 2))),
    ATMOSPHERES.golden.bloom,
    0.45,
    1.05
  )
  bloomPass.materialHighPassFilter.fragmentShader = bloomPass.materialHighPassFilter.fragmentShader.replace(
    'vec4 texel = texture2D( tDiffuse, vUv );',
    'vec4 texel = texture2D( tDiffuse, vUv ); if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.0); texel = clamp(texel, 0.0, 16.0);'
  )
  const finalPass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      uExposure: { value: ATMOSPHERES.golden.exposure },
      uTexel: { value: new T.Vector2(1 / Math.max(1, innerWidth), 1 / Math.max(1, innerHeight)) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uExposure; uniform vec2 uTexel; varying vec2 vUv;
      vec3 acesFilm(vec3 x){
        const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14;
        return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);
      }
      vec3 sampleTone(vec2 uv){
        vec3 s = texture2D(tDiffuse, uv).rgb;
        if (any(isnan(s)) || any(isinf(s))) s = vec3(0.0);
        return acesFilm(max(s, 0.0) * uExposure);
      }
      void main(){
        vec3 col = sampleTone(vUv);
        // Fast single-pass FXAA-style luminance edge smooth (avoids 4x MSAA HalfFloat bandwidth on Retina)
        vec3 nw = sampleTone(vUv + vec2(-uTexel.x, -uTexel.y));
        vec3 ne = sampleTone(vUv + vec2( uTexel.x, -uTexel.y));
        vec3 sw = sampleTone(vUv + vec2(-uTexel.x,  uTexel.y));
        vec3 se = sampleTone(vUv + vec2( uTexel.x,  uTexel.y));
        vec3 lumaW = vec3(0.299, 0.587, 0.114);
        float lM = dot(col, lumaW), lNW = dot(nw, lumaW), lNE = dot(ne, lumaW), lSW = dot(sw, lumaW), lSE = dot(se, lumaW);
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
        float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        if (lMax - lMin > max(0.05, lMax * 0.14)) {
          vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
          float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
          float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
          dir = clamp(dir * rcp, -2.5, 2.5) * uTexel;
          vec3 blurA = 0.5 * (sampleTone(vUv + dir * (1.0 / 3.0 - 0.5)) + sampleTone(vUv + dir * (2.0 / 3.0 - 0.5)));
          float lA = dot(blurA, lumaW);
          col = (lA < lMin || lA > lMax) ? 0.5 * (col + blurA) : blurA;
        }
        // Subtle post-tonemap warm-gold highlights / cool-alpine shadow split-tone + filmic contrast
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col *= mix(vec3(0.96, 0.985, 1.04), vec3(1.045, 1.01, 0.955), smoothstep(0.14, 0.84, lum));
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.10);
        col = mix(vec3(lum), col, 1.08);
        vec2 q = vUv - 0.5;
        col *= 1.0 - dot(q, q) * 0.13;
        col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
  composer.addPass(scenePass)
  composer.addPass(bloomPass)
  composer.addPass(finalPass)

  function resize() {
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    const pr = renderer.getPixelRatio()
    composer.setPixelRatio(pr)
    composer.setSize(innerWidth, innerHeight)
    const pw = Math.max(1, Math.floor(innerWidth * pr)),
      ph = Math.max(1, Math.floor(innerHeight * pr))
    finalPass.uniforms.uTexel.value.set(1 / pw, 1 / ph)
    // Keep UnrealBloomPass at genuine half-resolution instead of full Retina resolution.
    bloomPass.setSize(Math.max(1, Math.floor(pw / 2)), Math.max(1, Math.floor(ph / 2)))
  }
  resize()
  window.addEventListener('resize', resize)

  let sx = Infinity,
    sz = Infinity,
    sr = 0
  function shadows(x, z, radius = 64) {
    const preset = ATMOSPHERES[atmosphereKey]
    const texel = (radius * 2) / 2048
    const snapX = Math.round(x / texel) * texel
    const snapZ = Math.round(z / texel) * texel
    sx = snapX
    sz = snapZ
    sr = radius
    sun.target.position.set(snapX, 0, snapZ)
    sun.position.set(snapX + preset.sunOffset[0], preset.sunOffset[1], snapZ + preset.sunOffset[2])
    Object.assign(sun.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: 1,
      far: 1150,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.needsUpdate = true
  }
  sun.shadow.autoUpdate = false

  const mist = new T.Color(ATMOSPHERES.golden.fog),
    ember = new T.Color(0x9a483e)
  const noon = new T.Color(ATMOSPHERES.golden.sun),
    dusk = new T.Color(0xff7140)

  function setAtmosphere(key) {
    if (!ATMOSPHERES[key]) return
    atmosphereKey = key
    const p = ATMOSPHERES[key]
    mist.setHex(p.fog)
    noon.setHex(p.sun)
    mistCol.value.setHex(p.fog)
    sunCol.value.setHex(p.sun)
    sunDir.value.set(...p.sunOffset).normalize()
    hemisphere.color.setHex(p.sky)
    hemisphere.groundColor.setHex(p.ground)
    renderer.toneMappingExposure = p.exposure
    finalPass.uniforms.uExposure.value = p.exposure
    bloomPass.strength = p.bloom
    scene.environment = key === 'dusk' ? duskEnv || envMap : goldenEnv || envMap
    sr = 0
  }

  let elapsed = 0,
    previous = performance.now(),
    lastShadowTime = 0
  function render(inCombat = false) {
    activeHomeScene = null
    const preset = ATMOSPHERES[atmosphereKey]
    const { x, y, z } = camera.position
    const now = performance.now()
    const dt = Math.min(0.1, (now - previous) / 1000)
    previous = now
    clock.value = elapsed += dt
    const darkness = clamp((131 - Math.hypot(x - arena[0], z - arena[1], y * 0.5)) / 70, 0, 1)
    eclipse.value = darkness
    duskMix.value = atmosphereKey === 'dusk' ? 1 : 0
    if (houses.maps?.duskMix) houses.maps.duskMix.value = atmosphereKey === 'dusk' ? 1 : atmosphereKey === 'golden' ? 0.18 : 0
    market(elapsed, dt, camera, atmosphereKey === 'dusk' ? 1 : atmosphereKey === 'golden' ? 0.35 : 0)
    turf.visible = y - heightAt(x, z) < 25 && darkness < 0.8 && (x < -490 || x > 217 || Math.abs(z) > 174)
    scene.fog.color.copy(mist).lerp(ember, darkness)
    scene.fog.density = preset.fogDensity + darkness * 0.011
    sun.color.copy(noon).lerp(dusk, darkness)
    sun.intensity = preset.sunInt * (1 - 0.12 * darkness)
    hemisphere.intensity = preset.hemiInt - 0.72 * darkness
    bloomPass.strength = preset.bloom + darkness * 0.22
    motes.position.set(x, Math.max(0, y - 6), z)
    const snowy = atmosphereKey === 'dusk' || y > 38
    moteColor.copy(snowy ? moteSnow : moteWarm).lerp(moteAsh, darkness)
    moteUniforms.uOpacity.value = 0.34 + darkness * 0.44 + (snowy ? 0.14 : 0)
    moteUniforms.uSize.value = snowy && darkness < 0.3 ? 0.28 : 0.34
    moteUniforms.uDrift.value = snowy ? 0.85 : 0.45
    moteUniforms.uFall.value = darkness > 0.3 ? 1.15 : snowy ? -1.05 : -0.35
    lanternMat.opacity = atmosphereKey === 'dusk' ? 0.62 + 0.08 * Math.sin(elapsed * 5.2) : atmosphereKey === 'golden' ? 0.22 : 0.05
    const lanternBase = atmosphereKey === 'dusk' ? 22 : atmosphereKey === 'golden' ? 7 : 0
    if (lanternBase > 0) {
      const nearest = x < -700 ? [townLightSpots[2], townLightSpots[3]] : [townLightSpots[0], townLightSpots[1]]
      for (let i = 0; i < 2; i++) {
        const spot = nearest[i]
        townLights[i].position.set(spot.x, spot.y, spot.z)
        townLights[i].intensity = lanternBase * (0.92 + 0.08 * Math.sin(elapsed * 6.8 + spot.seed))
      }
    } else {
      townLights[0].intensity = townLights[1].intensity = 0
    }
    const nearShrine = Math.hypot(x + 705, z - 40) < 90
    if (darkness > 0 || nearShrine) ash(elapsed, dt, nearShrine)
    hall.visible = x > -1530
    inns.visible = x < 190
    if (Math.abs(x) < 290 && z < 340) props.update(elapsed)
    const radius = y > 40 ? 180 : 64
    const shadowInterval = inCombat ? 0.12 : 1.0
    if (
      (x - sx) ** 2 + (z - sz) ** 2 > (y > 40 ? 900 : 25) ||
      sr !== radius ||
      (inCombat && elapsed - lastShadowTime > shadowInterval)
    ) {
      lastShadowTime = elapsed
      shadows(x, z, radius)
    }
    distant.copy(camera)
    distant.near = 8
    distant.far = 35000
    distant.updateProjectionMatrix()
    cull(camera, distant)
    if (bloomEnabled) {
      bloomPass.enabled = true
      composer.render()
    } else {
      renderer.setRenderTarget(null)
      renderer.clear()
      renderer.render(background, distant)
      renderer.clearDepth()
      renderer.render(scene, camera)
    }
  }

  function renderHome(homeScene) {
    activeHomeScene = homeScene
    if (bloomEnabled) {
      bloomPass.enabled = true
      bloomPass.strength = 0.26
      composer.render()
    } else {
      renderer.setRenderTarget(null)
      renderer.clear()
      renderer.render(homeScene, camera)
    }
  }

  function precompile() {
    const prevHall = hall.visible,
      prevInns = inns.visible
    hall.visible = inns.visible = true
    renderer.compile(background, distant)
    renderer.compile(scene, camera)
    hall.visible = prevHall
    inns.visible = prevInns
  }

  return {
    renderer,
    scene,
    camera,
    envMap,
    shadows,
    render,
    renderHome,
    precompile,
    resize,
    setBloom: (v) => {
      bloomEnabled = !!v
    },
    setAtmosphere,
    getAtmosphere: () => atmosphereKey,
    atmosphereLabel: () => ATMOSPHERES[atmosphereKey].label,
    cycleAtmosphere: () => {
      const order = ['golden', 'noon', 'dusk']
      setAtmosphere(order[(order.indexOf(atmosphereKey) + 1) % order.length])
      return ATMOSPHERES[atmosphereKey].label
    },
    data,
    ground,
    blocked,
    roofAt,
    heightAt,
    bounds,
    dispose: () => {
      window.removeEventListener('resize', resize)
      composer.dispose()
      pmrem.dispose()
      envMap.dispose()
      goldenEnv?.dispose()
      duskEnv?.dispose()
      renderer.dispose()
    },
  }
}
