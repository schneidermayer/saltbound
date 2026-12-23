import * as T from 'three'
import { Builder } from './landmarks.js'
import { heightAt, random } from './geometry.js'
import { crossings } from './terrain.js'
import { pbrSet } from './pbr.js'

const stone = 0xd4bda1,
  rose = 0xd69573,
  ochre = 0xc4804f,
  gold = 0xffce6a
const oak = 0x663827,
  ash = 0x544341,
  dark = 0x292a30,
  ivory = 0xf6e9ca
const patina = 0x689889,
  bronze = 0x9c5e22,
  slate = 0x47535d,
  iron = 0x372d2b
const both = [-1, 1],
  pi = Math.PI
const rand = random(134)

function windowBay(b, x, y, frame = stone) {
  b.box(frame, x, y - 0.14, 0.03, 1.66, 2.38, 0.13)
  b.box(dark, x, y, 0.058, 1.31, 2, 0.14)
  b.panel(slate, x - 0.44, y + 0.03, 0.141, 0.32, 1.93)
  b.panel(oak, x - 0.045, y, 0.157, 0.09, 2)
  b.panel(oak, x, y + 0.94, 0.157, 1.31, 0.1)
  b.box(ivory, x, y - 0.24, 0.15, 1.9, 0.18, 0.38)
  for (const s of both) {
    b.box(oak, x + s * 1.12, y - 0.04, 0.04, 0.62, 2.06, 0.08)
    for (const dy of [0.2, 1.66]) b.panel(iron, x + s * 1.12, y + dy, 0.11, 0.62, 0.045)
  }
}

