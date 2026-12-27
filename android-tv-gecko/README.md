# SZ Keliling Bali — Android TV (GeckoView)

Pembungkus APK Android TV berbasis **Mozilla GeckoView (`armeabi-v7a`)** agar **Mi TV Stick Generasi 1** menjalankan game web Three.js asli (Bandara Ngurah Rai penuh, GWK, 68 destinasi, tekstur PBR, peta interaktif, dan audio) tanpa tergantung WebView bawaan TV yang lama.

## Cara Build APK lewat GitHub Actions
1. Push repositori ini ke GitHub.
2. Buka tab **Actions** → pilih **Build APK Android TV (Mi TV Stick)** → klik **Run workflow**.
3. Tunggu proses selesai, lalu unduh artifact **`SZ-Keliling-Bali-Web-GeckoView-MiTV-APK`**.

## Catatan Ukuran & Performa (Mi TV Stick Gen 1)
- Ukuran APK sekitar **60–110 MB** karena membawa mesin browser GeckoView 32-bit di dalamnya.
- Karena RAM Mi TV Stick Gen 1 hanya **1 GB**, game otomatis dimulai pada kualitas grafis **Ringan** (`?tv=1`), dan dapat diubah kapan saja lewat menu **Jeda**.
- Kontrol Remote TV:
  - **D-Pad**: jalan / setir kendaraan
  - **OK / Enter**: mulai game, naik / turun kendaraan
  - **Back / Menu**: buka / tutup menu Jeda
  - **Tab** (keyboard/gamepad): buka / tutup Peta
