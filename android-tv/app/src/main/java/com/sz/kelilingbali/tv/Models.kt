package com.sz.kelilingbali.tv

/** Model karakter SZ dan kendaraan low-poly khas Bali untuk OpenGL ES 2.0 */
object Models {
    /** Karakter SZ ikonik: badan biru telur, rambut hitam lancip, ikat kepala merah */
    fun buildSzCharacter(): GlMesh {
        val m = MeshBuilder(1024)
        // Sepatu/kaki kecil
        m.box(-0.34f, 0.2f, 0f, 0.34f, 0.4f, 0.44f, 0x3A95DB)
        m.box(0.34f, 0.2f, 0f, 0.34f, 0.4f, 0.44f, 0x3A95DB)
        // Badan bulat biru langit
        m.cylinder(0f, 0.3f, 0f, 0.72f, 0.88f, 0.9f, 10, 0x56B5F2)
        m.cylinder(0f, 1.2f, 0f, 0.88f, 0.72f, 0.72f, 10, 0x56B5F2)
        m.cylinder(0f, 1.92f, 0f, 0.72f, 0.32f, 0.28f, 10, 0x56B5F2)
        // Tangan mungil di samping
        m.box(-0.9f, 1.05f, 0.05f, 0.26f, 0.52f, 0.26f, 0x56B5F2)
        m.box(0.9f, 1.05f, 0.05f, 0.26f, 0.52f, 0.26f, 0x56B5F2)
        // Ikat kepala ninja merah + pita belakang
        m.cylinder(0f, 1.62f, 0f, 0.83f, 0.83f, 0.22f, 10, 0xDC2626)
        m.box(-0.18f, 1.62f, -0.95f, 0.16f, 0.16f, 0.65f, 0xDC2626)
        m.box(0.18f, 1.54f, -0.92f, 0.14f, 0.14f, 0.58f, 0xB91C1C)
        // Pelat emblem perak di depan
        m.box(0f, 1.73f, 0.82f, 0.52f, 0.18f, 0.08f, 0xCBD5E1)
        // Rambut hitam lancip
        m.cylinder(0f, 1.84f, -0.02f, 0.74f, 0.42f, 0.32f, 10, 0x1E293B)
        m.cylinder(0f, 2.02f, 0.05f, 0.45f, 0.04f, 0.72f, 6, 0x111827)
        m.cylinder(-0.28f, 1.96f, -0.18f, 0.28f, 0.04f, 0.58f, 6, 0x1E293B)
        m.cylinder(0.28f, 1.96f, -0.18f, 0.28f, 0.04f, 0.58f, 6, 0x1E293B)
        // Mata & pipi merah muda (menghadap +Z)
        m.box(-0.28f, 1.38f, 0.82f, 0.16f, 0.2f, 0.08f, 0x0F172A)
        m.box(0.28f, 1.38f, 0.82f, 0.16f, 0.2f, 0.08f, 0x0F172A)
        m.box(-0.46f, 1.2f, 0.78f, 0.2f, 0.1f, 0.07f, 0xFDA4AF)
        m.box(0.46f, 1.2f, 0.78f, 0.2f, 0.1f, 0.07f, 0xFDA4AF)
        return m.build()
    }

    /** Skuter merah ala Vespa keliling Bali */
    fun buildScooter(): GlMesh {
        val m = MeshBuilder(768)
        // Roda depan & belakang
        m.cylinder(0f, 0.05f, 0.95f, 0.38f, 0.38f, 0.24f, 8, 0x1E293B)
        m.cylinder(0f, 0.05f, -0.95f, 0.38f, 0.38f, 0.24f, 8, 0x1E293B)
        // Dek pijakan & bodi belakang merah
        m.box(0f, 0.42f, 0f, 0.78f, 0.2f, 1.9f, 0xDC2626)
        m.box(0f, 0.86f, -0.62f, 0.92f, 0.74f, 1.15f, 0xEF4444)
        // Jok cokelat
        m.box(0f, 1.28f, -0.58f, 0.68f, 0.2f, 0.95f, 0x451A03)
        // Tameng depan + stang
        m.box(0f, 0.98f, 0.72f, 0.78f, 0.95f, 0.26f, 0xEF4444)
        m.box(0f, 1.54f, 0.62f, 1.12f, 0.14f, 0.18f, 0xE2E8F0)
        // Lampu bulat kuning depan
        m.box(0f, 1.48f, 0.84f, 0.28f, 0.24f, 0.12f, 0xFEF08A)
        // Karakter kecil duduk di skuter
        m.cylinder(0f, 1.38f, -0.45f, 0.45f, 0.42f, 0.9f, 8, 0x56B5F2)
        m.cylinder(0f, 2.02f, -0.45f, 0.44f, 0.44f, 0.16f, 8, 0xDC2626)
        m.cylinder(0f, 2.18f, -0.45f, 0.36f, 0.05f, 0.42f, 6, 0x111827)
        return m.build()
    }

