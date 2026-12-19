# STANDAR PENGELOLAAN PINJAMAN DANA DARURAT KOPERASIKITA

**Status dokumen:** Standar operasional — disinkronkan dengan implementasi aplikasi web + Android terkini (Desember 2026). Aturan yang belum ada di kode ditandai eksplisit sebagai **Usulan**.
**Produk:** Pinjaman Mikro Dana Darurat Anggota Koperasi Mahasiswa (KoperasiKita).

---

## 1. Tujuan & Prinsip

1. Membantu mahasiswa anggota koperasi mengatasi kebutuhan mendesak secara cepat, transparan, dan tanpa biaya tersembunyi.
2. Menjaga kesehatan kas koperasi melalui verifikasi pengurus, pencatatan transaksi, dan kewajiban iuran bulanan.
3. Prinsip:
   - Pencairan penuh 100% (tanpa potongan di muka).
   - Biaya admin 0%; pengembalian pokok = jumlah pinjaman.
   - Iuran wajib bulanan dibayar terpisah selama pinjaman aktif.
   - Setiap pembayaran tercatat di mutasi KoperasiPay, audit log, dan ringkasan kas koperasi (`kas_koperasi`): pembayaran iuran menambah `pendapatan_admin`; pencairan/pelunasan/penolakan menyesuaikan `total_pinjaman_aktif`.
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
| Denda keterlambatan | Sanksi finansial atas keterlambatan pembayaran (aktif; lihat Bagian 9). |
| Sisa tagihan | Total pengembalian dikurangi akumulasi pembayaran pokok yang berhasil. |
| Piutang pinjaman | Sisa pokok pinjaman aktif (`approved`/`disbursed`) yang belum dibayar anggota; tercatat di `kas_koperasi.total_pinjaman_aktif`. |
| Modal koperasi / kas tersedia | Dana modal yang belum dipinjamkan = modal awal + pendapatan admin (iuran) - piutang pinjaman. |
| KoperasiPay | Dompet digital anggota yang digunakan untuk pencairan dan pembayaran. |
| Pengurus | Admin yang berwenang menyetujui, menolak, mencairkan, dan menandai pinjaman lunas. |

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
| Iuran wajib bulanan | 1,5% x total pokok pinjaman aktif, minimal Rp1.000/bulan (dapat dikonfigurasi lewat env `PAJAK_BULANAN_PERSEN`) |
| Jatuh tempo | Minimal 14 hari sejak dana dicairkan (`disbursed`, dihitung dengan WIB); pengurus dapat menetapkan tanggal lebih panjang saat membuat pengajuan (tidak boleh sebelum hari ini) |
| Batas pinjaman aktif | 1 (satu) pinjaman aktif per anggota (status `pending`, `approved`, atau `disbursed` dihitung aktif; berlaku juga untuk pengajuan yang dibuat pengurus) |
| Cara bayar | Saldo KoperasiPay (penuh atau dicicil) melalui web maupun aplikasi Android |
| Minimal cicilan (usulan) | Rp10.000 atau seluruh sisa tagihan bila kurang dari Rp10.000 (saat ini nominal > 0 diterima) |
| Pelunasan lebih awal | Diperbolehkan kapan saja tanpa penalti |
| Pembatalan pengajuan | Anggota dapat membatalkan pengajuan yang masih `pending` (status menjadi `rejected`) |
| Perpanjangan/restrukturisasi | Usulan — hanya oleh pengurus dengan catatan di audit log; belum ada endpoint khusus |

---

## 4. Syarat Peminjam

