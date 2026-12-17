# DRAFT — Rangkuman Implementasi KoperasiKita (17 Desember 2026)

> **Tujuan dokumen:** bahan untuk membandingkan implementasi terbaru dengan konsep awal.
> **Basis kode:** branch `final-web`, commit terakhir `b14f7aff` (basis update besar `2ce943ca`),
> sumber acuan: *Catatan Update Desember 2026 (13 Des 2026)*, *Panduan Aplikasi v2.0 (7 Des 2026)*,
> `README_KONSEP_TERBARU.md`, dan kode aktual (`src/routes/koperasi-v2.js`, `frontend-web/src`, `DemoKoperasiKita`).

---

## 1. Ringkasan Eksekutif

**KoperasiKita** adalah koperasi mahasiswa digital dengan **satu backend + satu database untuk dua antarmuka**:

- **Portal web mahasiswa** (`/mahasiswa`) — React + Vite.
- **Panel admin** (`/admin`) — React di aplikasi web yang sama, login terpisah.
- **Aplikasi Android** — Java, terhubung ke REST API yang sama.

Lingkup fitur:

1. Pendaftaran anggota dengan validasi **NIM + email kampus** terhadap data induk mahasiswa; persetujuan oleh admin/Humas (`pending → verified / rejected`).
2. **Marketplace** lapak mahasiswa (produk & jasa), keranjang, checkout per lapak maupun gabungan multi-lapak, pembayaran **KoperasiPay (saldo)** atau **QRIS** (simulasi internal), escrow, dan konfirmasi penerimaan oleh pembeli.
3. **Iuran/pajak bulanan** mahasiswa yang mengunci portal (paywall) sampai lunas.
4. **KoperasiPay**: dompet digital internal (saldo, mutasi, top up via OTP).
5. **Event kampus & tenant booth** mahasiswa dengan persetujuan admin dan kuota.
6. **Dana darurat mikro** dengan rincian biaya transparan dan pengembalian dana.
7. **Panel admin**: verifikasi anggota, master mahasiswa, pesanan & pembayaran, dana darurat, marketplace, event tenant, audit log, pengaturan.
8. **Audit log** aktivitas penting.

Prinsip sinkronisasi: semua perubahan (stok, saldo, escrow, status pesanan, iuran) tercatat di database yang sama sehingga web dan Android langsung melihat kondisi yang sama.

---

## 2. Peran & Akun

### 2.1 Peran aplikasi

| Peran | Akses |
|---|---|
| **Mahasiswa/anggota** | Portal `/mahasiswa`: katalog, keranjang, pesanan, KoperasiPay, lapak, event tenant, dana darurat, profil, kalender. |
| **Kepala Koperasi** (`kepala_koperasi`) | Panel admin penuh. |
| **Admin aplikasi / Bendahara** (`admin_aplikasi`) | Panel admin penuh (verifikasi anggota, pesanan, marketplace, dll.). |

Status mahasiswa terhadap data induk: **belum terdaftar → pending → verified / rejected** (yang ditolak dapat mendaftar ulang dengan alasan penolakan ditampilkan).

### 2.2 Akun uji (seed)

| Peran | Email | Kata sandi |
|---|---|---|
| Ketua Koperasi | `admin@koperasikita.id` | `admin123` |
| Bendahara | `admin2@koperasikita.id` | `admin12345` |

Semua mahasiswa terverifikasi memakai kata sandi `mahasiswa123`:

| NIM | Email kampus | Nama |
|---|---|---|
| 2532001 | budi.sandira@student.univ.ac.id | Budi Sandira |
| 2532002 | irwan.bulolo@student.univ.ac.id | Irwan Bulolo |
| 2532003 | pari.wijaya@student.univ.ac.id | Pari Wijaya |
| 2532004 | reza.gultom@student.univ.ac.id | Reza Gultom |
| 2532005 | albert.hans@student.univ.ac.id | Albert Hans |
| 2532006 | juan.sanjaya@student.univ.ac.id | Juan Sanjaya |
| 2532007 | pandi.dita@student.univ.ac.id | Pandi Dita |
| 2532008 | alex.henouch@student.univ.ac.id | Alex Henouch |
| 2532009 | putri.sari@student.univ.ac.id | Putri Sari |

