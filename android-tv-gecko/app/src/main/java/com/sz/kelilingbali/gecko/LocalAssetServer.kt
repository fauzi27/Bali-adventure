package com.sz.kelilingbali.gecko

import android.content.res.AssetManager
import java.io.BufferedReader
import java.io.ByteArrayOutputStream
import java.io.FileNotFoundException
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.nio.charset.StandardCharsets
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Server HTTP ringan khusus loopback (127.0.0.1) untuk menyajikan bundle Vite `assets/www/`
 * sehingga ES module, WebGL 2.0, Web Audio, dan localStorage berjalan persis seperti di browser.
 */
class LocalAssetServer(
    private val assets: AssetManager,
    private val rootDir: String = "www",
    preferredPort: Int = 31888,
) {
    private val serverSocket: ServerSocket = try {
        ServerSocket(preferredPort, 32, InetAddress.getByName("127.0.0.1"))
    } catch (_: Exception) {
        ServerSocket(0, 32, InetAddress.getByName("127.0.0.1"))
    }

    val port: Int get() = serverSocket.localPort
    val baseUrl: String get() = "http://127.0.0.1:$port"

    @Volatile
    private var running = true
    private val workers = Executors.newFixedThreadPool(4)
    private val acceptThread = Thread({ acceptLoop() }, "sz-local-asset-server").apply {
        isDaemon = true
    }

    fun start() {
        acceptThread.start()
    }

    fun stop() {
        running = false
        try {
            serverSocket.close()
        } catch (_: Exception) {
        }
        workers.shutdownNow()
    }

    private fun acceptLoop() {
        while (running) {
            try {
                val socket = serverSocket.accept()
                workers.execute { handle(socket) }
            } catch (_: Exception) {
                if (!running) break
            }
        }
    }

    private fun handle(socket: Socket) {
        socket.use { client ->
            try {
                client.soTimeout = 10_000
                val reader = BufferedReader(InputStreamReader(client.getInputStream(), StandardCharsets.US_ASCII))
                val requestLine = reader.readLine() ?: return
                val parts = requestLine.split(' ')
                if (parts.size < 2) return
                val method = parts[0].uppercase(Locale.US)
                if (method != "GET" && method != "HEAD") {
                    writeSimpleResponse(client, 405, "Method Not Allowed", "text/plain", ByteArray(0), method == "HEAD")
                    return
                }

                // Baca sisa header HTTP
                while (true) {
                    val line = reader.readLine() ?: break
                    if (line.isEmpty()) break
                }

                val rawTarget = parts[1].substringBefore('?').substringBefore('#')
                val decoded = try {
                    URLDecoder.decode(rawTarget, StandardCharsets.UTF_8.name())
                } catch (_: Exception) {
                    rawTarget
                }

                val cleanPath = sanitizePath(decoded)
                if (cleanPath == null) {
                    writeSimpleResponse(client, 400, "Bad Request", "text/plain", ByteArray(0), method == "HEAD")
                    return
                }

                val resolved = resolveAsset(cleanPath)
                if (resolved == null) {
                    val body = "Not Found".toByteArray(StandardCharsets.UTF_8)
                    writeSimpleResponse(client, 404, "Not Found", "text/plain; charset=utf-8", body, method == "HEAD")
                    return
                }

                val (assetPath, bytes) = resolved
                val mime = mimeTypeFor(assetPath)
                writeSimpleResponse(client, 200, "OK", mime, bytes, method == "HEAD")
            } catch (_: Exception) {
                // Abaikan koneksi yang ditutup lebih awal oleh browser
            }
        }
    }

    private fun sanitizePath(path: String): String? {
        if (path.contains('\\') || path.contains('\u0000')) return null
        val trimmed = path.trimStart('/')
        if (trimmed.isEmpty()) return "index.html"
        val segments = trimmed.split('/')
        for (seg in segments) {
            if (seg == ".." || seg == "." || seg.isEmpty()) return null
        }
        return segments.joinToString("/")
    }

    private fun resolveAsset(relativePath: String): Pair<String, ByteArray>? {
        val candidate = "$rootDir/$relativePath"
        readAsset(candidate)?.let { return candidate to it }

        // Fallback SPA hanya untuk path tanpa ekstensi file
        val lastSegment = relativePath.substringAfterLast('/')
        if (!lastSegment.contains('.')) {
            val indexPath = "$rootDir/index.html"
            readAsset(indexPath)?.let { return indexPath to it }
        }
        return null
    }

    private fun readAsset(assetPath: String): ByteArray? {
        return try {
            assets.open(assetPath).use { input ->
                val out = ByteArrayOutputStream()
                val buf = ByteArray(16 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    out.write(buf, 0, n)
                }
                out.toByteArray()
            }
        } catch (_: FileNotFoundException) {
            null
        } catch (_: Exception) {
            null
        }
    }

    private fun writeSimpleResponse(
        socket: Socket,
        statusCode: Int,
        statusText: String,
        contentType: String,
        body: ByteArray,
        headOnly: Boolean,
    ) {
        val out = socket.getOutputStream()
        val headers = buildString {
            append("HTTP/1.1 ").append(statusCode).append(' ').append(statusText).append("\r\n")
            append("Content-Type: ").append(contentType).append("\r\n")
            append("Content-Length: ").append(body.size).append("\r\n")
            append("Cache-Control: no-cache\r\n")
            append("Connection: close\r\n")
            append("\r\n")
        }
        out.write(headers.toByteArray(StandardCharsets.US_ASCII))
        if (!headOnly && body.isNotEmpty()) {
            out.write(body)
        }
        out.flush()
    }

    private fun mimeTypeFor(path: String): String {
        return when (path.substringAfterLast('.', "").lowercase(Locale.US)) {
            "html", "htm" -> "text/html; charset=utf-8"
            "js", "mjs" -> "application/javascript; charset=utf-8"
            "css" -> "text/css; charset=utf-8"
            "json" -> "application/json; charset=utf-8"
            "webmanifest" -> "application/manifest+json; charset=utf-8"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "svg" -> "image/svg+xml"
            "ico" -> "image/x-icon"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "ttf" -> "font/ttf"
            "wasm" -> "application/wasm"
            "mp3" -> "audio/mpeg"
            "ogg" -> "audio/ogg"
            "wav" -> "audio/wav"
            "txt" -> "text/plain; charset=utf-8"
            else -> "application/octet-stream"
        }
    }
}
