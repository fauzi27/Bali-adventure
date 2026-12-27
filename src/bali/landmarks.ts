import * as THREE from 'three'
import type { Pen } from './build'
import { bale, candiBentar, GOLD, guardian, jukungGeo, lamp, meru, paduraksa, parasol, PARAS, penjor, RED, roof, shrine, tedung, wall, WOOD, type World } from './kit'
import { groundAt, inTerrace, ISLET, LAKE, RUNWAY, TERRACE, terraceHeight, nearestRoad, HALF } from './map'
import { TX } from './tex'
import { fbm, lerp, noise, rng, smooth, TAU } from './util'
import { buildFullBaliLandmarks } from './fullBaliLandmarks'

type V3 = [number, number, number]

// ================================================================== GWK
function gwk(w: World) {
  const p = w.pen(-225, 62, 912, Math.PI)
  p.box('pave', 140, 0.3, 128, 0, -0.18, 0, '#e9dfcd')
  // tebing kapur berpahat (Lotus Pond)
  const r = rng(5)
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const h = 9 + r() * 5, wd = 8 + r() * 3
      const x = s * (31 + r() * 4), z = 52 - i * 15
      p.frustum('lime', wd, 10, wd * 0.95, 9.5, h, x, 0, z, '#fff8e8')
      for (let k = 0; k < 5; k++) p.sph('plain', 0.7 + r() * 0.6, x + (r() - 0.5) * wd * 0.8, h + 0.1, z + (r() - 0.5) * 8, '#5f8a38', [1.5, 0.6, 1.4], 6)
      p.col(wd, 10, h, x, z)
    }
  // gerbang & anak tangga
  p.push(0, 0, 60)
  candiBentar(p, 11, 7)
  for (const s of [-1, 1]) {
    p.push(s * 9.5, 0, 3)
    guardian(p, 1.5)
    p.pop()
  }
  p.pop()
  p.sign('GARUDA WISNU KENCANA', 11, 2.2, 0, 0.6, 46.2)
  p.box('stone', 12, 0.6, 1.4, 0, 0, 45.6)
  // alas bertingkat
  const cz = -22
  const lv: [number, number, number][] = [[50, 0, 3], [42, 3, 4], [34, 7, 6], [28, 13, 5], [23, 18, 4]]
  for (const [wd, y, h] of lv) {
    p.box('lime', wd, h, wd, 0, y, cz, '#f3e9d4')
    p.box('stone', wd + 0.9, 0.5, wd + 0.9, 0, y + h - 0.45, cz, '#cfc6b4')
    p.box('stone', wd + 0.7, 0.5, wd + 0.7, 0, y, cz, '#cfc6b4')
    for (let k = 0; k < 4; k++) {
      p.push(0, 0, cz, (k * Math.PI) / 2)
      const n = Math.round(wd / 5)
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (wd / n)
        if (y > 0 || Math.abs(x) > 4) {
          p.box('glass', wd / n - 2, h * 0.5, 0.3, x, y + h * 0.22, wd / 2 + 0.05, '#4b5a5e')
          p.box('paras', wd / n - 1.4, 0.3, 0.7, x, y + h * 0.74, wd / 2 + 0.1, '#f3ecd9')
        }
        p.frustum('paras', 1, 1, 0.1, 0.1, 1.5, x + wd / n / 2, y + h, wd / 2 - 0.5, PARAS)
      }
      p.pop()
    }
    p.push(0, y, cz)
    p.col(wd, wd, h)
    p.pop()
  }
  p.stairs('stone', 9, 0.5, 0.8, 6, 0, 0, 8.1, '#d9d0be')
  p.box('wood', 5, 3.4, 0.4, 0, 3, -1, '#8a552d')

  // ---------- patung tembaga ----------
  p.push(0, 22, cz, 0, 1.12)
  const C = '#5f9485', C2 = '#497a6c', C3 = '#7fae9c'
  // badan Garuda
  p.sph('copper', 7.4, 0, 9.5, 0, C2, [1, 1.12, 0.92], 18)
  p.sph('copper', 5.8, 0, 13, 3, C, [1, 1, 0.85], 16)
  for (let i = 0; i < 5; i++) for (let k = -3; k <= 3; k++) p.sph('copper', 1.25, k * 1.45 + (i % 2) * 0.7, 6 + i * 1.9, 5.4 + Math.sin(i * 0.8) * 1.3 - Math.abs(k) * 0.55, i % 2 ? C : C3, [0.9, 1.15, 0.35], 7)
  for (const s of [-1, 1]) {
    // kaki & cakar
    p.limb('copper', [s * 4.2, 7, 2], [s * 5.6, 3.6, 5], 3, 1.8, C2, 12)
    p.limb('copper', [s * 5.6, 3.6, 5], [s * 5.4, 0.8, 5.6], 1.6, 1.1, C, 10)
    for (const a of [-0.5, 0, 0.5]) p.limb('copper', [s * 5.4, 0.7, 5.6], [s * 5.4 + Math.sin(a) * 3.4, 0.25, 5.6 + Math.cos(a) * 3.6], 0.8, 0.25, C3, 7)
    p.limb('copper', [s * 5.4, 0.7, 5.6], [s * 5.4, 0.3, 3], 0.7, 0.3, C3, 7)
    // lengan sayap
    const J: V3[] = [[s * 5, 15, -2], [s * 12, 20.5, -3.4], [s * 19, 29.5, -4.2], [s * 21, 37, -4.4]]
    p.limb('copper', J[0], J[1], 2.8, 2.1, C, 12)
    p.limb('copper', J[1], J[2], 2.1, 1.5, C, 12)
    p.limb('copper', J[2], J[3], 1.5, 0.5, C, 10)
    const at = (t: number): V3 => {
      const q = Math.min(2.999, t * 3), i = Math.floor(q), f = q - i
      return [lerp(J[i][0], J[i + 1][0], f), lerp(J[i][1], J[i + 1][1], f), lerp(J[i][2], J[i + 1][2], f)]
    }
    // tiga lapis bulu sayap
    for (const [n, len, wd, dz, col] of [[17, 17, 2.5, -0.9, C2], [14, 11.5, 2.3, 0, C], [12, 6.8, 2, 0.9, C3]] as [number, number, number, number, string][])
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1)
        const b = at(0.06 + t * 0.94)
        const a = lerp(-1.75, 0.95, Math.pow(t, 1.15)) // arah bulu: bawah → atas-luar
        const L = len * (0.62 + 0.5 * Math.sin(t * Math.PI * 0.85 + 0.25))
        const dx = Math.cos(a) * s, dy = Math.sin(a)
        p.sph('copper', 1, b[0] + dx * L * 0.46, b[1] + dy * L * 0.46, b[2] + dz, col, [L * 0.54, wd * 0.62, 0.32], 9, { rz: s > 0 ? a : Math.PI - a })
      }
  }
  // ekor
  for (let i = -4; i <= 4; i++) p.sph('copper', 1, i * 1.7, 4.4 + Math.abs(i) * 0.4, -8.6, i % 2 ? C : C2, [1.05, 6.6, 0.4], 8, { rx: 0.55, rz: -i * 0.13 })
  // kepala Garuda
  p.limb('copper', [0, 15, 4], [0, 19, 7], 3.4, 2.7, C, 14)
  p.sph('copper', 3.1, 0, 20, 7.8, C, [1, 0.98, 1.05], 16)
  p.limb('copper', [0, 19.8, 10], [0, 18.7, 13.2], 1.35, 0.2, C3, 10)
  p.limb('copper', [0, 18.5, 9.8], [0, 17.7, 12], 0.95, 0.25, C2, 9)
  for (const s of [-1, 1]) {
    p.sph('gold', 0.55, s * 1.55, 20.7, 10.2, '#f1d27a', [1, 1, 0.6], 9)
    p.sph('plain', 0.27, s * 1.62, 20.7, 10.55, '#1b2a26', [1, 1, 0.5], 7)
    p.limb('copper', [s * 0.8, 21.9, 10], [s * 2.6, 22.6, 9], 0.4, 0.2, C3, 6)
    p.sph('copper', 1.2, s * 3, 20.4, 6.8, C3, [0.4, 1.5, 1], 8)
  }
  p.lathe('gold', [[3, 0], [3.2, 0.5], [2.5, 0.9], [2.6, 1.6], [1.7, 2.2], [1.6, 3], [0.5, 4]], 0, 22, 7.2, '#cfa94e', 14)
  // Dewa Wisnu, diperbesar agar menjadi pusat siluet
  p.push(0, -4.6, -0.4, 0, 1.24)
  p.lathe('copper', [[5, 0], [5.4, 1.6], [4.6, 3.6], [3.3, 5.6], [2.9, 7.2], [3.5, 9.4], [4.5, 11.8], [4.3, 13.4], [2.2, 14.6], [1.3, 15.4]], 0, 17.6, -1.6, C3, 20, [1, 1, 0.74])
  p.cyl('gold', 3.3, 3.6, 1, 0, 22.9, -1.6, '#cfa94e', 18)
  for (let i = -2; i <= 2; i++) p.limb('copper', [i * 1.1, 23, 1], [i * 1.7, 16.5, 4.6], 0.9, 0.75, i % 2 ? C2 : C, 7)
  for (const s of [-1, 1]) {
    p.limb('copper', [s * 2.6, 19.6, 0.5], [s * 5.8, 18.6, 5], 2.5, 1.8, C, 12)
    p.limb('copper', [s * 5.8, 18.6, 5], [s * 5.4, 12.4, 6.4], 1.7, 1.1, C3, 11)
    p.sph('copper', 1.2, s * 5.4, 11.9, 7.2, C3, [0.8, 0.55, 1.5], 9)
    p.sph('copper', 2, s * 4.4, 30.4, -1.6, C3, [1, 1, 1], 12)
    p.cyl('gold', 1.5, 1.5, 0.7, s * 5.7, 28, -0.9, '#cfa94e', 12, { rz: s * 0.5 })
  }
  // empat lengan: depan memberi restu & memegang gada, belakang cakra & sangkakala
  p.limb('copper', [4.6, 30.2, -1.4], [6.8, 25.4, 0.4], 1.45, 1.15, C3, 11)
  p.limb('copper', [6.8, 25.4, 0.4], [4.8, 28.4, 4.6], 1.1, 0.8, C3, 10)
  p.sph('copper', 1.1, 4.7, 29.7, 5, C3, [0.8, 1.35, 0.4], 9)
  p.limb('copper', [-4.6, 30.2, -1.4], [-7, 25.6, 0.2], 1.45, 1.15, C3, 11)
  p.limb('copper', [-7, 25.6, 0.2], [-6.6, 24.4, 4.6], 1.1, 0.8, C3, 10)
  p.limb('gold', [-6.6, 21, 4.9], [-6.6, 28.4, 4.9], 0.5, 1, '#cfa94e', 9)
  p.limb('copper', [4.4, 30.6, -2.6], [8.6, 31.6, -3], 1.25, 1, C2, 10)
  p.limb('copper', [8.6, 31.6, -3], [9.4, 36.2, -2.2], 0.95, 0.7, C2, 9)
  p.cyl('gold', 1.9, 1.9, 0.4, 9.5, 37.6, -2.1, '#e0bd62', 18, { rx: Math.PI / 2 })
  p.limb('copper', [-4.4, 30.6, -2.6], [-8.6, 31.6, -3], 1.25, 1, C2, 10)
  p.limb('copper', [-8.6, 31.6, -3], [-9.4, 36.2, -2.2], 0.95, 0.7, C2, 9)
  p.lathe('gold', [[0.2, 0], [1.1, 0.8], [0.9, 1.9], [0.25, 3]], -9.5, 36.4, -2.1, '#e0bd62', 10)
  p.cyl('gold', 2.6, 3.7, 0.9, 0, 30.6, -1.4, '#cfa94e', 18)
  p.sph('gold', 0.8, 0, 29.6, 2, '#e0bd62', [1, 1.2, 0.5], 9)
  // kepala & mahkota
  p.cyl('copper', 1.2, 1.4, 1.4, 0, 32.4, -1.4, C3, 12)
  p.sph('copper', 2.15, 0, 35, -1.2, C3, [0.92, 1.14, 0.98], 18)
  p.limb('copper', [0, 35.3, 0.7], [0, 34.7, 1.15], 0.24, 0.32, C3, 7)
  for (const s of [-1, 1]) {
    p.sph('copper', 0.42, s * 0.75, 35.4, 0.72, C, [1.25, 0.42, 0.5], 8)
    p.sph('gold', 0.5, s * 2, 34.3, -1.2, '#cfa94e', [0.5, 1.5, 0.9], 8)
    p.sph('gold', 1.5, s * 2.2, 36.6, -1.8, '#cfa94e', [0.3, 1.2, 0.8], 9, { rz: -s * 0.4 })
  }
  p.sph('copper', 0.5, 0, 33.8, 0.74, C2, [1.1, 0.32, 0.5], 8)
  p.lathe('gold', [[2.25, 0], [2.5, 0.5], [2.1, 1], [2.2, 1.7], [1.6, 2.4], [1.7, 3.1], [1.1, 4], [1.15, 4.6], [0.5, 5.6], [0.4, 6.4], [0.02, 7.8]], 0, 36.3, -1.3, '#cfa94e', 18)
  p.pop()
  p.pop()

  for (const s of [-1, 1]) for (const z of [34, 18]) lamp(p, s * 14, z, 3.6)
  for (const [x, z] of [[-52, -30], [52, -30], [-52, 10], [52, 10], [-40, -52], [40, -52]]) {
    const q = p.world(x, 0, z)
    w.tree('frangi', q.x, q.z, 1.2)
  }
  w.spots.push({ x: -225, z: 868, r: 20, n: 14, kind: 'walk' }, { x: -225, z: 880, r: 9, n: 6, kind: 'stand', look: 0 })
  w.parked.push({ kind: 'bus', x: -262, z: 846, yaw: 0, col: '#f4f1ea' }, { kind: 'scooter', x: -218, z: 842, yaw: 0.4, col: '#1f2937' })
}

// ================================================================== Uluwatu
function uluwatu(w: World) {
  const p = w.pen(-946, 46, 1070, Math.PI / 2)
  p.box('pave', 46, 0.3, 60, 0, -0.16, 0, '#d9cfbc')
  p.box('stone', 46.4, 3.6, 60.4, 0, -3.78, 0)
  p.col(46, 60, 0.13, 0, 0, -4)
  // tembok batu karang mengikuti bibir tebing
  const st = 'stone' as const
  wall(p, -23, 30, -5.5, 30, 1.7, st)
  wall(p, 5.5, 30, 23, 30, 1.7, st)
  wall(p, 23, 30, 23, -30, 1.1, st)
  wall(p, -23, 30, -23, -30, 1.1, st)
  wall(p, -23, -30, 23, -30, 1.1, st)
  p.push(0, 0, 30)
  candiBentar(p, 9, 4.2, 'stone', '#e6dfd0')
  for (const s of [-1, 1]) {
    p.push(s * 7, 0, 3.4)
    guardian(p, 1.15)
    p.pop()
    p.push(s * 11, 0, 3)
    penjor(p, 9)
    p.pop()
  }
  p.pop()
  // jaba tengah → jeroan
  p.push(0, 0, 4)
  p.box('stone', 40, 1, 32, 0, -0.1, -17)
  p.col(40, 32, 0.9, 0, -17)
  p.stairs('stone', 4.4, 0.45, 0.6, 2, 0, 0, 0.2)
  p.push(0, 0.9, -2.4)
  paduraksa(p, 8.5)
  p.pop()
  p.push(0, 0.9, 0)
  wall(p, -20, -2.4, -3.6, -2.4, 1.6, st)
  wall(p, 3.6, -2.4, 20, -2.4, 1.6, st)
  p.push(0, 0, -22)
  meru(p, 3, 1.5)
  p.pop()
  p.push(-10, 0, -23)
  meru(p, 5, 1.05)
  p.pop()
  p.push(10.5, 0, -23)
  meru(p, 2, 1.05)
  p.pop()
  for (const [x, z] of [[-15, -15], [-15, -10], [15, -15], [15, -10], [6, -24.5]]) {
    p.push(x, 0, z, x < 0 ? Math.PI / 2 : -Math.PI / 2)
    shrine(p, 1.25)
    p.pop()
  }
  p.pop()
  p.pop()
  for (const s of [-1, 1]) {
    p.push(s * 14, 0, 16)
    bale(p, 7, 6, { roof: 'ijuk' })
    p.pop()
    lamp(p, s * 5, 22)
    lamp(p, s * 5, 12)
  }
  p.sign('PURA LUHUR ULUWATU', 6, 1.2, 14, 1.9, 30.5)
  for (const [x, z] of [[-18, 8], [18, 8], [-18, 25], [18, 25]]) {
    const q = p.world(x, 0, z)
    w.tree('frangi', q.x, q.z, 1.05)
  }
  // jalan setapak & pagar tepi tebing
  const path = w.pen(-893, 45.76, 1062, Math.PI / 2)
  path.box('pave', 8, 0.3, 46, 0, -0.3, 0, '#cfc4b0')
  path.box('stone', 8.3, 2, 46.3, 0, -2.32, 0, '#c9c1b1')
  path.col(8, 46, 0, 0, 0, -3)

  // panggung Kecak melingkar menghadap laut
  const a = w.pen(-880, 45, 1100, 0)
  a.cyl('pave', 11, 11, 0.4, 0, -0.2, 0, '#dccdb4', 30)
  for (let k = 0; k < 6; k++) {
    const R = 12 + k * 1.5, h = 0.5 + k * 0.62
    const n = 18 + k * 2
    for (let i = 0; i < n; i++) {
      const an = -Math.PI * 0.62 + (i / (n - 1)) * Math.PI * 1.24 + Math.PI
      const L = (Math.PI * 1.24 * R) / (n - 1) + 0.12
      const x = Math.sin(an + Math.PI / 2) * R, z = Math.cos(an + Math.PI / 2) * R
      a.push(x, 0, z, an + Math.PI / 2)
      a.box('stone', L, h + 1.2, 1.5, 0, -1.2, 0, '#e2dacb')
      if (k > 0) a.box('wood', L * 0.98, 0.08, 0.6, 0, h, 0, '#b27d4d')
      a.col(L, 1.5, h, 0, 0)
      a.pop()
    }
  }
  a.push(0, 0, 0)
  a.lathe('stone', [[0.7, 0], [0.5, 0.4], [0.3, 0.9], [0.55, 1.5], [0.7, 1.7]], 0, 0.2, 0, '#ffffff', 10)
  a.cone('glow', 0.42, 1.2, 0, 1.8, 0, '#ff9a3c', 7)
  a.pop()
  w.spots.push({ x: -880, z: 1100, r: 7.4, n: 44, kind: 'kecak' }, { x: -888, z: 1062, r: 14, n: 10, kind: 'walk' }, { x: -936, z: 1070, r: 9, n: 7, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: -858, z: 1052, yaw: 0.6, col: '#c62828' }, { kind: 'vw', x: -864, z: 1034, yaw: 2.2, col: '#e8a531' })
}

