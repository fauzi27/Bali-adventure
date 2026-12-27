import fs from 'node:fs'
import path from 'node:path'

// Minimal headless Canvas2D + document stub agar Three.js procedural builders
// (character.ts, vehicles.ts, kit.ts, tex.ts) berjalan mulus di Node.js!
const noop = () => {}
const makeCtx = (w = 256, h = 256) => {
  const grad = { addColorStop: noop }
  const imgData = { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }
  return {
    fillStyle: '#fff',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'top',
    globalAlpha: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    fillRect: noop,
    clearRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setTransform: noop,
    fillText: noop,
    strokeText: noop,
    drawImage: noop,
    setLineDash: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => ({}),
    measureText: (t) => ({ width: String(t).length * 8 }),
    createImageData: (ww, hh) => ({ data: new Uint8ClampedArray(ww * hh * 4), width: ww, height: hh }),
    getImageData: () => imgData,
    putImageData: noop,
  }
}

globalThis.document = {
  createElement: (tag) => {
    if (tag === 'canvas') {
      const c = {
        width: 256,
        height: 256,
        getContext: () => makeCtx(c.width, c.height),
        toDataURL: () => '',
      }
      return c
    }
    return {}
  },
}

const THREE = await import('three')
const { SZ } = await import('../../src/bali/character.ts')
const { Garage, SPEC, buildBoatModel, buildPlaneModel } = await import('../../src/bali/vehicles.ts')
const { Batch, Pen } = await import('../../src/bali/build.ts')
const { bale, candiBentar, jukungGeo, meru, penjor } = await import('../../src/bali/kit.ts')

const outDir = path.resolve(process.cwd(), 'android-tv/app/src/main/assets/models')
fs.mkdirSync(outDir, { recursive: true })

// Konversi Three.js linear color -> sRGB byte-range float (0..1) agar warna cerah sama seperti web!
const linToSrgb = (v) => {
  const c = Math.max(0, Math.min(1, v))
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
}

// Kumpulkan seluruh segitiga dari Object3D ke array float interleaved: x,y,z, nx,ny,nz, r,g,b, u,v
function extractObject(root, opts = {}) {
  const { includeBackSide = false, onlyBackSide = false, tint = null, flipZ = false } = opts
  root.updateMatrixWorld(true)
  const out = []
  const v = new THREE.Vector3()
  const n = new THREE.Vector3()
  const nMat = new THREE.Matrix3()
  const tmpCol = new THREE.Color()
  const matTint = tint ? new THREE.Color(tint) : null

  const walk = (obj) => {
    if (!obj.visible) return
    if (obj.isMesh) {
      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material
      const skip =
        !mat ||
        (mat.transparent && mat.opacity !== undefined && mat.opacity < 0.85) ||
        mat.blending === THREE.AdditiveBlending ||
        (onlyBackSide && mat.side !== THREE.BackSide) ||
        (!includeBackSide && !onlyBackSide && mat.side === THREE.BackSide)

      if (!skip) {
        const g0 = obj.geometry
        if (g0 && g0.attributes?.position) {
          const g = g0.index ? g0.toNonIndexed() : g0
          if (!g.attributes.normal) g.computeVertexNormals()

          const P = g.attributes.position
          const N = g.attributes.normal
          const U = g.attributes.uv
          const C = g.attributes.color

          const hasMatCol = Boolean(mat.color)
          const mr = hasMatCol ? mat.color.r : 1
          const mg = hasMatCol ? mat.color.g : 1
          const mb = hasMatCol ? mat.color.b : 1

          nMat.getNormalMatrix(obj.matrixWorld)

          for (let i = 0; i < P.count; i++) {
            v.fromBufferAttribute(P, i).applyMatrix4(obj.matrixWorld)
            n.fromBufferAttribute(N, i).applyMatrix3(nMat).normalize()

            let r = mr, gCol = mg, b = mb
            if (C) {
              r *= C.getX(i)
              gCol *= C.getY(i)
              b *= C.getZ(i)
            }
            if (matTint && !C) {
              r *= matTint.r
              gCol *= matTint.g
              b *= matTint.b
            }
            tmpCol.setRGB(r, gCol, b)

            out.push(
              v.x, v.y, flipZ ? -v.z : v.z,
              n.x, n.y, flipZ ? -n.z : n.z,
              linToSrgb(tmpCol.r), linToSrgb(tmpCol.g), linToSrgb(tmpCol.b),
              U ? U.getX(i) : 0, U ? U.getY(i) : 0
            )
          }
        }
      }
    }
    for (const ch of obj.children) walk(ch)
  }
  walk(root)

  return new Float32Array(out)
}

// Tulis file biner .szm: header uint32 LE vertexCount + float32 LE interleaved (11 float/vertex)
function writeSzm(name, floats) {
  const vertCount = floats.length / 11
  const buf = Buffer.allocUnsafe(4 + floats.byteLength)
  buf.writeUInt32LE(vertCount, 0)
  Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength).copy(buf, 4)
  const file = path.join(outDir, `${name}.szm`)
  fs.writeFileSync(file, buf)
  console.log(`  ${name}.szm -> ${vertCount} verts (${Math.round(vertCount / 3)} tris, ${(buf.length / 1024).toFixed(1)} KB)`)
}

