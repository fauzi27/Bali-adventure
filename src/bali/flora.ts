/** Pohon & rumput instanced dengan daun alpha, normal lembut, dan goyangan angin di vertex shader. */
import * as THREE from 'three'
import type { TreeKind, World } from './kit'
import { groundAt, HALF, inTerrace, nearestRoad, reserved, splatAt } from './map'
import { frondTex, leafTex, tuftTex } from './tex'
import { noise, rng, TAU } from './util'

export const wind = { value: 0 }

class GB {
  p: number[] = []
  n: number[] = []
  u: number[] = []
  c: number[] = []
  i: number[] = []
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, r: number, g: number, b: number) {
    this.p.push(x, y, z)
    this.n.push(nx, ny, nz)
    this.u.push(u, v)
    this.c.push(r, g, b)
    return this.p.length / 3 - 1
  }
  /** batang tirus dengan uv ke titik putih tekstur */
  tube(pts: number[][], radii: number[], col: [number, number, number], seg = 6) {
    const base = this.p.length / 3
    pts.forEach((q, k) => {
      const s = k % 2 ? 0.86 : 1.06
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU
        this.vert(q[0] + Math.cos(a) * radii[k], q[1], q[2] + Math.sin(a) * radii[k], Math.cos(a), 0.1, Math.sin(a), 0.02, 0.012, col[0] * s, col[1] * s, col[2] * s)
      }
    })
    for (let k = 0; k < pts.length - 1; k++)
      for (let i = 0; i < seg; i++) {
        const a = base + k * (seg + 1) + i
        this.i.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2)
      }
  }
  /** kartu daun menghadap keluar dari pusat tajuk */
  card(c: THREE.Vector3, s: number, dir: THREE.Vector3, roll: number, ctr: THREE.Vector3, shade: number, tint: [number, number, number] = [1, 1, 1]) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll))
    const id: number[] = []
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const v = new THREE.Vector3((a * s) / 2, (b * s) / 2, 0).applyQuaternion(q).add(c)
      const n = v.clone().sub(ctr).normalize()
      n.y += 0.35
      n.normalize()
      id.push(this.vert(v.x, v.y, v.z, n.x, n.y, n.z, 0.06 + (a + 1) * 0.44, 0.06 + (b + 1) * 0.44, shade * tint[0], shade * tint[1], shade * tint[2]))
    }
    this.i.push(id[0], id[1], id[2], id[0], id[2], id[3])
  }
  geo() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.i)
    return g
  }
}

