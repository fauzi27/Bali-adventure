import { useCallback, useEffect, useRef, useState } from 'react'
import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { Game, view, type Hud, type Quality } from './bali/engine'
import { PLACES } from './bali/map'
import HUD from './components/HUD'
import MapScreen from './components/MapScreen'
import splash from './assets/splash-bali.jpg'

type Screen = 'title' | 'loading' | 'play' | 'error'

/** ukuran panggung: selalu mendatar, diputar 90° bila ponsel dipegang tegak */
function useStage() {
  const read = () => {
    const w = window.innerWidth, h = window.innerHeight
    const turned = h > w && (window.matchMedia('(pointer: coarse)').matches || w < 700)
    return { w, h, turned }
  }
  const [s, set] = useState(read)
  useEffect(() => {
    const f = () => set(read())
    window.addEventListener('resize', f)
    window.addEventListener('orientationchange', f)
    return () => {
      window.removeEventListener('resize', f)
      window.removeEventListener('orientationchange', f)
    }
  }, [])
  view.rotated = s.turned
  return s
}

async function goLandscape() {
  try {
    if (!document.fullscreenElement && window.matchMedia('(pointer: coarse)').matches) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')
  } catch {
    /* browser tidak mengizinkan: panggung tetap diputar lewat CSS */
  }
}