// ================================================================== Tanah Lot
function tanahLot(w: World) {
  const { x: ix, z: iz, h: ih } = ISLET
  const dir = Math.atan2(-906 - ix, -628 - iz) // azimut ke daratan
  // batu karang: cincin tebing tergerus ombak
  const seg = 72, rows = 9
  const P: number[] = [], C: number[] = [], I: number[] = [], U: number[] = []
  const col = new THREE.Color()
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU, t = j / rows
      let da = Math.abs(a - ((dir + TAU) % TAU))
      if (da > Math.PI) da = TAU - da
      const notch = 1 - smooth(0.1, 0.24, da)
      const top = ih + 1.4 + noise(Math.cos(a) * 3, Math.sin(a) * 3) * 1.6
      const y = lerp(-4, lerp(top, 5, notch), t)
      const under = Math.sin(t * Math.PI) * -2.6 + (t < 0.35 ? 2.4 : 0)
      const R = 28.5 + under + fbm(Math.cos(a) * 4 + t * 2, Math.sin(a) * 4 - t) * 4.4 - (t === 1 ? 5.5 : 0)
      P.push(ix + Math.sin(a) * R, y, iz + Math.cos(a) * R)
      const v = 0.5 + 0.35 * noise(a * 9, t * 8) + t * 0.18
      col.set('#8f8270').lerp(new THREE.Color('#d6c8a8'), Math.max(0, v - 0.3)).multiplyScalar(t < 0.42 ? 0.62 : 1)
      C.push(col.r, col.g, col.b)
      if (i < seg && j < rows) {
        const q = j * (seg + 1) + i
        I.push(q, q + 1, q + seg + 2, q, q + seg + 2, q + seg + 1)
      }
      U.push((i / seg) * 16, y / 9)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
  g.setIndex(I)
  g.computeVertexNormals()
  const rock = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, map: TX.lime().map, normalMap: TX.lime().normalMap }))
  rock.castShadow = rock.receiveShadow = true
  w.scene.add(rock)
  // karang kecil di sekitar
  const r = rng(9)
  const rp = w.pen(0, 0, 0)
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, R = 34 + r() * 34, s = 1 + r() * 2.8
    const x = ix + Math.sin(a) * R, z = iz + Math.cos(a) * R
    if (Math.abs(((a - dir + Math.PI * 3) % TAU) - Math.PI) < 0.5) continue
    rp.sph('lime', s, x, -0.3, z, '#8d816c', [1.3, 0.55 + r() * 0.5, 1], 7, { ry: r() * 6 })
  }
  // tangga naik dari jalur pasir
  const sx = ix + Math.sin(dir) * 44, sz = iz + Math.cos(dir) * 44
  const st = w.pen(sx, 0.4, sz, dir)
  st.stairs('stone', 4.4, 0.52, 1.08, 21, 0, 0, 0, '#b8ad9a')
  // pura di puncak
  const p = w.pen(ix, ih, iz, dir)
  p.box('stone', 30, 1.2, 30, 0, -1, -1, '#a79c89')
  p.col(28, 28, 0.2, 0, -1)
  p.push(0, 0.2, 0)
  p.push(-4.5, 0, -8)
  meru(p, 5, 1.05)
  p.pop()
  p.push(4.6, 0, -8.5)
  meru(p, 3, 1)
  p.pop()
  p.push(0, 0, 7.5)
  candiBentar(p, 5, 2.6)
  p.pop()
  wall(p, -11, 7.5, -3.4, 7.5, 1.2)
  wall(p, 3.4, 7.5, 11, 7.5, 1.2)
  p.push(-8.5, 0, 1.5, 0.4)
  bale(p, 4.6, 4, { roof: 'ijuk', h: 2.2 })
  p.pop()
  for (const [x, z] of [[8.6, 1], [9, -3.4], [0, -11]]) {
    p.push(x, 0, z, -0.5)
    shrine(p, 1.05)
    p.pop()
  }
  tedung(p, -2.4, 4.8, 1.1)
  tedung(p, 2.4, 4.8, 1.1, '#fbfaf5')
  p.pop()
  for (let i = 0; i < 11; i++) {
    const a = r() * TAU, R = 13 + r() * 6
    if (Math.abs(((a - dir + Math.PI * 3) % TAU) - Math.PI) < 0.45) continue
    w.tree(i % 3 ? 'bush' : 'palm', ix + Math.sin(a) * R, iz + Math.cos(a) * R, i % 3 ? 1.1 : 0.62, ih)
  }
  // daratan: gerbang & warung
  const yaw = Math.atan2(866 - 836, -641 + 664)
  const e = w.pen(-862, groundAt(-862, -645), -645, Math.atan2(-906 + 866, -628 + 641) + Math.PI)
  void yaw
  candiBentar(e, 7, 5)
  for (const s of [-1, 1]) {
    e.push(s * 6.8, 0, 2.5)
    guardian(e, 1)
    e.pop()
    e.push(s * 9.6, 0, 2)
    penjor(e, 9)
    e.pop()
  }
  e.sign('PURA TANAH LOT', 5, 1, 11.5, 1.5, 1)
  w.spots.push({ x: -868, z: -640, r: 9, n: 9, kind: 'walk' }, { x: -915, z: -622, r: 9, n: 6, kind: 'stand', look: Math.atan2(ix + 915, iz + 622) })
  w.parked.push({ kind: 'scooter', x: -846, z: -652, yaw: 1, col: '#1565c0' })
}

// ================================================================== Kuta / pantai umum
function beachBar(p: Pen, name: string) {
  bale(p, 7, 5, { roof: 'alang', base: 0.35, h: 2.7 })
  p.box('wood', 6, 1.1, 0.7, 0, 0.35, 1.6, '#a9713f')
  p.box('wood', 6.3, 0.12, 1, 0, 1.45, 1.6, '#d6a56c')
  p.box('wood', 5.6, 2, 0.3, 0, 0.35, -2, '#8a5a30')
  for (let i = 0; i < 14; i++) p.cyl('glass', 0.07, 0.09, 0.42, -2.5 + i * 0.38, 1.35 + (i % 2) * 0.6, -1.75, ['#3f9d6a', '#c98a2b', '#b94136', '#d8e6ea'][i % 4], 6)
  for (let i = 0; i < 4; i++) {
    p.cyl('wood', 0.24, 0.2, 0.1, -2.1 + i * 1.4, 1.05, 2.7, '#c98c52', 8)
    p.cyl('wood', 0.05, 0.05, 0.8, -2.1 + i * 1.4, 0.3, 2.7, '#7a5230', 5)
  }
  p.sign(name, 5, 0.9, 0, 3, 3.05)
}
function surfboards(p: Pen, n: number) {
  const cols = ['#f04f3e', '#29a3c9', '#f3c53a', '#fafafa', '#39b27a', '#e667a0']
  p.box('wood', n * 0.8 + 0.4, 0.12, 0.12, 0, 1.2, -0.12, '#a57445')
  p.box('wood', n * 0.8 + 0.4, 0.12, 0.12, 0, 0.4, -0.12, '#a57445')
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.8
    p.sph('plain', 1, x, 1.35, 0.08, cols[i % 6], [0.28, 1.35, 0.045], 10, { rx: -0.12 })
    p.sph('plain', 1, x, 1.35, 0.11, '#ffffff', [0.05, 1.3, 0.035], 8, { rx: -0.12 })
  }
}
function kuta(w: World) {
  const g = (x: number, z: number) => groundAt(x, z)
  const e = w.pen(-362, g(-362, 48), 48, Math.PI / 2)
  candiBentar(e, 6.4, 4.4)
  wall(e, -44, 0, -5.2, 0, 1.2)
  wall(e, 5.2, 0, 44, 0, 1.2)
  for (const s of [-1, 1]) {
    e.push(s * 6.8, 0, 2)
    guardian(e, 1)
    e.pop()
    e.push(s * 10, 0, 2.5)
    penjor(e, 9)
    e.pop()
  }
  e.sign('PANTAI KUTA', 5.4, 1.1, 14, 1.3, 0.35)
  const r = rng(3)
  const cs = [['#e2483d', '#fff7ea'], ['#2b8fb8', '#fff7ea'], ['#eab52f', '#fff7ea'], ['#2f9e73', '#fff7ea']]
  for (let i = 0; i < 22; i++) {
    const z = -120 + i * 13 + r() * 4, x = -398 - r() * 7 - Math.max(0, -z - 40) * 0.09
    if (Math.abs(z - 48) < 9) continue
    const c = cs[i % 4]
    parasol(w.pen(x, g(x, z), z, -Math.PI / 2 + r() * 0.3), 0, 0, c[0], c[1])
  }
  for (const [z, n] of [[20, 7], [76, 8], [-46, 6]] as [number, number][]) surfboards(w.pen(-378, g(-378, z), z, -Math.PI / 2), n)
  for (const [z, t] of [[4, 'SURF RENTAL KUTA'], [96, 'KOPI LUWAK'], [-74, 'WARUNG BU KOMANG']] as [number, string][]) beachBar(w.pen(-374, g(-374, z), z, -Math.PI / 2), t)
  // menara penjaga pantai
  const t = w.pen(-396, g(-396, 62), 66, -Math.PI / 2)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.limb('wood', [sx * 1.7, -0.5, sz * 1.7], [sx * 1.2, 3.2, sz * 1.2], 0.12, 0.1, '#e9e2d2', 6)
  t.box('wood', 3.2, 0.2, 3.2, 0, 3.2, 0, '#e2574c')
  t.box('plain', 2.5, 1.8, 2.2, 0, 3.4, -0.3, '#fdf4e3')
  t.box('glass', 2.2, 0.8, 0.1, 0, 4.1, 0.82, '#5b7d8c')
  roof(t, 'tile', 3.8, 3.8, 1.3, 0, 5.3, 0)
  t.limb('wood', [0, 0, 3.4], [0, 3.2, 1.6], 0.08, 0.08, '#e9e2d2', 5)
  t.col(3, 3, 5)
  for (let i = 0; i < 26; i++) {
    const z = -150 + i * 13 + r() * 6
    w.tree('palm', -368 - r() * 10 - Math.max(0, -z - 40) * 0.1, z, 0.85 + r() * 0.35)
  }
  w.jet.push({ x: -386, z: 40 })
  w.spots.push({ x: -402, z: 40, r: 30, n: 22, kind: 'walk' }, { x: -404, z: -60, r: 26, n: 10, kind: 'walk' }, { x: -408, z: 58, r: 8, n: 7, kind: 'sit', look: -1.57 })
  w.parked.push({ kind: 'scooter', x: -374.5, z: 48.6, yaw: 1.57, col: '#d32f2f' }, { kind: 'scooter', x: -351, z: 34, yaw: 1.57, col: '#1c2330' }, { kind: 'vw', x: -350, z: 70, yaw: 0.05, col: '#4db6ac' }, { kind: 'suv', x: -350, z: 14, yaw: 0.05, col: '#eceff1' })
}

