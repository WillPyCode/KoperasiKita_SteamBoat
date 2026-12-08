const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");
const { signToken } = require("../utils/jwt");

const router = express.Router();

/* UTILITAS */

const emailValid = (value) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());

const teleponValid = (value) =>
  /^\+?[0-9]{8,15}$/.test(String(value || "").trim());

function mapProfile(user) {
  return {
    nama: user.nama_lengkap,
    email: user.email,
    telepon: user.no_hp || "",
    role: user.jabatan || "Administrator",
    status: user.status_verifikasi === "DIBLOKIR" ? "Nonaktif" : "Aktif",
  };
}

async function buatNikUnik(connection) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const nik = String(Date.now()).slice(-10) + String(
      crypto.randomInt(100000, 999999)
    );

    const [rows] = await connection.query(
      "SELECT id FROM pengguna WHERE nik = ? LIMIT 1",
      [nik]
    );

    if (rows.length === 0) return nik;
  }

  throw new Error("Gagal membuat NIK unik.");
}

/* LOGIN ADMIN */

router.post("/login", async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!email || !password) {
      return res.status(400).json({ error: "Email dan kata sandi wajib diisi." });
    }

    const [rows] = await pool.query(
      `SELECT id, external_id, nama_lengkap, email, no_hp, kata_sandi,
              peran, jabatan, status_verifikasi
         FROM pengguna
        WHERE email = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Email atau kata sandi salah." });
    }

    const user = rows[0];

    if (!["admin_aplikasi", "kepala_koperasi"].includes(user.peran)) {
      return res.status(403).json({
        error: "Akun ini bukan akun admin. Gunakan akun pengurus koperasi.",
      });
    }

    if (user.status_verifikasi === "MENUNGGU") {
      return res.status(403).json({
        error: "Akun masih menunggu persetujuan admin utama.",
      });
    }

    if (user.status_verifikasi !== "TERVERIFIKASI") {
      return res.status(403).json({ error: "Akun admin belum aktif." });
    }

    const cocok = await bcrypt.compare(password, user.kata_sandi);

    if (!cocok) {
      return res.status(401).json({ error: "Email atau kata sandi salah." });
    }

    const token = signToken(user);

    return res.json({
      token,
      account: {
        id: user.external_id,
        nama: user.nama_lengkap,
        email: user.email,
        role: user.jabatan || "Administrator",
      },
    });
  } catch (error) {
    return next(error);
  }
});

/* REGISTRASI AKUN PENGURUS (MENUNGGU PERSETUJUAN) */

router.post("/register", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const nama = String(req.body?.nama || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const telepon = String(req.body?.telepon || "").trim();
    const password = String(req.body?.password || "");

    if (!nama || !email || !telepon || !password) {
      return res.status(400).json({ error: "Lengkapi seluruh data pendaftaran." });
    }

    if (!emailValid(email)) {
      return res.status(400).json({ error: "Alamat email tidak valid." });
    }

    if (!teleponValid(telepon)) {
      return res.status(400).json({ error: "Nomor telepon tidak valid." });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: "Kata sandi minimal 8 karakter." });
    }

    const [duplikat] = await connection.query(
      `SELECT id FROM pengguna
        WHERE (email = ? OR no_hp = ?) AND dihapus_pada IS NULL
        LIMIT 1`,
      [email, telepon]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({
        error: "Email atau nomor telepon sudah terdaftar.",
      });
    }

    const nik = await buatNikUnik(connection);
    const hash = await bcrypt.hash(password, 10);

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO pengguna
        (external_id, nama_lengkap, email, kata_sandi, no_hp,
         peran, kategori_akun, nik, status_verifikasi, jabatan)
       VALUES (?, ?, ?, ?, ?, 'admin_aplikasi', 'umum', ?, 'MENUNGGU', 'Administrator')`,
      [crypto.randomUUID(), nama, email, hash, telepon, nik]
    );

    await connection.query(
      "INSERT INTO dompet (id_pengguna) VALUES (?)",
      [result.insertId]
    );

    await connection.query(
      `INSERT INTO log_aktivitas
        (external_id, id_pelaku, peran_pelaku, jenis_aksi, nama_tabel,
         id_data, keterangan, status)
       VALUES (?, ?, 'Calon Admin', 'Registrasi Akun', 'Autentikasi',
               ?, ?, 'Berhasil')`,
      [
        "LOG-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
        result.insertId,
        result.insertId,
        `Pendaftaran akun pengurus ${nama} (${email}) menunggu persetujuan.`,
      ]
    );

    await connection.commit();

    return res.status(201).json({
      message: "Pendaftaran berhasil. Akun menunggu persetujuan admin.",
      account: { nama, email, status: "Menunggu Persetujuan" },
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* PROFIL ADMIN YANG SEDANG LOGIN */

router.get("/me", requireAuth, async (req, res) => {
  return res.json(mapProfile(req.user));
});

router.put("/me", requireAuth, async (req, res, next) => {
  try {
    const nama = String(req.body?.nama || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const telepon = String(req.body?.telepon || "").trim();

    if (!nama || !email) {
      return res.status(400).json({ error: "Nama dan email wajib diisi." });
    }

    if (!emailValid(email)) {
      return res.status(400).json({ error: "Alamat email tidak valid." });
    }

    if (telepon && !teleponValid(telepon)) {
      return res.status(400).json({ error: "Nomor telepon tidak valid." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM pengguna
        WHERE email = ? AND id <> ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [email, req.user.id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Email sudah digunakan akun lain." });
    }

    await pool.query(
      `UPDATE pengguna
          SET nama_lengkap = ?, email = ?, no_hp = ?
        WHERE id = ?`,
      [nama, email, telepon || req.user.no_hp, req.user.id]
    );

    const [rows] = await pool.query(
      `SELECT id, external_id, nama_lengkap, email, no_hp, peran, jabatan,
              status_verifikasi
         FROM pengguna WHERE id = ? LIMIT 1`,
      [req.user.id]
    );

    return res.json(mapProfile(rows[0]));
  } catch (error) {
    return next(error);
  }
});

/* UBAH KATA SANDI */

router.put("/password", requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    if (newPassword.length < 8) {
      return res.status(400).json({ error: "Kata sandi baru minimal 8 karakter." });
    }

    const [rows] = await pool.query(
      "SELECT kata_sandi FROM pengguna WHERE id = ? LIMIT 1",
      [req.user.id]
    );

    const cocok = await bcrypt.compare(currentPassword, rows[0].kata_sandi);

    if (!cocok) {
      return res.status(400).json({ error: "Kata sandi saat ini tidak sesuai." });
    }

    const hash = await bcrypt.hash(newPassword, 10);

    await pool.query(
      `UPDATE pengguna
          SET kata_sandi = ?, versi_sesi = versi_sesi + 1
        WHERE id = ?`,
      [hash, req.user.id]
    );

    return res.json({ message: "Kata sandi berhasil diperbarui." });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
