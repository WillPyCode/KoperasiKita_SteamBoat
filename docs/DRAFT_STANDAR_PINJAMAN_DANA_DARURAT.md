# DRAFT STANDAR PENGELOLAAN PINJAMAN DANA DARURAT KOPERASIKITA

**Status dokumen:** Draf standar operasional (mengikuti implementasi aplikasi web + Android saat ini dan usulan aturan pelengkap).
**Produk:** Pinjaman Mikro Dana Darurat Anggota Koperasi Mahasiswa (KoperasiKita).

---

## 1. Tujuan & Prinsip

1. Membantu mahasiswa anggota koperasi mengatasi kebutuhan mendesak secara cepat, transparan, dan tanpa biaya tersembunyi.
2. Menjaga kesehatan kas koperasi melalui verifikasi pengurus, pencatatan transaksi, dan kewajiban iuran bulanan.
3. Prinsip:
   - Pencairan penuh 100% (tanpa potongan di muka).
   - Biaya admin 0%; pengembalian pokok = jumlah pinjaman.
   - Iuran wajib bulanan dibayar terpisah selama pinjaman aktif.
   - Setiap pembayaran masuk kas koperasi dan tercatat di mutasi KoperasiPay serta audit log.
   - Transparansi: anggota melihat pokok, dana diterima, total tagihan, sudah dibayar, dan sisa tagihan.

---

## 2. Definisi

| Istilah | Arti |
|---|---|
| Pokok pinjaman | Nominal yang disetujui dan dicairkan penuh ke KoperasiPay anggota. |
| Total pengembalian | Kewajiban pokok yang harus dikembalikan; saat ini = pokok (0% bunga/biaya admin). |
| Iuran wajib bulanan | Kewajiban bulanan 1,5% dari total pokok pinjaman aktif, minimal Rp1.000/bulan. |
| Cicilan | Pembayaran sebagian dari sisa tagihan pokok. |
| Pelunasan | Pembayaran yang menghabiskan sisa tagihan pokok sehingga status menjadi **Lunas (repaid)**. |
| Denda keterlambatan | Sanksi finansial atas keterlambatan pembayaran (usulan standar, lihat Bagian 9). |
| Sisa tagihan | Total pengembalian dikurangi akumulasi pembayaran yang berhasil. |
| KoperasiPay | Dompet digital anggota yang digunakan untuk pencairan dan pembayaran. |
| Pengurus | Admin yang berwenang menyetujui, menolak, dan mencairkan pinjaman. |

---

## 3. Ketentuan Produk Pinjaman

| Ketentuan | Standar |
|---|---|
| Nominal minimum | Rp50.000 |
| Nominal maksimum | Rp500.000 per pinjaman |
| Biaya administrasi | 0% (Rp0) |
| Bunga | 0% |
| Dana dicairkan | 100% pokok ke saldo KoperasiPay |
| Total pengembalian pokok | Sebesar pokok pinjaman |
| Iuran wajib bulanan | 1,5% x total pokok pinjaman aktif, minimal Rp1.000/bulan |
| Jatuh tempo | Default 14 hari sejak pengajuan; dapat ditentukan anggota/admin (tanggal jatuh tempo tercatat) |
| Batas pinjaman aktif | 1 (satu) pinjaman aktif per anggota |
| Cara bayar | Saldo KoperasiPay (penuh atau dicicil) |
| Minimal cicilan (usulan) | Rp10.000 atau seluruh sisa tagihan bila kurang dari Rp10.000 |
| Pelunasan lebih awal | Diperbolehkan kapan saja tanpa penalti |
| Perpanjangan/restrukturisasi | Hanya oleh pengurus dengan catatan di audit log |

---

## 4. Syarat Peminjam

1. Mahasiswa aktif yang telah terdaftar sebagai anggota koperasi dan berstatus **TERVERIFIKASI**.
2. Memiliki NIM dan email kampus yang cocok dengan data master mahasiswa.
3. Memiliki akun KoperasiPay aktif.
4. Tidak memiliki tunggakan iuran wajib bulanan.
5. Tidak memiliki pinjaman dana darurat aktif lain (usulan: 1 pinjaman aktif per anggota).
6. Mengisi alasan/keperluan pinjaman dan rekening/e-wallet pencairan.
7. Menyetujui syarat dan ketentuan peminjaman pada aplikasi/web.
8. Sistem tidak lagi meminta NIK, KTP, KTM, atau proses KYC (sudah dihapus); verifikasi cukup melalui data kampus dan persetujuan pengurus.

---

## 5. Prosedur Pengajuan dan Pencairan

