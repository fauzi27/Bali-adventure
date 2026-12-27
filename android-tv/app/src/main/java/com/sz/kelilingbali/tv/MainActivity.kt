package com.sz.kelilingbali.tv

import android.app.Activity
import android.opengl.GLSurfaceView
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.FrameLayout
import kotlin.math.abs

/**
 * Activity utama Android TV (tanpa WebView!).
 * Dirancang khusus untuk remote kontrol Mi TV Stick Gen 1 (D-Pad, OK pendek/tahan, Back, Menu)
 * sekaligus mendukung Gamepad Bluetooth jika terpasang.
 */
class MainActivity : Activity() {

    private lateinit var glView: GLSurfaceView
    private lateinit var hudView: HudOverlayView
    private lateinit var engine: GameEngine
    private val mainHandler = Handler(Looper.getMainLooper())

    private var okDownAt = 0L
    private var okLongFired = false
    private val okLongRunnable = Runnable {
        if (engine.screen == ScreenMode.PLAYING && !okLongFired) {
            okLongFired = true
            engine.inForward = 0f
            engine.inTurn = 0f
            engine.quickIdx = 0
            engine.screen = ScreenMode.QUICK_MENU
            engine.audio.playClick()
            hudView.invalidate()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val data = BaliData.loadFromAssets(this)
        val audio = TvAudio()
        engine = GameEngine(this, data, audio)

        glView = GLSurfaceView(this).apply {
            setEGLContextClientVersion(2)
            // Konfigurasi RGB 565 / 888 ringan tanpa MSAA untuk performa Mali-450
            setEGLConfigChooser(8, 8, 8, 0, 16, 0)
            val renderer = BaliRenderer(this@MainActivity, engine) {
                mainHandler.post { hudView.invalidate() }
            }
            setRenderer(renderer)
            renderMode = GLSurfaceView.RENDERMODE_CONTINUOUSLY
        }

        engine.onResolutionChange = { q -> applyResolution(q) }
        applyResolution(engine.quality)

        hudView = HudOverlayView(this, engine)

        val root = FrameLayout(this).apply {
            addView(
                glView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    Gravity.CENTER
                )
            )
            addView(
                hudView,
                FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.MATCH_PARENT
                )
            )
        }
        setContentView(root)
    }

    /** Turunkan resolusi internal agar Mi TV Stick Gen 1 (RAM 1 GB, Mali-450) tetap mulus */
    private fun applyResolution(quality: Int) {
        when (quality) {
            0 -> glView.holder.setFixedSize(960, 540)   // Ultra Ringan
            1 -> glView.holder.setFixedSize(1280, 720)  // Default Mi TV Stick
            else -> glView.holder.setSizeFromLayout()   // Native 1080p
        }
    }

    override fun onResume() {
        super.onResume()
        glView.onResume()
    }

    override fun onPause() {
        super.onPause()
        engine.save()
        glView.onPause()
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        val isOk = keyCode == KeyEvent.KEYCODE_DPAD_CENTER ||
            keyCode == KeyEvent.KEYCODE_ENTER ||
            keyCode == KeyEvent.KEYCODE_BUTTON_A
        val isBack = keyCode == KeyEvent.KEYCODE_BACK ||
            keyCode == KeyEvent.KEYCODE_BUTTON_B ||
            keyCode == KeyEvent.KEYCODE_ESCAPE
        val isMenu = keyCode == KeyEvent.KEYCODE_MENU ||
            keyCode == KeyEvent.KEYCODE_BUTTON_START ||
            keyCode == KeyEvent.KEYCODE_BUTTON_Y

        when (engine.screen) {
            ScreenMode.TITLE -> {
                if (isOk && event.repeatCount == 0) {
                    engine.startGame()
                    hudView.invalidate()
                    return true
                }
                if (isBack) {
                    finish()
                    return true
                }
            }

            ScreenMode.PLAYING -> {
                when (keyCode) {
                    KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_W -> { engine.inForward = 1f; return true }
                    KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_S -> { engine.inForward = -0.8f; return true }
                    KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_A -> { engine.inTurn = 1f; return true }
                    KeyEvent.KEYCODE_DPAD_RIGHT, KeyEvent.KEYCODE_D -> { engine.inTurn = -1f; return true }
                    KeyEvent.KEYCODE_BUTTON_X -> { engine.toggleVehicleQuick(); hudView.invalidate(); return true }
                    KeyEvent.KEYCODE_BUTTON_R1 -> { engine.openMap(); hudView.invalidate(); return true }
                    KeyEvent.KEYCODE_BUTTON_L1 -> { engine.cycleCamera(); hudView.invalidate(); return true }
                }
                if (isOk && event.repeatCount == 0) {
                    okDownAt = System.currentTimeMillis()
                    okLongFired = false
                    mainHandler.postDelayed(okLongRunnable, 420L)
                    return true
                }
                if (isMenu && event.repeatCount == 0) {
                    engine.inForward = 0f
                    engine.inTurn = 0f
                    engine.quickIdx = 0
                    engine.screen = ScreenMode.QUICK_MENU
                    hudView.invalidate()
                    return true
                }
                if (isBack && event.repeatCount == 0) {
                    engine.inForward = 0f
                    engine.inTurn = 0f
                    engine.pauseIdx = 0
                    engine.resetArmed = false
                    engine.screen = ScreenMode.PAUSE
                    engine.save()
                    hudView.invalidate()
                    return true
                }
            }

            ScreenMode.QUICK_MENU -> {
                if (event.repeatCount == 0) {
                    when (keyCode) {
                        KeyEvent.KEYCODE_DPAD_LEFT -> engine.quickIdx = (engine.quickIdx + 7) % 8
                        KeyEvent.KEYCODE_DPAD_RIGHT -> engine.quickIdx = (engine.quickIdx + 1) % 8
                        KeyEvent.KEYCODE_DPAD_UP -> engine.quickIdx = (engine.quickIdx + 4) % 8
                        KeyEvent.KEYCODE_DPAD_DOWN -> engine.quickIdx = (engine.quickIdx + 4) % 8
                    }
                    if (isOk) engine.executeQuickItem(engine.quickIdx)
                    if (isBack || isMenu) engine.screen = ScreenMode.PLAYING
                    hudView.invalidate()
                    return true
                }
            }

            ScreenMode.MAP -> {
                if (event.repeatCount == 0) {
                    val list = engine.filteredMapPlaces()
                    if (!engine.mapFocusAction) {
                        when (keyCode) {
                            KeyEvent.KEYCODE_DPAD_UP -> if (list.isNotEmpty()) engine.mapSelIdx = (engine.mapSelIdx - 1 + list.size) % list.size
                            KeyEvent.KEYCODE_DPAD_DOWN -> if (list.isNotEmpty()) engine.mapSelIdx = (engine.mapSelIdx + 1) % list.size
                            KeyEvent.KEYCODE_DPAD_LEFT -> {
                                engine.mapCatIdx = (engine.mapCatIdx + engine.mapCats.size - 1) % engine.mapCats.size
                                engine.mapSelIdx = 0
                            }
                            KeyEvent.KEYCODE_DPAD_RIGHT -> {
                                engine.mapCatIdx = (engine.mapCatIdx + 1) % engine.mapCats.size
                                engine.mapSelIdx = 0
                            }
                        }
                        if (isOk && list.isNotEmpty()) {
                            engine.mapFocusAction = true
                            engine.mapActionIdx = 0
                            engine.audio.playClick()
                        }
                    } else {
                        when (keyCode) {
                            KeyEvent.KEYCODE_DPAD_UP -> engine.mapActionIdx = (engine.mapActionIdx + 2) % 3
                            KeyEvent.KEYCODE_DPAD_DOWN -> engine.mapActionIdx = (engine.mapActionIdx + 1) % 3
                            KeyEvent.KEYCODE_DPAD_LEFT -> engine.mapFocusAction = false
                        }
                        if (isOk && list.isNotEmpty()) {
                            val sel = list[engine.mapSelIdx.coerceIn(0, list.size - 1)]
                            when (engine.mapActionIdx) {
                                0 -> {
                                    engine.destId = sel.id
                                    engine.showToast("GPS: ${sel.name}", "Ikuti garis biru di mini-peta & beacon!", 3.2f)
                                    engine.screen = ScreenMode.PLAYING
                                    engine.audio.playClick()
                                    engine.save()
                                }
                                1 -> engine.teleportTo(sel.id)
                                else -> engine.screen = ScreenMode.PLAYING
                            }
                        }
                    }
                    if (isBack) {
                        if (engine.mapFocusAction) engine.mapFocusAction = false
                        else engine.screen = ScreenMode.PLAYING
                    }
                    hudView.invalidate()
                    return true
                }
            }

            ScreenMode.PAUSE -> {
                if (event.repeatCount == 0) {
                    when (keyCode) {
                        KeyEvent.KEYCODE_DPAD_UP -> {
                            engine.pauseIdx = (engine.pauseIdx + 5) % 6
                            engine.resetArmed = false
                        }
                        KeyEvent.KEYCODE_DPAD_DOWN -> {
                            engine.pauseIdx = (engine.pauseIdx + 1) % 6
                            engine.resetArmed = false
                        }
                    }
                    if (isOk) engine.executePauseItem(engine.pauseIdx)
                    if (isBack) {
                        engine.resetArmed = false
                        engine.screen = ScreenMode.PLAYING
                    }
                    hudView.invalidate()
                    return true
                }
            }
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean {
        val isOk = keyCode == KeyEvent.KEYCODE_DPAD_CENTER ||
            keyCode == KeyEvent.KEYCODE_ENTER ||
            keyCode == KeyEvent.KEYCODE_BUTTON_A
        if (engine.screen == ScreenMode.PLAYING) {
            when (keyCode) {
                KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_W,
                KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_S -> { engine.inForward = 0f; return true }
                KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_A,
                KeyEvent.KEYCODE_DPAD_RIGHT, KeyEvent.KEYCODE_D -> { engine.inTurn = 0f; return true }
            }
            if (isOk) {
                mainHandler.removeCallbacks(okLongRunnable)
                if (!okLongFired && okDownAt > 0L) {
                    engine.boardOrJump()
                }
                okDownAt = 0L
                return true
            }
        }
        return super.onKeyUp(keyCode, event)
    }

    /** Dukungan stik analog Gamepad Bluetooth jika terpasang di Mi TV Stick */
    override fun onGenericMotionEvent(event: MotionEvent): Boolean {
        if (engine.screen == ScreenMode.PLAYING &&
            (event.source and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK &&
            event.action == MotionEvent.ACTION_MOVE
        ) {
            val lx = event.getAxisValue(MotionEvent.AXIS_X)
            val ly = event.getAxisValue(MotionEvent.AXIS_Y)
            engine.inTurn = if (abs(lx) > 0.18f) -lx else 0f
            engine.inForward = if (abs(ly) > 0.18f) -ly else 0f
            return true
        }
        return super.onGenericMotionEvent(event)
    }
}
