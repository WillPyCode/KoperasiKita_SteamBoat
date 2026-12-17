# DRAFT VERIFIKASI GEMINI — KoperasiKita (Update 2, 17 Desember 2026)

> **Untuk:** meminta Gemini mengecek ulang kesesuaian implementasi dengan konsep awal,
> setelah perapihan pasca-feedback dan insiden server AWS.
> **Basis kode:** branch `main` (merge `final-web`, `8b477741`) + perubahan lokal 17 Des 2026.
> **Server live:** `https://koperasikita.rxac.my.id` (AWS Academy, automation OpenCode).

---

## 1. Kondisi Live Saat Ini (hasil pengecekan langsung)

| Cek | Hasil |
|---|---|
| `GET https://koperasikita.rxac.my.id/mahasiswa` | 200, halaman login tampil |
| `GET /api/health` | 200 `{"ok":true,"db":"ok"}` (Nginx 1.28.3 Ubuntu, AWS `3.223.53.213`) |
| Login mahasiswa `budi.sandira@student.univ.ac.id` | 200 (token didapat) |
| **`GET /api/v2/student/bootstrap`** | **500 — `Unknown column 'ps.log_dibatalkan_dihapus' in 'field list'`** |
| Katalog, event, quote | 200 (tapi portal gagal memuat data awal → tampak "kelip-kelip" / terus "Memuat portal mahasiswa") |

**Penyebab:** commit `eca684f1` ("update", 17 Des 2026) menambah fitur riwayat pesanan
yang memakai kolom `pesanan_marketplace.log_dibatalkan_dihapus`, tetapi kolom itu belum ada di
`databases/schema.sql` maupun migrasi. Database di server belum punya kolom tersebut → bootstrap 500.

**Perbaikan yang sudah dibuat di kode lokal:**
- `databases/schema.sql`: kolom `log_dibatalkan_dihapus tinyint(1) NOT NULL DEFAULT '0'` ditambahkan.
- `scripts/setup-v2.js`: fungsi `pastikanKolom()` otomatis `ALTER TABLE` kolom yang belum ada (untuk DB lama),
  plus flag `--no-seed` agar bisa migrasi tanpa impor ulang data demo.
- **Hotfix server (belum dijalankan di AWS):**
  ```sql
  ALTER TABLE pesanan_marketplace
    ADD COLUMN log_dibatalkan_dihapus tinyint(1) NOT NULL DEFAULT 0 AFTER grup_pembayaran;
  ```
  atau di server: `git pull` → `node scripts/setup-v2.js --no-seed` → restart backend.

---

## 2. Yang Sudah Dikerjakan Pasca-Feedback (Tahap 1–4)

| Area | Perubahan |
|---|---|
| Istilah "Pajak" di UI | Diganti "Iuran / Iuran Wajib Bulanan" di `StudentPortal.jsx`, `PublicTax.jsx`, `ProfileCalendar.jsx`, `DanaDarurat.jsx`. Path/endpoint/tabel tetap (`/bayar-pajak`, `pajak_bulanan`) agar API & test tidak rusak. |
| Dana Darurat 0% | Diselaraskan penuh: `LoanApplyFragment.java` tidak lagi menghitung 5% lokal (adminFee = 0, disbursed = penuh), `LoansFragment.java`, `fragment_loans.xml`, `fragment_loan_apply.xml`, teks hero `StudentPortal.jsx`, dan `README_KONSEP_TERBARU.md` (rumus `admin_fee = 0`). |
| Warna ungu sisa | `#652094` di `Login.css`, `RegisterModal.css`, `AuditLog.css`, `DataAnggota.css`, `Pengaturan.css` → hijau `#0e6f58` / `#006b53`. |
| Template Vite | `App.css`, `assets/react.svg`, `assets/vite.svg`, `assets/hero.png` dihapus (tidak direferensikan). |
| Teks dummy Android | "saldo dummy" → "saldo simulasi"; "gambar dummy" → "gambar". |
| Error backend | `src/app.js`: error SQL/500 tidak lagi membocorkan nama kolom ke browser (detail hanya di log server; pengguna dapat "Terjadi kesalahan pada server."). |
| Dokumentasi | `docs/DOKUMENTASI_FINAL_UAS.md` (arsitektur, 19 tabel + PK/FK, ERD Mermaid, 3 flowchart, ±91 endpoint, kredensial, future work); `docs/DRAFT_RANGKUMAN_IMPLEMENTASI_DES2026.md` (draft pertama); `README_KONSEP_TERBARU.md` diperbarui. |
| Unduhan Android + QR permanen | **Baru:** `GET /download` (halamanweb dengan QR + tombol unduh APK), APK di `frontend-web/public/download/koperasikita.apk` (build dengan `API_BASE_URL=https://koperasikita.rxac.my.id`), QR statis `qr-apk.png` berisi `https://koperasikita.rxac.my.id/download` (script `npm run qr:apk`), plus `scripts/build-apk-download.ps1`. |
| Android API base | `app/build.gradle`: default `https://koperasikita.rxac.my.id`; build lokal/emulator pakai `-PapiBaseUrl=http://10.0.2.2:3000`. |
| Verifikasi | Build web ✅, smoke test **67/67 lulus** ✅, `assembleDebug` ✅, `/download` + APK + QR 200 ✅. |

