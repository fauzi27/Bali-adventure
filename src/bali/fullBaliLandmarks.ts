/**
 * Landmark tambahan untuk seluruh Pulau Bali & Kepulauan Nusa:
 * Bali Timur (Padang Bai, Candidasa, Taman Ujung, Amed, Tulamben),
 * Bali Utara (Batur, Danau Buyan & Tamblingan, Sekumpul, Tejakula, Singaraja, Lovina, Pemuteran),
 * Bali Barat (TNBB, Gilimanuk, Pulau Menjangan, Negara, Medewi, Balian, Jatiluwih),
 * serta Nusa Lembongan, Nusa Ceningan, dan Nusa Penida.
 */
import * as THREE from 'three'
import { bale, candiBentar, GOLD, guardian, jukungGeo, meru, paduraksa, PARAS, penjor, RED, shrine, tedung, wall, WOOD, type World } from './kit'
import { groundAt, LAKE_BATUR, LAKE_BUYAN, LAKE_TAMBLINGAN } from './map'
import { TAU } from './util'

const g = (x: number, z: number) => groundAt(x, z)

function pier(w: World, x: number, z: number, yaw: number, len = 28, label?: string, boatCol = '#0284c7') {
  const y = Math.max(1.2, g(x, z))
  const p = w.pen(x, y, z, yaw)
  p.box('wood', 5.2, 0.36, len, 0, 0, len / 2, '#9c6e44')
  for (let i = 2; i <= len; i += 6) {
    for (const s of [-2.2, 2.2]) {
      p.cyl('wood', 0.24, 0.28, y + 6, s, -y - 5.2, i, '#6d4a2f', 6)
      p.box('metal', 0.14, 1.1, 0.14, s, 0.36, i, '#cbd5e1')
    }
  }
  if (label) {
    p.box('wood', 0.22, 2.4, 0.22, -2.1, 0.36, 3, '#6d4a2f')
    p.box('wood', 0.22, 2.4, 0.22, 2.1, 0.36, 3, '#6d4a2f')
    p.sign(label, 5.2, 1.2, 0, 3.1, 3)
  }
  const bx = x + Math.sin(yaw) * (len + 4) + Math.cos(yaw) * 4.5
  const bz = z + Math.cos(yaw) * (len + 4) - Math.sin(yaw) * 4.5
  w.boats.push({ kind: 'speedboat', x: bx, z: bz, yaw: yaw + Math.PI * 0.1, col: boatCol })
  const jx = x + Math.sin(yaw) * (len - 5) - Math.cos(yaw) * 5.2
  const jz = z + Math.cos(yaw) * (len - 5) + Math.sin(yaw) * 5.2
  w.boats.push({ kind: 'jukung', x: jx, z: jz, yaw: yaw - 0.15, col: '#f59e0b' })
  w.occ.push({ x, z, r: 16 })
}

function spbu(w: World, x: number, z: number, yaw: number, name: string) {
  const y = Math.max(3.4, g(x, z))
  const p = w.pen(x, y, z, yaw)
  p.box('concrete', 14, 0.22, 10, 0, -0.1, 0, '#d6d3d1')
  for (const sx of [-5.2, 5.2]) p.box('metal', 0.45, 5.2, 0.45, sx, 0.1, 0, '#dc2626')
  p.box('metal', 13.6, 1.15, 8.2, 0, 5.2, 0, '#dc2626')
  p.box('metal', 13.2, 0.28, 7.8, 0, 6.35, 0, '#f8fafc')
  p.sign(name, 6.8, 1.1, 0, 5.8, 4.18)
  for (const sx of [-2.4, 2.4]) {
    p.box('metal', 0.9, 2.1, 0.65, sx, 0.1, 0, '#f8fafc')
    p.box('glow', 0.6, 0.4, 0.08, sx, 1.45, 0.35, '#86efac')
  }
  w.fuel.push({ x, z, r: 14 })
  w.occ.push({ x, z, r: 12 })
}

