const pool = require("../config/db");
const { verifyToken } = require("../utils/jwt");

/* MIDDLEWARE AUTENTIKASI JWT */

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ")
      ? header.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({ error: "Token autentikasi tidak ditemukan." });
    }

    const payload = verifyToken(token);

    const [rows] = await pool.query(
      `SELECT id, id_eksternal, nama_lengkap, email, no_hp,
              peran, jabatan, status_verifikasi
         FROM pengguna
        WHERE id = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [payload.sub]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Akun tidak ditemukan." });
    }

    const user = rows[0];

    if (!["admin_aplikasi", "kepala_koperasi"].includes(user.peran)) {
      return res.status(403).json({ error: "Akun bukan admin koperasi." });
    }

    if (user.status_verifikasi === "DIBLOKIR") {
      return res.status(403).json({ error: "Akun admin diblokir." });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Sesi login kedaluwarsa." });
    }

    return res.status(401).json({ error: "Token autentikasi tidak valid." });
  }
}

module.exports = requireAuth;
