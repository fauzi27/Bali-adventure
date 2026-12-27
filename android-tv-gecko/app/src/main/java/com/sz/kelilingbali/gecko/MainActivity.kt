package com.sz.kelilingbali.gecko

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.GeckoView

class MainActivity : Activity() {
    companion object {
        private var sharedRuntime: GeckoRuntime? = null
    }

    private lateinit var geckoView: GeckoView
    private lateinit var geckoSession: GeckoSession
    private lateinit var assetServer: LocalAssetServer

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUi()

        assetServer = LocalAssetServer(assets = assets, rootDir = "www", preferredPort = 31888)
        assetServer.start()

        val runtime = sharedRuntime ?: GeckoRuntime.create(
            applicationContext,
            GeckoRuntimeSettings.Builder()
                .javaScriptEnabled(true)
                .consoleOutput(true)
                .remoteDebuggingEnabled(false)
                .build(),
        ).also { sharedRuntime = it }

        val sessionSettings = GeckoSessionSettings.Builder()
            .usePrivateMode(false)
            .useTrackingProtection(false)
            .allowJavascript(true)
            .userAgentMode(GeckoSessionSettings.USER_AGENT_MODE_DESKTOP)
            .build()

        geckoSession = GeckoSession(sessionSettings)
        geckoSession.permissionDelegate = object : GeckoSession.PermissionDelegate {
            override fun onContentPermissionRequest(
                session: GeckoSession,
                perm: GeckoSession.PermissionDelegate.ContentPermission,
            ): GeckoResult<Int> {
                val isLocal = perm.uri?.startsWith("http://127.0.0.1") == true
                val isAutoplay = perm.permission == GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_AUDIBLE ||
                    perm.permission == GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_INAUDIBLE
                val decision = if (isLocal && isAutoplay) {
                    GeckoSession.PermissionDelegate.ContentPermission.VALUE_ALLOW
                } else {
                    GeckoSession.PermissionDelegate.ContentPermission.VALUE_DENY
                }
                return GeckoResult.fromValue(decision)
            }
        }

        geckoView = GeckoView(this).apply {
            isFocusable = true
            isFocusableInTouchMode = true
        }
        setContentView(geckoView)

        geckoSession.open(runtime)
        geckoView.setSession(geckoSession)
        geckoView.requestFocus()
        geckoSession.loadUri("${assetServer.baseUrl}/?tv=1")
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (!::geckoView.isInitialized) return super.dispatchKeyEvent(event)
        // Petakan tombol remote Android TV ke tombol keyboard game agar konsisten
        val mappedCode = when (event.keyCode) {
            KeyEvent.KEYCODE_DPAD_CENTER -> KeyEvent.KEYCODE_ENTER
            KeyEvent.KEYCODE_BACK -> KeyEvent.KEYCODE_ESCAPE
            KeyEvent.KEYCODE_MENU -> KeyEvent.KEYCODE_P
            else -> null
        }
        if (mappedCode != null) {
            val mapped = KeyEvent(
                event.downTime,
                event.eventTime,
                event.action,
                mappedCode,
                event.repeatCount,
                event.metaState,
                event.deviceId,
                event.scanCode,
                event.flags,
                event.source,
            )
            return geckoView.dispatchKeyEvent(mapped)
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onResume() {
        super.onResume()
        hideSystemUi()
        if (::geckoSession.isInitialized) {
            geckoSession.setActive(true)
        }
    }

    override fun onPause() {
        if (::geckoSession.isInitialized) {
            geckoSession.setActive(false)
        }
        super.onPause()
    }

    override fun onDestroy() {
        if (::geckoView.isInitialized) {
            geckoView.releaseSession()
        }
        if (::geckoSession.isInitialized) {
            geckoSession.close()
        }
        if (::assetServer.isInitialized) {
            assetServer.stop()
        }
        super.onDestroy()
    }

    @Suppress("DEPRECATION")
    private fun hideSystemUi() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.let { controller ->
                controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                controller.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                )
        }
    }
}