function goldenRoof(b) {
  // Three open bays over a projecting double loggia. Each layer has an
  // independent silhouette, from the stone brackets to the gilded gutter.
  b.box(ivory, 0, -1, -12, 40, 20, 24)
  b.gable(-20, 20, -12, 24, 19, 27.7, ivory, 0xa45b45, oak, 32)
  for (const z of [0, -24])
    b.at(0, z, z === 0 ? 0 : pi, () => {
      b.box(stone, 0, -1, 0, 40, 5.6, 0.18)
      b.box(rose, 0, 4.6, 0, 40, 0.29, 0.46)
      b.box(stone, 0, 18.3, 0, 40, 0.51, 0.8)
      for (let i = -4; i <= 4; i++) {
        if (!z && Math.abs(i) < 2) continue
        const x = i * 4.29
        b.portal(x, 3.2, 3.88)
        for (let j = 0; j < 3; j++) windowBay(b, x, 6.12 + j * 4.38)
      }
    })
  for (const s of both)
    b.at(s * 20, -12, (-s * pi) / 2, () => {
      for (let i = -2; i <= 2; i++) {
        b.portal(i * 4.26, 3.13, 3.88)
        for (let j = 0; j < 3; j++) windowBay(b, i * 4.26, 6.12 + j * 4.38)
      }
    })
  b.portal(1.11, 2.42, 3.39)
  for (const s of both) {
    b.box(rose, s * 3.4, -0.23, 1.89, 0.48, 4.36, 0.48)
    b.box(stone, s * 3.4, 0, 1.89, 0.71, 0.67, 0.67)
    b.box(gold, s * 3.4, 3.45, 1.89, 0.62, 0.22, 0.62)
    b.face(rose, [s * 3.46, 2.77, 2.08], [s * 3.46, 3.95, 2.08], [s * 1.72, 3.95, 2.08])
  }
  b.box(rose, 0, 3.77, 1.09, 7.23, 5.77, 2.12)
  b.panel(0xb87150, 0, 5.31, 2.2, 6.91, 3.79)
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.16,
      h = Math.abs(i) < 2 ? 2.54 : 1.85
    b.panel(stone, x, 5.5, 2.24, 1.14, h + 0.31)
    b.panel(dark, x, 5.62, 2.26, 0.94, h)
    for (const dy of [0.56, 1.15, 1.72, 2.26]) if (dy < h) b.panel(rose, x, 5.62 + dy, 2.29, 0.94, 0.06)
    b.panel(rose, x, 5.62, 2.29, 0.07, h)
    b.disk(gold, x, 5.89 + h, 2.28, 0.19)
  }
  for (const y of [4.08, 9.7]) {
    b.box(rose, 0, y, 1.26, 7.46, 1.16, 2.46)
    for (let j = -3; j <= 3; j++) {
      b.panel(stone, j * 1.04, y + 0.07, 2.51, 0.94, 1)
      b.panel(ash, j * 1.04, y + 0.16, 2.54, 0.84, 0.83)
      for (const s of both)
        for (const t of both) b.disk(ochre, j * 1.04 + s * 0.183, y + 0.563 + t * 0.186, 2.58, 0.152)
      b.disk(gold, j * 1.04, y + 0.563, 2.6, 0.152)
    }
    for (const dy of [-0.09, 1.09]) b.box(ivory, 0, y + dy, 1.29, 7.59, 0.18, 2.68)
  }
  for (const x of [-3.48, -1.16, 1.16, 3.48]) {
    b.box(rose, x, 10.88, 2.26, 0.24, 2.83, 0.24)
    for (const dy of [10.98, 13.4]) b.box(gold, x, dy, 2.26, 0.46, 0.17, 0.46)
    b.box(rose, x, 13.56, 2.26, 0.61, 0.41, 0.61)
  }
  for (let i = -1; i <= 1; i++) {
    b.arch(oak, i * 2.32, 10.96, 0.29, 2.19, 2.54)
    b.arch(dark, i * 2.32, 11, 0.34, 1.92, 2.34)
    for (let j = 0; j < 9; j++)
      b.disk(gold, i * 2.32 + (j - 4) * 0.231, 13.76 + 0.18 * Math.cos((j * pi) / 2), 2.65, 0.11)
  }
  b.box(oak, 0, 13.74, 1.38, 7.62, 0.45, 2.68)
  b.box(bronze, 0, 14.18, 1.46, 8, 0.25, 3.02)
  const p = (u, v) => [u * (4 - 1.6 * v), 14.45 + 3.99 * v, 3.04 - 2.95 * v]
  for (let row = 0; row < 20; row++) {
    const n = 39 - row
    for (let col = 0; col < n; col++) {
      const a = (2 * col) / n - 1,
        c = (2 * (col + 1)) / n - 1,
        t = row / 20,
        f = t + 0.05
      const hue = new T.Color(gold).multiplyScalar(0.74 + 0.74 * rand())
      b.face(hue, p(a, t), p(c, t), p(c, f), p(a, f))
      b.face(0xffedb5, p(a, t), p(c, t), p(c, t + 0.004), p(a, t + 0.004))
    }
    if (row % 3 === 0)
      for (const s of both) {
        const [x, y, z] = p(s, row / 20)
        b.box(gold, x, y, z, 0.11, 0.42, 0.11)
        b.disk(bronze, x, y + 0.4, z, 0.116)
      }
  }
  for (const s of both) b.face(ochre, p(s, 0), p(s, 1), [4 * s, 14.42, 0.01])
  b.box(bronze, 0, 18.42, 0.13, 5.16, 0.19, 0.3)
}

function townTower(b) {
  b.box(0xb5a78f, 0, -1, 0, 9.6, 32, 9.6)
  for (const y of [1.01, 12.4, 22, 29.3, 30.76]) b.box(ash, 0, y, 0, 9.84, 0.32, 9.84)
  b.around(4, 6.79, () => {
    for (let i = 0; i < 3; i++) {
      b.panel(stone, 0, 4 + 6 * i, 0.04, 1.04, 2.04)
      b.panel(dark, 0, 4.17 + 6 * i, 0.06, 0.65, 1.7)
    }
    b.portal(0, 2.31, 3.45)
    b.panel(slate, 0, 22.58, 0.04, 6.31, 6.31)
    for (const s of both) for (const t of both) b.disk(gold, s * 2.47, 25.74 + t * 2.47, 0.07, 0.29)
    b.clock(25.71, 2.43)
    for (let i = -4; i <= 4; i++) b.box(ash, 1.05 * i, 29.57, 0.22, 0.41, 0.92, 0.72)
    b.box(iron, 0, 32, 0.16, 9.87, 0.1, 0.1)
    for (let i = -12; i <= 12; i++) b.box(iron, 0.4 * i, 31, 0.16, 0.054, 1.04, 0.054)
  })
  b.spin(stone, 8, [
    [31, 4.72],
    [33.6, 4.72],
    [34, 5.1, ash],
    [35, 5.21],
    [35.3, 4.97, iron],
    [40.7, 4.97],
    [41, 5.43, ash],
    [41.4, 5.44],
    [41.6, 4.84, iron],
  ])
  b.around(8, 4.97, (i) => {
    b.arch(dark, 0, 36, 0.05, 1.72, 3.9)
    b.box(ash, 0, 35.8, 0.05, 2, 0.24, 0.31)
    if (i % 2 === 0)
      b.at(0, 0.37, 0, () => {
        b.spin(stone, 8, [
          [36, 0.05],
          [37.7, 1.04],
          [40.97, 1.04],
          [41.3, 1.2, iron],
          [42.75, 0.09, patina],
        ])
        b.panel(dark, 0, 38.2, 1, 0.28, 1)
      })
  })
  b.spin(patina, 24, [
    [41.6, 4.71],
    [42.1, 5.56],
    [43.34, 5.99],
    [45.23, 5.84],
    [46.9, 4.93],
    [48.45, 3.12],
    [49, 2.13],
    [49.23, 2.33, iron],
    [51.67, 2.16, dark],
    [51.9, 2.41],
    [53, 1.96],
    [54.1, 0.19],
  ])
  b.around(8, 2.36, () => b.box(patina, 0, 49, 0.05, 0.22, 2.91, 0.37))
  b.spin(gold, 8, [
    [54, 0.14],
    [54.55, 0.49],
    [54.99, 0.23],
    [55.67, 0],
  ])
}

