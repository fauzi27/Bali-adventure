package com.sz.kelilingbali.tv

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.opengl.GLES20
import android.opengl.GLUtils
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * Tekstur prosedural hemat RAM (256x256 mipmapped) yang langsung dibuat di memori
 * agar visual OpenGL ES 2.0 di Mi TV Stick menyerupai kualitas versi web Three.js!
 */
class GameTextures {
    val detailTerrain: Int
    val roadAsphalt: Int
    val waterRipple: Int
    val wallBrick: Int
    val roofTile: Int

    init {
        detailTerrain = upload(makeTerrainDetail(256))
        roadAsphalt = upload(makeRoadTex(256))
        waterRipple = upload(makeWaterTex(256))
        wallBrick = upload(makeBrickTex(128))
        roofTile = upload(makeRoofTex(128))
    }

    private fun upload(bmp: Bitmap): Int {
        val ids = IntArray(1)
        GLES20.glGenTextures(1, ids, 0)
        val id = ids[0]
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, id)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_REPEAT)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_REPEAT)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR_MIPMAP_LINEAR)
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bmp, 0)
        GLES20.glGenerateMipmap(GLES20.GL_TEXTURE_2D)
        bmp.recycle()
        return id
    }

    /** Tekstur grain organik halus yang dikalikan ke warna vertex medan (rumput, pasir, sawah, tebing) */
    private fun makeTerrainDetail(s: Int): Bitmap {
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val rnd = Random(42)
        val px = IntArray(s * s)
        for (y in 0 until s) {
            val wy = (y.toFloat() / s) * PI * 2.0
            for (x in 0 until s) {
                val wx = (x.toFloat() / s) * PI * 2.0
                val wave = (sin(wx * 3.0 + sin(wy * 2.0)) * 0.5 + cos(wy * 4.0 - sin(wx * 2.0)) * 0.5) * 14.0
                val grain = (rnd.nextFloat() - 0.5f) * 26f
                val micro = (sin(wx * 11.0 + wy * 7.0) * 6.0)
                val v = (224.0 + wave + grain + micro).toInt().coerceIn(170, 255)
                px[y * s + x] = Color.rgb(v, (v * 0.99f).toInt().coerceIn(165, 255), (v * 0.95f).toInt().coerceIn(160, 255))
            }
        }
        bmp.setPixels(px, 0, s, 0, 0, s, s)
        return bmp
    }

    /** Tekstur jalan aspal Bali lengkap dengan garis tepi putih, garis putus-putus tengah, & trotoar tipis */
    private fun makeRoadTex(s: Int): Bitmap {
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val p = Paint()
        val rnd = Random(7)

        // Aspal dasar abu gelap
        c.drawColor(Color.rgb(58, 63, 72))
        // Grain agregat aspal
        for (i in 0 until 2600) {
            val x = rnd.nextFloat() * s
            val y = rnd.nextFloat() * s
            val shade = 44 + rnd.nextInt(38)
            p.color = Color.rgb(shade, shade + 2, shade + 5)
            c.drawRect(x, y, x + 2.2f, y + 2.2f, p)
        }
        // Kerb trotoar krem-hitam khas Bali di sisi kiri & kanan (u dekat 0 & 1)
        val curbW = s * 0.065f
        for (k in 0 until 8) {
            p.color = if (k % 2 == 0) Color.rgb(225, 218, 200) else Color.rgb(34, 38, 44)
            val y0 = k * (s / 8f)
            c.drawRect(0f, y0, curbW, y0 + s / 8f, p)
            c.drawRect(s - curbW, y0, s.toFloat(), y0 + s / 8f, p)
        }
        // Garis tepi putih tipis
        p.color = Color.rgb(242, 238, 224)
        c.drawRect(curbW + 3f, 0f, curbW + 8f, s.toFloat(), p)
        c.drawRect(s - curbW - 8f, 0f, s - curbW - 3f, s.toFloat(), p)

        // Garis putus-putus putih tengah jalan
        p.color = Color.rgb(248, 244, 228)
        c.drawRect(s * 0.5f - 4f, s * 0.08f, s * 0.5f + 4f, s * 0.44f, p)
        c.drawRect(s * 0.5f - 4f, s * 0.58f, s * 0.5f + 4f, s * 0.94f, p)
        return bmp
    }

    /** Tekstur riak air laut Bali biru toska mengkilap */
    private fun makeWaterTex(s: Int): Bitmap {
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val px = IntArray(s * s)
        for (y in 0 until s) {
            val v = (y.toFloat() / s) * PI * 2.0
            for (x in 0 until s) {
                val u = (x.toFloat() / s) * PI * 2.0
                val w1 = sin(u * 4.0 + sin(v * 3.0) * 0.9) * 0.5 + 0.5
                val w2 = cos(v * 5.0 - sin(u * 3.0) * 0.8) * 0.5 + 0.5
                val foam = (w1 * w2)
                val r = (18 + foam * 58).toInt().coerceIn(0, 255)
                val g = (118 + foam * 76).toInt().coerceIn(0, 255)
                val b = (158 + foam * 70).toInt().coerceIn(0, 255)
                px[y * s + x] = Color.rgb(r, g, b)
            }
        }
        bmp.setPixels(px, 0, s, 0, 0, s, s)
        return bmp
    }

    /** Tekstur bata merah Bali untuk tembok pura & candi bentar */
    private fun makeBrickTex(s: Int): Bitmap {
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        c.drawColor(Color.rgb(122, 62, 42))
        val p = Paint()
        val rows = 8
        val cols = 4
        val rh = s.toFloat() / rows
        val cw = s.toFloat() / cols
        val rnd = Random(13)
        for (r in 0 until rows) {
            val off = if (r % 2 == 0) 0f else cw * 0.5f
            for (col in -1..cols) {
                val shade = rnd.nextInt(28) - 14
                p.color = Color.rgb(
                    (172 + shade).coerceIn(120, 220),
                    (86 + shade / 2).coerceIn(50, 140),
                    (54 + shade / 2).coerceIn(30, 100)
                )
                c.drawRect(col * cw + off + 1.5f, r * rh + 1.5f, (col + 1) * cw + off - 1.5f, (r + 1) * rh - 1.5f, p)
            }
        }
        return bmp
    }

    /** Tekstur genteng terakota Bali */
    private fun makeRoofTex(s: Int): Bitmap {
        val bmp = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        val p = Paint()
        val rows = 6
        val rh = s.toFloat() / rows
        for (r in 0 until rows) {
            val y0 = r * rh
            p.shader = LinearGradient(
                0f, y0, 0f, y0 + rh,
                Color.rgb(168, 72, 38),
                Color.rgb(112, 44, 24),
                Shader.TileMode.CLAMP
            )
            c.drawRect(0f, y0, s.toFloat(), y0 + rh, p)
        }
        p.shader = null
        p.color = Color.argb(55, 40, 12, 6)
        p.strokeWidth = 2f
        val cols = 8
        for (col in 0 until cols) {
            val x = col * (s.toFloat() / cols)
            c.drawLine(x, 0f, x, s.toFloat(), p)
        }
        return bmp
    }
}
