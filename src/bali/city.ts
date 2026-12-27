/** Jalan, jembatan tol, permukiman, pertokoan, perabot jalan, dan sebaran vegetasi. */
import * as THREE from 'three'
import type { Mat, Pen } from './build'
import { bale, candiBentar, GOLD, guardian, PARAS, penjor, roof, shrine, wall, WOOD, type World } from './kit'
import { edges, groundAt, H, HALF, hasWalk, nearestRoad, nodes, NX, NZ, reserved, splatAt, terrainAt, X0, X1, Z0, Z1, CELL, type Edge } from './map'
import { clamp, lerp, noise, rng, smooth } from './util'
import { SIGNS } from './tex'

const _c = new THREE.Color()
/** pita sepanjang jalan dari offset oa ke ob (kiri negatif) */
function ribbon(w: World, e: Edge, mat: Mat, oa: number, ob: number, ya: number, yb: number, col: string, i0 = 0, i1 = e.n - 1, vlen = 14, ua = 0, ub = 1) {
  _c.set(col)
  for (let i = i0; i < i1; i++) {
    const b = w.batch.buf(e.x[i], e.z[i], mat)
    b.grow(4)
    const v0 = b.v
    for (const [k, o, y, u] of [[i, oa, ya, ua], [i, ob, yb, ub], [i + 1, oa, ya, ua], [i + 1, ob, yb, ub]] as number[][]) {
      const q = b.v++
      b.p[q * 3] = e.x[k] - e.tz[k] * o
      b.p[q * 3 + 1] = e.y[k] + y
      b.p[q * 3 + 2] = e.z[k] + e.tx[k] * o
      // normal tegak lurus pita
      const dy = yb - ya, dl = Math.hypot(ob - oa, dy) || 1
      const s = Math.sign(ob - oa) || 1
      const nh = (-dy / dl) * s
      b.n[q * 3] = -e.tz[k] * nh
      b.n[q * 3 + 1] = Math.abs(ob - oa) / dl
      b.n[q * 3 + 2] = e.tx[k] * nh
      b.c[q * 3] = _c.r; b.c[q * 3 + 1] = _c.g; b.c[q * 3 + 2] = _c.b
      b.u[q * 2] = u
      b.u[q * 2 + 1] = e.s[k] / vlen
    }
    b.idx.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2)
  }
}
/** pita tegak dua sisi untuk pagar / sisi dek */
function fence(w: World, e: Edge, mat: Mat, o: number, y0: number, y1: number, th: number, col: string, i0: number, i1: number) {
  for (let i = i0; i < i1; i++) {
    const mx = (e.x[i] + e.x[i + 1]) / 2, mz = (e.z[i] + e.z[i + 1]) / 2, my = (e.y[i] + e.y[i + 1]) / 2
    const L = Math.hypot(e.x[i + 1] - e.x[i], e.z[i + 1] - e.z[i])
    const p = w.pen(mx - e.tz[i] * o, my, mz + e.tx[i] * o, Math.atan2(e.tx[i], e.tz[i]))
    p.box(mat, th, y1 - y0, L + 0.25 + Math.abs(o) * 0.02, 0, y0, 0, col, { rx: -Math.atan2(e.y[i + 1] - e.y[i], L) })
  }
}
function railCols(w: World, e: Edge, o: number, i0: number, i1: number, h = 1.1) {
  for (let i = i0; i < i1; i++) {
    const p = w.pen((e.x[i] + e.x[i + 1]) / 2 - e.tz[i] * o, e.y[i], (e.z[i] + e.z[i + 1]) / 2 + e.tx[i] * o, Math.atan2(e.tx[i], e.tz[i]))
    p.col(0.4, e.len / (e.n - 1) + 0.3, h, 0, 0, -1)
  }
}

export const STATUES = ['SIM', 'GWK', 'SAN', 'MGW']
export interface Gate { x: number; y: number; z: number; yaw: number; bars: THREE.Object3D[]; open: number }
export const gates: Gate[] = []

