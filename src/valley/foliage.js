import * as T from 'three'
import { canvasTexture, random } from './geometry.js'

// Paint an alpha-tested botanical cutout at load, reused across each grove.
// Four tilted bough planes around a physical trunk give volume from above.
function crown(conifer) {
  const rand = random(conifer ? 137 : 9741)
  const texture = canvasTexture(512, 768, (c, w, h) => {
    const line = (x, y, u, v, r, color) => {
      c.strokeStyle = color
      c.lineWidth = r
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
    }
    const leaf = (x, y, r, col) => {
      c.fillStyle = col
      c.beginPath()
      c.ellipse(x, y, r * 0.54, r, rand() * Math.PI, 0, Math.PI * 2)
      c.fill()
    }
    c.lineCap = 'round'
    c.translate(w / 2, 0)
    if (conifer) {
      line(0, 23, 0, 686, 9, '#565034')
      for (let i = 0; i < 165; i++) {
        const side = i % 2 ? -1 : 1,
          v = rand(),
          size = (12 + v * 202) * (0.48 + 0.6 * rand())
        const height = 26 + v * 568,
          x = size * side,
          y = height + size * (0.04 + rand() * 0.32)
        const light = 32 + 24 * rand() - 11 * v
        line(0, height, x, y, 4, '#37291b')
        for (let j = 0; j <= 16; j++) {
          const radial = 1 - j / 16,
            cx = radial * x,
            cy = height + (y - height) * radial
          const length = (8 + Math.sqrt(size) * 1.23) * (1.02 - radial * 0.49)
          const tone = light + rand() * 12
          line(cx, cy, cx + side * 7, cy + length, 6, '#293631')
          for (let k = 0; k < 8; k++) {
            const offset = rand() * length
            const color = 'hsl(' + (130 + rand() * 25) + ',24%,' + (tone - (26 * offset) / length) + '%)'
            line(
              cx + rand() * 6,
              cy + offset,
              cx + side * (4 + rand() * 9),
              cy + offset + rand() * 10 - 8,
              3.8,
              color
            )
          }
        }
      }
      for (let i = 0; i < 85; i++) {
        const s = i % 2 ? -1 : 1,
          y = 5 + rand() * 70
        line(0, y, s * (0.29 * y * rand() + 3), y + rand() * 8 - 5, 3.3, '#467358')
      }
    } else {
      const clusters = []
      for (let i = 0; i < 16; i++) {
        const side = i % 2 ? -1 : 1,
          x = side * (65 + rand() * 117),
          y = 100 + rand() * 368
        line(0, 573, x * 0.56, y + 63, 12, '#66533d')
        line(x * 0.56, y + 63, x, y, 7, '#70513b')
        clusters.push([x, y])
      }
      for (let j = 0; j < 90; j++) {
        const a = rand() * 2 * Math.PI,
          r = Math.sqrt(rand())
        clusters.push([Math.cos(a) * 184 * r, 275 + Math.sin(a) * 198 * r])
      }
      for (const [x, y] of clusters) {
        const shade = 43 + rand() * 22
        for (let i = 0; i < 118; i++) {
          const a = rand() * Math.PI * 2,
            r = Math.sqrt(rand()),
            dy = r * 56 * Math.sin(a)
          const lum = shade - (20 * dy) / 56 + rand() * 12
          leaf(x + 51 * r * Math.cos(a), y + dy, 5 + rand() * 8, 'hsl(60,25%,' + lum + '%)')
        }
      }
    }
  })
  texture.wrapS = texture.wrapT = T.ClampToEdgeWrapping
  texture.anisotropy = 1
  return texture
}

function shape() {
  const g = new T.BufferGeometry(),
    positions = [],
    normals = [],
    uv = [],
    indices = []
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4,
      x = Math.cos(a),
      z = Math.sin(a)
    for (const s of [-1, 1]) {
      const idx = positions.length / 3
      for (const [r, h] of [
        [0, 0],
        [0.5, 0],
        [0.5, 1],
        [0, 1],
      ]) {
        positions.push(s * r * x, h - r * 0.057, s * r * z)
        normals.push(x * s * 0.38, 0.86, z * s * 0.38)
        uv.push(0.5 + s * r, h)
      }
      indices.push(idx, idx + 1, idx + 2, idx, idx + 2, idx + 3)
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  return g
}

export function plant(scene, leaves, spruces, trunks, clock = { value: 0 }) {
  const rand = random(713),
    obj = new T.Object3D()
  function batch(geometry, material, items) {
    const mesh = new T.InstancedMesh(geometry, material, items.length)
    items.forEach(([x, y, z, s, h, d, c], i) => {
      obj.position.set(x, y, z)
      obj.rotation.y = rand() * 6.28
      obj.scale.set(s, h, d)
      obj.updateMatrix()
      mesh.setMatrixAt(i, obj.matrix)
      mesh.setColorAt(i, c)
    })
    mesh.receiveShadow = true
    mesh.castShadow = true
    scene.add(mesh)
  }
  const geo = shape()
  for (const [items, pine] of [
    [leaves, false],
    [spruces, true],
  ]) {
    const material = new T.MeshLambertMaterial({ side: T.DoubleSide, map: crown(pine), alphaTest: 0.32 })
    // All boughs share an upward normal to approximate diffuse sky light.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.clock = clock
      shader.vertexShader =
        'uniform float clock;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float sway = sin(clock * 1.65 + instanceMatrix[3][0] * 0.25 + instanceMatrix[3][2] * 0.22) * 0.032 * position.y;
          transformed.x += sway;
          transformed.z += sway * 0.6;`
        )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal=gl_FrontFacing?normal:-normal;'
      )
    }
    batch(geo, material, items)
  }
  batch(new T.CylinderGeometry(0.31, 1, 1, 5, 1, true).translate(0, 0.5, 0), new T.MeshLambertMaterial(), trunks)
}
