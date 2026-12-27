/** Semua tekstur dibuat prosedural di canvas (tanpa unduhan) lengkap dengan normal map. */
import * as THREE from 'three'
import { rng, TAU } from './util'

type Ctx = CanvasRenderingContext2D
export function canvas(w: number, h = w): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!]
}
export function toTex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}
/** normal map dari kecerahan canvas (tepi bersambung) */
function normalFrom(c: HTMLCanvasElement, k: number) {
  const w = c.width, h = c.height
  const src = c.getContext('2d')!.getImageData(0, 0, w, h).data
  const [o, ctx] = canvas(w, h)
  const img = ctx.createImageData(w, h)
  const L = (x: number, y: number) => {
    const i = (((y + h) % h) * w + ((x + w) % w)) * 4
    return (src[i] + src[i + 1] + src[i + 2]) / 765
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (L(x - 1, y) - L(x + 1, y)) * k
      const dy = (L(x, y + 1) - L(x, y - 1)) * k
      const l = Math.hypot(dx, dy, 1)
      const i = (y * w + x) * 4
      img.data[i] = (dx / l) * 127 + 128
      img.data[i + 1] = (-dy / l) * 127 + 128
      img.data[i + 2] = (1 / l) * 127 + 128
      img.data[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  return toTex(o, false)
}
/** gambar elemen dengan pembungkusan di tepi agar tekstur bersambung */
function wrapDraw(w: number, h: number, x: number, y: number, r: number, f: (x: number, y: number) => void) {
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) if (x + ox > -r && x + ox < w + r && y + oy > -r && y + oy < h + r) f(x + ox, y + oy)
}
function speckle(ctx: Ctx, w: number, h: number, n: number, cols: string[], s0: number, s1: number, seed = 1) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = cols[(r() * cols.length) | 0]
    const s = s0 + r() * (s1 - s0)
    const x = r() * w, y = r() * h
    wrapDraw(w, h, x, y, s, (a, b) => ctx.fillRect(a, b, s, s))
  }
}
function blotch(ctx: Ctx, w: number, h: number, n: number, col: string, r0: number, r1: number, seed = 2) {
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const R = r0 + r() * (r1 - r0), x = r() * w, y = r() * h
    wrapDraw(w, h, x, y, R, (a, b) => {
      const g = ctx.createRadialGradient(a, b, 0, a, b, R)
      g.addColorStop(0, col)
      g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'))
      ctx.fillStyle = g
      ctx.fillRect(a - R, b - R, R * 2, R * 2)
    })
  }
}

export interface TexPair { map: THREE.Texture; normalMap?: THREE.Texture }
const cache = new Map<string, TexPair>()
function memo(k: string, f: () => TexPair) {
  let t = cache.get(k)
  if (!t) cache.set(k, (t = f()))
  return t
}

