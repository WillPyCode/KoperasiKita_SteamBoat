const fs = require("node:fs");
const path = require("node:path");
const OPS = require("../src/graphql/operations");
const data = OPS.map(({ name, kind, method, path: p, query, body }) => ({
  name, kind, method, path: p, query: query || [], body: Boolean(body),
}));
const out = path.join(__dirname, "..", "frontend-web", "src", "api", "graphqlOps.js");
const teks = `/* AUTO-GENERATED dari src/graphql/operations.js — jalankan: npm run gql:client */\nexport const GRAPHQL_OPS = ${JSON.stringify(data, null, 2)};\n`;
fs.writeFileSync(out, teks, "utf8");
console.log("Ditulis:", out, "|", data.length, "operasi");
