/**
 * Penyusun geometri statis: semua bagian bangunan ditulis langsung ke buffer per sel (240 m) dan per material,
 * sehingga ribuan detail hanya menjadi sedikit draw call dan sel yang jauh bisa disembunyikan.
 */
import * as THREE from 'three'
import { SIGN_COLS, SIGN_ROWS, signIndex, TX } from './tex'
import { TAU } from './util'

export type Mat =
  | 'plain' | 'plaster' | 'brick' | 'lime' | 'paras' | 'stone' | 'tile' | 'ijuk' | 'alang' | 'wood' | 'metal' | 'gold' | 'copper' | 'glass'
  | 'facade' | 'shop' | 'poleng' | 'pave' | 'concrete' | 'glow' | 'sign' | 'road4' | 'road2' | 'toll' | 'asphalt' | 'walk'

/** meter per ulangan tekstur */
const SCALE: Partial<Record<Mat, number>> = { plaster: 4, brick: 1.7, lime: 9, paras: 2.6, stone: 2.6, tile: 2.2, ijuk: 2, alang: 2.2, wood: 2, poleng: 0.7, pave: 3.2, concrete: 5, asphalt: 5, copper: 4, facade: 6.4, shop: 12 }
const mats = new Map<Mat, THREE.Material>()
export function matFor(m: Mat): THREE.Material {
  let r = mats.get(m)
  if (r) return r
  if (m === 'glow') r = new THREE.MeshBasicMaterial({ vertexColors: true })
  else if (m === 'glass') r = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.75, envMapIntensity: 1.5 })
  else if (m === 'metal') r = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 })
  else if (m === 'gold') r = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.4, emissive: '#c98a2a', emissiveIntensity: 0 })
  else if (m === 'copper') {
    const t = TX.stone()
    r = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, emissive: '#4f9a86', emissiveIntensity: 0, normalMap: t.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) })
  } else if (m === 'plain') r = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })
  else {
    const t = TX[m]()
    r = new THREE.MeshStandardMaterial({
      vertexColors: true, map: t.map, normalMap: t.normalMap ?? null,
      roughness: m === 'facade' ? 0.35 : m === 'sign' ? 0.5 : 0.88,
      metalness: m === 'facade' ? 0.15 : 0,
      emissive: m === 'facade' || m === 'shop' || m === 'sign' ? '#ffc98a' : '#000000',
      emissiveMap: m === 'facade' || m === 'shop' || m === 'sign' ? t.map : null,
      emissiveIntensity: 0,
    })
  }
  mats.set(m, r)
  return r
}
export function setNight(n: number) {
  for (const m of ['facade', 'shop', 'sign'] as Mat[]) {
    const x = mats.get(m) as THREE.MeshStandardMaterial | undefined
    if (x) x.emissiveIntensity = n * (m === 'facade' ? 0.5 : 0.75)
  }
  for (const [m, k] of [['copper', 0.2], ['gold', 0.4]] as [Mat, number][]) {
    const x = mats.get(m) as THREE.MeshStandardMaterial | undefined
    if (x) x.emissiveIntensity = n * k
  }
  const g = mats.get('glow') as THREE.MeshBasicMaterial | undefined
  if (g) g.color.setScalar(0.75 + n * 1.1)
}

class Buf {
  p = new Float32Array(3072)
  n = new Float32Array(3072)
  u = new Float32Array(2048)
  c = new Float32Array(3072)
  idx: number[] = []
  v = 0
  grow(k: number) {
    if ((this.v + k) * 3 <= this.p.length) return
    const g = (a: Float32Array, len: number) => {
      const b = new Float32Array(len)
      b.set(a)
      return b
    }
    const L = Math.max(this.p.length * 2, (this.v + k) * 3)
    const l2 = Math.ceil((L / 3) * 2)
    this.p = g(this.p, L)
    this.n = g(this.n, L)
    this.c = g(this.c, L)
    this.u = g(this.u, l2)
  }
}

export const CELLW = 360
export interface Cell { group: THREE.Group; x: number; z: number; fine: boolean }

