/** Kendaraan: satu geometri per jenis, digambar instanced (termasuk milik pemain). */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { TAU } from './util'

export type VKind = 'scooter' | 'rider' | 'mpv' | 'suv' | 'taxi' | 'vw' | 'pickup' | 'truck' | 'bus' | 'sport'
export interface VSpec { len: number; wid: number; hgt: number; wheels: [number, number, number][]; r: number; ww: number; top: number; acc: number; turn: number; label: string }
export const SPEC: Record<VKind, VSpec> = {
  scooter: { len: 1.85, wid: 0.7, hgt: 1.2, wheels: [[0, 0.68, 1], [0, -0.6, 0]], r: 0.27, ww: 0.13, top: 29, acc: 11, turn: 2.5, label: 'Skuter' },
  rider: { len: 1.85, wid: 0.7, hgt: 1.9, wheels: [[0, 0.68, 1], [0, -0.6, 0]], r: 0.27, ww: 0.13, top: 16, acc: 6, turn: 2.4, label: 'Skuter' },
  mpv: { len: 4.4, wid: 1.76, hgt: 1.75, wheels: [[0.76, 1.36, 1], [-0.76, 1.36, 1], [0.76, -1.3, 0], [-0.76, -1.3, 0]], r: 0.33, ww: 0.22, top: 35, acc: 9, turn: 1.75, label: 'Mobil keluarga' },
  suv: { len: 4.7, wid: 1.9, hgt: 1.85, wheels: [[0.82, 1.44, 1], [-0.82, 1.44, 1], [0.82, -1.4, 0], [-0.82, -1.4, 0]], r: 0.39, ww: 0.26, top: 39, acc: 11, turn: 1.7, label: 'SUV' },
  taxi: { len: 4.4, wid: 1.74, hgt: 1.5, wheels: [[0.75, 1.36, 1], [-0.75, 1.36, 1], [0.75, -1.3, 0], [-0.75, -1.3, 0]], r: 0.31, ww: 0.21, top: 37, acc: 10, turn: 1.8, label: 'Taksi' },
  vw: { len: 3.8, wid: 1.66, hgt: 1.5, wheels: [[0.7, 1.2, 1], [-0.7, 1.2, 1], [0.7, -1.15, 0], [-0.7, -1.15, 0]], r: 0.33, ww: 0.17, top: 28, acc: 8, turn: 1.9, label: 'VW Safari' },
  pickup: { len: 4.7, wid: 1.76, hgt: 1.8, wheels: [[0.76, 1.46, 1], [-0.76, 1.46, 1], [0.76, -1.36, 0], [-0.76, -1.36, 0]], r: 0.35, ww: 0.22, top: 31, acc: 8, turn: 1.65, label: 'Pikap' },
  truck: { len: 6.6, wid: 2.2, hgt: 3, wheels: [[0.92, 2.2, 1], [-0.92, 2.2, 1], [0.9, -1.8, 0], [-0.9, -1.8, 0]], r: 0.46, ww: 0.36, top: 25, acc: 5, turn: 1.3, label: 'Truk' },
  bus: { len: 9.4, wid: 2.45, hgt: 3.2, wheels: [[1.02, 3, 1], [-1.02, 3, 1], [1.02, -2.6, 0], [-1.02, -2.6, 0]], r: 0.5, ww: 0.34, top: 27, acc: 5, turn: 1.15, label: 'Bus wisata' },
  sport: { len: 4.55, wid: 1.98, hgt: 1.12, wheels: [[0.82, 1.42, 1], [-0.82, 1.42, 1], [0.82, -1.38, 0], [-0.82, -1.38, 0]], r: 0.36, ww: 0.27, top: 52, acc: 18, turn: 1.85, label: 'Mobil Sport' },
}

type Opt = { col?: string; paint?: 1 | 0; rough?: number; metal?: number; glow?: 0 | 1 | 2 }
const PAINT: Opt = { col: '#ffffff', paint: 1, rough: 0.24, metal: 0.35 }
const GLASS: Opt = { col: '#1b272f', rough: 0.05, metal: 0.7 }
const BLACK: Opt = { col: '#1d1f22', rough: 0.7 }
const CHROME: Opt = { col: '#d9dee3', rough: 0.18, metal: 0.95 }
const HEAD: Opt = { col: '#fdf7e6', rough: 0.15, metal: 0.2, glow: 1 }
const TAIL: Opt = { col: '#9d1512', rough: 0.25, metal: 0.1, glow: 2 }
const PLATE: Opt = { col: '#f1f1ec', rough: 0.6 }

class VG {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  a: number[] = [] // paint, rough, metal, glow
  add(g0: THREE.BufferGeometry, o: Opt, m?: THREE.Matrix4) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone()
    if (m) g.applyMatrix4(m)
    const P = g.attributes.position, N = g.attributes.normal, c = new THREE.Color(o.col ?? '#fff')
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i))
      this.n.push(N.getX(i), N.getY(i), N.getZ(i))
      this.c.push(c.r, c.g, c.b)
      this.a.push(o.paint ?? 0, o.rough ?? 0.6, o.metal ?? 0, o.glow ?? 0)
    }
    return this
  }
  at(g: THREE.BufferGeometry, o: Opt, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    return this.add(g, o, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)))
  }
  box(o: Opt, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    return this.at(new THREE.BoxGeometry(w, h, d), o, x, y, z, rx, ry, rz)
  }
  rb(o: Opt, w: number, h: number, d: number, r: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    return this.at(new RoundedBoxGeometry(w, h, d, 1, r), o, x, y, z, rx, ry, rz)
  }
  cyl(o: Opt, a: number, b: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 12) {
    return this.at(new THREE.CylinderGeometry(a, b, h, s), o, x, y, z, rx, ry, rz)
  }
  sph(o: Opt, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0) {
    return this.at(new THREE.SphereGeometry(r, 12, 7), o, x, y, z, rx, 0, 0, sx, sy, sz)
  }
  /** profil samping (z, y) diekstrusi selebar w; sisi menyempit ke atas mulai y0 */
  side(pts: [number, number][], w: number, o: Opt, bevel = 0.06, arches: [number, number][] = [], taper?: [number, number], x0 = 0) {
    const s = new THREE.Shape()
    pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)))
    // sisi bawah kembali ke belakang dengan lengkung roda
    const yb = pts[pts.length - 1][1]
    for (const [z, r] of [...arches].sort((a, b) => b[0] - a[0])) {
      s.lineTo(z + r, yb)
      for (let k = 1; k < 10; k++) {
        const a = (k / 10) * Math.PI
        s.lineTo(z + Math.cos(a) * r, yb + Math.sin(a) * r * 1.02)
      }
      s.lineTo(z - r, yb)
    }
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: 1, curveSegments: 4 })
    // (x,y,z) → (w/2 - z, y, x)
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, w / 2 - bevel + x0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1))
    if (taper) {
      const P = g.attributes.position
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i)
        if (y > taper[0]) P.setX(i, P.getX(i) * (1 - (y - taper[0]) * taper[1]))
      }
    }
    g.computeVertexNormals()
    return this.add(g, o)
  }
  geo() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setAttribute('aV', new THREE.Float32BufferAttribute(this.a, 4))
    return g
  }
}

