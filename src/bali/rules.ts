/**
 * Logika murni permainan (save/load, ekonomi Warung, filter destinasi, & bantuan rute)
 * dipisah dari renderer/UI agar mudah diuji unit test.
 */

export type PlaceCat = 'pantai' | 'pura' | 'kota' | 'alam' | 'nusa' | 'wisata'

export type WarungItem = 'mie' | 'kopi' | 'es' | 'sembako'

export interface SaveDataV2 {
  v: 2
  visited: string[]
  collectedCoins: number[]
  wallet: number
  quality: 0 | 1 | 2
  muted: boolean
  hasJet: boolean
  fuel: number
  tod: number
  lastX: number | null
  lastZ: number | null
  lastYaw: number
  lastPlaceId: string | null
  eatAt: Record<WarungItem, number>
}

export interface WarungSpec {
  id: WarungItem
  label: string
  cost: number
  cooldownSec: number
  speedBoostSec: number
  refillFuel: boolean
  message: string
}

export const WARUNG_MENU: Record<WarungItem, WarungSpec> = {
  mie: {
    id: 'mie',
    label: 'Mie Spesial',
    cost: 2,
    cooldownSec: 12,
    speedBoostSec: 0,
    refillFuel: false,
    message: 'Nikmatnya Mie Spesial MieKopiEs! Tenaga pulih penuh.',
  },
  kopi: {
    id: 'kopi',
    label: 'Kopi Bali',
    cost: 1,
    cooldownSec: 15,
    speedBoostSec: 30,
    refillFuel: false,
    message: 'Kopi Bali mantap! Lari lebih kencang selama 30 detik.',
  },
  es: {
    id: 'es',
    label: 'Es Campur',
    cost: 1,
    cooldownSec: 12,
    speedBoostSec: 0,
    refillFuel: true,
    message: 'Segar banget Es Campur-nya!',
  },
  sembako: {
    id: 'sembako',
    label: 'Sembako & Gas',
    cost: 3,
    cooldownSec: 20,
    speedBoostSec: 0,
    refillFuel: true,
    message: 'Beli sembako, galon & gas 3kg! Jetpack terisi penuh.',
  },
}

export const DEFAULT_SAVE: SaveDataV2 = {
  v: 2,
  visited: [],
  collectedCoins: [],
  wallet: 10,
  quality: 1,
  muted: false,
  hasJet: false,
  fuel: 100,
  tod: 0.64,
  lastX: null,
  lastZ: null,
  lastYaw: 0,
  lastPlaceId: 'kuta',
  eatAt: { mie: 0, kopi: 0, es: 0, sembako: 0 },
}

export function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return v < min ? min : v > max ? max : v
}

export function parseSave(raw: string | null, validPlaceIds: Set<string>, maxCoinIdx: number, defaultQuality: 0 | 1 | 2): SaveDataV2 {
  const base: SaveDataV2 = {
    ...DEFAULT_SAVE,
    visited: [],
    collectedCoins: [],
    quality: defaultQuality,
    eatAt: { mie: 0, kopi: 0, es: 0, sembako: 0 },
  }
  if (!raw) return base
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') return base
    if (Array.isArray(parsed.visited)) {
      base.visited = [...new Set(parsed.visited.filter((id): id is string => typeof id === 'string' && validPlaceIds.has(id)))]
    }
    if (Array.isArray(parsed.collectedCoins)) {
      base.collectedCoins = [
        ...new Set(
          parsed.collectedCoins.filter(
            (i): i is number => typeof i === 'number' && Number.isInteger(i) && i >= 0 && (maxCoinIdx <= 0 || i < maxCoinIdx),
          ),
        ),
      ]
    }
    base.wallet = Math.floor(clampNum(parsed.wallet, 0, 99999, DEFAULT_SAVE.wallet))
    if (parsed.quality === 0 || parsed.quality === 1 || parsed.quality === 2) base.quality = parsed.quality
    base.muted = parsed.muted === true
    base.hasJet = parsed.hasJet === true
    base.fuel = clampNum(parsed.fuel, 0, 100, 100)
    base.tod = clampNum(parsed.tod, 0, 1, DEFAULT_SAVE.tod)
    base.lastX = typeof parsed.lastX === 'number' && Number.isFinite(parsed.lastX) ? parsed.lastX : null
    base.lastZ = typeof parsed.lastZ === 'number' && Number.isFinite(parsed.lastZ) ? parsed.lastZ : null
    base.lastYaw = clampNum(parsed.lastYaw, -Math.PI * 4, Math.PI * 4, 0)
    base.lastPlaceId = typeof parsed.lastPlaceId === 'string' && validPlaceIds.has(parsed.lastPlaceId) ? parsed.lastPlaceId : 'kuta'
    return base
  } catch {
    return base
  }
}

export interface WarungPurchaseResult {
  ok: boolean
  reason?: 'cooldown' | 'insufficient_funds'
  remainingSec?: number
  wallet: number
  fuel: number
  coffeeBoost: number
  message: string
}

export function applyWarungPurchase(
  item: WarungItem,
  state: { wallet: number; hasJet: boolean; fuel: number; coffeeBoost: number; lastEatSec: number; nowSec: number },
): WarungPurchaseResult {
  const spec = WARUNG_MENU[item]
  const elapsed = state.nowSec - state.lastEatSec
  if (state.lastEatSec > 0 && elapsed < spec.cooldownSec) {
    const rem = Math.ceil(spec.cooldownSec - elapsed)
    return {
      ok: false,
      reason: 'cooldown',
      remainingSec: rem,
      wallet: state.wallet,
      fuel: state.fuel,
      coffeeBoost: state.coffeeBoost,
      message: `Tunggu ${rem} detik sebelum pesan ${spec.label} lagi.`,
    }
  }
  if (state.wallet < spec.cost) {
    return {
      ok: false,
      reason: 'insufficient_funds',
      wallet: state.wallet,
      fuel: state.fuel,
      coffeeBoost: state.coffeeBoost,
      message: `Saldo kurang (${state.wallet}/${spec.cost} koin). Kumpulkan koin di jalan dulu!`,
    }
  }
  const nextFuel = spec.refillFuel && state.hasJet ? 100 : state.fuel
  const nextBoost = spec.speedBoostSec > 0 ? Math.max(state.coffeeBoost, spec.speedBoostSec) : state.coffeeBoost
  const fuelNote = spec.refillFuel && state.hasJet && item === 'es' ? ' (Jetpack 100%)' : ''
  return {
    ok: true,
    wallet: state.wallet - spec.cost,
    fuel: nextFuel,
    coffeeBoost: nextBoost,
    message: `${spec.message}${fuelNote}`,
  }
}

export interface PlaceLike {
  id: string
  name: string
  short: string
  desc: string
  cat?: PlaceCat
}

export function filterPlaces<T extends PlaceLike>(places: T[], query: string, cat: PlaceCat | 'all'): T[] {
  const q = query.trim().toLowerCase()
  return places.filter((p) => {
    if (cat !== 'all' && (p.cat ?? 'wisata') !== cat) return false
    if (!q) return true
    return p.name.toLowerCase().includes(q) || p.short.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)
  })
}

export function isSameRoadComponent(
  startNode: string,
  targetNode: string,
  neighbors: (id: string) => string[],
): boolean {
  if (startNode === targetNode) return true
  const seen = new Set<string>([startNode])
  const stack = [startNode]
  while (stack.length) {
    const u = stack.pop()!
    for (const v of neighbors(u)) {
      if (v === targetNode) return true
      if (!seen.has(v)) {
        seen.add(v)
        stack.push(v)
      }
    }
  }
  return false
}