// ------------------------------------------------------------------ medan
export const terrainTex = () => {
  const N = 512
  const mk = (seed: number, f: (ctx: Ctx, r: () => number) => void) => {
    const [c, ctx] = canvas(N)
    f(ctx, rng(seed))
    return c
  }
  const grass = mk(3, (ctx, r) => {
    ctx.fillStyle = '#5f8a35'
    ctx.fillRect(0, 0, N, N)
    blotch(ctx, N, N, 40, 'rgba(150,160,60,0.28)', 40, 110, 4)
    blotch(ctx, N, N, 40, 'rgba(35,75,25,0.32)', 30, 90, 5)
    ctx.lineWidth = 1.5
    for (let i = 0; i < 9000; i++) {
      const x = r() * N, y = r() * N, a = r() * TAU, l = 5 + r() * 9
      ctx.strokeStyle = ['rgba(125,165,70,.55)', 'rgba(50,95,32,.55)', 'rgba(165,180,95,.4)', 'rgba(80,125,45,.6)'][(r() * 4) | 0]
      wrapDraw(N, N, x, y, 16, (p, q) => {
        ctx.beginPath()
        ctx.moveTo(p, q)
        ctx.lineTo(p + Math.cos(a) * l, q + Math.sin(a) * l)
        ctx.stroke()
      })
    }
  })
  const sand = mk(8, (ctx, r) => {
    ctx.fillStyle = '#d9c08f'
    ctx.fillRect(0, 0, N, N)
    blotch(ctx, N, N, 36, 'rgba(255,238,200,0.35)', 40, 120, 9)
    blotch(ctx, N, N, 26, 'rgba(165,130,85,0.22)', 30, 90, 10)
    speckle(ctx, N, N, 16000, ['rgba(255,245,215,.5)', 'rgba(140,110,70,.35)', 'rgba(190,160,115,.5)'], 1, 2.4, 11)
    ctx.lineWidth = 3
    for (let i = 0; i < 46; i++) {
      const y = (i / 46) * N, p = r() * 6
      ctx.strokeStyle = i % 2 ? 'rgba(255,244,214,.24)' : 'rgba(150,118,76,.18)'
      ctx.beginPath()
      for (let x = 0; x <= N; x += 8) ctx.lineTo(x, y + Math.sin((x / N) * TAU * 3 + p * 0.4) * 5)
      ctx.stroke()
    }
  })
  const rock = mk(12, (ctx, r) => {
    ctx.fillStyle = '#9a8f7c'
    ctx.fillRect(0, 0, N, N)
    for (let y = 0; y < N; y += 14 + r() * 22) {
      ctx.fillStyle = ['rgba(200,188,160,.32)', 'rgba(80,72,60,.3)', 'rgba(150,120,85,.28)'][(r() * 3) | 0]
      const h = 6 + r() * 16
      ctx.beginPath()
      for (let x = 0; x <= N; x += 8) ctx.lineTo(x, y + Math.sin((x / N) * TAU * 2 + y) * 5)
      for (let x = N; x >= 0; x -= 8) ctx.lineTo(x, y + h + Math.sin((x / N) * TAU * 3 + y * 2) * 6)
      ctx.fill()
    }
    blotch(ctx, N, N, 50, 'rgba(50,45,38,0.4)', 12, 50, 13)
    blotch(ctx, N, N, 26, 'rgba(90,110,55,0.3)', 20, 70, 15)
    speckle(ctx, N, N, 9000, ['rgba(235,225,200,.3)', 'rgba(40,36,30,.35)'], 1, 4, 14)
    ctx.strokeStyle = 'rgba(35,30,25,.6)'
    ctx.lineWidth = 2
    for (let i = 0; i < 40; i++) {
      let x = r() * N, y = r() * N
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 6; k++) ctx.lineTo((x += (r() - 0.5) * 30), (y += r() * 26))
      ctx.stroke()
    }
  })
  const paddy = mk(16, (ctx, r) => {
    // petak tak beraturan: air, bibit muda, dan padi menguning, dipisah pematang
    ctx.fillStyle = '#7c7440'
    ctx.fillRect(0, 0, N, N)
    const cols = ['#7aa63a', '#93b845', '#5d8f33', '#6d9a8a', '#a9b04a', '#83ad3e']
    const G = 4, S = N / G
    for (let i = 0; i < G; i++)
      for (let j = 0; j < G; j++) {
        const c = cols[(r() * cols.length) | 0]
        const x = i * S + 4 + (j % 2) * 6, y = j * S + 4, w = S - 9 - (j % 2) * 6, h = S - 9
        ctx.fillStyle = c
        ctx.fillRect(x, y, w, h)
        for (let a = 4; a < w; a += 6)
          for (let b = 4; b < h; b += 6) {
            ctx.fillStyle = r() > 0.5 ? 'rgba(190,215,95,.55)' : 'rgba(45,85,25,.5)'
            ctx.fillRect(x + a + r() * 2, y + b + r() * 2, 3, 3.6)
          }
      }
  })
  const dirt = mk(20, (ctx) => {
    ctx.fillStyle = '#8d6f4a'
    ctx.fillRect(0, 0, N, N)
    blotch(ctx, N, N, 40, 'rgba(200,165,115,.32)', 30, 90, 21)
    blotch(ctx, N, N, 30, 'rgba(85,100,45,.4)', 20, 70, 22)
    speckle(ctx, N, N, 9000, ['rgba(60,45,28,.35)', 'rgba(225,200,160,.35)'], 1, 4, 23)
  })
  return { grass: toTex(grass), sand: toTex(sand), rock: toTex(rock), paddy: toTex(paddy), dirt: toTex(dirt), rockN: normalFrom(rock, 3) }
}

