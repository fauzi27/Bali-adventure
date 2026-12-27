import * as THREE from 'three'
import { SoundFX } from './audio'
import { Batch, Pen, setNight, type Cell, type Circ, type OBB } from './build'
import { SZ } from './character'
import { buildCity, gates, poolMesh, STATUES } from './city'
import { buildFarLand, buildSea, buildSky, buildTerrain, seaU, skyU } from './env'
import { Flora } from './flora'
import type { World } from './kit'
import { buildLandmarks, FIELD, haze } from './landmarks'
import { buildMap, edges, FERRY_LINKS, findRoute, groundAt, H, HALF, inTerrace, LAKE, LAKE_BATUR, LAKE_BUYAN, LAKE_TAMBLINGAN, nearestRoad, nodes, NX, NZ, PLACES, placeById, splat, terrainAt, X0, X1, Z0, Z1, CELL, type Edge, type Place } from './map'
import { People } from './people'
import { applyWarungPurchase, parseSave, type WarungItem } from './rules'
import { TX } from './tex'
import { angLerp, clamp, damp, lerp, smooth, TAU, wrap } from './util'
import {
  BOAT_SPEC,
  buildBoatModel,
  buildPlaneModel,
  Garage,
  PLANE_SPEC,
  SPEC,
  type BoatKind,
  type PlaneKind,
  type PlaneModel,
  type VKind,
  type Vehicle,
} from './vehicles'

export type Quality = 0 | 1 | 2
const Q = [
  { dpr: 1, shadow: 0, grass: false, far: 460, traffic: 20, people: 70 },
  { dpr: 1.4, shadow: 1024, grass: true, far: 640, traffic: 30, people: 95 },
  { dpr: 1.9, shadow: 2048, grass: true, far: 860, traffic: 40, people: 130 },
] as const

export interface Hud {
  mode: 'walk' | 'ride' | 'fly' | 'swim' | 'plane' | 'boat'
  kmh: number
  vehicle: string
  bike: boolean
  jet: boolean
  fuel: number
  alt: number
  throttle: number
  airborne: boolean
  refuel: boolean
  coins: number
  coinsMax: number
  wallet: number
  clock: string
  night: boolean
  road: string
  place: Place | null
  visited: string[]
  board: string | null
  eatSpot: string | null
  coffeeBoost: number
  dest: Place | null
  destDist: number
  toast: string
  toastKey: number
  muted: boolean
  view: number
  quality: Quality
}

interface PlaneEnt {
  kind: PlaneKind
  model: PlaneModel
  x: number; y: number; z: number
  yaw: number; pitch: number; roll: number
  speed: number; throttle: number; propSpin: number; wheelRot: number
  airborne: boolean
}

interface BoatEnt {
  kind: BoatKind
  group: THREE.Group
  x: number; y: number; z: number
  yaw: number; pitch: number; roll: number
  speed: number; steer: number
}

interface Car extends Vehicle {
  parked: boolean
  e: Edge
  dir: number
  s: number
  lane: number
  cruise: number
  j: { a: THREE.Vector3; c: THREE.Vector3; b: THREE.Vector3; u: number; len: number } | null
  next: Edge | null
  nd: number
  stuck: number
  ghost: number
  honk: number
}

/** true bila tampilan diputar 90° karena ponsel dipegang tegak */
export const view = { rotated: false }
export const toLocal = (cx: number, cy: number): [number, number] => (view.rotated ? [cy, window.innerWidth - cx] : [cx, cy])

/** kabut bawaan three tidak melewati tone mapping; samakan dengan langit lewat kurva ACES yang sama */
function aces(src: THREE.Color, exposure: number, out: THREE.Color) {
  const k = exposure / 0.6, r = src.r * k, g = src.g * k, b = src.b * k
  const f = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
  const a = f(0.59719 * r + 0.35458 * g + 0.04823 * b), c = f(0.076 * r + 0.90834 * g + 0.01566 * b), d = f(0.0284 * r + 0.13383 * g + 0.83777 * b)
  return out.setRGB(clamp(1.60475 * a - 0.53108 * c - 0.07367 * d, 0, 1), clamp(-0.10208 * a + 1.10813 * c - 0.00605 * d, 0, 1), clamp(-0.00327 * a - 0.07276 * c + 1.07602 * d, 0, 1))
}

const SAVE = 'sz-bali-v1'

export class Game {
  input = { x: 0, y: 0 }
  gas = false
  brake = false
  up = false
  down = false
  run = false
  sfx = new SoundFX()
  debug = false

  r!: THREE.WebGLRenderer
  scene = new THREE.Scene()
  cam = new THREE.PerspectiveCamera(60, 2, 0.25, 9000)
  private hemi = new THREE.HemisphereLight('#cfe6ff', '#6d6a4a', 0.7)
  private sun = new THREE.DirectionalLight('#fff', 3)
  private pmrem: THREE.PMREMGenerator | null = null
  private envRT: THREE.WebGLRenderTarget | null = null
  private isWebGL2 = true
  private envScene = new THREE.Scene()
  private envKey = -1
  sky!: THREE.Mesh
  private w!: World
  private cells: Cell[] = []
  private flora!: Flora
  private people!: People
  private garage!: Garage
  private cars: Car[] = []
  sz = new SZ()
  private pools!: THREE.Mesh
  private blob!: THREE.Mesh
  private raf = 0
  private last = 0
  private on = false
  private t = 0
  time = 0.665
  private night = 0
  quality: Quality = 1
  private fpsAcc = 0
  private fpsN = 0
  private dpr = 1

  px = 0
  py = 0
  pz = 0
  yaw = -Math.PI / 2
  private vx = 0
  private vy = 0
  private vz = 0
  private phase = 0
  private air = false
  private swim = false
  mode: 'walk' | 'ride' | 'fly' | 'plane' | 'boat' = 'walk'
  private car: Car | null = null
  private planes: PlaneEnt[] = []
  private plane: PlaneEnt | null = null
  private boats: BoatEnt[] = []
  private boat: BoatEnt | null = null
  private boardPlane: PlaneEnt | null = null
  private boardBoat: BoatEnt | null = null
  private eatSpot: string | null = null
  private eatKind: 'mie' | 'kopi' | 'es' | null = null
  private eatTimer = 0
  private coffeeBoost = 0
  private thrust = 0
  jet = false
  private fuel = 100
  private refuel = false
  private jetItem = new THREE.Group()

  cy = -Math.PI / 2
  cp = 0.2
  private zoom = 1
  private hold = 0
  view = 0
  private camP = new THREE.Vector3()
  private camL = new THREE.Vector3()
  private camInit = false
  private shake = 0
  private shoulder = 0.55

  private coinMesh!: THREE.InstancedMesh
  private coins: { x: number; y: number; z: number; got: boolean }[] = []
  private coinN = 0
  private wallet = 10
  private eatAt: Record<WarungItem, number> = { mie: 0, kopi: 0, es: 0, sembako: 0 }
  private savedPos: { x: number; z: number; yaw: number } | null = null
  private isSoftwareGl = false
  private ball!: THREE.Mesh
  private bv = new THREE.Vector3()
  visited = new Set<string>()
  private place: Place | null = null
  private dest: Place | null = null
  private route: [number, number][] = []
  private routeT = 0
  private arrows!: THREE.InstancedMesh
  private beacon!: THREE.Mesh
  private toast = ''
  private toastKey = 0
  private hudT = 0
  private keys = new Set<string>()
  private grid = new Map<number, { o: OBB[]; c: Circ[] }>()
  private pts!: THREE.InstancedMesh
  private parts: { l: number; m: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; g: number }[] = []
  private pi = 0
  private mapCv: HTMLCanvasElement | null = null
  private board: Car | null = null
  private crash = 0
  private tapGate = 0

  constructor(private cv: HTMLCanvasElement, private onHud: (h: Hud) => void) {}

