/* FORMAT TANGGAL & PEMETAAN STATUS */

const BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const POLA_TANGGAL_SAJA = /^\d{4}-\d{2}-\d{2}$/;
const POLA_DATETIME_DB = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/;

/* Waktu dari database (UTC) ditampilkan dalam WIB. */
function keWaktuWib(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(value.getTime() + WIB_OFFSET_MS);
  }

  const text = String(value).trim();

  if (POLA_TANGGAL_SAJA.test(text)) {
    const [tahun, bulan, hari] = text.split("-").map(Number);
    return new Date(Date.UTC(tahun, bulan - 1, hari) + WIB_OFFSET_MS);
  }

  if (POLA_DATETIME_DB.test(text)) {
    const ms = Date.parse(text.replace(" ", "T") + "Z");
    return Number.isNaN(ms) ? null : new Date(ms + WIB_OFFSET_MS);
  }

  const ms = Date.parse(text);
  return Number.isNaN(ms) ? null : new Date(ms + WIB_OFFSET_MS);
}

/* FORMAT TANGGAL INDONESIA: 2 Des 2026 */

function formatTanggalIndo(value) {
  if (!value) return "";

  const date = keWaktuWib(value);

  if (!date) return String(value);

  return `${date.getUTCDate()} ${BULAN[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/* FORMAT TANGGAL + WAKTU INDONESIA */

function formatWaktuIndo(value) {
  if (!value) return "";

  const date = keWaktuWib(value);

  if (!date) return String(value);

  return `${formatTanggalIndo(date)} ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
}

/* KONVERSI TIMESTAMP MYSQL KE ISO */

function toIso(value) {
  if (!value) return null;

  if (value instanceof Date) return value.toISOString();

  const text = String(value).trim();

  if (POLA_TANGGAL_SAJA.test(text)) {
    return new Date(text + "T00:00:00+07:00").toISOString();
  }

  if (POLA_DATETIME_DB.test(text)) {
    return new Date(text.replace(" ", "T") + "Z").toISOString();
  }

  return new Date(text).toISOString();
}

/* STATUS ANGGOTA */

function statusAnggota(value) {
  switch (value) {
    case "TERVERIFIKASI":
      return "Aktif";
    case "DITOLAK":
    case "DIBLOKIR":
      return "Ditolak";
    default:
      return "Menunggu";
  }
}

function statusAnggotaDb(value) {
  switch (value) {
    case "Aktif":
      return "TERVERIFIKASI";
    case "Ditolak":
      return "DITOLAK";
    default:
      return "MENUNGGU";
  }
}

/* STATUS PENGAJUAN SALDO */

function statusPay(value) {
  switch (value) {
    case "DISETUJUI":
      return "Berhasil";
    case "DITOLAK":
      return "Ditolak";
    default:
      return "Menunggu";
  }
}

function statusPayDb(value) {
  switch (value) {
    case "Berhasil":
      return "DISETUJUI";
    case "Ditolak":
      return "DITOLAK";
    default:
      return "MENUNGGU";
  }
}

module.exports = {
  formatTanggalIndo,
  formatWaktuIndo,
  toIso,
  statusAnggota,
  statusAnggotaDb,
  statusPay,
  statusPayDb,
};
