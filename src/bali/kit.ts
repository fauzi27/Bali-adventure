/** Kosakata arsitektur Bali yang dipakai ulang oleh lokasi wisata dan permukiman. */
import * as THREE from 'three'
import { Batch, Pen, type Circ, type Mat, type OBB } from './build'
import type { VKind } from './vehicles'

export type TreeKind = 'palm' | 'broad' | 'frangi' | 'bush' | 'mangrove' | 'banyan'
export interface Spot { x: number; z: number; r: number; n: number; kind: 'walk' | 'stand' | 'kecak' | 'sit'; look?: number }
export interface World {
  scene: THREE.Scene
  batch: Batch
  cols: OBB[]
  circs: Circ[]
  trees: { k: TreeKind; x: number; y: number; z: number; s: number }[]
  spots: Spot[]
  parked: { kind: VKind; x: number; z: number; yaw: number; col: string }[]
  planes: { kind: 'jet' | 'cessna'; x: number; y: number; z: number; yaw: number; stripe: string }[]
  boats: { kind: 'speedboat' | 'jukung'; x: number; z: number; yaw: number; col: string }[]
  eatZones: { x: number; z: number; r: number; seatX: number; seatZ: number; seatYaw: number; name: string }[]
  tick: ((t: number, dt: number, night: number, px: number, pz: number) => void)[]
  occ: { x: number; z: number; r: number }[]
  fuel: { x: number; z: number; r: number }[]
  jet: { x: number; z: number }[]
  coins: { x: number; z: number; y?: number }[]
  pen: (x: number, y: number, z: number, ry?: number) => Pen
  tree: (k: TreeKind, x: number, z: number, s?: number, y?: number) => void
}

export const BRICK = '#ffffff'
export const PARAS = '#e9e4d8'
export const GOLD = '#e9b949'
export const WOOD = '#c08a58'
export const RED = '#a8281e'

/** candi bentar (gerbang belah). bukaan menghadap ±Z */
export function candiBentar(p: Pen, H: number, gap: number, mat: Mat = 'brick', tint = BRICK) {
  const n = 7
  for (const s of [-1, 1]) {
    let y = 0
    const W = H * 0.44
    for (let i = 0; i < n; i++) {
      const t = i / n
      const w = W * (1 - t * 0.84), h = i === 0 ? H * 0.23 : H * 0.128, d = H * 0.23 * (1 - t * 0.6)
      const x = s * (gap / 2 + w / 2)
      p.box(mat, w, h, d, x, y, 0, tint)
      p.box('paras', w + 0.16, h * 0.17, d + 0.32, x + s * 0.08, y + h * 0.83, 0, PARAS)
      p.box('paras', w + 0.1, h * 0.12, d + 0.22, x + s * 0.05, y, 0, PARAS)
      if (i < 5) p.box('paras', w * 0.42, h * 0.5, d + 0.18, x, y + h * 0.22, 0, '#f6f1e6')
      // ukiran sudut melengkung ke atas
      const q = H * 0.045
      const ox = s * (gap / 2 + w - q * 0.4)
      for (const zz of [-1, 1]) p.frustum('paras', q * 1.7, q * 1.3, q * 0.2, q * 0.2, q * 2.6, ox, y + h, zz * (d / 2 - q * 0.5), PARAS)
      p.frustum('paras', q * 2, q * 1.2, q * 0.2, q * 0.2, q * 2, ox + s * q * 0.6, y + h * 0.55, 0, PARAS)
      y += h
    }
    p.frustum('paras', H * 0.06, H * 0.07, 0.04, 0.04, H * 0.09, s * (gap / 2 + H * 0.03), y, 0, PARAS)
    p.col(W * 0.96, H * 0.24, H * 0.95, s * (gap / 2 + W * 0.48), 0)
  }
}

