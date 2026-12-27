/** Mesin suara prosedural ringan berbasis WebAudio */
export class SoundFX {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private engOsc: OscillatorNode[] = []
  private engGain: GainNode | null = null
  private jetSrc: AudioBufferSourceNode | null = null
  private jetGain: GainNode | null = null
  muted = false

  /** wajib dipanggil dari gesture user */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    this.ctx = new AC()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : 0.5
    this.master.connect(this.ctx.destination)
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.master && this.ctx) {
      this.master.gain.linearRampToValueAtTime(m ? 0 : 0.5, this.ctx.currentTime + 0.1)
    }
  }

  /** deru mesin motor, rpm 0..1 */
  setEngine(on: boolean, rpm: number) {
    if (!this.ctx || !this.master) return
    if (on && this.engOsc.length === 0) {
      const g = this.ctx.createGain()
      g.gain.value = 0
      const lp = this.ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 320
      g.connect(lp)
      lp.connect(this.master)
      const mk = (type: OscillatorType, detune: number) => {
        const o = this.ctx!.createOscillator()
        o.type = type
        o.detune.value = detune
        o.frequency.value = 52
        o.connect(g)
        o.start()
        return o
      }
      this.engOsc = [mk('sawtooth', 0), mk('square', 9)]
      this.engGain = g
    }
    if (!on && this.engOsc.length > 0) {
      const osc = this.engOsc
      const g = this.engGain!
      g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2)
      setTimeout(() => {
        osc.forEach((o) => o.stop())
        g.disconnect()
      }, 300)
      this.engOsc = []
      this.engGain = null
      return
    }
    if (on && this.engGain) {
      const f = 52 + rpm * 68
      this.engOsc.forEach((o, i) => o.frequency.setTargetAtTime(f * (i ? 1.5 : 1), this.ctx!.currentTime, 0.05))
      this.engGain.gain.setTargetAtTime(0.05 + rpm * 0.075, this.ctx.currentTime, 0.08)
    }
  }

  /** desis jetpack */
  setJet(on: boolean) {
    if (!this.ctx || !this.master) return
    if (on && !this.jetSrc) {
      const len = this.ctx.sampleRate * 1
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const bp = this.ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 900
      bp.Q.value = 0.7
      const g = this.ctx.createGain()
      g.gain.value = 0
      src.connect(bp)
      bp.connect(g)
      g.connect(this.master)
      src.start()
      g.gain.linearRampToValueAtTime(0.09, this.ctx.currentTime + 0.25)
      this.jetSrc = src
      this.jetGain = g
    } else if (!on && this.jetSrc) {
      const src = this.jetSrc
      const g = this.jetGain!
      g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.3)
      setTimeout(() => {
        src.stop()
        g.disconnect()
      }, 400)
      this.jetSrc = null
      this.jetGain = null
    }
  }

  private blip(freq: number, freq2: number, dur: number, type: OscillatorType, vol: number) {
    if (!this.ctx || !this.master) return
    const o = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, this.ctx.currentTime)
    o.frequency.exponentialRampToValueAtTime(freq2, this.ctx.currentTime + dur)
    g.gain.setValueAtTime(vol, this.ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur)
    o.connect(g)
    g.connect(this.master)
    o.start()
    o.stop(this.ctx.currentTime + dur + 0.02)
  }

  coin() {
    this.blip(880, 1560, 0.16, 'sine', 0.22)
  }
  pickup() {
    this.blip(420, 980, 0.3, 'triangle', 0.25)
  }
  click() {
    this.blip(660, 520, 0.07, 'square', 0.12)
  }
  horn() {
    this.blip(440, 440, 0.28, 'square', 0.18)
    this.blip(554, 554, 0.28, 'square', 0.14)
  }
  land() {
    this.blip(200, 90, 0.22, 'sine', 0.25)
  }
  crash(strength = 1) {
    if (!this.ctx || !this.master) return
    const len = Math.floor(this.ctx.sampleRate * 0.25)
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2)
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 600
    const g = this.ctx.createGain()
    g.gain.value = Math.min(0.4, 0.2 * strength)
    src.connect(lp)
    lp.connect(g)
    g.connect(this.master)
    src.start()
    this.blip(120, 40, 0.22, 'sawtooth', 0.18)
  }

  // ---------------- suasana: debur ombak & gamelan ----------------
  private sea: GainNode | null = null
  private next = 0
  /** sea 0..1 kedekatan pantai, gam 0..1 kedekatan pura/puri */
  ambience(sea: number, gam: number) {
    if (!this.ctx || !this.master) return
    if (!this.sea) {
      const len = this.ctx.sampleRate * 4
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
      const d = buf.getChannelData(0)
      let l = 0
      for (let i = 0; i < len; i++) {
        l = l * 0.965 + (Math.random() * 2 - 1) * 0.035
        d[i] = l * 7
      }
      const s = this.ctx.createBufferSource()
      s.buffer = buf
      s.loop = true
      const lfo = this.ctx.createOscillator()
      lfo.frequency.value = 0.13
      const lg = this.ctx.createGain()
      lg.gain.value = 0.35
      const swell = this.ctx.createGain()
      swell.gain.value = 0.65
      lfo.connect(lg)
      lg.connect(swell.gain)
      this.sea = this.ctx.createGain()
      this.sea.gain.value = 0
      s.connect(swell)
      swell.connect(this.sea)
      this.sea.connect(this.master)
      s.start()
      lfo.start()
    }
    const now = this.ctx.currentTime
    this.sea.gain.setTargetAtTime(sea * 0.32, now, 0.8)
    if (gam > 0.05 && now > this.next) {
      // pola kotekan sederhana pada laras pelog
      const scale = [277, 294, 330, 415, 440, 554, 587]
      for (let i = 0; i < 8; i++) {
        if (Math.random() < 0.22) continue
        const f = scale[(i * 3 + Math.floor(Math.random() * 3)) % scale.length]
        for (const [m, v] of [[1, 1], [2.76, 0.35], [1.012, 0.7]]) {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain()
          o.frequency.value = f * m
          const t = now + 0.05 + i * 0.21
          g.gain.setValueAtTime(0, t)
          g.gain.linearRampToValueAtTime(0.045 * v * gam, t + 0.008)
          g.gain.exponentialRampToValueAtTime(0.0004, t + 1.1)
          o.connect(g)
          g.connect(this.master)
          o.start(t)
          o.stop(t + 1.15)
        }
      }
      this.next = now + 1.68
    }
  }
  eat(kind: 'mie' | 'kopi' | 'es' | 'sembako') {
    if (kind === 'mie') {
      this.blip(480, 720, 0.12, 'triangle', 0.2)
      setTimeout(() => this.blip(600, 920, 0.15, 'sine', 0.22), 130)
    } else if (kind === 'kopi' || kind === 'es') {
      this.blip(640, 1080, 0.18, 'sine', 0.22)
      setTimeout(() => this.blip(980, 1320, 0.16, 'sine', 0.18), 110)
    } else {
      this.pickup()
    }
  }
  setPlaneEngine(on: boolean, throttle: number, isJet: boolean) {
    if (!this.ctx || !this.master) return
    if (on) {
      // gabungkan nada rendah + desis turbin halus
      this.setEngine(true, throttle * (isJet ? 0.55 : 0.9))
      this.setJet(isJet && throttle > 0.25)
    } else {
      this.setEngine(false, 0)
      this.setJet(false)
    }
  }
  splash() {
    this.crash(0.35)
  }
  suspend() {
    void this.ctx?.suspend()
  }
}