1. Anggota membuka menu **Dana Darurat / Pinjaman** di web atau aplikasi Android.
2. Anggota mengisi nominal (Rp50.000–Rp500.000), keperluan, dan rekening/tujuan pencairan.
3. Sistem menampilkan simulasi: pokok, dana diterima (penuh), total pengembalian, dan informasi iuran bulanan 1,5%.
4. Anggota menekan **Ajukan Dana Darurat** → status pengajuan **Menunggu (pending)**.
5. Pengurus memeriksa pengajuan di panel admin **Dana Darurat**:
   - **Setujui** → status `approved`.
   - **Tolak** → status `rejected` + catatan admin.
   - **Cairkan** → status `disbursed`.
6. Saat dicairkan:
   - Saldo KoperasiPay anggota bertambah sebesar pokok (mutasi `CAIR_PINJAMAN`).
   - Tagihan iuran wajib bulanan berjalan dibuat otomatis untuk bulan berjalan.
   - Kas koperasi `total_pinjaman_aktif` bertambah sebesar pokok.
7. Status alur: `pending → approved → disbursed → repaid` (atau `rejected`).

---

## 6. Iuran Wajib Bulanan (1,5%)

1. Besaran: **1,5% x total pokok pinjaman aktif**, minimal **Rp1.000/bulan**.
2. Contoh: pokok Rp500.000 → iuran Rp25.000/bulan; pokok Rp200.000 → Rp3.000/bulan.
3. Tagihan dibuat otomatis setiap bulan (periode `YYYY-MM`) selama masih ada pinjaman berstatus `approved` atau `disbursed`.
4. Jatuh tempo tagihan bulanan: 7 hari sejak tagihan dibuat (implementasi saat ini).
5. Pembayaran iuran melalui saldo KoperasiPay atau QRIS pada halaman/geser paywall iuran.
6. Selama iuran bulan berjalan belum dibayar, akses fitur aplikasi (belanja, top up, pinjaman, dll.) dibatasi sampai iuran dilunasi.
7. Iuran bulanan **tidak mengurangi sisa tagihan pokok**; keduanya kewajiban terpisah.
8. Jika seluruh pinjaman sudah lunas dan tidak ada pinjaman aktif lain, tagihan iuran bulan berjalan yang belum dibayar dihapus otomatis.

---

## 7. Tata Cara Pembayaran Pinjaman (Penuh / Cicilan)

1. Setelah pinjaman dicairkan, pada **Riwayat Pengajuan** muncul kartu **Tagihan Pinjaman** berisi total tagihan, sudah dibayar, dan sisa tagihan.
2. Anggota menekan tombol **Bayar**.
3. Muncul input box nominal dengan keterangan bahwa pembayaran melalui saldo **KoperasiPay**.
4. Anggota dapat mengisi:
   - nominal sebagian (cicilan), atau
   - seluruh sisa tagihan (pelunasan).
5. Validasi sistem:
   - Nominal harus lebih dari 0.
   - Nominal **tidak boleh melebihi saldo KoperasiPay** → tampil pesan gagal: *“Pembayaran gagal: nominal melebihi saldo KoperasiPay.”*
   - Nominal **tidak boleh melebihi sisa tagihan** → tampil pesan gagal: *“Pembayaran gagal: nominal melebihi sisa tagihan.”*
   - Nominal wajib dalam rupiah bulat.
6. Jika valid:
   - Saldo KoperasiPay dipotong sebesar nominal.
   - Tercatat mutasi `KELUAR` dengan keterangan cicilan/pelunasan pinjaman.
   - Sisa tagihan berkurang.
   - Audit log mencatat nominal dan sisa tagihan.
7. Jika sisa tagihan menjadi Rp0 → status pinjaman otomatis **Lunas (`repaid`)**.
8. Pembayaran yang berhasil langsung terlihat di panel admin **Dana Darurat**:
   - Kolom **Sudah Dibayar**, **Sisa Tagihan**, status **Lunas** bila sisa Rp0.
9. Jika saldo KoperasiPay kurang, anggota wajib top up terlebih dahulu (top up KoperasiPay memakai verifikasi OTP).

---

## 8. Contoh Simulasi Pinjaman dan Cicilan

**Contoh A – Pelunasan penuh**
- Pokok Rp500.000, biaya admin Rp0, dana diterima Rp500.000.
- Iuran bulanan: 1,5% x Rp500.000 = Rp7.500/bulan.
- Anggota membayar Rp500.000 sekali → sisa Rp0, status Lunas.

**Contoh B – Cicilan bertahap**
- Pokok Rp500.000, total tagihan Rp500.000, iuran bulanan Rp7.500.
- Pembayaran 1: Rp100.000 → sisa Rp400.000.
- Pembayaran 2: Rp150.000 → sisa Rp250.000.
- Pembayaran 3: Rp250.000 → sisa Rp0 → **Lunas**.
- Selama pinjaman belum lunas, iuran bulanan Rp7.500 tetap ditagih tiap bulan dan dibayar terpisah.

