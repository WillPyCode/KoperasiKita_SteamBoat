/**
 * Membuat JWT_SECRET acak yang aman.
 *
 * Jalankan: npm run secret
 * Lalu salin hasilnya ke .env (JWT_SECRET=...).
 *
 * PERINGATAN: mengganti JWT_SECRET membuat semua token lama tidak berlaku,
 * artinya semua pengguna harus login ulang.
 */

const crypto = require("node:crypto");

const secret = crypto.randomBytes(48).toString("hex");

console.log("");
console.log("JWT_SECRET baru (salin ke .env):");
console.log("");
console.log(secret);
console.log("");
console.log("Setelah diganti, semua pengguna harus login ulang.");
