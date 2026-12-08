/* =========================================================
   API KONSEP TERBARU — KOPERASI MAHASISWA
   Registrasi via master_students, marketplace, event tenant,
   dan dana darurat mikro dengan biaya admin transparan.
   ========================================================= */

const express = require("express");
const crypto = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const QRCode = require("qrcode");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");
const {
  formatTanggalIndo,
  formatWaktuIndo,
  toIso,
} = require("../utils/format");
const { kirimOtp } = require("../utils/otp-delivery");

const router = express.Router();
const uuid = () => crypto.randomUUID();

/* ================= UPLOAD GAMBAR / BUKTI ================= */

const UPLOAD_DIR = path.resolve(__dirname, "..", "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `${Date.now()}-${uuid().slice(0, 8)}${ext || ".bin"}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.mimetype)) {
      return cb(new Error("Hanya gambar PNG, JPG, WEBP, atau GIF yang diizinkan."));
    }
    return cb(null, true);
  },
});

const angka = (value) => Number(value || 0);
const teks = (value) => String(value ?? "").trim();

const tanggalPlusHari = (hari = 14) => {
  const date = new Date();
  date.setDate(date.getDate() + Number(hari || 0));
  return date.toISOString().slice(0, 10);
};

/* Transisi status yang sah — mencegah lompatan status tidak logis. */
const ORDER_TRANSITIONS = {
  pending_payment: ["waiting_verification", "rejected"],
  waiting_verification: ["confirmed", "rejected"],
  confirmed: ["completed", "rejected"],
  completed: [],
  rejected: [],
};

const LOAN_TRANSITIONS = {
  pending: ["approved", "rejected"],
  approved: ["disbursed", "rejected"],
  disbursed: ["repaid"],
  repaid: [],
  rejected: [],
};

const TENANT_TRANSITIONS = {
  pending: ["approved", "rejected"],
  approved: [],
  rejected: [],
};

const bisaTransisi = (map, dari, ke) =>
  Array.isArray(map[dari]) && map[dari].includes(ke);

/* Catat pembayaran dari dompet KoperasiPay. */
async function debitDompet(connection, idPengguna, nominal, idReferensi, keterangan) {
  const nilai = Math.round(angka(nominal));

  if (!idPengguna || nilai <= 0) {
    return { ok: false, reason: "Nominal pembayaran tidak valid.", saldo: 0 };
  }

  await connection.query(
    "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
    [idPengguna]
  );

  const [[dompet]] = await connection.query(
    "SELECT id, saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1 FOR UPDATE",
    [idPengguna]
  );

  if (!dompet) {
    return { ok: false, reason: "Dompet KoperasiPay tidak ditemukan.", saldo: 0 };
  }

  const sebelum = angka(dompet.saldo_aktif);

  if (sebelum < nilai) {
    return {
      ok: false,
      reason: "Saldo KoperasiPay tidak mencukupi. Silakan pilih QRIS.",
      saldo: sebelum,
    };
  }

  const sesudah = sebelum - nilai;

  await connection.query("UPDATE dompet SET saldo_aktif = ? WHERE id = ?", [
    sesudah,
    dompet.id,
  ]);

  await connection.query(
    `INSERT INTO mutasi_dompet
      (kode_mutasi, id_dompet, jenis_kantong, arah_dana, nominal,
       saldo_sebelum, saldo_sesudah, sumber_transaksi, id_referensi, keterangan)
     VALUES (?, ?, 'SALDO_AKTIF', 'KELUAR', ?, ?, ?, 'BELANJA', ?, ?)`,
    [
      "MUT-" + uuid().slice(0, 8).toUpperCase(),
      dompet.id,
      nilai,
      sebelum,
      sesudah,
      idReferensi || null,
      (keterangan || "Pembayaran pesanan marketplace.").slice(0, 255),
    ]
  );

  return { ok: true, saldo: sesudah, sebelum };
}

async function ambilDompet(idPengguna) {
  await pool.query(
    "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
    [idPengguna]
  );

  const [rows] = await pool.query(
    `SELECT id, saldo_aktif, saldo_tertahan, uang_jaminan, simpanan_wajib,
            tunggakan_iuran, dibekukan
       FROM dompet WHERE id_pengguna = ? LIMIT 1`,
    [idPengguna]
  );

  const row = rows[0];

  return {
    saldo: angka(row?.saldo_aktif),
    tertahan: angka(row?.saldo_tertahan),
    jaminan: angka(row?.uang_jaminan),
    simpananWajib: angka(row?.simpanan_wajib),
    tunggakan: angka(row?.tunggakan_iuran),
    dibekukan: Boolean(row?.dibekukan),
  };
}

async function ambilKeranjang(idPengguna) {
  const [rows] = await pool.query(
    `SELECT k.external_id AS id, k.jumlah, k.dibuat_pada,
            pr.external_id AS produk_id, pr.nama_produk, pr.harga,
            pr.stok, pr.status, COALESCE(pr.gambar_url, '') AS gambar_url,
            COALESCE(pr.kategori_ui, 'Lainnya') AS kategori,
            COALESCE(pr.deskripsi, '') AS deskripsi,
            l.external_id AS lapak_id, COALESCE(l.nama_lapak, '') AS lapak,
            p.nama_lengkap AS penjual
       FROM keranjang_item k
       JOIN produk_marketplace pr ON pr.id = k.produk_id AND pr.dihapus_pada IS NULL
       LEFT JOIN lapak l ON l.id = pr.id_lapak
       JOIN pengguna p ON p.id = pr.id_penjual
      WHERE k.user_id = ?
      ORDER BY k.id DESC`,
    [idPengguna]
  );

  const items = rows.map((row) => ({
    id: row.id,
    produkId: row.produk_id,
    nama: row.nama_produk,
    harga: angka(row.harga),
    stok: Number(row.stok),
    status: row.status,
    gambarUrl: row.gambar_url,
    kategori: row.kategori,
    deskripsi: row.deskripsi,
    lapakId: row.lapak_id,
    lapak: row.lapak,
    penjual: row.penjual,
    jumlah: Number(row.jumlah),
    subtotal: angka(row.harga) * Number(row.jumlah),
    tanggal: formatTanggalIndo(row.dibuat_pada),
  }));

  const groupsMap = new Map();

  for (const item of items) {
    const key = item.lapakId || item.lapak || "lainnya";
    const group = groupsMap.get(key) || {
      lapakId: item.lapakId,
      lapak: item.lapak,
      penjual: item.penjual,
      items: [],
      total: 0,
      jumlah: 0,
    };

    group.items.push(item);
    group.total += item.subtotal;
    group.jumlah += item.jumlah;
    groupsMap.set(key, group);
  }

  return {
    items,
    groups: Array.from(groupsMap.values()),
    total: items.reduce((sum, item) => sum + item.subtotal, 0),
    jumlah: items.reduce((sum, item) => sum + item.jumlah, 0),
  };
}

/* Top up saldo KoperasiPay (mode internal). */
async function kreditDompetTopup(connection, idPengguna, nominal, idReferensi, keterangan) {
  const nilai = Math.round(angka(nominal));
  if (!idPengguna || nilai <= 0) return null;

  await connection.query(
    "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
    [idPengguna]
  );

  const [[dompet]] = await connection.query(
    "SELECT id, saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1 FOR UPDATE",
    [idPengguna]
  );

  if (!dompet) return null;

  const sebelum = angka(dompet.saldo_aktif);
  const sesudah = sebelum + nilai;

  await connection.query("UPDATE dompet SET saldo_aktif = ? WHERE id = ?", [
    sesudah,
    dompet.id,
  ]);

  await connection.query(
    `INSERT INTO mutasi_dompet
      (kode_mutasi, id_dompet, jenis_kantong, arah_dana, nominal,
       saldo_sebelum, saldo_sesudah, sumber_transaksi, id_referensi, keterangan)
     VALUES (?, ?, 'SALDO_AKTIF', 'MASUK', ?, ?, ?, 'TOPUP', ?, ?)`,
    [
      "MUT-" + uuid().slice(0, 8).toUpperCase(),
      dompet.id,
      nilai,
      sebelum,
      sesudah,
      idReferensi || null,
      (keterangan || "Top up KoperasiPay.").slice(0, 255),
    ]
  );

  return sesudah;
}

/* Refund pembayaran KoperasiPay ke dompet pembeli. */
async function kreditDompetRefund(connection, idPengguna, nominal, idReferensi, keterangan) {
  const nilai = Math.round(angka(nominal));
  if (!idPengguna || nilai <= 0) return;

  await connection.query(
    "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
    [idPengguna]
  );

  const [[dompet]] = await connection.query(
    "SELECT id, saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1 FOR UPDATE",
    [idPengguna]
  );

  if (!dompet) return;

  const sebelum = angka(dompet.saldo_aktif);
  const sesudah = sebelum + nilai;

  await connection.query("UPDATE dompet SET saldo_aktif = ? WHERE id = ?", [
    sesudah,
    dompet.id,
  ]);

  await connection.query(
    `INSERT INTO mutasi_dompet
      (kode_mutasi, id_dompet, jenis_kantong, arah_dana, nominal,
       saldo_sebelum, saldo_sesudah, sumber_transaksi, id_referensi, keterangan)
     VALUES (?, ?, 'SALDO_AKTIF', 'MASUK', ?, ?, ?, 'BELANJA', ?, ?)`,
    [
      "MUT-" + uuid().slice(0, 8).toUpperCase(),
      dompet.id,
      nilai,
      sebelum,
      sesudah,
      idReferensi || null,
      (keterangan || "Refund pesanan marketplace.").slice(0, 255),
    ]
  );
}

async function kreditDompetPenjual(connection, idPengguna, nominal, idReferensi, keterangan) {
  const nilai = Math.round(angka(nominal));

  if (!idPengguna || nilai <= 0) return;

  await connection.query(
    "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
    [idPengguna]
  );

  const [[dompet]] = await connection.query(
    "SELECT id, saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1 FOR UPDATE",
    [idPengguna]
  );

  if (!dompet) return;

  const sebelum = angka(dompet.saldo_aktif);
  const sesudah = sebelum + nilai;

  await connection.query(
    "UPDATE dompet SET saldo_aktif = ? WHERE id = ?",
    [sesudah, dompet.id]
  );

  await connection.query(
    `INSERT INTO mutasi_dompet
      (kode_mutasi, id_dompet, jenis_kantong, arah_dana, nominal,
       saldo_sebelum, saldo_sesudah, sumber_transaksi, id_referensi, keterangan)
     VALUES (?, ?, 'SALDO_AKTIF', 'MASUK', ?, ?, ?, 'CAIR_JUALAN', ?, ?)`,
    [
      "MUT-" + uuid().slice(0, 8).toUpperCase(),
      dompet.id,
      nilai,
      sebelum,
      sesudah,
      idReferensi || null,
      (keterangan || "Pencairan hasil penjualan marketplace.").slice(0, 255),
    ]
  );
}


const emailValid = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(teks(value));

/* Nomor Indonesia bebas format: 08..., 8..., 62..., +62..., spasi/strip. */
function normalisasiTeleponLokal(value) {
  let digit = String(value || "").replace(/\D/g, "");

  if (!digit) return "";

  if (digit.startsWith("62")) {
    digit = "0" + digit.slice(2);
  } else if (digit.startsWith("8")) {
    digit = "0" + digit;
  }

  return /^0[0-9]{8,14}$/.test(digit) ? digit : "";
}

function varianTelepon(lokal) {
  const tanpaNol = lokal.replace(/^0/, "");
  return [lokal, `62${tanpaNol}`, `+62${tanpaNol}`];
}

const MAKS_PINJAMAN_MIKRO = 500000;
const MIN_PINJAMAN_MIKRO = 50000;
const PERSEN_BIAYA_ADMIN = 0.05;
const MIN_BIAYA_ADMIN = 1000;
const MAKS_BIAYA_ADMIN = 15000;

function hitungBiaya(principal) {
  const pokok = Math.round(angka(principal));

  const biaya = Math.min(
    MAKS_BIAYA_ADMIN,
    Math.max(MIN_BIAYA_ADMIN, Math.round(pokok * PERSEN_BIAYA_ADMIN))
  );

  return {
    principal: pokok,
    adminFee: biaya,
    disbursed: pokok - biaya,
    repayment: pokok,
  };
}

function statusMember(value) {
  if (value === "TERVERIFIKASI") return { status: "verified", label: "Terverifikasi" };
  if (value === "DITOLAK") return { status: "rejected", label: "Ditolak" };
  if (value === "DIBLOKIR") return { status: "rejected", label: "Diblokir" };
  return { status: "pending", label: "Menunggu" };
}

function statusMemberDb(value) {
  if (value === "verified") return "TERVERIFIKASI";
  if (value === "rejected") return "DITOLAK";
  return "MENUNGGU";
}

function statusPesananLabel(value) {
  const map = {
    pending_payment: "Menunggu Pembayaran",
    waiting_verification: "Menunggu Verifikasi",
    confirmed: "Dikonfirmasi",
    completed: "Selesai",
    rejected: "Ditolak",
  };
  return map[value] || "Menunggu Pembayaran";
}

function statusTenantLabel(value) {
  return value === "approved"
    ? "Disetujui"
    : value === "rejected"
    ? "Ditolak"
    : "Menunggu";
}

function statusLoanLabel(value) {
  const map = {
    pending: "Menunggu",
    approved: "Disetujui",
    disbursed: "Dicairkan",
    repaid: "Lunas",
    rejected: "Ditolak",
  };
  return map[value] || "Menunggu";
}

/* ================= QUERY BACA ================= */

async function getMembers() {
  const [rows] = await pool.query(
    `SELECT p.id, p.external_id, p.master_student_id, p.nama_lengkap,
            COALESCE(p.nim, '') AS nim, p.email, p.no_hp,
            COALESCE(p.program_studi, ms.major, '') AS prodi,
            COALESCE(ms.angkatan, 0) AS angkatan,
            p.status_verifikasi, COALESCE(p.alasan_penolakan, '') AS alasan,
            p.tanggal_terverifikasi, p.dibuat_pada
       FROM pengguna p
       LEFT JOIN master_students ms ON ms.id = p.master_student_id
      WHERE p.peran = 'anggota' AND p.dihapus_pada IS NULL
      ORDER BY p.id DESC`
  );

  return rows.map((row) => {
    const status = statusMember(row.status_verifikasi);
    return {
      id: row.external_id,
      userId: row.id,
      masterStudentId: row.master_student_id,
      nama: row.nama_lengkap,
      nim: row.nim,
      email: row.email,
      telepon: row.no_hp || "",
      prodi: row.prodi,
      angkatan: row.angkatan || null,
      status: status.status,
      statusLabel: status.label,
      reason: row.alasan,
      tanggal: formatTanggalIndo(row.dibuat_pada),
      verifiedAt: row.tanggal_terverifikasi ? formatTanggalIndo(row.tanggal_terverifikasi) : "",
    };
  });
}

async function getMasterStudents() {
  const [rows] = await pool.query(
    `SELECT id, nim, campus_email, full_name, major, angkatan
       FROM master_students ORDER BY angkatan DESC, nim ASC`
  );
  return rows.map((row) => ({
    id: row.id,
    nim: row.nim,
    campusEmail: row.campus_email,
    fullName: row.full_name,
    major: row.major,
    angkatan: row.angkatan,
  }));
}

