package com.sz.kelilingbali.tv

import android.content.Context
import android.content.SharedPreferences
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

enum class ScreenMode { TITLE, PLAYING, QUICK_MENU, MAP, PAUSE }

enum class TravelMode(val label: String, val speed: Float) {
    WALK("Jalan Kaki", 18f),
    SCOOTER("Skuter", 54f),
    CAR("Mobil", 76f),
    BOAT("Perahu", 66f),
    PLANE("Pesawat", 130f)
}

/** State & logika utama SZ Keliling Bali versi Android TV (OpenGL ES 2.0) */
class GameEngine(private val context: Context, val data: BaliData, val audio: TvAudio) {

    private val prefs: SharedPreferences = context.getSharedPreferences("sz_bali_tv_v1", Context.MODE_PRIVATE)

    @Volatile var screen: ScreenMode = ScreenMode.TITLE
    @Volatile var travel: TravelMode = TravelMode.SCOOTER

    // Posisi & gerak pemain
    @Volatile var px = 0f
    @Volatile var py = 2f
    @Volatile var pz = 0f
    @Volatile var vy = 0f
    @Volatile var yaw = -1.57f
    @Volatile var speedNow = 0f
    @Volatile var walkBob = 0f
    @Volatile var onGround = true

    // Input D-Pad / Stik Bluetooth
    @Volatile var inForward = 0f
    @Volatile var inTurn = 0f

    // Kamera otomatis mengikuti arah gerak (tanpa butuh stik kanan!)
    @Volatile var camYaw = -1.57f
    @Volatile var camMode = 1 // 0=Dekat, 1=Sedang, 2=Jauh, 3=Udara

    // Progres pemain
    val visited = LinkedHashSet<String>()
    val collected = LinkedHashSet<String>()
    @Volatile var wallet = 10
    @Volatile var destId: String? = null
    @Volatile var quality = 1 // 0=540p (Ultra Ringan), 1=720p (Default Mi TV Stick), 2=1080p
    @Volatile var tod = 0.62f // 0..1 (0.25 pagi, 0.5 siang, 0.72 sunset, 0.92 malam)
    @Volatile var currentPlace: BaliPlace? = null
    @Volatile var toastTitle = ""
    @Volatile var toastDesc = ""
    @Volatile var toastTimer = 0f

    // Indeks fokus menu D-pad TV
    @Volatile var quickIdx = 0
    @Volatile var pauseIdx = 0
    @Volatile var resetArmed = false
    @Volatile var mapCatIdx = 0
    @Volatile var mapSelIdx = 0
    @Volatile var mapFocusAction = false // false = daftar tempat, true = tombol Arahkan GPS / Pindah
    @Volatile var mapActionIdx = 0 // 0=Arahkan GPS, 1=Pindah ke Sini, 2=Tutup

    val mapCats = arrayOf("all", "nusa", "pantai", "pura", "alam", "kota", "wisata")
    val mapCatLabels = arrayOf("Semua", "Nusa", "Pantai", "Pura", "Alam", "Kota", "Wisata")
    val quickLabels = arrayOf(
        "Naik / Turun",
        "Lompat",
        "Ganti Kendaraan",
        "Peta Wisata",
        "Sudut Kamera",
        "Klakson",
        "Ganti Waktu",
        "Suara"
    )
    val pauseLabels = arrayOf(
        "Lanjut Bermain",
        "Peta Wisata (68)",
        "Resolusi",
        "Suara",
        "Layar Judul",
        "Reset Progres"
    )

    private var saveTimer = 0f
    var onResolutionChange: ((Int) -> Unit)? = null

    init {
        loadSave()
        updateCurrentPlace(announce = false)
    }

