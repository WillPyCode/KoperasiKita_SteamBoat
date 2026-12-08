/* FORMAT TANGGAL & PEMETAAN STATUS */

const BULAN = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

/* FORMAT TANGGAL INDONESIA: 2 Des 2026 */

function formatTanggalIndo(value) {
  if (!value) return "";

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return `${date.getDate()} ${BULAN[date.getMonth()]} ${date.getFullYear()}`;
}

/* FORMAT TANGGAL + WAKTU INDONESIA */

function formatWaktuIndo(value) {
  if (!value) return "";

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) return String(value);

  return `${formatTanggalIndo(date)} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/* KONVERSI TIMESTAMP MYSQL KE ISO */

function toIso(value) {
  if (!value) return null;

  if (value instanceof Date) return value.toISOString();

  const text = String(value);

  if (text.includes("T")) return new Date(text).toISOString();

  return new Date(text.replace(" ", "T") + "+07:00").toISOString();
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