async function getLapaks() {
  const [rows] = await pool.query(
    `SELECT l.id, l.external_id, l.id_pengguna, l.nama_lapak,
            COALESCE(l.deskripsi, '') AS deskripsi,
            COALESCE(l.whatsapp, '') AS whatsapp,
            COALESCE(l.kategori, 'Lainnya') AS kategori, l.status,
            p.nama_lengkap AS pemilik, COALESCE(p.nim, '') AS nim,
            p.external_id AS owner_external,
            (SELECT COUNT(*) FROM produk_marketplace pr
              WHERE pr.id_lapak = l.id AND pr.dihapus_pada IS NULL) AS produk_count
       FROM lapak l
       JOIN pengguna p ON p.id = l.id_pengguna
      WHERE l.dihapus_pada IS NULL
      ORDER BY l.id DESC`
  );

  return rows.map((row) => ({
    id: row.external_id,
    userId: row.owner_external,
    ownerId: row.id_pengguna,
    nama: row.nama_lapak,
    pemilik: row.pemilik,
    nim: row.nim,
    kategori: row.kategori,
    deskripsi: row.deskripsi,
    whatsapp: row.whatsapp,
    status: row.status,
    produkCount: Number(row.produk_count || 0),
  }));
}

async function getProducts() {
  const [rows] = await pool.query(
    `SELECT pr.id, pr.external_id, pr.id_lapak, pr.id_penjual,
            pr.nama_produk, COALESCE(pr.deskripsi, '') AS deskripsi,
            COALESCE(pr.kategori_ui, 'Lainnya') AS kategori_ui,
            COALESCE(pr.gambar_url, '') AS gambar_url,
            pr.harga, pr.stok, pr.status,
            COALESCE(l.nama_lapak, '') AS lapak,
            l.external_id AS lapak_external,
            COALESCE(l.kategori, 'Lainnya') AS lapak_kategori
       FROM produk_marketplace pr
       LEFT JOIN lapak l ON l.id = pr.id_lapak
      WHERE pr.dihapus_pada IS NULL
      ORDER BY pr.id DESC`
  );

  return rows.map((row) => ({
    id: row.external_id,
    lapakId: row.lapak_external,
    lapak: row.lapak,
    nama: row.nama_produk,
    kategori: row.kategori_ui,
    deskripsi: row.deskripsi,
    gambarUrl: row.gambar_url,
    harga: angka(row.harga),
    stok: Number(row.stok),
    status: row.status === "AKTIF" ? "Aktif" : "Nonaktif",
  }));
}

async function getOrders() {
  const [rows] = await pool.query(
    `SELECT ps.id, ps.external_id, ps.kode_pesanan,
            p.external_id AS pembeli_external, p.nama_lengkap AS pembeli,
            COALESCE(p.nim, '') AS nim_pembeli,
            COALESCE(l.nama_lapak, '') AS lapak,
            COALESCE(pr.nama_produk, d.nama_produk_saat_beli, '') AS produk,
            COALESCE(pr.external_id, '') AS produk_external,
            COALESCE(d.jumlah, 0) AS jumlah,
            ps.total_bayar, ps.metode_pembayaran, ps.bukti_transfer_url,
            COALESCE(ps.catatan_pembeli, '') AS catatan,
            COALESCE(ps.status_pesanan, 'pending_payment') AS status_pesanan,
            ps.dibuat_pada
       FROM pesanan_marketplace ps
       JOIN pengguna p ON p.id = ps.id_pembeli
       LEFT JOIN detail_pesanan_marketplace d
              ON d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
       LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
       LEFT JOIN lapak l ON l.id = pr.id_lapak
      WHERE ps.dihapus_pada IS NULL
      ORDER BY ps.id DESC`
  );

  return rows.map((row) => ({
    id: row.external_id,
    kode: row.kode_pesanan,
    pembeli: row.pembeli,
    pembeliId: row.pembeli_external,
    nimPembeli: row.nim_pembeli,
    lapak: row.lapak,
    produk: row.produk,
    produkId: row.produk_external,
    jumlah: Number(row.jumlah || 0),
    total: angka(row.total_bayar),
    metode: row.metode_pembayaran || "transfer",
    buktiTransferUrl: row.bukti_transfer_url || "",
    catatan: row.catatan,
    status: row.status_pesanan,
    statusLabel: statusPesananLabel(row.status_pesanan),
    tanggal: formatWaktuIndo(row.dibuat_pada),
  }));
}

async function getEvents() {
  const [rows] = await pool.query(
    `SELECT e.id, e.title, COALESCE(e.description, '') AS description,
            e.event_date, e.location, e.quota, e.status,
            (SELECT COUNT(*) FROM event_tenants t WHERE t.event_id = e.id) AS tenant_count
       FROM events e ORDER BY e.event_date DESC, e.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    date: String(row.event_date).slice(0, 10),
    dateLabel: formatTanggalIndo(row.event_date),
    location: row.location,
    quota: Number(row.quota),
    status: row.status,
    tenantCount: Number(row.tenant_count || 0),
  }));
}

async function getEventTenants() {
  const [rows] = await pool.query(
    `SELECT t.id, t.event_id, t.booth_name, t.category, t.product_summary,
            COALESCE(t.notes, '') AS notes, t.status,
            COALESCE(t.admin_note, '') AS admin_note, t.dibuat_pada,
            e.title AS event_title,
            p.external_id AS user_external, p.nama_lengkap AS nama,
            COALESCE(p.nim, '') AS nim,
            COALESCE(p.program_studi, '') AS prodi
       FROM event_tenants t
       JOIN events e ON e.id = t.event_id
       JOIN pengguna p ON p.id = t.user_id
      ORDER BY t.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    eventId: row.event_id,
    event: row.event_title,
    userId: row.user_external,
    nama: row.nama,
    nim: row.nim,
    prodi: row.prodi,
    boothName: row.booth_name,
    category: row.category,
    productSummary: row.product_summary || "",
    notes: row.notes,
    status: row.status,
    statusLabel: statusTenantLabel(row.status),
    adminNote: row.admin_note,
    tanggal: formatTanggalIndo(row.dibuat_pada),
  }));
}

