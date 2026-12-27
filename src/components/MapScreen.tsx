import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Anchor,
  BedDouble,
  Bell,
  Bird,
  Car,
  Check,
  Coffee,
  Drama,
  Fish,
  Landmark,
  Maximize2,
  Mountain,
  MountainSnow,
  Navigation,
  Palmtree,
  Plane,
  Route,
  Sailboat,
  Search,
  Sprout,
  Sunset,
  Trees,
  Waves,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import type { Game, Hud } from '../bali/engine'
import { ISLAND_LABELS, PLACES, X0, X1, Z0, Z1 } from '../bali/map'
import { filterPlaces, type PlaceCat } from '../bali/rules'

const ICON: Record<string, LucideIcon> = {
  kuta: Waves, bandara: Plane, tol: Route, miekopies: Coffee, tanjungbenoa: Sailboat, pujamandala: Landmark,
  melasti: Mountain, dreamland: Waves, padangpadang: Sunset, kedonganan: Fish,
  gwk: Bird, uluwatu: Sunset, tanahlot: Mountain, pandawa: Palmtree, nusadua: BedDouble,
  jimbaran: Fish, sanur: Sailboat, bajra: Bell, ubud: Drama, tegallalang: Sprout, ulundanu: Trees, tamanayun: Landmark, lempuyang: MountainSnow,
  dealer: Car, canggu: Waves, kerobokan: Trees, seminyak: Sunset, legian: Waves, geger: Waves,
  kintamani: MountainSnow, tirtaempul: Landmark, goagajah: Landmark, gunungkawi: Mountain,
  tirtagangga: Waves, goalah: Mountain, kertagosa: Landmark, besakih: Mountain, gunungagung: MountainSnow,
  // Bali Timur
  padangbai: Anchor, candidasa: Waves, tamanujung: Landmark, amed: Fish, tulamben: Anchor,
  // Bali Utara & Kaldera
  batur: MountainSnow, tejakula: Palmtree, sekumpul: Waves, singaraja: Landmark, lovina: Fish, danaubuyan: Trees, pemuteran: Sailboat,
  // Bali Barat
  tnbb: Trees, gilimanuk: Anchor, menjangan: Palmtree, negara: Landmark, medewi: Waves, balian: Waves, jatiluwih: Sprout,
  // Nusa Lembongan, Ceningan & Nusa Penida
  jungutbatu: Sailboat, devilstear: Waves, bluelagoon: Waves, toyapakeh: Anchor, crystalbay: Fish,
  brokenbeach: Mountain, kelingking: Mountain, goagiriputri: Landmark, teletubbies: Sprout, atuh: Sunset, sampalan: Anchor,
}

const CATS: { id: PlaceCat | 'all'; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'nusa', label: 'Nusa' },
  { id: 'pantai', label: 'Pantai' },
  { id: 'pura', label: 'Pura' },
  { id: 'alam', label: 'Alam' },
  { id: 'kota', label: 'Kota' },
  { id: 'wisata', label: 'Wisata' },
]