/** atap limasan dua lapis bergaya Bali dengan bubungan */
export function roof(p: Pen, mat: Mat, w: number, d: number, h: number, x: number, y: number, z: number, col = '#ffffff', ridge = true) {
  const m = Math.min(w, d)
  const w1 = w - m * 0.5, d1 = d - m * 0.5
  p.frustum(mat, w, d, w1, d1, h * 0.42, x, y, z, col)
  const w2 = Math.max(0.35, w - m + 0.3), d2 = Math.max(0.35, d - m + 0.3)
  p.frustum(mat, w1, d1, w2, d2, h * 0.58, x, y + h * 0.42, z, col)
  p.frustum(mat, w * 0.95, d * 0.95, w, d, 0.16, x, y - 0.16, z, col)
  if (ridge) {
    const c = mat === 'tile' ? '#a5472c' : mat === 'ijuk' ? '#3a332d' : '#7d6238'
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      p.limb('plain', [x + (sx * w) / 2, y + 0.05, z + (sz * d) / 2], [x + (sx * w1) / 2, y + h * 0.43, z + (sz * d1) / 2], 0.13, 0.12, c, 5, false)
      p.limb('plain', [x + (sx * w1) / 2, y + h * 0.43, z + (sz * d1) / 2], [x + (sx * w2) / 2, y + h, z + (sz * d2) / 2], 0.12, 0.12, c, 5, false)
      p.cone(mat === 'tile' ? 'plain' : 'gold', 0.16, 0.65, x + (sx * w) / 2, y + 0.02, z + (sz * d) / 2, mat === 'tile' ? c : GOLD, 5, { rz: -sx * 0.6, rx: sz * 0.6 })
    }
    if (w2 > d2) p.box('plain', w2, 0.24, 0.24, x, y + h - 0.05, z, c)
    else p.box('plain', 0.24, 0.24, d2, x, y + h - 0.05, z, c)
    for (const s of w - d > 0.6 ? [-1, 1] : [0]) {
      p.cyl(mat === 'tile' ? 'plain' : 'gold', 0.1, 0.24, 0.35, x + (s * w2) / 2, y + h, z, mat === 'tile' ? c : GOLD, 6)
      p.cone(mat === 'tile' ? 'plain' : 'gold', 0.18, 0.6, x + (s * w2) / 2, y + h + 0.32, z, mat === 'tile' ? c : GOLD, 6)
    }
  }
}