1. Mahasiswa aktif yang telah terdaftar sebagai anggota koperasi dan berstatus **TERVERIFIKASI** (disetujui tim Humas).
2. Mendaftar dengan NIM, email, nama lengkap, dan nomor WhatsApp. Sistem **tidak memvalidasi** kecocokan NIM + email dengan data master `mahasiswa_induk`; data master tetap dikelola admin sebagai referensi, dan persetujuan akhir ada di tangan pengurus (Humas). (Bila validasi master diaktifkan kembali, aturan diperbarui.)
3. Memiliki akun KoperasiPay aktif (dompet dibuat otomatis saat registrasi).
4. Tidak memiliki tunggakan iuran wajib bulanan.
5. Tidak memiliki pinjaman dana darurat lain yang masih aktif (`pending`, `approved`, atau `disbursed`) — divalidasi backend (HTTP 409).
6. Mengisi alasan/keperluan pinjaman dan rekening/e-wallet pencairan.
7. Menyetujui syarat dan ketentuan peminjaman pada aplikasi/web.
8. Sistem tidak meminta NIK, KTP, KTM, atau proses KYC (sudah dihapus); verifikasi cukup melalui persetujuan pengurus.

---

## 5. Prosedur Pengajuan dan Pencairan

1. Anggota membuka menu **Dana Darurat / Pinjaman** di web atau aplikasi Android.
2. Anggota mengisi nominal (Rp50.000–Rp500.000), keperluan, dan rekening/tujuan pencairan.
3. Sistem menampilkan simulasi: pokok, dana diterima (penuh), total pengembalian, dan informasi iuran bulanan 1,5%.
4. Anggota menekan **Ajukan Dana Darurat** → status pengajuan **Menunggu (`pending`)**.
5. Pengurus memeriksa pengajuan di panel admin **Dana Darurat** (web/Android):
   - **Setujui** → status `approved` (baru persetujuan; dana **belum** keluar).
   - **Tolak** → status `rejected` + catatan admin.
   - **Cairkan** → status `disbursed` (dana benar-benar dicairkan).
   - **Tandai Lunas** → status `repaid` (lihat Bagian 7 untuk dampak kas).
6. Saat status menjadi `disbursed` (pencairan):
   - Saldo KoperasiPay anggota bertambah sebesar pokok (mutasi `CAIR_PINJAMAN`, hanya sekali/idempoten).
   - Kas koperasi `total_pinjaman_aktif` (piutang) bertambah sebesar pokok dan **kas tersedia/modal koperasi berkurang** sebesar pokok.
   - Tanggal jatuh tempo disesuaikan minimal 14 hari sejak tanggal pencairan (WIB); tanggal yang lebih panjang dari pengajuan tetap dipakai.
   - Tagihan iuran wajib bulanan berjalan dibuat otomatis (dan dipastikan ulang saat anggota login/membuka aplikasi).
7. Bila pengajuan ditolak (`rejected`) setelah dana sempat cair (mis. dari data lama yang dikreditkan saat `approved`), saldo anggota ditarik kembali dan `total_pinjaman_aktif` dikurangi; jika saldo anggota tidak mencukupi, penolakan ditolak (HTTP 400) agar kas tidak timpang.
8. Status alur: `pending → approved → disbursed → repaid` (atau `rejected` dari `pending`/`approved`). Pembayaran cicilan/pelunasan hanya berlaku setelah status `disbursed`.
9. **Kecukupan modal (aktif):** sebelum mencairkan pinjaman (`disbursed`), backend memeriksa modal koperasi:
   - `Modal koperasi (kas tersedia) = modal awal + pendapatan admin (iuran) - piutang pinjaman`.
   - Modal awal default **Rp1.000.000** dan dapat diatur lewat env `MODAL_AWAL_KOPERASI`.
   - Jika pokok pinjaman melebihi kas tersedia, persetujuan/pencairan ditolak (HTTP 400) dengan pesan *“Modal koperasi tidak mencukupi untuk mencairkan pinjaman ini. Kas tersedia Rp…”*.
   - Saat pinjaman disetujui/dicairkan, kas tersedia berkurang sebesar pokok dan piutang pinjaman bertambah. Saat cicilan/pelunasan atau penolakan, kas tersedia bertambah kembali. Iuran yang dibayar menambah `pendapatan_admin` sehingga menambah kas tersedia.
   - Ringkasan modal, piutang, dan kas tersedia tampil di Dashboard admin (kartu **Modal Koperasi** & **Piutang Pinjaman**), menu **Dana Darurat** (kartu **Piutang Pinjaman**), serta **Laporan Keuangan** (web & Android).
