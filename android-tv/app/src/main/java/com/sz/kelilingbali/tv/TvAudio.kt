package com.sz.kelilingbali.tv

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/** Sintesis efek suara PCM ringan tanpa file MP3 (nol overhead memori) */
class TvAudio {
    var muted: Boolean = false
    private val sampleRate = 16000

    fun playCoin() {
        if (muted) return
        toneAsync(floatArrayOf(988f, 1318f), 0.14f, 0.22f)
    }

    fun playDiscover() {
        if (muted) return
        // Nada pentatonik selendro hangat ala gamelan Bali
        toneAsync(floatArrayOf(523f, 659f, 784f, 1046f), 0.34f, 0.2f)
    }

    fun playJump() {
        if (muted) return
        toneAsync(floatArrayOf(280f, 520f), 0.1f, 0.18f)
    }

    fun playHorn() {
        if (muted) return
        toneAsync(floatArrayOf(390f, 490f), 0.2f, 0.22f)
    }

    fun playClick() {
        if (muted) return
        toneAsync(floatArrayOf(680f), 0.045f, 0.14f)
    }

    private fun toneAsync(freqs: FloatArray, durationSec: Float, volume: Float) {
        Thread {
            var track: AudioTrack? = null
            try {
                val totalSamples = (sampleRate * durationSec).toInt().coerceAtLeast(1)
                val pcm = ShortArray(totalSamples)
                val perNote = (totalSamples / freqs.size).coerceAtLeast(1)
                for (i in 0 until totalSamples) {
                    val noteIdx = (i / perNote).coerceAtMost(freqs.size - 1)
                    val localT = (i % perNote).toFloat() / sampleRate
                    val env = exp(-localT * 9f).toFloat()
                    val v = sin(2.0 * PI * freqs[noteIdx] * (i.toFloat() / sampleRate)) * env * volume
                    pcm[i] = (v.coerceIn(-1.0, 1.0) * Short.MAX_VALUE).toInt().toShort()
                }
                track = AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_GAME)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setBufferSizeInBytes(pcm.size * 2)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .build()
                track.write(pcm, 0, pcm.size)
                track.play()
                Thread.sleep((durationSec * 1000).toLong() + 60L)
            } catch (_: Throwable) {
                // Abaikan jika perangkat audio TV sedang sibuk
            } finally {
                try {
                    track?.stop()
                    track?.release()
                } catch (_: Throwable) {
                }
            }
        }.start()
    }
}
