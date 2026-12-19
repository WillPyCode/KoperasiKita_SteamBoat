const mysql = require("mysql2/promise");

/* POOL KONEKSI MYSQL UNTUK SELURUH API */

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "db_koperasi_kampus",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  dateStrings: true,
  timezone: process.env.DB_TIMEZONE || "+07:00",
});

/* Samakan zona sesi MySQL ke UTC agar format tanggal konsisten. */
pool.on("connection", (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

module.exports = pool;