interface Car { body: [number, number][]; cab: [number, number][]; belt: number; w: number; wheels: [number, number]; r: number; pill: number[] }
function carBase(v: VG, c: Car) {
  const { w, r } = c
  v.side(c.body, w, PAINT, 0.09, [[c.wheels[0], r * 1.24], [c.wheels[1], r * 1.24]], [0.75, 0.07])
  const T: [number, number] = [c.belt, 0.24]
  v.side(c.cab, w - 0.14, GLASS, 0.05, [], T)
  // atap & pilar bercat
  const [, b, d] = c.cab
  const roofP: [number, number][] = [[b[0] - 0.02, b[1] - 0.02], [b[0] + 0.12, b[1] + 0.05], [(b[0] + d[0]) / 2, Math.max(b[1], d[1]) + 0.075], [d[0] - 0.14, d[1] + 0.05], [d[0] + 0.03, d[1] - 0.02]]
  v.side(roofP, w - 0.1, PAINT, 0.05, [], T)
  const P = (z1: number, z2: number, t: number) => {
    for (const s of [-1, 1]) {
      const y0 = c.belt - 0.03, y1 = b[1]
      const g = new THREE.BufferGeometry()
      const X = (y: number) => s * ((w - 0.14) / 2 + 0.012) * (1 - Math.max(0, y - c.belt) * 0.24)
      const q = [[X(y0), y0, z1 - t], [X(y0), y0, z1 + t], [X(y1), y1, z2 + t * 0.8], [X(y1), y1, z2 - t * 0.8]]
      const o = s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.flatMap((i) => q[i]), 3))
      g.computeVertexNormals()
      v.add(g, PAINT)
    }
  }
  const [cA, , , cD] = c.cab
  P(cA[0] + 0.05, b[0] + 0.05, 0.07)
  P(cD[0] - 0.05, d[0] - 0.02, 0.06)
  for (const z of c.pill) P(z, z, 0.045)
  // garis pintu, gagang, spion
  for (const s of [-1, 1]) {
    for (const z of c.pill) v.box(BLACK, 0.012, 0.52, 0.014, s * (w / 2 + 0.001), 0.72, z)
    for (const z of c.pill) v.box(CHROME, 0.03, 0.035, 0.16, s * (w / 2 + 0.005), c.belt - 0.12, z + 0.2)
    v.rb(PAINT, 0.22, 0.15, 0.13, 0.05, s * (w / 2 + 0.06), c.belt + 0.1, cD[0] - 0.28)
    v.box(BLACK, 0.02, 0.09, Math.abs(c.wheels[0] - c.wheels[1]) - r * 2.7, s * (w / 2 - 0.02), 0.3, (c.wheels[0] + c.wheels[1]) / 2)
  }
}
function buildKind(k: VKind): THREE.BufferGeometry {
  const v = new VG()
  const S = SPEC[k]
  if (k === 'mpv' || k === 'suv' || k === 'taxi') {
    const suv = k === 'suv', tx = k === 'taxi'
    const L = S.len / 2, r = S.r, w = S.wid, up = suv ? 0.08 : 0
    const belt = suv ? 1.08 : tx ? 0.92 : 1.0
    const top = S.hgt - 0.06
    const zw: [number, number] = [S.wheels[0][1], S.wheels[2][1]]
    const body: [number, number][] = [[-L + 0.05, 0.32 + up], [-L, 0.62], [-L + 0.05, belt - 0.12], tx ? [-L + 0.5, belt + 0.03] : [-L + 0.1, belt], [0.95, belt + 0.01], [1.55, belt - 0.08], [L - 0.28, belt - 0.22], [L - 0.04, 0.68 + up], [L, 0.5 + up], [L - 0.08, 0.28 + up]]
    const cab: [number, number][] = tx
      ? [[-L + 0.42, belt], [-1.15, top], [-0.1, top + 0.02], [1.12, belt]]
      : [[-L + 0.12, belt], [-L + (suv ? 0.42 : 0.3), top], [suv ? 0.05 : 0.2, top + 0.02], [1.18, belt]]
    carBase(v, { body, cab, belt, w, wheels: zw, r, pill: tx ? [-0.25] : [-0.2, -1.1] })
    // muka: grill, lampu, bumper
    v.rb(BLACK, w * 0.5, 0.17, 0.08, 0.03, 0, 0.66 + up, L - 0.03)
    v.box(CHROME, w * 0.52, 0.025, 0.09, 0, 0.75 + up, L - 0.04)
    v.rb(BLACK, w * 0.62, 0.13, 0.1, 0.04, 0, 0.4 + up, L - 0.02)
    v.rb(BLACK, w * 0.7, 0.12, 0.1, 0.04, 0, 0.4 + up, -L + 0.02)
    for (const s of [-1, 1]) {
      v.rb(HEAD, 0.4, 0.15, 0.2, 0.05, s * (w / 2 - 0.25), 0.72 + up, L - 0.09, 0, s * 0.3)
      v.sph(HEAD, 0.055, s * (w / 2 - 0.28), 0.42 + up, L - 0.01, 1, 1, 0.5)
      v.rb(TAIL, 0.2, suv ? 0.26 : 0.34, 0.1, 0.04, s * (w / 2 - 0.14), 0.86 + up, -L + 0.015, 0, -s * 0.22)
    }
    v.box(PLATE, 0.44, 0.13, 0.02, 0, 0.52 + up, L + 0.012)
    v.box(PLATE, 0.44, 0.13, 0.02, 0, 0.6 + up, -L - 0.008)
    if (suv) for (const s of [-1, 1]) v.rb(CHROME, 0.05, 0.05, 1.9, 0.02, s * 0.62, top + 0.12, -0.8)
    if (tx) {
      v.rb({ col: '#fff6d2', rough: 0.4, glow: 1 }, 0.5, 0.16, 0.2, 0.05, 0, top + 0.15, -0.5)
      v.box({ col: '#ffffff', rough: 0.5 }, w + 0.012, 0.1, 1.9, 0, 0.72, -0.1)
    } else v.box(BLACK, 1.1, 0.05, 0.28, 0, top + 0.05, -L + 0.28)
    v.cyl(CHROME, 0.035, 0.035, 0.16, 0.5, 0.28 + up, -L + 0.02, Math.PI / 2)
  } else if (k === 'vw') {
    // VW Safari terbuka
    const w = S.wid
    v.side([[-1.85, 0.4], [-1.9, 0.62], [-1.72, 0.93], [-1.0, 0.98], [0.62, 0.98], [0.85, 0.96], [1.72, 0.76], [1.88, 0.58], [1.84, 0.36]], w, PAINT, 0.07, [[1.2, 0.43], [-1.15, 0.43]])
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) v.box(PAINT, 0.03, 0.035, 2.0, s * (w / 2 + 0.005), 0.5 + i * 0.1, 0.02)
    for (let i = 0; i < 5; i++) v.box(BLACK, 0.55, 0.02, 0.02, 0, 0.88 - i * 0.05, -1.78 - i * 0.02)
    v.box({ col: '#7a4a2c', rough: 0.7 }, w - 0.24, 0.06, 2.0, 0, 0.94, -0.15)
    for (const z of [0.05, -0.85]) for (const s of [-1, 1]) {
      v.rb({ col: '#c08a58', rough: 0.65 }, 0.56, 0.16, 0.5, 0.06, s * 0.36, 1.03, z)
      v.rb({ col: '#c08a58', rough: 0.65 }, 0.56, 0.56, 0.13, 0.05, s * 0.36, 1.3, z - 0.28, -0.18)
    }
    v.box(PAINT, w - 0.1, 0.05, 0.05, 0, 1.52, 0.68)
    v.box({ col: '#a9c6d0', rough: 0.05, metal: 0.5 }, w - 0.18, 0.5, 0.02, 0, 1.25, 0.72, -0.14)
    for (const s of [-1, 1]) {
      v.box(PAINT, 0.05, 0.56, 0.05, s * (w / 2 - 0.07), 1.25, 0.72, -0.14)
      v.cyl(CHROME, 0.14, 0.14, 0.1, s * 0.6, 0.72, 1.8, Math.PI / 2)
      v.sph(HEAD, 0.125, s * 0.6, 0.72, 1.85, 1, 1, 0.45)
      v.rb(TAIL, 0.12, 0.2, 0.08, 0.03, s * 0.66, 0.66, -1.9)
    }
    v.at(new THREE.TorusGeometry(0.17, 0.018, 6, 18), BLACK, 0.36, 1.18, 0.5, -0.5)
    v.at(new THREE.TorusGeometry(0.11, 0.014, 6, 18), CHROME, 0, 0.66, 1.9)
    for (const z of [1.98, -2]) v.rb(CHROME, w, 0.09, 0.09, 0.03, 0, 0.45, z)
    v.at(new THREE.TorusGeometry(0.29, 0.1, 8, 18), BLACK, 0, 0.98, 1.3, Math.PI / 2 - 0.2)
    // kap kanvas terlipat
    v.rb({ col: '#d8c7a2', rough: 0.9 }, w - 0.1, 0.17, 0.35, 0.08, 0, 1.08, -1.42)
    v.box(PLATE, 0.4, 0.12, 0.02, 0, 0.56, 1.94)
  } else if (k === 'pickup') {
    const w = S.wid
    v.side([[-2.3, 0.42], [-2.32, 0.6], [0.3, 0.6], [0.3, 1.02], [1.7, 1.02], [2.2, 0.86], [2.34, 0.62], [2.28, 0.32]], w, PAINT, 0.07, [[1.46, 0.44], [-1.36, 0.44]])
    v.side([[0.32, 1.0], [0.4, 1.72], [1.35, 1.72], [1.98, 1.0]], w - 0.12, GLASS, 0.04, [], [1, 0.2])
    v.rb(PAINT, w - 0.32, 0.1, 1.1, 0.04, 0, 1.75, 0.86)
    for (const s of [-1, 1]) {
      v.box(PAINT, 0.07, 0.42, 2.5, s * (w / 2 - 0.05), 0.83, -1.05)
      v.box(PAINT, 0.05, 0.72, 0.1, s * (w / 2 - 0.15), 1.36, 0.42)
      v.rb(PAINT, 0.18, 0.2, 0.1, 0.04, s * (w / 2 + 0.07), 1.2, 1.6)
      v.rb(HEAD, 0.34, 0.17, 0.12, 0.04, s * (w / 2 - 0.24), 0.78, 2.25)
      v.rb(TAIL, 0.1, 0.24, 0.06, 0.02, s * (w / 2 - 0.08), 0.8, -2.33)
    }
    v.box(PAINT, w - 0.1, 0.42, 0.07, 0, 0.83, -2.3)
    v.box(BLACK, w - 0.2, 0.03, 2.4, 0, 0.64, -1.05)
    v.rb(BLACK, w * 0.5, 0.14, 0.08, 0.03, 0, 0.72, 2.31)
    // muatan: keranjang buah & kelapa
    for (let i = 0; i < 6; i++) {
      const x = -0.42 + (i % 2) * 0.84, z = -1.9 + Math.floor(i / 2) * 0.8
      v.cyl({ col: '#b98d55', rough: 0.9 }, 0.32, 0.25, 0.32, x, 0.82, z)
      for (let q = 0; q < 5; q++) v.sph({ col: ['#7fa83a', '#e08a2a', '#cf4030'][i % 3], rough: 0.6 }, 0.12, x + Math.cos(q * 1.3) * 0.16, 1.02, z + Math.sin(q * 1.3) * 0.16)
    }
    v.box(PLATE, 0.42, 0.12, 0.02, 0, 0.5, 2.36)
  } else if (k === 'truck') {
    const w = S.wid
    v.box(BLACK, 1.1, 0.22, 6.2, 0, 0.72, 0)
    v.side([[1.5, 0.62], [1.5, 2.2], [1.7, 2.42], [2.75, 2.42], [3.15, 1.5], [3.28, 1.35], [3.28, 0.6]], w - 0.1, PAINT, 0.08, [[2.2, 0.58]], [1.5, 0.05])
    v.box(GLASS, w - 0.32, 0.72, 0.04, 0, 1.9, 3.0, -0.41)
    for (const s of [-1, 1]) {
      v.box(GLASS, 0.03, 0.6, 0.86, s * (w / 2 - 0.07), 1.85, 2.3)
      v.rb(BLACK, 0.12, 0.42, 0.18, 0.04, s * (w / 2 + 0.12), 1.8, 2.9)
      v.rb(HEAD, 0.34, 0.2, 0.08, 0.03, s * 0.76, 0.98, 3.28)
      v.rb(TAIL, 0.24, 0.13, 0.05, 0.02, s * 0.84, 0.82, -3.2)
      // bak kayu berlukis khas truk Indonesia
      for (let q = 0; q < 4; q++) v.box({ col: ['#2f7f8c', '#e1a52f', '#c23a2c', '#f0e7d2'][q], rough: 0.75 }, 0.08, 0.36, 4.5, s * (w / 2 - 0.02), 1.15 + q * 0.38, -0.92)
      for (let q = 0; q < 6; q++) v.box({ col: '#7a5230', rough: 0.85 }, 0.12, 1.6, 0.1, s * (w / 2 + 0.03), 1.7, -3.1 + q * 0.88)
    }
    v.box({ col: '#8a6238', rough: 0.9 }, w, 0.12, 4.5, 0, 0.94, -0.92)
    v.box({ col: '#c23a2c', rough: 0.75 }, w, 1.5, 0.08, 0, 1.7, -3.16)
    v.box({ col: '#e1a52f', rough: 0.75 }, w, 1.7, 0.08, 0, 1.8, 1.34)
    v.rb({ col: '#5b7f4a', rough: 0.95 }, w - 0.25, 0.7, 4.1, 0.25, 0, 2.5, -0.92)
    v.rb(CHROME, w, 0.2, 0.18, 0.05, 0, 0.62, 3.3)
    v.box(BLACK, 1.1, 0.3, 0.05, 0, 1.0, 3.3)
  } else if (k === 'sport') {
    // Mobil sport: bodi rendah melebar, kap panjang, cabin kecil, sayap belakang besar
    const w = S.wid, L = S.len / 2, r = S.r
    v.side(
      [[-L + 0.04, 0.26], [-L, 0.4], [-L + 0.12, 0.6], [-1.25, 0.66], [0.95, 0.66], [1.72, 0.54], [L - 0.14, 0.46], [L, 0.36], [L - 0.06, 0.22]],
      w, PAINT, 0.05, [[1.42, r * 1.28], [-1.38, r * 1.28]], [0.42, 0.14],
    )
    v.side([[-1.28, 0.64], [-0.78, 1.0], [0.52, 1.0], [1.28, 0.64]], w - 0.16, GLASS, 0.03, [], [0.42, 0.2])
    v.side([[-0.82, 0.99], [-0.7, 1.055], [0.44, 1.055], [0.56, 0.99]], w - 0.12, PAINT, 0.03, [], [0.42, 0.2])
    for (const s of [-1, 1]) {
      v.box(PAINT, 0.055, 0.34, 0.07, s * (w / 2 - 0.1), 0.84, -0.78, 0.42)
      v.box(PAINT, 0.055, 0.34, 0.07, s * (w / 2 - 0.1), 0.84, 0.62, -0.42)
      v.box(BLACK, 0.07, 0.09, 2.1, s * (w / 2 + 0.005), 0.22, 0)
      v.rb(PAINT, 0.17, 0.1, 0.1, 0.03, s * (w / 2 + 0.06), 0.72, 0.86)
      v.rb(HEAD, 0.44, 0.085, 0.1, 0.03, s * (w / 2 - 0.28), 0.5, L - 0.11, 0, s * 0.26)
      v.rb(TAIL, 0.38, 0.08, 0.06, 0.02, s * (w / 2 - 0.26), 0.52, -L + 0.015)
      v.box(BLACK, 0.06, 0.3, 0.06, s * 0.62, 0.6, -L + 0.35)
      v.box(BLACK, 0.04, 0.2, 0.44, s * (w / 2 - 0.03), 0.82, -L + 0.32)
      v.cyl(CHROME, 0.055, 0.055, 0.2, s * 0.35, 0.24, -L - 0.02, Math.PI / 2)
    }
    v.rb(BLACK, w * 0.86, 0.12, 0.12, 0.04, 0, 0.27, L - 0.02)
    v.rb(BLACK, w * 0.92, 0.14, 0.18, 0.04, 0, 0.25, -L + 0.02)
    v.rb(PAINT, w * 0.94, 0.06, 0.46, 0.02, 0, 0.9, -L + 0.32)
    v.box(PLATE, 0.4, 0.12, 0.02, 0, 0.38, L + 0.01)
    v.box(PLATE, 0.4, 0.12, 0.02, 0, 0.38, -L - 0.01)
  } else if (k === 'bus') {
    const w = S.wid, L = S.len / 2
    v.side([[-L + 0.05, 0.42], [-L, 0.8], [-L + 0.08, 2.9], [-L + 0.35, 3.1], [L - 0.7, 3.1], [L - 0.25, 2.8], [L, 1.3], [L, 0.36]], w, PAINT, 0.12, [[3, 0.62], [-2.6, 0.62]])
    v.side([[-L + 0.45, 1.62], [-L + 0.5, 2.68], [L - 0.62, 2.68], [L - 0.36, 1.62]], w + 0.025, GLASS, 0.015)
    v.box(GLASS, w - 0.26, 1.5, 0.05, 0, 2.02, L - 0.08, -0.19)
    v.box(GLASS, w - 0.6, 0.9, 0.04, 0, 2.2, -L + 0.02, 0.03)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) v.box(PAINT, 0.03, 1.06, 0.06, s * (w / 2 + 0.012), 2.15, -3.4 + i * 1.32)
      v.box({ col: '#d9482f', rough: 0.4 }, 0.02, 0.2, 7.6, s * (w / 2 + 0.01), 1.24, -0.2)
      v.box({ col: '#e9a92d', rough: 0.4 }, 0.02, 0.1, 7.2, s * (w / 2 + 0.01), 1.05, -0.3)
      v.rb(HEAD, 0.42, 0.2, 0.1, 0.04, s * (w / 2 - 0.32), 0.85, L - 0.01)
      v.rb(TAIL, 0.16, 0.5, 0.06, 0.03, s * (w / 2 - 0.2), 1.1, -L - 0.01)
      v.rb(BLACK, 0.12, 0.5, 0.2, 0.05, s * (w / 2 + 0.22), 2.2, L - 0.1)
      v.box(BLACK, 0.35, 0.04, 0.04, s * (w / 2 + 0.05), 2.55, L - 0.14)
    }
    v.rb({ col: '#eef0f1', rough: 0.4 }, 1.7, 0.24, 2.6, 0.08, 0, 3.2, -0.6)
    v.box({ col: '#ffc94a', rough: 0.4, glow: 1 }, 1.5, 0.22, 0.04, 0, 2.86, L - 0.28, -0.3)
    v.box(BLACK, 1.2, 0.2, 0.05, 0, 0.6, L + 0.01)
    v.box(PLATE, 0.44, 0.13, 0.02, 0, 0.45, L + 0.03)
  } else {
    // skuter matik bergaya retro
    v.sph(PAINT, 0.3, 0, 0.58, -0.5, 0.82, 0.86, 1.5)
    v.sph(PAINT, 0.22, 0, 0.72, -0.72, 0.86, 0.7, 1.25)
    v.rb({ col: '#d8d3c8', rough: 0.6 }, 0.34, 0.07, 0.62, 0.03, 0, 0.34, 0.12)
    v.rb(PAINT, 0.36, 0.09, 0.66, 0.04, 0, 0.29, 0.12)
    v.rb({ col: '#5a3a26', rough: 0.6 }, 0.32, 0.12, 0.78, 0.055, 0, 0.84, -0.44)
    // tameng depan melengkung
    v.at(new THREE.CylinderGeometry(0.34, 0.27, 0.66, 16, 1, true, -1.15, 2.3), { ...PAINT }, 0, 0.66, 0.16, -0.2)
    v.at(new THREE.CylinderGeometry(0.33, 0.26, 0.66, 16, 1, true, -1.15, 2.3).scale(-1, 1, 1), { col: '#d8d3c8', rough: 0.6 }, 0, 0.66, 0.155, -0.2)
    v.rb(PAINT, 0.14, 0.62, 0.12, 0.05, 0, 0.72, 0.5, -0.2)
    v.at(new THREE.TorusGeometry(0.33, 0.05, 6, 14, Math.PI * 0.86), PAINT, 0, 0.27, 0.68, 0, Math.PI / 2, 0, 1, 1, 1.9)
    for (const s of [-1, 1]) v.cyl(CHROME, 0.022, 0.022, 0.4, s * 0.09, 0.42, 0.66, -0.2)
    // stang, lampu bulat, spion
    v.rb(PAINT, 0.26, 0.16, 0.2, 0.07, 0, 1.06, 0.4)
    v.cyl(CHROME, 0.095, 0.1, 0.08, 0, 1.07, 0.51, Math.PI / 2)
    v.sph(HEAD, 0.085, 0, 1.07, 0.545, 1, 1, 0.5)
    v.cyl(BLACK, 0.018, 0.018, 0.62, 0, 1.07, 0.36, 0, 0, Math.PI / 2)
    for (const s of [-1, 1]) {
      v.cyl(BLACK, 0.03, 0.03, 0.13, s * 0.29, 1.07, 0.35, 0, 0, Math.PI / 2)
      v.cyl(CHROME, 0.008, 0.008, 0.24, s * 0.22, 1.19, 0.38, 0, 0, -s * 0.35, 5)
      v.cyl(CHROME, 0.06, 0.06, 0.018, s * 0.27, 1.31, 0.37, Math.PI / 2)
    }
    v.cyl(CHROME, 0.05, 0.06, 0.46, 0.18, 0.28, -0.7, Math.PI / 2 - 0.1)
    v.cyl(BLACK, 0.16, 0.16, 0.12, -0.12, 0.3, -0.55, 0, 0, Math.PI / 2)
    v.rb(TAIL, 0.16, 0.08, 0.06, 0.02, 0, 0.75, -0.98)
    v.box(PLATE, 0.2, 0.14, 0.01, 0, 0.58, -0.98, 0.2)
    v.box(PLATE, 0.18, 0.08, 0.01, 0, 0.78, 0.6, -0.3)
    v.at(new THREE.TorusGeometry(0.11, 0.012, 5, 12, Math.PI), CHROME, 0, 0.82, -0.86, 0.3)
    if (k === 'rider') {
      // pengendara berhelm (warna jaket mengikuti cat tersendiri)
      const J: Opt = { col: '#39597e', rough: 0.8 }, SK: Opt = { col: '#b9835a', rough: 0.7 }, PT: Opt = { col: '#2b2f3a', rough: 0.85 }
      v.at(new THREE.CapsuleGeometry(0.19, 0.34, 4, 10), J, 0, 1.22, -0.36, 0.12)
      v.sph({ col: '#f3f2ee', rough: 0.2, metal: 0.1 }, 0.17, 0, 1.68, -0.3, 1, 1.05, 1.1)
      v.at(new THREE.SphereGeometry(0.175, 12, 8, 0.6, Math.PI - 1.2, 1.1, 0.75), GLASS, 0, 1.68, -0.29)
      for (const s of [-1, 1]) {
        const limb = (a: number[], b: number[], r1: number, r2: number, o: Opt) => {
          const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length()
          const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))
          v.add(new THREE.CapsuleGeometry((r1 + r2) / 2, l, 3, 7), o, m)
        }
        limb([s * 0.2, 1.4, -0.32], [s * 0.3, 1.16, -0.02], 0.065, 0.055, J)
        limb([s * 0.3, 1.16, -0.02], [s * 0.28, 1.1, 0.3], 0.055, 0.045, SK)
        limb([s * 0.12, 0.92, -0.36], [s * 0.2, 0.84, 0.08], 0.09, 0.075, PT)
        limb([s * 0.2, 0.84, 0.08], [s * 0.14, 0.44, 0.1], 0.07, 0.055, PT)
        v.rb({ col: '#e8e4da', rough: 0.8 }, 0.1, 0.08, 0.24, 0.03, s * 0.14, 0.4, 0.17)
      }
    }
  }
  return v.geo()
}
function wheelGeo() {
  const v = new VG()
  // radius 1, lebar 1 sepanjang X
  const tire = new THREE.LatheGeometry([[0.6, -0.42], [0.84, -0.5], [0.97, -0.36], [1, 0], [0.97, 0.36], [0.84, 0.5], [0.6, 0.42]].map((q) => new THREE.Vector2(q[0], q[1])), 16)
  v.add(tire, BLACK, new THREE.Matrix4().makeRotationZ(-Math.PI / 2))
  for (const s of [-1, 1]) {
    v.at(new THREE.CylinderGeometry(0.64, 0.64, 0.05, 20), { col: '#3a3d41', rough: 0.5, metal: 0.6 }, s * 0.3, 0, 0, 0, 0, Math.PI / 2)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU
      v.at(new THREE.BoxGeometry(0.1, 0.62, 0.17), CHROME, s * 0.38, Math.cos(a) * 0.32, Math.sin(a) * 0.32, a)
    }
    v.at(new THREE.TorusGeometry(0.62, 0.05, 4, 16), CHROME, s * 0.38, 0, 0, 0, Math.PI / 2)
    v.at(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 10), CHROME, s * 0.4, 0, 0, 0, 0, Math.PI / 2)
  }
  return v.geo()
}

