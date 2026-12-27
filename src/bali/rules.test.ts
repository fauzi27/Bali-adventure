import test from 'node:test'
import assert from 'node:assert/strict'
import { applyWarungPurchase, filterPlaces, isSameRoadComponent, parseSave, WARUNG_MENU } from './rules'
import { buildMap, edges, FERRY_LINKS, findRoute, nodes, PLACES, terrainAt } from './map'

test('parseSave sanitizes invalid input and restores full v2 fields', () => {
  const validIds = new Set(['kuta', 'kelingking', 'lovina'])
  const raw = JSON.stringify({
    v: 2,
    visited: ['kuta', 'kuta', 'unknown', 'kelingking'],
    collectedCoins: [0, 2, 2, -1, 999],
    wallet: 24.8,
    quality: 2,
    muted: true,
    hasJet: true,
    fuel: 72,
    tod: 0.35,
    lastX: 1885,
    lastZ: 905,
    lastYaw: 1.2,
    lastPlaceId: 'kelingking',
  })
  const parsed = parseSave(raw, validIds, 50, 0)
  assert.deepEqual(parsed.visited, ['kuta', 'kelingking'])
  assert.deepEqual(parsed.collectedCoins, [0, 2])
  assert.equal(parsed.wallet, 24)
  assert.equal(parsed.quality, 2)
  assert.equal(parsed.muted, true)
  assert.equal(parsed.hasJet, true)
  assert.equal(parsed.fuel, 72)
  assert.equal(parsed.tod, 0.35)
  assert.equal(parsed.lastPlaceId, 'kelingking')

  // Corrupted JSON falls back cleanly
  const fallback = parseSave('{not-json', validIds, 50, 1)
  assert.equal(fallback.wallet, 10)
  assert.equal(fallback.quality, 1)
  assert.deepEqual(fallback.visited, [])
})

test('applyWarungPurchase enforces wallet cost, cooldown, and jetpack refill', () => {
  const r1 = applyWarungPurchase('mie', {
    wallet: 10,
    hasJet: false,
    fuel: 50,
    coffeeBoost: 0,
    lastEatSec: 0,
    nowSec: 100,
  })
  assert.equal(r1.ok, true)
  assert.equal(r1.wallet, 10 - WARUNG_MENU.mie.cost)

  // Immediate repeat blocked by cooldown
  const r2 = applyWarungPurchase('mie', {
    wallet: 10,
    hasJet: false,
    fuel: 50,
    coffeeBoost: 0,
    lastEatSec: 100,
    nowSec: 103,
  })
  assert.equal(r2.ok, false)
  assert.equal(r2.reason, 'cooldown')

  // Insufficient funds rejected
  const r3 = applyWarungPurchase('sembako', {
    wallet: 1,
    hasJet: true,
    fuel: 20,
    coffeeBoost: 0,
    lastEatSec: 0,
    nowSec: 200,
  })
  assert.equal(r3.ok, false)
  assert.equal(r3.reason, 'insufficient_funds')

  // Coffee applies 30s speed boost & Es refills jetpack
  const r4 = applyWarungPurchase('kopi', {
    wallet: 5,
    hasJet: true,
    fuel: 20,
    coffeeBoost: 0,
    lastEatSec: 0,
    nowSec: 200,
  })
  assert.equal(r4.ok, true)
  assert.equal(r4.coffeeBoost, 30)

  const r5 = applyWarungPurchase('es', {
    wallet: 5,
    hasJet: true,
    fuel: 20,
    coffeeBoost: 0,
    lastEatSec: 0,
    nowSec: 200,
  })
  assert.equal(r5.ok, true)
  assert.equal(r5.fuel, 100)
})

test('filterPlaces supports category and text search', () => {
  const nusa = filterPlaces(PLACES, '', 'nusa')
  assert.ok(nusa.some((p) => p.id === 'kelingking'))
  assert.ok(nusa.some((p) => p.id === 'bluelagoon'))
  assert.ok(nusa.some((p) => p.id === 'menjangan'))

  const search = filterPlaces(PLACES, 'lovina', 'all')
  assert.equal(search.length, 1)
  assert.equal(search[0].id, 'lovina')
})

test('full Bali map builds with 68 places, islands above sea, Yellow Bridge, and valid routing', () => {
  buildMap()
  assert.equal(PLACES.length, 68)
  const ids = new Set(PLACES.map((p) => p.id))
  assert.equal(ids.size, 68, 'All place IDs must be unique')
  assert.ok(FERRY_LINKS.length >= 6)

  // Key islands must sit above sea level
  assert.ok(terrainAt(-260, -2140) > 0, 'Singaraja should be on land')
  assert.ok(terrainAt(-2420, -1845) > 0, 'Gilimanuk should be on land')
  assert.ok(terrainAt(1590, -1270) > 0, 'Amed should be on land')
  assert.ok(terrainAt(1885, 905) > 0, 'Kelingking (Nusa Penida) should be on land')
  assert.ok(terrainAt(1410, 310) > 0, 'Nusa Lembongan should be on land')
  assert.ok(terrainAt(1585, 645) > 0, 'Nusa Ceningan should be on land')
  assert.ok(terrainAt(-2300, -2385) > 0, 'Pulau Menjangan should be on land')

  // Badung Strait between Sanur and Nusa Penida must remain open sea
  assert.ok(terrainAt(1100, 260) < 0, 'Badung Strait should be water')

  // No duplicate edges in road graph
  const edgeKeys = new Set<string>()
  for (const e of edges) {
    const k = [e.a, e.b].sort().join('--')
    assert.equal(edgeKeys.has(k), false, `Duplicate road edge detected: ${k}`)
    edgeKeys.add(k)
  }

  // Lembongan and Ceningan connected via Yellow Bridge
  const neighbors = (id: string) => nodes[id].edges.map((e) => (e.a === id ? e.b : e.a))
  assert.equal(isSameRoadComponent('LMB_J', 'CNG_B', neighbors), true)

  // Mainland Bali road loop connected from Gilimanuk -> Singaraja -> Amed -> Kuta -> Uluwatu
  assert.equal(isSameRoadComponent('GLM', 'SGR', neighbors), true)
  assert.equal(isSameRoadComponent('SGR', 'AMD', neighbors), true)
  assert.equal(isSameRoadComponent('AMD', 'ULU', neighbors), true)

  // Nusa Penida full loop connected
  assert.equal(isSameRoadComponent('PNP_T', 'PNP_A', neighbors), true)
  assert.equal(isSameRoadComponent('PNP_K', 'PNP_S', neighbors), true)

  // Same-island routing follows roads (> 2 points)
  const mainlandRoute = findRoute(-330, 40, -260, -2125)
  assert.ok(mainlandRoute.length > 5)

  // Cross-island routing gracefully returns direct sea-crossing line (2 points)
  const ferryRoute = findRoute(735, -90, 1885, 905)
  assert.equal(ferryRoute.length, 2)
})
