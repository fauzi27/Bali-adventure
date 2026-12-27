/** Warga, wisatawan, penari Kecak: satu mesh instanced dengan anggota badan yang digerakkan di shader. */
import * as THREE from 'three'
import type { Spot } from './kit'
import { edges, groundAt, HALF, hasWalk, terrainAt } from './map'
import { angLerp, damp, rng, TAU } from './util'

class PB {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  a: number[] = [] // limb, pivotY, tint(0 tetap 1 baju 2 kain 3 kulit), aksesori
  add(g0: THREE.BufferGeometry, col: string, x: number, y: number, z: number, o: { limb?: number; piv?: number; tint?: number; acc?: number; rx?: number; rz?: number; s?: [number, number, number] } = {}) {
    const g = g0.index ? g0.toNonIndexed() : g0
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, 0, o.rz ?? 0)), new THREE.Vector3(...(o.s ?? [1, 1, 1]))))
    const c = new THREE.Color(col), P = g.attributes.position, N = g.attributes.normal
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i))
      this.n.push(N.getX(i), N.getY(i), N.getZ(i))
      this.c.push(c.r, c.g, c.b)
      this.a.push(o.limb ?? 0, o.piv ?? 0, o.tint ?? 0, o.acc ?? 0)
    }
  }
}
const CAPN = 150
type Role = 'local' | 'tourist' | 'kecak' | 'offering' | 'surfer'
interface Person {
  x: number; z: number; y: number; yaw: number; phase: number; speed: number; sp: Spot; tx: number; tz: number; wait: number
  role: Role; shirt: THREE.Color; cloth: THREE.Color; skin: THREE.Color; acc: number; s: number; panic: number; vis: boolean
}
export class People {
  mesh: THREE.InstancedMesh
  list: Person[] = []
  private close = 0
  private uT = { value: 0 }
  constructor(scene: THREE.Scene, spots: Spot[]) {
    const b = new PB()
    const cap = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 2, 7)
    // badan 1.7 m
    b.add(new THREE.CylinderGeometry(0.17, 0.15, 0.5, 10), '#fff', 0, 1.18, 0, { tint: 1, s: [1.12, 1, 0.78] })
    b.add(new THREE.SphereGeometry(0.17, 10, 6), '#fff', 0, 1.4, 0, { tint: 1, s: [1.2, 0.5, 0.8] })
    b.add(new THREE.CylinderGeometry(0.16, 0.2, 0.42, 10), '#fff', 0, 0.8, 0, { tint: 2, s: [1.08, 1, 0.85] })
    b.add(new THREE.CylinderGeometry(0.185, 0.185, 0.07, 10), '#f0c33c', 0, 0.98, 0, { s: [1.04, 1, 0.8] })
    b.add(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 8), '#fff', 0, 1.49, 0, { tint: 3 })
    b.add(new THREE.SphereGeometry(0.125, 12, 9), '#fff', 0, 1.63, 0, { tint: 3, s: [0.92, 1.12, 1] })
    b.add(new THREE.SphereGeometry(0.133, 11, 7, 0, TAU, 0, 1.55), '#1c1512', 0, 1.655, -0.012, { s: [0.96, 1.05, 1.02] })
    for (const s of [-1, 1]) {
      b.add(new THREE.SphereGeometry(0.016, 5, 4), '#17110e', s * 0.045, 1.635, 0.115)
      const L = s > 0 ? 1 : 2, A = s > 0 ? 3 : 4
      b.add(cap(0.07, 0.34), '#fff', s * 0.085, 0.55, 0, { tint: 2, limb: L, piv: 0.82 })
      b.add(cap(0.05, 0.26), '#fff', s * 0.085, 0.24, 0, { tint: 3, limb: L, piv: 0.82 })
      b.add(new THREE.BoxGeometry(0.09, 0.06, 0.2), '#4a3526', s * 0.085, 0.04, 0.035, { limb: L, piv: 0.82 })
      b.add(cap(0.052, 0.18), '#fff', s * 0.225, 1.27, 0, { tint: 1, limb: A, piv: 1.4, rz: s * 0.1 })
      b.add(cap(0.04, 0.26), '#fff', s * 0.25, 1.0, 0.02, { tint: 3, limb: A, piv: 1.4, rz: s * 0.06 })
    }
    // aksesori: 1 udeng, 2 topi jerami, 3 rambut panjang, 4 gebogan (sesajen di kepala), 5 papan selancar
    b.add(new THREE.CylinderGeometry(0.135, 0.14, 0.075, 12), '#fff', 0, 1.7, 0, { acc: 1, tint: 1 })
    b.add(new THREE.ConeGeometry(0.07, 0.17, 5), '#fff', 0, 1.8, 0.09, { acc: 1, tint: 1, rx: 0.3 })
    b.add(new THREE.CylinderGeometry(0.09, 0.14, 0.12, 12), '#d9bd80', 0, 1.78, 0, { acc: 2 })
    b.add(new THREE.CylinderGeometry(0.27, 0.28, 0.02, 14), '#d9bd80', 0, 1.72, 0, { acc: 2 })
    b.add(new THREE.SphereGeometry(0.13, 8, 8), '#1c1512', 0, 1.55, -0.055, { acc: 3, s: [0.95, 1.7, 0.75] })
    b.add(new THREE.CylinderGeometry(0.2, 0.13, 0.09, 12), '#c9962f', 0, 1.82, 0, { acc: 4 })
    for (let k = 0; k < 4; k++) for (let i = 0; i < 7 - k; i++) {
      const a = (i / (7 - k)) * TAU + k
      b.add(new THREE.SphereGeometry(0.062, 5, 4), ['#d8402f', '#f0a42c', '#7fae3e', '#f3d24a'][(i + k) % 4], Math.cos(a) * (0.14 - k * 0.032), 1.92 + k * 0.095, Math.sin(a) * (0.14 - k * 0.032), { acc: 4 })
    }
    b.add(new THREE.ConeGeometry(0.06, 0.2, 6), '#f3eccd', 0, 2.36, 0, { acc: 4 })
    b.add(new THREE.SphereGeometry(1, 10, 8), '#f4f2ea', 0.36, 1.0, 0, { acc: 5, s: [0.04, 1.02, 0.27] })
    b.add(new THREE.SphereGeometry(1, 8, 6), '#e2574c', 0.375, 1.0, 0, { acc: 5, s: [0.032, 0.95, 0.05] })

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3))
    g.setAttribute('aP', new THREE.Float32BufferAttribute(b.a, 4))
    for (const [n, k] of [['iA', 4], ['iS', 3], ['iC', 3], ['iK', 3]] as [string, number][]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(CAPN * k), k))
    const vert = (s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string }, col: boolean) => {
      s.uniforms.uT = this.uT
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aP; attribute vec4 iA; attribute vec3 iS; attribute vec3 iC; attribute vec3 iK; uniform float uT;')
        .replace('#include <begin_vertex>', `vec3 transformed = position;
          // iA: fase, ayunan, pose(0 biasa 1 duduk/kecak 2 selancar), aksesori
          float L = aP.x;
          if (aP.w > .5 && abs(aP.w - iA.w) > .5) transformed = vec3(0., 1.2, 0.);
          float sw = sin(iA.x) * iA.y;
          float ang = 0.; float azr = 0.;
          if (L > .5) {
            ang = (L < 1.5 || L > 3.5) ? sw : -sw;
            if (L > 2.5) ang *= .8;
            if (abs(iA.z - 1.) < .1) {
              if (L < 2.5) ang = -1.45;
              else { ang = -2.75 + sin(uT * 7. + iA.x) * .28; azr = (L < 3.5 ? 1. : -1.) * (.3 + .25 * sin(uT * 3.5)); }
            }
            if (iA.w > 3.5 && iA.w < 4.5 && L > 3.5) ang = -2.9;
            float c = cos(ang), si = sin(ang);
            vec3 q = transformed - vec3(0., aP.y, 0.);
            transformed = vec3(q.x, q.y * c - q.z * si, q.y * si + q.z * c) + vec3(0., aP.y, 0.);
            transformed.x += azr * abs(q.y);
          }
          if (abs(iA.z - 1.) < .1) { transformed.y -= .74; transformed.xz += vec2(sin(uT * 3.5 + iA.x * .2), cos(uT * 3.5)) * .06 * max(0., transformed.y); }
          transformed.y += abs(cos(iA.x)) * iA.y * .05;`)
      if (col) s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nif (aP.z > .5) vColor.rgb = aP.z < 1.5 ? iS : aP.z < 2.5 ? iC : iK;')
    }
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
    m.onBeforeCompile = (s) => vert(s, true)
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
    d.onBeforeCompile = (s) => vert(s, false)
    this.mesh = new THREE.InstancedMesh(g, m, CAPN)
    this.mesh.customDepthMaterial = d
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    let full = 0
    this.mesh.onBeforeShadow = () => {
      full = this.mesh.count
      this.mesh.count = Math.min(full, this.close)
    }
    this.mesh.onAfterShadow = () => {
      this.mesh.count = full
    }
    scene.add(this.mesh)

    const r = rng(17)
    const all = spots.slice()
    // pejalan kaki di trotoar
    for (const e of edges) if (hasWalk(e)) for (let i = 8; i < e.n - 8; i += 11) {
      const s = r() < 0.5 ? 1 : -1, o = HALF[e.kind] + 1.5
      if (r() < 0.75) all.push({ x: e.x[i] - e.tz[i] * o * s, z: e.z[i] + e.tx[i] * o * s, r: 0, n: 1 + Math.floor(r() * 2), kind: 'walk' })
    }
    const col = (l: string[]) => new THREE.Color(l[Math.floor(r() * l.length)])
    for (const sp of all)
      for (let i = 0; i < sp.n; i++) {
        const kec = sp.kind === 'kecak'
        const ring = kec ? 3 + (i % 3) * 1.5 : 0
        const a = kec ? (i / sp.n) * TAU * 3.03 : r() * TAU, R = kec ? ring : Math.sqrt(r()) * sp.r
        const u = r()
        const role: Role = kec ? 'kecak' : sp.r === 0 ? (u < 0.6 ? 'local' : u < 0.78 ? 'offering' : 'tourist') : u < 0.4 ? 'local' : u < 0.5 ? 'offering' : 'tourist'
        const skin = role === 'tourist' && r() < 0.6 ? col(['#e8b893', '#f0c7a4', '#c98d64']) : col(['#a8744c', '#b9835a', '#96633f'])
        const beach = sp.x < -380 && sp.z < 200
        this.list.push({
          x: sp.x + Math.sin(a) * R, z: sp.z + Math.cos(a) * R, y: 0, yaw: kec ? a + Math.PI : sp.look ?? r() * TAU, phase: r() * 9, speed: 0, sp, tx: 0, tz: 0, wait: r() * 4, role, skin,
          shirt: role === 'kecak' ? skin : role === 'local' ? col(['#f5f2ea', '#f5f2ea', '#3b2b55', '#2c6e63', '#b23a2c']) : role === 'offering' ? col(['#f2d25a', '#f7f4ec', '#e7748f', '#6fb7a4']) : col(['#e2574c', '#2b8fb8', '#f3f1ea', '#eab52f', '#38a169', '#d977a8', '#27303c']),
          cloth: role === 'kecak' ? col(['#26262a', '#3a3a3f']) : role === 'local' ? col(['#6b3a2a', '#8a5a2b', '#3f3a5e', '#2f5a4e']) : role === 'offering' ? col(['#a8332a', '#7b3f8c', '#1f6f7a', '#c07a2a']) : col(['#4d6a8a', '#c9b48a', '#2f3b46', '#e9e3d3']),
          acc: role === 'local' ? 1 : role === 'offering' ? 4 : role === 'kecak' ? 0 : beach && r() < 0.22 ? 5 : r() < 0.35 ? 2 : r() < 0.5 ? 3 : 0,
          s: 0.94 + r() * 0.14, panic: 0, vis: false,
        })
        const p = this.list[this.list.length - 1]
        p.tx = p.x
        p.tz = p.z
        p.y = groundAt(p.x, p.z)
      }
  }
  private o = new THREE.Object3D()
  update(dt: number, t: number, px: number, py: number, pz: number, danger: number, far: number) {
    this.uT.value = t
    let n = 0
    const A = this.mesh.geometry.attributes
    const iA = A.iA as THREE.InstancedBufferAttribute, iS = A.iS as THREE.InstancedBufferAttribute, iC = A.iC as THREE.InstancedBufferAttribute, iK = A.iK as THREE.InstancedBufferAttribute
    const near: [number, Person][] = []
    for (const p of this.list) {
      const d = (p.x - px) ** 2 + (p.z - pz) ** 2
      p.vis = d < far * far
      if (p.vis) near.push([d, p])
    }
    near.sort((a, b) => a[0] - b[0])
    this.close = 0
    for (const [d, p] of near) {
      if (n >= CAPN) break
      const D = Math.sqrt(d)
      let want = 0
      if (p.sp.kind === 'walk') {
        if (danger > 5 && D < 4 + danger * 0.35) p.panic = 1.6
        if (p.panic > 0) {
          p.panic -= dt
          want = 3.6
          p.tx = p.x + (p.x - px) * 3
          p.tz = p.z + (p.z - pz) * 3
        } else {
          const td = Math.hypot(p.tx - p.x, p.tz - p.z)
          if (td < 0.5) {
            p.wait -= dt
            if (p.wait < 0) {
              p.wait = 1 + Math.random() * 5
              const R = p.sp.r || 13, a = Math.random() * TAU
              p.tx = p.sp.x + Math.sin(a) * R * Math.random()
              p.tz = p.sp.z + Math.cos(a) * R * Math.random()
              if (!p.sp.r) this.along(p)
            }
          } else want = 1.25
        }
        p.speed += (want - p.speed) * damp(6, dt)
        if (p.speed > 0.05) {
          const a = Math.atan2(p.tx - p.x, p.tz - p.z)
          p.yaw = angLerp(p.yaw, a, damp(7, dt))
          const nx = p.x + Math.sin(p.yaw) * p.speed * dt, nz = p.z + Math.cos(p.yaw) * p.speed * dt
          const g = groundAt(nx, nz, p.y + 1)
          if (Math.abs(g - p.y) < 0.7 && terrainAt(nx, nz) > 0.1) {
            p.x = nx
            p.z = nz
            p.y += (g - p.y) * damp(14, dt)
          } else {
            p.tx = p.x
            p.tz = p.z
          }
        }
      }
      if (d < 1800) this.close = n + 1
      p.phase += p.speed * dt * 5.4
      const seat = p.sp.kind === 'kecak' || p.sp.kind === 'sit'
      this.o.position.set(p.x, p.y, p.z)
      this.o.rotation.y = p.yaw
      this.o.scale.setScalar(p.s)
      this.o.updateMatrix()
      this.mesh.setMatrixAt(n, this.o.matrix)
      iA.setXYZW(n, p.sp.kind === 'kecak' ? p.phase + t * 0.2 : p.phase, Math.min(0.85, p.speed * 0.42) + (seat ? 0 : 0.02), p.sp.kind === 'kecak' ? 1 : 0, p.acc)
      iS.setXYZ(n, p.shirt.r, p.shirt.g, p.shirt.b)
      iC.setXYZ(n, p.cloth.r, p.cloth.g, p.cloth.b)
      iK.setXYZ(n, p.skin.r, p.skin.g, p.skin.b)
      n++
    }
    void py
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    iA.needsUpdate = iS.needsUpdate = iC.needsUpdate = iK.needsUpdate = true
  }
  /** pejalan trotoar bergerak searah jalan */
  private along(p: Person) {
    let best = 1e9, e0 = edges[0], i0 = 0
    for (const e of edges) for (let i = 0; i < e.n; i += 3) {
      const d = (e.x[i] - p.sp.x) ** 2 + (e.z[i] - p.sp.z) ** 2
      if (d < best) {
        best = d
        e0 = e
        i0 = i
      }
    }
    const q = Math.max(0, Math.min(e0.n - 1, i0 + Math.round((Math.random() - 0.5) * 8)))
    p.tx = p.sp.x + e0.x[q] - e0.x[i0]
    p.tz = p.sp.z + e0.z[q] - e0.z[i0]
  }
}