/** meru bertumpang */
export function meru(p: Pen, tiers: number, s = 1) {
  const w0 = 4.6 * s
  p.box('stone', w0 * 1.25, 0.6 * s, w0 * 1.25, 0, 0, 0)
  p.box('brick', w0 * 1.05, 0.9 * s, w0 * 1.05, 0, 0.6 * s, 0)
  p.box('paras', w0 * 1.12, 0.22 * s, w0 * 1.12, 0, 1.5 * s, 0, PARAS)
  p.box('paras', w0 * 0.86, 0.5 * s, w0 * 0.86, 0, 1.7 * s, 0, PARAS)
  const by = 2.2 * s
  p.box('wood', w0 * 0.62, 1.9 * s, w0 * 0.62, 0, by, 0, '#a5673d')
  for (const r of [0, 1, 2, 3]) {
    p.push(0, 0, 0, (r * Math.PI) / 2)
    p.box('gold', w0 * 0.24, 1.35 * s, 0.06, 0, by + 0.2 * s, w0 * 0.315, GOLD)
    p.box('plain', w0 * 0.1, 1.2 * s, 0.05, 0, by + 0.22 * s, w0 * 0.325, RED)
    p.pop()
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.cyl('wood', 0.09 * s, 0.09 * s, 1.9 * s, sx * w0 * 0.42, by, sz * w0 * 0.42, WOOD, 6)
  p.box('gold', w0 * 0.92, 0.14 * s, w0 * 0.92, 0, by + 1.9 * s, 0, GOLD)
  let y = by + 2.05 * s
  for (let i = 0; i < tiers; i++) {
    const t = tiers === 1 ? 0 : i / (tiers - 1)
    const w = w0 * (1.32 - t * 0.78), h = (1.5 - t * 0.5) * s
    const last = i === tiers - 1
    p.frustum('ijuk', w * 0.93, w * 0.93, w, w, 0.2 * s, 0, y, 0)
    p.frustum('ijuk', w, w, w * 0.62, w * 0.62, h * 0.36, 0, y + 0.2 * s, 0)
    p.frustum('ijuk', w * 0.62, w * 0.62, last ? 0.1 : w * 0.34, last ? 0.1 : w * 0.34, h * (last ? 1 : 0.4), 0, y + 0.2 * s + h * 0.36, 0)
    y += 0.2 * s + h * 0.76
    if (!last) {
      p.box('wood', w * 0.36, h * 0.42, w * 0.36, 0, y - 0.02, 0, '#a5673d')
      p.box('gold', w * 0.46, 0.08 * s, w * 0.46, 0, y + h * 0.34, 0, GOLD)
      y += h * 0.4
    } else y += h * 0.6
  }
  p.cyl('gold', 0.05 * s, 0.2 * s, 0.4 * s, 0, y - 0.1, 0, GOLD, 6)
  p.cone('gold', 0.13 * s, 0.7 * s, 0, y + 0.3 * s, 0, GOLD, 6)
  p.col(w0 * 1.25, w0 * 1.25, 9 * s)
}

/** pelinggih kecil (sanggah) */
export function shrine(p: Pen, s = 1, thatch: Mat = 'ijuk') {
  p.box('stone', 1.3 * s, 0.35 * s, 1.3 * s, 0, 0, 0)
  p.box('brick', 0.95 * s, 1.0 * s, 0.95 * s, 0, 0.35 * s, 0)
  p.box('paras', 1.15 * s, 0.16 * s, 1.15 * s, 0, 1.35 * s, 0, PARAS)
  p.box('wood', 0.7 * s, 0.75 * s, 0.7 * s, 0, 1.5 * s, -0.05 * s, WOOD)
  p.box('plain', 0.72 * s, 0.4 * s, 0.05, 0, 1.55 * s, 0.32 * s, '#f1c232')
  p.frustum(thatch, 1.5 * s, 1.5 * s, 0.15, 0.15, 0.95 * s, 0, 2.25 * s, 0)
  p.cone('gold', 0.08 * s, 0.35 * s, 0, 3.15 * s, 0, GOLD, 5)
}

/** kori agung / paduraksa: gerbang beratap berukir */
export function paduraksa(p: Pen, H: number) {
  const W = H * 0.7, D = H * 0.3
  for (const s of [-1, 1]) p.box('brick', W * 0.36, H * 0.46, D, s * W * 0.32, 0, 0)
  p.box('brick', W * 0.3, H * 0.14, D * 0.9, 0, H * 0.32, 0)
  // daun pintu berukir terbuka ke dalam
  for (const s of [-1, 1]) {
    p.box('wood', 0.14, H * 0.32, W * 0.13, s * W * 0.135, 0, -D * 0.5 - W * 0.05, '#9c5a2d')
    p.box('gold', 0.17, H * 0.24, W * 0.09, s * W * 0.135, H * 0.03, -D * 0.5 - W * 0.05, GOLD)
  }
  p.box('paras', W * 1.05, H * 0.05, D * 1.12, 0, 0, 0, PARAS)
  let y = H * 0.46
  for (let i = 0; i < 4; i++) {
    const w = W * (1.06 - i * 0.24), h = H * 0.115, d = D * (1.1 - i * 0.18)
    p.box('paras', w, h * 0.3, d + 0.2, 0, y, 0, PARAS)
    p.box('brick', w * 0.84, h * 0.72, d * 0.86, 0, y + h * 0.3, 0)
    p.box('paras', w * 0.3, h * 0.6, d + 0.1, 0, y + h * 0.36, 0, '#f6f1e6')
    for (const s of [-1, 1]) for (const z of [-1, 1]) p.frustum('paras', H * 0.05, H * 0.05, 0.05, 0.05, H * 0.1, s * w * 0.46, y + h * 0.3, z * d * 0.42, PARAS)
    y += h
  }
  p.frustum('paras', W * 0.2, D * 0.4, 0.08, 0.08, H * 0.1, 0, y, 0, PARAS)
  // Boma di atas pintu
  p.sph('paras', H * 0.055, 0, H * 0.43, D / 2 + 0.1, '#d8d0bd', [1.3, 1, 0.8], 8)
  for (const s of [-1, 1]) p.sph('plain', H * 0.012, s * H * 0.025, H * 0.445, D / 2 + H * 0.05, '#20201c', [1, 1, 1], 6)
  for (const s of [-1, 1]) p.col(W * 0.36, D, H * 0.9, s * W * 0.32, 0)
}

export function bale(p: Pen, w: number, d: number, o: { h?: number; roof?: Mat; base?: number; walls?: boolean; col?: string } = {}) {
  const b = o.base ?? 0.6, h = o.h ?? 2.8, rm = o.roof ?? 'alang'
  p.box('stone', w + 0.5, b * 0.5, d + 0.5, 0, 0, 0)
  p.box('pave', w, b * 0.52, d, 0, b * 0.5, 0, '#e7d7c4')
  const nx = Math.max(2, Math.round(w / 3) + 1), nz = Math.max(2, Math.round(d / 3) + 1)
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue
      const x = (i / (nx - 1) - 0.5) * (w - 0.6), z = (j / (nz - 1) - 0.5) * (d - 0.6)
      p.box('paras', 0.36, 0.3, 0.36, x, b, z, PARAS)
      p.box('wood', 0.17, h, 0.17, x, b, z, o.col ?? WOOD)
      p.box('gold', 0.3, 0.12, 0.3, x, b + h - 0.3, z, GOLD)
    }
  p.box('wood', w, 0.2, 0.22, 0, b + h, d / 2 - 0.3, WOOD)
  p.box('wood', w, 0.2, 0.22, 0, b + h, -d / 2 + 0.3, WOOD)
  p.box('wood', 0.22, 0.2, d, w / 2 - 0.3, b + h, 0, WOOD)
  p.box('wood', 0.22, 0.2, d, -w / 2 + 0.3, b + h, 0, WOOD)
  if (o.walls) {
    p.box('brick', w - 0.5, h, 0.25, 0, b, -d / 2 + 0.5)
    p.box('wood', w * 0.7, 0.45, d * 0.45, 0, b, -d * 0.18, '#a9774a')
  }
  roof(p, rm, w + 1.9, d + 1.9, Math.min(w, d) * 0.62 + 0.4, 0, b + h + 0.2, 0)
  p.col(w + 0.5, d + 0.5, b)
  if (o.walls) p.col(w - 0.5, 0.4, h + b, 0, -d / 2 + 0.5)
}

