# KoperasiKita — Konsep Koperasi Mahasiswa Terbaru

Implementasi konsep terbaru di atas aplikasi admin yang sudah ada:

- Pendaftaran mahasiswa dengan **NIM + email kampus**, lalu persetujuan Humas (admin).
- **Humas** menyetujui/menolak pendaftaran (`pending → verified / rejected`).
- **Marketplace** lapak mahasiswa, produk/jasa, pesanan, pembayaran transfer/QRIS, unggah bukti.
- **Event tenant**: event koperasi + pendaftaran booth mahasiswa dengan persetujuan admin.
- **Dana darurat mikro** dengan iuran perbulan 5% dari pokok pinjaman dan divalidasi backend.
- REST JSON API di `/api/v2` (dipakai bersama oleh web dan aplikasi Android).

## 1. Prasyarat

- Node.js 20+
- MySQL / XAMPP MySQL berjalan di `localhost:3306`

Jika memakai XAMPP di Windows, jalankan MySQL:

```powershell
Start-Process "C:\xampp\mysql\bin\mysqld.exe" -ArgumentList "--defaults-file=C:\xampp\mysql\bin\my.ini","--standalone" -WindowStyle Hidden
```

## 2. Install dependency

```powershell
cd C:\Users\Remansson\Desktop\KoperasiKita_SteamBoat
npm.cmd install
```

## 3. Siapkan database + seed

Jalankan sekali (aman diulang; akan membuat database bila belum ada):

```powershell
node scripts/setup-v2.js
```

Perintah ini membuat database dari `schema.sql` bila belum ada, menyelaraskan nama kolom ke bahasa Indonesia,
terbaru, lalu mengisi data awal: master mahasiswa, anggota verified/pending,
lapak, produk, event, tenant, pesanan, dan pengajuan dana darurat.

Jika ingin mulai bersih dari nol:

```powershell
node -e "require('dotenv').config();const mysql=require('mysql2/promise');(async()=>{const c=await mysql.createConnection({host:process.env.DB_HOST,user:process.env.DB_USER,password:process.env.DB_PASSWORD});await c.query('DROP DATABASE IF EXISTS `db_koperasi_kampus`');await c.end()})()"
node scripts/setup-v2.js
```

### Seed SQL untuk teman / komputer lain

Data awal lengkap juga tersedia di:

```text
databases/seed-v2.sql
```

Isinya: admin, 9 akun penjual, 40 produk, 9 lapak, wallet
KoperasiPay, event, tenant, pesanan, dan dana darurat contoh. File ini memakai
`INSERT IGNORE`, jadi aman diimpor setelah `schema.sql`.

Urutan import yang disarankan:

```powershell
node scripts/setup-v2.js
# atau bila ingin memakai seed SQL setelah database dasar dibuat:
mysql -u root db_koperasi_kampus < databases/seed-v2.sql
```

Semua akun penjual memakai kata sandi `mahasiswa123`.

## 4. Build frontend lalu jalankan satu URL

```powershell
npm.cmd run build
npm.cmd start
```

Buka: **http://localhost:3000** → otomatis ke **http://localhost:3000/mahasiswa**
(portal mahasiswa).

Login admin: **http://localhost:3000/admin**

## 5. Akun contoh

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Ketua Koperasi | `admin@koperasikita.id` | `admin123` |
| Bendahara | `admin2@koperasikita.id` | `admin12345` |

Mahasiswa terverifikasi yang bisa langsung masuk portal `/mahasiswa` (kata sandi `mahasiswa123`):

| NIM | Email kampus | Nama |
| --- | --- | --- |
| `2532001` | `budi.sandira@student.univ.ac.id` | Budi Sandira |
| `2532002` | `irwan.bulolo@student.univ.ac.id` | Irwan Bulolo |
| `2532003` | `pari.wijaya@student.univ.ac.id` | Pari Wijaya |
| `2532004` | `reza.gultom@student.univ.ac.id` | Reza Gultom |
| `2532005` | `albert.hans@student.univ.ac.id` | Albert Hans |

