require("dotenv").config({ quiet: true });

const app = require("./src/app");
const pool = require("./src/config/db");

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    await pool.query("SELECT 1");
    console.log("Database MySQL berhasil terhubung");

    app.listen(PORT, () => {
      console.log(`API KoperasiKita berjalan pada http://localhost:${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/api/health`);
    });
  } catch (error) {
    console.error("Gagal menjalankan server:", error);
    process.exit(1);
  }
}

start();