// ------------------------------------------------------------------ material bangunan
export const TX: Record<string, () => TexPair> = {
  brick: () => memo('brick', () => {
    const [c, ctx] = canvas(256)
    const r = rng(31)
    ctx.fillStyle = '#8a5a44'
    ctx.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 8; i++) {
        const x = i * 32 + (j % 2) * 16, y = j * 16, v = r()
        ctx.fillStyle = `rgb(${190 + v * 34},${98 + v * 26},${66 + v * 18})`
        ctx.fillRect(x + 1, y + 1, 30, 13.5)
        ctx.fillStyle = 'rgba(255,200,160,.18)'
        ctx.fillRect(x + 1, y + 1, 30, 2)
      }
    speckle(ctx, 256, 256, 2400, ['rgba(80,40,25,.25)', 'rgba(255,215,180,.18)'], 1, 3, 32)
    blotch(ctx, 256, 256, 9, 'rgba(50,60,35,.25)', 20, 60, 33)
    return { map: toTex(c), normalMap: normalFrom(c, 1.8) }
  }),
  /** batu paras dengan ukiran sulur halus dan lis mendatar */
  paras: () => memo('paras', () => {
    const [c, ctx] = canvas(512)
    const r = rng(41)
    ctx.fillStyle = '#d2c5a8'
    ctx.fillRect(0, 0, 512, 512)
    blotch(ctx, 512, 512, 30, 'rgba(120,118,98,.26)', 30, 110, 42)
    speckle(ctx, 512, 512, 9000, ['rgba(80,74,60,.16)', 'rgba(255,250,235,.16)'], 1, 3, 43)
    ctx.lineCap = 'round'
    const scroll = (cx: number, cy: number, s: number, m: number) => {
      for (const [col, off] of [['rgba(92,85,70,.75)', 1.6], ['rgba(236,229,212,.85)', -0.8]] as [string, number][]) {
        ctx.strokeStyle = col
        ctx.lineWidth = 3.4
        ctx.beginPath()
        for (let t = 0; t < 30; t++) {
          const a = t * 0.3, R = s * (1 - t / 34)
          ctx.lineTo(cx + off + Math.cos(a) * R * m, cy + off - Math.sin(a) * R)
        }
        ctx.stroke()
        for (let k = 0; k < 5; k++) {
          const a = 0.5 + k * 0.62
          ctx.beginPath()
          ctx.ellipse(cx + off + Math.cos(a) * s * 1.18 * m, cy + off - Math.sin(a) * s * 1.18, s * 0.3, s * 0.13, -a * m, 0, TAU)
          ctx.stroke()
        }
      }
    }
    for (let j = 0; j < 4; j++) {
      const y = j * 128
      for (let i = 0; i < 6; i++) scroll(42 + i * 85.3, y + 72, 23, i % 2 ? 1 : -1)
      for (const [o, h, col] of [[0, 5, 'rgba(82,75,60,.7)'], [5, 9, 'rgba(236,229,212,.8)'], [14, 3, 'rgba(82,75,60,.6)'], [112, 3, 'rgba(82,75,60,.6)'], [115, 9, 'rgba(228,220,202,.7)']] as [number, number, string][]) {
        ctx.fillStyle = col
        ctx.fillRect(0, y + o, 512, h)
      }
    }
    void r
    return { map: toTex(c), normalMap: normalFrom(c, 2) }
  }),
  /** batu kapur pahatan (GWK, tebing) */
  lime: () => memo('lime', () => {
    const [c, ctx] = canvas(512)
    const r = rng(45)
    ctx.fillStyle = '#d9cfb8'
    ctx.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 512; y += 10 + r() * 24) {
      ctx.fillStyle = ['rgba(255,250,235,.3)', 'rgba(130,118,92,.2)', 'rgba(170,140,95,.18)'][(r() * 3) | 0]
      ctx.fillRect(0, y, 512, 3 + r() * 14)
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = 'rgba(95,84,62,.22)'
      ctx.fillRect(r() * 512, r() * 512, 2 + r() * 3, 14 + r() * 50)
    }
    blotch(ctx, 512, 512, 26, 'rgba(110,112,80,.22)', 20, 90, 46)
    speckle(ctx, 512, 512, 9000, ['rgba(90,80,60,.2)', 'rgba(255,252,240,.25)'], 1, 4, 47)
    return { map: toTex(c), normalMap: normalFrom(c, 2.2) }
  }),
  /** batu andesit gelap bertumpuk */
  stone: () => memo('stone', () => {
    const [c, ctx] = canvas(256)
    const r = rng(51)
    ctx.fillStyle = '#6f6b62'
    ctx.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 5; i++) {
        const v = r() * 34
        ctx.fillStyle = `rgb(${158 + v},${151 + v},${138 + v})`
        ctx.fillRect(i * 56 + (j % 2) * 28 + 2, j * 32 + 2, 52, 28)
      }
    speckle(ctx, 256, 256, 3500, ['rgba(35,34,30,.35)', 'rgba(220,215,200,.2)'], 1, 4, 52)
    blotch(ctx, 256, 256, 14, 'rgba(80,100,50,.35)', 14, 44, 53)
    return { map: toTex(c), normalMap: normalFrom(c, 2.2) }
  }),
  tile: () => memo('tile', () => {
    const [c, ctx] = canvas(256)
    const r = rng(61)
    ctx.fillStyle = '#6e3423'
    ctx.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const v = 0.82 + r() * 0.3, x = i * 32, y = j * 32
        const g = ctx.createLinearGradient(x, 0, x + 32, 0)
        g.addColorStop(0, `rgb(${110 * v},${52 * v},${34 * v})`)
        g.addColorStop(0.45, `rgb(${218 * v},${118 * v},${78 * v})`)
        g.addColorStop(1, `rgb(${124 * v},${58 * v},${38 * v})`)
        ctx.fillStyle = g
        ctx.fillRect(x, y, 31, 31)
        ctx.fillStyle = 'rgba(30,10,5,.45)'
        ctx.fillRect(x, y + 27, 32, 5)
      }
    blotch(ctx, 256, 256, 10, 'rgba(45,50,35,.3)', 20, 60, 62)
    return { map: toTex(c), normalMap: normalFrom(c, 2.4) }
  }),
  /** ijuk hitam untuk meru */
  ijuk: () => memo('ijuk', () => {
    const [c, ctx] = canvas(256)
    const r = rng(71)
    ctx.fillStyle = '#2b2724'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 5200; i++) {
      const x = r() * 256, y = r() * 256, l = 12 + r() * 30
      ctx.strokeStyle = ['rgba(98,88,78,.5)', 'rgba(14,12,11,.6)', 'rgba(70,60,50,.55)', 'rgba(130,116,98,.24)'][(r() * 4) | 0]
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (r() - 0.5) * 4, y + l)
      ctx.stroke()
    }
    return { map: toTex(c), normalMap: normalFrom(c, 3.2) }
  }),
  /** alang-alang keemasan */
  alang: () => memo('alang', () => {
    const [c, ctx] = canvas(256)
    const r = rng(81)
    ctx.fillStyle = '#93774a'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 5200; i++) {
      const x = r() * 256, y = r() * 256, l = 12 + r() * 34
      ctx.strokeStyle = ['rgba(200,172,112,.5)', 'rgba(82,62,36,.5)', 'rgba(160,132,82,.5)', 'rgba(225,200,145,.3)'][(r() * 4) | 0]
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (r() - 0.5) * 4, y + l)
      ctx.stroke()
    }
    return { map: toTex(c), normalMap: normalFrom(c, 2.4) }
  }),
  plaster: () => memo('plaster', () => {
    const [c, ctx] = canvas(256)
    ctx.fillStyle = '#f1eee8'
    ctx.fillRect(0, 0, 256, 256)
    blotch(ctx, 256, 256, 18, 'rgba(150,140,120,.14)', 20, 80, 91)
    speckle(ctx, 256, 256, 3500, ['rgba(255,255,255,.4)', 'rgba(130,120,105,.13)'], 1, 3, 92)
    return { map: toTex(c) }
  }),
  wood: () => memo('wood', () => {
    const [c, ctx] = canvas(256)
    const r = rng(101)
    ctx.fillStyle = '#b98a5c'
    ctx.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 4; i++) {
      const v = r() * 26
      ctx.fillStyle = `rgb(${172 + v},${126 + v},${84 + v})`
      ctx.fillRect(i * 64 + 1, 0, 62, 256)
    }
    for (let i = 0; i < 420; i++) {
      const x = r() * 256
      ctx.strokeStyle = r() > 0.5 ? 'rgba(80,48,24,.3)' : 'rgba(235,200,150,.22)'
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.bezierCurveTo(x + 5, 80, x - 5, 170, x, 256)
      ctx.stroke()
    }
    ctx.fillStyle = 'rgba(40,22,10,.75)'
    for (let i = 0; i < 4; i++) ctx.fillRect(i * 64 - 1, 0, 2.5, 256)
    return { map: toTex(c), normalMap: normalFrom(c, 1.2) }
  }),
  /** fasad kaca bertirai (1 petak = 1 jendela) */
  facade: () => memo('facade', () => {
    const [c, ctx] = canvas(256)
    const r = rng(111)
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 2; i++) {
        const x = i * 128, y = j * 128
        ctx.fillStyle = '#eae6dd'
        ctx.fillRect(x, y, 128, 128)
        const g = ctx.createLinearGradient(x, y + 14, x + 40, y + 114)
        g.addColorStop(0, '#8fb6cc')
        g.addColorStop(0.45, '#46687c')
        g.addColorStop(1, '#22333f')
        ctx.fillStyle = g
        ctx.fillRect(x + 14, y + 16, 100, 90)
        if (r() > 0.4) {
          ctx.fillStyle = 'rgba(245,235,210,.55)'
          ctx.fillRect(x + 14, y + 16, 24 + r() * 20, 90)
        }
        ctx.fillStyle = '#5b4631'
        ctx.fillRect(x + 61, y + 16, 5, 90)
        ctx.strokeStyle = '#5b4631'
        ctx.lineWidth = 5
        ctx.strokeRect(x + 14, y + 16, 100, 90)
        ctx.fillStyle = 'rgba(60,50,40,.35)'
        ctx.fillRect(x + 8, y + 109, 112, 6)
      }
    return { map: toTex(c) }
  }),
  /** pintu gulung + etalase ruko */
  shop: () => memo('shop', () => {
    const [c, ctx] = canvas(512, 256)
    const r = rng(121)
    for (let i = 0; i < 4; i++) {
      const x = i * 128
      ctx.fillStyle = '#d9d2c5'
      ctx.fillRect(x, 0, 128, 256)
      if (i === 1) {
        ctx.fillStyle = '#8b98a3'
        ctx.fillRect(x + 8, 20, 112, 236)
        ctx.fillStyle = 'rgba(40,50,60,.4)'
        for (let y = 24; y < 256; y += 9) ctx.fillRect(x + 8, y, 112, 2.5)
      } else {
        const g = ctx.createLinearGradient(x, 20, x + 60, 256)
        g.addColorStop(0, '#ffe9bd')
        g.addColorStop(0.5, '#a5835a')
        g.addColorStop(1, '#4b3828')
        ctx.fillStyle = g
        ctx.fillRect(x + 8, 20, 112, 236)
        for (let k = 0; k < 26; k++) {
          ctx.fillStyle = ['#c0392b', '#2e7d6b', '#e0a83a', '#2c5f9e', '#e8e0d0', '#8e4a86'][(r() * 6) | 0]
          ctx.fillRect(x + 14 + ((k * 17) % 98), 96 + Math.floor(k / 6) * 34 - r() * 12, 11, 20 + r() * 8)
        }
        ctx.fillStyle = 'rgba(60,40,25,.8)'
        for (let y = 128; y < 250; y += 34) ctx.fillRect(x + 10, y - 7, 108, 4)
        ctx.fillStyle = '#4a3423'
        ctx.fillRect(x + 62, 20, 4, 236)
        ctx.strokeStyle = '#4a3423'
        ctx.lineWidth = 5
        ctx.strokeRect(x + 8, 20, 112, 240)
      }
    }
    return { map: toTex(c) }
  }),
  /** kain poleng kotak-kotak hitam putih */
  poleng: () => memo('poleng', () => {
    const [c, ctx] = canvas(64)
    ctx.fillStyle = '#f2efe8'
    ctx.fillRect(0, 0, 64, 64)
    ctx.fillStyle = '#17171a'
    ctx.fillRect(0, 0, 32, 32)
    ctx.fillRect(32, 32, 32, 32)
    ctx.fillStyle = 'rgba(90,90,95,.6)'
    ctx.fillRect(28, 0, 8, 64)
    ctx.fillRect(0, 28, 64, 8)
    return { map: toTex(c) }
  }),
  pave: () => memo('pave', () => {
    const [c, ctx] = canvas(256)
    const r = rng(131)
    ctx.fillStyle = '#7f776b'
    ctx.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const v = r() * 30
        ctx.fillStyle = `rgb(${176 + v},${166 + v},${150 + v})`
        ctx.fillRect(i * 64 + 2, j * 64 + 2, 60, 60)
        ctx.strokeStyle = 'rgba(100,90,75,.22)'
        ctx.lineWidth = 3
        ctx.strokeRect(i * 64 + 16, j * 64 + 16, 32, 32)
      }
    speckle(ctx, 256, 256, 2500, ['rgba(60,55,45,.2)', 'rgba(255,250,235,.18)'], 1, 3, 132)
    return { map: toTex(c), normalMap: normalFrom(c, 1.2) }
  }),
  concrete: () => memo('concrete', () => {
    const [c, ctx] = canvas(256)
    ctx.fillStyle = '#b8b5ae'
    ctx.fillRect(0, 0, 256, 256)
    blotch(ctx, 256, 256, 24, 'rgba(110,108,100,.2)', 20, 70, 141)
    speckle(ctx, 256, 256, 5000, ['rgba(70,68,62,.18)', 'rgba(255,255,250,.2)'], 1, 2.6, 142)
    return { map: toTex(c) }
  }),
}

