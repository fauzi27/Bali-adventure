package com.sz.kelilingbali.tv

import android.content.Context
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
 * Shader OpenGL ES 2.0 (GLSL ES 1.00) untuk Mali-450 (Mi TV Stick Gen 1):
 * Mendukung tekstur UV mipmapped + warna vertex halus + pencahayaan matahari & hemisphere + kabut tropis.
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
    val uTex: Int
    val uUseTex: Int
    val uUvOffset: Int
    val uSpecAmt: Int
    val uEyePos: Int
    val aPos: Int
    val aNorm: Int
    val aCol: Int
    val aUv: Int

    init {
        val vs = """
            uniform mat4 uMvp;
            uniform mat4 uModel;
            uniform vec2 uUvOffset;
            attribute vec3 aPos;
            attribute vec3 aNorm;
            attribute vec3 aCol;
            attribute vec2 aUv;
            varying vec3 vNorm;
            varying vec3 vCol;
            varying vec2 vUv;
            varying vec3 vWorld;
            varying float vDist;
            void main() {
                vec4 worldPos = uModel * vec4(aPos, 1.0);
                vec4 clipPos = uMvp * vec4(aPos, 1.0);
                gl_Position = clipPos;
                mat3 normalMat = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz);
                vNorm = normalize(normalMat * aNorm);
                vCol = aCol;
                vUv = aUv + uUvOffset;
                vWorld = worldPos.xyz;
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
            uniform sampler2D uTex;
            uniform float uUseTex;
            uniform float uSpecAmt;
            uniform vec3 uEyePos;
            varying vec3 vNorm;
            varying vec3 vCol;
            varying vec2 vUv;
            varying vec3 vWorld;
            varying float vDist;
            void main() {
                vec3 n = normalize(vNorm);
                vec3 texC = texture2D(uTex, vUv).rgb;
                vec3 baseC = mix(vCol, vCol * texC, uUseTex) * uTint;
                float ndl = max(dot(n, uSunDir), 0.0);
                float hemi = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
                vec3 amb = mix(uAmbBot, uAmbTop, hemi);
                vec3 lit = baseC * (amb + uSunColor * (0.28 + ndl * 0.85));
                if (uSpecAmt > 0.01) {
                    vec3 vd = normalize(uEyePos - vWorld);
                    vec3 hv = normalize(uSunDir + vd);
                    float sp = pow(max(dot(n, hv), 0.001), 28.0) * uSpecAmt;
                    lit += uSunColor * sp;
                }
                float f = clamp((vDist - uFogNear) / max(uFogFar - uFogNear, 1.0), 0.0, 1.0);
                gl_FragColor = vec4(mix(lit, uFogColor, f * f), 1.0);
            }
        """.trimIndent()

        program = compileAndLink(vs, fs)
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
        uTex = GLES20.glGetUniformLocation(program, "uTex")
        uUseTex = GLES20.glGetUniformLocation(program, "uUseTex")
        uUvOffset = GLES20.glGetUniformLocation(program, "uUvOffset")
        uSpecAmt = GLES20.glGetUniformLocation(program, "uSpecAmt")
        uEyePos = GLES20.glGetUniformLocation(program, "uEyePos")
        aPos = GLES20.glGetAttribLocation(program, "aPos")
        aNorm = GLES20.glGetAttribLocation(program, "aNorm")
        aCol = GLES20.glGetAttribLocation(program, "aCol")
        aUv = GLES20.glGetAttribLocation(program, "aUv")
    }
}

/** Shader kubah langit tropis Bali dengan gradien matahari & awan berlapis bergerak */
class SkyShader {
    val program: Int
    val uMvp: Int
    val uTopColor: Int
    val uBotColor: Int
    val uSunDir: Int
    val uSunColor: Int
    val uCloudColor: Int
    val uTime: Int
    val aPos: Int