/** tembok penyengker dengan pilar */
export function wall(p: Pen, x1: number, z1: number, x2: number, z2: number, h = 1.9, mat: Mat = 'brick') {
  const L = Math.hypot(x2 - x1, z2 - z1)
  if (L < 0.4) return
  const a = Math.atan2(-(z2 - z1), x2 - x1)
  p.push((x1 + x2) / 2, 0, (z1 + z2) / 2, a)
  p.box(mat, L, h, 0.34, 0, -0.9, 0)
  p.box(mat, L, 0.9, 0.34, 0, h - 0.95, 0)
  p.box('paras', L, 0.16, 0.56, 0, h - 0.06, 0, PARAS)
  p.box('paras', L, 0.22, 0.46, 0, 0, 0, PARAS)
  const n = Math.max(1, Math.round(L / 6))
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + (L * i) / n
    p.box(mat, 0.6, h + 0.95, 0.6, x, -0.6, 0)
    p.box('paras', 0.78, 0.16, 0.78, x, h + 0.35, 0, PARAS)
    p.frustum('paras', 0.6, 0.6, 0.08, 0.08, 0.5, x, h + 0.5, 0, PARAS)
  }
  p.col(L, 0.5, h + 0.2)
  p.pop()
}

/** payung upacara (tedung) */
export function tedung(p: Pen, x: number, z: number, s = 1, col = '#f6d34a', y = 0) {
  p.cyl('gold', 0.04 * s, 0.05 * s, 3 * s, x, y, z, '#caa24a', 5)
  p.cone('plain', 0.85 * s, 0.42 * s, x, y + 2.7 * s, z, col, 12)
  p.cyl('plain', 0.85 * s, 0.82 * s, 0.24 * s, x, y + 2.47 * s, z, '#fbfaf5', 12)
  p.cyl('gold', 0.86 * s, 0.86 * s, 0.05 * s, x, y + 2.52 * s, z, GOLD, 12)
  p.cone('gold', 0.07 * s, 0.32 * s, x, y + 3.05 * s, z, GOLD, 5)
}

