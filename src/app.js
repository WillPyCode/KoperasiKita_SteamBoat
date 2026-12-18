require("dotenv").config({ quiet: true });

const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const authRoutes = require("./routes/auth");
const koperasiV2Routes = require("./routes/koperasi-v2");
const pool = require("./config/db");
const realtime = require("./utils/realtime");

const app = express();

/* Di belakang reverse proxy (Railway/Render/Nginx), ambil IP asli klien. */
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

/* HEADER KEAMANAN DASAR (CSP dimatikan agar tidak memblokir SPA). */
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    // HSTS hanya relevan saat sudah HTTPS (produksi).
    strictTransportSecurity:
      process.env.NODE_ENV === "production" ? undefined : false
  })
);

/* CORS UNTUK FRONTEND VITE */

const allowedOrigins = (
  process.env.CORS_ORIGIN ||
  "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://127.0.0.1:3000"
)
  .split(",")
  .map((item) => item.trim());

app.use(
  "/api",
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

function topikPerubahan(path) {
  if (/public\/qris|orders|pesanan|cart|keranjang/i.test(path)) return "orders";
  if (/wallet|topup|pajak|pinjaman|loan/i.test(path)) return "wallet";
  if (/member|register|verifikasi|master-student|admins/i.test(path)) return "members";
  if (/lapak|products|event|tenant/i.test(path)) return "catalog";
  return "all";
}

/* Deteksi perubahan dari request yang berhasil, lalu teruskan ke klien SSE. */
app.use("/api", (req, res, next) => {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  if (req.path === "/v2/events" || req.path.startsWith("/auth/")) return next();

  res.on("finish", () => {
    if (res.statusCode >= 400) return;
    realtime.siarkan(
      topikPerubahan(req.path),
      { method: req.method, path: req.path },
      req.headers["x-client-id"]
    );
  });

  return next();
});

/* Health check */
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    return res.json({
      ok: true,
      service: "KoperasiKita API",
      db: "ok",
      time: new Date().toISOString()
    });
  } catch (error) {
    return res.status(503).json({
      ok: false,
      service: "KoperasiKita API",
      db: "error",
      error: "Database tidak dapat dihubungi."
    });
  }
});

/* ROUTE API */

app.use("/api/auth", authRoutes);
app.use("/api/v2", koperasiV2Routes);

/* FRONTEND HASIL BUILD (OPSIONAL) */

const uploadsPath = path.resolve(__dirname, "..", "uploads");
app.use(
  "/uploads",
  express.static(uploadsPath, {
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);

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
