/**
 * Setup skema & data demo Koperasi Mahasiswa.
 *
 * Menjalankan:
 *   1. membuat database + menjalankan databases/schema.sql bila belum ada
 *   2. seed data demo dari databases/seed-v2.sql (idempotent)
 *
 * Jalankan: node scripts/setup-v2.js
 */

require("dotenv").config({ quiet: true });

const path = require("node:path");
const fs = require("node:fs");
const mysql = require("mysql2/promise");

const ROOT = path.resolve(__dirname, "..");
const DB = process.env.DB_NAME || "db_koperasi_kampus";

const base = {
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
};

async function databaseExists(connection) {
  const [rows] = await connection.query(
    "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?",
    [DB]
  );
  return rows.length > 0;
}

/*
 * Database lama masih memakai sebagian nama kolom Inggris.
 * Fungsi ini menyelaraskannya ke nama Indonesia yang dipakai schema.sql
 * tanpa menghapus data.
 */
const RENAME_KOLOM = {
  pengguna: [
    ["external_id", "id_eksternal"],
    ["master_student_id", "id_mahasiswa_induk"],
  ],
  mahasiswa_induk: [
    ["campus_email", "email_kampus"],
    ["full_name", "nama_lengkap"],
    ["major", "program_studi"],
  ],
  acara_kampus: [
    ["title", "judul"],
    ["description", "deskripsi"],
    ["event_date", "tanggal_acara"],
    ["location", "lokasi"],
    ["quota", "kuota"],
  ],
  tenant_event: [
    ["event_id", "id_acara"],
    ["user_id", "id_pengguna"],
    ["booth_name", "nama_booth"],
    ["category", "kategori"],
    ["product_summary", "ringkasan_produk"],
    ["notes", "catatan"],
    ["admin_note", "catatan_admin"],
  ],
  pinjaman_darurat: [
    ["code", "kode"],
    ["user_id", "id_pengguna"],
    ["principal_amount", "pokok_pinjaman"],
    ["admin_fee", "biaya_admin"],
    ["disbursed_amount", "jumlah_dicairkan"],
    ["repayment_amount", "total_pengembalian"],
    ["purpose", "tujuan"],
    ["disbursement_account", "rekening_pencairan"],
    ["due_date", "tanggal_jatuh_tempo"],
    ["admin_note", "catatan_admin"],
  ],
  topup_dompet: [
    ["code", "kode"],
    ["user_id", "id_pengguna"],
    ["otp_hash", "hash_otp"],
    ["attempts", "percobaan"],
    ["expires_at", "kedaluwarsa_pada"],
    ["confirmed_at", "dikonfirmasi_pada"],
  ],
  reset_kata_sandi: [
    ["user_id", "id_pengguna"],
    ["otp_hash", "hash_otp"],
    ["attempts", "percobaan"],
    ["expires_at", "kedaluwarsa_pada"],
    ["used", "sudah_dipakai"],
  ],
  item_keranjang: [
    ["external_id", "id_eksternal"],
    ["user_id", "id_pengguna"],
    ["produk_id", "id_produk"],
  ],
  pajak_bulanan: [
    ["user_id", "id_pengguna"],
    ["paid_at", "dibayar_pada"],
  ],
  lapak: [["external_id", "id_eksternal"]],
  log_aktivitas: [["external_id", "id_eksternal"]],
  pengajuan_saldo: [["external_id", "id_eksternal"]],
  pesanan_marketplace: [["external_id", "id_eksternal"]],
  pinjaman: [["external_id", "id_eksternal"]],
  produk_marketplace: [["external_id", "id_eksternal"]],
  riwayat_transaksi: [["external_id", "id_eksternal"]],
  simpanan_anggota: [["external_id", "id_eksternal"]],
};