export class Batch {
  private cells = new Map<string, Map<Mat, Buf>>()
  tris = 0
  /** fine = bagian kecil yang hanya digambar di dekat pemain */
  buf(x: number, z: number, m: Mat, fine = false) {
    const W = fine ? CELLW / 3 : CELLW
    const k = Math.floor(x / W) + ',' + Math.floor(z / W) + (fine ? ',f' : '')
    let c = this.cells.get(k)
    if (!c) this.cells.set(k, (c = new Map()))
    let b = c.get(m)
    if (!b) c.set(m, (b = new Buf()))
    return b
  }
  build(scene: THREE.Scene): Cell[] {
    const out: Cell[] = []
    for (const [k, c] of this.cells) {
      const [i, j] = k.split(',').map(Number)
      const fine = k.endsWith('f'), W = fine ? CELLW / 3 : CELLW
      const group = new THREE.Group()
      for (const [m, b] of c) {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.BufferAttribute(b.p.slice(0, b.v * 3), 3))
        g.setAttribute('normal', new THREE.BufferAttribute(b.n.slice(0, b.v * 3), 3))
        g.setAttribute('uv', new THREE.BufferAttribute(b.u.slice(0, b.v * 2), 2))
        g.setAttribute('color', new THREE.BufferAttribute(b.c.slice(0, b.v * 3), 3))
        g.setIndex(b.idx)
        this.tris += b.idx.length / 3
        const mesh = new THREE.Mesh(g, matFor(m))
        const flat = m === 'road2' || m === 'road4' || m === 'asphalt' || m === 'walk' || m === 'pave' || m === 'glow'
        mesh.castShadow = !flat
        mesh.receiveShadow = m !== 'glow'
        mesh.matrixAutoUpdate = false
        group.add(mesh)
      }
      group.matrixAutoUpdate = false
      scene.add(group)
      out.push({ group, x: (i + 0.5) * W, z: (j + 0.5) * W, fine })
    }
    this.cells.clear()
    return out
  }
}

/** kotak tabrakan berorientasi bebas */
export interface OBB { x: number; z: number; hw: number; hd: number; c: number; s: number; y0: number; y1: number }
export interface Circ { x: number; z: number; r: number; y1: number }

const _c = new THREE.Color()
const _v = new THREE.Vector3()
const _n = new THREE.Vector3()
const _nm = new THREE.Matrix3()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _m = new THREE.Matrix4()
const BOXF: [number[], number[], number[], number, number][] = [
  // normal, u-axis, v-axis, indeks dimensi u, v
  [[1, 0, 0], [0, 0, -1], [0, 1, 0], 2, 1],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 2, 1],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1], 0, 2],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1], 0, 2],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0], 0, 1],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 0, 1],
]
type Rot = { rx?: number; ry?: number; rz?: number }
const geoCache = new Map<string, THREE.BufferGeometry>()
const cg = (k: string, f: () => THREE.BufferGeometry) => {
  let g = geoCache.get(k)
  if (!g) geoCache.set(k, (g = f()))
  return g
}