// Material tint warna autentik Bali untuk export bagian kit.ts (pengganti tekstur kanvas besar)
const MAT_COLORS = {
  brick: '#b86242',
  paras: '#d7cfc0',
  stone: '#9c968c',
  lime: '#ddd5c2',
  plaster: '#f2eadc',
  tile: '#a94828',
  ijuk: '#22262e',
  alang: '#b39562',
  wood: '#7a4b2a',
  metal: '#64748b',
  gold: '#e6b843',
  copper: '#2c8577',
  poleng: '#f8fafc',
  pave: '#cbd5e1',
  concrete: '#94a3b8',
  plain: '#e2e8f0',
  glow: '#fef08a',
}

function exportKit(name, fn) {
  const b = new Batch()
  const p = new Pen(b, [], 0, 0, 0, 0)
  fn(p)
  const group = new THREE.Group()
  // Baca langsung Map internal `cells` sebelum di-clear build() agar tiap material
  // mendapat warna otentik Bali (bata merah, ijuk hitam, alang-alang, kayu, emas, paras)!
  for (const cellMap of b.cells.values()) {
    for (const [matName, buf] of cellMap) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(buf.p.slice(0, buf.v * 3), 3))
      g.setAttribute('normal', new THREE.BufferAttribute(buf.n.slice(0, buf.v * 3), 3))
      g.setAttribute('uv', new THREE.BufferAttribute(buf.u.slice(0, buf.v * 2), 2))
      g.setAttribute('color', new THREE.BufferAttribute(buf.c.slice(0, buf.v * 3), 3))
      g.setIndex(buf.idx)
      const tint = MAT_COLORS[matName] || '#e2e8f0'
      const m = new THREE.MeshStandardMaterial({ color: tint, vertexColors: true })
      group.add(new THREE.Mesh(g, m))
    }
  }
  writeSzm(name, extractObject(group))
}

console.log('Exporting EXACT Three.js web models to Android TV (.szm)...')

// 1) Karakter SZ asli + shell outline hitam asli dari src/bali/character.ts
const sz = new SZ()
writeSzm('sz_character', extractObject(sz.group, { includeBackSide: false }))
writeSzm('sz_outline', extractObject(sz.group, { onlyBackSide: true }))

// 2) Kendaraan asli dari src/bali/vehicles.ts (Garage InstancedMesh -> single real Mesh!)
const captured = []
const fakeScene = { add: (m) => captured.push(m) }
new Garage(fakeScene)
const vKeys = Object.keys(SPEC)
// Garage menambahkan mesh per VKind berurutan lalu wheelGeo()
const wheelMesh = captured[vKeys.length]
function exportVehicle(kind, outName, bodyColor) {
  const idx = vKeys.indexOf(kind)
  const body = captured[idx]
  const spec = SPEC[kind]
  const grp = new THREE.Group()
  const bm = new THREE.Mesh(body.geometry, new THREE.MeshStandardMaterial({ color: bodyColor }))
  // Gabungkan vertex color kendaraan bila ada (kaca, lampu, krom, dll.)
  if (body.geometry.attributes.color) {
    const g = body.geometry.clone()
    const col = g.attributes.color
    // Warna cat utama (yang paint=1 di vehicles.ts) disimpan di color/iCol; apply tint lembut
    bm.material = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true })
    // Warning: di vehicles.ts warna cat disimpan putih + dikalikan iCol di shader.
    // Ganti warna vertex putih terang (>=0.98) menjadi bodyColor agar skuter tetap merah cerah!
    const bc = new THREE.Color(bodyColor)
    const paintAttr = g.attributes.aV || g.attributes.aAttr
    for (let i = 0; i < col.count; i++) {
      const isPaint = paintAttr ? paintAttr.getX(i) > 0.5 : (col.getX(i) > 0.96 && col.getY(i) > 0.96 && col.getZ(i) > 0.96)
      if (isPaint) {
        col.setXYZ(i, bc.r, bc.g, bc.b)
      }
    }
    bm.geometry = g
  }
  grp.add(bm)
  // Tambahkan roda asli pada posisi persis dari SPEC[kind].wheels!
  if (wheelMesh && spec.wheels) {
    for (const [wx, wz] of spec.wheels) {
      const wm = new THREE.Mesh(wheelMesh.geometry, new THREE.MeshStandardMaterial({ color: '#1e293b' }))
      wm.position.set(wx, spec.r, wz)
      wm.scale.set(spec.ww / 0.25, spec.r / 0.33, spec.r / 0.33)
      grp.add(wm)
    }
  }
  writeSzm(outName, extractObject(grp))
}

exportVehicle('scooter', 'scooter', '#e6392f')
exportVehicle('rider', 'rider', '#e6392f')
exportVehicle('mpv', 'car', '#f59e0b')
exportVehicle('taxi', 'car_traffic', '#0ea5e9')

// 3) Perahu cepat & Pesawat asli dari src/bali/vehicles.ts
const boat = buildBoatModel('speed', '#0284c7')
writeSzm('boat', extractObject(boat))

const planeObj = buildPlaneModel('cessna', '#dc2626')
writeSzm('plane', extractObject(planeObj.group))

// 4) Potongan arsitektur Bali asli dari src/bali/kit.ts (candi bentar, meru, bale, penjor, jukung)
exportKit('candi_bentar', (p) => candiBentar(p, 10.5, 5.2, 'brick', MAT_COLORS.brick))
exportKit('meru', (p) => meru(p, 5, 1.0))
exportKit('bale', (p) => bale(p, 10, 7, { roof: 'alang', base: 0.7 }))
exportKit('penjor', (p) => penjor(p, 8.8))
exportKit('jukung', (p) => jukungGeo(p, '#0284c7', true))

console.log('DONE! All real web 3D models exported.')