Akun untuk menguji pendaftaran (sudah ada di `mahasiswa_induk`, belum terdaftar): **NIM 2532011 — `smoke.test@student.univ.ac.id` — Mahasiswa Uji**.

---

## 3. Arsitektur Teknis

### 3.1 Backend

- Node.js 20+, **Express 5**, MySQL 8 (`mysql2`), `jsonwebtoken` (JWT), `bcryptjs`, `helmet`, `cors`, `multer` (upload, maks 5 MB), `qrcode`, `jsqr`, `pdfkit`, `nodemailer`.
- REST API di **`/api/v2`** (`src/routes/koperasi-v2.js`) + auth admin di `/api/auth` (`src/routes/auth.js`).
- `server.js` menyajikan **API + frontend hasil build (`frontend-web/dist`) + folder `/uploads`** dalam satu port (default 3000). Di produksi tinggal di belakang reverse proxy (Nginx) + HTTPS.
- Middleware mahasiswa (`requireStudent`) memblokir akses dengan **HTTP 402** bila masih ada tagihan bulanan belum lunas (kecuali endpoint tagihan/pembayaran itu sendiri).
- OTP (reset kata sandi/top up) bisa lewat email SMTP atau WhatsApp (Fonnte); mode pengembangan mengembalikan `devOtp` dan menampilkannya di layar.

### 3.2 Frontend web

- React 19, Vite 8, React Router 7, lucide-react, CSS custom (tanpa framework UI).
- Halaman (`frontend-web/src/pages`): `StudentPortal`, `Login`, `Dashboard` (admin), `DataAnggota`, `MasterMahasiswa`, `Pesanan`, `Marketplace`, `EventTenant`, `DanaDarurat`, `AuditLog`, `Pengaturan`, `PublicPayment` (`/bayar/:token`), `PublicGroupPayment` (`/bayar-grup/:grup`), `PublicTax` (`/bayar-pajak/:token`).
- Komponen: `Sidebar`, `Header`, `ProfileCalendar`, `RegisterModal`, `Confirm` (dialog konfirmasi global).
- Route web: `/` → `/mahasiswa`; `/admin` → dashboard; `/dashboard` alias lama; `*` → `/mahasiswa`.

### 3.3 Aplikasi Android

- Java, `minSdk 30`, `targetSdk 37`, `compileSdk 37`, `applicationId com.example.demokoperasikita`, versi 1.0.
- `API_BASE_URL` default: `http://10.0.2.2:3000` (emulator; bisa diarahkan ke server produksi).
- Layar/aktivitas utama:
  - `SplashActivity`, `LoginActivity`, `MainActivity` (berisi fragmen), `AdminActivity`, `NotificationActivity`.
  - **`TaxPaywallActivity`** — layar "Akses Portal Terkunci" (paywall iuran) dengan QRIS + tombol bayar dari saldo + cek status otomatis.
  - Fragmen: `HomeFragment`, `MarketplaceFragment`, `CartFragment`, `OrdersFragment`, `LapakSayaFragment`, `EventTenantFragment`, `LoansFragment`, `LoanApplyFragment`, `WalletFragment`, `TopUpFragment`, `SavingsFragment`, `TransactionHistoryFragment`, `ProfileFragment`, `KycVerificationFragment`, `AddItemFragment`.
  - Dialog: `dialog_order_qris` (QR + "Saya Sudah Bayar", dukung grup), `dialog_pilih_pembayaran` (KoperasiPay vs QRIS), `dialog_konfirmasi`, `dialog_tenant_form`, `dialog_edit_product`, `dialog_register`, `dialog_forgot_password`, `dialog_reset_password`, `dialog_verify_otp`, `dialog_settings`, `dialog_settings_information`, `dialog_terms_conditions`.
