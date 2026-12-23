import * as T from 'three'
import { Batch, random, heightAt } from './geometry.js'

// Split-tailed pennants and gilt salt lozenges, strung across both markets.
export function festival(scene, clock) {
  const rand = random(813),
    flags = new Batch(),
    ropes = new Batch()
  const palette = [0xac262e, 0xffedb5, 0x106363, 0xd19332, 0xad2828, 0x205065]
  function line(a, b, h = 9) {
    const len = Math.hypot(a[0] - b[0], a[1] - b[1])
    const count = Math.floor(len / 0.95)
    const at = (u, drop = 0) => [
      a[0] + u * (b[0] - a[0]),
      heightAt(...a) + h - 7 * u * (1 - u) - drop,
      a[1] + u * (b[1] - a[1]),
    ]
    const shift = Math.floor(rand() * palette.length)
    for (let i = 0; i < count; i++) {
      const left = i / count,
        right = (i + 1) / count
      ropes.quad(at(left), at(right), at(right, 0.032), at(left, 0.032), 0x6b4f33)
      const u = (i + 0.5) / count,
        v = 0.375 / count,
        d = 0.67 + 0.26 * rand()
      const p = (x, z) => at(u + x * v, z * d)
      const color = palette[(i + shift) % palette.length]
      flags.quad(p(-1, 0), p(1, 0), p(1, 0.07), p(-1, 0.07), 0xe8c982)
      flags.tri(p(-1, 0.07), p(1, 0.07), p(0, 1), color)
      if (i % 4 === 0) {
        flags.tri(p(-1, 0.07), p(0, 0.61), p(-1, 1.15), color)
        flags.tri(p(1, 0.07), p(0, 0.61), p(1, 1.15), color)
      }
    }
  }
  line([-25, 9], [-21, -18], 9.1)
  line([-10, 18], [18, -14], 8.3)
  line([-8, -17], [19, 16], 10.7)
  line([-1465, 18], [-1433, 12], 9.8)
  line([-1465, 27], [-1433, 21], 9.3)
  line([-1488, -9], [-1480, 12], 9)
  ropes.mesh(scene, null, true, { side: T.DoubleSide })
  const mesh = flags.mesh(scene, null, true, { side: T.DoubleSide })
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.vertexShader =
      'uniform float clock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      float breeze=sin(clock*2.7+position.z*1.1+position.x*.54);
      transformed.xz+=vec2(.082,-.064)*breeze*uv.y;
    `
      )
  }
}
