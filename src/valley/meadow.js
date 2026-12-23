import * as T from 'three'
import { canvasTexture, random } from './geometry.js'

// A small, camera-relative patch of meadow. Wrap each tuft independently;
// the normal map-scale terrain and the roads remain anchored to the ground.
export function meadow(scene, ground, clock) {
  const rand = random(18)
  const texture = canvasTexture(256, 128, (c) => {
    for (let i = 0; i < 174; i++) {
      const x = 18 + rand() * 218,
        y = 127 - rand() * 12
      const shade = rand()
      const a = rand() * 32 - 16,
        h = (23 + rand() * 81) * Math.sin((Math.PI * x) / 256)
      c.beginPath()
      c.moveTo(x - 3, y)
      c.quadraticCurveTo(x, y - h * 0.7, x + a, y - h)
      c.quadraticCurveTo(x + 3, y - h * 0.7, x + 2, y)
      c.closePath()
      const g = c.createLinearGradient(0, y - h, 0, y)
      g.addColorStop(1, '#455221')
      g.addColorStop(0, shade < 0.5 ? '#b3b64c' : shade < 0.91 ? '#6c8c38' : '#dac274')
      c.fillStyle = g
      c.fill()
      if (rand() < 0.025) {
        c.beginPath()
        c.ellipse(x + a, y - h, 4, 6, 0, 0, Math.PI * 2)
        c.fillStyle = shade < 0.5 ? '#f6deb3' : '#e69b4c'
        c.fill()
      }
    }
  })
  texture.wrapS = texture.wrapT = T.ClampToEdgeWrapping
  texture.anisotropy = 1
  const offsets = []
  for (let i = 0; i < 56; i++) for (let j = 0; j < 56; j++) offsets.push(i + rand(), j + rand(), 0.5 + rand() * 0.65)
  const base = new T.PlaneGeometry(1, 1)
  const geo = new T.InstancedBufferGeometry()
  geo.index = base.index
  geo.attributes = base.attributes
  geo.instanceCount = offsets.length / 3
  geo.setAttribute('offset', new T.InstancedBufferAttribute(new Float32Array(offsets), 3))
  const { widthSegments: nx, heightSegments: nz } = ground.geometry.parameters
  const heights = new T.DataTexture(new Float32Array((nx + 1) * (nz + 1)), nx + 1, nz + 1, T.RedFormat, T.FloatType)
  for (let i = 0; i < heights.image.data.length; i++)
    heights.image.data[i] = ground.geometry.attributes.position.getY(i)
  heights.needsUpdate = true
  const mat = new T.MeshLambertMaterial({ map: texture, alphaTest: 0.37, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.uniforms.terrain = { value: ground.material.map }
    shader.uniforms.heights = { value: heights }
    shader.vertexShader =
      `
      attribute vec3 offset;
      uniform sampler2D terrain;
      uniform sampler2D heights;
      uniform float clock;
      // Use the very same diagonal as PlaneGeometry, even on steep slopes.
      float floorLevel(vec2 uv) {
        vec2 st=uv*vec2(textureSize(heights,0)-1);
        ivec2 ij=ivec2(floor(st));
        vec2 f=fract(st);
        float b=texelFetch(heights,ij+ivec2(1,0),0).r;
        float c=texelFetch(heights,ij+ivec2(0,1),0).r;
        if(f.x+f.y<1.)return dot(vec2(b,c),f)+(1.-f.x-f.y)*texelFetch(heights,ij,0).r;
        return dot(vec2(b,c),1.-f)+(f.x+f.y-1.)*texelFetch(heights,ij+ivec2(1,1),0).r;
      }
    ` +
      shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace(
        '#include <begin_vertex>',
        `
        vec2 xz=offset.xy+56.*floor((cameraPosition.xz-offset.xy+28.)/56.);
        vec2 uv0=(xz+vec2(2260.,680.))/vec2(3200.,1600.);
        vec3 plan=texture2D(terrain,vec2(uv0.x,1.-uv0.y)).rgb;
        float density=(1.-smoothstep(.085,.14,plan.b))*smoothstep(.1,.19,plan.g);
        float scale=(1.-smoothstep(15.,26.,distance(cameraPosition.xz,xz)))*offset.z*density;
        float y=floorLevel(uv0);
        float gust = sin(clock*1.4 + xz.x*0.09 + xz.y*0.07) * 0.5 + 0.5;
        float flutter=(.085 + .11*gust)*sin(2.4*clock+xz.x*.58+xz.y*.41);
        vec2 side=vec2(viewMatrix[0][0],viewMatrix[2][0]);
        xz+=side*(position.x*1.35+flutter*uv.y)*scale;
        vec3 transformed=vec3(xz.x,y-.1+uv.y*scale*.72,xz.y);
      `
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=gl_FrontFacing?normal:-normal;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(0.78,0.82,0.74), vec3(1.16,1.12,0.92), vMapUv.y);')
  }
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}
