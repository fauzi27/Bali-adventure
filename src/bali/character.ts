/** SZ: badan telur biru bergaris tepi hitam, jambul besar menyapu ke samping, ikat kepala merah berplat. */
import * as THREE from 'three'
import { plateTex } from './tex'
import { clamp, damp, TAU } from './util'

export interface Pose { mode: 'walk' | 'ride' | 'fly' | 'swim'; speed: number; phase: number; t: number; thrust: number; air: boolean; jet: boolean; steer: number; eat?: 'mie' | 'kopi' | 'es' | null }

const INK = new THREE.MeshBasicMaterial({ color: '#101218', side: THREE.BackSide })
const toon = (c: string, rough = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, envMapIntensity: 0.8 })

/** garis tepi: salinan geometri didorong keluar searah normal, hanya sisi belakang */
function inked(g: THREE.BufferGeometry, m: THREE.Material, w = 0.028) {
  const a = new THREE.Mesh(g, m)
  a.castShadow = true
  const o = g.clone()
  const P = o.attributes.position, N = o.attributes.normal
  for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * w, P.getY(i) + N.getY(i) * w, P.getZ(i) + N.getZ(i) * w)
  const b = new THREE.Mesh(o, INK)
  a.add(b)
  return a
}
/** jarak dari sumbu badan pada tinggi y (0..1.5) */
const PROFILE: [number, number][] = [[0.02, 0.3], [0.26, 0.31], [0.46, 0.4], [0.6, 0.56], [0.655, 0.76], [0.65, 0.95], [0.6, 1.14], [0.53, 1.32], [0.465, 1.48], [0.4, 1.62], [0.28, 1.74], [0.12, 1.8], [0.01, 1.81]]
const curve = new THREE.SplineCurve(PROFILE.map((p) => new THREE.Vector2(p[0], p[1])))
const PTS = curve.getPoints(40)
const radAt = (y: number) => {
  for (let i = 1; i < PTS.length; i++) if (PTS[i].y >= y && y > 0.6) return PTS[i].x
  return 0.65
}
const FZ = 0.93

export class SZ {
  group = new THREE.Group()
  private body = new THREE.Group()
  private arms: THREE.Group[] = []
  private fore: THREE.Group[] = []
  private legs: THREE.Group[] = []
  private eyes: THREE.Group[] = []
  private smile: THREE.Mesh
  private laugh: THREE.Group
  private tails: THREE.Mesh[] = []
  private tailBase: Float32Array[] = []
  private hair = new THREE.Group()
  private pack = new THREE.Group()
  private flames: THREE.Mesh[] = []
  private light: THREE.PointLight
  private props: Record<'mie' | 'kopi' | 'es', THREE.Group> = { mie: new THREE.Group(), kopi: new THREE.Group(), es: new THREE.Group() }
  private blink = 2
  private sit = 0
  private fly = 0
  private lean = 0