    init {
        val vs = """
            uniform mat4 uMvp;
            attribute vec3 aPos;
            varying vec3 vDir;
            void main() {
                vDir = normalize(aPos);
                gl_Position = uMvp * vec4(aPos, 1.0);
            }
        """.trimIndent()

        val fs = """
            precision mediump float;
            uniform vec3 uTopColor;
            uniform vec3 uBotColor;
            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            uniform vec3 uCloudColor;
            uniform float uTime;
            varying vec3 vDir;
            void main() {
                vec3 d = normalize(vDir);
                float h = clamp(d.y * 1.15, 0.0, 1.0);
                vec3 col = mix(uBotColor, uTopColor, pow(max(h, 0.001), 0.62));
                // Pendar matahari tropis
                float sd = max(dot(d, normalize(uSunDir)), 0.001);
                col += uSunColor * (pow(sd, 9.0) * 0.35 + pow(sd, 96.0) * 1.1);
                // Awan tipis prosedural bergerak pelan
                if (d.y > 0.04) {
                    vec2 uv = d.xz / (d.y + 0.18);
                    float c1 = sin(uv.x * 1.6 + uTime * 0.06) * cos(uv.y * 1.4 - uTime * 0.03);
                    float c2 = sin(uv.x * 3.1 - uv.y * 2.2 + uTime * 0.09);
                    float cl = smoothstep(0.18, 0.85, c1 * 0.65 + c2 * 0.35) * smoothstep(0.04, 0.32, d.y);
                    col = mix(col, uCloudColor, cl * 0.58);
                }
                gl_FragColor = vec4(col, 1.0);
            }
        """.trimIndent()

        program = compileAndLink(vs, fs)
        uMvp = GLES20.glGetUniformLocation(program, "uMvp")
        uTopColor = GLES20.glGetUniformLocation(program, "uTopColor")
        uBotColor = GLES20.glGetUniformLocation(program, "uBotColor")
        uSunDir = GLES20.glGetUniformLocation(program, "uSunDir")
        uSunColor = GLES20.glGetUniformLocation(program, "uSunColor")
        uCloudColor = GLES20.glGetUniformLocation(program, "uCloudColor")
        uTime = GLES20.glGetUniformLocation(program, "uTime")
        aPos = GLES20.glGetAttribLocation(program, "aPos")
    }
}