// ================================================================== Bandara
export function planeGeo(p: Pen, stripe: string) {
  // badan sepanjang Z, hidung di +Z
  p.push(0, 0, 0, 0, 1, Math.PI / 2)
  p.lathe('plain', [[0.02, -19], [0.5, -17.5], [1.3, -13.5], [1.95, -8], [2, 0], [2, 11], [1.85, 14], [1.4, 16.4], [0.7, 18], [0.02, 18.7]], 0, 0, 0, '#f7f8fa', 18)
  p.pop()
  p.box('plain', 4.04, 0.5, 24, 0, -0.65, 1, stripe)
  p.box('glass', 4.06, 0.42, 25, 0, 0.42, 1.2, '#26323d')
  for (let i = 0; i < 22; i++) p.box('plain', 4.08, 0.5, 0.42, 0, 0.38, -10.6 + i * 1.12, '#f7f8fa')
  p.box('glass', 1.9, 0.6, 1.2, 0, 0.75, 16.4, '#1d2730', { rx: 0.55 })
  for (const s of [-1, 1]) {
    // sayap menyapu ke belakang
    const g = new THREE.BufferGeometry()
    const top = [[1.6, -0.5, 5], [17, 0.9, -3.4], [17, 0.9, -5], [1.6, -0.5, -2.4]].map((v) => [v[0] * s, v[1], v[2]])
    const bot = top.map((v) => [v[0], v[1] - 0.45 * (1.2 - Math.abs(v[0]) / 20), v[2]])
    const P: number[] = []
    const tri = (a: number[], b: number[], c: number[]) => (s > 0 ? P.push(...a, ...b, ...c) : P.push(...a, ...c, ...b))
    tri(top[0], top[1], top[2]); tri(top[0], top[2], top[3])
    tri(bot[0], bot[2], bot[1]); tri(bot[0], bot[3], bot[2])
    tri(top[0], bot[0], bot[1]); tri(top[0], bot[1], top[1])
    tri(top[3], top[2], bot[2]); tri(top[3], bot[2], bot[3])
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.computeVertexNormals()
    p.geo('metal', g, 0, 0, 0, '#dfe4ea')
    p.box('plain', 0.18, 1.9, 1.5, s * 17, 0.8, -4.4, stripe, { rz: -s * 0.25 })
    // mesin
    p.push(s * 5.6, -1.55, 2.6, 0, 1, Math.PI / 2)
    p.cyl('metal', 0.85, 0.7, 3.8, 0, -1.9, 0, '#eef1f5', 14)
    p.cyl('plain', 0.7, 0.7, 0.1, 0, 1.88, 0, '#20262c', 12)
    p.pop()
    p.box('metal', 0.2, 0.9, 2.2, s * 5.6, -1.1, 1.8, '#cfd6de')
    // ekor datar
    const h = new THREE.BufferGeometry()
    const q = [[0.6, 0.6, -14], [6.4, 1, -17.6], [6.4, 1, -18.8], [0.6, 0.6, -17.6]].map((v) => [v[0] * s, v[1], v[2]])
    const Q: number[] = []
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) { Q.push(...q[a], ...q[b], ...q[c]); Q.push(...q[a], ...q[c], ...q[b]) }
    h.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3))
    h.computeVertexNormals()
    p.geo('metal', h, 0, 0, 0, '#dfe4ea')
  }
  // sirip tegak
  const f = new THREE.BufferGeometry()
  const v = [[0, 1.4, -11.6], [0, 7.8, -17.4], [0, 7.8, -19.4], [0, 1, -17.8]]
  const F: number[] = []
  for (const x of [0.14, -0.14]) for (const [a, b, c] of x > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) for (const k of [a, b, c]) F.push(x, v[k][1], v[k][2])
  f.setAttribute('position', new THREE.Float32BufferAttribute(F, 3))
  f.computeVertexNormals()
  p.geo('plain', f, 0, 0, 0, stripe)
  for (const [x, z] of [[0, 13], [-2.2, 0], [2.2, 0]]) {
    p.cyl('metal', 0.12, 0.12, 1.7, x, -3.4, z, '#9aa3ad', 6)
    p.cyl('plain', 0.55, 0.55, 0.6, x, -3.75, z, '#1c1e22', 10, { rz: Math.PI / 2 })
  }
}
function airport(w: World) {
  const y = 4.2
  const rw = w.pen(RUNWAY.x, y, RUNWAY.z)
  // landasan
  for (let i = 0; i < 23; i++) rw.box('asphalt', 30, 0.2, 42, -330 + i * 30, -0.1, 0, '#a9a9ab')
  for (let i = 0; i < 27; i++) rw.box('plain', 13, 0.05, 0.9, -312 + i * 24, 0.1, 0, '#f4f4f0')
  for (const s of [-1, 1]) {
    rw.box('plain', 672, 0.05, 0.7, 0, 0.1, s * 19.4, '#f4f4f0')
    for (let k = -5; k <= 5; k++) if (k) rw.box('plain', 20, 0.05, 1.5, s * 320, 0.1, k * 3, '#f4f4f0')
    for (let k = 0; k < 24; k++) rw.box('glow', 0.4, 0.35, 0.4, -330 + k * 28.7, 0, s * 21.6, k % 6 ? '#fff2c4' : '#8fd0ff')
    rw.box('plain', 34, 0.05, 6, s * 268, 0.1, 9, '#f4f4f0')
    rw.box('plain', 34, 0.05, 6, s * 268, 0.1, -9, '#f4f4f0')
  }
  // apron & taxiway
  for (let i = 0; i < 9; i++) rw.box('concrete', 30, 0.16, 48, 40 + i * 30, -0.12, -46, '#d5d5d2')
  for (const x of [60, 270]) {
    rw.box('asphalt', 18, 0.17, 30, x, -0.09, -30, '#a9a9ab')
    rw.box('plain', 0.4, 0.05, 34, x, 0.09, -34, '#f0b429')
  }
  rw.box('plain', 250, 0.05, 0.4, 165, 0.05, -28, '#f0b429')

  // terminal
  const t = w.pen(-205, y, 190, Math.PI)
  const W = 176
  t.box('concrete', W, 0.8, 34, 0, -0.5, 0, '#cfcac0')
  t.box('facade', W, 6.4, 26, 0, 0.3, 0, '#ffffff')
  t.box('paras', W + 1, 0.8, 27, 0, 6.6, 0, PARAS)
  t.box('glass', W - 4, 5, 25, 0, 7.4, 0, '#6d92a5')
  for (let i = 0; i <= 22; i++) for (const s of [-1, 1]) t.box('paras', 0.8, 12.2, 0.9, -W / 2 + (i * W) / 22, 0.3, s * 13.1, '#efe8d9')
  t.box('paras', W + 2, 0.9, 28.5, 0, 12.4, 0, PARAS)
  // atap bergelombang + mahkota Bali di tengah & ujung
  for (let i = 0; i < 8; i++) roof(t, 'tile', 21, 30, 5.4, -W / 2 + 11 + i * 22, 13.3, 0)
  roof(t, 'tile', 34, 40, 9, 0, 17.4, 0)
  t.box('paras', 30, 5, 34, 0, 13, 0, '#efe3d0')
  t.sign('BANDARA I GUSTI NGURAH RAI', 26, 3.4, 0, 13.6, 17.1)
  t.col(W, 27, 17)
  // kanopi drop-off
  for (let i = 0; i < 12; i++) {
    const x = -66 + i * 12
    t.cyl('concrete', 0.35, 0.45, 5, x, 0, 23, '#f0ebe0', 10)
    t.limb('metal', [x, 4.6, 23], [x, 6, 14], 0.16, 0.12, '#c9ced4', 6, false)
    t.col(0.9, 0.9, 5, x, 23)
  }
  t.box('metal', 146, 0.3, 13, 0, 5.4, 20, '#dfe3e6', { rx: -0.08 })
  for (let i = 0; i < 5; i++) t.sign('KEBERANGKATAN  ✈  DEPARTURE', 9, 1.1, -56 + i * 28, 4.2, 26.4)
  t.box('asphalt', 150, 0.14, 13, 0, -0.06, 32, '#c4c4c6')
  // gerbang belah megah
  t.push(-64, 0, 46, -0.35)
  candiBentar(t, 12, 12)
  t.pop()
  for (let i = 0; i < 6; i++) {
    t.push(-50 + i * 20, 0, 41)
    penjor(t, 9.5)
    t.pop()
  }
  // garbarata & pesawat parkir yang bisa dinaiki!
  const str = ['#c62f2f', '#1763ad', '#0f8a7e', '#e08a1e']
  for (let i = 0; i < 4; i++) {
    const x = -66 + i * 44
    t.box('metal', 3, 3, 12, x + 9, 4.4, -19, '#c8d3da')
    t.box('glass', 3.1, 1.2, 11, x + 9, 5.4, -19, '#4d6c7d')
    t.cyl('metal', 0.5, 0.5, 4.4, x + 9, 0, -23, '#8b949c', 8)
    const pw = t.world(x, 0, -47)
    w.planes.push({ kind: 'jet', x: pw.x, y, z: pw.z, yaw: Math.PI, stripe: str[i] })
    t.box('plain', 2, 1.1, 3.4, x - 9, 0, -28, '#f1b434')
    t.box('metal', 1.7, 0.4, 2, x - 9, 1.1, -28.5, '#3b4148')
  }
  // Pesawat Ringan Bali Air & jet siap lepas landas di apron & ujung landasan
  w.planes.push(
    { kind: 'cessna', x: -115, y, z: 245, yaw: -Math.PI / 2, stripe: '#d9322f' },
    { kind: 'cessna', x: -295, y, z: 245, yaw: -Math.PI / 2, stripe: '#0f766e' },
    { kind: 'jet', x: -72, y, z: RUNWAY.z, yaw: -Math.PI / 2, stripe: '#1763ad' },
  )
  // menara kontrol
  const c = w.pen(-322, y, 176)
  c.box('paras', 9, 4, 9, 0, 0, 0, '#e9dfcd')
  c.lathe('concrete', [[3.1, 0], [2.3, 8], [2, 22], [2.8, 27], [4.6, 29]], 0, 3, 0, '#f1ece1', 16)
  c.cyl('glass', 5.2, 4.4, 3.6, 0, 32, 0, '#4c7080', 14)
  c.cyl('paras', 5.5, 5.5, 0.6, 0, 35.6, 0, PARAS, 14)
  roof(c, 'tile', 8.6, 8.6, 3.2, 0, 36.2, 0)
  c.cyl('metal', 0.08, 0.12, 6, 0, 39.6, 0, '#d63a30', 6)
  c.box('glow', 0.4, 0.4, 0.4, 0, 45.5, 0, '#ff5a46')
  c.col(9, 9, 34)

  // pesawat lepas landas & mendarat (AI latar belakang di ujung barat landasan)
  for (let k = 0; k < 2; k++) {
    const b2 = new (w.batch.constructor as new () => typeof w.batch)()
    const pp = w.pen(0, 0, 0)
    pp.b = b2
    planeGeo(pp, k ? '#12806f' : '#c62f2f')
    const holder = new THREE.Group()
    b2.build(holder as unknown as THREE.Scene)
    holder.traverse((o) => { o.frustumCulled = false; o.castShadow = false })
    w.scene.add(holder)
    w.tick.push((tm) => {
      const u = ((tm + k * 37) % 74) / 74 // satu putaran 74 dtk
      if (k === 0) {
        // mendarat dari barat → timur
        const q = u * 1.5
        const x = lerp(-2100, -120, Math.min(1, q))
        const alt = Math.max(0, (-x - 610) * 0.12)
        holder.visible = q < 1.12
        holder.position.set(x, y + 4 + alt, RUNWAY.z)
        holder.rotation.set(alt > 0 ? -0.05 : 0, Math.PI / 2, 0, 'YXZ')
      } else {
        const q = Math.max(0, u * 1.35 - 0.12)
        const s = q * q
        const x = -340 - s * 2100
        const alt = Math.max(0, (-x - 520) * 0.18)
        holder.visible = q < 1
        holder.position.set(x, y + 4 + alt, RUNWAY.z)
        holder.rotation.set(-Math.min(0.2, alt * 0.012), -Math.PI / 2, 0, 'YXZ')
      }
    })
  }
  w.spots.push({ x: -190, z: 158, r: 20, n: 16, kind: 'walk' })
  for (let i = 0; i < 6; i++) w.parked.push({ kind: i % 2 ? 'taxi' : 'mpv', x: -250 + i * 17, z: 158, yaw: Math.PI / 2, col: ['#e8e8e8', '#5aa9e6', '#37474f'][i % 3] })
  for (let i = 0; i < 9; i++) w.tree('palm', -280 + i * 19, 146, 0.9)
}

// ================================================================== Pandawa
function pandawa(w: World) {
  const r = rng(8)
  // patung Panca Pandawa di relung tebing sepanjang jalan
  for (let i = 0; i < 5; i++) {
    const x = 234 + i * 16.5, z = 1192 + Math.abs(i - 2) * 1.4
    const y = groundAt(x, z + 9)
    const p = w.pen(x, y - 0.5, z)
    p.push(0, 0, 0, 0, 1.3)
    p.box('lime', 12, 13, 7, 0, -1, -4, '#fffaf0')
    p.box('lime', 5, 8, 1, 0, 1.4, -0.4, '#a99f8a')
    for (const s of [-1, 1]) p.box('paras', 1, 9, 1.4, s * 3, 0.5, 0, '#fffaf0')
    p.frustum('paras', 7.6, 1.8, 3, 1.4, 2, 0, 9.4, 0, '#fffaf0')
    p.lathe('paras', [[1.3, 0], [1.1, 1.2], [0.75, 2.8], [1.15, 4.4], [1.1, 5.1], [0.4, 5.6]], 0, 1.6, 1, '#f7f2e6', 12, [1, 1, 0.75])
    p.sph('paras', 0.62, 0, 7.7, 1.1, '#f7f2e6', [1, 1.1, 1], 10)
    p.lathe('gold', [[0.66, 0], [0.7, 0.2], [0.45, 0.6], [0.4, 0.9], [0.05, 1.5]], 0, 8, 1.05, GOLD, 10)
    for (const s of [-1, 1]) p.limb('paras', [s * 1, 6.6, 1], [s * 1.5, 4.6, 1.7], 0.36, 0.26, '#f7f2e6', 8)
    p.cyl('poleng', 1.0, 1.25, 1.7, 0, 1.7, 1, '#ffffff', 12)
    p.col(12, 7, 11, 0, -4)
    p.pop()
  }
  const g = groundAt
  for (let i = 0; i < 16; i++) {
    const x = 116 + i * 10.5, z = 1226 + r() * 6
    const c = ['#e2483d', '#2b8fb8', '#eab52f', '#8e5bb5'][i % 4]
    parasol(w.pen(x, g(x, z), z, r() * 0.3), 0, 0, c, '#fff7ea')
  }
  beachBar(w.pen(150, g(150, 1212), 1212), 'WARUNG BU KOMANG')
  beachBar(w.pen(216, g(216, 1211), 1211), 'NASI JINGGO')
  const s = w.pen(192, g(192, 1208), 1208)
  s.sign('PANTAI PANDAWA', 10, 2, 0, 0.6, 0.6)
  s.box('stone', 11, 0.7, 1.4, 0, -0.1, 0)
  // kano warna-warni
  for (let i = 0; i < 8; i++) {
    const x = 170 + i * 2.2, z = 1236
    w.pen(x, g(x, z) + 0.25, z).sph('plain', 1, 0, 0, 0, ['#ff7a3c', '#ffd23f', '#35b6d6', '#69c25a'][i % 4], [0.42, 0.28, 1.9], 10)
  }
  for (let i = 0; i < 18; i++) w.tree('palm', 96 + i * 11 + r() * 4, 1206 + r() * 5, 0.8 + r() * 0.3)
  w.spots.push({ x: 190, z: 1226, r: 24, n: 16, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: 200, z: 1192, yaw: 1.2, col: '#f9a825' })
}

// ================================================================== Nusa Dua
function nusaDua(w: World) {
  const y = 4
  for (const s of [-1, 1]) {
    const p = w.pen(606, y, 930 + s * 52, s > 0 ? Math.PI : 0)
    const fl = 4
    for (let f = 0; f < fl; f++) {
      p.box('facade', 58, 3.4, 15, 0, 0.4 + f * 3.5, 0)
      p.box('paras', 59, 0.35, 17.6, 0, 0.1 + f * 3.5, 0, PARAS)
      for (let i = 0; i < 10; i++) {
        p.box('paras', 0.4, 3.4, 1.4, -29 + i * 6.45, 0.4 + f * 3.5, 8.1, '#efe6d4')
        if (i < 9) {
          p.box('wood', 6, 0.12, 0.12, -25.8 + i * 6.45, 1.4 + f * 3.5, 8.7, WOOD)
          p.box('glass', 6, 0.8, 0.06, -25.8 + i * 6.45, 0.55 + f * 3.5, 8.7, '#9fc3cf')
          if ((i + f) % 3 === 0) p.sph('plain', 0.8, -25.8 + i * 6.45, 0.9 + f * 3.5, 8.5, '#c9518a', [1.8, 0.5, 0.5], 7)
        }
      }
    }
    roof(p, 'tile', 62, 20, 6.5, 0, 14.4, 0)
    for (const q of [-20, 20]) roof(p, 'tile', 12, 12, 5, q, 17.4, 0)
    p.col(58, 16, 15)
  }
  // lobi terbuka
  const l = w.pen(584, y, 930, -Math.PI / 2)
  bale(l, 22, 14, { roof: 'alang', h: 5.6, base: 0.5 })
  l.sign('NUSA DUA', 7, 1.5, 0, 4.6, 7.2)
  for (const s of [-1, 1]) {
    l.push(s * 8, 0, 11)
    guardian(l, 1.2)
    l.pop()
    l.push(s * 13, 0, 12)
    penjor(l, 9)
    l.pop()
  }
  // kolam renang laguna
  const pool = new THREE.Mesh(new THREE.ShapeGeometry(blob(16, 26, 6), 10), new THREE.MeshStandardMaterial({ color: '#2cc3d6', roughness: 0.06, metalness: 0.2, envMapIntensity: 1.6 }))
  pool.rotation.x = -Math.PI / 2
  pool.position.set(626, y + 0.16, 930)
  w.scene.add(pool)
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(blob(18.4, 28.6, 6), 10), new THREE.MeshStandardMaterial({ color: '#e2d3b8', roughness: 0.9 }))
  deck.rotation.x = -Math.PI / 2
  deck.position.set(626, y + 0.08, 930)
  deck.receiveShadow = true
  w.scene.add(deck)
  const r = rng(4)
  for (let i = 0; i < 18; i++) {
    const z = 862 + i * 8, x = 668 + r() * 4 - Math.max(0, z - 930) * 0.1
    parasol(w.pen(x, groundAt(x, z), z, Math.PI / 2), 0, 0, i % 2 ? '#1f7a8c' : '#f0ead8', '#fffaf0')
  }
  for (let i = 0; i < 12; i++) parasol(w.pen(626 + Math.cos(i * 0.52) * 21.5, y, 930 + Math.sin(i * 0.52) * 31.5, i), 0, 0, '#e9893d', '#fffaf0', i % 2 === 0)
  for (let i = 0; i < 26; i++) w.tree(i % 4 ? 'palm' : 'frangi', 640 + r() * 16, 850 + i * 6.4, 0.9 + r() * 0.3)
  // Pura kecil & lubang ombak di tanjung
  w.spots.push({ x: 672, z: 930, r: 24, n: 12, kind: 'walk' }, { x: 584, z: 930, r: 12, n: 8, kind: 'walk' })
  w.parked.push({ kind: 'suv', x: 560, z: 910, yaw: 0, col: '#263238' }, { kind: 'scooter', x: 562, z: 944, yaw: 1.4, col: '#7cb342' })
}
function blob(rx: number, ry: number, k: number) {
  const s = new THREE.Shape()
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU, q = 1 + Math.sin(a * 3 + k) * 0.13 + Math.sin(a * 2) * 0.08
    i ? s.lineTo(Math.cos(a) * rx * q, Math.sin(a) * ry * q) : s.moveTo(rx * (1 + Math.sin(k) * 0.13), 0)
  }
  return s
}

// ================================================================== Jimbaran
function jimbaran(w: World) {
  const g = groundAt, r = rng(6)
  for (let i = 0; i < 3; i++) {
    const z = 484 + i * 36, x = -214
    const p = w.pen(x, g(x, z), z, -Math.PI / 2)
    bale(p, 20, 9, { roof: 'alang', h: 3.2, base: 0.5, walls: true })
    p.sign(i === 1 ? 'SEAFOOD MENEGA' : i ? 'WARUNG BU KOMANG' : 'NASI JINGGO', 8, 1.3, 0, 3.4, 5.6)
    // panggangan ikan berasap
    p.box('brick', 6, 1, 1.4, 6, 0.5, 6)
    for (let k = 0; k < 6; k++) p.box('glow', 0.7, 0.05, 0.9, 3.6 + k * 0.95, 1.5, 6, '#e2571e')
  }
  for (let i = 0; i < 8; i++)
    for (let k = 0; k < 4; k++) {
      const z = 470 + i * 13, x = -234 - k * 6.4
      const p = w.pen(x, g(x, z), z, r() * 0.2)
      p.box('wood', 1.8, 0.1, 1, 0, 0.75, 0, '#b8824e')
      p.box('plain', 1.84, 0.06, 1.04, 0, 0.84, 0, '#fbf7ee')
      p.box('glow', 0.12, 0.2, 0.12, 0, 0.9, 0, '#ffc66b')
      p.sph('plain', 0.24, 0.45, 0.94, 0.1, '#d5583a', [1.4, 0.35, 0.7], 6)
      for (const s of [-1, 1]) {
        for (const q of [-0.5, 0.5]) {
          p.box('wood', 0.45, 0.08, 0.45, q, 0.45, s * 0.85, '#8a5a30')
          p.box('wood', 0.45, 0.6, 0.07, q, 0.5, s * 1.08, '#8a5a30')
        }
        p.box('wood', 0.09, 0.75, 0.09, s * 0.8, 0, 0, '#8a5a30')
      }
    }
  // untaian lampu
  for (let i = 0; i < 9; i++) {
    const z = 464 + i * 13
    for (const x of [-228, -258]) w.pen(x, g(x, z), z).cyl('wood', 0.06, 0.08, 4, 0, 0, 0, '#c49a63', 5)
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, x = lerp(-228, -258, t)
      w.pen(x, lerp(g(-228, z), g(-258, z), t) + 3.9 - Math.sin(t * Math.PI) * 0.8, z).box('glow', 0.16, 0.2, 0.16, 0, 0, 0, '#ffd27a')
    }
  }
  for (let i = 0; i < 9; i++) {
    const z = 440 + i * 18, x = -266 - r() * 4
    if (g(x, z) > 0.2) jukungGeo(w.pen(x, g(x, z), z, Math.PI / 2 + r() * 0.4), ['#2b7fb8', '#d9483b', '#e6a92c', '#2f9e73'][i % 4], i % 2 === 0)
  }
  for (let i = 0; i < 14; i++) w.tree('palm', -204 - r() * 4, 458 + i * 9.5, 0.9 + r() * 0.3)
  const s = w.pen(-196, g(-196, 520), 520, Math.PI / 2)
  candiBentar(s, 5.4, 4)
  s.sign('PANTAI JIMBARAN', 5, 1, 7, 1, 0)
  w.spots.push({ x: -242, z: 516, r: 26, n: 24, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: -190, z: 508, yaw: 1.3, col: '#ad1457' })
}