function roads(w: World) {
  for (const e of edges) {
    const hw = HALF[e.kind]
    const na = nodes[e.a].r, nb = nodes[e.b].r
    const ia = Math.ceil((na + 1) / (e.len / (e.n - 1))), ib = e.n - 1 - Math.ceil((nb + 1) / (e.len / (e.n - 1)))
    const m: Mat = e.kind === 'raya' ? 'road4' : e.kind === 'jalan' ? 'road2' : 'toll'
    ribbon(w, e, m, -hw, hw, 0, 0, '#ffffff')
    if (e.kind === 'tol') {
      // dek, sisi, pagar, tiang pancang
      ribbon(w, e, 'concrete', hw, -hw, -1.1, -1.1, '#8f8d88')
      const ga = e.a === 'TC' ? 3 : Math.max(5, ia + 2), gb = e.b === 'TC' ? e.n - 4 : Math.min(e.n - 6, ib - 2)
      for (const s of [-1, 1]) {
        fence(w, e, 'concrete', s * (hw + 0.1), -1.1, 0.85, 0.35, '#d8d5cd', ga, gb)
        fence(w, e, 'metal', s * (hw + 0.1), 1.05, 1.18, 0.12, '#c3cad0', ga, gb)
        railCols(w, e, s * (hw + 0.1), ga, gb)
        // pemisah lajur motor
        const sa = e.a === 'TC' ? 6 : 20, sb = e.b === 'TC' ? e.n - 7 : e.n - 21
        fence(w, e, 'metal', s * 8.75, 0.55, 0.8, 0.12, '#e2b531', sa, sb)
        for (let i = sa; i < sb; i++) w.pen(e.x[i] - e.tz[i] * s * 8.75, e.y[i], e.z[i] + e.tx[i] * s * 8.75).box('metal', 0.14, 0.8, 0.14, 0, 0, 0, '#aeb4ba')
        railCols(w, e, s * 8.75, sa, sb, 0.8)
      }
      fence(w, e, 'concrete', 0, 0, 0.8, 0.42, '#e6e3db', ga + 3, gb - 3)
      railCols(w, e, 0, ga + 3, gb - 3, 0.8)
      for (let i = 4; i < e.n - 2; i += 6) {
        const p = w.pen(e.x[i], e.y[i], e.z[i], Math.atan2(e.tx[i], e.tz[i]))
        const g = terrainAt(e.x[i], e.z[i])
        if (e.y[i] - g > 2.4) {
          p.box('concrete', hw * 2 - 1, 1.1, 1.8, 0, -2.2, 0, '#b9b6ae')
          for (const s of [-1, 0, 1]) p.cyl('concrete', 0.75, 0.85, e.y[i] + 13, s * 8.4, -e.y[i] - 15, 0, '#aba89f', 10)
        }
        for (const s of [-1, 1]) {
          p.cyl('metal', 0.08, 0.14, 8, s * hw, 0.8, 0, '#cfd5da', 6)
          p.limb('metal', [s * hw, 8.6, 0], [s * (hw - 2.6), 9.1, 0], 0.07, 0.05, '#cfd5da', 5, false)
          p.box('glow', 0.9, 0.12, 0.35, s * (hw - 2.8), 9, 0, '#ffeec4')
          pool(e.x[i] - e.tz[i] * s * (hw - 4), e.y[i] + 0.06, e.z[i] + e.tx[i] * s * (hw - 4), 8)
        }
      }
      // gerbang tol
      const land = e.a === 'TC' ? e.n - 1 - 9 : 9
      const yaw = Math.atan2(e.tx[land], e.tz[land]) + (e.a === 'TC' ? Math.PI : 0)
      tollGate(w, e.x[land], e.y[land], e.z[land], yaw)
      continue
    }
    if ((e.a === 'LMB_N' && e.b === 'CNG_N') || (e.a === 'CNG_N' && e.b === 'LMB_N')) {
      // Jembatan Kuning ikonik Nusa Lembongan – Nusa Ceningan
      ribbon(w, e, 'concrete', hw, -hw, -0.7, -0.7, '#e2b21c')
      for (const s of [-1, 1]) {
        fence(w, e, 'metal', s * (hw + 0.08), -0.6, 1.25, 0.22, '#facc15', 0, e.n - 1)
        railCols(w, e, s * (hw + 0.08), 0, e.n - 1, 1.25)
      }
      for (const ti of [1, e.n - 2]) {
        const p = w.pen(e.x[ti], e.y[ti], e.z[ti], Math.atan2(e.tx[ti], e.tz[ti]))
        for (const s of [-1, 1]) {
          p.box('metal', 0.65, 11, 0.65, s * (hw + 0.25), -0.6, 0, '#eab308')
          p.cyl('concrete', 0.55, 0.65, e.y[ti] + 1, s * (hw + 0.25), -e.y[ti] - 1, 0, '#a8a29e', 8)
        }
        p.box('metal', hw * 2 + 1.1, 0.8, 0.65, 0, 9.6, 0, '#facc15')
      }
      for (let i = 1; i < e.n - 1; i += 2) {
        for (const s of [-1, 1]) {
          const t = i / (e.n - 1)
          const archY = 3.2 + Math.pow(Math.abs(t - 0.5) * 2, 1.8) * 6.4
          const p = w.pen(e.x[i], e.y[i], e.z[i], Math.atan2(e.tx[i], e.tz[i]))
          p.box('metal', 0.08, archY, 0.08, s * (hw + 0.25), 0.9, 0, '#fef08a')
        }
      }
      continue
    }
    if (hasWalk(e)) {
      for (const s of [-1, 1]) {
        if (s < 0) ribbon(w, e, 'walk', -hw - 2.4, -hw, 0.17, 0.17, '#ffffff', ia, ib, 4, 1, 0)
        else ribbon(w, e, 'walk', hw, hw + 2.4, 0.17, 0.17, '#ffffff', ia, ib, 4, 0, 1)
        fence(w, e, 'concrete', s * (hw + 2.45), -0.6, 0.17, 0.12, '#a19a8d', ia, ib)
        fence(w, e, 'concrete', s * (hw + 0.03), -0.2, 0.172, 0.08, '#c9c4ba', ia, ib)
      }
    } else {
      ribbon(w, e, 'concrete', -hw - 1.5, -hw, -0.4, 0, '#a08c6c')
      ribbon(w, e, 'concrete', hw, hw + 1.5, 0, -0.4, '#a08c6c')
    }
  }
  // persimpangan
  for (const id in nodes) {
    const n = nodes[id]
    const p = w.pen(n.x, n.y, n.z)
    const g = new THREE.CircleGeometry(n.r, 28).rotateX(-Math.PI / 2)
    p.geo('asphalt', g, 0, 0.03, 0, '#ffffff', undefined, [1, 1, 1], (n.r * 2) / 5, (n.r * 2) / 5)
    const tol = id === 'TC'
    if (tol) {
      p.cyl('concrete', n.r, n.r, 1.1, 0, -1.1, 0, '#c6c3bb', 28)
      for (let k = 0; k < 5; k++) p.cyl('concrete', 1, 1.1, 22, Math.cos(k * 1.26) * 9, -23, Math.sin(k * 1.26) * 9, '#aba89f', 10)
    }
    // zebra cross di tiap lengan
    if (!tol)
      for (const e of n.edges) {
        const st = e.len / (e.n - 1)
        const i = e.a === id ? Math.ceil((n.r + 3) / st) : e.n - 1 - Math.ceil((n.r + 3) / st)
        if (e.kind === 'tol' || i < 1 || i > e.n - 2) continue
        const hw = HALF[e.kind]
        const q = w.pen(e.x[i], e.y[i] + 0.012, e.z[i], Math.atan2(e.tx[i], e.tz[i]))
        for (let k = 0; k < Math.floor(hw * 2 / 1.1) - 1; k++) q.box('plain', 0.55, 0.02, 3, -hw + 1.2 + k * 1.1, 0, 0, '#eceae2')
      }
    if (tol)
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2, x = Math.sin(a) * n.r, z = Math.cos(a) * n.r
        if (n.edges.some((e) => {
          const s = e.a === id ? 1 : -1, i = e.a === id ? 2 : e.n - 3
          return (x * e.tx[i] * s + z * e.tz[i] * s) / n.r > 0.55
        })) continue
        p.push(x, 0, z, a)
        p.box('concrete', 2.9, 1.95, 0.35, 0, -1.1, 0, '#d8d5cd')
        p.col(2.9, 0.4, 1.1)
        p.pop()
      }
  }
  // bundaran patung khas Bali di beberapa simpang besar
  for (const id of STATUES) {
    const n = nodes[id]
    const p = w.pen(n.x, n.y, n.z, 0.6)
    p.cyl('stone', 3.1, 3.3, 0.6, 0, 0, 0, '#d6cfc0', 20)
    p.cyl('plain', 2.8, 2.8, 0.1, 0, 0.6, 0, '#5f9440', 20)
    p.cyl('paras', 1.5, 1.9, 1.6, 0, 0.6, 0, PARAS, 12)
    p.push(0, 2.2, 0)
    guardian(p, 1.9, false)
    p.pop()
    p.col(5, 5, 6)
  }
}