10. **Aturan tambahan:**
   - Pengajuan oleh mahasiswa selalu memakai jatuh tempo default sistem (14 hari); tanggal yang dikirim klien diabaikan.
   - Pengajuan yang dibuat pengurus hanya untuk anggota berstatus `TERVERIFIKASI` yang tidak punya pengajuan/pinjaman aktif lain, dan tanggal jatuh tempo tidak boleh sebelum hari ini.
   - Riwayat pinjaman hanya dapat dihapus: oleh mahasiswa bila status `repaid`/`rejected`; oleh admin bila status `pending`/`repaid`/`rejected`. Pinjaman aktif (`approved`/`disbursed`) tidak dapat dihapus.

---

## 6. Iuran Wajib Bulanan (1,5%)

1. Besaran: **1,5% x sisa pokok pinjaman berjalan (outstanding)** dari pinjaman berstatus `disbursed`, minimal **Rp1.000/bulan**.
2. Contoh: pokok Rp500.000 (sisa Rp500.000) → iuran Rp7.500/bulan; pokok Rp200.000 → Rp3.000/bulan; bila setelah cicilan sisa pokok Rp400.000 → iuran bulan berikutnya Rp6.000.
3. Tagihan dibuat otomatis untuk periode `YYYY-MM` (WIB) selama masih ada pinjaman berstatus `disbursed` (dipastikan saat pencairan, login, dan pembukaan aplikasi). Nominal tagihan bulan berjalan diperbarui bila sisa pokok berubah **hanya selama tagihan belum dibayar**; tagihan yang sudah `paid` tidak diubah.
4. Jatuh tempo tagihan bulanan: **7 hari** sejak tagihan dibuat.
5. Pembayaran iuran melalui saldo KoperasiPay atau QRIS pada halaman/layar paywall iuran.
6. Selama iuran bulan berjalan belum dibayar, akses fitur aplikasi (belanja, top up, pinjaman, dll.) dibatasi sampai iuran dilunasi (HTTP 402).
7. Iuran bulanan **tidak mengurangi sisa tagihan pokok**; keduanya kewajiban terpisah.
8. Jika seluruh pinjaman sudah lunas dan tidak ada pinjaman aktif lain, tagihan iuran bulan berjalan yang belum dibayar dihapus otomatis.

---

## 7. Tata Cara Pembayaran Pinjaman (Penuh / Cicilan)

1. Setelah pinjaman dicairkan, pada **Riwayat Pengajuan** muncul kartu **Tagihan Pinjaman** berisi total tagihan, sudah dibayar, dan sisa tagihan.
2. Anggota menekan tombol **Bayar** (web) atau **Bayar Pinjaman** (Android).
3. Muncul input nominal dengan keterangan bahwa pembayaran melalui saldo **KoperasiPay**, disertai ringkasan total tagihan, sudah dibayar, sisa tagihan, dan saldo.
4. Anggota dapat mengisi:
   - nominal sebagian (cicilan), atau
   - seluruh sisa tagihan (pelunasan; pada Android nilai awal otomatis = sisa tagihan).
5. Backend: `POST /api/v2/student/emergency-loans/:id/bayar` dengan body opsional `{ nominal, requestId }`. Bila `nominal` kosong, seluruh sisa tagihan dibayar. `requestId` membuat pembayaran idempoten (pengiriman ulang tidak memotong saldo dua kali).
6. Validasi sistem:
   - Nominal harus lebih dari 0 → *“Nominal pembayaran tidak valid.”*
   - Nominal **tidak boleh melebihi saldo KoperasiPay** → *“Pembayaran gagal: saldo KoperasiPay tidak cukup.”*
   - Nominal **tidak boleh melebihi sisa tagihan** → *“Pembayaran gagal: nominal melebihi sisa tagihan (N).”*
   - Nominal wajib dalam rupiah bulat.