function bridge(b, half, rows) {
  for (let i = -rows; i < rows; i++) {
    const dx = half / rows
    b.box(i % 2 ? 0x714832 : 0x805038, dx * (i + 0.5), -0.2, 0, dx - 0.013, 0.251, 9.63)
  }
  for (const s of both) {
    b.box(oak, 0, -0.69, 4.57 * s, half * 2, 0.58, 0.48)
    b.box(ash, 0, 1.01, 4.57 * s, half * 2, 0.21, 0.23)
    b.box(oak, 0, 0.39, 4.57 * s, half * 2, 0.15, 0.17)
    for (let i = -10; i <= 10; i++) {
      const x = (i * half) / 10
      b.box(oak, x, -0.26, 4.57 * s, 0.36, 1.54, 0.36)
      b.box(bronze, x, 1.14, 4.57 * s, 0.48, 0.21, 0.48)
      if (i % 5 === 0)
        b.at(x, 4.57 * s, 0, () => {
          b.box(ash, 0, 1.23, 0, 0.18, 1.04, 0.18)
          b.box(gold, 0, 2.17, 0, 0.3, 0.5, 0.3)
          b.box(iron, 0, 2.66, 0, 0.44, 0.11, 0.44)
          b.spin(bronze, 4, [
            [2.7, 0.34],
            [3.02, 0.04],
          ])
        })
    }
  }
}

export function innsbruck(data, heights) {
  const group = new T.Group()
  const stonePbr = pbrSet('stone')
  const material = new T.MeshStandardMaterial({
    map: stonePbr.map,
    normalMap: stonePbr.normalMap,
    roughnessMap: stonePbr.roughnessMap,
    normalScale: new T.Vector2(0.95, 0.95),
    roughness: 0.85,
    metalness: 0.08,
    vertexColors: true,
    side: T.DoubleSide,
  })
  const skipIds = new Set()
  function site(name, x, z, rotation, draw, parent = group) {
    const b = new Builder()
    b.at(x, z, rotation, () => draw(b))
    const mesh = b.mesh(material)
    mesh.position.y = heightAt(x, z)
    mesh.name = name
    parent.add(mesh)
  }
  function block(id, x, z, w, d, h) {
    data.buildings.push({
      id,
      tags: { building: 'yes' },
      holes: [],
      outer: [
        [x, z],
        [x + w, z],
        [x + w, z + d],
        [x, z + d],
      ],
    })
    heights[id] = [h, h]
    skipIds.add(id)
  }
  site('Goldenes Dachl', -1450, -18, 0, goldenRoof)
  block('Goldenes Dachl', -1470, -42, 40, 24, 28)
  block('Oriel', -1453.8, -18, 7.6, 2.62, 18)
  site('Stadtturm', -1430, 15, 0, townTower)
  block('Stadtturm', -1434.8, 10.2, 9.6, 9.6, 56)
  const bridges = new T.Group()
  for (const { name, x, z, yaw, half } of crossings) site(name, x, z, yaw, (b) => bridge(b, half, half * 3), bridges)
  return { group, skipIds, bridges }
}