export function tollGate(w: World, x: number, y: number, z: number, yaw: number) {
  const p = w.pen(x, y, z, yaw)
  p.box('concrete', 31, 0.7, 9, 0, 5.6, 0, '#efeae0')
  p.box('plain', 31.2, 0.8, 9.2, 0, 5.5, 0, '#0b5c3b')
  for (const o of [-12, 0, 12]) roof(p, 'tile', 11, 10.5, 3.2, o, 6.3, 0)
  p.sign('GERBANG TOL BALI MANDARA', 13, 1.6, 0, 6.5, 5.5)
  p.sign('GERBANG TOL BALI MANDARA', 13, 1.6, 0, 6.5, -5.5, Math.PI)
  const g: Gate = { x, y, z, yaw, bars: [], open: 0 }
  for (const o of [-12.9, -8.8, -4.8, 0, 4.8, 8.8, 12.9]) {
    const c = Math.abs(o) > 12
    p.box('concrete', c ? 0.7 : 1, 0.35, 9, o, 0, 0, '#d9d4c8')
    p.box('plain', c ? 0.72 : 1.02, 0.36, 1, o, 0, 4.4, '#e8b92e')
    p.box('plain', c ? 0.72 : 1.02, 0.36, 1, o, 0, -4.4, '#e8b92e')
    p.box('paras', 0.5, 5.4, 0.5, o, 0.2, -2.6, PARAS)
    p.box('paras', 0.5, 5.4, 0.5, o, 0.2, 2.6, PARAS)
    p.col(c ? 0.7 : 0.95, 9, 5, o, 0)
    if (!c && o) {
      p.box('glass', 0.9, 1.9, 2.1, o, 0.35, 0, '#53707c')
      p.box('plain', 0.96, 0.7, 2.2, o, 0.35, 0, '#0b5c3b')
      p.box('plain', 0.96, 0.25, 2.2, o, 2.2, 0, '#f4f1ea')
    }
  }
  const mat = new THREE.MeshStandardMaterial({ color: '#d9322f', roughness: 0.6 })
  for (const [o, side] of [[2.4, 1], [6.8, 1], [-2.4, -1], [-6.8, -1]]) {
    p.box('glow', 0.7, 0.4, 0.1, o, 5, side * 4.7, '#48e07e')
    p.box('glow', 0.7, 0.4, 0.1, o, 5, -side * 4.7, '#48e07e')
    const piv = new THREE.Group()
    const q = p.world(o + 1.7 * side, 1.05, 0.9 * side)
    piv.position.copy(q)
    piv.rotation.set(0, yaw, 0, 'YXZ')
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 0.1).translate(-1.55 * side, 0, 0), mat)
    piv.add(bar)
    piv.userData.s = side
    w.scene.add(piv)
    g.bars.push(piv)
  }
  gates.push(g)
}

// ------------------------------------------------------------------ kolam cahaya lampu
const pools: [number, number, number, number][] = []
function pool(x: number, y: number, z: number, r: number) {
  pools.push([x, y, z, r])
}

