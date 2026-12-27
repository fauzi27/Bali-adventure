package com.sz.kelilingbali.tv

import kotlin.math.cos
import kotlin.math.sin

/** Model SZ & kendaraan halus dengan gaya kartun-tropis mendekati versi web Three.js */
object Models {
    /** Karakter SZ ikonik: badan bulat halus biru langit, rambut lancip, headband merah + pelat perak, mata bersinar & pipi merah muda */
    fun buildSzCharacter(): GlMesh {
        val m = MeshBuilder(4096)
        // Kaki bulat biru
        m.sphere(-0.34f, 0.25f, 0.04f, 0.24f, 6, 8, 0x3D9FE3)
        m.sphere(0.34f, 0.25f, 0.04f, 0.24f, 6, 8, 0x3D9FE3)
        // Badan telur biru langit halus
        m.sphere(0f, 1.15f, 0f, 0.92f, 10, 14, 0x52B7F5)
        m.sphere(0f, 1.56f, 0f, 0.78f, 8, 12, 0x52B7F5)
        // Lengan imut di sisi tubuh
        m.sphere(-0.92f, 1.05f, 0.08f, 0.24f, 6, 8, 0x45A8E8)
        m.sphere(0.92f, 1.05f, 0.08f, 0.24f, 6, 8, 0x45A8E8)
        // Ikat kepala ninja merah + pita berkibar di belakang (-Z)
        m.cylinder(0f, 1.66f, 0f, 0.80f, 0.80f, 0.24f, 14, 0xD92626)
        m.box(-0.20f, 1.66f, -1.0f, 0.16f, 0.16f, 0.72f, 0xD92626)
        m.box(0.20f, 1.54f, -0.96f, 0.14f, 0.14f, 0.68f, 0xB91C1C)
        // Pelat emblem perak SZ di depan (+Z)
        m.box(0f, 1.78f, 0.78f, 0.56f, 0.20f, 0.10f, 0xCBD5E1)
        m.box(0f, 1.78f, 0.82f, 0.36f, 0.10f, 0.04f, 0x334155)
        // Rambut hitam lancip khas anime
        m.sphere(0f, 2.02f, -0.06f, 0.68f, 6, 10, 0x161E2E)
        m.cylinder(0f, 2.15f, 0.10f, 0.44f, 0.04f, 0.78f, 7, 0x101724)
        m.cylinder(-0.34f, 2.05f, -0.18f, 0.30f, 0.03f, 0.64f, 6, 0x182132)
        m.cylinder(0.34f, 2.05f, -0.18f, 0.30f, 0.03f, 0.64f, 6, 0x182132)
        m.cylinder(0f, 1.98f, -0.38f, 0.32f, 0.04f, 0.58f, 6, 0x101724)
        // Mata bulat & kilau putih + pipi merah muda
        m.sphere(-0.28f, 1.44f, 0.78f, 0.11f, 5, 8, 0x0F172A)
        m.sphere(0.28f, 1.44f, 0.78f, 0.11f, 5, 8, 0x0F172A)
        m.sphere(-0.25f, 1.48f, 0.87f, 0.04f, 4, 6, 0xFFFFFF)
        m.sphere(0.31f, 1.48f, 0.87f, 0.04f, 4, 6, 0xFFFFFF)
        m.sphere(-0.48f, 1.24f, 0.74f, 0.12f, 4, 6, 0xFDA4AF)
        m.sphere(0.48f, 1.24f, 0.74f, 0.12f, 4, 6, 0xFDA4AF)
        return m.build()
    }

    /** Shell outline hitam tipis untuk gaya kartun SZ seperti versi web */
    fun buildSzOutline(): GlMesh {
        val m = MeshBuilder(1024)
        m.sphere(0f, 1.15f, 0f, 0.99f, 8, 12, 0x0F172A)
        m.sphere(0f, 1.56f, 0f, 0.85f, 7, 10, 0x0F172A)
        m.sphere(0f, 2.02f, -0.06f, 0.74f, 6, 10, 0x0F172A)
        return m.build()
    }