function palmGeo(lo = false) {
  const b = new GB(), r = rng(1)
  const pts: number[][] = [], rad: number[] = []
  const K = lo ? 3 : 9
  for (let i = 0; i <= K; i++) {
    const t = i / K
    pts.push([Math.pow(t, 1.8) * 1.5, t * 9.6 - 0.4, Math.sin(t * 2) * 0.3])
    rad.push(0.26 * (1 - t * 0.5) + (i === 0 ? 0.14 : 0))
  }
  b.tube(pts, rad, [0.33, 0.24, 0.155], lo ? 4 : 6)
  const top = pts[K]
  if (!lo) for (let i = 0; i < 6; i++) {
    const a = i * 1.05
    b.tube([[top[0] + Math.cos(a) * 0.3, top[1] - 0.4, top[2] + Math.sin(a) * 0.3], [top[0] + Math.cos(a) * 0.34, top[1] - 0.15, top[2] + Math.sin(a) * 0.34], [top[0] + Math.cos(a) * 0.3, top[1] + 0.1, top[2] + Math.sin(a) * 0.3]], [0.08, 0.17, 0.05], [0.36, 0.42, 0.14], 5)
  }
  const N = lo ? 9 : 15
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + r() * 0.3
    const ring = i % 3
    const lift = [0.95, 0.4, -0.05][ring] + r() * 0.16, L = 4.1 + r() * 0.8 - (ring === 0 ? 0.6 : 0)
    const dx = Math.cos(a), dz = Math.sin(a), S = lo ? 3 : 5
    let x = 0, y = 0, el = lift
    const row: number[][] = []
    for (let k = 0; k <= S; k++) {
      const t = k / S, wd = 0.78
      const sh = 0.72 + t * 0.4
      const dip = 0.28 // penampang V
      const id: number[] = []
      for (const s of lo ? [-1, 1] : [-1, 0, 1]) {
        const px = top[0] + dx * x - dz * s * wd, pz = top[2] + dz * x + dx * s * wd
        id.push(b.vert(px, top[1] + y - Math.abs(s) * dip, pz, dx * 0.35 - dz * s * 0.3, 0.86, dz * 0.35 + dx * s * 0.3, (s + 1) / 2, 0.03 + t * 0.95, sh, sh, sh * 0.92))
      }
      row.push(id)
      x += Math.cos(el) * (L / S)
      y += Math.sin(el) * (L / S)
      el -= (0.4 + t * 0.12) * (5 / S)
    }
    for (let k = 0; k < S; k++) for (let q = 0; q < (lo ? 1 : 2); q++) b.i.push(row[k][q], row[k][q + 1], row[k + 1][q + 1], row[k][q], row[k + 1][q + 1], row[k + 1][q])
  }
  return b.geo()
}
function crown(b: GB, r: () => number, n: number, c: [number, number, number], R: [number, number, number], size: number) {
  const C = new THREE.Vector3(...c)
  const lo = C.clone().setY(c[1] - R[1] * 0.8)
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.72
    const a = i * 2.39996 + r() * 0.5
    const q = Math.sqrt(Math.max(0, 1 - y * y))
    const d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)
    const k = 0.72 + r() * 0.3
    const p = new THREE.Vector3(d.x * R[0] * k, d.y * R[1] * k, d.z * R[2] * k).add(C)
    const dir = d.clone().add(new THREE.Vector3((r() - 0.5) * 1.1, (r() - 0.2) * 0.8, (r() - 0.5) * 1.1))
    b.card(p, size * (0.8 + r() * 0.45), dir, r() * TAU, lo, 0.62 + (y + 0.72) * 0.26 + r() * 0.1)
  }
}
const BARK: [number, number, number] = [0.36, 0.28, 0.2]
function broadGeo(lo = false) {
  const b = new GB(), r = rng(2)
  b.tube([[0, -0.4, 0], [0.08, 1.4, 0], [0.02, 2.9, 0.08], [0.1, 4.6, 0]], [0.46, 0.3, 0.26, 0.14], BARK, 7)
  if (!lo) for (const [a, h, l] of [[0.4, 2.3, 2], [2.6, 2.6, 1.9], [4.4, 2.8, 1.8]]) b.tube([[0.03, h, 0.03], [Math.cos(a) * l * 0.6, h + 1, Math.sin(a) * l * 0.6], [Math.cos(a) * l, h + 1.9, Math.sin(a) * l]], [0.16, 0.11, 0.05], BARK, 5)
  crown(b, r, lo ? 11 : 34, [0, 5.1, 0], [2.7, 2, 2.7], lo ? 3.7 : 2.5)
  if (!lo) crown(b, r, 9, [0, 5.1, 0], [1.4, 1.1, 1.4], 2.6)
  return b.geo()
}
function banyanGeo(lo = false) {
  const b = new GB(), r = rng(3)
  b.tube([[0, -0.5, 0], [0, 1, 0], [0.1, 3.4, 0], [0, 6, 0]], [1.5, 0.95, 0.8, 0.4], BARK, 9)
  if (!lo) for (let i = 0; i < 16; i++) {
    const a = i * 0.77, R = 1.4 + r() * 2.8
    b.tube([[Math.cos(a) * R, 0 - 0.4, Math.sin(a) * R], [Math.cos(a) * R * 0.95, 5.6, Math.sin(a) * R * 0.95]], [0.07, 0.045], [0.42, 0.33, 0.24], 4)
  }
  crown(b, r, lo ? 18 : 52, [0, 7, 0], [5.4, 2.8, 5.4], lo ? 5 : 3.5)
  if (!lo) crown(b, r, 12, [0, 6.8, 0], [2.6, 1.4, 2.6], 3.4)
  return b.geo()
}
function frangiGeo(lo = false) {
  const b = new GB(), r = rng(4)
  const g: [number, number, number] = [0.5, 0.46, 0.4]
  b.tube([[0, -0.3, 0], [0.1, 0.9, 0], [0, 1.6, 0.1]], [0.24, 0.18, 0.16], g, 6)
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3, l = 1.3 + r() * 0.5
    b.tube([[0, 1.5, 0.08], [Math.cos(a) * l * 0.55, 2.1, Math.sin(a) * l * 0.55], [Math.cos(a) * l, 3, Math.sin(a) * l]], [0.12, 0.09, 0.06], g, 5)
  }
  crown(b, r, lo ? 8 : 22, [0, 3.2, 0], [1.9, 0.95, 1.9], lo ? 2.2 : 1.55)
  return b.geo()
}
function bushGeo(lo = false) {
  const b = new GB(), r = rng(5)
  crown(b, r, lo ? 4 : 11, [0, 0.62, 0], [0.95, 0.65, 0.95], lo ? 1.8 : 1.35)
  return b.geo()
}
function mangroveGeo(lo = false) {
  const b = new GB(), r = rng(6)
  b.tube([[0, 0.8, 0], [0.05, 2, 0], [0, 3.1, 0.05]], [0.16, 0.13, 0.07], [0.32, 0.25, 0.19], 5)
  if (!lo) for (let i = 0; i < 8; i++) {
    const a = i * 0.785, l = 0.9 + r() * 0.5
    b.tube([[Math.cos(a) * l, -1.8, Math.sin(a) * l], [Math.cos(a) * l * 0.8, 0.5, Math.sin(a) * l * 0.8], [0, 1.4, 0]], [0.05, 0.06, 0.05], [0.32, 0.25, 0.19], 4)
  }
  crown(b, r, lo ? 7 : 18, [0, 3, 0], [1.7, 1.15, 1.7], lo ? 2.6 : 1.9)
  return b.geo()
}

