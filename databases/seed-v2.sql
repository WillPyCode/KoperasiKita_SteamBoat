-- DATA DEMO KOPERASIKITA (idempotent)
-- Import setelah schema.sql (jalankan: npm run setup)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

INSERT IGNORE INTO `mahasiswa_induk` (`id`, `nim`, `email_kampus`, `nama_lengkap`, `program_studi`, `angkatan`, `dibuat_pada`) VALUES
(1,'2532001','budi.sandira@student.univ.ac.id','Budi Sandira','Teknik Informatika',2025,'2026-12-07 15:36:27.000'),
(2,'2532002','irwan.bulolo@student.univ.ac.id','Irwan Bulolo','Teknik Informatika',2025,'2026-12-07 15:36:27.000'),
(3,'2532003','pari.wijaya@student.univ.ac.id','Pari Wijaya','Sistem Informasi',2025,'2026-12-07 15:36:27.000'),
(4,'2532004','reza.gultom@student.univ.ac.id','Reza Gultom','Manajemen',2025,'2026-12-07 15:36:27.000'),
(5,'2532005','albert.hans@student.univ.ac.id','Albert Hans','Desain Komunikasi Visual',2026,'2026-12-07 15:36:27.000'),
(6,'2532011','smoke.test@student.univ.ac.id','Mahasiswa Uji','Teknik Informatika',2026,'2026-12-07 15:36:27.000'),
(12,'2532006','juan.sanjaya@student.univ.ac.id','Juan Sanjaya','Teknik Informatika',2025,'2026-12-13 07:09:01.000'),
(13,'2532007','pandi.dita@student.univ.ac.id','Pandi Dita','Sistem Informasi',2025,'2026-12-13 07:09:01.000'),
(14,'2532008','alex.henouch@student.univ.ac.id','Alex Henouch','Manajemen',2025,'2026-12-13 07:09:01.000'),
(15,'2532009','putri.sari@student.univ.ac.id','Putri Sari','Desain Komunikasi Visual',2025,'2026-12-13 07:09:01.000');

