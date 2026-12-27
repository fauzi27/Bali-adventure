package com.sz.kelilingbali.tv

import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sin

class WorldMeshes(
    val terrain: GlMesh,
    val ocean: GlMesh,
    val roads: GlMesh,
    val landmarks: GlMesh,
    val coins: List<CoinNode>
)

data class CoinNode(val id: String, val x: Float, val y: Float, val z: Float)

/** Membangun dunia Bali & Nusa Penida low-poly hemat memori untuk Mali-450 (RAM 1 GB) */
object WorldBuilder {

    fun build(data: BaliData): WorldMeshes {
        val terrain = buildTerrain(data)
        val ocean = buildOcean(data)
        val roads = buildRoadsAndBridges(data)
        val landmarks = buildLandmarks(data)
        val coins = data.places.map {
            CoinNode(it.id, it.ax, max(0.8f, data.groundAt(it.ax, it.az)) + 1.8f, it.az)
        }
        return WorldMeshes(terrain, ocean, roads, landmarks, coins)
    }

    private fun buildTerrain(data: BaliData): GlMesh {
        val gx = data.gx
        val gz = data.gz
        val m = MeshBuilder(gx * gz * 6 * 9 / 2)
        val dx = (data.x1 - data.x0) / (gx - 1)
        val dz = (data.z1 - data.z0) / (gz - 1)

        fun colorFor(y: Float, mat: Int): IntArray {
            return when {
                y < -0.5f -> intArrayOf(22, 102, 132)
                mat == 5 -> intArrayOf(212, 200, 174) // tebing kapur putih Nusa Penida & Uluwatu
                mat == 4 && y > 105f -> intArrayOf(118, 106, 98) // kawah vulkanik Agung/Batur
                mat == 4 -> intArrayOf(128, 122, 106)
                mat == 1 || y < 2.2f -> intArrayOf(228, 205, 152) // pantai pasir Bali
                mat == 3 -> intArrayOf(126, 176, 68) // sawah terasering hijau segar
                y > 75f -> intArrayOf(58, 114, 58) // hutan pegunungan tinggi
                else -> intArrayOf(82, 148, 66) // daratan tropis
            }
        }

        for (j in 0 until gz - 1) {
            val z0 = data.z0 + j * dz
            val z1 = z0 + dz
            for (i in 0 until gx - 1) {
                val x0 = data.x0 + i * dx
                val x1 = x0 + dx
                val y00 = data.heights[j * gx + i]
                val y10 = data.heights[j * gx + i + 1]
                val y01 = data.heights[(j + 1) * gx + i]
                val y11 = data.heights[(j + 1) * gx + i + 1]
                // Skip pure deep-sea cells to keep triangle count tiny!
                if (y00 < -3f && y10 < -3f && y01 < -3f && y11 < -3f) continue
                val avgY = (y00 + y10 + y01 + y11) * 0.25f
                val mat = data.mats[j * gx + i].toInt() and 0xFF
                val c = colorFor(avgY, mat)
                val r = c[0] / 255f
                val g = c[1] / 255f
                val b = c[2] / 255f
                m.quadFlat(
                    x0, y01, z1,
                    x1, y11, z1,
                    x1, y10, z0,
                    x0, y00, z0,
                    r, g, b
                )
            }
        }

        // Danau vulkanik (Bratan, Batur, Buyan, Tamblingan)
        for (lk in data.lakes) {
            m.disc(lk.x, lk.y + 0.6f, lk.z, lk.r * 0.92f, 16, 0x1E88B5)
        }

        // Siluet jauh Pulau Jawa (barat) dan Lombok / Gunung Rinjani (timur)
        m.cylinder(data.x0 - 1150f, -15f, -1950f, 900f, 120f, 220f, 10, 0x4E6E64)
        m.cylinder(data.x1 + 1350f, -15f, -1100f, 1100f, 110f, 280f, 10, 0x4A6B69)

        return m.build()
    }

    private fun buildOcean(data: BaliData): GlMesh {
        val m = MeshBuilder(128)
        val pad = 4200f
        m.quadFlat(
            data.x0 - pad, -0.35f, data.z1 + pad,
            data.x1 + pad, -0.35f, data.z1 + pad,
            data.x1 + pad, -0.35f, data.z0 - pad,
            data.x0 - pad, -0.35f, data.z0 - pad,
            0.09f, 0.45f, 0.61f
        )
        return m.build()
    }