// ------------------------------------------------------------------ bangunan
const PLASTER = ['#f3e7d2', '#efe0c8', '#fbf4e8', '#e9d2b6', '#dfe6dd', '#f2d9c4', '#e6dcc9', '#d9c3a5', '#cfd8d6', '#f0cfae']
function ruko(p: Pen, wd: number, d: number, fl: number, v: number, sign: string) {
  const c = PLASTER[v % PLASTER.length]
  p.box('concrete', wd + 0.4, 3.4, d + 1.6, 0, -3.2, 0.5, '#cbc5b9')
  p.box('plaster', wd, 3.7 + (fl - 1) * 3.3, d, 0, 0.1, 0, c)
  p.geo('shop', new THREE.PlaneGeometry(wd - 0.9, 3), 0, 1.72, d / 2 + 0.05, '#ffffff', undefined, [1, 1, 1], Math.max(0.5, Math.round((wd - 0.9) / 3) / 4), 1)
  for (const s of [-1, 1]) p.box('paras', 0.55, 3.6, 0.6, s * (wd / 2 - 0.27), 0.1, d / 2 + 0.1, PARAS)
  p.box('paras', wd + 0.4, 0.3, 1.1, 0, 3.55, d / 2 + 0.25, PARAS)
  p.sign(sign, Math.min(wd - 0.6, 6.4), 1.05, 0, 3.95, d / 2 + 0.42)
  if (v % 3 !== 1) {
    const ac = ['#b23a2c', '#2f7a62', '#d99a2b', '#2f5f93'][v % 4]
    for (let i = 0; i < 6; i++) p.box('plain', (wd - 0.8) / 6, 0.06, 1.7, -wd / 2 + 0.4 + ((i + 0.5) * (wd - 0.8)) / 6, 3.05, d / 2 + 0.95, i % 2 ? '#f6f0e2' : ac, { rx: 0.3 })
  }
  for (let f = 1; f < fl; f++) {
    const y = 0.1 + 3.7 + (f - 1) * 3.3
    p.box('facade', wd - 1, 3.2, 0.24, 0, y + 0.04, d / 2 + 0.04, '#ffffff')
    p.box('facade', wd - 1.4, 3.2, 0.1, 0, y + 0.04, -d / 2 - 0.02, '#ffffff')
    p.box('paras', wd + 0.3, 0.24, d + 0.4, 0, y - 0.05, 0, PARAS)
    for (const s of [-1, 1]) for (const q of [-0.24, 0.24]) {
      p.box('paras', 0.14, 1.75, 1.5, s * (wd / 2 + 0.02), y + 0.75, q * d, PARAS)
      p.box('glass', 0.16, 1.45, 1.36, s * (wd / 2 + 0.05), y + 0.9, q * d, '#4e6b78')
      p.box('paras', 0.5, 0.12, 1.8, s * (wd / 2 + 0.2), y + 2.55, q * d, PARAS)
    }
    if ((v + f) % 2 === 0) {
      p.box('concrete', wd * 0.62, 0.16, 1.2, 0, y + 0.1, d / 2 + 0.65, '#ded7c9')
      p.box('wood', wd * 0.62, 0.1, 0.1, 0, y + 1.1, d / 2 + 1.2, WOOD)
      for (let i = 0; i <= 6; i++) p.box('wood', 0.07, 0.9, 0.07, -wd * 0.31 + (i * wd * 0.62) / 6, y + 0.25, d / 2 + 1.2, WOOD)
    }
    p.box('metal', 0.85, 0.6, 0.35, wd * 0.36, y + 0.5, d / 2 + 0.35, '#e8eaec')
  }
  const top = 3.8 + (fl - 1) * 3.3
  if (v % 5 < 3) roof(p, 'tile', wd + 1.3, d + 1.3, 2.7, 0, top + 0.15, 0)
  else {
    p.box('paras', wd + 0.3, 0.8, 0.3, 0, top, d / 2, PARAS)
    p.box('paras', 0.3, 0.8, d, -wd / 2, top, 0, PARAS)
    p.box('paras', 0.3, 0.8, d, wd / 2, top, 0, PARAS)
    for (const s of [-1, 1]) p.frustum('paras', 0.9, 0.9, 0.1, 0.1, 1.5, s * (wd / 2 - 0.3), top + 0.7, d / 2 - 0.2, PARAS)
    p.frustum('paras', 2.2, 0.6, 0.5, 0.3, 1.2, 0, top + 0.7, d / 2, PARAS)
    p.cyl('plain', 0.75, 0.75, 1.4, -wd * 0.25, top + 0.6, -d * 0.2, '#e8791f', 10)
    p.box('metal', 1.6, 0.6, 1.6, -wd * 0.25, top, -d * 0.2, '#6c7278')
  }
  p.col(wd, d, top + 1)
}
function compound(p: Pen, v: number, full: boolean) {
  const W = 19, D = 21
  p.box('concrete', W, 3, D, 0, -3, 0, '#a98f6c')
  if (full) {
    wall(p, -W / 2, D / 2, -1.6, D / 2, 1.8)
    wall(p, 1.6, D / 2, W / 2, D / 2, 1.8)
    wall(p, -W / 2, D / 2, -W / 2, -D / 2, 1.7)
    wall(p, W / 2, D / 2, W / 2, -D / 2, 1.7)
    wall(p, -W / 2, -D / 2, W / 2, -D / 2, 1.7)
    // angkul-angkul
    p.push(0, 0, D / 2)
    for (const s of [-1, 1]) p.box('brick', 1, 3, 1.1, s * 1.45, 0, 0), p.box('paras', 0.4, 1.6, 1.2, s * 1.45, 0.7, 0, PARAS)
    p.box('brick', 3.9, 0.7, 1, 0, 2.6, 0)
    p.box('paras', 4.3, 0.2, 1.5, 0, 3.3, 0, PARAS)
    roof(p, v % 2 ? 'alang' : 'tile', 4.8, 2.5, 1.7, 0, 3.6, 0)
    p.col(0.9, 1, 3, -1.5, 0)
    p.col(0.9, 1, 3, 1.5, 0)
    p.pop()
  }
  // bale daja / rumah utama
  const c = PLASTER[v % PLASTER.length]
  p.box('stone', 11.4, 0.6, 7.4, 1.6, 0, -5.4)
  p.box('plaster', 10, 3.1, 5.6, 1.6, 0.6, -5.8, c)
  p.box('brick', 10.1, 0.8, 5.7, 1.6, 0.6, -5.8)
  p.box('wood', 1.5, 2.3, 0.12, 1.6, 0.6, -2.95, '#a5622f')
  p.box('gold', 0.55, 1.8, 0.14, 1.6, 0.85, -2.92, GOLD)
  for (const s of [-1, 1]) {
    p.box('wood', 1.6, 1.5, 0.12, 1.6 + s * 3, 1.5, -2.95, '#a5622f')
    p.box('glass', 1.3, 1.2, 0.14, 1.6 + s * 3, 1.65, -2.94, '#3f5a62')
  }
  for (let i = 0; i < 4; i++) p.box('wood', 0.2, 3.1, 0.2, -3.2 + i * 3.2, 0.6, -2, WOOD)
  roof(p, 'tile', 13.2, 9, 3.4, 1.6, 3.8, -5.3)
  p.col(11, 7, 4, 1.6, -5.6)
  if (full) {
    p.push(-5, 0, 3.6)
    bale(p, 4.6, 4.2, { roof: v % 2 ? 'alang' : 'tile', h: 2.4 })
    p.pop()
    p.push(5.6, 0, 4.2, 0)
    bale(p, 5, 3.8, { roof: 'tile', h: 2.4, walls: true })
    p.pop()
  }
  // sanggah di sudut kaja-kangin
  for (let i = 0; i < 3; i++) {
    p.push(-7.6, 0, -8.6 + i * 2.2, Math.PI / 2)
    shrine(p, 0.95, i === 1 ? 'alang' : 'ijuk')
    p.pop()
  }
}
function villa(p: Pen, v: number, w: World) {
  const c = ['#fbf8f1', '#ece4d6', '#e2d6c3'][v % 3]
  p.box('concrete', 20, 3.2, 20, 0, -3, 0, '#d8cfbd')
  p.box('plaster', 13, 3.4, 7.5, 0, 0.2, -5, c)
  p.box('glass', 9.5, 2.7, 0.15, 0, 0.4, -1.2, '#48626d')
  p.box('wood', 13.6, 0.3, 9.4, 0, 3.6, -4.4, '#a97a4c')
  if (v % 2) {
    p.box('plaster', 8, 3.1, 6.5, -2, 3.9, -5.2, c)
    p.box('glass', 6, 2.3, 0.15, -2, 4.2, -1.9, '#48626d')
    roof(p, 'tile', 9.6, 8.2, 2.7, -2, 7.1, -5.2)
  } else roof(p, 'alang', 15, 10.4, 4.4, 0, 3.9, -4.6)
  p.box('stone', 9.4, 0.3, 4.9, 1, 0.05, 4, '#e8dfcc')
  p.box('glass', 8.6, 0.32, 4.1, 1, 0.08, 4, '#36c3d8')
  wall(p, -10, 10, -2, 10, 1.6, 'stone')
  wall(p, 1.4, 10, 10, 10, 1.6, 'stone')
  p.box('wood', 3, 2.1, 0.15, -0.3, 0, 10, '#8f5f35')
  p.col(13, 7.6, 7, 0, -5)
  for (const [x, z] of [[-7.5, 5], [7.8, 6.4]]) {
    const q = p.world(x, 0, z)
    w.tree(x < 0 ? 'frangi' : 'palm', q.x, q.z, 0.8)
  }
}
function warung(p: Pen, v: number, s: string) {
  p.box('concrete', 6.4, 2.6, 5, 0, -2.4, 0, '#b7ab97')
  p.box('wood', 5.6, 2.6, 3, 0, 0.2, -0.8, ['#6fa38a', '#c98f4c', '#7c9cc0'][v % 3])
  p.box('wood', 5.8, 0.12, 1.1, 0, 1.2, 1.1, '#c99a62')
  p.box('wood', 5.6, 1, 0.1, 0, 0.2, 1.4, '#9c6b3e')
  for (let i = 0; i < 9; i++) p.box('plain', 0.3, 0.42, 0.25, -2.3 + i * 0.58, 1.32, 1.1, ['#d23f31', '#f0b52c', '#2f8f5b', '#2b6fb0', '#f3efe2'][i % 5])
  p.box('metal', 7, 0.1, 5.4, 0, 2.95, 0.3, '#c67a4c', { rx: 0.13 })
  for (const q of [-1, 1]) p.box('wood', 0.12, 2.6, 0.12, q * 3, 0.1, 2.6, '#8a5e36')
  p.sign(s, 4.8, 0.8, 0, 3, 2.95)
  for (const q of [-1, 1]) p.box('plain', 1.5, 0.42, 0.4, q * 1.3, 0.2, 2.2, ['#c0392b', '#2c78b8'][v % 2])
  p.col(5.8, 4, 3, 0, -0.4)
}
function spbu(p: Pen, w: World) {
  p.box('concrete', 34, 2.2, 26, 0, -2.1, 0, '#c3c2bd')
  p.box('plain', 25, 0.9, 13, 0, 5.4, 3, '#f6f6f3')
  p.box('plain', 25.2, 0.45, 13.2, 0, 5.4, 3, '#d3232a')
  for (const x of [-7.5, 7.5]) {
    p.box('paras', 0.7, 5.4, 0.7, x, 0, 3, '#f0ece2')
    p.box('concrete', 1.6, 0.25, 7, x, 0.05, 3, '#e8b92e')
    p.col(1.4, 6.6, 3, x, 3)
    for (const z of [0.8, 5.2]) {
      p.box('plain', 1, 1.9, 0.75, x, 0.3, z, z > 3 ? '#d3232a' : '#1d5fae')
      p.box('glass', 0.8, 0.5, 0.8, x, 1.5, z, '#20303a')
      p.box('plain', 1.02, 0.28, 0.77, x, 2.05, z, '#f6f6f3')
    }
    for (let k = 0; k < 3; k++) p.box('glow', 1.6, 0.08, 0.7, x * 0.6, 5.36, -1 + k * 4, '#fff4d8')
  }
  p.sign('SPBU', 5, 0.9, 0, 5.4, 9.66)
  p.box('plaster', 15, 3.8, 6, 0, 0.1, -8.6, '#f7f2e8')
  p.geo('shop', new THREE.PlaneGeometry(13, 2.9), 0, 1.7, -5.55, '#ffffff', undefined, [1, 1, 1], 1, 1)
  p.sign('MINI MARKET 24 JAM', 8, 1, 0, 3.4, -5.5)
  roof(p, 'tile', 17, 8, 2.6, 0, 4, -8.6)
  p.col(15, 6, 5, 0, -8.6)
  p.box('metal', 0.4, 7.5, 0.4, 15, 0, 10.5, '#d5d9dc')
  p.box('plain', 3.4, 4.6, 0.4, 15, 3.4, 10.5, '#f6f6f3')
  for (const s of [0, Math.PI]) {
    p.push(15, 0, 10.5, s)
    p.sign('SPBU', 3.2, 1.3, 0, 6.6, 0.24)
    p.sign('PERTALITE 10.000', 3.2, 0.9, 0, 5.4, 0.24)
    p.sign('PERTAMAX 12.500', 3.2, 0.9, 0, 4.3, 0.24)
    p.pop()
  }
  const q = p.world(0, 0, 3)
  w.fuel.push({ x: q.x, z: q.z, r: 16 })
}

