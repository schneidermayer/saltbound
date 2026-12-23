import * as T from 'three'
import { random, inside, heightAt } from './geometry.js'
import { plant } from './foliage.js'

export function trees(scene, data, clock = { value: 0 }) {
  const rand = random(378),
    trunks = [],
    leaves = [],
    spruces = []
  const colors = [0x47612e, 0x829039, 0x678438, 0x385d35, 0x607435, 0x99a23b, 0x727323, 0xb99332, 0xc27622]
  const obstacles = []
  const river = data.areas.find((a) => a.tags.name === 'Inn').outer
  function add(x, z, h, conifer = false, far = false) {
    if ((z > 270 || x < -1530) && inside(x, z, river)) return
    if (
      x < -520 &&
      (Math.hypot(x + 1000, z + 140) < 65 || Math.hypot(x + 705, z - 40) < 36 || Math.hypot(x + 660, z + 192) < 26)
    )
      return
    const y = heightAt(x, z)
    const col = new T.Color(colors[Math.floor(rand() ** 1.25 * colors.length)])
    const r = h * 0.024
    trunks.push([x, y - 0.35, z, r, h * 0.76, r, new T.Color(0x5c4232)])
    if (!far) obstacles.push([x, z, r, h])
    if (conifer) {
      spruces.push([x, y, z, h * 0.52, h, h * 0.52, new T.Color(0x9ca589).multiplyScalar(0.73 + rand() * 0.6)])
    } else {
      const w = h * (rand() < 0.15 ? 0.51 : 0.83)
      leaves.push([x, y, z, w, h, w, col.multiplyScalar(far ? 0.9 : 1.55)])
    }
  }
  for (const p of data.pois) if (p.tags.natural === 'tree') add(...p.point, 6 + rand() * 7)
  // At world creation thousands of tree candidates need to avoid streets.
  // Limit each placement query to plots and roads within a 32 m bin.
  const bins = new Map()
  function register(x0, z0, x1, z1, test) {
    for (let i = Math.floor(x0 / 32); i <= Math.floor(x1 / 32); i++)
      for (let j = Math.floor(z0 / 32); j <= Math.floor(z1 / 32); j++) {
        const key = i + 128 * j
        if (!bins.has(key)) bins.set(key, [])
        bins.get(key).push(test)
      }
  }
  for (const { outer } of data.buildings) {
    const xs = outer.map((p) => p[0]),
      zs = outer.map((p) => p[1])
    register(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (x, z) => inside(x, z, outer))
  }
  for (const { points } of data.streets)
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [u, v] = points[i]
      const dx = u - a,
        dz = v - b,
        denom = dx * dx + dz * dz || 1
      register(Math.min(a, u) - 4, Math.min(b, v) - 4, Math.max(a, u) + 4, Math.max(b, v) + 4, (x, z) => {
        const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / denom))
        return (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 < 12
      })
    }
  const open = (x, z) => !bins.get(Math.floor(x / 32) + 128 * Math.floor(z / 32))?.some((test) => test(x, z))
  for (const area of data.areas) {
    const t = area.tags
    if (t.leisure !== 'park' && t.leisure !== 'garden' && t.natural !== 'wood' && t.landuse !== 'forest') continue
    const xs = area.outer.map((p) => p[0]),
      zs = area.outer.map((p) => p[1])
    for (let i = Math.min(...xs); i < Math.max(...xs); i += 7)
      for (let j = Math.min(...zs); j < Math.max(...zs); j += 7) {
        const x = i + 6 * rand(),
          z = j + 6 * rand()
        if (rand() < 0.43 && inside(x, z, area.outer) && open(x, z)) add(x, z, 7 + rand() * 9, rand() < 0.36)
      }
  }
  for (let i = 0; i < 1950; i++) {
    const x = rand() * 1090 - 545,
      z = rand() * 780 - 347
    if (Math.hypot(x / 237, z / 171) < 1 || z > 391) continue
    if (open(x, z)) add(x, z, 6 + rand() * 10, rand() < 0.32)
  }
  for (let i = 0; i < 9700; i++) {
    const x = -550 - rand() * 1430,
      z = -540 + 1250 * rand()
    if (x < -1280 && x > -1654 && z > -151 && z < 162) continue
    if (z > 270 && z < 378 && x > -993 && x < -911) continue
    if (Math.sin(x * 0.027 + Math.sin(z * 0.019)) + Math.sin(z * 0.033 + x * 0.015) < -0.51 && rand() < 0.89) continue
    if (!open(x, z)) continue
    if (x < -1850 || z < -408 || z > 660) add(x, z, 10 + rand() * 12, true, true)
    else add(x, z, 5 + rand() * 11, rand() < 0.87)
  }
  for (let i = 0; i < 3200; i++) {
    const a = rand() * Math.PI * 2,
      r = 1 + rand() * 0.74
    const x = Math.cos(a) * 580 * r,
      z = Math.sin(a) * 500 * r + 122
    if (x < -538 || (z > 450 && z < 640)) continue
    add(x, z, 7 + rand() * 14, false, true)
  }
  if (typeof document !== 'undefined') plant(scene, leaves, spruces, trunks, clock)
  return obstacles
}
