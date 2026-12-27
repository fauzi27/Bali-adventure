package com.sz.kelilingbali.tv

import android.opengl.GLES20
import android.util.Log
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Shader OpenGL ES 2.0 (GLSL ES 1.00) ultra-ringan untuk Mali-450 di Mi TV Stick Gen 1:
 * Pencahayaan matahari arah + hemisphere ambient + kabut jarak tropis, tanpa tekstur besar.
 */
class LitShader {
    val program: Int
    val uMvp: Int
    val uModel: Int
    val uSunDir: Int
    val uSunColor: Int
    val uAmbTop: Int
    val uAmbBot: Int
    val uFogColor: Int
    val uFogNear: Int
    val uFogFar: Int
    val uTint: Int
    val aPos: Int
    val aNorm: Int
    val aCol: Int

    init {
        val vs = """
            uniform mat4 uMvp;
            uniform mat4 uModel;
            attribute vec3 aPos;
            attribute vec3 aNorm;
            attribute vec3 aCol;
            varying vec3 vNorm;
            varying vec3 vCol;
            varying float vDist;
            void main() {
                vec4 clipPos = uMvp * vec4(aPos, 1.0);
                gl_Position = clipPos;
                mat3 normalMat = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz);
                vNorm = normalize(normalMat * aNorm);
                vCol = aCol;
                vDist = length(clipPos.xyz);
            }
        """.trimIndent()

        val fs = """
            precision mediump float;
            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            uniform vec3 uAmbTop;
            uniform vec3 uAmbBot;
            uniform vec3 uFogColor;
            uniform float uFogNear;
            uniform float uFogFar;
            uniform vec3 uTint;
            varying vec3 vNorm;
            varying vec3 vCol;
            varying float vDist;
            void main() {
                vec3 n = normalize(vNorm);
                float ndl = max(dot(n, uSunDir), 0.0);
                float hemi = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
                vec3 amb = mix(uAmbBot, uAmbTop, hemi);
                vec3 lit = (vCol * uTint) * (amb + uSunColor * ndl);
                float f = clamp((vDist - uFogNear) / max(uFogFar - uFogNear, 1.0), 0.0, 1.0);
                gl_FragColor = vec4(mix(lit, uFogColor, f * f), 1.0);
            }
        """.trimIndent()

        val vsh = compile(GLES20.GL_VERTEX_SHADER, vs)
        val fsh = compile(GLES20.GL_FRAGMENT_SHADER, fs)
        program = GLES20.glCreateProgram()
        GLES20.glAttachShader(program, vsh)
        GLES20.glAttachShader(program, fsh)
        GLES20.glLinkProgram(program)

        val status = IntArray(1)
        GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, status, 0)
        if (status[0] == 0) {
            Log.e("SZBaliTV", "Shader link error: ${GLES20.glGetProgramInfoLog(program)}")
        }
        GLES20.glDeleteShader(vsh)
        GLES20.glDeleteShader(fsh)

        uMvp = GLES20.glGetUniformLocation(program, "uMvp")
        uModel = GLES20.glGetUniformLocation(program, "uModel")
        uSunDir = GLES20.glGetUniformLocation(program, "uSunDir")
        uSunColor = GLES20.glGetUniformLocation(program, "uSunColor")
        uAmbTop = GLES20.glGetUniformLocation(program, "uAmbTop")
        uAmbBot = GLES20.glGetUniformLocation(program, "uAmbBot")
        uFogColor = GLES20.glGetUniformLocation(program, "uFogColor")
        uFogNear = GLES20.glGetUniformLocation(program, "uFogNear")
        uFogFar = GLES20.glGetUniformLocation(program, "uFogFar")
        uTint = GLES20.glGetUniformLocation(program, "uTint")
        aPos = GLES20.glGetAttribLocation(program, "aPos")
        aNorm = GLES20.glGetAttribLocation(program, "aNorm")
        aCol = GLES20.glGetAttribLocation(program, "aCol")
    }

    private fun compile(type: Int, src: String): Int {
        val id = GLES20.glCreateShader(type)
        GLES20.glShaderSource(id, src)
        GLES20.glCompileShader(id)
        val ok = IntArray(1)
        GLES20.glGetShaderiv(id, GLES20.GL_COMPILE_STATUS, ok, 0)
        if (ok[0] == 0) {
            Log.e("SZBaliTV", "Shader compile error: ${GLES20.glGetShaderInfoLog(id)}")
        }
        return id
    }
}

/** Mesh interleaved statis: x,y,z, nx,ny,nz, r,g,b (9 float / 36 byte per vertex) */
class GlMesh(data: FloatArray) {
    val vertexCount: Int = data.size / 9
    private val buffer: FloatBuffer = ByteBuffer
        .allocateDirect(data.size * 4)
        .order(ByteOrder.nativeOrder())
        .asFloatBuffer()
        .apply {
            put(data)
            position(0)
        }

