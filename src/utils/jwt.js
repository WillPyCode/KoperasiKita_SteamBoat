const jwt = require("jsonwebtoken");

const JWT_EXPIRES = process.env.JWT_EXPIRES || "8h";

/* Di produksi JWT_SECRET wajib diset; jangan pernah memakai nilai contoh. */
let JWT_SECRET = String(process.env.JWT_SECRET || "").trim();

if (!JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET wajib diisi di produksi. Buat nilai acak dengan: npm run secret"
    );
  }

  JWT_SECRET = "koperasikita-dev-secret";
  console.warn(
    "[peringatan] JWT_SECRET belum diset, memakai nilai pengembangan. Jangan dipakai di produksi."
  );
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      peran: user.peran,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

module.exports = { signToken, verifyToken };