/** aspal bermarka. u melintang jalan (0..1), v sepanjang jalan (1 ulangan = 14 m) */
function road(kind: 'road4' | 'road2' | 'toll'): TexPair {
  return memo(kind, () => {
    const W = 512, H = 512
    const [c, ctx] = canvas(W, H)
    const r = rng(151)
    ctx.fillStyle = kind === 'toll' ? '#6d6f70' : '#4a4b4e'
    ctx.fillRect(0, 0, W, H)
    speckle(ctx, W, H, 26000, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.16)', 'rgba(150,140,125,.12)'], 1, 2.6, 152)
    // jejak ban
    const lanes = kind === 'road4' ? [0.13, 0.37, 0.63, 0.87] : kind === 'road2' ? [0.25, 0.75] : [0.23, 0.38, 0.62, 0.77]
    for (const l of lanes)
      for (const o of kind === 'road2' ? [-0.08, 0.08] : [-0.045, 0.045]) {
        const x = (l + o) * W, g = ctx.createLinearGradient(x - 18, 0, x + 18, 0)
        g.addColorStop(0, 'rgba(20,20,22,0)')
        g.addColorStop(0.5, 'rgba(20,20,22,.22)')
        g.addColorStop(1, 'rgba(20,20,22,0)')
        ctx.fillStyle = g
        ctx.fillRect(x - 18, 0, 36, H)
      }
    // tambalan & retak
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(25,25,28,.28)'
      ctx.fillRect(r() * W * 0.8, r() * H * 0.8, 30 + r() * 50, 30 + r() * 80)
    }
    ctx.strokeStyle = 'rgba(15,15,15,.4)'
    for (let i = 0; i < 9; i++) {
      let x = r() * W, y = r() * H
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 7; k++) ctx.lineTo((x += (r() - 0.5) * 34), (y += (r() - 0.3) * 34))
      ctx.stroke()
    }
    const line = (u: number, w: number, col: string, dash = 0) => {
      ctx.fillStyle = col
      if (dash) ctx.fillRect(u * W - w / 2, H * 0.1, w, H * dash)
      else ctx.fillRect(u * W - w / 2, 0, w, H)
    }
    const wh = 'rgba(238,238,232,.86)'
    if (kind === 'road4') {
      line(0.02, 6, wh); line(0.98, 6, wh)
      line(0.255, 5, wh, 0.36); line(0.745, 5, wh, 0.36)
      line(0.488, 5, 'rgba(240,190,50,.95)'); line(0.512, 5, 'rgba(240,190,50,.95)')
    } else if (kind === 'road2') {
      line(0.03, 7, wh); line(0.97, 7, wh)
      line(0.5, 8, wh, 0.36)
    } else {
      line(0.165, 4, wh); line(0.835, 4, wh)
      line(0.31, 4, wh, 0.4); line(0.69, 4, wh, 0.4)
      line(0.462, 4, 'rgba(240,190,50,.95)'); line(0.538, 4, 'rgba(240,190,50,.95)')
      line(0.015, 4, wh); line(0.985, 4, wh)
    }
    return { map: toTex(c) }
  })
}
TX.road4 = () => road('road4')
TX.road2 = () => road('road2')
TX.toll = () => road('toll')
TX.asphalt = () => memo('asphalt', () => {
  const [c, ctx] = canvas(256)
  ctx.fillStyle = '#4b4c4f'
  ctx.fillRect(0, 0, 256, 256)
  speckle(ctx, 256, 256, 9000, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.16)', 'rgba(150,140,125,.12)'], 1, 2.6, 153)
  return { map: toTex(c) }
})
TX.walk = () => memo('walk', () => {
  // trotoar + kansteen hitam putih di u=0
  const [c, ctx] = canvas(128, 256)
  ctx.fillStyle = '#aba396'
  ctx.fillRect(0, 0, 128, 256)
  ctx.strokeStyle = 'rgba(70,64,55,.45)'
  ctx.lineWidth = 2
  for (let y = 0; y <= 256; y += 32) for (let x = 24; x < 128; x += 26) ctx.strokeRect(x, y, 26, 32)
  ctx.fillStyle = '#d9a520'
  ctx.fillRect(66, 0, 16, 256)
  ctx.fillStyle = '#f0eee8'
  ctx.fillRect(0, 0, 22, 128)
  ctx.fillStyle = '#26262a'
  ctx.fillRect(0, 128, 22, 128)
  speckle(ctx, 128, 256, 1800, ['rgba(40,36,30,.2)', 'rgba(255,255,255,.14)'], 1, 3, 161)
  return { map: toTex(c) }
})

