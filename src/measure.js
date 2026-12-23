// Fixed routes with a separate throwaway save. Record presentation intervals,
// including camera, gameplay and HUD work. Keep cross-scene loads out of steady state.
export async function measure(g, stage, ui, progress) {
  const frames = 180,
    warmup = 36
  const { renderer } = stage.w,
    gl = renderer.getContext(),
    canvas = renderer.domElement
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const result = {
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    resolution: [canvas.width, canvas.height],
    agent: navigator.userAgent,
    frames,
    warmup,
    routes: {},
  }
  const tick = () => new Promise((r) => requestAnimationFrame(r))
  const round = (v) => Math.round(v * 100) / 100
  for (const [name, x, z, yaw, alt] of [
    ['Hearth', -0.75, 2.1, 0, 0],
    ['Hall', 0, 0, 1.3, 0],
    ['Flight', -78, 116, 1.5, 82],
    ['Innsbruck', -1450, 0, 0, 0],
    ['Furnace', -1000, -131, 0, 0],
  ]) {
    progress(name)
    const p = g.p
    g.story.step = name === 'Furnace' ? 8 : 4
    Object.assign(p, { home: name === 'Hearth', x, z, alt, flying: !!alt, yaw, pitch: alt ? 0.45 : 0.16 })
    g.inPit = name === 'Furnace'
    stage.sync()
    g.call(true)
    if (alt) g.keys.add('KeyW')
    const samples = [],
      calls = [],
      tris = []
    let last = await tick()
    for (let i = 0; i < frames + warmup; i++) {
      p.yaw = yaw + Math.sin(i * 0.029) * (alt ? 0.12 : 0.73)
      p.dir = p.yaw
      if (alt && i % 10 === 0) g.attack()
      if (g.duel) {
        g.cd.ward = 1
        if (i % 42 === 0) g.cast('Digit1')
      }
      g.tick(1 / 60)
      stage.update(1 / 60)
      if (i % 3 === 0) ui.hud()
      const now = await tick()
      if (i >= warmup) {
        samples.push(now - last)
        calls.push(renderer.info.render.calls)
        tris.push(renderer.info.render.triangles)
      }
      last = now
    }
    g.keys.clear()
    const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
    samples.sort((a, b) => a - b)
    result.routes[name] = {
      fps: round(1000 / avg(samples)),
      medianMs: round(samples[frames / 2]),
      p95Ms: round(samples[Math.ceil(frames * 0.95) - 1]),
      maxMs: round(samples.at(-1)),
      draws: Math.round(avg(calls)),
      triangles: Math.round(avg(tris)),
    }
  }
  return result
}
