/* =========================================================
   API KONSEP TERBARU — KOPERASI MAHASISWA
   Registrasi via mahasiswa_induk, marketplace, event tenant,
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
const { verifyToken } = require("../utils/jwt");
const { tambahKlien } = require("../utils/realtime");

const router = express.Router();
const uuid = () => crypto.randomUUID();

function basisUrlPublik(req) {
  const dariEnv = String(process.env.PUBLIC_APP_URL || "").trim();
  if (dariEnv && !/localhost|127\.0\.0\.1/i.test(dariEnv)) {
    return dariEnv.replace(/\/$/, "");
  }
  const host = String(req.get("host") || "").trim();
  if (host && !/localhost|127\.0\.0\.1/i.test(host)) {
    return `${req.protocol}://${host}`;
  }
  return "https://koperasikita.rxac.my.id";
}

/* ================= UPLOAD GAMBAR / BUKTI ================= */

const UPLOAD_DIR = path.resolve(__dirname, "..", "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/* Ekstensi ditentukan dari MIME yang divalidasi, bukan dari nama berkas klien. */
const EKSTENSI_GAMBAR = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, UPLOAD_DIR),
    filename: (req, file, cb) => {
      const ext = EKSTENSI_GAMBAR[file.mimetype.toLowerCase()] || ".jpg";
      cb(null, `${Date.now()}-${uuid().slice(0, 8)}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!EKSTENSI_GAMBAR[file.mimetype.toLowerCase()]) {
      return cb(new Error("Hanya gambar PNG, JPG, WEBP, atau GIF yang diizinkan."));
    }
    return cb(null, true);
  },
});

const angka = (value) => Number(value || 0);
const teks = (value) => String(value ?? "").trim();

const LOKASI_AMBIL_DEFAULT = "Gedung A";

/* Ambil di lapak: lokasi tetap KoperasiKita UIB dan tanpa jam.
   COD/ketemuan: lokasi dan jam mengikuti isian pembeli. */
function dataPengambilan(body) {
  const pengambilan = teks(body?.pengambilan) || "Ambil di lapak";
  const ambilDiLapak = pengambilan.toLowerCase().includes("lapak");

  return {
    pengambilan,
    lokasi: ambilDiLapak
      ? LOKASI_AMBIL_DEFAULT
      : teks(body?.lokasiAmbil) || LOKASI_AMBIL_DEFAULT,
    jam: ambilDiLapak
      ? "08:00 - 16:00"
      : jamOperasional(teks(body?.jamAmbil)),
  };
}

/* Jam operasional lapak: 08.00 - 16.00. */
function jamOperasional(value) {
  const jam = /^\d{2}:\d{2}$/.test(value || "") ? value : "09:00";

  if (jam < "08:00" || jam > "16:00") {
    return "09:00";
  }

  return jam;
}

/* Tanggal hari ini menurut WIB (UTC+7) dalam format YYYY-MM-DD. */
function tanggalWib(offsetHari = 0) {
  const wib = new Date(Date.now() + (7 * 60 * 60 + Number(offsetHari || 0) * 86400) * 1000);
  return `${wib.getUTCFullYear()}-${String(wib.getUTCMonth() + 1).padStart(2, "0")}-${String(wib.getUTCDate()).padStart(2, "0")}`;
}

const tanggalPlusHari = (hari = 14) => tanggalWib(Number(hari || 0));

/* Transisi status yang sah — mencegah lompatan status tidak logis. */
const ORDER_TRANSITIONS = {
  pending_payment: ["waiting_verification", "rejected"],
  waiting_verification: ["confirmed", "rejected"],
  confirmed: [],
  completed: [],
  rejected: [],
  refunded: [],
};

/* Dana pembeli ditahan di escrow. Bila pembeli tidak menandai selesai
   dalam batas ini, dana otomatis dikembalikan ke pembeli. */
const BATAS_ESCROW_HARI = Math.max(1, Number(process.env.ESCROW_DAYS || 3));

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

/* Catat pengajuan saldo jenis TOPUP (idempoten per kode). */
async function catatPengajuanTopup(connection, kode, idPengguna, nominal, verifikator) {
  await connection.query(
    `INSERT INTO pengajuan_saldo
      (kode_pengajuan, id_pengguna, jenis_pengajuan, nominal_pengajuan,
       nominal_bersih, status, diverifikasi_oleh, waktu_verifikasi)
     VALUES (?, ?, 'TOPUP', ?, ?, 'DISETUJUI', ?, NOW())
     ON DUPLICATE KEY UPDATE
       status = 'DISETUJUI',
       diverifikasi_oleh = VALUES(diverifikasi_oleh),
       waktu_verifikasi = NOW()`,
    [kode, idPengguna, nominal, nominal, verifikator || null]
  );
}

/* Pencatatan ringkasan kas koperasi (tabel kas_koperasi, satu baris id=1). */
async function catatKas(executor, kolom, delta) {
  const kolomValid = {
    pendapatan_admin: true,
    total_pinjaman_aktif: true,
  };
  const nilai = Math.round(Number(delta || 0));
  if (!kolomValid[kolom] || !Number.isFinite(nilai) || nilai === 0) return;

  await executor.query(
    `INSERT INTO kas_koperasi (id, ${kolom}) VALUES (1, GREATEST(0, ?))
     ON DUPLICATE KEY UPDATE ${kolom} = GREATEST(0, ${kolom} + ?)`,
    [nilai, nilai]
  );
}

/* Modal awal koperasi (dapat diatur lewat env MODAL_AWAL_KOPERASI). */
const MODAL_AWAL_KOPERASI = Math.max(
  0,
  Number(process.env.MODAL_AWAL_KOPERASI || 1000000)
);

/*
 * Ringkasan modal koperasi:
 * - piutangPinjaman = pokok pinjaman aktif yang belum dibayar (total_pinjaman_aktif)
 * - pendapatanAdmin = akumulasi iuran/keuntungan koperasi (pendapatan_admin)
 * - kasTersedia     = modal awal + pendapatan admin - piutang pinjaman
 *                     (dana modal yang benar-benar tersedia untuk dicairkan)
 */
async function getRingkasanModalKoperasi(executor = pool) {
  const [[kas]] = await executor.query(
    `SELECT total_uang_jaminan, total_simpanan_wajib,
            total_pinjaman_aktif, pendapatan_admin
     FROM kas_koperasi WHERE id = 1 LIMIT 1`
  );
  const totalUangJaminan = angka(kas?.total_uang_jaminan);
  const totalSimpananWajib = angka(kas?.total_simpanan_wajib);
  const piutangPinjaman = angka(kas?.total_pinjaman_aktif);
  const pendapatanAdmin = angka(kas?.pendapatan_admin);
  const kasTersedia = Math.max(
    0,
    MODAL_AWAL_KOPERASI + pendapatanAdmin - piutangPinjaman
  );
  return {
    modalAwal: MODAL_AWAL_KOPERASI,
    totalUangJaminan,
    totalSimpananWajib,
    piutangPinjaman,
    pendapatanAdmin,
    kasTersedia,
  };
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
    `SELECT k.id_eksternal AS id, k.jumlah, k.dibuat_pada,
            pr.id_eksternal AS id_produk, pr.nama_produk, pr.harga,
            pr.stok, pr.status, COALESCE(pr.gambar_url, '') AS gambar_url,
            COALESCE(pr.kategori_ui, 'Lainnya') AS kategori,
            COALESCE(pr.deskripsi, '') AS deskripsi,
            l.id_eksternal AS lapak_id, COALESCE(l.nama_lapak, '') AS lapak,
            p.nama_lengkap AS penjual
       FROM item_keranjang k
       JOIN produk_marketplace pr ON pr.id = k.id_produk AND pr.dihapus_pada IS NULL
       LEFT JOIN lapak l ON l.id = pr.id_lapak
       JOIN pengguna p ON p.id = pr.id_penjual
      WHERE k.id_pengguna = ?
      ORDER BY k.id DESC`,
    [idPengguna]
  );

  const items = rows.map((row) => ({
    id: row.id,
    produkId: row.id_produk,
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

/* Kembalikan produk dari pesanan yang dibatalkan ke keranjang pembeli. */
async function kembalikanItemKeKeranjang(connection, idPengguna, items) {
  for (const item of items || []) {
    if (!item.id_produk) continue;

    const jumlah = Math.max(0, Number(item.jumlah || 0));
    if (!jumlah) continue;

    const [produkRows] = await connection.query(
      `SELECT id, id_penjual, stok, status
         FROM produk_marketplace
        WHERE id = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [item.id_produk]
    );

    if (produkRows.length === 0) continue;

    const produk = produkRows[0];
    if (produk.status !== "AKTIF") continue;
    if (Number(produk.id_penjual) === Number(idPengguna)) continue;

    const stok = Number(produk.stok || 0);
    if (stok <= 0) continue;

    const [existing] = await connection.query(
      "SELECT id, jumlah FROM item_keranjang WHERE id_pengguna = ? AND id_produk = ? LIMIT 1",
      [idPengguna, produk.id]
    );

    if (existing.length > 0) {
      const jumlahBaru = Math.min(
        stok,
        Number(existing[0].jumlah || 0) + jumlah
      );
      await connection.query(
        "UPDATE item_keranjang SET jumlah = ? WHERE id = ?",
        [jumlahBaru, existing[0].id]
      );
    } else {
      const jumlahBaru = Math.min(stok, jumlah);
      await connection.query(
        `INSERT INTO item_keranjang (id_eksternal, id_pengguna, id_produk, jumlah)
         VALUES (?, ?, ?, ?)`,
        [uuid(), idPengguna, produk.id, jumlahBaru]
      );
    }
  }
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


/* Pencairan dana darurat masuk ke KoperasiPay. */
async function kreditDompetPinjaman(connection, idPengguna, nominal, idReferensi, keterangan) {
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
     VALUES (?, ?, 'SALDO_AKTIF', 'MASUK', ?, ?, ?, 'CAIR_PINJAMAN', ?, ?)`,
    [
      "MUT-" + uuid().slice(0, 8).toUpperCase(),
      dompet.id,
      nilai,
      sebelum,
      sesudah,
      idReferensi || null,
      (keterangan || "Pencairan dana darurat.").slice(0, 255),
    ]
  );
}

/* QRIS tidak memotong saldo, tetapi tetap dicatat sebagai dana keluar
   di riwayat dompet agar pembayaran terlihat oleh pengguna. */
async function catatMutasiQris(connection, idPengguna, nominal, idReferensi, keterangan) {
  const nilai = Math.round(angka(nominal));

  if (!idPengguna || nilai <= 0) return;

  const [[sudah]] = await connection.query(
    `SELECT COUNT(*) AS jumlah FROM mutasi_dompet
      WHERE id_referensi = ? AND sumber_transaksi = 'BELANJA'
        AND keterangan LIKE 'Pembayaran QRIS%'`,
    [idReferensi]
  );

  if (Number(sudah?.jumlah)) return;

  await connection.query(
    "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
    [idPengguna]
  );

  const [[dompet]] = await connection.query(
    "SELECT id, saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1",
    [idPengguna]
  );

  if (!dompet) return;

  const saldo = angka(dompet.saldo_aktif);

  await connection.query(
    `INSERT INTO mutasi_dompet
      (kode_mutasi, id_dompet, jenis_kantong, arah_dana, nominal,
       saldo_sebelum, saldo_sesudah, sumber_transaksi, id_referensi, keterangan)
     VALUES (?, ?, 'SALDO_AKTIF', 'KELUAR', ?, ?, ?, 'BELANJA', ?, ?)`,
    [
      "MUT-" + uuid().slice(0, 8).toUpperCase(),
      dompet.id,
      nilai,
      saldo,
      saldo,
      idReferensi || null,
      (keterangan || "Pembayaran QRIS.").slice(0, 255),
    ]
  );
}

/* Catat pembayaran iuran QRIS sebagai pengeluaran iuran. */
async function catatMutasiIuran(connection, idPengguna, nominal, idReferensi, keterangan) {
  const nilai = Math.round(angka(nominal));

  if (!idPengguna || nilai <= 0) return;

  const [[sudah]] = await connection.query(
    `SELECT COUNT(*) AS jumlah FROM mutasi_dompet
      WHERE id_referensi = ? AND sumber_transaksi = 'IURAN_BULANAN'`,
    [idReferensi]
  );

  if (Number(sudah?.jumlah)) return;

  await connection.query(
    "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
    [idPengguna]
  );

  const [[dompet]] = await connection.query(
    "SELECT id, saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1",
    [idPengguna]
  );

  if (!dompet) return;

  const saldo = angka(dompet.saldo_aktif);

  await connection.query(
    `INSERT INTO mutasi_dompet
      (kode_mutasi, id_dompet, jenis_kantong, arah_dana, nominal,
       saldo_sebelum, saldo_sesudah, sumber_transaksi, id_referensi, keterangan)
     VALUES (?, ?, 'SALDO_AKTIF', 'KELUAR', ?, ?, ?, 'IURAN_BULANAN', ?, ?)`,
    [
      "MUT-" + uuid().slice(0, 8).toUpperCase(),
      dompet.id,
      nilai,
      saldo,
      saldo,
      idReferensi || null,
      (keterangan || "Pembayaran iuran bulanan.").slice(0, 255),
    ]
  );
}

async function kreditDompetPenjual(connection, idPengguna, nominal, idReferensi, keterangan) {  const nilai = Math.round(angka(nominal));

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

/* ================= ESCROW PESANAN =================
   Dana pembeli ditahan sampai pembeli menandai pesanan selesai.
   Bila tidak ditandai sampai batas waktu, dana kembali ke pembeli. */

async function kunciEscrow(connection, idPesanan) {
  await connection.query(
    `UPDATE pesanan_marketplace
        SET status_pesanan = 'confirmed',
            status = 'DIPROSES',
            escrow_status = 'Ditahan',
            dana_penjual_dikreditkan = 0,
            dibayar_pada = COALESCE(dibayar_pada, NOW()),
            batas_rilis_otomatis = DATE_ADD(NOW(), INTERVAL ? DAY)
      WHERE id = ?`,
    [BATAS_ESCROW_HARI, idPesanan]
  );
}

async function lepasEscrow(connection, order, keterangan) {
  if (!Number(order.dana_penjual_dikreditkan)) {
    await kreditDompetPenjual(
      connection,
      order.id_penjual,
      order.total_bayar,
      order.id,
      keterangan ||
        `Pencairan pesanan ${order.kode_pesanan || order.id} setelah pembeli menandai selesai.`
    );
  }

  await connection.query(
    `UPDATE pesanan_marketplace
        SET status_pesanan = 'completed',
            status = 'SELESAI',
            escrow_status = 'Diteruskan',
            dana_penjual_dikreditkan = 1,
            batas_rilis_otomatis = NULL
      WHERE id = ?`,
    [order.id]
  );
}

async function kembalikanEscrow(connection, order, keterangan) {
  if (!Number(order.dana_penjual_dikreditkan)) {
    await kreditDompetRefund(
      connection,
      order.id_pembeli,
      order.total_bayar,
      order.id,
      keterangan ||
        `Pengembalian dana pesanan ${order.kode_pesanan || order.id}.`
    );
  }

  const [items] = await connection.query(
    `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
      WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
    [order.id]
  );

  for (const item of items) {
    if (item.id_produk) {
      await connection.query(
        "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
        [Number(item.jumlah || 0), item.id_produk]
      );
    }
  }

  await connection.query(
    `UPDATE pesanan_marketplace
        SET status_pesanan = 'refunded',
            status = 'DIBATALKAN',
            escrow_status = 'Dikembalikan',
            dana_penjual_dikreditkan = 0,
            batas_rilis_otomatis = NULL
      WHERE id = ?`,
    [order.id]
  );
}