    /** Skuter merah Vespa bergaya lengkap dengan spion, lampu bulat, jok kulit, & pengendara SZ */
    fun buildScooter(): GlMesh {
        val m = MeshBuilder(2048)
        // Roda depan & belakang bervelg perak
        m.cylinder(0f, 0.05f, 1.0f, 0.42f, 0.42f, 0.28f, 12, 0x1E293B)
        m.cylinder(0f, 0.12f, 1.0f, 0.22f, 0.22f, 0.30f, 8, 0xCBD5E1)
        m.cylinder(0f, 0.05f, -1.0f, 0.42f, 0.42f, 0.28f, 12, 0x1E293B)
        m.cylinder(0f, 0.12f, -1.0f, 0.22f, 0.22f, 0.30f, 8, 0xCBD5E1)
        // Dek & bodi melengkung merah mengkilap
        m.box(0f, 0.46f, 0f, 0.86f, 0.18f, 2.05f, 0xB91C1C)
        m.sphere(0f, 0.86f, -0.68f, 0.62f, 7, 10, 0xDC2626)
        m.box(0f, 0.90f, -0.56f, 0.96f, 0.68f, 1.15f, 0xEF4444)
        // Jok cokelat kulit
        m.box(0f, 1.32f, -0.58f, 0.70f, 0.22f, 0.98f, 0x5C2B0B)
        // Tameng depan, stang krom, spion bulat, lampu utama hangat
        m.box(0f, 1.04f, 0.76f, 0.84f, 0.98f, 0.24f, 0xEF4444)
        m.box(0f, 1.60f, 0.64f, 1.24f, 0.12f, 0.18f, 0xE2E8F0)
        m.cylinder(-0.56f, 1.64f, 0.64f, 0.03f, 0.03f, 0.34f, 5, 0xCBD5E1)
        m.cylinder(0.56f, 1.64f, 0.64f, 0.03f, 0.03f, 0.34f, 5, 0xCBD5E1)
        m.sphere(-0.58f, 2.00f, 0.64f, 0.11f, 5, 6, 0xE2E8F0)
        m.sphere(0.58f, 2.00f, 0.64f, 0.11f, 5, 6, 0xE2E8F0)
        m.sphere(0f, 1.56f, 0.88f, 0.16f, 5, 8, 0xFEF9C3)
        // Lampu belakang merah
        m.box(0f, 0.96f, -1.24f, 0.26f, 0.14f, 0.08f, 0xFCA5A5)
        // SZ mini sedang berkendara
        m.sphere(0f, 1.88f, -0.42f, 0.48f, 7, 10, 0x52B7F5)
        m.cylinder(0f, 2.10f, -0.42f, 0.44f, 0.44f, 0.16f, 10, 0xD92626)
        m.box(-0.12f, 2.10f, -0.94f, 0.10f, 0.10f, 0.44f, 0xD92626)
        m.sphere(0f, 2.30f, -0.44f, 0.36f, 5, 8, 0x161E2E)
        m.cylinder(0f, 2.38f, -0.38f, 0.24f, 0.03f, 0.46f, 6, 0x101724)
        return m.build()
    }