function placeCity(w: World) {
  const r = rng(77)
  const free = (x: number, z: number, R: number) => w.occ.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > (o.r + R) ** 2)
  const fits = (x: number, z: number, wd: number, d: number, ry: number, maxDy = 2.6) => {
    if (reserved(x, z, 3)) return false
    const c = Math.cos(ry), s = Math.sin(ry)
    let lo = 1e9, hi = -1e9
    for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) {
      const lx = (a * wd) / 2, lz = (b * d) / 2
      const px = x + lx * c + lz * s, pz = z - lx * s + lz * c
      const h = terrainAt(px, pz)
      if (h < 3.1) return false
      lo = Math.min(lo, h)
      hi = Math.max(hi, h)
      const q = nearestRoad(px, pz, 24)
      if (q && q.dist < HALF[q.edge.kind] + 4.5) return false
    }
    return hi - lo < maxDy
  }
  const names = SIGNS.slice(0, 16).map((s) => s[0])
  // SPBU di beberapa ruas utama (termasuk Kuta Selatan)
  for (const [a, b, f, side] of [['KUT', 'SIM', 0.5, 1], ['TW', 'JB', 0.55, 1], ['GWK', 'PDT', 0.42, 1], ['MGW', 'SEM', 0.55, -1], ['BNH', 'NR', 0.55, -1]] as [string, string, number, number][]) {
    const e = edges.find((q) => q.a === a && q.b === b)!
    const i = Math.round(e.n * f)
    const o = (HALF[e.kind] + 16.5) * side
    const x = e.x[i] - e.tz[i] * o, z = e.z[i] + e.tx[i] * o
    const ry = Math.atan2(e.x[i] - x, e.z[i] - z)
    spbu(w.pen(x, e.y[i] + 0.12, z, ry), w)
    w.occ.push({ x, z, r: 21 })
  }
  let count = 0
  for (const e of edges) {
    if (e.zone === 'none') continue
    for (const side of [-1, 1]) {
      let s = nodes[e.a].r + 9
      while (s < e.len - nodes[e.b].r - 9) {
        const u = r()
        const zone = e.zone
        let kind: 'ruko' | 'compound' | 'villa' | 'warung' | 'skip' = 'skip'
        if (zone === 'kota') kind = u < 0.72 ? 'ruko' : u < 0.88 ? 'compound' : 'warung'
        else if (zone === 'wisata') kind = u < 0.4 ? 'ruko' : u < 0.62 ? 'villa' : u < 0.8 ? 'warung' : u < 0.92 ? 'compound' : 'skip'
        else if (zone === 'desa') kind = u < 0.64 ? 'compound' : u < 0.8 ? 'warung' : u < 0.9 ? 'ruko' : 'skip'
        else if (zone === 'bukit') kind = u < 0.2 ? 'villa' : u < 0.3 ? 'warung' : 'skip'
        else if (zone === 'sawah') kind = u < 0.1 ? 'compound' : u < 0.18 ? 'warung' : 'skip'
        const wd = kind === 'ruko' ? 7 + Math.floor(r() * 3) * 2 : kind === 'compound' ? 19 : kind === 'villa' ? 20 : kind === 'warung' ? 7 : 18
        const d = kind === 'ruko' ? 10 + r() * 3 : kind === 'compound' ? 21 : kind === 'villa' ? 20 : 5
        const i = clamp(Math.round(((s + wd / 2) / e.len) * (e.n - 1)), 0, e.n - 1)
        s += wd + (kind === 'ruko' ? (r() < 0.7 ? 0.5 : 5) : 3 + r() * 5)
        if (kind === 'skip') continue
        const o = (HALF[e.kind] + 3.6 + d / 2 + (kind === 'ruko' ? 0.4 : 1)) * side
        const x = e.x[i] - e.tz[i] * o, z = e.z[i] + e.tx[i] * o
        const ry = Math.atan2(e.tz[i] * side, -e.tx[i] * side)
        if (!fits(x, z, wd, d, ry, kind === 'warung' ? 2 : 3)) continue
        if (!free(x, z, Math.min(wd, d) / 2 - 0.4)) continue
        w.occ.push({ x, z, r: kind === 'ruko' ? Math.max(wd, d) / 2 - 1 : Math.max(wd, d) / 2 })
        const y = Math.max(e.y[i] + 0.15, terrainAt(x, z) - 0.2)
        const p = w.pen(x, y, z, ry)
        const v = Math.floor(r() * 1000)
        if (kind === 'ruko') ruko(p, wd, d, zone === 'kota' ? 2 + (r() < 0.42 ? 1 : 0) : 1 + (r() < 0.6 ? 1 : 0), v, names[v % names.length])
        else if (kind === 'compound') compound(p, v, true)
        else if (kind === 'villa') villa(p, v, w)
        else warung(p, v, names[v % 12])
        count++
        if (kind !== 'ruko' && r() < 0.5) w.tree(r() < 0.5 ? 'frangi' : 'palm', x + (r() - 0.5) * 8, z + (r() - 0.5) * 8, 0.8 + r() * 0.3)
        if (r() < 0.16) w.parked.push({ kind: r() < 0.72 ? 'scooter' : 'mpv', x: e.x[i] - e.tz[i] * (HALF[e.kind] + 1.2) * side, z: e.z[i] + e.tx[i] * (HALF[e.kind] + 1.2) * side, yaw: Math.atan2(e.tx[i], e.tz[i]), col: ['#c62828', '#eceff1', '#37474f', '#1565c0', '#f9a825', '#00796b'][Math.floor(r() * 6)] })
      }
    }
  }
  // permukiman di belakang jalan utama (termasuk Ungasan, Kampial, Pecatu, Sawangan di Kuta Selatan)
  const areas: [number, number, number, number, number][] = [
    [-330, 700, -470, 30, 0.62], [-330, 60, -640, -480, 0.3], [-200, 40, 430, 640, 0.5], [420, 620, 780, 960, 0.4],
    [-160, 160, -720, -560, 0.35], [-560, -380, -330, -200, 0.3],
    [-110, 120, 720, 930, 0.44], [130, 380, 840, 1060, 0.42], [-560, -260, 760, 920, 0.36],
  ]
  for (const [x0, x1, z0, z1, den] of areas)
    for (let x = x0; x < x1; x += 25)
      for (let z = z0; z < z1; z += 26) {
        if (r() > den) continue
        const px = x + (r() - 0.5) * 6, pz = z + (r() - 0.5) * 6
        const ry = (Math.floor(r() * 4) * Math.PI) / 2
        if (splatAt(px, pz, 2) > 0.3 || !fits(px, pz, 21, 21, ry, 2.4) || !free(px, pz, 11.5)) continue
        w.occ.push({ x: px, z: pz, r: 11.5 })
        compound(w.pen(px, terrainAt(px, pz) + 0.1, pz, ry), Math.floor(r() * 1000), r() < 0.35)
        count++
      }
  return count
}