- `KoperasiDemoRepository` = lapisan pemanggil API (bukan data dummy); `SessionStore` menyimpan token.

### 3.4 Database (MySQL: `db_koperasi_kampus`)

Tabel utama (19):

| Tabel | Isi |
|---|---|
| `mahasiswa_induk` | Data induk mahasiswa (NIM, email kampus, nama, prodi, angkatan) |
| `pengguna` | Akun admin & mahasiswa (peran, NIM, status verifikasi, tanggal tagih, dll.) |
| `lapak` | Lapak penjual mahasiswa (nama, deskripsi, WhatsApp, kategori, status) |
| `produk_marketplace` | Produk/jasa (harga, stok, gambar_url, kategori, lapak, status) |
| `item_keranjang` | Keranjang belanja mahasiswa |
| `pesanan_marketplace` | Pesanan (kode, pembeli, grup pembayaran, metode bayar, status, escrow, status pengambilan) |
| `detail_pesanan_marketplace` | Rincian item per pesanan |
| `dompet` | Saldo KoperasiPay per pengguna |
| `mutasi_dompet` | Riwayat mutasi saldo (sumber transaksi, referensi) |
| `topup_dompet` | Permintaan top up (OTP) |
| `pengajuan_saldo` | Pengajuan penarikan/penyesuaian saldo |
| `pajak_bulanan` | Tagihan iuran/pajak bulanan per pengguna (periode, nominal, status, jatuh tempo, referensi) |
| `pinjaman_darurat` | Pengajuan dana darurat mikro (pokok, status, jatuh tempo, cicilan) |
| `acara_kampus` | Event kampus (nama, kategori, kuota, status) |
| `tenant_event` | Pendaftaran tenant/booth mahasiswa pada event |
| `kas_koperasi` | Kas koperasi |
| `log_aktivitas` | Audit log |
| `pengaturan_sistem` | Pengaturan aplikasi (nama koperasi, pajak bulanan, dll.) |
| `reset_kata_sandi` | OTP reset kata sandi |

Nilai enum penting (status): pendaftaran `pending/verified/rejected`; pesanan `pending_payment / waiting_verification / confirmed / completed / rejected` + status pembayaran/escrow; pinjaman `pending → approved → disbursed → repaid` (atau `rejected`); sumber mutasi `CAIR_PINJAMAN`, `CAIR_JUALAN`, `TOPUP`, dll.

### 3.5 Konfigurasi & skrip

- `.env`: `DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_DIALECT, DB_TIMEZONE`, `JWT_SECRET, JWT_EXPIRES, PORT`, `CORS_ORIGIN, PUBLIC_APP_URL`, `ENABLE_LEGACY_API`, `OTP_CHANNEL`, `SMTP_*` / `SMTP_URL`, `WHATSAPP_*`, `EXPOSE_RESET_OTP`.
- Skrip npm: `start` (node server.js), `dev` (Vite), `build`, `preview`, `lint`, `setup` (setup-v2.js), `secret`, `test` (smoke-test), `test:qris`, `pdf`.

---

## 4. Alur Kerja Utama (End-to-End)

### 4.1 Pendaftaran mahasiswa

1. Mahasiswa membuka `/mahasiswa` → tab **Daftar** (atau "Buat akun" di `/admin`).
2. Isi **NIM + email kampus** → sistem mencocokkan `mahasiswa_induk`; nama/jurusan bisa terisi otomatis (lookup).
3. Data akun dibuat dengan status **pending**.
4. Admin membuka **Verifikasi Anggota** → tab menunggu ACC → **Setujui / Tolak** (dengan alasan).
5. Mahasiswa dapat **cek status pendaftaran** tanpa login. Jika ditolak, alasan ditampilkan dan boleh **daftar ulang**.