const nightU = { value: 0 }
function material() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide, envMapIntensity: 1.15 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uN = nightU
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aV; attribute vec3 iCol; attribute float iBrake; varying vec4 vV; varying float vB;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvV = aV; vB = iBrake; vColor.rgb *= mix(vec3(1.), iCol, aV.x);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vV; varying float vB; uniform float uN;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vV.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vV.z;')
      .replace('#include <emissivemap_fragment>', 'float hl = step(.5, vV.w) * step(vV.w, 1.5); float tl = step(1.5, vV.w); totalEmissiveRadiance += vec3(1.,.93,.75) * hl * uN * 2.2 + vec3(1.,.015,.01) * tl * (uN * .45 + vB * 1.15);')
  }
  return m
}

export interface Vehicle {
  kind: VKind
  col: THREE.Color
  x: number; y: number; z: number
  yaw: number; pitch: number; roll: number
  speed: number; steer: number; spin: number; brake: number
}
const CAP = 46
export class Garage {
  private mesh = new Map<VKind, THREE.InstancedMesh>()
  private wheel: THREE.InstancedMesh
  private wcol: THREE.InstancedBufferAttribute
  private beams: THREE.InstancedMesh
  constructor(scene: THREE.Scene) {
    const mat = material()
    const mk = (g: THREE.BufferGeometry, n: number) => {
      g.setAttribute('iCol', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3))
      g.setAttribute('iBrake', new THREE.InstancedBufferAttribute(new Float32Array(n), 1))
      const m = new THREE.InstancedMesh(g, mat, n)
      m.frustumCulled = false
      m.castShadow = true
      m.receiveShadow = true
      m.count = 0
      scene.add(m)
      return m
    }
    for (const k of Object.keys(SPEC) as VKind[]) this.mesh.set(k, mk(buildKind(k), CAP))
    this.wheel = mk(wheelGeo(), CAP * 6)
    this.wcol = this.wheel.geometry.attributes.iCol as THREE.InstancedBufferAttribute
    void this.wcol
    for (const m of [...this.mesh.values(), this.wheel]) this.near2(m)
    // sorot lampu di aspal
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    const x = c.getContext('2d')!
    const g = x.createRadialGradient(32, 18, 2, 32, 40, 88)
    g.addColorStop(0, 'rgba(255,236,190,1)')
    g.addColorStop(0.5, 'rgba(255,226,170,.35)')
    g.addColorStop(1, 'rgba(255,220,160,0)')
    x.fillStyle = g
    x.beginPath()
    x.moveTo(22, 0); x.lineTo(42, 0); x.lineTo(64, 128); x.lineTo(0, 128)
    x.fill()
    const bm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })
    const bg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI)
    const U = bg.attributes.uv
    for (let i = 0; i < 4; i++) U.setY(i, 1 - U.getY(i))
    this.beams = new THREE.InstancedMesh(bg, bm, CAP * 2)
    this.beams.frustumCulled = false
    scene.add(this.beams)
  }
  private near = new Map<THREE.InstancedMesh, number>()
  private near2(m: THREE.InstancedMesh) {
    let full = 0
    m.onBeforeShadow = () => {
      full = m.count
      m.count = Math.min(full, this.near.get(m) ?? 0)
    }
    m.onAfterShadow = () => {
      m.count = full
    }
  }
  private M = new THREE.Matrix4()
  private W = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler(0, 0, 0, 'YXZ')
  private P = new THREE.Vector3()
  private S1 = new THREE.Vector3(1, 1, 1)
  draw(list: Vehicle[], px: number, pz: number, far: number, night: number) {
    nightU.value = night
    const cnt = new Map<VKind, number>()
    let wc = 0, bc = 0
    const vis: [number, Vehicle][] = []
    for (const v of list) {
      const d = (v.x - px) ** 2 + (v.z - pz) ** 2
      if (d < far * far) vis.push([d, v])
    }
    vis.sort((a, b) => a[0] - b[0])
    this.near.clear()
    for (const [d, v] of vis) {
      const close = d < 3600
      const m = this.mesh.get(v.kind)!
      const i = cnt.get(v.kind) ?? 0
      if (i >= CAP) continue
      cnt.set(v.kind, i + 1)
      if (close) this.near.set(m, i + 1)
      this.e.set(v.pitch, v.yaw, v.roll)
      this.M.compose(this.P.set(v.x, v.y, v.z), this.q.setFromEuler(this.e), this.S1)
      m.setMatrixAt(i, this.M)
      ;(m.geometry.attributes.iCol as THREE.InstancedBufferAttribute).setXYZ(i, v.col.r, v.col.g, v.col.b)
      ;(m.geometry.attributes.iBrake as THREE.InstancedBufferAttribute).setX(i, v.brake)
      const s = SPEC[v.kind]
      if (d < 28000) for (const [wx, wz, f] of s.wheels) {
        if (wc >= CAP * 6) break
        this.e.set(v.spin, f ? v.steer * 0.5 : 0, 0)
        this.W.compose(this.P.set(wx, s.r, wz), this.q.setFromEuler(this.e), new THREE.Vector3(s.ww, s.r, s.r)).premultiply(this.M)
        this.wheel.setMatrixAt(wc++, this.W)
        if (close) this.near.set(this.wheel, wc)
      }
      if (night > 0.15 && Math.abs(v.speed) > 0.3 && bc < CAP * 2) {
        this.e.set(0, 0, 0)
        this.W.compose(this.P.set(0, 0.06, s.len / 2 + 5.2), this.q.identity(), new THREE.Vector3(s.wid * 1.9 + 1, 1, 10)).premultiply(this.M)
        this.beams.setMatrixAt(bc++, this.W)
      }
    }
    for (const [k, m] of this.mesh) {
      m.count = cnt.get(k) ?? 0
      m.visible = m.count > 0
      if (!m.count) continue
      m.instanceMatrix.needsUpdate = true
      m.geometry.attributes.iCol.needsUpdate = true
      m.geometry.attributes.iBrake.needsUpdate = true
    }
    this.wheel.count = wc
    this.wheel.instanceMatrix.needsUpdate = true
    this.beams.count = bc
    this.beams.visible = bc > 0
    ;(this.beams.material as THREE.MeshBasicMaterial).opacity = night * 0.5
    this.beams.instanceMatrix.needsUpdate = true
  }
}