// ================================================================== Sanur
function sanur(w: World) {
  const g = groundAt, r = rng(7)
  for (let i = 0; i < 12; i++) {
    const z = -160 + i * 12.5, x = 734 + (z + 90) * -0.16 + r() * 3
    jukungGeo(w.pen(x, g(x, z), z, Math.PI / 2 + r() * 0.3), ['#e6483b', '#2b7fb8', '#f0b52c', '#2f9e73', '#8e5bb5'][i % 5])
  }
  // dermaga dengan gazebo
  for (const z of [-118, -58]) {
    const x0 = 736
    for (let i = 0; i < 12; i++) {
      const p = w.pen(x0 + i * 4, 1.5, z)
      p.box('stone', 4.1, 0.5, 3.2, 0, -0.5, 0, '#cfc6b6')
      p.box('stone', 1, 4, 2.6, 0, -4.4, 0, '#8d8577')
      p.col(4.1, 3.2, 0, 0, 0)
    }
    const p = w.pen(x0 + 50, 1.5, z)
    p.cyl('stone', 5.6, 6.4, 5, 0, -5, 0, '#a79d8d', 14)
    p.col(10, 10, 0)
    bale(p, 6, 6, { roof: 'alang', base: 0.4 })
  }
  const e = w.pen(682, g(682, -90), -90, -Math.PI / 2)
  candiBentar(e, 6, 4.2)
  wall(e, -30, 0, -5, 0, 1.2)
  wall(e, 5, 0, 30, 0, 1.2)
  e.sign('PANTAI SANUR', 5, 1, 12, 1.4, 0.4)
  for (const s of [-1, 1]) {
    e.push(s * 8, 0, 2.4)
    penjor(e, 9)
    e.pop()
  }
  beachBar(w.pen(706, g(706, -130), -130, Math.PI / 2), 'KOPI LUWAK')
  beachBar(w.pen(706, g(706, -50), -50, Math.PI / 2), 'SURF RENTAL KUTA')
  for (let i = 0; i < 20; i++) w.tree(i % 5 ? 'palm' : 'broad', 696 + r() * 12, -180 + i * 9.5, 0.9 + r() * 0.3)
  // layang-layang raksasa khas Sanur
  for (let i = 0; i < 6; i++) {
    const col = ['#d9352b', '#1c1c20', '#f0b52c', '#f7f5ee', '#2b7fb8', '#d9352b'][i]
    const s = new THREE.Shape()
    s.moveTo(0, -3.4); s.quadraticCurveTo(5.4, -1.8, 5.2, 1.2); s.quadraticCurveTo(2.4, 0.4, 0, 3.2); s.quadraticCurveTo(-2.4, 0.4, -5.2, 1.2); s.quadraticCurveTo(-5.4, -1.8, 0, -3.4)
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 6), new THREE.MeshStandardMaterial({ color: col, side: THREE.DoubleSide, roughness: 0.8 }))
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 26, 1, 14).translate(0, -16, 0), new THREE.MeshStandardMaterial({ color: i % 2 ? '#f7f5ee' : col, side: THREE.DoubleSide }))
    const grp = new THREE.Group()
    grp.add(m, tail)
    grp.scale.setScalar(1.3)
    w.scene.add(grp)
    const bx = 740 + i * 34, bz = -200 + i * 46, by = 70 + (i % 3) * 22
    const pos = tail.geometry.attributes.position as THREE.BufferAttribute
    w.tick.push((t, _d, _n, px, pz) => {
      grp.visible = Math.hypot(px - bx, pz - bz) < 700
      if (!grp.visible) return
      grp.position.set(bx + Math.sin(t * 0.35 + i) * 12, by + Math.sin(t * 0.6 + i * 2) * 5, bz + Math.cos(t * 0.28 + i) * 9)
      grp.rotation.set(-0.5, -0.9 + Math.sin(t * 0.5 + i) * 0.25, Math.sin(t * 0.8 + i) * 0.18)
      for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin(pos.getY(k) * 0.35 + t * 3.4 + i) * (-pos.getY(k) * 0.07))
      pos.needsUpdate = true
    })
  }
  w.spots.push({ x: 712, z: -90, r: 26, n: 14, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: 676, z: -78, yaw: -1.4, col: '#00897b' })
}

// ================================================================== Bajra Sandhi
function bajra(w: World) {
  const p = w.pen(240, 7, -330)
  p.box('pave', 150, 0.25, 150, 0, -0.14, 0, '#e4dccb')
  p.box('stone', 150.4, 3.4, 150.4, 0, -3.56, 0, '#c9c1b1')
  p.col(150, 150, 0.1, 0, 0, -4)
  // taman rumput empat kuadran
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.box('plain', 52, 0.3, 52, sx * 42, -0.05, sz * 42, '#6f9a3f')
    p.box('stone', 53, 0.24, 53, sx * 42, -0.05, sz * 42, '#b8b0a0')
    for (let i = 0; i < 4; i++) {
      const q = p.world(sx * (24 + (i % 2) * 34), 0, sz * (24 + Math.floor(i / 2) * 34))
      w.tree(i % 2 ? 'frangi' : 'broad', q.x, q.z, 1)
    }
  }
  // kolam keliling
  const ring = new THREE.Mesh(new THREE.RingGeometry(27, 36, 48), new THREE.MeshStandardMaterial({ color: '#2c7d86', roughness: 0.05, metalness: 0.3, envMapIntensity: 1.6 }))
  ring.rotation.x = -Math.PI / 2
  ring.position.set(240, 7.2, -330)
  w.scene.add(ring)
  for (let k = 0; k < 4; k++) {
    p.push(0, 0, 0, (k * Math.PI) / 2)
    p.box('pave', 9, 0.4, 14, 0, 0, 31, '#efe6d4')
    p.stairs('stone', 8, 0.45, 0.7, 9, 0, 0.2, 25, '#d3cbbb')
    for (const s of [-1, 1]) {
      p.push(s * 5.6, 0, 37)
      guardian(p, 1.3)
      p.pop()
    }
    p.push(0, 0, 68)
    candiBentar(p, 9, 7)
    p.pop()
    wall(p, -72, 68, -6.6, 68, 1.4)
    wall(p, 6.6, 68, 72, 68, 1.4)
    // sudut menara kecil
    p.push(13.5, 4.3, 13.5, Math.PI / 4)
    p.box('stone', 4.4, 3.6, 4.4, 0, 0, 0, '#d8d0c0')
    for (let i = 0; i < 4; i++) p.box('paras', 4.8 - i * 0.95, 0.8, 4.8 - i * 0.95, 0, 3.6 + i * 1.1, 0, PARAS), p.box('stone', 3.9 - i * 0.95, 0.4, 3.9 - i * 0.95, 0, 4.4 + i * 1.1, 0)
    p.lathe('paras', [[0.7, 0], [0.8, 0.6], [0.4, 1.4], [0.02, 2.6]], 0, 7.8, 0, PARAS, 10)
    p.col(4.4, 4.4, 10)
    p.pop()
    // pintu lengkung
    p.box('stone', 9, 8, 4, 0, 4.2, 15, '#d8d0c0')
    p.box('wood', 3.4, 5, 0.3, 0, 4.2, 17.05, '#8f5128')
    p.frustum('paras', 10, 5, 2, 2, 5, 0, 12.2, 15, PARAS)
    p.pop()
  }
  p.box('stone', 40, 4.2, 40, 0, 0, 0, '#c9c1b1')
  p.box('paras', 41, 0.5, 41, 0, 3.8, 0, PARAS)
  p.push(0, 0, 0)
  p.col(41, 41, 4.3)
  p.pop()
  // badan genta: lingkaran bertingkat
  p.lathe('stone', [[15, 0], [15, 6], [14, 6.6], [14, 9], [12.6, 9.8], [12.4, 13]], 0, 4.2, 0, '#dcd4c4', 32)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU
    p.push(Math.sin(a) * 14.9, 4.2, Math.cos(a) * 14.9, a)
    p.box('paras', 1.1, 9.4, 1, 0, 0, 0, '#efe8d8')
    p.frustum('paras', 1.4, 1.3, 0.1, 0.1, 1.8, 0, 9.4, 0, PARAS)
    p.box('glass', 2.6, 3, 0.2, 2.9, 1.6, -0.5, '#3c4f55')
    p.pop()
  }
  p.lathe('stone', [[12.4, 0], [12.8, 1], [12.2, 3.4], [10.6, 7], [8.6, 10.2], [7.4, 12], [7.8, 12.8], [6.4, 14.4], [6.6, 15.4], [4.9, 17], [5, 18], [3.4, 19.8], [3.5, 20.8], [2, 23], [2.1, 24], [0.9, 26.6], [0.7, 29], [0.02, 32]], 0, 17.2, 0, '#e2dac9', 32)
  for (const [R, y] of [[12.6, 18], [8.1, 29.6], [6.7, 32], [5.1, 34.6]]) p.cyl('gold', R + 0.12, R + 0.12, 0.35, 0, y, 0, '#d9b45a', 32)
  p.sph('gold', 1.1, 0, 46.4, 0, GOLD, [1, 1.3, 1], 10)
  p.cone('gold', 0.6, 3, 0, 47.6, 0, GOLD, 8)
  p.push(0, 4.2, 0)
  p.col(26, 26, 34)
  p.pop()
  p.sign('MONUMEN BAJRA SANDHI', 9, 1.8, 0, 0.9, 72.4)
  w.spots.push({ x: 240, z: -280, r: 20, n: 14, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: 252, z: -252, yaw: 1.2, col: '#3949ab' })
}

// ================================================================== Ubud
function ubud(w: World) {
  const y = groundAt(-60, -790)
  const p = w.pen(-60, y, -790)
  p.box('pave', 78, 0.24, 64, 0, -0.14, 0, '#dccbb2')
  p.box('stone', 78.4, 3, 64.4, 0, -3.16, 0, '#c9c1b1')
  p.col(78, 64, 0.1, 0, 0, -4)
  p.stairs('stone', 5, 0.4, 0.7, 5, 0, -1.9, 35.5, '#d3cab9')
  wall(p, -38, 31, -5, 31, 2.4)
  wall(p, 5, 31, 38, 31, 2.4)
  wall(p, 38, 31, 38, -31, 2.4)
  wall(p, -38, 31, -38, -31, 2.4)
  wall(p, -38, -31, 38, -31, 2.4)
  p.push(0, 0, 31)
  candiBentar(p, 8.4, 4.4)
  for (const s of [-1, 1]) {
    p.push(s * 7.2, 0, 3)
    guardian(p, 1.2)
    p.pop()
    p.push(s * 11.5, 0, 3.4)
    penjor(p, 9.5)
    p.pop()
  }
  p.pop()
  // panggung tari dengan kori agung keemasan
  p.box('pave', 24, 0.7, 13, 0, 0, 0, '#e9d3bd')
  p.col(24, 13, 0.7)
  p.push(0, 0, -9)
  paduraksa(p, 11)
  p.pop()
  wall(p, -38, -9, -4.4, -9, 2.6)
  wall(p, 4.4, -9, 38, -9, 2.6)
  for (const s of [-1, 1]) {
    p.push(s * 4, 0.7, -5)
    tedung(p, 0, 0, 1.3, s > 0 ? '#f6d34a' : '#fbfaf5')
    p.pop()
    p.push(s * 25, 0, 6, -s * Math.PI / 2)
    bale(p, 16, 9, { roof: 'ijuk', h: 3.4 })
    // gamelan
    for (let i = 0; i < 5; i++) {
      p.box('wood', 1.9, 0.55, 0.6, -5 + i * 2.5, 0.6, 0.5, RED)
      p.box('gold', 1.7, 0.1, 0.5, -5 + i * 2.5, 1.15, 0.5, GOLD)
    }
    p.sph('gold', 0.75, 6.2, 1.8, 0, '#d9a93c', [1, 1, 0.3], 12)
    p.pop()
    p.push(s * 22, 0, -20)
    bale(p, 12, 9, { roof: 'tile', h: 3.2, walls: true })
    p.pop()
  }
  p.push(0, 0, -23)
  meru(p, 3, 1.2)
  p.pop()
  for (const x of [-9, 9]) {
    p.push(x, 0, -24)
    shrine(p, 1.4)
    p.pop()
  }
  p.sign('PURI SAREN UBUD', 6, 1.2, 15, 1.4, 31.5)
  for (const [x, z] of [[-32, 24], [32, 24], [-12, 20], [12, 20], [-33, -14], [33, -14]]) {
    const q = p.world(x, 0, z)
    w.tree(Math.abs(x) > 20 ? 'broad' : 'frangi', q.x, q.z, 0.9)
  }
  // Hutan Monyet Suci di selatan puri
  const r = rng(31)
  for (let i = 0; i < 26; i++) {
    const x = -118 + r() * 66, z = -690 + r() * 46
    if (groundAt(x, z) > 0) w.tree(i % 6 === 0 ? 'banyan' : 'broad', x, z, 1 + r() * 0.5)
  }
  w.spots.push({ x: -60, z: -768, r: 11, n: 12, kind: 'walk' }, { x: -60, z: -789, r: 7, n: 7, kind: 'stand', look: 0 })
  w.parked.push({ kind: 'vw', x: -34, z: -746, yaw: 1.4, col: '#ef5350' }, { kind: 'scooter', x: -76, z: -748, yaw: 1.5, col: '#fbc02d' })
}

// ================================================================== Tegallalang
function tegallalang(w: World) {
  const { x, z, hx, hz } = TERRACE
  const nx = 126, nz = 150, Sx = (hx * 2) / nx, Sz = (hz * 2) / nz
  const P = new Float32Array((nx + 1) * (nz + 1) * 3), C = new Float32Array(P.length)
  const I: number[] = []
  const c = new THREE.Color(), a = new THREE.Color()
  const top = groundAt(x - hx + 1, z)
  void top
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const q = j * (nx + 1) + i
      const wx = x - hx + i * Sx, wz = z - hz + j * Sz
      const h = terraceHeight(wx, wz)
      P[q * 3] = wx; P[q * 3 + 1] = h; P[q * 3 + 2] = wz
      const g = Math.hypot(terraceHeight(wx + 0.8, wz) - terraceHeight(wx - 0.8, wz), terraceHeight(wx, wz + 0.8) - terraceHeight(wx, wz - 0.8))
      const lvl = Math.floor(h / 1.9)
      c.set(['#86b23c', '#a3c44a', '#6f9f38', '#bfc552', '#7fae44'][((lvl % 5) + 5) % 5])
      if (((lvl * 7) % 11 + 11) % 11 === 3) c.set('#7fa9a6')
      a.set('#4c6b24')
      c.lerp(a, smooth(0.35, 1.1, g))
      c.multiplyScalar(0.82 + noise(wx / 1.7, wz / 1.7) * 0.16 + (Math.floor(wx / 0.9 + wz / 5) % 2 ? 0.05 : -0.03))
      C[q * 3] = c.r; C[q * 3 + 1] = c.g; C[q * 3 + 2] = c.b
      if (i < nx && j < nz) I.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(P, 3))
  g.setAttribute('color', new THREE.BufferAttribute(C, 3))
  g.setIndex(I)
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }))
  m.receiveShadow = true
  m.name = 'terrace'
  w.scene.add(m)
  const r = rng(12)
  for (let i = 0; i < 34; i++) {
    const px = x - hx + 14 + r() * (hx * 2 - 22), pz = z - hz + 12 + r() * (hz * 2 - 24)
    w.tree('palm', px, pz, 0.85 + r() * 0.45, terraceHeight(px, pz))
  }
  for (const [px, pz] of [[196, -930], [236, -862], [262, -930], [214, -872]]) {
    const p = w.pen(px, terraceHeight(px, pz), pz, r() * 3)
    bale(p, 3.4, 3, { roof: 'alang', h: 1.9, base: 0.5 })
  }
  // dek pandang, kafe, dan ayunan
  const y = groundAt(134, -900)
  const p = w.pen(141, y, -900, Math.PI / 2)
  p.box('wood', 30, 0.3, 10, 0, 0, 3, '#c0905e')
  p.col(30, 10, 0.3, 0, 3)
  for (let i = 0; i < 7; i++) {
    p.box('wood', 0.2, 6, 0.2, -14 + i * 4.7, -5.8, 7.6, '#8a5e36')
    p.box('wood', 0.12, 1.1, 0.12, -14 + i * 4.7, 0.3, 7.9, '#8a5e36')
  }
  p.box('wood', 28.4, 0.12, 0.16, 0, 1.35, 7.9, '#a8764a')
  p.box('wood', 28.4, 0.08, 0.1, 0, 0.9, 7.9, '#a8764a')
  p.sign('TEGALLALANG RICE TERRACE', 8, 1.6, 0, 2.3, -1.6, Math.PI)
  for (const s of [-1, 1]) p.box('wood', 0.2, 3.8, 0.2, s * 4.2, 0, -1.4, '#8a5e36')
  for (const q of [-10, 10]) {
    p.push(q, 0.3, 3)
    bale(p, 7, 5, { roof: 'alang', h: 2.5, base: 0.2 })
    p.pop()
  }
  // sarang burung foto & ayunan
  p.push(0, 0.3, 5)
  p.geo('wood', new THREE.TorusGeometry(1.5, 0.35, 7, 20), 0, 1.7, 0, '#b98d58')
  p.pop()
  const sw = w.pen(152, y, -872, Math.PI / 2)
  for (const s of [-1, 1]) sw.limb('wood', [s * 2.6, -4, 0], [s * 1.8, 11, 0], 0.2, 0.14, '#b3824f', 7)
  sw.limb('wood', [-2, 10.8, 0], [2, 10.8, 0], 0.14, 0.14, '#b3824f', 7)
  const swing = new THREE.Group()
  const rope = new THREE.MeshStandardMaterial({ color: '#d8c08a' })
  for (const s of [-1, 1]) {
    const q = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 9.4, 5).translate(0, -4.7, 0), rope)
    q.position.x = s * 0.45
    swing.add(q)
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.5).translate(0, -9.4, 0), new THREE.MeshStandardMaterial({ color: '#a8764a' }))
  swing.add(seat)
  swing.position.set(152, y + 10.8, -872)
  swing.rotation.order = 'YXZ'
  swing.rotation.y = Math.PI / 2
  w.scene.add(swing)
  w.tick.push((t) => (swing.rotation.x = Math.sin(t * 1.15) * 0.75))
  w.spots.push({ x: 138, z: -900, r: 9, n: 9, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: 126, z: -884, yaw: 0.2, col: '#ef6c00' }, { kind: 'mpv', x: 126, z: -924, yaw: 0.1, col: '#b0bec5' })
  void inTerrace
}