Mahasiswa contoh untuk menguji pendaftaran publik (belum terdaftar, silakan daftar):

| NIM | Email kampus | Nama |
| --- | --- | --- |
| `2532011` | `smoke.test@student.univ.ac.id` | Mahasiswa Uji |

Demo QRIS publik yang bisa langsung dibuka:

```text
http://localhost:3000/bayar/demo-qris-001
```

## 6. Portal mahasiswa (`/mahasiswa`)

Portal ini nyata dan terhubung ke API yang sama:

1. **Masuk** dengan email kampus + kata sandi (hanya akun yang sudah di-ACC Humas).
2. **Daftar** dengan NIM + email kampus; sistem mencocokkan `master_students`,
   lalu akun berstatus `pending` sampai Humas menyetujui.
3. **Cek status pendaftaran** tanpa login; akun yang ditolak melihat alasannya dan
   boleh **daftar ulang** dengan data yang diperbaiki.
4. **Katalog**: cari/filter produk, checkout, unggah bukti transfer.
5. **Pesanan**: lihat status dan unggah/ulangi bukti pembayaran.
6. **Lapak Saya**: buka/ubah lapak, tambah/edit/hapus produk + gambar.
7. **Event Tenant**: daftar booth pada event aktif, lihat status persetujuan.
8. **Dana Darurat**: estimasi biaya real-time, ajukan, lihat riwayat.
9. **Profil**: ubah nama/telepon, ganti kata sandi, lihat notifikasi.

## 7. API utama (`/api/v2`)

Publik:

- `GET /public/student-lookup?nim=...&campus_email=...`
- `GET|POST /public/registration-status?nim=...&campus_email=...`
- `POST /public/register-student` (akun `DITOLAK` boleh daftar ulang)
- `POST /public/student-login`
- `POST /public/password-reset/request` → OTP 6 digit, berlaku 10 menit.
  Terima `{ email }` atau `{ telepon }` (format `08...`, `62...`, `+62...`,
  spasi/strip diperbolehkan).
- `POST /public/password-reset/confirm` → terima `email` atau `telepon` + OTP.

Pada lingkungan pengembangan, OTP dikembalikan sebagai `devOtp` dan dicetak di log server agar
alur lupa kata sandi dapat diuji tanpa penyedia email. Di produksi, OTP tidak
dikembalikan kecuali `EXPOSE_RESET_OTP=true`.

### Mengaktifkan pengiriman OTP eksternal

Pengiriman OTP sudah terpasang di `src/utils/otp-delivery.js`. Pilih kanal dengan
`OTP_CHANNEL`:

```text
OTP_CHANNEL=email      # hanya email
OTP_CHANNEL=whatsapp   # hanya WhatsApp
OTP_CHANNEL=auto       # coba email, lalu WhatsApp bila email gagal/tidak disetel
```

#### A. Email via SMTP

Bisa memakai SMTP kampus, Gmail, Brevo, Mailgun, Amazon SES, dan penyedia lain
yang menyediakan SMTP. Contoh Gmail:

1. Aktifkan verifikasi 2 langkah pada akun Google.
2. Buka **App Passwords**, buat kata sandi aplikasi 16 digit.
3. Isi `.env`:

```env
OTP_CHANNEL=email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=alamat@gmail.com
SMTP_PASS=app-password-16-digit-tanpa-spasi
MAIL_FROM=KoperasiKita <alamat@gmail.com>
```

4. Restart backend (`npm.cmd start`).

