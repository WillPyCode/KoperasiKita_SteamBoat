/**
 * Inisialisasi database KoperasiKita:
 * - menjalankan schema.sql
 * - menjalankan migration.sql
 * - mengisi data awal (admin, tier pinjaman, kas, pengaturan)
 *
 * Jalankan: node scripts/setup-database.js
 */

require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

const ROOT = path.resolve(__dirname, "..");

async function run() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    multipleStatements: true,
  });

  const schema = fs.readFileSync(
    path.join(ROOT, "databases", "schema.sql"),
    "utf8"
  );
  const migration = fs.readFileSync(
    path.join(ROOT, "databases", "migration.sql"),
    "utf8"
  );

  console.log("Menjalankan schema.sql...");
  await connection.query(schema);

  console.log("Menjalankan migration.sql...");
  await connection.query(migration);

  await connection.query("USE db_koperasi_kampus");

  /* KAS KOPERASI */
  await connection.query(
    `INSERT INTO kas_koperasi (id) VALUES (1)
     ON DUPLICATE KEY UPDATE id = id`
  );

  /* PENGATURAN SISTEM */
  await connection.query(
    `INSERT INTO pengaturan_sistem
       (id, nama_koperasi, institusi, email, telepon, alamat)
     VALUES (1, 'KoperasiKita', 'Koperasi Mahasiswa & Ekosistem Kampus',
             'admin@koperasikita.id', '', '')
     ON DUPLICATE KEY UPDATE id = id`
  );

  /* TIER PINJAMAN */
  const tiers = [
    [1, "Tier Pemula", 100000, 1000000, 3, 1.0, 5000, 10, 3, 50000, 0],
    [2, "Tier Aktif", 1000001, 3000000, 6, 1.25, 7500, 10, 3, 150000, 1],
    [3, "Tier Lanjutan", 3000001, 10000000, 12, 1.5, 10000, 10, 3, 300000, 1],
  ];

  for (const tier of tiers) {
    await connection.query(
      `INSERT INTO tingkat_pinjaman
        (level_tier, nama_tier, plafon_minimal, plafon_maksimal,
         tenor_maksimal_bulan, bunga_per_bulan, denda_per_hari,
         batas_maksimal_denda, masa_tenggang_hari,
         syarat_simpanan_wajib, syarat_lunas_tier_sebelumnya)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nama_tier = VALUES(nama_tier)`,
      tier
    );
  }

  /* AKUN ADMIN */
  const admins = [
    {
      externalId: "admin-001",
      nama: "Admin Koperasi",
      email: "admin@koperasikita.id",
      telepon: "081000000001",
      password: "admin123",
      peran: "kepala_koperasi",
      jabatan: "Ketua Koperasi",
      nik: "0000000000000001",
    },
    {
      externalId: "admin-002",
      nama: "Bendahara Koperasi",
      email: "admin2@koperasikita.id",
      telepon: "081000000002",
      password: "admin12345",
      peran: "admin_aplikasi",
      jabatan: "Bendahara",
      nik: "0000000000000002",
    },
  ];

  for (const admin of admins) {
    const [rows] = await connection.query(
      "SELECT id FROM pengguna WHERE email = ? LIMIT 1",
      [admin.email]
    );

    if (rows.length > 0) {
      console.log(`Admin ${admin.email} sudah ada, dilewati.`);
      continue;
    }

    const hash = await bcrypt.hash(admin.password, 10);

    const [result] = await connection.query(
      `INSERT INTO pengguna
        (external_id, nama_lengkap, email, kata_sandi, no_hp,
         peran, kategori_akun, nik, status_verifikasi, jabatan,
         tanggal_terverifikasi)
       VALUES (?, ?, ?, ?, ?, ?, 'umum', ?, 'TERVERIFIKASI', ?, NOW())`,
      [
        admin.externalId,
        admin.nama,
        admin.email,
        hash,
        admin.telepon,
        admin.peran,
        admin.nik,
        admin.jabatan,
      ]
    );

    await connection.query(
      `INSERT INTO dompet (id_pengguna) VALUES (?)
       ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna`,
      [result.insertId]
    );

    console.log(`Admin ${admin.email} dibuat.`);
  }

  const [tables] = await connection.query(
    "SHOW TABLES FROM db_koperasi_kampus"
  );

  console.log(
    "Selesai. Tabel:",
    tables.map((row) => Object.values(row)[0]).join(", ")
  );

  await connection.end();
}

run().catch((error) => {
  console.error("Gagal menyiapkan database:", error);
  process.exit(1);
});