function leafMat(map: THREE.Texture, sway: number, aTest = 0.42) {
  const img = map.image as HTMLCanvasElement
  // titik putih di sudut untuk uv batang
  if (!(map.userData as { dot?: boolean }).dot) {
    const c = img.getContext('2d')!
    c.fillStyle = '#ffffff'
    c.fillRect(0, img.height - 12, 12, 12)
    map.userData = { dot: true }
    map.needsUpdate = true
  }
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: aTest, vertexColors: true, side: THREE.DoubleSide, roughness: 0.78, envMapIntensity: 0.7 })
  const patch = (s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
    s.uniforms.uT = wind
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz;
      float ws = position.y * position.y * ${sway.toFixed(4)};
      float ph = uT * 1.3 + ip.x * .07 + ip.z * .05;
      transformed.x += (sin(ph) + .4 * sin(ph * 2.7 + position.z)) * ws;
      transformed.z += (cos(ph * .8) * .7 + .3 * sin(ph * 3.1 + position.x)) * ws;
      #endif`,
    )
  }
  m.onBeforeCompile = (s) => {
    patch(s)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
  }
  return m
}

interface Kind { hi: THREE.InstancedMesh; lo: THREE.InstancedMesh; m: Float32Array; c: Float32Array; n: number }
export class Flora {
  private kinds: Kind[] = []
  private tuft!: THREE.InstancedMesh
  private readonly G = 47
  private readonly S = 1.55
  private lastI = 1e9
  private lastJ = 1e9
  private lx = 1e9
  private lz = 1e9
  private la = 9
  private lf = 0
  grassOn = true
  /** radius detail penuh */
  near = 70
  count = 0
  constructor(w: World) {
    const def: Record<TreeKind, [(lo?: boolean) => THREE.BufferGeometry, THREE.Material]> = {
      palm: [palmGeo, leafMat(frondTex(), 0.0022, 0.35)],
      broad: [broadGeo, leafMat(leafTex(), 0.0025)],
      banyan: [banyanGeo, leafMat(leafTex(), 0.0012)],
      frangi: [frangiGeo, leafMat(leafTex('#fff3ee'), 0.005)],
      bush: [bushGeo, leafMat(leafTex(), 0.02)],
      mangrove: [mangroveGeo, leafMat(leafTex(), 0.004)],
    }
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(55)
    for (const kind of Object.keys(def) as TreeKind[]) {
      const q = w.trees.filter((t) => t.k === kind)
      if (!q.length) continue
      const m = new Float32Array(q.length * 16), cc = new Float32Array(q.length * 3)
      q.forEach((t, i) => {
        o.position.set(t.x, t.y, t.z)
        o.rotation.set(0, r() * TAU, 0)
        o.scale.set(t.s, t.s * (0.9 + r() * 0.25), t.s)
        o.updateMatrix()
        o.matrix.toArray(m, i * 16)
        const v = 0.85 + r() * 0.3
        cc.set(kind === 'palm' ? [v, v, v * 0.95] : [v * (0.92 + r() * 0.24), v, v * 0.9], i * 3)
      })
      const mk = (lo: boolean) => {
        const x = new THREE.InstancedMesh(def[kind][0](lo), def[kind][1], q.length)
        x.setColorAt(0, c)
        x.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        x.instanceColor!.setUsage(THREE.DynamicDrawUsage)
        x.frustumCulled = false
        x.castShadow = !lo
        x.receiveShadow = !lo && kind !== 'palm'
        x.count = 0
        w.scene.add(x)
        return x
      }
      this.kinds.push({ hi: mk(false), lo: mk(true), m, c: cc, n: q.length })
      this.count += q.length
    }
    // rumput di sekitar pemain
    const b = new GB()
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI
      const x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62
      const q = [b.vert(-x, 0, -z, 0, 1, 0, 0, 0, 0.6, 0.6, 0.6), b.vert(x, 0, z, 0, 1, 0, 1, 0, 0.6, 0.6, 0.6), b.vert(x, 0.72, z, 0, 1, 0, 1, 1, 1.08, 1.08, 1.05), b.vert(-x, 0.72, -z, 0, 1, 0, 0, 1, 1.08, 1.08, 1.05)]
      b.i.push(q[0], q[1], q[2], q[0], q[2], q[3])
    }
    const tm = leafMat(tuftTex('grass'), 0.09, 0.4)
    tm.envMapIntensity = 0.25
    tm.roughness = 1
    this.tuft = new THREE.InstancedMesh(b.geo(), tm, this.G * this.G)
    this.tuft.frustumCulled = false
    this.tuft.receiveShadow = true
    for (let i = 0; i < this.G * this.G; i++) this.tuft.setColorAt(i, c.setRGB(1, 1, 1))
    w.scene.add(this.tuft)
  }
  /** pilih pohon: dekat = detail penuh, jauh = versi ringan dan hanya yang di depan kamera */
  private pick(px: number, pz: number, cam: number, far: number) {
    const N2 = this.near * this.near, F2 = far * far
    const fx = Math.sin(cam), fz = Math.cos(cam)
    for (const k of this.kinds) {
      const hm = k.hi.instanceMatrix.array as Float32Array, hc = k.hi.instanceColor!.array as Float32Array
      const lm = k.lo.instanceMatrix.array as Float32Array, lc = k.lo.instanceColor!.array as Float32Array
      let h = 0, l = 0
      for (let i = 0; i < k.n; i++) {
        const dx = k.m[i * 16 + 12] - px, dz = k.m[i * 16 + 14] - pz, d2 = dx * dx + dz * dz
        if (d2 > F2) continue
        if (d2 < N2) {
          for (let q = 0; q < 16; q++) hm[h * 16 + q] = k.m[i * 16 + q]
          hc[h * 3] = k.c[i * 3]; hc[h * 3 + 1] = k.c[i * 3 + 1]; hc[h * 3 + 2] = k.c[i * 3 + 2]
          h++
        } else {
          if ((dx * fx + dz * fz) < 0.28 * Math.sqrt(d2)) continue
          for (let q = 0; q < 16; q++) lm[l * 16 + q] = k.m[i * 16 + q]
          lc[l * 3] = k.c[i * 3]; lc[l * 3 + 1] = k.c[i * 3 + 1]; lc[l * 3 + 2] = k.c[i * 3 + 2]
          l++
        }
      }
      for (const [x, n] of [[k.hi, h], [k.lo, l]] as [THREE.InstancedMesh, number][]) {
        x.count = n
        x.visible = n > 0
        if (!n) continue
        x.instanceMatrix.clearUpdateRanges()
        x.instanceMatrix.addUpdateRange(0, n * 16)
        x.instanceMatrix.needsUpdate = true
        x.instanceColor!.clearUpdateRanges()
        x.instanceColor!.addUpdateRange(0, n * 3)
        x.instanceColor!.needsUpdate = true
      }
    }
  }
  update(px: number, pz: number, far: number, t: number, cam = 0) {
    wind.value = t
    if (Math.abs(px - this.lx) > 5 || Math.abs(pz - this.lz) > 5 || Math.cos(cam - this.la) < 0.985 || far !== this.lf) {
      this.lx = px
      this.lz = pz
      this.la = cam
      this.lf = far
      this.pick(px, pz, cam, far)
    }
    this.tuft.visible = this.grassOn
    if (!this.grassOn) return
    const { G, S } = this
    const ci = Math.round(px / S), cj = Math.round(pz / S)
    if (ci === this.lastI && cj === this.lastJ) return
    const h = G >> 1
    const m = this.tuft.instanceMatrix.array as Float32Array
    const col = this.tuft.instanceColor!.array as Float32Array
    let ch = false
    for (let j = cj - h; j <= cj + h; j++)
      for (let i = ci - h; i <= ci + h; i++) {
        if (Math.abs(i - this.lastI) <= h && Math.abs(j - this.lastJ) <= h) continue
        ch = true
        const k = (((j % G) + G) % G) * G + (((i % G) + G) % G)
        const n1 = noise(i * 3.17, j * 5.71), n2 = noise(i * 7.3 + 9, j * 2.9)
        const x = (i + n1 * 0.6) * S, z = (j + n2 * 0.6) * S
        let s = 0, rice = false
        const ter = inTerrace(x, z, -6)
        if (ter || (splatAt(x, z, 0) < 0.35 && splatAt(x, z, 1) < 0.3 && splatAt(x, z, 3) < 0.4 && !reserved(x, z, -4))) {
          const q = nearestRoad(x, z, 16)
          if (!q || q.dist > HALF[q.edge.kind] + 3) {
            rice = ter || splatAt(x, z, 2) > 0.45
            s = rice ? 0.95 + n1 * 0.2 : noise(x / 9, z / 9) > -0.25 ? 0.62 + n2 * 0.34 : 0
          }
        }
        const y = s ? groundAt(x, z) - 0.04 : -50
        const a = n1 * 3, cs = Math.cos(a) * s, sn = Math.sin(a) * s
        const o = k * 16
        m[o] = cs; m[o + 1] = 0; m[o + 2] = -sn; m[o + 3] = 0
        m[o + 4] = 0; m[o + 5] = s; m[o + 6] = 0; m[o + 7] = 0
        m[o + 8] = sn; m[o + 9] = 0; m[o + 10] = cs; m[o + 11] = 0
        m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1
        const v = 0.8 + n2 * 0.16
        col[k * 3] = rice ? v * 1.12 : v * 0.66; col[k * 3 + 1] = rice ? v * 1.12 : v * 0.86; col[k * 3 + 2] = rice ? v * 0.6 : v * 0.42
      }
    this.lastI = ci
    this.lastJ = cj
    if (ch) {
      this.tuft.instanceMatrix.needsUpdate = true
      this.tuft.instanceColor!.needsUpdate = true
    }
  }
}
