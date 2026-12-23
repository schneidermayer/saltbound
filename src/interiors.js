import * as T from 'three'
import { pbrSet, colorTex } from './valley/pbr.js'
import { createTownsfolk } from './models.js'

export const DOORWAYS = [
  { id: 'church', name: 'St. Nikolaus', district: 'Hall   /   St. Nikolaus', x: -21.9, z: -1.9, yaw: 0 },
  { id: 'shop', name: 'Elsbeth’s Shop', district: 'Hall   /   Elsbeth’s Shop', x: -13.7, z: 9.5, yaw: Math.PI },
  { id: 'mint', name: 'Burg Hasegg Mint', district: 'Hall   /   Burg Hasegg Mint', x: -20.5, z: 265, yaw: 0 },
  { id: 'smithy', name: 'Jörg’s Workshop', district: 'Innsbruck   /   Jörg’s Workshop', x: -1436, z: 6, yaw: 0 },
]

function makeMaterials() {
  const stone = pbrSet('stone')
  const timber = pbrSet('timber')
  const plaster = pbrSet('plaster')
  const gold = pbrSet('gold_roof')
  const rug = pbrSet('rug', false)
  const n1 = new T.Vector2(0.9, 0.9)
  return {
    stone: new T.MeshStandardMaterial({
      map: stone.map,
      normalMap: stone.normalMap,
      roughnessMap: stone.roughnessMap,
      normalScale: n1,
      roughness: 0.86,
      metalness: 0.06,
    }),
    timber: new T.MeshStandardMaterial({
      map: timber.map,
      normalMap: timber.normalMap,
      roughnessMap: timber.roughnessMap,
      normalScale: n1,
      roughness: 0.74,
    }),
    plaster: new T.MeshStandardMaterial({
      map: plaster.map,
      normalMap: plaster.normalMap,
      roughnessMap: plaster.roughnessMap,
      normalScale: new T.Vector2(0.75, 0.75),
      roughness: 0.88,
    }),
    gold: new T.MeshStandardMaterial({
      map: gold.map,
      normalMap: gold.normalMap,
      roughnessMap: gold.roughnessMap,
      metalness: 0.86,
      roughness: 0.25,
    }),
    rug: new T.MeshStandardMaterial({
      map: rug.map,
      normalMap: rug.normalMap,
      roughnessMap: rug.roughnessMap,
      roughness: 0.92,
    }),
    runner: (() => {
      const rp = pbrSet('rug', true)
      return new T.MeshStandardMaterial({
        map: rp.map,
        normalMap: rp.normalMap,
        roughnessMap: rp.roughnessMap,
        roughness: 0.92,
      })
    })(),
    iron: new T.MeshStandardMaterial({ color: 0x545d66, metalness: 0.78, roughness: 0.38 }),
    silver: new T.MeshStandardMaterial({ color: 0xdce7ec, metalness: 0.92, roughness: 0.18 }),
    copper: new T.MeshStandardMaterial({ color: 0xc87442, metalness: 0.84, roughness: 0.26 }),
    oak: new T.MeshStandardMaterial({
      map: timber.map,
      normalMap: timber.normalMap,
      roughnessMap: timber.roughnessMap,
      normalScale: n1,
      color: 0xa67c58,
      roughness: 0.76,
    }),
    wax: new T.MeshStandardMaterial({ color: 0xf4e3be, roughness: 0.7 }),
    flame: new T.MeshBasicMaterial({ color: 0xffe49c }),
    ember: new T.MeshBasicMaterial({ color: 0xff8a30 }),
    molten: new T.MeshBasicMaterial({ color: 0xfff0b8 }),
  }
}