/** arca penjaga (dwarapala) berkain poleng */
export function guardian(p: Pen, s = 1, umbrella = true) {
  p.box('stone', 1.3 * s, 0.7 * s, 1.3 * s, 0, 0, 0)
  p.box('paras', 1.45 * s, 0.16 * s, 1.45 * s, 0, 0.7 * s, 0, PARAS)
  const c = '#b9b3a5', y = 0.86 * s
  p.lathe('paras', [[0.46, 0], [0.52, 0.2], [0.5, 0.55], [0.4, 0.8], [0.44, 1.05], [0.34, 1.3], [0.16, 1.4]], 0, y, 0, c, 10, [s, s, s * 0.8])
  p.cyl('poleng', 0.53 * s, 0.56 * s, 0.6 * s, 0, y + 0.02, 0, '#ffffff', 12)
  p.cyl('plain', 0.55 * s, 0.55 * s, 0.1 * s, 0, y + 0.6 * s, 0, RED, 12)
  p.sph('paras', 0.3 * s, 0, y + 1.62 * s, 0.03 * s, c, [1, 1.05, 1], 9)
  p.lathe('paras', [[0.34, 0], [0.36, 0.1], [0.24, 0.24], [0.26, 0.34], [0.1, 0.55], [0.01, 0.75]], 0, y + 1.78 * s, 0, c, 8, [s, s, s])
  for (const q of [-1, 1]) {
    p.sph('plain', 0.055 * s, q * 0.11 * s, y + 1.66 * s, 0.29 * s, '#f2efe6', [1, 1, 0.6], 6)
    p.sph('plain', 0.03 * s, q * 0.11 * s, y + 1.66 * s, 0.33 * s, '#15140f', [1, 1, 0.6], 5)
    p.sph('paras', 0.1 * s, q * 0.31 * s, y + 1.6 * s, 0, c, [0.6, 1.4, 1], 6)
    p.limb('paras', [q * 0.42 * s, y + 1.22 * s, 0], [q * 0.62 * s, y + 0.78 * s, 0.2 * s], 0.15 * s, 0.11 * s, c, 7)
    p.limb('paras', [q * 0.26 * s, y + 0.1 * s, 0.1 * s], [q * 0.36 * s, y - 0.0, 0.52 * s], 0.2 * s, 0.13 * s, c, 7)
  }
  p.limb('paras', [0.62 * s, y + 0.8 * s, 0.24 * s], [0.72 * s, y + 1.75 * s, 0.3 * s], 0.06 * s, 0.13 * s, '#9d978a', 7)
  if (umbrella) tedung(p, -0.95 * s, -0.4 * s, s * 1.15)
  p.col(1.3 * s, 1.3 * s, 2.6 * s)
}

/** penjor: bambu melengkung berhias janur */
export function penjor(p: Pen, h = 8.5) {
  const pts: [number, number, number][] = []
  for (let i = 0; i <= 9; i++) {
    const t = i / 9
    pts.push([0, h * Math.sin(Math.min(1, t * 1.16) * 1.42) - (t > 0.8 ? (t - 0.8) * h * 0.75 : 0), Math.pow(t, 2.7) * h * 0.42])
  }
  for (let i = 0; i < 9; i++) {
    const r = 0.085 * (1 - i * 0.08)
    p.limb('plain', pts[i], pts[i + 1], r, r * 0.92, '#d9c46c', 5, false)
    if (i > 1) {
      const [, y, z] = pts[i]
      p.box('plain', 0.62 - i * 0.03, 0.5, 0.03, 0, y - 0.35, z + 0.06, i % 2 ? '#f0dc86' : '#e6c654', { rz: Math.PI / 4 })
      p.cone('plain', 0.12, 0.6, 0.0, y - 0.95, z + 0.1, '#efe2a2', 4, { rx: Math.PI })
    }
  }
  const e = pts[9]
  p.cyl('plain', 0.02, 0.02, 1.3, e[0], e[1] - 1.3, e[2], '#b39b46', 4)
  p.sph('plain', 0.26, e[0], e[1] - 1.45, e[2], '#e9cf5c', [1, 0.7, 1], 6)
  p.cone('plain', 0.24, 0.8, e[0], e[1] - 2.3, e[2], '#f2e6ad', 6)
  p.box('wood', 0.5, 0.45, 0.4, 0, 1.4, 0.2, '#c99c5f')
  p.box('plain', 0.52, 0.12, 0.42, 0, 1.85, 0.2, '#f3f0e6')
}

