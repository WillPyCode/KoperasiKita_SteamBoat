const clients = new Set();

function tulis(res, chunk) {
  try {
    res.write(chunk);
    return true;
  } catch {
    return false;
  }
}

function tambahKlien(req, res, info = {}) {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") res.flushHeaders();

  tulis(res, "retry: 3000\n: connected\n\n");

  const klien = {
    res,
    role: info.role || "unknown",
    userId: info.userId || null,
    clientId: String(req.headers["x-client-id"] || "")
  };
  clients.add(klien);

  const heartbeat = setInterval(() => {
    if (!tulis(res, ": ping\n\n")) {
      clearInterval(heartbeat);
      clients.delete(klien);
    }
  }, 20000);
  if (typeof heartbeat.unref === "function") heartbeat.unref();

  req.on("close", () => {
    clearInterval(heartbeat);
    clients.delete(klien);
  });

  return klien;
}

function siarkan(topic, payload = {}, originClientId = "") {
  const pesan = `event: change\ndata: ${JSON.stringify({ topic, ...payload })}\n\n`;
  const asal = String(originClientId || "");

  for (const klien of clients) {
    if (asal && klien.clientId && klien.clientId === asal) continue;
    if (!tulis(klien.res, pesan)) {
      clients.delete(klien);
    }
  }
}

function jumlahKlien() {
  return clients.size;
}

module.exports = { tambahKlien, siarkan, jumlahKlien };