    private fun loadSave() {
        val vSet = prefs.getStringSet("visited", emptySet()) ?: emptySet()
        visited.addAll(vSet)
        val cSet = prefs.getStringSet("collected", emptySet()) ?: emptySet()
        collected.addAll(cSet)
        wallet = prefs.getInt("wallet", 10)
        quality = prefs.getInt("quality", 1).coerceIn(0, 2)
        audio.muted = prefs.getBoolean("muted", false)
        tod = prefs.getFloat("tod", 0.62f).coerceIn(0f, 1f)
        destId = prefs.getString("destId", null)
        px = prefs.getFloat("px", 0f)
        pz = prefs.getFloat("pz", 0f)
        yaw = prefs.getFloat("yaw", -1.57f)
        camYaw = yaw
        val mName = prefs.getString("travel", TravelMode.SCOOTER.name)
        travel = TravelMode.values().firstOrNull { it.name == mName } ?: TravelMode.SCOOTER
        py = max(0.5f, data.groundAt(px, pz))
    }

    fun save() {
        prefs.edit()
            .putStringSet("visited", HashSet(visited))
            .putStringSet("collected", HashSet(collected))
            .putInt("wallet", wallet)
            .putInt("quality", quality)
            .putBoolean("muted", audio.muted)
            .putFloat("tod", tod)
            .putString("destId", destId)
            .putFloat("px", px)
            .putFloat("pz", pz)
            .putFloat("yaw", yaw)
            .putString("travel", travel.name)
            .apply()
    }

    fun resetProgress() {
        visited.clear()
        collected.clear()
        wallet = 10
        destId = null
        resetArmed = false
        val kuta = data.getPlace("kuta")
        px = kuta.ax
        pz = kuta.az
        yaw = kuta.yaw
        camYaw = yaw
        travel = TravelMode.SCOOTER
        py = max(0.5f, data.groundAt(px, pz))
        save()
        showToast("Progres direset", "Mulai lagi petualangan dari Pantai Kuta!", 3.2f)
    }

    fun startGame() {
        audio.playClick()
        screen = ScreenMode.PLAYING
        updateCurrentPlace(announce = true)
    }

    fun teleportTo(placeId: String) {
        val p = data.getPlace(placeId)
        px = p.ax
        pz = p.az
        yaw = p.yaw
        camYaw = yaw
        vy = 0f
        if (travel == TravelMode.BOAT && !data.isWaterAt(px, pz)) travel = TravelMode.SCOOTER
        py = if (travel == TravelMode.PLANE) max(55f, data.groundAt(px, pz) + 35f)
        else max(0.3f, data.groundAt(px, pz))
        destId = null
        visited.add(p.id)
        screen = ScreenMode.PLAYING
        audio.playDiscover()
        showToast(p.name, p.desc, 4.5f)
        save()
    }

    fun filteredMapPlaces(): List<BaliPlace> = data.filterPlaces(mapCats[mapCatIdx])