function miniWarung(w: World, x: number, z: number, yaw: number, title: string) {
  const y = Math.max(3.4, g(x, z))
  const p = w.pen(x, y, z, yaw)
  p.box('pave', 10, 0.22, 8, 0, -0.1, 0, '#e7e0d2')
  bale(p, 7.4, 5.2, { roof: 'tile', base: 0.45 })
  p.box('wood', 5.2, 1.0, 0.85, 0, 0.45, 1.4, '#b87d4b')
  p.sign(title, 5.8, 1.15, 0, 3.3, 2.8)
  p.box('glow', 4.6, 0.15, 0.2, 0, 2.9, 1.8, '#fef08a')
  const sx = x + Math.sin(yaw) * 4.5
  const sz = z + Math.cos(yaw) * 4.5
  w.eatZones.push({ x: sx, z: sz, r: 10, seatX: sx, seatZ: sz, seatYaw: yaw + Math.PI, name: title })
  w.fuel.push({ x, z, r: 12 })
  w.occ.push({ x, z, r: 9 })
}

function volcanicLakes(w: World) {
  const specs = [
    { lake: LAKE_BATUR, col: '#2c6c79' },
    { lake: LAKE_BUYAN, col: '#2f6572' },
    { lake: LAKE_TAMBLINGAN, col: '#2b5f6a' },
  ]
  for (const { lake, col } of specs) {
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(lake.r + 18, 44).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.4 }),
    )
    mesh.position.set(lake.x, lake.y, lake.z)
    w.scene.add(mesh)
  }
  // Jukung wisata di Danau Batur & Buyan
  for (let i = 0; i < 3; i++) {
    jukungGeo(w.pen(LAKE_BATUR.x - 95 + i * 7, LAKE_BATUR.y - 0.15, LAKE_BATUR.z + 40, 0.45), ['#e11d48', '#f59e0b', '#0284c7'][i], false)
  }
}

function eastBali(w: World) {
  // Pelabuhan Padang Bai (ferry ke Nusa Penida & Lombok)
  pier(w, 1210, -430, 1.55, 34, 'PADANG BAI', '#0284c7')
  spbu(w, 1142, -455, 0.2, 'SPBU PADANG BAI')
  w.parked.push({ kind: 'suv', x: 1170, z: -415, yaw: 1.2, col: '#f8fafc' })
  w.coins.push({ x: 1215, z: -430, y: 3.4 })

  // Candidasa
  {
    const x = 1335, z = -610, y = g(x, z)
    const p = w.pen(x, y, z, 1.1)
    bale(p, 10, 7, { roof: 'alang', base: 0.4 })
    p.sign('CANDIDASA', 6, 1.2, 0, 3.3, 4.2)
    w.spots.push({ x, z, r: 16, n: 10, kind: 'walk' })
    w.occ.push({ x, z, r: 16 })
    w.coins.push({ x: x + 4, z: z - 4 })
  }

  // Taman Ujung Sukasada (Istana Air Karangasem)
  {
    const x = 1475, z = -875, y = Math.max(4.5, g(x, z))
    const p = w.pen(x, y, z, 1.4)
    p.box('pave', 54, 0.4, 42, 0, -0.2, 0, '#e5dccb')
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 34).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#2b7d8a', roughness: 0.08, metalness: 0.3 }),
    )
    pool.position.set(x, y + 0.16, z)
    w.scene.add(pool)
    p.box('plaster', 13, 1.2, 11, 0, 0, 0, '#f3ede1')
    bale(p, 11, 9, { roof: 'tile', base: 1.2 })
    // Jembatan batu kiri & kanan menuju istana apung
    p.box('paras', 19, 0.5, 4.4, -15.5, 0.25, 0, PARAS)
    p.box('paras', 19, 0.5, 4.4, 15.5, 0.25, 0, PARAS)
    p.sign('TAMAN UJUNG', 7.2, 1.4, 0, 4.6, 18)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU
      w.tree('palm', x + Math.cos(a) * 32, z + Math.sin(a) * 26, 0.95)
    }
    w.spots.push({ x, z: z + 18, r: 16, n: 12, kind: 'walk' })
    w.parked.push({ kind: 'mpv', x: x - 26, z: z + 18, yaw: 1.2, col: '#e2e8f0' })
    w.occ.push({ x, z, r: 32 })
    w.coins.push({ x, z, y: y + 1.8 })
  }

  // Pantai Amed & Tulamben
  pier(w, 1645, -1275, 1.6, 22, 'AMED', '#0ea5e9')
  {
    const x = 1385, z = -1620, y = g(x, z)
    const p = w.pen(x, y, z, 0.9)
    bale(p, 9, 6, { roof: 'alang', base: 0.3 })
    p.sign('TULAMBEN', 6, 1.2, 0, 3.2, 3.6)
    w.boats.push({ kind: 'jukung', x: x + 42, z: z - 24, yaw: 0.8, col: '#ef4444' })
    w.occ.push({ x, z, r: 14 })
    w.coins.push({ x, z: z + 6 })
  }
}

