/** Medan, laut, dan langit. */
import * as THREE from 'three'
import { CELL, H, inTerrace, NX, NZ, splat, X0, X1, Z0 } from './map'
import { cloudNoise, terrainTex } from './tex'

export function buildTerrain(scene: THREE.Scene) {
  const T = terrainTex()
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, envMapIntensity: 0.55 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tG: { value: T.grass }, tS: { value: T.sand }, tR: { value: T.rock }, tP: { value: T.paddy }, tD: { value: T.dirt }, tN: { value: cloudNoise().map } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS; varying vec3 vW; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS; vW = position; vWN = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vS; varying vec3 vW; varying vec3 vWN; uniform sampler2D tG, tS, tR, tP, tD, tN;')
      .replace('#include <map_fragment>', `
        vec2 w = vW.xz;
        float mac = texture2D(tN, w / 230.).r;
        float mic = texture2D(tN, w / 37.).r;
        vec3 g = texture2D(tG, w / 5.5).rgb;
        g = mix(g, texture2D(tG, w.yx / 31.).rgb, .38);
        g *= mix(vec3(.72, .86, .6), vec3(1.42, 1.24, .92), smoothstep(.3, .72, mac));
        vec3 sa = texture2D(tS, w / 6.5).rgb * (.86 + mic * .3);
        sa *= mix(vec3(.6, .56, .5), vec3(1.), smoothstep(.15, 1.05, vW.y + mic * .5));
        vec3 an = abs(vWN); an = an * an; an /= (an.x + an.y + an.z);
        vec3 ro = texture2D(tR, vec2(w.x, vW.y) / 13.).rgb * an.z + texture2D(tR, vec2(w.y, vW.y) / 13.).rgb * an.x + texture2D(tR, w / 13.).rgb * an.y;
        float lime = smoothstep(640., 780., w.y);
        ro = mix(ro * 1.25, ro * .62 + vec3(.44, .37, .25), lime);
        ro *= mix(vec3(.55, .54, .52), vec3(1.25, 1.2, 1.1), smoothstep(-1., 7., vW.y + mic * 5.));
        vec3 pa = texture2D(tP, w / 58.).rgb;
        pa = mix(pa, texture2D(tP, w / 58.).rgb * texture2D(tG, w / 4.).rgb * 2.6, .5);
        vec3 di = texture2D(tD, w / 6.).rgb;
        float n2 = (texture2D(tN, w / 9.).r - .5) * .55;
        vec3 c = g;
        c = mix(c, di, smoothstep(.3, .6, vS.a + n2));
        c = mix(c, pa, smoothstep(.35, .6, vS.b + n2 * .3));
        c = mix(c, sa, smoothstep(.3, .62, vS.r + n2));
        c = mix(c, ro, smoothstep(.28, .62, vS.g + n2));
        diffuseColor.rgb *= c;`)
  }
  const CX = 45, CZ = 47
  // normal halus dari grid penuh
  const nrm = (i: number, j: number) => {
    const a = H[j * NX + Math.max(0, i - 1)], b = H[j * NX + Math.min(NX - 1, i + 1)], c = H[Math.max(0, j - 1) * NX + i], d = H[Math.min(NZ - 1, j + 1) * NX + i]
    const v = new THREE.Vector3((a - b) / (2 * CELL), 1, (c - d) / (2 * CELL))
    return v.normalize()
  }
  for (let cj = 0; cj < NZ - 1; cj += CZ)
    for (let ci = 0; ci < NX - 1; ci += CX) {
      const nx = Math.min(CX, NX - 1 - ci), nz = Math.min(CZ, NZ - 1 - cj)
      let mx = -99
      const P: number[] = [], N: number[] = [], S: number[] = [], I: number[] = []
      for (let j = 0; j <= nz; j++)
        for (let i = 0; i <= nx; i++) {
          const q = (cj + j) * NX + ci + i
          const n = nrm(ci + i, cj + j)
          P.push(X0 + (ci + i) * CELL, H[q], Z0 + (cj + j) * CELL)
          N.push(n.x, n.y, n.z)
          S.push(splat[q * 4] / 255, splat[q * 4 + 1] / 255, splat[q * 4 + 2] / 255, splat[q * 4 + 3] / 255)
          mx = Math.max(mx, H[q])
        }
      if (mx < -9) continue
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          const x = X0 + (ci + i + 0.5) * CELL, z = Z0 + (cj + j + 0.5) * CELL
          if (inTerrace(x, z)) continue
          const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1
          I.push(a, c, b, b, c, d)
        }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
      g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4))
      g.setIndex(I)
      const mesh = new THREE.Mesh(g, m)
      mesh.receiveShadow = true
      mesh.matrixAutoUpdate = false
      scene.add(mesh)
    }
}

