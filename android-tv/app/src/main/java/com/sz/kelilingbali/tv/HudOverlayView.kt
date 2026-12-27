package com.sz.kelilingbali.tv

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.view.View
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

/**
 * Overlay HUD & menu Android TV yang digambar langsung lewat Canvas native:
 * - Zero WebView, zero XML bloat, super hemat RAM untuk Mi TV Stick Gen 1 (1 GB)
 * - 100% bisa dinavigasi memakai remote TV (D-Pad, OK, Tahan OK, Back)
 */
class HudOverlayView(context: Context, private val engine: GameEngine) : View(context) {

    private val pFill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val pStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val pText = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.DEFAULT_BOLD }
    private val pTextReg = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()
    private val dashEffect = DashPathEffect(floatArrayOf(8f, 6f), 0f)
    private val arrowPath = Path()
    private val clipPath = Path()

    private var miniMapBmp: Bitmap? = null
    private var bannerBmp: Bitmap? = null

    init {
        isFocusable = false
        try {
            bannerBmp = BitmapFactory.decodeResource(resources, R.drawable.tv_banner)
        } catch (_: Throwable) {
        }
        buildBaseMapBitmap()
    }

    /** Pra-gambar peta dasar Bali + Nusa Penida sekali saja agar mini-radar & layar peta super cepat */
    private fun buildBaseMapBitmap() {
        val w = 640
        val h = 480
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        c.drawColor(Color.rgb(20, 92, 124))
        val d = engine.data
        val cw = w.toFloat() / (d.gx - 1)
        val ch = h.toFloat() / (d.gz - 1)
        val cellP = Paint(Paint.ANTI_ALIAS_FLAG)
        for (j in 0 until d.gz - 1) {
            for (i in 0 until d.gx - 1) {
                val y = d.heights[j * d.gx + i]
                if (y <= -0.15f) {
                    if (y > -3.5f) {
                        cellP.color = Color.rgb(66, 168, 194)
                        c.drawRect(i * cw, j * ch, (i + 1) * cw + 1f, (j + 1) * ch + 1f, cellP)
                    }
                    continue
                }
                val mat = d.mats[j * d.gx + i].toInt() and 0xFF
                cellP.color = when {
                    mat == 5 -> Color.rgb(222, 210, 182)
                    mat == 4 -> Color.rgb(128, 118, 104)
                    mat == 1 || y < 1.8f -> Color.rgb(236, 214, 158)
                    mat == 3 -> Color.rgb(132, 186, 72)
                    else -> Color.rgb(88, 156, 70)
                }
                c.drawRect(i * cw, j * ch, (i + 1) * cw + 1f, (j + 1) * ch + 1f, cellP)
            }
        }
        fun mx(x: Float) = ((x - d.x0) / (d.x1 - d.x0)) * w
        fun mz(z: Float) = ((z - d.z0) / (d.z1 - d.z0)) * h

        // Danau vulkanik
        cellP.color = Color.rgb(28, 134, 182)
        for (lk in d.lakes) {
            c.drawCircle(mx(lk.x), mz(lk.z), (lk.r / (d.x1 - d.x0)) * w, cellP)
        }

        // Jaringan jalan & Jembatan Kuning
        val rp = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
        for (road in d.roads) {
            rp.color = when {
                road.yellowBridge -> Color.rgb(250, 204, 21)
                road.kind == "tol" -> Color.rgb(245, 158, 11)
                else -> Color.argb(225, 255, 250, 240)
            }
            rp.strokeWidth = if (road.kind == "tol" || road.yellowBridge) 3f else 1.6f
            val count = road.pts.size / 3
            for (k in 0 until count - 1) {
                c.drawLine(
                    mx(road.pts[k * 3]), mz(road.pts[k * 3 + 2]),
                    mx(road.pts[(k + 1) * 3]), mz(road.pts[(k + 1) * 3 + 2]),
                    rp
                )
            }
        }

        // Rute perahu putus-putus
        rp.color = Color.argb(200, 255, 255, 255)
        rp.strokeWidth = 1.6f
        rp.pathEffect = dashEffect
        for (fer in d.ferries) {
            val count = fer.pts.size / 2
            for (k in 0 until count - 1) {
                c.drawLine(
                    mx(fer.pts[k * 2]), mz(fer.pts[k * 2 + 1]),
                    mx(fer.pts[(k + 1) * 2]), mz(fer.pts[(k + 1) * 2 + 1]),
                    rp
                )
            }
        }
        miniMapBmp = bmp
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        when (engine.screen) {
            ScreenMode.TITLE -> drawTitle(canvas, w, h)
            ScreenMode.PLAYING -> drawPlayingHud(canvas, w, h)
            ScreenMode.QUICK_MENU -> {
                drawPlayingHud(canvas, w, h)
                drawQuickMenu(canvas, w, h)
            }
            ScreenMode.MAP -> drawFullMap(canvas, w, h)
            ScreenMode.PAUSE -> {
                drawPlayingHud(canvas, w, h)
                drawPauseMenu(canvas, w, h)
            }
        }
    }

    private fun drawTitle(c: Canvas, w: Float, h: Float) {
        // Latar banner Bali penuh (di-dim sedikit agar teks tajam di TV)
        bannerBmp?.let { bmp ->
            val srcAspect = bmp.width.toFloat() / bmp.height
            val dstAspect = w / h
            val dw: Float; val dh: Float
            if (dstAspect > srcAspect) {
                dw = w; dh = w / srcAspect
            } else {
                dh = h; dw = h * srcAspect
            }
            rect.set((w - dw) * 0.5f, (h - dh) * 0.5f, (w + dw) * 0.5f, (h + dh) * 0.5f)
            c.drawBitmap(bmp, null, rect, null)
        } ?: c.drawColor(Color.rgb(16, 44, 62))

        pFill.color = Color.argb(150, 10, 22, 30)
        c.drawRect(0f, 0f, w, h, pFill)

        val sx = w * 0.08f
        pText.color = Color.rgb(255, 244, 220)
        pText.textSize = h * 0.11f
        pText.textAlign = Paint.Align.LEFT
        c.drawText("SZ Keliling", sx, h * 0.34f, pText)
        pText.color = Color.rgb(250, 204, 21)
        c.drawText("Bali", sx, h * 0.46f, pText)

        pTextReg.color = Color.rgb(230, 240, 245)
        pTextReg.textSize = h * 0.036f
        c.drawText("Edisi Android TV • OpenGL ES 2.0 Ringan (RAM 1 GB)", sx, h * 0.54f, pTextReg)
        c.drawText("68 Destinasi Pulau Bali, Nusa Penida, Lembongan, Ceningan & Menjangan", sx, h * 0.59f, pTextReg)

        // Tombol Mulai fokus
        val bx = sx
        val by = h * 0.65f
        val bw = h * 0.48f
        val bh = h * 0.115f
        rect.set(bx, by, bx + bw, by + bh)
        pFill.color = Color.rgb(250, 204, 21)
        c.drawRoundRect(rect, bh * 0.5f, bh * 0.5f, pFill)
        pStroke.color = Color.WHITE
        pStroke.strokeWidth = 4f
        c.drawRoundRect(rect, bh * 0.5f, bh * 0.5f, pStroke)

        pText.color = Color.rgb(15, 28, 36)
        pText.textSize = h * 0.045f
        pText.textAlign = Paint.Align.CENTER
        c.drawText("▶  Mulai Jalan-Jalan (OK)", bx + bw * 0.5f, by + bh * 0.65f, pText)

        pTextReg.color = Color.argb(210, 240, 244, 248)
        pTextReg.textSize = h * 0.028f
        pTextReg.textAlign = Paint.Align.LEFT
        c.drawText("Remote TV: D-Pad Gerak  •  OK Mulai/Lompat  •  Tahan OK Menu Cepat  •  Back Jeda", sx, h * 0.90f, pTextReg)
    }

    private fun drawPlayingHud(c: Canvas, w: Float, h: Float) {
        val pad = h * 0.035f
        val d = engine.data

        // Mini-radar peta Bali di pojok kiri atas
        miniMapBmp?.let { bmp ->
            val mw = h * 0.28f
            val mh = mw * (bmp.height.toFloat() / bmp.width)
            rect.set(pad, pad, pad + mw, pad + mh)
            pFill.color = Color.argb(225, 12, 28, 36)
            c.drawRoundRect(rect, 18f, 18f, pFill)
            c.save()
            clipPath.reset()
            clipPath.addRoundRect(rect, 18f, 18f, Path.Direction.CW)
            c.clipPath(clipPath)
            c.drawBitmap(bmp, null, rect, null)
            c.restore()
            pStroke.color = Color.argb(230, 255, 246, 226)
            pStroke.strokeWidth = 3f
            c.drawRoundRect(rect, 18f, 18f, pStroke)

            val rx = { x: Float -> pad + ((x - d.x0) / (d.x1 - d.x0)) * mw }
            val rz = { z: Float -> pad + ((z - d.z0) / (d.z1 - d.z0)) * mh }

            // Garis GPS jika ada tujuan
            engine.destId?.let { id ->
                val t = d.getPlace(id)
                pStroke.color = Color.rgb(56, 189, 248)
                pStroke.strokeWidth = 3f
                pStroke.pathEffect = dashEffect
                c.drawLine(rx(engine.px), rz(engine.pz), rx(t.x), rz(t.z), pStroke)
                pStroke.pathEffect = null
                pFill.color = Color.rgb(239, 68, 68)
                c.drawCircle(rx(t.x), rz(t.z), 5.5f, pFill)
            }

            // Panah pemain
            val px = rx(engine.px); val pz = rz(engine.pz)
            c.save()
            c.translate(px, pz)
            c.rotate(Math.toDegrees((Math.PI - engine.yaw)).toFloat())
            arrowPath.reset()
            arrowPath.moveTo(0f, -8f)
            arrowPath.lineTo(6f, 6f)
            arrowPath.lineTo(0f, 3f)
            arrowPath.lineTo(-6f, 6f)
            arrowPath.close()
            pFill.color = Color.WHITE
            c.drawPath(arrowPath, pFill)
            pStroke.color = Color.rgb(15, 23, 42)
            pStroke.strokeWidth = 1.6f
            c.drawPath(arrowPath, pStroke)
            c.restore()
        }

        // Panel status ringkas kanan atas
        val boxW = h * 0.34f
        val boxH = h * 0.14f
        rect.set(w - pad - boxW, pad, w - pad, pad + boxH)
        pFill.color = Color.argb(195, 13, 28, 34)
        c.drawRoundRect(rect, 14f, 14f, pFill)

        val hour = ((engine.tod * 24f).toInt()) % 24
        val min = (((engine.tod * 24f) - hour) * 60f).toInt()
        pText.color = Color.rgb(250, 204, 21)
        pText.textSize = h * 0.036f
        pText.textAlign = Paint.Align.LEFT
        c.drawText("★ ${engine.visited.size}/${d.places.size}  •  ● ${engine.wallet}", rect.left + 16f, rect.top + h * 0.058f, pText)

        pTextReg.color = Color.rgb(226, 238, 244)
        pTextReg.textSize = h * 0.028f
        val clock = "%02d:%02d".format(hour, min)
        c.drawText("${engine.travel.label}  •  $clock  •  ${engine.data.findNearestPlace(engine.px, engine.pz)?.shortName ?: "Laut Bali"}", rect.left + 16f, rect.top + h * 0.11f, pTextReg)

        // Kartu nama tempat / notifikasi bawah
        if (engine.toastTimer > 0f && engine.toastTitle.isNotEmpty()) {
            val tw = min(w * 0.56f, h * 0.92f)
            val th = h * 0.115f
            rect.set((w - tw) * 0.5f, h - pad - h * 0.18f, (w + tw) * 0.5f, h - pad - h * 0.18f + th)
            pFill.color = Color.argb(215, 13, 28, 34)
            c.drawRoundRect(rect, 14f, 14f, pFill)
            pStroke.color = Color.rgb(250, 204, 21)
            pStroke.strokeWidth = 2.5f
            c.drawRoundRect(rect, 14f, 14f, pStroke)

            pText.color = Color.rgb(250, 204, 21)
            pText.textSize = h * 0.036f
            pText.textAlign = Paint.Align.CENTER
            c.drawText(engine.toastTitle, w * 0.5f, rect.top + th * 0.44f, pText)

            pTextReg.color = Color.rgb(240, 246, 250)
            pTextReg.textSize = h * 0.025f
            pTextReg.textAlign = Paint.Align.CENTER
            c.drawText(engine.toastDesc.take(66), w * 0.5f, rect.top + th * 0.80f, pTextReg)
        }

        // Bar petunjuk remote tipis di dasar layar
        val bh = h * 0.055f
        pFill.color = Color.argb(175, 10, 20, 26)
        c.drawRect(0f, h - bh, w, h, pFill)
        pTextReg.color = Color.rgb(225, 236, 242)
        pTextReg.textSize = h * 0.026f
        pTextReg.textAlign = Paint.Align.CENTER
        c.drawText("D-Pad: Jalan / Belok   •   OK: Lompat / Klakson   •   Tahan OK: Menu Cepat (Kendaraan & Peta)   •   Back: Jeda", w * 0.5f, h - bh * 0.30f, pTextReg)
    }

    private fun drawQuickMenu(c: Canvas, w: Float, h: Float) {
        pFill.color = Color.argb(165, 6, 14, 20)
        c.drawRect(0f, 0f, w, h, pFill)

        val mw = min(w * 0.78f, h * 1.15f)
        val mh = h * 0.52f
        val left = (w - mw) * 0.5f
        val top = (h - mh) * 0.5f
        rect.set(left, top, left + mw, top + mh)
        pFill.color = Color.rgb(16, 34, 44)
        c.drawRoundRect(rect, 20f, 20f, pFill)
        pStroke.color = Color.rgb(250, 204, 21)
        pStroke.strokeWidth = 3f
        c.drawRoundRect(rect, 20f, 20f, pStroke)

        pText.color = Color.rgb(250, 204, 21)
        pText.textSize = h * 0.045f
        pText.textAlign = Paint.Align.CENTER
        c.drawText("Menu Cepat Remote TV", w * 0.5f, top + h * 0.075f, pText)

        val cols = 4
        val gap = 14f
        val cellW = (mw - gap * (cols + 1)) / cols
        val cellH = h * 0.145f
        for (i in engine.quickLabels.indices) {
            val col = i % cols
            val row = i / cols
            val x0 = left + gap + col * (cellW + gap)
            val y0 = top + h * 0.12f + row * (cellH + gap)
            rect.set(x0, y0, x0 + cellW, y0 + cellH)
            val on = i == engine.quickIdx
            pFill.color = if (on) Color.rgb(250, 204, 21) else Color.rgb(28, 52, 66)
            c.drawRoundRect(rect, 12f, 12f, pFill)
            if (on) {
                pStroke.color = Color.WHITE
                pStroke.strokeWidth = 3.5f
                c.drawRoundRect(rect, 12f, 12f, pStroke)
            }
            var lbl = engine.quickLabels[i]
            if (i == 2) lbl = engine.travel.label
            if (i == 7) lbl = if (engine.audio.muted) "Suara: Mati" else "Suara: Hidup"
            pText.color = if (on) Color.rgb(15, 25, 32) else Color.rgb(240, 246, 250)
            pText.textSize = h * 0.029f
            pText.textAlign = Paint.Align.CENTER
            c.drawText(lbl, x0 + cellW * 0.5f, y0 + cellH * 0.58f, pText)
        }

        pTextReg.color = Color.rgb(200, 215, 224)
        pTextReg.textSize = h * 0.026f
        c.drawText("D-Pad: Pilih  •  OK: Jalankan  •  Back: Kembali", w * 0.5f, top + mh - 20f, pTextReg)
    }

    private fun drawFullMap(c: Canvas, w: Float, h: Float) {
        c.drawColor(Color.rgb(14, 38, 52))
        val panelW = w * 0.34f
        val mapAreaW = w - panelW
        val pad = 18f

        // Peta besar full Bali & Nusa Penida
        miniMapBmp?.let { bmp ->
            val aspect = bmp.width.toFloat() / bmp.height
            var mw = mapAreaW - pad * 2f
            var mh = mw / aspect
            if (mh > h - pad * 2f - 40f) {
                mh = h - pad * 2f - 40f
                mw = mh * aspect
            }
            val mx0 = (mapAreaW - mw) * 0.5f
            val my0 = (h - 32f - mh) * 0.5f
            rect.set(mx0, my0, mx0 + mw, my0 + mh)
            c.drawBitmap(bmp, null, rect, null)
            pStroke.color = Color.argb(180, 255, 246, 226)
            pStroke.strokeWidth = 2.5f
            c.drawRect(rect, pStroke)

            val d = engine.data
            val rx = { x: Float -> mx0 + ((x - d.x0) / (d.x1 - d.x0)) * mw }
            val rz = { z: Float -> my0 + ((z - d.z0) / (d.z1 - d.z0)) * mh }

            // Label pulau dengan garis tepi gelap agar jelas di atas peta TV
            pText.textSize = 18f
            pText.textAlign = Paint.Align.CENTER
            pStroke.color = Color.argb(220, 10, 24, 34)
            pStroke.strokeWidth = 5f
            pStroke.textSize = 18f
            pStroke.textAlign = Paint.Align.CENTER
            pStroke.typeface = Typeface.DEFAULT_BOLD
            pText.color = Color.rgb(255, 248, 226)
            for (lb in d.labels) {
                val lx = rx(lb.x); val lz = rz(lb.z)
                c.drawText(lb.name, lx, lz, pStroke)
                c.drawText(lb.name, lx, lz, pText)
            }

            val list = engine.filteredMapPlaces()
            val selPlace = list.getOrNull(engine.mapSelIdx)

            // Titik destinasi
            for (p in list) {
                val isSel = p.id == selPlace?.id
                pFill.color = when {
                    isSel -> Color.rgb(239, 68, 68)
                    p.id in engine.visited -> Color.rgb(34, 197, 94)
                    p.cat == "nusa" -> Color.rgb(14, 165, 233)
                    else -> Color.rgb(250, 204, 21)
                }
                val r = if (isSel) 9f else 5f
                c.drawCircle(rx(p.x), rz(p.z), r, pFill)
                if (isSel) {
                    pStroke.color = Color.WHITE
                    pStroke.strokeWidth = 3f
                    c.drawCircle(rx(p.x), rz(p.z), r + 2f, pStroke)
                }
            }

            // Posisi pemain
            pFill.color = Color.WHITE
            c.drawCircle(rx(engine.px), rz(engine.pz), 6f, pFill)
        }

        // Panel kanan daftar 68 destinasi
        val px0 = mapAreaW
        pFill.color = Color.rgb(13, 28, 36)
        c.drawRect(px0, 0f, w, h, pFill)

        pText.color = Color.rgb(250, 204, 21)
        pText.textSize = h * 0.032f
        pText.textAlign = Paint.Align.LEFT
        c.drawText("Peta Wisata (${engine.visited.size}/${engine.data.places.size})", px0 + 18f, h * 0.06f, pText)

        // Filter kategori horizontal
        val catLbl = engine.mapCatLabels[engine.mapCatIdx]
        pTextReg.color = Color.rgb(148, 210, 240)
        pTextReg.textSize = h * 0.025f
        c.drawText("◀ Kategori: $catLbl ▶ (Kiri/Kanan)", px0 + 18f, h * 0.105f, pTextReg)

        val list = engine.filteredMapPlaces()
        val sel = list.getOrNull(engine.mapSelIdx)
        val itemH = h * 0.066f
        val startY = h * 0.135f
        val visible = 7
        val offset = (engine.mapSelIdx - 3).coerceIn(0, (list.size - visible).coerceAtLeast(0))

        for (i in 0 until min(visible, list.size - offset)) {
            val realIdx = offset + i
            val p = list[realIdx]
            val y0 = startY + i * (itemH + 6f)
            rect.set(px0 + 14f, y0, w - 14f, y0 + itemH)
            val isSel = realIdx == engine.mapSelIdx && !engine.mapFocusAction
            pFill.color = if (isSel) Color.rgb(250, 204, 21) else if (realIdx == engine.mapSelIdx) Color.rgb(34, 68, 86) else Color.rgb(22, 42, 54)
            c.drawRoundRect(rect, 9f, 9f, pFill)
            pText.color = if (isSel) Color.rgb(15, 25, 32) else Color.rgb(240, 246, 250)
            pText.textSize = h * 0.027f
            val check = if (p.id in engine.visited) "✓ " else ""
            c.drawText("$check${p.shortName}", rect.left + 12f, y0 + itemH * 0.64f, pText)
        }

        // Deskripsi & tombol aksi di bawah panel kanan
        val actY = h * 0.72f
        if (sel != null) {
            pText.color = Color.WHITE
            pText.textSize = h * 0.03f
            c.drawText(sel.name, px0 + 18f, actY, pText)
            pTextReg.color = Color.rgb(205, 222, 232)
            pTextReg.textSize = h * 0.022f
            c.drawText(sel.desc.take(44), px0 + 18f, actY + h * 0.04f, pTextReg)
        }

        val btnLabels = arrayOf("Arahkan GPS", "Pindah ke Sini", "Tutup")
        val bw = (panelW - 36f)
        val bh = h * 0.056f
        for (b in btnLabels.indices) {
            val y0 = actY + h * 0.065f + b * (bh + 7f)
            rect.set(px0 + 18f, y0, px0 + 18f + bw, y0 + bh)
            val on = engine.mapFocusAction && engine.mapActionIdx == b
            pFill.color = if (on) Color.rgb(250, 204, 21) else Color.rgb(28, 52, 66)
            c.drawRoundRect(rect, 9f, 9f, pFill)
            pText.color = if (on) Color.rgb(15, 25, 32) else Color.WHITE
            pText.textSize = h * 0.026f
            pText.textAlign = Paint.Align.CENTER
            c.drawText(btnLabels[b], rect.centerX(), y0 + bh * 0.66f, pText)
            pText.textAlign = Paint.Align.LEFT
        }
    }

    private fun drawPauseMenu(c: Canvas, w: Float, h: Float) {
        pFill.color = Color.argb(180, 6, 14, 20)
        c.drawRect(0f, 0f, w, h, pFill)

        val mw = min(w * 0.48f, h * 0.72f)
        val mh = h * 0.72f
        val left = (w - mw) * 0.5f
        val top = (h - mh) * 0.5f
        rect.set(left, top, left + mw, top + mh)
        pFill.color = Color.rgb(16, 34, 44)
        c.drawRoundRect(rect, 20f, 20f, pFill)
        pStroke.color = Color.rgb(250, 204, 21)
        pStroke.strokeWidth = 3f
        c.drawRoundRect(rect, 20f, 20f, pStroke)

        pText.color = Color.rgb(250, 204, 21)
        pText.textSize = h * 0.05f
        pText.textAlign = Paint.Align.CENTER
        c.drawText("Jeda", w * 0.5f, top + h * 0.08f, pText)

        val resLbl = arrayOf("540p (Ultra Ringan)", "720p (Mi TV Stick)", "1080p (Tajam)")[engine.quality]
        val bh = h * 0.075f
        for (i in engine.pauseLabels.indices) {
            val y0 = top + h * 0.12f + i * (bh + 12f)
            rect.set(left + 28f, y0, left + mw - 28f, y0 + bh)
            val on = i == engine.pauseIdx
            pFill.color = when {
                i == 5 && engine.resetArmed -> Color.rgb(220, 38, 38)
                on -> Color.rgb(250, 204, 21)
                else -> Color.rgb(28, 52, 66)
            }
            c.drawRoundRect(rect, 12f, 12f, pFill)
            var lbl = engine.pauseLabels[i]
            if (i == 2) lbl = "Resolusi: $resLbl"
            if (i == 3) lbl = if (engine.audio.muted) "Suara: Mati" else "Suara: Hidup"
            if (i == 5 && engine.resetArmed) lbl = "Tekan OK lagi untuk Reset!"
            pText.color = if (on && !(i == 5 && engine.resetArmed)) Color.rgb(15, 25, 32) else Color.WHITE
            pText.textSize = h * 0.03f
            c.drawText(lbl, w * 0.5f, y0 + bh * 0.64f, pText)
        }
    }
}
