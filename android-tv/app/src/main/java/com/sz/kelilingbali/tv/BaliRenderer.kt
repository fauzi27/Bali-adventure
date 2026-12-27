package com.sz.kelilingbali.tv

import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import android.os.SystemClock
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.cos
import kotlin.math.sin

/** Renderer OpenGL ES 2.0 nol-alokasi untuk Mali-450 (Mi TV Stick Gen 1, RAM 1 GB) */
class BaliRenderer(
    private val engine: GameEngine,
    private val onHudTick: () -> Unit
) : GLSurfaceView.Renderer {

    private lateinit var shader: LitShader
    private lateinit var world: WorldMeshes
    private lateinit var szMesh: GlMesh
    private lateinit var scooterMesh: GlMesh
    private lateinit var carMesh: GlMesh
    private lateinit var boatMesh: GlMesh
    private lateinit var planeMesh: GlMesh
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

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        GLES20.glDisable(GLES20.GL_CULL_FACE)
        shader = LitShader()
        world = WorldBuilder.build(engine.data)
        szMesh = Models.buildSzCharacter()
        scooterMesh = Models.buildScooter()
        carMesh = Models.buildCar()
        boatMesh = Models.buildBoat()
        planeMesh = Models.buildPlane()
        coinMesh = Models.buildCoin()
        beaconMesh = Models.buildBeacon()
        lastNs = SystemClock.elapsedRealtimeNanos()
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        GLES20.glViewport(0, 0, width, height)
        val aspect = width.toFloat() / height.coerceAtLeast(1).toFloat()
        Matrix.perspectiveM(proj, 0, 56f, aspect, 1.5f, 1650f)
    }

    override fun onDrawFrame(gl: GL10?) {
        val now = SystemClock.elapsedRealtimeNanos()
        val dt = ((now - lastNs) * 1e-9f).coerceIn(0f, 0.05f)
        lastNs = now
        spinDeg = (spinDeg + dt * 90f) % 360f

        engine.step(dt)

        // Palet langit / kabut dinamis sesuai waktu Bali
        val tod = engine.tod
        val skyR: Float; val skyG: Float; val skyB: Float
        val sunR: Float; val sunG: Float; val sunB: Float
        val ambR: Float; val ambG: Float; val ambB: Float
        when {
            tod < 0.34f -> { // Pagi sejuk
                skyR = 0.56f; skyG = 0.78f; skyB = 0.92f
                sunR = 0.85f; sunG = 0.82f; sunB = 0.72f
                ambR = 0.44f; ambG = 0.50f; ambB = 0.58f
            }
            tod < 0.66f -> { // Siang tropis cerah
                skyR = 0.42f; skyG = 0.74f; skyB = 0.95f
                sunR = 0.98f; sunG = 0.94f; sunB = 0.82f
                ambR = 0.48f; ambG = 0.56f; ambB = 0.62f
            }
            tod < 0.84f -> { // Sunset oranye khas Bali
                skyR = 0.90f; skyG = 0.52f; skyB = 0.34f
                sunR = 1.0f; sunG = 0.66f; sunB = 0.34f
                ambR = 0.46f; ambG = 0.34f; ambB = 0.40f
            }
            else -> { // Malam tenang
                skyR = 0.07f; skyG = 0.13f; skyB = 0.24f
                sunR = 0.28f; sunG = 0.36f; sunB = 0.54f
                ambR = 0.18f; ambG = 0.22f; ambB = 0.32f
            }
        }

        GLES20.glClearColor(skyR, skyG, skyB, 1f)
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)

        // Kamera mengikuti pemain secara halus (atau orbit di layar judul)
        val px = engine.px; val py = engine.py; val pz = engine.pz
        val camDist: Float; val camHeight: Float; val targetYaw: Float
        if (engine.screen == ScreenMode.TITLE) {
            targetYaw = spinDeg * 0.01f
            camDist = 34f
            camHeight = 14f
        } else {
            targetYaw = engine.camYaw
            when (engine.camMode) {
                0 -> { camDist = 13f; camHeight = 6f }
                1 -> { camDist = 22f; camHeight = 10f }
                2 -> { camDist = 38f; camHeight = 17f }
                else -> { camDist = 68f; camHeight = 52f }
            }
        }
        val extraPlane = if (engine.travel == TravelMode.PLANE) 14f else 0f
        val ex = px - sin(targetYaw) * (camDist + extraPlane)
        val ez = pz - cos(targetYaw) * (camDist + extraPlane)
        val ey = maxOf(py + camHeight, engine.data.terrainAt(ex, ez) + 4f)

        Matrix.setLookAtM(view, 0, ex, ey, ez, px, py + 2.2f, pz, 0f, 1f, 0f)
        Matrix.multiplyMM(vp, 0, proj, 0, view, 0)

        GLES20.glUseProgram(shader.program)
        GLES20.glUniform3f(shader.uSunDir, 0.55f, 0.72f, 0.42f)
        GLES20.glUniform3f(shader.uSunColor, sunR, sunG, sunB)
        GLES20.glUniform3f(shader.uAmbTop, ambR, ambG, ambB)
        GLES20.glUniform3f(shader.uAmbBot, ambR * 0.58f, ambG * 0.62f, ambB * 0.56f)
        GLES20.glUniform3f(shader.uFogColor, skyR, skyG, skyB)
        GLES20.glUniform1f(shader.uFogNear, if (engine.quality == 0) 170f else 240f)
        GLES20.glUniform1f(shader.uFogFar, if (engine.quality == 0) 640f else 980f)
        GLES20.glUniform3f(shader.uTint, 1f, 1f, 1f)

        // Gambar dunia statis
        Matrix.setIdentityM(model, 0)
        drawMesh(world.ocean)
        drawMesh(world.terrain)
        drawMesh(world.roads)
        drawMesh(world.landmarks)

        // Gambar pemain / kendaraan aktif
        Matrix.setIdentityM(model, 0)
        val bob = if (engine.travel == TravelMode.WALK && kotlin.math.abs(engine.speedNow) > 1.5f) {
            kotlin.math.abs(sin(engine.walkBob)) * 0.35f
        } else 0f
        Matrix.translateM(model, 0, px, py + bob, pz)
        Matrix.rotateM(model, 0, Math.toDegrees(engine.yaw.toDouble()).toFloat(), 0f, 1f, 0f)
        val activeMesh = when (engine.travel) {
            TravelMode.WALK -> szMesh
            TravelMode.SCOOTER -> scooterMesh
            TravelMode.CAR -> carMesh
            TravelMode.BOAT -> boatMesh
            TravelMode.PLANE -> planeMesh
        }
        drawMesh(activeMesh)

        // Koin berputar di sekitar pemain (culling jarak hemat GPU Mali-450)
        for (c in world.coins) {
            if (c.id in engine.collected) continue
            val dx = c.x - px; val dz = c.z - pz
            if (dx * dx + dz * dz > 550f * 550f) continue
            Matrix.setIdentityM(model, 0)
            Matrix.translateM(model, 0, c.x, c.y + sin(spinDeg * 0.06f) * 0.5f, c.z)
            Matrix.rotateM(model, 0, spinDeg, 0f, 1f, 0f)
            Matrix.rotateM(model, 0, 90f, 1f, 0f, 0f)
            drawMesh(coinMesh)
        }

        // Beacon GPS biru jika destinasi dipilih
        engine.destId?.let { id ->
            val target = engine.data.getPlace(id)
            Matrix.setIdentityM(model, 0)
            Matrix.translateM(model, 0, target.x, target.y, target.z)
            drawMesh(beaconMesh)
        }

        hudAccum += dt
        if (hudAccum >= 0.08f) {
            hudAccum = 0f
            onHudTick()
        }
    }

    private fun drawMesh(mesh: GlMesh) {
        Matrix.multiplyMM(mvp, 0, vp, 0, model, 0)
        GLES20.glUniformMatrix4fv(shader.uMvp, 1, false, mvp, 0)
        GLES20.glUniformMatrix4fv(shader.uModel, 1, false, model, 0)
        mesh.draw(shader)
    }
}