/** siluet samar Pulau Jawa (barat) dan Pulau Lombok/Rinjani (timur) di seberang selat */
export function buildFarLand(scene: THREE.Scene) {
  const m = new THREE.MeshStandardMaterial({ color: '#6b8568', roughness: 1 })
  const strip = (x0: number, x1: number, z0: number, z1: number, nx: number, nz: number, h: (x: number, z: number) => number) => {
    const g = new THREE.PlaneGeometry(1, 1, nx, nz).rotateX(-Math.PI / 2)
    const P = g.attributes.position
    for (let i = 0; i < P.count; i++) {
      const x = x0 + (P.getX(i) + 0.5) * (x1 - x0), z = z0 + (P.getZ(i) + 0.5) * (z1 - z0)
      P.setXYZ(i, x, h(x, z), z)
    }
    g.computeVertexNormals()
    const o = new THREE.Mesh(g, m)
    o.frustumCulled = false
    scene.add(o)
  }
  // Pulau Jawa di barat Selat Bali (Banyuwangi / Kawah Ijen)
  strip(X0 - 1900, X0 - 380, -3400, -400, 18, 28, (x, z) => {
    const fx = Math.max(0, Math.min(1, (X0 - 380 - x) / 900))
    const fz = Math.sin(Math.max(0, Math.min(1, (z + 3400) / 3000)) * Math.PI)
    const peak = 180 * Math.exp(-((x - (X0 - 1350)) ** 2 + (z + 2050) ** 2) / (2 * 520 * 520))
    return -2 + (fx * fz * 68 + peak) + Math.sin(z / 240) * 14 * fx
  })
  // Pulau Lombok & Gunung Rinjani di timur Selat Lombok
  strip(X1 + 650, X1 + 2400, -3200, 1200, 18, 28, (x, z) => {
    const fx = Math.max(0, Math.min(1, (x - (X1 + 650)) / 950))
    const fz = Math.sin(Math.max(0, Math.min(1, (z + 3200) / 4400)) * Math.PI)
    const rinjani = 250 * Math.exp(-((x - (X1 + 1650)) ** 2 + (z + 1150) ** 2) / (2 * 640 * 640))
    return -2 + (fx * fz * 75 + rinjani) + Math.cos(z / 280) * 16 * fx
  })
}