/* Dipanggil saat data dimuat: kembalikan dana pesanan yang kedaluwarsa. */
async function prosesEscrowKedaluwarsa() {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, id_pembeli, id_penjual, kode_pesanan, total_bayar,
              dana_penjual_dikreditkan
         FROM pesanan_marketplace
        WHERE status_pesanan = 'confirmed'
          AND dana_penjual_dikreditkan = 0
          AND batas_rilis_otomatis IS NOT NULL
          AND batas_rilis_otomatis <= NOW()
        FOR UPDATE`
    );

    for (const order of rows) {
      await kembalikanEscrow(
        connection,
        order,
        `Pengembalian otomatis pesanan ${order.kode_pesanan} karena pembeli tidak menandai selesai.`
      );
    }

    await connection.commit();
    return rows.length;
  } catch {
    await connection.rollback().catch(() => {});
    return 0;
  } finally {
    connection.release();
  }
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
/* Pinjaman dicairkan penuh; biaya diganti pajak bulanan. */
const PERSEN_BIAYA_ADMIN = 0;
const MIN_BIAYA_ADMIN = 0;
const MAKS_BIAYA_ADMIN = 0;

function hitungBiaya(principal) {
  const pokok = Math.round(angka(principal));

  const biaya = 0;

  return {
    principal: pokok,
    adminFee: biaya,
    disbursed: pokok,
    repayment: pokok,
  };
}

/* ================= PAJAK BULANAN PEMINJAM ================= */

const PERSEN_PAJAK_BULANAN = Math.max(
  0,
  Number(process.env.PAJAK_BULANAN_PERSEN || 1.5)
);
const PAJAK_MINIMAL = 1000;

/* ================= DENDA KETERLAMBATAN PINJAMAN ================= */
const DENDA_PER_HARI = Math.max(
  0,
  Number(process.env.DENDA_KETERLAMBATAN_PER_HARI || 500)
);
/* Denda mulai dikenakan pada H+2 setelah tanggal jatuh tempo. */
const HARI_MULAI_DENDA = 2;

function hitungHariTerlambat(tanggalJatuhTempo) {
  if (!tanggalJatuhTempo) return 0;
  const bagian = String(tanggalJatuhTempo).slice(0, 10).split("-").map(Number);
  if (bagian.length !== 3 || bagian.some((n) => !Number.isFinite(n))) return 0;
  const jatuh = Date.UTC(bagian[0], bagian[1] - 1, bagian[2]);
  const hariIniWib = tanggalWib(0).split("-").map(Number);
  const hariIni = Date.UTC(hariIniWib[0], hariIniWib[1] - 1, hariIniWib[2]);
  return Math.max(0, Math.floor((hariIni - jatuh) / 86400000));
}

function hitungDendaPinjaman(tanggalJatuhTempo, status) {
  if (status !== "disbursed") return 0;
  const hariTerlambat = hitungHariTerlambat(tanggalJatuhTempo);
  if (hariTerlambat < HARI_MULAI_DENDA) return 0;
  const hariKenaDenda = hariTerlambat - HARI_MULAI_DENDA + 1;
  return hariKenaDenda * DENDA_PER_HARI;
}

/* Potong denda otomatis dari KoperasiPay. Jika saldo kurang, akun terkunci. */
async function prosesDendaKeterlambatan(idPengguna) {
  const connection = await pool.getConnection();
  const hasil = {
    locked: false,
    totalDenda: 0,
    totalDibayar: 0,
    outstanding: 0,
    details: [],
  };

  try {
    await connection.beginTransaction();
    await connection.query("SELECT id FROM pengguna WHERE id = ? FOR UPDATE", [
      idPengguna,
    ]);

    const [loans] = await connection.query(
      `SELECT id, kode, status, tanggal_jatuh_tempo,
              (SELECT COALESCE(SUM(m.nominal), 0) FROM mutasi_dompet m
                WHERE m.id_referensi = pinjaman_darurat.id
                  AND m.arah_dana = 'KELUAR'
                  AND m.keterangan LIKE 'Denda keterlambatan%') AS denda_terbayar
         FROM pinjaman_darurat
        WHERE id_pengguna = ? AND status = 'disbursed'`,
      [idPengguna]
    );

    for (const loan of loans) {
      const denda = hitungDendaPinjaman(loan.tanggal_jatuh_tempo, loan.status);
      const sudahDibayar = angka(loan.denda_terbayar);
      let sisa = Math.max(0, denda - sudahDibayar);
      let dibayarSekarang = 0;

      if (sisa > 0) {
        const [[dompet]] = await connection.query(
          "SELECT saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1 FOR UPDATE",
          [idPengguna]
        );
        const saldo = angka(dompet?.saldo_aktif || 0);
        if (saldo > 0) {
          const potong = Math.min(saldo, sisa);
          const bayar = await debitDompet(
            connection,
            idPengguna,
            potong,
            loan.id,
            `Denda keterlambatan pinjaman ${loan.kode} [DENDA]`
          );
          if (bayar.ok) {
            dibayarSekarang = potong;
            sisa -= potong;
            /* Denda yang terbayar adalah pendapatan koperasi (menambah kas/modal). */
            await catatKas(connection, "pendapatan_admin", potong);
          }
        }
      }

      if (sisa > 0) hasil.locked = true;
      const totalDibayarLoan = sudahDibayar + dibayarSekarang;
      hasil.totalDenda += denda;
      hasil.totalDibayar += totalDibayarLoan;
      hasil.details.push({
        loanId: loan.id,
        kode: loan.kode,
        hariTerlambat: hitungHariTerlambat(loan.tanggal_jatuh_tempo),
        denda,
        sudahDibayar: totalDibayarLoan,
        outstanding: sisa,
      });
    }

    hasil.outstanding = Math.max(0, hasil.totalDenda - hasil.totalDibayar);
    await connection.commit();
    return hasil;
  } catch (error) {
    await connection.rollback().catch(() => {});
    return hasil;
  } finally {
    connection.release();
  }
}

function periodeBulanSekarang() {
  return tanggalWib(0).slice(0, 7);
}

/* Pastikan peminjam aktif punya tagihan pajak bulan ini. */
async function pastikanPajakBulanan(idPengguna) {
  const [[pinjaman]] = await pool.query(
    `SELECT COALESCE(SUM(GREATEST(0,
              p.total_pengembalian - COALESCE((
                SELECT SUM(m.nominal) FROM mutasi_dompet m
                WHERE m.id_referensi = p.id AND m.arah_dana = 'KELUAR'
                  AND (m.keterangan IS NULL OR m.keterangan NOT LIKE 'Denda keterlambatan%')
              ), 0)
            )), 0) AS total
     FROM pinjaman_darurat p
     WHERE p.id_pengguna = ? AND p.status = 'disbursed'`,
    [idPengguna]
  );

  const total = angka(pinjaman?.total);

  if (total <= 0) return null;

  const periode = periodeBulanSekarang();
  const nominal = Math.max(
    PAJAK_MINIMAL,
    Math.round((total * PERSEN_PAJAK_BULANAN) / 100)
  );

  await pool.query(
    `INSERT INTO pajak_bulanan (id_pengguna, periode, nominal, status, jatuh_tempo)
     VALUES (?, ?, ?, 'unpaid', ?)
     ON DUPLICATE KEY UPDATE nominal = IF(status = 'unpaid', VALUES(nominal), nominal)`,
    [idPengguna, periode, nominal, tanggalPlusHari(7)]
  );

  const [[tagihan]] = await pool.query(
    `SELECT id, periode, nominal, status, jatuh_tempo
     FROM pajak_bulanan
     WHERE id_pengguna = ? AND periode = ?
     LIMIT 1`,
    [idPengguna, periode]
  );

  return tagihan || null;
}

async function ambilTagihanTertunggak(idPengguna) {
  const [[tagihan]] = await pool.query(
    `SELECT id, periode, nominal, jatuh_tempo, referensi
       FROM pajak_bulanan
      WHERE id_pengguna = ? AND status = 'unpaid'
      ORDER BY periode ASC
      LIMIT 1`,
    [idPengguna]
  );

  return tagihan || null;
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
    waiting_verification: "Diproses",
    confirmed: "Menunggu Konfirmasi Pembeli",
    completed: "Selesai",
    rejected: "Dibatalkan",
    refunded: "Dana Dikembalikan",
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
    `SELECT p.id, p.id_eksternal, p.id_mahasiswa_induk, p.nama_lengkap,
            COALESCE(p.nim, '') AS nim, p.email, p.no_hp,
            COALESCE(p.program_studi, ms.program_studi, '') AS prodi,
            COALESCE(ms.angkatan, 0) AS angkatan,
            p.status_verifikasi, COALESCE(p.alasan_penolakan, '') AS alasan,
            p.tanggal_terverifikasi, p.dibuat_pada
       FROM pengguna p
       LEFT JOIN mahasiswa_induk ms ON ms.id = p.id_mahasiswa_induk
      WHERE p.peran = 'anggota' AND p.dihapus_pada IS NULL
      ORDER BY p.dibuat_pada DESC, p.id DESC`
  );

  return rows.map((row) => {
    const status = statusMember(row.status_verifikasi);
    return {
      id: row.id_eksternal,
      userId: row.id,
      masterStudentId: row.id_mahasiswa_induk,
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
      tanggalIso: toIso(row.dibuat_pada),
      verifiedAt: row.tanggal_terverifikasi ? formatTanggalIndo(row.tanggal_terverifikasi) : "",
    };
  });
}

async function getMasterStudents() {
  const [rows] = await pool.query(
    `SELECT id, nim, email_kampus, nama_lengkap, program_studi, angkatan
       FROM mahasiswa_induk ORDER BY angkatan DESC, nim ASC`
  );
  return rows.map((row) => ({
    id: row.id,
    nim: row.nim,
    campusEmail: row.email_kampus,
    fullName: row.nama_lengkap,
    major: row.program_studi,
    angkatan: row.angkatan,
  }));
}

async function getLapaks() {
  const [rows] = await pool.query(
    `SELECT l.id, l.id_eksternal, l.id_pengguna, l.nama_lapak,
            COALESCE(l.deskripsi, '') AS deskripsi,
            COALESCE(l.whatsapp, '') AS whatsapp,
            COALESCE(l.kategori, 'Lainnya') AS kategori, l.status,
            p.nama_lengkap AS pemilik, COALESCE(p.nim, '') AS nim,
            p.id_eksternal AS owner_external,
            (SELECT COUNT(*) FROM produk_marketplace pr
              WHERE pr.id_lapak = l.id AND pr.dihapus_pada IS NULL) AS produk_count
       FROM lapak l
       JOIN pengguna p ON p.id = l.id_pengguna
      WHERE l.dihapus_pada IS NULL AND p.dihapus_pada IS NULL
      ORDER BY l.id DESC`
  );

  return rows.map((row) => ({
    id: row.id_eksternal,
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
    `SELECT pr.id, pr.id_eksternal, pr.id_lapak, pr.id_penjual,
            pr.nama_produk, COALESCE(pr.deskripsi, '') AS deskripsi,
            COALESCE(pr.kategori_ui, 'Lainnya') AS kategori_ui,
            COALESCE(pr.gambar_url, '') AS gambar_url,
            pr.harga, pr.stok, pr.status,
            COALESCE(l.nama_lapak, '') AS lapak,
            l.id_eksternal AS lapak_external,
            COALESCE(l.kategori, 'Lainnya') AS lapak_kategori
       FROM produk_marketplace pr
       JOIN lapak l ON l.id = pr.id_lapak
       JOIN pengguna p ON p.id = pr.id_penjual
      WHERE pr.dihapus_pada IS NULL
        AND l.dihapus_pada IS NULL
        AND p.dihapus_pada IS NULL
      ORDER BY pr.id DESC`
  );

  return rows.map((row) => ({
    id: row.id_eksternal,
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
    `SELECT ps.id, ps.id_eksternal, ps.kode_pesanan,
            p.id_eksternal AS pembeli_external, p.nama_lengkap AS pembeli,
            COALESCE(p.nim, '') AS nim_pembeli,
            COALESCE(l.nama_lapak, '') AS lapak,
            COALESCE(pr.nama_produk, d.nama_produk_saat_beli, '') AS produk,
            COALESCE(pr.id_eksternal, '') AS produk_external,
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
    id: row.id_eksternal,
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
    `SELECT e.id, e.judul, COALESCE(e.deskripsi, '') AS deskripsi,
            e.tanggal_acara, e.lokasi, e.kuota, e.status,
            (SELECT COUNT(*) FROM tenant_event t WHERE t.id_acara = e.id) AS tenant_count
       FROM acara_kampus e ORDER BY e.tanggal_acara DESC, e.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.judul,
    description: row.deskripsi,
    date: String(row.tanggal_acara).slice(0, 10),
    dateLabel: formatTanggalIndo(row.tanggal_acara),
    location: row.lokasi,
    quota: Number(row.kuota),
    status: row.status,
    tenantCount: Number(row.tenant_count || 0),
  }));
}

async function getEventTenants() {
  const [rows] = await pool.query(
    `SELECT t.id, t.id_acara, t.nama_booth, t.kategori, t.ringkasan_produk,
            COALESCE(t.catatan, '') AS catatan, t.status,
            COALESCE(t.catatan_admin, '') AS catatan_admin, t.dibuat_pada,
            e.judul AS event_title,
            p.id_eksternal AS user_external, p.nama_lengkap AS nama,
            COALESCE(p.nim, '') AS nim,
            COALESCE(p.program_studi, '') AS prodi
       FROM tenant_event t
       JOIN acara_kampus e ON e.id = t.id_acara
       JOIN pengguna p ON p.id = t.id_pengguna
      ORDER BY t.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    eventId: row.id_acara,
    event: row.event_title,
    userId: row.user_external,
    nama: row.nama,
    nim: row.nim,
    prodi: row.prodi,
    boothName: row.nama_booth,
    category: row.kategori,
    productSummary: row.ringkasan_produk || "",
    notes: row.catatan,
    status: row.status,
    statusLabel: statusTenantLabel(row.status),
    adminNote: row.catatan_admin,
    tanggal: formatTanggalIndo(row.dibuat_pada),
  }));
}