// ================================================================== Ulun Danu Beratan
function ulunDanu(w: World) {
  const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r + 22, 56), new THREE.MeshStandardMaterial({ color: '#3f6f78', roughness: 0.07, metalness: 0.35, envMapIntensity: 1.5 }))
  lake.rotation.x = -Math.PI / 2
  lake.position.set(LAKE.x, LAKE.y, LAKE.z)
  w.scene.add(lake)
  const isle = (x: number, z: number, R: number) => {
    const p = w.pen(x, LAKE.y + 0.9, z)
    p.cyl('stone', R, R * 1.12, 6, 0, -6, 0, '#aaa292', 20)
    p.cyl('pave', R * 0.97, R * 0.97, 0.1, 0, 0, 0, '#cfc6b4', 20)
    p.col(R * 1.5, R * 1.5, 0.08)
    p.col(R * 1.5, R * 1.5, 0.08, 0, 0, -3, Math.PI / 4)
    return p
  }
  const a = isle(-418, -1286, 8)
  meru(a, 11, 1.12)
  const b = isle(-398, -1281, 6.6)
  meru(b, 3, 1.1)
  for (const [x, z, R] of [[-418, -1286, 8], [-398, -1281, 6.6]]) for (let i = 0; i < 12; i++) {
    const an = (i / 12) * TAU
    w.tree('bush', x + Math.cos(an) * R * 0.82, z + Math.sin(an) * R * 0.82, 0.42, LAKE.y + 0.9)
  }
  // jembatan kayu kecil
  const br = w.pen(-398, 71.2, -1269, 0)
  br.box('wood', 2.2, 0.25, 14, 0, -0.2, 0, '#b0824f')
  br.col(2.2, 14, 0.05)
  const y = 71.5
  const p = w.pen(-400, y, -1236)
  for (let i = 0; i < 9; i++) p.box('pave', 3.4, 0.16, 6.8, 0, -0.03, 24 - i * 7, '#ddd2bf')
  p.box('pave', 90, 0.16, 3, 0, -0.03, 6, '#ddd2bf')
  p.push(36, 0, 8, -Math.PI / 2 + 0.6)
  candiBentar(p, 7.4, 4.4)
  for (const s of [-1, 1]) {
    p.push(s * 6.6, 0, 2.6)
    guardian(p, 1.1)
    p.pop()
    p.push(s * 9.6, 0, 3)
    penjor(p, 9)
    p.pop()
  }
  p.sign('PURA ULUN DANU BERATAN', 6, 1.2, 12.6, 1.2, 0)
  p.pop()
  for (const s of [-1, 1]) {
    p.push(s * 20, 0, -6)
    bale(p, 9, 7, { roof: 'ijuk' })
    p.pop()
    p.push(s * 9, 0, -14)
    shrine(p, 1.5)
    p.pop()
    for (let i = 0; i < 5; i++) lamp(p, s * 3, 22 - i * 10)
  }
  // hamparan bunga
  const r = rng(14)
  const fc = ['#e0457b', '#f3c22b', '#ef7a2d', '#c64fd0', '#fbf3e6', '#d9322f']
  for (let i = 0; i < 9; i++) {
    const x = -42 + i * 10.4, z = i % 2 ? 14 : -20
    if (Math.abs(x) < 5) continue
    p.cyl('stone', 3.3, 3.4, 0.35, x, 0, z, '#b8b0a0', 14)
    for (let k = 0; k < 34; k++) {
      const an = r() * TAU, R = Math.sqrt(r()) * 3
      p.sph('plain', 0.24 + r() * 0.14, x + Math.cos(an) * R, 0.42 + r() * 0.16, z + Math.sin(an) * R, k % 3 ? fc[(i + (k % 2)) % 6] : '#4f8a34', [1, 0.8, 1], 5)
    }
  }
  for (let i = 0; i < 30; i++) {
    const an = r() * TAU, R = LAKE.r + 34 + r() * 40
    const x = LAKE.x + Math.cos(an) * R, z = LAKE.z + Math.sin(an) * R
    if (z > -1262 && x > -470 && x < -330) continue
    w.tree('broad', x, z, 1 + r() * 0.5)
  }
  for (let i = 0; i < 3; i++) jukungGeo(w.pen(-446 + i * 5, LAKE.y - 0.15, -1254, 0.3), ['#d9483b', '#f0b52c', '#2b7fb8'][i], false)
  w.spots.push({ x: -396, z: -1240, r: 20, n: 14, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: -350, z: -1204, yaw: 2, col: '#6d4c41' })
}

// ================================================================== Taman Ayun
function tamanAyun(w: World) {
  const y = groundAt(-330, -790)
  const p = w.pen(-330, y, -790)
  // kolam keliling
  const water = new THREE.MeshStandardMaterial({ color: '#3b6b58', roughness: 0.06, metalness: 0.3, envMapIntensity: 1.5 })
  for (const [x, z, ww, d] of [[0, 46, 116, 13], [0, -50, 116, 11], [-53, -2, 11, 86], [53, -2, 11, 86]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, d), water)
    m.rotation.x = -Math.PI / 2
    m.position.set(-330 + x, y + 0.12, -790 + z)
    w.scene.add(m)
    p.box('stone', ww + 1.6, 0.3, 0.8, x, 0, z + d / 2, '#a59c8b')
    p.box('stone', ww + 1.6, 0.3, 0.8, x, 0, z - d / 2, '#a59c8b')
  }
  p.box('pave', 7, 0.7, 17, 0, 0, 46, '#e5dac6')
  p.col(7, 17, 0.7, 0, 46)
  p.stairs('stone', 7, 0.42, 0.75, 3, 0, -0.56, 56.7, '#d3cab9')
  p.push(0, 0, 57)
  candiBentar(p, 8, 5)
  p.pop()
  p.sign('PURA TAMAN AYUN', 6, 1.2, 12, 0.9, 57)
  p.box('pave', 6, 0.18, 34, 0, 0, 22, '#e5dac6')
  // halaman utama dengan deretan meru
  p.box('stone', 84, 0.8, 46, 0, -0.1, -18, '#c4bbaa')
  p.col(84, 46, 0.7, 0, -18)
  p.push(0, 0.7, 0)
  wall(p, -42, 5, -4, 5, 1.7)
  wall(p, 4, 5, 42, 5, 1.7)
  wall(p, -42, 5, -42, -41, 1.7)
  wall(p, 42, 5, 42, -41, 1.7)
  wall(p, -42, -41, 42, -41, 1.7)
  p.push(0, 0, 5)
  paduraksa(p, 10)
  p.pop()
  ;([[-32, 5, 1], [-20, 9, 1.15], [-7, 11, 1.25], [7, 11, 1.25], [20, 7, 1.15], [32, 3, 1]] as [number, number, number][]).forEach(([x, t, s]) => {
    p.push(x, 0, -30)
    meru(p, t, s)
    p.pop()
  })
  for (let i = 0; i < 7; i++) {
    p.push(-30 + i * 10, 0, -16)
    shrine(p, 1.25)
    p.pop()
  }
  for (const s of [-1, 1]) {
    p.push(s * 28, 0, -4)
    bale(p, 11, 6, { roof: 'ijuk' })
    p.pop()
    tedung(p, s * 4.4, 7.6, 1.3)
  }
  p.pop()
  for (const [x, z] of [[-36, 30], [36, 30], [-20, 22], [20, 22], [-36, 14], [36, 14]]) {
    const q = p.world(x, 0, z)
    w.tree(Math.abs(x) > 30 ? 'broad' : 'frangi', q.x, q.z, 1.05)
  }
  w.spots.push({ x: -330, z: -764, r: 13, n: 10, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: -318, z: -716, yaw: 1.6, col: '#c2185b' })
}

// ================================================================== Lempuyang
function lempuyang(w: World) {
  const p = w.pen(820, 92, -950)
  p.box('pave', 74, 0.3, 74, 0, -0.16, 0, '#cfc5b3')
  // pelataran atas
  p.box('stone', 52, 3.2, 40, 0, 0, -12, '#b5ac9b')
  p.box('paras', 53, 0.35, 41, 0, 2.95, -12, PARAS)
  p.col(53, 41, 3.3, 0, -12)
  p.stairs('stone', 13, 0.41, 0.75, 8, 0, 0, 14.6, '#d3cab9')
  for (const s of [-1, 1]) {
    // pegangan tangga naga
    p.limb('paras', [s * 7.4, 0.6, 15.5], [s * 7.4, 4, 8.4], 0.6, 0.6, '#d8d0bd', 9)
    p.sph('paras', 1, s * 7.4, 1.1, 16.2, '#d8d0bd', [0.9, 1, 1.4], 10)
    p.cone('gold', 0.5, 1.1, s * 7.4, 2, 15.8, GOLD, 7)
    p.push(s * 11, 0, 17)
    guardian(p, 1.4)
    p.pop()
  }
  p.push(0, 3.3, -26)
  candiBentar(p, 15, 6, 'stone', '#efe8d9')
  p.pop()
  p.push(0, 3.3, 0)
  wall(p, -26, -26, -10, -26, 1.2, 'stone')
  wall(p, 10, -26, 26, -26, 1.2, 'stone')
  for (const s of [-1, 1]) {
    p.push(s * 17, 0, -8, -s * Math.PI / 2)
    bale(p, 9, 7, { roof: 'ijuk' })
    p.pop()
    tedung(p, s * 9, -20, 1.5, s > 0 ? '#f6d34a' : '#fbfaf5')
  }
  p.pop()
  // tiga kori agung putih di selatan
  p.sign('PURA LEMPUYANG', 6, 1.2, 18, 0.8, 34)
  for (const s of [-1, 1]) {
    p.push(s * 26, 0, 24)
    meru(p, 3, 1.1)
    p.pop()
    p.push(s * 14, 0, 33)
    penjor(p, 9.5)
    p.pop()
  }
  for (const [x, z] of [[-32, 4], [32, 4], [-32, -26], [32, -26]]) w.tree('frangi', 820 + x, -950 + z, 1.1)
  w.spots.push({ x: 820, z: -926, r: 10, n: 8, kind: 'walk' }, { x: 820, z: -966, r: 5, n: 5, kind: 'stand', look: Math.PI })
  w.parked.push({ kind: 'scooter', x: 838, z: -896, yaw: 1.5, col: '#00838f' })
}

// ================================================================== Rumah sakit & lapangan
function hospital(w: World) {
  const p = w.pen(390, 6, -120, Math.PI)
  p.box('pave', 88, 0.24, 68, 0, -0.14, 0, '#cfcac0')
  for (let f = 0; f < 5; f++) {
    p.box('facade', 54, 3.6, 20, 0, 0.2 + f * 3.8, -14)
    p.box('plain', 55, 0.4, 21, 0, 3.8 + f * 3.8, -14, '#1c8f7a')
  }
  roof(p, 'tile', 58, 24, 7, 0, 19.4, -14)
  p.col(54, 20, 20, 0, -14)
  for (const s of [-1, 1]) {
    p.box('facade', 14, 7.4, 30, s * 32, 0.2, -6)
    roof(p, 'tile', 17, 33, 4.6, s * 32, 7.7, -6)
    p.col(14, 30, 8, s * 32, -6)
  }
  p.box('concrete', 16, 0.5, 11, 0, 4.4, 0, '#f4f1ea')
  for (const x of [-7, 7]) p.box('paras', 0.8, 4.4, 0.8, x, 0, 4.6, PARAS), p.col(0.8, 0.8, 4.4, x, 4.6)
  p.sign('RSUP PROF NGOERAH', 14, 2.4, 0, 5, 5.55)
  p.box('plain', 6, 6, 0.3, 0, 12, -3.8, '#ffffff')
  p.box('plain', 4.6, 1.5, 0.4, 0, 14.25, -3.7, '#d9322f')
  p.box('plain', 1.5, 4.6, 0.4, 0, 12.7, -3.7, '#d9322f')
  p.push(0, 0, 32)
  candiBentar(p, 6, 12)
  p.pop()
  w.parked.push({ kind: 'mpv', x: 374, z: -140, yaw: 0, col: '#ffffff' }, { kind: 'mpv', x: 406, z: -140, yaw: 0, col: '#ffffff' })
  for (const x of [-36, -22, 22, 36]) {
    const q = p.world(x, 0, 26)
    w.tree('frangi', q.x, q.z, 0.9)
  }
  w.spots.push({ x: 390, z: -146, r: 12, n: 7, kind: 'walk' })
}
export const FIELD = { x: 90, z: -160, y: 6.12, hx: 30, hz: 20 }
function field(w: World) {
  const { x, z, y, hx, hz } = FIELD
  const p = w.pen(x, 6, z)
  p.box('plain', 104, 0.14, 78, 0, -0.1, 0, '#b8653a')
  for (let i = 0; i < 10; i++) p.box('plain', (hx * 2 + 6) / 10, 0.06, hz * 2 + 6, -hx - 3 + ((i + 0.5) * (hx * 2 + 6)) / 10, 0.05, 0, i % 2 ? '#5b9438' : '#69a441')
  const L = '#f5f5ee'
  const ln = (w0: number, d: number, a: number, b: number) => p.box('plain', w0, 0.03, d, a, 0.11, b, L)
  ln(hx * 2, 0.14, 0, hz); ln(hx * 2, 0.14, 0, -hz); ln(0.14, hz * 2, hx, 0); ln(0.14, hz * 2, -hx, 0); ln(0.14, hz * 2, 0, 0)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU
    p.box('plain', 1.35, 0.03, 0.14, Math.cos(a) * 5.4, 0.11, Math.sin(a) * 5.4, L, { ry: -a + Math.PI / 2 })
  }
  for (const s of [-1, 1]) {
    ln(8, 0.14, s * (hx - 4), 9); ln(8, 0.14, s * (hx - 4), -9); ln(0.14, 18, s * (hx - 8), 0)
    for (const q of [-1, 1]) p.cyl('metal', 0.07, 0.07, 2.4, s * hx, 0, q * 3.6, '#ffffff', 6)
    p.box('metal', 0.14, 0.14, 7.3, s * hx, 2.35, 0, '#ffffff')
    for (let k = 0; k <= 12; k++) p.box('plain', 0.03, 2.4, 0.03, s * (hx + 1.6), 0, -3.6 + k * 0.6, '#dcdcd6')
    for (let k = 0; k <= 5; k++) p.box('plain', 0.03, 0.03, 7.2, s * (hx + 1.6), k * 0.48, 0, '#dcdcd6')
    // tribun
    for (let k = 0; k < 5; k++) {
      p.box('concrete', 60, 0.5 * (k + 1), 1.2, 0, 0, s * (29 + k * 1.2), '#d8d3c8')
      p.box('plain', 59, 0.12, 0.5, 0, 0.5 * (k + 1), s * (29 + k * 1.2), ['#d9322f', '#f4f1ea', '#1f6fb0', '#f0b52c', '#2c8c5a'][k])
      p.col(60, 1.2, 0.5 * (k + 1), 0, s * (29 + k * 1.2))
    }
    for (const q of [-1, 1]) {
      p.cyl('metal', 0.16, 0.28, 17, s * 44, 0, q * 32, '#a9b0b7', 8)
      p.box('metal', 4, 2.2, 0.3, s * 44, 16.6, q * 32, '#7d858d')
      p.box('glow', 3.6, 1.8, 0.1, s * 44, 16.8, q * 31.8, '#fff6dc')
    }
  }
  p.sign('LAPANGAN PUPUTAN', 8, 1.6, 0, 0.2, 37, 0)
  void y
  w.spots.push({ x, z, r: 14, n: 9, kind: 'walk' })
}

// ================================================================== gunung di cakrawala
function mountains(w: World) {
  const defs: [number, number, number, number, number][] = [
    [760, -3150, 1500, 1060, 1], [-250, -3000, 1200, 560, 0], [-1100, -3000, 1300, 640, 0], [-1900, -2700, 1200, 470, 0], [1900, -2900, 1200, 430, 0], [200, -3500, 1300, 720, 0],
  ]
  for (const [x, z, R, h, agung] of defs) {
    const seg = 64, rows = 20
    const P: number[] = [], C: number[] = [], I: number[] = []
    const c = new THREE.Color()
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU, t = j / rows
        const prof = agung ? Math.pow(1 - t, 1.55) : Math.pow(1 - t, 1.25)
        const ridge = (Math.abs(noise(a * 5.1 + 3, t * 3)) - 0.4) * 0.16 + noise(a * 2.2, t * 2 + 8) * 0.1
        const rr = R * (0.03 + prof * (1 + ridge * (1 - t * 0.6)))
        P.push(x + Math.cos(a) * rr, -20 + h * t * (1 - (agung && t > 0.96 ? 0.02 * Math.sin(a * 3) : 0)), z + Math.sin(a) * rr)
        c.set('#5d7f63').lerp(new THREE.Color(agung ? '#8d8078' : '#6f8a78'), smooth(0.35, 0.8, t + noise(a * 6, t * 5) * 0.1)).multiplyScalar(0.92 + ridge * 1.2)
        C.push(c.r, c.g, c.b)
        if (i < seg && j < rows) {
          const q = j * (seg + 1) + i
          I.push(q, q + seg + 1, q + 1, q + 1, q + seg + 1, q + seg + 2)
        }
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
    g.setIndex(I)
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, mountainMat())
    m.frustumCulled = false
    m.renderOrder = -5
    w.scene.add(m)
  }
}
let mm: THREE.MeshStandardMaterial | null = null
export const haze = { value: new THREE.Color('#cfe2ee') }
function mountainMat() {
  if (mm) return mm
  mm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false })
  // kabut khusus: puncak tetap terlihat, kaki gunung memudar ke warna langit
  mm.onBeforeCompile = (s) => {
    s.uniforms.uHaze = haze
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHy = position.y;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHy;\nuniform vec3 uHaze;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uHaze, 0.42 + 0.5 * (1.0 - smoothstep(60.0, 520.0, vHy)));\n#include <opaque_fragment>')
  }
  return mm
}