**Contoh C – Saldo tidak cukup**
- Sisa tagihan Rp250.000, saldo KoperasiPay Rp100.000.
- Anggota mengetik Rp150.000 → **gagal** karena melebihi saldo KoperasiPay.
- Anggota mengetik Rp100.000 → berhasil, sisa tagihan menjadi Rp150.000.

---

## 9. Denda Keterlambatan (Aktif)

1. Denda mulai dikenakan pada **H+2 setelah tanggal jatuh tempo**.
2. Besaran denda: **Rp500 per hari** dari pinjaman aktif yang terlambat.
3. Denda terus dihitung setiap hari selama pinjaman belum lunas, termasuk hari-hari saat akun terkunci.
4. Denda dipotong **otomatis dari saldo KoperasiPay**:
   - Jika saldo cukup, denda langsung dipotong dan akun tetap dapat digunakan.
   - Jika saldo tidak cukup, **akun dikunci** sampai denda terbayar.
5. Anggota dapat melakukan **top up KoperasiPay** saat akun terkunci; setelah top up berhasil, denda otomatis dipotong kembali dari saldo.
6. Saat akun terkunci, menu yang tetap bisa diakses hanya:
   - **Dana Darurat**
   - **KoperasiPay** (untuk top up dan membayar denda)
7. Denda terbayar dan sisa denda tercatat di mutasi KoperasiPay serta terlihat di panel admin Dana Darurat.

---

## 10. Hak, Kewajiban, dan Larangan Anggota

**Hak anggota**
- Menerima dana penuh Rp100% tanpa potongan di muka.
- Mengetahui rincian pokok, iuran bulanan, total tagihan, sisa tagihan, dan riwayat pembayaran.
- Melakukan cicilan atau pelunasan lebih awal tanpa penalti.
- Mengajukan keberatan/keringanan denda kepada pengurus.

**Kewajiban anggota**
- Membayar iuran wajib bulanan 1,5% (min. Rp1.000) selama pinjaman aktif.
- Mengembalikan pokok pinjaman sesuai jatuh tempo (boleh dicicil).
- Memastikan saldo KoperasiPay cukup sebelum membayar.
- Menggunakan dana untuk keperluan mendesak yang dinyatakan.

**Larangan**
- Meminjam untuk kegiatan spekulatif/judi/konsumsi berlebihan.
- Memalsukan alasan atau identitas.
- Meminjam lebih dari satu pinjaman aktif dalam waktu bersamaan.

---

## 11. Kewenangan dan Tanggung Jawab Pengurus

1. Menyetujui atau menolak pengajuan (`pending → approved/rejected`).
2. Mencairkan dana (`approved → disbursed`) dan memastikan pencairan masuk KoperasiPay.
3. Memantau daftar pinjaman aktif, sudah dibayar, dan sisa tagihan di menu **Dana Darurat**.
4. Menandai/memverifikasi status `repaid` (Lunas) atau melakukan koreksi dengan catatan.
5. Menghapus pengajuan sesuai kebijakan dan mencatat seluruh aksi dalam audit log.
6. Menindaklanjuti tunggakan iuran dan (bila diaktifkan) denda keterlambatan.

---

## 12. Audit, Transparansi, dan Privasi Data

1. Semua aksi pengajuan, persetujuan, pencairan, pembayaran cicilan, dan pelunasan tercatat di `log_aktivitas` (Audit Log admin).
2. Mutasi KoperasiPay tercatat dengan referensi pinjaman.
3. Data yang dipakai hanya data akademik (NIM, nama, prodi, email kampus) dan transaksi; tidak menggunakan NIK/KTP/KTM/KYC.
4. Anggota dapat melihat riwayat pembayaran dan sisa tagihan kapan saja di web/aplikasi.

---

## 13. Status Implementasi Saat Ini vs Usulan

| Aturan | Status |
|---|---|
| Nominal Rp50.000–Rp500.000 | Sudah ada |
| Pencairan penuh, biaya admin 0% | Sudah ada |
| Persetujuan & pencairan pengurus | Sudah ada |
| Iuran bulanan 1,5% (min Rp1.000), blokir fitur jika belum bayar | Sudah ada |
| Pembayaran penuh / cicilan dari KoperasiPay | Sudah ada (validasi saldo & sisa tagihan) |
| Sisa tagihan & status Lunas di admin Dana Darurat | Sudah ada |
| Pelunasan lebih awal tanpa penalti | Sudah ada |
| Batas 1 pinjaman aktif per anggota | Perlu validasi tambahan di backend |
| Minimal cicilan Rp10.000 | Usulan (saat ini nominal > 0 diterima) |
| Denda keterlambatan Rp500/hari mulai H+2, auto-potong KoperasiPay, kunci akun jika saldo kurang | Sudah ada |
| Restrukturisasi/perpanjangan jatuh tempo oleh admin | Usulan, belum ada endpoint khusus |