    private fun buildRoadsAndBridges(data: BaliData): GlMesh {
        val m = MeshBuilder(16384)
        for (road in data.roads) {
            val halfW = when {
                road.yellowBridge -> 4.8f
                road.kind == "tol" -> 10.5f
                road.kind == "raya" -> 7.2f
                else -> 4.8f
            }
            val hex = when {
                road.yellowBridge -> 0xFACC15 // Jembatan Kuning ikonik!
                road.kind == "tol" -> 0xF59E0B // Tol Bali Mandara oranye
                else -> 0x3B4252 // aspal abu gelap
            }
            val cr = ((hex ushr 16) and 0xFF) / 255f
            val cg = ((hex ushr 8) and 0xFF) / 255f
            val cb = (hex and 0xFF) / 255f
            val pts = road.pts
            val count = pts.size / 3
            for (i in 0 until count - 1) {
                val ax = pts[i * 3]
                val ay = (if (road.yellowBridge) data.yellowBridge.y else max(0.35f, pts[i * 3 + 1])) + 0.35f
                val az = pts[i * 3 + 2]
                val bx = pts[(i + 1) * 3]
                val by = (if (road.yellowBridge) data.yellowBridge.y else max(0.35f, pts[(i + 1) * 3 + 1])) + 0.35f
                val bz = pts[(i + 1) * 3 + 2]
                val dx = bx - ax
                val dz = bz - az
                val l = hypot(dx, dz)
                if (l < 0.2f) continue
                val px = (-dz / l) * halfW
                val pz = (dx / l) * halfW
                m.quadFlat(
                    ax - px, ay, az - pz,
                    ax + px, ay, az + pz,
                    bx + px, by, bz + pz,
                    bx - px, by, bz - pz,
                    cr, cg, cb
                )
            }
        }

        // Menara gantung & tiang Jembatan Kuning (Lembongan <-> Ceningan)
        val yb = data.yellowBridge
        m.box(yb.ax, yb.y + 4.5f, yb.az, 10.5f, 11f, 2.2f, 0xEAB308)
        m.box(yb.bx, yb.y + 4.5f, yb.bz, 10.5f, 11f, 2.2f, 0xEAB308)
        m.box(yb.ax, yb.y + 10.2f, yb.az, 11.5f, 1.4f, 2.6f, 0xFACC15)
        m.box(yb.bx, yb.y + 10.2f, yb.bz, 11.5f, 1.4f, 2.6f, 0xFACC15)
        m.box((yb.ax + yb.bx) * 0.5f, yb.y + 0.1f, (yb.az + yb.bz) * 0.5f, 9.6f, 0.8f, 72f, 0xCA8A04)

        // Landasan pacu Bandara Ngurah Rai
        val rw = data.runway
        m.box(rw.x, rw.y + 0.25f, rw.z, rw.hx * 2f, 0.45f, rw.hz * 2f, 0x2F3542)
        // Menara ATC Bandara
        m.cylinder(rw.x + 120f, rw.y, rw.z - 65f, 7f, 5f, 36f, 8, 0xE2E8F0)
        m.box(rw.x + 120f, rw.y + 39f, rw.z - 65f, 14f, 7f, 14f, 0x0EA5E9)

        // Penanda jalur penyeberangan perahu (pelampung putih putus-putus di laut)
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
                    m.cylinder(fx, -0.35f, fz, 2.2f, 1.4f, 2.4f, 6, 0xF8FAFC)
                }
            }
        }

        return m.build()
    }

    private fun buildLandmarks(data: BaliData): GlMesh {
        val m = MeshBuilder(16384)

        fun candiBentar(x: Float, y: Float, z: Float, scale: Float = 1f) {
            val h = 11f * scale
            m.box(x - 4.4f * scale, y + h * 0.5f, z, 3.6f * scale, h, 3.2f * scale, 0xA85532)
            m.box(x + 4.4f * scale, y + h * 0.5f, z, 3.6f * scale, h, 3.2f * scale, 0xA85532)
            m.box(x - 4.4f * scale, y + h + 1.5f * scale, z, 2.2f * scale, 3f * scale, 2.2f * scale, 0x7C2D12)
            m.box(x + 4.4f * scale, y + h + 1.5f * scale, z, 2.2f * scale, 3f * scale, 2.2f * scale, 0x7C2D12)
        }

        fun meru(x: Float, y: Float, z: Float, tiers: Int = 3) {
            m.box(x, y + 2.4f, z, 6f, 4.8f, 6f, 0x9A3412)
            var cy = y + 5f
            for (t in 0 until tiers) {
                val r = 5.4f - t * 1.1f
                m.cylinder(x, cy, z, r, r * 0.35f, 3.2f, 4, 0x1E293B)
                cy += 3.4f
            }
        }

        fun palmTree(x: Float, y: Float, z: Float) {
            m.cylinder(x, y, z, 0.55f, 0.35f, 11f, 5, 0x785032)
            m.cylinder(x, y + 10.6f, z, 4.4f, 0.2f, 2.4f, 5, 0x2F855A)
        }

        fun pier(x: Float, y: Float, z: Float, col: Int) {
            m.box(x, max(0.8f, y) + 0.6f, z, 18f, 1.4f, 8f, 0x7C4A2D)
            m.box(x, max(0.8f, y) + 3.2f, z, 6f, 3.8f, 5f, col)
        }

        for ((idx, p) in data.places.withIndex()) {
            val y = max(0.2f, data.terrainAt(p.x, p.z))
            when {
                p.id == "gwk" -> {
                    // Patung Garuda Wisnu Kencana ikonik besar
                    m.box(p.x, y + 9f, p.z, 22f, 18f, 22f, 0x475569)
                    m.cylinder(p.x, y + 18f, p.z, 10f, 6f, 26f, 6, 0x0F766E)
                    m.box(p.x, y + 36f, p.z - 2f, 36f, 12f, 6f, 0x0D9488)
                    m.cylinder(p.x, y + 44f, p.z, 4f, 1.5f, 10f, 6, 0xFACC15)
                }
                p.id == "kelingking" -> {
                    // Tanjung kapur T-Rex Nusa Penida menjorok ke laut selatan (barat daya)
                    m.cylinder(p.x - 16f, y - 16f, p.z + 36f, 22f, 12f, 28f, 6, 0xDCD3BE)
                    m.cylinder(p.x - 24f, y - 18f, p.z + 56f, 14f, 8f, 22f, 6, 0xE5DDCB)
                    m.box(p.x, y + 2.2f, p.z, 9f, 4f, 6f, 0x92400E)
                }
                p.cat == "pura" || p.id == "goagiriputri" -> {
                    candiBentar(p.x, y, p.z, if (p.id == "besakih" || p.id == "lempuyang") 1.35f else 1f)
                    meru(p.x, y, p.z - 12f, if (p.id == "ulundanu" || p.id == "besakih") 5 else 3)
                }
                p.id == "padangbai" || p.id == "gilimanuk" || p.id == "toyapakeh" || p.id == "sampalan" || p.id == "jungutbatu" -> {
                    pier(p.x, y, p.z, 0x0284C7)
                }
                p.id == "miekopies" || p.id == "lovina" -> {
                    // Warung ramah SZ
                    m.box(p.x, y + 2.4f, p.z, 12f, 4.8f, 8f, 0xF5E6CA)
                    m.cylinder(p.x, y + 4.8f, p.z, 8.5f, 1.5f, 3.6f, 4, 0xB45309)
                }
                else -> {
                    // Bale penanda wisata & pohon kelapa tropis
                    m.box(p.x, y + 1.8f, p.z, 6f, 3.6f, 6f, 0xD97706)
                    m.cylinder(p.x, y + 3.6f, p.z, 5.2f, 0.8f, 2.8f, 4, 0x991B1B)
                }
            }

            // Sebaran pohon kelapa hemat triangle di sekitar tiap destinasi
            val a1 = idx * 1.9f
            val px = p.x + cos(a1) * 18f
            val pz = p.z + sin(a1) * 18f
            val py = data.terrainAt(px, pz)
            if (py > 0.4f) palmTree(px, py, pz)
            val px2 = p.x - cos(a1) * 24f
            val pz2 = p.z + sin(a1 + 1.1f) * 22f
            val py2 = data.terrainAt(px2, pz2)
            if (py2 > 0.4f) palmTree(px2, py2, pz2)
        }

        return m.build()
    }
}
