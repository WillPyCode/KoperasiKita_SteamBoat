# DOKUMENTASI FINAL UAS — KoperasiKita

> Disusun berdasarkan **kode aktual** branch `main` (hasil merge `final-web`, basis commit `b14f7aff`).
> Sumber: `src/routes/koperasi-v2.js`, `src/routes/auth.js`, `src/app.js`, `databases/schema.sql`,
> `frontend-web/src`, `DemoKoperasiKita`, dan informasi skema database `db_koperasi_kampus`.
>
> Dokumen ini adalah **naskah final untuk UAS/pameran** — semua angka, nama tabel, endpoint, dan
> alur di bawah sudah dicocokkan dengan implementasi yang berjalan.

---

## 1. Ringkasan Sistem & Arsitektur

**KoperasiKita** adalah koperasi mahasiswa digital untuk ekosistem kampus: pendaftaran anggota
terverifikasi, marketplace lapak mahasiswa, dompet KoperasiPay, iuran wajib bulanan, event & tenant
booth, dan dana darurat mikro.

### 1.1 Satu backend, satu database, dua antarmuka

```text
                    ┌────────────────────────────┐
                    │   Browser (React 19 + Vite)│
                    │  /mahasiswa   /admin       │
                    │  /bayar/:token /bayar-grup │
                    └─────────────┬──────────────┘
                                  │ HTTP JSON
┌────────────────────────────┐    │     ┌────────────────────────────┐
│ Android (Java, minSdk 30)  │────┴────▶│  Node.js + Express 5       │
│ DemoKoperasiKita           │  REST    │  server.js (port 3000)     │
│ API_BASE_URL 10.0.2.2:3000 │  /api/v2 │  - REST /api/v2            │
└────────────────────────────┘          │  - Auth /api/auth          │
                                        │  - Static frontend dist/   │
                                        │  - /uploads (multer)       │
                                        └─────────────┬──────────────┘
                                                      │ mysql2 pool
                                        ┌─────────────▼──────────────┐
                                        │   MySQL 8                  │
                                        │   db_koperasi_kampus       │
                                        │   19 tabel                 │
                                        └────────────────────────────┘
```

- **Frontend web:** React 19, Vite 8, React Router 7, lucide-react, CSS custom (tema emerald/teal,
  font Inter).