// ================================================================== perahu berlayar
function boats(w: World) {
  const defs: [number, number, number, number, number, string, boolean][] = [
    [-560, 60, 70, 150, 0.03, '#d9483b', true], [-620, 90, 60, 90, -0.026, '#f0b52c', true], [-560, 540, 90, 70, 0.028, '#2f9e73', true],
    [900, -60, 70, 110, 0.03, '#8e5bb5', true], [860, 60, 60, 90, -0.03, '#2b7fb8', true], [250, 560, 60, 70, 0.045, '#f4f1ea', false], [800, 880, 60, 120, 0.05, '#e6483b', false],
  ]
  for (const [cx, cz, rx, rz, sp, col, sail] of defs) {
    const b2 = new (w.batch.constructor as new () => typeof w.batch)()
    const p = w.pen(0, 0, 0)
    p.b = b2
    if (sail) jukungGeo(p, col)
    else {
      // perahu cepat
      p.frustum('plain', 2, 8, 2.6, 9, 1.1, 0, -0.3, 0, col)
      p.box('plain', 2.7, 0.2, 9.1, 0, 0.75, 0, '#1f5f86')
      p.box('glass', 1.9, 1, 3, 0, 0.9, -0.4, '#27414e')
      p.box('plain', 2.2, 0.14, 4.4, 0, 1.95, -0.6, '#ffffff')
      p.box('plain', 0.5, 1, 0.5, 0, 0.2, -4.7, '#1d2126')
    }
    const g = new THREE.Group()
    b2.build(g as unknown as THREE.Scene)
    g.traverse((o) => { o.frustumCulled = true; o.castShadow = false })
    w.scene.add(g)
    w.tick.push((t, _d, _n, px, pz) => {
      const a = t * sp + cx
      const x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz
      g.visible = Math.hypot(px - x, pz - z) < 620
      g.position.set(x, 0.05 + Math.sin(t * 1.3 + cx) * 0.18, z)
      g.rotation.set(Math.sin(t * 1.1 + cz) * 0.05 - (sail ? 0 : 0.06), Math.atan2(-Math.sin(a) * rx * sp, Math.cos(a) * rz * sp), Math.sin(t * 0.9 + cx) * 0.07, 'YXZ')
    })
  }
}

// ================================================================== monyet & peselancar
function monkey(p: Pen, s: number, baby = false) {
  p.push(0, 0, 0, 0, s)
  const F = '#a48b62', B = '#d2bb8d', K = '#d9a98c'
  p.sph('plain', 0.2, 0, 0.24, -0.04, F, [1, 1.2, 0.95], 8)
  p.sph('plain', 0.15, 0, 0.26, 0.08, B, [0.95, 1.15, 0.7], 7)
  p.sph('plain', 0.145, 0, 0.56, 0.03, F, [1, 0.98, 1], 9)
  p.sph('plain', 0.1, 0, 0.545, 0.11, K, [0.95, 0.9, 0.75], 8)
  p.cone('plain', 0.07, 0.12, 0, 0.67, 0.02, '#6b5638', 6)
  for (const q of [-1, 1]) {
    p.sph('plain', 0.045, q * 0.145, 0.57, 0.02, K, [0.5, 1, 1], 6)
    p.sph('plain', 0.016, q * 0.04, 0.575, 0.185, '#1a1512', [1, 1, 1], 5)
    p.limb('plain', [q * 0.15, 0.4, 0.03], [q * 0.13, 0.17, 0.2], 0.05, 0.035, F, 6)
    p.limb('plain', [q * 0.12, 0.14, 0], [q * 0.17, 0.2, 0.22], 0.075, 0.05, F, 6)
    p.limb('plain', [q * 0.17, 0.2, 0.22], [q * 0.13, 0.03, 0.26], 0.045, 0.035, F, 6)
  }
  p.limb('plain', [0, 0.1, -0.2], [0.12, 0.05, -0.5], 0.03, 0.022, F, 5)
  p.limb('plain', [0.12, 0.05, -0.5], [0.05, 0.22, -0.66], 0.022, 0.014, F, 5)
  if (baby) p.sph('plain', 0.055, 0, 0.27, 0.23, '#e8c23a', [2, 0.7, 0.7], 6)
  p.pop()
}
function critters(w: World) {
  const r = rng(77)
  // Uluwatu: di atas tembok, tangga, dan halaman
  for (const [x, y, z, a] of [[-916, 47.86, 1087, 1.6], [-916, 47.86, 1084.6, 1.2], [-916, 47.86, 1056, 1.8], [-908, 0, 1062, 0.6], [-900, 0, 1056, 2.4], [-898, 0, 1072, 4], [-930, 0, 1078, 1], [-932, 0, 1061, 2], [-890, 0, 1070, 5]] as [number, number, number, number][])
    monkey(w.pen(x, y || groundAt(x, z), z, a), 1.35 + r() * 0.35, r() < 0.5)
  // Hutan Monyet Suci Ubud
  for (let i = 0; i < 18; i++) {
    const x = -112 + r() * 56, z = -688 + r() * 40
    monkey(w.pen(x, groundAt(x, z), z, r() * TAU), 1.3 + r() * 0.5, r() < 0.5)
  }
  const s = w.pen(-84, groundAt(-84, -694), -694, Math.PI)
  for (const q of [-1, 1]) {
    s.push(q * 3.4, 0, 0)
    s.box('stone', 1.3, 1.5, 1.3, 0, -0.2, 0)
    s.box('paras', 1.5, 0.2, 1.5, 0, 1.3, 0, PARAS)
    s.push(0, 1.5, 0)
    monkey(s, 1.7)
    s.pop()
    s.col(1.3, 1.3, 2.6)
    s.pop()
  }
  // peselancar di Kuta
  for (let i = 0; i < 6; i++) {
    const b2 = new (w.batch.constructor as new () => typeof w.batch)()
    const p = w.pen(0, 0, 0)
    p.b = b2
    const sk = ['#b9835a', '#e8b893', '#a8744c'][i % 3], sh = ['#e2483d', '#1f7a8c', '#eab52f', '#27303c'][i % 4]
    p.sph('plain', 1, 0, 0.05, 0, i % 2 ? '#fafafa' : '#ffd23f', [0.3, 0.07, 1.25], 10)
    for (const q of [-1, 1]) {
      p.limb('plain', [0, 0.72, 0], [0, 0.42, q * 0.3], 0.1, 0.075, sh, 7)
      p.limb('plain', [0, 0.42, q * 0.3], [0, 0.1, q * 0.36], 0.07, 0.05, sk, 7)
      p.limb('plain', [0.08, 1.2, q * 0.12], [0.2, 1.24, q * 0.62], 0.055, 0.04, sk, 6)
    }
    p.limb('plain', [0, 0.72, 0], [0.12, 1.22, 0], 0.14, 0.17, sk, 8)
    p.sph('plain', 0.125, 0.2, 1.5, 0, sk, [1, 1.12, 1], 9)
    p.sph('plain', 0.135, 0.18, 1.55, 0, '#2a1c14', [1, 0.95, 1.03], 8)
    // buih di ekor papan
    for (let k = 0; k < 5; k++) p.sph('plain', 0.22 + k * 0.05, (k % 2 ? 1 : -1) * 0.12, 0, -1.2 - k * 0.42, '#f4fbfd', [1.2, 0.35, 1], 6)
    const g = new THREE.Group()
    b2.build(g as unknown as THREE.Scene)
    w.scene.add(g)
    const z0 = -90 + i * 36
    w.tick.push((t, _d, _n, px, pz) => {
      const u = ((t + i * 4.7) % 21) / 21, ride = u < 0.62
      const x = ride ? lerp(-492, -437, u / 0.62) : lerp(-437, -492, (u - 0.62) / 0.38)
      const z = z0 + (ride ? u * 22 : (1 - u) * 36) + Math.sin(t * 0.5 + i) * 2
      g.visible = Math.hypot(px - x, pz - z) < 330
      g.position.set(x, 0.1 + Math.sin(t * 1.7 + i) * 0.1 + (ride ? 0.2 : 0), z)
      g.rotation.set(ride ? 0.1 : 0, ride ? 1.15 + Math.sin(t * 1.4 + i) * 0.35 : -1.6, ride ? Math.sin(t * 1.4 + i) * -0.25 : 0, 'YXZ')
    })
  }
}

// ================================================================== Warung MieKopiEs (Pintu Keluar Tol Nusa Dua)
function warungMieKopiEs(w: World) {
  const p = w.pen(472, 4.5, 838, Math.PI / 2) // menghadap Timur (+Z lokal) ke Bypass Nusa Dua keluar tol
  // Pelataran parkir & lantai keramik hangat
  p.box('concrete', 30, 2.6, 25, 0, -2.55, 2.2, '#cfc8ba')
  p.box('pave', 21, 0.22, 16, 0, 0, -0.5, '#e8dcc6')
  p.box('stone', 21.4, 0.3, 16.4, 0, -0.25, -0.5, '#b6ac99')
  p.col(21, 16, 0.22, 0, -0.5, -3)

  // Struktur utama warung & tiang kayu jati
  p.box('plaster', 19, 4.2, 6.2, 0, 0.2, -5.2, '#f7ebd5')
  p.box('brick', 19.2, 0.95, 6.4, 0, 0.2, -5.2)
  p.col(19, 6.2, 4.4, 0, -5.2)
  for (const x of [-9, -3, 3, 9]) {
    p.box('paras', 0.44, 0.36, 0.44, x, 0.2, 4.2, PARAS)
    p.box('wood', 0.22, 3.8, 0.22, x, 0.5, 4.2, '#8b572e')
    p.col(0.4, 0.4, 4, x, 4.2)
  }
  // Atap genteng Bali lebar menaungi area makan & sembako
  roof(p, 'tile', 22.5, 14.5, 3.8, 0, 4.4, -0.6)
  // Papan nama WARUNG MIEKOPIES & spanduk menu jelas terbaca
  p.sign('WARUNG MIEKOPIES', 11.4, 2.1, 0, 5.4, 6.85)
  p.sign('MIE • KOPI • ES • SEMBAKO • GAS', 9.6, 1.05, 0, 3.3, 4.38)
  // Lampu gantung hangat
  for (const x of [-6.5, -2.2, 2.2, 6.5]) p.box('glow', 0.32, 0.32, 0.32, x, 3.9, 1.6, '#ffda88')

  // -------- SEKSI 1 (Kiri): WARUNG SEMBAKO, RAK GALON & GAS LPG --------
  // Rak stok sembako terbuka di dinding kiri-belakang
  p.box('wood', 7.4, 3.2, 0.12, -5.2, 0.25, -2.2, '#7e4f2b')
  for (let sy = 0; sy < 3; sy++) {
    p.box('wood', 7.2, 0.08, 0.95, -5.2, 0.9 + sy * 0.85, -1.7, '#b57e4a')
    for (let k = 0; k < 12; k++) {
      const cols = ['#e53935', '#fdd835', '#43a047', '#1e88e5', '#fb8c00', '#f5f5f5']
      p.box('plain', 0.42, 0.48, 0.38, -8.3 + k * 0.56, 0.98 + sy * 0.85, -1.6, cols[(k + sy * 2) % cols.length])
    }
  }
  // Etalase kaca depan sembako & toples kerupuk
  p.box('wood', 4.6, 0.85, 1.2, -5.4, 0.22, 0.4, '#9a6337')
  p.box('glass', 4.4, 1.05, 1.05, -5.4, 1.08, 0.4, '#88b6c7')
  for (let k = 0; k < 5; k++) {
    p.box('plain', 0.65, 0.34, 0.55, -7.1 + k * 0.85, 1.2, 0.4, ['#ef5350', '#ffca28', '#66bb6a', '#42a5f5', '#ffa726'][k])
    p.cyl('glass', 0.22, 0.22, 0.42, -6.9 + k * 0.78, 2.18, 0.35, '#d4eef7', 8)
    p.cyl('plain', 0.24, 0.24, 0.08, -6.9 + k * 0.78, 2.58, 0.35, k % 2 ? '#e53935' : '#fdd835', 8)
  }
  // Tumpukan karung beras & kardus mie di palet kayu
  p.box('wood', 2.6, 0.14, 1.8, -8.2, 0.22, 1.2, '#b07b47')
  for (let k = 0; k < 3; k++) {
    p.sph('plain', 0.42, -8.6 + (k % 2) * 0.75, 0.55 + Math.floor(k / 2) * 0.35, 1.1, '#f0e7cf', [1.3, 0.65, 1.7], 7)
  }
  p.box('plain', 0.85, 0.55, 0.65, -7.5, 0.36, 1.5, '#d9a45b')
  p.box('plain', 0.8, 0.52, 0.62, -7.5, 0.92, 1.5, '#e85d4a')

  // Rentengan sachet kopi & minuman bergantung di tiang depan kiri
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < 5; k++) {
      p.box('plain', 0.16, 0.22, 0.04, -7.2 + r * 0.55, 2.35 + k * 0.24, 4.05, ['#c62828', '#2e7d32', '#f9a825', '#1565c0', '#6a1b9a', '#ef6c00'][r])
    }
  }

  // RAK TERBUKA GALON AIR MINERAL (biru bening 19L) & DISPENSER
  for (const px of [-10.55, -8.05]) for (const pz of [2.65, 3.75]) p.box('metal', 0.07, 2.2, 0.07, px, 0.22, pz, '#3a4149')
  for (const sy of [0.3, 1.32, 2.35]) p.box('metal', 2.6, 0.05, 1.15, -9.3, sy, 3.2, '#4f5963')
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const gx = -10.1 + col * 0.8, gy = 0.36 + row * 1.02, gz = 3.2
      p.cyl('glass', 0.26, 0.26, 0.72, gx, gy, gz, '#2998e0', 10)
      p.cyl('plain', 0.08, 0.1, 0.14, gx, gy + 0.72, gz, '#ffffff', 8)
    }
  }
  // Dispenser dengan galon di atasnya
  p.box('plain', 0.55, 1.15, 0.55, -7.3, 0.22, 3.2, '#f5f6f8')
  p.cyl('glass', 0.24, 0.24, 0.62, -7.3, 1.37, 3.2, '#2998e0', 10)
  p.col(3.6, 1.6, 2.4, -8.8, 3.2)

  // RAK TERBUKA TABUNG GAS LPG (Gas Melon 3kg hijau terang & 12kg biru)
  for (const px of [-5.45, -2.15]) for (const pz of [2.85, 3.95]) p.box('metal', 0.07, 2.2, 0.07, px, 0.22, pz, '#454e59')
  for (const sy of [0.28, 1.3, 2.35]) p.box('metal', 3.4, 0.05, 1.15, -3.8, sy, 3.4, '#5a6570')
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const gx = -5.0 + col * 0.8, gy = 0.34 + row * 1.02, gz = 3.4
      const melon = row === 0 || col < 2
      p.cyl('plain', 0.25, 0.25, 0.54, gx, gy, gz, melon ? '#27c45e' : '#1e76d6', 10)
      p.sph('plain', 0.25, gx, gy + 0.54, gz, melon ? '#27c45e' : '#1e76d6', [1, 0.5, 1], 8)
      p.cyl('metal', 0.1, 0.12, 0.12, gx, gy + 0.66, gz, melon ? '#e53935' : '#f5f5f5', 8)
    }
  }
  p.col(3.6, 1.4, 2.4, -3.8, 3.4)

  // -------- SEKSI 2 (Kanan): GEROBAK MIE, MEJA KOPI & ES --------
  // Gerobak Mie Ayam / Mie Goreng dengan kaca depan & panci kuah panas
  p.box('wood', 3.4, 1.0, 1.35, 3.6, 0.22, 0.2, '#a86734')
  p.box('glass', 3.2, 1.05, 1.2, 3.6, 1.22, 0.2, '#99cadb')
  p.box('wood', 3.5, 0.14, 1.45, 3.6, 2.28, 0.2, '#c9894c')
  // Panci dandang kuah & api kompor biru
  p.cyl('metal', 0.36, 0.34, 0.55, 4.4, 1.24, 0.2, '#d5dce2', 12)
  p.box('glow', 0.32, 0.08, 0.32, 4.4, 1.18, 0.2, '#35c7ff')
  // Mangkuk & botol kecap/saus di etalase mie
  for (let k = 0; k < 4; k++) p.cyl('plain', 0.16, 0.09, 0.12, 2.4 + k * 0.42, 1.25, 0.25, '#f8fafc', 8)
  for (let k = 0; k < 3; k++) p.cyl('glass', 0.07, 0.07, 0.32, 2.5 + k * 0.25, 2.42, 0.2, ['#4e2414', '#e53935', '#f57f17'][k], 6)

  // Meja Bar Kopi & Es + Cooler Box Es + Botol Sirup Warna-warni
  p.box('wood', 3.6, 1.05, 1.35, 7.6, 0.22, 0.2, '#7d4d27')
  p.box('wood', 3.8, 0.12, 1.5, 7.6, 1.27, 0.2, '#d19d63')
  // Cooler box es merah & biru
  p.box('plain', 1.15, 0.72, 0.75, 8.6, 0.22, 1.7, '#d9322f')
  p.box('plain', 1.2, 0.16, 0.8, 8.6, 0.94, 1.7, '#f8fafc')
  // Dispenser es / toples kaca & termos kopi & botol sirup
  p.cyl('glass', 0.22, 0.22, 0.52, 6.6, 1.4, 0.2, '#6bd8f0', 10)
  p.cyl('metal', 0.15, 0.15, 0.48, 7.2, 1.4, 0.2, '#cfd6de', 10)
  for (let k = 0; k < 4; k++) p.cyl('glass', 0.06, 0.06, 0.34, 7.8 + k * 0.24, 1.4, 0.2, ['#e53935', '#43a047', '#fb8c00', '#6d4c41'][k], 7)
  p.col(7.8, 1.6, 2.4, 5.6, 0.2)

  // -------- SEKSI 3 (Teras Tengah/Kanan): MEJA & KURSI MAKAN + MIE, KOPI & ES --------
  for (let i = 0; i < 3; i++) {
    const tx = 1.6 + i * 3.3, tz = 3.2
    p.box('wood', 1.75, 0.1, 1.05, tx, 0.92, tz, '#b67d46')
    for (const sx of [-0.7, 0.7]) p.box('wood', 0.1, 0.72, 0.8, tx + sx, 0.2, tz, '#7a4d28')
    // Bangku panjang kiri-kanan meja
    for (const sz of [-0.85, 0.85]) {
      p.box('wood', 1.55, 0.09, 0.36, tx, 0.62, tz + sz, '#9c6638')
      for (const sx of [-0.6, 0.6]) p.box('wood', 0.08, 0.42, 0.3, tx + sx, 0.2, tz + sz, '#6e4524')
    }
    // Mangkok mie hangat + gelas kopi + gelas es di atas meja
    p.cyl('plain', 0.22, 0.12, 0.14, tx - 0.38, 1.02, tz - 0.12, '#f8fafc', 10)
    p.sph('plain', 0.16, tx - 0.38, 1.15, tz - 0.12, '#f4c542', [1, 0.4, 1], 7)
    p.cyl('plain', 0.09, 0.08, 0.15, tx + 0.18, 1.02, tz + 0.15, '#4e2f20', 8)
    p.cyl('glass', 0.08, 0.07, 0.24, tx + 0.48, 1.02, tz - 0.1, '#ef6c6c', 8)
    p.cyl('plain', 0.015, 0.015, 0.32, tx + 0.49, 1.14, tz - 0.1, '#ffffff', 5)
    p.col(1.75, 2.0, 1.0, tx, tz)
  }

  // Pohon kamboja & penjor penyambut di luar warung
  for (const [lx, lz] of [[-11.5, 6.2], [11.5, 6.2]]) {
    const q = p.world(lx, 0, lz)
    w.tree('frangi', q.x, q.z, 0.85)
  }
  p.push(11.8, 0, 8.2)
  penjor(p, 8.5)
  p.pop()

  w.eatZones.push({ x: 472, z: 838, r: 12.5, seatX: 477, seatZ: 840, seatYaw: -Math.PI / 2, name: 'Warung MieKopiEs' })
  w.spots.push({ x: 484, z: 840, r: 3.5, n: 5, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: 482, z: 848, yaw: 0.4, col: '#2e7d32' })
}

