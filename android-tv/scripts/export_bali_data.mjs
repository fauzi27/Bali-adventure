import fs from 'node:fs'
import path from 'node:path'
import {
  buildMap,
  edges,
  FERRY_LINKS,
  groundAt,
  ISLAND_LABELS,
  ISLET,
  LAKE,
  LAKE_BATUR,
  LAKE_BUYAN,
  LAKE_TAMBLINGAN,
  PLACES,
  RUNWAY,
  splatAt,
  terrainAt,
  X0,
  X1,
  YELLOW_BRIDGE,
  Z0,
  Z1,
} from '../../src/bali/map.ts'

buildMap()

const round1 = (v) => Math.round(v * 10) / 10

const GX = 128
const GZ = 96
const heights = new Array(GX * GZ)
const mats = new Array(GX * GZ) // 0=sea, 1=sand, 2=grass, 3=paddy, 4=rock, 5=lime

for (let j = 0; j < GZ; j++) {
  const z = Z0 + (j / (GZ - 1)) * (Z1 - Z0)
  for (let i = 0; i < GX; i++) {
    const x = X0 + (i / (GX - 1)) * (X1 - X0)
    const y = terrainAt(x, z)
    const idx = j * GX + i
    heights[idx] = Math.round(y * 10) / 10
    if (y <= -0.15) {
      mats[idx] = 0
    } else {
      const sSand = splatAt(x, z, 0)
      const sRock = splatAt(x, z, 1)
      const sPaddy = splatAt(x, z, 2)
      if (sRock > 0.35) {
        mats[idx] = z > 620 ? 5 : 4
      } else if (sSand > 0.35 || y < 1.2) {
        mats[idx] = 1
      } else if (sPaddy > 0.35) {
        mats[idx] = 3
      } else {
        mats[idx] = 2
      }
    }
  }
}

const roads = edges.map((e) => {
  const step = Math.max(1, Math.floor(e.n / Math.max(2, Math.ceil(e.len / 48))))
  const pts = []
  for (let i = 0; i < e.n; i += step) {
    pts.push(round1(e.x[i]), round1(e.y[i]), round1(e.z[i]))
  }
  const last = e.n - 1
  if (last > 0 && last % step !== 0) {
    pts.push(round1(e.x[last]), round1(e.y[last]), round1(e.z[last]))
  }
  const yb =
    (e.a === 'LMB_N' && e.b === 'CNG_N') || (e.a === 'CNG_N' && e.b === 'LMB_N')
  return {
    kind: e.kind,
    zone: e.zone,
    name: e.name,
    yellowBridge: yb,
    pts,
  }
})

const places = PLACES.map((p) => ({
  id: p.id,
  name: p.name,
  short: p.short,
  cat: p.cat,
  desc: p.desc,
  x: round1(p.x),
  y: round1(Math.max(0.2, groundAt(p.x, p.z))),
  z: round1(p.z),
  ax: round1(p.ax),
  az: round1(p.az),
  yaw: Math.round(p.yaw * 100) / 100,
}))

const lakes = [
  { name: 'Danau Bratan', x: LAKE.x, z: LAKE.z, r: LAKE.r, y: LAKE.y },
  { name: 'Danau Batur', x: LAKE_BATUR.x, z: LAKE_BATUR.z, r: LAKE_BATUR.r, y: LAKE_BATUR.y },
  { name: 'Danau Buyan', x: LAKE_BUYAN.x, z: LAKE_BUYAN.z, r: LAKE_BUYAN.r, y: LAKE_BUYAN.y },
  { name: 'Danau Tamblingan', x: LAKE_TAMBLINGAN.x, z: LAKE_TAMBLINGAN.z, r: LAKE_TAMBLINGAN.r, y: LAKE_TAMBLINGAN.y },
]

const data = {
  bounds: { x0: X0, z0: Z0, x1: X1, z1: Z1 },
  grid: { gx: GX, gz: GZ, heights, mats },
  islet: ISLET,
  runway: { x: RUNWAY.x, z: RUNWAY.z, hx: RUNWAY.hx, hz: RUNWAY.hz, y: round1(Math.max(1.2, terrainAt(RUNWAY.x, RUNWAY.z))) },
  yellowBridge: YELLOW_BRIDGE,
  lakes,
  labels: ISLAND_LABELS,
  ferries: FERRY_LINKS,
  places,
  roads,
}

const outFile = path.resolve(process.cwd(), 'android-tv/app/src/main/assets/bali_map.json')
fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(data))

const kb = Math.round(fs.statSync(outFile).size / 1024)
console.log(`Exported ${outFile} (${kb} KB): ${places.length} places, ${roads.length} roads, grid ${GX}x${GZ}`)
