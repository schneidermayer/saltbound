import * as T from 'three'
import { Batch, clamp, heightAt, random, triangles, inside } from './geometry.js'
import { pbrSet } from './pbr.js'

const styles = [
  ['#f5dbad'], ['#dab596'], ['#edc07b'], ['#f2e7cb'],
  ['#c5cabb'], ['#d58b70'], ['#d5e0d9'], ['#ebb492'],
  ['#efdaa4'], ['#e4d7c6'], ['#c99a85'], ['#f2dfca'],
]

const tiles = [
  0xaa4d2e, 0xaa6546, 0xb75634, 0x964934, 0x874838, 0xb96c47, 0xbe6041, 0xab5644, 0x945240, 0xa75137, 0x775044,
  0x934430, 0x706264, 0x7d6159, 0x627070,
]

// A minimum-area rectangle gives the ridge direction even on oblique plots.
function basis(ring) {
  let best = Infinity,
    frame
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i],
      [a, b] = ring[(i + 1) % ring.length]
    const theta = Math.atan2(b - z, a - x),
      dx = Math.cos(theta),
      dz = Math.sin(theta)
    const us = ring.map(([x, z]) => x * dx + z * dz),
      vs = ring.map(([x, z]) => z * dx - x * dz)
    const u0 = Math.min(...us),
      u1 = Math.max(...us),
      v0 = Math.min(...vs),
      v1 = Math.max(...vs)
    const w = u1 - u0,
      h = v1 - v0
    if (w * h >= best) continue
    best = w * h
    frame = {
      x: ((u1 + u0) * dx - (v1 + v0) * dz) * 0.5,
      z: ((u1 + u0) * dz + (v1 + v0) * dx) * 0.5,
      theta: theta + (w < h ? Math.PI / 2 : 0),
      len: Math.max(w, h) / 2,
      half: Math.min(w, h) / 2,
    }
  }
  return frame
}

function clip(poly, distance) {
  const out = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      da = distance(a),
      db = distance(b)
    if (da >= 0) out.push(a)
    if (da < 0 !== db < 0)
      out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)])
  }
  return out
}

