const mysql = require("mysql2/promise");
require("dotenv").config();

(async () => {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
  });

  const [dbs] = await c.query("SHOW DATABASES LIKE 'db_koperasi_kampus'");
  let tables = [];
  if (dbs.length) {
    const [t] = await c.query("SHOW TABLES FROM db_koperasi_kampus");
    tables = t.map((r) => Object.values(r)[0]);
  }
  console.log(JSON.stringify({ dbs: dbs.length, tables }));
  await c.end();
})().catch((e) => {
  console.error("ERR", e.code || e.message);
  process.exit(1);
});