    /** Mobil wisata Bali warna cerah dengan kaca biru gelap, bumper, lampu & rak atap */
    fun buildCar(bodyHex: Int = 0xF59E0B): GlMesh {
        val m = MeshBuilder(1536)
        // 4 roda bervelg
        for (sx in floatArrayOf(-1.02f, 1.02f)) {
            for (sz in floatArrayOf(-1.38f, 1.38f)) {
                m.box(sx, 0.44f, sz, 0.34f, 0.78f, 0.78f, 0x0F172A)
                m.box(sx * 1.02f, 0.44f, sz, 0.32f, 0.42f, 0.42f, 0xCBD5E1)
            }
        }
        // Bodi utama
        m.box(0f, 0.92f, 0f, 2.12f, 0.88f, 4.30f, bodyHex)
        // Bumper depan & belakang gelap
        m.box(0f, 0.56f, 2.18f, 2.16f, 0.26f, 0.16f, 0x1E293B)
        m.box(0f, 0.56f, -2.18f, 2.16f, 0.26f, 0.16f, 0x1E293B)
        // Kabin & kaca mengkilap
        m.box(0f, 1.72f, -0.25f, 1.88f, 0.78f, 2.48f, 0xFFFBEB)
        m.box(0f, 1.70f, -0.24f, 1.94f, 0.46f, 2.08f, 0x1E293B)
        m.box(0f, 1.70f, -0.24f, 1.62f, 0.48f, 2.54f, 0x0F172A)
        // Lampu depan & belakang
        m.box(-0.72f, 1.0f, 2.16f, 0.44f, 0.24f, 0.08f, 0xFEF9C3)
        m.box(0.72f, 1.0f, 2.16f, 0.44f, 0.24f, 0.08f, 0xFEF9C3)
        m.box(-0.72f, 1.0f, -2.16f, 0.44f, 0.24f, 0.08f, 0xDC2626)
        m.box(0.72f, 1.0f, -2.16f, 0.44f, 0.24f, 0.08f, 0xDC2626)
        // Papan selancar mini di atap mobil pantai Bali!
        m.box(0.2f, 2.18f, -0.2f, 0.62f, 0.10f, 2.2f, 0x0EA5E9)
        return m.build()
    }

    /** Fast boat putih-biru penyeberangan Sanur <-> Nusa Penida */
    fun buildBoat(): GlMesh {
        val m = MeshBuilder(1024)
        m.box(0f, 0.24f, -0.3f, 2.95f, 0.90f, 6.2f, 0xF8FAFC)
        m.box(0f, 0.12f, -0.3f, 3.02f, 0.22f, 6.25f, 0x0284C7)
        m.cylinder(0f, -0.2f, 3.4f, 1.50f, 0.18f, 1.05f, 6, 0x0EA5E9)
        m.box(0f, 1.24f, -0.45f, 2.35f, 1.12f, 3.4f, 0x0EA5E9)
        m.box(0f, 1.38f, -0.35f, 2.42f, 0.50f, 2.65f, 0x0F172A)
        m.box(0f, 1.84f, -0.45f, 2.52f, 0.14f, 3.65f, 0xFFFFFF)
        // Dua mesin tempel ganda
        m.box(-0.62f, 0.64f, -3.55f, 0.48f, 0.92f, 0.56f, 0x334155)
        m.box(0.62f, 0.64f, -3.55f, 0.48f, 0.92f, 0.56f, 0x334155)
        return m.build()
    }

    /** Pesawat wisata baling-baling ringan Bandara Ngurah Rai */
    fun buildPlane(): GlMesh {
        val m = MeshBuilder(1024)
        m.box(0f, 0.95f, 0f, 1.32f, 1.22f, 6.2f, 0xF8FAFC)
        m.box(0f, 0.92f, -0.1f, 1.38f, 0.30f, 6.0f, 0xDC2626)
        m.box(0f, 1.48f, 0.55f, 1.18f, 0.44f, 1.35f, 0x0F172A) // kokpit kaca
        m.box(0f, 1.46f, 0.4f, 10.6f, 0.20f, 1.75f, 0xE2E8F0)
        m.box(-4.8f, 1.46f, 0.4f, 1.2f, 0.22f, 1.78f, 0xDC2626)
        m.box(4.8f, 1.46f, 0.4f, 1.2f, 0.22f, 1.78f, 0xDC2626)
        m.box(0f, 1.22f, -2.75f, 3.9f, 0.16f, 0.95f, 0xDC2626)
        m.box(0f, 2.08f, -2.70f, 0.18f, 1.56f, 1.10f, 0xDC2626)
        m.box(0f, 0.95f, 3.22f, 2.4f, 0.18f, 0.12f, 0x0F172A)
        m.box(0f, 0.95f, 3.22f, 0.18f, 2.4f, 0.12f, 0x0F172A)
        return m.build()
    }

