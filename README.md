# KoperasiKita

Aplikasi koperasi mahasiswa berbasis web dan Android untuk marketplace, dompet digital, event kampus, dan pinjaman darurat. Terdiri dari portal mahasiswa, panel admin, dan aplikasi Android yang memakai satu backend dan satu database.

## Status aplikasi

**Status: Launched / Production.**

| Layanan | Alamat |
|---|---|
| Portal mahasiswa | https://koperasikita.rxac.my.id/mahasiswa |
| Panel admin | https://koperasikita.rxac.my.id/admin |
| Halaman unduh APK | https://koperasikita.rxac.my.id/download |
| API | https://koperasikita.rxac.my.id/api/v2 |
| Health check | https://koperasikita.rxac.my.id/api/health |

Aplikasi Android terhubung langsung ke domain produksi `https://koperasikita.rxac.my.id` (tanpa localhost).

## Teknologi

- **Frontend:** React 19, Vite, React Router
- **Backend:** Node.js, Express, **Apollo Server 5 + GraphQL** (`POST /api/graphql`), JWT, bcrypt
- **GraphQL (Web):** schema domain `src/graphql/operations.js`, resolver `src/graphql/index.js` — seluruh data web lewat Apollo GraphQL
- **Kompatibilitas:** REST `/api/v2` dipertahankan untuk aplikasi Android, unggahan berkas (multipart), dan SSE realtime
- **Database:** MySQL (nama tabel dan kolom berbahasa Indonesia)
- **Android:** folder `DemoKoperasiKita` (aplikasi anggota yang memakai API yang sama)

## Menjalankan aplikasi

Pastikan MySQL aktif, lalu dari folder utama:

```powershell
npm.cmd install
node scripts/setup-v2.js
npm.cmd run build
npm.cmd start
```

Buka:

| Halaman | Alamat produksi | Alamat lokal (pengembangan) |
|---|---|---|
| Portal mahasiswa | https://koperasikita.rxac.my.id/mahasiswa | http://localhost:3000/mahasiswa |
| Panel admin | https://koperasikita.rxac.my.id/admin | http://localhost:3000/admin |
| Demo QRIS publik | https://koperasikita.rxac.my.id/bayar/demo-qris-001 | http://localhost:3000/bayar/demo-qris-001 |
| Health check API | https://koperasikita.rxac.my.id/api/health | http://localhost:3000/api/health |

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
| Budi Sandira | 2532001 | budi.sandira@student.univ.ac.id |
| Irwan Bulolo | 2532002 | irwan.bulolo@student.univ.ac.id |
| Pari Wijaya | 2532003 | pari.wijaya@student.univ.ac.id |
| Reza Gultom | 2532004 | reza.gultom@student.univ.ac.id |
| Albert Hans | 2532005 | albert.hans@student.univ.ac.id |
| Juan Sanjaya | 2532006 | juan.sanjaya@student.univ.ac.id |
| Pandi Dita | 2532007 | pandi.dita@student.univ.ac.id |
| Alex Henouch | 2532008 | alex.henouch@student.univ.ac.id |
| Putri Sari | 2532009 | putri.sari@student.univ.ac.id |
| Mahasiswa Uji | 2532011 | smoke.test@student.univ.ac.id |

Semua akun di atas sudah berstatus **TERVERIFIKASI** dan dapat langsung
dipakai. Untuk menguji alur pendaftaran baru, tambahkan satu data master
mahasiswa dari panel admin (menu Master Mahasiswa), lalu daftar dengan
NIM dan email kampus tersebut.

## Fitur utama

