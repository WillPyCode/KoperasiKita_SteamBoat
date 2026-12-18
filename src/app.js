require("dotenv").config({ quiet: true });

const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const crypto = require("node:crypto");
const { buildSchema, graphql } = require("graphql");
const httpMocks = require("node-mocks-http");
const { EventEmitter } = require("node:events");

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

/* ================= IDEMPOTENSI REQUEST MUTASI =================
   Cegah create/checkout ganda karena klik berulang saat lag. */
const idempotencyStore = new Map();
const IDEMPOTENCY_TTL_MS = 15000;
const IDEMPOTENCY_PENDING_TTL_MS = 120000;

function stabilkanBody(nilai) {
  if (Array.isArray(nilai)) return nilai.map(stabilkanBody);
  if (nilai && typeof nilai === "object") {
    return Object.keys(nilai)
      .sort()
      .reduce((hasil, kunci) => {
        hasil[kunci] = stabilkanBody(nilai[kunci]);
        return hasil;
      }, {});
  }
  return nilai;
}

const pembersihIdempotensi = setInterval(() => {
  const sekarang = Date.now();
  for (const [kunci, entri] of idempotencyStore) {
    if (entri.expiresAt <= sekarang) idempotencyStore.delete(kunci);
  }
}, 30000);
if (typeof pembersihIdempotensi.unref === "function") pembersihIdempotensi.unref();

app.use("/api", (req, res, next) => {
  if (req.method !== "POST") return next();
  if (!req.is("application/json")) return next();
  if (req.path === "/v2/events") return next();
  if (
    req.path === "/graphql" &&
    !/\bmutation\b/.test(String(req.body?.query || ""))
  ) {
    return next();
  }

  const kunci = crypto
    .createHash("sha256")
    .update(
      JSON.stringify([
        req.headers.authorization || "",
        req.originalUrl,
        stabilkanBody(req.body || {}),
      ])
    )
    .digest("hex");

  const sekarang = Date.now();
  const ada = idempotencyStore.get(kunci);

  if (ada && ada.expiresAt > sekarang) {
    if (ada.done) {
      return res.status(ada.status).json(ada.body);
    }
    ada.waiters.push(res);
    return;
  }

  const entri = {
    done: false,
    status: 200,
    body: null,
    waiters: [],
    expiresAt: sekarang + IDEMPOTENCY_PENDING_TTL_MS,
  };
  idempotencyStore.set(kunci, entri);

  const kirimJson = res.json.bind(res);
  res.json = (body) => {
    if (!entri.done) {
      entri.done = true;
      entri.status = res.statusCode;
      entri.body = body;
      entri.expiresAt =
        Date.now() + (res.statusCode < 400 ? IDEMPOTENCY_TTL_MS : 1000);
      for (const waiter of entri.waiters.splice(0)) {
        try {
          waiter.status(entri.status).json(entri.body);
        } catch {
          /* abaikan waiter yang sudah terputus */
        }
      }
    }
    return kirimJson(body);
  };

  res.on("close", () => {
    if (entri.done) return;
    idempotencyStore.delete(kunci);
    for (const waiter of entri.waiters.splice(0)) {
      try {
        waiter.status(409).json({ error: "Permintaan sebelumnya terputus. Silakan coba lagi." });
      } catch {
        /* abaikan */
      }
    }
  });

  return next();
});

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
  if (req.path === "/v2/events" || req.path === "/graphql" || req.path.startsWith("/auth/")) return next();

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

/* ================= GRAPHQL API =================
   Semua operasi frontend masuk lewat /api/graphql dan diteruskan ke
   handler bisnis yang sama agar perilaku REST tetap identik. */

const graphqlSchema = buildSchema(`
  scalar JSON

  input ApiRequestInput {
    path: String!
    method: String
    body: JSON
  }

  type ApiResult {
    status: Int!
    ok: Boolean!
    data: JSON
    error: String
  }

  type Query {
    api(input: ApiRequestInput!): ApiResult!
  }

  type Mutation {
    api(input: ApiRequestInput!): ApiResult!
  }
`);