/** Pena bangunan: koordinat lokal, y = 0 di lantai; `y` pada box/cyl adalah sisi bawah. */
export class Pen {
  m = new THREE.Matrix4()
  private stack: THREE.Matrix4[] = []
  constructor(public b: Batch, public cols: OBB[], public x: number, public y: number, public z: number, public ry = 0) {
    this.m.makeRotationY(ry).setPosition(x, y, z)
  }
  push(x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0) {
    this.stack.push(this.m.clone())
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)))
    return this
  }
  pop() {
    this.m = this.stack.pop()!
    return this
  }
  private get scale() {
    const e = this.m.elements
    return Math.hypot(e[0], e[1], e[2])
  }
  world(x: number, y: number, z: number) {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.m)
  }
  private local(x: number, y: number, z: number, r?: Rot) {
    if (!r) return _m.copy(this.m).multiply(new THREE.Matrix4().makeTranslation(x, y, z))
    _q.setFromEuler(_e.set(r.rx ?? 0, r.ry ?? 0, r.rz ?? 0))
    return _m.copy(this.m).multiply(new THREE.Matrix4().compose(_v.set(x, y, z), _q, new THREE.Vector3(1, 1, 1)))
  }
  box(mat: Mat, w: number, h: number, d: number, x: number, y: number, z: number, col: string | number = '#ffffff', r?: Rot, uvs = 1) {
    const M = this.local(x, y + h / 2, z, r)
    _nm.setFromMatrix4(M)
    const sm = this.scale, d0 = Math.max(w, h, d) * sm, d2 = Math.min(w, h, d) * sm, d1 = (w + h + d) * sm - d0 - d2
    const b = this.b.buf(M.elements[12], M.elements[14], mat, mat !== 'glow' && (d0 < 1.3 || d1 < 0.5))
    _c.set(col)
    const sc = uvs / (SCALE[mat] ?? 2)
    const D = [w, h, d]
    b.grow(24)
    for (const [n, ua, va, ui, vi] of BOXF) {
      const v0 = b.v
      _n.set(n[0], n[1], n[2]).applyMatrix3(_nm).normalize()
      for (let k = 0; k < 4; k++) {
        const su = k === 1 || k === 2 ? 0.5 : -0.5, sv = k > 1 ? 0.5 : -0.5
        _v.set((n[0] / 2 + ua[0] * su + va[0] * sv) * w, (n[1] / 2 + ua[1] * su + va[1] * sv) * h, (n[2] / 2 + ua[2] * su + va[2] * sv) * d).applyMatrix4(M)
        const i = b.v++
        b.p[i * 3] = _v.x; b.p[i * 3 + 1] = _v.y; b.p[i * 3 + 2] = _v.z
        b.n[i * 3] = _n.x; b.n[i * 3 + 1] = _n.y; b.n[i * 3 + 2] = _n.z
        b.c[i * 3] = _c.r; b.c[i * 3 + 1] = _c.g; b.c[i * 3 + 2] = _c.b
        b.u[i * 2] = (su + 0.5) * D[ui] * sc; b.u[i * 2 + 1] = (sv + 0.5) * D[vi] * sc
      }
      b.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3)
    }
    return this
  }
  /** geometri bebas; uv bawaan dikali (su, sv) */
  geo(mat: Mat, g: THREE.BufferGeometry, x: number, y: number, z: number, col: string | number = '#ffffff', r?: Rot, s: [number, number, number] = [1, 1, 1], su = 1, sv = 1) {
    const M = this.local(x, y, z, r).multiply(new THREE.Matrix4().makeScale(s[0], s[1], s[2]))
    _nm.getNormalMatrix(M)
    g.boundingBox ?? g.computeBoundingBox()
    const bb = g.boundingBox!, sm = this.scale
    const e = [(bb.max.x - bb.min.x) * s[0] * sm, (bb.max.y - bb.min.y) * s[1] * sm, (bb.max.z - bb.min.z) * s[2] * sm].sort((p, q) => q - p)
    const b = this.b.buf(M.elements[12], M.elements[14], mat, mat !== 'glow' && mat !== 'sign' && (e[0] < 1.7 || e[1] < 0.42))
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color
    b.grow(P.count)
    _c.set(col)
    const v0 = b.v
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k).applyMatrix4(M)
      _n.fromBufferAttribute(N, k).applyMatrix3(_nm).normalize()
      const i = b.v++
      b.p[i * 3] = _v.x; b.p[i * 3 + 1] = _v.y; b.p[i * 3 + 2] = _v.z
      b.n[i * 3] = _n.x; b.n[i * 3 + 1] = _n.y; b.n[i * 3 + 2] = _n.z
      b.c[i * 3] = _c.r * (C ? C.getX(k) : 1); b.c[i * 3 + 1] = _c.g * (C ? C.getY(k) : 1); b.c[i * 3 + 2] = _c.b * (C ? C.getZ(k) : 1)
      b.u[i * 2] = U ? U.getX(k) * su : 0; b.u[i * 2 + 1] = U ? U.getY(k) * sv : 0
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) b.idx.push(v0 + g.index.getX(k))
    else for (let k = 0; k < P.count; k++) b.idx.push(v0 + k)
    return this
  }
  cyl(mat: Mat, rt: number, rb: number, h: number, x: number, y: number, z: number, col: string | number = '#ffffff', seg = 10, r?: Rot) {
    const k = rb === 0 ? 0 : rt / rb
    const g = cg(`c${k.toFixed(3)}:${seg}`, () => new THREE.CylinderGeometry(k, 1, 1, seg, 1))
    const sc = SCALE[mat] ?? 2
    return this.geo(mat, g, x, y + h / 2, z, col, r, [rb, h, rb], (TAU * rb) / sc, h / sc)
  }
  cone(mat: Mat, r: number, h: number, x: number, y: number, z: number, col: string | number = '#ffffff', seg = 8, rot?: Rot) {
    return this.cyl(mat, 0, r, h, x, y, z, col, seg, rot)
  }
  sph(mat: Mat, r: number, x: number, y: number, z: number, col: string | number = '#ffffff', s: [number, number, number] = [1, 1, 1], q = 10, rot?: Rot) {
    return this.geo(mat, cg('s' + q, () => new THREE.SphereGeometry(1, q, Math.max(5, Math.round(q * 0.7)))), x, y, z, col, rot, [r * s[0], r * s[1], r * s[2]], r * 2, r)
  }
  /** batang tirus antara dua titik */
  limb(mat: Mat, a: [number, number, number], b: [number, number, number], ra: number, rb: number, col: string | number = '#ffffff', seg = 9, cap = true) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length()
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L)))
    const mid = A.add(B).multiplyScalar(0.5)
    this.geo(mat, cg(`l${(rb / ra).toFixed(2)}:${seg}`, () => new THREE.CylinderGeometry(rb / ra, 1, 1, seg, 1, true)), mid.x, mid.y, mid.z, col, { rx: e.x, ry: e.y, rz: e.z }, [ra, L, ra], 1, L / 3)
    if (cap) this.sph(mat, rb, b[0], b[1], b[2], col, [1, 1, 1], seg)
    return this
  }
  lathe(mat: Mat, pts: [number, number][], x: number, y: number, z: number, col: string | number = '#ffffff', seg = 20, s: [number, number, number] = [1, 1, 1], ry = 0) {
    const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(Math.max(0.0001, p[0]), p[1])), seg)
    const R = Math.max(...pts.map((p) => p[0])), Hh = pts[pts.length - 1][1] - pts[0][1], sc = SCALE[mat] ?? 2
    return this.geo(mat, g, x, y, z, col, { ry }, s, (TAU * R) / sc, Math.abs(Hh) / sc)
  }
  /** limas terpancung bersisi empat: atap, umpak, mahkota. w,d bawah → tw,td atas */
  frustum(mat: Mat, w: number, d: number, tw: number, td: number, h: number, x: number, y: number, z: number, col: string | number = '#ffffff', caps = true) {
    const p: number[] = [], u: number[] = []
    const sc = SCALE[mat] ?? 2
    const a = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]]
    const t = [[-tw / 2, td / 2], [tw / 2, td / 2], [tw / 2, -td / 2], [-tw / 2, -td / 2]]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      const L = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]), T = Math.hypot(t[j][0] - t[i][0], t[j][1] - t[i][1])
      const S = Math.hypot(h, ((i % 2 ? w - tw : d - td)) / 2)
      const A = [a[i][0], 0, a[i][1]], B = [a[j][0], 0, a[j][1]], C = [t[j][0], h, t[j][1]], D = [t[i][0], h, t[i][1]]
      const uA = [-L / 2, 0], uB = [L / 2, 0], uC = [T / 2, S], uD = [-T / 2, S]
      p.push(...A, ...B, ...C, ...A, ...C, ...D)
      for (const q of [uA, uB, uC, uA, uC, uD]) u.push(q[0] / sc, q[1] / sc)
    }
    if (caps) {
      const T = t.map((q) => [q[0], h, q[1]]), B = a.map((q) => [q[0], 0, q[1]])
      p.push(...T[0], ...T[1], ...T[2], ...T[0], ...T[2], ...T[3], ...B[0], ...B[2], ...B[1], ...B[0], ...B[3], ...B[2])
      for (const q of [t[0], t[1], t[2], t[0], t[2], t[3], a[0], a[2], a[1], a[0], a[3], a[2]]) u.push(q[0] / sc, q[1] / sc)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
    g.computeVertexNormals()
    return this.geo(mat, g, x, y, z, col)
  }
  /** papan nama dari atlas (menghadap +Z lokal) */
  sign(text: string, w: number, h: number, x: number, y: number, z: number, ry = 0) {
    const i = signIndex(text)
    const cx = i % SIGN_COLS, cy = Math.floor(i / SIGN_COLS)
    const g = new THREE.PlaneGeometry(w, h)
    const U = g.attributes.uv
    for (let k = 0; k < 4; k++) U.setXY(k, (cx + 0.01 + U.getX(k) * 0.98) / SIGN_COLS, 1 - (cy + 1 - U.getY(k)) / SIGN_ROWS)
    return this.geo('sign', g, x, y + h / 2, z, '#ffffff', { ry })
  }
  /** kotak tabrakan lokal (y0..y1 relatif lantai) */
  col(w: number, d: number, h: number, x = 0, z = 0, y0 = -3, ry = 0) {
    const p = this.world(x, 0, z)
    const q = new THREE.Vector3(1, 0, 0).transformDirection(this.m)
    const a = Math.atan2(-q.z, q.x) + ry
    const s = new THREE.Vector3().setFromMatrixScale(this.m).x
    this.cols.push({ x: p.x, z: p.z, hw: (w / 2) * s, hd: (d / 2) * s, c: Math.cos(a), s: Math.sin(a), y0: p.y + y0, y1: p.y + h * s })
    return this
  }
  /** tangga yang bisa dinaiki: menanjak ke arah -Z lokal dari (x,y,z) */
  stairs(mat: Mat, w: number, rise: number, run: number, n: number, x: number, y: number, z: number, col: string | number = '#ffffff') {
    for (let i = 0; i < n; i++) {
      const h = rise * (i + 1)
      this.box(mat, w, Math.min(h + 0.4, 2.4), run + 0.02, x, y + h - Math.min(h + 0.4, 2.4), z - run * (i + 0.5), col)
      this.push(0, y, 0)
      this.col(w, run, h, x, z - run * (i + 0.5))
      this.pop()
    }
    return this
  }
}
