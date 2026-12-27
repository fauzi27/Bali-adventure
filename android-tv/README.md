# SZ Keliling Bali — Edisi Android TV (Mi TV Stick Gen 1, RAM 1 GB)

Versi ini ditulis dengan **Kotlin Native + OpenGL ES 2.0 murni (TANPA WebView)** agar tetap lancar di **Mi TV Stick generasi pertama (RAM 1 GB, GPU Mali-450)**.

Data pulau, ketinggian gunung, 4 danau vulkanik, 114 jalan raya, **Jembatan Kuning (Lembongan ↔ Ceningan)**, rute perahu, serta **68 destinasi Bali & Nusa Penida** diekspor langsung dari game web utama ke `app/src/main/assets/bali_map.json` (hanya ~120 KB).

## Cara Build APK Tanpa PC

### Opsi 1 (Paling Aman — Direkomendasikan): GitHub Actions Gratis
1. Push / upload repositori ini ke GitHub (bisa lewat browser HP atau tombol GitHub di AI Studio).
2. Buka tab **Actions** → pilih workflow **Build APK Android TV (Mi TV Stick)** → tekan **Run workflow**.
3. Tunggu ~4–7 menit (HP boleh dimatikan, tidak takut putus *runtime*).
4. Download file **`SZ-Keliling-Bali-MiTV-Stick-APK`** (`app-release.apk`) di bagian *Artifacts*.

### Opsi 2 (Cadangan): Google Colab
1. Buka [colab.research.google.com](https://colab.research.google.com) dan upload `android-tv/colab_build.ipynb`.
2. Upload folder `android-tv` sebagai `android-tv.zip` (atau gunakan `git clone` repo GitHub).
3. Jalankan sel build (~5–10 menit build pertama, ~1–3 menit jika cache Drive aktif).
4. Download `app-release.apk` (atau ambil dari `MyDrive/SZ-Keliling-Bali-MiTV.apk`).

## Kontrol Remote Mi TV Stick
- **D-Pad Atas / Bawah**: Maju / Mundur
- **D-Pad Kiri / Kanan**: Belok (kamera otomatis mengikuti di belakang!)
- **OK (tekan sebentar)**: Lompat (mode jalan) / Klakson (saat berkendara)
- **OK (tahan ~0.4 detik)**: Buka **Menu Cepat** (Ganti kendaraan: Jalan / Skuter / Mobil / Perahu / Pesawat, Peta Wisata, Sudut Kamera, Ganti Waktu, Suara)
- **Back**: Jeda / Kembali

*Juga mendukung Gamepad Bluetooth jika terpasang (Stik Kiri untuk arah, A lompat/OK, B kembali, X ganti kendaraan, L1 kamera, R1 peta).*

## Cara Pasang (Sideload) ke Mi TV Stick
1. Kirim `app-release.apk` ke Mi TV Stick memakai aplikasi **Send Files to TV**.
2. Di Mi TV Stick, aktifkan **Instal dari sumber tidak dikenal** untuk File Manager / Send Files to TV.
3. Buka dan pasang APK. Jika terasa agak berat di TV Stick 1 GB, buka menu **Jeda → Resolusi → 540p (Ultra Ringan)**.

## Perbarui Data Peta Bali (Opsional)
Jika kamu mengubah `src/bali/map.ts` di versi web, jalankan:
```bash
npx tsx android-tv/scripts/export_bali_data.mjs
```