// ================================================================== Pantai Melasti (Tebing Kapur Kembar & Beach Club)
function melasti(w: World) {
  const g = groundAt
  const p = w.pen(-160, g(-160, 1244), 1244, 0)
  // Tebing kapur raksasa terbelah mengapit jalan berliku menuju pantai
  const r = rng(18)
  for (const s of [-1, 1]) {
    for (let i = 1; i < 6; i++) {
      const z = -98 + i * 16
      const h = 15 + (5 - i) * 2.4 + r() * 4
      const x = s * (42 + r() * 3)
      p.frustum('lime', 16, 17, 13, 15, h, x, -2, z, '#f5efe0')
      for (let k = 0; k < 4; k++) p.sph('plain', 0.9 + r() * 0.7, x + (r() - 0.5) * 11, h - 2 + r() * 0.5, z + (r() - 0.5) * 12, '#5a8c38', [1.4, 0.6, 1.4], 6)
      p.col(15, 16, h, x, z)
    }
  }
  // Candi Bentar megah di mulut pantai
  p.push(0, 0, -14)
  candiBentar(p, 9.5, 11)
  for (const s of [-1, 1]) {
    p.push(s * 9.5, 0, 3)
    guardian(p, 1.3)
    p.pop()
    p.push(s * 12.5, 0, 2.5)
    penjor(p, 9.5)
    p.pop()
  }
  p.pop()
  p.sign('PANTAI MELASTI', 8.5, 1.7, 0, 1.4, -10.5)

  // Dek klub pantai & kolam renang menghadap Samudra Hindia
  const deckY = 0.6
  p.box('wood', 32, 0.6, 14, 24, 0, 2, '#b98552')
  p.col(32, 14, 0.7, 24, 2)
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), new THREE.MeshStandardMaterial({ color: '#2ac6d9', roughness: 0.05, metalness: 0.25, envMapIntensity: 1.5 }))
  pool.rotation.x = -Math.PI / 2
  pool.position.set(-160 + 24, g(-160, 1244) + 0.66, 1244 + 4)
  w.scene.add(pool)
  p.push(14, deckY, -1.5)
  bale(p, 9, 6, { roof: 'alang', base: 0.2 })
  p.pop()
  p.push(34, deckY, -1.5)
  bale(p, 9, 6, { roof: 'alang', base: 0.2 })
  p.pop()

  // Payung pantai & kursi berjemur sepanjang pasir
  const cs = [['#e2483d', '#fff7ea'], ['#2b8fb8', '#fff7ea'], ['#eab52f', '#fff7ea'], ['#2f9e73', '#fff7ea']]
  for (let i = 0; i < 16; i++) {
    const x = -235 + i * 10.5, z = 1255 + r() * 6
    if (Math.abs(x + 160) < 12) continue
    parasol(w.pen(x, g(x, z), z, r() * 0.3), 0, 0, cs[i % 4][0], cs[i % 4][1])
  }
  beachBar(w.pen(-196, g(-196, 1244), 1244, 0), 'KOPI LUWAK')
  surfboards(w.pen(-184, g(-184, 1246), 1246, 0), 6)
  for (let i = 0; i < 16; i++) w.tree('palm', -236 + i * 11, 1236 + r() * 4, 0.85 + r() * 0.3)
  w.spots.push({ x: -160, z: 1252, r: 22, n: 14, kind: 'walk' })
  w.parked.push({ kind: 'vw', x: -148, z: 1228, yaw: 1.57, col: '#ef5350' }, { kind: 'scooter', x: -170, z: 1228, yaw: 1.4, col: '#1e88e5' })
}

// ================================================================== Pantai Dreamland (Pecatu)
function dreamland(w: World) {
  const g = groundAt, r = rng(19)
  const p = w.pen(-680, g(-680, 796), 796, -Math.PI / 2)
  candiBentar(p, 6.2, 4.6)
  p.sign('PANTAI DREAMLAND', 6.5, 1.3, 10, 1.4, 0.5)
  beachBar(w.pen(-676, g(-676, 816), 816, -Math.PI / 2), 'SURF RENTAL KUTA')
  surfboards(w.pen(-684, g(-684, 806), 806, -Math.PI / 2), 7)
  for (let i = 0; i < 12; i++) {
    const x = -700 + r() * 8, z = 772 + i * 5.2
    parasol(w.pen(x, g(x, z), z, -Math.PI / 2), 0, 0, i % 2 ? '#1e88e5' : '#f4a226', '#fffaf0')
  }
  for (let i = 0; i < 14; i++) w.tree('palm', -680 - r() * 6, 770 + i * 5, 0.85 + r() * 0.3)
  w.spots.push({ x: -694, z: 798, r: 18, n: 12, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: -662, z: 818, yaw: 0.7, col: '#fbc02d' })
}

// ================================================================== Pantai Padang Padang
function padangPadang(w: World) {
  const g = groundAt, r = rng(21)
  const y = g(-832, 915)
  const p = w.pen(-832, y, 915, -Math.PI / 2 + 0.3)
  candiBentar(p, 6.5, 4.4)
  p.sign('PANTAI PADANG PADANG', 7.2, 1.3, 10, 1.4, 0.5)
  // Celah batu kapur & jembatan lengkung di sisi pantai (di barat jalan)
  for (const s of [-1, 1]) {
    p.frustum('lime', 7, 10, 5.5, 8.5, 11, s * 6.5, -2, 11, '#ebe3d0')
    p.col(6.5, 9.5, 10, s * 6.5, 11)
  }
  p.box('stone', 9, 1.4, 4, 0, 6.5, 11, '#d8ceb9')
  p.stairs('stone', 4, 0.45, 0.8, 12, 0, -5.4, 15, '#cfc5b2')
  // Dek pantai bawah & warung
  beachBar(w.pen(-844, g(-844, 902), 902, -Math.PI / 2), 'WARUNG BU KOMANG')
  surfboards(w.pen(-848, g(-848, 910), 910, -Math.PI / 2), 6)
  for (let i = 0; i < 8; i++) {
    const x = -858 + r() * 6, z = 890 + i * 5.2
    parasol(w.pen(x, g(x, z), z, -Math.PI / 2), 0, 0, i % 2 ? '#e53935' : '#26a69a', '#fffaf0')
  }
  for (let i = 0; i < 10; i++) w.tree('palm', -840 + r() * 6, 892 + i * 5, 0.85)
  w.spots.push({ x: -852, z: 912, r: 16, n: 12, kind: 'walk' })
  w.parked.push({ kind: 'scooter', x: -818, z: 934, yaw: 1.2, col: '#2e7d32' })
}

// ================================================================== Tanjung Benoa Watersport
function tanjungBenoa(w: World) {
  const g = groundAt, r = rng(22)
  const p = w.pen(618, g(618, 590), 590, Math.PI / 2)
  candiBentar(p, 6.2, 4.4)
  p.sign('TANJUNG BENOA WATERSPORT', 8.5, 1.4, 0, 4.4, 12)
  // Gazebo pusat watersport
  p.push(0, 0, 10)
  bale(p, 11, 7, { roof: 'alang', base: 0.4 })
  p.pop()
  // Dermaga kayu menjorok ke Teluk Benoa
  for (let i = 0; i < 10; i++) {
    const px = 626 + i * 3.2, pz = 594
    const jp = w.pen(px, 1.5, pz)
    jp.box('wood', 3.3, 0.35, 3.6, 0, -0.35, 0, '#b58352')
    jp.cyl('wood', 0.16, 0.18, 4, 0, -4.3, 1.5, '#7a5230', 6)
    jp.cyl('wood', 0.16, 0.18, 4, 0, -4.3, -1.5, '#7a5230', 6)
    jp.col(3.3, 3.6, 0, 0, 0)
  }
  // Banana boat prop di pantai
  const bb = w.pen(632, g(632, 578), 578, 0.6)
  bb.cyl('plain', 0.38, 0.38, 5.2, 0, 0.4, 0, '#ffd426', 10, { rx: Math.PI / 2 })
  bb.sph('plain', 0.38, 0, 0.4, 2.6, '#e53935', [1, 1, 1.3], 8)
  for (let i = 0; i < 12; i++) {
    const z = 562 + i * 6.4, x = 624 + r() * 4
    parasol(w.pen(x, g(x, z), z, Math.PI / 2), 0, 0, i % 2 ? '#0288d1' : '#f4511e', '#fffaf0')
  }
  for (let i = 0; i < 14; i++) w.tree('palm', 610 + r() * 14, 558 + i * 6, 0.85 + r() * 0.3)
  w.spots.push({ x: 622, z: 590, r: 18, n: 14, kind: 'walk' })
  w.parked.push({ kind: 'mpv', x: 602, z: 576, yaw: 0.2, col: '#e9e4d8' }, { kind: 'scooter', x: 600, z: 604, yaw: 1.5, col: '#0288d1' })
}

// ================================================================== Puja Mandala Nusa Dua (5 Tempat Ibadah Berdampingan)
function pujaMandala(w: World) {
  const y = groundAt(230, 1005)
  const p = w.pen(230, y, 1005, Math.PI) // menghadap Utara (-Z dunia -> +Z lokal) ke Jl. Dharmawangsa
  // Pelataran bertingkat
  p.box('pave', 94, 0.4, 52, 0, -0.2, 0, '#e6ddcc')
  p.box('stone', 94.6, 3.6, 52.6, 0, -3.8, 0, '#c6bdb0')
  p.col(94, 52, 0.2, 0, 0, -4)
  p.stairs('stone', 14, 0.35, 0.7, 5, 0, -1.6, 26, '#d8d0c0')
  p.sign('PUJA MANDALA NUSA DUA', 12, 2.1, 0, 1.3, 25.4)
  for (const s of [-1, 1]) {
    p.push(s * 9.5, 0.2, 24)
    guardian(p, 1.2)
    p.pop()
  }

  // 1. Masjid Agung (paling kiri x = -34)
  p.push(-34, 0.2, -6)
  p.box('plaster', 13, 6.2, 13, 0, 0, 0, '#f5f4ef')
  p.box('plain', 13.4, 0.7, 13.4, 0, 6.2, 0, '#1e8449')
  p.sph('plain', 5.2, 0, 7.2, 0, '#229954', [1, 0.9, 1], 14)
  p.cyl('gold', 0.14, 0.2, 1.8, 0, 11.4, 0, GOLD, 8)
  p.cyl('plaster', 1.1, 1.35, 13, 7.2, 0, 5, '#f5f4ef', 10)
  p.cone('plain', 1.5, 2.6, 7.2, 13, 5, '#229954', 10)
  p.col(13, 13, 10)
  p.pop()

  // 2. Gereja Katolik (x = -17)
  p.push(-17, 0.2, -6)
  p.box('plaster', 11.5, 6.6, 14, 0, 0, 0, '#f6efe2')
  p.frustum('tile', 13.2, 15.6, 1.2, 14, 4.2, 0, 6.6, 0)
  p.box('glass', 2.4, 4.4, 0.2, 0, 1.4, 7.02, '#4a7a96')
  p.box('plaster', 2.6, 11, 2.6, 4.8, 0, 5.8, '#f6efe2')
  p.cone('tile', 2, 4, 4.8, 11, 5.8, '#b54c2c', 4, { ry: Math.PI / 4 })
  p.box('gold', 0.22, 1.8, 0.22, 0, 11, 6.2, GOLD)
  p.box('gold', 1.1, 0.22, 0.22, 0, 12.1, 6.2, GOLD)
  p.col(12, 14, 10)
  p.pop()

  // 3. Vihara Buddha (x = 0)
  p.push(0, 0.2, -6)
  p.box('brick', 12, 4.5, 12, 0, 0, 0, '#b82924')
  p.frustum('tile', 14.5, 14.5, 8.6, 8.6, 2.8, 0, 4.5, 0, '#e5a922')
  p.box('brick', 8, 3.2, 8, 0, 7.3, 0, '#b82924')
  p.frustum('tile', 10.6, 10.6, 1.4, 1.4, 3.4, 0, 10.5, 0, '#e5a922')
  p.cone('gold', 0.7, 2.4, 0, 13.8, 0, GOLD, 8)
  p.col(12, 12, 12)
  p.pop()

  // 4. Gereja Protestan (x = +17)
  p.push(17, 0.2, -6)
  p.box('plaster', 11, 6.2, 13, 0, 0, 0, '#ebe6d8')
  p.frustum('tile', 12.6, 14.4, 1.2, 13, 3.6, 0, 6.2, 0)
  p.box('plaster', 2.4, 9.5, 2.4, 0, 0, 6.4, '#ebe6d8')
  p.cone('plain', 1.8, 3.6, 0, 9.5, 6.4, '#4e5f6e', 4, { ry: Math.PI / 4 })
  p.box('gold', 0.2, 1.4, 0.2, 0, 13.1, 6.4, GOLD)
  p.box('gold', 0.9, 0.2, 0.2, 0, 13.9, 6.4, GOLD)
  p.col(11, 13, 10)
  p.pop()

  // 5. Pura Jagatnatha (paling kanan x = +34)
  p.push(34, 0.2, -2)
  candiBentar(p, 6.6, 3.6)
  p.pop()
  p.push(34, 0.2, -12)
  meru(p, 3, 1.05)
  p.pop()

  for (const x of [-42, -25, -8, 8, 25, 42]) {
    const q = p.world(x, 0, 14)
    w.tree('frangi', q.x, q.z, 0.9)
  }
  w.spots.push({ x: 230, z: 992, r: 16, n: 12, kind: 'walk' })
  w.parked.push({ kind: 'mpv', x: 248, z: 968, yaw: 1.57, col: '#eceff1' }, { kind: 'scooter', x: 214, z: 968, yaw: 1.5, col: '#f4511e' })
}

// ================================================================== Pasar Ikan Kedonganan
function kedonganan(w: World) {
  const g = groundAt, r = rng(23)
  const p = w.pen(-242, g(-242, 432), 432, -Math.PI / 2)
  p.sign('PASAR IKAN KEDONGANAN', 8.5, 1.5, 0, 3.8, 9)
  // Dua los pasar ikan tradisional
  for (const s of [-1, 1]) {
    p.push(s * 9.5, 0, 0)
    bale(p, 13, 8, { roof: 'tile', h: 3, base: 0.35 })
    for (let k = -4; k <= 4; k += 2) {
      p.box('stone', 1.8, 0.8, 3.4, k, 0.35, 0, '#dcd7cd')
      p.box('plain', 1.4, 0.22, 2.2, k, 1.15, 0, k % 4 === 0 ? '#5c9cd8' : '#d86e56')
    }
    p.pop()
  }
  beachBar(w.pen(-256, g(-256, 456), 456, -Math.PI / 2), 'SEAFOOD MENEGA')
  for (let i = 0; i < 8; i++) {
    const z = 406 + i * 7.5, x = -270 - r() * 4
    if (g(x, z) > 0.15) jukungGeo(w.pen(x, g(x, z), z, Math.PI / 2 + r() * 0.3), ['#d9483b', '#2b7fb8', '#f0b52c', '#2f9e73'][i % 4], i % 2 === 0)
  }
  for (let i = 0; i < 10; i++) w.tree('palm', -230 - r() * 8, 405 + i * 6, 0.85)
  w.spots.push({ x: -246, z: 432, r: 16, n: 14, kind: 'walk' })
  w.parked.push({ kind: 'pickup', x: -222, z: 422, yaw: 0.3, col: '#1e88e5' }, { kind: 'scooter', x: -224, z: 446, yaw: 1.6, col: '#d32f2f' })
}

// ================================================================== Perahu yang Bisa Dinaiki
function dockBoats(w: World) {
  w.boats.push(
    { kind: 'speedboat', x: 788, z: -124, yaw: Math.PI / 2, col: '#e6483b' },
    { kind: 'jukung', x: 786, z: -64, yaw: Math.PI / 2, col: '#f0b52c' },
    { kind: 'speedboat', x: 656, z: 600, yaw: Math.PI / 2, col: '#1d6fe0' },
    { kind: 'jukung', x: 654, z: 584, yaw: 1.2, col: '#2f9e73' },
    { kind: 'jukung', x: -436, z: 44, yaw: -Math.PI / 2, col: '#d9483b' },
    { kind: 'jukung', x: -294, z: 434, yaw: -Math.PI / 2, col: '#2b7fb8' },
    { kind: 'speedboat', x: -288, z: 520, yaw: -Math.PI / 2, col: '#f4f1ea' },
    { kind: 'speedboat', x: -162, z: 1292, yaw: Math.PI, col: '#e08a1e' },
    { kind: 'jukung', x: -442, z: -1258, yaw: 0.4, col: '#d9483b' },
  )
}

