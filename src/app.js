require("dotenv").config();

const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const koperasiRoutes = require("./routes/koperasi");
const koperasiV2Routes = require("./routes/koperasi-v2");

const app = express();

/* CORS UNTUK FRONTEND VITE */

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((item) => item.trim());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin tidak diizinkan oleh CORS."));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "2mb" }));

/* HEALTH CHECK */

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "KoperasiKita API" });
});

/* ROUTE API */

app.use("/api/auth", authRoutes);
app.use("/api/v2", koperasiV2Routes);

/* Endpoint legacy hanya diaktifkan bila memang dibutuhkan (default mati). */
if (process.env.ENABLE_LEGACY_API === "true") {
  app.use("/api", koperasiRoutes);
} else {
  app.use("/api/legacy", (req, res) =>
    res.status(410).json({
      error:
        "API legacy sudah dinonaktifkan. Gunakan /api/v2. Set ENABLE_LEGACY_API=true hanya untuk migrasi data lama.",
    })
  );
}

/* FRONTEND HASIL BUILD (OPSIONAL) */

const uploadsPath = path.resolve(__dirname, "..", "uploads");
app.use("/uploads", express.static(uploadsPath));

const distPath = path.resolve(__dirname, "..", "frontend-web", "dist");

if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));

  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

/* 404 API */

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Endpoint tidak ditemukan." });
});

/* ERROR HANDLER */

app.use((error, req, res, next) => {
  console.error("API error:", error);

  if (res.headersSent) {
    return next(error);
  }

  if (error.code === "ER_DUP_ENTRY") {
    return res.status(409).json({
      error: "Data sudah ada. Periksa email, NIK, NIM, atau nomor HP.",
    });
  }

  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      error: "Ukuran gambar maksimal 5 MB.",
    });
  }

  return res.status(500).json({
    error: error.message || "Terjadi kesalahan pada server.",
  });
});

module.exports = app;