export default function App() {
  const st = useStage()
  const [scr, setScr] = useState<Screen>('title')
  const [prog, setProg] = useState({ p: 0, s: '' })
  const [hud, setHud] = useState<Hud | null>(null)
  const [over, setOver] = useState<'map' | 'menu' | null>(null)
  const [errMsg, setErrMsg] = useState('')
  const cv = useRef<HTMLCanvasElement>(null)
  const game = useRef<Game | null>(null)

  useEffect(() => {
    game.current?.resize()
  }, [st, scr])
  useEffect(() => () => {
    game.current?.destroy()
    game.current = null
  }, [])

  const play = useCallback(async () => {
    void goLandscape()
    if (game.current) {
      setScr('play')
      setOver(null)
      game.current.sfx.unlock()
      game.current.start()
      return
    }
    setScr('loading')
    const g = new Game(cv.current!, setHud)
    game.current = g
    if (new URLSearchParams(location.search).has('debug')) (window as unknown as { game: Game }).game = g
    try {
      g.sfx.unlock()
      await g.build((p, s) => setProg({ p, s }))
      if (game.current !== g) return
      setScr('play')
      g.start()
    } catch (e) {
      console.error(e)
      game.current = null
      setErrMsg(e instanceof Error ? e.message : String(e))
      setScr('error')
    }
  }, [])

  // Dukung ?autostart=1 untuk langsung masuk gameplay & sinkronkan status ke body
  useEffect(() => {
    document.body.dataset.state = scr === 'play' ? (over ? 'paused' : 'playing') : scr === 'title' ? 'title' : scr
  }, [scr, over])
  useEffect(() => {
    if (new URLSearchParams(location.search).get('autostart') === '1') {
      void play()
    }
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('./sw.js').catch(() => { /* abaikan di dev/iframe */ })
    }
  }, [play])
  useEffect(() => {
    if (scr !== 'title') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        void play()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [scr, play])

  const open = useCallback((o: 'map' | 'menu') => {
    game.current?.pause()
    setOver(o)
  }, [])
  const close = useCallback(() => {
    setOver(null)
    game.current?.sfx.unlock()
    game.current?.start()
  }, [])

  // Kontrol remote Android TV (D-Pad, OK, Back, Menu) & keyboard untuk buka/tutup jeda/peta
  useEffect(() => {
    if (scr !== 'play') return
    const onKey = (e: KeyboardEvent) => {
      const k = e.key
      if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack') {
        e.preventDefault()
        if (over) close()
        else open('menu')
      } else if (k === 'ContextMenu' || k === 'p' || k === 'P') {
        e.preventDefault()
        if (over === 'menu') close()
        else open('menu')
      } else if (k === 'Tab') {
        e.preventDefault()
        if (over === 'map') close()
        else open('map')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [scr, over, open, close])

  const style = st.turned ? { width: st.h, height: st.w, left: st.w, top: 0, transform: 'rotate(90deg)', transformOrigin: 'top left' } : { width: st.w, height: st.h, left: 0, top: 0 }
  const g = game.current
  return (
    <main className={`stage ${st.turned ? 'turned' : ''}`} style={style} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={cv} className="absolute inset-0 h-full w-full" style={{ touchAction: 'none' }} />

      {scr === 'play' && g && hud && !over && <HUD game={g} hud={hud} onMap={() => open('map')} onMenu={() => open('menu')} />}
      {scr === 'play' && g && hud && over === 'map' && <MapScreen game={g} hud={hud} onClose={close} />}
      {scr === 'play' && g && hud && over === 'menu' && (
        <Menu
          game={g}
          hud={hud}
          onClose={close}
          onTitle={() => {
            setOver(null)
            setScr('title')
          }}
        />
      )}

      {scr !== 'play' && (
        <div className="absolute inset-0 overflow-hidden bg-ink">
          <img src={splash} alt="SZ mengendarai skuter merah di tepi laut Bali" className="drift absolute inset-0 h-full w-full object-cover object-[60%_50%]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(13,28,34,.86)_0%,rgba(13,28,34,.5)_36%,rgba(13,28,34,0)_62%)]" />
          <div className="absolute inset-y-0 flex w-[52cqw] max-w-[560px] flex-col justify-center" style={{ left: 'calc(var(--l) + 3cqw)' }}>
            <h1 className="font-display text-[clamp(38px,17cqh,104px)] leading-[0.86] font-extrabold text-cream">
              SZ Keliling
              <br />
              <span className="text-gold">Bali</span>
            </h1>
            <p className="mt-[3cqh] max-w-[36ch] text-[clamp(13px,4cqh,18px)] leading-snug font-semibold text-cream/90">
              Jelajahi {PLACES.length} destinasi seluruh Pulau Bali hingga Nusa Penida, Lembongan, Ceningan &amp; Pulau Menjangan. Naik skuter, mobil, perahu, hingga pesawat!
            </p>
            {scr === 'title' && (
              <button data-start="true" autoFocus onClick={play} className="mt-[5cqh] flex h-[clamp(48px,15cqh,68px)] w-fit items-center gap-3 rounded-full bg-gold pr-8 pl-6 text-[clamp(16px,5cqh,22px)] font-extrabold text-ink shadow-xl shadow-black/30 focus-visible:ring-4 focus-visible:ring-cream active:scale-[.97]">
                <Play size={24} fill="currentColor" /> {g ? 'Lanjutkan' : 'Mulai jalan-jalan'}
              </button>
            )}
            {scr === 'loading' && (
              <div className="mt-[5cqh] w-[min(340px,40cqw)]" role="status">
                <div className="h-3 overflow-hidden rounded-full bg-cream/25">
                  <div className="h-full rounded-full bg-gold transition-[width] duration-300" style={{ width: `${prog.p * 100}%` }} />
                </div>
                <p className="mt-2 text-[14px] font-bold">{prog.s}</p>
              </div>
            )}
            {scr === 'error' && (
              <div className="mt-[4cqh] max-w-[40ch] text-[14px] font-semibold">
                <p>Grafis 3D tidak bisa dijalankan di browser ini. Perbarui Android System WebView / Chrome, lalu coba lagi.</p>
                {errMsg && <p className="mt-2 font-mono text-[12px] text-cream/75 break-words">{errMsg}</p>}
                {(() => {
                  const wv = new URLSearchParams(location.search).get('wv')
                  const ua = navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0]
                  const info = [wv && `WebView: ${wv}`, ua].filter(Boolean).join(' • ')
                  return info ? <p className="mt-1 font-mono text-[11px] text-cream/60 break-words">{info}</p> : null
                })()}
                <button autoFocus onClick={play} className="mt-3 h-11 rounded-full bg-gold px-6 font-extrabold text-ink focus-visible:ring-4 focus-visible:ring-cream">Coba lagi</button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}

function Menu({ game, hud, onClose, onTitle }: { game: Game; hud: Hud; onClose: () => void; onTitle: () => void }) {
  const [q, setQ] = useState<Quality>(hud.quality)
  const [mute, setMute] = useState(hud.muted)
  const [confirmReset, setConfirmReset] = useState(false)
  return (
    <div className="absolute inset-0 flex items-center justify-center gap-[5cqw] bg-ink/85 px-[6cqw]">
      <div className="flex w-[300px] flex-col gap-3">
        <h2 className="font-display text-[28px] leading-none font-bold">Jeda</h2>
        <button autoFocus onClick={onClose} className="h-12 rounded-xl bg-gold text-[16px] font-extrabold text-ink focus-visible:ring-4 focus-visible:ring-cream active:brightness-110">Lanjut bermain</button>
        <div>
          <p className="mb-1.5 text-[13px] font-bold text-cream/80">Kualitas grafis</p>
          <div className="flex overflow-hidden rounded-xl border-2 border-cream/30">
            {(['Ringan', 'Sedang', 'Tinggi'] as const).map((t, i) => (
              <button
                key={t}
                aria-pressed={q === i}
                onClick={() => {
                  setQ(i as Quality)
                  game.setQuality(i as Quality)
                }}
                className={`h-11 flex-1 text-[14px] font-bold ${q === i ? 'bg-cream text-ink' : ''}`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              game.mute()
              setMute(game.sfx.muted)
            }}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-cream/30 text-[14px] font-bold"
          >
            {mute ? <VolumeX size={18} /> : <Volume2 size={18} />} {mute ? 'Suara mati' : 'Suara hidup'}
          </button>
          <button onClick={onTitle} className="h-11 flex-1 rounded-xl border-2 border-cream/30 text-[14px] font-bold">Layar judul</button>
        </div>
        <button
          onClick={() => {
            if (!confirmReset) return setConfirmReset(true)
            game.resetProgress()
            setConfirmReset(false)
            onClose()
          }}
          className={`flex h-10 items-center justify-center gap-2 rounded-xl border-2 text-[13px] font-bold ${confirmReset ? 'border-brick bg-brick text-cream' : 'border-cream/25 text-cream/80'}`}
        >
          <RotateCcw size={15} /> {confirmReset ? 'Klik lagi untuk reset semua progres' : 'Reset progres'}
        </button>
      </div>
      <dl className="grid max-w-[360px] grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px] leading-snug">
        {[
          ['Kamera', 'Geser area kosong di layar'],
          ['Jalan', 'Stik kiri, dorong penuh untuk lari'],
          ['Kendaraan', 'Naik skuter, mobil, truk, bus, perahu cepat ke Nusa Penida, hingga pesawat!'],
          ['Warung', 'Mampir ke Warung MieKopiEs, Lovina, atau Penida (pakai saldo koin)'],
          ['Jetpack', 'Ambil di Pantai Kuta, isi ulang di SPBU seluruh Bali & Nusa'],
          ['Tujuan', 'Buka peta, zoom/cari 68 tempat seluruh Bali & Nusa, lalu tekan Arahkan GPS'],
          ['Keyboard', 'WASD, E naik/turun, Spasi lompat/naik pesawat, F menukik, J jetpack, C kamera'],
          ['Remote TV', 'D-Pad jalan/setir, OK naik/turun kendaraan, Back/P jeda, Tab peta'],
        ].map(([a, b]) => (
          <div key={a} className="contents">
            <dt className="font-bold text-gold">{a}</dt>
            <dd className="text-cream/90">{b}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