function buildRoom(envMap, { id, name, district, w, d, h, floorMat, wallMat, ceilingMat, fogColor, exit }) {
  const scene = new T.Scene()
  scene.name = name
  scene.background = new T.Color(fogColor)
  scene.fog = new T.FogExp2(fogColor, 0.024)
  if (envMap) {
    scene.environment = envMap
    scene.environmentIntensity = 0.42
  }
  const solids = []
  const anims = []
  const flickers = []
  const npcs = []
  const chestGems = []
  const sharedFlameGeo = new T.OctahedronGeometry(0.045)
  const sharedGemGeo = new T.OctahedronGeometry(0.14)

  const add = (mesh, x, y, z, shadow = false) => {
    mesh.position.set(x, y, z)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  // Scale box UVs proportionally to world metres so stone/timber/runner textures never stretch.
  const uvBox = (sx, sy, sz, tile = 2.8) => {
    const g = new T.BoxGeometry(sx, sy, sz)
    if (tile > 0) {
      const uv = g.attributes.uv
      const faces = [
        [sz, sy], [sz, sy],
        [sx, sz], [sx, sz],
        [sx, sy], [sx, sy],
      ]
      for (let f = 0; f < 6; f++) {
        const [fu, fv] = faces[f]
        for (let k = 0; k < 4; k++) {
          const idx = f * 4 + k
          uv.setXY(idx, (uv.getX(idx) * fu) / tile, (uv.getY(idx) * fv) / tile)
        }
      }
    }
    return g
  }
  const box = (mat, x, y, z, sx, sy, sz, solid = false, tile = 2.8) => {
    const m = add(new T.Mesh(uvBox(sx, sy, sz, tile), mat), x, y, z)
    if (solid) solids.push([x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2])
    return m
  }
  const cyl = (mat, x, y, z, r1, r2, sy, seg = 10) =>
    add(new T.Mesh(new T.CylinderGeometry(r1, r2, sy, seg), mat), x, y, z)
  const anvil = (mats, x, z, rotY = 0) => {
    const g = new T.Group()
    g.position.set(x, 0, z)
    g.rotation.y = rotY
    const part = (mat, px, py, pz, sx, sy, sz) => {
      const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat)
      m.position.set(px, py, pz)
      g.add(m)
    }
    part(mats.oak, 0, 0.28, 0, 0.72, 0.56, 0.54) // heavy oak stump
    part(mats.iron, 0, 0.62, 0, 0.62, 0.12, 0.42) // foot
    part(mats.iron, 0, 0.78, 0, 0.34, 0.24, 0.24) // waist
    part(mats.iron, 0, 0.98, 0, 0.84, 0.18, 0.32) // face
    const horn = new T.Mesh(new T.ConeGeometry(0.11, 0.38, 8), mats.iron)
    horn.rotation.z = -Math.PI / 2
    horn.position.set(0.58, 0.99, 0)
    g.add(horn)
    // Resting forging hammer on top
    part(mats.oak, -0.18, 1.1, 0.02, 0.36, 0.04, 0.04)
    part(mats.silver, 0.04, 1.11, 0.02, 0.12, 0.1, 0.16)
    scene.add(g)
    solids.push([x - 0.5, x + 0.5, z - 0.42, z + 0.42])
    return g
  }

  // Floor, ceiling, and 4 walls
  box(floorMat, 0, -0.15, 0, w + 0.6, 0.3, d + 0.6, false, 3.0)
  box(ceilingMat || wallMat, 0, h + 0.15, 0, w + 0.6, 0.3, d + 0.6, false, 3.0)
  box(wallMat, 0, h / 2, -d / 2 - 0.15, w + 0.6, h, 0.3, false, 3.2)
  box(wallMat, 0, h / 2, d / 2 + 0.15, w + 0.6, h, 0.3, false, 3.2)
  box(wallMat, -w / 2 - 0.15, h / 2, 0, 0.3, h, d + 0.6, false, 3.2)
  box(wallMat, w / 2 + 0.15, h / 2, 0, 0.3, h, d + 0.6, false, 3.2)

  // Arched exit doorway on +Z wall
  const doorMat = new T.MeshStandardMaterial({ color: 0x452a1b, roughness: 0.85 })
  const brass = new T.MeshStandardMaterial({ color: 0xdfa74e, metalness: 0.85, roughness: 0.25 })
  box(doorMat, 0, 1.45, d / 2 - 0.06, 1.9, 2.9, 0.16, false, 0)
  box(brass, 0.6, 1.25, d / 2 - 0.16, 0.12, 0.12, 0.12, false, 0)
  const exitGlow = new T.PointLight(0xffcf82, 3.2, 5.5, 1.6)
  exitGlow.position.set(0, 2.6, d / 2 - 0.7)
  scene.add(exitGlow)

  const hemi = new T.HemisphereLight(0xf6dec4, 0x3b2c2a, 0.44)
  scene.add(hemi)

  function light(x, y, z, color, intensity, dist, flick = false) {
    const l = new T.PointLight(color, intensity, dist, 1.6)
    l.position.set(x, y, z)
    scene.add(l)
    if (flick) flickers.push({ l, base: intensity, seed: x * 3.1 + z * 2.7 })
    return l
  }
  function candle(mats, x, y, z, ch = 0.26) {
    cyl(mats.gold, x, y + 0.015, z, 0.07, 0.06, 0.03, 8)
    cyl(mats.wax, x, y + ch / 2, z, 0.04, 0.046, ch, 8)
    const fl = add(new T.Mesh(sharedFlameGeo, mats.flame), x, y + ch + 0.06, z, false)
    fl.scale.y = 1.8
  }
  function chest(mats, x, z, key) {
    box(mats.oak, x, 0.3, z, 1.0, 0.52, 0.58, true, 1.4)
    box(mats.gold, x, 0.38, z + 0.3, 0.14, 0.18, 0.04, false, 0)
    const gem = add(new T.Mesh(sharedGemGeo, mats.flame), x, 1.08, z, false)
    gem.scale.y = 1.6
    chestGems.push({ gem, key })
    anims.push((t) => {
      if (!gem.visible) return
      gem.rotation.y = t * 1.8
      gem.position.y = 1.08 + Math.sin(t * 2.8) * 0.08
    })
    return gem
  }

  const blocked = (x, z, r = 0.4) => {
    if (Math.abs(x) > w / 2 - 0.35 - r || Math.abs(z) > d / 2 - 0.35 - r) return true
    for (const [x0, x1, z0, z1] of solids) {
      if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return true
    }
    return false
  }

  // Spawn past the exit prompt zone so "Step outside" doesn't show on entry.
  const spawn = [0, d / 2 - Math.min(3.8, d * 0.36)]
  const mentor = [-1.7, d / 2 - Math.min(4.2, d * 0.4)]

  const texLoader = new T.TextureLoader()
  const baseUrl = () => (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/')
  function painting(mats, relPath, x, y, z, pw, ph, rotY = 0) {
    const g = new T.Group()
    g.position.set(x, y, z)
    g.rotation.y = rotY
    const fw = 0.14
    const frameMat = mats.gold
    const addBar = (bx, by, bw, bh) => {
      const m = new T.Mesh(new T.BoxGeometry(bw, bh, 0.12), frameMat)
      m.position.set(bx, by, 0.04)
      g.add(m)
    }
    addBar(0, ph / 2 + fw / 2, pw + fw * 2, fw)
    addBar(0, -ph / 2 - fw / 2, pw + fw * 2, fw)
    addBar(-pw / 2 - fw / 2, 0, fw, ph)
    addBar(pw / 2 + fw / 2, 0, fw, ph)
    const map = typeof document !== 'undefined' ? texLoader.load(baseUrl() + relPath) : null
    if (map) {
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
    }
    const canvasMesh = new T.Mesh(
      new T.PlaneGeometry(pw, ph),
      new T.MeshStandardMaterial({ map, roughness: 0.58, metalness: 0.04, emissive: 0x1a120a, emissiveIntensity: 0.18 })
    )
    canvasMesh.position.z = 0.06
    g.add(canvasMesh)
    scene.add(g)
    // Gentle museum picture light positioned above so oil colors never clip to white.
    const pl = new T.PointLight(0xffcf88, 2.2, 5.2, 1.8)
    pl.position.set(x + Math.sin(rotY) * 1.45, y + ph * 0.62, z + Math.cos(rotY) * 1.45)
    scene.add(pl)
    return g
  }

  return {
    id,
    name,
    district,
    scene,
    ceiling: h - 0.5,
    spots: { spawn, mentor, exit: [0, d / 2 - 0.72] },
    interactables: [{ id: 'exitInterior', label: 'Step outside', x: 0, z: d / 2 - 0.72, range: 1.9 }],
    exit,
    blocked,
    heightAt: () => 0,
    box,
    cyl,
    add,
    anvil,
    light,
    candle,
    chest,
    painting,
    anims,
    npcs,
    update(t, dt = 0.016, doneKeys = null) {
      for (const f of flickers) {
        f.l.intensity = f.base + Math.sin(t * 9.5 + f.seed) * f.base * 0.09 + Math.cos(t * 5.2 + f.seed) * f.base * 0.06
      }
      if (doneKeys) {
        for (const cg of chestGems) cg.gem.visible = !doneKeys.includes(cg.key)
      }
      for (const fn of anims) fn(t)
      for (const npc of npcs) npc.update(dt, 0)
    },
  }
}

export function makeInteriors(envMap) {
  const mats = makeMaterials()
  const out = {}

  // 1. St. Nikolaus Parish Church (Gothic vaulted nave)
  {
    const door = DOORWAYS[0]
    const r = buildRoom(envMap, {
      id: 'church',
      name: door.name,
      district: door.district,
      w: 13.5,
      d: 21,
      h: 8.6,
      floorMat: mats.stone,
      wallMat: mats.stone,
      ceilingMat: mats.timber,
      fogColor: 0x1a1822,
      exit: { x: door.x, z: door.z, yaw: door.yaw },
    })
    // Keep Veit centered in the church aisle so he never clips into the left pew.
    r.spots.mentor = [-1.05, 21 / 2 - 4.2]
    // Carpet runner down center aisle with tiled repeat UVs
    r.box(mats.runner, 0, 0.02, 0.4, 2.5, 0.03, 15.5, false, 2.5)
    // Vaulted stone pillars, timber tie-beams, and sculpted oak pews
    for (let i = -2; i <= 2; i++) {
      const z = i * 3.4 - 0.5
      r.box(mats.timber, 0, 7.6, z, 13.0, 0.34, 0.32, false, 3.0)
      for (const s of [-1, 1]) {
        r.cyl(mats.stone, s * 4.5, 4.3, z, 0.42, 0.48, 8.6, 10)
        // Proper multi-part pew: seat bench, angled backrest, and carved end cheeks
        r.box(mats.oak, s * 2.8, 0.44, z - 0.08, 2.65, 0.09, 0.48, true, 1.6)
        r.box(mats.oak, s * 2.8, 0.76, z + 0.16, 2.65, 0.58, 0.08, false, 1.6)
        r.box(mats.oak, s * 1.48, 0.5, z, 0.12, 0.96, 0.58, false, 1.6)
        r.box(mats.oak, s * 4.12, 0.5, z, 0.12, 0.96, 0.58, false, 1.6)
        // Tall stained-glass lancet windows + diagonal volumetric sunbeams
        const glassMat = new T.MeshBasicMaterial({
          map: colorTex('stained_glass', false),
          color: i % 2 === 0 ? 0xffe4b8 : 0xbceef4,
        })
        r.add(new T.Mesh(new T.PlaneGeometry(1.35, 4.4), glassMat), s * 6.62, 4.8, z, false).rotation.y =
          s > 0 ? -Math.PI / 2 : Math.PI / 2
        if (i % 2 === 0) {
          const beamMat = new T.MeshBasicMaterial({
            color: i === 0 ? 0xffd58a : 0x8de8f0,
            transparent: true,
            opacity: 0.075,
            depthWrite: false,
            blending: T.AdditiveBlending,
            side: T.DoubleSide,
          })
          const beam = r.add(new T.Mesh(new T.PlaneGeometry(2.4, 7.6), beamMat), s * 4.4, 3.1, z, false)
          beam.rotation.set(0, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? -0.48 : 0.48)
        }
      }
    }
    // High Altar + Eighth Bell Shrine at -Z
    r.box(mats.stone, 0, 0.25, -8.2, 6.2, 0.5, 3.2, true, 2.4)
    r.box(mats.gold, 0, 0.98, -8.4, 2.8, 1.0, 1.1, false, 1.5)
    r.cyl(mats.gold, 0, 2.2, -8.4, 0.34, 0.55, 0.85, 14) // The Eighth Bell sculpture
    for (let k = -3; k <= 3; k++) r.candle(mats, k * 0.45, 1.48, -7.85, 0.32)
    r.light(0, 3.2, -6.9, 0xffbe5e, 16, 15, true)
    r.light(0, 5.2, 0.5, 0xffcc88, 11, 16, true)
    r.light(0, 4.2, 6.5, 0x8cbce8, 8, 14, false)
    r.chest(mats, 4.6, -7.4, 'church_chest')
    r.painting(mats, 'art/paintings/angels.webp', -6.58, 3.1, -6.2, 2.2, 2.9, Math.PI / 2)
    r.interactables.push(
      { id: 'shrine', label: 'Ring the Eighth Bell shrine (Restore HP & Focus)', x: 0, z: -6.1 },
      {
        id: 'interiorLore',
        label: 'Inspect “The Choir of the Eight Bells” (after Bouguereau)',
        x: -5.2,
        z: -6.2,
        key: 'church_angels',
        text: 'After Bouguereau’s Song of the Angels: golden-robed musicians keep vigil over a child—hung in St. Nikolaus for the seven lost miners and the eighth voice.',
      },
      { id: 'interiorChest', label: 'Open reliquary chest', x: 4.6, z: -7.4, key: 'church_chest', gold: 18, herbs: 1 }
    )
    out.church = r
  }

  // 2. Elsbeth's Candle & Armory Shop
  {
    const door = DOORWAYS[1]
    const r = buildRoom(envMap, {
      id: 'shop',
      name: door.name,
      district: door.district,
      w: 10.5,
      d: 9.5,
      h: 4.4,
      floorMat: mats.timber,
      wallMat: mats.plaster,
      ceilingMat: mats.timber,
      fogColor: 0x221b18,
      exit: { x: door.x, z: door.z, yaw: door.yaw },
    })
    r.box(mats.rug, 0, 0.02, 0.5, 5.2, 0.03, 4.4, false, 0)
    // Shop counter with lip trim + Elsbeth behind counter
    r.box(mats.oak, 0, 0.5, -2.2, 4.8, 1.0, 0.82, true, 1.8)
    r.box(mats.timber, 0, 1.03, -2.2, 4.96, 0.08, 0.96, false, 1.8)
    for (let k = -2; k <= 2; k++) r.candle(mats, k * 0.75, 1.07, -2.05, 0.28)
    const elsbeth = createTownsfolk(1, 'elsbeth')
    if (elsbeth) {
      elsbeth.group.position.set(0.85, 0, -3.05)
      elsbeth.group.rotation.y = Math.PI
      r.scene.add(elsbeth.group)
      r.npcs.push(elsbeth)
    }
    // Apothecary bench on right, shelves on left
    r.box(mats.oak, 3.8, 0.5, -0.5, 1.2, 1.0, 3.2, true, 1.8)
    for (let k = -1; k <= 1; k++) {
      r.cyl(mats.copper, 3.8, 1.18, -0.5 + k * 0.7, 0.08, 0.14, 0.34, 8)
      r.candle(mats, 3.6, 1.02, -0.2 + k * 0.7, 0.22)
    }
    r.box(mats.oak, -4.4, 1.3, -0.5, 0.8, 2.6, 4.6, true, 1.8)
    r.light(0, 2.9, -1.2, 0xffbe68, 13, 12, true)
    r.light(3.0, 2.4, 0.2, 0xffa852, 8, 9, true)
    r.chest(mats, -3.3, -3.2, 'shop_chest')
    r.painting(mats, 'art/paintings/mourning.webp', 0, 2.55, -4.62, 2.4, 1.8, 0)
    r.interactables.push(
      { id: 'interiorMerchant', label: 'Trade with Elsbeth', x: 0, z: -1.1 },
      { id: 'interiorBrew', label: 'Brew healing draughts (1 sage → 2 draughts)', x: 2.8, z: -0.5 },
      {
        id: 'interiorLore',
        label: 'Inspect “The First Mourning of Hall” (after Bouguereau)',
        x: -1.8,
        z: -3.2,
        key: 'shop_mourning',
        text: 'After Bouguereau’s First Mourning: a Tyrolean widow kneels beside a winter hearth as seven silver talers gleam on oak—Elsbeth’s remembrance of the flooded mine.',
      },
      { id: 'interiorChest', label: 'Open chandler’s coffer', x: -3.3, z: -3.2, key: 'shop_chest', gold: 12 }
    )
    out.shop = r
  }

  // 3. Burg Hasegg Mint Hall
  {
    const door = DOORWAYS[2]
    const r = buildRoom(envMap, {
      id: 'mint',
      name: door.name,
      district: door.district,
      w: 14,
      d: 14,
      h: 6.2,
      floorMat: mats.stone,
      wallMat: mats.stone,
      ceilingMat: mats.stone,
      fogColor: 0x1d1616,
      exit: { x: door.x, z: door.z, yaw: door.yaw },
    })
    // Smelting furnace with iron hearth grate & glowing molten silver crucible at -Z
    r.box(mats.stone, 0, 1.8, -5.8, 4.2, 3.6, 1.8, true, 2.4)
    r.box(mats.iron, 0, 1.48, -4.84, 2.5, 0.14, 0.26, false, 0)
    r.box(mats.ember, 0, 0.72, -4.88, 2.0, 0.96, 0.16, false, 0)
    r.cyl(mats.iron, 0, 0.42, -3.85, 0.7, 0.58, 0.72, 14)
    r.cyl(mats.molten, 0, 0.74, -3.85, 0.58, 0.56, 0.12, 14)
    // Assayer's benches with stacked silver ingots
    for (const s of [-1, 1]) {
      r.box(mats.oak, s * 4.4, 0.5, -1.2, 1.4, 1.0, 4.6, true, 1.8)
      for (let k = -1; k <= 1; k++) {
        r.box(mats.silver, s * 4.3, 1.08, -1.2 + k * 0.9, 0.42, 0.16, 0.22, false, 0)
        r.box(mats.silver, s * 4.5, 1.24, -1.2 + k * 0.9, 0.36, 0.14, 0.18, false, 0)
      }
      r.cyl(mats.stone, s * 4.8, 3.1, 3.2, 0.45, 0.52, 6.2, 8)
    }
    // Royal Coin Press horned anvil
    r.anvil(mats, -2.4, -2.6, 0.35)
    r.light(0, 2.4, -3.4, 0xff8836, 16, 15, true)
    r.light(0, 4.4, 1.5, 0xffcc88, 10, 15, true)
    r.chest(mats, 4.4, -4.8, 'mint_chest')
    r.painting(mats, 'art/paintings/dante_virgil.webp', -6.86, 3.15, 0.2, 2.4, 3.2, Math.PI / 2)
    r.painting(mats, 'art/paintings/orestes.webp', 6.86, 3.15, 0.2, 3.0, 2.25, -Math.PI / 2)
    r.interactables.push(
      { id: 'interiorForge', label: 'Sharpen weapons at the Mint Forge (15 silver)', x: -2.4, z: -1.6 },
      {
        id: 'interiorLore',
        label: 'Inspect “The Eighth Circle” & Law of the Assayer’s Bite',
        x: -3.2,
        z: 0.2,
        key: 'mint_dante',
        text: 'Canto XXX, Eighth Circle of Forgers: after Bouguereau’s Dante and Virgil in Hell. By Hall’s Law of the Assayer’s Bite, no sword or dragon fire can break a collar struck from Mara’s tooth-marked die—only her living teeth biting through the seam at his throat can banish the curse and free the eight voices.',
      },
      {
        id: 'interiorLore',
        label: 'Inspect “The Furies of the Salt Gallery” (after Bouguereau’s Orestes)',
        x: 3.2,
        z: 0.2,
        key: 'mint_orestes',
        text: 'After Bouguereau’s Remorse of Orestes: seven pale miners’ shades pursue a false heir through Hasegg’s vaulted mint.',
      },
      { id: 'interiorChest', label: 'Open mint strongbox', x: 4.4, z: -4.8, key: 'mint_chest', gold: 25 }
    )
    out.mint = r
  }

  // 4. Jörg's Coppersmith Workshop (Innsbruck)
  {
    const door = DOORWAYS[3]
    const r = buildRoom(envMap, {
      id: 'smithy',
      name: door.name,
      district: door.district,
      w: 11,
      d: 10,
      h: 4.8,
      floorMat: mats.stone,
      wallMat: mats.stone,
      ceilingMat: mats.timber,
      fogColor: 0x1e1614,
      exit: { x: door.x, z: door.z, yaw: door.yaw },
    })
    // Blazing brick copper forge with iron hood & horned blacksmith anvil
    r.box(mats.stone, -3.4, 1.2, -3.8, 2.8, 2.4, 1.6, true, 2.2)
    r.box(mats.iron, -3.4, 1.4, -2.92, 1.7, 0.14, 0.24, false, 0)
    r.box(mats.ember, -3.4, 0.85, -2.96, 1.35, 0.62, 0.16, false, 0)
    r.anvil(mats, -1.4, -2.0, -0.3)
    const jorg = createTownsfolk(2, 'jorg')
    if (jorg) {
      jorg.group.position.set(1.4, 0, -2.6)
      jorg.group.rotation.y = Math.PI
      r.scene.add(jorg.group)
      r.npcs.push(jorg)
    }
    // Copper lantern workbench on right
    r.box(mats.oak, 3.6, 0.5, -1.2, 1.3, 1.0, 3.8, true, 1.8)
    for (let k = -1; k <= 1; k++) {
      r.cyl(mats.copper, 3.6, 1.2, -1.2 + k * 0.95, 0.16, 0.2, 0.36, 10)
      r.add(new T.Mesh(new T.OctahedronGeometry(0.11), mats.flame), 3.6, 1.22, -1.2 + k * 0.95, false)
    }
    // Hanging ceiling copper lanterns
    for (const [lx, lz] of [
      [-1.5, 0.5],
      [1.8, 0.5],
      [0, -2.2],
    ]) {
      r.cyl(mats.copper, lx, 3.3, lz, 0.18, 0.24, 0.4, 10)
      r.add(new T.Mesh(new T.OctahedronGeometry(0.12), mats.flame), lx, 3.2, lz, false)
    }
    r.light(-2.8, 2.1, -2.2, 0xff8232, 14, 12, true)
    r.light(2.6, 2.6, -1.0, 0xffc472, 10, 12, true)
    r.chest(mats, 3.5, 2.4, 'smithy_chest')
    r.interactables.push(
      { id: 'interiorForge', label: 'Hone weapons at Jörg’s Anvil (15 silver)', x: -1.4, z: -1.1 },
      {
        id: 'interiorLore',
        label: 'Inspect Jörg’s copper river lanterns',
        x: 2.5,
        z: -1.2,
        key: 'smithy_lore',
        text: 'Seven hammered-copper lantern bowls line the bench—light enough to float if Veit inscribes them.',
      },
      { id: 'interiorChest', label: 'Open smithy chest', x: 3.5, z: 2.4, key: 'smithy_chest', gold: 18, potions: 1 }
    )
    out.smithy = r
  }

  return out
}
