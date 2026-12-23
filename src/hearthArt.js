import * as T from 'three'

export function homeArt() {
  function texture(w, h, paint) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    paint(canvas.getContext('2d'), w, h)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  const glow = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff9db')
    g.addColorStop(0.15, '#fff4c18a')
    g.addColorStop(0.38, '#ffd08840')
    g.addColorStop(1, '#ffb97100')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const shadow = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#211011e0')
    g.addColorStop(1, '#180e0100')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  return { glow, shadow }
}