INSERT IGNORE INTO `pengguna` (`id`, `nama_lengkap`, `email`, `kata_sandi`, `no_hp`, `peran`, `kategori_akun`, `nik`, `nim`, `status_verifikasi`, `alasan_penolakan`, `tanggal_terverifikasi`, `tanggal_tagih_bulanan`, `versi_sesi`, `dibuat_pada`, `diubah_pada`, `dihapus_pada`, `id_eksternal`, `program_studi`, `jabatan`, `id_mahasiswa_induk`) VALUES
(1,'Admin Koperasi','admin@koperasikita.id','$2b$10$ojMzVojtF8wGvALx9X8zm.aWuhu0be89PKjMRDBFlbAu6RHI9tDUu','081000000001','kepala_koperasi','umum','0000000000000001',NULL,'TERVERIFIKASI',NULL,'2026-12-13 07:09:31.000',NULL,1,'2026-12-13 07:09:31.000','2026-12-13 07:09:31.000',NULL,'admin-001',NULL,'Ketua Koperasi',NULL),
(2,'Bendahara Koperasi','admin2@koperasikita.id','$2b$10$Q702gUHupf7kJRomLTR5GOXWra5qZh23IQP0Qlcs85zouTNv/7YgC','081000000002','admin_aplikasi','umum','0000000000000002',NULL,'TERVERIFIKASI',NULL,'2026-12-13 07:09:31.000',NULL,1,'2026-12-13 07:09:31.000','2026-12-13 07:09:31.000',NULL,'admin-002',NULL,'Bendahara',NULL),
(3,'Budi Sandira','budi.sandira@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','082100000001','anggota','mahasiswa','0000000000000101','2532001','TERVERIFIKASI',NULL,'2026-12-07 15:36:27.000',NULL,1,'2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'student-2532001','Teknik Informatika',NULL,1),
(4,'Irwan Bulolo','irwan.bulolo@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','082100000002','anggota','mahasiswa','0000000000000102','2532002','TERVERIFIKASI',NULL,'2026-12-07 15:36:27.000',NULL,1,'2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'student-2532002','Teknik Informatika',NULL,2),
(5,'Pari Wijaya','pari.wijaya@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','082100000003','anggota','mahasiswa','0000000000000103','2532003','TERVERIFIKASI',NULL,'2026-12-07 15:36:27.000',NULL,1,'2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'student-2532003','Sistem Informasi',NULL,3),
(6,'Reza Gultom','reza.gultom@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','082100000004','anggota','mahasiswa','0000000000000104','2532004','TERVERIFIKASI',NULL,'2026-12-07 15:36:27.000',NULL,1,'2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'student-2532004','Manajemen',NULL,4),
(7,'Albert Hans','albert.hans@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','082100000005','anggota','mahasiswa','0000000000000105','2532005','TERVERIFIKASI',NULL,'2026-12-07 15:36:27.000',NULL,1,'2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'student-2532005','Desain Komunikasi Visual',NULL,5),
(8,'Juan Sanjaya','juan.sanjaya@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','08210000006','anggota','mahasiswa','0000000000000106','2532006','TERVERIFIKASI',NULL,'2026-12-13 07:09:01.000',NULL,1,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'student-2532006','Teknik Informatika',NULL,12),
(9,'Pandi Dita','pandi.dita@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','08210000007','anggota','mahasiswa','0000000000000107','2532007','TERVERIFIKASI',NULL,'2026-12-13 07:09:01.000',NULL,1,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'student-2532007','Sistem Informasi',NULL,13),
(10,'Alex Henouch','alex.henouch@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','08210000008','anggota','mahasiswa','0000000000000108','2532008','TERVERIFIKASI',NULL,'2026-12-13 07:09:01.000',NULL,1,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'student-2532008','Manajemen',NULL,14),
(11,'Putri Sari','putri.sari@student.univ.ac.id','$2b$10$5va69L4uiAspQgrD6F4GNezO12ARZJ60HIZpL02GGs0E0i06C3bUK','08210000009','anggota','mahasiswa','0000000000000109','2532009','TERVERIFIKASI',NULL,'2026-12-13 07:09:01.000',NULL,1,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'student-2532009','Desain Komunikasi Visual',NULL,15);

INSERT IGNORE INTO `dompet` (`id`, `id_pengguna`, `saldo_aktif`, `saldo_tertahan`, `uang_jaminan`, `simpanan_wajib`, `tunggakan_iuran`, `dibekukan`, `dibuat_pada`, `diubah_pada`, `dihapus_pada`) VALUES
(1,1,'0.00','0.00','0.00','0.00','0.00',0,'2026-12-13 07:09:31.000','2026-12-13 07:09:31.000',NULL),
(2,2,'0.00','0.00','0.00','0.00','0.00',0,'2026-12-13 07:09:31.000','2026-12-13 07:09:31.000',NULL),
(3,3,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL),
(4,4,'160000.00','0.00','0.00','0.00','0.00',0,'2026-12-07 15:36:27.000','2026-12-07 15:46:30.000',NULL),
(5,5,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL),
(6,6,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL),
(7,7,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL),
(15,8,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL),
(16,9,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL),
(17,10,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL),
(18,11,'150000.00','0.00','0.00','0.00','0.00',0,'2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL);

INSERT IGNORE INTO `mutasi_dompet` (`id`, `kode_mutasi`, `id_dompet`, `jenis_kantong`, `arah_dana`, `nominal`, `saldo_sebelum`, `saldo_sesudah`, `sumber_transaksi`, `id_referensi`, `keterangan`, `dibuat_pada`) VALUES
(1,'MUT-3A5C8997',4,'SALDO_AKTIF','MASUK','10000.00','150000.00','160000.00','CAIR_JUALAN',2,'QRIS anonim pesanan KP-QRIS-001.','2026-12-07 15:46:30.000');

INSERT IGNORE INTO `lapak` (`id`, `id_eksternal`, `id_pengguna`, `nama_lapak`, `status`, `dibuat_pada`, `diubah_pada`, `dihapus_pada`, `deskripsi`, `whatsapp`, `kategori`) VALUES
(1,'lapak-2532001',3,'Budi Market','Aktif','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'Aneka produk dan jasa mahasiswa.','08210000001','Lainnya'),
(2,'lapak-2532002',4,'Irwan Store','Aktif','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'Makanan dan camilan mahasiswa.','08210000002','Makanan'),
(3,'lapak-2532003',5,'Pari Shop','Aktif','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'Minuman segar dan kebutuhan harian.','08210000003','Minuman'),
(4,'lapak-2532004',6,'Reza Market','Aktif','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'Camilan, makanan, dan alat tulis.','08210000004','Makanan'),
(5,'lapak-2532005',7,'Albert Collection','Aktif','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'Fashion, aksesoris, dan kebutuhan harian.','08210000005','Fashion'),
(6,'lapak-2532006',8,'Juan Jasa','Aktif','2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'Jasa cetak, desain, dan kebutuhan tugas.','08210000006','Jasa'),
(7,'lapak-2532007',9,'Pandi Snack','Aktif','2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'Makanan ringan dan minuman.','08210000007','Makanan'),
(8,'lapak-2532008',10,'Alex Drinks','Aktif','2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'Minuman kemasan dan kopi.','08210000008','Minuman'),
(9,'lapak-2532009',11,'Putri Gallery','Aktif','2026-12-13 07:09:01.000','2026-12-13 07:09:01.000',NULL,'Kerajinan, buket, dan jasa kreatif.','08210000009','Lainnya');

INSERT IGNORE INTO `produk_marketplace` (`id`, `id_penjual`, `kategori`, `nama_produk`, `deskripsi`, `harga`, `satuan_harga`, `stok`, `deposit_sewa`, `adalah_po_festival`, `batas_waktu_po`, `foto_produk`, `status`, `dibuat_pada`, `diubah_pada`, `dihapus_pada`, `id_eksternal`, `id_lapak`, `gambar_url`, `kategori_ui`) VALUES
(1,3,'MAKANAN_PRODUK','Risoles Ayam','Risoles isi ayam pedas, fresh setiap hari.','5000.00','PER_ITEM',30,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-e5754x2f',1,'/products/risoles-ayam.jpg','Makanan'),
(2,4,'MAKANAN_PRODUK','Nasi Goreng Kampung','Nasi goreng kampung dengan telur dan sayur segar.','15000.00','PER_ITEM',20,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-u8ieass2',2,'/products/market-34683317.jpg','Makanan'),
(3,5,'MAKANAN_PRODUK','Nasi Goreng Spesial','Nasi goreng spesial dengan ayam dan bakso.','18000.00','PER_ITEM',15,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-oketmezq',3,'/products/market-9738983.jpg','Makanan'),
(4,6,'MAKANAN_PRODUK','Nasi Goreng Seafood','Nasi goreng seafood dengan udang dan cumi.','22000.00','PER_ITEM',12,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-py4rrtor',4,'/products/market-16743486.jpg','Makanan'),
(5,3,'MAKANAN_PRODUK','Mie Goreng Spesial','Mie goreng spesial dengan telur dan sayuran.','14000.00','PER_ITEM',18,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:52.000',NULL,'produk-smjlq3ea',1,'/products/market-12188535.jpg','Makanan'),
(6,8,'MAKANAN_PRODUK','Kopi Susu Botol','Kopi susu gula aren 250ml.','12000.00','PER_ITEM',20,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-nbal0ktv',6,'/products/kopi-susu-botol.jpg','Minuman'),
(7,9,'MAKANAN_PRODUK','Es Kopi Gula Aren','Es kopi susu gula aren dengan espresso segar.','15000.00','PER_ITEM',18,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-08a34qzw',7,'/products/market-3955680.jpg','Minuman'),
(8,10,'MAKANAN_PRODUK','Boba Brown Sugar','Boba brown sugar dengan susu creamy.','17000.00','PER_ITEM',15,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-633cw8wq',8,'/products/market-6412836.jpg','Minuman'),
(9,11,'MAKANAN_PRODUK','Es Teh Lemon','Es teh lemon segar, cocok untuk cuaca panas.','6000.00','PER_ITEM',30,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-hjzi9hly',9,'/products/market-41417478.jpg','Minuman'),
(10,3,'MAKANAN_PRODUK','Jus Alpukat','Jus alpukat segar tanpa pengawet.','16000.00','PER_ITEM',12,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL,'produk-9i9fpdum',1,'/products/market-8215113.jpg','Minuman'),
(11,4,'MAKANAN_PRODUK','Cetak Modul Praktikum','Jasa cetak dan jilid modul praktikum.','15000.00','PER_ITEM',99,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL,'produk-rz3ob5hh',2,'/products/cetak-modul-praktikum.jpg','Jasa'),
(12,5,'MAKANAN_PRODUK','Fotokopi Per Lembar','Fotokopi hitam putih dan warna.','500.00','PER_ITEM',200,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL,'produk-m7ppufr0',3,'/products/market-9574569.jpg','Jasa'),
(13,6,'MAKANAN_PRODUK','Print Foto 5R','Cetak foto ukuran 5R dengan hasil tajam.','3000.00','PER_ITEM',50,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL,'produk-68971c2h',4,'/products/market-8297818.jpg','Jasa'),
(14,7,'MAKANAN_PRODUK','Les Privat Matematika','Les privat matematika dasar dan kalkulus.','35000.00','PER_ITEM',10,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL,'produk-ix8uz7ci',5,'/products/market-35548841.jpg','Jasa'),
(15,8,'MAKANAN_PRODUK','Jasa Desain Poster','Desain poster kegiatan dan tugas kampus.','25000.00','PER_ITEM',20,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-90hzqgt4',6,'/products/market-6193318.jpg','Jasa'),
(16,9,'MAKANAN_PRODUK','Alat Tulis Paket Ujian','Pulpen, pensil 2B, dan penghapus.','8000.00','PER_ITEM',50,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-p19975v3',7,'/products/alat-tulis-paket-ujian.jpg','Alat Tulis'),
(17,10,'MAKANAN_PRODUK','Pulpen Gel Hitam','Pulpen gel hitam 0.5mm, nyaman untuk menulis.','3000.00','PER_ITEM',80,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-6s75i0bz',8,'/products/market-7718803.jpg','Alat Tulis'),
(18,11,'MAKANAN_PRODUK','Buku Catatan A5','Buku catatan A5 dengan sampul minimalis.','10000.00','PER_ITEM',40,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-8aqw8m06',9,'/products/market-6193318.jpg','Alat Tulis'),
(19,3,'MAKANAN_PRODUK','Pensil 2B','Pensil 2B untuk ujian dan menggambar.','2500.00','PER_ITEM',100,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-pl0suwj0',1,'/products/market-5905620.jpg','Alat Tulis'),
(20,4,'MAKANAN_PRODUK','Map Dokumen','Map plastik untuk menyimpan tugas dan dokumen.','4000.00','PER_ITEM',60,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-95e61m7n',2,'/products/market-7718803.jpg','Alat Tulis'),
(21,5,'MAKANAN_PRODUK','Charger HP Fast Charging','Charger fast charging 20W dengan kabel.','45000.00','PER_ITEM',10,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-apfac0ll',3,'/products/market-1028674.jpg','Elektronik'),
(22,6,'MAKANAN_PRODUK','Keyboard Mechanical Preloved','Keyboard mechanical bekas kondisi mulus.','120000.00','PER_ITEM',5,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-8tdqkdla',4,'/products/market-20123832.jpg','Elektronik'),
(23,7,'MAKANAN_PRODUK','Mouse Wireless','Mouse wireless silent untuk belajar dan kerja.','55000.00','PER_ITEM',12,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-tfcsf0dx',5,'/products/market-7151696.jpg','Elektronik'),
(24,8,'MAKANAN_PRODUK','Kabel Data USB-C','Kabel data USB-C cepat dan awet.','15000.00','PER_ITEM',25,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-nyu31cxl',6,'/products/market-5658532.jpg','Elektronik'),
(25,9,'MAKANAN_PRODUK','Powerbank 10000mAh','Powerbank ringkas 10000mAh untuk aktivitas kampus.','135000.00','PER_ITEM',8,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-0ppqcagq',7,'/products/market-1028674.jpg','Elektronik'),
(26,10,'MAKANAN_PRODUK','Kaos Kampus Preloved','Kaos kampus preloved kondisi layak pakai.','35000.00','PER_ITEM',12,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-4khma0a7',8,'/products/market-18404159.jpg','Fashion'),
(27,11,'MAKANAN_PRODUK','Tote Bag Kanvas','Tote bag kanvas kuat untuk buku dan laptop.','45000.00','PER_ITEM',20,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-fn4mdhb4',9,'/products/market-5926443.jpg','Fashion'),
(28,3,'MAKANAN_PRODUK','Topi Outdoor','Topi outdoor dengan bahan adem.','40000.00','PER_ITEM',15,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-6z3i0ct8',1,'/products/market-7893079.jpg','Fashion'),
(29,4,'MAKANAN_PRODUK','Hoodie Preloved','Hoodie preloved nyaman untuk kuliah.','65000.00','PER_ITEM',8,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-x73z5c28',2,'/products/market-18404159.jpg','Fashion'),
(30,5,'MAKANAN_PRODUK','Paket Fashion Hemat','Paket pakaian preloved pilihan.','99000.00','PER_ITEM',6,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-gwb7u6ic',3,'/products/market-5926443.jpg','Fashion'),
(31,6,'MAKANAN_PRODUK','Dumpling Ayam','Dumpling ayam kukus dengan saus.','15000.00','PER_ITEM',25,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-yvdzkchb',4,'/products/market-34912738.jpg','Makanan'),
(32,7,'MAKANAN_PRODUK','Ayam Panggang','Ayam panggang bumbu rempah dengan sambal.','13000.00','PER_ITEM',20,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-jtog097m',5,'/products/market-28635476.jpg','Makanan'),
(33,8,'MAKANAN_PRODUK','Bolu Pisang','Bolu pisang lembut dengan aroma khas pisang.','8000.00','PER_ITEM',30,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-8oxlazte',6,'/products/market-33739660.jpg','Makanan'),
(34,9,'MAKANAN_PRODUK','Sate Ayam','Sate ayam dengan bumbu kacang.','20000.00','PER_ITEM',18,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-hlvjew8b',7,'/products/market-14457194.jpg','Makanan'),
(35,10,'MAKANAN_PRODUK','Bakso Sapi','Bakso sapi kuah hangat.','15000.00','PER_ITEM',22,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-hid2gphi',8,'/products/market-36958915.jpg','Makanan'),
(36,11,'MAKANAN_PRODUK','Tanaman Hias Mini','Tanaman hias mini untuk meja belajar.','25000.00','PER_ITEM',15,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-111nyhaq',9,'/products/market-9507280.jpg','Lainnya'),
(37,3,'MAKANAN_PRODUK','Pot Tanaman Keramik','Pot keramik minimalis untuk tanaman hias.','30000.00','PER_ITEM',12,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-afbta2cy',1,'/products/pot-tanaman-keramik.jpg','Lainnya'),
(38,4,'MAKANAN_PRODUK','Buket Bunga Wisuda','Buket bunga wisuda, bisa custom warna.','75000.00','PER_ITEM',10,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-uen3sbu3',2,'/products/buket-bunga-wisuda.jpg','Lainnya'),
(39,5,'MAKANAN_PRODUK','Botol Minum Tumbler','Tumbler 500ml tahan panas dan dingin.','55000.00','PER_ITEM',20,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-mhhr09y1',3,'/products/market-7690201.jpg','Lainnya'),
(40,6,'MAKANAN_PRODUK','Jasa Makeup Wisuda','Jasa makeup wisuda oleh mahasiswa DKV.','150000.00','PER_ITEM',5,'0.00',0,NULL,NULL,'AKTIF','2026-12-07 15:36:27.000','2026-12-13 07:09:01.000',NULL,'produk-13anoucg',4,'/products/market-19231623.jpg','Lainnya');

INSERT IGNORE INTO `acara_kampus` (`id`, `judul`, `deskripsi`, `tanggal_acara`, `lokasi`, `kuota`, `status`, `dibuat_pada`) VALUES
(1,'Festival Kampus 2026','Bazar dan festival tahunan koperasi mahasiswa.','2026-12-20 00:00:00.000','Lapangan Utama Kampus',40,'active','2026-12-07 15:36:27.000');

INSERT IGNORE INTO `tenant_event` (`id`, `id_acara`, `id_pengguna`, `nama_booth`, `kategori`, `ringkasan_produk`, `catatan`, `status`, `catatan_admin`, `dibuat_pada`, `diubah_pada`) VALUES
(1,1,3,'Budi Booth','Makanan','Risoles ayam, risoles sayur, dan paket cemilan.','Membutuhkan 1 meja dan akses listrik.','pending',NULL,'2026-12-07 15:36:27.000','2026-12-07 15:36:27.000');

INSERT IGNORE INTO `pinjaman_darurat` (`id`, `kode`, `id_pengguna`, `pokok_pinjaman`, `biaya_admin`, `jumlah_dicairkan`, `total_pengembalian`, `tujuan`, `rekening_pencairan`, `tanggal_jatuh_tempo`, `status`, `catatan_admin`, `dibuat_pada`, `diubah_pada`) VALUES
(1,'DD-001',3,'200000.00','0.00','200000.00','200000.00','Cetak modul praktikum sebelum uang kiriman datang.','BCA 1234567890 a.n. Budi Sandira','2026-12-21 00:00:00.000','pending',NULL,'2026-12-07 15:36:27.000','2026-12-07 15:36:27.000');

INSERT IGNORE INTO `pesanan_marketplace` (`id`, `kode_pesanan`, `id_pembeli`, `id_penjual`, `total_bayar`, `komisi_koperasi`, `status`, `catatan_pembeli`, `mulai_sewa`, `selesai_sewa`, `waktu_selesai`, `batas_rilis_otomatis`, `dibuat_pada`, `diubah_pada`, `dihapus_pada`, `id_eksternal`, `escrow_status`, `metode_pembayaran`, `bukti_transfer_url`, `status_pesanan`, `dibayar_pada`, `referensi_pembayaran`, `dana_penjual_dikreditkan`, `metode_pengambilan`, `lokasi_ambil`, `jam_ambil`) VALUES
(1,'KP-001',11,3,'10000.00','0.00','DIBAYAR_TERTAHAN','Tolong dipisah pedas dan tidak pedas.',NULL,NULL,NULL,NULL,'2026-12-07 15:36:27.000','2026-12-13 07:09:52.000',NULL,'order-001','Ditahan','transfer','/uploads/bukti-transfer.png','waiting_verification',NULL,NULL,0,'Ambil di lapak',NULL,NULL),
(3,'KP-QRIS-001',4,3,'14000.00','0.00','DIBAYAR_TERTAHAN','Pesanan demo untuk menguji QRIS publik.',NULL,NULL,NULL,NULL,'2026-12-07 15:46:32.000','2026-12-13 07:09:52.000',NULL,'demo-qris-001','Ditahan','qris',NULL,'pending_payment',NULL,NULL,0,'Ambil di lapak','Gedung A - Budi Market','10:00 - 16:00');

INSERT IGNORE INTO `detail_pesanan_marketplace` (`id`, `id_pesanan`, `id_produk`, `nama_produk_saat_beli`, `harga_satuan_saat_beli`, `jumlah`, `durasi_sewa`, `subtotal`, `dibuat_pada`, `diubah_pada`, `dihapus_pada`) VALUES
(1,1,1,'Risoles Ayam','5000.00',2,NULL,'10000.00','2026-12-07 15:36:27.000','2026-12-07 15:36:27.000',NULL),
(3,3,5,'Mie Goreng Spesial','14000.00',1,NULL,'14000.00','2026-12-07 15:46:32.000','2026-12-07 15:46:32.000',NULL);

INSERT IGNORE INTO `pengaturan_sistem` (`id`, `nama_koperasi`, `institusi`, `email`, `telepon`, `alamat`, `simpanan_pokok`, `simpanan_wajib`, `diubah_pada`, `pajak_bulanan`) VALUES
(1,'KoperasiKita','Koperasi Mahasiswa & Ekosistem Kampus','admin@koperasikita.id','','','0.00','0.00','2026-12-13 07:09:31.000','10000.00');

INSERT IGNORE INTO `kas_koperasi` (`id`, `total_uang_jaminan`, `total_simpanan_wajib`, `total_pinjaman_aktif`, `pendapatan_admin`, `pendapatan_bunga`, `pendapatan_pinalti`, `diubah_pada`) VALUES
(1,'0.00','0.00','0.00','0.00','0.00','0.00','2026-12-13 07:09:31.000');


SET FOREIGN_KEY_CHECKS = 1;