    fun draw(shader: LitShader) {
        if (vertexCount == 0) return
        val stride = 9 * 4
        buffer.position(0)
        GLES20.glVertexAttribPointer(shader.aPos, 3, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(shader.aPos)

        buffer.position(3)
        GLES20.glVertexAttribPointer(shader.aNorm, 3, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(shader.aNorm)

        buffer.position(6)
        GLES20.glVertexAttribPointer(shader.aCol, 3, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(shader.aCol)

        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, vertexCount)
    }
}

/** Pembangun geometri low-poly efisien tanpa alokasi besar saat runtime */
class MeshBuilder(initialFloats: Int = 4096) {
    private var buf = FloatArray(initialFloats)
    private var len = 0

    private fun ensure(extra: Int) {
        if (len + extra <= buf.size) return
        var n = buf.size * 2
        while (n < len + extra) n *= 2
        buf = buf.copyOf(n)
    }

    fun vertex(x: Float, y: Float, z: Float, nx: Float, ny: Float, nz: Float, r: Float, g: Float, b: Float) {
        ensure(9)
        buf[len++] = x
        buf[len++] = y
        buf[len++] = z
        buf[len++] = nx
        buf[len++] = ny
        buf[len++] = nz
        buf[len++] = r
        buf[len++] = g
        buf[len++] = b
    }

    fun triFlat(
        ax: Float, ay: Float, az: Float,
        bx: Float, by: Float, bz: Float,
        cx: Float, cy: Float, cz: Float,
        r: Float, g: Float, b: Float
    ) {
        val ux = bx - ax; val uy = by - ay; val uz = bz - az
        val vx = cx - ax; val vy = cy - ay; val vz = cz - az
        var nx = uy * vz - uz * vy
        var ny = uz * vx - ux * vz
        var nz = ux * vy - uy * vx
        val l = sqrt(nx * nx + ny * ny + nz * nz)
        if (l > 1e-5f) {
            nx /= l; ny /= l; nz /= l
        } else {
            nx = 0f; ny = 1f; nz = 0f
        }
        vertex(ax, ay, az, nx, ny, nz, r, g, b)
        vertex(bx, by, bz, nx, ny, nz, r, g, b)
        vertex(cx, cy, cz, nx, ny, nz, r, g, b)
    }

    fun quadFlat(
        ax: Float, ay: Float, az: Float,
        bx: Float, by: Float, bz: Float,
        cx: Float, cy: Float, cz: Float,
        dx: Float, dy: Float, dz: Float,
        r: Float, g: Float, b: Float
    ) {
        triFlat(ax, ay, az, bx, by, bz, cx, cy, cz, r, g, b)
        triFlat(ax, ay, az, cx, cy, cz, dx, dy, dz, r, g, b)
    }

    fun box(cx: Float, cy: Float, cz: Float, sx: Float, sy: Float, sz: Float, hex: Int) {
        val r = ((hex ushr 16) and 0xFF) / 255f
        val g = ((hex ushr 8) and 0xFF) / 255f
        val b = (hex and 0xFF) / 255f
        val x0 = cx - sx * 0.5f; val x1 = cx + sx * 0.5f
        val y0 = cy - sy * 0.5f; val y1 = cy + sy * 0.5f
        val z0 = cz - sz * 0.5f; val z1 = cz + sz * 0.5f
        // Atas
        quadFlat(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, r, g, b)
        // Bawah
        quadFlat(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, r, g, b)
        // Depan (+Z)
        quadFlat(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, b)
        // Belakang (-Z)
        quadFlat(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, b)
        // Kanan (+X)
        quadFlat(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, r, g, b)
        // Kiri (-X)
        quadFlat(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, r, g, b)
    }

    fun cylinder(cx: Float, y0: Float, cz: Float, rBot: Float, rTop: Float, h: Float, segs: Int, hex: Int) {
        val r = ((hex ushr 16) and 0xFF) / 255f
        val g = ((hex ushr 8) and 0xFF) / 255f
        val b = (hex and 0xFF) / 255f
        val y1 = y0 + h
        for (i in 0 until segs) {
            val a0 = (i.toFloat() / segs) * (PI * 2.0).toFloat()
            val a1 = ((i + 1).toFloat() / segs) * (PI * 2.0).toFloat()
            val c0 = cos(a0); val s0 = sin(a0)
            val c1 = cos(a1); val s1 = sin(a1)
            val bx0 = cx + c0 * rBot; val bz0 = cz + s0 * rBot
            val bx1 = cx + c1 * rBot; val bz1 = cz + s1 * rBot
            val tx0 = cx + c0 * rTop; val tz0 = cz + s0 * rTop
            val tx1 = cx + c1 * rTop; val tz1 = cz + s1 * rTop
            quadFlat(bx0, y0, bz0, tx0, y1, tz0, tx1, y1, tz1, bx1, y0, bz1, r, g, b)
            if (rTop > 0.01f) {
                triFlat(cx, y1, cz, tx1, y1, tz1, tx0, y1, tz0, r, g, b)
            }
        }
    }

    fun disc(cx: Float, y: Float, cz: Float, radius: Float, segs: Int, hex: Int) {
        val r = ((hex ushr 16) and 0xFF) / 255f
        val g = ((hex ushr 8) and 0xFF) / 255f
        val b = (hex and 0xFF) / 255f
        for (i in 0 until segs) {
            val a0 = (i.toFloat() / segs) * (PI * 2.0).toFloat()
            val a1 = ((i + 1).toFloat() / segs) * (PI * 2.0).toFloat()
            triFlat(
                cx, y, cz,
                cx + cos(a1) * radius, y, cz + sin(a1) * radius,
                cx + cos(a0) * radius, y, cz + sin(a0) * radius,
                r, g, b
            )
        }
    }

    fun build(): GlMesh = GlMesh(buf.copyOf(len))
}