async function migrasiKolom(connection) {
  let jumlah = 0;

  /* Check constraint harus dilepas sementara saat kolomnya diganti nama. */
  const CHECK_BARU = {
    acara_kampus: [["acara_kampus_chk_1", "CHECK (`kuota` >= 0)"]],
    pinjaman_darurat: [
      ["pinjaman_darurat_chk_1", "CHECK (`pokok_pinjaman` > 0)"],
      ["pinjaman_darurat_chk_2", "CHECK (`biaya_admin` >= 0)"],
      ["pinjaman_darurat_chk_3", "CHECK (`jumlah_dicairkan` >= 0)"],
      ["pinjaman_darurat_chk_4", "CHECK (`total_pengembalian` >= 0)"],
    ],
  };

  async function adaConstraint(tabel, nama) {
    const [rows] = await connection.query(
      `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
      [DB, tabel, nama]
    );
    return rows.length > 0;
  }

  for (const [tabel, daftar] of Object.entries(RENAME_KOLOM)) {
    const [rows] = await connection.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
      [DB, tabel]
    );

    if (rows.length === 0) continue;

    const kolom = new Set(rows.map((row) => row.COLUMN_NAME));
    const checks = CHECK_BARU[tabel] || [];

    for (const [nama] of checks) {
      if (await adaConstraint(tabel, nama)) {
        await connection.query(`ALTER TABLE \`${tabel}\` DROP CHECK \`${nama}\``);
      }
    }

    for (const [lama, baru] of daftar) {
      if (!kolom.has(lama) || kolom.has(baru)) continue;

      await connection.query(
        `ALTER TABLE \`${tabel}\` RENAME COLUMN \`${lama}\` TO \`${baru}\``
      );
      console.log(`  ${tabel}.${lama} -> ${baru}`);
      jumlah += 1;
    }

    for (const [nama, aturan] of checks) {
      if (!(await adaConstraint(tabel, nama))) {
        await connection.query(
          `ALTER TABLE \`${tabel}\` ADD CONSTRAINT \`${nama}\` ${aturan}`
        );
      }
    }
  }

  if (jumlah === 0) {
    console.log("Nama kolom database sudah selaras.");
  }
}

/*
 * Kolom yang ditambahkan setelah skema awal (untuk database yang sudah ada).
 * Aman dijalankan berulang: hanya menambah kolom bila belum ada.
 */
const KOLOM_TAMBAHAN = [
  [
    "pesanan_marketplace",
    "log_dibatalkan_dihapus",
    "tinyint(1) NOT NULL DEFAULT '0'",
  ],
];

async function pastikanKolom(connection) {
  for (const [tabel, kolom, definisi] of KOLOM_TAMBAHAN) {
    const [rows] = await connection.query(
      `SELECT COLUMN_NAME FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [DB, tabel, kolom]
    );

    if (rows.length === 0) {
      await connection.query(
        `ALTER TABLE \`${tabel}\` ADD COLUMN \`${kolom}\` ${definisi}`
      );
      console.log(`  + ${tabel}.${kolom}`);
    }
  }
}

async function main() {
  let connection = await mysql.createConnection({ ...base, multipleStatements: true });

  if (!(await databaseExists(connection))) {
    console.log(`Database ${DB} belum ada, membuat dari databases/schema.sql ...`);
    await connection.query(`CREATE DATABASE \`${DB}\``);
    await connection.query(`USE \`${DB}\``);
    const schemaSql = fs
      .readFileSync(path.join(ROOT, "databases", "schema.sql"), "utf8")
      .replace(/^\uFEFF/, "");
    await connection.query(schemaSql);
    console.log("Skema selesai dibuat.");
  }

  await connection.query(`USE \`${DB}\``);

  /* ================= MIGRASI NAMA KOLOM ================= */
  console.log("Menyelaraskan nama kolom database ...");
  await migrasiKolom(connection);
  await pastikanKolom(connection);

  /* ================= SEED ================= */
  if (process.argv.includes("--no-seed")) {
    console.log("Mode --no-seed: melewati impor data demo.");
  } else {
    /* Sumber tunggal data demo: databases/seed-v2.sql (idempotent). */
    const seedPath = path.join(ROOT, "databases", "seed-v2.sql");
    const seedSql = fs
      .readFileSync(seedPath, "utf8")
      .replace(/^\uFEFF/, "")
      .replace(/\/\*M!999999[^*]*\*\//g, "");
    console.log("Mengimpor data demo databases/seed-v2.sql ...");
    await connection.query(seedSql);
    console.log("Data demo selesai diimpor.");
  }

  const [tables] = await connection.query(`SHOW TABLES FROM \`${DB}\``);
  console.log("Selesai. Total tabel:", tables.length);
  await connection.end();
}

main().catch((error) => {
  console.error("Gagal menyiapkan database v2:", error);
  process.exit(1);
});
