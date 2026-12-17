# Cara Deploy & Unduh APK KoperasiKita (Panduan Lengkap)

Dokumen ini menjelaskan:
1. Di mana file APK-nya dan cara install langsung tanpa server.
2. Cara meng-commit & mengirim perubahan terbaru ke server AWS.
3. Cara memverifikasi bahwa `/download` + QR + APK sudah aktif.
4. Troubleshooting umum.

---

## 0. Fakta penting: ini APK native, bukan web

- Aplikasi Android ada di folder `DemoKoperasiKita` (Java, `minSdk 30`, `targetSdk 37`).
- Setelah terpasang, aplikasi **tidak membuka browser**; ia memanggil REST API yang sama
  (`https://koperasikita.rxac.my.id/api/v2`).
- File APK siap pasang (sudah dibuild dengan API produksi):
  `frontend-web/public/download/koperasikita.apk` (±17,9 MB).
- QR di halaman `/download` isinya: `https://koperasikita.rxac.my.id/download`
  (gambar: `frontend-web/public/download/qr-apk.png`).

> APK ini ditandatangani dengan *debug key* — sah untuk di-install manual (sideload) dan demo.
> Untuk Google Play Store, perlu build `release` + keystore sendiri.

---

## 1. Install langsung tanpa menunggu deploy

APK bisa dipasang sekarang juga, tanpa web:

1. Salin `frontend-web/public/download/koperasikita.apk` ke HP (kabel USB, Google Drive,
   WhatsApp ke diri sendiri, atau GitHub Release).
2. Di HP: buka file APK → izinkan **"Instal dari sumber tidak dikenal"** untuk aplikasi
   File/Drive yang dipakai → **Instal**.
3. Buka aplikasi **KoperasiKita**, login dengan akun kampus (demo: `budi.sandira@student.univ.ac.id`
   / `mahasiswa123`).

> Jika HP sudah pernah memasang versi lama dengan kunci tanda tangan berbeda dan muncul
> "Aplikasi tidak terpasang", uninstall aplikasi lama dulu.

---

## 2. Kirim perubahan ke server (cara utama: lewat Git)

Perubahan terbaru di PC ini (belum di-commit):
- `frontend-web/src/pages/Download.jsx` + `Download.css` (halaman `/download`)
- `frontend-web/src/App.jsx` (route `/download`)
- `frontend-web/public/download/koperasikita.apk` + `qr-apk.png`
- `DemoKoperasiKita/app/build.gradle` (API produksi)
- `scripts/generate-apk-qr.js`, `scripts/build-apk-download.ps1`
- `scripts/setup-v2.js` (flag `--no-seed`), `src/app.js` (sembunyikan error SQL)
- `package.json` (script `qr:apk`), `docs/*`

**Langkah di PC:**

1. Buka **GitHub Desktop** → folder `KoperasiKita_SteamBoat`.
2. Pastikan branch **`main`**.
3. Pastikan `frontend-web/public/download/koperasikita.apk` dan `qr-apk.png` ikut tercentang
   (jangan diabaikan — file ini yang akan diunduh).
4. Isi ringkasan commit: `Tambah halaman unduh APK + QR + hardening error`, lalu **Commit to main**
   → **Push origin**.
5. Pastikan di GitHub folder `frontend-web/public/download/` sudah muncul.

**Langkah di server (kirim ke temanmu / agent OpenCode di server):**

```bash
# di folder project (sesuaikan, contoh: /home/ubuntu/KoperasiKita_SteamBoat)
git pull origin main
node scripts/setup-v2.js --no-seed     # opsional; memastikan kolom DB terbaru ada
npm ci                                  # jika belum; tidak ada dependency baru
npm run build                           # menyalin APK + QR ke frontend-web/dist/download
# restart backend (pilih sesuai cara server ini berjalan):
pm2 restart all
# atau: sudo systemctl restart koperasikita
# atau: sudo systemctl restart koperasikita-api
```

