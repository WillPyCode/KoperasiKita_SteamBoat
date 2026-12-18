/**
 * GraphQL API KoperasiKita — Apollo Server.
 *
 * Web memakai endpoint POST /api/graphql (schema bertipe, query/mutation
 * domain). Resolver menjalankan handler bisnis internal yang sama dengan
 * REST /api/v2 supaya perilaku identik; REST tetap tersedia untuk Android.
 */
const { ApolloServer } = require("@apollo/server");
const { expressMiddleware } = require("@as-integrations/express5");
const { GraphQLScalarType, Kind } = require("graphql");
const httpMocks = require("node-mocks-http");
const { EventEmitter } = require("node:events");

const pool = require("../config/db");
const realtime = require("../utils/realtime");
const authRoutes = require("../routes/auth");
const koperasiV2Routes = require("../routes/koperasi-v2");
const OPS = require("./operations");

/* ---------- SCALAR JSON ---------- */

function parseLiteral(ast) {
  switch (ast.kind) {
    case Kind.STRING:
    case Kind.BOOLEAN:
      return ast.value;
    case Kind.INT:
      return parseInt(ast.value, 10);
    case Kind.FLOAT:
      return parseFloat(ast.value);
    case Kind.NULL:
      return null;
    case Kind.LIST:
      return ast.values.map(parseLiteral);
    case Kind.OBJECT: {
      const hasil = {};
      for (const field of ast.fields) {
        hasil[field.name.value] = parseLiteral(field.value);
      }
      return hasil;
    }
    default:
      return null;
  }
}

const GraphQLJSON = new GraphQLScalarType({
  name: "JSON",
  description: "Payload JSON bebas (objek/array/nilai primitif).",
  serialize: (nilai) => nilai,
  parseValue: (nilai) => nilai,
  parseLiteral,
});

/* ---------- SKEMA DARI DAFTAR OPERASI ---------- */

function argsOp(op) {
  const daftar = [];
  const params = [];

  op.path.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_, nama) => {
    params.push(nama);
    daftar.push(`${nama}: String!`);
    return "";
  });

  for (const q of op.query || []) daftar.push(`${q}: String`);
  if (op.body) daftar.push("input: JSON");

  return { teks: daftar.length ? `(${daftar.join(", ")})` : "", params };
}

const blokQuery = [];
const blokMutation = [];

for (const op of OPS) {
  const { teks } = argsOp(op);
  const baris = `  ${op.name}${teks}: JSON`;
  if (op.kind === "mutation") blokMutation.push(baris);
  else blokQuery.push(baris);
}

const typeDefs = `
  scalar JSON

  type Query {
${blokQuery.join("\n")}
  }

  type Mutation {
${blokMutation.join("\n")}
  }
`;

/* ---------- DISPATCH KE HANDLER INTERNAL ---------- */

function topikPerubahan(path) {
  if (/public\/qris|orders|pesanan|cart|keranjang/i.test(path)) return "orders";
  if (/wallet|topup|pajak|pinjaman|loan/i.test(path)) return "wallet";
  if (/member|register|verifikasi|master-student|admins/i.test(path)) return "members";
  if (/lapak|products|event|tenant/i.test(path)) return "catalog";
  return "all";
}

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

function headerDiteruskan(req) {
  const headers = {};
  const daftar = [
    "authorization",
    "x-client-id",
    "user-agent",
    "accept-language",
    "x-forwarded-for",
    "x-real-ip",
    "x-forwarded-proto",
    "x-forwarded-host",
    "host",
  ];

  for (const nama of daftar) {
    if (req.headers[nama]) headers[nama] = req.headers[nama];
  }
  return headers;
}

async function eksekusiOperasi(op, args, context) {
  const req = context?.req || { headers: {} };

  /* Health check khusus (tanpa router). */
  if (op.path === "/health") {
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
        data: { ok: false, service: "KoperasiKita API", db: "error" },
        error: "Database tidak dapat dihubungi.",
      };
    }
  }

  /* Bangun URL internal dari template + argumen GraphQL. */
  let url = op.path.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (_, nama) => {
    const nilai = args?.[nama];
    if (nilai === undefined || nilai === null || nilai === "") {
      throw new Error(`Argumen ${nama} wajib diisi untuk ${op.name}.`);
    }
    return encodeURIComponent(String(nilai));
  });

  const qs = [];
  for (const q of op.query || []) {
    const nilai = args?.[q];
    if (nilai !== undefined && nilai !== null && nilai !== "") {
      qs.push(`${encodeURIComponent(q)}=${encodeURIComponent(String(nilai))}`);
    }
  }
  if (qs.length) url += `?${qs.join("&")}`;

  let router;
  let relativeUrl;

  if (url.startsWith("/auth/")) {
    router = authRoutes;
    relativeUrl = url.slice("/auth".length);
  } else if (url.startsWith("/v2/")) {
    router = koperasiV2Routes;
    relativeUrl = url.slice("/v2".length);
  } else {
    throw new Error("Path operasi GraphQL tidak dikenal.");
  }

  const headers = headerDiteruskan(req);
  if (op.body) headers["content-type"] = "application/json";

  const hasil = await jalankanRouterInternal(
    router,
    op.method,
    relativeUrl,
    headers,
    op.body ? args?.input ?? {} : {}
  );

  if (hasil.ok && op.method !== "GET") {
    realtime.siarkan(
      topikPerubahan(op.path),
      { method: op.method, path: "/v2" + relativeUrl },
      req.headers["x-client-id"]
    );
  }

  return hasil;
}

/* ---------- RESOLVER ---------- */

const Query = {};
const Mutation = {};

for (const op of OPS) {
  const resolver = (_, args, context) => eksekusiOperasi(op, args, context);
  if (op.kind === "mutation") Mutation[op.name] = resolver;
  else Query[op.name] = resolver;
}

const resolvers = {
  JSON: GraphQLJSON,
  Query,
  Mutation,
};

/* ---------- APOLLO SERVER ---------- */

const apollo = new ApolloServer({
  typeDefs,
  resolvers,
  introspection: true,
});

let middlewareSiap = null;

async function apolloMiddleware(req, res, next) {
  try {
    if (!middlewareSiap) {
      middlewareSiap = (async () => {
        await apollo.start();
        return expressMiddleware(apollo, {
          context: async ({ req: permintaan }) => ({ req: permintaan }),
        });
      })();
    }

    const middleware = await middlewareSiap;
    return middleware(req, res, next);
  } catch (error) {
    return next(error);
  }
}

module.exports = { apolloMiddleware, typeDefs, resolvers };