- Pendaftaran mahasiswa dengan validasi NIM dan email kampus, data nama/jurusan otomatis dari master mahasiswa, konfirmasi kata sandi, lalu persetujuan admin.
- Login dengan fitur "Ingat saya" yang menyimpan email dan kata sandi di perangkat.
- Lupa kata sandi: reset langsung di aplikasi tanpa OTP email.
- Katalog 40 produk dari 9 lapak, pencarian, filter, dan pengurutan.
- Keranjang, checkout multi-item per lapak, dan pengurangan stok transaksional.
- Pembayaran KoperasiPay, QRIS (URL domain publik), dan transfer manual.
- Halaman QRIS publik yang dapat dibuka dari kamera ponsel.
- Riwayat pesanan, pembatalan, refund saldo, dan pengembalian stok.
- Lapak Saya untuk menambah, mengubah, dan menghapus produk.
- KoperasiPay dengan riwayat mutasi, pencarian, sembunyikan saldo, dan top up saldo langsung.
- Event tenant dan pengajuan dana darurat.
- Profil mahasiswa dengan kalender agenda dan agenda otomatis dari transaksi.
- Panel admin untuk verifikasi anggota, persetujuan tenant, detail pesanan, pesanan, pinjaman, dan audit log.
- Aplikasi Android: beranda, KoperasiPay, top up OTP, scan QRIS, pesanan, tenant, pinjaman, profil, dan panel pengurus.

## API GraphQL (Web)

Frontend web memakai **Apollo Server** di `POST /api/graphql`. Daftar operasi ada di
`src/graphql/operations.js` (query & mutation bernama seperti `studentBootstrap`,
`studentLogin`, `studentCheckoutAll`, `adminVerifyMember`, `adminBootstrap`, dst.);
resolver di `src/graphql/index.js` memanggil handler bisnis internal yang sama sehingga
perilaku identik dengan REST untuk Android.

Contoh pemakaian (variabel `input` bertipe `JSON`):

```graphql
mutation Login($input: JSON) {
  studentLogin(input: $input)
}
# variables: { "input": { "email": "budi.sandira@student.univ.ac.id", "password": "mahasiswa123" } }
```

```graphql
query Bootstrap {
  adminBootstrap
}
```

Setiap field mengembalikan envelope `{ status, ok, data, error }`. Setelah mengubah
`src/graphql/operations.js`, jalankan `npm run gql:client` untuk menyinkronkan peta operasi
di frontend (`frontend-web/src/api/graphqlOps.js`).

## Struktur proyek

```text
KoperasiKita_SteamBoat/
├── databases/          skema dan seed SQL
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
| `npm.cmd run setup` | Menyiapkan skema (bila belum ada) dan data demo |
| `npm.cmd run secret` | Membuat `JWT_SECRET` acak untuk `.env` |
| `npm.cmd run lint` | Memeriksa kode frontend dengan oxlint |
| `npm.cmd run test` | Menjalankan smoke test API |
| `npm.cmd run test:qris` | Menguji alur QRIS (membuat lalu membersihkan pesanan uji) |
| `npm.cmd run pdf` | Membuat ulang panduan PDF |

## Aplikasi Android

Aplikasi Android memakai backend dan database yang sama dengan web
(`/api/v2`), bukan data contoh. Klien jaringan memakai **Retrofit2 + Gson**,
pemuatan gambar memakai **Glide**, dan base URL default adalah
`https://koperasikita.rxac.my.id` (bisa diganti saat build: `-PapiBaseUrl=...`). Panduan perintah lengkap ada di
`COMMAND_ANDROID.txt`.

```powershell
# build produksi (API default: https://koperasikita.rxac.my.id)
cd DemoKoperasiKita
.\gradlew.bat assembleDebug

# build untuk emulator + backend lokal di komputer
adb reverse tcp:3000 tcp:3000
.\gradlew.bat installDebug -PapiBaseUrl=http://10.0.2.2:3000
```

Untuk HP fisik yang menguji backend lokal, pakai IP LAN komputer pada
`-PapiBaseUrl=http://192.168.x.x:3000` (cleartext hanya diizinkan untuk
localhost/emulator; build produksi HTTPS tidak pernah fallback ke HTTP).