    /** Mobil wisata hatchback tropis */
    fun buildCar(): GlMesh {
        val m = MeshBuilder(768)
        // Roda 4
        m.box(-1.0f, 0.42f, 1.35f, 0.36f, 0.72f, 0.72f, 0x0F172A)
        m.box(1.0f, 0.42f, 1.35f, 0.36f, 0.72f, 0.72f, 0x0F172A)
        m.box(-1.0f, 0.42f, -1.35f, 0.36f, 0.72f, 0.72f, 0x0F172A)
        m.box(1.0f, 0.42f, -1.35f, 0.36f, 0.72f, 0.72f, 0x0F172A)
        // Bodi utama kuning kunyit / cerah
        m.box(0f, 0.92f, 0f, 2.05f, 0.85f, 4.15f, 0xF59E0B)
        // Kabin + kaca
        m.box(0f, 1.68f, -0.25f, 1.82f, 0.72f, 2.35f, 0xFEF3C7)
        m.box(0f, 1.68f, -0.25f, 1.86f, 0.44f, 2.05f, 0x1E293B)
        // Lampu depan & belakang
        m.box(-0.68f, 0.96f, 2.08f, 0.42f, 0.22f, 0.08f, 0xFEF9C3)
        m.box(0.68f, 0.96f, 2.08f, 0.42f, 0.22f, 0.08f, 0xFEF9C3)
        m.box(-0.68f, 0.96f, -2.08f, 0.42f, 0.22f, 0.08f, 0xDC2626)
        m.box(0.68f, 0.96f, -2.08f, 0.42f, 0.22f, 0.08f, 0xDC2626)
        return m.build()
    }

    /** Fast boat putih-biru penyeberangan ke Nusa Penida & Menjangan */
    fun buildBoat(): GlMesh {
        val m = MeshBuilder(512)
        // Lambung
        m.box(0f, 0.2f, -0.2f, 2.8f, 0.85f, 5.8f, 0xF8FAFC)
        // Haluan lancip
        m.cylinder(0f, -0.2f, 3.2f, 1.45f, 0.2f, 0.9f, 4, 0x0284C7)
        // Kabin wisata
        m.box(0f, 1.15f, -0.45f, 2.2f, 1.05f, 3.1f, 0x0EA5E9)
        m.box(0f, 1.25f, -0.35f, 2.28f, 0.48f, 2.4f, 0x0F172A)
        // Atap putih
        m.box(0f, 1.72f, -0.45f, 2.35f, 0.14f, 3.35f, 0xFFFFFF)
        // Mesin tempel
        m.box(0f, 0.6f, -3.25f, 0.95f, 0.85f, 0.55f, 0x334155)
        return m.build()
    }

    /** Pesawat baling-baling ringan Bandara Ngurah Rai */
    fun buildPlane(): GlMesh {
        val m = MeshBuilder(512)
        // Badan utama
        m.box(0f, 0.9f, 0f, 1.25f, 1.15f, 5.8f, 0xF8FAFC)
        // Strip merah
        m.box(0f, 0.9f, -0.1f, 1.3f, 0.28f, 5.6f, 0xDC2626)
        // Sayap lebar
        m.box(0f, 1.35f, 0.4f, 9.6f, 0.2f, 1.65f, 0xE2E8F0)
        // Ekor
        m.box(0f, 1.15f, -2.5f, 3.6f, 0.16f, 0.95f, 0xDC2626)
        m.box(0f, 1.95f, -2.45f, 0.18f, 1.45f, 1.05f, 0xDC2626)
        // Baling-baling depan
        m.box(0f, 0.9f, 3.0f, 2.2f, 0.18f, 0.12f, 0x0F172A)
        m.box(0f, 0.9f, 3.0f, 0.18f, 2.2f, 0.12f, 0x0F172A)
        return m.build()
    }

    /** Koin emas Bali berputar */
    fun buildCoin(): GlMesh {
        val m = MeshBuilder(128)
        m.cylinder(0f, 0f, 0f, 1.35f, 1.35f, 0.35f, 8, 0xFACC15)
        m.cylinder(0f, 0.08f, 0f, 0.8f, 0.8f, 0.42f, 6, 0xF59E0B)
        return m.build()
    }

    /** Beacon GPS biru terang di atas destinasi tujuan */
    fun buildBeacon(): GlMesh {
        val m = MeshBuilder(128)
        m.cylinder(0f, 0f, 0f, 1.6f, 0.25f, 70f, 6, 0x38BDF8)
        return m.build()
    }
}
