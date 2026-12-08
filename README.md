# KoperasiKita

Aplikasi koperasi mahasiswa berbasis web untuk marketplace, dompet digital, event kampus, dan pinjaman darurat. Terdiri dari portal mahasiswa dan panel admin yang memakai satu backend dan satu database.

## Teknologi

- **Frontend:** React 19, Vite, React Router
- **Backend:** Node.js, Express, JWT, bcrypt
- **Database:** MySQL
- **Android:** folder `DemoKoperasiKita` (aplikasi pendamping)

## Menjalankan aplikasi

Pastikan MySQL aktif, lalu dari folder utama:

```powershell
npm.cmd install
node scripts/setup-v2.js
npm.cmd run build
npm.cmd start
```

Buka:

| Halaman | Alamat |
|---|---|
| Portal mahasiswa | http://localhost:3000/mahasiswa |
| Panel admin | http://localhost:3000/admin |
| Demo QRIS publik | http://localhost:3000/bayar/demo-qris-001 |
| Health check API | http://localhost:3000/api/health |

Untuk pengembangan frontend dengan hot reload:

```powershell
npm.cmd run dev
```

Vite berjalan di `http://localhost:5173` dan meneruskan `/api` serta `/uploads` ke backend di port `3000`.

## Akun tester

### Admin

| Peran | Email | Kata sandi |
|---|---|---|
| Ketua Koperasi | `admin@koperasikita.id` | `admin123` |
| Bendahara | `admin2@koperasikita.id` | `admin12345` |

### Mahasiswa

Semua akun mahasiswa memakai kata sandi `mahasiswa123`.

| Nama | NIM | Email |
|---|---|---|
| Remansson | 2532001 | remansson@student.univ.ac.id |
| Jonny Anderson | 2532002 | jonny.anderson@student.univ.ac.id |
| Wiliam Gautama Yang | 2532003 | wiliam.gautama@student.univ.ac.id |
| Nia Benedict Villocino | 2532004 | nia.villocino@student.univ.ac.id |
| Cantika Anandita | 2532005 | cantika.anandita@student.univ.ac.id |

Akun untuk menguji pendaftaran: **2532011 / smoke.test@student.univ.ac.id** (belum terdaftar).

## Fitur utama

- Pendaftaran mahasiswa dengan NIM dan email kampus, lalu persetujuan admin.
- Katalog 40 produk dari 5 lapak, pencarian, filter, dan pengurutan.
- Keranjang, checkout multi-item per lapak, dan pengurangan stok transaksional.
- Pembayaran KoperasiPay, QRIS internal, dan transfer manual.
- Halaman QRIS publik yang dapat dibuka dari kamera ponsel.
- Riwayat pesanan, pembatalan, refund saldo, dan pengembalian stok.
- Lapak Saya untuk menambah, mengubah, dan menghapus produk.
- KoperasiPay dengan riwayat mutasi, pencarian, sembunyikan saldo, dan top up OTP.
- Event tenant dan pengajuan dana darurat.
- Profil mahasiswa dengan kalender agenda dan agenda otomatis dari transaksi.
- Panel admin untuk verifikasi anggota, pesanan, tenant, pinjaman, dan audit log.

## Struktur proyek

```text
KoperasiKita_SteamBoat/
├── databases/          schema, migration, dan seed SQL
├── docs/               panduan aplikasi (PDF)
├── frontend-web/       aplikasi React
├── scripts/            setup database, seed, smoke test, generator PDF
├── src/                backend Express dan seluruh API
├── DemoKoperasiKita/   aplikasi Android
├── server.js           entry point backend
├── vite.config.mjs     konfigurasi frontend
└── package.json        satu-satunya manifest dependency
```

## Perintah penting

| Perintah | Fungsi |
|---|---|
| `npm.cmd start` | Menjalankan backend dan menyajikan hasil build |
| `npm.cmd run dev` | Menjalankan Vite untuk pengembangan |
| `npm.cmd run build` | Build frontend ke `frontend-web/dist` |
| `npm.cmd run setup` | Membuat ulang struktur dan data awal |
| `npm.cmd run test` | Menjalankan smoke test API |
| `npm.cmd run pdf` | Membuat ulang panduan PDF |

## Catatan

- QRIS pada aplikasi ini masih simulasi internal, bukan QRIS berlisensi.
- Untuk menerima uang nyata, gunakan payment gateway resmi.
- OTP WhatsApp memerlukan token penyedia. Tanpa token, kode tampil di layar pada mode pengembangan.
- Isi `PUBLIC_APP_URL` di `.env` dengan IP LAN atau domain agar QR bisa dibuka dari ponsel.
- Salin `.env.example` menjadi `.env` sebelum menjalankan aplikasi.
- Panduan lengkap ada di `docs/KoperasiKita_Panduan_Aplikasi.pdf`.
