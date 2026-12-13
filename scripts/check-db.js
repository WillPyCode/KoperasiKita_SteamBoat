const mysql = require("mysql2/promise");
require("dotenv").config({ quiet: true });

const DB = process.env.DB_NAME || "db_koperasi_kampus";

(async () => {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
  });

  const [dbs] = await c.query("SHOW DATABASES LIKE ?", [DB]);
  if (!dbs.length) {
    console.error(`Database ${DB} belum ada. Jalankan: npm run setup`);
    await c.end();
    process.exit(1);
  }

  const [rows] = await c.query("SHOW TABLES FROM `" + DB + "`");
  const tables = rows.map((r) => Object.values(r)[0]).sort();

  console.log(`Database : ${DB}`);
  console.log(`Tabel    : ${tables.length}`);
  console.log("");
  tables.forEach((t, i) => {
    console.log(`  ${String(i + 1).padStart(2, "0")}. ${t}`);
  });

  const ringkas = [
    ["pengguna", "Pengguna"],
    ["lapak", "Lapak"],
    ["produk_marketplace", "Produk"],
    ["pesanan_marketplace", "Pesanan"],
    ["acara_kampus", "Event"],
    ["tenant_event", "Tenant"],
    ["pinjaman_darurat", "Dana darurat"],
  ];

  console.log("");
  for (const [tabel, label] of ringkas) {
    if (!tables.includes(tabel)) continue;

    const [kolom] = await c.query(
      "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = 'dihapus_pada'",
      [DB, tabel]
    );

    const filter = kolom.length > 0 ? " WHERE dihapus_pada IS NULL" : "";
    const [r] = await c.query(
      "SELECT COUNT(*) AS n FROM `" + DB + "`.`" + tabel + "`" + filter
    );
    console.log(`  ${label.padEnd(12)}: ${r[0].n}`);
  }

  await c.end();
  process.exit(0);
})().catch((e) => {
  console.error("Gagal membaca database:", e.code || e.message);
  process.exit(1);
});