// ------------------------------------------------------------------ atlas papan nama
export const SIGNS = [
  ['WARUNG BU KOMANG', '#8c2f1c', '#ffe9b8'], ['NASI JINGGO', '#1f5b3f', '#fff4d6'], ['BABI GULING PAN KARSA', '#a63020', '#ffd75e'], ['SURF RENTAL KUTA', '#0f6f93', '#ffffff'],
  ['BATIK & ENDEK BALI', '#5a2a5e', '#ffe1a0'], ['GALERI UKIR MAS', '#4d331e', '#f3cf83'], ['OLEH-OLEH KHAS BALI', '#c9861c', '#33180a'], ['MINI MARKET 24 JAM', '#c4252b', '#ffffff'],
  ['KOPI LUWAK', '#3a2417', '#f2d7a5'], ['SPA & PIJAT', '#2c7a6d', '#fdf6e3'], ['APOTEK SEHAT', '#138a4b', '#ffffff'], ['SEWA MOTOR HARIAN', '#1d4e9e', '#ffde59'],
  ['BENGKEL PAK WAYAN', '#23272e', '#ffb52e'], ['HOTEL PURI SEGARA', '#6b4a21', '#fff0cf'], ['LAUNDRY KILAT', '#2a86c8', '#ffffff'], ['TATTOO STUDIO', '#17171b', '#f0f0f0'],
  ['PURA LUHUR ULUWATU', '#3d2b1b', '#f2c75c'], ['PURA TANAH LOT', '#3d2b1b', '#f2c75c'], ['GARUDA WISNU KENCANA', '#3d2b1b', '#f2c75c'], ['PANTAI KUTA', '#0f6f93', '#ffffff'],
  ['PANTAI PANDAWA', '#0f6f93', '#ffffff'], ['PANTAI JIMBARAN', '#0f6f93', '#ffffff'], ['PANTAI SANUR', '#0f6f93', '#ffffff'], ['NUSA DUA', '#0f6f93', '#ffffff'],
  ['BANDARA I GUSTI NGURAH RAI', '#14365f', '#ffffff'], ['GERBANG TOL BALI MANDARA', '#0b5c3b', '#ffffff'], ['PURI SAREN UBUD', '#3d2b1b', '#f2c75c'], ['TEGALLALANG RICE TERRACE', '#2d5a24', '#fff6cf'],
  ['PURA ULUN DANU BERATAN', '#3d2b1b', '#f2c75c'], ['PURA TAMAN AYUN', '#3d2b1b', '#f2c75c'], ['PURA LEMPUYANG', '#3d2b1b', '#f2c75c'], ['MONUMEN BAJRA SANDHI', '#3d2b1b', '#f2c75c'],
  ['RSUP PROF NGOERAH', '#0c6b57', '#ffffff'], ['SPBU', '#d3232a', '#ffffff'], ['PERTALITE 10.000', '#1c8f4a', '#ffffff'], ['PERTAMAX 12.500', '#1d5fae', '#ffffff'],
  ['LAPANGAN PUPUTAN', '#2d5a24', '#ffffff'], ['SEAFOOD MENEGA', '#1b4f63', '#ffe6a6'], ['KEBERANGKATAN  ✈  DEPARTURE', '#f0b323', '#16181c'], ['PASAR SENI', '#8c2f1c', '#ffe9b8'],
  ['WARUNG MIEKOPIES', '#8c1d18', '#ffd95e'], ['MIE • KOPI • ES • SEMBAKO • GAS', '#174d33', '#fff5d6'],
  ['DEALER MOBIL SPORT', '#111827', '#f59e0b'], ['SPORT CAR SHOWROOM', '#111827', '#f8fafc'],
  ['PANTAI CANGGU', '#0f6f93', '#ffffff'], ['KEROBOKAN', '#0f6f93', '#ffffff'], ['SEMINYAK', '#0f6f93', '#ffffff'], ['LEGIAN', '#0f6f93', '#ffffff'], ['GEGER', '#0f6f93', '#ffffff'],
  ['KINTAMANI', '#3d2b1b', '#f2c75c'], ['TIRTA EMPUL', '#3d2b1b', '#f2c75c'], ['GOA GAJAH', '#3d2b1b', '#f2c75c'], ['GUNUNG KAWI', '#3d2b1b', '#f2c75c'],
  ['TIRTA GANGGA', '#3d2b1b', '#f2c75c'], ['GOA LAWAH', '#3d2b1b', '#f2c75c'], ['KERTA GOSA', '#3d2b1b', '#f2c75c'], ['PURA BESAKIH', '#3d2b1b', '#f2c75c'], ['GUNUNG AGUNG', '#3d2b1b', '#f2c75c'], ['PANTAI MELASTI', '#0f6f93', '#ffffff'], ['PANTAI DREAMLAND', '#0f6f93', '#ffffff'],
  ['PANTAI PADANG PADANG', '#0f6f93', '#ffffff'], ['TANJUNG BENOA WATERSPORT', '#0f6f93', '#ffffff'], ['PUJA MANDALA NUSA DUA', '#3d2b1b', '#f2c75c'], ['PASAR IKAN KEDONGANAN', '#1b4f63', '#ffe6a6'],
] as const
export const SIGN_COLS = 4
export const SIGN_ROWS = Math.ceil(SIGNS.length / SIGN_COLS)
export const signIndex = (t: string) => Math.max(0, SIGNS.findIndex((s) => s[0] === t))
TX.sign = () => memo('sign', () => {
  const cw = 512, chh = 128
  const [c, ctx] = canvas(cw * SIGN_COLS, chh * SIGN_ROWS)
  SIGNS.forEach(([t, bg, fg], i) => {
    const x = (i % SIGN_COLS) * cw, y = Math.floor(i / SIGN_COLS) * chh
    ctx.fillStyle = bg
    ctx.fillRect(x, y, cw, chh)
    ctx.strokeStyle = fg
    ctx.globalAlpha = 0.6
    ctx.lineWidth = 4
    ctx.strokeRect(x + 9, y + 9, cw - 18, chh - 18)
    ctx.globalAlpha = 1
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let fs = 66
    do ctx.font = `800 ${(fs -= 3)}px "Trebuchet MS", "Segoe UI", sans-serif`
    while (ctx.measureText(t).width > cw - 48 && fs > 20)
    ctx.fillText(t, x + cw / 2, y + chh / 2 + 3)
  })
  const t = toTex(c)
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
  return { map: t }
})

