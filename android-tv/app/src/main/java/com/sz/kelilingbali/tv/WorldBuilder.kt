package com.sz.kelilingbali.tv

import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sin
import kotlin.math.sqrt

class WorldMeshes(
    val terrain: GlMesh,
    val ocean: GlMesh,
    val roads: GlMesh,
    val yellowBridge: GlMesh,
    val brickWalls: GlMesh,
    val roofs: GlMesh,
    val props: GlMesh,
    val coins: List<CoinNode>,
    val trafficRoutes: List<TrafficUnit>
)

data class CoinNode(val id: String, val x: Float, val y: Float, val z: Float)

data class TrafficUnit(
    val road: BaliRoad,
    val speed: Float,
    val isBoat: Boolean,
    val isCar: Boolean,
    var progress: Float
)

/**
 * Pembangun dunia Bali & Nusa Penida bergaya visual mendekati versi web Three.js:
 * - Normal medan halus & per-vertex biome blending (pasir emas, sawah hijau segar, gunung vulkanik, kapur Nusa Penida)
 * - Jalan aspal bertekstur lengkap garis tepi, garis putus-putus, dan kerb hitam-putih
 * - Dinding bata merah Bali & atap genteng terakota bertekstur
 * - Pohon kelapa berpelepah melengkung, penjor, lampu jalan, SPBU, warung, pura, GWK, T-Rex Kelingking
 * - Kendaraan lalu lintas hidup bergerak di jalan & laut
 */
object WorldBuilder {

    fun build(data: BaliData): WorldMeshes {
        val terrain = buildSmoothTerrain(data)
        val ocean = buildOcean(data)
        val (roads, yb) = buildRoadsAndBridges(data)
        val (bricks, roofs, props) = buildLandmarks(data)
        val coins = data.places.map {
            CoinNode(it.id, it.ax, max(0.9f, data.groundAt(it.ax, it.az)) + 2.0f, it.az)
        }
        val traffic = buildTraffic(data)
        return WorldMeshes(terrain, ocean, roads, yb, bricks, roofs, props, coins, traffic)
    }

    private fun buildSmoothTerrain(data: BaliData): GlMesh {
        val gx = data.gx
        val gz = data.gz
        val dx = (data.x1 - data.x0) / (gx - 1)
        val dz = (data.z1 - data.z0) / (gz - 1)

        // Pra-hitung normal halus dari sel tetangga (menghilangkan kotak patah!)
        val nxArr = FloatArray(gx * gz)
        val nyArr = FloatArray(gx * gz)
        val nzArr = FloatArray(gx * gz)
        for (j in 0 until gz) {
            for (i in 0 until gx) {
                val hl = data.heights[j * gx + (i - 1).coerceAtLeast(0)]
                val hr = data.heights[j * gx + (i + 1).coerceAtMost(gx - 1)]
                val hd = data.heights[(j - 1).coerceAtLeast(0) * gx + i]
                val hu = data.heights[(j + 1).coerceAtMost(gz - 1) * gx + i]
                var nx = (hl - hr) / (2f * dx)
                var ny = 1f
                var nz = (hd - hu) / (2f * dz)
                val l = sqrt(nx * nx + ny * ny + nz * nz)
                nx /= l; ny /= l; nz /= l
                val idx = j * gx + i
                nxArr[idx] = nx; nyArr[idx] = ny; nzArr[idx] = nz
            }
        }

        // Warna per-vertex untuk transisi pasir -> rumput -> sawah -> gunung -> kapur yang halus
        val crArr = FloatArray(gx * gz)
        val cgArr = FloatArray(gx * gz)
        val cbArr = FloatArray(gx * gz)
        for (j in 0 until gz) {
            for (i in 0 until gx) {
                val idx = j * gx + i
                val y = data.heights[idx]
                val mat = data.mats[idx].toInt() and 0xFF
                val r: Int; val g: Int; val b: Int
                when {
                    y < -0.6f -> { r = 24; g = 118; b = 148 }
                    mat == 5 -> { r = 222; g = 210; b = 182 } // tebing kapur putih Nusa Penida & Uluwatu
                    mat == 4 && y > 105f -> { r = 128; g = 114; b = 104 } // puncak vulkanik Agung/Batur
                    mat == 4 -> { r = 138; g = 130; b = 112 }
                    mat == 1 || y < 2.2f -> { r = 236; g = 212; b = 158 } // pantai pasir hangat Kuta
                    mat == 3 -> { r = 132; g = 186; b = 72 } // sawah hijau segar
                    y > 72f -> { r = 64; g = 126; b = 64 } // hutan dataran tinggi
                    else -> { r = 92; g = 158; b = 70 } // padang tropis Bali
                }
                crArr[idx] = r / 255f
                cgArr[idx] = g / 255f
                cbArr[idx] = b / 255f
            }
        }

        val m = MeshBuilder(gx * gz * 6 * 11 / 2)
        val uvTile = 1f / 48f

        fun pushVert(i: Int, j: Int) {
            val idx = j * gx + i
            val wx = data.x0 + i * dx
            val wy = data.heights[idx]
            val wz = data.z0 + j * dz
            m.vertex(
                wx, wy, wz,
                nxArr[idx], nyArr[idx], nzArr[idx],
                crArr[idx], cgArr[idx], cbArr[idx],
                wx * uvTile, wz * uvTile
            )
        }

        for (j in 0 until gz - 1) {
            for (i in 0 until gx - 1) {
                val y00 = data.heights[j * gx + i]
                val y10 = data.heights[j * gx + i + 1]
                val y01 = data.heights[(j + 1) * gx + i]
                val y11 = data.heights[(j + 1) * gx + i + 1]
                if (y00 < -3.5f && y10 < -3.5f && y01 < -3.5f && y11 < -3.5f) continue
                pushVert(i, j + 1)
                pushVert(i + 1, j + 1)
                pushVert(i + 1, j)
                pushVert(i, j + 1)
                pushVert(i + 1, j)
                pushVert(i, j)
            }
        }

        // Danau vulkanik (Bratan, Batur, Buyan, Tamblingan)
        for (lk in data.lakes) {
            m.disc(lk.x, lk.y + 0.7f, lk.z, lk.r * 0.94f, 20, 0x2299C9)
        }

        // Siluet jauh Pulau Jawa (barat) & Lombok / Gunung Rinjani (timur)
        m.cylinder(data.x0 - 1150f, -18f, -1950f, 920f, 120f, 230f, 12, 0x4E726B)
        m.cylinder(data.x1 + 1350f, -18f, -1100f, 1120f, 110f, 290f, 12, 0x4A6D70)

        return m.build()
    }