private fun compileShader(type: Int, src: String): Int {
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

private fun compileAndLink(vs: String, fs: String): Int {
    val vsh = compileShader(GLES20.GL_VERTEX_SHADER, vs)
    val fsh = compileShader(GLES20.GL_FRAGMENT_SHADER, fs)
    val prog = GLES20.glCreateProgram()
    GLES20.glAttachShader(prog, vsh)
    GLES20.glAttachShader(prog, fsh)
    GLES20.glLinkProgram(prog)
    val status = IntArray(1)
    GLES20.glGetProgramiv(prog, GLES20.GL_LINK_STATUS, status, 0)
    if (status[0] == 0) {
        Log.e("SZBaliTV", "Shader link error: ${GLES20.glGetProgramInfoLog(prog)}")
    }
    GLES20.glDeleteShader(vsh)
    GLES20.glDeleteShader(fsh)
    return prog
}

/** Mesh interleaved statis: x,y,z, nx,ny,nz, r,g,b, u,v (11 float / 44 byte per vertex) */
class GlMesh(data: FloatArray) {
    val vertexCount: Int = data.size / 11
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
        val stride = 11 * 4
        buffer.position(0)
        GLES20.glVertexAttribPointer(shader.aPos, 3, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(shader.aPos)

        buffer.position(3)
        GLES20.glVertexAttribPointer(shader.aNorm, 3, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(shader.aNorm)

        buffer.position(6)
        GLES20.glVertexAttribPointer(shader.aCol, 3, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(shader.aCol)

        buffer.position(9)
        GLES20.glVertexAttribPointer(shader.aUv, 2, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(shader.aUv)

        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, vertexCount)
    }

    fun drawPositionsOnly(aPos: Int) {
        if (vertexCount == 0) return
        val stride = 11 * 4
        buffer.position(0)
        GLES20.glVertexAttribPointer(aPos, 3, GLES20.GL_FLOAT, false, stride, buffer)
        GLES20.glEnableVertexAttribArray(aPos)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, vertexCount)
    }

    companion object {
        /** Muat model biner .szm hasil export langsung dari Three.js web (header uint32 LE + float32 LE interleaved 11 float/vert) */
        fun loadFromAssets(context: Context, assetPath: String): GlMesh {
            val bytes = context.assets.open(assetPath).use { it.readBytes() }
            val bb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            val vertCount = bb.int
            val floatCount = vertCount * 11
            val floats = FloatArray(floatCount)
            bb.asFloatBuffer().get(floats)
            return GlMesh(floats)
        }
    }
}

/** Pembangun geometri UV + normal halus hemat GC */
class MeshBuilder(initialFloats: Int = 8192) {
    private var buf = FloatArray(initialFloats)
    private var len = 0

    private fun ensure(extra: Int) {
        if (len + extra <= buf.size) return
        var n = buf.size * 2
        while (n < len + extra) n *= 2
        buf = buf.copyOf(n)
    }

    fun vertex(
        x: Float, y: Float, z: Float,
        nx: Float, ny: Float, nz: Float,
        r: Float, g: Float, b: Float,
        u: Float = 0f, v: Float = 0f
    ) {
        ensure(11)
        buf[len++] = x; buf[len++] = y; buf[len++] = z
        buf[len++] = nx; buf[len++] = ny; buf[len++] = nz
        buf[len++] = r; buf[len++] = g; buf[len++] = b
        buf[len++] = u; buf[len++] = v
    }

    fun triFlat(
        ax: Float, ay: Float, az: Float,
        bx: Float, by: Float, bz: Float,
        cx: Float, cy: Float, cz: Float,
        r: Float, g: Float, b: Float,
        au: Float = 0f, av: Float = 0f,
        bu: Float = 1f, bv: Float = 0f,
        cu: Float = 0.5f, cv: Float = 1f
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
        vertex(ax, ay, az, nx, ny, nz, r, g, b, au, av)
        vertex(bx, by, bz, nx, ny, nz, r, g, b, bu, bv)
        vertex(cx, cy, cz, nx, ny, nz, r, g, b, cu, cv)
    }

    fun quadFlat(
        ax: Float, ay: Float, az: Float,
        bx: Float, by: Float, bz: Float,
        cx: Float, cy: Float, cz: Float,
        dx: Float, dy: Float, dz: Float,
        r: Float, g: Float, b: Float,
        u0: Float = 0f, v0: Float = 0f,
        u1: Float = 1f, v1: Float = 1f
    ) {
        triFlat(ax, ay, az, bx, by, bz, cx, cy, cz, r, g, b, u0, v0, u1, v0, u1, v1)
        triFlat(ax, ay, az, cx, cy, cz, dx, dy, dz, r, g, b, u0, v0, u1, v1, u0, v1)
    }

    fun box(cx: Float, cy: Float, cz: Float, sx: Float, sy: Float, sz: Float, hex: Int, uvScale: Float = 0.25f) {
        val r = ((hex ushr 16) and 0xFF) / 255f
        val g = ((hex ushr 8) and 0xFF) / 255f
        val b = (hex and 0xFF) / 255f
        val x0 = cx - sx * 0.5f; val x1 = cx + sx * 0.5f
        val y0 = cy - sy * 0.5f; val y1 = cy + sy * 0.5f
        val z0 = cz - sz * 0.5f; val z1 = cz + sz * 0.5f
        val ux = sx * uvScale; val uy = sy * uvScale; val uz = sz * uvScale
        quadFlat(x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, r, g, b, 0f, 0f, ux, uz)
        quadFlat(x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, r, g, b, 0f, 0f, ux, uz)
        quadFlat(x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, b, 0f, 0f, ux, uy)
        quadFlat(x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, b, 0f, 0f, ux, uy)
        quadFlat(x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, r, g, b, 0f, 0f, uz, uy)
        quadFlat(x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, r, g, b, 0f, 0f, uz, uy)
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
            // Smooth side normals!
            vertex(bx0, y0, bz0, c0, 0.15f, s0, r, g, b, i.toFloat() / segs, 0f)
            vertex(tx0, y1, tz0, c0, 0.15f, s0, r, g, b, i.toFloat() / segs, 1f)
            vertex(tx1, y1, tz1, c1, 0.15f, s1, r, g, b, (i + 1).toFloat() / segs, 1f)
            vertex(bx0, y0, bz0, c0, 0.15f, s0, r, g, b, i.toFloat() / segs, 0f)
            vertex(tx1, y1, tz1, c1, 0.15f, s1, r, g, b, (i + 1).toFloat() / segs, 1f)
            vertex(bx1, y0, bz1, c1, 0.15f, s1, r, g, b, (i + 1).toFloat() / segs, 0f)
            if (rTop > 0.01f) {
                triFlat(cx, y1, cz, tx1, y1, tz1, tx0, y1, tz0, r, g, b)
            }
        }
    }

    /** Kubah bola sederhana untuk langit atau mahkota pohon */
    fun sphere(cx: Float, cy: Float, cz: Float, rad: Float, rings: Int, segs: Int, hex: Int) {
        val r = ((hex ushr 16) and 0xFF) / 255f
        val g = ((hex ushr 8) and 0xFF) / 255f
        val b = (hex and 0xFF) / 255f
        for (ri in 0 until rings) {
            val t0 = (ri.toFloat() / rings) * PI.toFloat()
            val t1 = ((ri + 1).toFloat() / rings) * PI.toFloat()
            val sy0 = cos(t0); val sr0 = sin(t0)
            val sy1 = cos(t1); val sr1 = sin(t1)
            for (si in 0 until segs) {
                val p0 = (si.toFloat() / segs) * (PI * 2.0).toFloat()
                val p1 = ((si + 1).toFloat() / segs) * (PI * 2.0).toFloat()
                val nx00 = sr0 * cos(p0); val nz00 = sr0 * sin(p0)
                val nx10 = sr0 * cos(p1); val nz10 = sr0 * sin(p1)
                val nx01 = sr1 * cos(p0); val nz01 = sr1 * sin(p0)
                val nx11 = sr1 * cos(p1); val nz11 = sr1 * sin(p1)
                vertex(cx + nx00 * rad, cy + sy0 * rad, cz + nz00 * rad, nx00, sy0, nz00, r, g, b, 0f, 0f)
                vertex(cx + nx11 * rad, cy + sy1 * rad, cz + nz11 * rad, nx11, sy1, nz11, r, g, b, 1f, 1f)
                vertex(cx + nx01 * rad, cy + sy1 * rad, cz + nz01 * rad, nx01, sy1, nz01, r, g, b, 0f, 1f)
                vertex(cx + nx00 * rad, cy + sy0 * rad, cz + nz00 * rad, nx00, sy0, nz00, r, g, b, 0f, 0f)
                vertex(cx + nx10 * rad, cy + sy0 * rad, cz + nz10 * rad, nx10, sy0, nz10, r, g, b, 1f, 0f)
                vertex(cx + nx11 * rad, cy + sy1 * rad, cz + nz11 * rad, nx11, sy1, nz11, r, g, b, 1f, 1f)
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
                r, g, b, 0.5f, 0.5f, 0.5f + cos(a1) * 0.5f, 0.5f + sin(a1) * 0.5f, 0.5f + cos(a0) * 0.5f, 0.5f + sin(a0) * 0.5f
            )
        }
    }

    fun build(): GlMesh = GlMesh(buf.copyOf(len))
}