### 4.2 Login & lupa kata sandi

- Mahasiswa: `POST /api/v2/public/student-login` → JWT; hanya akun **TERVERIFIKASI** yang boleh masuk.
- Admin: `POST /api/auth/login`.
- Lupa kata sandi: minta OTP 6 digit (berlaku 10 menit) via email/WhatsApp → konfirmasi OTP → kata sandi baru tersimpan. Di mode pengembangan OTP tampil di layar (`devOtp`).

### 4.3 Iuran/pajak bulanan & paywall

- Setiap mahasiswa memiliki tagihan bulanan (tabel `pajak_bulanan`, nominal dari pengaturan sistem).
- Selama ada tagihan **belum dibayar**, semua panggilan API mahasiswa dibalas **402** dengan info tagihan.
- Web: portal menampilkan kartu terkunci berisi QRIS + tautan **Bayar dari KoperasiPay**; menu portal dinonaktifkan sampai lunas.
- Android: `TaxPaywallActivity` — "Akses Portal Terkunci": periode, nominal, QRIS, tombol bayar saldo, cek status otomatis; setelah `paid`, portal terbuka kembali.
- Jalur pembayaran: (a) potong saldo KoperasiPay (`POST /student/pajak/:id/bayar`), (b) QRIS (`POST /student/pajak/:id/qris` → halaman publik `/bayar-pajak/:token` → konfirmasi).
- Endpoint terkait: `GET /student/pajak`, `POST /student/pajak/:id/qris`, `POST /student/pajak/:id/bayar`, `GET /public/pajak/:token`, `POST /public/pajak/:token/confirm`.

### 4.4 Katalog → keranjang → checkout

1. **Katalog** (`/mahasiswa` tab Katalog): cari, filter kategori, rentang harga, urutan; katalog memuat ulang otomatis tiap 8 detik saat tab aktif.
2. **Keranjang**: tambah produk, ubah jumlah, hapus item, badge jumlah.
3. Dua jalur checkout:
   - **Checkout per lapak** — membuat pesanan untuk satu lapak.
   - **Checkout Semua** (`POST /student/orders/checkout-all`) — membuat pesanan **per lapak** dalam **satu grup pembayaran**, dibayar dengan **satu QRIS gabungan**; total gabungan, riwayat penjual digabung; satu modal detail berisi semua item + aksi "Diterima Semua"/"Batal Semua".
4. Stok dikunci/dikurangi secara transaksional (`FOR UPDATE`) saat pesanan dibuat; dikembalikan bila pesanan dibatalkan.

### 4.5 Pembayaran: KoperasiPay vs QRIS

- **KoperasiPay**: potong saldo dompet; jika saldo kurang, pesan muncul di dalam modal.
- **QRIS (simulasi internal)**:
  - Satu pesanan: `GET /student/orders/:id/qris` → `POST /student/orders/:id/qris/pay`; halaman publik `/bayar/:token` (`GET /public/qris/:token`, `POST /public/qris/:token/confirm`).
  - Gabungan: `GET /student/orders/grup/:grup/qris` → `POST /student/orders/grup/:grup/qris/pay`; halaman publik `/bayar-grup/:grup` (`GET /public/qris-grup/:grup`, `POST /public/qris-grup/:grup/confirm`).
  - QRIS **tidak memotong saldo KoperasiPay**. Status setelah bayar: pesanan `confirmed` dengan escrow **"Dana Tertahan"**.
  - Halaman publik menampilkan rincian pesanan/lapak/item/total/lokasi/jam ambil tanpa identitas pembeli; tombol **Konfirmasi Pembayaran** → nota berhasil.
- **Toast** feedback muncul lalu memudar otomatis ±3 detik.

### 4.6 Escrow & status pesanan

