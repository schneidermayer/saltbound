import * as T from 'three'
import { Builder } from './landmarks.js'
import { heightAt, random } from './geometry.js'
import { arena, shrine } from './terrain.js'
import { pbrSet, colorTex } from './pbr.js'

const pi = Math.PI,
  obsidian = 0x332832,
  iron = 0x534045,
  gold = 0xb17f4b,
  ash = 0x71605c

export function sanctuary(scene, obstacles) {
  const rand = random(442)
  const stonePbr = pbrSet('stone')
  const material = new T.MeshStandardMaterial({
    map: stonePbr.map,
    normalMap: stonePbr.normalMap,
    roughnessMap: stonePbr.roughnessMap,
    normalScale: new T.Vector2(1.05, 1.05),
    roughness: 0.78,
    metalness: 0.14,
    vertexColors: true,
    side: T.DoubleSide,
  })
  const glow = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  const b = new Builder(),
    fire = new Builder()
  const y = heightAt(...arena)
  const group = new T.Group()
  group.position.set(arena[0], y, arena[1])
  scene.add(group)
  // Twenty-four broken pylons, clear gaps in every direction. The visible
  // floor is flush with movement height, even at the centre of the arena.
  const lava = 0xff7129
  for (let i = 0; i < 24; i++) {
    const theta = ((i + 0.5) * pi) / 12
    const x = 42 * Math.sin(theta),
      z = -42 * Math.cos(theta)
    const h = i === 0 || i === 23 ? 18 : 6 + 11 * rand()
    obstacles.push([arena[0] + x, arena[1] + z, 2.2, h + 6])
    b.at(x, z, theta, () => {
      b.spin(obsidian, 8, [
        [-1, 2.75],
        [0.69, 2.6],
        [1.35, 2.1, iron],
        [1.72, 2.2, gold],
        [2, 1.77, iron],
        [h, 1.54],
        [h + 0.25, 2.24, ash],
        [h + 0.73, 2.31, iron],
        [h + 0.82, 2.3, gold],
        [h + 1.36, 2.02],
      ])
      if (i % 4 !== 1)
        b.spin(iron, 8, [
          [h + 1.34, 1.42],
          [h + 1.72, 1.18],
          [h + 6.03, 0],
        ])
      for (const s of [-1, 1]) {
        b.box(iron, s * 0.81, 2, 1.41, 0.4, h - 1.42, 0.51)
        b.face(obsidian, [s * 1.07, h - 2, 1.14], [s * 3, h + 3, 0.83], [s * 1.66, h - 0.17, 1.58])
      }
      if (i % 6 !== 5 && i % 6 !== 0)
        for (const side of [-1, 1]) {
          const end = (side === 1 && i % 6 === 4) || (side === -1 && i % 6 === 1) ? 1.9 : 5.54
          b.face(iron, [0, 3, -0.93], [end * side, 7, -0.93], [end * side, 8, -0.93], [0, 6, -0.93])
          b.face(obsidian, [0, 3, 0.32], [end * side, 7, 0.32], [end * side, 8, 0.32], [0, 6, 0.32])
          b.face(ash, [0, 6, 0.32], [end * side, 8, 0.32], [end * side, 8, -0.93], [0, 6, -0.93])
        }
    })
    fire.at(x, z, theta, () => {
      fire.panel(lava, 0, 2.01, 1.72, 0.079, h - 2.34)
      fire.disk(0xffbf4f, 0, 4.52, 1.73, 0.37, 0.77)
      for (const s of [-1, 1]) fire.face(lava, [0, 4.29, 1.71], [s * 0.73, 5.95, 1.71], [s * 0.52, 5.73, 1.71])
      fire.spin(lava, 8, [
        [1.54, 2.19],
        [1.71, 2.26],
      ])
    })
  }
  const point = (r, a, h = 0.06) => [r * Math.sin(a), h, r * Math.cos(a)]
  for (let i = 0; i < 144; i++) {
    const a = (pi * i) / 72,
      d = (pi * (i + 1)) / 72
    for (const r of [6.8, 14, 30, 31, 37.5]) {
      fire.face(r < 30 ? 0xce5426 : lava, point(r, a), point(r + 0.09, a), point(r + 0.09, d), point(r, d))
    }
    const n = i % 6 === 0
    fire.face(lava, point(29.83, a), point(n ? 25.68 : 28.84, (a + d) / 2), point(29.83, d))
    if (n) {
      let r = 41,
        t = a
      for (let j = 0; j < 12; j++) {
        const newT = t + rand() * 0.133 - 0.066,
          newR = r - rand() * 1.8
        fire.face(
          lava,
          point(r, t, 0.046),
          point(r + 0.22, t, 0.046),
          point(newR + 0.22, newT, 0.046),
          point(newR, newT, 0.046)
        )
        r = newR
        t = newT
      }
    }
  }
  group.add(b.mesh(material), fire.mesh(glow))

  // Volcanic basalt & molten assay-rune floor disc for the Eighth Furnace arena
  const floorTex = colorTex('furnace_floor', false)
  const floorMat = new T.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.72,
    metalness: 0.22,
    emissive: 0xff6e24,
    emissiveMap: floorTex,
    emissiveIntensity: 0.32,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const floorDisc = new T.Mesh(new T.CircleGeometry(41.5, 48), floorMat)
  floorDisc.rotation.x = -pi / 2
  floorDisc.position.y = 0.028
  floorDisc.receiveShadow = true
  group.add(floorDisc)

  const uClock = { value: 0 }
  const makeRisingMotes = (count, radiusMin, radiusSpan, height, speedBase, speedSpan, hex, ptSize, opacity) => {
    const pos = new Float32Array(count * 3)
    const speed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const t = rand() * 2 * pi,
        r = radiusMin + radiusSpan * rand()
      pos[i * 3] = Math.cos(t) * r
      pos[i * 3 + 1] = height * rand()
      pos[i * 3 + 2] = Math.sin(t) * r
      speed[i] = speedBase + (i % 5) * speedSpan
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(pos, 3))
    geo.setAttribute('aSpeed', new T.BufferAttribute(speed, 1))
    return new T.Points(
      geo,
      new T.ShaderMaterial({
        uniforms: { uClock, uColor: { value: new T.Color(hex) }, uHeight: { value: height }, uSize: { value: ptSize }, uOpacity: { value: opacity } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `attribute float aSpeed; uniform float uClock, uHeight, uSize; varying float vFade;
          void main(){
            vec3 p = position;
            p.y = mod(p.y + uClock * aSpeed, uHeight);
            float frac = p.y / uHeight;
            vFade = sin(frac * 3.14159);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(320.0 * uSize / max(0.4, -mv.z), 1.5, 18.0);
          }`,
        fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying float vFade;
          void main(){
            vec2 q = gl_PointCoord * 2.0 - 1.0;
            float d = dot(q, q);
            if (d >= 1.0) discard;
            float glow = pow(1.0 - d, 2.2);
            gl_FragColor = vec4(uColor * (0.7 + 0.6 * glow), glow * uOpacity * vFade);
          }`,
      })
    )
  }

  const sparks = makeRisingMotes(512, 16, 28, 12, 0.68, 0.24, 0xff9b54, 0.14, 0.86)
  group.add(sparks)

  const [sx, sz] = shrine
  const altar = new Builder()
  for (let i = 1; i < 8; i++) {
    if (i === 2 || i === 6) continue
    const a = (i * pi) / 4,
      x = 7 * Math.sin(a),
      z = 7 * Math.cos(a)
    obstacles.push([x + sx, z + sz, 1.1, 8])
    altar.at(x, z, -a, () => {
      const h = i === 4 ? 8 : 3.34 + rand() * 2
      altar.spin(0x95816e, 6, [
        [-0.4, 1.53],
        [0.58, 1.25],
        [0.69, 1.06, gold],
        [h, 0.61],
        [h + 0.17, 0.86, gold],
        [h + 1.6, 0],
      ])
      for (const sign of [-1, 1]) {
        const v = sign * 0.95
        const diamond = (scale, z, c) => {
          for (let j = 0; j < 4; j++) {
            const p = (t) => [Math.sin((t * pi) / 2) * 0.49 * scale, 2.18 + Math.cos((t * pi) / 2) * scale, z]
            altar.face(c, p(j), p(j + 1), [0, 2.18, z + sign * 0.25])
          }
        }
        altar.box(0x786040, 0, 1.13, sign * 0.77, 1.15, 2.17, 0.44)
        altar.box(gold, 0, 1.34, v, 0.82, 1.72, 0.23)
        diamond(1.11, sign * 1.13, gold)
        diamond(0.96, sign * 1.21, 0x377578)
        diamond(0.75, sign * 1.31, 0x75eddb)
      }
      altar.spin(gold, 6, [
        [0.85, 1.05],
        [0.96, 1.07],
        [1, 0.99],
      ])
      altar.spin(gold, 6, [
        [h - 0.81, 0.76],
        [h - 0.66, 0.85],
        [h - 0.62, 0.76],
      ])
      altar.spin(0x93f6ec, 6, [
        [h + 1.6, 0.24],
        [h + 1.97, 0],
      ])
    })
  }
  const monoliths = altar.mesh(material)
  monoliths.position.set(sx, heightAt(sx, sz), sz)
  scene.add(monoliths)

  // Gently rising turquoise salt-spark motes at the Alpine Salt Shrine (pure GPU)
  const shrineY = heightAt(sx, sz)
  const saltMotes = makeRisingMotes(64, 1.8, 7.5, 9.5, 0.42, 0.16, 0x7cfcf0, 0.24, 0.74)
  saltMotes.position.set(sx, shrineY + 0.5, sz)
  scene.add(saltMotes)

  return function update(time, _dt, nearShrine = false) {
    uClock.value = time
    sparks.rotation.y = time * 0.069
    floorMat.emissiveIntensity = 0.28 + 0.1 * Math.sin(time * 2.1)
    if (nearShrine) saltMotes.rotation.y = -time * 0.14
  }
}