function furniture(w: World) {
  const r = rng(99)
  const L: number[] = []
  for (const e of edges) {
    if (e.kind === 'tol') continue
    const hw = HALF[e.kind], st = e.len / (e.n - 1)
    const a = Math.ceil((nodes[e.a].r + 5) / st), b = e.n - 1 - a
    // lampu jalan
    for (let i = a, k = 0; i < b; i += Math.round(36 / st), k++) {
      const s = k % 2 ? 1 : -1
      const x = e.x[i] - e.tz[i] * (hw + 1.9) * s, z = e.z[i] + e.tx[i] * (hw + 1.9) * s
      const p = w.pen(x, e.y[i], z, Math.atan2(e.tz[i] * s, -e.tx[i] * s))
      p.cyl('metal', 0.07, 0.12, 7, 0, 0, 0, '#5d646a', 6)
      p.limb('metal', [0, 7, 0], [0, 7.5, 2.2], 0.06, 0.05, '#5d646a', 5, false)
      p.box('glow', 0.3, 0.12, 0.8, 0, 7.4, 2.4, '#ffe6ac')
      w.circs.push({ x, z, r: 0.18, y1: e.y[i] + 7 })
      pool(e.x[i] - e.tz[i] * (hw - 1) * s, e.y[i] + 0.05, e.z[i] + e.tx[i] * (hw - 1) * s, 12)
    }
    // tiang listrik & kabel
    if (e.zone !== 'none' || e.kind === 'jalan') {
      const side = e.id % 2 ? 1 : -1
      let prev: THREE.Vector3[] | null = null
      for (let i = a + 2; i < b; i += Math.round(42 / st)) {
        const x = e.x[i] - e.tz[i] * (hw + 2.8) * side, z = e.z[i] + e.tx[i] * (hw + 2.8) * side
        const y = Math.max(e.y[i] - 0.3, terrainAt(x, z))
        const p = w.pen(x, y, z, Math.atan2(e.tx[i], e.tz[i]))
        p.cyl('concrete', 0.12, 0.19, 9, 0, -0.3, 0, '#b9b3a6', 7)
        p.box('metal', 1.7, 0.1, 0.1, 0, 8.2, 0, '#5a5a58')
        p.box('metal', 1.2, 0.1, 0.1, 0, 7.4, 0, '#5a5a58')
        if (r() < 0.25) p.cyl('metal', 0.32, 0.32, 0.9, 0.4, 6.2, 0, '#7d868c', 8)
        const pts = [p.world(-0.8, 8.3, 0), p.world(0, 8.3, 0), p.world(0.8, 8.3, 0), p.world(-0.5, 7.5, 0), p.world(0.5, 7.5, 0)]
        w.circs.push({ x, z, r: 0.22, y1: y + 9 })
        if (prev) for (let k = 0; k < 5; k++) for (let q = 0; q < 6; q++) {
          const f = (t: number) => [lerp(prev![k].x, pts[k].x, t), lerp(prev![k].y, pts[k].y, t) - Math.sin(t * Math.PI) * (0.9 + k * 0.08), lerp(prev![k].z, pts[k].z, t)]
          L.push(...f(q / 6), ...f((q + 1) / 6))
        }
        prev = pts
      }
    }
    // penjor
    if (e.zone === 'desa' || e.zone === 'wisata' || (e.zone === 'kota' && e.id % 2))
      for (let i = a + 4; i < b; i += Math.round((e.zone === 'kota' ? 66 : 40) / st)) {
        const s = Math.round(i / 3) % 2 ? 1 : -1
        const x = e.x[i] - e.tz[i] * (hw + 2.1) * s, z = e.z[i] + e.tx[i] * (hw + 2.1) * s
        penjor(w.pen(x, e.y[i], z, Math.atan2(e.tz[i] * s, -e.tx[i] * s)), 8 + r() * 1.4)
      }
    // pohon tepi jalan
    for (let i = a; i < b; i += Math.round(15 / st)) for (const s of [-1, 1]) {
      if (r() > (e.zone === 'kota' ? 0.4 : 0.55)) continue
      const o = hw + 4.2 + r() * 3
      const x = e.x[i] - e.tz[i] * o * s, z = e.z[i] + e.tx[i] * o * s
      if (okTree(w, x, z, 1.6)) w.tree(e.zone === 'wisata' || r() < 0.35 ? 'palm' : r() < 0.6 ? 'frangi' : 'broad', x, z, 0.75 + r() * 0.4)
    }
    // koin
    for (let i = a + 6; i < b; i += Math.round(118 / st)) {
      const o = (e.kind === 'raya' ? 4 : 2.2) * (i % 2 ? 1 : -1)
      w.coins.push({ x: e.x[i] - e.tz[i] * o, z: e.z[i] + e.tx[i] * o, y: e.y[i] })
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3))
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#23211f', transparent: true, opacity: 0.5 }))
  w.scene.add(lines)
}
function okTree(w: World, x: number, z: number, R: number) {
  const h = terrainAt(x, z)
  if (h < 2.6 || reserved(x, z, 1)) return false
  const q = nearestRoad(x, z, 24)
  if (q && q.dist < HALF[q.edge.kind] + 4.5) return false
  for (const o of w.occ) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + R) ** 2) return false
  return true
}

