import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Bike, Camera, Car, ChevronsUp, Coffee, Coins, DoorOpen, Footprints, Fuel, IceCream, Map as MapIcon, Megaphone, Moon, Navigation, Package, Plane, Rocket, Sailboat, Settings, Stamp, Sun, UtensilsCrossed, X, Zap } from 'lucide-react'
import { toLocal, type Game, type Hud } from '../bali/engine'
import { PLACES } from '../bali/map'
import { WARUNG_MENU } from '../bali/rules'

/** stik kiri; muncul di tempat jari menyentuh */
function Stick({ game, ride }: { game: Game; ride: boolean }) {
  const [s, set] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)
  const id = useRef<number | null>(null)
  const org = useRef([0, 0])
  const R = 48
  const end = (e: React.PointerEvent) => {
    if (e.pointerId !== id.current) return
    id.current = null
    game.input.x = game.input.y = 0
    set(null)
  }
  return (
    <>
      <div
        className="absolute bottom-0 left-0 h-[62cqh] w-[40cqw]"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          if (id.current !== null) return
          id.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          game.sfx.unlock()
          const [x, y] = toLocal(e.clientX, e.clientY)
          org.current = [x, y]
          set({ x, y, dx: 0, dy: 0 })
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== id.current) return
          const [x, y] = toLocal(e.clientX, e.clientY)
          let dx = x - org.current[0], dy = y - org.current[1]
          const l = Math.hypot(dx, dy)
          if (l > R) {
            dx *= R / l
            dy *= R / l
          }
          game.input.x = dx / R
          game.input.y = dy / R
          set({ x: org.current[0], y: org.current[1], dx, dy })
        }}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <div
        className="pointer-events-none absolute flex size-[124px] items-center justify-center rounded-full border-2 border-cream/35 bg-ink/35"
        style={s ? { left: s.x - 62, top: s.y - 62 } : { left: 'calc(var(--l) + 10px)', bottom: 'calc(var(--b) + 6px)', opacity: 0.8 }}
      >
        {ride && (
          <>
            <span className="absolute left-2 text-lg leading-none text-cream/70">‹</span>
            <span className="absolute right-2 text-lg leading-none text-cream/70">›</span>
          </>
        )}
        <div className="size-[54px] rounded-full bg-cream/90 shadow-lg" style={s ? { transform: `translate(${s.dx}px,${s.dy}px)` } : undefined} />
      </div>
    </>
  )
}

function Pad({ size, label, onDown, onUp, gold, on, children, style }: { size: number; label: string; onDown: () => void; onUp?: () => void; gold?: boolean; on?: boolean; children: ReactNode; style?: React.CSSProperties }) {
  return (
    <button
      aria-label={label}
      data-on={on ? 'true' : undefined}
      className={`pad pointer-events-auto ${gold ? 'gold' : ''}`}
      style={{ width: size, height: size, ...style }}
      onPointerDown={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (onUp) e.currentTarget.setPointerCapture(e.pointerId)
        onDown()
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
    >
      {children}
      <span className="mt-0.5 text-[10px] leading-none font-bold">{label}</span>
    </button>
  )
}

function Radar({ game, onOpen }: { game: Game; onOpen: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const x = ref.current?.getContext('2d')
    if (!x) return
    const id = window.setInterval(() => game.radar(x, 296, 216), 66)
    return () => window.clearInterval(id)
  }, [game])
  return (
    <button aria-label="Buka peta" onClick={onOpen} className="pointer-events-auto block overflow-hidden rounded-2xl border-2 border-cream/70 shadow-lg shadow-black/30">
      <canvas ref={ref} width={296} height={216} className="h-[108px] w-[148px]" />
    </button>
  )
}

