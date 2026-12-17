-- =====================================================================
-- Skema Database KoperasiKita
-- Satu sumber untuk instalasi baru (schema + migration digabung).
-- Jalankan lewat: npm run setup
-- =====================================================================

CREATE DATABASE IF NOT EXISTS db_koperasi_kampus;
USE db_koperasi_kampus;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Akun pengguna, keanggotaan koperasi, dan status verifikasi
CREATE TABLE IF NOT EXISTS `pengguna` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nama_lengkap` varchar(150) NOT NULL,
  `email` varchar(150) NOT NULL,
  `kata_sandi` varchar(255) NOT NULL,
  `no_hp` varchar(20) NOT NULL,
  `peran` enum('anggota','admin_aplikasi','kepala_koperasi') NOT NULL DEFAULT 'anggota',
  `kategori_akun` enum('mahasiswa','dosen','umum') NOT NULL,
  `nik` varchar(16) NOT NULL,
  `nim` varchar(30) DEFAULT NULL,
  `status_verifikasi` enum('BELUM_VERIF','MENUNGGU','TERVERIFIKASI','DITOLAK','MENUNGGU_UPGRADE','DIBLOKIR') NOT NULL DEFAULT 'BELUM_VERIF',
  `alasan_penolakan` text,
  `tanggal_terverifikasi` timestamp NULL DEFAULT NULL,
  `tanggal_tagih_bulanan` int DEFAULT NULL,
  `versi_sesi` int NOT NULL DEFAULT '1',
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `dihapus_pada` timestamp NULL DEFAULT NULL,
  `id_eksternal` varchar(64) DEFAULT NULL,
  `program_studi` varchar(100) DEFAULT NULL,
  `jabatan` varchar(50) DEFAULT NULL,
  `id_mahasiswa_induk` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pengguna_email` (`email`),
  UNIQUE KEY `uq_pengguna_no_hp` (`no_hp`),
  UNIQUE KEY `uq_pengguna_nik` (`nik`),
  UNIQUE KEY `uq_pengguna_nim` (`nim`),
  UNIQUE KEY `uq_pengguna_external_id` (`id_eksternal`),
  CONSTRAINT `pengguna_chk_1` CHECK (((`tanggal_tagih_bulanan` is null) or ((`tanggal_tagih_bulanan` >= 1) and (`tanggal_tagih_bulanan` <= 28)))),
  CONSTRAINT `pengguna_chk_2` CHECK ((`versi_sesi` >= 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 3. Dompet digital anggota (saldo aktif, tertahan, jaminan, simpanan wajib)
CREATE TABLE IF NOT EXISTS `dompet` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_pengguna` int NOT NULL,
  `saldo_aktif` decimal(15,2) NOT NULL DEFAULT '0.00',
  `saldo_tertahan` decimal(15,2) NOT NULL DEFAULT '0.00',
  `uang_jaminan` decimal(15,2) NOT NULL DEFAULT '0.00',
  `simpanan_wajib` decimal(15,2) NOT NULL DEFAULT '0.00',
  `tunggakan_iuran` decimal(15,2) NOT NULL DEFAULT '0.00',
  `dibekukan` tinyint(1) NOT NULL DEFAULT '0',
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `dihapus_pada` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_dompet_id_pengguna` (`id_pengguna`),
  CONSTRAINT `dompet_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `dompet_chk_1` CHECK ((`saldo_aktif` >= 0)),
  CONSTRAINT `dompet_chk_2` CHECK ((`saldo_tertahan` >= 0)),
  CONSTRAINT `dompet_chk_3` CHECK ((`uang_jaminan` >= 0)),
  CONSTRAINT `dompet_chk_4` CHECK ((`simpanan_wajib` >= 0)),
  CONSTRAINT `dompet_chk_5` CHECK ((`tunggakan_iuran` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 4. Riwayat mutasi dompet (buku besar)
CREATE TABLE IF NOT EXISTS `mutasi_dompet` (
  `id` int NOT NULL AUTO_INCREMENT,
  `kode_mutasi` varchar(50) NOT NULL,
  `id_dompet` int NOT NULL,
  `jenis_kantong` enum('SALDO_AKTIF','TERTAHAN','JAMINAN','SIMPANAN_WAJIB','TUNGGAKAN') NOT NULL,
  `arah_dana` enum('MASUK','KELUAR') NOT NULL,
  `nominal` decimal(15,2) NOT NULL,
  `saldo_sebelum` decimal(15,2) NOT NULL,
  `saldo_sesudah` decimal(15,2) NOT NULL,
  `sumber_transaksi` enum('JAMINAN_AWAL','TOPUP','TARIK_SALDO','BELANJA','CAIR_JUALAN','IURAN_BULANAN','CAIR_PINJAMAN','BAYAR_PINJAMAN','RESIGN') NOT NULL,
  `id_referensi` int DEFAULT NULL,
  `keterangan` varchar(255) DEFAULT NULL,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mutasi_dompet_kode` (`kode_mutasi`),
  KEY `id_dompet` (`id_dompet`),
  CONSTRAINT `mutasi_dompet_ibfk_1` FOREIGN KEY (`id_dompet`) REFERENCES `dompet` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `mutasi_dompet_chk_1` CHECK ((`nominal` > 0)),
  CONSTRAINT `mutasi_dompet_chk_2` CHECK ((`saldo_sebelum` >= 0)),
  CONSTRAINT `mutasi_dompet_chk_3` CHECK ((`saldo_sesudah` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 5. Pengajuan top up, penarikan, dan pencairan jaminan
CREATE TABLE IF NOT EXISTS `pengajuan_saldo` (
  `id` int NOT NULL AUTO_INCREMENT,
  `kode_pengajuan` varchar(50) NOT NULL,
  `id_pengguna` int NOT NULL,
  `jenis_pengajuan` enum('TOPUP','TARIK_SALDO','TARIK_JAMINAN_RESIGN') NOT NULL,
  `nominal_pengajuan` decimal(15,2) NOT NULL,
  `potongan_pinalti` decimal(15,2) NOT NULL DEFAULT '0.00',
  `potongan_tunggakan` decimal(15,2) NOT NULL DEFAULT '0.00',
  `nominal_bersih` decimal(15,2) NOT NULL,
  `nama_bank` varchar(100) DEFAULT NULL,
  `nomor_rekening` varchar(50) DEFAULT NULL,
  `nama_pemilik_rekening` varchar(150) DEFAULT NULL,
  `bukti_transfer` varchar(255) DEFAULT NULL,
  `status` enum('MENUNGGU','DISETUJUI','DITOLAK') NOT NULL DEFAULT 'MENUNGGU',
  `diverifikasi_oleh` int DEFAULT NULL,
  `waktu_verifikasi` timestamp NULL DEFAULT NULL,
  `alasan_penolakan` text,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `dihapus_pada` timestamp NULL DEFAULT NULL,
  `id_eksternal` varchar(64) DEFAULT NULL,
  `metode` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pengajuan_saldo_kode` (`kode_pengajuan`),
  UNIQUE KEY `uq_pengajuan_saldo_external_id` (`id_eksternal`),
  KEY `id_pengguna` (`id_pengguna`),
  KEY `diverifikasi_oleh` (`diverifikasi_oleh`),
  CONSTRAINT `pengajuan_saldo_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `pengajuan_saldo_ibfk_2` FOREIGN KEY (`diverifikasi_oleh`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `pengajuan_saldo_chk_1` CHECK ((`nominal_pengajuan` > 0)),
  CONSTRAINT `pengajuan_saldo_chk_2` CHECK ((`potongan_pinalti` >= 0)),
  CONSTRAINT `pengajuan_saldo_chk_3` CHECK ((`potongan_tunggakan` >= 0)),
  CONSTRAINT `pengajuan_saldo_chk_4` CHECK ((`nominal_bersih` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 7. Ringkasan kas koperasi (satu baris, id = 1)
CREATE TABLE IF NOT EXISTS `kas_koperasi` (
  `id` int NOT NULL,
  `total_uang_jaminan` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_simpanan_wajib` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_pinjaman_aktif` decimal(15,2) NOT NULL DEFAULT '0.00',
  `pendapatan_admin` decimal(15,2) NOT NULL DEFAULT '0.00',
  `pendapatan_bunga` decimal(15,2) NOT NULL DEFAULT '0.00',
  `pendapatan_pinalti` decimal(15,2) NOT NULL DEFAULT '0.00',
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `kas_koperasi_chk_1` CHECK ((`id` = 1)),
  CONSTRAINT `kas_koperasi_chk_2` CHECK ((`total_uang_jaminan` >= 0)),
  CONSTRAINT `kas_koperasi_chk_3` CHECK ((`total_simpanan_wajib` >= 0)),
  CONSTRAINT `kas_koperasi_chk_4` CHECK ((`total_pinjaman_aktif` >= 0)),
  CONSTRAINT `kas_koperasi_chk_5` CHECK ((`pendapatan_admin` >= 0)),
  CONSTRAINT `kas_koperasi_chk_6` CHECK ((`pendapatan_bunga` >= 0)),
  CONSTRAINT `kas_koperasi_chk_7` CHECK ((`pendapatan_pinalti` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 8. Pengaturan sistem koperasi (satu baris, id = 1)
CREATE TABLE IF NOT EXISTS `pengaturan_sistem` (
  `id` int NOT NULL,
  `nama_koperasi` varchar(150) NOT NULL DEFAULT 'KoperasiKita',
  `institusi` varchar(150) DEFAULT NULL,
  `email` varchar(150) DEFAULT NULL,
  `telepon` varchar(20) DEFAULT NULL,
  `alamat` text,
  `simpanan_pokok` decimal(15,2) NOT NULL DEFAULT '0.00',
  `simpanan_wajib` decimal(15,2) NOT NULL DEFAULT '0.00',
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `pajak_bulanan` decimal(15,2) NOT NULL DEFAULT '10000.00',
  PRIMARY KEY (`id`),
  CONSTRAINT `pengaturan_sistem_chk_1` CHECK ((`id` = 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 9. Data induk mahasiswa kampus (validasi registrasi)
CREATE TABLE IF NOT EXISTS `mahasiswa_induk` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nim` varchar(30) NOT NULL,
  `email_kampus` varchar(150) NOT NULL,
  `nama_lengkap` varchar(150) NOT NULL,
  `program_studi` varchar(100) NOT NULL,
  `angkatan` int NOT NULL,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mahasiswa_induk_nim` (`nim`),
  UNIQUE KEY `uq_mahasiswa_induk_email` (`email_kampus`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 10. Produk, jasa, barang bekas, dan sewa alat marketplace
CREATE TABLE IF NOT EXISTS `produk_marketplace` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_penjual` int NOT NULL,
  `kategori` enum('MAKANAN_PRODUK','JASA_SKILL','BARANG_BEKAS','SEWA_ALAT') NOT NULL,
  `nama_produk` varchar(200) NOT NULL,
  `deskripsi` text,
  `harga` decimal(15,2) NOT NULL,
  `satuan_harga` enum('PER_ITEM','PER_JAM','PER_HARI','PER_PAKET') NOT NULL,
  `stok` int NOT NULL DEFAULT '0',
  `deposit_sewa` decimal(15,2) DEFAULT '0.00',
  `adalah_po_festival` tinyint(1) NOT NULL DEFAULT '0',
  `batas_waktu_po` timestamp NULL DEFAULT NULL,
  `foto_produk` varchar(255) DEFAULT NULL,
  `status` enum('AKTIF','HABIS','DIARSIPKAN','DITURUNKAN_ADMIN') NOT NULL DEFAULT 'AKTIF',
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `dihapus_pada` timestamp NULL DEFAULT NULL,
  `id_eksternal` varchar(64) DEFAULT NULL,
  `id_lapak` int DEFAULT NULL,
  `gambar_url` varchar(255) DEFAULT NULL,
  `kategori_ui` varchar(50) NOT NULL DEFAULT 'Lainnya',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_produk_external_id` (`id_eksternal`),
  KEY `id_penjual` (`id_penjual`),
  KEY `id_lapak` (`id_lapak`),
  CONSTRAINT `produk_marketplace_ibfk_1` FOREIGN KEY (`id_penjual`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `produk_marketplace_ibfk_2` FOREIGN KEY (`id_lapak`) REFERENCES `lapak` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `produk_marketplace_chk_1` CHECK ((`harga` >= 0)),
  CONSTRAINT `produk_marketplace_chk_2` CHECK ((`stok` >= 0)),
  CONSTRAINT `produk_marketplace_chk_3` CHECK (((`deposit_sewa` is null) or (`deposit_sewa` >= 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 11. Lapak atau toko milik penjual
CREATE TABLE IF NOT EXISTS `lapak` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_eksternal` varchar(64) NOT NULL,
  `id_pengguna` int NOT NULL,
  `nama_lapak` varchar(150) NOT NULL,
  `status` enum('Aktif','Nonaktif') NOT NULL DEFAULT 'Aktif',
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `dihapus_pada` timestamp NULL DEFAULT NULL,
  `deskripsi` text,
  `whatsapp` varchar(20) DEFAULT NULL,
  `kategori` varchar(50) NOT NULL DEFAULT 'Lainnya',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_lapak_external_id` (`id_eksternal`),
  KEY `id_pengguna` (`id_pengguna`),
  CONSTRAINT `lapak_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 12. Acara atau event koperasi kampus
CREATE TABLE IF NOT EXISTS `acara_kampus` (
  `id` int NOT NULL AUTO_INCREMENT,
  `judul` varchar(150) NOT NULL,
  `deskripsi` text,
  `tanggal_acara` date NOT NULL,
  `lokasi` varchar(150) NOT NULL,
  `kuota` int NOT NULL DEFAULT '0',
  `status` enum('active','closed') NOT NULL DEFAULT 'active',
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  CONSTRAINT `acara_kampus_chk_1` CHECK ((`kuota` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 13. Pendaftaran tenant pada acara kampus
CREATE TABLE IF NOT EXISTS `tenant_event` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_acara` int NOT NULL,
  `id_pengguna` int NOT NULL,
  `nama_booth` varchar(150) NOT NULL,
  `kategori` varchar(50) NOT NULL DEFAULT 'Event Tenant',
  `ringkasan_produk` text,
  `catatan` text,
  `status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `catatan_admin` text,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `id_acara` (`id_acara`),
  KEY `id_pengguna` (`id_pengguna`),
  CONSTRAINT `tenant_event_ibfk_1` FOREIGN KEY (`id_acara`) REFERENCES `acara_kampus` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `tenant_event_ibfk_2` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 17. Pengajuan dana darurat mahasiswa
CREATE TABLE IF NOT EXISTS `pinjaman_darurat` (
  `id` int NOT NULL AUTO_INCREMENT,
  `kode` varchar(50) NOT NULL,
  `id_pengguna` int NOT NULL,
  `pokok_pinjaman` decimal(15,2) NOT NULL,
  `biaya_admin` decimal(15,2) NOT NULL,
  `jumlah_dicairkan` decimal(15,2) NOT NULL,
  `total_pengembalian` decimal(15,2) NOT NULL,
  `tujuan` text NOT NULL,
  `rekening_pencairan` varchar(150) NOT NULL,
  `tanggal_jatuh_tempo` date NOT NULL,
  `status` enum('pending','approved','disbursed','repaid','rejected') NOT NULL DEFAULT 'pending',
  `catatan_admin` text,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pinjaman_darurat_code` (`kode`),
  KEY `id_pengguna` (`id_pengguna`),
  CONSTRAINT `pinjaman_darurat_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `pinjaman_darurat_chk_1` CHECK ((`pokok_pinjaman` > 0)),
  CONSTRAINT `pinjaman_darurat_chk_2` CHECK ((`biaya_admin` >= 0)),
  CONSTRAINT `pinjaman_darurat_chk_3` CHECK ((`jumlah_dicairkan` >= 0)),
  CONSTRAINT `pinjaman_darurat_chk_4` CHECK ((`total_pengembalian` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 18. Permintaan reset kata sandi (kode OTP)
CREATE TABLE IF NOT EXISTS `reset_kata_sandi` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_pengguna` int NOT NULL,
  `email` varchar(150) NOT NULL,
  `hash_otp` varchar(255) NOT NULL,
  `percobaan` int NOT NULL DEFAULT '0',
  `kedaluwarsa_pada` datetime NOT NULL,
  `sudah_dipakai` tinyint(1) NOT NULL DEFAULT '0',
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_reset_kata_sandi_email` (`email`),
  KEY `id_pengguna` (`id_pengguna`),
  CONSTRAINT `reset_kata_sandi_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 19. Permintaan top up saldo dompet
CREATE TABLE IF NOT EXISTS `topup_dompet` (
  `id` int NOT NULL AUTO_INCREMENT,
  `kode` varchar(50) NOT NULL,
  `id_pengguna` int NOT NULL,
  `nominal` decimal(15,2) NOT NULL,
  `status` enum('pending','confirmed','rejected') NOT NULL DEFAULT 'pending',
  `hash_otp` varchar(255) NOT NULL,
  `percobaan` int NOT NULL DEFAULT '0',
  `kedaluwarsa_pada` datetime NOT NULL,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `dikonfirmasi_pada` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_topup_dompet_code` (`kode`),
  KEY `id_pengguna` (`id_pengguna`),
  CONSTRAINT `topup_dompet_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `topup_dompet_chk_1` CHECK ((`nominal` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 20. Item keranjang belanja mahasiswa
CREATE TABLE IF NOT EXISTS `item_keranjang` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_eksternal` varchar(36) NOT NULL,
  `id_pengguna` int NOT NULL,
  `id_produk` int NOT NULL,
  `jumlah` int NOT NULL DEFAULT '1',
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_keranjang_user_produk` (`id_pengguna`,`id_produk`),
  UNIQUE KEY `uq_keranjang_external` (`id_eksternal`),
  KEY `id_produk` (`id_produk`),
  CONSTRAINT `item_keranjang_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `item_keranjang_ibfk_2` FOREIGN KEY (`id_produk`) REFERENCES `produk_marketplace` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 21. Pesanan marketplace dan sewa alat
CREATE TABLE IF NOT EXISTS `pesanan_marketplace` (
  `id` int NOT NULL AUTO_INCREMENT,
  `kode_pesanan` varchar(50) NOT NULL,
  `id_pembeli` int NOT NULL,
  `id_penjual` int NOT NULL,
  `total_bayar` decimal(15,2) NOT NULL,
  `komisi_koperasi` decimal(15,2) NOT NULL DEFAULT '0.00',
  `status` enum('DIBAYAR_TERTAHAN','DIPROSES','DIKIRIM_ATAU_DISEWA','SELESAI','SENGKETA','DIKEMBALIKAN','DIBATALKAN') NOT NULL,
  `catatan_pembeli` text,
  `mulai_sewa` timestamp NULL DEFAULT NULL,
  `selesai_sewa` timestamp NULL DEFAULT NULL,
  `waktu_selesai` timestamp NULL DEFAULT NULL,
  `batas_rilis_otomatis` timestamp NULL DEFAULT NULL,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `dihapus_pada` timestamp NULL DEFAULT NULL,
  `id_eksternal` varchar(64) DEFAULT NULL,
  `escrow_status` varchar(20) NOT NULL DEFAULT 'Ditahan',
  `metode_pembayaran` varchar(20) NOT NULL DEFAULT 'transfer',
  `bukti_transfer_url` varchar(255) DEFAULT NULL,
  `status_pesanan` varchar(30) NOT NULL DEFAULT 'pending_payment',
  `dibayar_pada` datetime DEFAULT NULL,
  `referensi_pembayaran` varchar(100) DEFAULT NULL,
  `dana_penjual_dikreditkan` tinyint(1) NOT NULL DEFAULT '0',
  `metode_pengambilan` varchar(30) NOT NULL DEFAULT 'Ambil di lapak',
  `lokasi_ambil` varchar(150) DEFAULT NULL,
  `jam_ambil` varchar(30) DEFAULT NULL,
  `grup_pembayaran` varchar(64) DEFAULT NULL,
  `log_dibatalkan_dihapus` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pesanan_marketplace_kode` (`kode_pesanan`),
  UNIQUE KEY `uq_pesanan_external_id` (`id_eksternal`),
  KEY `idx_pesanan_grup` (`grup_pembayaran`),
  KEY `id_pembeli` (`id_pembeli`),
  KEY `id_penjual` (`id_penjual`),
  CONSTRAINT `pesanan_marketplace_ibfk_1` FOREIGN KEY (`id_pembeli`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `pesanan_marketplace_ibfk_2` FOREIGN KEY (`id_penjual`) REFERENCES `pengguna` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `pesanan_marketplace_chk_1` CHECK ((`total_bayar` >= 0)),
  CONSTRAINT `pesanan_marketplace_chk_2` CHECK ((`komisi_koperasi` >= 0)),
  CONSTRAINT `pesanan_marketplace_chk_3` CHECK (((`selesai_sewa` is null) or (`mulai_sewa` is null) or (`selesai_sewa` >= `mulai_sewa`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 22. Rincian item pada pesanan
CREATE TABLE IF NOT EXISTS `detail_pesanan_marketplace` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_pesanan` int NOT NULL,
  `id_produk` int NOT NULL,
  `nama_produk_saat_beli` varchar(200) NOT NULL,
  `harga_satuan_saat_beli` decimal(15,2) NOT NULL,
  `jumlah` int NOT NULL,
  `durasi_sewa` int DEFAULT NULL,
  `subtotal` decimal(15,2) NOT NULL,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `diubah_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `dihapus_pada` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `id_pesanan` (`id_pesanan`),
  KEY `id_produk` (`id_produk`),
  CONSTRAINT `detail_pesanan_marketplace_ibfk_1` FOREIGN KEY (`id_pesanan`) REFERENCES `pesanan_marketplace` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `detail_pesanan_marketplace_ibfk_2` FOREIGN KEY (`id_produk`) REFERENCES `produk_marketplace` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `detail_pesanan_marketplace_chk_1` CHECK ((`harga_satuan_saat_beli` >= 0)),
  CONSTRAINT `detail_pesanan_marketplace_chk_2` CHECK ((`jumlah` > 0)),
  CONSTRAINT `detail_pesanan_marketplace_chk_3` CHECK (((`durasi_sewa` is null) or (`durasi_sewa` > 0))),
  CONSTRAINT `detail_pesanan_marketplace_chk_4` CHECK ((`subtotal` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 25. Pajak bulanan aplikasi koperasi
CREATE TABLE IF NOT EXISTS `pajak_bulanan` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_pengguna` int NOT NULL,
  `periode` char(7) NOT NULL,
  `nominal` decimal(15,2) NOT NULL,
  `status` enum('unpaid','paid') NOT NULL DEFAULT 'unpaid',
  `jatuh_tempo` date NOT NULL,
  `dibayar_pada` timestamp NULL DEFAULT NULL,
  `referensi` varchar(100) DEFAULT NULL,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pajak_user_periode` (`id_pengguna`,`periode`),
  CONSTRAINT `pajak_bulanan_ibfk_1` FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `pajak_bulanan_chk_1` CHECK ((`nominal` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- 26. Catatan aktivitas sistem (audit)
CREATE TABLE IF NOT EXISTS `log_aktivitas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_pelaku` int DEFAULT NULL,
  `peran_pelaku` varchar(50) NOT NULL,
  `jenis_aksi` varchar(100) NOT NULL,
  `nama_tabel` varchar(100) NOT NULL,
  `id_data` int NOT NULL,
  `data_sebelum` json DEFAULT NULL,
  `data_sesudah` json DEFAULT NULL,
  `alamat_ip` varchar(45) DEFAULT NULL,
  `info_perangkat` varchar(255) DEFAULT NULL,
  `dibuat_pada` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `id_eksternal` varchar(64) DEFAULT NULL,
  `keterangan` text,
  `status` varchar(20) NOT NULL DEFAULT 'Berhasil',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_log_external_id` (`id_eksternal`),
  KEY `id_pelaku` (`id_pelaku`),
  CONSTRAINT `log_aktivitas_ibfk_1` FOREIGN KEY (`id_pelaku`) REFERENCES `pengguna` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `log_aktivitas_chk_1` CHECK ((`id_data` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS = 1;