function northBali(w: World) {
  // Gunung & Danau Batur Viewpoint
  {
    const x = 120, z = -1430, y = g(x, z)
    const p = w.pen(x, y, z, 0.8)
    bale(p, 12, 8, { roof: 'alang', base: 0.45 })
    p.sign('DANAU BATUR', 6.8, 1.3, 0, 3.6, 4.8)
    w.occ.push({ x, z, r: 16 })
    w.coins.push({ x: x + 5, z: z - 3 })
  }

  // Air Terjun Sekumpul (pita air terjun kembar di lereng tebing)
  {
    const x = 55, z = -1835, y = g(x, z)
    const p = w.pen(x, y, z, 0)
    p.box('stone', 32, 34, 14, 0, -2, -16, '#5c6654')
    const waterMat = new THREE.MeshBasicMaterial({ color: '#c8f2ff', transparent: true, opacity: 0.82 })
    for (const sx of [-6.5, 5.5]) {
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 30), waterMat)
      fall.position.set(x + sx, y + 13, z - 8.6)
      w.scene.add(fall)
    }
    p.sign('SEKUMPUL', 6, 1.2, 0, 2.8, 4)
    w.occ.push({ x, z, r: 18 })
    w.coins.push({ x, z: z - 3 })
  }

  // Singaraja (Tugu Singa Ambara Raja)
  {
    const x = -260, z = -2140, y = g(x, z)
    const p = w.pen(x, y, z, 0)
    p.cyl('paras', 7.2, 7.6, 1.4, 0, -0.2, 0, PARAS, 16)
    p.cyl('plaster', 2.4, 3.2, 3.6, 0, 1.2, 0, '#f3efe5', 12)
    p.box('gold', 2.6, 3.2, 4.2, 0, 4.8, 0, GOLD)
    p.box('gold', 1.8, 1.8, 1.8, 0, 7.8, 1.4, GOLD)
    p.sign('SINGARAJA', 6.8, 1.3, 0, 3.8, 8.2)
    spbu(w, x + 42, z + 16, Math.PI, 'SPBU SINGARAJA')
    w.spots.push({ x, z: z + 14, r: 18, n: 14, kind: 'walk' })
    w.parked.push({ kind: 'sport', x: x - 18, z: z + 14, yaw: 1.5, col: '#f59e0b' })
    w.occ.push({ x, z, r: 22 })
    w.coins.push({ x, z: z + 10 })
  }

  // Pantai Lovina (Monumen Lumba-Lumba & Dermaga Sunrise)
  {
    const x = -690, z = -2085, y = g(x, z)
    const p = w.pen(x, y, z, 0)
    p.cyl('paras', 5.2, 5.6, 1.4, 0, -0.2, 0, '#d8eef4', 16)
    p.cyl('metal', 0.9, 1.4, 5.8, 0, 1.2, 0, '#0c4a6e', 10)
    p.box('metal', 1.6, 2.8, 3.6, 0, 6.6, 0.2, '#0284c7', { rx: -0.45 })
    p.sign('PANTAI LOVINA', 7.2, 1.3, 0, 3.2, 7.5)
    pier(w, x, z - 80, Math.PI, 32, 'DERMAGA LOVINA', '#06b6d4')
    miniWarung(w, x + 28, z + 12, -1.5, 'Warung Lovina')
    w.parked.push({ kind: 'scooter', x: x - 14, z: z + 10, yaw: 0.4, col: '#0ea5e9' })
    w.occ.push({ x, z, r: 18 })
    w.coins.push({ x, z: z + 8 })
  }

  // Pemuteran & Dermaga Labuhan Lalang ke Pulau Menjangan
  pier(w, -1845, -2110, Math.PI * 0.92, 34, 'PEMUTERAN', '#10b981')
  w.coins.push({ x: -1790, z: -2030 })

  // Tejakula
  {
    const x = 685, z = -2025, y = g(x, z)
    const p = w.pen(x, y, z, Math.PI)
    bale(p, 9, 6, { roof: 'alang', base: 0.35 })
    p.sign('TEJAKULA', 5.6, 1.2, 0, 3.1, 3.6)
    w.occ.push({ x, z, r: 14 })
    w.coins.push({ x, z: z + 4 })
  }

  // Danau Buyan & Tamblingan viewpoint
  {
    const x = -700, z = -1355, y = g(x, z)
    const p = w.pen(x, y, z, Math.PI)
    bale(p, 10, 6, { roof: 'tile', base: 0.35 })
    p.sign('DANAU KEMBAR', 6.8, 1.2, 0, 3.4, 3.8)
    w.occ.push({ x, z, r: 14 })
    w.coins.push({ x, z: z + 5 })
  }
}

