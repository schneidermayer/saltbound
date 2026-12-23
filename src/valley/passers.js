import * as THREE from 'three'
import { heightAt, canvasTexture, random } from './geometry.js'
import { createTownsfolk } from '../models.js'

function fallbackTraveler() {
  const group = new THREE.Group()
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c4a3d, roughness: 0.85 })
  )
  body.position.y = 0.75
  group.add(body)
  return { group, update() {} }
}

const walks = [
  [[-13, 6], [9, 6]],
  [[5, 4], [33, 4]],
  [[12, 29], [10, 12]],
  [[-13, -1], [-32, -6]],
  [[-4, -3], [3, -3]],
  [[-6, 7], [-14, 6]],
  [[-49, 1], [-68, -4]],
  [[-83, -9], [-52, -3]],
  [[-31, 76], [-16, 88]],
  [[-182, 53], [-151, 68]],
  [[-71, 81], [-112, 78]],
  [[-66, -99], [-28, -98]],
  [[78, -103], [118, -94]],
  [[150, 55], [166, 36]],
  [[164, 40], [164, 1]],
  [[-11, 120], [-45, 136]],
  [[17, -60], [6, -17]],
  [[4, 13], [6, 33]],
  [[-1482, 5], [-1455, 5]],
  [[-1454, 28], [-1454, 6]],
  [[-1442, 4], [-1442, -13]],
  [[-1462, -10], [-1468, 8]],
  [[-1494, -3], [-1517, -3]],
  [[-1529, -27], [-1529, 1]],
  [[-1447, 24], [-1447, 56]],
  [[-1420, 4], [-1401, 5]],
  [[-1612, 12], [-1612, 36]],
]

export function passers(scene, blocked) {
  const rand = random(538),
    crowd = []
  const blob = canvasTexture(32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 2, 16, 16, 16)
    g.addColorStop(0, '#201318b8')
    g.addColorStop(1, '#20131800')
    c.fillStyle = g
    c.fillRect(0, 0, 32, 32)
  })
  blob.wrapS = blob.wrapT = THREE.ClampToEdgeWrapping
  const shadows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.15, 1.1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: blob,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    walks.length
  )
  shadows.frustumCulled = false
  shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  scene.add(shadows)
  const matrix = new THREE.Matrix4()
  const lanternBodyGeo = new THREE.CylinderGeometry(0.06, 0.075, 0.16, 6)
  const lanternBodyMat = new THREE.MeshStandardMaterial({ color: 0x9b6d34, metalness: 0.78, roughness: 0.35 })
  const lanternWickGeo = new THREE.OctahedronGeometry(0.055)
  const lanternWickMat = new THREE.MeshBasicMaterial({ color: 0xffd67a, transparent: true, opacity: 0.9 })
  for (const [a, b] of walks) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      length = Math.hypot(dx, dz)
    let clear = true
    for (let i = 0; i < length; i += 0.3)
      if (blocked(a[0] + (dx * i) / length, a[1] + (dz * i) / length, 0.28)) clear = false
    if (!clear) continue
    const actor = createTownsfolk(crowd.length) || fallbackTraveler()
    if (crowd.length % 4 === 0) {
      const lg = new THREE.Group()
      lg.add(new THREE.Mesh(lanternBodyGeo, lanternBodyMat), new THREE.Mesh(lanternWickGeo, lanternWickMat))
      lg.position.set(0.32, 0.96, 0.18)
      actor.group.add(lg)
    }
    scene.add(actor.group)
    crowd.push({
      actor,
      a,
      dx,
      dz,
      length,
      offset: rand() * length * 2,
      pace: 0.85 + rand() * 0.55,
      yaw: Math.atan2(-dx, -dz),
      acc: 0,
    })
  }
  const camForward = new THREE.Vector3()
  return (time, dt, camera, duskAmount = 0) => {
    const eye = camera.position
    camera.getWorldDirection(camForward)
    lanternWickMat.opacity = 0.25 + duskAmount * 0.72 + Math.sin(time * 8) * 0.05
    let count = 0
    const turnK = 1 - Math.exp(-dt * 7.5)
    for (const c of crowd) {
      const { actor, a, dx, dz, length, offset, pace } = c
      const t = (time * pace + offset) % (2 * length)
      const u = Math.min(t, 2 * length - t) / length
      const x = a[0] + dx * u,
        z = a[1] + dz * u
      const rx = x - eye.x,
        rz = z - eye.z
      const distSq = rx * rx + rz * rz
      if (distSq > 6400) {
        actor.group.visible = false
        continue
      }
      // Cull passers behind the camera beyond 10 m so offscreen actors skip skinning.
      if (distSq > 100 && rx * camForward.x + rz * camForward.z < -4) {
        actor.group.visible = false
        continue
      }
      const y = heightAt(x, z)
      if (distSq + (y - eye.y) ** 2 > 7225) {
        actor.group.visible = false
        continue
      }
      actor.group.visible = true
      actor.group.position.set(x, y, z)
      const targetYaw = Math.atan2(-dx, -dz) + (t > length ? Math.PI : 0)
      const diff = ((targetYaw - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      c.yaw += diff * turnK
      actor.group.rotation.y = c.yaw
      // Throttle distant skeletal mixers (> 35 m) to ~30 Hz for lower CPU skinning load.
      c.acc += dt
      if (distSq < 1225 || c.acc >= 0.033) {
        actor.update(c.acc, pace)
        c.acc = 0
      }
      if (x > -520) matrix.makeRotationX(0.052)
      else matrix.identity()
      shadows.setMatrixAt(count++, matrix.setPosition(x, y + 0.035, z))
    }
    shadows.count = count
    shadows.instanceMatrix.needsUpdate = true
  }
}