// ------------------------------------------------------------------ daun (alpha)
/** gumpalan daun rindang */
export const leafTex = (flower?: string) => memo('leaf' + (flower ?? ''), () => {
  const [c, ctx] = canvas(256)
  const r = rng(flower ? 171 : 172)
  for (let i = 0; i < 230; i++) {
    const a = r() * TAU, R = Math.sqrt(r()) * 100
    const x = 128 + Math.cos(a) * R, y = 128 + Math.sin(a) * R
    const l = 0.42 + (i / 230) * 0.6
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(r() * TAU)
    ctx.fillStyle = `rgb(${86 * l + r() * 16},${132 * l + r() * 20},${48 * l})`
    ctx.beginPath()
    ctx.ellipse(0, 0, 17, 7.5, 0, 0, TAU)
    ctx.fill()
    ctx.strokeStyle = 'rgba(190,215,120,.35)'
    ctx.beginPath()
    ctx.moveTo(-14, 0)
    ctx.lineTo(14, 0)
    ctx.stroke()
    ctx.restore()
  }
  if (flower)
    for (let i = 0; i < 26; i++) {
      const a = r() * TAU, R = Math.sqrt(r()) * 98, x = 128 + Math.cos(a) * R, y = 128 + Math.sin(a) * R
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = flower
        ctx.beginPath()
        ctx.ellipse(x + Math.cos((k / 5) * TAU) * 6, y + Math.sin((k / 5) * TAU) * 6, 6.5, 4.5, (k / 5) * TAU, 0, TAU)
        ctx.fill()
      }
      ctx.fillStyle = '#ffd65a'
      ctx.beginPath()
      ctx.arc(x, y, 3.4, 0, TAU)
      ctx.fill()
    }
  return { map: toTex(c) }
}).map