    fun step(dtRaw: Float) {
        val dt = dtRaw.coerceIn(0f, 0.05f)
        if (toastTimer > 0f) toastTimer = max(0f, toastTimer - dt)
        if (screen != ScreenMode.PLAYING) return

        // Waktu siang-sore-malam berjalan perlahan
        tod = (tod + dt * 0.0022f) % 1f

        val turnRate = if (travel == TravelMode.PLANE) 1.65f else if (travel == TravelMode.WALK) 2.6f else 2.25f
        if (abs(inTurn) > 0.05f) {
            yaw += inTurn * turnRate * dt
        }

        val targetSpeed = inForward * travel.speed
        val accel = if (abs(targetSpeed) > abs(speedNow)) 4.5f else 5.8f
        speedNow += (targetSpeed - speedNow) * min(1f, accel * dt)

        val nx = (px + sin(yaw) * speedNow * dt).coerceIn(data.x0 - 150f, data.x1 + 150f)
        val nz = (pz + cos(yaw) * speedNow * dt).coerceIn(data.z0 - 150f, data.z1 + 150f)

        val nextWater = data.isWaterAt(nx, nz)
        when (travel) {
            TravelMode.PLANE -> {
                px = nx
                pz = nz
                val minAlt = max(2f, data.groundAt(px, pz)) + 28f
                val targetAlt = max(minAlt, if (inForward > 0.1f) 92f else 58f)
                py += (targetAlt - py) * min(1f, dt * 1.4f)
                onGround = false
            }
            TravelMode.BOAT -> {
                // Perahu bebas menjelajahi Selat Badung ke Nusa Penida & Pulau Menjangan
                px = nx
                pz = nz
                py = 0.05f
                onGround = true
            }
            else -> {
                if (nextWater && !data.isWaterAt(px, pz)) {
                    // Otomatis tawarkan perahu jika sampai tepi laut
                    showToast("Tepi Laut", "Tekan OK tahan → Ganti Kendaraan → Perahu untuk menyeberang!", 3f)
                    speedNow *= 0.25f
                } else {
                    px = nx
                    pz = nz
                }
                val gy = if (nextWater) -0.25f else data.groundAt(px, pz)
                if (onGround && vy <= 0f) {
                    py = gy
                    vy = 0f
                } else {
                    vy -= 36f * dt
                    py += vy * dt
                    if (py <= gy) {
                        py = gy
                        vy = 0f
                        onGround = true
                    }
                }
            }
        }

        if (abs(speedNow) > 1.5f) {
            walkBob += dt * (if (travel == TravelMode.WALK) 12f else 5f)
        }

        // Kamera otomatis mengikuti arah pemain secara halus (ramah remote TV!)
        var diff = yaw - camYaw
        while (diff > PI) diff -= (PI * 2.0).toFloat()
        while (diff < -PI) diff += (PI * 2.0).toFloat()
        camYaw += diff * min(1f, dt * 3.8f)

        // Cek penemuan destinasi & koin
        checkCoinsAndPlaces()

        saveTimer += dt
        if (saveTimer > 8f) {
            saveTimer = 0f
            save()
        }
    }

    private fun checkCoinsAndPlaces() {
        for (p in data.places) {
            if (p.id !in collected) {
                val dc = hypot(p.ax - px, p.az - pz)
                if (dc < 14f) {
                    collected.add(p.id)
                    wallet += 5
                    audio.playCoin()
                    showToast("+5 Koin!", p.shortName, 2.2f)
                }
            }
            if (p.id !in visited) {
                val dp = hypot(p.x - px, p.z - pz)
                if (dp < 65f) {
                    visited.add(p.id)
                    audio.playDiscover()
                    showToast(p.name, p.desc, 4.2f)
                    if (destId == p.id) destId = null
                    save()
                }
            }
        }
        updateCurrentPlace(announce = false)
    }

    private fun updateCurrentPlace(announce: Boolean) {
        val near = data.findNearestPlace(px, pz, 160f)
        currentPlace = near
        if (announce && near != null) {
            showToast(near.name, near.desc, 3.6f)
        }
    }

    fun showToast(title: String, desc: String, seconds: Float = 3f) {
        toastTitle = title
        toastDesc = desc
        toastTimer = seconds
    }

    fun jump() {
        if (travel == TravelMode.WALK && onGround) {
            vy = 16.5f
            onGround = false
            audio.playJump()
        } else if (travel == TravelMode.PLANE) {
            py += 14f
        } else {
            audio.playHorn()
        }
    }

    fun toggleVehicleQuick() {
        travel = when (travel) {
            TravelMode.WALK -> TravelMode.SCOOTER
            TravelMode.SCOOTER -> TravelMode.CAR
            TravelMode.CAR -> TravelMode.BOAT
            TravelMode.BOAT -> TravelMode.PLANE
            TravelMode.PLANE -> TravelMode.WALK
        }
        if (travel == TravelMode.BOAT && !data.isWaterAt(px, pz)) {
            showToast("Mode Perahu", "Arahkan ke laut untuk menyeberang ke Nusa Penida / Menjangan!", 3f)
        } else if (travel == TravelMode.PLANE) {
            py = max(py, data.groundAt(px, pz) + 45f)
            showToast("Mode Pesawat", "Terbang bebas menikmati seluruh Pulau Bali!", 2.8f)
        } else {
            py = max(0.3f, data.groundAt(px, pz))
            showToast("Kendaraan: ${travel.label}", "Gunakan D-pad untuk berkendara.", 2f)
        }
        audio.playClick()
        save()
    }