  async build(step: (p: number, s: string) => void) {
    const tick = async (p: number, s: string) => {
      step(p, s)
      await new Promise((f) => setTimeout(f, 24))
    }
    await tick(0.04, 'Membentuk garis pantai seluruh Bali')
    const probeInfo = (() => {
      try {
        const probeCanvas = document.createElement('canvas')
        const gl2 = probeCanvas.getContext('webgl2')
        const probe = gl2 || probeCanvas.getContext('webgl') || (probeCanvas.getContext('experimental-webgl') as WebGLRenderingContext | null)
        if (!probe) return { software: true, webgl2: false }
        const ext = probe.getExtension('WEBGL_debug_renderer_info')
        const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER))
        probe.getExtension('WEBGL_lose_context')?.loseContext()
        return { software: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu), webgl2: Boolean(gl2) }
      } catch {
        return { software: false, webgl2: false }
      }
    })()
    this.isSoftwareGl = probeInfo.software
    this.isWebGL2 = probeInfo.webgl2
    const isTv = new URLSearchParams(location.search).get('tv') === '1'
    const lowMem = ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 2
    const defaultQ: Quality = isTv || lowMem || !this.isWebGL2 || (navigator.hardwareConcurrency || 8) <= 4 ? 0 : 1
    let rawSave: string | null = null
    try { rawSave = localStorage.getItem(SAVE) } catch { /* penyimpanan tidak tersedia */ }
    const saved = parseSave(rawSave, new Set(PLACES.map((p) => p.id)), 0, defaultQ)
    this.visited = new Set(saved.visited)
    this.quality = saved.quality
    this.wallet = saved.wallet
    this.sfx.setMuted(saved.muted)
    this.jet = saved.hasJet
    this.fuel = saved.fuel
    this.time = saved.tod
    if (saved.lastX !== null && saved.lastZ !== null) {
      this.savedPos = { x: saved.lastX, z: saved.lastZ, yaw: saved.lastYaw }
    }
    const rendererOpts: THREE.WebGLRendererParameters = {
      canvas: this.cv,
      antialias: !this.isSoftwareGl && !isTv && this.isWebGL2,
      powerPreference: 'high-performance',
    }
    if (this.isWebGL2) {
      try {
        this.r = new THREE.WebGLRenderer(rendererOpts)
      } catch {
        this.isWebGL2 = false
        this.r = new THREE.WebGL1Renderer({ ...rendererOpts, antialias: false })
      }
    } else {
      this.r = new THREE.WebGL1Renderer(rendererOpts)
    }
    this.r.toneMapping = THREE.ACESFilmicToneMapping
    this.r.toneMappingExposure = 1.0
    this.r.shadowMap.enabled = !this.isSoftwareGl && this.isWebGL2
    this.r.shadowMap.type = THREE.PCFShadowMap
    if (this.isWebGL2) {
      try {
        this.pmrem = new THREE.PMREMGenerator(this.r)
      } catch {
        this.pmrem = null
      }
    }
    buildMap()

    await tick(0.18, 'Menghampar sawah, tebing, dan pasir')
    const s = this.scene
    buildTerrain(s)
    buildFarLand(s)
    this.sky = buildSky(s)
    buildSea(s, this.isWebGL2)
    this.envScene.add(new THREE.Mesh(this.sky.geometry, this.sky.material))
    s.add(this.hemi, this.sun, this.sun.target)
    s.fog = new THREE.Fog('#cfe2ee', 200, 1200)

    await tick(0.34, 'Mendirikan pura, GWK, dan bandara')
    const batch = new Batch()
    const w: World = (this.w = {
      scene: s, batch, cols: [], circs: [], trees: [], spots: [], parked: [], planes: [], boats: [], eatZones: [], tick: [], occ: [], fuel: [], jet: [], coins: [],
      pen: (x, y, z, ry = 0) => new Pen(batch, w.cols, x, y, z, ry),
      tree: (k, x, z, sc = 1, y) => {
        const gy = y ?? (inTerrace(x, z) ? groundAt(x, z) : terrainAt(x, z))
        w.trees.push({ k, x, y: gy, z, s: sc })
        if (k !== 'bush') w.circs.push({ x, z, r: (k === 'banyan' ? 1 : k === 'mangrove' ? 0.4 : 0.32) * sc, y1: gy + 8 * sc })
      },
    })
    buildLandmarks(w)
    await tick(0.56, 'Membangun kota, desa, dan jalan tol')
    buildCity(w)
    this.cells = batch.build(s)
    this.pools = poolMesh()
    s.add(this.pools)
    await tick(0.76, 'Menanam kelapa, kamboja, dan bakau')
    this.flora = new Flora(w)
    this.index()
    await tick(0.88, 'Mengundang warga dan wisatawan')
    this.people = new People(s, w.spots)
    this.garage = new Garage(s)
    for (const p of w.parked) if (!this.push(p.x, p.z, SPEC[p.kind].wid * 0.45, groundAt(p.x, p.z) + 0.1, 1.2, 0.5)[2]) this.addCar(p.kind, p.col, p.x, p.z, p.yaw)
    for (const pl of w.planes) {
      const model = buildPlaneModel(pl.kind, pl.stripe)
      model.group.position.set(pl.x, pl.y, pl.z)
      model.group.rotation.set(0, pl.yaw, 0, 'YXZ')
      s.add(model.group)
      this.planes.push({
        kind: pl.kind,
        model,
        x: pl.x,
        y: pl.y,
        z: pl.z,
        yaw: pl.yaw,
        pitch: 0,
        roll: 0,
        speed: 0,
        throttle: 0,
        propSpin: 0,
        wheelRot: 0,
        airborne: false,
      })
    }
    for (const bt of w.boats) {
      const group = buildBoatModel(bt.kind, bt.col)
      const by = Math.max(-0.12, groundAt(bt.x, bt.z) - 0.1)
      group.position.set(bt.x, by, bt.z)
      group.rotation.set(0, bt.yaw, 0, 'YXZ')
      s.add(group)
      this.boats.push({ kind: bt.kind, group, x: bt.x, y: by, z: bt.z, yaw: bt.yaw, pitch: 0, roll: 0, speed: 0, steer: 0 })
    }
    for (let i = 0; i < Q[2].traffic; i++) this.addTraffic()
    // Pastikan beberapa mobil sport memang melaju di jalan raya sejak awal
    for (let i = 0; i < 6; i++) {
      const c = this.blank('sport', '#f59e0b')
      c.parked = false
      this.cars.push(c)
      this.respawn(c, 30, 460)
      c.kind = 'sport'
      c.col.set(['#f59e0b', '#ef4444', '#1d4ed8', '#111827', '#f8fafc', '#7c3aed'][i])
      c.cruise = 21
      c.speed = 15
      this.sample(c, true)
    }
    this.props()
    // Pulihkan koin yang sudah pernah diambil dari localStorage
    if (saved.collectedCoins.length) {
      for (const idx of saved.collectedCoins) {
        if (idx >= 0 && idx < this.coins.length) this.coins[idx].got = true
      }
      this.coinN = this.coins.filter((c) => c.got).length
    }
    if (this.jet) this.jetItem.visible = false
    s.add(this.sz.group)
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }))
    s.add(this.blob)
    if (this.savedPos) {
      this.px = clamp(this.savedPos.x, X0 + 40, X1 - 40)
      this.pz = clamp(this.savedPos.z, Z0 + 40, Z1 - 40)
      this.py = Math.max(0.2, groundAt(this.px, this.pz))
      this.yaw = this.savedPos.yaw
      this.cy = this.yaw
      this.camInit = false
    } else {
      this.teleport('kuta', true)
    }
    this.setQuality(this.quality)
    await tick(0.96, 'Menyalakan matahari sore')
    this.environment(0)
    this.bind()
    this.resize()
    this.camera(0)
    // panaskan shader & buffer selagi layar pemuatan masih tampil
    this.frame(0.016)
    if (!this.isSoftwareGl) this.frame(0.016)
    step(1, 'Siap')
    this.say('Selamat datang di Bali & Nusa Penida! Skuter merah di sebelahmu siap dipakai')
  }

  // ------------------------------------------------------------------ util dunia
  private key(x: number, z: number) {
    return (Math.floor(x / 24) + 500) * 10000 + Math.floor(z / 24) + 500
  }
  private index() {
    const put = (x: number, z: number, R: number, f: (g: { o: OBB[]; c: Circ[] }) => void) => {
      for (let i = Math.floor((x - R) / 24); i <= Math.floor((x + R) / 24); i++)
        for (let j = Math.floor((z - R) / 24); j <= Math.floor((z + R) / 24); j++) {
          const k = (i + 500) * 10000 + j + 500
          let g = this.grid.get(k)
          if (!g) this.grid.set(k, (g = { o: [], c: [] }))
          f(g)
        }
    }
    for (const o of this.w.cols) put(o.x, o.z, Math.hypot(o.hw, o.hd) + 2, (g) => g.o.push(o))
    for (const c of this.w.circs) {
      // Pohon yang terlalu dekat dengan badan jalan tidak diberi tabrakan
      const r = nearestRoad(c.x, c.z, 24)
      if (r && r.dist < HALF[r.edge.kind] + 1.2) continue
      put(c.x, c.z, c.r + 2, (g) => g.c.push(c))
    }
  }
  /** lantai yang bisa dipijak dari ketinggian y */
  floor(x: number, z: number, y: number, step = 0.72) {
    let f = groundAt(x, z, y + step)
    const g = this.grid.get(this.key(x, z))
    if (g) for (const o of g.o) {
      if (o.y1 <= f || o.y1 > y + step) continue
      const dx = x - o.x, dz = z - o.z
      if (Math.abs(dx * o.c - dz * o.s) <= o.hw && Math.abs(dx * o.s + dz * o.c) <= o.hd) f = o.y1
    }
    return f
  }
  /** dorong lingkaran keluar dari tembok/pohon */
  private push(x: number, z: number, r: number, y: number, h = 1.9, step = 0.72): [number, number, boolean] {
    let hit = false
    for (let it = 0; it < 2; it++) {
      const g = this.grid.get(this.key(x, z))
      if (!g) break
      for (const o of g.o) {
        if (o.y1 <= y + step || o.y0 > y + h) continue
        const dx = x - o.x, dz = z - o.z
        const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c
        const qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hd, o.hd)
        let ex = lx - qx, ez = lz - qz
        const d2 = ex * ex + ez * ez
        if (d2 >= r * r) continue
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2), k = (r - d) / d
          ex *= k
          ez *= k
        } else {
          const ax = o.hw - Math.abs(lx), az = o.hd - Math.abs(lz)
          if (ax < az) {
            ex = Math.sign(lx || 1) * (ax + r)
            ez = 0
          } else {
            ex = 0
            ez = Math.sign(lz || 1) * (az + r)
          }
        }
        x += ex * o.c + ez * o.s
        z += -ex * o.s + ez * o.c
        hit = true
      }
      for (const c of g.c) {
        if (c.y1 < y) continue
        const dx = x - c.x, dz = z - c.z, R = c.r + r, d2 = dx * dx + dz * dz
        if (d2 >= R * R || d2 < 1e-6) continue
        const d = Math.sqrt(d2)
        x = c.x + (dx / d) * R
        z = c.z + (dz / d) * R
        hit = true
      }
    }
    return [x, z, hit]
  }

  private props() {
    // koin bergambar kamboja
    const g = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 20).rotateX(Math.PI / 2)
    this.coins = this.w.coins.map((c) => ({ x: c.x, z: c.z, y: (c.y ?? groundAt(c.x, c.z)) + 1, got: false }))
    this.coinMesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#ffc93a', metalness: 0.85, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.5 }), this.coins.length)
    this.coinMesh.frustumCulled = false
    this.scene.add(this.coinMesh)
    // jetpack di Pantai Kuta
    const steel = new THREE.MeshStandardMaterial({ color: '#d3dae2', metalness: 0.75, roughness: 0.25 }), red = new THREE.MeshStandardMaterial({ color: '#e2382f', roughness: 0.5 })
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.8, 6, 16), steel)
      a.position.x = s * 0.32
      a.castShadow = true
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 16), red)
      b.position.set(s * 0.32, 0.2, 0)
      this.jetItem.add(a, b)
    }
    const j = this.w.jet[0]
    this.jetItem.position.set(j.x, groundAt(j.x, j.z) + 1.3, j.z)
    this.scene.add(this.jetItem)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23e' }))
    ring.position.y = -1.1
    this.jetItem.add(ring)
    // bola
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 64
    const x = c.getContext('2d')!
    x.fillStyle = '#f6f6f2'
    x.fillRect(0, 0, 128, 64)
    x.fillStyle = '#17181c'
    for (let i = 0; i < 9; i++) {
      x.beginPath()
      x.arc((i % 3) * 43 + (i % 2) * 20 + 10, Math.floor(i / 3) * 22 + 10, 6.5, 0, TAU)
      x.fill()
    }
    const tx = new THREE.CanvasTexture(c)
    tx.colorSpace = THREE.SRGBColorSpace
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.4 }))
    this.ball.position.set(FIELD.x, FIELD.y + 0.3, FIELD.z)
    this.ball.castShadow = true
    this.scene.add(this.ball)
    // panah GPS di jalan
    const sh = new THREE.Shape()
    sh.moveTo(0, 1); sh.lineTo(1, -0.35); sh.lineTo(1, -1); sh.lineTo(0, 0.25); sh.lineTo(-1, -1); sh.lineTo(-1, -0.35)
    const ag = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).rotateY(Math.PI)
    this.arrows = new THREE.InstancedMesh(ag, new THREE.MeshBasicMaterial({ color: '#35d0ff', transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 26)
    this.arrows.frustumCulled = false
    this.arrows.count = 0
    this.scene.add(this.arrows)
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 120, 24, 1, true).translate(0, 60, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float h; void main(){ h = position.y / 120.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(vec3(.15, .75, 1.) * pow(1. - h, 2.2) * .7, 1.); }',
    }))
    this.beacon.visible = false
    this.scene.add(this.beacon)
    // partikel
    this.pts = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.6 }), 110)
    this.pts.frustumCulled = false
    const m = new THREE.Matrix4().makeScale(0, 0, 0)
    for (let i = 0; i < 110; i++) {
      this.pts.setMatrixAt(i, m)
      this.pts.setColorAt(i, new THREE.Color(1, 1, 1))
      this.parts.push({ l: 0, m: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, g: 0 })
    }
    this.scene.add(this.pts)
  }
  private puff(x: number, y: number, z: number, n: number, col: string, pw: number, size = 0.18, g = 2) {
    const c = new THREE.Color(col)
    for (let i = 0; i < n; i++) {
      const p = this.parts[this.pi]
      p.x = x; p.y = y; p.z = z
      p.vx = (Math.random() - 0.5) * pw; p.vz = (Math.random() - 0.5) * pw; p.vy = Math.random() * pw * 0.7
      p.l = p.m = 0.5 + Math.random() * 0.5
      p.s = size * (0.6 + Math.random() * 0.8)
      p.g = g
      this.pts.setColorAt(this.pi, c)
      this.pi = (this.pi + 1) % 110
    }
    this.pts.instanceColor!.needsUpdate = true
  }

  // ------------------------------------------------------------------ kendaraan
  private blank(kind: VKind, col: string): Car {
    return { kind, col: new THREE.Color(col), x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, speed: 0, steer: 0, spin: 0, brake: 0, parked: true, e: edges[0], dir: 1, s: 0, lane: 2, cruise: 10, j: null, next: null, nd: 1, stuck: 0, ghost: 0, honk: 0 }
  }
  private addCar(kind: VKind, col: string, x: number, z: number, yaw: number) {
    const c = this.blank(kind, col)
    c.x = x
    c.z = z
    c.yaw = yaw
    c.y = this.floor(x, z, groundAt(x, z) + 0.4)
    this.settle(c, 1)
    this.cars.push(c)
    return c
  }
  private addTraffic() {
    const c = this.blank('mpv', '#fff')
    c.parked = false
    this.cars.push(c)
    this.respawn(c, 30, 460)
  }
  private lane(c: Car, e: Edge) {
    const bike = c.kind === 'rider', big = c.kind === 'bus' || c.kind === 'truck'
    if (e.kind === 'tol') return bike ? 10.6 : big || Math.random() < 0.5 ? 6.7 : 2.9
    if (e.kind === 'raya') return bike ? 6.6 : big || Math.random() < 0.5 ? 5.9 : 2.2
    return bike ? 3.1 : 2.25
  }
  private respawn(c: Car, rmin: number, rmax: number) {
    for (let k = 0; k < 40; k++) {
      const e = edges[Math.floor(Math.random() * edges.length)]
      const i = 3 + Math.floor(Math.random() * (e.n - 6))
      const d = Math.hypot(e.x[i] - this.px, e.z[i] - this.pz)
      if (d < rmin || d > rmax) continue
      if (this.cars.some((o) => o !== c && !o.parked && (o.x - e.x[i]) ** 2 + (o.z - e.z[i]) ** 2 < 196)) continue
      const u = Math.random()
      c.kind = u < 0.42 ? 'rider' : u < 0.6 ? 'mpv' : u < 0.7 ? 'suv' : u < 0.8 ? 'taxi' : u < 0.87 ? 'pickup' : u < 0.91 ? 'vw' : u < 0.96 ? 'truck' : 'bus'
      if (e.kind === 'jalan' && (c.kind === 'bus' || c.kind === 'truck') && Math.random() < 0.6) c.kind = 'mpv'
      // Mobil sport juga melaju di jalan raya & tol
      if ((e.kind === 'raya' || e.kind === 'tol') && Math.random() < 0.18) c.kind = 'sport'
      const pal = c.kind === 'sport' ? ['#f59e0b', '#ef4444', '#1d4ed8', '#111827', '#f8fafc', '#7c3aed', '#22c55e'] : c.kind === 'taxi' ? ['#58b4ee'] : c.kind === 'vw' ? ['#e9a43a', '#4db6ac', '#ef5b50', '#f2ead6'] : c.kind === 'bus' ? ['#f4f1ea', '#e8eef2', '#2f7f8c'] : c.kind === 'rider' ? ['#c62828', '#1f2630', '#f1efe9', '#1c6fb5', '#e8b12e', '#7a8a5a'] : ['#f2f3f4', '#c9ced3', '#2a2f36', '#8c1f24', '#1d3f6e', '#7d868f', '#e9e4d8', '#5b6b5f']
      c.col.set(pal[Math.floor(Math.random() * pal.length)])
      c.e = e
      c.dir = Math.random() < 0.5 ? 1 : -1
      c.s = e.s[i]
      c.lane = this.lane(c, e)
      c.cruise = (e.kind === 'tol' ? 21 : e.kind === 'raya' ? 14 : 10) * (0.85 + Math.random() * 0.3) * (c.kind === 'bus' || c.kind === 'truck' ? 0.8 : c.kind === 'rider' ? 0.95 : 1)
      c.speed = c.cruise * 0.8
      c.j = null
      c.stuck = c.ghost = 0
      this.sample(c, true)
      return
    }
    c.x = 99999
  }
  /** posisi & arah kendaraan pada ruas */
  private edgePose(e: Edge, s: number, dir: number, lane: number, out: THREE.Vector3) {
    const f = clamp((s / e.len) * (e.n - 1), 0, e.n - 1.001), i = Math.floor(f), t = f - i
    const tx = lerp(e.tx[i], e.tx[i + 1], t) * dir, tz = lerp(e.tz[i], e.tz[i + 1], t) * dir
    // Indonesia melaju di kiri: kiri = (tz, -tx)
    out.set(lerp(e.x[i], e.x[i + 1], t) + tz * lane, lerp(e.y[i], e.y[i + 1], t), lerp(e.z[i], e.z[i + 1], t) - tx * lane)
    return { yaw: Math.atan2(tx, tz), pitch: -Math.atan2((e.y[i + 1] - e.y[i]) * dir, e.len / (e.n - 1)) }
  }
  private sample(c: Car, snap = false) {
    const v = new THREE.Vector3()
    const p = this.edgePose(c.e, c.s, c.dir, c.lane, v)
    c.x = v.x
    c.y = v.y
    c.z = v.z
    c.yaw = snap ? p.yaw : angLerp(c.yaw, p.yaw, 0.35)
    c.pitch = p.pitch
    c.roll = 0
  }
  private traffic(dt: number) {
    const n = Q[this.quality].traffic
    let k = 0
    const act = this.cars.filter((c) => !c.parked && c !== this.car)
    for (const c of act) {
      if (k++ >= n) {
        c.x = 99999
        continue
      }
      const dp = Math.hypot(c.x - this.px, c.z - this.pz)
      if (dp > 520) {
        this.respawn(c, 170, 430)
        continue
      }
      c.honk -= dt
      c.ghost -= dt
      let want = c.cruise
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), L = SPEC[c.kind].len / 2
      const see = (x: number, z: number, y: number, r: number, sp: number, yaw?: number) => {
        const dx = x - c.x, dz = z - c.z
        const a = dx * fx + dz * fz
        if (a < 0.4 || a > 34 || Math.abs(y - c.y) > 4) return 99
        if (yaw !== undefined && Math.cos(yaw - c.yaw) < -0.35) return 99
        if (Math.abs(dx * fz - dz * fx) > SPEC[c.kind].wid / 2 + r) return 99
        const gap = a - L - 2.2
        want = Math.min(want, Math.max(0, gap * 1.1 + sp * 0.55 - 1.4))
        return gap
      }
      if (c.ghost < 0) for (const o of this.cars) if (o !== c && o.x < 9e4 && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 1300) see(o.x - Math.sin(o.yaw) * SPEC[o.kind].len * 0.4, o.z - Math.cos(o.yaw) * SPEC[o.kind].len * 0.4, o.y, SPEC[o.kind].wid / 2 + 0.15, Math.max(0, o.speed), o.parked ? undefined : o.yaw)
      if (this.mode === 'walk' || (this.mode === 'plane' && !this.plane?.airborne)) {
        const g = see(this.px, this.pz, this.py, this.plane ? 2.5 : 0.9, 0)
        if (g < 7 && want < 1 && c.honk < 0) {
          c.honk = 5
          if (dp < 40) this.sfx.horn()
        }
      }
      // melambat di tikungan & simpang
      const rest = c.dir > 0 ? c.e.len - c.s : c.s
      if (c.j) want = Math.min(want, 6.5)
      else if (rest < nodes[c.dir > 0 ? c.e.b : c.e.a].r + 24) want = Math.min(want, 8.5)
      const acc = want > c.speed ? 4 : 13
      c.speed = want > c.speed ? Math.min(want, c.speed + acc * dt) : Math.max(want, c.speed - acc * dt)
      c.brake += ((want < c.speed - 0.4 || c.speed < 0.4 ? 1 : 0) - c.brake) * damp(12, dt)
      c.stuck = c.speed < 0.3 ? c.stuck + dt : 0
      if (c.stuck > 6 + Math.random() * 4) {
        c.stuck = 0
        c.ghost = 2.5
      }
      const st = c.speed * dt
      c.spin += st / SPEC[c.kind].r
      const y0 = c.yaw
      if (c.j) {
        c.j.u += st / c.j.len
        const u = Math.min(1, c.j.u), { a, c: q, b } = c.j
        const ox = c.x, oz = c.z
        c.x = (1 - u) ** 2 * a.x + 2 * u * (1 - u) * q.x + u * u * b.x
        c.z = (1 - u) ** 2 * a.z + 2 * u * (1 - u) * q.z + u * u * b.z
        c.y = lerp(a.y, b.y, u) + 0.03
        // memutari patung di tengah simpang
        const nd = nodes[c.dir > 0 ? c.e.b : c.e.a]
        if (STATUES.includes(nd.id)) {
          const rx = c.x - nd.x, rz = c.z - nd.z, rr = Math.hypot(rx, rz) || 1, mn = 4.6 + SPEC[c.kind].wid / 2
          if (rr < mn) {
            c.x = nd.x + (rx / rr) * mn
            c.z = nd.z + (rz / rr) * mn
          }
        }
        if (Math.hypot(c.x - ox, c.z - oz) > 0.002) c.yaw = angLerp(c.yaw, Math.atan2(2 * (1 - u) * (q.x - a.x) + 2 * u * (b.x - q.x), 2 * (1 - u) * (q.z - a.z) + 2 * u * (b.z - q.z)), 0.5)
        c.pitch *= 0.9
        if (u >= 1) {
          c.e = c.next!
          c.dir = c.nd
          c.lane = c.lane
          const r = nodes[c.dir > 0 ? c.e.a : c.e.b].r * 0.95
          c.s = c.dir > 0 ? r : c.e.len - r
          c.j = null
        }
      } else {
        c.s += st * c.dir
        const id = c.dir > 0 ? c.e.b : c.e.a, nd = nodes[id], r = nd.r * 0.95
        if (c.dir > 0 ? c.s > c.e.len - r : c.s < r) {
          const opt = nd.edges.filter((e) => e !== c.e)
          const nx = opt.length ? opt[Math.floor(Math.random() * opt.length)] : c.e
          const dir = nx === c.e ? -c.dir : nx.a === id ? 1 : -1
          const a = new THREE.Vector3(), b = new THREE.Vector3()
          const pa = this.edgePose(c.e, c.s, c.dir, c.lane, a)
          const ln = this.lane(c, nx)
          const pb = this.edgePose(nx, dir > 0 ? r : nx.len - r, dir, ln, b)
          // titik kendali: perpotongan kedua garis arah
          const ax = Math.sin(pa.yaw), az = Math.cos(pa.yaw), bx = Math.sin(pb.yaw), bz = Math.cos(pb.yaw)
          const det = ax * bz - az * bx
          let u = a.distanceTo(b) * 0.5
          if (Math.abs(det) > 0.2) u = clamp(((b.x - a.x) * bz - (b.z - a.z) * bx) / det, 1, nd.r * 2.4)
          c.j = { a, b, c: new THREE.Vector3(a.x + ax * u, a.y, a.z + az * u), u: 0, len: Math.max(3, a.distanceTo(b) * 1.12) }
          c.next = nx
          c.nd = dir
          c.lane = ln
        } else this.sample(c)
      }
      const dy = wrap(c.yaw - y0) / Math.max(dt, 0.004)
      c.steer = clamp(dy * 0.7, -1, 1)
      if (c.kind === 'rider') c.roll = lerp(c.roll, clamp(-dy * c.speed * 0.05, -0.4, 0.4), damp(6, dt))
    }
  }
  /** sesuaikan ketinggian & kemiringan dengan permukaan */
  private settle(c: Car, k: number) {
    const s = SPEC[c.kind], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), L = s.len * 0.32, W = s.wid * 0.42
    const g = (a: number, b: number) => this.floor(c.x + fx * a + fz * b, c.z + fz * a - fx * b, c.y + 0.35, 0.5)
    const f = g(L, 0), b = g(-L, 0)
    const p = -Math.atan2(f - b, L * 2)
    c.pitch = lerp(c.pitch, clamp(p, -0.7, 0.7), k)
    if (c.kind !== 'scooter') {
      const l = g(0, W), r = g(0, -W)
      c.roll = lerp(c.roll, clamp(Math.atan2(l - r, W * 2), -0.4, 0.4), k)
    }
    return Math.max((f + b) / 2, g(0, 0) - 0.02)
  }

  // ------------------------------------------------------------------ aksi
  say(s: string) {
    this.toast = s
    this.toastKey++
    this.hudT = 0
  }
  jump() {
    this.sfx.unlock()
    if (this.mode === 'walk' && !this.air) {
      this.vy = 7.6
      this.air = true
      this.py += 0.05
    }
  }
  horn() {
    this.sfx.unlock()
    if (this.car) this.sfx.horn()
  }
  eatAtWarung(item: WarungItem) {
    this.sfx.unlock()
    const res = applyWarungPurchase(item, {
      wallet: this.wallet,
      hasJet: this.jet,
      fuel: this.fuel,
      coffeeBoost: this.coffeeBoost,
      lastEatSec: this.eatAt[item],
      nowSec: this.t,
    })
    if (!res.ok) {
      this.sfx.click()
      this.say(res.message)
      this.hudT = 0
      return
    }
    this.eatAt[item] = this.t
    this.wallet = res.wallet
    this.fuel = res.fuel
    this.coffeeBoost = res.coffeeBoost
    this.sfx.eat(item)
    // Hadap ke arah duduk warung terdekat
    let bestEz = this.w.eatZones[0]
    let bestD = Infinity
    for (const ez of this.w.eatZones) {
      const d = Math.hypot(ez.x - this.px, ez.z - this.pz)
      if (d < bestD) { bestD = d; bestEz = ez }
    }
    if (bestEz && bestD < bestEz.r + 3) {
      this.yaw = bestEz.seatYaw
    }
    if (item === 'mie') {
      this.eatKind = 'mie'
      this.eatTimer = 2.8
      this.puff(this.px, this.py + 1.5, this.pz, 10, '#ffd84f', 4, 0.14, 4)
    } else if (item === 'kopi') {
      this.eatKind = 'kopi'
      this.eatTimer = 2.6
      this.puff(this.px, this.py + 1.5, this.pz, 8, '#f1e6d2', 3, 0.15, -1)
    } else if (item === 'es') {
      this.eatKind = 'es'
      this.eatTimer = 2.6
      this.puff(this.px, this.py + 1.5, this.pz, 10, '#7fe7ff', 4, 0.15, 2)
    } else {
      this.eatKind = 'kopi'
      this.eatTimer = 1.6
      this.puff(this.px, this.py + 1.5, this.pz, 12, '#4ade80', 4, 0.16, 4)
    }
    this.say(res.message)
    this.save()
    this.hudT = 0
  }

  toggleJet() {
    this.sfx.unlock()
    if (this.mode === 'ride' || this.mode === 'plane' || this.mode === 'boat') return this.say('Turun dari kendaraan dulu')
    if (!this.jet) {
      this.setDest('kuta')
      return this.say('Jetpack ada di Pantai Kuta, dekat menara penjaga')
    }
    if (this.mode === 'fly') {
      this.mode = 'walk'
      this.air = true
      this.sfx.setJet(false)
    } else if (this.fuel < 4) this.say('Bahan bakar habis. Isi di SPBU atau Pantai Kuta')
    else {
      this.mode = 'fly'
      this.vy = 6
      this.py += 0.1
      this.sfx.pickup()
      this.puff(this.px, this.py, this.pz, 10, '#f1e6d2', 5, 0.3)
    }
  }
  boardOrExit() {
    this.sfx.unlock()
    if (this.car) {
      const c = this.car
      if (Math.abs(c.speed) > 9) return this.say('Pelankan kendaraan dulu')
      this.car = null
      this.mode = 'walk'
      c.speed = c.steer = 0
      c.parked = true
      c.brake = 0
      if (c.kind === 'scooter') c.roll = 0.12
      // turun di sisi kiri
      const o = SPEC[c.kind].wid / 2 + 0.95
      const [x, z] = this.push(c.x + Math.cos(c.yaw) * o, c.z - Math.sin(c.yaw) * o, 0.5, c.y)
      this.px = x
      this.pz = z
      this.py = this.floor(x, z, c.y + 0.4)
      this.vx = this.vz = this.vy = 0
      this.air = false
      this.sfx.setEngine(false, 0)
      this.sfx.click()
      return
    }
    if (this.plane) {
      const p = this.plane
      if (p.airborne && p.y - this.floor(p.x, p.z, p.y + 1) > 2.2) return this.say('Daratan dulu pesawatnya sebelum turun!')
      if (Math.abs(p.speed) > 12) return this.say('Pelankan pesawat dulu sebelum turun')
      this.plane = null
      this.mode = 'walk'
      p.speed = 0
      p.throttle = 0
      p.airborne = false
      p.pitch = p.roll = 0
      const sx = p.kind === 'jet' ? 3.4 : 2.1
      const [x, z] = this.push(p.x + Math.cos(p.yaw) * sx, p.z - Math.sin(p.yaw) * sx, 0.5, p.y)
      this.px = x
      this.pz = z
      this.py = this.floor(x, z, p.y + 1)
      this.vx = this.vz = this.vy = 0
      this.air = false
      this.sfx.setEngine(false, 0)
      this.sfx.setJet(false)
      this.sfx.click()
      return
    }
    if (this.boat) {
      const b = this.boat
      if (Math.abs(b.speed) > 8) return this.say('Pelankan perahu dulu sebelum turun')
      this.boat = null
      this.mode = 'walk'
      b.speed = b.steer = 0
      const ox = b.x + Math.cos(b.yaw) * 2.5, oz = b.z - Math.sin(b.yaw) * 2.5
      this.px = ox
      this.pz = oz
      this.py = this.floor(ox, oz, b.y + 1)
      this.vx = this.vz = this.vy = 0
      this.sfx.setEngine(false, 0)
      this.sfx.click()
      return
    }

    if (this.mode !== 'walk') return
    if (this.boardPlane) {
      const p = this.boardPlane
      this.plane = p
      this.mode = 'plane'
      this.hold = 0
      this.eatKind = null
      this.eatTimer = 0
      this.sfx.pickup()
      this.say(`Naik ${PLANE_SPEC[p.kind].label}! Tekan Gas lalu Naik untuk lepas landas`)
      return
    }
    if (this.boardBoat) {
      const b = this.boardBoat
      this.boat = b
      this.mode = 'boat'
      this.hold = 0
      this.eatKind = null
      this.eatTimer = 0
      this.sfx.pickup()
      this.say(`Naik ${BOAT_SPEC[b.kind].label}! Jelajahi perairan Bali`)
      return
    }
    const c = this.board
    if (!c) return
    if (!c.parked) {
      c.parked = true
      c.j = null
      if (c.kind === 'rider') c.kind = 'scooter'
      this.addTraffic()
      this.say(`${SPEC[c.kind].label} ini kamu pinjam dulu ya!`)
    }
    this.car = c
    this.mode = 'ride'
    c.roll = 0
    this.hold = 0
    this.eatKind = null
    this.eatTimer = 0
    this.sfx.pickup()
  }
  cycleView() {
    this.view = (this.view + 1) % 4
    this.zoom = 1
    this.cp = this.view === 2 ? 0.75 : 0.2
    this.sfx.click()
    this.say(['Kamera: Dekat', 'Kamera: Jauh', 'Kamera: Udara', 'Kamera: Orang pertama'][this.view])
    this.hudT = 0
  }
  mute() {
    this.sfx.unlock()
    this.sfx.setMuted(!this.sfx.muted)
    this.save()
    this.hudT = 0
  }
  setDest(id: string | null) {
    this.dest = id ? placeById(id) : null
    this.route = []
    this.routeT = 0
    this.hudT = 0
    if (this.dest) this.say(`GPS menuju ${this.dest.name}`)
  }
  teleport(id: string, silent = false) {
    const p = placeById(id)
    if (this.car) {
      this.car.x = p.ax
      this.car.z = p.az
      this.car.y = groundAt(p.ax, p.az)
      this.car.yaw = p.yaw
      this.car.speed = 0
    }
    if (this.plane) {
      this.plane.speed = this.plane.throttle = 0
      this.plane.airborne = false
      this.plane = null
      this.mode = 'walk'
    }
    if (this.boat) {
      this.boat.speed = 0
      this.boat = null
      this.mode = 'walk'
    }
    if (this.mode === 'fly') this.mode = 'walk'
    this.px = p.ax
    this.pz = p.az
    this.py = this.floor(p.ax, p.az, groundAt(p.ax, p.az) + 1, 3)
    this.yaw = this.cy = p.yaw
    this.vx = this.vy = this.vz = 0
    this.camInit = false
    this.hold = 0
    this.sz.group.position.set(this.px, this.py, this.pz)
    for (const c of this.cars) if (!c.parked) this.respawn(c, 26, 430)
    if (!silent) this.say(`Tiba di ${p.name}`)
    if (this.dest?.id === id) this.setDest(null)
  }
  setQuality(q: Quality) {
    this.quality = q
    const c = Q[q]
    this.dpr = Math.min(window.devicePixelRatio || 1, c.dpr)
    this.r.setPixelRatio(this.dpr)
    this.sun.castShadow = c.shadow > 0
    if (c.shadow && this.sun.shadow.mapSize.x !== c.shadow) {
      this.sun.shadow.mapSize.set(c.shadow, c.shadow)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
    const sc = this.sun.shadow.camera, R = q === 2 ? 58 : 46
    sc.left = sc.bottom = -R
    sc.right = sc.top = R
    sc.near = 10
    sc.far = 420
    sc.updateProjectionMatrix()
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.06
    this.flora.grassOn = c.grass
    this.flora.near = [45, 62, 85][q]
    this.fpsAcc = this.fpsN = 0
    this.save()
    this.resize()
  }
  private save() {
    try {
      const collectedCoins: number[] = []
      for (let i = 0; i < this.coins.length; i++) if (this.coins[i].got) collectedCoins.push(i)
      localStorage.setItem(
        SAVE,
        JSON.stringify({
          v: 2,
          visited: [...this.visited],
          collectedCoins,
          wallet: this.wallet,
          quality: this.quality,
          muted: this.sfx.muted,
          hasJet: this.jet,
          fuel: Math.round(this.fuel),
          tod: Number(this.time.toFixed(4)),
          lastX: Math.round(this.px * 10) / 10,
          lastZ: Math.round(this.pz * 10) / 10,
          lastYaw: Number(this.yaw.toFixed(3)),
          lastPlaceId: this.place?.id ?? 'kuta',
        }),
      )
    } catch { /* abaikan */ }
  }
  resetProgress() {
    this.visited.clear()
    for (const c of this.coins) c.got = false
    this.coinN = 0
    this.wallet = 10
    this.jet = false
    this.fuel = 100
    this.coffeeBoost = 0
    this.jetItem.visible = true
    this.eatAt = { mie: 0, kopi: 0, es: 0, sembako: 0 }
    this.dest = null
    this.route = []
    this.teleport('kuta', true)
    try { localStorage.removeItem(SAVE) } catch { /* abaikan */ }
    this.say('Progres telah direset ke awal di Pantai Kuta')
    this.hudT = 0
  }

  // ------------------------------------------------------------------ input
  private cid: number | null = null
  private clx = 0
  private cly = 0
  private bind() {
    window.addEventListener('keydown', this.kd)
    window.addEventListener('keyup', this.ku)
    window.addEventListener('blur', this.blur)
    window.addEventListener('resize', this.resize)
    document.addEventListener('visibilitychange', this.vis)
    this.cv.addEventListener('pointerdown', this.pd)
    window.addEventListener('pointermove', this.pm)
    window.addEventListener('pointerup', this.pu)
    window.addEventListener('pointercancel', this.pu)
    this.cv.addEventListener('wheel', this.wh, { passive: false })
  }
  private kd = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase()
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault()
    if (!e.repeat && this.on) {
      if (k === 'e' || k === 'enter') this.boardOrExit()
      if (k === ' ' && this.mode === 'walk') this.jump()
      if (k === 'j') this.toggleJet()
      if (k === 'c') this.cycleView()
      if (k === 'h') this.horn()
      if (k === 'm') this.mute()
    }
    this.keys.add(k)
  }
  private ku = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())
  private blur = () => this.keys.clear()
  private vis = () => {
    this.last = performance.now()
    if (document.hidden) this.sfx.suspend()
    else if (this.on) this.sfx.unlock()
  }
  private pd = (e: PointerEvent) => {
    this.sfx.unlock()
    if (this.cid !== null) return
    this.cid = e.pointerId
    ;[this.clx, this.cly] = toLocal(e.clientX, e.clientY)
  }
  private pm = (e: PointerEvent) => {
    if (e.pointerId !== this.cid) return
    const [x, y] = toLocal(e.clientX, e.clientY)
    this.cy = wrap(this.cy - (x - this.clx) * 0.0062)
    this.cp = clamp(this.cp + (y - this.cly) * 0.0042, -0.42, 1.25)
    this.clx = x
    this.cly = y
    this.hold = 2.4
  }
  private pu = (e: PointerEvent) => {
    if (e.pointerId === this.cid) this.cid = null
  }
  private wh = (e: WheelEvent) => {
    e.preventDefault()
    this.zoom = clamp(this.zoom + e.deltaY * 0.001, 0.6, 2.4)
  }
  resize = () => {
    if (!this.r) return
    const w = this.cv.clientWidth || 844, h = this.cv.clientHeight || 390
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
    this.r.setSize(w, h, false)
  }

  // ------------------------------------------------------------------ putaran utama
  start() {
    this.on = true
    this.last = performance.now()
    const scheduleNext = () => {
      if (!this.on) return
      if (this.isSoftwareGl && this.isWebGL2 && this.r) {
        const gl = this.r.getContext() as WebGL2RenderingContext
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        gl.flush()
        const poll = () => {
          if (!this.on) {
            if (sync) gl.deleteSync(sync)
            return
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS)
          if (state === gl.UNSIGNALED) {
            this.raf = window.setTimeout(poll, 6)
          } else {
            if (sync) gl.deleteSync(sync)
            this.raf = window.setTimeout(() => f(performance.now()), 80)
          }
        }
        this.raf = window.setTimeout(poll, 6)
      } else {
        this.raf = requestAnimationFrame(f)
      }
    }
    const f = (now: number) => {
      if (!this.on) return
      const dt = clamp((now - this.last) / 1000, 0.001, 0.05)
      if (!this.isSoftwareGl) this.adapt((now - this.last) / 1000)
      this.last = now
      this.frame(dt)
      scheduleNext()
    }
    scheduleNext()
  }
  pause() {
    this.on = false
    cancelAnimationFrame(this.raf)
    clearTimeout(this.raf)
    this.sfx.setEngine(false, 0)
    this.sfx.setJet(false)
    this.sfx.suspend()
    this.save()
    this.input.x = this.input.y = 0
    this.gas = this.brake = this.up = this.down = false
  }
  destroy() {
    this.pause()
    window.removeEventListener('keydown', this.kd)
    window.removeEventListener('keyup', this.ku)
    window.removeEventListener('blur', this.blur)
    window.removeEventListener('resize', this.resize)
    document.removeEventListener('visibilitychange', this.vis)
    window.removeEventListener('pointermove', this.pm)
    window.removeEventListener('pointerup', this.pu)
    window.removeEventListener('pointercancel', this.pu)
    // Bersihkan seluruh resource WebGL agar tidak terjadi memory leak
    const mats = new Set<THREE.Material>()
    const geos = new Set<THREE.BufferGeometry>()
    this.scene.traverse((obj) => {
      const m = obj as THREE.Mesh
      if (m.geometry) geos.add(m.geometry)
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((x) => mats.add(x))
        else mats.add(m.material)
      }
    })
    geos.forEach((g) => g.dispose())
    mats.forEach((mat) => {
      const std = mat as THREE.MeshStandardMaterial
      std.map?.dispose()
      std.normalMap?.dispose()
      std.roughnessMap?.dispose()
      std.dispose()
    })
    this.scene.environment?.dispose()
    this.pmrem?.dispose()
    this.r?.dispose()
  }
  /** turunkan resolusi bila perangkat kewalahan */
  private adapt(d: number) {
    if (d > 0.5) return
    this.fpsAcc += d
    this.fpsN++
    if (this.fpsAcc < 4) return
    const fps = this.fpsN / this.fpsAcc
    this.fpsAcc = this.fpsN = 0
    if (fps >= 26) return
    if (this.dpr > 0.95) {
      this.dpr = Math.max(0.9, this.dpr - 0.25)
      this.r.setPixelRatio(this.dpr)
      this.resize()
    } else if (this.quality > 0) {
      this.setQuality((this.quality - 1) as Quality)
      this.say('Kualitas grafis diturunkan supaya lebih lancar')
    }
  }
  frame(dt: number) {
    this.step(dt)
    this.r.render(this.scene, this.cam)
  }
  step(dt: number) {
    this.t += dt
    this.time = (this.time + dt / 840) % 1
    this.crash -= dt
    this.move(dt)
    this.traffic(dt)
    this.world(dt)
    this.camera(dt)
    this.environment(dt)
    const far = Q[this.quality].far
    this.garage.draw(this.cars, this.px, this.pz, Math.min(420, far * 0.6), this.night)
    this.people.update(dt, this.t, this.px, this.py, this.pz, this.car ? Math.abs(this.car.speed) : 0, far * 0.16 + 32)
    this.flora.update(this.px, this.pz, far, this.t, this.cy)
    for (const c of this.cells) c.group.visible = Math.hypot(c.x - this.px, c.z - this.pz) < (c.fine ? 85 + far * 0.13 : far * 0.92 + 230)
    this.hudT -= dt
    if (this.hudT <= 0) {
      this.hudT = 0.1
      this.hud()
    }
  }
  /** akses untuk uji otomatis */
  near = nearestRoad
  nodes = () => nodes
  edgesAll = () => edges
  places = PLACES
  route2 = findRoute
  ta = terrainAt
  get pave() {
    return TX.pave().map
  }
  info() {
    return { calls: this.r.info.render.calls, tris: this.r.info.render.triangles, geos: this.r.info.memory.geometries, trees: this.flora.count, cars: this.cars.length, people: this.people.mesh.count, pos: [this.px, this.py, this.pz].map((v) => +v.toFixed(1)) }
  }

  private stick() {
    let x = this.input.x, y = this.input.y
    const k = this.keys
    if (k.has('a') || k.has('arrowleft')) x -= 1
    if (k.has('d') || k.has('arrowright')) x += 1
    if (k.has('w') || k.has('arrowup')) y -= 1
    if (k.has('s') || k.has('arrowdown')) y += 1
    const l = Math.hypot(x, y)
    return l > 1 ? [x / l, y / l] : [x, y]
  }
  private move(dt: number) {
    const [ix, iy] = this.stick()
    if (this.mode === 'ride' && this.car) return this.drive(dt, ix, iy)
    if (this.mode === 'plane' && this.plane) return this.flyPlane(dt, ix, iy)
    if (this.mode === 'boat' && this.boat) return this.sailBoat(dt, ix, iy)
    this.coffeeBoost = Math.max(0, this.coffeeBoost - dt)
    if (this.eatTimer > 0) {
      this.eatTimer -= dt
      if (this.eatTimer <= 0) this.eatKind = null
    }
    const mag = Math.hypot(ix, iy)
    if (mag > 0.2 && this.eatTimer > 0 && this.eatTimer < 2.2) {
      this.eatTimer = 0
      this.eatKind = null
    }
    const f = this.cy
    const wx = Math.sin(f) * -iy - Math.cos(f) * ix, wz = Math.cos(f) * -iy + Math.sin(f) * ix
    const run = this.run || this.keys.has('shift') || mag > 0.93
    if (this.mode === 'fly') {
      const sp = run ? 26 : 17
      this.vx += (wx * sp - this.vx) * damp(2.6, dt)
      this.vz += (wz * sp - this.vz) * damp(2.6, dt)
      const up = this.up || this.keys.has(' '), dn = this.down || this.keys.has('f')
      this.vy += ((up ? 11 : dn ? -11 : Math.sin(this.t * 2) * 0.35) - this.vy) * damp(3.4, dt)
      this.thrust = up ? 1 : dn ? 0.25 : 0.5 + mag * 0.2
      this.fuel = Math.max(0, this.fuel - (up ? 1.7 : 1.1) * dt)
      this.py = Math.min(260, this.py + this.vy * dt)
      ;[this.px, this.pz] = this.push(this.px + this.vx * dt, this.pz + this.vz * dt, 0.6, this.py)
      if (mag > 0.1) this.yaw = angLerp(this.yaw, Math.atan2(this.vx, this.vz), damp(6, dt))
      const fl = Math.max(this.floor(this.px, this.pz, this.py + 0.2), -0.7)
      if (Math.random() < dt * 26) this.puff(this.px, this.py + 0.4, this.pz, 1, '#efe7da', 2, 0.2, -1)
      if (this.py <= fl) {
        this.py = fl
        if (dn || this.vy < -3) {
          this.mode = 'walk'
          this.air = false
          this.vy = 0
          this.sfx.land()
        } else this.vy = Math.max(0, this.vy)
      }
      if (this.fuel <= 0) {
        this.mode = 'walk'
        this.air = true
        this.say('Bahan bakar habis!')
      }
      this.sfx.setJet(this.mode === 'fly')
    } else {
      this.thrust = 0
      this.sfx.setJet(false)
      const sp = (this.swim ? 2.6 : run ? 7.6 : 3.4) * (this.coffeeBoost > 0 ? 1.45 : 1)
      const k = damp(this.air ? 2.2 : 11, dt)
      this.vx += (wx * sp - this.vx) * k
      this.vz += (wz * sp - this.vz) * k
      let nx = this.px + this.vx * dt, nz = this.pz + this.vz * dt
      // lereng terjal tidak bisa dipanjat
      const here = this.floor(this.px, this.pz, this.py)
      const ahead = groundAt(nx + this.vx * 0.06, nz + this.vz * 0.06, this.py + 0.7)
      const run2 = Math.hypot(this.vx, this.vz) * (dt + 0.06)
      if (!this.swim && ahead - here > run2 * 1.25 + 0.06 && this.floor(nx, nz, this.py) === groundAt(nx, nz, this.py + 0.7)) {
        nx = this.px
        nz = this.pz
        this.vx *= 0.3
        this.vz *= 0.3
      }
      ;[nx, nz] = this.push(nx, nz, 0.48, this.py)
      this.px = nx
      this.pz = nz
      const fl = this.floor(nx, nz, this.py)
      const wet = fl < -0.95
      if (wet && this.py < 0.2) {
        if (!this.swim) {
          this.sfx.splash()
          this.puff(this.px, 0.1, this.pz, 12, '#eaf7fb', 6, 0.22, 9)
        }
        this.swim = true
        this.air = false
        this.vy = 0
        this.py += (-0.92 + Math.sin(this.t * 2.2) * 0.07 - this.py) * damp(8, dt)
      } else {
        this.swim = false
        if (this.air || this.py > fl + 0.6) {
          this.air = true
          this.vy -= 19 * dt
          this.py += this.vy * dt
          if (this.py <= fl && this.vy <= 0) {
            this.py = fl
            this.air = false
            if (this.vy < -6) {
              this.sfx.land()
              this.puff(this.px, this.py, this.pz, 7, '#d8c9a8', 3, 0.2)
            }
            this.vy = 0
          }
        } else this.py += (fl - this.py) * damp(20, dt)
      }
      const s2 = Math.hypot(this.vx, this.vz)
      if (s2 > 0.25) this.yaw = angLerp(this.yaw, Math.atan2(this.vx, this.vz), damp(11, dt))
      this.phase = s2 > 0.25 ? this.phase + s2 * dt * (run ? 1.75 : 2.5) : lerp(this.phase, Math.round(this.phase / Math.PI) * Math.PI, damp(9, dt))
      if (run && s2 > 6 && !this.air && !this.swim && Math.random() < dt * 9) this.puff(this.px, this.py + 0.05, this.pz, 1, '#dccfb2', 1.2, 0.13)
      this.findBoard()
    }
    this.px = clamp(this.px, X0 - 200, X1 + 200)
    this.pz = clamp(this.pz, Z0 + 26, Z1 + 200)
    this.sz.group.position.set(this.px, this.py, this.pz)
    this.sz.group.rotation.set(0, this.yaw, 0)
    this.sz.group.visible = this.view !== 3
    this.sz.update(dt, { mode: this.mode === 'fly' ? 'fly' : this.swim ? 'swim' : 'walk', speed: Math.hypot(this.vx, this.vz), phase: this.phase, t: this.t, thrust: this.thrust, air: this.air, jet: this.jet, steer: 0, eat: this.eatKind })
    this.sfx.setEngine(false, 0)
  }
  private findBoard() {
    let best = 9e9
    this.board = null
    this.boardPlane = null
    this.boardBoat = null
    for (const c of this.cars) {
      if ((!c.parked && c.speed > 4.2) || Math.abs(c.y - this.py) > 3) continue
      const d = Math.hypot(c.x - this.px, c.z - this.pz) - SPEC[c.kind].len * 0.4
      if (d < 2.8 && d < best) {
        best = d
        this.board = c
      }
    }
    let bestP = 9e9
    for (const p of this.planes) {
      const S = PLANE_SPEC[p.kind]
      const d = Math.hypot(p.x - this.px, p.z - this.pz) - S.len * 0.38
      if (d < 4.5 && Math.abs(p.y - this.py) < 6 && d < bestP) {
        bestP = d
        this.boardPlane = p
      }
    }
    let bestB = 9e9
    for (const b of this.boats) {
      const S = BOAT_SPEC[b.kind]
      const d = Math.hypot(b.x - this.px, b.z - this.pz) - S.len * 0.35
      if (d < 5.5 && Math.abs(b.y - this.py) < 4 && d < bestB) {
        bestB = d
        this.boardBoat = b
      }
    }
  }

  private flyPlane(dt: number, ix: number, iy: number) {
    const p = this.plane!, S = PLANE_SPEC[p.kind]
    const k = this.keys
    const gas = this.gas || k.has('w') || k.has('arrowup')
    const br = this.brake || k.has('s') || k.has('arrowdown')
    const up = this.up || k.has(' ') || k.has('r') || iy > 0.55
    const dn = this.down || k.has('f') || iy < -0.55

    if (gas) p.throttle = Math.min(1, p.throttle + 0.65 * dt)
    else if (br) p.throttle = Math.max(0, p.throttle - 0.85 * dt)
    else if (p.airborne) p.throttle = Math.max(0.45, p.throttle - 0.08 * dt)
    else p.throttle = Math.max(0, p.throttle - 0.25 * dt)

    const steer = Math.abs(ix) < 0.08 ? 0 : Math.sign(ix) * Math.pow(Math.abs(ix), 1.2)
    if (!p.airborne) {
      // Taxi & lari lepas landas di darat
      let want = p.throttle * S.top
      if (br && p.speed <= 0.4) want = -5.5
      const acc = want > p.speed ? S.acc : br ? 22 : 6
      p.speed += (want - p.speed) * Math.min(1, (acc / Math.max(12, S.top)) * dt * 3.5)
      if (br && p.speed > 0) p.speed = Math.max(0, p.speed - 20 * dt)
      if (!gas && !br && Math.abs(p.speed) < 0.25) p.speed = 0

      const turnG = clamp(Math.abs(p.speed) / 4, 0, 1)
      p.yaw = wrap(p.yaw - steer * S.turn * 1.15 * turnG * Math.sign(p.speed || 1) * dt)
      p.roll = lerp(p.roll, 0, damp(8, dt))

      // Hidung terangkat saat kecepatan cukup dan pemain tekan Naik
      if (p.speed >= S.takeoff && up) {
        p.pitch = lerp(p.pitch, 0.3, damp(5, dt))
        p.airborne = true
        p.y += 0.25
        this.sfx.pickup()
        this.puff(p.x, p.y, p.z, 10, '#f1e6d2', 4, 0.35)
      } else {
        p.pitch = lerp(p.pitch, p.speed >= S.takeoff * 0.7 ? 0.04 : 0, damp(6, dt))
      }

      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw)
      let nx = p.x + fx * p.speed * dt, nz = p.z + fz * p.speed * dt
      const rad = p.kind === 'jet' ? 4.2 : 2.6
      const [px, pz, hit] = this.push(nx, nz, rad, p.y + 0.2, S.hgt, 0.6)
      if (hit && Math.abs(p.speed) > 6) {
        this.bump(Math.abs(p.speed), px, p.y + 1.5, pz)
        p.speed *= 0.3
      }
      nx = clamp(px, X0 - 500, X1 + 500)
      nz = clamp(pz, Z0 - 500, Z1 + 500)
      const gy = Math.max(this.floor(nx, nz, p.y + 1.2, 1.2), -0.4)
      if (gy < -0.1) {
        // melaju ke laut: dorong pelan atau tenggelam ringan
        p.speed *= Math.exp(-3 * dt)
      }
      p.x = nx
      p.z = nz
      p.y += (gy - p.y) * damp(16, dt)
      p.wheelRot += (p.speed * dt) / 0.45
    } else {
      // Terbang bebas di angkasa Bali!
      const targetSp = lerp(S.takeoff * 0.85, S.top, p.throttle) - Math.sin(p.pitch) * 18
      p.speed += (clamp(targetSp, S.takeoff * 0.65, S.top * 1.15) - p.speed) * damp(1.6, dt)

      const targetRoll = -steer * 0.68
      p.roll = lerp(p.roll, targetRoll, damp(5.5, dt))
      // belok alami seiring kemiringan sayap (banking)
      p.yaw = wrap(p.yaw + p.roll * S.turn * 1.1 * dt)

      const targetPitch = up ? 0.46 : dn ? -0.48 : 0.015
      p.pitch = lerp(p.pitch, targetPitch, damp(4.5, dt))

      const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch)
      const fx = Math.sin(p.yaw) * cp, fz = Math.cos(p.yaw) * cp
      p.x = clamp(p.x + fx * p.speed * dt, X0 - 1200, X1 + 1200)
      p.z = clamp(p.z + fz * p.speed * dt, Z0 - 1200, Z1 + 1200)
      p.y = clamp(p.y + sp * p.speed * dt, -2, 380)

      // Cek tabrakan bangunan di udara rendah
      const [bx, bz, hit] = this.push(p.x, p.z, p.kind === 'jet' ? 4.5 : 2.6, p.y + 0.3, S.hgt, 0.5)
      if (hit) {
        p.x = bx
        p.z = bz
        p.y += 1.2
        p.pitch = Math.max(0.15, p.pitch)
        this.bump(Math.abs(p.speed) * 0.5, p.x, p.y + 1, p.z)
      }

      // Mendarat saat menyentuh permukaan tanah/landasan
      const fl = Math.max(this.floor(p.x, p.z, p.y + 1.5, 1.5), 0.1)
      if (p.y <= fl) {
        if (terrainAt(p.x, p.z) < 0.05 && this.floor(p.x, p.z, p.y + 1.5) < 0.1) {
          // jangan jatuh ke laut dalam saat terbang; angkat perlahan (safety)
          p.y = 1.5
          p.pitch = Math.max(0.18, p.pitch)
          this.sfx.splash()
          this.puff(p.x, 0.2, p.z, 12, '#e4f4f8', 5, 0.4, 8)
        } else {
          p.y = fl
          p.airborne = false
          p.pitch = 0
          p.roll = 0
          this.sfx.land()
          this.puff(p.x, p.y + 0.2, p.z, 12, '#e0d6c2', 4, 0.4)
          if (p.speed > S.top * 0.7) p.speed *= 0.65
        }
      }
      if (p.kind === 'jet' && p.throttle > 0.5 && Math.random() < dt * 20) {
        this.puff(p.x - fx * 12, p.y + 3.2, p.z - fz * 12, 1, '#f3f4f6', 1.5, 0.45, -0.5)
      }
    }

    p.propSpin += (2 + p.throttle * 34) * dt
    p.model.group.position.set(p.x, p.y, p.z)
    p.model.group.rotation.set(-p.pitch, p.yaw, p.roll, 'YXZ')
    for (const pr of p.model.props) pr.rotation.z = p.propSpin
    for (const wh of p.model.wheels) wh.rotation.x = p.wheelRot
    p.model.strobe.visible = Math.sin(this.t * 8) > 0.55

    this.px = p.x
    this.py = p.y
    this.pz = p.z
    this.yaw = p.yaw
    this.vx = Math.sin(p.yaw) * p.speed
    this.vz = Math.cos(p.yaw) * p.speed

    // Tampilkan SZ di kokpit Cessna (jet memiliki kaca tertutup)
    const g2 = this.sz.group
    g2.visible = p.kind === 'cessna' && this.view !== 3
    if (g2.visible) {
      g2.rotation.set(-p.pitch, p.yaw, p.roll, 'YXZ')
      const o = new THREE.Vector3(0, S.seatY, S.seatZ).applyEuler(g2.rotation)
      g2.position.set(p.x + o.x, p.y + o.y, p.z + o.z)
      g2.scale.setScalar(0.58)
      this.sz.update(dt, { mode: 'ride', speed: p.speed, phase: 0, t: this.t, thrust: 0, air: false, jet: false, steer: 0 })
    }
    this.sfx.setPlaneEngine(true, Math.max(0.15, p.throttle), p.kind === 'jet')
  }

  private sailBoat(dt: number, ix: number, _iy: number) {
    const b = this.boat!, S = BOAT_SPEC[b.kind]
    const k = this.keys
    const gas = this.gas || k.has('w') || k.has('arrowup')
    const br = this.brake || k.has('s') || k.has('arrowdown')
    const st = Math.abs(ix) < 0.08 ? 0 : Math.sign(ix) * Math.pow(Math.abs(ix), 1.2)
    b.steer += (-st - b.steer) * damp(6, dt)

    if (gas && !br) b.speed += S.acc * (1 - clamp(b.speed / S.top, 0, 1)) * dt
    else if (br) b.speed = b.speed > 0.4 ? b.speed - 14 * dt : Math.max(-5, b.speed - 4 * dt)
    else b.speed -= Math.sign(b.speed) * Math.min(Math.abs(b.speed), (1.2 + Math.abs(b.speed) * 0.14) * dt)

    const turnG = clamp(Math.abs(b.speed) / 3 + 0.25, 0, 1)
    b.yaw = wrap(b.yaw + b.steer * S.turn * turnG * Math.sign(b.speed || 1) * dt)
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw)
    const nx = clamp(b.x + fx * b.speed * dt, X0 - 600, X1 + 600)
    const nz = clamp(b.z + fz * b.speed * dt, Z0 - 600, Z1 + 600)
    const gHere = terrainAt(b.x, b.z)
    const gAhead = terrainAt(nx + fx * 2.4, nz + fz * 2.4)
    if (gAhead > 0.65 && gAhead >= gHere && Math.abs(nx + 430) + Math.abs(nz + 1310) > 250) {
      // kandas lembut di pasir pantai -> berhenti agar bisa turun ke pantai (bisa mundur atau belok ke laut)
      b.speed *= -0.15
    } else {
      b.x = nx
      b.z = nz
    }
    const wave = Math.sin(this.t * 1.9 + b.x * 0.06) * 0.14
    const inLake = Math.hypot(b.x + 430, b.z + 1310) < 120
    b.y = (inLake ? 70 - 0.14 : -0.12) + wave
    b.pitch = lerp(b.pitch, -clamp(b.speed / S.top, -0.3, 1) * 0.12 + Math.sin(this.t * 2.3) * 0.03, damp(5, dt))
    b.roll = lerp(b.roll, -b.steer * clamp(b.speed / 12, 0, 1) * 0.24 + Math.cos(this.t * 1.7) * 0.03, damp(5, dt))
    b.group.position.set(b.x, b.y, b.z)
    b.group.rotation.set(b.pitch, b.yaw, b.roll, 'YXZ')

    if (Math.abs(b.speed) > 3 && Math.random() < dt * 28) {
      this.puff(b.x - fx * 3.2, b.y + 0.15, b.z - fz * 3.2, 1, '#effbff', 2.4, 0.35, 3)
    }

    this.px = b.x
    this.py = b.y
    this.pz = b.z
    this.yaw = b.yaw
    this.vx = fx * b.speed
    this.vz = fz * b.speed

    const g2 = this.sz.group
    g2.visible = this.view !== 3
    if (g2.visible) {
      g2.rotation.set(b.pitch, b.yaw, b.roll, 'YXZ')
      const o = new THREE.Vector3(0, S.seatY, S.seatZ).applyEuler(g2.rotation)
      g2.position.set(b.x + o.x, b.y + o.y, b.z + o.z)
      g2.scale.setScalar(0.75)
      this.sz.update(dt, { mode: 'ride', speed: Math.abs(b.speed), phase: 0, t: this.t, thrust: 0, air: false, jet: this.jet, steer: b.steer })
    }
    this.sfx.setJet(false)
    this.sfx.setEngine(true, clamp(Math.abs(b.speed) / S.top, 0.06, 0.9))
  }
  private drive(dt: number, ix: number, iy: number) {
    const c = this.car!, S = SPEC[c.kind], bike = c.kind === 'scooter'
    const k = this.keys
    const gas = this.gas || k.has('w') || k.has('arrowup') || (this.input.y < -0.75 && !this.brake)
    const br = this.brake || k.has('s') || k.has('arrowdown')
    void iy
    const st = Math.abs(ix) < 0.08 ? 0 : Math.sign(ix) * Math.pow(Math.abs(ix), 1.3)
    c.steer += (-st - c.steer) * damp(st ? 7 : 10, dt)
    const rd = nearestRoad(c.x, c.z, 16)
    const road = !!rd && rd.dist < HALF[rd.edge.kind] + 1.5
    const wet = terrainAt(c.x, c.z) < -0.35 && c.y < 0.6
    const top = S.top * (road ? 1 : 0.62) * (wet ? 0.12 : 1)
    const hb = k.has(' ')
    if (gas && !br) c.speed += (c.speed < 0 ? 16 : S.acc * (1 - clamp(c.speed / top, 0, 1) ** 1.6)) * dt
    else if (br) c.speed = c.speed > 0.5 ? c.speed - 19 * dt : Math.max(-6, c.speed - 5 * dt)
    else c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), (1.6 + Math.abs(c.speed) * 0.09) * dt)
    if (hb) c.speed -= Math.sign(c.speed) * Math.min(Math.abs(c.speed), 24 * dt)
    if (c.speed > top) c.speed += (top - c.speed) * damp(2.4, dt)
    c.brake += ((br || hb ? 1 : 0) - c.brake) * damp(14, dt)
    // belok: radius melebar saat kencang
    const v = c.speed, g = clamp(Math.abs(v) / 5, 0, 1) / (1 + Math.max(0, Math.abs(v) - 8) * 0.045)
    c.yaw = wrap(c.yaw + c.steer * S.turn * g * Math.sign(v || 1) * dt)
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw)
    let nx = c.x + fx * v * dt, nz = c.z + fz * v * dt
    // tabrakan depan & belakang
    const L = S.len * 0.3, R = S.wid * 0.52
    const [ax, az, h1] = this.push(nx + fx * L, nz + fz * L, R, c.y + 0.1, S.hgt, 0.5)
    const [bx, bz, h2] = this.push(nx - fx * L, nz - fz * L, R, c.y + 0.1, S.hgt, 0.5)
    if (h1 || h2) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2
      const off = Math.hypot(mx - nx, mz - nz)
      c.yaw = angLerp(c.yaw, Math.atan2(ax - bx, az - bz), 0.5)
      nx = mx
      nz = mz
      if (off > Math.abs(v * dt) * 0.35) {
        if (Math.abs(v) > 7) this.bump(Math.abs(v), nx + fx * L, c.y + 0.7, nz + fz * L)
        c.speed *= Math.exp(-9 * dt)
      }
    }
    // tebing terjal
    const ga = groundAt(nx + fx * Math.sign(v) * (L + 0.6), nz + fz * Math.sign(v) * (L + 0.6), c.y + 1)
    if (ga - c.y > L + 1.2) {
      nx = c.x
      nz = c.z
      if (Math.abs(v) > 7) this.bump(Math.abs(v), nx + fx * L, c.y + 0.7, nz + fz * L)
      c.speed *= -0.2
    }
    for (const o of this.cars) {
      if (o === c || o.x > 9e4 || Math.abs(o.y - c.y) > 3) continue
      const dx = nx - o.x, dz = nz - o.z, m = (S.wid + SPEC[o.kind].wid) * 0.5 + Math.abs(Math.cos(Math.atan2(dx, dz) - o.yaw)) * (SPEC[o.kind].len - SPEC[o.kind].wid) * 0.5 + Math.abs(Math.cos(Math.atan2(dx, dz) - c.yaw)) * (S.len - S.wid) * 0.45
      const d = Math.hypot(dx, dz)
      if (d > m || d < 1e-3) continue
      nx = o.x + (dx / d) * m
      nz = o.z + (dz / d) * m
      if (Math.abs(v) > 5) this.bump(Math.abs(v) * 0.7, (nx + o.x) / 2, c.y + 0.7, (nz + o.z) / 2)
      c.speed *= Math.exp(-7 * dt)
      if (!o.parked) o.speed *= 0.4
    }
    c.x = clamp(nx, X0 + 8, X1 - 8)
    c.z = clamp(nz, Z0 + 30, Z1 - 8)
    const pr = c.roll
    const gy = Math.max(this.settle(c, damp(10, dt)), -0.55)
    if (c.y > gy + 0.04) {
      this.vy -= 20 * dt
      c.y = Math.max(gy, c.y + this.vy * dt)
      if (c.y === gy) {
        if (this.vy < -5) this.shake = 0.25
        this.vy = 0
      }
    } else {
      const up = (gy - c.y) / Math.max(dt, 0.004)
      c.y += (gy - c.y) * damp(26, dt)
      this.vy = clamp(up, 0, 5) * 0.6
    }
    if (bike) c.roll = lerp(pr, clamp(-c.steer * clamp(v / 9, 0, 1) * 0.52, -0.55, 0.55), damp(7, dt))
    c.spin += (v * dt) / S.r
    if (wet && Math.abs(v) > 1) this.puff(c.x, 0.1, c.z, 1, '#e4f4f8', 4, 0.2, 9)
    else if (!road && Math.abs(v) > 6 && Math.random() < dt * 26) this.puff(c.x - fx * L * 1.4, c.y + 0.15, c.z - fz * L * 1.4, 1, '#cdb58a', 1.8, 0.3, -0.3)
    this.px = c.x
    this.py = c.y
    this.pz = c.z
    this.yaw = c.yaw
    this.vx = fx * v
    this.vz = fz * v
    const g2 = this.sz.group
    const open = bike || c.kind === 'vw'
    g2.visible = open && this.view !== 3
    if (open) {
      g2.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ')
      const o = new THREE.Vector3(bike ? 0 : 0.36, bike ? 0.58 : 0.66, bike ? -0.3 : -0.02).applyEuler(g2.rotation)
      g2.position.set(c.x + o.x, c.y + o.y, c.z + o.z)
      g2.scale.setScalar(bike ? 0.88 : 0.72)
      this.sz.update(dt, { mode: 'ride', speed: Math.abs(v), phase: 0, t: this.t, thrust: 0, air: false, jet: this.jet && bike, steer: c.steer })
    }
    this.sfx.setJet(false)
    this.sfx.setEngine(true, clamp(Math.abs(v) / S.top + (gas ? 0.12 : 0), 0.04, 1))
  }
  private bump(v: number, x: number, y: number, z: number) {
    if (this.crash > 0) return
    this.crash = 0.5
    this.shake = Math.min(0.6, v / 34)
    this.sfx.crash(Math.min(1.3, v / 18))
    this.puff(x, y, z, 9, '#e8dcc4', 6, 0.2, 6)
  }

  private world(dt: number) {
    for (const f of this.w.tick) f(this.t, dt, this.night, this.px, this.pz)
    if (this.mode !== 'ride') this.sz.group.scale.setScalar(1)
    // koin
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.t * 2.6)
    const one = new THREE.Vector3(1, 1, 1)
    let n = 0
    for (const c of this.coins) {
      if (c.got) continue
      const dx = c.x - this.px, dz = c.z - this.pz, d2 = dx * dx + dz * dz
      if (d2 > 62500) continue
      if (d2 < (this.car ? 6 : 2.6) && Math.abs(c.y - this.py - 1) < 2.6) {
        c.got = true
        this.coinN++
        this.wallet += 2
        this.sfx.coin()
        this.save()
        this.puff(c.x, c.y, c.z, 8, '#ffd84f', 4, 0.1, 4)
        if (this.coinN === this.coins.length) this.say('Semua koin Bali & Nusa terkumpul. Luar biasa!')
        continue
      }
      m.compose(new THREE.Vector3(c.x, c.y + Math.sin(this.t * 2.4 + c.x) * 0.12, c.z), q, one)
      this.coinMesh.setMatrixAt(n++, m)
    }
    this.coinMesh.count = n
    this.coinMesh.instanceMatrix.needsUpdate = true
    // jetpack & isi ulang
    const jp = this.jetItem.position
    this.jetItem.rotation.y = this.t
    if (!this.jet && this.mode === 'walk' && Math.hypot(jp.x - this.px, jp.z - this.pz) < 2) {
      this.jet = true
      this.jetItem.visible = false
      this.sfx.pickup()
      this.puff(jp.x, jp.y, jp.z, 14, '#ffd84f', 6, 0.16, 4)
      this.say('Jetpack didapat! Tekan tombol roket untuk terbang')
    }
    this.refuel = this.jet && this.fuel < 100 && this.mode !== 'fly' && (this.w.fuel.some((f) => Math.hypot(f.x - this.px, f.z - this.pz) < f.r) || Math.hypot(jp.x - this.px, jp.z - this.pz) < 6)
    if (this.refuel) this.fuel = Math.min(100, this.fuel + 26 * dt)
    // bola
    const b = this.ball.position
    const dx = b.x - this.px, dz = b.z - this.pz, d = Math.hypot(dx, dz)
    if (d < (this.car ? 2 : 0.85) && Math.abs(b.y - this.py) < 1.6) {
      const v = 5 + Math.hypot(this.vx, this.vz) * 1.15
      this.bv.set((dx / d) * v, 3.2, (dz / d) * v)
      this.sfx.click()
    }
    if (this.bv.lengthSq() > 0.01) {
      this.bv.y -= 15 * dt
      b.addScaledVector(this.bv, dt)
      const gy = groundAt(b.x, b.z, b.y + 0.5) + (Math.abs(b.x - FIELD.x) < 52 && Math.abs(b.z - FIELD.z) < 39 ? 0.12 : 0) + 0.3
      if (b.y < gy) {
        b.y = gy
        this.bv.y = Math.abs(this.bv.y) > 1.4 ? -this.bv.y * 0.55 : 0
        this.bv.x *= Math.exp(-1.1 * dt)
        this.bv.z *= Math.exp(-1.1 * dt)
      }
      this.ball.rotation.x += this.bv.z * dt * 3
      this.ball.rotation.z -= this.bv.x * dt * 3
      if (Math.abs(b.z - FIELD.z) < 3.5 && Math.abs(Math.abs(b.x - FIELD.x) - FIELD.hx - 0.8) < 0.9 && b.y < FIELD.y + 2.6) {
        this.say('GOOOL!')
        this.sfx.pickup()
        this.bv.set(0, 0, 0)
        b.set(FIELD.x, FIELD.y + 0.3, FIELD.z)
      } else if (Math.abs(b.x - FIELD.x) > 60 || Math.abs(b.z - FIELD.z) > 48) {
        this.bv.set(0, 0, 0)
        b.set(FIELD.x, FIELD.y + 0.3, FIELD.z)
      }
    }
    // palang gerbang tol
    this.tapGate -= dt
    for (const g of gates) {
      const dg = Math.hypot(g.x - this.px, g.z - this.pz)
      if (dg > 260) continue
      const near = this.cars.some((c) => (!c.parked || c === this.car) && Math.hypot(c.x - g.x, c.z - g.z) < 17) || dg < 12
      g.open += ((near ? 1 : 0) - g.open) * damp(5, dt)
      for (const p of g.bars) p.rotation.z = -p.userData.s * g.open * 1.4
      if (dg < 7 && this.car && this.tapGate < 0) {
        this.tapGate = 20
        this.sfx.coin()
        this.say('e-Toll terbaca. Selamat jalan di Tol Bali Mandara')
      }
    }
    // tempat wisata
    let pl: Place | null = null
    for (const p of PLACES) if (Math.hypot(p.x - this.px, p.z - this.pz) < p.r) pl = p
    if (pl !== this.place) {
      this.place = pl
      if (pl && !this.visited.has(pl.id)) {
        this.visited.add(pl.id)
        this.sfx.pickup()
        this.save()
        if (this.visited.size === PLACES.length) this.say('Semua destinasi Bali sudah kamu kunjungi!')
      }
      this.hudT = 0
    }
    // GPS
    if (this.dest) {
      const D = this.dest
      if (Math.hypot(D.ax - this.px, D.az - this.pz) < 16 || pl === D) {
        this.say(`Sampai di ${D.name}`)
        this.dest = null
        this.route = []
      } else {
        this.routeT -= dt
        if (this.routeT < 0) {
          this.routeT = 1.4
          this.route = findRoute(this.px, this.pz, D.ax, D.az)
          this.route.push([D.ax, D.az])
        }
      }
      this.beacon.position.set(D.ax, groundAt(D.ax, D.az), D.az)
    }
    this.beacon.visible = !!this.dest
    let es: string | null = null
    if (this.mode === 'walk') {
      for (const ez of this.w.eatZones) {
        const ey = groundAt(ez.x, ez.z)
        if (Math.hypot(ez.x - this.px, ez.z - this.pz) < ez.r && Math.abs(this.py - ey) < 5) {
          es = ez.name
          break
        }
      }
    }
    this.eatSpot = es
    this.blob.visible = !this.sun.castShadow && !this.car && !this.plane && !this.boat && this.view !== 3 && !this.swim
    if (this.blob.visible) this.blob.position.set(this.px, this.floor(this.px, this.pz, this.py) + 0.04, this.pz)
    this.gps()
    // partikel
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i]
      if (p.l <= -1) continue
      p.l -= dt
      if (p.l <= 0) {
        p.l = -1
        m.makeScale(0, 0, 0)
      } else {
        p.vy -= p.g * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        const s = p.s * (0.5 + (1 - p.l / p.m)) * Math.min(1, (p.l / p.m) * 2.5)
        m.makeScale(s, s, s).setPosition(p.x, p.y, p.z)
      }
      this.pts.setMatrixAt(i, m)
    }
    this.pts.instanceMatrix.needsUpdate = true
    // suasana suara
    let sea = 0
    for (const [a, b2] of [[0, 0], [45, 0], [-45, 0], [0, 45], [0, -45], [95, 0], [-95, 0], [0, 95], [0, -95]]) if (terrainAt(this.px + a, this.pz + b2) < 0) sea = Math.max(sea, 1 - Math.hypot(a, b2) / 130)
    const temple = pl && ['uluwatu', 'tanahlot', 'ubud', 'ulundanu', 'tamanayun', 'lempuyang', 'gwk', 'bajra', 'besakih', 'tirtaempul', 'goagajah', 'gunungkawi', 'goalah', 'goagiriputri', 'menjangan'].includes(pl.id) ? 1 : 0
    this.sfx.ambience(sea * (1 - clamp(this.py / 160, 0, 0.8)), temple)
  }
  private gps() {
    let n = 0
    if (this.route.length > 2 && this.mode !== 'fly') {
      const R = this.route
      let bi = 0, bd = 1e12
      for (let i = 0; i < R.length; i++) {
        const d = (R[i][0] - this.px) ** 2 + (R[i][1] - this.pz) ** 2
        if (d < bd) {
          bd = d
          bi = i
        }
      }
      let acc = 7 - ((this.t * 5) % 7)
      const o = new THREE.Object3D()
      for (let i = bi; i < R.length - 1 && n < 26; i++) {
        const [ax, az] = R[i], [bx, bz] = R[i + 1], L = Math.hypot(bx - ax, bz - az)
        while (acc <= L && n < 26) {
          const x = lerp(ax, bx, acc / L), z = lerp(az, bz, acc / L)
          const y = groundAt(x, z, 40)
          const y2 = groundAt(x + ((bx - ax) / L) * 1.5, z + ((bz - az) / L) * 1.5, 40)
          o.position.set(x, y + 0.09, z)
          o.rotation.set(-Math.atan2(y2 - y, 1.5), Math.atan2(bx - ax, bz - az), 0, 'YXZ')
          o.scale.setScalar(n < 1 ? 0.4 : 0.85)
          o.updateMatrix()
          this.arrows.setMatrixAt(n++, o.matrix)
          acc += 7
        }
        acc -= L
      }
      this.arrows.instanceMatrix.needsUpdate = true
    }
    this.arrows.count = n
  }

  private camera(dt: number) {
    const ride = this.mode === 'ride', fly = this.mode === 'fly', pl = this.mode === 'plane', bt = this.mode === 'boat'
    const sp = Math.hypot(this.vx, this.vz)
    this.hold = Math.max(0, this.hold - dt)
    if (this.hold <= 0 && this.cid === null) {
      if (ride && Math.abs(this.car!.speed) > 1.5) {
        this.cy = angLerp(this.cy, this.car!.yaw + this.car!.steer * 0.12, damp(2.6, dt))
        if (this.view < 2) this.cp += (0.17 + this.car!.pitch * -0.35 - this.cp) * damp(1.4, dt)
      } else if (pl && Math.abs(this.plane!.speed) > 1.5) {
        this.cy = angLerp(this.cy, this.plane!.yaw, damp(3.2, dt))
        if (this.view < 2) this.cp += (0.16 - this.plane!.pitch * 0.55 - this.cp) * damp(2.2, dt)
      } else if (bt && Math.abs(this.boat!.speed) > 1.0) {
        this.cy = angLerp(this.cy, this.boat!.yaw + this.boat!.steer * 0.15, damp(2.4, dt))
      } else if (sp > 2 && !ride && !pl && !bt) {
        this.cy = angLerp(this.cy, this.yaw, damp(fly ? 0.7 : 0.85, dt) * Math.max(0, Math.cos(wrap(this.yaw - this.cy)) + 0.4))
      }
    }
    const S = ride ? SPEC[this.car!.kind] : null
    if (this.view === 3) {
      let hh = this.swim ? 1.2 : 1.5
      let o = 0.2
      if (ride) {
        hh = S!.hgt > 1.4 ? S!.hgt * 0.76 : 1.5
        const kd = this.car?.kind
        o = S!.len * (kd === 'truck' || kd === 'bus' ? 0.53 : kd === 'pickup' ? 0.45 : kd === 'scooter' ? 0.02 : kd === 'vw' ? 0.02 : 0.31)
      } else if (pl) {
        const PS = PLANE_SPEC[this.plane!.kind]
        hh = this.plane!.kind === 'cessna' ? 1.88 : PS.seatY + 0.85
        o = this.plane!.kind === 'cessna' ? 1.95 : PS.seatZ + 0.9
      } else if (bt) {
        const BS = BOAT_SPEC[this.boat!.kind]
        hh = BS.seatY + 0.8
        o = BS.seatZ + 0.3
      }
      this.cam.position.set(this.px + Math.sin(this.yaw) * o, this.py + hh, this.pz + Math.cos(this.yaw) * o)
      const p = -this.cp + 0.18
      this.cam.lookAt(this.cam.position.x + Math.sin(this.cy) * Math.cos(p), this.cam.position.y + Math.sin(p), this.cam.position.z + Math.cos(this.cy) * Math.cos(p))
      this.camInit = false
      this.fov(pl ? 76 : ride ? 72 : 68, dt)
      return
    }
    let D = ride ? S!.len * 0.95 + 3.4 : pl ? PLANE_SPEC[this.plane!.kind].camD : bt ? BOAT_SPEC[this.boat!.kind].len * 0.85 + 5 : fly ? 7.2 : 5.1
    const Ht = ride ? S!.hgt * 0.72 + 0.35 : pl ? (this.plane!.kind === 'jet' ? 5.2 : 2.3) : bt ? 1.8 : 1.5
    D *= [1, 1.75, 4.2][this.view] * this.zoom
    const sh = this.view === 0 && !ride && !pl && !bt ? this.shoulder : 0
    const cp = Math.cos(this.cp), snp = Math.sin(this.cp)
    const fx = Math.sin(this.cy), fz = Math.cos(this.cy)
    const L = new THREE.Vector3(this.px - fz * sh, this.py + Ht, this.pz + fx * sh)
    const dir = new THREE.Vector3(-fx * cp, snp, -fz * cp)
    // tarik kamera maju bila terhalang bangunan atau tanah
    let free = D
    for (let d = 0.6; d <= D; d += 0.35) {
      const x = L.x + dir.x * d, y = L.y + dir.y * d, z = L.z + dir.z * d
      let bad = y < Math.max(groundAt(x, z, y + 1), -0.1) + 0.28
      if (!bad && !bt) {
        const g = this.grid.get(this.key(x, z))
        if (g) for (const o of g.o) {
          if (y > o.y1 + 0.15 || y < o.y0 || o.y1 - this.py < (pl ? 3.5 : 1)) continue
          const dx = x - o.x, dz = z - o.z
          if (Math.abs(dx * o.c - dz * o.s) < o.hw + 0.2 && Math.abs(dx * o.s + dz * o.c) < o.hd + 0.2) {
            bad = true
            break
          }
        }
      }
      if (bad) {
        free = Math.max(pl || bt ? 3.5 : 0.9, d - 0.45)
        break
      }
    }
    const P = L.clone().addScaledVector(dir, free)
    P.y = Math.max(P.y, Math.max(groundAt(P.x, P.z, P.y + 1), -0.1) + 0.35)
    if (!this.camInit) {
      this.camP.copy(P)
      this.camL.copy(L)
      this.camInit = true
    } else {
      this.camL.x = lerp(this.camL.x, L.x, damp(26, dt))
      this.camL.z = lerp(this.camL.z, L.z, damp(26, dt))
      this.camL.y = lerp(this.camL.y, L.y, damp(12, dt))
      this.camP.x = lerp(this.camP.x, P.x, damp(17, dt))
      this.camP.z = lerp(this.camP.z, P.z, damp(17, dt))
      this.camP.y = lerp(this.camP.y, P.y, damp(11, dt))
    }
    this.cam.position.copy(this.camP)
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.6)
      this.cam.position.x += (Math.random() - 0.5) * this.shake * 0.7
      this.cam.position.y += (Math.random() - 0.5) * this.shake * 0.7
    }
    this.cam.lookAt(this.camL)
    this.fov(58 + clamp(sp / 34, 0, 1) * 16, dt)
  }
  private fov(f: number, dt: number) {
    if (Math.abs(this.cam.fov - f) < 0.05) return
    this.cam.fov += (f - this.cam.fov) * (dt ? damp(3.5, dt) : 1)
    this.cam.updateProjectionMatrix()
  }

  // ------------------------------------------------------------------ matahari & langit

  private b = new THREE.Color()
  environment(_dt: number) {
    const an = (this.time - 0.25) * TAU
    const el = Math.sin(an)
    const n = (this.night = 1 - smooth(-0.13, 0.12, el))
    const ss = smooth(0.42, 0.06, el) * smooth(-0.2, -0.02, el)
    setNight(n)
    const col = (t: THREE.Color, d: string, s: string, nt: string) => t.set(d).lerp(this.b.set(s), ss * 0.9).lerp(this.b.set(nt), n)
    col(skyU.top.value, '#1a5cb8', '#35539f', '#070d24')
    col(skyU.bot.value, '#bfdbe9', '#ffb468', '#1a2a50')
    col(skyU.cloudC.value, '#c9d6e0', '#b2606a', '#1a2238')
    col(skyU.cloudD.value, '#ffffff', '#ffb877', '#333f60')
    skyU.sunC.value.set('#fff0d0').lerp(this.b.set('#ff8a3c'), ss).lerp(this.b.set('#8fa8d8'), n)
    skyU.night.value = n
    skyU.sunset.value = ss
    skyU.t.value = this.t
    seaU.t.value = this.t
    const dir = skyU.sun.value
    if (el > -0.1) dir.set(Math.cos(an), Math.max(el, 0.015), 0.16).normalize()
    else dir.set(-0.42, 0.72, 0.42).normalize()
    this.sun.color.set('#fff1dc').lerp(this.b.set('#ff9a55'), ss).lerp(this.b.set('#9db4e8'), n)
    this.sun.intensity = lerp(lerp(0, 4.1, smooth(-0.04, 0.24, el)), 0.95, n)
    this.hemi.color.set('#d3e6fa').lerp(this.b.set('#ffd9c0'), ss * 0.8).lerp(this.b.set('#6d88c9'), n)
    this.hemi.groundColor.set('#8a7a55').lerp(this.b.set('#2f3550'), n)
    this.hemi.intensity = lerp(0.5 + ss * 0.35, 1.15, n)
    const far = Q[this.quality].far
    const F = this.scene.fog as THREE.Fog
    const alt = clamp(this.py / 120, 0, 1)
    F.near = far * (0.42 + alt * 0.12)
    F.far = far * 1.7 + 80
    aces(skyU.bot.value, lerp(1.02 + ss * 0.12, 1.3, n), F.color)
    haze.value.copy(skyU.bot.value)
    seaU.fogC.value.copy(skyU.bot.value)
    seaU.fogN.value = F.near * 1.3
    seaU.fogF.value = F.far * 2.6
    ;(this.pools.material as THREE.ShaderMaterial).uniforms.k.value = n
    this.pools.visible = n > 0.05
    // bayangan mengikuti pemain, dikunci ke texel
    const R = (this.sun.shadow.camera.right * 2) / (this.sun.shadow.mapSize.x || 1024)
    const fx = Math.sin(this.cy) * this.sun.shadow.camera.right * 0.55, fz = Math.cos(this.cy) * this.sun.shadow.camera.right * 0.55
    const tx = Math.round((this.px + fx) / (R * 8)) * R * 8, tz = Math.round((this.pz + fz) / (R * 8)) * R * 8, ty = Math.round(this.py)
    this.sun.target.position.set(tx, ty, tz)
    const d2 = dir.clone()
    d2.y = Math.max(d2.y, 0.16)
    d2.normalize()
    this.sun.position.set(tx + d2.x * 190, ty + d2.y * 190, tz + d2.z * 190)
    // pantulan lingkungan dari langit
    const key = Math.floor(this.time * 48)
    if (key !== this.envKey) {
      this.envKey = key
      if (this.pmrem) {
        const old = this.envRT
        this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 100)
        this.scene.environment = this.envRT.texture
        old?.dispose()
      }
    }
    this.r.toneMappingExposure = lerp(1.02 + ss * 0.12, 1.3, n)
  }

  // ------------------------------------------------------------------ HUD & peta
  private hud() {
    const h = this.time * 24, hh = Math.floor(h), mm = Math.floor((h - hh) * 60)
    const rd = nearestRoad(this.px, this.pz, 26)
    let dd = 0
    if (this.dest) {
      if (this.route.length && this.mode !== 'fly') {
        let bi = 0, bd = 1e12
        this.route.forEach((p, i) => {
          const d = (p[0] - this.px) ** 2 + (p[1] - this.pz) ** 2
          if (d < bd) {
            bd = d
            bi = i
          }
        })
        for (let i = bi; i < this.route.length - 1; i++) dd += Math.hypot(this.route[i + 1][0] - this.route[i][0], this.route[i + 1][1] - this.route[i][1])
      } else dd = Math.hypot(this.dest.ax - this.px, this.dest.az - this.pz)
    }
    const spd = this.plane ? Math.abs(this.plane.speed) : this.boat ? Math.abs(this.boat.speed) : this.car ? Math.abs(this.car.speed) : Math.hypot(this.vx, this.vz)
    const veh = this.plane ? PLANE_SPEC[this.plane.kind].label : this.boat ? BOAT_SPEC[this.boat.kind].label : this.car ? SPEC[this.car.kind].label : ''
    const boardLabel =
      this.mode !== 'walk'
        ? null
        : this.boardPlane
          ? PLANE_SPEC[this.boardPlane.kind].label
          : this.boardBoat
            ? BOAT_SPEC[this.boardBoat.kind].label
            : this.board
              ? SPEC[this.board.kind].label
              : null

    this.onHud({
      mode: this.mode === 'walk' && this.swim ? 'swim' : this.mode,
      kmh: Math.round(spd * 3.6),
      vehicle: veh,
      bike: this.car?.kind === 'scooter',
      jet: this.jet,
      fuel: Math.round(this.fuel),
      alt: Math.max(0, Math.round(this.py - Math.max(0, terrainAt(this.px, this.pz)))),
      throttle: this.plane ? Math.round(this.plane.throttle * 100) : 0,
      airborne: !!this.plane?.airborne,
      refuel: this.refuel,
      coins: this.coinN,
      coinsMax: this.coins.length,
      wallet: this.wallet,
      clock: `${String(hh).padStart(2, '0')}.${String(mm).padStart(2, '0')}`,
      night: this.night > 0.5,
      road: rd ? rd.edge.name : '',
      place: this.place,
      visited: [...this.visited],
      board: boardLabel,
      eatSpot: this.eatSpot,
      coffeeBoost: Math.ceil(this.coffeeBoost),
      dest: this.dest,
      destDist: Math.round(dd),
      toast: this.toast,
      toastKey: this.toastKey,
      muted: this.sfx.muted,
      view: this.view,
      quality: this.quality,
    })
  }
  /** gambar peta seluruh Bali & Nusa sekali: 1 piksel = 5 m */
  mapImage() {
    if (this.mapCv) return this.mapCv
    const S = 5, W = Math.round((X1 - X0) / S), Hh = Math.round((Z1 - Z0) / S)
    const c = document.createElement('canvas')
    c.width = W
    c.height = Hh
    const x = c.getContext('2d')!
    const im = x.createImageData(W, Hh)
    const lakes = [LAKE, LAKE_BATUR, LAKE_BUYAN, LAKE_TAMBLINGAN]
    for (let j = 0; j < Hh; j++)
      for (let i = 0; i < W; i++) {
        const wx = X0 + i * S, wz = Z0 + j * S
        const h = inTerrace(wx, wz) ? 38 : terrainAt(wx, wz)
        const q = (clamp(Math.round((wz - Z0) / CELL), 0, NZ - 1) * NX + clamp(Math.round((wx - X0) / CELL), 0, NX - 1)) * 4
        let r: number, g: number, b: number
        if (h < 0) {
          const t = clamp(-h / 11, 0, 1)
          r = lerp(112, 34, t); g = lerp(202, 108, t); b = lerp(212, 152, t)
        } else {
          r = 124 + h * 0.36; g = 164 + h * 0.08; b = 94 + h * 0.25
          if (splat[q + 2] > 110 || inTerrace(wx, wz)) { r = 166; g = 188; b = 84 }
          if (splat[q] > 120) { r = 236; g = 217; b = 166 }
          if (splat[q + 1] > 120) { r = 148; g = 136; b = 118 }
          const sh = clamp((terrainAt(wx - 8, wz - 8) - h) * 0.045, -0.22, 0.22)
          r *= 1 - sh; g *= 1 - sh; b *= 1 - sh
        }
        for (const lk of lakes) {
          if (Math.hypot(wx - lk.x, wz - lk.z) < lk.r + 8) { r = 74; g = 148; b = 172; break }
        }
        const o = (j * W + i) * 4
        im.data[o] = r; im.data[o + 1] = g; im.data[o + 2] = b; im.data[o + 3] = 255
      }
    x.putImageData(im, 0, 0)
    const X = (v: number) => (v - X0) / S, Z = (v: number) => (v - Z0) / S
    x.fillStyle = 'rgba(120,88,66,.55)'
    for (const o of this.w.cols) if (o.y1 - o.y0 > 5.5 && o.hw * o.hd > 12) {
      x.save()
      x.translate(X(o.x), Z(o.z))
      x.rotate(-Math.atan2(o.s, o.c))
      x.fillRect(-o.hw / S, -o.hd / S, (o.hw * 2) / S, (o.hd * 2) / S)
      x.restore()
    }
    x.fillStyle = '#54585e'
    x.fillRect(X(-705), Z(270), 690 / S, 42 / S)
    // Jalur ferry / fast boat putus-putus ke Nusa Penida, Lembongan & Menjangan
    x.save()
    x.strokeStyle = 'rgba(255,255,255,.78)'
    x.lineWidth = 2.2
    x.setLineDash([7, 7])
    for (const fl of FERRY_LINKS) {
      x.beginPath()
      fl.pts.forEach((p, idx) => (idx ? x.lineTo(X(p[0]), Z(p[1])) : x.moveTo(X(p[0]), Z(p[1]))))
      x.stroke()
    }
    x.restore()
    // Jaringan jalan detail (tol, raya, jalan lokal, jembatan kuning)
    x.lineCap = x.lineJoin = 'round'
    for (const pass of [0, 1]) for (const e of edges) {
      const yellow = (e.a === 'LMB_N' && e.b === 'CNG_N') || (e.a === 'CNG_N' && e.b === 'LMB_N')
      x.strokeStyle = pass
        ? (yellow ? '#facc15' : e.kind === 'tol' ? '#ffb02e' : e.kind === 'raya' ? '#fff3cf' : '#ffffff')
        : 'rgba(50,46,38,.78)'
      x.lineWidth = (e.kind === 'jalan' ? 2.2 : e.kind === 'tol' ? 4.4 : 3.4) + (pass ? 0 : 1.6)
      x.beginPath()
      for (let i = 0; i < e.n; i++) x.lineTo(X(e.x[i]), Z(e.z[i]))
      x.stroke()
    }
    void H
    return (this.mapCv = c)
  }
  mapState() {
    return { x: this.px, z: this.pz, yaw: this.yaw, cam: this.cy, route: this.route, dest: this.dest }
  }
  /** radar berputar mengikuti arah kamera */
  radar(x: CanvasRenderingContext2D, w: number, h: number) {
    const m = this.mapImage(), S = 5
    const sc = this.mode === 'walk' ? 2.6 : this.mode === 'plane' ? 0.72 : this.mode === 'fly' ? 1.25 : 1.75
    x.save()
    x.clearRect(0, 0, w, h)
    x.fillStyle = '#25708f'
    x.fillRect(0, 0, w, h)
    x.translate(w / 2, h * 0.62)
    x.rotate(this.cy + Math.PI)
    x.scale(sc, sc)
    const cx = (this.px - X0) / S, cz = (this.pz - Z0) / S
    x.drawImage(m, -cx, -cz)
    const P = (a: number, b: number): [number, number] => [(a - this.px) / S, (b - this.pz) / S]
    if (this.route.length) {
      x.strokeStyle = '#18b6f5'
      x.lineWidth = 4.5 / Math.sqrt(sc)
      x.lineCap = x.lineJoin = 'round'
      x.beginPath()
      this.route.forEach((p) => x.lineTo(...P(p[0], p[1])))
      x.stroke()
    }
    for (const c of this.cars) {
      const [a, b] = P(c.x, c.z)
      if (c === this.car || Math.hypot(a, b) > 120) continue
      x.fillStyle = c.parked ? '#1d6fe0' : 'rgba(35,38,44,.75)'
      x.beginPath()
      x.arc(a, b, (c.parked ? 2.6 : 1.8) / Math.sqrt(sc), 0, TAU)
      x.fill()
    }
    for (const p of this.planes) {
      const [a, b] = P(p.x, p.z)
      if (p === this.plane || Math.hypot(a, b) > 150) continue
      x.fillStyle = '#f59e0b'
      x.fillRect(a - 2.5, b - 2.5, 5, 5)
    }
    for (const bt of this.boats) {
      const [a, b] = P(bt.x, bt.z)
      if (bt === this.boat || Math.hypot(a, b) > 130) continue
      x.fillStyle = '#38bdf8'
      x.beginPath()
      x.arc(a, b, 2.4 / Math.sqrt(sc), 0, TAU)
      x.fill()
    }
    for (const p of PLACES) {
      let [a, b] = P(p.x, p.z)
      const d = Math.hypot(a, b)
      if (d > 130) continue
      const v = this.visited.has(p.id)
      x.fillStyle = v ? '#12915c' : '#d8312a'
      x.strokeStyle = '#fff'
      x.lineWidth = 1.6 / sc
      x.beginPath()
      x.arc(a, b, 6 / sc, 0, TAU)
      x.fill()
      x.stroke()
      a = b = 0
    }
    x.restore()
    // tujuan di tepi radar
    if (this.dest) {
      const dx = (this.dest.ax - this.px) / S, dz = (this.dest.az - this.pz) / S, r = this.cy + Math.PI
      let a = (dx * Math.cos(r) - dz * Math.sin(r)) * sc, b = (dx * Math.sin(r) + dz * Math.cos(r)) * sc
      const k = Math.min(1, (w / 2 - 9) / Math.abs(a || 1), (b < 0 ? h * 0.62 - 9 : h * 0.38 - 9) / Math.abs(b || 1))
      a *= k
      b *= k
      x.fillStyle = '#18b6f5'
      x.strokeStyle = '#fff'
      x.lineWidth = 2
      x.beginPath()
      x.arc(w / 2 + a, h * 0.62 + b, 6, 0, TAU)
      x.fill()
      x.stroke()
    }
    x.save()
    x.translate(w / 2, h * 0.62)
    x.rotate(-(this.yaw - this.cy))
    x.fillStyle = '#ffffff'
    x.strokeStyle = '#14304a'
    x.lineWidth = 2
    x.beginPath()
    x.moveTo(0, -9)
    x.lineTo(6.5, 7)
    x.lineTo(0, 3.4)
    x.lineTo(-6.5, 7)
    x.closePath()
    x.fill()
    x.stroke()
    x.restore()
  }
}