> **Catatan:** Semantic "QR mati/permanen" = QR statis berisi URL tetap. Selama domain dan
> server hidup, QR tidak kedaluwarsa. Yang belum permanen adalah **servernya** (AWS Academy
> terbatas masa kursus/kredit) — domain bisa dipindah ke VPS lain dengan URL yang sama.

---

## 3. Keadaan UI Admin Mobile (belum selesai)

- **Web admin** (`/admin`): lengkap 9 menu (Dashboard, Verifikasi Anggota, Master Mahasiswa,
  Pesanan & Pembayaran, Dana Darurat, Marketplace, Event Tenant, Audit Log, Pengaturan);
  CSS punya breakpoint ≤700px (sidebar mengecil jadi ikon) tetapi tabel belum dioptimalkan untuk layar HP.
- **Android native** (`AdminActivity`): ada tetapi minim — 5 tab (Beranda, Anggota, Pesanan,
  Pinjaman, Akun); hanya aksi Dana Darurat (Setujui/Cairkan) yang berfungsi; belum ada aksi
  verifikasi anggota, ubah status pesanan, marketplace, event tenant, audit log, pengaturan.
- **Opsi yang dipertimbangkan:**
  1. **Cepat (untuk UAS):** tombol "Panel Admin Lengkap" di Android membuka `/admin` di browser
     (atau WebView) + rapikan CSS admin ≤700px agar nyaman di HP. Fitur langsung lengkap.
  2. **Native (jangka menengah):** tambah tab & aksi di `AdminActivity` (verifikasi anggota
     approve/reject, status pesanan, event tenant, marketplace, audit log) dengan UI kartu Material.
- **Belum diputuskan** — menunggu arahan Gemini.

---

## 4. Sisa Pekerjaan / Progres

| # | Item | Pemilik | Status |
|---|---|---|---|
| 1 | Terapkan hotfix kolom `log_dibatalkan_dihapus` di server AWS | teman/agent server | ⬜ wajib segera |
| 2 | Push perubahan lokal ke `main` (agar server bisa pull) | pemilik repo | ⬜ |
| 3 | Deploy ulang web + APK (`npm run build`, salin APK, restart) | teman/agent server | ⬜ |
| 4 | Nginx: gzip + cache `/assets` & `/products` (opsional, performa) | teman/agent server | ⬜ opsional |
| 5 | UI admin mobile (pilih Opsi 1 atau 2 di atas) | pengembangan | ⬜ |
| 6 | `README_KONSEP_TERBARU.md` & dokumen lama lain sudah dicek? | pengembangan | ✅ (rumus 0%, 67 skenario) |
| 7 | Uji ulang di emulator/HP fisik setelah APK prod | pengembangan | ⬜ |
| 8 | Commit/push perubahan dari sesi ini | pemilik repo | ⬜ |

### Di luar cakupan / future work (sama seperti sebelumnya)
- QRIS masih simulasi; payment gateway asli (Midtrans/Xendit) belum.
- OTP produksi butuh SMTP/Fonnte + `EXPOSE_RESET_OTP=false`.
- Push notification (FCM), chat penjual–pembeli, RBAC granular per divisi, laporan PDF/SHU.
- Hosting permanen (AWS Academy ada batas waktu) → rencana pindah ke VPS/domain tetap.

---

## 5. Pertanyaan untuk Gemini

1. Apakah keputusan **dana darurat 0% tanpa potongan** dan **iuran wajib** sudah sesuai konsep awal? Ada yang perlu diubah?
2. Untuk **UI admin mobile**, pilih **Opsi 1** (buka web admin di HP + perbaiki responsif) atau **Opsi 2** (native Android admin lengkap)? Mana yang lebih sesuai target UAS/pameran?
3. Apakah mekanisme **QR unduhan APK** (`/download`, APK di server, QR statis) sudah sesuai kebutuhan distribusi aplikasi ke juri/pengguna?
4. Apakah keamanan/pesan error sudah cukup untuk demo (error SQL tidak tampil, `/api/health` tersedia)?
5. Ada konsep awal yang **hilang** setelah perubahan ini yang perlu dikembalikan?

---

## 6. Akun & Tautan Demo

- Admin: `admin@koperasikita.id` / `admin123`; `admin2@koperasikita.id` / `admin12345`
- Mahasiswa (semua `mahasiswa123`): `budi.sandira@…`, `irwan.bulolo@…`, `pari.wijaya@…`, `reza.gultom@…`, `albert.hans@…`, `juan.sanjaya@…`, `pandi.dita@…`, `alex.henouch@…`, `putri.sari@student.univ.ac.id`
- Akun uji pendaftaran: NIM `2532011` — `smoke.test@student.univ.ac.id`
- Demo QRIS publik: `https://koperasikita.rxac.my.id/bayar/demo-qris-001`
- Unduh Android: `https://koperasikita.rxac.my.id/download` (QR: `/download/qr-apk.png`)