async function getEmergencyLoans() {
  const [rows] = await pool.query(
    `SELECT el.id, el.code, el.principal_amount, el.admin_fee,
            el.disbursed_amount, el.repayment_amount, el.purpose,
            el.disbursement_account, el.due_date, el.status,
            COALESCE(el.admin_note, '') AS admin_note, el.dibuat_pada,
            p.external_id AS user_external, p.nama_lengkap AS nama,
            COALESCE(p.nim, '') AS nim
       FROM emergency_loans el
       JOIN pengguna p ON p.id = el.user_id
      ORDER BY el.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    userId: row.user_external,
    nama: row.nama,
    nim: row.nim,
    principal: angka(row.principal_amount),
    adminFee: angka(row.admin_fee),
    disbursed: angka(row.disbursed_amount),
    repayment: angka(row.repayment_amount),
    purpose: row.purpose,
    account: row.disbursement_account,
    dueDate: String(row.due_date).slice(0, 10),
    dueDateLabel: formatTanggalIndo(row.due_date),
    status: row.status,
    statusLabel: statusLoanLabel(row.status),
    adminNote: row.admin_note,
    tanggal: formatTanggalIndo(row.dibuat_pada),
  }));
}

async function getLogs() {
  const [rows] = await pool.query(
    `SELECT l.external_id AS id, COALESCE(p.nama_lengkap, 'Admin') AS admin,
            l.peran_pelaku, l.nama_tabel, l.jenis_aksi,
            COALESCE(l.keterangan, '') AS keterangan, l.status, l.dibuat_pada
       FROM log_aktivitas l
       LEFT JOIN pengguna p ON p.id = l.id_pelaku
      ORDER BY l.id DESC LIMIT 300`
  );

  return rows.map((row) => ({
    id: row.id,
    admin: row.admin,
    role: row.peran_pelaku,
    waktu: toIso(row.dibuat_pada),
    modul: row.nama_tabel,
    aktivitas: row.jenis_aksi,
    keterangan: row.keterangan,
    status: row.status,
  }));
}

async function getAdmins() {
  const [rows] = await pool.query(
    `SELECT external_id, nama_lengkap, email, jabatan, peran, status_verifikasi
       FROM pengguna
      WHERE peran IN ('admin_aplikasi', 'kepala_koperasi')
        AND dihapus_pada IS NULL
      ORDER BY FIELD(peran, 'kepala_koperasi', 'admin_aplikasi'), id`
  );

  return rows.map((row) => ({
    id: row.external_id,
    nama: row.nama_lengkap,
    email: row.email,
    role: row.jabatan || (row.peran === "kepala_koperasi" ? "Ketua Koperasi" : "Administrator"),
    status: row.status_verifikasi === "TERVERIFIKASI" ? "Aktif" : "Nonaktif",
  }));
}

async function getSystem() {
  const [rows] = await pool.query(
    `SELECT nama_koperasi, institusi, email, telepon, alamat
       FROM pengaturan_sistem WHERE id = 1 LIMIT 1`
  );

  if (rows.length === 0) {
    return {
      namaKoperasi: "KoperasiKita",
      institusi: "",
      email: "",
      telepon: "",
      alamat: "",
    };
  }

  const row = rows[0];
  return {
    namaKoperasi: row.nama_koperasi,
    institusi: row.institusi || "",
    email: row.email || "",
    telepon: row.telepon || "",
    alamat: row.alamat || "",
  };
}

function mapProfile(user) {
  return {
    id: user.external_id,
    nama: user.nama_lengkap,
    email: user.email,
    telepon: user.no_hp || "",
    role: user.jabatan || "Administrator",
    status: user.status_verifikasi === "DIBLOKIR" ? "Nonaktif" : "Aktif",
  };
}

async function cariPengguna(identifier) {
  if (!identifier) return null;

  const [rows] = await pool.query(
    `SELECT id, external_id, nama_lengkap, nim, email, no_hp, program_studi
       FROM pengguna
      WHERE (external_id = ? OR nim = ?) AND dihapus_pada IS NULL
      LIMIT 1`,
    [identifier, identifier]
  );

  return rows[0] || null;
}

async function tulisLog(idPelaku, peran, aksi, modul, idData, keterangan) {
  await pool.query(
    `INSERT INTO log_aktivitas
      (external_id, id_pelaku, peran_pelaku, jenis_aksi, nama_tabel,
       id_data, keterangan, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Berhasil')`,
    [
      "LOG-" + uuid().slice(0, 8).toUpperCase(),
      idPelaku || null,
      peran || "Sistem",
      aksi,
      modul,
      idData || 1,
      keterangan || "",
    ]
  );
}

/* ================= ROUTE PUBLIK ================= */

router.get("/public/student-lookup", async (req, res, next) => {
  try {
    const nim = teks(req.query.nim);
    const campusEmail = teks(req.query.campus_email || req.query.email).toLowerCase();

    if (!nim || !campusEmail) {
      return res.status(400).json({ error: "NIM dan email kampus wajib diisi." });
    }

    const [rows] = await pool.query(
      `SELECT nim, campus_email, full_name, major, angkatan
         FROM master_students
        WHERE nim = ? AND LOWER(campus_email) = ?
        LIMIT 1`,
      [nim, campusEmail]
    );

    if (rows.length === 0) {
      return res.json({ found: false, message: "NIM dan email kampus tidak cocok." });
    }

    return res.json({
      found: true,
      student: {
        nim: rows[0].nim,
        campusEmail: rows[0].campus_email,
        fullName: rows[0].full_name,
        major: rows[0].major,
        angkatan: rows[0].angkatan,
      },
    });
  } catch (error) {
    return next(error);
  }
});

/* Cek status pendaftaran tanpa login (agar akun yang ditolak tahu alasannya). */
async function kirimStatusPendaftaran(req, res, next) {
  try {
    const nim = teks(req.query.nim || req.body?.nim);
    const email = teks(
      req.query.campus_email || req.query.email || req.body?.campus_email || req.body?.email
    ).toLowerCase();

    if (!nim || !email) {
      return res.status(400).json({ error: "NIM dan email kampus wajib diisi." });
    }

    const [rows] = await pool.query(
      `SELECT p.nama_lengkap, p.nim, p.email, p.status_verifikasi,
              COALESCE(p.alasan_penolakan, '') AS alasan, p.dibuat_pada
         FROM pengguna p
        WHERE p.nim = ? AND LOWER(p.email) = ? AND p.peran = 'anggota'
          AND p.dihapus_pada IS NULL
        LIMIT 1`,
      [nim, email]
    );

    if (rows.length === 0) {
      return res.json({
        found: false,
        status: "belum_terdaftar",
        statusLabel: "Belum terdaftar",
        message: "Belum ada pendaftaran dengan NIM dan email tersebut.",
      });
    }

    const row = rows[0];
    const status = statusMember(row.status_verifikasi);

    return res.json({
      found: true,
      status: status.status,
      statusLabel:
        row.status_verifikasi === "TERVERIFIKASI"
          ? "Terverifikasi"
          : row.status_verifikasi === "DITOLAK"
          ? "Ditolak"
          : row.status_verifikasi === "DIBLOKIR"
          ? "Diblokir"
          : "Menunggu ACC Humas",
      reason: row.alasan,
      account: {
        nama: row.nama_lengkap,
        nim: row.nim,
        email: row.email,
        tanggal: formatTanggalIndo(row.dibuat_pada),
      },
      message:
        row.status_verifikasi === "DITOLAK"
          ? `Pendaftaran ditolak. Alasan: ${row.alasan || "tidak disebutkan"}. Anda dapat mendaftar ulang dengan memperbaiki data.`
          : row.status_verifikasi === "TERVERIFIKASI"
          ? "Akun sudah terverifikasi. Silakan login."
          : "Pendaftaran masih menunggu ACC tim Humas.",
    });
  } catch (error) {
    return next(error);
  }
}

router.get("/public/registration-status", kirimStatusPendaftaran);
router.post("/public/registration-status", kirimStatusPendaftaran);

/* ---------- LUPA KATA SANDI (OTP NYATA, TERSIMPAN DI DATABASE) ---------- */

router.post("/public/password-reset/request", async (req, res, next) => {
  try {
    const email = teks(req.body?.email).toLowerCase();
    const teleponInput = teks(req.body?.telepon || req.body?.phone);
    const telepon = normalisasiTeleponLokal(teleponInput);

    if (!email && !teleponInput) {
      return res.status(400).json({ error: "Email atau nomor WhatsApp wajib diisi." });
    }

    if (email && !emailValid(email)) {
      return res.status(400).json({ error: "Alamat email tidak valid." });
    }

    if (teleponInput && !telepon) {
      return res.status(400).json({
        error:
          "Nomor WhatsApp tidak valid. Gunakan format 08..., 62..., atau +62... (9–15 digit).",
      });
    }

    let users = [];

    if (telepon) {
      const varian = varianTelepon(telepon);

      [users] = await pool.query(
        `SELECT id, nama_lengkap, email, no_hp FROM pengguna
          WHERE dihapus_pada IS NULL
            AND status_verifikasi <> 'DIBLOKIR'
            AND REPLACE(REPLACE(REPLACE(REPLACE(no_hp, ' ', ''), '-', ''), '.', ''), '+', '') IN (?, ?, ?)
          LIMIT 1`,
        varian
      );
    } else {
      [users] = await pool.query(
        `SELECT id, nama_lengkap, email, no_hp FROM pengguna
          WHERE LOWER(email) = ? AND dihapus_pada IS NULL
            AND status_verifikasi <> 'DIBLOKIR'
          LIMIT 1`,
        [email]
      );
    }

    /* Selalu jawab sama agar data akun tidak bisa ditebak (anti-enumerasi). */
    if (users.length === 0) {
      return res.json({
        ok: true,
        message:
          "Jika data terdaftar, kode verifikasi telah dibuat. Periksa email atau WhatsApp Anda.",
      });
    }

    const user = users[0];
    const otp = String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(otp, 10);

    await pool.query(
      `UPDATE password_resets SET used = 1
        WHERE user_id = ? AND used = 0`,
      [user.id]
    );

    await pool.query(
      `INSERT INTO password_resets (user_id, email, otp_hash, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [user.id, user.email, hash]
    );

    await tulisLog(
      user.id,
      "Sistem",
      "Permintaan Reset Kata Sandi",
      "pengguna",
      user.id,
      `Kode OTP reset dibuat untuk ${user.email}${telepon ? ` / ${telepon}` : ""}.`
    ).catch(() => {});

    const pengiriman = await kirimOtp({
      email: user.email,
      telepon: telepon || user.no_hp,
      nama: user.nama_lengkap,
      otp,
      kanal: telepon ? "whatsapp" : "email",
    });

    const bolehTampilkanDevOtp =
      process.env.NODE_ENV !== "production" ||
      process.env.EXPOSE_RESET_OTP === "true";

    const devOtp = !pengiriman.sent && bolehTampilkanDevOtp ? otp : undefined;

    if (pengiriman.sent) {
      console.log(
        `[reset-password] OTP terkirim via ${pengiriman.channel} untuk ${user.email}`
      );
    } else {
      console.warn(
        `[reset-password] Pengiriman eksternal gagal: ${pengiriman.reason}`
      );

      if (devOtp) {
        console.log(
          `[reset-password] Kode verifikasi pengembangan ${user.email}: ${otp} (berlaku 10 menit)`
        );
      }
    }

    return res.json({
      ok: true,
      /* Pesan disamakan agar keberadaan akun tidak bisa ditebak. */
      message: devOtp
        ? "Kode verifikasi dibuat. Periksa kode yang ditampilkan aplikasi."
        : "Jika data terdaftar, kode verifikasi telah dikirim melalui email atau WhatsApp.",
      devOtp,
      expiresInMinutes: 10,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/public/password-reset/confirm", async (req, res, next) => {
  try {
    const email = teks(req.body?.email).toLowerCase();
    const teleponInput = teks(req.body?.telepon || req.body?.phone);
    const telepon = normalisasiTeleponLokal(teleponInput);
    const otp = teks(req.body?.otp);
    const password = String(req.body?.password || "");

    if ((!email && !teleponInput) || otp.length !== 6) {
      return res.status(400).json({
        error: "Email/nomor WhatsApp dan 6 digit kode verifikasi wajib diisi.",
      });
    }

    if (email && !emailValid(email)) {
      return res.status(400).json({ error: "Alamat email tidak valid." });
    }

    if (teleponInput && !telepon) {
      return res.status(400).json({ error: "Nomor WhatsApp tidak valid." });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: "Kata sandi baru minimal 8 karakter." });
    }

    let users = [];

    if (telepon) {
      const varian = varianTelepon(telepon);

      [users] = await pool.query(
        `SELECT id, email FROM pengguna
          WHERE dihapus_pada IS NULL
            AND REPLACE(REPLACE(REPLACE(REPLACE(no_hp, ' ', ''), '-', ''), '.', ''), '+', '') IN (?, ?, ?)
          LIMIT 1`,
        varian
      );
    } else {
      [users] = await pool.query(
        `SELECT id, email FROM pengguna
          WHERE LOWER(email) = ? AND dihapus_pada IS NULL
          LIMIT 1`,
        [email]
      );
    }

    if (users.length === 0) {
      return res.status(400).json({
        error: "Kode verifikasi tidak ditemukan atau sudah kedaluwarsa.",
      });
    }

    const user = users[0];

    const [rows] = await pool.query(
      `SELECT pr.id, pr.user_id, pr.otp_hash, pr.attempts
         FROM password_resets pr
        WHERE pr.user_id = ? AND pr.used = 0 AND pr.expires_at > NOW()
        ORDER BY pr.id DESC LIMIT 1`,
      [user.id]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: "Kode verifikasi tidak ditemukan atau sudah kedaluwarsa." });
    }

    const reset = rows[0];
    const cocok = await bcrypt.compare(otp, reset.otp_hash);

    if (!cocok) {
      const attempts = Number(reset.attempts) + 1;

      if (attempts >= 5) {
        await pool.query("UPDATE password_resets SET used = 1, attempts = ? WHERE id = ?", [attempts, reset.id]);
        return res.status(429).json({ error: "Terlalu banyak percobaan. Minta kode baru." });
      }

      await pool.query("UPDATE password_resets SET attempts = ? WHERE id = ?", [attempts, reset.id]);
      return res.status(400).json({ error: "Kode verifikasi salah." });
    }

    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `UPDATE pengguna
          SET kata_sandi = ?, versi_sesi = versi_sesi + 1
        WHERE id = ?`,
      [hash, reset.user_id]
    );

    await pool.query("UPDATE password_resets SET used = 1 WHERE id = ?", [reset.id]);

    await tulisLog(
      reset.user_id,
      "Sistem",
      "Reset Kata Sandi",
      "pengguna",
      reset.user_id,
      `Kata sandi ${user.email} berhasil diubah melalui kode verifikasi.`
    ).catch(() => {});

    return res.json({ ok: true, message: "Kata sandi berhasil diubah. Silakan login." });
  } catch (error) {
    return next(error);
  }
});

router.post("/public/register-student", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const nim = teks(req.body?.nim);
    const campusEmail = teks(req.body?.campus_email || req.body?.email).toLowerCase();
    const password = String(req.body?.password || "");
    const teleponInput = teks(req.body?.telepon || req.body?.no_hp);
    const telepon = normalisasiTeleponLokal(teleponInput);

    if (!nim || !campusEmail || !password) {
      return res.status(400).json({ error: "NIM, email kampus, dan kata sandi wajib diisi." });
    }

    if (!emailValid(campusEmail)) {
      return res.status(400).json({ error: "Alamat email kampus tidak valid." });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: "Kata sandi minimal 8 karakter." });
    }

    if (teleponInput && !telepon) {
      return res.status(400).json({
        error:
          "Nomor WhatsApp tidak valid. Gunakan format 08..., 62..., atau +62... (9–15 digit).",
      });
    }

    const [students] = await connection.query(
      `SELECT * FROM master_students
        WHERE nim = ? AND LOWER(campus_email) = ? LIMIT 1`,
      [nim, campusEmail]
    );

    if (students.length === 0) {
      return res.status(400).json({
        error: "NIM dan email kampus tidak cocok dengan data mahasiswa kampus.",
      });
    }

    const student = students[0];

    const [duplikat] = await connection.query(
      `SELECT id, external_id, status_verifikasi, dihapus_pada FROM pengguna
        WHERE (nim = ? OR email = ?) LIMIT 1`,
      [nim, campusEmail]
    );

    const noHp = telepon || "08" + String(crypto.randomInt(100000000, 999999999));

    /* Nomor HP unik: cegah dua akun memakai nomor yang sama. */
    if (telepon) {
      const [hpRows] = await connection.query(
        `SELECT id, dihapus_pada FROM pengguna
          WHERE REPLACE(REPLACE(REPLACE(REPLACE(no_hp, ' ', ''), '-', ''), '.', ''), '+', '') IN (?, ?, ?)
          LIMIT 1`,
        varianTelepon(telepon)
      );

      if (hpRows.length > 0 && hpRows[0].id !== duplikat[0]?.id) {
        return res.status(409).json({
          error: "Nomor WhatsApp sudah digunakan akun lain.",
        });
      }
    }

    const nik = String(Date.now()).slice(-10) + String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(password, 10);

    /* Akun lama yang ditolak atau pernah dihapus boleh mendaftar ulang. */
    if (duplikat.length > 0) {
      const existing = duplikat[0];
      const dihapus = Boolean(existing.dihapus_pada);

      if (!dihapus && existing.status_verifikasi === "MENUNGGU") {
        return res.status(409).json({
          error:
            "Pendaftaran Anda masih menunggu ACC Humas. Cek status pendaftaran untuk melihat perkembangannya.",
        });
      }

      if (!dihapus && existing.status_verifikasi === "TERVERIFIKASI") {
        return res.status(409).json({
          error: "NIM atau email kampus sudah terdaftar dan terverifikasi. Silakan login.",
        });
      }

      if (!dihapus && existing.status_verifikasi === "DIBLOKIR") {
        return res.status(403).json({
          error: "Akun Anda diblokir. Silakan hubungi pengurus koperasi.",
        });
      }

      /* DITOLAK / BELUM_VERIF / akun terhapus: izinkan daftar ulang. */
      await connection.beginTransaction();

      await connection.query(
        `UPDATE pengguna
            SET master_student_id = ?, nama_lengkap = ?, email = ?, kata_sandi = ?,
                no_hp = ?, nik = ?, nim = ?, program_studi = ?,
                status_verifikasi = 'MENUNGGU', alasan_penolakan = NULL,
                tanggal_terverifikasi = NULL, dihapus_pada = NULL,
                versi_sesi = versi_sesi + 1
          WHERE id = ?`,
        [
          student.id,
          student.full_name,
          student.campus_email,
          hash,
          noHp,
          nik,
          student.nim,
          student.major,
          existing.id,
        ]
      );

      await connection.query(
        "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
        [existing.id]
      );

      await connection.commit();

      await tulisLog(
        existing.id,
        "Mahasiswa",
        "Daftar Ulang Mahasiswa",
        "master_students",
        existing.id,
        `${student.full_name} (${student.nim}) mendaftar ulang setelah ditolak.`
      ).catch(() => {});

      return res.status(200).json({
        message: "Pendaftaran ulang berhasil. Akun menunggu ACC ulang tim Humas.",
        account: {
          nama: student.full_name,
          nim: student.nim,
          email: student.campus_email,
          major: student.major,
          status: "pending",
        },
      });
    }

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO pengguna
        (external_id, master_student_id, nama_lengkap, email, kata_sandi, no_hp,
         peran, kategori_akun, nik, nim, program_studi, status_verifikasi, jabatan)
       VALUES (?, ?, ?, ?, ?, ?, 'anggota', 'mahasiswa', ?, ?, ?, 'MENUNGGU', 'Mahasiswa')`,
      [
        uuid(),
        student.id,
        student.full_name,
        student.campus_email,
        hash,
        noHp,
        nik,
        student.nim,
        student.major,
      ]
    );

    await connection.query(
      "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
      [result.insertId]
    );

    await connection.commit();

    /* Log ditulis setelah commit agar FK id_pelaku tidak menunggu lock. */
    await tulisLog(
      result.insertId,
      "Mahasiswa",
      "Registrasi Mahasiswa",
      "master_students",
      result.insertId,
      `Pendaftaran ${student.full_name} (${student.nim}) menunggu ACC Humas.`
    ).catch(() => {});

    return res.status(201).json({
      message: "Pendaftaran berhasil. Akun menunggu ACC tim Humas.",
      account: {
        nama: student.full_name,
        nim: student.nim,
        email: student.campus_email,
        major: student.major,
        status: "pending",
      },
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* ================= LOGIN & API MAHASISWA ================= */

const { signToken, verifyToken } = require("../utils/jwt");

async function requireStudent(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: "Token mahasiswa tidak ditemukan." });
    }

    const payload = verifyToken(token);
    const [rows] = await pool.query(
      `SELECT id, external_id, nama_lengkap, nim, email, no_hp, program_studi,
              status_verifikasi
         FROM pengguna
        WHERE id = ? AND peran = 'anggota' AND dihapus_pada IS NULL
        LIMIT 1`,
      [payload.sub]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Akun mahasiswa tidak ditemukan." });
    }

    if (rows[0].status_verifikasi !== "TERVERIFIKASI") {
      return res.status(403).json({
        error: "Akun belum diverifikasi Humas. Fitur mahasiswa belum tersedia.",
      });
    }

    req.student = rows[0];
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Sesi mahasiswa tidak valid." });
  }
}

router.post("/public/student-login", async (req, res, next) => {
  try {
    const email = teks(req.body?.email || req.body?.campus_email).toLowerCase();
    const password = String(req.body?.password || "");

    if (!email || !password) {
      return res.status(400).json({ error: "Email kampus dan kata sandi wajib diisi." });
    }

    const [rows] = await pool.query(
      `SELECT id, external_id, nama_lengkap, email, kata_sandi,
              program_studi, status_verifikasi
         FROM pengguna
        WHERE LOWER(email) = ? AND peran = 'anggota' AND dihapus_pada IS NULL
        LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Email atau kata sandi salah." });
    }

    const user = rows[0];
    const cocok = await bcrypt.compare(password, user.kata_sandi || "");

    if (!cocok) {
      return res.status(401).json({ error: "Email atau kata sandi salah." });
    }

    if (user.status_verifikasi !== "TERVERIFIKASI") {
      return res.status(403).json({
        error: "Akun masih menunggu ACC Humas dan belum dapat digunakan.",
      });
    }

    return res.json({
      token: signToken(user),
      student: {
        id: user.external_id,
        nama: user.nama_lengkap,
        email: user.email,
        prodi: user.program_studi,
      },
    });
  } catch (error) {
    return next(error);
  }
});

/* Unggah gambar untuk mahasiswa. */
router.post(
  "/student/uploads",
  requireStudent,
  upload.single("file"),
  async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "Berkas gambar wajib diunggah." });
    }

    return res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
      mime: req.file.mimetype,
    });
  }
);

async function getStudentBootstrap(student) {
  const [lapakRows] = await pool.query(
    `SELECT id, external_id, nama_lapak, COALESCE(deskripsi, '') AS deskripsi,
            COALESCE(whatsapp, '') AS whatsapp, COALESCE(kategori, 'Lainnya') AS kategori,
            status
       FROM lapak
      WHERE id_pengguna = ? AND dihapus_pada IS NULL
      ORDER BY id DESC`,
    [student.id]
  );

  const [productRows] = await pool.query(
    `SELECT pr.external_id AS id, pr.nama_produk, COALESCE(pr.deskripsi, '') AS deskripsi,
            COALESCE(pr.kategori_ui, 'Lainnya') AS kategori,
            COALESCE(pr.gambar_url, '') AS gambar_url, pr.harga, pr.stok, pr.status,
            l.external_id AS lapak_id, COALESCE(l.nama_lapak, '') AS lapak
       FROM produk_marketplace pr
       LEFT JOIN lapak l ON l.id = pr.id_lapak
      WHERE pr.id_penjual = ? AND pr.dihapus_pada IS NULL
      ORDER BY pr.id DESC`,
    [student.id]
  );

  const [orderRows] = await pool.query(
    `SELECT ps.external_id AS id, ps.kode_pesanan, ps.total_bayar,
            ps.metode_pembayaran, ps.bukti_transfer_url,
            COALESCE(ps.catatan_pembeli, '') AS catatan,
            COALESCE(ps.status_pesanan, 'pending_payment') AS status,
            ps.dibuat_pada, ps.dibayar_pada, ps.referensi_pembayaran,
            GROUP_CONCAT(
              CONCAT(d.jumlah, '× ', COALESCE(d.nama_produk_saat_beli, pr.nama_produk, 'Produk'))
              ORDER BY d.id SEPARATOR ', '
            ) AS produk,
            COALESCE(SUM(d.jumlah), 0) AS jumlah,
            COUNT(d.id) AS jumlah_item
       FROM pesanan_marketplace ps
       LEFT JOIN detail_pesanan_marketplace d
              ON d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
       LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
      WHERE ps.id_pembeli = ? AND ps.dihapus_pada IS NULL
      GROUP BY ps.id
      ORDER BY ps.id DESC`,
    [student.id]
  );

  const [loanRows] = await pool.query(
    `SELECT id, code, principal_amount, admin_fee, disbursed_amount,
            repayment_amount, purpose, disbursement_account, due_date,
            status, COALESCE(admin_note, '') AS admin_note, dibuat_pada
       FROM emergency_loans
      WHERE user_id = ? ORDER BY id DESC`,
    [student.id]
  );

  const [tenantRows] = await pool.query(
    `SELECT t.id, t.booth_name, t.category, t.product_summary,
            COALESCE(t.notes, '') AS notes, t.status,
            COALESCE(t.admin_note, '') AS admin_note, t.dibuat_pada,
            e.title AS event_title, e.event_date
       FROM event_tenants t
       JOIN events e ON e.id = t.event_id
      WHERE t.user_id = ? ORDER BY t.id DESC`,
    [student.id]
  );

  const wallet = await ambilDompet(student.id);

  const [mutasiRows] = await pool.query(
    `SELECT m.kode_mutasi, m.arah_dana, m.nominal, m.saldo_sebelum,
            m.saldo_sesudah, m.sumber_transaksi, COALESCE(m.keterangan, '') AS keterangan,
            m.dibuat_pada
       FROM mutasi_dompet m
       JOIN dompet d ON d.id = m.id_dompet
      WHERE d.id_pengguna = ?
      ORDER BY m.id DESC
      LIMIT 50`,
    [student.id]
  );

  wallet.mutations = mutasiRows.map((row) => ({
    kode: row.kode_mutasi,
    arah: row.arah_dana,
    nominal: angka(row.nominal),
    sebelum: angka(row.saldo_sebelum),
    sesudah: angka(row.saldo_sesudah),
    sumber: row.sumber_transaksi,
    keterangan: row.keterangan,
    tanggal: formatWaktuIndo(row.dibuat_pada),
  }));

  const cart = await ambilKeranjang(student.id);

  return {
    wallet,
    cart,
    profile: {
      id: student.external_id,
      nama: student.nama_lengkap,
      nim: student.nim,
      email: student.email,
      telepon: student.no_hp || "",
      prodi: student.program_studi || "",
    },
    lapak: lapakRows.map((row) => ({
      id: row.external_id,
      nama: row.nama_lapak,
      deskripsi: row.deskripsi,
      whatsapp: row.whatsapp,
      kategori: row.kategori,
      status: row.status,
    })),
    products: productRows.map((row) => ({
      id: row.id,
      nama: row.nama_produk,
      deskripsi: row.deskripsi,
      kategori: row.kategori,
      gambarUrl: row.gambar_url,
      harga: angka(row.harga),
      stok: Number(row.stok),
      status: row.status === "AKTIF" ? "Aktif" : "Nonaktif",
      lapakId: row.lapak_id,
      lapak: row.lapak,
    })),
    orders: orderRows.map((row) => ({
      id: row.id,
      kode: row.kode_pesanan,
      produk: row.produk,
      jumlah: Number(row.jumlah || 0),
      jumlahItem: Number(row.jumlah_item || 0),
      total: angka(row.total_bayar),
      metode: row.metode_pembayaran || "transfer",
      buktiTransferUrl: row.bukti_transfer_url || "",
      catatan: row.catatan,
      status: row.status,
      statusLabel: statusPesananLabel(row.status),
      tanggal: formatWaktuIndo(row.dibuat_pada),
      tanggalIso: toIso(row.dibuat_pada),
      dibayarPada: row.dibayar_pada ? formatWaktuIndo(row.dibayar_pada) : "",
      referensi: row.referensi_pembayaran || "",
      bisaDibatalkan: ["pending_payment", "waiting_verification"].includes(row.status),
    })),
    loans: loanRows.map((row) => ({
      id: row.id,
      code: row.code,
      principal: angka(row.principal_amount),
      adminFee: angka(row.admin_fee),
      disbursed: angka(row.disbursed_amount),
      repayment: angka(row.repayment_amount),
      purpose: row.purpose,
      account: row.disbursement_account,
      dueDate: String(row.due_date).slice(0, 10),
      dueDateLabel: formatTanggalIndo(row.due_date),
      status: row.status,
      statusLabel: statusLoanLabel(row.status),
      adminNote: row.admin_note,
      tanggal: formatTanggalIndo(row.dibuat_pada),
    })),
    eventTenants: tenantRows.map((row) => ({
      id: row.id,
      event: row.event_title,
      date: String(row.event_date).slice(0, 10),
      boothName: row.booth_name,
      category: row.category,
      productSummary: row.product_summary || "",
      notes: row.notes,
      status: row.status,
      statusLabel: statusTenantLabel(row.status),
      adminNote: row.admin_note,
      tanggal: formatTanggalIndo(row.dibuat_pada),
    })),
    notifications: [
      ...orderRows
        .filter((row) => row.status !== "pending_payment")
        .slice(0, 5)
        .map((row) => ({
          id: `order-${row.id}`,
          title: `Pesanan ${row.kode_pesanan}`,
          message: `Status: ${statusPesananLabel(row.status)}`,
          type: row.status === "rejected" ? "danger" : "info",
        })),
      ...loanRows
        .filter((row) => row.status !== "pending")
        .slice(0, 5)
        .map((row) => ({
          id: `loan-${row.id}`,
          title: `Dana Darurat ${row.code}`,
          message: `Status: ${statusLoanLabel(row.status)}`,
          type: row.status === "rejected" ? "danger" : "info",
        })),
      ...tenantRows
        .filter((row) => row.status !== "pending")
        .slice(0, 5)
        .map((row) => ({
          id: `tenant-${row.id}`,
          title: `Tenant ${row.booth_name}`,
          message: `Status: ${statusTenantLabel(row.status)}`,
          type: row.status === "rejected" ? "danger" : "info",
        })),
    ],
  };
}

router.put("/student/profile", requireStudent, async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = teks(body.nama);
    const telepon = teks(body.telepon);

    if (!nama) {
      return res.status(400).json({ error: "Nama wajib diisi." });
    }

    await pool.query(
      `UPDATE pengguna SET nama_lengkap = ?, no_hp = ? WHERE id = ?`,
      [nama, telepon || req.student.no_hp || "-", req.student.id]
    );

    return res.json({ nama, telepon });
  } catch (error) {
    return next(error);
  }
});

router.put("/student/password", requireStudent, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    if (newPassword.length < 8) {
      return res.status(400).json({ error: "Kata sandi baru minimal 8 karakter." });
    }

    const [rows] = await pool.query(
      "SELECT kata_sandi FROM pengguna WHERE id = ? LIMIT 1",
      [req.student.id]
    );

    const cocok = await bcrypt.compare(currentPassword, rows[0]?.kata_sandi || "");

    if (!cocok) {
      return res.status(400).json({ error: "Kata sandi saat ini salah." });
    }

    await pool.query(
      `UPDATE pengguna SET kata_sandi = ?, versi_sesi = versi_sesi + 1 WHERE id = ?`,
      [await bcrypt.hash(newPassword, 10), req.student.id]
    );

    return res.json({ ok: true, message: "Kata sandi berhasil diubah." });
  } catch (error) {
    return next(error);
  }
});

router.get("/student/bootstrap", requireStudent, async (req, res, next) => {
  try {
    return res.json(await getStudentBootstrap(req.student));
  } catch (error) {
    return next(error);
  }
});

/* Katalog produk untuk mahasiswa (browse / search / filter). */
router.get("/student/products", requireStudent, async (req, res, next) => {
  try {
    const keyword = teks(req.query.search || req.query.q);
    const kategori = teks(req.query.kategori);
    const lapakId = teks(req.query.lapak);
    const hargaMin = angka(req.query.harga_min);
    const hargaMaks = angka(req.query.harga_maks);
    const sort = teks(req.query.sort) || "terbaru";
    const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 24));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const where = [
      "pr.dihapus_pada IS NULL",
      "pr.status = 'AKTIF'",
      "pr.stok > 0",
      "l.dihapus_pada IS NULL",
    ];
    const values = [];

    if (keyword) {
      where.push(
        "(pr.nama_produk LIKE ? OR pr.deskripsi LIKE ? OR l.nama_lapak LIKE ? OR p.nama_lengkap LIKE ?)"
      );
      values.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    if (kategori && kategori !== "Semua") {
      where.push("pr.kategori_ui = ?");
      values.push(kategori);
    }

    if (lapakId) {
      where.push("l.external_id = ?");
      values.push(lapakId);
    }

    if (hargaMin > 0) {
      where.push("pr.harga >= ?");
      values.push(hargaMin);
    }

    if (hargaMaks > 0) {
      where.push("pr.harga <= ?");
      values.push(hargaMaks);
    }

    const orderBy = {
      termurah: "pr.harga ASC, pr.id DESC",
      termahal: "pr.harga DESC, pr.id DESC",
      nama: "pr.nama_produk ASC",
      stok: "pr.stok DESC, pr.id DESC",
      terbaru: "pr.id DESC",
    }[sort] || "pr.id DESC";

    const fromSql = `
      FROM produk_marketplace pr
      JOIN lapak l ON l.id = pr.id_lapak
      JOIN pengguna p ON p.id = pr.id_penjual
      WHERE ${where.join(" AND ")}`;

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total ${fromSql}`,
      values
    );

    const [rows] = await pool.query(
      `SELECT pr.external_id AS id, pr.nama_produk, COALESCE(pr.deskripsi, '') AS deskripsi,
              COALESCE(pr.kategori_ui, 'Lainnya') AS kategori,
              COALESCE(pr.gambar_url, '') AS gambar_url, pr.harga, pr.stok,
              l.external_id AS lapak_id, COALESCE(l.nama_lapak, '') AS lapak,
              COALESCE(l.whatsapp, '') AS whatsapp,
              p.nama_lengkap AS penjual
       ${fromSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    return res.json({
      total: Number(countRow?.total || 0),
      limit,
      offset,
      products: rows.map((row) => ({
        id: row.id,
        nama: row.nama_produk,
        deskripsi: row.deskripsi,
        kategori: row.kategori,
        gambarUrl: row.gambar_url,
        harga: angka(row.harga),
        stok: Number(row.stok),
        lapakId: row.lapak_id,
        lapak: row.lapak,
        whatsapp: row.whatsapp,
        penjual: row.penjual,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

/* Lapak milik mahasiswa sendiri. */
router.post("/student/lapak", requireStudent, async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = teks(body.nama);

    if (!nama) {
      return res.status(400).json({ error: "Nama lapak wajib diisi." });
    }

    const [result] = await pool.query(
      `INSERT INTO lapak (external_id, id_pengguna, nama_lapak, deskripsi,
                          whatsapp, kategori, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Aktif')`,
      [
        uuid(),
        req.student.id,
        nama,
        teks(body.deskripsi),
        teks(body.whatsapp || req.student.no_hp),
        teks(body.kategori) || "Lainnya",
      ]
    );

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Buka Lapak",
      "lapak",
      result.insertId,
      `${req.student.nama_lengkap} membuka lapak ${nama}.`
    ).catch(() => {});

    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.put("/student/lapak/:id", requireStudent, async (req, res, next) => {
  try {
    const body = req.body || {};
    await pool.query(
      `UPDATE lapak
          SET nama_lapak = ?, deskripsi = ?, whatsapp = ?, kategori = ?
        WHERE external_id = ? AND id_pengguna = ? AND dihapus_pada IS NULL`,
      [
        teks(body.nama),
        teks(body.deskripsi),
        teks(body.whatsapp),
        teks(body.kategori) || "Lainnya",
        req.params.id,
        req.student.id,
      ]
    );
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.get("/student/lapak", requireStudent, async (req, res) => {
  const data = await getStudentBootstrap(req.student);
  return res.json({ lapak: data.lapak });
});

/* Produk milik mahasiswa sendiri. */
router.post("/student/products", requireStudent, async (req, res, next) => {
  try {
    const body = req.body || {};
    const [lapakRows] = await pool.query(
      `SELECT id, nama_lapak FROM lapak
        WHERE external_id = ? AND id_pengguna = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [body.lapakId, req.student.id]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak milik Anda tidak ditemukan." });
    }

    const harga = angka(body.harga);
    const stok = Number(body.stok);

    if (!teks(body.nama) || harga <= 0 || !Number.isInteger(stok) || stok < 0) {
      return res.status(400).json({ error: "Nama, harga, atau stok tidak valid." });
    }

    const [result] = await pool.query(
      `INSERT INTO produk_marketplace
        (external_id, id_penjual, id_lapak, kategori, nama_produk, deskripsi,
         harga, satuan_harga, stok, kategori_ui, gambar_url, status)
       VALUES (?, ?, ?, 'MAKANAN_PRODUK', ?, ?, ?, 'PER_ITEM', ?, ?, ?, ?)`,
      [
        uuid(),
        req.student.id,
        lapakRows[0].id,
        teks(body.nama),
        teks(body.deskripsi),
        harga,
        stok,
        teks(body.kategori) || "Lainnya",
        teks(body.gambarUrl),
        body.status === "Nonaktif" ? "DIARSIPKAN" : "AKTIF",
      ]
    );

    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.put("/student/products/:id", requireStudent, async (req, res, next) => {
  try {
    const body = req.body || {};
    const [lapakRows] = await pool.query(
      `SELECT id FROM lapak
        WHERE external_id = ? AND id_pengguna = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [body.lapakId, req.student.id]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak milik Anda tidak ditemukan." });
    }

    await pool.query(
      `UPDATE produk_marketplace
          SET id_lapak = ?, nama_produk = ?, deskripsi = ?, harga = ?,
              stok = ?, kategori_ui = ?, gambar_url = ?, status = ?
        WHERE external_id = ? AND id_penjual = ? AND dihapus_pada IS NULL`,
      [
        lapakRows[0].id,
        teks(body.nama),
        teks(body.deskripsi),
        angka(body.harga),
        Number(body.stok),
        teks(body.kategori) || "Lainnya",
        teks(body.gambarUrl),
        body.status === "Nonaktif" ? "DIARSIPKAN" : "AKTIF",
        req.params.id,
        req.student.id,
      ]
    );

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/student/products/:id", requireStudent, async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE produk_marketplace SET dihapus_pada = NOW()
        WHERE external_id = ? AND id_penjual = ?`,
      [req.params.id, req.student.id]
    );
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= KERANJANG MAHASISWA ================= */

router.get("/student/cart", requireStudent, async (req, res, next) => {
  try {
    return res.json(await ambilKeranjang(req.student.id));
  } catch (error) {
    return next(error);
  }
});

router.post("/student/cart", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const produkId = teks(req.body?.produkId);
    const tambahan = Math.max(1, Number(req.body?.jumlah) || 1);

    const [produkRows] = await connection.query(
      `SELECT id, id_penjual, nama_produk, stok, status
         FROM produk_marketplace
        WHERE external_id = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [produkId]
    );

    if (produkRows.length === 0 || produkRows[0].status !== "AKTIF") {
      return res.status(400).json({ error: "Produk tidak ditemukan atau nonaktif." });
    }

    const produk = produkRows[0];

    if (Number(produk.id_penjual) === Number(req.student.id)) {
      return res.status(400).json({ error: "Anda tidak dapat membeli produk sendiri." });
    }

    const [existing] = await connection.query(
      "SELECT id, jumlah FROM keranjang_item WHERE user_id = ? AND produk_id = ? LIMIT 1",
      [req.student.id, produk.id]
    );

    const jumlahBaru = (existing[0]?.jumlah || 0) + tambahan;

    if (jumlahBaru > Number(produk.stok)) {
      return res.status(400).json({
        error: `Stok ${produk.nama_produk} hanya ${produk.stok}.`,
      });
    }

    if (existing.length > 0) {
      await connection.query(
        "UPDATE keranjang_item SET jumlah = ? WHERE id = ?",
        [jumlahBaru, existing[0].id]
      );
    } else {
      await connection.query(
        `INSERT INTO keranjang_item (external_id, user_id, produk_id, jumlah)
         VALUES (?, ?, ?, ?)`,
        [uuid(), req.student.id, produk.id, jumlahBaru]
      );
    }

    return res.status(201).json(await ambilKeranjang(req.student.id));
  } catch (error) {
    return next(error);
  } finally {
    connection.release();
  }
});

router.put("/student/cart/:id", requireStudent, async (req, res, next) => {
  try {
    const jumlah = Number(req.body?.jumlah);

    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return res.status(400).json({ error: "Jumlah keranjang tidak valid." });
    }

    const [rows] = await pool.query(
      `SELECT k.id, pr.stok, pr.nama_produk
         FROM keranjang_item k
         JOIN produk_marketplace pr ON pr.id = k.produk_id
        WHERE k.external_id = ? AND k.user_id = ? AND pr.dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Item keranjang tidak ditemukan." });
    }

    if (jumlah > Number(rows[0].stok)) {
      return res.status(400).json({
        error: `Stok ${rows[0].nama_produk} hanya ${rows[0].stok}.`,
      });
    }

    await pool.query("UPDATE keranjang_item SET jumlah = ? WHERE id = ?", [
      jumlah,
      rows[0].id,
    ]);

    return res.json(await ambilKeranjang(req.student.id));
  } catch (error) {
    return next(error);
  }
});

router.delete("/student/cart/:id", requireStudent, async (req, res, next) => {
  try {
    await pool.query(
      "DELETE FROM keranjang_item WHERE external_id = ? AND user_id = ?",
      [req.params.id, req.student.id]
    );
    return res.json(await ambilKeranjang(req.student.id));
  } catch (error) {
    return next(error);
  }
});

router.delete("/student/cart", requireStudent, async (req, res, next) => {
  try {
    await pool.query("DELETE FROM keranjang_item WHERE user_id = ?", [req.student.id]);
    return res.json(await ambilKeranjang(req.student.id));
  } catch (error) {
    return next(error);
  }
});

/* Checkout multi-item per lapak (seperti Shopee/Tokopedia: satu lapak satu pesanan). */
router.post("/student/orders/checkout", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const body = req.body || {};
    const keranjang = await ambilKeranjang(req.student.id);

    if (keranjang.items.length === 0) {
      return res.status(400).json({ error: "Keranjang masih kosong." });
    }

    let group = null;

    if (body.lapakId) {
      group = keranjang.groups.find((item) => item.lapakId === body.lapakId);
    } else if (keranjang.groups.length === 1) {
      group = keranjang.groups[0];
    }

    if (!group) {
      return res.status(400).json({
        error: "Pilih salah satu lapak untuk checkout. Satu pesanan hanya untuk satu lapak.",
      });
    }

    const metode = ["qris", "koperasipay"].includes(body.metode)
      ? body.metode
      : "transfer";
    const statusAwal = metode === "koperasipay" ? "waiting_verification" : "pending_payment";
    const kodePesanan = "KP-" + uuid().slice(0, 8).toUpperCase();
    const externalId = uuid();

    await connection.beginTransaction();

    const produkIds = group.items.map((item) => item.produkId);
    const [produkRows] = await connection.query(
      `SELECT id, external_id, id_penjual, nama_produk, harga, stok, status
         FROM produk_marketplace
        WHERE external_id IN (?) AND dihapus_pada IS NULL
        FOR UPDATE`,
      [produkIds]
    );

    if (produkRows.length !== produkIds.length) {
      await connection.rollback();
      return res.status(400).json({ error: "Sebagian produk sudah tidak tersedia." });
    }

    const produkMap = new Map(produkRows.map((row) => [row.external_id, row]));
    let total = 0;
    let idPenjual = null;

    for (const item of group.items) {
      const produk = produkMap.get(item.produkId);

      if (!produk || produk.status !== "AKTIF") {
        await connection.rollback();
        return res.status(400).json({ error: `${item.nama} sudah tidak aktif.` });
      }

      if (Number(produk.stok) < item.jumlah) {
        await connection.rollback();
        return res.status(400).json({
          error: `Stok ${produk.nama_produk} tinggal ${produk.stok}.`,
        });
      }

      if (idPenjual === null) idPenjual = produk.id_penjual;
      if (Number(produk.id_penjual) !== Number(idPenjual)) {
        await connection.rollback();
        return res.status(400).json({
          error: "Satu checkout hanya untuk produk dari lapak yang sama.",
        });
      }

      total += angka(produk.harga) * item.jumlah;
    }

    const [order] = await connection.query(
      `INSERT INTO pesanan_marketplace
        (kode_pesanan, external_id, id_pembeli, id_penjual, total_bayar,
         komisi_koperasi, status, escrow_status, metode_pembayaran,
         bukti_transfer_url, status_pesanan, catatan_pembeli,
         dibayar_pada, referensi_pembayaran,
         metode_pengambilan, lokasi_ambil, jam_ambil)
       VALUES (?, ?, ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', 'Ditahan', ?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
      [
        kodePesanan,
        externalId,
        req.student.id,
        idPenjual,
        total,
        metode,
        statusAwal,
        teks(body.catatan),
        metode === "koperasipay" ? new Date() : null,
        metode === "koperasipay" ? "KOPPAY-" + kodePesanan : null,
        teks(body.pengambilan) || "Ambil di lapak",
        teks(body.lokasiAmbil),
        teks(body.jamAmbil),
      ]
    );

    for (const item of group.items) {
      const produk = produkMap.get(item.produkId);

      await connection.query(
        `INSERT INTO detail_pesanan_marketplace
          (id_pesanan, id_produk, nama_produk_saat_beli,
           harga_satuan_saat_beli, jumlah, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          order.insertId,
          produk.id,
          produk.nama_produk,
          produk.harga,
          item.jumlah,
          angka(produk.harga) * item.jumlah,
        ]
      );

      await connection.query(
        "UPDATE produk_marketplace SET stok = stok - ? WHERE id = ? AND stok >= ?",
        [item.jumlah, produk.id, item.jumlah]
      );
    }

    await connection.query(
      "DELETE FROM keranjang_item WHERE user_id = ? AND produk_id IN (?)",
      [req.student.id, produkRows.map((row) => row.id)]
    );

    let saldo = null;

    if (metode === "koperasipay") {
      const bayar = await debitDompet(
        connection,
        req.student.id,
        total,
        order.insertId,
        `Checkout ${kodePesanan} di ${group.lapak}.`
      );

      if (!bayar.ok) {
        await connection.rollback();
        return res.status(400).json({ error: bayar.reason });
      }

      saldo = bayar.saldo;
    }

    await connection.commit();

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Checkout Keranjang",
      "pesanan_marketplace",
      order.insertId,
      `${req.student.nama_lengkap} checkout ${group.items.length} produk dari ${group.lapak}.`
    ).catch(() => {});

    return res.status(201).json({
      id: externalId,
      kode: kodePesanan,
      total,
      metode,
      status: statusAwal,
      saldo,
      lapak: group.lapak,
      items: group.items.map((item) => ({
        nama: item.nama,
        jumlah: item.jumlah,
        harga: item.harga,
        subtotal: item.subtotal,
      })),
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* Pesanan mahasiswa sendiri. */
router.post("/student/orders", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const body = req.body || {};
    const jumlah = Number(body.jumlah);
    const metode = ["qris", "koperasipay"].includes(body.metode)
      ? body.metode
      : "transfer";
    const bukti = teks(body.buktiTransferUrl);
    const kodePesanan = "KP-" + uuid().slice(0, 8).toUpperCase();
    const externalId = uuid();
    const statusAwal =
      metode === "koperasipay" || bukti ? "waiting_verification" : "pending_payment";
    const referensiPembayaran =
      metode === "koperasipay" ? "KOPPAY-" + kodePesanan : null;

    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return res.status(400).json({ error: "Jumlah pesanan tidak valid." });
    }

    await connection.beginTransaction();

    const [produkRows] = await connection.query(
      `SELECT id, id_penjual, nama_produk, harga, stok, status
         FROM produk_marketplace
        WHERE external_id = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [body.produkId]
    );

    if (produkRows.length === 0 || produkRows[0].status !== "AKTIF") {
      await connection.rollback();
      return res.status(400).json({ error: "Produk tidak ditemukan atau nonaktif." });
    }

    const produk = produkRows[0];

    if (Number(produk.stok) < jumlah) {
      await connection.rollback();
      return res.status(400).json({ error: "Stok produk tidak mencukupi." });
    }

    if (Number(produk.id_penjual) === Number(req.student.id)) {
      await connection.rollback();
      return res.status(400).json({ error: "Anda tidak dapat memesan produk sendiri." });
    }

    const total = angka(produk.harga) * jumlah;

    const [order] = await connection.query(
      `INSERT INTO pesanan_marketplace
        (kode_pesanan, external_id, id_pembeli, id_penjual, total_bayar,
         komisi_koperasi, status, escrow_status, metode_pembayaran,
         bukti_transfer_url, status_pesanan, catatan_pembeli,
         dibayar_pada, referensi_pembayaran)
       VALUES (?, ?, ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', 'Ditahan', ?, ?, ?, ?, ?, ?)`,
      [
        kodePesanan,
        externalId,
        req.student.id,
        produk.id_penjual,
        total,
        metode,
        bukti,
        statusAwal,
        teks(body.catatan),
        metode === "koperasipay" ? new Date() : null,
        referensiPembayaran,
      ]
    );

    await connection.query(
      `INSERT INTO detail_pesanan_marketplace
        (id_pesanan, id_produk, nama_produk_saat_beli, harga_satuan_saat_beli,
         jumlah, subtotal)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [order.insertId, produk.id, produk.nama_produk, produk.harga, jumlah, total]
    );

    /* Stok langsung dikunci saat pesanan dibuat, dipulihkan bila pesanan ditolak. */
    await connection.query(
      "UPDATE produk_marketplace SET stok = stok - ? WHERE id = ? AND stok >= ?",
      [jumlah, produk.id, jumlah]
    );

    let saldoKoperasiPay = null;

    if (metode === "koperasipay") {
      const bayar = await debitDompet(
        connection,
        req.student.id,
        total,
        order.insertId,
        `Pembayaran pesanan ${kodePesanan} di ${produk.nama_produk}.`
      );

      if (!bayar.ok) {
        await connection.rollback();
        return res.status(400).json({ error: bayar.reason });
      }

      saldoKoperasiPay = bayar.saldo;
    }

    await connection.commit();

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Buat Pesanan",
      "pesanan_marketplace",
      order.insertId,
      `${req.student.nama_lengkap} memesan ${jumlah} ${produk.nama_produk} via ${metode}.`
    ).catch(() => {});

    return res.status(201).json({
      id: externalId,
      kode: kodePesanan,
      total,
      metode,
      status: statusAwal,
      saldo: saldoKoperasiPay,
      produk: produk.nama_produk,
      jumlah,
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* QRIS internal: payload dapat dipindai oleh halaman KoperasiPay aplikasi ini. */
router.get("/student/orders/:id/qris", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, external_id, kode_pesanan, total_bayar, metode_pembayaran,
              status_pesanan
         FROM pesanan_marketplace
        WHERE external_id = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    if (!["qris", "transfer"].includes(order.metode_pembayaran || "transfer")) {
      return res.status(400).json({ error: "Pesanan ini bukan pembayaran QRIS." });
    }

    const payload = JSON.stringify({
      app: "KoperasiKita",
      type: "QRIS",
      order: order.external_id,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
    });

    const publicBase =
      process.env.PUBLIC_APP_URL ||
      `http://localhost:${process.env.PORT || 3000}`;
    const paymentUrl = `${publicBase.replace(/\/$/, "")}/bayar/${order.external_id}`;

    const dataUrl = await QRCode.toDataURL(paymentUrl, {
      width: 640,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0d3f36", light: "#ffffff" },
    });

    return res.json({
      id: order.external_id,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      status: order.status_pesanan,
      payload: `KOPERASIKITA-QRIS:${payload}`,
      paymentUrl,
      qrDataUrl: dataUrl,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/student/orders/:id/qris/pay", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, external_id, kode_pesanan, total_bayar, status_pesanan,
              metode_pembayaran, id_penjual
         FROM pesanan_marketplace
        WHERE external_id = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    if (order.status_pesanan !== "pending_payment") {
      await connection.rollback();
      return res.status(400).json({ error: "Pesanan sudah dibayar atau tidak dapat dibayar." });
    }

    const bayar = await debitDompet(
      connection,
      req.student.id,
      order.total_bayar,
      order.id,
      `QRIS ${order.kode_pesanan}.`
    );

    if (!bayar.ok) {
      await connection.rollback();
      return res.status(400).json({ error: bayar.reason });
    }

    const referensi = "QRIS-" + order.kode_pesanan;

    /* QRIS internal sudah terverifikasi saat saldo terpotong:
       dana langsung diteruskan ke KoperasiPay penjual. */
    await kreditDompetPenjual(
      connection,
      order.id_penjual,
      order.total_bayar,
      order.id,
      `Pembayaran QRIS pesanan ${order.kode_pesanan}.`
    );

    await connection.query(
      `UPDATE pesanan_marketplace
          SET status_pesanan = 'confirmed',
              metode_pembayaran = 'qris',
              dibayar_pada = NOW(),
              referensi_pembayaran = ?,
              dana_penjual_dikreditkan = 1,
              status = 'DIPROSES',
              escrow_status = 'Diteruskan'
        WHERE id = ?`,
      [referensi, order.id]
    );

    await connection.commit();

    return res.json({
      ok: true,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      referensi,
      saldo: bayar.saldo,
      status: "confirmed",
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.get("/student/orders/:id", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT ps.id, ps.external_id, ps.kode_pesanan, ps.total_bayar,
              ps.metode_pembayaran, ps.bukti_transfer_url,
              COALESCE(ps.catatan_pembeli, '') AS catatan,
              COALESCE(ps.status_pesanan, 'pending_payment') AS status,
              ps.dibuat_pada, ps.dibayar_pada, ps.referensi_pembayaran,
              ps.metode_pengambilan, ps.lokasi_ambil, ps.jam_ambil,
              penjual.nama_lengkap AS penjual,
              COALESCE(l.nama_lapak, '') AS lapak
         FROM pesanan_marketplace ps
         JOIN pengguna penjual ON penjual.id = ps.id_penjual
         LEFT JOIN lapak l ON l.id_pengguna = ps.id_penjual
        WHERE ps.external_id = ? AND ps.id_pembeli = ? AND ps.dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    const [items] = await pool.query(
      `SELECT d.id, d.nama_produk_saat_beli, d.harga_satuan_saat_beli,
              d.jumlah, d.subtotal, pr.external_id AS produk_id,
              COALESCE(pr.gambar_url, '') AS gambar_url
         FROM detail_pesanan_marketplace d
         LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
        WHERE d.id_pesanan = ? AND d.dihapus_pada IS NULL
        ORDER BY d.id`,
      [order.id]
    );

    return res.json({
      id: order.external_id,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      metode: order.metode_pembayaran || "transfer",
      buktiTransferUrl: order.bukti_transfer_url || "",
      catatan: order.catatan,
      status: order.status,
      statusLabel: statusPesananLabel(order.status),
      tanggal: formatWaktuIndo(order.dibuat_pada),
      dibayarPada: order.dibayar_pada ? formatWaktuIndo(order.dibayar_pada) : "",
      referensi: order.referensi_pembayaran || "",
      pengambilan: order.metode_pengambilan || "Ambil di lapak",
      lokasiAmbil: order.lokasi_ambil || "",
      jamAmbil: order.jam_ambil || "",
      penjual: order.penjual,
      lapak: order.lapak,
      bisaDibatalkan: ["pending_payment", "waiting_verification"].includes(order.status),
      items: items.map((item) => ({
        id: item.id,
        produkId: item.produk_id,
        nama: item.nama_produk_saat_beli,
        harga: angka(item.harga_satuan_saat_beli),
        jumlah: Number(item.jumlah),
        subtotal: angka(item.subtotal),
        gambarUrl: item.gambar_url,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

router.put("/student/orders/:id/cancel", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, status_pesanan, metode_pembayaran, total_bayar,
              dibayar_pada, dana_penjual_dikreditkan
         FROM pesanan_marketplace
        WHERE external_id = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];
    const status = order.status_pesanan || "pending_payment";

    if (!["pending_payment", "waiting_verification"].includes(status)) {
      await connection.rollback();
      return res.status(400).json({
        error: "Pesanan sudah diproses dan tidak dapat dibatalkan dari sisi pembeli.",
      });
    }

    const [items] = await connection.query(
      `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
        WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
      [order.id]
    );

    for (const item of items) {
      await connection.query(
        "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
        [Number(item.jumlah), item.id_produk]
      );
    }

    let refund = 0;

    if (
      order.metode_pembayaran === "koperasipay" ||
      (order.dibayar_pada && !Number(order.dana_penjual_dikreditkan))
    ) {
      refund = angka(order.total_bayar);

      if (!Number(order.dana_penjual_dikreditkan)) {
        await kreditDompetRefund(
          connection,
          req.student.id,
          refund,
          order.id,
          `Refund pembatalan pesanan ${req.params.id}.`
        );
      }
    }

    await connection.query(
      `UPDATE pesanan_marketplace
          SET status_pesanan = 'rejected', status = 'DIBATALKAN',
              escrow_status = 'Dikembalikan'
        WHERE id = ?`,
      [order.id]
    );

    await connection.commit();

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Batalkan Pesanan",
      "pesanan_marketplace",
      order.id,
      `Pesanan ${req.params.id} dibatalkan. Refund: ${refund}.`
    ).catch(() => {});

    return res.json({ ok: true, status: "rejected", refund });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.put("/student/orders/:id/proof", requireStudent, async (req, res, next) => {
  try {
    const bukti = teks(req.body?.buktiTransferUrl);

    if (!bukti) {
      return res.status(400).json({ error: "URL bukti transfer wajib diisi." });
    }

    const [rows] = await pool.query(
      `SELECT id, status_pesanan FROM pesanan_marketplace
        WHERE external_id = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    if (!["pending_payment", "waiting_verification"].includes(rows[0].status_pesanan)) {
      return res.status(400).json({ error: "Pesanan sudah diproses admin." });
    }

    await pool.query(
      `UPDATE pesanan_marketplace
          SET bukti_transfer_url = ?, metode_pembayaran = ?,
              status_pesanan = 'waiting_verification'
        WHERE id = ?`,
      [bukti, req.body?.metode === "qris" ? "qris" : "transfer", rows[0].id]
    );

    return res.json({ id: req.params.id, status: "waiting_verification" });
  } catch (error) {
    return next(error);
  }
});

/* Event & tenant untuk mahasiswa. */
router.get("/student/events", requireStudent, async (req, res, next) => {
  try {
    return res.json({ events: await getEvents() });
  } catch (error) {
    return next(error);
  }
});

router.post("/student/event-tenants", requireStudent, async (req, res, next) => {
  try {
    const body = req.body || {};
    const eventId = Number(body.eventId);

    const [eventRows] = await pool.query(
      "SELECT id, quota, status FROM events WHERE id = ? LIMIT 1",
      [eventId]
    );

    if (eventRows.length === 0 || eventRows[0].status !== "active") {
      return res.status(400).json({ error: "Event tidak ditemukan atau sudah ditutup." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM event_tenants
        WHERE event_id = ? AND user_id = ? AND status IN ('pending', 'approved')
        LIMIT 1`,
      [eventId, req.student.id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Anda sudah mendaftar sebagai tenant pada event ini." });
    }

    const quota = Number(eventRows[0].quota || 0);

    if (quota > 0) {
      const [[approved]] = await pool.query(
        "SELECT COUNT(*) AS total FROM event_tenants WHERE event_id = ? AND status = 'approved'",
        [eventId]
      );

      if (Number(approved.total) >= quota) {
        return res.status(400).json({ error: "Kuota tenant event ini sudah penuh." });
      }
    }

    if (!teks(body.boothName)) {
      return res.status(400).json({ error: "Nama stan wajib diisi." });
    }

    const [result] = await pool.query(
      `INSERT INTO event_tenants
        (event_id, user_id, booth_name, category, product_summary, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
      [
        eventId,
        req.student.id,
        teks(body.boothName),
        teks(body.category) || "Makanan",
        teks(body.productSummary),
        teks(body.notes),
      ]
    );

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Daftar Event Tenant",
      "event_tenants",
      result.insertId,
      `${req.student.nama_lengkap} — ${body.boothName}.`
    ).catch(() => {});

    return res.status(201).json({ id: result.insertId, status: "pending" });
  } catch (error) {
    return next(error);
  }
});

/* Dana darurat untuk mahasiswa. */
router.get("/student/emergency-loans/quote", requireStudent, (req, res) => {
  const principal = angka(req.query.principal);
  const quote = hitungBiaya(principal);

  return res.json({
    ...quote,
    valid: principal >= MIN_PINJAMAN_MIKRO && principal <= MAKS_PINJAMAN_MIKRO,
    min: MIN_PINJAMAN_MIKRO,
    max: MAKS_PINJAMAN_MIKRO,
  });
});

router.post("/student/emergency-loans", requireStudent, async (req, res, next) => {
  try {
    const body = req.body || {};
    const principal = Math.round(angka(body.principal));

    if (principal < MIN_PINJAMAN_MIKRO || principal > MAKS_PINJAMAN_MIKRO) {
      return res.status(400).json({
        error: `Nominal dana darurat harus antara Rp${MIN_PINJAMAN_MIKRO.toLocaleString("id-ID")} dan Rp${MAKS_PINJAMAN_MIKRO.toLocaleString("id-ID")}.`,
      });
    }

    if (!teks(body.purpose) || !teks(body.account)) {
      return res.status(400).json({ error: "Alasan dan rekening pencairan wajib diisi." });
    }

    const q = hitungBiaya(principal);

    const [result] = await pool.query(
      `INSERT INTO emergency_loans
        (code, user_id, principal_amount, admin_fee, disbursed_amount,
         repayment_amount, purpose, disbursement_account, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        "DD-" + uuid().slice(0, 8).toUpperCase(),
        req.student.id,
        q.principal,
        q.adminFee,
        q.disbursed,
        q.repayment,
        teks(body.purpose),
        teks(body.account),
        teks(body.dueDate) || tanggalPlusHari(14),
      ]
    );

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Ajukan Dana Darurat",
      "emergency_loans",
      result.insertId,
      `${req.student.nama_lengkap} mengajukan Rp${q.principal.toLocaleString("id-ID")}.`
    ).catch(() => {});

    return res.status(201).json({ id: result.insertId, ...q, status: "pending" });
  } catch (error) {
    return next(error);
  }
});

/* ================= MULAI DARI SINI BUTUH LOGIN ADMIN ================= */

/* ================= QRIS PUBLIK (SCAN KAMERA BIASA) ================= */

router.get("/public/qris/:token", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT ps.id, ps.external_id, ps.kode_pesanan, ps.total_bayar,
              COALESCE(ps.status_pesanan, 'pending_payment') AS status,
              COALESCE(ps.catatan_pembeli, '') AS catatan,
              ps.metode_pengambilan, ps.lokasi_ambil, ps.jam_ambil,
              ps.dibuat_pada,
              penjual.nama_lengkap AS penjual,
              COALESCE(l.nama_lapak, '') AS lapak
         FROM pesanan_marketplace ps
         JOIN pengguna penjual ON penjual.id = ps.id_penjual
         LEFT JOIN lapak l ON l.id_pengguna = ps.id_penjual
        WHERE ps.external_id = ? AND ps.dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "QRIS tidak ditemukan." });
    }

    const order = rows[0];

    const [items] = await pool.query(
      `SELECT d.nama_produk_saat_beli AS nama, d.harga_satuan_saat_beli AS harga,
              d.jumlah, d.subtotal, COALESCE(pr.gambar_url, '') AS gambar_url
         FROM detail_pesanan_marketplace d
         LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
        WHERE d.id_pesanan = ? AND d.dihapus_pada IS NULL
        ORDER BY d.id`,
      [order.id]
    );

    return res.json({
      id: order.external_id,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      status: order.status,
      catatan: order.catatan,
      pengambilan: order.metode_pengambilan || "Ambil di lapak",
      lokasiAmbil: order.lokasi_ambil || "",
      jamAmbil: order.jam_ambil || "",
      penjual: order.penjual,
      lapak: order.lapak,
      tanggal: formatWaktuIndo(order.dibuat_pada),
      items: items.map((item) => ({
        nama: item.nama,
        harga: angka(item.harga),
        jumlah: Number(item.jumlah),
        subtotal: angka(item.subtotal),
        gambarUrl: item.gambar_url,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/public/qris/:token/confirm", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode_pesanan, total_bayar, id_penjual, status_pesanan,
              dana_penjual_dikreditkan
         FROM pesanan_marketplace
        WHERE external_id = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [req.params.token]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "QRIS tidak ditemukan." });
    }

    const order = rows[0];

    if (["confirmed", "completed"].includes(order.status_pesanan)) {
      await connection.rollback();
      return res.json({
        ok: true,
        alreadyPaid: true,
        kode: order.kode_pesanan,
        total: angka(order.total_bayar),
      });
    }

    if (order.status_pesanan !== "pending_payment") {
      await connection.rollback();
      return res.status(400).json({ error: "Pesanan tidak dapat dibayar." });
    }

    if (!Number(order.dana_penjual_dikreditkan)) {
      await kreditDompetPenjual(
        connection,
        order.id_penjual,
        order.total_bayar,
        order.id,
        `QRIS anonim pesanan ${order.kode_pesanan}.`
      );
    }

    const referensi = "QRIS-ANON-" + order.kode_pesanan;

    await connection.query(
      `UPDATE pesanan_marketplace
          SET status_pesanan = 'confirmed', status = 'DIPROSES',
              dibayar_pada = NOW(), referensi_pembayaran = ?,
              dana_penjual_dikreditkan = 1, escrow_status = 'Diteruskan'
        WHERE id = ?`,
      [referensi, order.id]
    );

    await connection.commit();

    return res.json({
      ok: true,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      referensi,
      status: "confirmed",
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* ================= TOP UP KOPERASIPAY DENGAN OTP WHATSAPP ================= */

router.post("/student/wallet/topup/request", requireStudent, async (req, res, next) => {
  try {
    const nominal = Math.round(Number(req.body?.nominal || 0));

    if (!Number.isFinite(nominal) || nominal < 10000 || nominal > 2000000) {
      return res.status(400).json({
        error: "Nominal top up harus antara Rp10.000 dan Rp2.000.000.",
      });
    }

    if (!req.student.no_hp) {
      return res.status(400).json({
        error: "Nomor WhatsApp belum tersedia pada akun Anda.",
      });
    }

    const otp = String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(otp, 10);
    const code = "TOPUP-" + uuid().slice(0, 8).toUpperCase();

    await pool.query(
      `UPDATE wallet_topups SET status = 'rejected'
        WHERE user_id = ? AND status = 'pending'`,
      [req.student.id]
    );

    await pool.query(
      `INSERT INTO wallet_topups
        (code, user_id, nominal, otp_hash, expires_at)
       VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [code, req.student.id, nominal, hash]
    );

    const pengiriman = await kirimOtp({
      email: req.student.email,
      telepon: req.student.no_hp,
      nama: req.student.nama_lengkap,
      otp,
      kanal: "whatsapp",
    });

    const devOtp =
      !pengiriman.sent &&
      (process.env.NODE_ENV !== "production" ||
        process.env.EXPOSE_RESET_OTP === "true")
        ? otp
        : undefined;

    return res.json({
      ok: true,
      code,
      nominal,
      message: devOtp
        ? "Kode OTP dibuat. Periksa kode yang ditampilkan aplikasi."
        : "Kode OTP telah dikirim ke WhatsApp terdaftar.",
      devOtp,
      expiresInMinutes: 10,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/student/wallet/topup/confirm", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const code = teks(req.body?.code);
    const otp = teks(req.body?.otp);

    if (!code || otp.length !== 6) {
      return res.status(400).json({ error: "Kode top up dan OTP wajib diisi." });
    }

    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, nominal, otp_hash, attempts
         FROM wallet_topups
        WHERE code = ? AND user_id = ? AND status = 'pending'
          AND expires_at > NOW()
        LIMIT 1
        FOR UPDATE`,
      [code, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(400).json({ error: "Kode top up tidak ditemukan atau kedaluwarsa." });
    }

    const topup = rows[0];
    const cocok = await bcrypt.compare(otp, topup.otp_hash);

    if (!cocok) {
      const attempts = Number(topup.attempts) + 1;

      await connection.query(
        "UPDATE wallet_topups SET attempts = ?, status = ? WHERE id = ?",
        [attempts, attempts >= 5 ? "rejected" : "pending", topup.id]
      );
      await connection.commit();

      return res.status(400).json({
        error:
          attempts >= 5
            ? "Terlalu banyak percobaan. Minta kode top up baru."
            : "Kode OTP salah.",
      });
    }

    const saldo = await kreditDompetTopup(
      connection,
      req.student.id,
      topup.nominal,
      topup.id,
      `Top up KoperasiPay ${code}.`
    );

    await connection.query(
      `UPDATE wallet_topups
          SET status = 'confirmed', confirmed_at = NOW()
        WHERE id = ?`,
      [topup.id]
    );

    await connection.query(
      `INSERT INTO pengajuan_saldo
        (kode_pengajuan, id_pengguna, jenis_pengajuan, nominal_pengajuan,
         nominal_bersih, status, diverifikasi_oleh, waktu_verifikasi)
       VALUES (?, ?, 'TOPUP', ?, ?, 'DISETUJUI', ?, NOW())`,
      [code, req.student.id, topup.nominal, topup.nominal, req.student.id]
    ).catch(() => {});

    await connection.commit();

    return res.json({
      ok: true,
      kode: code,
      total: angka(topup.nominal),
      saldo,
      metode: "TOP UP KOPERASIPAY",
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.use(requireAuth);

/* Unggah gambar produk / bukti transfer (multipart/form-data). */
router.post("/uploads", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Berkas gambar wajib diunggah." });
    }

    const url = `/uploads/${req.file.filename}`;

    await tulisLog(
      req.user.id,
      req.user.jabatan,
      "Unggah Berkas",
      "uploads",
      1,
      `${req.file.originalname} (${req.file.size} byte).`
    );

    return res.status(201).json({
      url,
      filename: req.file.filename,
      size: req.file.size,
      mime: req.file.mimetype,
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/bootstrap", async (req, res, next) => {
  try {
    const [
      members,
      masterStudents,
      lapaks,
      products,
      orders,
      events,
      eventTenants,
      emergencyLoans,
      logs,
      admins,
      system,
    ] = await Promise.all([
      getMembers(),
      getMasterStudents(),
      getLapaks(),
      getProducts(),
      getOrders(),
      getEvents(),
      getEventTenants(),
      getEmergencyLoans(),
      getLogs(),
      getAdmins(),
      getSystem(),
    ]);

    const stats = {
      totalMembers: members.filter((m) => m.status === "verified").length,
      pendingMembers: members.filter((m) => m.status === "pending").length,
      totalLapaks: lapaks.filter((l) => l.status === "Aktif").length,
      totalProducts: products.length,
      pendingOrders: orders.filter((o) => o.status === "waiting_verification").length,
      pendingTenants: eventTenants.filter((t) => t.status === "pending").length,
      pendingLoans: emergencyLoans.filter((l) => l.status === "pending").length,
      activeLoans: emergencyLoans.filter((l) => ["approved", "disbursed"].includes(l.status)).length,
    };

    return res.json({
      profile: mapProfile(req.user),
      members,
      masterStudents,
      lapaks,
      products,
      orders,
      events,
      eventTenants,
      emergencyLoans,
      logs,
      admins,
      system,
      stats,
    });
  } catch (error) {
    return next(error);
  }
});

/* ================= VERIFIKASI ANGGOTA (HUMAS) ================= */

router.put("/members/:id/verify", async (req, res, next) => {
  try {
    const action = teks(req.body?.action);
    const reason = teks(req.body?.reason);

    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ error: "Aksi verifikasi tidak valid." });
    }

    const [rows] = await pool.query(
      `SELECT id, nama_lengkap, nim FROM pengguna
        WHERE external_id = ? AND peran = 'anggota' AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Anggota tidak ditemukan." });
    }

    const member = rows[0];
    const statusDb = action === "approve" ? "TERVERIFIKASI" : "DITOLAK";

    await pool.query(
      `UPDATE pengguna
          SET status_verifikasi = ?,
              alasan_penolakan = CASE WHEN ? = 'DITOLAK' THEN ? ELSE NULL END,
              tanggal_terverifikasi = CASE WHEN ? = 'TERVERIFIKASI' THEN NOW() ELSE NULL END
        WHERE id = ?`,
      [statusDb, statusDb, reason, statusDb, member.id]
    );

    await tulisLog(
      req.user.id,
      req.user.jabatan || req.user.peran,
      action === "approve" ? "ACC Anggota" : "Tolak Anggota",
      "pengguna",
      member.id,
      `${action === "approve" ? "Menyetujui" : "Menolak"} pendaftaran ${member.nama_lengkap} (${member.nim}). ${reason}`
    );

    return res.json({ id: req.params.id, status: action === "approve" ? "verified" : "rejected" });
  } catch (error) {
    return next(error);
  }
});

router.delete("/members/:id", async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE pengguna SET dihapus_pada = NOW()
        WHERE external_id = ? AND peran = 'anggota'`,
      [req.params.id]
    );
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Anggota", "pengguna", 1, `Menghapus anggota ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= MASTER MAHASISWA ================= */

router.post("/master-students", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nim = teks(body.nim);
    const campusEmail = teks(body.campusEmail || body.campus_email).toLowerCase();
    const fullName = teks(body.fullName);
    const major = teks(body.major);
    const angkatan = Number(body.angkatan);

    if (!nim || !campusEmail || !fullName || !major || !angkatan) {
      return res.status(400).json({ error: "Lengkapi seluruh data mahasiswa." });
    }

    const [result] = await pool.query(
      `INSERT INTO master_students (nim, campus_email, full_name, major, angkatan)
       VALUES (?, ?, ?, ?, ?)`,
      [nim, campusEmail, fullName, major, angkatan]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Tambah Master Mahasiswa", "master_students", result.insertId, `${fullName} (${nim}).`);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "NIM atau email kampus sudah ada di master mahasiswa." });
    }
    return next(error);
  }
});

router.put("/master-students/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    await pool.query(
      `UPDATE master_students
          SET nim = ?, campus_email = ?, full_name = ?, major = ?, angkatan = ?
        WHERE id = ?`,
      [
        teks(body.nim),
        teks(body.campusEmail).toLowerCase(),
        teks(body.fullName),
        teks(body.major),
        Number(body.angkatan),
        req.params.id,
      ]
    );
    await tulisLog(req.user.id, req.user.jabatan, "Edit Master Mahasiswa", "master_students", Number(req.params.id), `Memperbarui data ${body.fullName}.`);
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/master-students/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM master_students WHERE id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Master Mahasiswa", "master_students", Number(req.params.id), `Menghapus master mahasiswa ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= LAPAK ================= */

router.post("/lapaks", async (req, res, next) => {
  try {
    const body = req.body || {};
    const owner = await cariPengguna(body.userId);

    if (!owner) {
      return res.status(400).json({ error: "Pemilik lapak tidak ditemukan." });
    }

    const nama = teks(body.nama);
    if (!nama) {
      return res.status(400).json({ error: "Nama lapak wajib diisi." });
    }

    const [result] = await pool.query(
      `INSERT INTO lapak (external_id, id_pengguna, nama_lapak, deskripsi,
                          whatsapp, kategori, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        uuid(),
        owner.id,
        nama,
        teks(body.deskripsi),
        teks(body.whatsapp),
        teks(body.kategori) || "Lainnya",
        body.status === "Nonaktif" ? "Nonaktif" : "Aktif",
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Tambah Lapak", "lapak", result.insertId, `${nama} milik ${owner.nama_lengkap}.`);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.put("/lapaks/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const owner = await cariPengguna(body.userId);

    if (!owner) {
      return res.status(400).json({ error: "Pemilik lapak tidak ditemukan." });
    }

    await pool.query(
      `UPDATE lapak
          SET id_pengguna = ?, nama_lapak = ?, deskripsi = ?,
              whatsapp = ?, kategori = ?, status = ?
        WHERE external_id = ? AND dihapus_pada IS NULL`,
      [
        owner.id,
        teks(body.nama),
        teks(body.deskripsi),
        teks(body.whatsapp),
        teks(body.kategori) || "Lainnya",
        body.status === "Nonaktif" ? "Nonaktif" : "Aktif",
        req.params.id,
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Edit Lapak", "lapak", 1, `Memperbarui lapak ${body.nama}.`);
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/lapaks/:id", async (req, res, next) => {
  try {
    await pool.query("UPDATE lapak SET dihapus_pada = NOW() WHERE external_id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Lapak", "lapak", 1, `Menghapus lapak ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= PRODUK ================= */

router.post("/products", async (req, res, next) => {
  try {
    const body = req.body || {};
    const [lapakRows] = await pool.query(
      "SELECT id, id_pengguna, nama_lapak FROM lapak WHERE external_id = ? AND dihapus_pada IS NULL LIMIT 1",
      [body.lapakId]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak tidak ditemukan." });
    }

    const harga = angka(body.harga);
    const stok = Number(body.stok);

    if (!teks(body.nama) || harga <= 0 || !Number.isInteger(stok) || stok < 0) {
      return res.status(400).json({ error: "Nama, harga, atau stok produk tidak valid." });
    }

    const [result] = await pool.query(
      `INSERT INTO produk_marketplace
        (external_id, id_penjual, id_lapak, kategori, nama_produk, deskripsi,
         harga, satuan_harga, stok, kategori_ui, gambar_url, status)
       VALUES (?, ?, ?, 'MAKANAN_PRODUK', ?, ?, ?, 'PER_ITEM', ?, ?, ?, ?)`,
      [
        uuid(),
        lapakRows[0].id_pengguna,
        lapakRows[0].id,
        teks(body.nama),
        teks(body.deskripsi),
        harga,
        stok,
        teks(body.kategori) || "Lainnya",
        teks(body.gambarUrl),
        body.status === "Nonaktif" ? "DIARSIPKAN" : "AKTIF",
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Tambah Produk", "produk_marketplace", result.insertId, `${body.nama} di ${lapakRows[0].nama_lapak}.`);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.put("/products/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const [lapakRows] = await pool.query(
      "SELECT id, id_pengguna FROM lapak WHERE external_id = ? AND dihapus_pada IS NULL LIMIT 1",
      [body.lapakId]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak tidak ditemukan." });
    }

    await pool.query(
      `UPDATE produk_marketplace
          SET id_penjual = ?, id_lapak = ?, nama_produk = ?, deskripsi = ?,
              harga = ?, stok = ?, kategori_ui = ?, gambar_url = ?, status = ?
        WHERE external_id = ? AND dihapus_pada IS NULL`,
      [
        lapakRows[0].id_pengguna,
        lapakRows[0].id,
        teks(body.nama),
        teks(body.deskripsi),
        angka(body.harga),
        Number(body.stok),
        teks(body.kategori) || "Lainnya",
        teks(body.gambarUrl),
        body.status === "Nonaktif" ? "DIARSIPKAN" : "AKTIF",
        req.params.id,
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Edit Produk", "produk_marketplace", 1, `Memperbarui produk ${body.nama}.`);
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/products/:id", async (req, res, next) => {
  try {
    await pool.query("UPDATE produk_marketplace SET dihapus_pada = NOW() WHERE external_id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Produk", "produk_marketplace", 1, `Menghapus produk ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= PESANAN & VERIFIKASI PEMBAYARAN ================= */

router.post("/orders", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const body = req.body || {};
    const pembeli = await cariPengguna(body.pembeliId);
    const jumlah = Number(body.jumlah);

    if (!pembeli) {
      return res.status(400).json({ error: "Pembeli tidak ditemukan." });
    }

    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return res.status(400).json({ error: "Jumlah pesanan tidak valid." });
    }

    await connection.beginTransaction();

    const [produkRows] = await connection.query(
      `SELECT id, id_penjual, nama_produk, harga, stok, status
         FROM produk_marketplace
        WHERE external_id = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [body.produkId]
    );

    if (produkRows.length === 0 || produkRows[0].status !== "AKTIF") {
      await connection.rollback();
      return res.status(400).json({ error: "Produk tidak ditemukan atau nonaktif." });
    }

    const produk = produkRows[0];

    if (Number(produk.stok) < jumlah) {
      await connection.rollback();
      return res.status(400).json({ error: "Stok produk tidak mencukupi." });
    }

    const total = angka(produk.harga) * jumlah;
    const metode = body.metode === "qris" ? "qris" : "transfer";
    const bukti = teks(body.buktiTransferUrl);

    const [order] = await connection.query(
      `INSERT INTO pesanan_marketplace
        (kode_pesanan, external_id, id_pembeli, id_penjual, total_bayar,
         komisi_koperasi, status, escrow_status, metode_pembayaran,
         bukti_transfer_url, status_pesanan, catatan_pembeli)
       VALUES (?, ?, ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', 'Ditahan', ?, ?, ?, ?)`,
      [
        "KP-" + uuid().slice(0, 8).toUpperCase(),
        uuid(),
        pembeli.id,
        produk.id_penjual,
        total,
        metode,
        bukti,
        bukti ? "waiting_verification" : "pending_payment",
        teks(body.catatan),
      ]
    );

    await connection.query(
      `INSERT INTO detail_pesanan_marketplace
        (id_pesanan, id_produk, nama_produk_saat_beli, harga_satuan_saat_beli,
         jumlah, subtotal)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [order.insertId, produk.id, produk.nama_produk, produk.harga, jumlah, total]
    );

    await connection.query(
      "UPDATE produk_marketplace SET stok = stok - ? WHERE id = ? AND stok >= ?",
      [jumlah, produk.id, jumlah]
    );

    await connection.commit();

    await tulisLog(req.user.id, req.user.jabatan, "Buat Pesanan", "pesanan_marketplace", order.insertId, `${pembeli.nama_lengkap} memesan ${jumlah} ${produk.nama_produk}.`);

    return res.status(201).json({ id: order.insertId });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.put("/orders/:id/status", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const status = teks(req.body?.status);
    const allowed = ["pending_payment", "waiting_verification", "confirmed", "completed", "rejected"];

    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Status pesanan tidak valid." });
    }

    const [rows] = await connection.query(
      `SELECT ps.id, ps.status_pesanan, ps.id_penjual, ps.total_bayar,
              ps.dana_penjual_dikreditkan,
              d.id_produk, d.jumlah, pr.nama_produk
         FROM pesanan_marketplace ps
         LEFT JOIN detail_pesanan_marketplace d
                ON d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
         LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
        WHERE ps.external_id = ? AND ps.dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];
    const current = order.status_pesanan || "pending_payment";

    if (current === status) {
      return res.json({ id: req.params.id, status, message: "Status tidak berubah." });
    }

    if (!bisaTransisi(ORDER_TRANSITIONS, current, status)) {
      return res.status(400).json({
        error: `Transisi status tidak sah: ${statusPesananLabel(current)} → ${statusPesananLabel(status)}.`,
      });
    }

    const legacy =
      status === "completed"
        ? "SELESAI"
        : status === "rejected"
        ? "DIBATALKAN"
        : status === "confirmed"
        ? "DIPROSES"
        : "DIBAYAR_TERTAHAN";

    await connection.beginTransaction();

    await connection.query(
      `UPDATE pesanan_marketplace
          SET status_pesanan = ?, status = ?,
              escrow_status = CASE WHEN ? = 'completed' THEN 'Diteruskan'
                                   WHEN ? = 'rejected' THEN 'Dikembalikan'
                                   ELSE escrow_status END
        WHERE id = ?`,
      [status, legacy, status, status, order.id]
    );

    /* Kembalikan stok ketika pesanan ditolak. */
    if (status === "rejected" && order.id_produk) {
      await connection.query(
        "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
        [Number(order.jumlah || 0), order.id_produk]
      );
    }

    /* Dana penjual masuk ke KoperasiPay setelah pembayaran dikonfirmasi. */
    if (
      ["confirmed", "completed"].includes(status) &&
      !Number(order.dana_penjual_dikreditkan)
    ) {
      await kreditDompetPenjual(
        connection,
        order.id_penjual,
        order.total_bayar,
        order.id,
        `Pencairan pesanan ${req.params.id} (${order.nama_produk || "produk"}).`
      );

      await connection.query(
        "UPDATE pesanan_marketplace SET dana_penjual_dikreditkan = 1 WHERE id = ?",
        [order.id]
      );
    }

    await connection.commit();

    await tulisLog(req.user.id, req.user.jabatan, "Verifikasi Pesanan", "pesanan_marketplace", order.id, `Status pesanan ${req.params.id} menjadi ${status}.`);
    return res.json({ id: req.params.id, status });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.put("/orders/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    await pool.query(
      `UPDATE pesanan_marketplace
          SET metode_pembayaran = ?, bukti_transfer_url = ?, catatan_pembeli = ?
        WHERE external_id = ? AND dihapus_pada IS NULL`,
      [
        body.metode === "qris" ? "qris" : "transfer",
        teks(body.buktiTransferUrl),
        teks(body.catatan),
        req.params.id,
      ]
    );

    if (teks(body.buktiTransferUrl)) {
      await pool.query(
        `UPDATE pesanan_marketplace
            SET status_pesanan = 'waiting_verification'
          WHERE external_id = ? AND status_pesanan = 'pending_payment'`,
        [req.params.id]
      );
    }

    await tulisLog(req.user.id, req.user.jabatan, "Unggah Bukti Transfer", "pesanan_marketplace", 1, `Bukti transfer pesanan ${req.params.id}.`);
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/orders/:id", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query(
      `SELECT ps.id, ps.status_pesanan, d.id_produk, d.jumlah
         FROM pesanan_marketplace ps
         LEFT JOIN detail_pesanan_marketplace d
                ON d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
        WHERE ps.external_id = ? AND ps.dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    await connection.beginTransaction();

    if (!["rejected", "completed"].includes(order.status_pesanan) && order.id_produk) {
      await connection.query(
        "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
        [Number(order.jumlah || 0), order.id_produk]
      );
    }

    await connection.query("UPDATE pesanan_marketplace SET dihapus_pada = NOW() WHERE id = ?", [order.id]);
    await connection.commit();

    await tulisLog(req.user.id, req.user.jabatan, "Hapus Pesanan", "pesanan_marketplace", order.id, `Menghapus pesanan ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* ================= EVENT & EVENT TENANT ================= */

router.post("/events", async (req, res, next) => {
  try {
    const body = req.body || {};

    if (!teks(body.title) || !teks(body.location) || !teks(body.date)) {
      return res.status(400).json({ error: "Judul, tanggal, dan lokasi event wajib diisi." });
    }

    const [result] = await pool.query(
      `INSERT INTO events (title, description, event_date, location, quota, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        teks(body.title),
        teks(body.description),
        teks(body.date),
        teks(body.location),
        Number(body.quota) || 0,
        body.status === "closed" ? "closed" : "active",
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Tambah Event", "events", result.insertId, body.title);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.put("/events/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    await pool.query(
      `UPDATE events
          SET title = ?, description = ?, event_date = ?, location = ?, quota = ?, status = ?
        WHERE id = ?`,
      [
        teks(body.title),
        teks(body.description),
        teks(body.date),
        teks(body.location),
        Number(body.quota) || 0,
        body.status === "closed" ? "closed" : "active",
        req.params.id,
      ]
    );
    await tulisLog(req.user.id, req.user.jabatan, "Edit Event", "events", Number(req.params.id), body.title);
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/events/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM events WHERE id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Event", "events", Number(req.params.id), `Event ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

router.post("/event-tenants", async (req, res, next) => {
  try {
    const body = req.body || {};
    const user = await cariPengguna(body.userId);
    const eventId = Number(body.eventId);

    if (!user) {
      return res.status(400).json({ error: "Mahasiswa tidak ditemukan." });
    }

    const [eventRows] = await pool.query(
      "SELECT id, quota, status FROM events WHERE id = ? LIMIT 1",
      [eventId]
    );

    if (eventRows.length === 0 || eventRows[0].status !== "active") {
      return res.status(400).json({ error: "Event tidak ditemukan atau sudah ditutup." });
    }

    if (!teks(body.boothName)) {
      return res.status(400).json({ error: "Nama stan wajib diisi." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM event_tenants
        WHERE event_id = ? AND user_id = ? AND status IN ('pending', 'approved')
        LIMIT 1`,
      [eventId, user.id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Mahasiswa ini sudah terdaftar sebagai tenant pada event tersebut." });
    }

    const quota = Number(eventRows[0].quota || 0);

    if (quota > 0) {
      const [[approved]] = await pool.query(
        "SELECT COUNT(*) AS total FROM event_tenants WHERE event_id = ? AND status = 'approved'",
        [eventId]
      );

      if (Number(approved.total) >= quota) {
        return res.status(400).json({ error: "Kuota tenant event ini sudah penuh." });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO event_tenants
        (event_id, user_id, booth_name, category, product_summary, notes, status)
       VALUES (?, ?, ?, 'Event Tenant', ?, ?, 'pending')`,
      [
        eventId,
        user.id,
        teks(body.boothName),
        teks(body.productSummary),
        teks(body.notes),
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Daftar Event Tenant", "event_tenants", result.insertId, `${user.nama_lengkap} — ${body.boothName}.`);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.put("/event-tenants/:id/status", async (req, res, next) => {
  try {
    const action = teks(req.body?.action);
    const note = teks(req.body?.note);

    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ error: "Aksi tenant tidak valid." });
    }

    const [rows] = await pool.query(
      `SELECT t.id, t.event_id, t.status, e.quota
         FROM event_tenants t
         JOIN events e ON e.id = t.event_id
        WHERE t.id = ? LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Tenant tidak ditemukan." });
    }

    const tenant = rows[0];
    const nextStatus = action === "approve" ? "approved" : "rejected";

    if (!bisaTransisi(TENANT_TRANSITIONS, tenant.status, nextStatus)) {
      return res.status(400).json({
        error: `Status tenant ${statusTenantLabel(tenant.status)} tidak dapat diubah menjadi ${statusTenantLabel(nextStatus)}.`,
      });
    }

    if (nextStatus === "approved" && Number(tenant.quota) > 0) {
      const [[approved]] = await pool.query(
        "SELECT COUNT(*) AS total FROM event_tenants WHERE event_id = ? AND status = 'approved'",
        [tenant.event_id]
      );

      if (Number(approved.total) >= Number(tenant.quota)) {
        return res.status(400).json({ error: "Kuota tenant event ini sudah penuh." });
      }
    }

    await pool.query(
      `UPDATE event_tenants SET status = ?, admin_note = ? WHERE id = ?`,
      [nextStatus, note, tenant.id]
    );

    await tulisLog(req.user.id, req.user.jabatan, action === "approve" ? "ACC Tenant" : "Tolak Tenant", "event_tenants", tenant.id, note);
    return res.json({ id: req.params.id, status: nextStatus });
  } catch (error) {
    return next(error);
  }
});

router.delete("/event-tenants/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM event_tenants WHERE id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Tenant", "event_tenants", Number(req.params.id), `Tenant ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= DANA DARURAT ================= */

router.get("/emergency-loans/quote", async (req, res) => {
  const principal = angka(req.query.principal);
  const quote = hitungBiaya(principal);
  return res.json({
    ...quote,
    valid: principal >= MIN_PINJAMAN_MIKRO && principal <= MAKS_PINJAMAN_MIKRO,
    min: MIN_PINJAMAN_MIKRO,
    max: MAKS_PINJAMAN_MIKRO,
  });
});

router.post("/emergency-loans", async (req, res, next) => {
  try {
    const body = req.body || {};
    const user = await cariPengguna(body.userId);
    const principal = Math.round(angka(body.principal));

    if (!user) {
      return res.status(400).json({ error: "Mahasiswa tidak ditemukan." });
    }

    if (principal < MIN_PINJAMAN_MIKRO || principal > MAKS_PINJAMAN_MIKRO) {
      return res.status(400).json({
        error: `Nominal dana darurat harus antara Rp${MIN_PINJAMAN_MIKRO.toLocaleString("id-ID")} dan Rp${MAKS_PINJAMAN_MIKRO.toLocaleString("id-ID")}.`,
      });
    }

    if (!teks(body.purpose) || !teks(body.account)) {
      return res.status(400).json({ error: "Alasan dan rekening pencairan wajib diisi." });
    }

    const q = hitungBiaya(principal);

    const [result] = await pool.query(
      `INSERT INTO emergency_loans
        (code, user_id, principal_amount, admin_fee, disbursed_amount,
         repayment_amount, purpose, disbursement_account, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        "DD-" + uuid().slice(0, 8).toUpperCase(),
        user.id,
        q.principal,
        q.adminFee,
        q.disbursed,
        q.repayment,
        teks(body.purpose),
        teks(body.account),
        teks(body.dueDate) || tanggalPlusHari(14),
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Ajukan Dana Darurat", "emergency_loans", result.insertId, `${user.nama_lengkap} mengajukan Rp${q.principal.toLocaleString("id-ID")}.`);
    return res.status(201).json({ id: result.insertId, ...q });
  } catch (error) {
    return next(error);
  }
});

router.put("/emergency-loans/:id/status", async (req, res, next) => {
  try {
    const status = teks(req.body?.status);
    const note = teks(req.body?.note);
    const allowed = ["pending", "approved", "disbursed", "repaid", "rejected"];

    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Status dana darurat tidak valid." });
    }

    const [rows] = await pool.query(
      "SELECT id, status FROM emergency_loans WHERE id = ? LIMIT 1",
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pengajuan dana darurat tidak ditemukan." });
    }

    const current = rows[0].status;

    if (current === status) {
      return res.json({ id: req.params.id, status, message: "Status tidak berubah." });
    }

    if (!bisaTransisi(LOAN_TRANSITIONS, current, status)) {
      return res.status(400).json({
        error: `Transisi status tidak sah: ${statusLoanLabel(current)} → ${statusLoanLabel(status)}.`,
      });
    }

    await pool.query(
      `UPDATE emergency_loans SET status = ?, admin_note = ? WHERE id = ?`,
      [status, note, rows[0].id]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Ubah Status Dana Darurat", "emergency_loans", rows[0].id, `Status menjadi ${status}. ${note}`);
    return res.json({ id: req.params.id, status });
  } catch (error) {
    return next(error);
  }
});

router.delete("/emergency-loans/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM emergency_loans WHERE id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Dana Darurat", "emergency_loans", Number(req.params.id), `Pengajuan ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= PROFIL, SISTEM, LOG ================= */

router.get("/profile", (req, res) => res.json(mapProfile(req.user)));

router.put("/profile", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = teks(body.nama);
    const email = teks(body.email).toLowerCase();
    const telepon = teks(body.telepon);

    if (!nama || !emailValid(email)) {
      return res.status(400).json({ error: "Nama dan email valid wajib diisi." });
    }

    const [duplikat] = await pool.query(
      "SELECT id FROM pengguna WHERE LOWER(email) = ? AND id <> ? AND dihapus_pada IS NULL LIMIT 1",
      [email, req.user.id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Email sudah digunakan akun lain." });
    }

    await pool.query(
      `UPDATE pengguna SET nama_lengkap = ?, email = ?, no_hp = ? WHERE id = ?`,
      [nama, email, telepon || req.user.no_hp || "-", req.user.id]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Edit Profil Admin", "pengguna", req.user.id, nama);
    return res.json({ ...mapProfile(req.user), nama, email, telepon });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email sudah digunakan akun lain." });
    }
    return next(error);
  }
});

router.put("/system", async (req, res, next) => {
  try {
    const body = req.body || {};
    await pool.query(
      `INSERT INTO pengaturan_sistem
        (id, nama_koperasi, institusi, email, telepon, alamat)
       VALUES (1, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nama_koperasi = VALUES(nama_koperasi),
         institusi = VALUES(institusi),
         email = VALUES(email),
         telepon = VALUES(telepon),
         alamat = VALUES(alamat)`,
      [
        teks(body.namaKoperasi) || "KoperasiKita",
        teks(body.institusi),
        teks(body.email),
        teks(body.telepon),
        teks(body.alamat),
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Simpan Pengaturan Sistem", "pengaturan_sistem", 1, "Pengaturan sistem diperbarui.");
    return res.json(await getSystem());
  } catch (error) {
    return next(error);
  }
});

router.post("/logs", async (req, res, next) => {
  try {
    const body = req.body || {};
    await tulisLog(req.user.id, req.user.jabatan, teks(body.aktivitas) || "Aktivitas", teks(body.modul) || "Sistem", 1, teks(body.keterangan));
    return res.status(201).json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

router.post("/admins", async (req, res, next) => {
  try {
    const body = req.body || {};
    const password = String(body.password || "");

    if (!teks(body.nama) || !emailValid(body.email) || password.length < 8) {
      return res.status(400).json({ error: "Nama, email valid, dan kata sandi minimal 8 karakter wajib diisi." });
    }

    const hash = await bcrypt.hash(password, 10);
    const nik = String(Date.now()).slice(-10) + String(crypto.randomInt(100000, 999999));

    const [result] = await pool.query(
      `INSERT INTO pengguna
        (external_id, nama_lengkap, email, kata_sandi, no_hp, peran,
         kategori_akun, nik, status_verifikasi, jabatan)
       VALUES (?, ?, ?, ?, ?, 'admin_aplikasi', 'umum', ?, ?, ?)`,
      [
        uuid(),
        teks(body.nama),
        teks(body.email).toLowerCase(),
        hash,
        "08" + String(crypto.randomInt(100000000, 999999999)),
        nik,
        body.status === "Nonaktif" ? "DIBLOKIR" : "TERVERIFIKASI",
        teks(body.role) || "Administrator",
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Tambah Admin", "pengguna", result.insertId, body.nama);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email admin sudah digunakan." });
    }
    return next(error);
  }
});

router.put("/admins/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const fields = [
      "nama_lengkap = ?",
      "email = ?",
      "jabatan = ?",
      "status_verifikasi = ?",
    ];
    const values = [
      teks(body.nama),
      teks(body.email).toLowerCase(),
      teks(body.role),
      body.status === "Nonaktif" ? "DIBLOKIR" : "TERVERIFIKASI",
    ];

    if (String(body.password || "").length >= 8) {
      fields.push("kata_sandi = ?");
      values.push(await bcrypt.hash(body.password, 10));
    }

    values.push(req.params.id);

    await pool.query(
      `UPDATE pengguna SET ${fields.join(", ")}
        WHERE external_id = ? AND peran IN ('admin_aplikasi', 'kepala_koperasi')`,
      values
    );

    await tulisLog(req.user.id, req.user.jabatan, "Edit Admin", "pengguna", 1, body.nama);
    return res.json({ id: req.params.id });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email admin sudah digunakan." });
    }
    return next(error);
  }
});

router.delete("/admins/:id", async (req, res, next) => {
  try {
    if (req.params.id === req.user.external_id) {
      return res.status(400).json({ error: "Anda tidak dapat menghapus akun yang sedang digunakan." });
    }

    const [rows] = await pool.query(
      `SELECT id, peran FROM pengguna
        WHERE external_id = ? AND dihapus_pada IS NULL LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Admin tidak ditemukan." });
    }

    if (rows[0].peran === "kepala_koperasi") {
      return res.status(400).json({ error: "Akun ketua koperasi tidak dapat dihapus." });
    }

    await pool.query(
      `UPDATE pengguna SET dihapus_pada = NOW()
        WHERE id = ? AND peran = 'admin_aplikasi'`,
      [rows[0].id]
    );
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Admin", "pengguna", rows[0].id, `Admin ${req.params.id}.`);
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