- Setelah dibayar, dana **ditahan (escrow)**.
- Pembeli menekan **Diterima** (`POST /student/orders/:id/selesai` atau `POST /student/orders/grup/:grup/selesai`) → escrow dicairkan ke tiap penjual (saldo penjual bertambah tepat sebesar nilai pesanannya, tercatat di `mutasi_dompet`) → pesanan `completed`.
- Pembeli menekan **Batalkan** (`PUT /student/orders/:id/cancel`, `DELETE /student/orders/grup/:grup`, `POST /student/orders/batal-semua`) → refund, stok kembali.
- Status pesanan divalidasi (tidak boleh melompati tahap); admin juga dapat mengubah status lewat panel.

### 4.7 Lapak Saya

- Mahasiswa membuat/mengubah lapak (nama, deskripsi, WhatsApp, kategori).
- CRUD produk/jasa: tambah/edit/hapus + unggah gambar (maks 5 MB, PNG/JPG/WEBP/GIF), pratinjau gambar sebelum simpan, validasi nama/harga/stok/lapak.
- Gambar katalog diseragamkan **4:3** (`object-fit: cover`), termasuk foto portrait, tanpa melebarkan kartu.

### 4.8 Event & tenant

- Admin membuat/mengubah event (`acara_kampus`) dengan kuota dan kategori.
- Mahasiswa mendaftar booth (event tenant) — satu pendaftaran per event, kuota ditegakkan.
- Admin menyetujui/menolak; mahasiswa melihat status persetujuan.

### 4.9 Dana darurat mikro

- Mahasiswa melihat **simulasi/quote** biaya lalu mengajukan pinjaman (plafon Rp 50.000–Rp 500.000).
- Update Desember 2026: **pencairan penuh tanpa potongan awal**; **pengembalian penuh** dari saldo; tombol **"Kembalikan Dana"** di Android (dan aksi padanannya di web) memotong saldo dan melunasi pinjaman.
- Endpoint: `GET /student/emergency-loans/quote`, `POST /student/emergency-loans`, `POST /student/emergency-loans/:id/bayar`; admin: `GET /emergency-loans/quote`, `POST /emergency-loans`, `PUT /emergency-loans/:id/status`.
- Validasi transisi: `pending → approved → disbursed → repaid` (atau `rejected`); jatuh tempo default +14 hari.

### 4.10 KoperasiPay

- Saldo, mutasi (sumber transaksi & referensi), top up via OTP (`POST /student/wallet/topup/request`, `/confirm`), pengajuan saldo.
- Di web & Android: tampilan dompet, sembunyikan saldo, cari mutasi, riwayat transaksi.

### 4.11 Profil & kalender

- Ubah nama/telepon, ganti kata sandi, pengaturan notifikasi.
- Kalender agenda: agenda manual + agenda otomatis dari pesanan, pinjaman, event; ganti bulan/tahun.

### 4.12 Panel admin

Menu sidebar: **Dashboard, Verifikasi Anggota, Master Mahasiswa, Pesanan & Pembayaran, Dana Darurat, Marketplace, Event Tenant, Audit Log, Pengaturan**.

- Dashboard: statistik (anggota terverifikasi, lapak aktif, produk & jasa, menunggu verifikasi) + aktivitas terbaru.
- Verifikasi Anggota: detail anggota (NIM, email, dokumen), setujui/tolak + alasan.
- Master Mahasiswa: CRUD data induk (NIM, email kampus, nama, prodi, angkatan).
- Pesanan & Pembayaran: daftar, detail, verifikasi pembayaran, ubah status.
- Marketplace: kelola lapak & produk.
- Event Tenant: kelola event & persetujuan tenant.
- Dana Darurat: setujui/tolak/cairkan/lunasi.
- Audit Log: jejak aktivitas penting dari database.
- Pengaturan: identitas koperasi, nominal iuran, dll.

---

## 5. Perubahan Besar rilis Desember 2026 (delta terhadap versi sebelumnya)