// ================================================================== Pesawat & Perahu yang bisa dinaiki
export type PlaneKind = 'jet' | 'cessna'
export const PLANE_SPEC: Record<PlaneKind, { len: number; wing: number; hgt: number; top: number; takeoff: number; acc: number; turn: number; seatY: number; seatZ: number; camD: number; label: string }> = {
  jet: { len: 37, wing: 34, hgt: 10.5, top: 82, takeoff: 22, acc: 15, turn: 0.85, seatY: 4.5, seatZ: 15.8, camD: 35, label: 'Pesawat Penumpang' },
  cessna: { len: 9.6, wing: 11.8, hgt: 3.6, top: 62, takeoff: 14, acc: 19, turn: 1.45, seatY: 1.35, seatZ: 0.35, camD: 13.5, label: 'Pesawat Bali Air' },
}

export interface PlaneModel {
  group: THREE.Group
  props: THREE.Object3D[]
  wheels: THREE.Object3D[]
  strobe: THREE.Mesh
}

export function buildPlaneModel(kind: PlaneKind, stripe: string): PlaneModel {
  const group = new THREE.Group()
  const props: THREE.Object3D[] = []
  const wheels: THREE.Object3D[] = []

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f7f8fa', roughness: 0.32, metalness: 0.15, envMapIntensity: 1.1 })
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripe, roughness: 0.3, metalness: 0.2 })
  const metalMat = new THREE.MeshStandardMaterial({ color: '#dfe4ea', roughness: 0.25, metalness: 0.72, envMapIntensity: 1.3 })
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1c1e22', roughness: 0.65 })
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1d2b35', roughness: 0.06, metalness: 0.75, envMapIntensity: 1.4 })
  const strutMat = new THREE.MeshStandardMaterial({ color: '#9aa3ad', roughness: 0.35, metalness: 0.7 })

  if (kind === 'jet') {
    const body = new THREE.Group()
    body.position.y = 4.0
    group.add(body)

    const fuseGeo = new THREE.LatheGeometry(
      [[0.02, -19], [0.5, -17.5], [1.3, -13.5], [1.95, -8], [2, 0], [2, 11], [1.85, 14], [1.4, 16.4], [0.7, 18], [0.02, 18.7]].map(
        (p) => new THREE.Vector2(p[0], p[1]),
      ),
      20,
    ).rotateX(Math.PI / 2)
    const fuse = new THREE.Mesh(fuseGeo, whiteMat)
    fuse.castShadow = true
    fuse.receiveShadow = true
    body.add(fuse)

    const band = new THREE.Mesh(new THREE.BoxGeometry(4.04, 0.5, 24), stripeMat)
    band.position.set(0, -0.65, 1)
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(4.06, 0.42, 25), glassMat)
    winBand.position.set(0, 0.42, 1.2)
    body.add(band, winBand)
    for (let i = 0; i < 22; i++) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(4.08, 0.5, 0.42), whiteMat)
      pil.position.set(0, 0.38, -10.6 + i * 1.12)
      body.add(pil)
    }
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 1.3), glassMat)
    cockpit.position.set(0, 0.75, 16.4)
    cockpit.rotation.x = 0.55
    body.add(cockpit)

    for (const s of [-1, 1]) {
      const wg = new THREE.BufferGeometry()
      const top = [[1.6, -0.5, 5], [17, 0.9, -3.4], [17, 0.9, -5], [1.6, -0.5, -2.4]].map((v) => [v[0] * s, v[1], v[2]])
      const bot = top.map((v) => [v[0], v[1] - 0.45 * (1.2 - Math.abs(v[0]) / 20), v[2]])
      const P: number[] = []
      const tri = (a: number[], b: number[], c: number[]) => (s > 0 ? P.push(...a, ...b, ...c) : P.push(...a, ...c, ...b))
      tri(top[0], top[1], top[2]); tri(top[0], top[2], top[3])
      tri(bot[0], bot[2], bot[1]); tri(bot[0], bot[3], bot[2])
      tri(top[0], bot[0], bot[1]); tri(top[0], bot[1], top[1])
      tri(top[3], top[2], bot[2]); tri(top[3], bot[2], bot[3])
      wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      wg.computeVertexNormals()
      const wing = new THREE.Mesh(wg, metalMat)
      wing.castShadow = true
      body.add(wing)

      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 1.5), stripeMat)
      winglet.position.set(s * 17, 0.8, -4.4)
      winglet.rotation.z = -s * 0.25
      body.add(winglet)

      // mesin & kipas berputar
      const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.72, 3.8, 14).rotateX(Math.PI / 2), whiteMat)
      eng.position.set(s * 5.6, -1.55, 2.6)
      eng.castShadow = true
      const fan = new THREE.Group()
      fan.position.set(s * 5.6, -1.55, 4.4)
      for (let b = 0; b < 6; b++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.04), darkMat)
        bl.rotation.z = (b / 6) * Math.PI
        fan.add(bl)
      }
      props.push(fan)
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 2.2), metalMat)
      pylon.position.set(s * 5.6, -1.1, 1.8)
      body.add(eng, fan, pylon)

      // lampu ujung sayap (kiri merah, kanan hijau)
      const nav = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? '#ff3226' : '#26ff6e' }))
      nav.position.set(s * 17.1, 1.0, -4.2)
      body.add(nav)

      // ekor datar
      const hg = new THREE.BufferGeometry()
      const q = [[0.6, 0.6, -14], [6.4, 1, -17.6], [6.4, 1, -18.8], [0.6, 0.6, -17.6]].map((v) => [v[0] * s, v[1], v[2]])
      const Q: number[] = []
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
        Q.push(...q[a], ...q[b], ...q[c])
        Q.push(...q[a], ...q[c], ...q[b])
      }
      hg.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3))
      hg.computeVertexNormals()
      body.add(new THREE.Mesh(hg, metalMat))
    }

    // sirip tegak
    const fg = new THREE.BufferGeometry()
    const fv = [[0, 1.4, -11.6], [0, 7.8, -17.4], [0, 7.8, -19.4], [0, 1, -17.8]]
    const F: number[] = []
    for (const x of [0.14, -0.14]) for (const [a, b, c] of x > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const k of [a, b, c]) F.push(x, fv[k][1], fv[k][2])
    fg.setAttribute('position', new THREE.Float32BufferAttribute(F, 3))
    fg.computeVertexNormals()
    body.add(new THREE.Mesh(fg, stripeMat))

    // roda pendarat (ujung bawah tepat di y=0 dunia)
    for (const [x, z] of [[0, 13], [-2.2, 0], [2.2, 0]]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8), strutMat)
      strut.position.set(x, 1.65, z)
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.58, 12).rotateZ(Math.PI / 2), darkMat)
      tire.position.set(x, 0.55, z)
      tire.castShadow = true
      group.add(strut, tire)
      wheels.push(tire)
    }
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b30' }))
    strobe.position.set(0, 7.85, -18.4)
    body.add(strobe)
    return { group, props, wheels, strobe }
  }

  // ---- Pesawat Ringan Cessna Bali Air ----
  const body = new THREE.Group()
  body.position.y = 1.6
  group.add(body)

  const fuseG = new THREE.LatheGeometry(
    [[0.02, -4.6], [0.22, -4.2], [0.46, -1.6], [0.68, -0.2], [0.7, 1.3], [0.62, 2.5], [0.42, 3.6], [0.02, 3.9]].map(
      (q) => new THREE.Vector2(q[0], q[1]),
    ),
    16,
  ).rotateX(Math.PI / 2)
  const fuse = new THREE.Mesh(fuseG, whiteMat)
  fuse.scale.set(1, 1.05, 1)
  fuse.castShadow = true
  body.add(fuse)

  const cBand = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.22, 6.2), stripeMat)
  cBand.position.set(0, -0.1, -0.4)
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.65, 2.1), glassMat)
  cabGlass.position.set(0, 0.45, 0.55)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.9), glassMat)
  windshield.position.set(0, 0.42, 1.85)
  windshield.rotation.x = 0.52
  body.add(cBand, cabGlass, windshield)

  // sayap atas bentang 11.8 m
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.16, 1.65), whiteMat)
  wing.position.set(0, 0.88, 0.3)
  wing.castShadow = true
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(11.82, 0.18, 0.34), stripeMat)
  wingStripe.position.set(0, 0.88, 0.78)
  body.add(wing, wingStripe)

  for (const s of [-1, 1]) {
    // tiang penyangga sayap (strut)
    const A = new THREE.Vector3(s * 0.65, -0.3, 0.4), B = new THREE.Vector3(s * 3.1, 0.84, 0.4)
    const d = B.clone().sub(A), L = d.length()
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, L, 6), strutMat)
    st.position.copy(A.clone().add(B).multiplyScalar(0.5))
    st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    body.add(st)

    const nav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: s > 0 ? '#ff3226' : '#26ff6e' }))
    nav.position.set(s * 5.9, 0.9, 0.6)
    body.add(nav)
  }

  // ekor
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 1.1), stripeMat)
  vTail.position.set(0, 0.85, -4.1)
  vTail.rotation.x = -0.35
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.85), whiteMat)
  hTail.position.set(0, 0.25, -4.15)
  body.add(vTail, hTail)

  // baling-baling depan
  const propGrp = new THREE.Group()
  propGrp.position.set(0, 0.05, 3.92)
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 12).rotateX(Math.PI / 2), stripeMat)
  spinner.position.z = 0.14
  const blade = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.17, 0.05), darkMat)
  propGrp.add(spinner, blade)
  body.add(propGrp)
  props.push(propGrp)

  // roda pendarat (ban tepat menyentuh y=0 dunia)
  for (const [x, z, r] of [[0, 2.3, 0.28], [-1.25, -0.2, 0.34], [1.25, -0.2, 0.34]] as [number, number, number][]) {
    const h = 1.3 - r
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h + 0.3, 6), strutMat)
    leg.position.set(x * 0.72, r + h * 0.5, z)
    leg.rotation.z = -x * 0.32
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2, 12).rotateZ(Math.PI / 2), darkMat)
    tire.position.set(x, r, z)
    tire.castShadow = true
    group.add(leg, tire)
    wheels.push(tire)
  }
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b30' }))
  strobe.position.set(0, 1.62, -4.35)
  body.add(strobe)
  return { group, props, wheels, strobe }
}