async function jalankanRouterInternal(router, method, relativeUrl, headers, body) {
  return new Promise((resolve) => {
    let selesai = false;

    const selesaikan = (status, data) => {
      if (selesai) return;
      selesai = true;
      resolve({
        status,
        ok: status < 400,
        data,
        error:
          status < 400
            ? null
            : data?.error || `Permintaan gagal (${status}).`,
      });
    };

    const urlObj = new URL(relativeUrl, "http://internal.local");
    const query = {};
    urlObj.searchParams.forEach((nilai, kunci) => {
      query[kunci] = nilai;
    });

    const reqMock = httpMocks.createRequest({
      method,
      url: relativeUrl,
      headers,
      body: body ?? {},
      query,
    });
    reqMock.query = query;
    reqMock.ip = headers["x-forwarded-for"] || "127.0.0.1";

    const resMock = httpMocks.createResponse({ eventEmitter: EventEmitter });

    resMock.json = (data) => {
      selesaikan(resMock.statusCode || 200, data);
      return resMock;
    };
    resMock.send = (data) => {
      selesaikan(resMock.statusCode || 200, data);
      return resMock;
    };

    const next = (error) => {
      if (!error) {
        return selesaikan(404, { error: "Endpoint tidak ditemukan." });
      }

      if (error.code === "ER_DUP_ENTRY") {
        return selesaikan(409, {
          error: "Data sudah ada. Periksa email, NIK, NIM, atau nomor HP.",
        });
      }

      if (error.code === "LIMIT_FILE_SIZE") {
        return selesaikan(400, { error: "Ukuran gambar maksimal 5 MB." });
      }

      return selesaikan(error.status || error.statusCode || 500, {
        error: error.message || "Terjadi kesalahan pada server.",
      });
    };

    const batas = setTimeout(
      () => selesaikan(504, { error: "Waktu proses habis." }),
      30000
    );
    if (typeof batas.unref === "function") batas.unref();

    try {
      router(reqMock, resMock, next);
    } catch (error) {
      next(error);
    }
  });
}

async function jalankanApiGraphql(input, req) {
  const method = String(input?.method || "GET").toUpperCase();
  const path = String(input?.path || "");

  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.startsWith("/graphql")
  ) {
    throw new Error("Path API GraphQL tidak valid.");
  }

  if (path === "/health") {
    try {
      await pool.query("SELECT 1");
      return {
        status: 200,
        ok: true,
        data: {
          ok: true,
          service: "KoperasiKita API",
          db: "ok",
          time: new Date().toISOString(),
        },
        error: null,
      };
    } catch {
      return {
        status: 503,
        ok: false,
        data: {
          ok: false,
          service: "KoperasiKita API",
          db: "error",
          error: "Database tidak dapat dihubungi.",
        },
        error: "Database tidak dapat dihubungi.",
      };
    }
  }

  let router;
  let relativeUrl;

  if (path.startsWith("/auth/")) {
    router = authRoutes;
    relativeUrl = path.slice("/auth".length) || "/";
  } else if (path.startsWith("/v2/")) {
    router = koperasiV2Routes;
    relativeUrl = path.slice("/v2".length) || "/";
  } else {
    throw new Error("Endpoint GraphQL tidak ditemukan.");
  }

  const headers = {};
  if (req.headers.authorization) headers.authorization = req.headers.authorization;
  if (req.headers["x-client-id"]) headers["x-client-id"] = req.headers["x-client-id"];
  if (req.headers["user-agent"]) headers["user-agent"] = req.headers["user-agent"];
  if (req.headers["accept-language"]) headers["accept-language"] = req.headers["accept-language"];
  if (req.headers["x-forwarded-for"]) headers["x-forwarded-for"] = req.headers["x-forwarded-for"];
  if (req.headers["x-real-ip"]) headers["x-real-ip"] = req.headers["x-real-ip"];
  if (req.headers["x-forwarded-proto"]) headers["x-forwarded-proto"] = req.headers["x-forwarded-proto"];
  if (req.headers["x-forwarded-host"]) headers["x-forwarded-host"] = req.headers["x-forwarded-host"];
  if (req.headers.host) headers.host = req.headers.host;
  if (!["GET", "HEAD"].includes(method)) headers["content-type"] = "application/json";

  const hasil = await jalankanRouterInternal(
    router,
    method,
    relativeUrl,
    headers,
    input?.body ?? {}
  );

  if (hasil.ok && !["GET", "HEAD"].includes(method)) {
    realtime.siarkan(
      topikPerubahan(path),
      { method, path },
      req.headers["x-client-id"]
    );
  }

  return hasil;
}

app.post("/api/graphql", async (req, res) => {
  try {
    const { query, variables, operationName } = req.body || {};

    if (!query || typeof query !== "string") {
      return res.status(400).json({
        errors: [{ message: "Query GraphQL wajib diisi." }],
      });
    }

    const result = await graphql({
      schema: graphqlSchema,
      source: query,
      variableValues: variables,
      operationName,
      contextValue: { req },
      rootValue: {
        api: ({ input }) => jalankanApiGraphql(input, req),
      },
    });

    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({
      errors: [{ message: error.message || "Terjadi kesalahan GraphQL." }],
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