function westBali(w: World) {
  // Pelabuhan Gilimanuk (ujung barat Bali menuju Jawa)
  pier(w, -2505, -1845, -Math.PI / 2, 42, 'GILIMANUK', '#dc2626')
  {
    const x = -2420, z = -1845, y = g(x, z)
    const p = w.pen(x, y, z, -Math.PI / 2)
    candiBentar(p, 10, 12, 'brick')
    p.sign('SELAT BALI', 7.2, 1.4, 0, 5.2, 12)
    w.occ.push({ x, z, r: 18 })
  }

  // Taman Nasional Bali Barat
  {
    const x = -2120, z = -1910, y = g(x, z)
    const p = w.pen(x, y, z, -1.5)
    bale(p, 12, 8, { roof: 'alang', base: 0.4 })
    p.sign('BALI BARAT', 6.8, 1.3, 0, 3.5, 4.6)
    w.occ.push({ x, z, r: 16 })
    w.coins.push({ x, z: z + 5 })
  }

  // Pulau Menjangan (Pura Gili Kencana + dermaga)
  {
    const x = -2300, z = -2385, y = g(x, z)
    const p = w.pen(x, y, z, 0)
    p.box('pave', 24, 0.3, 20, 0, -0.1, 0, '#efe8da')
    wall(p, -11, 9, -4, 9, 1.5)
    wall(p, 4, 9, 11, 9, 1.5)
    p.push(0, 0, -4)
    shrine(p, 2.2)
    p.pop()
    p.push(0, 0, 9)
    candiBentar(p, 7.5, 4.4, 'paras', PARAS)
    p.pop()
    p.sign('P. MENJANGAN', 7.2, 1.3, 0, 3.2, 12)
    pier(w, x, z + 68, 0.1, 22, 'MENJANGAN', '#06b6d4')
    w.occ.push({ x, z, r: 22 })
    w.coins.push({ x, z: z + 4, y: y + 1.5 })
  }

  // Kota Negara & SPBU
  {
    const x = -1940, z = -1370, y = g(x, z)
    const p = w.pen(x, y, z, 0.7)
    paduraksa(p, 8)
    p.sign('NEGARA', 6, 1.2, 0, 4.8, 5)
    spbu(w, x + 34, z + 18, 0.4, 'SPBU NEGARA')
    w.parked.push({ kind: 'pickup', x: x - 16, z: z + 10, yaw: 0.8, col: '#16a34a' })
    w.occ.push({ x, z, r: 16 })
    w.coins.push({ x, z: z + 8 })
  }

  // Pantai Medewi & Pantai Balian & Jatiluwih
  for (const [x, z, title] of [
    [-1580, -1090, 'MEDEWI'],
    [-1275, -875, 'BALIAN'],
    [-670, -1080, 'JATILUWIH'],
  ] as [number, number, string][]) {
    const y = g(x, z)
    const p = w.pen(x, y, z, 0.3)
    bale(p, 10, 6.5, { roof: 'alang', base: 0.35 })
    p.sign(title, 6.4, 1.2, 0, 3.2, 4)
    w.occ.push({ x, z, r: 14 })
    w.coins.push({ x: x + 3, z: z - 2 })
  }
}