export type BoatKind = 'speedboat' | 'jukung'
export const BOAT_SPEC: Record<BoatKind, { len: number; wid: number; top: number; acc: number; turn: number; seatY: number; seatZ: number; label: string }> = {
  speedboat: { len: 8.6, wid: 2.7, top: 34, acc: 11, turn: 1.55, seatY: 0.9, seatZ: -0.5, label: 'Speedboat' },
  jukung: { len: 6.4, wid: 4.4, top: 18, acc: 7, turn: 1.4, seatY: 0.58, seatZ: 0.1, label: 'Perahu Jukung' },
}

export function buildBoatModel(kind: BoatKind, col: string): THREE.Group {
  const g = new THREE.Group()
  const paintMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.2, envMapIntensity: 1.1 })
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f6f5ef', roughness: 0.45 })
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1d2228', roughness: 0.75 })
  const woodMat = new THREE.MeshStandardMaterial({ color: '#c49662', roughness: 0.75 })
  const glassMat = new THREE.MeshStandardMaterial({ color: '#274552', roughness: 0.08, metalness: 0.65 })

  if (kind === 'speedboat') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.95, 7.6), paintMat)
    hull.position.set(0, 0.32, -0.3)
    hull.castShadow = true
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.4, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2), paintMat)
    bow.scale.set(1.32, 0.5, 1)
    bow.position.set(0, 0.4, 4.4)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 7.8), whiteMat)
    deck.position.set(0, 0.8, -0.3)
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.7, 0.15), glassMat)
    ws.position.set(0, 1.18, 1.35)
    ws.rotation.x = -0.45
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 3.6), whiteMat)
    roof.position.set(0, 2.1, -0.5)
    for (const s of [-0.95, 0.95]) for (const z of [0.9, -2.0]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.25, 6), darkMat)
      p.position.set(s, 1.48, z)
      g.add(p)
    }
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.1, 0.65), darkMat)
    motor.position.set(0, 0.5, -4.3)
    g.add(hull, bow, deck, ws, roof, motor)
    return g
  }

  // Perahu Jukung khas Bali
  for (let i = 0; i < 7; i++) {
    const t = i / 6 - 0.5
    const w = 0.72 * Math.pow(Math.cos(t * Math.PI * 0.92), 0.55)
    const up = 0.85 * Math.pow(Math.abs(t * 2), 2.8)
    const seg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, 0.98), i % 2 ? whiteMat : paintMat)
    seg.position.set(0, 0.22 + up, t * 5.6)
    seg.rotation.x = -Math.sign(t) * t * t * 1.1
    seg.castShadow = true
    g.add(seg)
  }
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.8, 5), new THREE.MeshStandardMaterial({ color: '#d9352b', roughness: 0.6 }))
  prow.position.set(0, 1.15, 3.15)
  prow.rotation.x = 0.65
  g.add(prow)
  for (const z of [-1.4, 1.4]) {
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.3, 6).rotateZ(Math.PI / 2), woodMat)
    cross.position.set(0, 0.68, z)
    g.add(cross)
  }
  for (const s of [-2.15, 2.15]) {
    const float = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 6).rotateX(Math.PI / 2), whiteMat)
    float.position.set(s, 0.15, 0.1)
    g.add(float)
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.8, 6), woodMat)
  mast.position.set(0, 2.3, 0.9)
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.0, 0.75, 0.45, 1.15, -2.3, 0.08, 4.2, 0.35], 3))
  sg.computeVertexNormals()
  const sail = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.8 }))
  g.add(mast, sail)
  return g
}