    private fun buildOcean(data: BaliData): GlMesh {
        val m = MeshBuilder(128)
        val pad = 4200f
        val x0 = data.x0 - pad
        val x1 = data.x1 + pad
        val z0 = data.z0 - pad
        val z1 = data.z1 + pad
        val tile = 1f / 110f
        m.quadFlat(
            x0, -0.35f, z1,
            x1, -0.35f, z1,
            x1, -0.35f, z0,
            x0, -0.35f, z0,
            0.88f, 0.98f, 1.0f,
            0f, 0f,
            (x1 - x0) * tile, (z1 - z0) * tile
        )
        return m.build()
    }

    private fun buildRoadsAndBridges(data: BaliData): Pair<GlMesh, GlMesh> {
        val mRoad = MeshBuilder(24576)
        val mYb = MeshBuilder(4096)

        for (road in data.roads) {
            val halfW = when {
                road.yellowBridge -> 5.0f
                road.kind == "tol" -> 11.2f
                road.kind == "raya" -> 7.8f
                else -> 5.2f
            }
            val pts = road.pts
            val count = pts.size / 3
            var vAccum = 0f
            for (i in 0 until count - 1) {
                val ax = pts[i * 3]
                val ay = (if (road.yellowBridge) data.yellowBridge.y else max(0.4f, data.groundAt(pts[i * 3], pts[i * 3 + 2]))) + 0.48f
                val az = pts[i * 3 + 2]
                val bx = pts[(i + 1) * 3]
                val by = (if (road.yellowBridge) data.yellowBridge.y else max(0.4f, data.groundAt(pts[(i + 1) * 3], pts[(i + 1) * 3 + 2]))) + 0.48f
                val bz = pts[(i + 1) * 3 + 2]
                val dx = bx - ax
                val dz = bz - az
                val l = hypot(dx, dz)
                if (l < 0.2f) continue
                val px = (-dz / l) * halfW
                val pz = (dx / l) * halfW
                val v0 = vAccum * 0.045f
                val v1 = (vAccum + l) * 0.045f
                vAccum += l
                if (road.yellowBridge) {
                    mYb.quadFlat(ax - px, ay, az - pz, ax + px, ay, az + pz, bx + px, by, bz + pz, bx - px, by, bz - pz, 0.98f, 0.80f, 0.08f)
                } else {
                    val r = if (road.kind == "tol") 1.0f else 0.98f
                    val g = if (road.kind == "tol") 0.92f else 0.98f
                    val b = if (road.kind == "tol") 0.82f else 0.98f
                    // UV tepat: u=0..1 melintasi lebar jalan agar garis tengah & kerb selalu lurus rapi!
                    mRoad.triFlat(ax - px, ay, az - pz, ax + px, ay, az + pz, bx + px, by, bz + pz, r, g, b, 0f, v0, 1f, v0, 1f, v1)
                    mRoad.triFlat(ax - px, ay, az - pz, bx + px, by, bz + pz, bx - px, by, bz - pz, r, g, b, 0f, v0, 1f, v1, 0f, v1)
                }
            }
        }

        // Menara gantung, pagar kuning & kabel Jembatan Kuning (Lembongan <-> Ceningan)
        val yb = data.yellowBridge
        val midX = (yb.ax + yb.bx) * 0.5f
        val midZ = (yb.az + yb.bz) * 0.5f
        mYb.box(yb.ax - 4.8f, yb.y + 5.5f, yb.az, 1.4f, 12f, 1.4f, 0xFACC15)
        mYb.box(yb.ax + 4.8f, yb.y + 5.5f, yb.az, 1.4f, 12f, 1.4f, 0xFACC15)
        mYb.box(yb.ax, yb.y + 11.2f, yb.az, 11.4f, 1.6f, 2.0f, 0xEAB308)
        mYb.box(yb.bx - 4.8f, yb.y + 5.5f, yb.bz, 1.4f, 12f, 1.4f, 0xFACC15)
        mYb.box(yb.bx + 4.8f, yb.y + 5.5f, yb.bz, 1.4f, 12f, 1.4f, 0xFACC15)
        mYb.box(yb.bx, yb.y + 11.2f, yb.bz, 11.4f, 1.6f, 2.0f, 0xEAB308)
        mYb.box(midX - 4.8f, yb.y + 1.1f, midZ, 0.5f, 1.8f, 74f, 0xFACC15)
        mYb.box(midX + 4.8f, yb.y + 1.1f, midZ, 0.5f, 1.8f, 74f, 0xFACC15)
        mYb.box(midX - 4.8f, yb.y + 8.6f, midZ, 0.3f, 0.3f, 74f, 0xEAB308)
        mYb.box(midX + 4.8f, yb.y + 8.6f, midZ, 0.3f, 0.3f, 74f, 0xEAB308)

        // Landasan pacu Bandara Ngurah Rai + garis marka
        val rw = data.runway
        mYb.box(rw.x, rw.y + 0.25f, rw.z, rw.hx * 2f, 0.45f, rw.hz * 2f, 0x2F3542)
        var rx = rw.x - rw.hx + 28f
        while (rx < rw.x + rw.hx - 20f) {
            mYb.box(rx, rw.y + 0.52f, rw.z, 22f, 0.08f, 2.2f, 0xF8FAFC)
            rx += 44f
        }
        // Menara ATC Bandara + atap terminal
        mYb.cylinder(rw.x + 120f, rw.y, rw.z - 65f, 7.5f, 5.2f, 38f, 10, 0xE2E8F0)
        mYb.box(rw.x + 120f, rw.y + 41f, rw.z - 65f, 15f, 7.5f, 15f, 0x0EA5E9)
        mYb.box(rw.x + 10f, rw.y + 9f, rw.z - 75f, 110f, 14f, 34f, 0xF1F5F9)

        // Penanda jalur penyeberangan perahu di laut
        for (fer in data.ferries) {
            val count = fer.pts.size / 2
            for (i in 0 until count - 1) {
                val ax = fer.pts[i * 2]; val az = fer.pts[i * 2 + 1]
                val bx = fer.pts[(i + 1) * 2]; val bz = fer.pts[(i + 1) * 2 + 1]
                val dist = hypot(bx - ax, bz - az)
                val steps = max(2, (dist / 85f).toInt())
                for (s in 1 until steps) {
                    val t = s.toFloat() / steps
                    val fx = ax + (bx - ax) * t
                    val fz = az + (bz - az) * t
                    mYb.cylinder(fx, -0.35f, fz, 2.0f, 1.3f, 2.6f, 6, 0xF8FAFC)
                }
            }
        }

        return Pair(mRoad.build(), mYb.build())
    }