7. Jika valid:
   - Saldo KoperasiPay dipotong sebesar nominal.
   - Tercatat mutasi `KELUAR` (referensi pinjaman) dengan keterangan *Cicilan pembayaran pinjaman …* atau *Pelunasan pinjaman …*.
   - Sisa tagihan berkurang dan `kas_koperasi.total_pinjaman_aktif` berkurang sebesar nominal.
   - Audit log mencatat nominal dan sisa tagihan.
8. Jika sisa tagihan menjadi Rp0 → status pinjaman otomatis **Lunas (`repaid`)**; tagihan iuran belum dibayar dihapus bila tidak ada pinjaman aktif lain.
9. Pembayaran yang berhasil langsung terlihat di panel admin **Dana Darurat** (web):
   - Kolom **Sudah Dibayar**, **Sisa Tagihan**, **Denda**, `dendaPaid`, `dendaOutstanding`, status **Lunas** bila sisa Rp0.
   - Di aplikasi Android admin (tab **Pinjaman**) tampil ringkasan *Dibayar / Sisa / Denda* pada setiap pengajuan.
10. Jika saldo KoperasiPay kurang, anggota wajib top up terlebih dahulu. Top up KoperasiPay bersifat **instan tanpa OTP**; bila akun terkunci karena denda, denda otomatis dipotong dari saldo top up.
11. **Tandai Lunas oleh pengurus** (`PUT /api/v2/emergency-loans/:id/status` ke `repaid`): sisa tagihan yang belum dibayar dianggap selesai, `total_pinjaman_aktif` dikurangi sebesar sisa tersebut, dan saldo anggota **tidak** didebit (kebijakan pengurus, tercatat di audit log).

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

1. Denda hanya dikenakan pada pinjaman berstatus `disbursed` dan mulai dihitung pada **H+2 setelah tanggal jatuh tempo** (H+2 = Rp500, H+3 = Rp1.000, dst.; tanggal “hari ini” mengikuti WIB).
2. Besaran denda: **Rp500 per hari** dari pinjaman aktif yang terlambat (dapat dikonfigurasi lewat env `DENDA_KETERLAMBATAN_PER_HARI`, default 500).
3. Denda terus dihitung setiap hari selama pinjaman belum lunas, termasuk hari-hari saat akun terkunci.
4. Denda dipotong **otomatis dari saldo KoperasiPay** (dicek setiap kali anggota mengakses API dan saat top up):
   - Jika saldo cukup, denda langsung dipotong dan akun tetap dapat digunakan.
   - Jika saldo tidak cukup, **akun dikunci** (HTTP 423) sampai denda terbayar.
5. Anggota dapat melakukan **top up KoperasiPay** saat akun terkunci; setelah top up berhasil, denda otomatis dipotong kembali dari saldo (sisa top up masuk ke saldo aktif).
6. Saat akun terkunci, yang tetap bisa diakses hanya:
   - **Dana Darurat**
   - **KoperasiPay / top up** (dompet)
   - **Tagihan iuran** dan data ringkasan bootstrap
7. Denda terbayar dicatat di mutasi KoperasiPay (`keterangan` berawalan *Denda keterlambatan…*) dan sebagai pendapatan koperasi (menambah `pendapatan_admin` di kas/modal). Sisa denda terlihat di panel admin Dana Darurat (web), ringkasan Android admin, dan laporan keuangan admin.

---

## 10. Hak, Kewajiban, dan Larangan Anggota