  constructor() {
    const blue = toon('#69b9f2', 0.42), blue2 = toon('#5aa9e6', 0.45)
    this.group.add(this.body)
    const bg = new THREE.LatheGeometry(PTS, 40, Math.PI)
    bg.scale(1, 1, FZ)
    // gradasi: bawah sedikit lebih gelap, atas berkilau
    const P = bg.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color()
    for (let i = 0; i < P.count; i++) {
      const t = clamp((P.getY(i) - 0.3) / 1.4, 0, 1)
      c.set('#4c9fe0').lerp(new THREE.Color('#7cc6fa'), t)
      col.set([c.r, c.g, c.b], i * 3)
    }
    bg.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.body.add(inked(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, envMapIntensity: 0.8 }), 0.034))
    // kilau putih di dahi
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: '#e9f7ff' }))
    sh.scale.set(0.35, 0.9, 0.3)
    sh.position.set(0.31, 1.6, 0.2)
    sh.rotation.z = 0.5
    this.body.add(sh)

    // wajah
    const ink = new THREE.MeshStandardMaterial({ color: '#0f1319', roughness: 0.2 })
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    const onFace = (o: THREE.Object3D, x: number, y: number, out = 0.012) => {
      const r = radAt(y), z = Math.sqrt(Math.max(0.01, r * r - x * x)) * FZ
      o.position.set(x, y, z + out)
      o.rotation.y = Math.atan2(x / (r * r), z / (r * r * FZ * FZ))
    }
    for (const s of [1, -1]) {
      const g = new THREE.Group()
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), ink)
      e.scale.set(0.95, 1.15, 0.35)
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.027, 8, 6), white)
      d.position.set(0.024, 0.036, 0.026)
      g.add(e, d)
      onFace(g, s * 0.215, 1.12)
      this.body.add(g)
      this.eyes.push(g)
      const br = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.09, 3, 6), ink)
      const bh = new THREE.Group()
      br.rotation.z = Math.PI / 2 - s * 0.18
      bh.add(br)
      onFace(bh, s * 0.22, 1.25)
      this.body.add(bh)
      const bl = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), new THREE.MeshBasicMaterial({ color: '#f492a6', transparent: true, opacity: 0.8 }))
      const blh = new THREE.Group()
      bl.scale.set(1.15, 0.85, 1)
      blh.add(bl)
      onFace(blh, s * 0.37, 1.0, 0.016)
      this.body.add(blh)
    }
    this.smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 7, 20, Math.PI).rotateZ(Math.PI), ink)
    onFace(this.smile, 0, 1.03, 0.022)
    this.smile.rotation.x = -0.3
    this.body.add(this.smile)
    this.laugh = new THREE.Group()
    const ms = new THREE.Shape()
    ms.moveTo(-0.13, 0.05)
    ms.quadraticCurveTo(0, 0.085, 0.13, 0.05)
    ms.quadraticCurveTo(0.12, -0.13, 0, -0.14)
    ms.quadraticCurveTo(-0.12, -0.13, -0.13, 0.05)
    const mo = new THREE.Mesh(new THREE.ShapeGeometry(ms, 10), new THREE.MeshBasicMaterial({ color: '#3a0f1a' }))
    const tg = new THREE.Mesh(new THREE.CircleGeometry(0.07, 14), new THREE.MeshBasicMaterial({ color: '#f0647c' }))
    tg.scale.y = 0.7
    tg.position.set(0, -0.085, 0.004)
    this.laugh.add(mo, tg)
    onFace(this.laugh, 0, 1.0, 0.03)
    this.laugh.rotation.x = -0.24
    this.body.add(this.laugh)

    // ikat kepala
    const red = toon('#e2382f', 0.62)
    const y0 = 1.33, y1 = 1.52
    const bandG = new THREE.LatheGeometry([[radAt(y0) + 0.012, y0], [radAt(y0 + 0.03) + 0.045, y0 + 0.03], [radAt(1.43) + 0.052, 1.43], [radAt(y1 - 0.03) + 0.045, y1 - 0.03], [radAt(y1) + 0.01, y1]].map((q) => new THREE.Vector2(q[0], q[1])), 40, Math.PI)
    bandG.scale(1, 1, FZ)
    this.body.add(inked(bandG, red, 0.02))
    const plate = new THREE.Group()
    const pg = new THREE.CylinderGeometry(0.56, 0.6, 0.19, 12, 1, true, -0.36, 0.72)
    const front = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ map: plateTex(), metalness: 0.5, roughness: 0.32 }))
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.553, 0.594, 0.232, 12, 1, true, -0.4, 0.8), new THREE.MeshBasicMaterial({ color: '#101218', side: THREE.DoubleSide }))
    plate.add(back, front)
    plate.position.set(0, 1.427, -0.032)
    plate.scale.set(1.0, 1, 1)
    this.body.add(plate)
    // simpul & dua ekor kain
    const knot = inked(new THREE.SphereGeometry(0.085, 12, 9), red, 0.02)
    knot.position.set(0.5, 1.42, -0.24)
    this.body.add(knot)
    for (let k = 0; k < 2; k++) {
      const g = new THREE.PlaneGeometry(0.62 - k * 0.1, 0.15, 10, 1)
      g.translate((0.62 - k * 0.1) / 2, 0, 0)
      const Q = g.attributes.position
      for (let i = 0; i < Q.count; i++) Q.setY(i, Q.getY(i) * (0.75 + (Q.getX(i) / 0.62) * 0.65))
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: k ? '#c62c25' : '#e2382f', roughness: 0.65, side: THREE.DoubleSide }))
      m.position.set(0.53, 1.43 - k * 0.05, -0.27)
      m.rotation.set(0, 0.95 + k * 0.25, -0.35 - k * 0.45)
      m.castShadow = true
      this.body.add(m)
      this.tails.push(m)
      this.tailBase.push(Float32Array.from(Q.array as Float32Array))
    }

    // jambul: tanduk besar melengkung ke atas-samping + helai kecil (siluet referensi)
    const hm = toon('#14161c', 0.36)
    const horn = (pts: [number, number, number][], rad: number[], flat = 0.8) => {
      const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))
      const n = 18, seg = 14, V: number[] = [], I: number[] = []
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = cv.getPoint(t), T = cv.getTangent(t)
        const B = new THREE.Vector3(0, 0, 1), A = new THREE.Vector3().crossVectors(B, T).normalize()
        const B2 = new THREE.Vector3().crossVectors(T, A).normalize()
        const f = t * (rad.length - 1), k = Math.min(rad.length - 2, Math.floor(f)), R = rad[k] + (rad[k + 1] - rad[k]) * (f - k)
        for (let j = 0; j <= seg; j++) {
          const a = (j / seg) * TAU
          V.push(p.x + (A.x * Math.cos(a) + B2.x * Math.sin(a) * flat) * R, p.y + (A.y * Math.cos(a) + B2.y * Math.sin(a) * flat) * R, p.z + (A.z * Math.cos(a) + B2.z * Math.sin(a) * flat) * R)
          if (i < n && j < seg) {
            const q = i * (seg + 1) + j
            I.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1)
          }
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3))
      g.setIndex(I)
      g.computeVertexNormals()
      const m = new THREE.Mesh(g, hm)
      ;(m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
      m.castShadow = true
      return m
    }
    // tudung rambut mengikuti bentuk kepala, sedikit di luar kulit
    const capG = new THREE.LatheGeometry(PTS.filter((q) => q.y > 1.47).map((q) => new THREE.Vector2(Math.max(0.001, q.x + (q.x > 0.05 ? 0.035 : 0)), q.y + 0.03)), 32, Math.PI)
    capG.scale(1, 1, FZ)
    const cap = new THREE.Mesh(capG, hm)
    cap.castShadow = true
    this.hair.add(cap)
    // arah sapuan ke kiri karakter (kanan di layar bila dilihat dari depan)
    this.hair.add(horn([[-0.16, 1.68, 0], [-0.02, 1.95, 0], [0.18, 2.2, -0.02], [0.44, 2.46, -0.05]], [0.33, 0.29, 0.17, 0.004]))
    this.hair.add(horn([[0.06, 1.66, -0.02], [0.24, 1.86, -0.02], [0.4, 2.0, -0.04], [0.62, 2.1, -0.06]], [0.28, 0.21, 0.12, 0.004]))
    this.hair.add(horn([[-0.2, 1.64, -0.06], [-0.2, 1.84, -0.1], [-0.1, 2.02, -0.14], [0.06, 2.2, -0.18]], [0.25, 0.2, 0.11, 0.004]))
    this.hair.add(horn([[0.02, 1.62, -0.18], [0.12, 1.8, -0.3], [0.24, 1.92, -0.4], [0.4, 2.0, -0.5]], [0.26, 0.2, 0.1, 0.004]))
    this.body.add(this.hair)

    // lengan berkepal dengan jempol
    for (const s of [1, -1]) {
      const a = new THREE.Group(), f = new THREE.Group()
      const up = inked(new THREE.CapsuleGeometry(0.085, 0.26, 5, 12), blue2, 0.026)
      up.position.y = -0.17
      a.add(up)
      f.position.y = -0.32
      const lo = inked(new THREE.CapsuleGeometry(0.08, 0.2, 5, 12), blue2, 0.026)
      lo.position.y = -0.12
      const hand = inked(new THREE.SphereGeometry(0.115, 14, 10), blue, 0.026)
      hand.position.y = -0.3
      hand.scale.set(0.9, 1.05, 1)
      const th = inked(new THREE.SphereGeometry(0.045, 9, 7), blue, 0.022)
      th.position.set(-s * 0.05, -0.27, 0.11)
      f.add(lo, hand, th)
      a.add(f)
      a.position.set(s * 0.57, 1.05, 0)
      this.body.add(a)
      this.arms.push(a)
      this.fore.push(f)
      const l = new THREE.Group()
      const th2 = inked(new THREE.CapsuleGeometry(0.125, 0.14, 5, 12), blue2, 0.026)
      th2.position.y = -0.1
      const ft = inked(new THREE.SphereGeometry(0.17, 16, 10), blue, 0.026)
      ft.scale.set(0.92, 0.62, 1.35)
      ft.position.set(s * 0.02, -0.255, 0.085)
      l.add(th2, ft)
      l.position.set(s * 0.25, 0.37, 0)
      this.group.add(l)
      this.legs.push(l)
    }

    // jetpack
    const steel = new THREE.MeshStandardMaterial({ color: '#cfd6de', metalness: 0.75, roughness: 0.25 })
    this.pack.position.set(0, 1.02, -0.72)
    this.pack.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.16), toon('#2c3038', 0.7)))
    for (const s of [-1, 1]) {
      const t = inked(new THREE.CapsuleGeometry(0.13, 0.42, 6, 14), steel, 0.02)
      t.position.set(s * 0.2, 0.05, -0.07)
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.137, 0.1, 16), red)
      r.position.set(s * 0.2, 0.16, -0.07)
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 0.14, 12), toon('#3b4048', 0.4))
      n.position.set(s * 0.2, -0.37, -0.07)
      this.pack.add(t, r, n)
      for (const [w, h, col2, o] of [[0.11, 0.95, '#ff7a1e', 0.75], [0.06, 0.6, '#ffe9a0', 0.95]] as [number, number, string, number][]) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(w, h, 10).rotateX(Math.PI).translate(0, -h / 2, 0), new THREE.MeshBasicMaterial({ color: col2, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }))
        f.position.set(s * 0.2, -0.42, -0.07)
        this.pack.add(f)
        this.flames.push(f)
      }
    }
    this.light = new THREE.PointLight('#ff9a42', 0, 12, 1.6)
    this.light.position.set(0, -1, 0)
    this.pack.add(this.light)
    this.body.add(this.pack)

    // Properti makanan/minuman di tangan kanan saat makan di Warung MieKopiEs
    const handR = this.fore[1]
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.12, 0.13, 12), toon('#ffffff', 0.35))
    const noodles = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), toon('#f5c542', 0.6))
    noodles.scale.set(1, 0.45, 1)
    noodles.position.y = 0.05
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon('#fff6d6', 0.4))
    egg.scale.set(1, 0.5, 1)
    egg.position.set(0.05, 0.1, 0)
    this.props.mie.add(bowl, noodles, egg)
    this.props.mie.position.set(0, -0.32, 0.18)
    this.props.mie.visible = false

    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.17, 10), toon('#6e4228', 0.4))
    const crema = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10).rotateX(-Math.PI / 2), toon('#3a2012', 0.3))
    crema.position.y = 0.086
    this.props.kopi.add(mug, crema)
    this.props.kopi.position.set(0, -0.32, 0.14)
    this.props.kopi.visible = false

    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.24, 10), new THREE.MeshStandardMaterial({ color: '#ef767a', roughness: 0.2, transparent: true, opacity: 0.9 }))
    const ice = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), toon('#fff8fb', 0.3))
    ice.position.y = 0.11
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 6), toon('#ffffff', 0.4))
    straw.position.set(0.02, 0.12, 0)
    straw.rotation.z = -0.2
    this.props.es.add(glass, ice, straw)
    this.props.es.position.set(0, -0.32, 0.14)
    this.props.es.visible = false

    handR.add(this.props.mie, this.props.kopi, this.props.es)
  }

  update(dt: number, p: Pose) {
    const { t, phase, speed } = p
    this.blink -= dt
    if (this.blink < -0.12) this.blink = 1.8 + Math.random() * 3.4
    const ride = p.mode === 'ride', fly = p.mode === 'fly', swim = p.mode === 'swim'
    this.sit += ((ride ? 1 : 0) - this.sit) * damp(12, dt)
    this.fly += ((fly ? 1 : 0) - this.fly) * damp(7, dt)
    const run = clamp((speed - 3.5) / 4, 0, 1), mv = clamp(speed / 2.4, 0, 1)
    const happy = fly || run > 0.75 || (ride && speed > 12) || !!p.eat
    this.smile.visible = !happy
    this.laugh.visible = happy
    const ey = this.blink < 0 ? 0.1 : happy && !ride ? 0.55 : 1
    for (const e of this.eyes) e.scale.y += (ey - e.scale.y) * damp(30, dt)

    const s = Math.sin(phase), k = this.sit, f = this.fly
    const cr = clamp(speed / 16, 0, 1)
    const bob = (Math.abs(Math.cos(phase)) * 0.07 * mv + Math.sin(t * 2.4) * 0.012 * (1 - mv)) * (1 - k) * (1 - f)
    this.body.position.y = bob - k * 0.02
    // sedikit gepeng saat melangkah
    const sq = 1 + (Math.sin(phase * 2) * 0.018 * mv + Math.sin(t * 2.4) * 0.008) * (1 - k)
    this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq))
    const lt = (run * 0.2 + mv * 0.04) * (1 - k) * (1 - f) + k * 0.06 + f * cr * 0.75 + (swim ? 1.05 : 0)
    this.lean += (lt - this.lean) * damp(9, dt)
    this.body.rotation.x = this.lean
    this.body.rotation.z = s * 0.06 * mv * (1 - k) * (1 - f)
    this.body.rotation.y = -s * 0.1 * mv * (1 - k) * (1 - f)

    const sw = s * (0.7 + run * 0.65) * mv
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1
      const A = this.arms[i], F = this.fore[i], L = this.legs[i]
      let ax = -sd * sw * 0.9, az = sd * (0.2 + run * 0.12), fx = -0.18 - run * 1.05
      if (p.air && !fly) {
        ax = -0.4
        az = sd * 2.2
        fx = 0
      }
      if (swim) {
        ax = -2.4 + Math.sin(t * 4 + (i ? Math.PI : 0)) * 0.9
        az = sd * 0.35
        fx = -0.2
      }
      // berkendara: kedua tangan ke stang
      ax += (-1.02 - ax) * k
      az += (-sd * 0.3 - az) * k
      fx += (-0.04 - fx) * k
      // terbang: tangan terangkat girang saat melayang, merapat ke belakang saat melesat
      const hx = Math.sin(t * 3 + i) * 0.1, hz = sd * (2.45 + Math.sin(t * 5) * 0.12)
      ax += ((1 - cr) * hx + cr * 0.5 - ax) * f
      az += ((1 - cr) * hz + cr * sd * 0.5 - az) * f
      fx += (-0.1 - fx) * f
      if (p.eat && i === 1 && !ride && !fly) {
        ax = -1.15 + Math.sin(t * 7) * 0.25
        az = -0.25
        fx = -0.95 + Math.sin(t * 7) * 0.2
      }
      A.rotation.set(ax, 0, az)
      A.scale.y = 1 + k * 0.34
      L.scale.y = 1 + k * 0.5
      F.rotation.x = fx
      let lx = sd * sw * 1.05, ly = 0.37 + Math.max(0, -sd * Math.cos(phase)) * 0.09 * mv, lz = 0
      if (swim) lx = 0.9 + Math.sin(t * 9 + i * 3.1) * 0.35
      lx += (-0.85 - lx) * k
      ly += (0.34 - ly) * k
      lx += (0.18 + cr * 0.75 + Math.sin(t * 5 + i * 2) * 0.12 - lx) * f
      if (p.air && !fly) lx = sd * 0.5
      lz = k * 0.12 + (swim ? -0.35 : -Math.sin(this.lean) * 0.3 * f)
      L.rotation.x = lx
      L.rotation.z = sd * k * 0.16
      L.position.y = ly + bob * 0.3
      L.position.z = lz
    }
    this.hair.rotation.z = Math.sin(t * 2.2) * 0.012 - s * 0.03 * mv
    this.hair.rotation.x = -clamp(speed / 60, 0, 0.16)
    // kain ikat kepala berkibar
    const w = 0.35 + clamp(speed / 12, 0, 1.4) + f * 0.4
    this.tails.forEach((m, q) => {
      const P = m.geometry.attributes.position as THREE.BufferAttribute, b = this.tailBase[q]
      for (let i = 0; i < P.count; i++) {
        const x = b[i * 3]
        P.setZ(i, Math.sin(x * 9 - t * (5 + w * 6) + q * 1.4) * x * 0.16 * (0.4 + w * 0.6))
        P.setY(i, b[i * 3 + 1] + Math.sin(x * 6 - t * (4 + w * 5) + q) * x * 0.1 * w)
      }
      P.needsUpdate = true
      m.geometry.computeVertexNormals()
      const drop = -0.95 + clamp(w, 0, 1.3) * 0.72 - q * 0.22
      m.rotation.z += (drop - m.rotation.z) * damp(5, dt)
    })
    this.pack.visible = p.jet
    const on = p.jet && p.thrust > 0.04
    this.flames.forEach((m, i) => {
      m.visible = on
      m.scale.set(1, (0.7 + Math.random() * 0.5) * (0.45 + p.thrust), 1)
      void i
    })
    this.light.intensity = on ? 10 + p.thrust * 22 : 0
    this.props.mie.visible = p.eat === 'mie'
    this.props.kopi.visible = p.eat === 'kopi'
    this.props.es.visible = p.eat === 'es'
  }
}