Halaman unduh aplikasi ada di `/download` dengan file
`frontend-web/public/download/koperasikita.apk` dan `qr-apk.png`
(QR berisi `https://koperasikita.rxac.my.id/download`). Setelah kode Android
berubah, perbarui halaman unduh memakai:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-apk-download.ps1
```

Panel admin di Android memakai akun admin yang sama dengan web: tab Beranda
(tenant event), Anggota (verifikasi), Pesanan (proses/konfirmasi/tolak),
Pinjaman (setujui/tolak/cairkan/tandai lunas + ringkasan dibayar/sisa/denda),
**Laporan** (laporan keuangan dengan filter periode), dan Akun. Di tab Akun
ada menu **Panel Admin Web** yang membuka dashboard web di dalam aplikasi
(WebView) dengan sesi admin tersuntik otomatis — tanpa mengetik alamat atau
login ulang — serta **Muat Ulang Data** dan **Keluar dari Akun**.

## Akses Web (Login Terpadu)

- Semua pengguna masuk lewat `/mahasiswa` dengan form login yang sama. Sistem
  mendeteksi peran akun secara otomatis: akun mahasiswa tetap di portal
  mahasiswa (`/mahasiswa`), akun pengurus diarahkan ke Dashboard admin di
  `/dashboard`. Halaman login tidak menampilkan petunjuk apa pun tentang akun
  pengurus.
- `/dashboard` hanya dapat dibuka dengan sesi admin aktif (tanpa sesi
  dialihkan ke `/mahasiswa`). URL `/admin` dan `/admin/dashboard` sudah
  dihapus dan dialihkan ke `/mahasiswa`.
- Hash tab (`#katalog`, `#pesanan`, dst.) hanya ditulis setelah login berhasil;
  saat masih di halaman login URL tetap `/mahasiswa`.

## Laporan Keuangan Admin

Web admin (menu **Laporan Keuangan**) dan Android admin (tab **Laporan**)
memakai satu sumber data yang sama:

- REST (Android): `GET /api/v2/finance/report?periode=YYYY-MM` (kosong = semua waktu)
- GraphQL (Web): `adminFinanceReport(periode: String)`

Isinya: posisi kas koperasi (snapshot `kas_koperasi`: uang jaminan, simpanan
wajib, piutang pinjaman, pendapatan admin, kas tersedia/modal koperasi, total
kas), arus iuran bulanan
(diterima, lunas, tunggakan), pinjaman dana darurat (pengajuan per status,
total dicairkan, total dilunasi, denda diterima, denda tertunggak), dan
marketplace & escrow (dana tertahan, menunggu verifikasi, pesanan selesai).
Endpoint hanya dapat diakses admin (401 tanpa token, 403 untuk mahasiswa).

Modal koperasi dihitung dari `modal awal + pendapatan admin - piutang pinjaman`
(modal awal default Rp1.000.000, env `MODAL_AWAL_KOPERASI`). Pencairan pinjaman
memotong kas tersedia dan menambah piutang; cicilan/pelunasan mengembalikannya;
persetujuan/pencairan ditolak bila kas tersedia tidak mencukupi.

Standar operasional pinjaman dana darurat (iuran 1,5%, cicilan, denda
Rp500/hari mulai H+2, dll.) ada di
`docs/DRAFT_STANDAR_PINJAMAN_DANA_DARURAT.md`.

## Catatan

- QRIS pada aplikasi ini masih simulasi internal, bukan QRIS berlisensi.
- Untuk menerima uang nyata, gunakan payment gateway resmi.
- OTP WhatsApp memerlukan token penyedia. Tanpa token, kode tampil di layar pada mode pengembangan.
- Isi `PUBLIC_APP_URL` di `.env` dengan IP LAN atau domain agar QR bisa dibuka dari ponsel.
- Salin `.env.example` menjadi `.env` sebelum menjalankan aplikasi.
- Database lama yang masih memakai nama kolom Inggris diselaraskan otomatis
  oleh `npm.cmd run setup` (tanpa menghapus data).
- Pesan kesalahan di web ditampilkan sebagai inline alert. Dialog hanya dipakai untuk konfirmasi tindakan yang tidak dapat dibatalkan.
- Panduan lengkap ada di `docs/KoperasiKita_Panduan_Aplikasi.pdf`.
