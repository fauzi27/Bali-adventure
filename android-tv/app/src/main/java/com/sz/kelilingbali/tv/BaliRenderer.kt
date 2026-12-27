package com.sz.kelilingbali.tv

import android.content.Context
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.os.SystemClock
import android.util.Log
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin

/**
 * Renderer OpenGL ES 2.0 menggunakan model 3D ASLI hasil export dari versi web Three.js (.szm):
 * - Karakter SZ & outline kartun asli (character.ts)
 * - Skuter, pengendara skuter, mobil, taksi, perahu cepat, pesawat asli (vehicles.ts)
 * - Candi Bentar, Meru 5 tingkat, Bale, Penjor, & Jukung asli (kit.ts)
 * - Kubah langit awan bergerak, laut beriak berkilau, jalan aspal bergaris, & medan halus bertekstur
 */
class BaliRenderer(
    private val context: Context,
    private val engine: GameEngine,
    private val onHudTick: () -> Unit
) : GLSurfaceView.Renderer {

    private lateinit var shader: LitShader
    private lateinit var skyShader: SkyShader
    private lateinit var textures: GameTextures
    private lateinit var world: WorldMeshes
    private lateinit var skyDome: GlMesh
    private lateinit var szMesh: GlMesh
    private lateinit var szOutline: GlMesh
    private lateinit var scooterMesh: GlMesh
    private lateinit var riderMesh: GlMesh
    private lateinit var carMesh: GlMesh
    private lateinit var trafficCarMesh: GlMesh
    private lateinit var boatMesh: GlMesh
    private lateinit var planeMesh: GlMesh
    private lateinit var candiMesh: GlMesh
    private lateinit var meruMesh: GlMesh
    private lateinit var baleMesh: GlMesh
    private lateinit var penjorMesh: GlMesh
    private lateinit var jukungMesh: GlMesh
    private lateinit var coinMesh: GlMesh
    private lateinit var beaconMesh: GlMesh

    private val proj = FloatArray(16)
    private val view = FloatArray(16)
    private val model = FloatArray(16)
    private val vp = FloatArray(16)
    private val mvp = FloatArray(16)

    private var lastNs = 0L
    private var hudAccum = 0f
    private var spinDeg = 0f
    private var elapsed = 0f

    private fun loadSzmOrFallback(assetName: String, fallback: () -> GlMesh): GlMesh {
        return try {
            GlMesh.loadFromAssets(context, "models/$assetName.szm")
        } catch (t: Throwable) {
            Log.w("SZBaliTV", "Fallback model for $assetName: ${t.message}")
            fallback()
        }
    }

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        GLES20.glDisable(GLES20.GL_CULL_FACE)
        shader = LitShader()
        skyShader = SkyShader()
        textures = GameTextures()
        world = WorldBuilder.build(engine.data)
        skyDome = Models.buildSkyDome()

        // Muat 13 model 3D ASLI dari versi web Three.js!
        szMesh = loadSzmOrFallback("sz_character") { Models.buildSzCharacter() }
        szOutline = loadSzmOrFallback("sz_outline") { Models.buildSzOutline() }
        scooterMesh = loadSzmOrFallback("scooter") { Models.buildScooter() }
        riderMesh = loadSzmOrFallback("rider") { scooterMesh }
        carMesh = loadSzmOrFallback("car") { Models.buildCar(0xF59E0B) }
        trafficCarMesh = loadSzmOrFallback("car_traffic") { Models.buildCar(0x0EA5E9) }
        boatMesh = loadSzmOrFallback("boat") { Models.buildBoat() }
        planeMesh = loadSzmOrFallback("plane") { Models.buildPlane() }
        candiMesh = loadSzmOrFallback("candi_bentar") { MeshBuilder(64).apply { box(0f, 5f, 0f, 10f, 10f, 3f, 0xB86242) }.build() }
        meruMesh = loadSzmOrFallback("meru") { MeshBuilder(64).apply { cylinder(0f, 0f, 0f, 4f, 0.5f, 14f, 4, 0x22262E) }.build() }
        baleMesh = loadSzmOrFallback("bale") { MeshBuilder(64).apply { box(0f, 2f, 0f, 8f, 4f, 6f, 0xB39562) }.build() }
        penjorMesh = loadSzmOrFallback("penjor") { MeshBuilder(64).apply { cylinder(0f, 0f, 0f, 0.2f, 0.1f, 8f, 5, 0xEAB308) }.build() }
        jukungMesh = loadSzmOrFallback("jukung") { boatMesh }

        coinMesh = Models.buildCoin()
        beaconMesh = Models.buildBeacon()
        lastNs = SystemClock.elapsedRealtimeNanos()
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        GLES20.glViewport(0, 0, width, height)
        val aspect = width.toFloat() / height.coerceAtLeast(1).toFloat()
        Matrix.perspectiveM(proj, 0, 56f, aspect, 1.5f, 2200f)
    }

    override fun onDrawFrame(gl: GL10?) {
        val now = SystemClock.elapsedRealtimeNanos()
        val dt = ((now - lastNs) * 1e-9f).coerceIn(0f, 0.05f)
        lastNs = now
        elapsed += dt
        spinDeg = (spinDeg + dt * 95f) % 360f

        engine.step(dt)

        val tod = engine.tod
        val topR: Float; val topG: Float; val topB: Float
        val botR: Float; val botG: Float; val botB: Float
        val sunR: Float; val sunG: Float; val sunB: Float
        val ambR: Float; val ambG: Float; val ambB: Float
        val cldR: Float; val cldG: Float; val cldB: Float
        when {
            tod < 0.34f -> {
                topR = 0.28f; topG = 0.58f; topB = 0.88f
                botR = 0.78f; botG = 0.89f; botB = 0.96f
                sunR = 0.95f; sunG = 0.88f; sunB = 0.76f
                ambR = 0.52f; ambG = 0.58f; ambB = 0.68f
                cldR = 1.0f; cldG = 0.96f; cldB = 0.92f
            }
            tod < 0.66f -> {
                topR = 0.16f; topG = 0.52f; topB = 0.88f
                botR = 0.64f; botG = 0.85f; botB = 0.97f
                sunR = 1.0f; sunG = 0.96f; sunB = 0.86f
                ambR = 0.58f; ambG = 0.66f; ambB = 0.74f
                cldR = 1.0f; cldG = 1.0f; cldB = 1.0f
            }
            tod < 0.84f -> {
                topR = 0.32f; topG = 0.34f; topB = 0.62f
                botR = 0.98f; botG = 0.58f; botB = 0.34f
                sunR = 1.0f; sunG = 0.66f; sunB = 0.32f
                ambR = 0.52f; ambG = 0.38f; ambB = 0.44f
                cldR = 1.0f; cldG = 0.74f; cldB = 0.56f
            }
            else -> {
                topR = 0.04f; topG = 0.08f; topB = 0.18f
                botR = 0.12f; botG = 0.20f; botB = 0.34f
                sunR = 0.32f; sunG = 0.42f; sunB = 0.64f
                ambR = 0.22f; ambG = 0.28f; ambB = 0.40f
                cldR = 0.22f; cldG = 0.28f; cldB = 0.42f
            }
        }

        GLES20.glClearColor(botR, botG, botB, 1f)
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)

        val px = engine.px; val py = engine.py; val pz = engine.pz
        val camDist: Float; val camHeight: Float; val targetYaw: Float
        if (engine.screen == ScreenMode.TITLE) {
            targetYaw = elapsed * 0.18f
            camDist = 11f
            camHeight = 4.2f
        } else {
            targetYaw = engine.camYaw
            when (engine.camMode) {
                0 -> { camDist = 7.5f; camHeight = 3.2f }
                1 -> { camDist = 12.5f; camHeight = 5.4f }
                2 -> { camDist = 26f; camHeight = 11.5f }
                else -> { camDist = 66f; camHeight = 50f }
            }
        }
        val extraPlane = if (engine.travel == TravelMode.PLANE) 14f else if (engine.travel == TravelMode.BOAT) 7f else if (engine.travel == TravelMode.CAR) 3.5f else 0f
        val ex = px - sin(targetYaw) * (camDist + extraPlane)
        val ez = pz - cos(targetYaw) * (camDist + extraPlane)
        val ey = maxOf(py + camHeight, engine.data.terrainAt(ex, ez) + 3.0f)

        Matrix.setLookAtM(view, 0, ex, ey, ez, px, py + 1.5f, pz, 0f, 1f, 0f)
        Matrix.multiplyMM(vp, 0, proj, 0, view, 0)

        // 1) Kubah langit & awan bergerak
        GLES20.glDepthMask(false)
        GLES20.glUseProgram(skyShader.program)
        Matrix.setIdentityM(model, 0)
        Matrix.translateM(model, 0, ex, ey, ez)
        Matrix.scaleM(model, 0, 1400f, 1400f, 1400f)
        Matrix.multiplyMM(mvp, 0, vp, 0, model, 0)
        GLES20.glUniformMatrix4fv(skyShader.uMvp, 1, false, mvp, 0)
        GLES20.glUniform3f(skyShader.uTopColor, topR, topG, topB)
        GLES20.glUniform3f(skyShader.uBotColor, botR, botG, botB)
        GLES20.glUniform3f(skyShader.uSunDir, 0.55f, 0.52f, 0.48f)
        GLES20.glUniform3f(skyShader.uSunColor, sunR, sunG, sunB)
        GLES20.glUniform3f(skyShader.uCloudColor, cldR, cldG, cldB)
        GLES20.glUniform1f(skyShader.uTime, elapsed)
        skyDome.drawPositionsOnly(skyShader.aPos)
        GLES20.glDepthMask(true)

        // 2) Dunia statis bertekstur
        GLES20.glUseProgram(shader.program)
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        GLES20.glUniform1i(shader.uTex, 0)
        GLES20.glUniform3f(shader.uSunDir, 0.55f, 0.68f, 0.48f)
        GLES20.glUniform3f(shader.uSunColor, sunR, sunG, sunB)
        GLES20.glUniform3f(shader.uAmbTop, ambR, ambG, ambB)
        GLES20.glUniform3f(shader.uAmbBot, ambR * 0.62f, ambG * 0.66f, ambB * 0.58f)
        GLES20.glUniform3f(shader.uFogColor, botR, botG, botB)
        GLES20.glUniform1f(shader.uFogNear, if (engine.quality == 0) 210f else 310f)
        GLES20.glUniform1f(shader.uFogFar, if (engine.quality == 0) 760f else 1280f)
        GLES20.glUniform3f(shader.uTint, 1f, 1f, 1f)
        GLES20.glUniform3f(shader.uEyePos, ex, ey, ez)
        GLES20.glUniform2f(shader.uUvOffset, 0f, 0f)
        GLES20.glUniform1f(shader.uSpecAmt, 0f)

        Matrix.setIdentityM(model, 0)
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures.waterRipple)
        GLES20.glUniform1f(shader.uUseTex, 1f)
        GLES20.glUniform2f(shader.uUvOffset, elapsed * 0.03f, elapsed * 0.018f)
        GLES20.glUniform1f(shader.uSpecAmt, 0.65f)
        drawMesh(world.ocean)

        GLES20.glUniform2f(shader.uUvOffset, 0f, 0f)
        GLES20.glUniform1f(shader.uSpecAmt, 0f)

        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures.detailTerrain)
        GLES20.glUniform1f(shader.uUseTex, 1f)
        drawMesh(world.terrain)

        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures.roadAsphalt)
        GLES20.glUniform1f(shader.uUseTex, 1f)
        drawMesh(world.roads)

        GLES20.glUniform1f(shader.uUseTex, 0f)
        drawMesh(world.yellowBridge)

        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures.wallBrick)
        GLES20.glUniform1f(shader.uUseTex, 1f)
        drawMesh(world.brickWalls)

        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, textures.roofTile)
        GLES20.glUniform1f(shader.uUseTex, 1f)
        drawMesh(world.roofs)

        GLES20.glUniform1f(shader.uUseTex, 0f)
        drawMesh(world.props)

        // 3) Model arsitektur Bali ASLI dari kit.ts (Candi Bentar, Meru, Bale, Penjor, Jukung)
        val cullDist2 = if (engine.quality == 0) 380f * 380f else 540f * 540f
        for ((idx, p) in engine.data.places.withIndex()) {
            val dx = p.x - px; val dz = p.z - pz
            if (dx * dx + dz * dz > cullDist2) continue
            val y = max(0.2f, engine.data.terrainAt(p.x, p.z))
            val deg = Math.toDegrees(p.yaw.toDouble()).toFloat()
            when {
                p.cat == "pura" || p.id == "goagiriputri" -> {
                    val sc = if (p.id == "besakih" || p.id == "lempuyang") 1.35f else 1.0f
                    drawAt(candiMesh, p.x, y, p.z, deg, sc)
                    drawAt(meruMesh, p.x - sin(p.yaw) * 14f, y, p.z - cos(p.yaw) * 14f, deg, sc)
                    drawAt(penjorMesh, p.x - 9f, y, p.z + 7f, deg + 25f, 1.0f)
                    drawAt(penjorMesh, p.x + 9f, y, p.z + 7f, deg - 25f, 1.0f)
                }
                p.cat == "pantai" || p.cat == "nusa" -> {
                    drawAt(baleMesh, p.x, y, p.z, deg, 1.0f)
                    drawAt(penjorMesh, p.x + 8f, y, p.z + 5f, deg, 1.0f)
                    if (idx % 2 == 0) {
                        val jx = p.x + cos(p.yaw) * 26f
                        val jz = p.z - sin(p.yaw) * 26f
                        if (engine.data.terrainAt(jx, jz) < 0.2f) {
                            drawAt(jukungMesh, jx, 0.05f + sin(elapsed * 2f + idx) * 0.14f, jz, deg + 40f, 1.0f)
                        }
                    }
                }
                else -> {
                    drawAt(baleMesh, p.x, y, p.z, deg, 1.0f)
                    if (idx % 2 == 0) drawAt(penjorMesh, p.x + 8f, y, p.z + 5f, deg, 0.95f)
                }
            }
        }

        // 4) Lalu lintas hidup memakai rider.szm & car_traffic.szm ASLI!
        for (tu in world.trafficRoutes) {
            tu.progress = (tu.progress + dt * 0.032f * (tu.speed / 24f)) % 1f
            val count = tu.road.pts.size / 3
            if (count < 2) continue
            val segF = tu.progress * (count - 1)
            val idx = segF.toInt().coerceIn(0, count - 2)
            val lt = segF - idx
            val ax = tu.road.pts[idx * 3]; val az = tu.road.pts[idx * 3 + 2]
            val bx = tu.road.pts[(idx + 1) * 3]; val bz = tu.road.pts[(idx + 1) * 3 + 2]
            val tx = ax + (bx - ax) * lt
            val tz = az + (bz - az) * lt
            val dx = tx - px; val dz = tz - pz
            if (dx * dx + dz * dz > 380f * 380f) continue
            val ty = engine.data.groundAt(tx, tz) + 0.45f
            val tYaw = atan2((bx - ax).toDouble(), (bz - az).toDouble())
            drawAt(if (tu.isCar) trafficCarMesh else riderMesh, tx, ty, tz, Math.toDegrees(tYaw).toFloat(), 1.0f)
        }

        // 5) Karakter SZ ASLI (sz_character.szm + sz_outline.szm!) / Kendaraan Aktif ASLI
        Matrix.setIdentityM(model, 0)
        val bob = if (engine.travel == TravelMode.WALK && abs(engine.speedNow) > 1.5f) {
            abs(sin(engine.walkBob)) * 0.25f
        } else 0f
        Matrix.translateM(model, 0, px, py + bob, pz)
        Matrix.rotateM(model, 0, Math.toDegrees(engine.yaw.toDouble()).toFloat(), 0f, 1f, 0f)
        if (engine.travel == TravelMode.WALK) {
            // Outline asli dari character.ts sudah dibuat BackSide pushed-normal!
            GLES20.glEnable(GLES20.GL_CULL_FACE)
            GLES20.glCullFace(GLES20.GL_FRONT)
            drawMesh(szOutline)
            GLES20.glCullFace(GLES20.GL_BACK)
            GLES20.glDisable(GLES20.GL_CULL_FACE)
            drawMesh(szMesh)
        } else {
            val activeMesh = when (engine.travel) {
                TravelMode.SCOOTER -> riderMesh
                TravelMode.CAR -> carMesh
                TravelMode.BOAT -> boatMesh
                TravelMode.PLANE -> planeMesh
                TravelMode.WALK -> szMesh
            }
            GLES20.glUniform1f(shader.uSpecAmt, 0.35f)
            drawMesh(activeMesh)
            GLES20.glUniform1f(shader.uSpecAmt, 0f)
        }

        // 6) Koin emas berputar
        for (c in world.coins) {
            if (c.id in engine.collected) continue
            val dx = c.x - px; val dz = c.z - pz
            if (dx * dx + dz * dz > 580f * 580f) continue
            Matrix.setIdentityM(model, 0)
            Matrix.translateM(model, 0, c.x, c.y + sin(spinDeg * 0.06f) * 0.55f, c.z)
            Matrix.rotateM(model, 0, spinDeg, 0f, 1f, 0f)
            Matrix.rotateM(model, 0, 90f, 1f, 0f, 0f)
            GLES20.glUniform1f(shader.uSpecAmt, 0.55f)
            drawMesh(coinMesh)
        }
        GLES20.glUniform1f(shader.uSpecAmt, 0f)

        // 7) Beacon GPS biru
        engine.destId?.let { id ->
            val target = engine.data.getPlace(id)
            drawAt(beaconMesh, target.x, target.y, target.z, 0f, 1.0f)
        }

        hudAccum += dt
        if (hudAccum >= 0.08f) {
            hudAccum = 0f
            onHudTick()
        }
    }

    private fun drawAt(mesh: GlMesh, x: Float, y: Float, z: Float, yawDeg: Float, scale: Float) {
        Matrix.setIdentityM(model, 0)
        Matrix.translateM(model, 0, x, y, z)
        if (yawDeg != 0f) Matrix.rotateM(model, 0, yawDeg, 0f, 1f, 0f)
        if (scale != 1f) Matrix.scaleM(model, 0, scale, scale, scale)
        drawMesh(mesh)
    }

    private fun drawMesh(mesh: GlMesh) {
        Matrix.multiplyMM(mvp, 0, vp, 0, model, 0)
        GLES20.glUniformMatrix4fv(shader.uMvp, 1, false, mvp, 0)
        GLES20.glUniformMatrix4fv(shader.uModel, 1, false, model, 0)
        mesh.draw(shader)
    }
}