/** pelepah kelapa: v = pangkal→ujung */
export const frondTex = () => memo('frond', () => {
  const [c, ctx] = canvas(128, 512)
  const r = rng(181)
  for (let y = 14; y < 508; y += 7.4) {
    const t = y / 512, w = 61 * Math.pow(Math.sin(Math.min(1, t * 1.02 + 0.06) * Math.PI), 0.5)
    for (const s of [-1, 1]) {
      const k = 0.7 + r() * 0.5
      ctx.fillStyle = `rgb(${72 * k + 12},${118 * k + 14},${34 * k + 6})`
      const dy = -22 - r() * 16
      ctx.beginPath()
      ctx.moveTo(64, y - 2.6)
      ctx.quadraticCurveTo(64 + s * w * 0.55, y - 9 + dy * 0.2, 64 + s * w, y + dy)
      ctx.quadraticCurveTo(64 + s * w * 0.55, y + 1 + dy * 0.2, 64, y + 3)
      ctx.fill()
    }
  }
  ctx.strokeStyle = '#a99a52'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(64, 0)
  ctx.lineTo(64, 512)
  ctx.stroke()
  return { map: toTex(c) }
}).map

/** rumpun rumput / padi */
export const tuftTex = (kind: 'grass' | 'rice') => memo('tuft' + kind, () => {
  const [c, ctx] = canvas(128)
  const r = rng(191)
  for (let i = 0; i < 46; i++) {
    const x = 20 + r() * 88, h = 50 + r() * 72, b = (r() - 0.5) * 50
    ctx.strokeStyle = kind === 'rice' ? `rgb(${140 + r() * 60},${172 + r() * 40},${58 + r() * 30})` : `rgb(${90 + r() * 60},${125 + r() * 50},${45 + r() * 25})`
    ctx.lineWidth = 2.2 + r() * 2.4
    ctx.beginPath()
    ctx.moveTo(x, 128)
    ctx.quadraticCurveTo(x, 128 - h * 0.6, x + b, 128 - h)
    ctx.stroke()
  }
  return { map: toTex(c) }
}).map