**Hak anggota**
- Menerima dana penuh 100% tanpa potongan di muka.
- Mengetahui rincian pokok, iuran bulanan, total tagihan, sisa tagihan, denda, dan riwayat pembayaran.
- Melakukan cicilan atau pelunasan lebih awal tanpa penalti.
- Membatalkan pengajuan yang masih menunggu persetujuan.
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
3. Memantau daftar pinjaman aktif, sudah dibayar, sisa tagihan, piutang, dan denda di menu **Dana Darurat** (web) / tab **Pinjaman** (Android).
4. Menandai status `repaid` (Lunas) atau melakukan koreksi dengan catatan.
5. Menghapus pengajuan sesuai kebijakan dan mencatat seluruh aksi dalam audit log.
6. Menindaklanjuti tunggakan iuran dan denda keterlambatan.
7. Memantau ringkasan **Laporan Keuangan** (posisi kas, kas tersedia/modal, piutang, arus iuran, pinjaman, denda, escrow); sistem otomatis menolak pencairan bila modal koperasi tidak mencukupi.

---

## 12. Audit, Transparansi, dan Privasi Data

1. Semua aksi pengajuan, persetujuan, pencairan, pembatalan, pembayaran cicilan/pelunasan, dan perubahan status tercatat di `log_aktivitas` (Audit Log admin).
2. Mutasi KoperasiPay tercatat dengan referensi pinjaman.
3. Data yang dipakai hanya data akademik (NIM, nama, prodi, email, nomor WhatsApp) dan transaksi; tidak menggunakan NIK/KTP/KTM/KYC.
4. Anggota dapat melihat riwayat pembayaran dan sisa tagihan kapan saja di web/aplikasi.
5. Ringkasan keuangan koperasi dapat dilihat pengurus di menu **Laporan Keuangan** pada web admin dan tab **Laporan** pada aplikasi Android admin (dengan filter periode).

---

## 13. Status Implementasi Saat Ini vs Usulan

| Aturan | Status |
|---|---|
| Nominal Rp50.000–Rp500.000 | Sudah ada |
| Pencairan penuh, biaya admin 0%, bunga 0% | Sudah ada |
| Persetujuan & pencairan pengurus (Setujui / Tolak / Cairkan) | Sudah ada |
| `approved` hanya persetujuan; dana masuk, modal dipotong, piutang & iuran dibuat saat `disbursed` (idempoten) | Sudah ada |
| Iuran bulanan 1,5% dari sisa pokok berjalan (min Rp1.000), blokir fitur jika belum bayar (402) | Sudah ada |
| Pembayaran penuh / cicilan dari KoperasiPay setelah `disbursed` (validasi saldo & sisa tagihan, idempoten) | Sudah ada |
| Sisa tagihan & status Lunas di admin | Sudah ada (web: Sudah Dibayar/Sisa Tagihan/Denda; Android: ringkasan di tab Pinjaman) |
| Pelunasan lebih awal tanpa penalti | Sudah ada |
| Batas 1 pinjaman aktif per anggota (pending/approved/disbursed), termasuk pengajuan oleh admin | Sudah ada (validasi backend, HTTP 409) |
| Pembatalan pengajuan `pending` oleh anggota | Sudah ada |
| Hapus riwayat: mahasiswa hanya `repaid`/`rejected`; admin hanya `pending`/`repaid`/`rejected` (pinjaman aktif tidak bisa dihapus) | Sudah ada |
| Minimal cicilan Rp10.000 | Usulan (saat ini nominal > 0 diterima) |
| Denda keterlambatan Rp500/hari mulai H+2, auto-potong KoperasiPay, kunci akun (423) jika saldo kurang | Sudah ada |
| Top up saldo instan tanpa OTP; otomatis memotong denda saat terkunci | Sudah ada |
| Restrukturisasi/perpanjangan jatuh tempo oleh admin | Usulan, belum ada endpoint khusus |
| Validasi otomatis kecukupan modal sebelum pencairan (potong modal, tolak jika kurang) | Sudah ada |
| Kartu Modal Koperasi, Piutang Pinjaman, & Kas Tersedia (dashboard, dana darurat, laporan keuangan) | Sudah ada |
| Laporan keuangan admin (web + Android) dengan filter periode | Sudah ada |
| Pencatatan kas koperasi (`kas_koperasi`) untuk iuran & pinjaman | Sudah ada |