    /** Koin emas mengkilap */
    fun buildCoin(): GlMesh {
        val m = MeshBuilder(256)
        m.cylinder(0f, 0f, 0f, 1.45f, 1.45f, 0.36f, 12, 0xFACC15)
        m.cylinder(0f, 0.08f, 0f, 0.88f, 0.88f, 0.44f, 8, 0xF59E0B)
        return m.build()
    }

    /** Beacon GPS biru bersinar di atas destinasi tujuan */
    fun buildBeacon(): GlMesh {
        val m = MeshBuilder(128)
        m.cylinder(0f, 0f, 0f, 2.2f, 0.3f, 95f, 8, 0x38BDF8)
        return m.build()
    }

    /** Helper bola kubah langit */
    fun buildSkyDome(): GlMesh {
        val m = MeshBuilder(4096)
        m.sphere(0f, 0f, 0f, 1f, 10, 16, 0xFFFFFF)
        return m.build()
    }

    /** Pohon kelapa realistis dengan daun melengkung */
    fun addPalmTree(m: MeshBuilder, x: Float, y: Float, z: Float, scale: Float = 1f) {
        val h = 11.5f * scale
        // Batang sedikit melengkung dalam 3 ruas
        m.cylinder(x, y, z, 0.62f * scale, 0.46f * scale, h * 0.4f, 6, 0x7E5739)
        m.cylinder(x + 0.35f * scale, y + h * 0.38f, z + 0.25f * scale, 0.46f * scale, 0.36f * scale, h * 0.36f, 6, 0x8A6040)
        m.cylinder(x + 0.65f * scale, y + h * 0.72f, z + 0.45f * scale, 0.36f * scale, 0.28f * scale, h * 0.30f, 6, 0x7A5437)
        val cx = x + 0.65f * scale
        val cy = y + h
        val cz = z + 0.45f * scale
        // Buah kelapa kecil di mahkota
        m.sphere(cx, cy - 0.35f * scale, cz, 0.65f * scale, 4, 6, 0x5A391F)
        // 7 pelepah daun kelapa melengkung
        val fronds = 7
        for (i in 0 until fronds) {
            val a = i * (Math.PI * 2.0 / fronds).toFloat()
            val ca = cos(a); val sa = sin(a)
            val l1 = 3.2f * scale
            val l2 = 6.2f * scale
            val mx = cx + ca * l1; val mz = cz + sa * l1
            val ex = cx + ca * l2; val ez = cz + sa * l2
            val px = -sa * 0.85f * scale; val pz = ca * 0.85f * scale
            val gCol = if (i % 2 == 0) 0x2F8F4E else 0x3BA35C
            val r = ((gCol ushr 16) and 0xFF) / 255f
            val g = ((gCol ushr 8) and 0xFF) / 255f
            val b = (gCol and 0xFF) / 255f
            m.quadFlat(
                cx - px * 0.35f, cy, cz - pz * 0.35f,
                mx - px, cy + 1.1f * scale, mz - pz,
                mx + px, cy + 1.1f * scale, mz + pz,
                cx + px * 0.35f, cy, cz + pz * 0.35f,
                r, g, b
            )
            m.triFlat(
                mx - px * 0.9f, cy + 1.1f * scale, mz - pz * 0.9f,
                ex, cy - 1.5f * scale, ez,
                mx + px * 0.9f, cy + 1.1f * scale, mz + pz * 0.9f,
                r * 0.88f, g * 0.92f, b * 0.85f
            )
        }
    }
}