// Both cities use photorealistic PBR facade & terracotta roof sets.
export function town(data, skipIds, heights, shared = null) {
  const mats =
    shared ||
    (() => {
      const roofPbr = pbrSet('roof')
      const stonePbr = pbrSet('stone')
      const fronts = [0, 1, 2, 3].map((i) => pbrSet('facade_' + i))
      const nScale = new T.Vector2(0.85, 0.85)
      const duskMix = { value: 0 }
      return {
        duskMix,
        details: new T.MeshStandardMaterial({
          vertexColors: true,
          map: stonePbr.map,
          normalMap: stonePbr.normalMap,
          roughnessMap: stonePbr.roughnessMap,
          normalScale: nScale,
          roughness: 0.88,
          metalness: 0.04,
          side: T.DoubleSide,
        }),
        roof: new T.MeshStandardMaterial({
          vertexColors: true,
          map: roofPbr.map,
          normalMap: roofPbr.normalMap,
          roughnessMap: roofPbr.roughnessMap,
          normalScale: new T.Vector2(1.1, 1.1),
          roughness: 0.82,
          metalness: 0.04,
          side: T.DoubleSide,
        }),
        facades: fronts.map((f) => {
          const mat = new T.MeshStandardMaterial({
            vertexColors: true,
            map: f.map,
            normalMap: f.normalMap,
            roughnessMap: f.roughnessMap,
            normalScale: nScale,
            roughness: 0.84,
            metalness: 0.04,
            side: T.DoubleSide,
          })
          mat.customProgramCacheKey = () => 'saltbound-facade-dusk-v1'
          mat.onBeforeCompile = (shader) => {
            shader.uniforms.uDuskMix = duskMix
            shader.vertexShader =
              'varying vec3 vBuildWorld;\n' +
              shader.vertexShader.replace(
                '#include <begin_vertex>',
                '#include <begin_vertex>\nvBuildWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
              )
            shader.fragmentShader =
              'uniform float uDuskMix; varying vec3 vBuildWorld;\n' +
              shader.fragmentShader.replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
                if (uDuskMix > 0.01) {
                  float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
                  float isPane = (1.0 - smoothstep(0.08, 0.19, lum)) * smoothstep(0.012, 0.04, lum);
                  vec2 wCell = floor(vMapUv * vec2(4.0, 5.0)) + floor(vBuildWorld.xz * 0.14);
                  float lit = step(0.45, fract(sin(dot(wCell, vec2(12.9898, 78.233))) * 43758.5453));
                  float warm = lit * isPane * uDuskMix * smoothstep(2.4, 5.0, vBuildWorld.y);
                  totalEmissiveRadiance += vec3(1.25, 0.72, 0.28) * warm;
                }`
              )
          }
          return mat
        }),
      }
    })()
  const group = new T.Group(),
    details = new Batch(),
    roof = new Batch()
  const facades = mats.facades.map(() => new Batch())
  const smoke = []
  for (const building of data.buildings) {
    const { id, outer, holes, tags } = building
    if (skipIds.has(id)) continue
    const { x, z, theta, len, half } = basis(outer)
    const rand = random(parseInt(id.slice(1)) * 739)
    const central = ((x > -244 && x < 220) || (x < -1300 && x > -1650)) && z > -157 && z < 160
    const size = len * half * 4
    const flat = ['garage', 'carport', 'roof', 'shed', 'garages', 'service'].includes(tags.building) || size < 25
    const levels =
      Number(tags['building:levels']) ||
      (flat ? 1 : central ? 3 + Math.floor(rand() * 2.2) : 2 + Math.floor(1.7 * rand()))
    const eave = heights[id]?.[0] ?? levels * 3.48 + rand() * 1.35
    const H = id === 'w118720849' ? 6 : clamp(eave, 2.7, 22)
    const top = heightAt(x, z) + H
    const floors = clamp(Math.round(H / 3.55), 1, 5)
    const capped = flat || tags['roof:shape'] === 'flat'
    const rise = capped ? 0.18 : clamp(heights[id] ? heights[id][1] - eave : half * (0.56 + 0.37 * rand()), 0.9, 8.5)
    const style = building.style ?? (id === 'w105204000' ? 5 : Math.floor(rand() * styles.length))
    const wall = facades[style % facades.length],
      tone = new T.Color(styles[style][0])
    const tile = tiles[Math.floor(rand() * tiles.length)]
    const dx = Math.cos(theta),
      dz = Math.sin(theta)
    const uv = ([a, b]) => [(a - x) * dx + (b - z) * dz, (b - z) * dx - (a - x) * dz]
    const at = (u, v) => [x + dx * u - dz * v, z + dz * u + dx * v]
    // Intersect each footprint triangle with the gable / hip planes. This keeps
    // courtyards open and prevents roofs bridging over a concave street corner.
    const hip = rand() < 0.52 ? half * (rand() * 0.45 + 0.45) : 0
    const planes = [([, v]) => 1 - v / half, ([, v]) => 1 + v / half]
    if (hip)
      planes.push(
        ([u]) => (len - u) / hip,
        ([u]) => (len + u) / hip
      )
    const height = (p) => top + rise * Math.min(...planes.map((f) => f(p)))
    const surface = triangles(building)
    for (const tri of surface) {
      const xy = tri.map(uv)
      for (const plane of planes) {
        let poly = xy
        for (const other of planes) if (other !== plane) poly = clip(poly, (p) => other(p) - plane(p))
        if (poly.length < 3) continue
        const face = poly.map((p) => {
          const [a, b] = at(...p)
          return [a, top + rise * plane(p), b]
        })
        const tex = poly.map(([u, v]) => [u / 5, v / 4.6])
        for (let i = 2; i < face.length; i++)
          roof.tri(face[0], face[i], face[i - 1], tile, tex[0], tex[i], tex[i - 1])
      }
    }

    const split = !!building.parts
    const underside = 3.45
    function wallLoop(ring, lower = false) {
      for (let j = 0; j < ring.length; j++) {
        const start = ring[j],
          end = ring[(j + 1) % ring.length]
        const [ax, az] = start,
          [bx, bz] = end,
          length = Math.hypot(ax - bx, az - bz)
        const ex = (bx - ax) / length,
          ez = (bz - az) / length
        const yaw = Math.atan2(ez, ex)
        const p = (u, y, v = 0) => [ax + ex * u + ez * v, y, az + ez * u - ex * v]
        const h1 = heightAt(ax, az),
          h2 = heightAt(bx, bz)
        const floor = split && !lower ? underside : -0.23
        const y0 = h1 + floor,
          y1 = h2 + floor
        const end0 = lower ? h1 + underside : top,
          end1 = lower ? h2 + underside : top
        const count = Math.max(1, Math.round(length / (2.95 + rand() * 0.6)))
        const s = Math.floor(rand() * 3) / 4,
          t = s + count / 4
        const v = split && !lower ? 0.2 : 0,
          m = lower ? 0.2 : Math.max(v + 0.01, floors / 5)
        if (length > 1.8 && (!flat || H > 4))
          wall.quad(p(0, y0), p(0, end0), p(length, end1), p(length, y1), 0xffffff, [s, v], [s, m], [t, m], [t, v])
        else details.quad(p(0, y0), p(0, end0), p(length, end1), p(length, y1), tone)
        if (lower) continue
        // Vertical end faces fill the gaps between a crooked eave and a straight ridge.
        const a = uv(start),
          b = uv(end)
        const cuts = [0, length]
        for (let k = 0; k < planes.length; k++)
          for (let l = k + 1; l < planes.length; l++) {
            const u = planes[k](a) - planes[l](a),
              v = planes[k](b) - planes[l](b)
            if (u * v < 0) cuts.push((length * u) / (u - v))
          }
        cuts.sort((a, b) => a - b)
        for (let k = 1; k < cuts.length; k++) {
          const a = cuts[k - 1],
            b = cuts[k]
          const y = (u) => height(uv([ax + ex * u, az + ez * u]))
          if (y(a) - top > 0.001 || y(b) - top > 0.001)
            details.quad(p(a, top), p(a, y(a)), p(b, y(b)), p(b, top), tone)
        }
        if (length < 1) continue
        const beam = (y, w, h, color) => details.box(...p(length / 2, y), length + 0.08, h, w, color, yaw)
        beam(top - 0.18, 0.29, 0.26, 0xf4e4c4)
        beam(top, 0.43, 0.18, 0x684433)
        if (!central || length < 4) continue
        if (!split && floors > 1) beam(top - (floors - 1) * (H / floors), 0.18, 0.13, 0xeee0ca)
        if (!split && length > 5 && rand() < 0.46) {
          // A swinging guild sign or a two-tailed cloth banner.
          const u = length * 0.22,
            y = h1 + 3.7
          details.box(...p(u, y, 0.66), 0.09, 0.09, 1.44, 0x49332b, yaw)
          details.box(...p(u, y + 0.11, 1.36), 0.13, 0.25, 0.13, 0xd3a44c, yaw)
          const cloth = rand() < 0.52
          if (cloth) {
            for (let k = 0; k < 3; k++)
              details.box(...p(u, y - 0.4 - 0.7 * k, 0.78), 0.065, 0.7, 0.98, k === 1 ? 0xf9eac9 : 0xb12f25, yaw)
          } else {
            details.box(...p(u, y - 0.58, 0.85), 0.15, 0.84, 0.93, 0x49332b, yaw)
            details.box(...p(u, y - 0.58, 0.85), 0.17, 0.71, 0.83, 0xc49b51, yaw)
            details.box(...p(u, y - 0.58, 0.85), 0.18, 0.62, 0.75, 0x234a46, yaw)
            details.cylinder(...p(u, y - 0.77, 0.85), 0.18, 0.18, 0.38, 8, 0xe5be6d)
          }
        }
      }
    }
    for (const ring of [outer, ...holes]) wallLoop(ring)
    if (split) {
      for (const part of building.parts) for (const ring of [part.outer, ...part.holes]) wallLoop(ring, true)
      for (const tri of surface) {
        const pts = tri.map(([a, b]) => [a, heightAt(a, b) + underside, b])
        details.tri(...pts, 0x9f8464)
      }
    }
    if (flat || half < 2.2) continue
    const count = Math.min(5, Math.ceil(len * 0.16))
    for (let j = 0; j < count; j++) {
      const u = (rand() - 0.5) * len * 1.6,
        v = (rand() - 0.5) * half * 1.3,
        [a, b] = at(u, v)
      if (!inside(a, b, outer) || holes.some((r) => inside(a, b, r))) continue
      const peak = height([u, v]) + 1.2 + rand() * 1.6
      details.box(a, peak - 2, b, 0.85, 4, 0.78, 0xe6cbac, theta)
      details.box(a, peak, b, 1.03, 0.22, 0.93, 0x723e2a, theta)
      details.box(a, peak + 0.14, b, 0.67, 0.15, 0.57, 0x432e28, theta)
      if (central && rand() < 0.14) smoke.push([a, peak, b])
    }
    if (!central || rise < 2) continue
    for (const side of [-1, 1]) {
      if (rand() < 0.59) continue
      for (let u = -len + 4; u < len - 2.8; u += 5.2) {
        const v = half * 0.62 * side,
          [a, b] = at(u, v)
        if (!inside(a, b, outer) || holes.some((r) => inside(a, b, r))) continue
        const y = height([u, v]) + 0.62,
          color = rand() < 0.6 ? 0xd4b698 : 0x795044
        details.box(a, y - 0.93, b, 1.45, 1.8, 1.65, color, theta)
        details.box(a, y - 0.51, b, 0.79, 0.68, 1.69, 0x403730, theta)
        for (const k of [-1, 1]) {
          const A = at(u + 0.9 * k, v)
          details.box(A[0], y + 0.1, A[1], 0.12, 0.18, 1.95, 0x69402c, theta)
          const pt = (i, h, j) => {
            const [x, z] = at(u + i, v + j)
            return [x, y + h, z]
          }
          details.tri(pt(-0.74 * k, 0, k * 0.83), pt(0.74 * k, 0, k * 0.83), pt(0, 0.68, k * 0.83), color)
          details.quad(pt(0, 0.74, -k), pt(0, 0.74, k), pt(0.98 * k, 0.05, k), pt(0.98 * k, 0.05, -k), tile)
        }
      }
    }
  }
  const emitBatch = (batch, material) => {
    if (!batch.pos.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(batch.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(batch.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(batch.uv, 2))
    g.computeVertexNormals()
    const m = new T.Mesh(g, material)
    m.receiveShadow = true
    m.castShadow = true
    group.add(m)
    batch.pos = batch.colors = batch.uv = null
  }
  emitBatch(details, mats.details)
  emitBatch(roof, mats.roof)
  facades.forEach((batch, i) => emitBatch(batch, mats.facades[i]))
  return { group, smoke, maps: mats }
}