export default function MapScreen({ game, hud, onClose }: { game: Game; hud: Hud; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [sel, setSel] = useState(hud.dest?.id ?? hud.place?.id ?? 'kelingking')
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<PlaceCat | 'all'>('all')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const drag = useRef<{ id: number; sx: number; sy: number; px: number; py: number; moved: boolean } | null>(null)

  const filtered = useMemo(() => filterPlaces(PLACES, query, cat), [query, cat])
  const p = PLACES.find((q) => q.id === sel) ?? filtered[0] ?? PLACES[0]
  const seen = useMemo(() => new Set(hud.visited), [hud.visited])
  const pct = (x: number, z: number) => ({ left: `${((x - X0) / (X1 - X0)) * 100}%`, top: `${((z - Z0) / (Z1 - Z0)) * 100}%` })

  useEffect(() => {
    const c = ref.current, x = c?.getContext('2d')
    if (!c || !x) return
    const m = game.mapImage(), s = game.mapState()
    c.width = m.width
    c.height = m.height
    x.drawImage(m, 0, 0)
    const X = (v: number) => ((v - X0) / (X1 - X0)) * m.width
    const Z = (v: number) => ((v - Z0) / (Z1 - Z0)) * m.height
    // Label pulau di atas peta
    x.font = '800 18px "Plus Jakarta Sans", system-ui, sans-serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.lineWidth = 6
    x.lineJoin = 'round'
    x.strokeStyle = 'rgba(13,28,34,.88)'
    x.fillStyle = 'rgba(255,246,228,.96)'
    for (const lb of ISLAND_LABELS) {
      x.strokeText(lb.name, X(lb.x), Z(lb.z))
      x.fillText(lb.name, X(lb.x), Z(lb.z))
    }
    if (s.route.length) {
      x.save()
      x.strokeStyle = '#0a9fe0'
      x.lineWidth = 8
      x.lineCap = x.lineJoin = 'round'
      if (s.route.length === 2) x.setLineDash([16, 12])
      x.beginPath()
      s.route.forEach((q, idx) => (idx ? x.lineTo(X(q[0]), Z(q[1])) : x.moveTo(X(q[0]), Z(q[1]))))
      x.stroke()
      x.restore()
    }
    x.save()
    x.translate(X(s.x), Z(s.z))
    x.rotate(Math.PI - s.yaw)
    x.fillStyle = '#ffffff'
    x.strokeStyle = '#0d1c22'
    x.lineWidth = 5
    x.beginPath()
    x.moveTo(0, -22); x.lineTo(15, 16); x.lineTo(0, 8); x.lineTo(-15, 16)
    x.closePath()
    x.stroke()
    x.fill()
    x.restore()
  }, [game, hud.dest])

  const resetView = () => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  return (
    <div className="absolute inset-0 flex bg-[#1e6482]" style={{ paddingLeft: 'var(--l)' }}>
      {/* Area peta interaktif dengan zoom & geser */}
      <div
        className="relative flex h-full flex-1 items-center justify-center overflow-hidden select-none"
        style={{ touchAction: 'none' }}
        onWheel={(e) => {
          e.preventDefault()
          setZoom((z) => Math.max(1, Math.min(3.6, Number((z + (e.deltaY < 0 ? 0.35 : -0.35)).toFixed(2)))))
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          const dx = e.clientX - d.sx, dy = e.clientY - d.sy
          if (Math.hypot(dx, dy) > 4) d.moved = true
          if (zoom > 1) setPan({ x: d.px + dx, y: d.py + dy })
        }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
      >
        <div
          className="relative max-h-full max-w-full transition-transform duration-75"
          style={{
            aspectRatio: `${X1 - X0} / ${Z1 - Z0}`,
            width: '100%',
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <canvas ref={ref} data-testid="full-map-canvas" className="h-full w-full" />
          {filtered.map((q) => {
            const I = ICON[q.id] ?? Waves
            const on = q.id === p.id
            const pinScale = Math.max(0.42, 1 / Math.sqrt(zoom))
            return (
              <button
                key={q.id}
                aria-label={q.name}
                title={q.name}
                onClick={() => setSel(q.id)}
                className="absolute flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                style={{ ...pct(q.x, q.z), zIndex: on ? 10 : 2, transform: `translate(-50%, -50%) scale(${pinScale})` }}
              >
                <span className={`flex items-center justify-center rounded-full border-2 border-white text-white shadow-md shadow-black/45 ${on ? 'size-8 bg-brick' : q.cat === 'nusa' ? (seen.has(q.id) ? 'size-[22px] bg-leaf' : 'size-[22px] bg-sea') : seen.has(q.id) ? 'size-[20px] bg-leaf' : 'size-[20px] bg-ink'}`}>
                  <I size={on ? 17 : 12} />
                </span>
              </button>
            )
          })}
        </div>

        {/* Kontrol zoom di pojok kiri bawah */}
        <div className="absolute bottom-3 left-3 z-20 flex gap-1.5" style={{ marginBottom: 'var(--b)' }}>
          <button
            aria-label="Perbesar peta"
            onClick={() => setZoom((z) => Math.min(3.6, Number((z + 0.5).toFixed(2))))}
            className="flex size-10 items-center justify-center rounded-xl bg-ink/85 text-cream shadow-md active:bg-ink"
          >
            <ZoomIn size={18} />
          </button>
          <button
            aria-label="Perkecil peta"
            onClick={() => {
              setZoom((z) => {
                const nz = Math.max(1, Number((z - 0.5).toFixed(2)))
                if (nz === 1) setPan({ x: 0, y: 0 })
                return nz
              })
            }}
            className="flex size-10 items-center justify-center rounded-xl bg-ink/85 text-cream shadow-md active:bg-ink"
          >
            <ZoomOut size={18} />
          </button>
          {zoom > 1 && (
            <button
              aria-label="Reset zoom peta"
              onClick={resetView}
              className="flex h-10 items-center gap-1 rounded-xl bg-ink/85 px-3 text-[12px] font-bold text-cream shadow-md active:bg-ink"
            >
              <Maximize2 size={14} /> {zoom.toFixed(1)}×
            </button>
          )}
        </div>

        {/* Legenda singkat */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-3 rounded-xl bg-ink/80 px-3 py-1.5 text-[11px] font-bold text-cream/90">
          <span className="flex items-center gap-1"><span className="inline-block size-2.5 rounded-full bg-leaf" /> Dikunjungi</span>
          <span className="flex items-center gap-1"><span className="inline-block size-2.5 rounded-full bg-sea" /> Nusa</span>
          <span className="hidden items-center gap-1 sm:flex"><span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-white" /> Rute Boat</span>
        </div>
      </div>

      {/* Panel detail & daftar lokasi dengan pencarian + filter kategori */}
      <aside className="flex h-full w-[min(325px,40cqw)] flex-col bg-ink" style={{ paddingRight: 'var(--r)', paddingTop: 'var(--t)', paddingBottom: 'var(--b)' }}>
        <div className="flex items-start justify-between gap-2 px-4 pt-2">
          <div>
            <p className="text-[11px] font-bold text-gold">{hud.visited.length} dari {PLACES.length} destinasi · Seluruh Bali & Nusa</p>
            <h2 className="font-display text-[21px] leading-tight font-bold">{p.name}</h2>
          </div>
          <button aria-label="Tutup peta" onClick={onClose} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cream/10 active:bg-cream/25">
            <X size={20} />
          </button>
        </div>
        <p className="px-4 pt-1 text-[12px] leading-snug text-cream/85">{p.desc}</p>
        <div className="flex gap-2 px-4 pt-2.5">
          <button
            onClick={() => {
              game.setDest(p.id)
              onClose()
            }}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-gold text-[13px] font-extrabold text-ink active:brightness-110"
          >
            <Navigation size={16} /> Arahkan GPS
          </button>
          <button
            onClick={() => {
              game.teleport(p.id)
              onClose()
            }}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border-2 border-cream/30 px-3 text-[13px] font-bold active:bg-cream/15"
          >
            <Zap size={16} /> Pindah
          </button>
        </div>

        {/* Kolom cari & filter kategori */}
        <div className="px-4 pt-3">
          <label className="flex h-9 items-center gap-2 rounded-lg bg-ink-2 px-2.5 ring-1 ring-cream/15 focus-within:ring-gold">
            <Search size={14} className="text-cream/60" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari Kelingking, Lovina, Ubud..."
              aria-label="Cari destinasi Bali"
              className="w-full bg-transparent text-[12px] font-semibold text-cream placeholder:text-cream/45 focus:outline-none"
            />
            {query && (
              <button aria-label="Hapus pencarian" onClick={() => setQuery('')} className="text-cream/60">
                <X size={13} />
              </button>
            )}
          </label>
          <div className="mt-2 flex flex-wrap gap-1">
            {CATS.map((c) => (
              <button
                key={c.id}
                aria-pressed={cat === c.id}
                onClick={() => setCat(c.id)}
                className={`rounded-md px-2 py-1 text-[11px] font-bold ${cat === c.id ? 'bg-gold text-ink' : 'bg-cream/10 text-cream/85 hover:bg-cream/20'}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <ul className="list mt-2.5 flex-1 overflow-y-auto border-t border-cream/10 px-2 pt-1">
          {filtered.length === 0 && (
            <li className="px-3 py-6 text-center text-[12px] text-cream/60">Tidak ada destinasi yang cocok.</li>
          )}
          {filtered.map((q) => {
            const I = ICON[q.id] ?? Waves
            return (
              <li key={q.id}>
                <button
                  onClick={() => setSel(q.id)}
                  className={`flex h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13px] font-bold ${q.id === p.id ? 'bg-cream/15 text-gold' : ''}`}
                >
                  <I size={15} className="shrink-0 opacity-85" />
                  <span className="flex-1 truncate">{q.short}</span>
                  {q.cat === 'nusa' && <span className="rounded bg-sea/30 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-200">Nusa</span>}
                  {seen.has(q.id) && <Check size={15} className="shrink-0 text-emerald-300" />}
                </button>
              </li>
            )
          })}
        </ul>
      </aside>
    </div>
  )
}