/** noise halus bersambung untuk awan & air */
export const cloudNoise = () => memo('cloudn', () => {
  const N = 256
  const [c, ctx] = canvas(N)
  const img = ctx.createImageData(N, N)
  const r = rng(201)
  const g = Array.from({ length: 5 }, (_, o) => {
    const n = 4 << o
    return { n, v: Float32Array.from({ length: n * n }, () => r()) }
  })
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let s = 0, a = 0.5
      for (const { n, v } of g) {
        const fx = (x / N) * n, fy = (y / N) * n, ix = fx | 0, iy = fy | 0
        const u = fx - ix, w = fy - iy, uu = u * u * (3 - 2 * u), ww = w * w * (3 - 2 * w)
        const q = (i: number, j: number) => v[(j % n) * n + (i % n)]
        s += a * ((q(ix, iy) * (1 - uu) + q(ix + 1, iy) * uu) * (1 - ww) + (q(ix, iy + 1) * (1 - uu) + q(ix + 1, iy + 1) * uu) * ww)
        a *= 0.5
      }
      const i = (y * N + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = s * 262
      img.data[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  return { map: toTex(c, false), normalMap: normalFrom(c, 5) }
})

/** plat logam SZ di ikat kepala */
export const plateTex = () => memo('plate', () => {
  const [c, ctx] = canvas(256, 128)
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, '#f4f6fa')
  g.addColorStop(0.5, '#cdd4df')
  g.addColorStop(1, '#e6eaf1')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 128)
  ctx.strokeStyle = '#1b1d24'
  ctx.lineWidth = 12
  ctx.strokeRect(5, 5, 246, 118)
  ctx.fillStyle = '#1b1d24'
  for (const [x, y] of [[28, 28], [228, 28], [28, 100], [228, 100]]) {
    ctx.beginPath()
    ctx.arc(x, y, 7, 0, TAU)
    ctx.fill()
  }
  ctx.font = '900 82px "Arial Black", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SZ', 128, 68)
  return { map: toTex(c) }
}).map