async function getEmergencyLoans() {
  const [rows] = await pool.query(
    `SELECT el.id, el.kode, el.pokok_pinjaman, el.biaya_admin,
            el.jumlah_dicairkan, el.total_pengembalian, el.tujuan,
            el.rekening_pencairan, el.tanggal_jatuh_tempo, el.status,
            COALESCE(el.catatan_admin, '') AS catatan_admin, el.dibuat_pada,
            (SELECT COALESCE(SUM(m.nominal), 0) FROM mutasi_dompet m
              WHERE m.id_referensi = el.id AND m.arah_dana = 'KELUAR'
                AND (m.keterangan IS NULL OR m.keterangan NOT LIKE 'Denda keterlambatan%')) AS dibayar,
            (SELECT COALESCE(SUM(m.nominal), 0) FROM mutasi_dompet m
              WHERE m.id_referensi = el.id AND m.arah_dana = 'KELUAR'
                AND m.keterangan LIKE 'Denda keterlambatan%') AS denda_terbayar,
            (SELECT MAX(m.dibuat_pada) FROM mutasi_dompet m
              WHERE m.id_referensi = el.id AND el.status = 'repaid'
                AND m.arah_dana = 'KELUAR'
                AND (m.keterangan IS NULL OR m.keterangan NOT LIKE 'Denda keterlambatan%')) AS dilunasi_pada,
            p.id_eksternal AS user_external, p.nama_lengkap AS nama,
            COALESCE(p.nim, '') AS nim
       FROM pinjaman_darurat el
       JOIN pengguna p ON p.id = el.id_pengguna
      ORDER BY el.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    code: row.kode,
    userId: row.user_external,
    nama: row.nama,
    nim: row.nim,
    principal: angka(row.pokok_pinjaman),
    adminFee: angka(row.biaya_admin),
    disbursed: angka(row.jumlah_dicairkan),
    repayment: angka(row.total_pengembalian),
    paid: angka(row.dibayar),
    remaining: Math.max(0, angka(row.total_pengembalian) - angka(row.dibayar)),
    denda: hitungDendaPinjaman(row.tanggal_jatuh_tempo, row.status),
    dendaPaid: angka(row.denda_terbayar),
    dendaOutstanding: Math.max(
      0,
      hitungDendaPinjaman(row.tanggal_jatuh_tempo, row.status) - angka(row.denda_terbayar)
    ),
    purpose: row.tujuan,
    account: row.rekening_pencairan,
    dueDate: String(row.tanggal_jatuh_tempo).slice(0, 10),
    dueDateLabel: formatTanggalIndo(row.tanggal_jatuh_tempo),
    status: row.status,
    statusLabel:
      row.status === "rejected" &&
      String(row.catatan_admin || "").toLowerCase().includes("dibatalkan oleh anggota")
        ? "Dibatalkan"
        : statusLoanLabel(row.status),
    lunas: row.status === "repaid",
    tanggalLunas: row.dilunasi_pada ? formatWaktuIndo(row.dilunasi_pada) : "",
    adminNote: row.catatan_admin,
    tanggal: formatTanggalIndo(row.dibuat_pada),
  }));
}

async function getLogs() {
  const [rows] = await pool.query(
    `SELECT l.id AS id_numeric, l.id_eksternal AS id,
            COALESCE(p.nama_lengkap, 'Admin') AS admin,
            l.peran_pelaku, l.nama_tabel, l.jenis_aksi,
            COALESCE(l.keterangan, '') AS keterangan, l.status, l.dibuat_pada
       FROM log_aktivitas l
       LEFT JOIN pengguna p ON p.id = l.id_pelaku
      ORDER BY l.id DESC LIMIT 300`
  );

  return rows.map((row) => ({
    id: row.id,
    numericId: row.id_numeric,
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
    `SELECT id_eksternal, nama_lengkap, email, jabatan, peran, status_verifikasi
       FROM pengguna
      WHERE peran IN ('admin_aplikasi', 'kepala_koperasi')
        AND dihapus_pada IS NULL
      ORDER BY FIELD(peran, 'kepala_koperasi', 'admin_aplikasi'), id`
  );

  return rows.map((row) => ({
    id: row.id_eksternal,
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
    id: user.id_eksternal,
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
    `SELECT id, id_eksternal, nama_lengkap, nim, email, no_hp, program_studi,
            status_verifikasi
       FROM pengguna
      WHERE (id_eksternal = ? OR nim = ?) AND dihapus_pada IS NULL
      LIMIT 1`,
    [identifier, identifier]
  );

  return rows[0] || null;
}

async function tulisLog(idPelaku, peran, aksi, modul, idData, keterangan) {
  await pool.query(
    `INSERT INTO log_aktivitas
      (id_eksternal, id_pelaku, peran_pelaku, jenis_aksi, nama_tabel,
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

/* ---------- LUPA KATA SANDI (OTP NYATA, TERSIMPAN DI DATABASE) ---------- */

router.post("/public/password-reset/request", async (req, res, next) => {
  try {
    const email = teks(req.body?.email).toLowerCase();

    if (!email) {
      return res.status(400).json({ error: "Alamat email wajib diisi." });
    }

    if (!emailValid(email)) {
      return res.status(400).json({ error: "Alamat email tidak valid." });
    }

    const smtpSiap = Boolean(
      teks(process.env.SMTP_URL) ||
        (teks(process.env.SMTP_HOST) &&
          teks(process.env.SMTP_USER) &&
          teks(process.env.SMTP_PASS))
    );

    if (!smtpSiap) {
      return res.status(503).json({
        error:
          "Reset kata sandi lewat email belum tersedia (SMTP belum dikonfigurasi). Hubungi admin koperasi untuk reset kata sandi.",
      });
    }

    const [users] = await pool.query(
      `SELECT id, nama_lengkap, email FROM pengguna
        WHERE LOWER(email) = ? AND dihapus_pada IS NULL
          AND status_verifikasi <> 'DIBLOKIR'
        LIMIT 1`,
      [email]
    );

    /* Selalu jawab sama agar data akun tidak bisa ditebak (anti-enumerasi). */
    if (users.length === 0) {
      return res.json({
        ok: true,
        message:
          "Jika email terdaftar, kode verifikasi telah dikirim ke email tersebut.",
      });
    }

    const user = users[0];
    const otp = String(crypto.randomInt(100000, 999999));
    const hash = await bcrypt.hash(otp, 10);

    await pool.query(
      `UPDATE reset_kata_sandi SET sudah_dipakai = 1
        WHERE id_pengguna = ? AND sudah_dipakai = 0`,
      [user.id]
    );

    await pool.query(
      `INSERT INTO reset_kata_sandi (id_pengguna, email, hash_otp, kedaluwarsa_pada)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [user.id, user.email, hash]
    );

    await tulisLog(
      user.id,
      "Sistem",
      "Permintaan Reset Kata Sandi",
      "pengguna",
      user.id,
      `Kode OTP reset dibuat untuk ${user.email}.`
    ).catch(() => {});

    const pengiriman = await kirimOtp({
      email: user.email,
      nama: user.nama_lengkap,
      otp,
    });

    if (!pengiriman.sent) {
      await pool.query(
        `UPDATE reset_kata_sandi SET sudah_dipakai = 1
          WHERE id_pengguna = ? AND sudah_dipakai = 0`,
        [user.id]
      );

      return res.status(502).json({
        error: `Gagal mengirim email verifikasi: ${
          pengiriman.reason || "periksa konfigurasi SMTP."
        }`,
      });
    }

    return res.json({
      ok: true,
      message: "Kode verifikasi telah dikirim ke email Anda.",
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



    if (password.length > 72) {
      return res.status(400).json({ error: "Kata sandi maksimal 72 karakter." });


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
      `SELECT pr.id, pr.id_pengguna, pr.hash_otp, pr.percobaan
         FROM reset_kata_sandi pr
        WHERE pr.id_pengguna = ? AND pr.sudah_dipakai = 0 AND pr.kedaluwarsa_pada > NOW()
        ORDER BY pr.id DESC LIMIT 1`,
      [user.id]
    );

    if (rows.length === 0) {
      return res.status(400).json({ error: "Kode verifikasi tidak ditemukan atau sudah kedaluwarsa." });
    }

    const reset = rows[0];
    const cocok = await bcrypt.compare(otp, reset.hash_otp);

    if (!cocok) {
      const attempts = Number(reset.percobaan) + 1;

      if (attempts >= 5) {
        await pool.query("UPDATE reset_kata_sandi SET sudah_dipakai = 1, percobaan = ? WHERE id = ?", [attempts, reset.id]);
        return res.status(429).json({ error: "Terlalu banyak percobaan. Minta kode baru." });
      }

      await pool.query("UPDATE reset_kata_sandi SET percobaan = ? WHERE id = ?", [attempts, reset.id]);
      return res.status(400).json({ error: "Kode verifikasi salah." });
    }

    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `UPDATE pengguna
          SET kata_sandi = ?, versi_sesi = versi_sesi + 1
        WHERE id = ?`,
      [hash, reset.id_pengguna]
    );

    await pool.query("UPDATE reset_kata_sandi SET sudah_dipakai = 1 WHERE id = ?", [reset.id]);

    await tulisLog(
      reset.id_pengguna,
      "Sistem",
      "Reset Kata Sandi",
      "pengguna",
      reset.id_pengguna,
      `Kata sandi ${user.email} berhasil diubah melalui kode verifikasi.`
    ).catch(() => {});

    return res.json({ ok: true, message: "Kata sandi berhasil diubah. Silakan login." });
  } catch (error) {
    return next(error);
  }
});

/* Cek data mahasiswa kampus untuk mengisi nama dan jurusan otomatis di aplikasi. */
router.get("/public/student-lookup", async (req, res, next) => {
  try {
    const nim = teks(req.query.nim);
    const campusEmail = teks(
      req.query.campus_email || req.query.email_kampus || req.query.email
    ).toLowerCase();

    if (!nim || !campusEmail) {
      return res.status(400).json({ error: "NIM dan email kampus wajib diisi." });
    }

    const [rows] = await pool.query(
      `SELECT nim, email_kampus, nama_lengkap, program_studi, angkatan
         FROM mahasiswa_induk
        WHERE nim = ? AND LOWER(email_kampus) = ?
        LIMIT 1`,
      [nim, campusEmail]
    );

    if (rows.length === 0) {
      return res.json({
        found: false,
        message: "NIM dan email kampus tidak cocok dengan data mahasiswa kampus.",
      });
    }

    return res.json({
      found: true,
      student: {
        nim: rows[0].nim,
        campusEmail: rows[0].email_kampus,
        fullName: rows[0].nama_lengkap,
        major: rows[0].program_studi,
        angkatan: rows[0].angkatan,
      },
    });
  } catch (error) {
    return next(error);
  }
});

/* Reset kata sandi langsung dari aplikasi tanpa OTP email. */
router.post("/public/password-reset/direct", async (req, res, next) => {
  try {
    const email = teks(req.body?.email || req.body?.campus_email).toLowerCase();
    const nim = teks(req.body?.nim);
    const newPassword = String(req.body?.newPassword || req.body?.password || "");

    if (!email || !emailValid(email)) {
      return res.status(400).json({ error: "Alamat email tidak valid." });
    }

    if (!nim) {
      return res.status(400).json({ error: "NIM wajib diisi untuk reset kata sandi." });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: "Kata sandi baru minimal 8 karakter." });
    }

    const [rows] = await pool.query(
      `SELECT id FROM pengguna
        WHERE LOWER(email) = ? AND nim = ? AND peran = 'anggota'
          AND dihapus_pada IS NULL
        LIMIT 1`,
      [email, nim]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: "NIM dan email tidak cocok dengan akun mahasiswa terdaftar.",
      });
    }

    await pool.query(
      `UPDATE pengguna
          SET kata_sandi = ?, versi_sesi = versi_sesi + 1
        WHERE id = ?`,
      [await bcrypt.hash(newPassword, 10), rows[0].id]
    );

    await tulisLog(
      rows[0].id,
      "Sistem",
      "Reset Kata Sandi",
      "pengguna",
      rows[0].id,
      "Kata sandi direset langsung dari aplikasi."
    ).catch(() => {});

    return res.json({
      ok: true,
      message: "Kata sandi berhasil direset. Silakan masuk dengan kata sandi baru.",
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/public/register-student", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const nim = teks(req.body?.nim);
    const campusEmail = teks(
      req.body?.campus_email || req.body?.email_kampus || req.body?.email
    ).toLowerCase();
    const nama = teks(req.body?.nama_lengkap || req.body?.nama || req.body?.fullName);
    const programStudi = teks(
      req.body?.program_studi || req.body?.prodi || req.body?.major
    ).slice(0, 100);
    const password = String(req.body?.password || "");
    const teleponInput = teks(req.body?.telepon || req.body?.no_hp);
    const telepon = normalisasiTeleponLokal(teleponInput);

    if (!nama || !nim || !campusEmail || !password) {
      return res
        .status(400)
        .json({ error: "Nama lengkap, NIM, email, dan kata sandi wajib diisi." });
    }

    if (nama.length < 2) {
      return res.status(400).json({ error: "Nama lengkap tidak valid." });
    }

    if (!/^[0-9]{5,10}$/.test(nim)) {
      return res.status(400).json({
        error: "NIM tidak valid. Gunakan 5–10 digit angka.",
      });
    }

    if (!emailValid(campusEmail)) {
      return res.status(400).json({ error: "Alamat email tidak valid." });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: "Kata sandi minimal 8 karakter." });


    }



    if (password.length > 72) {
      return res.status(400).json({ error: "Kata sandi maksimal 72 karakter." });


    }

    if (teleponInput && !telepon) {
      return res.status(400).json({
        error:
          "Nomor WhatsApp tidak valid. Gunakan format 08..., 62..., atau +62... (9–15 digit).",
      });
    }

    const student = {
      id: null,
      nama_lengkap: nama,
      nim,
      email_kampus: campusEmail,
      program_studi: programStudi || null,
    };

    const [kandidat] = await connection.query(
      `SELECT id, id_eksternal, status_verifikasi, dihapus_pada, nim, email
         FROM pengguna
        WHERE nim = ? OR LOWER(email) = ?`,
      [nim, campusEmail]
    );

    const aktifNim = kandidat.find(
      (row) => !row.dihapus_pada && row.nim === nim
    );
    const aktifEmail = kandidat.find(
      (row) =>
        !row.dihapus_pada &&
        String(row.email || "").toLowerCase() === campusEmail
    );

    if (aktifNim) {
      const milikEmailSama = aktifEmail && aktifEmail.id === aktifNim.id;

      if (!milikEmailSama) {
        return res.status(409).json({
          error: "NIM yang digunakan untuk mendaftar tidak tersedia.",
        });
      }
    }

    let existing = null;

    if (aktifNim) {
      if (aktifNim.status_verifikasi === "MENUNGGU") {
        return res.status(409).json({
          error:
            "Pendaftaran Anda masih menunggu ACC Humas. Cek status pendaftaran untuk melihat perkembangannya.",
        });
      }

      if (aktifNim.status_verifikasi === "TERVERIFIKASI") {
        return res.status(409).json({
          error: "NIM atau email sudah terdaftar dan terverifikasi. Silakan login.",
        });
      }

      if (aktifNim.status_verifikasi === "DIBLOKIR") {
        return res.status(403).json({
          error: "Akun Anda diblokir. Silakan hubungi pengurus koperasi.",
        });
      }

      /* DITOLAK / BELUM_VERIF: boleh daftar ulang pada akun yang sama. */
      existing = aktifNim;
    } else if (aktifEmail) {
      if (aktifEmail.status_verifikasi === "MENUNGGU") {
        return res.status(409).json({
          error:
            "Pendaftaran Anda masih menunggu ACC Humas. Cek status pendaftaran untuk melihat perkembangannya.",
        });
      }

      if (aktifEmail.status_verifikasi === "TERVERIFIKASI") {
        return res.status(409).json({
          error: "Email sudah terdaftar dan terverifikasi. Silakan login.",
        });
      }

      if (aktifEmail.status_verifikasi === "DIBLOKIR") {
        return res.status(403).json({
          error: "Akun Anda diblokir. Silakan hubungi pengurus koperasi.",
        });
      }

      existing = aktifEmail;
    } else {
      /* NIM/email bisa dipakai ulang bila baris lamanya sudah dihapus. */
      existing =
        kandidat.find((row) => row.dihapus_pada && row.nim === nim) ||
        kandidat.find(
          (row) =>
            row.dihapus_pada &&
            String(row.email || "").toLowerCase() === campusEmail
        ) ||
        null;
    }

    const duplikat = existing ? [existing] : [];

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
      const existingRow = duplikat[0];

      /* DITOLAK / BELUM_VERIF / akun terhapus: izinkan daftar ulang. */
      await connection.beginTransaction();

      await connection.query(
        `UPDATE pengguna
            SET id_mahasiswa_induk = ?, nama_lengkap = ?, email = ?, kata_sandi = ?,
                no_hp = ?, nik = ?, nim = ?, program_studi = ?,
                status_verifikasi = 'MENUNGGU', alasan_penolakan = NULL,
                tanggal_terverifikasi = NULL, dihapus_pada = NULL,
                dibuat_pada = CURRENT_TIMESTAMP,
                versi_sesi = versi_sesi + 1
          WHERE id = ?`,
        [
          null,
          student.nama_lengkap,
          student.email_kampus,
          hash,
          noHp,
          nik,
          student.nim,
          student.program_studi,
          existing.id,
        ]
      );

      await connection.query(
        "INSERT INTO dompet (id_pengguna) VALUES (?) ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna",
        [existing.id]
      );

      await connection.query(
        `UPDATE dompet
            SET saldo_aktif = 0, saldo_tertahan = 0, uang_jaminan = 0,
                simpanan_wajib = 0, tunggakan_iuran = 0
          WHERE id_pengguna = ?`,
        [existing.id]
      );

      await connection.commit();

      await tulisLog(
        existing.id,
        "Mahasiswa",
        "Daftar Ulang Mahasiswa",
        "pengguna",
        existing.id,
        `${student.nama_lengkap} (${student.nim}) mendaftar ulang.`
      ).catch(() => {});

      return res.status(200).json({
        message: "Pendaftaran ulang berhasil. Akun menunggu ACC ulang tim Humas.",
        account: {
          nama: student.nama_lengkap,
          nim: student.nim,
          email: student.email_kampus,
          major: student.program_studi || "",
          status: "pending",
        },
      });
    }

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO pengguna
        (id_eksternal, id_mahasiswa_induk, nama_lengkap, email, kata_sandi, no_hp,
         peran, kategori_akun, nik, nim, program_studi, status_verifikasi, jabatan)
       VALUES (?, ?, ?, ?, ?, ?, 'anggota', 'mahasiswa', ?, ?, ?, 'MENUNGGU', 'Mahasiswa')`,
      [
        uuid(),
        null,
        student.nama_lengkap,
        student.email_kampus,
        hash,
        noHp,
        nik,
        student.nim,
        student.program_studi,
      ]
    );

    await connection.query(
      `INSERT INTO dompet
        (id_pengguna, saldo_aktif, saldo_tertahan, uang_jaminan, simpanan_wajib, tunggakan_iuran)
       VALUES (?, 0, 0, 0, 0, 0)`,
      [result.insertId]
    );

    await connection.commit();

    /* Log ditulis setelah commit agar FK id_pelaku tidak menunggu lock. */
    await tulisLog(
      result.insertId,
      "Mahasiswa",
      "Registrasi Mahasiswa",
      "pengguna",
      result.insertId,
      `Pendaftaran ${student.nama_lengkap} (${student.nim}) menunggu ACC Humas.`
    ).catch(() => {});

    return res.status(201).json({
      message: "Pendaftaran berhasil. Akun menunggu ACC tim Humas.",
      account: {
        nama: student.nama_lengkap,
        nim: student.nim,
        email: student.email_kampus,
        major: student.program_studi || "",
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

const { signToken } = require("../utils/jwt");

async function requireStudent(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: "Token mahasiswa tidak ditemukan." });
    }

    const payload = verifyToken(token);
    const [rows] = await pool.query(
      `SELECT id, id_eksternal, nama_lengkap, nim, email, no_hp, program_studi,
              status_verifikasi, nik, tanggal_terverifikasi, dibuat_pada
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

    /* Pajak bulanan wajib dilunasi; hanya endpoint pajak yang tetap terbuka. */
    if (!req.originalUrl.includes("/student/pajak")) {
      const tagihan = await ambilTagihanTertunggak(rows[0].id);

      if (tagihan) {
        return res.status(402).json({
          error: `Biaya Paket Aplikasi periode ${tagihan.periode} belum dibayar. Bayar dulu untuk masuk aplikasi.`,
          perluBayarPajak: true,
          tagihan,
        });
      }
    }

    /* Denda keterlambatan: dipotong otomatis dari KoperasiPay, atau kunci akun. */
    const denda = await prosesDendaKeterlambatan(rows[0].id);
    rows[0].denda = denda;

    if (denda.locked) {
      const url = req.originalUrl || "";
      const tetapTerbuka =
        url.includes("/student/bootstrap") ||
        url.includes("/student/pajak") ||
        url.includes("/student/wallet") ||
        url.includes("/student/emergency-loans");

      if (!tetapTerbuka) {
        return res.status(423).json({
          error: `Akun dikunci karena denda keterlambatan Rp${denda.outstanding.toLocaleString("id-ID")}. Buka KoperasiPay untuk top up agar denda terpotong otomatis.`,
          terkunciDenda: true,
          denda,
        });
      }
    }

    req.student = rows[0];
    return next();
  } catch (error) {
    return res.status(401).json({ error: "Sesi mahasiswa tidak valid." });
  }
}

router.post("/public/student-login", async (req, res, next) => {
  try {
    const email = teks(
      req.body?.email || req.body?.campus_email || req.body?.email_kampus
    ).toLowerCase();
    const password = String(req.body?.password || "");

    if (!email || !password) {
      return res.status(400).json({ error: "Email kampus dan kata sandi wajib diisi." });
    }

    const [rows] = await pool.query(
      `SELECT id, id_eksternal, nama_lengkap, email, kata_sandi,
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

    await pastikanPajakBulanan(user.id).catch(() => {});

    return res.json({
      token: signToken(user),
      student: {
        id: user.id_eksternal,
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
  tanganiUnggah({ denganLog: false })
);

async function getStudentBootstrap(student) {
  /* Kembalikan dana pesanan yang melewati batas konfirmasi pembeli. */
  await prosesEscrowKedaluwarsa().catch(() => {});

  /* Tagihan pajak bulanan peminjam aktif. */
  await pastikanPajakBulanan(student.id).catch(() => {});

  const [lapakRows] = await pool.query(
    `SELECT id, id_eksternal, nama_lapak, COALESCE(deskripsi, '') AS deskripsi,
            COALESCE(whatsapp, '') AS whatsapp, COALESCE(kategori, 'Lainnya') AS kategori,
            status
       FROM lapak
      WHERE id_pengguna = ? AND dihapus_pada IS NULL
      ORDER BY id DESC`,
    [student.id]
  );

  const [productRows] = await pool.query(
    `SELECT pr.id_eksternal AS id, pr.nama_produk, COALESCE(pr.deskripsi, '') AS deskripsi,
            COALESCE(pr.kategori_ui, 'Lainnya') AS kategori,
            COALESCE(pr.gambar_url, '') AS gambar_url, pr.harga, pr.stok, pr.status,
            l.id_eksternal AS lapak_id, COALESCE(l.nama_lapak, '') AS lapak
       FROM produk_marketplace pr
       LEFT JOIN lapak l ON l.id = pr.id_lapak
      WHERE pr.id_penjual = ? AND pr.dihapus_pada IS NULL
      ORDER BY pr.id DESC`,
    [student.id]
  );

  const [orderRows] = await pool.query(
    `SELECT ps.id_eksternal AS id, ps.kode_pesanan, ps.total_bayar,
            ps.metode_pembayaran, ps.bukti_transfer_url,
            COALESCE(ps.catatan_pembeli, '') AS catatan,
            COALESCE(ps.status_pesanan, 'pending_payment') AS status,
            ps.dibuat_pada, ps.dibayar_pada, ps.referensi_pembayaran,
            ps.dana_penjual_dikreditkan, ps.batas_rilis_otomatis,
            ps.grup_pembayaran, ps.dihapus_pada, ps.log_dibatalkan_dihapus,
            ps.metode_pengambilan, ps.lokasi_ambil, ps.jam_ambil,
            COALESCE(pj.nama_lengkap, '') AS penjual,
            COALESCE(
              (SELECT pr2.gambar_url
                 FROM detail_pesanan_marketplace d2
                 JOIN produk_marketplace pr2 ON pr2.id = d2.id_produk
                WHERE d2.id_pesanan = ps.id AND d2.dihapus_pada IS NULL
                LIMIT 1),
              ''
            ) AS gambar,
            COALESCE(
              (SELECT l2.nama_lapak
                 FROM lapak l2
                WHERE l2.id_pengguna = ps.id_penjual AND l2.dihapus_pada IS NULL
                LIMIT 1),
              ''
            ) AS lapak,
            GROUP_CONCAT(
              CONCAT(d.jumlah, 'x ', COALESCE(d.nama_produk_saat_beli, pr.nama_produk, 'Produk'))
              ORDER BY d.id SEPARATOR ', '
            ) AS produk,
            COALESCE(SUM(d.jumlah), 0) AS jumlah,
            COUNT(d.id) AS jumlah_item
       FROM pesanan_marketplace ps
       LEFT JOIN detail_pesanan_marketplace d
              ON d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
       LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
       LEFT JOIN pengguna pj ON pj.id = ps.id_penjual
      WHERE ps.id_pembeli = ?
      GROUP BY ps.id
      ORDER BY ps.id DESC`,
    [student.id]
  );

  const [loanRows] = await pool.query(
    `SELECT el.id, el.kode, el.pokok_pinjaman, el.biaya_admin, el.jumlah_dicairkan,
            el.total_pengembalian, el.tujuan, el.rekening_pencairan, el.tanggal_jatuh_tempo,
            el.status, COALESCE(el.catatan_admin, '') AS catatan_admin, el.dibuat_pada,
            (SELECT COALESCE(SUM(m.nominal), 0) FROM mutasi_dompet m
              WHERE m.id_referensi = el.id AND m.arah_dana = 'KELUAR'
                AND (m.keterangan IS NULL OR m.keterangan NOT LIKE 'Denda keterlambatan%')) AS dibayar,
            (SELECT COALESCE(SUM(m.nominal), 0) FROM mutasi_dompet m
              WHERE m.id_referensi = el.id AND m.arah_dana = 'KELUAR'
                AND m.keterangan LIKE 'Denda keterlambatan%') AS denda_terbayar
       FROM pinjaman_darurat el
      WHERE el.id_pengguna = ? ORDER BY el.id DESC`,
    [student.id]
  );

  const [tenantRows] = await pool.query(
    `SELECT t.id, t.nama_booth, t.kategori, t.ringkasan_produk,
            COALESCE(t.catatan, '') AS catatan, t.status,
            COALESCE(t.catatan_admin, '') AS catatan_admin, t.dibuat_pada,
            e.judul AS event_title, e.tanggal_acara
       FROM tenant_event t
       JOIN acara_kampus e ON e.id = t.id_acara
      WHERE t.id_pengguna = ? ORDER BY t.id DESC`,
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

  const dendaStatus = student.denda || await prosesDendaKeterlambatan(student.id);

  return {
    wallet,
    cart,
    lockDenda: dendaStatus,
    profile: {
      id: student.id_eksternal,
      nama: student.nama_lengkap,
      nim: student.nim,
      nik: student.nik || "",
      email: student.email,
      telepon: student.no_hp || "",
      prodi: student.program_studi || "",
      tanggalDaftar: toIso(student.dibuat_pada),
      tanggalTerverifikasi: toIso(student.tanggal_terverifikasi),
    },
    lapak: lapakRows.map((row) => ({
      id: row.id_eksternal,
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
      penjual: row.penjual,
      lapak: row.lapak || "",
      gambar: row.gambar || "",
      jumlah: Number(row.jumlah || 0),
      jumlahItem: Number(row.jumlah_item || 0),
      total: angka(row.total_bayar),
      metode: row.metode_pembayaran || "transfer",
      pengambilan: row.metode_pengambilan || "Ambil di lapak",
      lokasiAmbil: row.lokasi_ambil || "Gedung A",
      jamAmbil: row.jam_ambil || "",
      buktiTransferUrl: row.bukti_transfer_url || "",
      catatan: row.catatan,
      status: row.status,
      statusLabel: statusPesananLabel(row.status),
      tanggal: formatWaktuIndo(row.dibuat_pada),
      tanggalIso: toIso(row.dibuat_pada),
      dibayarPada: row.dibayar_pada ? formatWaktuIndo(row.dibayar_pada) : "",
      referensi: row.referensi_pembayaran || "",
      grup: row.grup_pembayaran || "",
      diarsipkan: Boolean(row.dihapus_pada),
      logDibatalkanDihapus: Boolean(row.log_dibatalkan_dihapus),
      danaDitahan:
        row.status === "confirmed" && !Number(row.dana_penjual_dikreditkan),
      bisaDiselesaikan:
        row.status === "confirmed" && !Number(row.dana_penjual_dikreditkan),
      batasRefund: row.batas_rilis_otomatis
        ? formatWaktuIndo(row.batas_rilis_otomatis)
        : "",
      bisaDibatalkan:
        ["pending_payment", "waiting_verification"].includes(row.status) ||
        (row.status === "confirmed" &&
          !Number(row.dana_penjual_dikreditkan)),
    })),
    loans: loanRows.map((row) => ({
      id: row.id,
      code: row.kode,
      principal: angka(row.pokok_pinjaman),
      adminFee: angka(row.biaya_admin),
      disbursed: angka(row.jumlah_dicairkan),
      repayment: angka(row.total_pengembalian),
      paid: angka(row.dibayar),
      remaining: Math.max(0, angka(row.total_pengembalian) - angka(row.dibayar)),
      denda: hitungDendaPinjaman(row.tanggal_jatuh_tempo, row.status),
      dendaPaid: angka(row.denda_terbayar),
      dendaOutstanding: Math.max(
        0,
        hitungDendaPinjaman(row.tanggal_jatuh_tempo, row.status) - angka(row.denda_terbayar)
      ),
      purpose: row.tujuan,
      account: row.rekening_pencairan,
      dueDate: String(row.tanggal_jatuh_tempo).slice(0, 10),
      dueDateLabel: formatTanggalIndo(row.tanggal_jatuh_tempo),
      status: row.status,
      statusLabel:
        row.status === "rejected" &&
        String(row.catatan_admin || "").toLowerCase().includes("dibatalkan oleh anggota")
          ? "Dibatalkan"
          : statusLoanLabel(row.status),
      adminNote: row.catatan_admin,
      tanggal: formatTanggalIndo(row.dibuat_pada),
    })),
    eventTenants: tenantRows.map((row) => ({
      id: row.id,
      event: row.event_title,
      date: String(row.tanggal_acara).slice(0, 10),
      boothName: row.nama_booth,
      category: row.kategori,
      productSummary: row.ringkasan_produk || "",
      notes: row.catatan,
      status: row.status,
      statusLabel: statusTenantLabel(row.status),
      adminNote: row.catatan_admin,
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
          title: `Dana Darurat ${row.kode}`,
          message: `Status: ${statusLoanLabel(row.status)}`,
          type: row.status === "rejected" ? "danger" : "info",
        })),
      ...tenantRows
        .filter((row) => row.status !== "pending")
        .slice(0, 5)
        .map((row) => ({
          id: `tenant-${row.id}`,
          title: `Tenant ${row.nama_booth}`,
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
    const hasProdi =
      body.prodi !== undefined ||
      body.program_studi !== undefined ||
      body.major !== undefined;
    const prodi = hasProdi
      ? teks(body.prodi ?? body.program_studi ?? body.major).slice(0, 100)
      : "";

    if (!nama) {
      return res.status(400).json({ error: "Nama wajib diisi." });
    }

    if (hasProdi) {
      await pool.query(
        `UPDATE pengguna SET nama_lengkap = ?, no_hp = ?, program_studi = ? WHERE id = ?`,
        [nama, telepon || req.student.no_hp || "-", prodi || null, req.student.id]
      );
    } else {
      await pool.query(
        `UPDATE pengguna SET nama_lengkap = ?, no_hp = ? WHERE id = ?`,
        [nama, telepon || req.student.no_hp || "-", req.student.id]
      );
    }

    return res.json({ nama, telepon, prodi: hasProdi ? prodi : req.student.program_studi || "" });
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

/* Ringkasan kas koperasi untuk kartu likuiditas di aplikasi mobile. */
router.get("/student/pool", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT total_uang_jaminan, total_simpanan_wajib,
              total_pinjaman_aktif, pendapatan_admin
         FROM kas_koperasi WHERE id = 1 LIMIT 1`
    );

    const row = rows[0] || {};

    return res.json({
      totalUangJaminan: angka(row.total_uang_jaminan),
      totalSimpananWajib: angka(row.total_simpanan_wajib),
      totalPinjamanAktif: angka(row.total_pinjaman_aktif),
      pendapatanAdmin: angka(row.pendapatan_admin),
    });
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
      "p.dihapus_pada IS NULL",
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
      where.push("l.id_eksternal = ?");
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
      `SELECT pr.id_eksternal AS id, pr.nama_produk, COALESCE(pr.deskripsi, '') AS deskripsi,
              COALESCE(pr.kategori_ui, 'Lainnya') AS kategori,
              COALESCE(pr.gambar_url, '') AS gambar_url, pr.harga, pr.stok,
              l.id_eksternal AS lapak_id, COALESCE(l.nama_lapak, '') AS lapak,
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

    const [lapakDuplikat] = await pool.query(
      `SELECT id FROM lapak
        WHERE id_pengguna = ? AND LOWER(TRIM(nama_lapak)) = LOWER(?)
          AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.student.id, nama]
    );

    if (lapakDuplikat.length > 0) {
      return res.status(409).json({ error: "Lapak dengan nama yang sama sudah ada." });
    }

    const [result] = await pool.query(
      `INSERT INTO lapak (id_eksternal, id_pengguna, nama_lapak, deskripsi,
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
        WHERE id_eksternal = ? AND id_pengguna = ? AND dihapus_pada IS NULL`,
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
        WHERE id_eksternal = ? AND id_pengguna = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [body.lapakId, req.student.id]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak milik Anda tidak ditemukan." });
    }

    const harga = angka(body.harga);
    const stok = Number(body.stok);
    const namaProduk = teks(body.nama);

    if (!namaProduk || harga <= 0 || !Number.isInteger(stok) || stok < 0) {
      return res.status(400).json({ error: "Nama, harga, atau stok tidak valid." });
    }

    const [produkDuplikat] = await pool.query(
      `SELECT id FROM produk_marketplace
        WHERE id_lapak = ? AND id_penjual = ?
          AND LOWER(TRIM(nama_produk)) = LOWER(?)
          AND dihapus_pada IS NULL
        LIMIT 1`,
      [lapakRows[0].id, req.student.id, namaProduk]
    );

    if (produkDuplikat.length > 0) {
      return res.status(409).json({ error: "Produk dengan nama yang sama sudah ada di lapak ini." });
    }

    const [result] = await pool.query(
      `INSERT INTO produk_marketplace
        (id_eksternal, id_penjual, id_lapak, kategori, nama_produk, deskripsi,
         harga, satuan_harga, stok, kategori_ui, gambar_url, status)
       VALUES (?, ?, ?, 'MAKANAN_PRODUK', ?, ?, ?, 'PER_ITEM', ?, ?, ?, ?)`,
      [
        uuid(),
        req.student.id,
        lapakRows[0].id,
        namaProduk,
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
        WHERE id_eksternal = ? AND id_pengguna = ? AND dihapus_pada IS NULL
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
        WHERE id_eksternal = ? AND id_penjual = ? AND dihapus_pada IS NULL`,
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
        WHERE id_eksternal = ? AND id_penjual = ?`,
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
        WHERE id_eksternal = ? AND dihapus_pada IS NULL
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
      "SELECT id, jumlah FROM item_keranjang WHERE id_pengguna = ? AND id_produk = ? LIMIT 1",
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
        "UPDATE item_keranjang SET jumlah = ? WHERE id = ?",
        [jumlahBaru, existing[0].id]
      );
    } else {
      await connection.query(
        `INSERT INTO item_keranjang (id_eksternal, id_pengguna, id_produk, jumlah)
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

    if (!Number.isInteger(jumlah) || jumlah < 0) {
      return res.status(400).json({ error: "Jumlah keranjang tidak valid." });
    }

    const [rows] = await pool.query(
      `SELECT k.id, pr.stok, pr.nama_produk
         FROM item_keranjang k
         JOIN produk_marketplace pr ON pr.id = k.id_produk
        WHERE k.id_eksternal = ? AND k.id_pengguna = ? AND pr.dihapus_pada IS NULL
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

    await pool.query("UPDATE item_keranjang SET jumlah = ? WHERE id = ?", [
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
      "DELETE FROM item_keranjang WHERE id_eksternal = ? AND id_pengguna = ?",
      [req.params.id, req.student.id]
    );
    return res.json(await ambilKeranjang(req.student.id));
  } catch (error) {
    return next(error);
  }
});

router.delete("/student/cart", requireStudent, async (req, res, next) => {
  try {
    await pool.query("DELETE FROM item_keranjang WHERE id_pengguna = ?", [req.student.id]);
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

    group = {
      ...group,
      items: group.items.filter((item) => Number(item.jumlah) > 0),
    };

    if (group.items.length === 0) {
      return res.status(400).json({
        error: "Jumlah produk pada lapak ini masih 0. Tambahkan jumlah terlebih dahulu.",
      });
    }

    const metode = ["qris", "koperasipay"].includes(body.metode)
      ? body.metode
      : "transfer";
    const statusAwal = metode === "koperasipay" ? "confirmed" : "pending_payment";
    const kodePesanan = "KP-" + uuid().slice(0, 8).toUpperCase();
    const externalId = uuid();
    const grupPembayaran = uuid();
    const ambil = dataPengambilan(body);

    await connection.beginTransaction();

    const produkIds = group.items.map((item) => item.produkId);
    const [produkRows] = await connection.query(
      `SELECT id, id_eksternal, id_penjual, nama_produk, harga, stok, status
         FROM produk_marketplace
        WHERE id_eksternal IN (?) AND dihapus_pada IS NULL
        FOR UPDATE`,
      [produkIds]
    );

    if (produkRows.length !== produkIds.length) {
      await connection.rollback();
      return res.status(400).json({ error: "Sebagian produk sudah tidak tersedia." });
    }

    const produkMap = new Map(produkRows.map((row) => [row.id_eksternal, row]));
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
        (kode_pesanan, id_eksternal, id_pembeli, id_penjual, total_bayar,
         komisi_koperasi, status, escrow_status, metode_pembayaran,
         bukti_transfer_url, status_pesanan, catatan_pembeli,
         dibayar_pada, referensi_pembayaran,
         metode_pengambilan, lokasi_ambil, jam_ambil, grup_pembayaran)
       VALUES (?, ?, ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', 'Ditahan', ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        ambil.pengambilan,
        ambil.lokasi,
        ambil.jam,
        grupPembayaran,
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
      "DELETE FROM item_keranjang WHERE id_pengguna = ? AND id_produk IN (?)",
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

      await kunciEscrow(connection, order.insertId);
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

/* Checkout semua lapak sekaligus (satu grup pembayaran). */
router.post("/student/orders/checkout-all", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const body = req.body || {};
    const keranjang = await ambilKeranjang(req.student.id);

    if (keranjang.items.length === 0) {
      return res.status(400).json({ error: "Keranjang masih kosong." });
    }

    const itemsAktif = keranjang.items.filter(
      (item) => Number(item.jumlah) > 0
    );

    if (itemsAktif.length === 0) {
      return res.status(400).json({
        error: "Semua jumlah produk di keranjang masih 0. Tambahkan jumlah terlebih dahulu.",
      });
    }

    const groupsAktif = keranjang.groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => Number(item.jumlah) > 0),
      }))
      .filter((group) => group.items.length > 0);

    const metode = ["qris", "koperasipay"].includes(body.metode)
      ? body.metode
      : "transfer";
    const statusAwal = metode === "koperasipay" ? "confirmed" : "pending_payment";
    const grup = uuid();
    const ambil = dataPengambilan(body);

    await connection.beginTransaction();

    const produkIds = itemsAktif.map((item) => item.produkId);
    const [produkRows] = await connection.query(
      `SELECT id, id_eksternal, id_penjual, nama_produk, harga, stok, status
         FROM produk_marketplace
        WHERE id_eksternal IN (?) AND dihapus_pada IS NULL
        FOR UPDATE`,
      [produkIds]
    );

    if (produkRows.length !== produkIds.length) {
      await connection.rollback();
      return res.status(400).json({ error: "Sebagian produk sudah tidak tersedia." });
    }

    const produkMap = new Map(produkRows.map((row) => [row.id_eksternal, row]));

    for (const item of itemsAktif) {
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

      if (Number(produk.id_penjual) === Number(req.student.id)) {
        await connection.rollback();
        return res.status(400).json({ error: "Anda tidak dapat membeli produk sendiri." });
      }
    }

    const created = [];
    let totalAll = 0;

    for (const group of groupsAktif) {
      let total = 0;
      let idPenjual = null;

      for (const item of group.items) {
        const produk = produkMap.get(item.produkId);
        total += angka(produk.harga) * item.jumlah;
        idPenjual = produk.id_penjual;
      }

      const kodePesanan = "KP-" + uuid().slice(0, 8).toUpperCase();
      const externalId = uuid();

      const [order] = await connection.query(
        `INSERT INTO pesanan_marketplace
          (kode_pesanan, id_eksternal, id_pembeli, id_penjual, total_bayar,
           komisi_koperasi, status, escrow_status, metode_pembayaran,
           bukti_transfer_url, status_pesanan, catatan_pembeli,
           dibayar_pada, referensi_pembayaran,
           metode_pengambilan, lokasi_ambil, jam_ambil, grup_pembayaran)
         VALUES (?, ?, ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', 'Ditahan', ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          ambil.pengambilan,
          ambil.lokasi,
          ambil.jam,
          grup,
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

      created.push({
        id: externalId,
        kode: kodePesanan,
        total,
        status: statusAwal,
        lapak: group.lapak,
        penjual: group.penjual,
        idPenjual,
      });

      totalAll += total;
    }

    await connection.query(
      "DELETE FROM item_keranjang WHERE id_pengguna = ?",
      [req.student.id]
    );

    let saldo = null;

    if (metode === "koperasipay") {
      const bayar = await debitDompet(
        connection,
        req.student.id,
        totalAll,
        null,
        `Checkout gabungan ${created.length} lapak (${grup}).`
      );

      if (!bayar.ok) {
        await connection.rollback();
        return res.status(400).json({ error: bayar.reason });
      }

      saldo = bayar.saldo;

      await connection.query(
        `UPDATE pesanan_marketplace
            SET status_pesanan = 'confirmed',
                status = 'DIPROSES',
                escrow_status = 'Ditahan',
                dana_penjual_dikreditkan = 0,
                dibayar_pada = COALESCE(dibayar_pada, NOW()),
                batas_rilis_otomatis = DATE_ADD(NOW(), INTERVAL ? DAY)
          WHERE grup_pembayaran = ?`,
        [BATAS_ESCROW_HARI, grup]
      );
    }

    await connection.commit();

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Checkout Semua Lapak",
      "pesanan_marketplace",
      1,
      `${req.student.nama_lengkap} checkout ${keranjang.items.length} item dari ${created.length} lapak.`
    ).catch(() => {});

    return res.status(201).json({
      grup,
      total: totalAll,
      metode,
      status: statusAwal,
      saldo,
      orders: created.map((item) => ({
        id: item.id,
        kode: item.kode,
        total: item.total,
        status: item.status,
        lapak: item.lapak,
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
      metode === "koperasipay"
        ? "confirmed"
        : bukti
        ? "waiting_verification"
        : "pending_payment";
    const referensiPembayaran =
      metode === "koperasipay" ? "KOPPAY-" + kodePesanan : null;
    const grupPembayaran = uuid();
    const ambil = dataPengambilan(body);

    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return res.status(400).json({ error: "Jumlah pesanan tidak valid." });
    }

    await connection.beginTransaction();

    const [produkRows] = await connection.query(
      `SELECT id, id_penjual, nama_produk, harga, stok, status
         FROM produk_marketplace
        WHERE id_eksternal = ? AND dihapus_pada IS NULL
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
        (kode_pesanan, id_eksternal, id_pembeli, id_penjual, total_bayar,
         komisi_koperasi, status, escrow_status, metode_pembayaran,
         bukti_transfer_url, status_pesanan, catatan_pembeli,
         dibayar_pada, referensi_pembayaran, grup_pembayaran,
         metode_pengambilan, lokasi_ambil, jam_ambil)
       VALUES (?, ?, ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', 'Ditahan', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        grupPembayaran,
        ambil.pengambilan,
        ambil.lokasi,
        ambil.jam,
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

      await kunciEscrow(connection, order.insertId);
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

/* QRIS internal: satu QR berisi tautan halaman pembayaran publik. */
router.get("/student/orders/:id/qris", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, id_eksternal, kode_pesanan, total_bayar, metode_pembayaran,
              status_pesanan
         FROM pesanan_marketplace
        WHERE id_eksternal = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    if (order.metode_pembayaran !== "qris") {
      return res.status(400).json({ error: "Pesanan ini bukan pembayaran QRIS." });
    }

    const publicBase = basisUrlPublik(req);
    const paymentUrl = `${publicBase}/bayar/${order.id_eksternal}`;

    const dataUrl = await QRCode.toDataURL(paymentUrl, {
      width: 640,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0d3f36", light: "#ffffff" },
    });

    return res.json({
      id: order.id_eksternal,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      status: order.status_pesanan,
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
      `SELECT id, id_eksternal, kode_pesanan, total_bayar, status_pesanan,
              metode_pembayaran, id_penjual, id_pembeli
         FROM pesanan_marketplace
        WHERE id_eksternal = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [req.params.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    if (Number(order.id_pembeli) !== Number(req.student.id)) {
      await connection.rollback();
      return res.status(404).json({ error: "Pesanan ini bukan milik akun Anda." });
    }

    if (order.metode_pembayaran !== "qris") {
      await connection.rollback();
      return res.status(400).json({ error: "Pesanan ini bukan pembayaran QRIS." });
    }

    if (order.status_pesanan !== "pending_payment") {
      await connection.rollback();
      return res.status(400).json({ error: "Pesanan sudah dibayar atau tidak dapat dibayar." });
    }

    if (Number(order.id_penjual) === Number(req.student.id)) {
      await connection.rollback();
      return res.status(400).json({ error: "Penjual tidak dapat membayar pesanannya sendiri." });
    }

    /* QRIS tidak memotong saldo KoperasiPay: dana dianggap masuk dari luar. */
    const referensi = "QRIS-" + order.kode_pesanan;

    await connection.query(
      `UPDATE pesanan_marketplace
          SET metode_pembayaran = 'qris',
              referensi_pembayaran = ?
        WHERE id = ?`,
      [referensi, order.id]
    );

    /* Dana ditahan dulu; penjual menerima setelah pembeli menandai selesai. */
    await kunciEscrow(connection, order.id);

    await catatMutasiQris(
      connection,
      req.student.id,
      order.total_bayar,
      order.id,
      `Pembayaran QRIS pesanan ${order.kode_pesanan}.`
    );

    await connection.commit();

    return res.json({
      ok: true,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      referensi,
      saldo: null,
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
      `SELECT ps.id, ps.id_eksternal, ps.kode_pesanan, ps.total_bayar,
              ps.metode_pembayaran, ps.bukti_transfer_url,
              COALESCE(ps.catatan_pembeli, '') AS catatan,
              COALESCE(ps.status_pesanan, 'pending_payment') AS status,
              ps.dibuat_pada, ps.dibayar_pada, ps.referensi_pembayaran,
              ps.dana_penjual_dikreditkan, ps.batas_rilis_otomatis,
              ps.metode_pengambilan, ps.lokasi_ambil, ps.jam_ambil,
              penjual.nama_lengkap AS penjual,
              COALESCE(l.nama_lapak, '') AS lapak
         FROM pesanan_marketplace ps
         JOIN pengguna penjual ON penjual.id = ps.id_penjual
         LEFT JOIN lapak l ON l.id = (
           SELECT pr.id_lapak
             FROM detail_pesanan_marketplace d
             JOIN produk_marketplace pr ON pr.id = d.id_produk
            WHERE d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
            LIMIT 1
         )
        WHERE ps.id_eksternal = ? AND ps.dihapus_pada IS NULL
          AND (
            ps.id_pembeli = ?
            OR (ps.metode_pembayaran = 'qris' AND ps.status_pesanan = 'pending_payment')
          )
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    const [items] = await pool.query(
      `SELECT d.id, d.nama_produk_saat_beli, d.harga_satuan_saat_beli,
              d.jumlah, d.subtotal, pr.id_eksternal AS id_produk,
              COALESCE(pr.gambar_url, '') AS gambar_url
         FROM detail_pesanan_marketplace d
         LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
        WHERE d.id_pesanan = ? AND d.dihapus_pada IS NULL
        ORDER BY d.id`,
      [order.id]
    );

    return res.json({
      id: order.id_eksternal,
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
      danaDitahan:
        order.status === "confirmed" && !Number(order.dana_penjual_dikreditkan),
      bisaDiselesaikan:
        order.status === "confirmed" && !Number(order.dana_penjual_dikreditkan),
      batasRefund: order.batas_rilis_otomatis
        ? formatWaktuIndo(order.batas_rilis_otomatis)
        : "",
      pengambilan: order.metode_pengambilan || "Ambil di lapak",
      lokasiAmbil: order.lokasi_ambil || "",
      jamAmbil: order.jam_ambil || "",
      penjual: order.penjual,
      lapak: order.lapak,
      bisaDibatalkan:
        ["pending_payment", "waiting_verification"].includes(order.status) ||
        (order.status === "confirmed" &&
          !Number(order.dana_penjual_dikreditkan)),
      items: items.map((item) => ({
        id: item.id,
        produkId: item.id_produk,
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
      `SELECT id, kode_pesanan, status_pesanan, metode_pembayaran, total_bayar,
              dibayar_pada, dana_penjual_dikreditkan, id_penjual, id_pembeli
         FROM pesanan_marketplace
        WHERE id_eksternal = ? AND id_pembeli = ? AND dihapus_pada IS NULL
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

    /* Pesanan yang sudah diproses: dana masih ditahan -> kembalikan ke pembeli. */
    if (status === "confirmed") {
      if (Number(order.dana_penjual_dikreditkan)) {
        await connection.rollback();
        return res.status(400).json({
          error: "Dana pesanan sudah diteruskan ke penjual dan tidak dapat dibatalkan.",
        });
      }

      await kembalikanEscrow(
        connection,
        order,
        `Pembatalan pesanan ${order.kode_pesanan} oleh pembeli.`
      );

      const [itemsKembali] = await connection.query(
        `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
          WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
        [order.id]
      );
      await kembalikanItemKeKeranjang(connection, req.student.id, itemsKembali);

      await connection.commit();

      await tulisLog(
        req.student.id,
        "Mahasiswa",
        "Batalkan Pesanan",
        "pesanan_marketplace",
        order.id,
        `Pesanan ${order.kode_pesanan} dibatalkan, dana dikembalikan ke pembeli.`
      ).catch(() => {});

      return res.json({ ok: true, status: "refunded", refund: angka(order.total_bayar) });
    }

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

    await kembalikanItemKeKeranjang(connection, req.student.id, items);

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
              escrow_status = 'Dikembalikan', batas_rilis_otomatis = NULL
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

/* ================= HAPUS RIWAYAT PESANAN (SISI PEMBELI) ================= */

/* Riwayat pembatalan adalah log permanen; hanya pesanan selesai yang bisa diarsipkan. */
const STATUS_PESANAN_SELESAI = ["completed"];

router.delete("/student/orders/grup/:grup", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, status_pesanan
         FROM pesanan_marketplace
        WHERE grup_pembayaran = ? AND id_pembeli = ? AND dihapus_pada IS NULL`,
      [req.params.grup, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Riwayat pesanan grup tidak ditemukan." });
    }

    if (
      rows.some(
        (row) =>
          !["completed", "rejected", "refunded", "cancelled"].includes(
            row.status_pesanan
          )
      )
    ) {
      return res.status(400).json({
        error: "Masih ada pesanan aktif. Selesaikan atau batalkan semua dulu sebelum menghapus ringkasan.",
      });
    }

    const ids = rows.map((row) => row.id);
    await pool.query(
      "UPDATE pesanan_marketplace SET dihapus_pada = NOW() WHERE id IN (?) AND id_pembeli = ?",
      [ids, req.student.id]
    );

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Hapus Riwayat Pesanan",
      "pesanan_marketplace",
      ids[0],
      `Menghapus riwayat checkout bersama (${ids.length} pesanan).`
    ).catch(() => {});

    return res.json({ ok: true, dihapus: ids.length });
  } catch (error) {
    return next(error);
  }
});

/* Sembunyikan seluruh log pembatalan dari tab Dibatalkan tanpa mengubah tab Semua. */
router.delete("/student/orders/riwayat/dibatalkan", requireStudent, async (req, res, next) => {
  try {
    const [result] = await pool.query(
      `UPDATE pesanan_marketplace
          SET log_dibatalkan_dihapus = 1
        WHERE id_pembeli = ?
          AND log_dibatalkan_dihapus = 0
          AND (status_pesanan IN ('rejected', 'refunded', 'cancelled')
               OR dihapus_pada IS NOT NULL)`,
      [req.student.id]
    );

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Bersihkan Riwayat Pembatalan",
      "pesanan_marketplace",
      req.student.id,
      `Membersihkan ${result.affectedRows} log pembatalan dari tab Dibatalkan.`
    ).catch(() => {});

    return res.json({ ok: true, dihapus: result.affectedRows });
  } catch (error) {
    return next(error);
  }
});

router.delete("/student/orders/:id", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, kode_pesanan, status_pesanan
         FROM pesanan_marketplace
        WHERE id_eksternal = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Riwayat pesanan tidak ditemukan." });
    }

    const order = rows[0];

    if (["rejected", "refunded", "cancelled"].includes(order.status_pesanan)) {
      return res.status(400).json({
        error: "Riwayat pembatalan tidak dapat dihapus.",
      });
    }

    if (!STATUS_PESANAN_SELESAI.includes(order.status_pesanan)) {
      return res.status(400).json({
        error: "Pesanan masih aktif. Selesaikan dulu sebelum menghapus riwayat.",
      });
    }

    await pool.query(
      "UPDATE pesanan_marketplace SET dihapus_pada = NOW() WHERE id = ? AND id_pembeli = ?",
      [order.id, req.student.id]
    );

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Hapus Riwayat Pesanan",
      "pesanan_marketplace",
      order.id,
      `Menghapus riwayat pesanan ${order.kode_pesanan}.`
    ).catch(() => {});

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* Pembeli menandai pesanan selesai -> dana escrow diteruskan ke penjual. */
router.post("/student/orders/:id/selesai", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode_pesanan, status_pesanan, total_bayar,
              dana_penjual_dikreditkan, id_penjual, id_pembeli
         FROM pesanan_marketplace
        WHERE id_eksternal = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const order = rows[0];

    if (order.status_pesanan !== "confirmed") {
      await connection.rollback();
      return res.status(400).json({
        error: "Pesanan belum dikonfirmasi atau sudah diselesaikan.",
      });
    }

    await lepasEscrow(
      connection,
      order,
      `Pencairan pesanan ${order.kode_pesanan} setelah pembeli menandai selesai.`
    );

    await connection.commit();

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Pesanan Selesai",
      "pesanan_marketplace",
      order.id,
      `Pembeli menandai pesanan ${order.kode_pesanan} selesai.`
    ).catch(() => {});

    return res.json({ ok: true, status: "completed" });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* ================= PAJAK BULANAN MAHASISWA ================= */

router.get("/student/pajak", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, periode, nominal, status, jatuh_tempo, dibayar_pada, referensi
         FROM pajak_bulanan
        WHERE id_pengguna = ?
        ORDER BY periode DESC
        LIMIT 24`,
      [req.student.id]
    );

    return res.json({
      tagihan: rows.map((row) => ({
        id: row.id,
        periode: row.periode,
        nominal: angka(row.nominal),
        status: row.status,
        jatuhTempo: String(row.jatuh_tempo).slice(0, 10),
        dibayarPada: row.dibayar_pada ? formatWaktuIndo(row.dibayar_pada) : "",
        referensi: row.referensi || "",
      })),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/student/pajak/:id/qris", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, periode, nominal, status, referensi
         FROM pajak_bulanan
        WHERE id = ? AND id_pengguna = ?
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Tagihan pajak tidak ditemukan." });
    }

    const tagihan = rows[0];

    if (tagihan.status === "paid") {
      return res.status(400).json({ error: "Tagihan pajak sudah dibayar." });
    }

    let token = tagihan.referensi || "";

    if (!token.startsWith("PAJAK-")) {
      token = "PAJAK-" + uuid();

      await pool.query(
        "UPDATE pajak_bulanan SET referensi = ? WHERE id = ?",
        [token, tagihan.id]
      );
    }

    const publicBase = basisUrlPublik(req);
    const paymentUrl = `${publicBase}/bayar-pajak/${token}`;

    const dataUrl = await QRCode.toDataURL(paymentUrl, {
      width: 560,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0d3f36", light: "#ffffff" },
    });

    return res.json({
      id: tagihan.id,
      periode: tagihan.periode,
      total: angka(tagihan.nominal),
      paymentUrl,
      qrDataUrl: dataUrl,
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/student/pajak/:id/bayar", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, periode, nominal, status
         FROM pajak_bulanan
        WHERE id = ? AND id_pengguna = ?
        LIMIT 1
        FOR UPDATE`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Tagihan pajak tidak ditemukan." });
    }

    const tagihan = rows[0];

    if (tagihan.status === "paid") {
      await connection.rollback();
      return res.status(400).json({ error: "Tagihan pajak sudah dibayar." });
    }

    const bayar = await debitDompet(
      connection,
      req.student.id,
      tagihan.nominal,
      null,
      `Pajak bulanan ${tagihan.periode}.`
    );

    if (!bayar.ok) {
      await connection.rollback();
      return res.status(400).json({ error: bayar.reason });
    }

    await connection.query(
      `UPDATE pajak_bulanan
          SET status = 'paid', dibayar_pada = NOW(), referensi = ?
        WHERE id = ?`,
      [`PAJAK-SALDO-${tagihan.periode}`, tagihan.id]
    );

    await catatKas(connection, "pendapatan_admin", angka(tagihan.nominal));

    await connection.commit();

    return res.json({
      ok: true,
      saldo: bayar.saldo,
      total: angka(tagihan.nominal),
      referensi: `PAJAK-SALDO-${tagihan.periode}`,
    });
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
        WHERE id_eksternal = ? AND id_pembeli = ? AND dihapus_pada IS NULL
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
              referensi_pembayaran = ?
        WHERE id = ?`,
      [
        bukti,
        req.body?.metode === "qris" ? "qris" : "transfer",
        "TRF-" + rows[0].id,
        rows[0].id,
      ]
    );

    /* Tanpa verifikasi admin: bukti transfer dianggap pembayaran diterima,
       dana ditahan di escrow sampai pembeli menandai pesanan selesai. */
    await kunciEscrow(pool, rows[0].id);

    return res.json({ id: req.params.id, status: "confirmed" });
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
      "SELECT id, kuota, status FROM acara_kampus WHERE id = ? LIMIT 1",
      [eventId]
    );

    if (eventRows.length === 0 || eventRows[0].status !== "active") {
      return res.status(400).json({ error: "Event tidak ditemukan atau sudah ditutup." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM tenant_event
        WHERE id_acara = ? AND id_pengguna = ? AND status IN ('pending', 'approved')
        LIMIT 1`,
      [eventId, req.student.id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Anda sudah mendaftar sebagai tenant pada event ini." });
    }

    const quota = Number(eventRows[0].kuota || 0);

    if (quota > 0) {
      const [[approved]] = await pool.query(
        "SELECT COUNT(*) AS total FROM tenant_event WHERE id_acara = ? AND status = 'approved'",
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
      `INSERT INTO tenant_event
        (id_acara, id_pengguna, nama_booth, kategori, ringkasan_produk, catatan, status)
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
      "tenant_event",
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
  const connection = await pool.getConnection();

  try {
    const body = req.body || {};
    const principal = Math.round(angka(body.principal));
    const purpose = teks(body.purpose);
    const account = teks(body.account);

    if (principal < MIN_PINJAMAN_MIKRO || principal > MAKS_PINJAMAN_MIKRO) {
      return res.status(400).json({
        error: `Nominal dana darurat harus antara Rp${MIN_PINJAMAN_MIKRO.toLocaleString("id-ID")} dan Rp${MAKS_PINJAMAN_MIKRO.toLocaleString("id-ID")}.`,
      });
    }

    if (!purpose || !account) {
      return res.status(400).json({ error: "Alasan dan rekening pencairan wajib diisi." });
    }

    const q = hitungBiaya(principal);

    await connection.beginTransaction();

    // Kunci baris pengguna agar dua permintaan bersamaan diproses berurutan.
    await connection.query(
      "SELECT id FROM pengguna WHERE id = ? FOR UPDATE",
      [req.student.id]
    );

    const [aktif] = await connection.query(
      `SELECT id, kode, pokok_pinjaman, biaya_admin,
              jumlah_dicairkan, total_pengembalian, tujuan, rekening_pencairan,
              tanggal_jatuh_tempo, status
         FROM pinjaman_darurat
        WHERE id_pengguna = ? AND status IN ('pending', 'approved', 'disbursed')
        ORDER BY id DESC
        LIMIT 1
        FOR UPDATE`,
      [req.student.id]
    );

    if (aktif.length > 0) {
      const lama = aktif[0];
      const samaPersis =
        lama.status === "pending" &&
        Math.round(angka(lama.pokok_pinjaman)) === principal &&
        teks(lama.tujuan).toLowerCase() === purpose.toLowerCase();

      await connection.commit();

      if (samaPersis) {
        return res.status(200).json({
          id: lama.id,
          kode: lama.kode,
          ...q,
          status: lama.status,
          duplicate: true,
          message: "Pengajuan ini sudah tercatat sebelumnya.",
        });
      }

      return res.status(409).json({
        error: lama.status === "pending"
          ? "Masih ada pengajuan pinjaman yang menunggu persetujuan pengurus."
          : "Masih ada pinjaman aktif yang belum lunas. Selesaikan pinjaman tersebut terlebih dahulu.",
        existingKode: lama.kode,
      });
    }

    const kodeBaru = "DD-" + uuid().slice(0, 8).toUpperCase();
    const [result] = await connection.query(
      `INSERT INTO pinjaman_darurat
        (kode, id_pengguna, pokok_pinjaman, biaya_admin, jumlah_dicairkan,
         total_pengembalian, tujuan, rekening_pencairan, tanggal_jatuh_tempo, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        kodeBaru,
        req.student.id,
        q.principal,
        q.adminFee,
        q.disbursed,
        q.repayment,
        purpose,
        account,
        tanggalPlusHari(14),
      ]
    );

    await connection.commit();

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Ajukan Dana Darurat",
      "pinjaman_darurat",
      result.insertId,
      `${req.student.nama_lengkap} mengajukan Rp${q.principal.toLocaleString("id-ID")}.`
    ).catch(() => {});

    return res.status(201).json({ id: result.insertId, kode: kodeBaru, ...q, status: "pending" });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* ================= PAJAK BULANAN: HALAMAN PUBLIK ================= */

router.get("/public/pajak/:token", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT pb.id, pb.periode, pb.nominal, pb.status, pb.referensi,
              p.nama_lengkap
         FROM pajak_bulanan pb
         JOIN pengguna p ON p.id = pb.id_pengguna
        WHERE pb.referensi = ?
        LIMIT 1`,
      [req.params.token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Tagihan pajak tidak ditemukan." });
    }

    const tagihan = rows[0];

    return res.json({
      kode: tagihan.referensi,
      periode: tagihan.periode,
      total: angka(tagihan.nominal),
      status: tagihan.status,
      nama: tagihan.nama_lengkap,
      bisaDibayar: tagihan.status === "unpaid",
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/public/pajak/:token/confirm", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, id_pengguna, periode, nominal, status, referensi
         FROM pajak_bulanan
        WHERE referensi = ?
        LIMIT 1
        FOR UPDATE`,
      [req.params.token]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Tagihan pajak tidak ditemukan." });
    }

    const tagihan = rows[0];

    if (tagihan.status === "paid") {
      await connection.rollback();
      return res.json({
        ok: true,
        alreadyPaid: true,
        kode: tagihan.referensi,
        total: angka(tagihan.nominal),
      });
    }

    const referensi = tagihan.referensi;

    await connection.query(
      `UPDATE pajak_bulanan
          SET status = 'paid', dibayar_pada = NOW()
        WHERE id = ?`,
      [tagihan.id]
    );

    await catatMutasiIuran(
      connection,
      tagihan.id_pengguna,
      tagihan.nominal,
      tagihan.id,
      `Pembayaran iuran bulanan periode ${tagihan.periode}.`
    );

    await catatKas(connection, "pendapatan_admin", angka(tagihan.nominal));

    await connection.commit();

    return res.json({
      ok: true,
      kode: referensi,
      total: angka(tagihan.nominal),
      referensi,
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* QRIS gabungan untuk checkout semua lapak. */
router.get("/student/orders/grup/:grup/qris", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT ps.id_eksternal, ps.kode_pesanan, ps.total_bayar,
              COALESCE(p.nama_lengkap, '') AS penjual,
              COALESCE((
                SELECT GROUP_CONCAT(
                  CONCAT(d.jumlah, 'x ', COALESCE(d.nama_produk_saat_beli, 'Produk'))
                  ORDER BY d.id SEPARATOR ', '
                )
                FROM detail_pesanan_marketplace d
                WHERE d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
              ), 'Produk') AS produk
         FROM pesanan_marketplace ps
         LEFT JOIN pengguna p ON p.id = ps.id_penjual
        WHERE ps.grup_pembayaran = ? AND ps.id_pembeli = ?
          AND ps.status_pesanan = 'pending_payment' AND ps.dihapus_pada IS NULL
        ORDER BY ps.id`,
      [req.params.grup, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan grup tidak ditemukan." });
    }

    const total = rows.reduce((jumlah, row) => jumlah + angka(row.total_bayar), 0);
    const publicBase = basisUrlPublik(req);
    const paymentUrl = `${publicBase}/bayar-grup/${req.params.grup}`;

    const qrDataUrl = await QRCode.toDataURL(paymentUrl, {
      width: 640,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0d3f36", light: "#ffffff" },
    });

    return res.json({
      grup: req.params.grup,
      kode: `${rows.length} pesanan`,
      jumlah: rows.length,
      total,
      paymentUrl,
      qrDataUrl,
      items: rows.map((row) => ({
        id: row.id_eksternal,
        kode: row.kode_pesanan,
        produk: row.produk,
        penjual: row.penjual,
        total: angka(row.total_bayar),
      })),
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/student/orders/grup/:grup/qris/pay", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode_pesanan, total_bayar, id_penjual, id_pembeli, status_pesanan
         FROM pesanan_marketplace
        WHERE grup_pembayaran = ? AND id_pembeli = ?
          AND status_pesanan = 'pending_payment'
          AND dihapus_pada IS NULL
        FOR UPDATE`,
      [req.params.grup, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Tidak ada pesanan grup yang menunggu pembayaran." });
    }

    const total = rows.reduce((jumlah, row) => jumlah + angka(row.total_bayar), 0);

    /* QRIS gabungan tidak memotong saldo KoperasiPay. */

    for (const order of rows) {
      await connection.query(
        `UPDATE pesanan_marketplace
            SET metode_pembayaran = 'qris',
                referensi_pembayaran = ?
          WHERE id = ?`,
        [`QRIS-${order.kode_pesanan}`, order.id]
      );
      await kunciEscrow(connection, order.id);

      await catatMutasiQris(
        connection,
        order.id_pembeli,
        order.total_bayar,
        order.id,
        `Pembayaran QRIS pesanan ${order.kode_pesanan}.`
      );
    }

    await connection.commit();

    return res.json({ ok: true, total, saldo: null, status: "confirmed" });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.post("/student/orders/grup/:grup/selesai", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode_pesanan, total_bayar, dana_penjual_dikreditkan, id_penjual
         FROM pesanan_marketplace
        WHERE grup_pembayaran = ? AND id_pembeli = ? AND status_pesanan = 'confirmed'
          AND dihapus_pada IS NULL
        FOR UPDATE`,
      [req.params.grup, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(400).json({ error: "Tidak ada pesanan yang dapat diselesaikan." });
    }

    for (const order of rows) {
      await lepasEscrow(
        connection,
        order,
        `Pencairan pesanan ${order.kode_pesanan} (checkout bersama).`
      );
    }

    await connection.commit();
    return res.json({ ok: true, jumlah: rows.length });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.post("/student/orders/grup/:grup/batal", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode_pesanan, total_bayar, status_pesanan,
              dana_penjual_dikreditkan, id_pembeli, id_penjual
         FROM pesanan_marketplace
        WHERE grup_pembayaran = ? AND id_pembeli = ? AND dihapus_pada IS NULL
        FOR UPDATE`,
      [req.params.grup, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Pesanan grup tidak ditemukan." });
    }

    if (rows.some((order) => Number(order.dana_penjual_dikreditkan))) {
      await connection.rollback();
      return res.status(400).json({
        error: "Sebagian dana sudah diteruskan ke penjual dan tidak dapat dibatalkan.",
      });
    }

    for (const order of rows) {
      if (order.status_pesanan === "confirmed") {
        await kembalikanEscrow(
          connection,
          order,
          `Pembatalan checkout bersama ${order.kode_pesanan}.`
        );

        const [items] = await connection.query(
          `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
            WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
          [order.id]
        );
        await kembalikanItemKeKeranjang(connection, req.student.id, items);
      } else if (order.status_pesanan !== "refunded" && order.status_pesanan !== "rejected") {
        const [items] = await connection.query(
          `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
            WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
          [order.id]
        );

        for (const item of items) {
          if (item.id_produk) {
            await connection.query(
              "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
              [Number(item.jumlah || 0), item.id_produk]
            );
          }
        }

        await kembalikanItemKeKeranjang(connection, req.student.id, items);

        await connection.query(
          `UPDATE pesanan_marketplace
              SET status_pesanan = 'rejected', status = 'DIBATALKAN',
                  escrow_status = 'Dikembalikan', batas_rilis_otomatis = NULL
            WHERE id = ?`,
          [order.id]
        );
      }
    }

    await connection.commit();
    return res.json({ ok: true, jumlah: rows.length });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.post("/student/orders/batal-semua", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode_pesanan, total_bayar, status_pesanan,
              dana_penjual_dikreditkan, id_pembeli
         FROM pesanan_marketplace
        WHERE id_pembeli = ? AND dihapus_pada IS NULL
          AND status_pesanan IN ('pending_payment', 'waiting_verification', 'confirmed')
        FOR UPDATE`,
      [req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Tidak ada pesanan yang dapat dibatalkan." });
    }

    if (rows.some((order) => Number(order.dana_penjual_dikreditkan))) {
      await connection.rollback();
      return res.status(400).json({
        error: "Sebagian dana sudah diteruskan ke penjual dan tidak dapat dibatalkan.",
      });
    }

    for (const order of rows) {
      if (order.status_pesanan === "confirmed") {
        await kembalikanEscrow(
          connection,
          order,
          `Pembatalan semua pesanan ${order.kode_pesanan}.`
        );

        const [items] = await connection.query(
          `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
            WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
          [order.id]
        );
        await kembalikanItemKeKeranjang(connection, req.student.id, items);
      } else {
        const [items] = await connection.query(
          `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
            WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
          [order.id]
        );

        for (const item of items) {
          if (item.id_produk) {
            await connection.query(
              "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
              [Number(item.jumlah || 0), item.id_produk]
            );
          }
        }

        await kembalikanItemKeKeranjang(connection, req.student.id, items);

        await connection.query(
          `UPDATE pesanan_marketplace
              SET status_pesanan = 'rejected', status = 'DIBATALKAN',
                  escrow_status = 'Dikembalikan', batas_rilis_otomatis = NULL
            WHERE id = ?`,
          [order.id]
        );
      }
    }

    await connection.commit();

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Batalkan Semua Pesanan",
      "pesanan_marketplace",
      null,
      `${rows.length} pesanan dibatalkan oleh pembeli.`
    ).catch(() => {});

    return res.json({ ok: true, jumlah: rows.length });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* ================= PENGEMBALIAN DANA DARURAT ================= */

router.put("/student/emergency-loans/:id/cancel", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, kode, status FROM pinjaman_darurat
        WHERE id = ? AND id_pengguna = ?
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pengajuan dana darurat tidak ditemukan." });
    }

    if (rows[0].status !== "pending") {
      return res.status(400).json({
        error: "Hanya pengajuan yang masih menunggu persetujuan yang dapat dibatalkan.",
      });
    }

    await pool.query(
      `UPDATE pinjaman_darurat
          SET status = 'rejected', catatan_admin = 'Dibatalkan oleh anggota.'
        WHERE id = ?`,
      [rows[0].id]
    );

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Batalkan Pengajuan Dana Darurat",
      "pinjaman_darurat",
      rows[0].id,
      `Pengajuan dana darurat ${rows[0].kode} dibatalkan oleh anggota.`
    ).catch(() => {});

    return res.json({
      ok: true,
      id: rows[0].id,
      status: "rejected",
      statusLabel: "Dibatalkan",
      message: "Pengajuan dana darurat dibatalkan.",
    });
  } catch (error) {
    return next(error);
  }
});

router.delete("/student/emergency-loans/:id", requireStudent, async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, kode, status FROM pinjaman_darurat
        WHERE id = ? AND id_pengguna = ?
        LIMIT 1`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Riwayat pengajuan dana darurat tidak ditemukan." });
    }

    if (!["repaid", "rejected"].includes(rows[0].status)) {
      return res.status(400).json({
        error:
          "Hanya riwayat pinjaman yang sudah lunas atau ditolak yang dapat dihapus.",
      });
    }

    await pool.query(
      "DELETE FROM pinjaman_darurat WHERE id = ? AND id_pengguna = ?",
      [rows[0].id, req.student.id]
    );

    const [[aktif]] = await pool.query(
      `SELECT COUNT(*) AS jumlah FROM pinjaman_darurat
        WHERE id_pengguna = ? AND status IN ('approved', 'disbursed')`,
      [req.student.id]
    );

    if (!Number(aktif?.jumlah)) {
      await pool.query(
        "DELETE FROM pajak_bulanan WHERE id_pengguna = ? AND status = 'unpaid'",
        [req.student.id]
      );
    }

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Hapus Riwayat Dana Darurat",
      "pinjaman_darurat",
      rows[0].id,
      `Menghapus riwayat pengajuan dana darurat ${rows[0].kode}.`
    ).catch(() => {});

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

router.post("/student/emergency-loans/:id/bayar", requireStudent, async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode, id_pengguna, status, total_pengembalian
         FROM pinjaman_darurat
        WHERE id = ? AND id_pengguna = ?
        LIMIT 1
        FOR UPDATE`,
      [req.params.id, req.student.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Pengajuan dana darurat tidak ditemukan." });
    }

    const pinjaman = rows[0];

    if (pinjaman.status === "approved") {
      await connection.rollback();
      return res.status(400).json({
        error: "Pinjaman belum dicairkan oleh pengurus. Pembayaran dapat dilakukan setelah dana dicairkan.",
      });
    }

    if (pinjaman.status !== "disbursed") {
      await connection.rollback();
      return res.status(400).json({
        error: "Dana darurat ini tidak dalam masa pengembalian.",
      });
    }

    const requestId = teks(req.body?.requestId).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
    const penandaReq = requestId ? `[REQ:${requestId}]` : "";

    if (penandaReq) {
      const [duplikat] = await connection.query(
        `SELECT nominal FROM mutasi_dompet
          WHERE id_referensi = ? AND arah_dana = 'KELUAR' AND keterangan LIKE ?
          LIMIT 1`,
        [pinjaman.id, `%${penandaReq}%`]
      );

      if (duplikat.length > 0) {
        const [[sudah]] = await connection.query(
          `SELECT COALESCE(SUM(nominal), 0) AS total FROM mutasi_dompet
            WHERE id_referensi = ? AND arah_dana = 'KELUAR'
              AND (keterangan IS NULL OR keterangan NOT LIKE 'Denda keterlambatan%')`,
          [pinjaman.id]
        );
        const totalLama = angka(pinjaman.total_pengembalian);
        const terbayarLama = angka(sudah?.total);
        await connection.commit();
        return res.json({
          ok: true,
          saldo: null,
          dibayar: angka(duplikat[0].nominal),
          total: totalLama,
          sisa: Math.max(0, totalLama - terbayarLama),
          status: pinjaman.status,
          lunas: pinjaman.status === "repaid",
          duplicate: true,
          message: "Pembayaran ini sudah diproses sebelumnya.",
        });
      }
    }

    const totalTagihan = angka(pinjaman.total_pengembalian);
    const [[sudahBayar]] = await connection.query(
      `SELECT COALESCE(SUM(nominal), 0) AS total FROM mutasi_dompet
        WHERE id_referensi = ? AND arah_dana = 'KELUAR'
          AND (keterangan IS NULL OR keterangan NOT LIKE 'Denda keterlambatan%')`,
      [pinjaman.id]
    );
    const terbayar = angka(sudahBayar?.total);
    const sisaTagihan = Math.max(0, totalTagihan - terbayar);

    if (sisaTagihan <= 0) {
      await connection.rollback();
      return res.status(400).json({ error: "Pinjaman ini sudah lunas." });
    }

    const inputNominal = req.body?.nominal;
    let nominalBayar = sisaTagihan;

    if (inputNominal !== undefined && inputNominal !== null && String(inputNominal).trim() !== "") {
      nominalBayar = Math.round(Number(inputNominal));

      if (!Number.isFinite(nominalBayar) || nominalBayar <= 0) {
        await connection.rollback();
        return res.status(400).json({ error: "Nominal pembayaran tidak valid." });
      }
    }

    const [[dompet]] = await connection.query(
      "SELECT saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1",
      [req.student.id]
    );
    const saldoSekarang = angka(dompet?.saldo_aktif || 0);

    if (nominalBayar > saldoSekarang) {
      await connection.rollback();
      return res.status(400).json({
        error: "Pembayaran gagal: saldo KoperasiPay tidak cukup.",
      });
    }

    if (nominalBayar > sisaTagihan) {
      await connection.rollback();
      return res.status(400).json({
        error: `Pembayaran gagal: nominal melebihi sisa tagihan (${sisaTagihan}).`,
      });
    }

    const lunas = nominalBayar >= sisaTagihan;
    const keterangan = lunas
      ? `Pelunasan pinjaman ${pinjaman.kode}.`
      : `Cicilan pembayaran pinjaman ${pinjaman.kode}.`;

    const bayar = await debitDompet(
      connection,
      req.student.id,
      nominalBayar,
      pinjaman.id,
      penandaReq ? `${keterangan} ${penandaReq}` : keterangan
    );

    if (!bayar.ok) {
      await connection.rollback();
      return res.status(400).json({ error: bayar.reason });
    }

    if (lunas) {
      await connection.query(
        "UPDATE pinjaman_darurat SET status = 'repaid' WHERE id = ?",
        [pinjaman.id]
      );
    }

    await catatKas(
      connection,
      "total_pinjaman_aktif",
      -nominalBayar
    );

    if (lunas) {
      const [[aktif]] = await connection.query(
        `SELECT COUNT(*) AS jumlah FROM pinjaman_darurat
          WHERE id_pengguna = ? AND status = 'disbursed'`,
        [req.student.id]
      );

      if (!Number(aktif?.jumlah)) {
        await connection.query(
          "DELETE FROM pajak_bulanan WHERE id_pengguna = ? AND status = 'unpaid'",
          [req.student.id]
        );
      }
    }

    await connection.commit();

    const sisaBaru = Math.max(0, sisaTagihan - nominalBayar);

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Bayar Pinjaman",
      "pinjaman_darurat",
      pinjaman.id,
      `Pembayaran pinjaman ${pinjaman.kode} sebesar Rp${nominalBayar.toLocaleString("id-ID")}. Sisa Rp${sisaBaru.toLocaleString("id-ID")}.`
    ).catch(() => {});

    return res.json({
      ok: true,
      saldo: bayar.saldo,
      dibayar: nominalBayar,
      total: totalTagihan,
      sisa: sisaBaru,
      status: lunas ? "repaid" : pinjaman.status,
      lunas,
      message: lunas
        ? `Pinjaman ${pinjaman.kode} lunas.`
        : `Cicilan Rp${nominalBayar.toLocaleString("id-ID")} diterima. Sisa tagihan Rp${sisaBaru.toLocaleString("id-ID")}.`,
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* QRIS gabungan: halaman publik untuk checkout semua lapak. */
router.get("/public/qris-grup/:grup", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT ps.kode_pesanan, ps.total_bayar, ps.status_pesanan,
              ps.id_penjual, p.nama_lengkap AS penjual,
              ps.metode_pengambilan, ps.lokasi_ambil, ps.jam_ambil
         FROM pesanan_marketplace ps
         JOIN pengguna p ON p.id = ps.id_penjual
        WHERE ps.grup_pembayaran = ? AND ps.dihapus_pada IS NULL
          AND ps.status_pesanan NOT IN ('rejected', 'cancelled')
        ORDER BY ps.id`,
      [req.params.grup]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan grup tidak ditemukan." });
    }

    const total = rows.reduce((jumlah, row) => jumlah + angka(row.total_bayar), 0);

    return res.json({
      kode: `${rows.length} pesanan`,
      total,
      status: rows.every((row) => row.status_pesanan === "confirmed")
        ? "confirmed"
        : "pending_payment",
      bisaDibayar: rows.some((row) => row.status_pesanan === "pending_payment"),
      pengambilan: rows[0].metode_pengambilan || "Ambil di lapak",
      lokasiAmbil: rows[0].lokasi_ambil || LOKASI_AMBIL_DEFAULT,
      jamAmbil: rows[0].jam_ambil || "",
      pesanan: rows.map((row) => ({
        kode: row.kode_pesanan,
        total: angka(row.total_bayar),
        penjual: row.penjual,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

/* ================= MULAI DARI SINI BUTUH LOGIN ADMIN ================= */

router.post("/public/qris-grup/:grup/confirm", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, kode_pesanan, total_bayar, status_pesanan, metode_pembayaran,
              id_pembeli, dana_penjual_dikreditkan, referensi_pembayaran
         FROM pesanan_marketplace
        WHERE grup_pembayaran = ? AND dihapus_pada IS NULL
          AND status_pesanan NOT IN ('rejected', 'cancelled')
        FOR UPDATE`,
      [req.params.grup]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "QRIS grup tidak ditemukan." });
    }

    const total = rows.reduce((jumlah, row) => jumlah + angka(row.total_bayar), 0);

    if (rows.every((row) => ["confirmed", "completed"].includes(row.status_pesanan))) {
      await connection.rollback();
      return res.json({ ok: true, alreadyPaid: true, total, status: "confirmed" });
    }

    if (rows.some((row) => row.status_pesanan !== "pending_payment")) {
      await connection.rollback();
      return res.status(400).json({ error: "Sebagian pesanan tidak dapat dibayar." });
    }

    for (const order of rows) {
      await connection.query(
        `UPDATE pesanan_marketplace
            SET metode_pembayaran = 'qris', referensi_pembayaran = ?
          WHERE id = ?`,
        [`QRIS-GRUP-${order.kode_pesanan}`, order.id]
      );

      await kunciEscrow(connection, order.id);

      await catatMutasiQris(
        connection,
        order.id_pembeli,
        order.total_bayar,
        order.id,
        `Pembayaran QRIS pesanan ${order.kode_pesanan}.`
      );
    }

    await connection.commit();

    return res.json({
      ok: true,
      total,
      jumlah: rows.length,
      status: "confirmed",
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* ================= QRIS PUBLIK (SCAN KAMERA BIASA) ================= */

router.get("/public/qris/:token", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT ps.id, ps.id_eksternal, ps.kode_pesanan, ps.total_bayar,
              ps.metode_pembayaran,
              COALESCE(ps.status_pesanan, 'pending_payment') AS status,
              COALESCE(ps.catatan_pembeli, '') AS catatan,
              ps.metode_pengambilan, ps.lokasi_ambil, ps.jam_ambil,
              ps.dibuat_pada, ps.referensi_pembayaran,
              penjual.nama_lengkap AS penjual,
              COALESCE(l.nama_lapak, '') AS lapak
         FROM pesanan_marketplace ps
         JOIN pengguna penjual ON penjual.id = ps.id_penjual
         LEFT JOIN lapak l ON l.id = (
           SELECT pr.id_lapak
             FROM detail_pesanan_marketplace d
             JOIN produk_marketplace pr ON pr.id = d.id_produk
            WHERE d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
            LIMIT 1
         )
        WHERE ps.id_eksternal = ? AND ps.dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "QRIS tidak ditemukan." });
    }

    const order = rows[0];

    if (order.metode_pembayaran !== "qris") {
      return res.status(400).json({ error: "Pesanan ini bukan pembayaran QRIS." });
    }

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
      id: order.id_eksternal,
      kode: order.kode_pesanan,
      total: angka(order.total_bayar),
      status: order.status,
      bisaDibayar: order.status === "pending_payment",
      metode: order.metode_pembayaran,
      referensi: order.referensi_pembayaran || "",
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
      `SELECT id, kode_pesanan, total_bayar, id_penjual, id_pembeli, status_pesanan,
              metode_pembayaran, dana_penjual_dikreditkan, referensi_pembayaran
         FROM pesanan_marketplace
        WHERE id_eksternal = ? AND dihapus_pada IS NULL
        LIMIT 1
        FOR UPDATE`,
      [req.params.token]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "QRIS tidak ditemukan." });
    }

    const order = rows[0];

    if (order.metode_pembayaran !== "qris") {
      await connection.rollback();
      return res.status(400).json({ error: "Pesanan ini bukan pembayaran QRIS." });
    }

    if (["confirmed", "completed"].includes(order.status_pesanan)) {
      await connection.rollback();
      return res.json({
        ok: true,
        alreadyPaid: true,
        kode: order.kode_pesanan,
        total: angka(order.total_bayar),
        referensi: order.referensi_pembayaran || "",
      });
    }

    if (order.status_pesanan !== "pending_payment") {
      await connection.rollback();
      return res.status(400).json({ error: "Pesanan tidak dapat dibayar." });
    }

    const referensi = "QRIS-ANON-" + order.kode_pesanan;

    await connection.query(
      `UPDATE pesanan_marketplace
          SET referensi_pembayaran = ?
        WHERE id = ?`,
      [referensi, order.id]
    );

    /* Dana ditahan di escrow sampai pembeli menandai selesai. */
    await kunciEscrow(connection, order.id);

    await catatMutasiQris(
      connection,
      order.id_pembeli,
      order.total_bayar,
      order.id,
      `Pembayaran QRIS pesanan ${order.kode_pesanan}.`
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
  const connection = await pool.getConnection();

  try {
    const nominal = Math.round(Number(req.body?.nominal || 0));

    if (!Number.isFinite(nominal) || nominal < 10000 || nominal > 2000000) {
      return res.status(400).json({
        error: "Nominal top up harus antara Rp10.000 dan Rp2.000.000.",
      });
    }

    const code = "TOPUP-" + uuid().slice(0, 8).toUpperCase();

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO topup_dompet
        (kode, id_pengguna, nominal, status, hash_otp, kedaluwarsa_pada, dikonfirmasi_pada)
       VALUES (?, ?, ?, 'confirmed', '', DATE_ADD(NOW(), INTERVAL 7 DAY), NOW())`,
      [code, req.student.id, nominal]
    );

    const saldo = await kreditDompetTopup(
      connection,
      req.student.id,
      nominal,
      result.insertId,
      `Top up KoperasiPay ${code}.`
    );

    if (saldo === null || saldo === undefined) {
      await connection.rollback();
      return res.status(400).json({ error: "Dompet mahasiswa tidak ditemukan." });
    }

    await catatPengajuanTopup(connection, code, req.student.id, nominal, null);

    await connection.commit();

    const dendaSebelum = req.student.denda?.totalDibayar || 0;
    const denda = await prosesDendaKeterlambatan(req.student.id);
    const [[dompetSetelah]] = await pool.query(
      "SELECT saldo_aktif FROM dompet WHERE id_pengguna = ? LIMIT 1",
      [req.student.id]
    );
    const saldoAkhir = angka(dompetSetelah?.saldo_aktif ?? saldo);
    const dendaDipotong = Math.max(0, denda.totalDibayar - dendaSebelum);

    await tulisLog(
      req.student.id,
      "Mahasiswa",
      "Top Up KoperasiPay",
      "topup_dompet",
      result.insertId,
      `Top up ${code} sebesar Rp${nominal} langsung masuk ke saldo KoperasiPay.`
    ).catch(() => {});

    return res.status(201).json({
      ok: true,
      code,
      nominal,
      status: "confirmed",
      saldo: saldoAkhir,
      denda,
      message:
        dendaDipotong > 0
          ? `Top up berhasil. Denda keterlambatan Rp${dendaDipotong.toLocaleString("id-ID")} otomatis dipotong dari KoperasiPay.`
          : "Top up berhasil. Saldo KoperasiPay langsung bertambah.",
    });

  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* Top up langsung diproses tanpa OTP; endpoint konfirmasi OTP tidak dipakai. */
router.post("/student/wallet/topup/confirm", requireStudent, async (req, res) => {
  return res.status(410).json({
    error: "Konfirmasi OTP top up sudah tidak digunakan. Top up langsung diproses saat pengajuan.",
  });
});

/* ================= SSE PERUBAHAN DATA ================= */

router.get("/events", async (req, res) => {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: "Token autentikasi tidak ditemukan." });
    }

    let payload;
    try {
      payload = verifyToken(token);
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        return res.status(401).json({ error: "Sesi login kedaluwarsa." });
      }
      return res.status(401).json({ error: "Token autentikasi tidak valid." });
    }

    const [rows] = await pool.query(
      `SELECT id, peran, status_verifikasi
         FROM pengguna
        WHERE id = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [payload.sub]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Akun tidak ditemukan." });
    }

    const user = rows[0];

    if (user.status_verifikasi === "DIBLOKIR") {
      return res.status(403).json({ error: "Akun diblokir." });
    }

    const admin = ["admin_aplikasi", "kepala_koperasi"].includes(user.peran);
    const mahasiswa = user.peran === "anggota" && user.status_verifikasi === "TERVERIFIKASI";

    if (!admin && !mahasiswa) {
      return res.status(403).json({ error: "Akun tidak dapat mengakses pembaruan realtime." });
    }

    return tambahKlien(req, res, {
      role: admin ? "admin" : "student",
      userId: user.id,
    });
  } catch (error) {
    return res.status(500).json({ error: "Gagal membuka koneksi pembaruan." });
  }
});

/* ================= LAPORAN KEUANGAN ADMIN ================= */

const NAMA_BULAN_LAPORAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function uraikanPeriodeLaporan(nilai) {
  const kode = teks(nilai);
  if (!kode || kode.toLowerCase() === "semua") {
    return { kode: "semua", label: "Semua Waktu", bulan: null, mulai: null, selesai: null };
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(kode)) return null;
  const tahun = Number(kode.slice(0, 4));
  const bulan = Number(kode.slice(5, 7));
  const tahunBerikut = bulan === 12 ? tahun + 1 : tahun;
  const bulanBerikut = bulan === 12 ? 1 : bulan + 1;
  /* Batas bulan mengikuti WIB, lalu dikirim dalam UTC (sesi MySQL = UTC). */
  const keUtc = (tanggal) => tanggal.toISOString().slice(0, 19).replace("T", " ");
  return {
    kode,
    label: `${NAMA_BULAN_LAPORAN[bulan - 1]} ${tahun}`,
    bulan: kode,
    mulai: keUtc(new Date(`${kode}-01T00:00:00+07:00`)),
    selesai: keUtc(
      new Date(
        `${tahunBerikut}-${String(bulanBerikut).padStart(2, "0")}-01T00:00:00+07:00`
      )
    ),
  };
}

/* Ringkasan posisi kas (snapshot) + arus keuangan pada periode terpilih. */
async function getLaporanKeuangan(periode) {
  const dalamPeriode = (kolom) =>
    periode.mulai ? ` AND ${kolom} >= ? AND ${kolom} < ?` : "";
  const parameterPeriode = periode.mulai ? [periode.mulai, periode.selesai] : [];
  const parameterBulan = periode.bulan ? [periode.bulan] : [];

  const [
    [kasRows],
    [[iuranLunas]],
    [[iuranTunggakan]],
    [[pinjaman]],
    [[pencairan]],
    [[pelunasan]],
    [[dendaDiterima]],
    [pinjamanAktif],
    [[pesanan]],
    [[penjualan]],
  ] = await Promise.all([
    pool.query(
      `SELECT total_uang_jaminan, total_simpanan_wajib,
              total_pinjaman_aktif, pendapatan_admin
       FROM kas_koperasi WHERE id = 1 LIMIT 1`
    ),
    pool.query(
      `SELECT COUNT(*) AS jumlah, COALESCE(SUM(nominal), 0) AS total
       FROM pajak_bulanan WHERE status = 'paid'${periode.bulan ? " AND periode = ?" : ""}`,
      parameterBulan
    ),
    pool.query(
      `SELECT COUNT(*) AS jumlah, COALESCE(SUM(nominal), 0) AS total
       FROM pajak_bulanan WHERE status = 'unpaid'${periode.bulan ? " AND periode = ?" : ""}`,
      parameterBulan
    ),
    pool.query(
      `SELECT COUNT(*) AS diajukan,
              COALESCE(SUM(status = 'pending'), 0) AS menunggu,
              COALESCE(SUM(status = 'approved'), 0) AS disetujui,
              COALESCE(SUM(status = 'disbursed'), 0) AS aktif,
              COALESCE(SUM(status = 'repaid'), 0) AS lunas,
              COALESCE(SUM(status = 'rejected'), 0) AS ditolak
       FROM pinjaman_darurat WHERE 1 = 1${dalamPeriode("dibuat_pada")}`,
      parameterPeriode
    ),
    pool.query(
      `SELECT COALESCE(SUM(nominal), 0) AS total FROM mutasi_dompet
       WHERE sumber_transaksi = 'CAIR_PINJAMAN' AND arah_dana = 'MASUK'${dalamPeriode("dibuat_pada")}`,
      parameterPeriode
    ),
    pool.query(
      `SELECT COALESCE(SUM(m.nominal), 0) AS total FROM mutasi_dompet m
       JOIN pinjaman_darurat p ON p.id = m.id_referensi
       WHERE m.arah_dana = 'KELUAR'
         AND (m.keterangan IS NULL OR m.keterangan NOT LIKE 'Denda keterlambatan%')${dalamPeriode("m.dibuat_pada")}`,
      parameterPeriode
    ),
    pool.query(
      `SELECT COALESCE(SUM(m.nominal), 0) AS total FROM mutasi_dompet m
       WHERE m.arah_dana = 'KELUAR'
         AND m.keterangan LIKE 'Denda keterlambatan%'${dalamPeriode("m.dibuat_pada")}`,
      parameterPeriode
    ),
    pool.query(
      `SELECT p.id, p.status, p.tanggal_jatuh_tempo,
              (SELECT COALESCE(SUM(m.nominal), 0) FROM mutasi_dompet m
                WHERE m.id_referensi = p.id AND m.arah_dana = 'KELUAR'
                  AND m.keterangan LIKE 'Denda keterlambatan%') AS denda_terbayar
       FROM pinjaman_darurat p
       WHERE p.status IN ('approved', 'disbursed')`
    ),
    pool.query(
      `SELECT
              COALESCE(SUM(CASE WHEN status_pesanan = 'confirmed'
                AND dana_penjual_dikreditkan = 0 THEN total_bayar ELSE 0 END), 0) AS escrow,
              COALESCE(SUM(status_pesanan = 'waiting_verification'), 0) AS menunggu
       FROM pesanan_marketplace WHERE dihapus_pada IS NULL`
    ),
    pool.query(
      `SELECT COUNT(DISTINCT id_referensi) AS jumlah, COALESCE(SUM(nominal), 0) AS total
       FROM mutasi_dompet
       WHERE sumber_transaksi = 'CAIR_JUALAN' AND arah_dana = 'MASUK'${dalamPeriode("dibuat_pada")}`,
      parameterPeriode
    ),
  ]);

  const kas = kasRows[0] || {};
  const totalUangJaminan = angka(kas.total_uang_jaminan);
  const totalSimpananWajib = angka(kas.total_simpanan_wajib);
  const totalPinjamanAktif = angka(kas.total_pinjaman_aktif);
  const pendapatanAdmin = angka(kas.pendapatan_admin);

  let dendaTertunggak = 0;
  for (const loan of pinjamanAktif) {
    const denda = hitungDendaPinjaman(loan.tanggal_jatuh_tempo, loan.status);
    dendaTertunggak += Math.max(0, denda - angka(loan.denda_terbayar));
  }

  return {
    periode: { kode: periode.kode, label: periode.label },
    posisiKas: {
      totalUangJaminan,
      totalSimpananWajib,
      totalPinjamanAktif,
      pendapatanAdmin,
      modalAwal: MODAL_AWAL_KOPERASI,
      kasTersedia: Math.max(
        0,
        MODAL_AWAL_KOPERASI + pendapatanAdmin - totalPinjamanAktif
      ),
      totalKas:
        totalUangJaminan + totalSimpananWajib + totalPinjamanAktif + pendapatanAdmin,
    },
    iuran: {
      totalDiterima: angka(iuranLunas?.total),
      jumlahTagihanLunas: Number(iuranLunas?.jumlah || 0),
      jumlahTunggakan: Number(iuranTunggakan?.jumlah || 0),
      nominalTunggakan: angka(iuranTunggakan?.total),
    },
    pinjaman: {
      diajukan: Number(pinjaman?.diajukan || 0),
      menunggu: Number(pinjaman?.menunggu || 0),
      disetujui: Number(pinjaman?.disetujui || 0),
      aktif: Number(pinjaman?.aktif || 0),
      lunas: Number(pinjaman?.lunas || 0),
      ditolak: Number(pinjaman?.ditolak || 0),
      totalDicairkan: angka(pencairan?.total),
      totalDilunasi: angka(pelunasan?.total),
      dendaDiterima: angka(dendaDiterima?.total),
      dendaTertunggak,
    },
    marketplace: {
      escrowTertahan: angka(pesanan?.escrow),
      menungguVerifikasi: Number(pesanan?.menunggu || 0),
      pesananSelesai: Number(penjualan?.jumlah || 0),
      nilaiPesananSelesai: angka(penjualan?.total),
    },
    diperbaruiPada: new Date().toISOString(),
  };
}


router.use(requireAuth);

router.get("/finance/report", async (req, res, next) => {
  try {
    const periode = uraikanPeriodeLaporan(req.query.periode);
    if (!periode) {
      return res.status(400).json({
        error:
          "Periode tidak valid. Gunakan format YYYY-MM atau kosongkan untuk semua waktu.",
      });
    }
    return res.json(await getLaporanKeuangan(periode));
  } catch (error) {
    return next(error);
  }
});

/* Unggah gambar produk / bukti transfer (multipart/form-data). */
/* Satu penanganan unggah untuk admin dan mahasiswa. */
function tanganiUnggah({ denganLog }) {
  return async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Berkas gambar wajib diunggah." });
      }

      const url = `/uploads/${req.file.filename}`;

      if (denganLog) {
        await tulisLog(
          req.user.id,
          req.user.jabatan,
          "Unggah Berkas",
          "uploads",
          1,
          `${req.file.originalname} (${req.file.size} byte).`
        );
      }

      return res.status(201).json({
        url,
        filename: req.file.filename,
        size: req.file.size,
        mime: req.file.mimetype,
      });
    } catch (error) {
      return next(error);
    }
  };
}

router.post("/uploads", upload.single("file"), tanganiUnggah({ denganLog: true }));

async function getTopups() {
  const [rows] = await pool.query(
    `SELECT t.id, t.kode, t.nominal, t.status, t.dibuat_pada, t.dikonfirmasi_pada,
            p.nama_lengkap, COALESCE(p.nim, '') AS nim, p.email
       FROM topup_dompet t
       JOIN pengguna p ON p.id = t.id_pengguna
      ORDER BY t.id DESC
      LIMIT 200`
  );

  return rows.map((row) => ({
    id: row.id,
    kode: row.kode,
    nominal: angka(row.nominal),
    status: row.status,
    nama: row.nama_lengkap,
    nim: row.nim,
    email: row.email,
    dibuatPada: formatTanggalIndo(row.dibuat_pada),
    dikonfirmasiPada: row.dikonfirmasi_pada
      ? formatTanggalIndo(row.dikonfirmasi_pada)
      : "",
  }));
}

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
      topups,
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
      getTopups(),
    ]);

    const modal = await getRingkasanModalKoperasi();

    const stats = {
      totalMembers: members.filter((m) => m.status === "verified").length,
      pendingMembers: members.filter((m) => m.status === "pending").length,
      totalLapaks: lapaks.filter((l) => l.status === "Aktif").length,
      totalProducts: products.length,
      pendingOrders: orders.filter((o) => o.status === "waiting_verification").length,
      pendingTenants: eventTenants.filter((t) => t.status === "pending").length,
      pendingLoans: emergencyLoans.filter((l) => l.status === "pending").length,
      activeLoans: emergencyLoans.filter((l) => ["approved", "disbursed"].includes(l.status)).length,
      pendingTopups: topups.filter((t) => t.status === "pending").length,
      modalAwal: modal.modalAwal,
      modalKoperasi: modal.kasTersedia,
      piutangPinjaman: modal.piutangPinjaman,
      pendapatanAdmin: modal.pendapatanAdmin,
      totalPinjamanAktif: modal.piutangPinjaman,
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
      topups,
      stats,
    });
  } catch (error) {
    return next(error);
  }
});

/* ================= VERIFIKASI TOP UP ================= */

router.put("/wallet-topups/:id/status", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const action = teks(req.body?.action);
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID top up tidak valid." });
    }

    if (!["approve", "reject"].includes(action)) {
      return res.status(400).json({ error: "Aksi top up tidak valid." });
    }

    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT t.id, t.kode, t.id_pengguna, t.nominal, t.status,
              p.nama_lengkap, COALESCE(p.nim, '') AS nim
         FROM topup_dompet t
         JOIN pengguna p ON p.id = t.id_pengguna
        WHERE t.id = ?
        FOR UPDATE`,
      [id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Permintaan top up tidak ditemukan." });
    }

    const topup = rows[0];

    if (topup.status !== "pending") {
      await connection.rollback();
      return res.status(400).json({
        error: "Permintaan top up sudah diproses sebelumnya.",
      });
    }

    if (action === "reject") {
      await connection.query(
        `UPDATE topup_dompet SET status = 'rejected', dikonfirmasi_pada = NOW() WHERE id = ?`,
        [topup.id]
      );
      await connection.commit();

      await tulisLog(
        req.user.id,
        req.user.jabatan || req.user.peran,
        "Tolak Top Up",
        "topup_dompet",
        topup.id,
        `Menolak top up ${topup.kode} (${topup.nama_lengkap} / ${topup.nim}) sebesar Rp${Math.round(angka(topup.nominal))}.`
      ).catch(() => {});

      return res.json({ ok: true, id: topup.id, status: "rejected" });
    }

    const saldo = await kreditDompetTopup(
      connection,
      topup.id_pengguna,
      topup.nominal,
      topup.id,
      `Top up KoperasiPay ${topup.kode}.`
    );

    if (!saldo) {
      await connection.rollback();
      return res.status(400).json({ error: "Dompet mahasiswa tidak ditemukan." });
    }

    await connection.query(
      `UPDATE topup_dompet SET status = 'confirmed', dikonfirmasi_pada = NOW() WHERE id = ?`,
      [topup.id]
    );

    await catatPengajuanTopup(
      connection,
      topup.kode,
      topup.id_pengguna,
      topup.nominal,
      req.user.id
    );

    await connection.commit();

    await tulisLog(
      req.user.id,
      req.user.jabatan || req.user.peran,
      "Setujui Top Up",
      "topup_dompet",
      topup.id,
      `Menyetujui top up ${topup.kode} (${topup.nama_lengkap} / ${topup.nim}) sebesar Rp${Math.round(angka(topup.nominal))}.`
    ).catch(() => {});

    return res.json({
      ok: true,
      id: topup.id,
      status: "confirmed",
      saldo,
    });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

/* Reset kata sandi anggota oleh admin. */
router.put("/members/:id/password", async (req, res, next) => {
  try {
    const password = String(req.body?.password || "");

    if (password.length < 8) {
      return res.status(400).json({ error: "Kata sandi minimal 8 karakter." });


    }



    if (password.length > 72) {
      return res.status(400).json({ error: "Kata sandi maksimal 72 karakter." });


    }

    const [rows] = await pool.query(
      `SELECT id, nama_lengkap, nim FROM pengguna
        WHERE id_eksternal = ? AND peran = 'anggota' AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Anggota tidak ditemukan." });
    }

    const member = rows[0];
    const hash = await bcrypt.hash(password, 10);

    await pool.query(
      `UPDATE pengguna
          SET kata_sandi = ?, versi_sesi = versi_sesi + 1
        WHERE id = ?`,
      [hash, member.id]
    );

    await tulisLog(
      req.user.id,
      req.user.jabatan || req.user.peran,
      "Reset Kata Sandi Anggota",
      "pengguna",
      member.id,
      `Kata sandi ${member.nama_lengkap} (${member.nim}) direset oleh admin.`
    ).catch(() => {});

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= VERIFIKASI ANGGOTA (HUMAS) ================= */

router.put("/members/:id/verify", async (req, res, next) => {
  try {
    const action = teks(req.body?.action);
    const reason = teks(req.body?.reason);

    if (!["approve", "reject", "unverify"].includes(action)) {
      return res.status(400).json({ error: "Aksi verifikasi tidak valid." });
    }

    const [rows] = await pool.query(
      `SELECT id, nama_lengkap, nim, status_verifikasi FROM pengguna
        WHERE id_eksternal = ? AND peran = 'anggota' AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Anggota tidak ditemukan." });
    }

    const member = rows[0];

    if (action === "unverify") {
      if (member.status_verifikasi !== "TERVERIFIKASI") {
        return res.status(400).json({ error: "Anggota belum terverifikasi." });
      }

      await pool.query(
        `UPDATE pengguna
            SET status_verifikasi = 'MENUNGGU',
                alasan_penolakan = ?,
                tanggal_terverifikasi = NULL
          WHERE id = ?`,
        [reason || "Verifikasi dibatalkan oleh pengurus.", member.id]
      );

      await tulisLog(
        req.user.id,
        req.user.jabatan || req.user.peran,
        "Batalkan Verifikasi Anggota",
        "pengguna",
        member.id,
        `Verifikasi ${member.nama_lengkap} (${member.nim}) dibatalkan. ${reason || ""}`
      ).catch(() => {});

      return res.json({ id: req.params.id, status: "pending" });
    }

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
        WHERE id_eksternal = ? AND peran = 'anggota'`,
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
    const campusEmail = teks(
      body.campusEmail || body.campus_email || body.email_kampus
    ).toLowerCase();
    const fullName = teks(body.fullName);
    const major = teks(body.major);
    const angkatan = Number(body.angkatan);

    if (!nim || !campusEmail || !fullName || !major || !angkatan) {
      return res.status(400).json({ error: "Lengkapi seluruh data mahasiswa." });
    }

    const [result] = await pool.query(
      `INSERT INTO mahasiswa_induk (nim, email_kampus, nama_lengkap, program_studi, angkatan)
       VALUES (?, ?, ?, ?, ?)`,
      [nim, campusEmail, fullName, major, angkatan]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Tambah Master Mahasiswa", "mahasiswa_induk", result.insertId, `${fullName} (${nim}).`);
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
      `UPDATE mahasiswa_induk
          SET nim = ?, email_kampus = ?, nama_lengkap = ?, program_studi = ?, angkatan = ?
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
    await tulisLog(req.user.id, req.user.jabatan, "Edit Master Mahasiswa", "mahasiswa_induk", Number(req.params.id), `Memperbarui data ${body.fullName}.`);
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/master-students/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM mahasiswa_induk WHERE id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Master Mahasiswa", "mahasiswa_induk", Number(req.params.id), `Menghapus master mahasiswa ${req.params.id}.`);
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

    const [lapakDuplikat] = await pool.query(
      `SELECT id FROM lapak
        WHERE id_pengguna = ? AND LOWER(TRIM(nama_lapak)) = LOWER(?)
          AND dihapus_pada IS NULL
        LIMIT 1`,
      [owner.id, nama]
    );

    if (lapakDuplikat.length > 0) {
      return res.status(409).json({ error: "Lapak dengan nama yang sama sudah ada untuk pemilik ini." });
    }

    const [result] = await pool.query(
      `INSERT INTO lapak (id_eksternal, id_pengguna, nama_lapak, deskripsi,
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
  const connection = await pool.getConnection();

  try {
    const body = req.body || {};
    const owner = await cariPengguna(body.userId);

    if (!owner) {
      return res.status(400).json({ error: "Pemilik lapak tidak ditemukan." });
    }

    await connection.beginTransaction();

    const [lapakRows] = await connection.query(
      "SELECT id FROM lapak WHERE id_eksternal = ? AND dihapus_pada IS NULL LIMIT 1 FOR UPDATE",
      [req.params.id]
    );

    if (lapakRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Lapak tidak ditemukan." });
    }

    const lapakId = lapakRows[0].id;

    await connection.query(
      `UPDATE lapak
          SET id_pengguna = ?, nama_lapak = ?, deskripsi = ?,
              whatsapp = ?, kategori = ?, status = ?
        WHERE id = ?`,
      [
        owner.id,
        teks(body.nama),
        teks(body.deskripsi),
        teks(body.whatsapp),
        teks(body.kategori) || "Lainnya",
        body.status === "Nonaktif" ? "Nonaktif" : "Aktif",
        lapakId,
      ]
    );

    /* Penggantian pemilik lapak juga memindahkan semua produk di dalamnya. */
    await connection.query(
      `UPDATE produk_marketplace
          SET id_penjual = ?
        WHERE id_lapak = ? AND dihapus_pada IS NULL`,
      [owner.id, lapakId]
    );

    await connection.commit();

    await tulisLog(req.user.id, req.user.jabatan, "Edit Lapak", "lapak", lapakId, `Memperbarui lapak ${body.nama}.`);
    return res.json({ id: req.params.id });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.delete("/lapaks/:id", async (req, res, next) => {
  try {
    await pool.query("UPDATE lapak SET dihapus_pada = NOW() WHERE id_eksternal = ?", [req.params.id]);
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
      "SELECT id, id_pengguna, nama_lapak FROM lapak WHERE id_eksternal = ? AND dihapus_pada IS NULL LIMIT 1",
      [body.lapakId]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak tidak ditemukan." });
    }

    const harga = angka(body.harga);
    const stok = Number(body.stok);
    const namaProduk = teks(body.nama);

    if (!namaProduk || harga <= 0 || !Number.isInteger(stok) || stok < 0) {
      return res.status(400).json({ error: "Nama, harga, atau stok produk tidak valid." });
    }

    const [produkDuplikat] = await pool.query(
      `SELECT id FROM produk_marketplace
        WHERE id_lapak = ?
          AND LOWER(TRIM(nama_produk)) = LOWER(?)
          AND dihapus_pada IS NULL
        LIMIT 1`,
      [lapakRows[0].id, namaProduk]
    );

    if (produkDuplikat.length > 0) {
      return res.status(409).json({ error: "Produk dengan nama yang sama sudah ada di lapak ini." });
    }

    const [result] = await pool.query(
      `INSERT INTO produk_marketplace
        (id_eksternal, id_penjual, id_lapak, kategori, nama_produk, deskripsi,
         harga, satuan_harga, stok, kategori_ui, gambar_url, status)
       VALUES (?, ?, ?, 'MAKANAN_PRODUK', ?, ?, ?, 'PER_ITEM', ?, ?, ?, ?)`,
      [
        uuid(),
        lapakRows[0].id_pengguna,
        lapakRows[0].id,
        namaProduk,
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
      "SELECT id, id_pengguna FROM lapak WHERE id_eksternal = ? AND dihapus_pada IS NULL LIMIT 1",
      [body.lapakId]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak tidak ditemukan." });
    }

    await pool.query(
      `UPDATE produk_marketplace
          SET id_penjual = ?, id_lapak = ?, nama_produk = ?, deskripsi = ?,
              harga = ?, stok = ?, kategori_ui = ?, gambar_url = ?, status = ?
        WHERE id_eksternal = ? AND dihapus_pada IS NULL`,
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
    await pool.query("UPDATE produk_marketplace SET dihapus_pada = NOW() WHERE id_eksternal = ?", [req.params.id]);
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
        WHERE id_eksternal = ? AND dihapus_pada IS NULL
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
        (kode_pesanan, id_eksternal, id_pembeli, id_penjual, total_bayar,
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
        bukti ? "confirmed" : "pending_payment",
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
      `SELECT ps.id, ps.status_pesanan, ps.id_penjual, ps.id_pembeli,
              ps.total_bayar, ps.dana_penjual_dikreditkan, ps.dibayar_pada,
              d.id_produk, d.jumlah, pr.nama_produk
         FROM pesanan_marketplace ps
         LEFT JOIN detail_pesanan_marketplace d
                ON d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
         LEFT JOIN produk_marketplace pr ON pr.id = d.id_produk
        WHERE ps.id_eksternal = ? AND ps.dihapus_pada IS NULL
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

    if (status === "completed") {
      return res.status(400).json({
        error: "Penyelesaian pesanan dilakukan oleh pembeli dari portal mahasiswa.",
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
              escrow_status = CASE WHEN ? = 'rejected' THEN 'Dikembalikan'
                                   ELSE escrow_status END,
              batas_rilis_otomatis = CASE
                WHEN ? = 'confirmed' AND dana_penjual_dikreditkan = 0
                  THEN DATE_ADD(NOW(), INTERVAL ? DAY)
                WHEN ? = 'rejected' THEN NULL
                ELSE batas_rilis_otomatis END
        WHERE id = ?`,
      [status, legacy, status, status, BATAS_ESCROW_HARI, status, order.id]
    );

    if (status === "confirmed") {
      await connection.query(
        "UPDATE pesanan_marketplace SET dibayar_pada = COALESCE(dibayar_pada, NOW()) WHERE id = ?",
        [order.id]
      );
    }

    /* Kembalikan stok ketika pesanan ditolak. */
    if (status === "rejected") {
      const [items] = await connection.query(
        `SELECT id_produk, jumlah FROM detail_pesanan_marketplace
          WHERE id_pesanan = ? AND dihapus_pada IS NULL`,
        [order.id]
      );

      for (const item of items) {
        if (item.id_produk) {
          await connection.query(
            "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
            [Number(item.jumlah || 0), item.id_produk]
          );
        }
      }
    }

    if (status === "rejected") {
      /* Dana penjual sudah cair -> tarik kembali dulu. */
      if (Number(order.dana_penjual_dikreditkan)) {
        const tarik = await debitDompet(
          connection,
          order.id_penjual,
          order.total_bayar,
          order.id,
          `Penarikan dana pembatalan pesanan ${req.params.id}.`
        );

        if (!tarik.ok) {
          await connection.rollback();
          return res.status(400).json({
            error:
              "Saldo penjual tidak cukup untuk refund otomatis. Selesaikan manual lalu batalkan.",
          });
        }

        await connection.query(
          "UPDATE pesanan_marketplace SET dana_penjual_dikreditkan = 0 WHERE id = ?",
          [order.id]
        );
      }

      /* Dana yang masih ditahan escrow tetap dikembalikan ke pembeli. */
      if (order.dibayar_pada) {
        await kreditDompetRefund(
          connection,
          order.id_pembeli,
          order.total_bayar,
          order.id,
          `Refund pesanan ${req.params.id}.`
        );
      }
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
        WHERE id_eksternal = ? AND dihapus_pada IS NULL`,
      [
        body.metode === "qris" ? "qris" : "transfer",
        teks(body.buktiTransferUrl),
        teks(body.catatan),
        req.params.id,
      ]
    );

    if (teks(body.buktiTransferUrl)) {
      const [orderRows] = await pool.query(
        `SELECT id FROM pesanan_marketplace
          WHERE id_eksternal = ? AND status_pesanan = 'pending_payment'
          LIMIT 1`,
        [req.params.id]
      );

      if (orderRows.length) {
        await kunciEscrow(pool, orderRows[0].id);
      }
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
        WHERE ps.id_eksternal = ? AND ps.dihapus_pada IS NULL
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

router.delete("/orders", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((item) => String(item || "").trim()).filter(Boolean)
      : [];

    if (ids.length === 0) {
      return res.status(400).json({ error: "Pilih minimal satu pesanan." });
    }

    const [rows] = await connection.query(
      `SELECT ps.id, ps.id_eksternal, ps.status_pesanan, d.id_produk, d.jumlah
         FROM pesanan_marketplace ps
         LEFT JOIN detail_pesanan_marketplace d
                ON d.id_pesanan = ps.id AND d.dihapus_pada IS NULL
        WHERE ps.id_eksternal IN (?) AND ps.dihapus_pada IS NULL`,
      [ids]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const perPesanan = new Map();
    for (const row of rows) {
      if (!perPesanan.has(row.id)) {
        perPesanan.set(row.id, {
          id: row.id,
          idEksternal: row.id_eksternal,
          status: row.status_pesanan,
          detail: [],
        });
      }
      if (row.id_produk) {
        perPesanan.get(row.id).detail.push({
          idProduk: row.id_produk,
          jumlah: Number(row.jumlah || 0),
        });
      }
    }

    await connection.beginTransaction();

    for (const order of perPesanan.values()) {
      if (!["rejected", "completed"].includes(order.status)) {
        for (const d of order.detail) {
          await connection.query(
            "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
            [d.jumlah, d.idProduk]
          );
        }
      }

      await connection.query(
        "UPDATE pesanan_marketplace SET dihapus_pada = NOW() WHERE id = ?",
        [order.id]
      );
    }

    await connection.commit();

    await tulisLog(
      req.user.id,
      req.user.jabatan,
      "Hapus Pesanan",
      "pesanan_marketplace",
      1,
      `Menghapus ${perPesanan.size} pesanan terpilih.`
    ).catch(() => {});

    return res.json({ ok: true, dihapus: perPesanan.size });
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
      `INSERT INTO acara_kampus (judul, deskripsi, tanggal_acara, lokasi, kuota, status)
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

    await tulisLog(req.user.id, req.user.jabatan, "Tambah Event", "acara_kampus", result.insertId, body.title);
    return res.status(201).json({ id: result.insertId });
  } catch (error) {
    return next(error);
  }
});

router.put("/events/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    await pool.query(
      `UPDATE acara_kampus
          SET judul = ?, deskripsi = ?, tanggal_acara = ?, lokasi = ?, kuota = ?, status = ?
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
    await tulisLog(req.user.id, req.user.jabatan, "Edit Event", "acara_kampus", Number(req.params.id), body.title);
    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/events/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM acara_kampus WHERE id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Event", "acara_kampus", Number(req.params.id), `Event ${req.params.id}.`);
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
      "SELECT id, kuota, status FROM acara_kampus WHERE id = ? LIMIT 1",
      [eventId]
    );

    if (eventRows.length === 0 || eventRows[0].status !== "active") {
      return res.status(400).json({ error: "Event tidak ditemukan atau sudah ditutup." });
    }

    if (!teks(body.boothName)) {
      return res.status(400).json({ error: "Nama stan wajib diisi." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM tenant_event
        WHERE id_acara = ? AND id_pengguna = ? AND status IN ('pending', 'approved')
        LIMIT 1`,
      [eventId, user.id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Mahasiswa ini sudah terdaftar sebagai tenant pada event tersebut." });
    }

    const quota = Number(eventRows[0].kuota || 0);

    if (quota > 0) {
      const [[approved]] = await pool.query(
        "SELECT COUNT(*) AS total FROM tenant_event WHERE id_acara = ? AND status = 'approved'",
        [eventId]
      );

      if (Number(approved.total) >= quota) {
        return res.status(400).json({ error: "Kuota tenant event ini sudah penuh." });
      }
    }

    const [result] = await pool.query(
      `INSERT INTO tenant_event
        (id_acara, id_pengguna, nama_booth, kategori, ringkasan_produk, catatan, status)
       VALUES (?, ?, ?, 'Event Tenant', ?, ?, 'pending')`,
      [
        eventId,
        user.id,
        teks(body.boothName),
        teks(body.productSummary),
        teks(body.notes),
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Daftar Event Tenant", "tenant_event", result.insertId, `${user.nama_lengkap} — ${body.boothName}.`);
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
      `SELECT t.id, t.id_acara, t.status, e.kuota
         FROM tenant_event t
         JOIN acara_kampus e ON e.id = t.id_acara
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

    if (nextStatus === "approved" && Number(tenant.kuota) > 0) {
      const [[approved]] = await pool.query(
        "SELECT COUNT(*) AS total FROM tenant_event WHERE id_acara = ? AND status = 'approved'",
        [tenant.id_acara]
      );

      if (Number(approved.total) >= Number(tenant.kuota)) {
        return res.status(400).json({ error: "Kuota tenant event ini sudah penuh." });
      }
    }

    await pool.query(
      `UPDATE tenant_event SET status = ?, catatan_admin = ? WHERE id = ?`,
      [nextStatus, note, tenant.id]
    );

    await tulisLog(req.user.id, req.user.jabatan, action === "approve" ? "ACC Tenant" : "Tolak Tenant", "tenant_event", tenant.id, note);
    return res.json({ id: req.params.id, status: nextStatus });
  } catch (error) {
    return next(error);
  }
});

router.delete("/event-tenants/:id", async (req, res, next) => {
  try {
    await pool.query("DELETE FROM tenant_event WHERE id = ?", [req.params.id]);
    await tulisLog(req.user.id, req.user.jabatan, "Hapus Tenant", "tenant_event", Number(req.params.id), `Tenant ${req.params.id}.`);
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

    if (user.status_verifikasi !== "TERVERIFIKASI") {
      return res.status(400).json({
        error: "Anggota belum terverifikasi sehingga belum dapat diajukan pinjaman.",
      });
    }

    const [aktifAnggota] = await pool.query(
      `SELECT id, kode, status FROM pinjaman_darurat
       WHERE id_pengguna = ? AND status IN ('pending', 'approved', 'disbursed')
       LIMIT 1`,
      [user.id]
    );

    if (aktifAnggota.length > 0) {
      return res.status(409).json({
        error: "Anggota masih memiliki pengajuan atau pinjaman aktif yang belum selesai.",
        existingKode: aktifAnggota[0].kode,
      });
    }

    const dueDateInput = teks(body.dueDate);
    let tanggalJatuhTempo = tanggalPlusHari(14);
    if (dueDateInput) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDateInput)) {
        return res.status(400).json({
          error: "Format tanggal jatuh tempo tidak valid (YYYY-MM-DD).",
        });
      }
      if (dueDateInput < tanggalPlusHari(0)) {
        return res.status(400).json({
          error: "Tanggal jatuh tempo tidak boleh sebelum hari ini.",
        });
      }
      tanggalJatuhTempo = dueDateInput;
    }

    const q = hitungBiaya(principal);

    const [result] = await pool.query(
      `INSERT INTO pinjaman_darurat
       (kode, id_pengguna, pokok_pinjaman, biaya_admin, jumlah_dicairkan,
        total_pengembalian, tujuan, rekening_pencairan, tanggal_jatuh_tempo, status)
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
        tanggalJatuhTempo,
      ]
    );

    await tulisLog(req.user.id, req.user.jabatan, "Ajukan Dana Darurat", "pinjaman_darurat", result.insertId, `${user.nama_lengkap} mengajukan Rp${q.principal.toLocaleString("id-ID")}.`);
    return res.status(201).json({ id: result.insertId, ...q });
  } catch (error) {
    return next(error);
  }
});

router.put("/emergency-loans/:id/status", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const status = teks(req.body?.status);
    const note = teks(req.body?.note);
    const allowed = ["pending", "approved", "disbursed", "repaid", "rejected"];

    if (!allowed.includes(status)) {
      connection.release();
      return res.status(400).json({ error: "Status dana darurat tidak valid." });
    }

    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, id_pengguna, status, pokok_pinjaman, jumlah_dicairkan
       FROM pinjaman_darurat WHERE id = ? LIMIT 1 FOR UPDATE`,
      [req.params.id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ error: "Pengajuan dana darurat tidak ditemukan." });
    }

    const current = rows[0].status;
    const idPengguna = rows[0].id_pengguna;
    const jumlahCair = angka(rows[0].jumlah_dicairkan || rows[0].pokok_pinjaman);

    if (current === status) {
      await connection.commit();
      return res.json({ id: req.params.id, status, message: "Status tidak berubah." });
    }

    if (!bisaTransisi(LOAN_TRANSITIONS, current, status)) {
      await connection.rollback();
      return res.status(400).json({
        error: `Transisi status tidak sah: ${statusLoanLabel(current)} → ${statusLoanLabel(status)}.`,
      });
    }

    /* Apakah dana pinjaman ini sudah dikreditkan? (termasuk data lama yang
       dulu dikreditkan saat status approved). */
    const [[pencairan]] = await connection.query(
      `SELECT COUNT(*) AS jumlah FROM mutasi_dompet
       WHERE id_referensi = ? AND sumber_transaksi = 'CAIR_PINJAMAN'`,
      [rows[0].id]
    );
    const sudahDikreditkan = Number(pencairan?.jumlah) > 0;

    /* Pencairan (disbursed): cek kecukupan modal SEBELUM mengubah status. */
    if (status === "disbursed" && !sudahDikreditkan) {
      const modal = await getRingkasanModalKoperasi(connection);

      if (jumlahCair > modal.kasTersedia) {
        await connection.rollback();
        return res.status(400).json({
          error: `Modal koperasi tidak mencukupi untuk mencairkan pinjaman ini. Kas tersedia Rp${Math.round(modal.kasTersedia).toLocaleString("id-ID")}.`,
        });
      }
    }

    if (status === "disbursed") {
      /* Jatuh tempo minimal 14 hari sejak dana dicairkan (WIB). */
      await connection.query(
        `UPDATE pinjaman_darurat
         SET status = ?, catatan_admin = ?,
             tanggal_jatuh_tempo = GREATEST(tanggal_jatuh_tempo, ?)
         WHERE id = ?`,
        [status, note, tanggalPlusHari(14), rows[0].id]
      );
    } else {
      await connection.query(
        `UPDATE pinjaman_darurat SET status = ?, catatan_admin = ? WHERE id = ?`,
        [status, note, rows[0].id]
      );
    }

    /* Dana benar-benar dicairkan & piutang modal bertambah saat disbursed. */
    if (status === "disbursed" && !sudahDikreditkan) {
      await kreditDompetPinjaman(
        connection,
        idPengguna,
        jumlahCair,
        rows[0].id,
        `Pencairan dana darurat ${rows[0].id} ke KoperasiPay.`
      );

      await catatKas(connection, "total_pinjaman_aktif", jumlahCair);
    }

    if (status === "rejected") {
      const [[terlanjur]] = await connection.query(
        `SELECT COALESCE(SUM(nominal), 0) AS total FROM mutasi_dompet
         WHERE id_referensi = ? AND sumber_transaksi = 'CAIR_PINJAMAN'`,
        [rows[0].id]
      );

      if (angka(terlanjur?.total) > 0) {
        const tarikKembali = await debitDompet(
          connection,
          idPengguna,
          angka(terlanjur.total),
          rows[0].id,
          `Penarikan pencairan dana darurat ${rows[0].id} dibatalkan.`
        );

        if (!tarikKembali?.ok) {
          await connection.rollback();
          return res.status(400).json({
            error:
              "Dana pencairan tidak dapat ditarik kembali karena saldo KoperasiPay anggota tidak mencukupi.",
          });
        }

        await catatKas(connection, "total_pinjaman_aktif", -angka(terlanjur.total));
      }
    }

    if (status === "repaid") {
      const [[loan]] = await connection.query(
        "SELECT total_pengembalian FROM pinjaman_darurat WHERE id = ? LIMIT 1",
        [rows[0].id]
      );
      const [[terbayar]] = await connection.query(
        `SELECT COALESCE(SUM(nominal), 0) AS total FROM mutasi_dompet
         WHERE id_referensi = ? AND arah_dana = 'KELUAR'
           AND (keterangan IS NULL OR keterangan NOT LIKE 'Denda keterlambatan%')`,
        [rows[0].id]
      );
      const sisaTagihan = Math.max(
        0,
        angka(loan?.total_pengembalian) - angka(terbayar?.total)
      );

      if (sisaTagihan > 0) {
        await catatKas(connection, "total_pinjaman_aktif", -sisaTagihan);
      }
    }

    if (["repaid", "rejected"].includes(status)) {
      const [[aktif]] = await connection.query(
        `SELECT COUNT(*) AS jumlah FROM pinjaman_darurat
         WHERE id_pengguna = ? AND status = 'disbursed'`,
        [idPengguna]
      );

      if (!Number(aktif?.jumlah)) {
        await connection.query(
          "DELETE FROM pajak_bulanan WHERE id_pengguna = ? AND status = 'unpaid'",
          [idPengguna]
        );
      }
    }

    await connection.commit();

    if (status === "disbursed") {
      await pastikanPajakBulanan(idPengguna).catch(() => {});
    }

    await tulisLog(
      req.user.id,
      req.user.jabatan,
      "Ubah Status Dana Darurat",
      "pinjaman_darurat",
      rows[0].id,
      `Status menjadi ${status}. ${note}`
    ).catch(() => {});

    return res.json({ id: req.params.id, status });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.delete("/emergency-loans/:id", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, id_pengguna, status FROM pinjaman_darurat WHERE id = ? LIMIT 1",
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pengajuan dana darurat tidak ditemukan." });
    }

    if (!["pending", "repaid", "rejected"].includes(rows[0].status)) {
      return res.status(400).json({
        error:
          "Pinjaman yang sudah disetujui/dicairkan dan belum lunas tidak dapat dihapus.",
      });
    }

    await pool.query("DELETE FROM pinjaman_darurat WHERE id = ?", [req.params.id]);

    if (rows[0]?.id_pengguna) {
      const [[aktif]] = await pool.query(
        `SELECT COUNT(*) AS jumlah FROM pinjaman_darurat
         WHERE id_pengguna = ? AND status = 'disbursed'`,
        [rows[0].id_pengguna]
      );

      if (!Number(aktif?.jumlah)) {
        await pool.query(
          "DELETE FROM pajak_bulanan WHERE id_pengguna = ? AND status = 'unpaid'",
          [rows[0].id_pengguna]
        );
      }
    }

    await tulisLog(
      req.user.id,
      req.user.jabatan,
      "Hapus Dana Darurat",
      "pinjaman_darurat",
      Number(req.params.id),
      `Pengajuan dana darurat #${req.params.id} (${rows[0].status}) dihapus.`
    );
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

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

router.delete("/logs/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID log tidak valid." });
    }

    const [result] = await pool.query("DELETE FROM log_aktivitas WHERE id = ?", [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Log tidak ditemukan." });
    }

    return res.json({ ok: true, id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/logs", async (req, res, next) => {
  try {
    const punyaIds = Array.isArray(req.body?.ids);

    if (punyaIds) {
      const ids = req.body.ids
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item > 0);

      if (ids.length === 0) {
        return res.status(400).json({
          error: "Pilih minimal satu log yang ingin dihapus.",
        });
      }

      const [result] = await pool.query(
        "DELETE FROM log_aktivitas WHERE id IN (?)",
        [ids]
      );
      return res.json({ ok: true, dihapus: result.affectedRows });
    }

    const [result] = await pool.query("DELETE FROM log_aktivitas");
    return res.json({ ok: true, dihapus: result.affectedRows });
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

    if (password.length > 72) {
      return res.status(400).json({ error: "Kata sandi maksimal 72 karakter." });
    }

    const hash = await bcrypt.hash(password, 10);
    const nik = String(Date.now()).slice(-10) + String(crypto.randomInt(100000, 999999));

    const [result] = await pool.query(
      `INSERT INTO pengguna
        (id_eksternal, nama_lengkap, email, kata_sandi, no_hp, peran,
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

    await pool.query(
      `INSERT INTO dompet
        (id_pengguna, saldo_aktif, saldo_tertahan, uang_jaminan, simpanan_wajib, tunggakan_iuran)
       VALUES (?, 0, 0, 0, 0, 0)`,
      [result.insertId]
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

    if (String(body.password || "").length > 72) {
      return res.status(400).json({ error: "Kata sandi maksimal 72 karakter." });
    }

    if (String(body.password || "").length >= 8) {
      fields.push("kata_sandi = ?");
      values.push(await bcrypt.hash(body.password, 10));
    }

    values.push(req.params.id);

    await pool.query(
      `UPDATE pengguna SET ${fields.join(", ")}
        WHERE id_eksternal = ? AND peran IN ('admin_aplikasi', 'kepala_koperasi')`,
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
    if (req.params.id === req.user.id_eksternal) {
      return res.status(400).json({ error: "Anda tidak dapat menghapus akun yang sedang digunakan." });
    }

    const [rows] = await pool.query(
      `SELECT id, peran FROM pengguna
        WHERE id_eksternal = ? AND dihapus_pada IS NULL LIMIT 1`,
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
