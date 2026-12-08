/**
 * Setup skema & data konsep terbaru Koperasi Mahasiswa.
 *
 * Menjalankan:
 *   1. scripts/setup-database.js bila database belum ada
 *   2. kolom tambahan (master_students, lapak, produk, pesanan)
 *   3. tabel events, event_tenants, emergency_loans
 *   4. seed data realistis
 *
 * Jalankan: node scripts/setup-v2.js
 */

require("dotenv").config();

const path = require("node:path");
const fs = require("node:fs");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");
const { execFileSync } = require("node:child_process");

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

async function ensureColumn(connection, table, column, definition) {
  const [rows] = await connection.query(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [DB, table, column]
  );

  if (rows.length === 0) {
    await connection.query(
      `ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`
    );
    console.log(`  + ${table}.${column}`);
  }
}

async function main() {
  let connection = await mysql.createConnection({ ...base, multipleStatements: true });

  if (!(await databaseExists(connection))) {
    console.log("Database belum ada, menjalankan setup-database.js ...");
    connection.end();
    execFileSync(process.execPath, [path.join(ROOT, "scripts", "setup-database.js")], {
      stdio: "inherit",
      cwd: ROOT,
    });
    connection = await mysql.createConnection({ ...base, multipleStatements: true });
  }

  await connection.query(`USE \`${DB}\``);

  console.log("Menambahkan kolom konsep terbaru ...");
  await ensureColumn(connection, "pengguna", "master_student_id", "INT NULL");
  await ensureColumn(connection, "lapak", "deskripsi", "TEXT NULL");
  await ensureColumn(connection, "lapak", "whatsapp", "VARCHAR(20) NULL");
  await ensureColumn(connection, "lapak", "kategori", "VARCHAR(50) NOT NULL DEFAULT 'Lainnya'");
  await ensureColumn(connection, "produk_marketplace", "gambar_url", "VARCHAR(255) NULL");
  await ensureColumn(connection, "produk_marketplace", "kategori_ui", "VARCHAR(50) NOT NULL DEFAULT 'Lainnya'");
  await ensureColumn(connection, "pesanan_marketplace", "metode_pembayaran", "VARCHAR(20) NOT NULL DEFAULT 'transfer'");
  await ensureColumn(connection, "pesanan_marketplace", "bukti_transfer_url", "VARCHAR(255) NULL");
  await ensureColumn(connection, "pesanan_marketplace", "status_pesanan", "VARCHAR(30) NOT NULL DEFAULT 'pending_payment'");
  await ensureColumn(connection, "pesanan_marketplace", "dibayar_pada", "DATETIME NULL");
  await ensureColumn(connection, "pesanan_marketplace", "referensi_pembayaran", "VARCHAR(100) NULL");
  await ensureColumn(connection, "pesanan_marketplace", "dana_penjual_dikreditkan", "TINYINT(1) NOT NULL DEFAULT 0");
  await ensureColumn(connection, "pengaturan_sistem", "pajak_bulanan", "DECIMAL(15,2) NOT NULL DEFAULT 10000");
  await ensureColumn(connection, "pesanan_marketplace", "metode_pengambilan", "VARCHAR(30) NOT NULL DEFAULT 'Ambil di lapak'");
  await ensureColumn(connection, "pesanan_marketplace", "lokasi_ambil", "VARCHAR(150) NULL");
  await ensureColumn(connection, "pesanan_marketplace", "jam_ambil", "VARCHAR(30) NULL");

  console.log("Membuat tabel konsep terbaru ...");

  await connection.query(`
    CREATE TABLE IF NOT EXISTS master_students (
      id INT AUTO_INCREMENT,
      nim VARCHAR(30) NOT NULL,
      campus_email VARCHAR(150) NOT NULL,
      full_name VARCHAR(150) NOT NULL,
      major VARCHAR(100) NOT NULL,
      angkatan INT NOT NULL,
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_master_students_nim (nim),
      UNIQUE KEY uq_master_students_email (campus_email)
    ) ENGINE=InnoDB
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS events (
      id INT AUTO_INCREMENT,
      title VARCHAR(150) NOT NULL,
      description TEXT NULL,
      event_date DATE NOT NULL,
      location VARCHAR(150) NOT NULL,
      quota INT NOT NULL DEFAULT 0,
      status ENUM('active', 'closed') NOT NULL DEFAULT 'active',
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      CHECK (quota >= 0)
    ) ENGINE=InnoDB
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS event_tenants (
      id INT AUTO_INCREMENT,
      event_id INT NOT NULL,
      user_id INT NOT NULL,
      booth_name VARCHAR(150) NOT NULL,
      category VARCHAR(50) NOT NULL DEFAULT 'Event Tenant',
      product_summary TEXT NULL,
      notes TEXT NULL,
      status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
      admin_note TEXT NULL,
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      diubah_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE ON UPDATE CASCADE,
      FOREIGN KEY (user_id) REFERENCES pengguna(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS emergency_loans (
      id INT AUTO_INCREMENT,
      code VARCHAR(50) NOT NULL,
      user_id INT NOT NULL,
      principal_amount DECIMAL(15,2) NOT NULL,
      admin_fee DECIMAL(15,2) NOT NULL,
      disbursed_amount DECIMAL(15,2) NOT NULL,
      repayment_amount DECIMAL(15,2) NOT NULL,
      purpose TEXT NOT NULL,
      disbursement_account VARCHAR(150) NOT NULL,
      due_date DATE NOT NULL,
      status ENUM('pending', 'approved', 'disbursed', 'repaid', 'rejected') NOT NULL DEFAULT 'pending',
      admin_note TEXT NULL,
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      diubah_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_emergency_loans_code (code),
      FOREIGN KEY (user_id) REFERENCES pengguna(id) ON DELETE CASCADE ON UPDATE CASCADE,
      CHECK (principal_amount > 0),
      CHECK (admin_fee >= 0),
      CHECK (disbursed_amount >= 0),
      CHECK (repayment_amount >= 0)
    ) ENGINE=InnoDB
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id INT AUTO_INCREMENT,
      user_id INT NOT NULL,
      email VARCHAR(150) NOT NULL,
      otp_hash VARCHAR(255) NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      expires_at DATETIME NOT NULL,
      used TINYINT(1) NOT NULL DEFAULT 0,
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_password_resets_email (email),
      FOREIGN KEY (user_id) REFERENCES pengguna(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS keranjang_item (
      id INT AUTO_INCREMENT,
      external_id VARCHAR(36) NOT NULL,
      user_id INT NOT NULL,
      produk_id INT NOT NULL,
      jumlah INT NOT NULL DEFAULT 1,
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      diubah_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_keranjang_user_produk (user_id, produk_id),
      UNIQUE KEY uq_keranjang_external (external_id),
      FOREIGN KEY (user_id) REFERENCES pengguna(id) ON DELETE CASCADE ON UPDATE CASCADE,
      FOREIGN KEY (produk_id) REFERENCES produk_marketplace(id) ON DELETE CASCADE ON UPDATE CASCADE,
      CHECK (jumlah > 0)
    ) ENGINE=InnoDB
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS wallet_topups (
      id INT AUTO_INCREMENT,
      code VARCHAR(50) NOT NULL,
      user_id INT NOT NULL,
      nominal DECIMAL(15,2) NOT NULL,
      status ENUM('pending', 'confirmed', 'rejected') NOT NULL DEFAULT 'pending',
      otp_hash VARCHAR(255) NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      expires_at DATETIME NOT NULL,
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      confirmed_at DATETIME NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uq_wallet_topups_code (code),
      FOREIGN KEY (user_id) REFERENCES pengguna(id) ON DELETE CASCADE ON UPDATE CASCADE,
      CHECK (nominal > 0)
    ) ENGINE=InnoDB
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS pajak_bulanan (
      id INT AUTO_INCREMENT,
      user_id INT NOT NULL,
      periode CHAR(7) NOT NULL,
      nominal DECIMAL(15,2) NOT NULL,
      status ENUM('unpaid', 'paid') NOT NULL DEFAULT 'unpaid',
      jatuh_tempo DATE NOT NULL,
      paid_at TIMESTAMP NULL,
      referensi VARCHAR(100) NULL,
      dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_pajak_user_periode (user_id, periode),
      FOREIGN KEY (user_id) REFERENCES pengguna(id) ON DELETE CASCADE ON UPDATE CASCADE,
      CHECK (nominal > 0)
    ) ENGINE=InnoDB
  `);

  /* ================= SEED ================= */

  const students = [
    ["2532001", "remansson@student.univ.ac.id", "Remansson", "Teknik Informatika", 2025],
    ["2532002", "jonny.anderson@student.univ.ac.id", "Jonny Anderson", "Teknik Informatika", 2025],
    ["2532003", "wiliam.gautama@student.univ.ac.id", "Wiliam Gautama Yang", "Sistem Informasi", 2025],
    ["2532004", "nia.villocino@student.univ.ac.id", "Nia Benedict Villocino", "Manajemen", 2025],
    ["2532005", "cantika.anandita@student.univ.ac.id", "Cantika Anandita", "Desain Komunikasi Visual", 2026],
    ["2532011", "smoke.test@student.univ.ac.id", "Mahasiswa Uji", "Teknik Informatika", 2026],
  ];

  for (const student of students) {
    await connection.query(
      `INSERT INTO master_students (nim, campus_email, full_name, major, angkatan)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), major = VALUES(major)`,
      student
    );
  }

  await connection.query(
    `INSERT INTO pengaturan_sistem (id, nama_koperasi, institusi, email)
     VALUES (1, 'KoperasiKita', 'Koperasi Mahasiswa & Ekosistem Kampus', 'admin@koperasikita.id')
     ON DUPLICATE KEY UPDATE id = id`
  );

  /* Akun mahasiswa contoh: 2 verified, 2 pending */
  const sampleUsers = [
    { nim: "2532001", email: "remansson@student.univ.ac.id", nama: "Remansson", prodi: "Teknik Informatika", status: "TERVERIFIKASI", hp: "082100000001", nik: "0000000000000101" },
    { nim: "2532002", email: "jonny.anderson@student.univ.ac.id", nama: "Jonny Anderson", prodi: "Teknik Informatika", status: "TERVERIFIKASI", hp: "082100000002", nik: "0000000000000102" },
    { nim: "2532003", email: "wiliam.gautama@student.univ.ac.id", nama: "Wiliam Gautama Yang", prodi: "Sistem Informasi", status: "TERVERIFIKASI", hp: "082100000003", nik: "0000000000000103" },
    { nim: "2532004", email: "nia.villocino@student.univ.ac.id", nama: "Nia Benedict Villocino", prodi: "Manajemen", status: "TERVERIFIKASI", hp: "082100000004", nik: "0000000000000104" },
    { nim: "2532005", email: "cantika.anandita@student.univ.ac.id", nama: "Cantika Anandita", prodi: "Desain Komunikasi Visual", status: "TERVERIFIKASI", hp: "082100000005", nik: "0000000000000105" },
  ];

  const hash = await bcrypt.hash("mahasiswa123", 10);
  const userIds = {};

  for (const user of sampleUsers) {
    const [rows] = await connection.query(
      "SELECT id FROM pengguna WHERE nim = ? OR email = ? LIMIT 1",
      [user.nim, user.email]
    );

    if (rows.length > 0) {
      userIds[user.nim] = rows[0].id;
      continue;
    }

    const [masterRows] = await connection.query(
      "SELECT id FROM master_students WHERE nim = ? LIMIT 1",
      [user.nim]
    );

    const [result] = await connection.query(
      `INSERT INTO pengguna
        (external_id, master_student_id, nama_lengkap, email, kata_sandi, no_hp,
         peran, kategori_akun, nik, nim, program_studi, status_verifikasi,
         tanggal_terverifikasi)
       VALUES (?, ?, ?, ?, ?, ?, 'anggota', 'mahasiswa', ?, ?, ?, ?, ?)`,
      [
        "student-" + user.nim,
        masterRows[0]?.id || null,
        user.nama,
        user.email,
        hash,
        user.hp,
        user.nik,
        user.nim,
        user.prodi,
        user.status,
        user.status === "TERVERIFIKASI" ? new Date() : null,
      ]
    );

    userIds[user.nim] = result.insertId;

    await connection.query(
      "INSERT INTO dompet (id_pengguna, saldo_aktif) VALUES (?, 150000) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
      [result.insertId]
    );
  }

  /* Lapak & produk contoh */
  const lapaks = [
    { nim: "2532001", nama: "Remansson Market", kategori: "Lainnya", deskripsi: "Aneka produk dan jasa mahasiswa.", wa: "082100000001" },
    { nim: "2532002", nama: "Lapak Jonny", kategori: "Makanan", deskripsi: "Makanan dan camilan mahasiswa.", wa: "082100000002" },
    { nim: "2532003", nama: "Wiliam Store", kategori: "Minuman", deskripsi: "Minuman segar dan kebutuhan harian.", wa: "082100000003" },
    { nim: "2532004", nama: "Nia Market", kategori: "Makanan", deskripsi: "Camilan, makanan, dan alat tulis.", wa: "082100000004" },
    { nim: "2532005", nama: "Cantika Collection", kategori: "Fashion", deskripsi: "Fashion, aksesoris, dan kebutuhan harian.", wa: "082100000005" },
  ];

  const lapakIds = {};

  for (const lapak of lapaks) {
    const [rows] = await connection.query(
      "SELECT id FROM lapak WHERE nama_lapak = ? LIMIT 1",
      [lapak.nama]
    );

    if (rows.length > 0) {
      lapakIds[lapak.nim] = rows[0].id;
      continue;
    }

    const [result] = await connection.query(
      `INSERT INTO lapak (external_id, id_pengguna, nama_lapak, deskripsi, whatsapp, kategori, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Aktif')`,
      ["lapak-" + lapak.nim, userIds[lapak.nim], lapak.nama, lapak.deskripsi, lapak.wa, lapak.kategori]
    );

    lapakIds[lapak.nim] = result.insertId;
  }

  const products = [
    { nim: "2532001", nama: "Risoles Ayam", kategori: "Makanan", harga: 5000, stok: 30, gambar: "/products/risoles-ayam.jpg", deskripsi: "Risoles isi ayam pedas, fresh setiap hari." },
    { nim: "2532001", nama: "Nasi Goreng Kampung", kategori: "Makanan", harga: 15000, stok: 20, gambar: "/products/market-34683317.jpg", deskripsi: "Nasi goreng kampung dengan telur dan sayur segar." },
    { nim: "2532001", nama: "Nasi Goreng Spesial", kategori: "Makanan", harga: 18000, stok: 15, gambar: "/products/market-9738983.jpg", deskripsi: "Nasi goreng spesial dengan ayam dan bakso." },
    { nim: "2532001", nama: "Nasi Goreng Seafood", kategori: "Makanan", harga: 22000, stok: 12, gambar: "/products/market-16743486.jpg", deskripsi: "Nasi goreng seafood dengan udang dan cumi." },
    { nim: "2532001", nama: "Mie Goreng Spesial", kategori: "Makanan", harga: 14000, stok: 18, gambar: "/products/market-12188535.jpg", deskripsi: "Mie goreng spesial dengan telur dan sayuran." },

    { nim: "2532002", nama: "Kopi Susu Botol", kategori: "Minuman", harga: 12000, stok: 20, gambar: "/products/kopi-susu-botol.jpg", deskripsi: "Kopi susu gula aren 250ml." },
    { nim: "2532002", nama: "Es Kopi Gula Aren", kategori: "Minuman", harga: 15000, stok: 18, gambar: "/products/market-3955680.jpg", deskripsi: "Es kopi susu gula aren dengan espresso segar." },
    { nim: "2532002", nama: "Boba Brown Sugar", kategori: "Minuman", harga: 17000, stok: 15, gambar: "/products/market-6412836.jpg", deskripsi: "Boba brown sugar dengan susu creamy." },
    { nim: "2532002", nama: "Es Teh Lemon", kategori: "Minuman", harga: 6000, stok: 30, gambar: "/products/market-41417478.jpg", deskripsi: "Es teh lemon segar, cocok untuk cuaca panas." },
    { nim: "2532002", nama: "Jus Alpukat", kategori: "Minuman", harga: 16000, stok: 12, gambar: "/products/market-8215113.jpg", deskripsi: "Jus alpukat segar tanpa pengawet." },

    { nim: "2532005", nama: "Cetak Modul Praktikum", kategori: "Jasa", harga: 15000, stok: 99, gambar: "/products/cetak-modul-praktikum.jpg", deskripsi: "Jasa cetak dan jilid modul praktikum." },
    { nim: "2532005", nama: "Fotokopi Per Lembar", kategori: "Jasa", harga: 500, stok: 200, gambar: "/products/market-9574569.jpg", deskripsi: "Fotokopi hitam putih dan warna." },
    { nim: "2532005", nama: "Print Foto 5R", kategori: "Jasa", harga: 3000, stok: 50, gambar: "/products/market-8297818.jpg", deskripsi: "Cetak foto ukuran 5R dengan hasil tajam." },
    { nim: "2532005", nama: "Les Privat Matematika", kategori: "Jasa", harga: 35000, stok: 10, gambar: "/products/market-35548841.jpg", deskripsi: "Les privat matematika dasar dan kalkulus." },
    { nim: "2532005", nama: "Jasa Desain Poster", kategori: "Jasa", harga: 25000, stok: 20, gambar: "/products/market-6193318.jpg", deskripsi: "Desain poster kegiatan dan tugas kampus." },

    { nim: "2532006", nama: "Alat Tulis Paket Ujian", kategori: "Alat Tulis", harga: 8000, stok: 50, gambar: "/products/alat-tulis-paket-ujian.jpg", deskripsi: "Pulpen, pensil 2B, dan penghapus." },
    { nim: "2532006", nama: "Pulpen Gel Hitam", kategori: "Alat Tulis", harga: 3000, stok: 80, gambar: "/products/market-7718803.jpg", deskripsi: "Pulpen gel hitam 0.5mm, nyaman untuk menulis." },
    { nim: "2532006", nama: "Buku Catatan A5", kategori: "Alat Tulis", harga: 10000, stok: 40, gambar: "/products/market-6193318.jpg", deskripsi: "Buku catatan A5 dengan sampul minimalis." },
    { nim: "2532006", nama: "Pensil 2B", kategori: "Alat Tulis", harga: 2500, stok: 100, gambar: "/products/market-5905620.jpg", deskripsi: "Pensil 2B untuk ujian dan menggambar." },
    { nim: "2532006", nama: "Map Dokumen", kategori: "Alat Tulis", harga: 4000, stok: 60, gambar: "/products/market-7718803.jpg", deskripsi: "Map plastik untuk menyimpan tugas dan dokumen." },

    { nim: "2532007", nama: "Charger HP Fast Charging", kategori: "Elektronik", harga: 45000, stok: 10, gambar: "/products/market-1028674.jpg", deskripsi: "Charger fast charging 20W dengan kabel." },
    { nim: "2532007", nama: "Keyboard Mechanical Preloved", kategori: "Elektronik", harga: 120000, stok: 5, gambar: "/products/market-20123832.jpg", deskripsi: "Keyboard mechanical bekas kondisi mulus." },
    { nim: "2532007", nama: "Mouse Wireless", kategori: "Elektronik", harga: 55000, stok: 12, gambar: "/products/market-7151696.jpg", deskripsi: "Mouse wireless silent untuk belajar dan kerja." },
    { nim: "2532007", nama: "Kabel Data USB-C", kategori: "Elektronik", harga: 15000, stok: 25, gambar: "/products/market-5658532.jpg", deskripsi: "Kabel data USB-C cepat dan awet." },
    { nim: "2532007", nama: "Powerbank 10000mAh", kategori: "Elektronik", harga: 135000, stok: 8, gambar: "/products/market-1028674.jpg", deskripsi: "Powerbank ringkas 10000mAh untuk aktivitas kampus." },

    { nim: "2532008", nama: "Kaos Kampus Preloved", kategori: "Fashion", harga: 35000, stok: 12, gambar: "/products/market-18404159.jpg", deskripsi: "Kaos kampus preloved kondisi layak pakai." },
    { nim: "2532008", nama: "Tote Bag Kanvas", kategori: "Fashion", harga: 45000, stok: 20, gambar: "/products/market-5926443.jpg", deskripsi: "Tote bag kanvas kuat untuk buku dan laptop." },
    { nim: "2532008", nama: "Topi Outdoor", kategori: "Fashion", harga: 40000, stok: 15, gambar: "/products/market-7893079.jpg", deskripsi: "Topi outdoor dengan bahan adem." },
    { nim: "2532008", nama: "Hoodie Preloved", kategori: "Fashion", harga: 65000, stok: 8, gambar: "/products/market-18404159.jpg", deskripsi: "Hoodie preloved nyaman untuk kuliah." },
    { nim: "2532008", nama: "Paket Fashion Hemat", kategori: "Fashion", harga: 99000, stok: 6, gambar: "/products/market-5926443.jpg", deskripsi: "Paket pakaian preloved pilihan." },

    { nim: "2532009", nama: "Dimsum Ayam", kategori: "Makanan", harga: 15000, stok: 25, gambar: "/products/market-34912738.jpg", deskripsi: "Dimsum ayam kukus dengan saus." },
    { nim: "2532009", nama: "Ayam Krispi", kategori: "Makanan", harga: 13000, stok: 20, gambar: "/products/market-28635476.jpg", deskripsi: "Ayam krispi gurih dengan sambal." },
    { nim: "2532009", nama: "Pisang Goreng", kategori: "Makanan", harga: 8000, stok: 30, gambar: "/products/market-33739660.jpg", deskripsi: "Pisang goreng hangat dengan topping." },
    { nim: "2532009", nama: "Sate Ayam", kategori: "Makanan", harga: 20000, stok: 18, gambar: "/products/market-14457194.jpg", deskripsi: "Sate ayam dengan bumbu kacang." },
    { nim: "2532009", nama: "Bakso Sapi", kategori: "Makanan", harga: 15000, stok: 22, gambar: "/products/market-36958915.jpg", deskripsi: "Bakso sapi kuah hangat." },

    { nim: "2532010", nama: "Tanaman Hias Mini", kategori: "Lainnya", harga: 25000, stok: 15, gambar: "/products/market-9507280.jpg", deskripsi: "Tanaman hias mini untuk meja belajar." },
    { nim: "2532010", nama: "Pot Tanaman Keramik", kategori: "Lainnya", harga: 30000, stok: 12, gambar: "/products/market-40072379.jpg", deskripsi: "Pot keramik minimalis untuk tanaman hias." },
    { nim: "2532010", nama: "Buket Bunga Wisuda", kategori: "Lainnya", harga: 75000, stok: 10, gambar: "/products/market-12900522.jpg", deskripsi: "Buket bunga wisuda, bisa custom warna." },
    { nim: "2532010", nama: "Botol Minum Tumbler", kategori: "Lainnya", harga: 55000, stok: 20, gambar: "/products/market-7690201.jpg", deskripsi: "Tumbler 500ml tahan panas dan dingin." },
    { nim: "2532010", nama: "Jasa Makeup Wisuda", kategori: "Lainnya", harga: 150000, stok: 5, gambar: "/products/market-19231623.jpg", deskripsi: "Jasa makeup wisuda oleh mahasiswa DKV." },
  ];

  const productSellers = ["2532002", "2532003", "2532004", "2532005", "2532001"];
  products.forEach((product, index) => {
    product.nim = productSellers[index % productSellers.length];
  });

  for (const product of products) {
    const [rows] = await connection.query(
      "SELECT id FROM produk_marketplace WHERE nama_produk = ? LIMIT 1",
      [product.nama]
    );

    if (rows.length > 0) {
      await connection.query(
        "UPDATE produk_marketplace SET id_penjual = ?, id_lapak = ?, gambar_url = ? WHERE id = ?",
        [userIds[product.nim], lapakIds[product.nim], product.gambar, rows[0].id]
      );
      continue;
    }

    await connection.query(
      `INSERT INTO produk_marketplace
        (external_id, id_penjual, id_lapak, kategori, nama_produk, deskripsi,
         harga, satuan_harga, stok, kategori_ui, gambar_url, status)
       VALUES (?, ?, ?, 'MAKANAN_PRODUK', ?, ?, ?, 'PER_ITEM', ?, ?, ?, 'AKTIF')`,
      [
        "produk-" + Math.random().toString(36).slice(2, 10),
        userIds[product.nim],
        lapakIds[product.nim],
        product.nama,
        product.deskripsi,
        product.harga,
        product.stok,
        product.kategori,
        product.gambar,
      ]
    );
  }

  /* Event & tenant */
  let [eventRows] = await connection.query("SELECT id FROM events WHERE title = ? LIMIT 1", [
    "Festival Kampus 2026",
  ]);

  if (eventRows.length === 0) {
    const [eventResult] = await connection.query(
      `INSERT INTO events (title, description, event_date, location, quota, status)
       VALUES (?, ?, ?, ?, ?, 'active')`,
      [
        "Festival Kampus 2026",
        "Bazar dan festival tahunan koperasi mahasiswa.",
        "2026-12-20",
        "Lapangan Utama Kampus",
        40,
      ]
    );
    eventRows = [{ id: eventResult.insertId }];
  }

  const eventId = eventRows[0].id;

  const [tenantRows] = await connection.query(
    "SELECT id FROM event_tenants WHERE event_id = ? AND booth_name = ? LIMIT 1",
    [eventId, "Stan Remansson"]
  );

  if (tenantRows.length === 0) {
    await connection.query(
      `INSERT INTO event_tenants
        (event_id, user_id, booth_name, category, product_summary, notes, status)
       VALUES (?, ?, ?, 'Event Tenant', ?, ?, 'pending')`,
      [
        eventId,
        userIds["2532001"],
        "Stan Remansson",
        "Risoles ayam, risoles sayur, dan paket cemilan.",
        "Membutuhkan 1 meja dan akses listrik.",
      ]
    );
  }

  /* Pesanan contoh */
  const [orderRows] = await connection.query(
    "SELECT id FROM pesanan_marketplace WHERE external_id = 'order-001' LIMIT 1"
  );

  if (orderRows.length === 0) {
    const [productRows] = await connection.query(
      "SELECT id, id_penjual, nama_produk, harga FROM produk_marketplace WHERE nama_produk = 'Risoles Ayam' LIMIT 1"
    );

    if (productRows.length > 0) {
      const product = productRows[0];
      const [orderResult] = await connection.query(
        `INSERT INTO pesanan_marketplace
          (kode_pesanan, external_id, id_pembeli, id_penjual, total_bayar,
           komisi_koperasi, status, escrow_status, metode_pembayaran,
           bukti_transfer_url, status_pesanan, catatan_pembeli)
         VALUES (?, 'order-001', ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', 'Ditahan',
                 'transfer', ?, 'waiting_verification', ?)`,
        [
          "KP-001",
          userIds["2532001"],
          product.id_penjual,
          10000,
          "/uploads/bukti-transfer.png",
          "Tolong dipisah pedas dan tidak pedas.",
        ]
      );

      await connection.query(
        `INSERT INTO detail_pesanan_marketplace
          (id_pesanan, id_produk, nama_produk_saat_beli, harga_satuan_saat_beli, jumlah, subtotal)
         VALUES (?, ?, ?, ?, 2, 10000)`,
        [orderResult.insertId, product.id, product.nama_produk, product.harga]
      );
    }
  }

  /* Pesanan demo QRIS publik (token: demo-qris-001) */
  const [demoOrderRows] = await connection.query(
    "SELECT id FROM pesanan_marketplace WHERE external_id = 'demo-qris-001' LIMIT 1"
  );

  if (demoOrderRows.length === 0) {
    const [demoProductRows] = await connection.query(
      "SELECT id, id_penjual, nama_produk, harga FROM produk_marketplace WHERE nama_produk = 'Mie Goreng Spesial' LIMIT 1"
    );

    if (demoProductRows.length > 0) {
      const demoProduct = demoProductRows[0];
      const demoSatuan = Number(demoProduct.harga);
      const demoJumlah = 1;
      const demoTotal = demoSatuan * demoJumlah;

      const [demoResult] = await connection.query(
        `INSERT INTO pesanan_marketplace
          (kode_pesanan, external_id, id_pembeli, id_penjual, total_bayar,
           komisi_koperasi, status, escrow_status, metode_pembayaran,
           status_pesanan, catatan_pembeli, metode_pengambilan, lokasi_ambil,
           jam_ambil, dana_penjual_dikreditkan)
         VALUES ('KP-QRIS-001', 'demo-qris-001', ?, ?, ?, 0, 'DIBAYAR_TERTAHAN',
                 'Ditahan', 'qris', 'pending_payment',
                 'Pesanan demo untuk menguji QRIS publik.',
                 'Ambil di lapak', 'Gedung A - Remansson Market', '10:00 - 16:00', 0)`,
        [userIds["2532002"], demoProduct.id_penjual, demoTotal]
      );

      await connection.query(
        `INSERT INTO detail_pesanan_marketplace
          (id_pesanan, id_produk, nama_produk_saat_beli, harga_satuan_saat_beli, jumlah, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [demoResult.insertId, demoProduct.id, demoProduct.nama_produk, demoSatuan, demoJumlah, demoTotal]
      );
    }
  }

  /* Dana darurat contoh */
  const [loanRows] = await connection.query(
    "SELECT id FROM emergency_loans WHERE code = 'DD-001' LIMIT 1"
  );

  if (loanRows.length === 0) {
    await connection.query(
      `INSERT INTO emergency_loans
        (code, user_id, principal_amount, admin_fee, disbursed_amount,
         repayment_amount, purpose, disbursement_account, due_date, status)
       VALUES ('DD-001', ?, 200000, 10000, 190000, 200000,
               'Cetak modul praktikum sebelum uang kiriman datang.',
               'BCA 1234567890 a.n. Remansson', '2026-12-21', 'pending')`,
      [userIds["2532001"]]
    );
  }

  const [tables] = await connection.query(`SHOW TABLES FROM \`${DB}\``);
  console.log("Selesai. Total tabel:", tables.length);
  await connection.end();
}

main().catch((error) => {
  console.error("Gagal menyiapkan database v2:", error);
  process.exit(1);
});
