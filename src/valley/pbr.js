import * as T from 'three'

const loader = new T.TextureLoader()
const cache = new Map()
const baseUrl = () => (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/')

function loadTex(rel, srgb = true, repeat = true) {
  if (typeof document === 'undefined') return null
  const key = rel + ':' + srgb + ':' + repeat
  if (cache.has(key)) return cache.get(key)
  const tex = loader.load(baseUrl() + rel)
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping
  else tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping
  tex.anisotropy = 8
  cache.set(key, tex)
  return tex
}

export function pbrSet(name, repeat = true) {
  return {
    map: loadTex(`textures/${name}.webp`, true, repeat),
    normalMap: loadTex(`textures/${name}_n.webp`, false, repeat),
    roughnessMap: loadTex(`textures/${name}_r.webp`, false, repeat),
  }
}

export function colorTex(name, repeat = true) {
  return loadTex(`textures/${name}.webp`, true, repeat)
}

export function skyTex(name, onLoad) {
  if (typeof document === 'undefined') return null
  const key = `textures/${name}.webp:sky`
  if (cache.has(key)) {
    const existing = cache.get(key)
    if (existing.image?.width) onLoad?.(existing)
    return existing
  }
  const tex = loader.load(baseUrl() + `textures/${name}.webp`, (loaded) => onLoad?.(loaded))
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping
  tex.generateMipmaps = false
  tex.minFilter = T.LinearFilter
  tex.magFilter = T.LinearFilter
  tex.mapping = T.EquirectangularReflectionMapping
  cache.set(key, tex)
  return tex
}