Fokus: **menyelaraskan perilaku portal web dan aplikasi Android**.

| Area | Perubahan |
|---|---|
| Iuran bulanan | Portal **terkunci** (paywall) di web & Android sampai iuran bulan ini lunas; kartu terkunci berisi QRIS + tombol bayar KoperasiPay; menu nonaktif sampai lunas. |
| Checkout bersama | Semua lapak dibayar dengan **satu QRIS**; total gabungan; detail gabungan; riwayat penjual digabung; scan `/bayar-grup/` dikenali KoperasiPay dan melunasi grup. |
| Aksi grup | **Diterima Semua** (cairkan escrow ke tiap penjual) & **Batal Semua** (kembalikan dana). |
| Pesanan | Pembeli menekan **Diterima** untuk mencairkan escrow atau **Batalkan** untuk refund. |
| Dana darurat | Pencairan penuh tanpa potongan awal; pengembalian penuh dari saldo; label **"Kembalikan Dana"** di Android. |
| Android | Layar paywall baru, dialog QRIS (QR dari server, "Saya Sudah Bayar", dukung grup), checkout bersama ("Checkout Bersama · N pesanan"), pilihan bayar KoperasiPay/QRIS, refresh daftar pesanan tiap halaman dibuka. |
| Web | Gambar produk seragam 4:3, pratinjau tambah produk, validasi produk, toast 3 detik, layout pesanan dirapikan. |
| Perbaikan bug | (1) QRIS gabungan 500 karena `bayar.saldo` → diperbaiki; (2) approve dana darurat gagal karena enum `'PINJAMAN'` → diselaraskan ke `CAIR_PINJAMAN`; (3) gambar portrait melebarkan katalog → absolute + cover 4:3; (4) smoke test terblokir iuran → test melunasi iuran lewat QRIS publik lebih dulu. |

---

## 6. UI/UX

- **Gaya visual**: hijau Emerald/teal sebagai warna utama; permukaan putih/off-white, kartu rounded, shadow lembut; aksen ungu pada panel admin lama.
- **Palet yang dipakai di CSS** (contoh): `#006B53`, `#0B7A5E`, `#0E7A60`, `#0E6F58`, `#00876A`, latar `#EEF5F2` / `#FBFDFC`, teks `#101328` / `#1F2D3A`, muted `#7B8794`, border `#DBE7E2` / `#E3ECE8`.
- **Tipografi**: Inter (Google Fonts), heading tebal, label kecil uppercase untuk bagian.
- **Identitas**: logo **perisai + topi toga + lingkaran orang + huruf K** (baru, menggantikan perisai centang); dipakai di login admin, portal, sidebar, halaman pembayaran, splash/login Android, dan ikon aplikasi.
- **Layout**: sidebar hijau gelap dengan logo + nama; area konten kartu-kartu; navigasi tab horizontal di portal mobile; bottom nav Android.
- **Komponen UX penting**: toast otomatis 3 detik; dialog konfirmasi; modal QRIS; kartu produk dengan gambar 4:3; badge jumlah keranjang; empty/loading state; password show/hide; pencarian & filter; tombol "Muat Ulang".
- **Aksesibilitas & responsif**: sidebar kolaps di layar sempit; label form jelas; pesan error berbahasa Indonesia; konfirmasi aksi destruktif (mis. "Batal Semua Pesanan").

---

## 7. Pengujian & Status Kualitas

- **Smoke test backend: 67/67 lulus, 0 gagal** (skenario API terhadap DB nyata: registrasi/verifikasi, OTP, upload, stok/transisi pesanan, QRIS tunggal & grup, kuota tenant, dana darurat, proteksi akun, pengaturan).
- **Build frontend web**: berhasil (Vite).
- **Build Android (`assembleDebug`)**: berhasil.
- **Uji emulator**: paywall iuran + bayar saldo → tagihan `paid`, portal terbuka; QRIS grup → status "Dana Tertahan"; kartu checkout bersama 2 pesanan tampil benar.
- **Data seed**: 9 mahasiswa terverifikasi, 40 produk, 9 lapak, 1 event, 1 pinjaman contoh, 9 tagihan iuran belum bayar (kondisi setelah seed bersih).
- Demo QRIS publik siap pakai: `http://localhost:3000/bayar/demo-qris-001`.

