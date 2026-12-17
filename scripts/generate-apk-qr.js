/**
 * Membuat QR permanen untuk halaman unduh aplikasi Android.
 * QR berisi URL tetap: <APP_URL>/download
 *
 * Jalankan: npm run qr:apk
 * Opsional : set APP_URL=domain lain di environment.
 */
const path = require("node:path");
const fs = require("node:fs");
const QRCode = require("qrcode");

const base = (process.env.APP_URL || "https://koperasikita.rxac.my.id").replace(/\/+$/, "");
const target = process.env.QR_URL || `${base}/download`;
const outDir = path.join(__dirname, "..", "frontend-web", "public", "download");
const outFile = path.join(outDir, process.env.QR_OUT || "qr-apk.png");

fs.mkdirSync(outDir, { recursive: true });

QRCode.toFile(
  outFile,
  target,
  {
    width: 640,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0b3b33", light: "#ffffff" },
  }
)
  .then(() => {
    console.log("QR APK dibuat:", outFile);
    console.log("Isi QR:", target);
  })
  .catch((error) => {
    console.error("Gagal membuat QR:", error);
    process.exit(1);
  });
