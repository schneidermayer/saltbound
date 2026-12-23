import * as T from 'three'

// Partition the largest static batches once. At run time only the selected
// indices or tree transforms change. There is still one draw per material.
function chunks(size) {
  const cells = new Map()
  return {
    at(x, z) {
      const key = Math.floor(x / size) + Math.floor(z / size) * 1024
      let cell = cells.get(key)
      if (!cell) {
        cell = { box: new T.Box3(), indices: [], visible: false }
        cells.set(key, cell)
      }
      return cell
    },
    values() {
      return [...cells.values()]
    },
  }
}

function visibility(cells, write, shadow = false) {
  return (frustum, eye, range, shadowRange = 95) => {
    let changed = false
    for (const c of cells) {
      const distance = c.box.distanceToPoint(eye)
      const show = (shadow && distance < shadowRange) || (distance < range && frustum.intersectsBox(c.box))
      if (show !== c.visible) {
        changed = true
        c.visible = show
      }
    }
    if (changed) write(cells)
  }
}

function surfaces(mesh, size) {
  const geo = mesh.geometry,
    position = geo.attributes.position,
    index = geo.index?.array
  const length = index?.length ?? position.count
  const bins = chunks(size),
    v = new T.Vector3()
  for (let i = 0; i < length; i += 3) {
    const a = index ? index[i] : i,
      b = index ? index[i + 1] : i + 1,
      c = index ? index[i + 2] : i + 2
    v.fromBufferAttribute(position, a)
    const cell = bins.at(v.x, v.z)
    cell.indices.push(a, b, c)
    cell.box.expandByPoint(v)
    cell.box.expandByPoint(v.fromBufferAttribute(position, b))
    cell.box.expandByPoint(v.fromBufferAttribute(position, c))
  }
  const cells = bins.values()
  for (const cell of cells) cell.indices = new Uint32Array(cell.indices)
  const target = new T.BufferAttribute(new Uint32Array(length), 1).setUsage(T.DynamicDrawUsage)
  geo.setIndex(target)
  geo.setDrawRange(0, 0)
  return visibility(
    cells,
    (list) => {
      let n = 0
      for (const c of list)
        if (c.visible) {
          target.array.set(c.indices, n)
          n += c.indices.length
        }
      geo.setDrawRange(0, n)
      if (n) {
        target.clearUpdateRanges()
        target.addUpdateRange(0, n)
        target.needsUpdate = true
      }
    },
    mesh.castShadow
  )
}

function forest(mesh) {
  const bins = chunks(132),
    v = new T.Vector3(),
    m = mesh.instanceMatrix.array
  for (let i = 0; i < mesh.count; i++) {
    const j = i * 16,
      x = m[j + 12],
      y = m[j + 13],
      z = m[j + 14]
    const cell = bins.at(x, z)
    cell.indices.push(i)
    cell.box.expandByPoint(v.set(x - 12, y - 2, z - 12))
    cell.box.expandByPoint(v.set(x + 12, y + 25, z + 12))
  }
  const cells = bins.values()
  const streams = [mesh.instanceMatrix, mesh.instanceColor]
  for (const stream of streams) stream.setUsage(T.DynamicDrawUsage)
  for (const cell of cells) {
    cell.values = streams.map(({ array, itemSize }) => {
      const packed = new Float32Array(cell.indices.length * itemSize)
      for (let j = 0; j < cell.indices.length; j++) {
        const start = cell.indices[j] * itemSize
        packed.set(array.subarray(start, start + itemSize), j * itemSize)
      }
      return packed
    })
  }
  // Instance bounds would otherwise be inferred from just the first view.
  mesh.frustumCulled = false
  return visibility(
    cells,
    (list) => {
      let n = 0
      for (const c of list)
        if (c.visible) {
          for (let i = 0; i < streams.length; i++) streams[i].array.set(c.values[i], n * streams[i].itemSize)
          n += c.indices.length
        }
      mesh.count = n
      if (n)
        for (const stream of streams) {
          stream.clearUpdateRanges()
          stream.addUpdateRange(0, n * stream.itemSize)
          stream.needsUpdate = true
        }
    },
    true
  )
}

export function viewport(scene, background, ground, groups) {
  const scenery = []
  for (const mesh of scene.children) if (mesh.isInstancedMesh && mesh.count > 1000) scenery.push(forest(mesh))
  for (const group of groups)
    for (const mesh of group.children) {
      if (mesh.isMesh && !mesh.isInstancedMesh && mesh.geometry.attributes.position.count > 50000)
        scenery.push(surfaces(mesh, 75))
    }
  const terrain = surfaces(ground, 144)
  const peaks = surfaces(background.children[1], 2300)
  const matrix = new T.Matrix4(),
    frustum = new T.Frustum()
  function project(camera) {
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix)
  }
  return (camera, distant) => {
    project(camera)
    terrain(frustum, camera.position, Infinity)
    const range = 2.65 / scene.fog.density
    const shadowRange = camera.position.y > 40 ? 185 : 92
    for (const cull of scenery) cull(frustum, camera.position, range, shadowRange)
    project(distant)
    peaks(frustum, distant.position, Infinity)
  }
}