// ================================================================== Dealer Mobil Sport
function sportDealer(w: World) {
  const [dx, dz] = site(-320, 80)
  w.occ.push({ x: dx, z: dz, r: 32 })
  const y = groundAt(dx, dz)
  const p = w.pen(dx, y, dz, Math.PI) // showroom menghadap Sunset Road di selatan
  // Pelataran parkir & showroom kaca
  p.box('concrete', 38, 2.4, 30, 0, -2.35, 2, '#cfc8ba')
  p.box('pave', 30, 0.22, 22, 0, 0, 0, '#e8dcc6')
  p.box('stone', 30.4, 0.3, 22.4, 0, -0.25, 0, '#b6ac99')
  p.col(30, 22, 0.22, 0, 0, -3)
  // Ruang pamer kaca dengan rangka hitam
  p.box('plaster', 26, 5.4, 12, 0, 0.2, -5, '#f4f1ea')
  for (let i = 0; i < 5; i++) {
    p.box('glass', 4.4, 4.2, 0.16, -10 + i * 5, 0.4, 1.02, '#6d92a5')
    p.box('metal', 0.18, 4.6, 0.22, -12.2 + i * 5, 0.3, 1.05, '#2b3038')
  }
  p.box('metal', 26.4, 0.3, 0.3, 0, 4.9, 1.05, '#2b3038')
  p.box('glass', 24, 3.4, 0.12, 0, 0.6, 1.1, '#4e6b78')
  p.col(26, 12, 5.6, 0, -5)
  roof(p, 'tile', 28.5, 14.5, 3.4, 0, 5.6, -5)
  p.sign('DEALER MOBIL SPORT', 13, 2.1, 0, 6.1, 6.9)
  p.sign('SPORT CAR SHOWROOM', 11, 1.2, 0, 4.5, 6.85)
  // Lampu etalase
  for (const x of [-9, -3, 3, 9]) p.box('glow', 0.4, 0.25, 0.4, x, 4.6, 1.6, '#fff0c4')
  // Mobil sport dipajang di parkiran depan showroom
  const cols = ['#f59e0b', '#ef4444', '#1d4ed8', '#111827', '#f8fafc', '#7c3aed']
  const spots: [number, number][] = [[-10, 9], [-5, 9], [0, 9], [5, 9], [10, 9], [-7.5, 14], [7.5, 14]]
  spots.forEach(([lx, lz], i) => {
    const q = p.world(lx, 0, lz)
    w.parked.push({ kind: 'sport', x: q.x, z: q.z, yaw: Math.PI, col: cols[i % cols.length] })
  })
  w.spots.push({ x: dx, z: dz + 12, r: 12, n: 8, kind: 'walk' })
}


/** Geser pusat bangunan menjauh dari badan jalan supaya jalan tidak tertutup bangunan. */
function site(x: number, z: number): [number, number] {
  const r = nearestRoad(x, z, 55)
  if (!r) return [x, z]
  const need = HALF[r.edge.kind] + 24
  if (r.dist >= need) return [x, z]
  const e = r.edge, i = Math.min(e.n - 2, r.i), side = r.side || 1, d = need - r.dist
  return [x + side * e.tz[i] * d, z - side * e.tx[i] * d]
}

// ================================================================== Lokasi pariwisata baru di seluruh Bali
function newTourismPlaces(w: World) {
  const g = groundAt
  // --- Canggu: pantai peselancar & beach club ---
  {
    const [x, z] = site(-600, -450), y = g(x, z)
    const p = w.pen(x, y, z, -Math.PI / 2)
    candiBentar(p, 5.6, 4.2)
    p.sign('PANTAI CANGGU', 6, 1.2, 9, 1.2, 0.4)
    beachBar(w.pen(x + 8, g(x + 8, z + 14), z + 14, -Math.PI / 2), 'SURF RENTAL KUTA')
    surfboards(w.pen(x + 4, g(x + 4, z + 6), z + 6, -Math.PI / 2), 6)
    for (let i = 0; i < 8; i++) parasol(w.pen(x - 14 + i * 4, g(x - 14 + i * 4, z + 20), z + 20, 0), 0, 0, i % 2 ? '#1e88e5' : '#f4a226', '#fffaf0')
    for (let i = 0; i < 10; i++) w.tree('palm', x - 18 + i * 4, z + 26 + (i % 3) * 3, 0.85)
    w.spots.push({ x, z: z + 18, r: 16, n: 12, kind: 'walk' })
    w.occ.push({ x, z, r: 24 })
    w.parked.push({ kind: 'scooter', x: x + 16, z: z + 4, yaw: 1.2, col: '#fbc02d' })
  }
  // --- Kerobokan: desa peselancar ---
  {
    const [x, z] = site(-520, -420), y = g(x, z)
    const p = w.pen(x, y, z, 0.8)
    candiBentar(p, 5.2, 4)
    p.sign('KEROBOKAN', 5, 1, 8, 1.1, 0.4)
    beachBar(w.pen(x + 10, g(x + 10, z + 8), z + 8, 0.8), 'WARUNG BU KOMANG')
    for (let i = 0; i < 6; i++) w.tree('palm', x - 12 + i * 5, z + 12, 0.85)
    w.spots.push({ x, z: z + 8, r: 12, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 20 })
  }
  // --- Seminyak & Legian: beach club & warung ---
  for (const [id, x0, z0, name] of [['seminyak', -440, -120, 'SEMINYAK'], ['legian', -400, -30, 'LEGIAN'], ['geger', -400, 170, 'GEGER']] as [string, number, number, string][]) {
    const [x, z] = site(x0, z0)
    const y = g(x, z)
    const p = w.pen(x, y, z, -Math.PI / 2)
    candiBentar(p, 5.4, 4.2)
    p.sign(name, 5.5, 1.1, 9, 1.2, 0.4)
    beachBar(w.pen(x + 8, g(x + 8, z + 10), z + 10, -Math.PI / 2), id === 'seminyak' ? 'KOPI LUWAK' : 'NASI JINGGO')
    for (let i = 0; i < 8; i++) parasol(w.pen(x - 12 + i * 3.4, g(x - 12 + i * 3.4, z + 16), z + 16, 0), 0, 0, i % 2 ? '#e53935' : '#26a69a', '#fffaf0')
    for (let i = 0; i < 8; i++) w.tree('palm', x - 14 + i * 4, z + 22, 0.85)
    w.spots.push({ x, z: z + 14, r: 14, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 20 })
    w.parked.push({ kind: 'scooter', x: x + 12, z: z + 2, yaw: 1.2, col: '#1e88e5' })
  }
  // --- Kintamani: viewpoint dataran tinggi ---
  {
    const [x, z] = site(-330, -1150), y = g(x, z)
    const p = w.pen(x, y, z, 0)
    bale(p, 12, 8, { roof: 'alang', base: 0.5 })
    p.sign('KINTAMANI', 6, 1.2, 0, 3.4, 4.6)
    p.push(-7, 0, 5)
    meru(p, 3, 1)
    p.pop()
    for (let i = 0; i < 8; i++) w.tree('frangi', x - 16 + i * 4.5, z + 10, 0.9)
    w.spots.push({ x, z: z + 8, r: 14, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 22 })
    w.parked.push({ kind: 'vw', x: x + 14, z: z + 4, yaw: 1.2, col: '#4db6ac' })
  }
  // --- Tirta Empul: pura mata air dengan kolam ---
  {
    const [x, z] = site(40, -800), y = g(x, z)
    const p = w.pen(x, y, z, Math.PI)
    p.box('pave', 46, 0.25, 40, 0, -0.14, 0, '#e6ddcc')
    p.col(46, 40, 0.1, 0, 0, -3)
    p.push(0, 0, -12)
    candiBentar(p, 7, 4.5)
    p.pop()
    p.push(0, 0, -22)
    meru(p, 5, 1.2)
    p.pop()
    for (const s of [-1, 1]) {
      p.push(s * 10, 0, -4)
      meru(p, 3, 1)
      p.pop()
    }
    // Kolam pemandian suci
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(24, 10), new THREE.MeshStandardMaterial({ color: '#2c9fb8', roughness: 0.06, metalness: 0.25, envMapIntensity: 1.4 }))
    pool.rotation.x = -Math.PI / 2
    pool.position.set(x, y + 0.12, z + 10)
    w.scene.add(pool)
    p.sign('PURA TIRTA EMPUL', 7, 1.3, 0, 1.2, 18)
    for (let i = 0; i < 8; i++) w.tree('frangi', x - 18 + i * 5, z + 20, 0.9)
    w.spots.push({ x, z: z + 6, r: 16, n: 12, kind: 'walk' })
    w.occ.push({ x, z, r: 28 })
    w.parked.push({ kind: 'scooter', x: x + 18, z: z + 16, yaw: 1.4, col: '#2e7d32' })
  }
  // --- Goa Gajah: gua & kolam ---
  {
    const [x, z] = site(-150, -760), y = g(x, z)
    const p = w.pen(x, y, z, 0.5)
    p.box('pave', 30, 0.25, 26, 0, -0.14, 0, '#e6ddcc')
    p.col(30, 26, 0.1, 0, 0, -3)
    // Mulut gua batu
    for (const s of [-1, 1]) {
      p.frustum('stone', 5, 6, 3, 4, 7, s * 4, 0, -6, '#d8d0c0')
      p.col(5, 6, 7, s * 4, -6)
    }
    p.box('stone', 13, 2, 4, 0, 6, -6, '#d8d0c0')
    p.box('plain', 5, 4.5, 0.5, 0, 0, -7.8, '#1c1a17')
    p.push(0, 0, 4)
    shrine(p, 1.4)
    p.pop()
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), new THREE.MeshStandardMaterial({ color: '#2c9fb8', roughness: 0.06, metalness: 0.25 }))
    pool.rotation.x = -Math.PI / 2
    pool.position.set(x, y + 0.12, z + 8)
    w.scene.add(pool)
    p.sign('GOA GAJAH', 5.5, 1.1, 0, 1.2, 12)
    w.spots.push({ x, z: z + 6, r: 12, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 20 })
  }
  // --- Gunung Kawi: candi batu di lembah ---
  {
    const [x, z] = site(90, -830), y = g(x, z)
    const p = w.pen(x, y, z, -Math.PI / 2)
    p.box('pave', 34, 0.25, 30, 0, -0.14, 0, '#e6ddcc')
    p.col(34, 30, 0.1, 0, 0, -3)
    for (const s of [-1, 1]) {
      p.push(s * 7, 0, -6)
      p.frustum('stone', 6, 6, 4, 4, 7, 0, 0, 0, '#d8d0c0')
      p.box('plain', 2.4, 3.2, 0.4, 0, 0.4, 3.1, '#1c1a17')
      p.col(6, 6, 7)
      p.pop()
    }
    p.sign('GUNUNG KAWI', 6, 1.2, 0, 1.2, 10)
    for (let i = 0; i < 6; i++) w.tree('palm', x - 14 + i * 5, z + 12, 0.85)
    w.spots.push({ x, z: z + 6, r: 12, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 22 })
  }
  // --- Tirta Gangga: taman air kerajaan ---
  {
    const [x, z] = site(980, -560), y = g(x, z)
    const p = w.pen(x, y, z, -Math.PI / 2)
    p.box('pave', 50, 0.25, 44, 0, -0.14, 0, '#e6ddcc')
    p.col(50, 44, 0.1, 0, 0, -3)
    p.push(0, 0, -14)
    candiBentar(p, 7, 4.5)
    p.pop()
    p.push(-10, 0, -20)
    meru(p, 5, 1.15)
    p.pop()
    p.push(10, 0, -20)
    meru(p, 3, 1.05)
    p.pop()
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.MeshStandardMaterial({ color: '#2c9fb8', roughness: 0.06, metalness: 0.25, envMapIntensity: 1.4 }))
    pool.rotation.x = -Math.PI / 2
    pool.position.set(x, y + 0.12, z + 8)
    w.scene.add(pool)
    for (const s of [-1, 1]) {
      p.push(s * 12, 0, 0)
      guardian(p, 1.2)
      p.pop()
    }
    p.sign('TIRTA GANGGA', 7, 1.3, 0, 1.2, 20)
    for (let i = 0; i < 8; i++) w.tree('frangi', x - 20 + i * 6, z + 18, 0.9)
    w.spots.push({ x, z: z + 6, r: 16, n: 12, kind: 'walk' })
    w.occ.push({ x, z, r: 30 })
    w.parked.push({ kind: 'scooter', x: x + 20, z: z + 16, yaw: 1.4, col: '#1e88e5' })
  }
  // --- Goa Lawah: gua kelelawar ---
  {
    const [x, z] = site(700, -180), y = g(x, z)
    const p = w.pen(x, y, z, 1.2)
    p.box('pave', 32, 0.25, 28, 0, -0.14, 0, '#e6ddcc')
    p.col(32, 28, 0.1, 0, 0, -3)
    for (const s of [-1, 1]) {
      p.frustum('stone', 6, 7, 3.5, 4.5, 8, s * 4.5, 0, -7, '#d8d0c0')
      p.col(6, 7, 8, s * 4.5, -7)
    }
    p.box('stone', 14, 2.2, 4, 0, 7, -7, '#d8d0c0')
    p.box('plain', 5.5, 5, 0.5, 0, 0, -8.8, '#171512')
    p.push(0, 0, 4)
    meru(p, 3, 1)
    p.pop()
    p.sign('GOA LAWAH', 5.5, 1.1, 0, 1.2, 12)
    w.spots.push({ x, z: z + 6, r: 12, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 22 })
  }
  // --- Kerta Gosa: bale dengan langit-langit lukis ---
  {
    const [x, z] = site(600, 100), y = g(x, z)
    const p = w.pen(x, y, z, -Math.PI / 2)
    p.box('pave', 34, 0.25, 30, 0, -0.14, 0, '#e6ddcc')
    p.col(34, 30, 0.1, 0, 0, -3)
    p.push(0, 0, -4)
    bale(p, 18, 11, { roof: 'tile', h: 4, base: 0.6, walls: true })
    p.pop()
    // Langit-langit lukis warna-warni di bawah atap
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) p.box('plain', 2.6, 0.06, 2.2, -7.5 + i * 3, 3.9, -7 + j * 2.6, ['#d9322f', '#f0b52c', '#2b7fb8', '#2f9e73', '#8e5bb5', '#e6483b'][(i + j) % 6])
    p.sign('KERTA GOSA', 6, 1.2, 0, 1.2, 12)
    for (let i = 0; i < 6; i++) w.tree('frangi', x - 14 + i * 5, z + 12, 0.9)
    w.spots.push({ x, z: z + 6, r: 12, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 22 })
    w.parked.push({ kind: 'scooter', x: x + 16, z: z + 10, yaw: 1.4, col: '#d32f2f' })
  }
  // --- Pura Besakih: kompleks pura terbesar ---
  {
    const [x, z] = site(700, -1000), y = g(x, z)
    const p = w.pen(x, y, z, Math.PI)
    p.box('pave', 64, 0.3, 54, 0, -0.15, 0, '#e6ddcc')
    p.col(64, 54, 0.1, 0, 0, -3)
    p.push(0, 0, 20)
    candiBentar(p, 9, 6)
    p.pop()
    p.push(0, 0, -10)
    meru(p, 9, 1.5)
    p.pop()
    for (const [mx, mz, t] of [[-20, -18, 5], [20, -18, 5], [-20, 4, 3], [20, 4, 3]] as [number, number, number][]) {
      p.push(mx, 0, mz)
      meru(p, t, 1.05)
      p.pop()
    }
    for (const s of [-1, 1]) {
      p.push(s * 12, 0, 12)
      guardian(p, 1.3)
      p.pop()
    }
    wall(p, -30, 20, -5, 20, 1.6)
    wall(p, 5, 20, 30, 20, 1.6)
    p.sign('PURA BESAKIH', 8, 1.5, 0, 1.2, 26)
    for (let i = 0; i < 10; i++) w.tree('frangi', x - 26 + i * 6, z + 24, 0.9)
    w.spots.push({ x, z: z + 14, r: 18, n: 14, kind: 'walk' })
    w.occ.push({ x, z, r: 40 })
    w.parked.push({ kind: 'bus', x: x + 26, z: z + 22, yaw: 1.4, col: '#f4f1ea' })
  }
  // --- Gunung Agung: viewpoint ---
  {
    const [x, z] = site(720, -1150), y = g(x, z)
    const p = w.pen(x, y, z, Math.PI)
    bale(p, 14, 9, { roof: 'alang', base: 0.5 })
    p.sign('GUNUNG AGUNG', 7, 1.4, 0, 3.6, 5.4)
    p.push(-9, 0, 6)
    shrine(p, 1.5)
    p.pop()
    for (let i = 0; i < 8; i++) w.tree('palm', x - 18 + i * 5, z + 12, 0.9)
    w.spots.push({ x, z: z + 8, r: 14, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 24 })
    w.parked.push({ kind: 'scooter', x: x + 16, z: z + 4, yaw: 1.2, col: '#fbc02d' })
  }
}

export function buildLandmarks(w: World) {
  critters(w)
  boats(w)
  dockBoats(w)
  gwk(w); uluwatu(w); tanahLot(w); kuta(w); airport(w); pandawa(w); nusaDua(w); jimbaran(w); sanur(w)
  warungMieKopiEs(w); sportDealer(w); newTourismPlaces(w); melasti(w); dreamland(w); padangPadang(w); tanjungBenoa(w); pujaMandala(w); kedonganan(w)
  bajra(w); ubud(w); tegallalang(w); ulunDanu(w); tamanAyun(w); lempuyang(w); hospital(w); field(w); mountains(w)
  buildFullBaliLandmarks(w)
}