export function lamp(p: Pen, x: number, z: number, h = 3.2) {
  p.box('stone', 0.4, 0.4, 0.4, x, 0, z)
  p.cyl('metal', 0.05, 0.07, h - 0.4, x, 0.4, z, '#3a3936', 6)
  p.box('glow', 0.3, 0.4, 0.3, x, h, z, '#ffdca0')
  p.frustum('ijuk', 0.6, 0.6, 0.08, 0.08, 0.3, x, h + 0.4, z)
}

export function parasol(p: Pen, x: number, z: number, c1: string, c2: string, lounge = true) {
  p.cyl('wood', 0.05, 0.05, 2.5, x, 0, z, '#dcc39a', 6)
  for (let i = 0; i < 8; i++) {
    const g = new THREE.CylinderGeometry(0.02, 1.7, 0.6, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4)
    p.geo('plain', g, x, 2.45, z, i % 2 ? c1 : c2)
  }
  if (lounge)
    for (const s of [-1, 1]) {
      p.box('wood', 0.75, 0.12, 1.9, x + s * 0.95, 0.32, z + 0.2, '#c89d68')
      p.box('plain', 0.7, 0.1, 1.3, x + s * 0.95, 0.44, z + 0.5, c1)
      p.box('plain', 0.7, 0.1, 0.75, x + s * 0.95, 0.6, z - 0.5, c1, { rx: 0.6 })
      for (const a of [-1, 1]) for (const b of [-0.7, 1.0]) p.box('wood', 0.07, 0.34, 0.07, x + s * 0.95 + a * 0.3, 0, z + b, '#a57b4a')
    }
}

/** perahu jukung bercadik */
export function jukungGeo(p: Pen, col: string, sail = true) {
  const L = 6.4
  for (let i = 0; i < 9; i++) {
    const t0 = i / 9 - 0.5, t1 = (i + 1) / 9 - 0.5
    const w = (t: number) => 0.62 * Math.pow(Math.cos(t * Math.PI * 0.94), 0.6)
    const up = (t: number) => 0.9 * Math.pow(Math.abs(t * 2), 3)
    const wa = w((t0 + t1) / 2)
    p.box('plain', wa * 0.75, 0.3, L / 9 + 0.05, 0, 0.1 + up((t0 + t1) / 2) * 0.8, ((t0 + t1) / 2) * L, '#f4f2ea', { rx: -Math.sign(t0 + t1) * Math.pow(Math.abs(t0 + t1), 2) * 0.7 })
    p.box('plain', wa, 0.32, L / 9 + 0.05, 0, 0.38 + up((t0 + t1) / 2), ((t0 + t1) / 2) * L, col, { rx: -Math.sign(t0 + t1) * Math.pow(Math.abs(t0 + t1), 2) * 0.7 })
  }
  for (const z of [-1.5, 1.5]) {
    p.limb('plain', [0, 0.85, z], [2.1, 0.75, z], 0.06, 0.05, '#e8dcc0', 5, false)
    p.limb('plain', [0, 0.85, z], [-2.1, 0.75, z], 0.06, 0.05, '#e8dcc0', 5, false)
    for (const s of [-1, 1]) p.limb('plain', [s * 2.1, 0.75, z], [s * 2.2, 0.15, z], 0.05, 0.05, '#e8dcc0', 5, false)
  }
  for (const s of [-1, 1]) p.limb('plain', [s * 2.2, 0.14, -2.6], [s * 2.2, 0.2, 2.9], 0.11, 0.07, '#f0ead8', 6)
  p.cone('plain', 0.1, 0.8, 0, 1.25, 3.3, '#d9352b', 5, { rx: 0.7 })
  if (sail) {
    p.limb('wood', [0, 0.6, 0.8], [0, 4.6, 0.3], 0.05, 0.04, '#cfae7a', 5, false)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.1, 0.6, 0.5, 1.2, -2.6, 0.1, 4.5, 0.2, 0, 1.1, 0.6, 0.1, 4.5, 0.2, 0.5, 1.2, -2.6], 3))
    g.computeVertexNormals()
    p.geo('plain', g, 0, 0, 0, col)
  }
}