---

## 8. Cara Menjalankan (lokal)

```powershell
npm.cmd install
node scripts/setup-v2.js
npm.cmd run build
npm.cmd start
# Portal: http://localhost:3000/mahasiswa
# Admin : http://localhost:3000/admin
```

Android:

```powershell
cd DemoKoperasiKita
adb reverse tcp:3000 tcp:3000
.\gradlew.bat :app:installDebug
# API emulator: http://10.0.2.2:3000
```

Alternatif web dev: `npm.cmd run dev` (Vite, port 5173, proxy `/api` ke 3000).

---

## 9. Batasan & Catatan Produksi

- QRIS masih **simulasi internal** (bukan QRIS berlisensi/payment gateway).
- OTP WhatsApp/email butuh penyedia (Fonnte/SMTP); tanpa itu OTP tampil di layar pada mode pengembangan.
- `PUBLIC_APP_URL` perlu diisi IP LAN/domain agar QR bisa dipindai dari ponsel.
- Sebelum produksi: HTTPS + domain, ganti `JWT_SECRET` & kredensial default, `NODE_ENV=production`, `EXPOSE_RESET_OTP=false`, rate limit login/OTP, backup harian, monitoring.
- Role admin saat ini: `kepala_koperasi` dan `admin_aplikasi`; belum ada pemisahan hak akses granular per menu.

---

## 10. Hal yang Perlu Dikonfirmasi terhadap Konsep Awal

Daftar ini untuk ditanyakan ke penyusun konsep awal (Gemini):

1. **Iuran vs "pajak"**: implementasi memakai istilah *pajak bulanan* (tabel `pajak_bulanan`) sebagai syarat pembukaan portal. Apakah konsep awal memang mengunci seluruh portal, atau hanya sebagian fitur?
2. **Dana darurat**: konsep awal (README) memotong biaya admin di muka (`disbursed = pokok − admin_fee`, 5% dibatasi Rp 1.000–15.000). Update Desember mengubahnya menjadi **pencairan penuh tanpa potongan awal**. Mana yang benar sesuai konsep?
3. **Pencairan escrow**: saat ini pembeli yang menekan "Diterima" sehingga dana mengalir ke penjual. Apakah konsep awal menghendaki admin yang memverifikasi/melepas dana?
4. **Checkout gabungan & QRIS gabungan**: apakah satu QRIS untuk banyak lapak memang bagian dari konsep awal, atau tambahan baru?
5. **Pembayaran**: QRIS masih simulasi internal, belum ada payment gateway. Apakah konsep awal mengasumsikan integrasi Midtrans/Xendit?
6. **Peran pengguna**: nama peran (`kepala_koperasi`, `admin_aplikasi`, `anggota`) dan istilah "Humas" — apakah sesuai konsep awal? Saat ini Humas tidak menjadi peran terpisah; verifikasi anggota dilakukan kedua peran admin.
7. **Dana darurat: pengembalian penuh** dari saldo (tanpa bunga/biaya) — apakah sesuai?
8. **Event tenant** & **kuota**: apakah aturan satu mahasiswa satu pendaftaran per event sudah sesuai?
9. **Ikon & identitas visual**: logo baru (topi toga + lingkaran orang + K) menggantikan perisai centang — apakah ini arah desain yang diminta?
10. **Fitur yang belum ada**: notifikasi push, chat penjual-pembeli, integrasi pembayaran nyata, pemisahan hak akses admin, ekspor laporan keuangan — apakah termasuk konsep awal yang belum diimplementasikan?
