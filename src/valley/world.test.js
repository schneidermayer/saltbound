import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { places, skyRings, braziers } from '../tale.js'
import { villagers } from '../errands.js'
import { DOORWAYS } from '../interiors.js'
import { heightAt } from './geometry.js'
import { innsbruck } from './innsbruck.js'
import { navigation } from './navigation.js'
import { createProps } from './props.js'
import { sanctuary } from './sanctuary.js'
import { prepareRegion, arena, shrine, crossings } from './terrain.js'
import { trees } from './trees.js'

const json = (filename) => JSON.parse(readFileSync(new URL('../../public/data/' + filename, import.meta.url)))
const data = json('hall.json'),
  heights = json('heights.json'),
  scene = new Scene()
const props = createProps(data)
prepareRegion(data, heights)
innsbruck(data, heights)
const obstacles = trees(scene, data).concat(props.obstacles)
sanctuary(scene, obstacles)
const { blocked, roofAt } = navigation(data, heights, obstacles)
const seals = [
  [-718, 40],
  [-700, 30],
  [-698, 51],
]

test('All story stops can be reached from Hall on foot with room for a 0.6 m radius', () => {
  const [x0, x1, z0, z1] = [-1640, 260, -230, 350]
  const width = x1 - x0 + 1,
    size = width * (z1 - z0 + 1),
    id = (x, z) => (z - z0) * width + x - x0
  const queue = new Int32Array(size),
    seen = new Int8Array(size)
  const remaining = new Set()
  for (const [x, z] of [...Object.values(places).map((p) => p.slice(1)), ...seals]) {
    assert.equal(blocked(x, z, 0.6), false, 'Occupied destination ' + [x, z])
    remaining.add(id(Math.round(x), Math.round(z)))
  }
  queue[0] = id(0, 0)
  seen[queue[0]] = 1
  let n = 1
  for (let k = 0; k < n && remaining.size; k++) {
    const i = queue[k],
      u = (i % width) + x0,
      v = Math.floor(i / width) + z0
    remaining.delete(i)
    for (const j of [i - 1, i + 1, i + width, i - width]) {
      if (j < 0 || j >= size || seen[j]) continue
      const x = (j % width) + x0,
        z = Math.floor(j / width) + z0
      if (Math.abs(x - u) > 1) continue
      if (blocked(x, z, 0.6)) {
        seen[j] = -1
        continue
      }
      if (blocked((x + u) / 2, (z + v) / 2, 0.54)) continue
      seen[j] = 1
      queue[n++] = j
    }
  }
  assert.deepEqual(
    [...remaining].map((i) => [(i % width) + x0, Math.floor(i / width) + z0]),
    []
  )
})

test('All three seals can be burned from the central opening at minimum legal altitude', () => {
  const h = roofAt(...shrine) - heightAt(...shrine) + 5
  for (const [x, z] of seals) {
    assert.ok(roofAt(x, z) - heightAt(x, z) + 5 < 33)
    assert.ok(Math.hypot(x - shrine[0], z - shrine[1], h) < 33)
  }
})

test('The furnace floor is clear, level and safe to land on', () => {
  for (let x = -36; x <= 36; x++)
    for (let z = -36; z <= 36; z++) {
      if (x * x + z * z > 36 ** 2) continue
      const a = arena[0] + x,
        b = arena[1] + z
      assert.equal(blocked(a, b, 0.6), false)
      assert.ok(Math.abs(heightAt(a, b) - heightAt(...arena)) < 0.001)
    }
})

test('The timber bridges have walkable decks, rails and blocked water', () => {
  for (let x = -1615; x <= -1450; x++) assert.equal(blocked(x, 0, 0.6), false)
  for (const { x, z, yaw, half } of crossings) {
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw)
    for (let i = 1 - half; i < half; i++) assert.equal(blocked(x + i * dx, z + i * dz, 0.6), false)
    for (const j of [-20, -4.5, 4.5, 20]) assert.equal(blocked(x - j * dz, z + j * dx, 0.6), true)
  }
})

test('All sky rings clear the roof ceiling and all braziers, doorways and villagers are accessible', () => {
  for (const [i, [rx, rz, rAlt]] of skyRings.entries()) {
    const minAlt = Math.max(5, roofAt(rx, rz) - heightAt(rx, rz) + 5)
    assert.ok(rAlt >= minAlt + 2, `Sky ring ${i} altitude ${rAlt}m is below legal clearance ${minAlt.toFixed(1)}m`)
  }
  for (const br of braziers) assert.equal(blocked(br.x, br.z, 0.4), false, 'Blocked brazier ' + br.id)
  for (const dr of DOORWAYS) assert.equal(blocked(dr.x, dr.z, 0.4), false, 'Blocked doorway ' + dr.id)
  for (const v of villagers) assert.equal(blocked(v.x, v.z, 0.4), false, 'Blocked villager ' + v.name)
})