    fun boardOrJump() {
        if (travel == TravelMode.WALK) {
            if (onGround) {
                vy = 16.5f
                onGround = false
                audio.playJump()
            }
        } else {
            audio.playHorn()
            if (travel == TravelMode.SCOOTER) {
                showToast("Tiiin! Skuter Bali", "Tahan OK untuk menu cepat & ganti kendaraan.", 2f)
            }
        }
    }

    fun cycleCamera() {
        camMode = (camMode + 1) % 4
        val lbl = arrayOf("Dekat", "Sedang", "Jauh", "Udara")[camMode]
        showToast("Kamera: $lbl", "Sudut pandang diubah.", 1.6f)
        audio.playClick()
    }

    fun cycleTimeOfDay() {
        tod = when {
            tod < 0.35f -> 0.52f // siang
            tod < 0.65f -> 0.72f // sunset oranye
            tod < 0.85f -> 0.92f // malam bintang
            else -> 0.25f // pagi cerah
        }
        val lbl = when {
            tod < 0.35f -> "Pagi Cerah"
            tod < 0.65f -> "Siang Tropis"
            tod < 0.85f -> "Sunset Bali"
            else -> "Malam"
        }
        showToast("Waktu: $lbl", "", 1.8f)
        audio.playClick()
        save()
    }

    fun toggleMute() {
        audio.muted = !audio.muted
        save()
    }

    fun cycleQuality() {
        quality = (quality + 1) % 3
        onResolutionChange?.invoke(quality)
        save()
    }

    fun openMap() {
        audio.playClick()
        val list = filteredMapPlaces()
        val idx = list.indexOfFirst { it.id == (destId ?: currentPlace?.id ?: "kelingking") }
        mapSelIdx = if (idx >= 0) idx else 0
        mapFocusAction = false
        screen = ScreenMode.MAP
    }

    fun executeQuickItem(idx: Int) {
        when (idx) {
            0 -> {
                toggleVehicleQuick()
                screen = ScreenMode.PLAYING
            }
            1 -> {
                screen = ScreenMode.PLAYING
                jump()
            }
            2 -> {
                toggleVehicleQuick()
                screen = ScreenMode.PLAYING
            }
            3 -> openMap()
            4 -> {
                cycleCamera()
                screen = ScreenMode.PLAYING
            }
            5 -> {
                audio.playHorn()
                showToast("Tiiin!", "Klakson Bali.", 1.4f)
                screen = ScreenMode.PLAYING
            }
            6 -> {
                cycleTimeOfDay()
                screen = ScreenMode.PLAYING
            }
            7 -> {
                toggleMute()
                screen = ScreenMode.PLAYING
            }
        }
    }

    fun executePauseItem(idx: Int) {
        when (idx) {
            0 -> {
                audio.playClick()
                resetArmed = false
                screen = ScreenMode.PLAYING
            }
            1 -> {
                resetArmed = false
                openMap()
            }
            2 -> {
                audio.playClick()
                cycleQuality()
            }
            3 -> {
                toggleMute()
                audio.playClick()
            }
            4 -> {
                resetArmed = false
                save()
                audio.playClick()
                screen = ScreenMode.TITLE
            }
            5 -> {
                if (!resetArmed) {
                    resetArmed = true
                    audio.playClick()
                } else {
                    resetProgress()
                    screen = ScreenMode.PLAYING
                }
            }
        }
    }
}