Untuk SMTP kampus/produksi, ganti `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, dan
`SMTP_PASS` sesuai penyedia. Alternatifnya, isi satu variabel `SMTP_URL`, misalnya:

```env
SMTP_URL=smtps://user:password@smtp.provider.com:465
```

#### B. WhatsApp via Fonnte

1. Daftar di **fonnte.com**, hubungkan perangkat lewat QR, lalu salin token.
2. Isi `.env`:

```env
OTP_CHANNEL=whatsapp
WHATSAPP_TOKEN=token-fonnte-anda
WHATSAPP_API_URL=https://api.fonnte.com/send
```

3. Restart backend.

Nomor tujuan diambil dari kolom `no_hp` akun. Nomor seed contoh (`0821...`) hanya
contoh; ganti dengan nomor WhatsApp nyata untuk menguji pengiriman.

#### C. Mode produksi

```env
NODE_ENV=production
EXPOSE_RESET_OTP=false
```

Dengan begitu `devOtp` tidak pernah dikirim ke browser. Bila semua kanal gagal,
server hanya mencatat peringatan di log dan pengguna tetap mendapat pesan generik
(anti-enumerasi akun). Untuk produksi yang lebih ketat, tambahkan rate limit per
email/IP dan monitoring kegagalan pengiriman di penyedia SMTP/WhatsApp.

Butuh Bearer token admin:

- `GET /bootstrap`
- `PUT /members/:id/verify` (`action: approve|reject`, `reason`)
- `DELETE /members/:id`
- `GET|POST|PUT|DELETE /master-students`
- `GET|POST|PUT|DELETE /lapaks`
- `GET|POST|PUT|DELETE /products`
- `GET|POST|PUT|DELETE /orders`
- `PUT /orders/:id/status` (`pending_payment|waiting_verification|confirmed|completed|rejected`)
- `GET|POST|PUT|DELETE /events`
- `POST /event-tenants`, `PUT /event-tenants/:id/status`, `DELETE /event-tenants/:id`
- `GET /emergency-loans/quote?principal=...`
- `POST /emergency-loans`, `PUT /emergency-loans/:id/status`, `DELETE /emergency-loans/:id`
- `POST /uploads` — multipart, field `file` (PNG/JPG/WEBP/GIF, maks 5 MB)
- `GET|PUT /profile`, `PUT /system`, `GET|POST /logs`, `GET|POST|PUT|DELETE /admins`

Untuk klien mahasiswa (web dan Android):

- `POST /public/student-login` → token mahasiswa (hanya akun `TERVERIFIKASI`)
- `GET /student/bootstrap`
- `GET /student/products?search=&kategori=&harga_maks=` — katalog aktif
- `GET|POST /student/lapak`, `PUT /student/lapak/:id`
- `GET|POST|PUT|DELETE /student/products`
- `GET|POST /student/orders`, `PUT /student/orders/:id/proof`
- `GET /student/events`, `POST /student/event-tenants`
- `GET /student/emergency-loans/quote?principal=...`, `POST /student/emergency-loans`
- `PUT /student/profile`, `PUT /student/password`
- `POST /student/uploads` — multipart unggah gambar/bukti

### Aturan transaksi

- Stok produk dikurangi saat pesanan dibuat dan dipulihkan bila pesanan ditolak.
- Transisi status pesanan divalidasi: tidak boleh melompati tahap.
- Saat pesanan `completed`, hasil penjualan dikreditkan ke dompet penjual dan
  dicatat pada `mutasi_dompet`.
- Kuota event ditegakkan; satu mahasiswa tidak bisa mendaftar tenant ganda pada
  event yang sama.
- Transisi pinjaman divalidasi: `pending → approved → disbursed → repaid`
  (atau `rejected` dari `pending/approved`).
- Jatuh tempo default +14 hari bila tidak diisi.

Aturan biaya dana darurat:

```text
principal   = nominal pengajuan (Rp50.000 – Rp500.000)
admin_fee   = 0  (tanpa potongan di muka)
disbursed   = principal  (dicairkan penuh)
repayment   = principal
```

Catatan implementasi: iuran wajib bulanan peminjam = 1,5% x total pokok pinjaman aktif (minimal Rp1.000/bulan, `pajak_bulanan`) dan dicatat sebagai `pendapatan_admin` pada `kas_koperasi`; pencairan/pengembalian pinjaman memperbarui `total_pinjaman_aktif`.

## 8. Checklist uji end-to-end

1. Login admin → Dashboard menampilkan statistik dari database.
2. Buka **Verifikasi Anggota** → tab “Menunggu ACC” → Setujui/Tolak.
3. Buka **Master Mahasiswa** → tambah/edit/hapus data.
4. Buka **Marketplace** → tambah lapak, tambah produk + unggah gambar.
5. Buka **Pesanan & Pembayaran** → buat pesanan → unggah bukti → konfirmasi → selesai.
6. Buka **Event Tenant** → tambah/edit event → daftarkan tenant → setujui/tolak.
7. Buka **Dana Darurat** → ajukan → cek rincian biaya → setujui → cairkan → lunas.
8. Buka **Audit Log** → “Muat Ulang Log” menampilkan aksi terbaru dari database.
9. Buka halaman login → “Buat akun” → isi NIM/email kampus → data nama/jurusan
   terisi otomatis → daftar → status menunggu ACC Humas.
10. Buka **http://localhost:3000/mahasiswa** → login `budi.sandira@student.univ.ac.id`
    → cek katalog, pesanan, lapak, event, dana darurat, profil.
11. Login sebagai akun yang ditolak → cek alasan → daftar ulang → status kembali pending.
12. Login admin → lupa kata sandi → minta OTP → masukkan OTP lingkungan pengembangan → kata sandi
    baru benar-benar tersimpan dan dapat dipakai login.

### Smoke test otomatis

Dengan backend berjalan dan database baru di-seed:

```powershell
node scripts/smoke-test-v2.js
```

Script menguji 67 skenario: registrasi/verifikasi, OTP email & WhatsApp,
upload multipart,
stok/transisi pesanan, kuota tenant, transisi pinjaman, proteksi akun, dan
pengaturan sistem. Data uji dibersihkan di akhir.

## 10. Sebelum dipublikasikan (produksi)

Aplikasi sudah berfungsi untuk operasional internal, tetapi untuk bisnis nyata
lakukan penguatan berikut:

1. **Pembayaran**: QRIS pada aplikasi ini masih berupa pemrosesan internal. Untuk
   uang nyata gunakan payment gateway berlisensi (Midtrans/Xendit/DOKU) dan
   verifikasi webhook, bukan hanya bukti transfer manual.
2. **HTTPS dan domain**: jalankan di belakang reverse proxy (Nginx/Caddy) dengan
   HTTPS, bukan HTTP terbuka.
3. **Email/WhatsApp OTP**: isi SMTP atau token Fonnte, set
   `NODE_ENV=production`, dan `EXPOSE_RESET_OTP=false`.
4. **Keamanan**: ganti `JWT_SECRET`, batasi CORS, tambahkan rate limit login/OTP,
   backup database harian, dan monitoring error.
5. **Legal**: syarat layanan, kebijakan privasi, dan aturan transaksi koperasi.
6. **Operasional**: rekonsiliasi pembayaran, refund, dan audit log keuangan.

Stok marketplace sudah memakai transaksi database + `FOR UPDATE`; stok
dikurangi saat checkout dan dikembalikan saat pesanan dibatalkan/ditolak.
Katalog memuat ulang otomatis setiap 8 detik saat tab Katalog aktif agar stok
mendekati realtime.



## 9. Struktur perubahan utama

- `databases/schema.sql` — skema lengkap; `databases/seed-v2.sql` — data demo.
- `scripts/setup-v2.js` — setup + seed konsep terbaru.
- `scripts/smoke-test-v2.js` — uji end-to-end API.
- `src/routes/koperasi-v2.js` — seluruh endpoint `/api/v2`.
- `src/utils/otp-delivery.js` — pengiriman OTP via SMTP email / WhatsApp (Fonnte).
- `src/app.js` — mount `/api/v2`, `/api/auth`, dan static `/uploads`.
- `frontend-web/src/context/KoperasiContext.jsx` — context v2.
- `frontend-web/src/pages/` — `DataAnggota`, `MasterMahasiswa`, `Pesanan`,
  `DanaDarurat`, `Marketplace`, `EventTenant`, `Dashboard`, `AuditLog`, `Pengaturan`.
- `frontend-web/src/pages/StudentPortal.jsx` + `StudentPortal.css` — portal mahasiswa.
- `frontend-web/src/components/RegisterModal.jsx` — pendaftaran mahasiswa.
- `uploads/` — berkas unggahan (dibuat otomatis).
