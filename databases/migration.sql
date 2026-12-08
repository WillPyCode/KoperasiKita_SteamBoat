-- Migrasi pendukung integrasi frontend-backend KoperasiKita
USE db_koperasi_kampus;

-- Kolom identitas publik & data tambahan pada pengguna
ALTER TABLE pengguna
    ADD COLUMN external_id VARCHAR(64) NULL,
    ADD COLUMN program_studi VARCHAR(100) NULL,
    ADD COLUMN jabatan VARCHAR(50) NULL,
    ADD UNIQUE KEY uq_pengguna_external_id (external_id);

-- Kolom pendukung pengajuan saldo
ALTER TABLE pengajuan_saldo
    ADD COLUMN external_id VARCHAR(64) NULL,
    ADD COLUMN metode VARCHAR(50) NULL,
    ADD UNIQUE KEY uq_pengajuan_saldo_external_id (external_id);

-- Kolom pendukung pinjaman
ALTER TABLE pinjaman
    ADD COLUMN external_id VARCHAR(64) NULL,
    ADD COLUMN jenis_pinjaman VARCHAR(50) NULL,
    ADD COLUMN status_ui VARCHAR(20) NOT NULL DEFAULT 'Menunggu',
    ADD UNIQUE KEY uq_pinjaman_external_id (external_id);

-- Kolom pendukung produk marketplace
ALTER TABLE produk_marketplace
    ADD COLUMN external_id VARCHAR(64) NULL,
    ADD UNIQUE KEY uq_produk_external_id (external_id);

-- Kolom pendukung pesanan marketplace
ALTER TABLE pesanan_marketplace
    ADD COLUMN external_id VARCHAR(64) NULL,
    ADD COLUMN escrow_status VARCHAR(20) NOT NULL DEFAULT 'Ditahan',
    ADD UNIQUE KEY uq_pesanan_external_id (external_id);

-- Kolom pendukung audit log
ALTER TABLE log_aktivitas
    ADD COLUMN external_id VARCHAR(64) NULL,
    ADD COLUMN keterangan TEXT NULL,
    ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'Berhasil',
    ADD UNIQUE KEY uq_log_external_id (external_id);

-- Buku simpanan anggota
CREATE TABLE simpanan_anggota (
    id INT AUTO_INCREMENT,
    external_id VARCHAR(64) NOT NULL,
    id_pengguna INT NOT NULL,
    jenis ENUM('Simpanan Pokok', 'Simpanan Wajib', 'Simpanan Sukarela') NOT NULL,
    nominal DECIMAL(15,2) NOT NULL,
    tanggal DATE NOT NULL,
    keterangan VARCHAR(255) NULL,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    diubah_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    dihapus_pada TIMESTAMP NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_simpanan_external_id (external_id),
    FOREIGN KEY (id_pengguna)
        REFERENCES pengguna(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CHECK (nominal > 0)
) ENGINE=InnoDB;

-- Lapak marketplace
CREATE TABLE lapak (
    id INT AUTO_INCREMENT,
    external_id VARCHAR(64) NOT NULL,
    id_pengguna INT NOT NULL,
    nama_lapak VARCHAR(150) NOT NULL,
    status ENUM('Aktif', 'Nonaktif') NOT NULL DEFAULT 'Aktif',
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    diubah_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    dihapus_pada TIMESTAMP NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_lapak_external_id (external_id),
    FOREIGN KEY (id_pengguna)
        REFERENCES pengguna(id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Hubungan produk ke lapak
ALTER TABLE produk_marketplace
    ADD COLUMN id_lapak INT NULL,
    ADD FOREIGN KEY (id_lapak)
        REFERENCES lapak(id) ON DELETE SET NULL ON UPDATE CASCADE;

-- Riwayat transaksi tampilan admin
CREATE TABLE riwayat_transaksi (
    id INT AUTO_INCREMENT,
    external_id VARCHAR(64) NOT NULL,
    id_pengguna INT NULL,
    nama VARCHAR(150) NOT NULL,
    nim VARCHAR(30) NOT NULL,
    jenis VARCHAR(50) NOT NULL,
    nominal DECIMAL(15,2) NOT NULL,
    tanggal DATE NOT NULL,
    status ENUM('Berhasil', 'Diproses', 'Ditolak') NOT NULL DEFAULT 'Berhasil',
    keterangan VARCHAR(255) NULL,
    dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    dihapus_pada TIMESTAMP NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_riwayat_external_id (external_id),
    FOREIGN KEY (id_pengguna)
        REFERENCES pengguna(id) ON DELETE SET NULL ON UPDATE CASCADE,
    CHECK (nominal > 0)
) ENGINE=InnoDB;

-- Pengaturan sistem koperasi (single row)
CREATE TABLE pengaturan_sistem (
    id INT NOT NULL,
    nama_koperasi VARCHAR(150) NOT NULL DEFAULT 'KoperasiKita',
    institusi VARCHAR(150) NULL,
    email VARCHAR(150) NULL,
    telepon VARCHAR(20) NULL,
    alamat TEXT NULL,
    simpanan_pokok DECIMAL(15,2) NOT NULL DEFAULT 0,
    simpanan_wajib DECIMAL(15,2) NOT NULL DEFAULT 0,
    diubah_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CHECK (id = 1)
) ENGINE=InnoDB;