    private fun buildLandmarks(data: BaliData): Triple<GlMesh, GlMesh, GlMesh> {
        val mBrick = MeshBuilder(16384)
        val mRoof = MeshBuilder(16384)
        val mProps = MeshBuilder(24576)

        fun candiBentar(x: Float, y: Float, z: Float, scale: Float = 1f) {
            val h = 11.5f * scale
            // Undak-undak batu bata merah Bali bertingkat
            for (side in floatArrayOf(-1f, 1f)) {
                val sx = x + side * 4.5f * scale
                mBrick.box(sx, y + h * 0.28f, z, 4.4f * scale, h * 0.56f, 3.6f * scale, 0xE6C3A8, 0.25f)
                mBrick.box(sx, y + h * 0.68f, z, 3.4f * scale, h * 0.32f, 3.0f * scale, 0xDFB89A, 0.25f)
                mBrick.box(sx, y + h * 0.94f, z, 2.3f * scale, h * 0.24f, 2.2f * scale, 0xD8AA88, 0.25f)
                mBrick.box(sx, y + h * 1.12f, z, 1.4f * scale, h * 0.16f, 1.4f * scale, 0xD2A07C, 0.25f)
            }
            // Kain poleng hitam-putih di sisi gerbang
            mProps.box(x - 4.5f * scale, y + 1.8f * scale, z + 1.9f * scale, 2.6f * scale, 3.2f * scale, 0.2f * scale, 0x1E293B)
            mProps.box(x + 4.5f * scale, y + 1.8f * scale, z + 1.9f * scale, 2.6f * scale, 3.2f * scale, 0.2f * scale, 0xF8FAFC)
        }

        fun meru(x: Float, y: Float, z: Float, tiers: Int = 3) {
            mBrick.box(x, y + 2.6f, z, 6.4f, 5.2f, 6.4f, 0xE2C4AE, 0.25f)
            var cy = y + 5.2f
            for (t in 0 until tiers) {
                val r = 5.8f - t * 0.95f
                mProps.cylinder(x, cy, z, r, r * 0.28f, 3.1f, 4, 0x1E242E)
                cy += 3.2f
            }
            mProps.cylinder(x, cy, z, 0.35f, 0.08f, 2.4f, 6, 0xFACC15)
        }

        fun bale(x: Float, y: Float, z: Float, w: Float, d: Float) {
            mBrick.box(x, y + 0.6f, z, w, 1.2f, d, 0xE5D4C0, 0.3f)
            mProps.box(x - w * 0.4f, y + 2.8f, z - d * 0.4f, 0.5f, 3.6f, 0.5f, 0x6D3E20)
            mProps.box(x + w * 0.4f, y + 2.8f, z - d * 0.4f, 0.5f, 3.6f, 0.5f, 0x6D3E20)
            mProps.box(x - w * 0.4f, y + 2.8f, z + d * 0.4f, 0.5f, 3.6f, 0.5f, 0x6D3E20)
            mProps.box(x + w * 0.4f, y + 2.8f, z + d * 0.4f, 0.5f, 3.6f, 0.5f, 0x6D3E20)
            mRoof.cylinder(x, y + 4.4f, z, max(w, d) * 0.72f, 0.8f, 3.2f, 4, 0xFFFFFF)
        }

        fun penjor(x: Float, y: Float, z: Float) {
            mProps.cylinder(x, y, z, 0.16f, 0.10f, 8.5f, 5, 0xEAB308)
            mProps.box(x + 1.2f, y + 8.4f, z, 2.4f, 0.25f, 0.25f, 0xFDE047)
            mProps.box(x + 2.2f, y + 7.4f, z, 0.45f, 2.0f, 0.45f, 0xFEF9C3)
        }

        fun spbu(x: Float, y: Float, z: Float) {
            mProps.box(x, y + 0.3f, z, 18f, 0.6f, 12f, 0x94A3B8)
            mProps.box(x - 6f, y + 3.2f, z, 0.9f, 6.2f, 0.9f, 0xE2E8F0)
            mProps.box(x + 6f, y + 3.2f, z, 0.9f, 6.2f, 0.9f, 0xE2E8F0)
            mProps.box(x, y + 6.4f, z, 19f, 1.4f, 11f, 0xDC2626)
            mProps.box(x, y + 7.2f, z, 19.2f, 0.4f, 11.2f, 0xF8FAFC)
        }

        for ((idx, p) in data.places.withIndex()) {
            val y = max(0.2f, data.terrainAt(p.x, p.z))
            when {
                p.id == "gwk" -> {
                    mBrick.box(p.x, y + 9f, p.z, 26f, 18f, 26f, 0xD2C4B0, 0.2f)
                    mProps.cylinder(p.x, y + 18f, p.z, 11f, 6.5f, 28f, 8, 0x0F766E)
                    mProps.box(p.x, y + 38f, p.z - 2f, 44f, 13f, 5.5f, 0x0D9488)
                    mProps.sphere(p.x, y + 48f, p.z, 5.5f, 6, 8, 0xFACC15)
                }
                p.id == "kelingking" -> {
                    // Tanjung kapur T-Rex Nusa Penida berlapis
                    mProps.cylinder(p.x - 16f, y - 16f, p.z + 38f, 24f, 13f, 30f, 8, 0xDCD3BE)
                    mProps.cylinder(p.x - 26f, y - 18f, p.z + 58f, 15f, 8f, 24f, 8, 0xE5DDCB)
                    bale(p.x, y, p.z, 10f, 7f)
                    penjor(p.x - 8f, y, p.z - 5f)
                    penjor(p.x + 8f, y, p.z - 5f)
                }
                p.cat == "pura" || p.id == "goagiriputri" -> {
                    candiBentar(p.x, y, p.z, if (p.id == "besakih" || p.id == "lempuyang") 1.4f else 1.05f)
                    meru(p.x, y, p.z - 14f, if (p.id == "ulundanu" || p.id == "besakih") 5 else 3)
                    penjor(p.x - 10f, y, p.z + 8f)
                    penjor(p.x + 10f, y, p.z + 8f)
                }
                p.id == "padangbai" || p.id == "gilimanuk" || p.id == "toyapakeh" || p.id == "sampalan" || p.id == "jungutbatu" -> {
                    mProps.box(p.x, max(0.8f, y) + 0.6f, p.z, 22f, 1.4f, 9f, 0x7C4A2D)
                    mRoof.cylinder(p.x, max(0.8f, y) + 4.4f, p.z, 6.2f, 0.8f, 3.0f, 4, 0xFFFFFF)
                    mProps.box(p.x, max(0.8f, y) + 2.6f, p.z, 7.5f, 3.2f, 5.2f, 0x0EA5E9)
                }
                p.id == "miekopies" || p.id == "lovina" -> {
                    bale(p.x, y, p.z, 13f, 8.5f)
                    mProps.box(p.x, y + 2.2f, p.z + 4.6f, 11f, 0.35f, 2.2f, 0xF59E0B)
                }
                p.id == "negara" || p.id == "kuta" || p.id == "sanur" || p.id == "singaraja" -> {
                    bale(p.x, y, p.z, 10f, 7f)
                    spbu(p.x + 28f, max(0.2f, data.terrainAt(p.x + 28f, p.z + 12f)), p.z + 12f)
                }
                else -> {
                    bale(p.x, y, p.z, 8.5f, 6.5f)
                    if (idx % 2 == 0) penjor(p.x + 9f, y, p.z + 5f)
                }
            }

            // Rumpun pohon kelapa berpelepah melengkung di sekitar setiap destinasi
            val a1 = idx * 1.9f
            for (k in 0 until 3) {
                val ak = a1 + k * 2.05f
                val dist = 19f + k * 11f
                val px = p.x + cos(ak) * dist
                val pz = p.z + sin(ak) * dist
                val py = data.terrainAt(px, pz)
                if (py > 0.35f) Models.addPalmTree(mProps, px, py, pz, 0.9f + (k % 2) * 0.25f)
            }
        }

        return Triple(mBrick.build(), mRoof.build(), mProps.build())
    }

    private fun buildTraffic(data: BaliData): List<TrafficUnit> {
        val units = ArrayList<TrafficUnit>()
        for ((i, r) in data.roads.withIndex()) {
            if (r.pts.size < 6 || r.yellowBridge) continue
            if (i % 4 == 0) {
                units.add(TrafficUnit(r, 22f + (i % 3) * 8f, isBoat = false, isCar = (i % 8 == 0), progress = (i * 0.17f) % 1f))
            }
        }
        return units
    }
}