function wild(w: World) {
  const r = rng(123)
  const slope = (x: number, z: number) => Math.hypot(terrainAt(x + 4, z) - terrainAt(x - 4, z), terrainAt(x, z + 4) - terrainAt(x, z - 4)) / 8
  const plant = (x: number, z: number, step: number) => {
    const px = x + (r() - 0.5) * step, pz = z + (r() - 0.5) * step
    const h = terrainAt(px, pz)
    // bakau di tepi Teluk Benoa
    if (px > 96 && px < 480 && pz > 130 && pz < 770 && h > -1.3 && h < 1.6) {
      const q = nearestRoad(px, pz, 30)
      if (!q || q.dist > HALF[q.edge.kind] + 5) w.tree('mangrove', px, pz, 0.8 + r() * 0.5)
      return
    }
    if (h < 2.5) return
    const pad = splatAt(px, pz, 2)
    const north = smooth(-450, -1450, pz)
    const bukit = pz > 660 ? 1 : 0
    const westPark = px < -1750 ? 0.42 : 0
    let den = 0.16 + north * 0.45 + bukit * 0.22 + westPark + 0.4 * Math.exp(-((px + 20) ** 2 + (pz + 800) ** 2) / 45000)
    den *= 0.35 + smooth(-0.35, 0.4, noise(px / 95, pz / 95)) * 1.15
    if (pad > 0.3) den = 0.045
    if (h < 4.2 && pz < 640) den = Math.max(den, 0.18)
    if (r() > den || slope(px, pz) > 0.9 || !okTree(w, px, pz, 1.2)) return
    const u = r()
    const k = pad > 0.3 || h < 4.2 ? 'palm' : bukit ? (u < 0.5 ? 'broad' : u < 0.82 ? 'bush' : 'palm') : north > 0.5 ? (u < 0.8 ? 'broad' : 'palm') : u < 0.42 ? 'palm' : u < 0.84 ? 'broad' : 'bush'
    w.tree(k, px, pz, 0.8 + r() * 0.55)
  }
  // Kepadatan tinggi di inti Bali Selatan & Tengah; jarak lebih lega di seluruh pulau agar FPS tetap ringan
  for (let x = X0 + 30; x < X1 - 30; x += 28)
    for (let z = Z0 + 30; z < Z1 - 20; z += 28) {
      const inCore = x > -1150 && x < 1050 && z > -1450 && z < 1350
      if (!inCore) plant(x, z, 28)
    }
  for (let x = -1150; x < 1050; x += 17)
    for (let z = -1450; z < 1350; z += 17) {
      plant(x, z, 17)
    }
}

export function poolMesh(): THREE.Mesh {
  const P: number[] = [], U: number[] = [], I: number[] = []
  pools.forEach(([x, y, z, r], i) => {
    P.push(x - r, y, z - r, x + r, y, z - r, x + r, y, z + r, x - r, y, z + r)
    U.push(0, 0, 1, 0, 1, 1, 0, 1)
    I.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
  g.setIndex(I)
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float k; varying vec2 vU; void main(){ float d=length(vU-.5)*2.; float a=pow(max(0.,1.-d),1.7); gl_FragColor=vec4(vec3(1.,.72,.38)*a*k*.8,1.); }',
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  return mesh
}

export function buildCity(w: World) {
  roads(w)
  const n = placeCity(w)
  furniture(w)
  wild(w)
  void candiBentar
  void groundAt
  void H
  void NX
  void NZ
  void CELL
  return n
}