function nusaIslands(w: World) {
  // === Nusa Lembongan ===
  pier(w, 1345, 295, -1.35, 30, 'JUNGUT BATU', '#0ea5e9')
  spbu(w, 1450, 325, 0.2, 'SPBU LEMBONGAN')
  w.parked.push({ kind: 'scooter', x: 1422, z: 306, yaw: -1.2, col: '#facc15' })
  w.coins.push({ x: 1410, z: 315 })

  // Devil's Tear (Lembongan)
  {
    const x = 1380, z = 420, y = g(x, z)
    const p = w.pen(x, y, z, -1.5)
    bale(p, 7, 5, { roof: 'alang', base: 0.3 })
    p.sign("DEVIL'S TEAR", 6.4, 1.2, 0, 3.1, 3.5)
    w.occ.push({ x, z, r: 12 })
    w.coins.push({ x, z: z + 4 })
  }

  // Mushroom Bay boat dock
  pier(w, 1435, 486, Math.PI * 0.9, 24, 'MUSHROOM BAY', '#f59e0b')

  // === Nusa Ceningan (Blue Lagoon) ===
  {
    const x = 1585, z = 645, y = g(x, z)
    const p = w.pen(x, y, z, 1.1)
    bale(p, 9, 6, { roof: 'alang', base: 0.35 })
    p.sign('BLUE LAGOON', 6.4, 1.2, 0, 3.2, 3.8)
    w.parked.push({ kind: 'scooter', x: x - 14, z: z - 6, yaw: 1.0, col: '#06b6d4' })
    w.occ.push({ x, z, r: 14 })
    w.coins.push({ x, z: z + 4 })
  }

  // === Nusa Penida ===
  // Pelabuhan Toyapakeh + SPBU + Warung cabang
  pier(w, 1742, 458, -1.25, 36, 'TOYAPAKEH', '#0284c7')
  spbu(w, 1815, 472, 0.2, 'SPBU PENIDA')
  miniWarung(w, 1776, 492, -0.8, 'Warung Penida')
  w.parked.push({ kind: 'scooter', x: 1794, z: 465, yaw: -1.1, col: '#ef4444' })
  w.parked.push({ kind: 'suv', x: 1806, z: 482, yaw: 0.5, col: '#f8fafc' })
  w.coins.push({ x: 1785, z: 475 })

  // Pelabuhan Sampalan (utara Nusa Penida)
  pier(w, 2115, 392, Math.PI, 36, 'SAMPALAN', '#10b981')
  w.parked.push({ kind: 'mpv', x: 2132, z: 448, yaw: 1.5, col: '#e2e8f0' })
  w.coins.push({ x: 2115, z: 445 })

  // Crystal Bay
  {
    const x = 1745, z = 635, y = g(x, z)
    const p = w.pen(x, y, z, -1.57)
    bale(p, 10, 6.5, { roof: 'alang', base: 0.3 })
    p.sign('CRYSTAL BAY', 6.4, 1.2, 0, 3.2, 4.2)
    w.boats.push({ kind: 'jukung', x: 1692, z: 635, yaw: -1.5, col: '#22c55e' })
    w.occ.push({ x, z, r: 16 })
    w.coins.push({ x, z: z + 5 })
  }

  // Broken Beach (lengkung tebing batu ikonik di atas laut!)
  {
    const x = 1790, z = 770, y = Math.max(8, g(x, z))
    const p = w.pen(x, y, z, -1.5)
    p.box('lime', 6, 12, 8, -14, -4, 12, '#d8cfb8')
    p.box('lime', 6, 12, 8, -14, -4, -12, '#d8cfb8')
    p.box('lime', 6.5, 4.2, 32, -14, 7.8, 0, '#e6dec9')
    p.sign('BROKEN BEACH', 6.8, 1.2, 0, 3.2, 4)
    w.occ.push({ x, z, r: 16 })
    w.coins.push({ x: x + 4, z })
  }

  // Pantai Kelingking (T-Rex cliff lookout & pura penunggu)
  {
    const x = 1885, z = 928, y = Math.max(14, g(x, z))
    const p = w.pen(x, y, z, -0.55)
    // Tanjung T-Rex kapur menjorok ke laut selatan (barat daya)
    p.frustum('lime', 16, 10, 32, 18, 22, 0, -14, 38, '#e5ddcb')
    p.frustum('lime', 10, 7, 14, 9, 14, 0, -10, 56, '#dcd3be')
    p.box('plaster', 16, 0.35, 10, 0, 0, 0, '#f3ede0')
    bale(p, 11, 7, { roof: 'alang', base: 0.4 })
    p.sign('KELINGKING T-REX', 8.2, 1.4, 0, 3.8, -5.2)
    p.push(-9, 0, -6); penjor(p, 8.5); p.pop()
    p.push(9, 0, -6); penjor(p, 8.5); p.pop()
    w.spots.push({ x, z, r: 16, n: 12, kind: 'walk' })
    w.parked.push({ kind: 'scooter', x: x + 14, z: z - 12, yaw: -0.55, col: '#f97316' })
    w.occ.push({ x, z, r: 22 })
    w.coins.push({ x, z: z - 4, y: y + 1.5 })
  }

  // Pura Goa Giri Putri
  {
    const x = 2240, z = 590, y = g(x, z)
    const p = w.pen(x, y, z, 1.3)
    p.box('lime', 22, 16, 14, 0, -1, -14, '#cfc6b1')
    candiBentar(p, 8, 5.2, 'paras', PARAS)
    p.push(-5.5, 0, 3.5); guardian(p, 1.15); p.pop()
    p.push(5.5, 0, 3.5); guardian(p, 1.15); p.pop()
    p.push(0, 0, -3); meru(p, 3, 0.9); p.pop()
    tedung(p, -7, -2, 1, GOLD); tedung(p, 7, -2, 1, RED)
    p.sign('GOA GIRI PUTRI', 7.4, 1.3, 0, 3.6, 8)
    w.occ.push({ x, z, r: 20 })
    w.coins.push({ x, z: z + 6 })
  }

  // Bukit Teletubbies
  {
    const x = 2190, z = 855, y = g(x, z)
    const p = w.pen(x, y, z, 0.4)
    bale(p, 10, 6.5, { roof: 'alang', base: 0.35 })
    p.sign('TELETUBBIES HILL', 7.8, 1.3, 0, 3.4, 4.2)
    w.occ.push({ x, z, r: 16 })
    w.coins.push({ x, z: z + 4 })
  }

  // Pantai Atuh & Diamond Beach
  {
    const x = 2350, z = 785, y = g(x, z)
    const p = w.pen(x, y, z, 1.5)
    bale(p, 11, 7, { roof: 'alang', base: 0.35 })
    // Tangga tebing kapur putih ikonik Diamond Beach
    for (let i = 0; i < 6; i++) p.box('lime', 3.4, 1.2, 3.2, 0, -i * 1.4, 8 + i * 2.8, '#f5efe1')
    p.sign('DIAMOND BEACH', 7.4, 1.3, 0, 3.4, 4.8)
    w.boats.push({ kind: 'jukung', x: x + 76, z, yaw: 0.3, col: '#f59e0b' })
    w.occ.push({ x, z, r: 18 })
    w.coins.push({ x, z: z + 4 })
  }

  // Dermaga Fast Boat Sanur -> Nusa Penida & Lembongan
  pier(w, 756, -68, 1.57, 36, 'FAST BOAT PENIDA', '#ef4444')
  // Dermaga Kusamba / Goa Lawah -> Nusa Penida
  pier(w, 758, -190, 1.5, 28, 'KUSAMBA', '#8b5cf6')
  void WOOD
}

export function buildFullBaliLandmarks(w: World) {
  volcanicLakes(w)
  eastBali(w)
  northBali(w)
  westBali(w)
  nusaIslands(w)
}