export const skyU = {
  top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() },
  night: { value: 0 }, t: { value: 0 }, cloudC: { value: new THREE.Color() }, cloudD: { value: new THREE.Color() }, sunset: { value: 0 },
}
export function buildSky(scene: THREE.Scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true,
    uniforms: { ...skyU, tN: { value: cloudNoise().map } } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `
      uniform vec3 top, bot, sun, sunC, cloudC, cloudD; uniform float night, t, sunset; uniform sampler2D tN; varying vec3 d;
      float h31(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 v = normalize(d);
        float y = max(v.y, 0.);
        vec3 c = mix(bot, top, pow(y, .52));
        float s = max(dot(v, sun), 0.);
        c += sunC * (pow(s, 7.) * .16 + pow(s, 60.) * .32) * (1. - night * .8);
        // semburat senja di cakrawala barat
        c = mix(c, vec3(1., .42, .16), sunset * pow(max(dot(normalize(v.xz + 1e-4), normalize(sun.xz + 1e-4)), 0.), 2.) * exp(-y * 5.) * .75);
        c += mix(sunC * 9., vec3(1.4, 1.5, 1.7), night) * smoothstep(.9994, .9997, s);
        if (night > .1 && v.y > .02) { vec3 q = floor(v * 260.); float st = step(.9972, h31(q)); c += st * night * smoothstep(.02, .3, v.y) * (.5 + .5 * sin(t * 2. + h31(q + 3.) * 40.)); }
        if (v.y > .015) {
          vec2 p = v.xz / (v.y + .16);
          float a = texture2D(tN, p * .055 + t * .0011).r;
          float b = texture2D(tN, p * .17 - t * .0017).r;
          float n = a * .72 + b * .36;
          float cv = smoothstep(.52, .76, n) * smoothstep(.015, .16, v.y);
          float lit = smoothstep(.5, .95, texture2D(tN, (p + sun.xz * .35) * .055 + t * .0011).r * .72 + b * .3);
          vec3 cc = mix(cloudC, cloudD, lit) + sunC * pow(s, 9.) * .55;
          c = mix(c, cc, cv * .92);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), mat)
  m.frustumCulled = false
  m.renderOrder = -10
  scene.add(m)
  return m
}

export const seaU = { t: { value: 0 }, fogC: { value: new THREE.Color() }, fogN: { value: 200 }, fogF: { value: 1200 }, sunI: { value: 1 } }
export function buildSea(scene: THREE.Scene, isWebGL2 = true) {
  // tekstur kedalaman dari grid medan
  const data = new Uint8Array(NX * NZ)
  for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, (H[i] + 13) * 17))
  const dt = new THREE.DataTexture(data, NX, NZ, isWebGL2 ? THREE.RedFormat : THREE.LuminanceFormat)
  dt.magFilter = dt.minFilter = THREE.LinearFilter
  dt.wrapS = dt.wrapT = THREE.ClampToEdgeWrapping
  dt.generateMipmaps = false
  dt.unpackAlignment = 1
  dt.needsUpdate = true
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...skyU, ...seaU, tD: { value: dt }, tN: { value: cloudNoise().normalMap }, tC: { value: cloudNoise().map }, org: { value: new THREE.Vector4(X0, Z0, (NX - 1) * CELL, (NZ - 1) * CELL) } } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `
      uniform vec3 top, bot, sun, sunC, fogC; uniform float t, night, fogN, fogF, sunset; uniform sampler2D tD, tN, tC; uniform vec4 org; varying vec3 w;
      void main(){
        vec2 q = (w.xz - org.xy) / org.zw;
        float inb = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
        float h = mix(-13., texture2D(tD, q).r * 15. - 13., inb);
        float dep = max(0., -h);
        vec3 V = cameraPosition - w; float dist = length(V); V /= dist;
        vec3 n1 = texture2D(tN, w.xz / 23. + vec2(t * .021, t * .013)).xyz * 2. - 1.;
        vec3 n2 = texture2D(tN, w.zx / 9. - vec2(t * .035, -t * .027)).xyz * 2. - 1.;
        vec3 n3 = texture2D(tN, w.xz / 90. + t * .006).xyz * 2. - 1.;
        vec2 nn = (n1.xy + n2.xy * .7 + n3.xy) * mix(.32, .1, smoothstep(40., 600., dist));
        vec3 N = normalize(vec3(nn.x, 1., nn.y));
        float day = 1. - night * .86;
        vec3 sh = vec3(.2, .74, .68), md = vec3(.03, .4, .52), dp = vec3(.012, .14, .27);
        vec3 col = mix(sh, md, smoothstep(.2, 3.4, dep));
        col = mix(col, dp, smoothstep(3., 11., dep)) * day;
        float F = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 R = reflect(-V, N); R.y = abs(R.y);
        vec3 sky = mix(bot, top, pow(R.y, .5));
        sky = mix(sky, vec3(1., .5, .22), sunset * .5 * pow(max(dot(normalize(R.xz), normalize(sun.xz + 1e-4)), 0.), 3.));
        col = mix(col, sky, clamp(F, 0., .85));
        float sp = pow(max(dot(normalize(V + sun), N), 0.), 260.);
        col += sunC * sp * 2.6 * step(0., sun.y + .06);
        float glit = pow(max(dot(R, sun), 0.), 40.);
        col += sunC * glit * .28;
        // gulungan ombak menuju pantai & buih
        float ns = texture2D(tC, w.xz / 26. + t * .012).r;
        float nf = texture2D(tC, w.xz / 6. - t * .03).r;
        float ph = dep * 1.35 + t * .42 + ns * 1.5;
        float fr = fract(ph);
        float band = smoothstep(.0, .06, fr) * (1. - smoothstep(.06, .46, fr));
        float zone = smoothstep(3.6, .9, dep) * inb;
        float foam = band * zone * smoothstep(.28, .62, nf + band * .24);
        foam += smoothstep(.42, .0, dep) * inb * smoothstep(.34, .6, nf + .12 * sin(t + ns * 9.));
        foam += smoothstep(.74, .86, nf * .6 + ns * .5) * .22 * smoothstep(500., 100., dist);
        foam = clamp(foam, 0., 1.);
        col = mix(col, vec3(.94, .97, .98) * (day * .95 + .03) * mix(vec3(1.), vec3(1., .82, .68), sunset * .6), foam);
        float al = mix(smoothstep(.0, 1.1, dep) * .62 + .16, 1., smoothstep(.8, 4.2, dep));
        al = clamp(max(al, max(foam, F * .9)), 0., 1.);
        float fg = smoothstep(fogN, fogF, dist);
        col = mix(col, fogC, fg);
        gl_FragColor = vec4(col, mix(al, 1., fg));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), mat)
  m.renderOrder = 2
  m.frustumCulled = false
  scene.add(m)
  // dasar laut dalam agar tidak tembus ke langit di luar grid
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a3a55' }))
  bed.position.y = -9.5
  scene.add(bed)
  return m
}
