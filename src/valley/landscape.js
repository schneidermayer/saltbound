import * as T from 'three'
import { canvasTexture, random, heightAt, clamp, terrainGrid } from './geometry.js'
import { pbrSet, skyTex } from './pbr.js'
import { river } from './terrain.js'

function noiseMap() {
  const rand = random(122)
  const map = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 }, () => rand() * 255),
    256,
    256,
    T.RedFormat
  )
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
const shared = `
  uniform sampler2D field;
  uniform float eclipse;
  varying vec3 world;
  float noise2d(vec2 p){return texture2D(field,p/256.).r;}
  float clouds(vec2 p){
    return noise2d(p)*.5+noise2d(p*2.35)*.27+noise2d(p*5.2)*.14+noise2d(p*12.)*.09;
  }
`
const vert = `
  varying vec3 world;
  void main() {
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`

export function landscape(scene, elev, data, onSkyLoad) {
  const field = noiseMap(),
    clock = { value: 0 },
    eclipse = { value: 0 },
    duskMix = { value: 0 },
    mistCol = { value: new T.Color(0xcabdb0) },
    sunCol = { value: new T.Color(0xffcf88) },
    sunDir = { value: new T.Vector3(-0.82, 0.45, 0.35).normalize() }
  const skyGolden = skyTex('sky_golden', (t) => onSkyLoad?.('golden', t))
  const skyDusk = skyTex('sky_dusk', (t) => onSkyLoad?.('dusk', t))
  // Render the peaks in a separate pass so the depth buffer has enough
  // precision for both fine woodwork at arm's length and 17 km ridgelines.
  const background = new T.Scene()
  const sky = new T.Mesh(
    new T.SphereGeometry(29000, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        field: { value: field },
        clock,
        eclipse,
        duskMix,
        sunDir,
        sunCol,
        skyGolden: { value: skyGolden },
        skyDusk: { value: skyDusk },
      },
      vertexShader: vert,
      fragmentShader:
        shared +
        `
    uniform float clock;
    uniform float duskMix;
    uniform vec3 sunDir;
    uniform vec3 sunCol;
    uniform sampler2D skyGolden;
    uniform sampler2D skyDusk;
    vec3 sampleSeamless(sampler2D tex, float p, float v) {
      const float W = 0.14;
      float u1 = p * (1.0 - W);
      vec3 c1 = texture2D(tex, vec2(u1, v)).rgb;
      if (p < W) {
        vec3 c2 = texture2D(tex, vec2(u1 + (1.0 - W), v)).rgb;
        return mix(c2, c1, smoothstep(0.0, W, p));
      }
      return c1;
    }
    void main(){
      vec3 d=normalize(world-cameraPosition);
      float p=fract(atan(d.z,d.x)/6.2831853+0.5+clock*0.00035);
      float v=clamp(asin(clamp(d.y,-0.15,1.0))/1.5707963*0.86+0.12,0.01,0.99);
      vec3 sky;
      if (duskMix <= 0.001) sky = sampleSeamless(skyGolden, p, v);
      else if (duskMix >= 0.999) sky = sampleSeamless(skyDusk, p, v);
      else sky = mix(sampleSeamless(skyGolden, p, v), sampleSeamless(skyDusk, p, v), duskMix);
      float sunAmt=max(dot(d,normalize(sunDir)),0.0001);
      sky+=sunCol*(pow(sunAmt,18.0)*0.22+pow(sunAmt,160.0)*0.65)*(1.0-eclipse);
      float horizon=exp(-abs(d.y)*6.5)*0.16*(1.0-eclipse);
      sky+=mix(vec3(1.0,0.82,0.58),vec3(0.95,0.52,0.34),duskMix)*horizon;
      if (duskMix > 0.05 && eclipse < 0.85 && d.y > 0.14) {
        vec2 starUv = floor(vec2(atan(d.z, d.x) * 40.0, asin(clamp(d.y, 0.0, 1.0)) * 74.0));
        float h = fract(sin(dot(starUv, vec2(127.1, 311.7))) * 43758.5453);
        float tw = 0.62 + 0.38 * sin(clock * (1.8 + h * 4.2) + h * 60.0);
        float star = step(0.986, h) * smoothstep(0.14, 0.42, d.y) * tw * duskMix * (1.0 - eclipse);
        sky += vec3(0.92, 0.96, 1.0) * star * 0.72;
      }
      if (eclipse > 0.001) {
        float f=smoothstep(-.03,.54,d.y);
        vec2 uv=6.*d.xz/(max(d.y,.001)+.095)+vec2(.045,.012)*clock;
        float n=clouds(uv*.45)*.7+clouds(uv*1.72)*.3;
        vec3 ash=mix(vec3(.735,.283,.183),vec3(.118,.05,.083),pow(max(f,0.0001),.68));
        ash=mix(ash,vec3(.08,.057,.091),smoothstep(.27,.65,n)*smoothstep(.02,.24,d.y));
        sky=mix(sky,ash,eclipse);
      }
      gl_FragColor=vec4(clamp(sky,0.,4.),1.);
    }`,
    })
  )
  sky.renderOrder = -2
  background.add(sky)
  const coords = []
  for (let i = -320; i <= 320; i++) if (Math.abs(i) < 154 ? !(i % 2) : !(i % 4)) coords.push(i)
  const verts = [],
    indices = []
  const n = coords.length
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = coords[i],
        v = coords[j],
        x = u * 55,
        z = v * 55
      const dist = Math.hypot(Math.max(-2100 - x, 0, x - 670), Math.max(-620 - z, 0, z - 850)),
        dem = elev[(v + 320) * 641 + u + 320] - 571
      const m = clamp((dist - 80) / 810, 0, 1)
      verts.push(x, (1 - m) * (heightAt(x, z) - 3) + m * dem * 0.87, z)
      const k = j * n + i
      if (i > 0 && j > 0) indices.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  background.add(
    new T.Mesh(
      geo,
      new T.ShaderMaterial({
        uniforms: { field: { value: field }, eclipse, duskMix, mistCol, sunDir, sunCol },
        vertexShader: 'varying vec3 ridge;' + vert.replace('world=(modelMatrix', 'ridge=normal;world=(modelMatrix'),
        fragmentShader:
          shared +
          `
    varying vec3 ridge;
    uniform float duskMix;
    uniform vec3 mistCol;
    uniform vec3 sunDir;
    uniform vec3 sunCol;
    void main(){
      vec3 faceN=cross(dFdx(world),dFdy(world));
      float faceLen=length(faceN);
      vec3 norm=normalize(mix(ridge,faceLen>1e-5?faceN/faceLen:ridge,.28));
      float rock=clouds(world.xz*.08+world.y*.03);
      norm=normalize(norm+vec3(rock-.5,.2*rock,.5-rock)*.68);
      float sunlight=max(dot(norm,normalize(sunDir)),0.0);
      vec2 p=world.xz*.011;
      float dist=length(world-cameraPosition);
      float v=clouds(p);
      float a=clouds(p*.135);
      float h=world.y*1.72+490.*(v-.5)+405.*(a-.5);
      float meadow=smoothstep(.5,.58,a+.065*v)*(1.-smoothstep(100.,600.,h));
      vec3 col=mix(vec3(.055,.122,.18),vec3(.34,.44,.28),meadow);
      col=mix(col,vec3(.335,.374,.445),smoothstep(835.,1260.,h+(1.-norm.y)*660.));
      col=mix(col,vec3(.975,.953,.912),smoothstep(1270.,1570.,h-(1.-norm.y)*1170.));
      vec3 lit=mix(vec3(0.32,0.36,0.46),sunCol*1.12,sunlight*0.75+0.25);
      col*=lit*(.48+v*.28+.24*rock)*mix(1.0,0.68,duskMix);
      float fog=1.-exp(-dist*.000125*clamp(1.56-world.y*.001,.51,1.56));
      col=mix(col,mistCol,fog);
      col+=sunCol*.14*exp(-abs(world.y)*.0024)*smoothstep(1200.,5000.,dist)*(1.-duskMix*.45);
      float haze=(1.-smoothstep(10.,564.,world.y))*(1.-smoothstep(900.,7200.,dist));
      col=mix(col,mistCol*1.04,haze*.48);
      col=mix(col,vec3(.604,.282,.243),eclipse);
      gl_FragColor=vec4(clamp(col,0.,4.),1.);
    }`,
      })
    )
  )
  const map = canvasTexture(4096, 2048, (c, w, h) => {
    c.fillStyle = '#7d9149'
    c.fillRect(0, 0, w, h)
    c.translate(w / 2, h / 2)
    c.scale(w / terrainGrid.width, h / terrainGrid.depth)
    c.translate(-terrainGrid.x, -terrainGrid.z)
    function path(points) {
      c.moveTo(...points[0])
      for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
    }
    function polygon(poly) {
      c.beginPath()
      for (const ring of [poly.outer, ...poly.holes]) {
        path(ring)
        c.closePath()
      }
    }
    c.fillStyle = '#ece4d8'
    c.beginPath()
    path([
      [-245, 65],
      [-240, -37],
      [-143, -146],
      [15, -156],
      [166, -92],
      [226, -26],
      [210, 113],
      [62, 146],
      [-83, 166],
      [-202, 136],
    ])
    c.fill()
    c.fillRect(-1529, -139, 243, 302)
    c.fillRect(-1645, -139, 37, 300)
    for (const area of data.areas) {
      polygon(area)
      c.fillStyle = area.tags.natural === 'water' ? '#439aab' : area.tags.highway ? '#fff5ed' : '#819044'
      c.fill('evenodd')
    }
    c.lineJoin = c.lineCap = 'round'
    const widths = {
      primary: 13,
      secondary: 11,
      tertiary: 10,
      residential: 8,
      living_street: 6.5,
      path: 2,
      steps: 3,
      footway: 3,
      service: 4,
    }
    for (const edge of [true, false])
      for (const road of data.streets) {
        const type = road.tags.highway
        if (type.startsWith('motorway')) continue
        c.beginPath()
        path(road.points)
        c.strokeStyle = road.points[0][0] < -519 ? (edge ? '#b59a74' : '#d7bd93') : edge ? '#c9b9a2' : '#efe8da'
        c.lineWidth = (widths[type] || 4.5) + (edge ? 0.85 : 0)
        c.stroke()
      }
    const inn = data.areas.find((a) => a.tags.name === 'Inn')
    polygon(inn)
    c.fillStyle = '#267e95'
    c.fill()
    c.strokeStyle = '#c9cec1'
    c.lineWidth = 1.45
    c.stroke()
    const scorch = c.createRadialGradient(-1000, -140, 34, -1000, -140, 78)
    scorch.addColorStop(0, '#2d2429')
    scorch.addColorStop(0.32, '#553638')
    scorch.addColorStop(1, '#48293200')
    c.fillStyle = scorch
    c.fillRect(-1082, -222, 164, 164)
    // Feathered alpine summit turf beneath the exposed Red Aerie (keeps g > r so it stays alpine meadow, not cobbles).
    const frost = c.createRadialGradient(-660, -192, 8, -660, -192, 36)
    frost.addColorStop(0, '#62744a')
    frost.addColorStop(1, '#62744a00')
    c.fillStyle = frost
    c.fillRect(-696, -228, 72, 72)
    // Soft neutral contact shading (multiply blend keeps cobbles stone-colored instead of triggering grass).
    c.save()
    c.globalCompositeOperation = 'multiply'
    for (const b of data.buildings)
      for (const part of b.parts ?? [b]) {
        polygon(part)
        c.fillStyle = '#70727a'
        c.shadowColor = '#666974b8'
        c.shadowBlur = 8
        c.fill('evenodd')
        c.shadowBlur = 0
      }
    for (const p of data.pois)
      if (p.tags.natural === 'tree') {
        const [x, z] = p.point
        const g = c.createRadialGradient(x, z, 0, x, z, 4.4)
        g.addColorStop(0, 'rgba(74, 78, 84, 0.72)')
        g.addColorStop(1, 'rgba(255, 255, 255, 0)')
        c.fillStyle = g
        c.fillRect(x - 5, z - 5, 10, 10)
      }
    c.restore()
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  const grid = new T.PlaneGeometry(terrainGrid.width, terrainGrid.depth, terrainGrid.nx, terrainGrid.nz)
  grid.rotateX(-Math.PI / 2)
  grid.translate(terrainGrid.x, 0, terrainGrid.z)
  const pos = grid.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)))
  grid.computeVertexNormals()
  const cobblePbr = pbrSet('cobbles')
  const grassPbr = pbrSet('grass')
  const paving = new T.MeshStandardMaterial({
    map,
    normalMap: cobblePbr.normalMap,
    normalScale: new T.Vector2(1.15, 1.15),
    roughness: 0.72,
    metalness: 0.08,
  })
  paving.customProgramCacheKey = () => 'saltbound-terrain-pbr-v3'
  paving.onBeforeCompile = (s) => {
    s.uniforms.stone = { value: cobblePbr.map }
    s.uniforms.meadow = { value: grassPbr.map }
    s.uniforms.clock = clock
    s.uniforms.field = { value: field }
    s.uniforms.uSunDir = sunDir
    s.uniforms.uSunCol = sunCol
    s.uniforms.uDuskMix = duskMix
    s.vertexShader =
      'varying vec3 vTerrWorld;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTerrWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      )
    s.fragmentShader =
      'uniform sampler2D stone, meadow, field; uniform float clock, uDuskMix; uniform vec3 uSunDir, uSunCol; varying vec3 vTerrWorld;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec3 plan=texture2D(map,vMapUv).rgb;
      vec2 tileUv=vMapUv*vec2(960.,480.);
      vec2 macroUv=vMapUv*vec2(440.,220.);
      vec3 pavement=texture2D(stone,tileUv).rgb;
      vec2 gUvA=macroUv*.52;
      vec2 gUvB=mat2(0.8,-0.6,0.6,0.8)*(macroUv*.21)+vec2(0.37,0.19);
      float gMix=texture2D(field,macroUv*.0045).r;
      vec3 turfTex=mix(texture2D(meadow,gUvA).rgb,texture2D(meadow,gUvB).rgb,0.36+0.28*gMix);
      float water=smoothstep(.10,.19,plan.g-plan.r)*smoothstep(.38,.50,plan.b);
      float grass=smoothstep(.012,.055,plan.g-plan.r)*(1.-smoothstep(.34,.48,plan.b));
      float shade=texture2D(field,macroUv*.00084+vec2(clock*0.0022,clock*0.0009)).r;
      vec3 paved=pavement*(0.58+0.65*plan);
      vec3 green=turfTex*(0.72+0.48*shade)*clamp(plan.g/0.56,0.45,1.04);
      diffuseColor.rgb=mix(paved,green,grass);
      if(water>.01){
        float flow=clock*.026;
        float r1=texture2D(field,macroUv*vec2(.14,.42)-vec2(flow,flow*.3)).r;
        float r2=texture2D(field,macroUv*vec2(.09,.29)+vec2(flow*.72,-flow*.22)).r;
        float ripples=r1+r2;
        vec3 viewW=normalize(cameraPosition-vTerrWorld);
        vec3 wNorm=normalize(vec3((r1-0.5)*0.24,(1.0),(r2-0.5)*0.24));
        float fres=pow(1.-clamp(dot(viewW,wNorm),0.,1.),2.4);
        float sunSpec=pow(max(dot(reflect(-normalize(uSunDir),wNorm),viewW),0.),44.);
        vec3 deep=mix(vec3(.018,.115,.158),vec3(.014,.055,.105),uDuskMix);
        vec3 shallow=mix(vec3(.095,.34,.38),vec3(.07,.19,.28),uDuskMix);
        vec3 current=mix(deep,shallow,.48*ripples+0.12*fres);
        current+=mix(vec3(.45,.62,.68),vec3(.48,.38,.52),uDuskMix)*fres*.36;
        current+=uSunCol*sunSpec*1.25*(1.0-uDuskMix*0.35);
        current+=vec3(1.,.90,.72)*smoothstep(1.48,1.90,ripples)*1.05;
        current+=vec3(1.0,0.62,0.28)*uDuskMix*smoothstep(1.36,1.82,ripples)*0.44;
        float foam=(1.0-smoothstep(0.06,0.34,water))*smoothstep(0.55,1.25,ripples);
        current+=vec3(0.84,0.92,0.94)*foam*0.26;
        diffuseColor.rgb=mix(diffuseColor.rgb,current,water);
      }
    `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.14, water);
      `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      vec3 mapN = texture2D(normalMap, tileUv).xyz * 2.0 - 1.0;
      mapN.xy *= normalScale;
      vec3 nPert = normal + vec3(mapN.x, 0.0, mapN.y) * (0.45 * (1.0 - max(grass, water) * 0.55));
      if (water > 0.01) {
        float wf = clock * 0.032;
        float w1 = texture2D(field, macroUv * vec2(0.18, 0.46) - vec2(wf, wf * 0.35)).r - 0.5;
        float w2 = texture2D(field, macroUv * vec2(0.11, 0.31) + vec2(wf * 0.65, -wf * 0.28)).r - 0.5;
        vec3 waterNormal = normalize(vec3((w1 + w2) * 0.38, 1.0, (w1 - w2) * 0.38));
        nPert = mix(nPert, waterNormal, water);
      }
      normal = length(nPert) > 1e-4 ? normalize(nPert) : vec3(0.0, 1.0, 0.0);
      `
        )
  }
  const ground = new T.Mesh(grid, paving)
  ground.receiveShadow = true
  scene.add(ground)

  // Dedicated smooth Inn River ribbon mesh (replaces pixelated terrain-map banks with crisp animated water)
  const curve = new T.CatmullRomCurve3(river.map(([rx, rz]) => new T.Vector3(rx, 0, rz)))
  const segs = 160
  const across = 6
  const rPos = []
  const rUv = []
  const rIdx = []
  let distAcc = 0
  let prevPt = null
  const ptTmp = new T.Vector3()
  const tanTmp = new T.Vector3()
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    curve.getPoint(t, ptTmp)
    curve.getTangent(t, tanTmp)
    if (prevPt) distAcc += ptTmp.distanceTo(prevPt)
    prevPt = ptTmp.clone()
    const nx = -tanTmp.z,
      nz = tanTmp.x
    const nLen = Math.hypot(nx, nz) || 1
    const rWidth = 31 + 4.5 * Math.sin(t * river.length * 1.93)
    for (let j = 0; j <= across; j++) {
      const u = j / across
      const side = (u * 2 - 1) * rWidth
      const wx = ptTmp.x + (nx / nLen) * side
      const wz = ptTmp.z + (nz / nLen) * side
      const wy = heightAt(wx, wz) + 0.022
      rPos.push(wx, wy, wz)
      rUv.push(u, distAcc / 42)
    }
    if (i > 0) {
      const row = across + 1
      for (let j = 0; j < across; j++) {
        const a = (i - 1) * row + j
        const b = i * row + j
        rIdx.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }
  const riverGeo = new T.BufferGeometry()
  riverGeo.setAttribute('position', new T.Float32BufferAttribute(rPos, 3))
  riverGeo.setAttribute('uv', new T.Float32BufferAttribute(rUv, 2))
  riverGeo.setIndex(rIdx)
  const riverMesh = new T.Mesh(
    riverGeo,
    new T.ShaderMaterial({
      uniforms: {
        field: { value: field },
        clock,
        uSunDir: sunDir,
        uSunCol: sunCol,
        uDuskMix: duskMix,
        uMistCol: mistCol,
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexShader: `varying vec2 vUv; varying vec3 vW;
        void main(){
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `uniform sampler2D field; uniform float clock, uDuskMix; uniform vec3 uSunDir, uSunCol, uMistCol;
        varying vec2 vUv; varying vec3 vW;
        void main(){
          float bank = smoothstep(0.0, 0.13, vUv.x) * smoothstep(1.0, 0.87, vUv.x);
          if (bank <= 0.005) discard;
          float flow = clock * 0.24;
          vec2 uv1 = vec2(vUv.x * 1.9, vUv.y * 0.55 - flow);
          vec2 uv2 = vec2(vUv.x * 3.1 + 0.37, vUv.y * 0.88 - flow * 1.45);
          float r1 = texture2D(field, uv1 * 0.32).r;
          float r2 = texture2D(field, uv2 * 0.44).r;
          float rip = r1 + r2;
          vec3 viewW = normalize(cameraPosition - vW);
          vec3 wNorm = normalize(vec3((r1 - 0.5) * 0.32, 1.0, (r2 - 0.5) * 0.32));
          float fres = pow(1.0 - clamp(dot(viewW, wNorm), 0.0, 1.0), 2.8);
          float sunSpec = pow(max(dot(reflect(-normalize(uSunDir), wNorm), viewW), 0.0), 56.0);
          vec3 deep = mix(vec3(0.025, 0.145, 0.19), vec3(0.016, 0.068, 0.125), uDuskMix);
          vec3 shallow = mix(vec3(0.11, 0.38, 0.42), vec3(0.08, 0.21, 0.31), uDuskMix);
          float centerDepth = smoothstep(0.0, 0.42, min(vUv.x, 1.0 - vUv.x));
          vec3 col = mix(shallow, deep, centerDepth * 0.72) + (rip - 1.0) * 0.07;
          vec3 skyRefl = mix(vec3(0.58, 0.72, 0.78), vec3(0.54, 0.39, 0.50), uDuskMix);
          col = mix(col, skyRefl, fres * 0.54);
          col += uSunCol * sunSpec * 1.45 * (1.0 - uDuskMix * 0.3);
          col += vec3(0.98, 0.92, 0.78) * smoothstep(1.52, 1.92, rip) * 0.55;
          float foam = (1.0 - smoothstep(0.04, 0.22, min(vUv.x, 1.0 - vUv.x))) * smoothstep(0.85, 1.42, rip);
          col += vec3(0.88, 0.94, 0.96) * foam * 0.35;
          float dist = length(vW - cameraPosition);
          float fog = 1.0 - exp(-dist * dist * (0.00145 * 0.00145));
          col = mix(col, uMistCol, clamp(fog, 0.0, 0.85));
          gl_FragColor = vec4(col, bank * 0.92);
        }`,
    })
  )
  riverMesh.renderOrder = 1
  scene.add(riverMesh)

  return { background, ground, clock, eclipse, duskMix, mistCol, sunCol, sunDir, skyGolden, skyDusk }
}