> `/download` dan file APK dilayani oleh Express dari `frontend-web/dist`.
> Karena itu **build ulang frontend** wajib setelah `git pull`. Restart backend diperlukan
> untuk perubahan `src/app.js` (hardening error).

**Prompt siap tempel untuk agent OpenCode di server:**

```text
Repo KoperasiKita branch main. Tarik commit terbaru (git pull origin main), lalu jalankan
`node scripts/setup-v2.js --no-seed`, `npm run build`, dan restart service backend.
Setelah itu verifikasi:
1) curl -I https://koperasikita.rxac.my.id/download/koperasikita.apk harus 200 dengan
   Content-Type application/vnd.android.package-archive dan ukuran ~17,9 MB (bukan text/html 491 byte).
2) curl -I https://koperasikita.rxac.my.id/download/qr-apk.png harus 200 image/png.
3) GET https://koperasikita.rxac.my.id/download harus memuat teks "Unduh Aplikasi KoperasiKita".
4) GET /api/health 200 db ok.
Laporkan hasil keempat pemeriksaan.
```

---

## 3. Verifikasi setelah deploy

| Cek | Hasil yang benar |
|---|---|
| `GET https://koperasikita.rxac.my.id/download` | Halaman "Unduh Aplikasi KoperasiKita" + QR + tombol unduh |
| `HEAD https://koperasikita.rxac.my.id/download/koperasikita.apk` | `200`, `application/vnd.android.package-archive`, ±17.926.936 byte |
| `GET https://koperasikita.rxac.my.id/download/qr-apk.png` | `200 image/png` |
| Scan QR pakai kamera HP | Membuka halaman `/download` → tombol unduh APK |
| `/api/health` | `{"ok":true,"db":"ok"}` |

**Tanda belum ter-deploy:** URL `.apk` mengembalikan `200 text/html` ukuran ±491 byte
(itu `index.html` SPA — fallback route, bukan file APK).

### Alternatif tanpa Git (copy langsung via SCP)

```powershell
# jalankan dari folder project di PC
scp -i C:\path\kunci.pem frontend-web\public\download\koperasikita.apk ubuntu@3.223.53.213:/path/project/frontend-web/public/download/
scp -i C:\path\kunci.pem frontend-web\public\download\qr-apk.png ubuntu@3.223.53.213:/path/project/frontend-web/public/download/
scp -i C:\path\kunci.pem frontend-web\dist\* -r ubuntu@3.223.53.213:/path/project/frontend-web/dist/
```
Tetap perlu `src/app.js` + `scripts/` terbaru bila ingin hardening error & flag `--no-seed`
(lebih mudah lewat Git).

---

## 4. Troubleshooting

| Gejala | Penyebab & solusi |
|---|---|
| Scan QR membuka halaman yang bukan "Unduh Aplikasi…" | Build lama belum ter-deploy → `git pull` + `npm run build` + restart. |
| Tombol unduh menghasilkan file HTML 491 byte | Sama seperti di atas (APK belum ada di `dist/download`). |
| "Aplikasi tidak terpasang" / "App not installed" | Uninstall versi lama; pastikan ruang cukup; izinkan instalasi sumber tidak dikenal. |
| Aplikasi terbuka tapi data gagal dimuat | Cek `https://koperasikita.rxac.my.id/api/health`; pastikan APK yang di-install adalah build terbaru (API produksi HTTPS). |
| QR mengarah ke `localhost` | Pastikan `qr-apk.png` di-generate dengan `npm run qr:apk` (default `https://koperasikita.rxac.my.id`). |

---

## 5. Mengulang build APK + QR di lain waktu

Dari root proyek (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-apk-download.ps1
# opsional build untuk emulator/lokal:
powershell -ExecutionPolicy Bypass -File scripts\build-apk-download.ps1 -ApiBaseUrl "http://10.0.2.2:3000"
```

Script ini: build `assembleDebug` → salin APK ke `frontend-web/public/download/koperasikita.apk`
→ generate `qr-apk.png` → `npm run build`.