export default function HUD({ game, hud, onMap, onMenu }: { game: Game; hud: Hud; onMap: () => void; onMenu: () => void }) {
  const ride = hud.mode === 'ride', fly = hud.mode === 'fly', plane = hud.mode === 'plane', boat = hud.mode === 'boat'
  const [run, setRun] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    game.run = run
  }, [run, game])
  useEffect(() => {
    if (!hud.eatSpot) setMenuOpen(false)
  }, [hud.eatSpot])
  const hold = (k: 'gas' | 'brake' | 'up' | 'down') => ({ onDown: () => { game[k] = true }, onUp: () => { game[k] = false } })
  const top = (label: string, icon: ReactNode, f: () => void) => (
    <button key={label} aria-label={label} onClick={f} className="panel pointer-events-auto flex size-11 items-center justify-center rounded-full active:bg-cream/25">
      {icon}
    </button>
  )

  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="pointer-events-auto">
        <Stick game={game} ride={ride || plane || boat} />
      </div>

      {/* kiri atas: radar & status */}
      <div className="absolute flex gap-2.5" style={{ left: 'var(--l)', top: 'var(--t)' }}>
        <div>
          <Radar game={game} onOpen={onMap} />
          {hud.road && <p className="mt-1 max-w-[148px] truncate text-center text-[11px] font-bold [text-shadow:0_1px_3px_#000]">{hud.road}</p>}
        </div>
        <div className="flex flex-col items-start gap-1.5 text-[12px] font-bold tabular-nums">
          <span className="panel flex items-center gap-1.5 rounded-full px-2.5 py-1">
            {hud.night ? <Moon size={14} className="text-sky-200" /> : <Sun size={14} className="text-gold" />}
            {hud.clock}
          </span>
          <span className="panel flex items-center gap-1.5 rounded-full px-2.5 py-1" title="Koin koleksi / Saldo belanja">
            <Coins size={14} className="text-gold" />
            {hud.coins}/{hud.coinsMax}
            <span className="ml-1 border-l border-cream/25 pl-1.5 text-amber-200">{hud.wallet}</span>
          </span>
          <span className="panel flex items-center gap-1.5 rounded-full px-2.5 py-1" title="Destinasi dikunjungi">
            <Stamp size={14} className="text-emerald-300" />
            {hud.visited.length}/{PLACES.length}
          </span>
          {hud.coffeeBoost > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-amber-500/90 px-2.5 py-0.5 text-[11px] font-extrabold text-ink">
              <Zap size={12} /> Kopi {hud.coffeeBoost}d
            </span>
          )}
        </div>
      </div>

      {/* kanan atas */}
      <div className="absolute flex gap-2" style={{ right: 'var(--r)', top: 'var(--t)' }}>
        {top('Peta wisata', <MapIcon size={20} />, onMap)}
        {top('Ganti kamera', <Camera size={20} />, () => game.cycleView())}
        {top('Menu', <Settings size={20} />, onMenu)}
      </div>

      {/* tengah atas: GPS + pesan */}
      <div className="absolute flex flex-col items-center gap-1.5" style={{ top: 'var(--t)', left: 'calc(var(--l) + 240px)', right: 'calc(var(--r) + 156px)' }}>
        {hud.dest && (
          <div className="flex items-center gap-2 rounded-full bg-sea whitespace-nowrap py-1 pr-1 pl-3 text-[13px] font-bold text-white shadow-lg shadow-black/25">
            <Navigation size={15} />
            {hud.dest.short}
            <span className="tabular-nums opacity-90">{hud.destDist >= 1000 ? `${(hud.destDist / 1000).toFixed(1).replace('.', ',')} km` : `${hud.destDist} m`}</span>
            <button aria-label="Batalkan GPS" onClick={() => game.setDest(null)} className="pointer-events-auto flex size-7 items-center justify-center rounded-full bg-black/20">
              <X size={15} />
            </button>
          </div>
        )}
        {hud.toast && (
          <p key={hud.toastKey} role="status" className="toast max-w-[380px] rounded-xl bg-ink/80 px-3.5 py-1.5 text-center text-[13px] font-bold">
            {hud.toast}
          </p>
        )}
      </div>

      {/* kartu tempat wisata */}
      {hud.place && (
        <div key={hud.place.id} className="arrive absolute w-max max-w-[min(290px,33cqw)] border-l-4 border-gold bg-ink/80 py-2 pr-4 pl-3" style={{ left: 'var(--l)', top: 'calc(var(--t) + 136px)' }}>
          <p className="font-display text-[19px] leading-tight font-bold">{hud.place.name}</p>
          <p className="mt-0.5 text-[12px] leading-snug text-cream/85">{hud.place.desc}</p>
        </div>
      )}

      {/* tengah bawah: kecepatan / pesawat / jetpack */}
      <div className="pointer-events-none absolute inset-x-0 flex flex-col items-center gap-1.5" style={{ bottom: 'var(--b)' }}>
        {(ride || boat || plane) && (
          <div className="flex items-baseline gap-2 rounded-2xl bg-ink/75 px-3.5 py-0.5 [text-shadow:0_2px_6px_rgba(0,0,0,.7)]">
            <span className="font-display text-[40px] leading-none font-extrabold tabular-nums">{hud.kmh}</span>
            <span className="text-[12px] font-bold">km/jam</span>
            {plane && <span className="ml-2 font-display text-[22px] font-bold text-sky-200 tabular-nums">{hud.alt} m</span>}
          </div>
        )}
        {plane && (
          <div className="panel flex w-44 items-center gap-2 rounded-full px-3 py-1">
            <Plane size={13} className="text-sky-300" />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-cream/20">
              <div className="h-full rounded-full bg-sky-400" style={{ width: `${hud.throttle}%` }} />
            </div>
            <span className="w-8 text-right text-[10px] font-bold tabular-nums">{hud.throttle}%</span>
          </div>
        )}
        {fly && <span className="font-display text-[22px] leading-none font-bold tabular-nums [text-shadow:0_2px_6px_rgba(0,0,0,.6)]">{hud.alt} m di atas tanah</span>}
        {hud.jet && (fly || hud.refuel || hud.fuel < 100) && (
          <div className="panel flex w-44 items-center gap-2 rounded-full px-3 py-1.5">
            <Fuel size={14} className={hud.refuel ? 'text-emerald-300' : 'text-gold'} />
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-cream/20">
              <div className={`h-full rounded-full ${hud.fuel < 22 ? 'bg-brick' : hud.refuel ? 'bg-emerald-400' : 'bg-gold'}`} style={{ width: `${hud.fuel}%` }} />
            </div>
            <span className="w-7 text-right text-[11px] font-bold tabular-nums">{hud.fuel}%</span>
          </div>
        )}
      </div>

      {/* menu makan & minum Warung */}
      {hud.eatSpot && menuOpen && (
        <div
          className="panel pointer-events-auto absolute w-[276px] rounded-2xl bg-ink/90 p-3 shadow-2xl shadow-black/50"
          style={{ right: 'calc(var(--r) + 170px)', bottom: 'calc(var(--b) + 70px)' }}
        >
          <div className="mb-2 flex items-center justify-between">
            <div>
              <p className="font-display text-[17px] leading-none font-bold text-gold">{hud.eatSpot}</p>
              <p className="text-[10.5px] text-cream/75">Saldo kamu: <strong className="text-amber-200">{hud.wallet} koin</strong></p>
            </div>
            <button aria-label="Tutup menu warung" onClick={() => setMenuOpen(false)} className="flex size-7 items-center justify-center rounded-full bg-cream/10 active:bg-cream/25">
              <X size={15} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => { game.eatAtWarung('mie'); setMenuOpen(false) }}
              className="flex flex-col items-start rounded-xl bg-amber-500/20 p-2 text-left ring-1 ring-amber-400/40 active:scale-95"
            >
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-amber-200"><UtensilsCrossed size={14} /> Mie Spesial</span>
              <span className="mt-0.5 text-[10px] text-cream/80">{WARUNG_MENU.mie.cost} koin · Pulih</span>
            </button>
            <button
              onClick={() => { game.eatAtWarung('kopi'); setMenuOpen(false) }}
              className="flex flex-col items-start rounded-xl bg-orange-900/40 p-2 text-left ring-1 ring-orange-400/40 active:scale-95"
            >
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-orange-200"><Coffee size={14} /> Kopi Bali</span>
              <span className="mt-0.5 text-[10px] text-cream/80">{WARUNG_MENU.kopi.cost} koin · Lari 30d</span>
            </button>
            <button
              onClick={() => { game.eatAtWarung('es'); setMenuOpen(false) }}
              className="flex flex-col items-start rounded-xl bg-sky-500/20 p-2 text-left ring-1 ring-sky-400/40 active:scale-95"
            >
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-sky-200"><IceCream size={14} /> Es Campur</span>
              <span className="mt-0.5 text-[10px] text-cream/80">{WARUNG_MENU.es.cost} koin · Jetpack</span>
            </button>
            <button
              onClick={() => { game.eatAtWarung('sembako'); setMenuOpen(false) }}
              className="flex flex-col items-start rounded-xl bg-emerald-500/20 p-2 text-left ring-1 ring-emerald-400/40 active:scale-95"
            >
              <span className="flex items-center gap-1.5 text-[12px] font-extrabold text-emerald-200"><Package size={14} /> Galon & Gas</span>
              <span className="mt-0.5 text-[10px] text-cream/80">{WARUNG_MENU.sembako.cost} koin · Penuh</span>
            </button>
          </div>
        </div>
      )}

      {/* tombol Makan & Minum di Warung MieKopiEs */}
      {hud.eatSpot && !hud.board && (
        <button
          onPointerDown={(e) => {
            e.preventDefault()
            setMenuOpen((v) => !v)
          }}
          className="pointer-events-auto absolute flex h-12 items-center gap-2 rounded-full bg-gold px-5 text-[14px] font-extrabold text-ink shadow-lg shadow-black/30 active:scale-95"
          style={{ right: 'calc(var(--r) + 190px)', bottom: 'calc(var(--b) + 10px)' }}
        >
          <UtensilsCrossed size={19} />
          Makan &amp; Minum
        </button>
      )}

      {/* tombol naik kendaraan (motor, mobil, pesawat, perahu) */}
      {hud.board && (
        <button
          onPointerDown={(e) => {
            e.preventDefault()
            game.boardOrExit()
          }}
          className="pointer-events-auto absolute flex h-12 items-center gap-2 rounded-full bg-gold px-5 text-[14px] font-extrabold text-ink shadow-lg shadow-black/30 active:scale-95"
          style={{ right: 'calc(var(--r) + 190px)', bottom: 'calc(var(--b) + 10px)' }}
        >
          {hud.board.includes('Pesawat') ? (
            <Plane size={21} />
          ) : hud.board.includes('Speedboat') || hud.board.includes('Perahu') ? (
            <Sailboat size={21} />
          ) : hud.board === 'Skuter' ? (
            <Bike size={21} />
          ) : (
            <Car size={21} />
          )}
          Naik {hud.board}
        </button>
      )}

      {/* kanan bawah */}
      <div className="absolute" style={{ right: 'var(--r)', bottom: 'var(--b)' }}>
        {plane ? (
          <div className="flex items-end gap-2.5">
            <div className="flex flex-col gap-2">
              <Pad size={54} label="Turun" onDown={() => game.boardOrExit()}><DoorOpen size={20} /></Pad>
              <Pad size={66} label="Rem" {...hold('brake')}><ArrowDown size={24} /></Pad>
            </div>
            <div className="flex flex-col gap-2">
              <Pad size={70} label="Naik" {...hold('up')}><ArrowUp size={26} className="text-sky-300" /></Pad>
              <Pad size={66} label="Menukik" {...hold('down')}><ArrowDown size={24} className="text-amber-300" /></Pad>
            </div>
            <Pad size={92} label="Gas" gold {...hold('gas')} style={{ marginBottom: 20 }}><ChevronsUp size={36} /></Pad>
          </div>
        ) : boat ? (
          <div className="flex items-end gap-3">
            <Pad size={56} label="Turun" onDown={() => game.boardOrExit()}><DoorOpen size={20} /></Pad>
            <Pad size={78} label="Rem" {...hold('brake')}><ArrowDown size={28} /></Pad>
            <Pad size={96} label="Gas" gold {...hold('gas')} style={{ marginBottom: 24 }}><ChevronsUp size={38} /></Pad>
          </div>
        ) : ride ? (
          <div className="flex items-end gap-3">
            <div className="flex flex-col gap-2.5">
              <Pad size={54} label="Klakson" onDown={() => game.horn()}><Megaphone size={20} /></Pad>
              <Pad size={54} label="Turun" onDown={() => game.boardOrExit()}><DoorOpen size={20} /></Pad>
            </div>
            <Pad size={78} label="Rem" {...hold('brake')}><ArrowDown size={28} /></Pad>
            <Pad size={98} label="Gas" gold {...hold('gas')} style={{ marginBottom: 26 }}><ChevronsUp size={38} /></Pad>
          </div>
        ) : fly ? (
          <div className="flex items-end gap-3">
            <Pad size={62} label="Mendarat" onDown={() => game.toggleJet()}><Rocket size={22} className="rotate-135" /></Pad>
            <div className="flex flex-col gap-2.5">
              <Pad size={82} label="Naik" gold {...hold('up')}><ArrowUp size={30} /></Pad>
              <Pad size={66} label="Turun" {...hold('down')} style={{ alignSelf: 'center' }}><ArrowDown size={24} /></Pad>
            </div>
          </div>
        ) : (
          <div className="flex items-end gap-3">
            <Pad size={62} label="Lari" on={run} onDown={() => setRun((v) => !v)}><Footprints size={22} /></Pad>
            <div className="flex flex-col items-center gap-2.5">
              <Pad size={62} label="Jetpack" onDown={() => game.toggleJet()}><Rocket size={22} className={hud.jet ? 'text-gold' : 'opacity-55'} /></Pad>
              <Pad size={84} label="Lompat" gold onDown={() => game.jump()}><ArrowUp size={30} /></Pad>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