- **Backend:** Node.js 20+, Express 5, `mysql2`, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`,
  `cors`, `multer` (maks 5 MB), `qrcode`, `jsqr`, `pdfkit`, `nodemailer`.
- **Android:** Java, `minSdk 30`, `targetSdk 37`, `applicationId com.example.demokoperasikita`,
  aplikasi anggota yang memanggil REST `/api/v2` yang sama (bukan data dummy).
- **Sajian produksi lokal:** `npm.cmd run build` lalu `npm.cmd start` → satu port `3000`
  melayani `/mahasiswa`, `/admin`, `/api/*`, `/uploads/*`.

### 1.2 Peran & akun

| Peran | Akses utama |
|---|---|
| **Mahasiswa / anggota** (`anggota`) | Portal `/mahasiswa`: katalog, keranjang, pesanan, KoperasiPay, lapak, event tenant, dana darurat, profil, kalender. API mahasiswa butuh Bearer token mahasiswa. |
| **Kepala Koperasi** (`kepala_koperasi`) | Panel `/admin` — seluruh menu admin (verifikasi anggota, master mahasiswa, pesanan & pembayaran, dana darurat, marketplace, event tenant, audit log, pengaturan). |
| **Admin aplikasi / Bendahara** (`admin_aplikasi`) | Akses panel admin yang sama dengan Ketua Koperasi pada MVP ini. |

Catatan: **Humas** pada konsep adalah fungsi operasional (memverifikasi anggota), bukan peran
terpisah — verifikasi dilakukan oleh kedua peran admin di atas.

### 1.3 Iuran wajib bulanan (paywall)

- Tagihan tersimpan di tabel `pajak_bulanan` (nama internal mempertahankan skema v2; **label UI
  memakai "Iuran Wajib Bulanan"**).
- Setiap login mahasiswa, `GET /student/bootstrap` memeriksa tunggakan. Jika ada tagihan `unpaid`,
  API membalas **HTTP 402** berisi `perluBayarPajak: true` dan data tagihan.
- Web menampilkan kartu terkunci (QRIS + tombol "Bayar dari KoperasiPay"); Android menampilkan
  `TaxPaywallActivity` ("Akses Portal Terkunci") — menu dinonaktifkan sampai iuran lunas.
- Melunasi lewat saldo: `POST /student/pajak/:id/bayar`; lewat QRIS: `POST /student/pajak/:id/qris`
  → halaman publik `/bayar-pajak/:token` → `POST /public/pajak/:token/confirm`.

---

## 2. Daftar Lengkap 19 Tabel Database

Semua tabel ber-PK `id` (int, auto increment) kecuali disebut lain.

| # | Tabel | Fungsi | PK | Foreign Key |
|---|---|---|---|---|
| 1 | `mahasiswa_induk` | Data induk mahasiswa untuk validasi pendaftaran (NIM, email kampus, nama, prodi, angkatan) | `id` | — |
| 2 | `pengguna` | Akun admin & mahasiswa: login, peran, status verifikasi, tanggal tagih bulanan, tautan `id_mahasiswa_induk` (relasi logis, tanpa constraint FK) | `id` | — (logis ke `mahasiswa_induk.id`) |
| 3 | `dompet` | Saldo KoperasiPay per pengguna: `saldo_aktif`, `saldo_tertahan`, `uang_jaminan`, `simpanan_wajib`, `tunggakan_iuran` | `id` | `id_pengguna` → `pengguna.id` |
| 4 | `mutasi_dompet` | Riwayat mutasi saldo (masuk/keluar, kantong, sumber transaksi, referensi, saldo sebelum/sesudah) | `id` | `id_dompet` → `dompet.id` |
| 5 | `lapak` | Lapak penjual mahasiswa (nama, deskripsi, WhatsApp, kategori, status) | `id` | `id_pengguna` → `pengguna.id` |
| 6 | `produk_marketplace` | Produk/jasa: harga, satuan, stok, gambar, kategori, status, lapak | `id` | `id_penjual` → `pengguna.id`; `id_lapak` → `lapak.id` |
| 7 | `item_keranjang` | Item keranjang belanja mahasiswa | `id` | `id_pengguna` → `pengguna.id`; `id_produk` → `produk_marketplace.id` |
| 8 | `pesanan_marketplace` | Pesanan: kode, pembeli, penjual, total, status, escrow, metode bayar, `grup_pembayaran`, lokasi/jam ambil | `id` | `id_pembeli` → `pengguna.id`; `id_penjual` → `pengguna.id` |
| 9 | `detail_pesanan_marketplace` | Rincian item per pesanan (nama & harga saat beli, jumlah, subtotal) | `id` | `id_pesanan` → `pesanan_marketplace.id`; `id_produk` → `produk_marketplace.id` |
| 10 | `pajak_bulanan` | Tagihan iuran wajib bulanan (periode `YYYY-MM`, nominal, status `unpaid/paid`, jatuh tempo, referensi) | `id` | `id_pengguna` → `pengguna.id` |
| 11 | `pinjaman_darurat` | Pengajuan dana darurat mikro (pokok, biaya admin, jumlah dicairkan, total pengembalian, jatuh tempo, status) | `id` | `id_pengguna` → `pengguna.id` |
| 12 | `acara_kampus` | Event kampus (judul, tanggal, lokasi, kuota, status `active/closed`) | `id` | — |
| 13 | `tenant_event` | Pendaftaran booth/tenant mahasiswa pada event (status `pending/approved/rejected`) | `id` | `id_acara` → `acara_kampus.id`; `id_pengguna` → `pengguna.id` |
| 14 | `topup_dompet` | Permintaan top up KoperasiPay (nominal, OTP hash, status `pending/confirmed/rejected`) | `id` | `id_pengguna` → `pengguna.id` |
| 15 | `pengajuan_saldo` | Pengajuan penarikan/penyesuaian saldo & resign (jenis, nominal, potongan, rekening, status, verifikator) | `id` | `id_pengguna` → `pengguna.id`; `diverifikasi_oleh` → `pengguna.id` |
| 16 | `kas_koperasi` | Ringkasan kas koperasi (total jaminan, simpanan wajib, pinjaman aktif, pendapatan admin/bunga/pinalti) | `id` | — |
| 17 | `log_aktivitas` | Audit log aktivitas penting (pelaku, aksi, tabel, data sebelum/sesudah, IP, perangkat) | `id` | `id_pelaku` → `pengguna.id` |
| 18 | `pengaturan_sistem` | Pengaturan aplikasi (nama koperasi, institusi, kontak, alamat, simpanan, `pajak_bulanan` = nominal iuran) | `id` | — |
| 19 | `reset_kata_sandi` | OTP reset kata sandi (hash OTP, percobaan, kedaluwarsa, sudah dipakai) | `id` | `id_pengguna` → `pengguna.id` |

### 2.1 Status penting (enum)

| Domain | Nilai |
|---|---|
| `pengguna.peran` | `anggota`, `admin_aplikasi`, `kepala_koperasi` |
| `pengguna.status_verifikasi` | `BELUM_VERIF`, `MENUNGGU`, `TERVERIFIKASI`, `DITOLAK`, `MENUNGGU_UPGRADE`, `DIBLOKIR` |
| `pesanan_marketplace.status` / `status_pesanan` | `DIBAYAR_TERTAHAN`, `DIPROSES`, `DIKIRIM_ATAU_DISEWA`, `SELESAI`, `SENGKETA`, `DIKEMBALIKAN`, `DIBATALKAN` / alur API: `pending_payment`, `waiting_verification`, `confirmed`, `completed`, `rejected` |
| `pajak_bulanan.status` | `unpaid`, `paid` |
| `pinjaman_darurat.status` | `pending`, `approved`, `disbursed`, `repaid`, `rejected` |
| `tenant_event.status` | `pending`, `approved`, `rejected` |
| `topup_dompet.status` | `pending`, `confirmed`, `rejected` |
| `mutasi_dompet.sumber_transaksi` | `JAMINAN_AWAL`, `TOPUP`, `TARIK_SALDO`, `BELANJA`, `CAIR_JUALAN`, `IURAN_BULANAN`, `CAIR_PINJAMAN`, `BAYAR_PINJAMAN`, `RESIGN` |

---

## 3. ERD 19 Tabel (Mermaid)

> Tempel blok ini ke draw.io (Arrange → Insert → Advanced → Mermaid) atau render di
> mermaid.live. Relasi `mahasiswa_induk → pengguna` bersifat logis (kolom `id_mahasiswa_induk`
> tanpa constraint FK di database).

```mermaid
erDiagram
    mahasiswa_induk ||--o{ pengguna : "divalidasi_menjadi"
    pengguna ||--o| dompet : "memiliki"
    pengguna ||--o{ lapak : "membuka"
    pengguna ||--o{ produk_marketplace : "menjual"
    lapak ||--o{ produk_marketplace : "berisi"
    pengguna ||--o{ item_keranjang : "mengisi"
    produk_marketplace ||--o{ item_keranjang : "masuk"
    pengguna ||--o{ pesanan_marketplace : "membeli"
    pengguna ||--o{ pesanan_marketplace : "menjual"
    pesanan_marketplace ||--o{ detail_pesanan_marketplace : "berisi"
    produk_marketplace ||--o{ detail_pesanan_marketplace : "tercatat"
    dompet ||--o{ mutasi_dompet : "mencatat"
    pengguna ||--o{ pajak_bulanan : "ditagih"
    pengguna ||--o{ pinjaman_darurat : "mengajukan"
    pengguna ||--o{ topup_dompet : "mengajukan"
    pengguna ||--o{ pengajuan_saldo : "mengajukan"
    pengguna ||--o{ pengajuan_saldo : "memverifikasi"
    pengguna ||--o{ log_aktivitas : "pelaku"
    pengguna ||--o{ reset_kata_sandi : "mereset"
    pengguna ||--o{ tenant_event : "mendaftar"
    acara_kampus ||--o{ tenant_event : "menampung"

    mahasiswa_induk {
        int id PK
        varchar nim
        varchar email_kampus
        varchar nama_lengkap
        varchar program_studi
        int angkatan
    }
    pengguna {
        int id PK
        varchar nama_lengkap
        varchar email
        varchar kata_sandi
        enum peran
        enum status_verifikasi
        int id_mahasiswa_induk FK
    }
    dompet {
        int id PK
        int id_pengguna FK
        decimal saldo_aktif
        decimal saldo_tertahan
        decimal simpanan_wajib
        decimal tunggakan_iuran
    }
    mutasi_dompet {
        int id PK
        int id_dompet FK
        enum arah_dana
        decimal nominal
        enum sumber_transaksi
        int id_referensi
    }
    lapak {
        int id PK
        int id_pengguna FK
        varchar nama_lapak
        varchar kategori
        enum status
    }
    produk_marketplace {
        int id PK
        int id_penjual FK
        int id_lapak FK
        varchar nama_produk
        decimal harga
        int stok
        enum status
    }
    item_keranjang {
        int id PK
        int id_pengguna FK
        int id_produk FK
        int jumlah
    }
    pesanan_marketplace {
        int id PK
        varchar kode_pesanan
        int id_pembeli FK
        int id_penjual FK
        decimal total_bayar
        varchar status_pesanan
        varchar grup_pembayaran
        varchar metode_pembayaran
    }
    detail_pesanan_marketplace {
        int id PK
        int id_pesanan FK
        int id_produk FK
        int jumlah
        decimal subtotal
    }
    pajak_bulanan {
        int id PK
        int id_pengguna FK
        char periode
        decimal nominal
        enum status
        date jatuh_tempo
    }
    pinjaman_darurat {
        int id PK
        int id_pengguna FK
        decimal pokok_pinjaman
        decimal biaya_admin
        decimal jumlah_dicairkan
        decimal total_pengembalian
        enum status
    }
    acara_kampus {
        int id PK
        varchar judul
        date tanggal_acara
        int kuota
        enum status
    }
    tenant_event {
        int id PK
        int id_acara FK
        int id_pengguna FK
        varchar nama_booth
        enum status
    }
    topup_dompet {
        int id PK
        int id_pengguna FK
        decimal nominal
        enum status
    }
    pengajuan_saldo {
        int id PK
        int id_pengguna FK
        int diverifikasi_oleh FK
        decimal nominal_pengajuan
        enum status
    }
    kas_koperasi {
        int id PK
        decimal total_pinjaman_aktif
        decimal pendapatan_admin
    }
    log_aktivitas {
        int id PK
        int id_pelaku FK
        varchar jenis_aksi
        varchar nama_tabel
        timestamp dibuat_pada
    }
    pengaturan_sistem {
        int id PK
        varchar nama_koperasi
        decimal pajak_bulanan
    }
    reset_kata_sandi {
        int id PK
        int id_pengguna FK
        varchar email
        datetime kedaluwarsa_pada
    }
```

---

## 4. Flowchart Alur Utama (Mermaid)

### 4.1 Pendaftaran & Paywall Iuran Wajib (HTTP 402)

```mermaid
flowchart TD
    A[Mahasiswa buka /mahasiswa] --> B{Sudah punya akun?}
    B -- Belum --> C[Isi NIM + email kampus]
    C --> D{Terdapat di mahasiswa_induk?}
    D -- Tidak --> E[Pendaftaran ditolak] --> C
    D -- Ya --> F[Akun dibuat: status MENUNGGU]
    F --> G[Admin buka menu Verifikasi Anggota]
    G --> H{Keputusan admin}
    H -- Tolak --> I[Status DITOLAK + alasan] --> C
    H -- Setujui --> J[Status TERVERIFIKASI]
    J --> K[Mahasiswa login]
    E2[Sudah punya akun] --> K
    B -- Sudah --> E2
    K --> L[POST /api/v2/public/student-login]
    L --> M[GET /api/v2/student/bootstrap + Bearer token]
    M --> N{Ada tagihan pajak_bulanan unpaid?}
    N -- Ya --> O[HTTP 402 + data tagihan]
    O --> P[Tampil paywall: web / Android TaxPaywallActivity]
    P --> Q{Pilih metode bayar}
    Q -- Saldo KoperasiPay --> R[POST /student/pajak/:id/bayar]
    Q -- QRIS --> S[POST /student/pajak/:id/qris]
    S --> T[Buka /bayar-pajak/:token]
    T --> U[POST /public/pajak/:token/confirm]
    R --> V[Tagihan menjadi paid]
    U --> V
    V --> W[Portal terbuka, semua menu aktif]
    N -- Tidak --> W
```

### 4.2 Checkout Gabungan + QRIS + Escrow → Cair ke Penjual

```mermaid
flowchart TD
    A[Katalog produk] --> B[Tambah produk ke keranjang]
    B --> C[Pilih Checkout Semua]
    C --> D[POST /student/orders/checkout-all]
    D --> E[Transaksi SQL: lock stok FOR UPDATE, stok dikurangi]
    E --> F[Pesanan per lapak dengan grup_pembayaran yang sama]
    F --> G[GET /student/orders/grup/:grup/qris]
    G --> H[Scan QRIS / buka /bayar-grup/:grup]
    H --> I[Konfirmasi: POST /public/qris-grup/:grup/confirm]
    I --> J[Pesanan confirmed, escrow Dana Tertahan]
    J --> K[Saldo KoperasiPay pembeli TIDAK dipotong]
    K --> L{Aksi pembeli}
    L -- Diterima Semua --> M[POST /student/orders/grup/:grup/selesai]
    M --> N[Escrow tiap penjual dicairkan]
    N --> O[mutasi_dompet CAIR_JUALAN + saldo penjual bertambah]
    O --> P[Pesanan completed]
    L -- Batal Semua --> Q[POST /student/orders/batal-semua / DELETE /student/orders/grup/:grup]
    Q --> R[Refund dana + stok dikembalikan]
    L -- Biarkan --> S[Status tetap Dana Tertahan]
```

### 4.3 Dana Darurat Mikro (0% tanpa potongan)

```mermaid
flowchart TD
    A[Mahasiswa buka menu Dana Darurat] --> B[GET /student/emergency-loans/quote?principal=...]
    B --> C[Quote: adminFee 0, disbursed = pokok, repayment = pokok]
    C --> D[POST /student/emergency-loans]
    D --> E[Status pending]
    E --> F{Admin di panel Dana Darurat}
    F -- Tolak --> G[Status rejected]
    F -- Setujui --> H[Status approved]
    H --> I[Admin cairkan pinjaman]
    I --> J[Status disbursed: dana diterima penuh]
    J --> K[Mahasiswa tekan Kembalikan Dana]
    K --> L[POST /student/emergency-loans/:id/bayar]
    L --> M[Saldo KoperasiPay dipotong, mutasi BAYAR_PINJAMAN]
    M --> N[Status repaid]
```

> Aturan biaya aktual: `principal = Rp50.000–Rp500.000`, `admin_fee = 0`,
> `disbursed = principal`, `repayment = principal` — sesuai kode backend dan smoke test
> ("Tanpa potongan di muka", "Pengembalian = pokok").

---

## 5. Daftar Endpoint REST

Prefix: `/api/v2` untuk endpoint mahasiswa/publik, `/api/auth` untuk autentikasi admin.
Autentikasi memakai header `Authorization: Bearer <token JWT>`.

### 5.1 Publik (tanpa token)

| Method | Path (`/api/v2`) | Fungsi | Status penting |
|---|---|---|---|
| GET | `/public/student-lookup` | Cek data induk mahasiswa by NIM + email kampus | 200, 400, 404 |
| GET | `/public/registration-status` | Cek status pendaftaran | 200, 400 |
| POST | `/public/registration-status` | Cek status pendaftaran (body) | 200, 400 |
| POST | `/public/register-student` | Daftar mahasiswa baru (validasi NIM + email kampus) | 201, 400, 409 |
| POST | `/public/student-login` | Login mahasiswa → token | 200, 400, 401, 403 |
| POST | `/public/password-reset/request` | Minta OTP reset kata sandi (email/WhatsApp) | 200, 400, 429 |
| POST | `/public/password-reset/confirm` | Konfirmasi OTP + kata sandi baru | 200, 400, 401 |
| GET | `/public/pajak/:token` | Lihat tagihan iuran via token QRIS | 200, 404 |
| POST | `/public/pajak/:token/confirm` | Konfirmasi pembayaran iuran via QRIS | 200, 400, 404 |
| GET | `/public/qris/:token` | Lihat tagihan pesanan via token QRIS | 200, 404 |
| POST | `/public/qris/:token/confirm` | Konfirmasi pembayaran pesanan via QRIS | 200, 400, 404 |
| GET | `/public/qris-grup/:grup` | Lihat tagihan gabungan (banyak lapak) | 200, 404 |
| POST | `/public/qris-grup/:grup/confirm` | Konfirmasi pembayaran gabungan | 200, 400, 404 |

### 5.2 Auth admin (`/api/auth`)

| Method | Path | Fungsi | Status penting |
|---|---|---|---|
| POST | `/login` | Login admin (kepala_koperasi / admin_aplikasi) | 200, 401 |
| POST | `/register` | Registrasi akun admin (sesuai aturan yang berlaku) | 201, 400, 409 |
| PUT | `/password` | Ubah kata sandi admin | 200, 400, 401 |

### 5.3 Mahasiswa — Bearer token mahasiswa

> Semua endpoint di bawah melewati middleware `requireStudent`:
> **401** token tidak valid/kadaluarsa, **402** masih ada tagihan iuran belum lunas
> (kecuali endpoint tagihan/pembayaran itu sendiri).

| Method | Path (`/api/v2`) | Fungsi |
|---|---|---|
| GET | `/student/bootstrap` | Data awal portal (profil, dompet, ringkasan, event, dsb.); memicu 402 bila menunggak |
| GET | `/student/pool` | Info kas/pool koperasi |
| GET | `/student/products` | Katalog produk aktif (search, kategori, harga) |
| PUT | `/student/profile` | Ubah profil mahasiswa |
| PUT | `/student/password` | Ganti kata sandi |
| GET | `/student/lapak` | Ambil lapak milik mahasiswa |
| POST | `/student/lapak` | Buat lapak |
| PUT | `/student/lapak/:id` | Ubah lapak |
| POST | `/student/products` | Tambah produk/jasa |
| PUT | `/student/products/:id` | Ubah produk/jasa |
| DELETE | `/student/products/:id` | Hapus produk/jasa |
| GET | `/student/cart` | Lihat keranjang |
| POST | `/student/cart` | Tambah item keranjang |
| PUT | `/student/cart/:id` | Ubah jumlah item |
| DELETE | `/student/cart/:id` | Hapus item |
| DELETE | `/student/cart` | Kosongkan keranjang |
| POST | `/student/orders/checkout` | Checkout pesanan (per lapak) |
| POST | `/student/orders/checkout-all` | Checkout semua lapak → satu grup pembayaran |
| POST | `/student/orders` | Buat pesanan langsung |
| GET | `/student/orders/:id` | Detail pesanan |
| GET | `/student/orders/:id/qris` | Ambil QRIS pesanan tunggal |
| POST | `/student/orders/:id/qris/pay` | Bayar QRIS pesanan tunggal |
| PUT | `/student/orders/:id/cancel` | Batalkan pesanan (refund) |
| DELETE | `/student/orders/:id` | Hapus pesanan |
| POST | `/student/orders/:id/selesai` | Pembeli menekan "Diterima" → cairkan escrow |
| PUT | `/student/orders/:id/proof` | Unggah bukti pembayaran |
| GET | `/student/orders/grup/:grup/qris` | Ambil QRIS gabungan |
| POST | `/student/orders/grup/:grup/qris/pay` | Bayar QRIS gabungan |
| POST | `/student/orders/grup/:grup/selesai` | "Diterima Semua" → cairkan escrow tiap penjual |
| POST | `/student/orders/grup/:grup/batal` | "Batal Semua" (refund) |
| DELETE | `/student/orders/grup/:grup` | Hapus/batalkan grup |
| POST | `/student/orders/batal-semua` | Batalkan semua pesanan dalam grup |
| DELETE | `/student/orders/riwayat/dibatalkan` | Bersihkan riwayat pesanan dibatalkan |
| GET | `/student/pajak` | Lihat tagihan iuran wajib bulanan |
| POST | `/student/pajak/:id/qris` | Minta QRIS pembayaran iuran |
| POST | `/student/pajak/:id/bayar` | Bayar iuran dari saldo KoperasiPay |
| GET | `/student/events` | Daftar event kampus |
| POST | `/student/event-tenants` | Daftar tenant/booth pada event |
| GET | `/student/emergency-loans/quote` | Simulasi/quote dana darurat |
| POST | `/student/emergency-loans` | Ajukan dana darurat |
| POST | `/student/emergency-loans/:id/bayar` | "Kembalikan Dana" → lunasi pinjaman dari saldo |
| POST | `/student/wallet/topup/request` | Minta OTP top up |
| POST | `/student/wallet/topup/confirm` | Konfirmasi top up dengan OTP |
| POST | `/uploads` | Unggah berkas (multipart field `file`, PNG/JPG/WEBP/GIF, maks 5 MB) |

### 5.4 Admin — Bearer token admin

| Method | Path (`/api/v2`) | Fungsi |
|---|---|---|
| GET | `/bootstrap` | Data awal panel admin (dashboard, daftar anggota, pesanan, dll.) |
| PUT | `/members/:id/verify` | Setujui/tolak anggota (`action: approve\|reject`, `reason`) |
| DELETE | `/members/:id` | Hapus anggota |
| POST | `/master-students` | Tambah data induk mahasiswa |
| PUT | `/master-students/:id` | Ubah data induk |
| DELETE | `/master-students/:id` | Hapus data induk |
| POST | `/lapaks` | Tambah lapak |
| PUT | `/lapaks/:id` | Ubah lapak |
| DELETE | `/lapaks/:id` | Hapus lapak |
| POST | `/products` | Tambah produk |
| PUT | `/products/:id` | Ubah produk |
| DELETE | `/products/:id` | Hapus produk |
| POST | `/orders` | Buat pesanan (admin) |
| PUT | `/orders/:id/status` | Ubah status pesanan (validasi transisi) |
| PUT | `/orders/:id` | Ubah data pesanan |
| DELETE | `/orders/:id` | Hapus pesanan |
| POST | `/events` | Tambah event |
| PUT | `/events/:id` | Ubah event |
| DELETE | `/events/:id` | Hapus event |
| POST | `/event-tenants` | Tambah tenant event |
| PUT | `/event-tenants/:id/status` | Setujui/tolak tenant |
| DELETE | `/event-tenants/:id` | Hapus tenant |
| GET | `/emergency-loans/quote` | Simulasi pinjaman (admin) |
| POST | `/emergency-loans` | Catat pengajuan pinjaman |
| PUT | `/emergency-loans/:id/status` | Ubah status pinjaman (approve/cairkan/tolak) |
| DELETE | `/emergency-loans/:id` | Hapus pengajuan |
| GET | `/profile` | Profil admin |
| PUT | `/profile` | Ubah profil admin |
| PUT | `/system` | Simpan pengaturan sistem (nama koperasi, nominal iuran, dll.) |
| POST | `/logs` | Catat aktivitas ke audit log |
| POST | `/admins` | Tambah akun admin |
| PUT | `/admins/:id` | Ubah akun admin |
| DELETE | `/admins/:id` | Hapus akun admin |

### 5.5 Kode status HTTP yang dipakai

| Kode | Arti |
|---|---|
| 200 / 201 | Sukses / berhasil dibuat |
| 400 | Validasi input gagal (mis. nominal di luar rentang, field wajib kosong) |
| 401 | Token tidak ada/tidak valid/kadaluarsa |
| **402** | **Iuran wajib bulanan belum lunas** (`perluBayarPajak: true` + `tagihan`) |
| 403 | Akses ditolak (peran tidak sesuai / status belum terverifikasi) |
| 404 | Data/token tidak ditemukan |
| 409 | Data duplikat (mis. email/NIM sudah terdaftar) |
| 413/400 | Berkas unggahan melebihi 5 MB (`LIMIT_FILE_SIZE`) |
| 500 | Kesalahan server |

---

## 6. Kredensial Demo & Data Awal

### 6.1 Akun admin

| Peran | Email | Kata sandi |
|---|---|---|
| Ketua Koperasi | `admin@koperasikita.id` | `admin123` |
| Bendahara / admin aplikasi | `admin2@koperasikita.id` | `admin12345` |

### 6.2 Akun mahasiswa (semua kata sandi `mahasiswa123`)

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

Akun uji pendaftaran (sudah ada di `mahasiswa_induk`, belum terdaftar):
**NIM `2532011` — `smoke.test@student.univ.ac.id` — Mahasiswa Uji**.

### 6.3 Data awal & tautan demo

- Seed: 9 mahasiswa terverifikasi, 9 lapak, 40 produk, 1 event kampus, 1 pinjaman contoh.
- Tagihan iuran bulanan awal dibuat belum lunas → akun mahasiswa akan melihat paywall lebih dulu
  (skenario demo: tunjukkan paywall → bayar → portal terbuka).
- Demo QRIS publik: `http://localhost:3000/bayar/demo-qris-001`.
- Halaman: portal `http://localhost:3000/mahasiswa`, admin `http://localhost:3000/admin`,
  health check `http://localhost:3000/api/health`.

### 6.4 Menjalankan

```powershell
npm.cmd install
node scripts/setup-v2.js
npm.cmd run build
npm.cmd start
```

Android:

```powershell
cd DemoKoperasiKita
adb reverse tcp:3000 tcp:3000
.\gradlew.bat :app:installDebug
```

- Emulator → `API_BASE_URL = http://10.0.2.2:3000` (tanpa `adb reverse`; `adb reverse` dipakai
  untuk HP fisik via USB dengan `localhost:3000`).
- Untuk QRIS yang dipindai HP juri: isi `PUBLIC_APP_URL` di `.env` dengan IP LAN laptop
  (satu Wi-Fi/hotspot) dan izinkan port 3000 di Windows Firewall.

---

## 7. Batasan & Rencana Pengembangan (Future Work)

| Area | Kondisi saat ini | Rencana |
|---|---|---|
| Pembayaran QRIS | Simulasi internal (halaman publik bertoken `/bayar/:token`, `/bayar-grup/:grup`, `/bayar-pajak/:token`) | Integrasi payment gateway berlisensi (Midtrans/Xendit/DOKU) + webhook |
| OTP email/WA | Mode dev menampilkan `devOtp`; butuh SMTP / Fonnte di produksi | Aktifkan SMTP/Fonnte + rate limit login/OTP |
| Notifikasi | In-app (toast, halaman notifikasi Android) | Push notification (FCM) |
| Chat penjual–pembeli | Belum ada | Fitur chat internal |
| RBAC | `kepala_koperasi` dan `admin_aplikasi` berbagi akses penuh; Humas = fungsi operasional | Pemisahan hak akses granular per divisi (Humas, Bendahara, Ketua) |
| Laporan keuangan | Mutasi & audit log tersedia; cetak PDF dukungan (pdfkit) | Ekspor laporan keuangan/SHU PDF/Excel |
| Produksi | HTTP lokal, `.env` dev | HTTPS + domain, `NODE_ENV=production`, `EXPOSE_RESET_OTP=false`, backup harian, monitoring |

---

## 8. Cara Verifikasi (bukti pengujian)

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Smoke test API | `npm.cmd test` | **67 lulus, 0 gagal** |
| Build frontend web | `npm.cmd run build` | Berhasil (Vite) |
| Build Android | `.\gradlew.bat :app:assembleDebug` (di `DemoKoperasiKita`) | Berhasil |
| Health check | `GET http://localhost:3000/api/health` | `{"ok":true,"db":"ok"}` |
