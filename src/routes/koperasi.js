const express = require("express");
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const pool = require("../config/db");
const requireAuth = require("../middleware/auth");
const {
  formatTanggalIndo,
  formatWaktuIndo,
  toIso,
  statusAnggota,
  statusAnggotaDb,
  statusPay,
  statusPayDb,
} = require("../utils/format");

const router = express.Router();

router.use(requireAuth);

/* UTILITAS UMUM */

const uuid = () => crypto.randomUUID();

const nowLocal = () =>
  new Date(Date.now() + 7 * 60 * 60 * 1000);

const tanggalHariIni = () => nowLocal().toISOString().slice(0, 10);

const angka = (value) => Number(value || 0);

const toDateOnly = (value) => {
  const text = String(value || "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : tanggalHariIni();
};

function mapProfile(user) {
  return {
    nama: user.nama_lengkap,
    email: user.email,
    telepon: user.no_hp || "",
    role: user.jabatan || "Administrator",
    status: user.status_verifikasi === "DIBLOKIR" ? "Nonaktif" : "Aktif",
  };
}

function mapAdmin(row) {
  return {
    id: row.external_id,
    nama: row.nama_lengkap,
    email: row.email,
    role:
      row.jabatan ||
      (row.peran === "kepala_koperasi"
        ? "Ketua Koperasi"
        : "Administrator"),
    status:
      row.status_verifikasi === "TERVERIFIKASI"
        ? "Aktif"
        : row.status_verifikasi === "DIBLOKIR"
        ? "Nonaktif"
        : "Menunggu",
  };
}

async function getAnggota() {
  const [rows] = await pool.query(
    `SELECT external_id AS id, nama_lengkap AS nama,
            COALESCE(nim, '') AS nim, email,
            COALESCE(program_studi, '') AS prodi,
            no_hp AS telepon, status_verifikasi, dibuat_pada
       FROM pengguna
      WHERE peran = 'anggota' AND dihapus_pada IS NULL
      ORDER BY id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    nama: row.nama,
    nim: row.nim,
    email: row.email,
    prodi: row.prodi,
    telepon: row.telepon,
    status: statusAnggota(row.status_verifikasi),
    tanggal: formatTanggalIndo(row.dibuat_pada),
  }));
}

async function getAdmins() {
  const [rows] = await pool.query(
    `SELECT external_id, nama_lengkap, email, jabatan, peran,
            status_verifikasi
       FROM pengguna
      WHERE peran IN ('admin_aplikasi', 'kepala_koperasi')
        AND dihapus_pada IS NULL
      ORDER BY FIELD(peran, 'kepala_koperasi', 'admin_aplikasi'), id`
  );

  return rows.map(mapAdmin);
}

async function getSimpanan() {
  const [rows] = await pool.query(
    `SELECT s.external_id AS id, p.external_id AS anggotaId,
            p.nama_lengkap AS nama, COALESCE(p.nim, '') AS nim,
            s.jenis, s.nominal, s.tanggal,
            COALESCE(s.keterangan, '') AS keterangan
       FROM simpanan_anggota s
       JOIN pengguna p ON p.id = s.id_pengguna
      WHERE s.dihapus_pada IS NULL
      ORDER BY s.tanggal DESC, s.id DESC`
  );

  return rows.map((row) => ({
    ...row,
    tanggal: String(row.tanggal).slice(0, 10),
    nominal: angka(row.nominal),
  }));
}

async function getTransaksiPay() {
  const [rows] = await pool.query(
    `SELECT ps.external_id AS id, p.external_id AS anggotaId,
            p.nama_lengkap AS nama, COALESCE(p.nim, '') AS nim,
            ps.jenis_pengajuan, ps.nominal_pengajuan,
            ps.status, COALESCE(ps.metode, 'Transfer Bank') AS metode,
            ps.dibuat_pada
       FROM pengajuan_saldo ps
       JOIN pengguna p ON p.id = ps.id_pengguna
      WHERE ps.dihapus_pada IS NULL
      ORDER BY ps.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    anggotaId: row.anggotaId,
    nama: row.nama,
    nim: row.nim,
    jenis: row.jenis_pengajuan === "TOPUP" ? "Top Up" : "Tarik Saldo",
    nominal: angka(row.nominal_pengajuan),
    metode: row.metode,
    status: statusPay(row.status),
    tanggal: formatWaktuIndo(row.dibuat_pada),
  }));
}

async function getPinjaman() {
  const [rows] = await pool.query(
    `SELECT pj.external_id AS id, p.external_id AS anggotaId,
            p.nama_lengkap AS nama, COALESCE(p.nim, '') AS nim,
            COALESCE(pj.jenis_pinjaman, 'Dana Darurat') AS jenis,
            pj.pokok_pinjaman, pj.tenor_bulan,
            pj.tujuan_pinjaman AS tujuan,
            COALESCE(pj.status_ui, 'Menunggu') AS status_ui,
            COALESCE(pj.alasan_penolakan, '') AS alasan_penolakan,
            pj.waktu_dicairkan, pj.dibuat_pada
       FROM pinjaman pj
       JOIN pengguna p ON p.id = pj.id_peminjam
      WHERE pj.dihapus_pada IS NULL
      ORDER BY pj.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    anggotaId: row.anggotaId,
    nama: row.nama,
    nim: row.nim,
    jenis: row.jenis,
    nominal: angka(row.pokok_pinjaman),
    tenor: Number(row.tenor_bulan),
    tujuan: row.tujuan,
    tanggal: formatTanggalIndo(row.dibuat_pada),
    status: row.status_ui,
    alasanPenolakan: row.alasan_penolakan,
    tanggalPencairan: row.waktu_dicairkan
      ? toIso(row.waktu_dicairkan)
      : null,
  }));
}

async function getProduk() {
  const [rows] = await pool.query(
    `SELECT pr.external_id AS id, l.external_id AS lapakId,
            pr.nama_produk AS nama, COALESCE(l.nama_lapak, '') AS lapak,
            pr.harga, pr.stok, pr.status
       FROM produk_marketplace pr
       LEFT JOIN lapak l ON l.id = pr.id_lapak
      WHERE pr.dihapus_pada IS NULL
      ORDER BY pr.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    lapakId: row.lapakId,
    nama: row.nama,
    lapak: row.lapak,
    harga: angka(row.harga),
    stok: Number(row.stok),
    status: row.status === "AKTIF" ? "Aktif" : "Nonaktif",
  }));
}

async function getLapak() {
  const [rows] = await pool.query(
    `SELECT l.external_id AS id, p.external_id AS anggotaId,
            l.nama_lapak AS nama, p.nama_lengkap AS pemilik,
            COALESCE(p.nim, '') AS nim, l.status
       FROM lapak l
       JOIN pengguna p ON p.id = l.id_pengguna
      WHERE l.dihapus_pada IS NULL
      ORDER BY l.id DESC`
  );

  return rows.map((row) => ({
    id: row.id,
    anggotaId: row.anggotaId,
    nama: row.nama,
    pemilik: row.pemilik,
    nim: row.nim,
    status: row.status,
  }));
}

async function getPesanan() {
  const [rows] = await pool.query(
    `SELECT ps.external_id AS id, p.external_id AS pembeliId,
            p.nama_lengkap AS pembeli, COALESCE(p.nim, '') AS nimPembeli,
            pr.external_id AS produkId,
            COALESCE(d.nama_produk_saat_beli, '') AS produk,
            COALESCE(l.nama_lapak, '') AS lapak,
            COALESCE(d.jumlah, 0) AS jumlah,
            ps.total_bayar, ps.escrow_status, ps.status,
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
    id: row.id,
    pembeliId: row.pembeliId,
    pembeli: row.pembeli,
    nimPembeli: row.nimPembeli,
    produkId: row.produkId,
    produk: row.produk,
    lapak: row.lapak,
    jumlah: Number(row.jumlah),
    total: angka(row.total_bayar),
    escrow: row.escrow_status,
    status:
      row.status === "SELESAI"
        ? "Selesai"
        : row.status === "DIBATALKAN"
        ? "Dibatalkan"
        : row.status === "SENGKETA"
        ? "Sengketa"
        : row.status === "DIKEMBALIKAN"
        ? "Dikembalikan"
        : "Diproses",
    tanggal: formatWaktuIndo(row.dibuat_pada),
  }));
}

async function getRiwayat() {
  const [rows] = await pool.query(
    `SELECT external_id AS id, nama, nim, jenis, nominal, tanggal,
            status, COALESCE(keterangan, '') AS keterangan
       FROM riwayat_transaksi
      WHERE dihapus_pada IS NULL
      ORDER BY tanggal DESC, id DESC`
  );

  return rows.map((row) => ({
    ...row,
    tanggal: String(row.tanggal).slice(0, 10),
    nominal: angka(row.nominal),
  }));
}

async function getLogs() {
  const [rows] = await pool.query(
    `SELECT l.external_id AS id, COALESCE(p.nama_lengkap, 'Admin') AS admin,
            l.peran_pelaku, l.nama_tabel, l.jenis_aksi,
            COALESCE(l.keterangan, '') AS keterangan, l.status, l.dibuat_pada
       FROM log_aktivitas l
       LEFT JOIN pengguna p ON p.id = l.id_pelaku
      ORDER BY l.id DESC`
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

async function getSystem() {
  const [rows] = await pool.query(
    `SELECT nama_koperasi, institusi, email, telepon, alamat,
            simpanan_pokok, simpanan_wajib
       FROM pengaturan_sistem WHERE id = 1 LIMIT 1`
  );

  if (rows.length === 0) {
    return {
      namaKoperasi: "KoperasiKita",
      institusi: "",
      email: "",
      telepon: "",
      alamat: "",
      simpananPokok: "",
      simpananWajib: "",
    };
  }

  const row = rows[0];

  return {
    namaKoperasi: row.nama_koperasi,
    institusi: row.institusi || "",
    email: row.email || "",
    telepon: row.telepon || "",
    alamat: row.alamat || "",
    simpananPokok: String(angka(row.simpanan_pokok)),
    simpananWajib: String(angka(row.simpanan_wajib)),
  };
}

async function cariPengguna(externalId) {
  if (!externalId) return null;

  const [rows] = await pool.query(
    `SELECT id, external_id, nama_lengkap, nim, email, no_hp,
            program_studi, status_verifikasi
       FROM pengguna
      WHERE external_id = ? AND dihapus_pada IS NULL
      LIMIT 1`,
    [externalId]
  );

  return rows[0] || null;
}

async function pastikanDompet(idPengguna, connection = pool) {
  await connection.query(
    `INSERT INTO dompet (id_pengguna) VALUES (?)
     ON DUPLICATE KEY UPDATE id_pengguna = id_pengguna`,
    [idPengguna]
  );
}

async function sinkronSimpananWajib(idPengguna) {
  await pool.query(
    `UPDATE dompet
        SET simpanan_wajib = (
          SELECT COALESCE(SUM(nominal), 0)
            FROM simpanan_anggota
           WHERE id_pengguna = ?
             AND jenis = 'Simpanan Wajib'
             AND dihapus_pada IS NULL
        )
      WHERE id_pengguna = ?`,
    [idPengguna, idPengguna]
  );
}

async function buatNikUnik() {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const nik =
      String(Date.now()).slice(-10) +
      String(crypto.randomInt(100000, 999999));

    const [rows] = await pool.query(
      "SELECT id FROM pengguna WHERE nik = ? LIMIT 1",
      [nik]
    );

    if (rows.length === 0) return nik;
  }

  throw new Error("Gagal membuat NIK unik.");
}

/* BOOTSTRAP SELURUH DATA */

router.get("/bootstrap", async (req, res, next) => {
  try {
    const [
      anggota,
      simpanan,
      transaksiPay,
      pinjaman,
      produk,
      lapak,
      pesanan,
      riwayat,
      logs,
      admins,
      system,
    ] = await Promise.all([
      getAnggota(),
      getSimpanan(),
      getTransaksiPay(),
      getPinjaman(),
      getProduk(),
      getLapak(),
      getPesanan(),
      getRiwayat(),
      getLogs(),
      getAdmins(),
      getSystem(),
    ]);

    return res.json({
      anggota,
      simpanan,
      transaksiPay,
      pinjaman,
      produk,
      lapak,
      pesanan,
      riwayat,
      logs,
      admins,
      profile: mapProfile(req.user),
      system,
    });
  } catch (error) {
    return next(error);
  }
});

/* ================= ANGGOTA ================= */

router.post("/anggota", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = String(body.nama || "").trim();
    const nim = String(body.nim || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const prodi = String(body.prodi || "").trim();
    const telepon = String(body.telepon || "").trim();

    if (!nama || !nim || !email || !prodi || !telepon) {
      return res.status(400).json({ error: "Lengkapi seluruh data anggota." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM pengguna
        WHERE dihapus_pada IS NULL
          AND (email = ? OR nim = ? OR no_hp = ?)
        LIMIT 1`,
      [email, nim, telepon]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "NIM, email, atau nomor HP sudah terdaftar." });
    }

    const nik = await buatNikUnik();
    const password = await bcrypt.hash(uuid(), 10);
    const statusDb = statusAnggotaDb(body.status || "Menunggu");

    const [result] = await pool.query(
      `INSERT INTO pengguna
        (external_id, nama_lengkap, email, kata_sandi, no_hp, peran,
         kategori_akun, nik, nim, program_studi, status_verifikasi,
         tanggal_terverifikasi)
       VALUES (?, ?, ?, ?, ?, 'anggota', 'mahasiswa', ?, ?, ?, ?,
               ${statusDb === "TERVERIFIKASI" ? "NOW()" : "NULL"})`,
      [
        body.id || uuid(),
        nama,
        email,
        password,
        telepon,
        nik,
        nim,
        prodi,
        statusDb,
      ]
    );

    await pastikanDompet(result.insertId);

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/anggota/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const [rows] = await pool.query(
      `SELECT id FROM pengguna
        WHERE external_id = ? AND peran = 'anggota' AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Anggota tidak ditemukan." });
    }

    const internalId = rows[0].id;
    const nama = String(body.nama || "").trim();
    const nim = String(body.nim || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const prodi = String(body.prodi || "").trim();
    const telepon = String(body.telepon || "").trim();
    const statusDb = statusAnggotaDb(body.status || "Menunggu");

    const [duplikat] = await pool.query(
      `SELECT id FROM pengguna
        WHERE id <> ? AND dihapus_pada IS NULL
          AND (email = ? OR nim = ? OR no_hp = ?)
        LIMIT 1`,
      [internalId, email, nim, telepon]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "NIM, email, atau nomor HP sudah terdaftar." });
    }

    await pool.query(
      `UPDATE pengguna
          SET nama_lengkap = ?, nim = ?, email = ?, program_studi = ?,
              no_hp = ?, status_verifikasi = ?,
              tanggal_terverifikasi = CASE
                WHEN ? = 'TERVERIFIKASI' THEN COALESCE(tanggal_terverifikasi, NOW())
                ELSE NULL
              END
        WHERE id = ?`,
      [nama, nim, email, prodi, telepon, statusDb, statusDb, internalId]
    );

    await pastikanDompet(internalId);

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/anggota/:id", async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE pengguna SET dihapus_pada = NOW()
        WHERE external_id = ? AND peran = 'anggota'`,
      [req.params.id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= SIMPANAN ================= */

router.post("/simpanan", async (req, res, next) => {
  try {
    const body = req.body || {};
    const pengguna = await cariPengguna(body.anggotaId);
    const nominal = angka(body.nominal);

    if (!pengguna) {
      return res.status(400).json({ error: "Anggota tidak ditemukan." });
    }

    if (nominal <= 0) {
      return res.status(400).json({ error: "Nominal simpanan tidak valid." });
    }

    const jenisValid = [
      "Simpanan Pokok",
      "Simpanan Wajib",
      "Simpanan Sukarela",
    ];

    if (!jenisValid.includes(body.jenis)) {
      return res.status(400).json({ error: "Jenis simpanan tidak valid." });
    }

    await pool.query(
      `INSERT INTO simpanan_anggota
        (external_id, id_pengguna, jenis, nominal, tanggal, keterangan)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        body.id || uuid(),
        pengguna.id,
        body.jenis,
        nominal,
        toDateOnly(body.tanggal),
        String(body.keterangan || ""),
      ]
    );

    await sinkronSimpananWajib(pengguna.id);

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/simpanan/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const [rows] = await pool.query(
      `SELECT id, id_pengguna FROM simpanan_anggota
        WHERE external_id = ? AND dihapus_pada IS NULL LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Simpanan tidak ditemukan." });
    }

    const nominal = angka(body.nominal);

    if (nominal <= 0) {
      return res.status(400).json({ error: "Nominal simpanan tidak valid." });
    }

    await pool.query(
      `UPDATE simpanan_anggota
          SET jenis = ?, nominal = ?, tanggal = ?, keterangan = ?
        WHERE id = ?`,
      [
        body.jenis,
        nominal,
        toDateOnly(body.tanggal),
        String(body.keterangan || ""),
        rows[0].id,
      ]
    );

    await sinkronSimpananWajib(rows[0].id_pengguna);

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/simpanan/:id", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, id_pengguna FROM simpanan_anggota
        WHERE external_id = ? AND dihapus_pada IS NULL LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Simpanan tidak ditemukan." });
    }

    await pool.query(
      "UPDATE simpanan_anggota SET dihapus_pada = NOW() WHERE id = ?",
      [rows[0].id]
    );

    await sinkronSimpananWajib(rows[0].id_pengguna);

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= KOPERASIPAY ================= */

router.post("/transaksi-pay", async (req, res, next) => {
  try {
    const body = req.body || {};
    const pengguna = await cariPengguna(body.anggotaId);
    const nominal = angka(body.nominal);
    const jenis = body.jenis === "Tarik Saldo" ? "TARIK_SALDO" : "TOPUP";

    if (!pengguna) {
      return res.status(400).json({ error: "Anggota tidak ditemukan." });
    }

    if (nominal <= 0) {
      return res.status(400).json({ error: "Nominal transaksi tidak valid." });
    }

    await pastikanDompet(pengguna.id);

    await pool.query(
      `INSERT INTO pengajuan_saldo
        (kode_pengajuan, external_id, id_pengguna, jenis_pengajuan,
         nominal_pengajuan, nominal_bersih, metode, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'MENUNGGU')`,
      [
        "KP-" + uuid().slice(0, 8).toUpperCase(),
        body.id || uuid(),
        pengguna.id,
        jenis,
        nominal,
        nominal,
        String(body.metode || "Transfer Bank"),
      ]
    );

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/transaksi-pay/:id", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query(
      `SELECT id, id_pengguna, jenis_pengajuan, nominal_pengajuan, status
         FROM pengajuan_saldo
        WHERE external_id = ? AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Transaksi tidak ditemukan." });
    }

    const transaksi = rows[0];
    const statusBaru = statusPayDb(req.body?.status || "Menunggu");

    await connection.beginTransaction();

    if (transaksi.status === "MENUNGGU" && statusBaru === "DISETUJUI") {
      await pastikanDompet(transaksi.id_pengguna, connection);

      const [dompetRows] = await connection.query(
        `SELECT id, saldo_aktif FROM dompet
          WHERE id_pengguna = ? LIMIT 1 FOR UPDATE`,
        [transaksi.id_pengguna]
      );

      const dompet = dompetRows[0];
      const nominal = angka(transaksi.nominal_pengajuan);
      const sebelum = angka(dompet.saldo_aktif);
      const masuk = transaksi.jenis_pengajuan === "TOPUP";
      const sesudah = masuk ? sebelum + nominal : sebelum - nominal;

      if (sesudah < 0) {
        await connection.rollback();
        return res.status(400).json({ error: "Saldo anggota tidak mencukupi." });
      }

      await connection.query(
        "UPDATE dompet SET saldo_aktif = ? WHERE id = ?",
        [sesudah, dompet.id]
      );

      await connection.query(
        `INSERT INTO mutasi_dompet
          (kode_mutasi, id_dompet, jenis_kantong, arah_dana, nominal,
           saldo_sebelum, saldo_sesudah, sumber_transaksi, id_referensi,
           keterangan)
         VALUES (?, ?, 'SALDO_AKTIF', ?, ?, ?, ?, ?, ?, ?)`,
        [
          "MUT-" + uuid().slice(0, 12).toUpperCase(),
          dompet.id,
          masuk ? "MASUK" : "KELUAR",
          nominal,
          sebelum,
          sesudah,
          masuk ? "TOPUP" : "TARIK_SALDO",
          transaksi.id,
          `Transaksi ${transaksi.jenis_pengajuan} disetujui admin.`,
        ]
      );
    }

    await connection.query(
      `UPDATE pengajuan_saldo
          SET status = ?, diverifikasi_oleh = ?, waktu_verifikasi = NOW(),
              metode = COALESCE(?, metode)
        WHERE id = ?`,
      [
        statusBaru,
        req.user.id,
        req.body?.metode || null,
        transaksi.id,
      ]
    );

    await connection.commit();

    return res.json({ id: req.params.id });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.delete("/transaksi-pay/:id", async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE pengajuan_saldo SET dihapus_pada = NOW() WHERE external_id = ?",
      [req.params.id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= PINJAMAN ================= */

router.post("/pinjaman", async (req, res, next) => {
  try {
    const body = req.body || {};
    const pengguna = await cariPengguna(body.anggotaId);
    const nominal = angka(body.nominal);
    const tenor = Number(body.tenor);

    if (!pengguna) {
      return res.status(400).json({ error: "Anggota tidak ditemukan." });
    }

    if (nominal <= 0 || !Number.isInteger(tenor) || tenor <= 0) {
      return res.status(400).json({ error: "Data pinjaman tidak valid." });
    }

    const [tiers] = await pool.query(
      `SELECT id, bunga_per_bulan, batas_maksimal_denda
         FROM tingkat_pinjaman
        WHERE ? BETWEEN plafon_minimal AND plafon_maksimal
          AND tenor_maksimal_bulan >= ?
          AND dihapus_pada IS NULL
        ORDER BY level_tier ASC LIMIT 1`,
      [nominal, tenor]
    );

    if (tiers.length === 0) {
      return res.status(400).json({
        error: "Nominal atau tenor melebihi batas tier pinjaman yang tersedia.",
      });
    }

    const tier = tiers[0];
    const bunga = angka(tier.bunga_per_bulan);
    const totalBunga = (nominal * bunga * tenor) / 100;

    await pool.query(
      `INSERT INTO pinjaman
        (kode_pinjaman, external_id, id_peminjam, id_tier, pokok_pinjaman,
         tenor_bulan, persentase_bunga, total_bunga, total_harus_dibayar,
         batas_maksimal_denda, tujuan_pinjaman, status, jenis_pinjaman,
         status_ui)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'MENUNGGU_PERSETUJUAN',
               ?, 'Menunggu')`,
      [
        "PJ-" + uuid().slice(0, 8).toUpperCase(),
        body.id || uuid(),
        pengguna.id,
        tier.id,
        nominal,
        tenor,
        bunga,
        totalBunga,
        nominal + totalBunga,
        (nominal + totalBunga) * 0.1,
        String(body.tujuan || ""),
        String(body.jenis || "Dana Darurat"),
      ]
    );

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/pinjaman/:id", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const [rows] = await connection.query(
      `SELECT pj.id, pj.id_peminjam, pj.pokok_pinjaman, pj.tenor_bulan,
              pj.persentase_bunga, pj.total_bunga, pj.status_ui,
              pj.total_harus_dibayar
         FROM pinjaman pj
        WHERE pj.external_id = ? AND pj.dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Pinjaman tidak ditemukan." });
    }

    const pinjaman = rows[0];
    const statusUi = String(req.body?.status || pinjaman.status_ui);
    const alasan = String(req.body?.alasanPenolakan || "");

    let statusDb = "MENUNGGU_PERSETUJUAN";

    if (statusUi === "Aktif") statusDb = "AKTIF";
    else if (statusUi === "Ditolak") statusDb = "DITOLAK";
    else if (statusUi === "Lunas") statusDb = "LUNAS_TEPAT_WAKTU";

    await connection.beginTransaction();

    await connection.query(
      `UPDATE pinjaman
          SET status_ui = ?, status = ?,
              alasan_penolakan = CASE WHEN ? = 'Ditolak' THEN ? ELSE alasan_penolakan END,
              disetujui_oleh = CASE WHEN ? IN ('Disetujui', 'Aktif')
                                    THEN ? ELSE disetujui_oleh END,
              waktu_disetujui = CASE WHEN ? IN ('Disetujui', 'Aktif')
                                     THEN COALESCE(waktu_disetujui, NOW())
                                     ELSE waktu_disetujui END,
              waktu_dicairkan = CASE WHEN ? = 'Aktif'
                                     THEN COALESCE(waktu_dicairkan, NOW())
                                     ELSE waktu_dicairkan END
        WHERE id = ?`,
      [
        statusUi,
        statusDb,
        statusUi,
        alasan,
        statusUi,
        req.user.id,
        statusUi,
        statusUi,
        pinjaman.id,
      ]
    );

    /* BUAT JADWAL CICILAN SAAT PENCAIRAN */

    if (statusUi === "Aktif") {
      const [cicilan] = await connection.query(
        `SELECT id FROM cicilan_pinjaman
          WHERE id_pinjaman = ? AND dihapus_pada IS NULL LIMIT 1`,
        [pinjaman.id]
      );

      if (cicilan.length === 0) {
        const tenor = Number(pinjaman.tenor_bulan);
        const pokokPerBulan = angka(pinjaman.pokok_pinjaman) / tenor;
        const bungaPerBulan = angka(pinjaman.total_bunga) / tenor;
        const mulai = nowLocal();

        for (let i = 1; i <= tenor; i += 1) {
          const jatuhTempo = new Date(mulai);
          jatuhTempo.setMonth(jatuhTempo.getMonth() + i);

          const tenggang = new Date(jatuhTempo);
          tenggang.setDate(tenggang.getDate() + 3);

          await connection.query(
            `INSERT INTO cicilan_pinjaman
              (id_pinjaman, cicilan_ke, tanggal_jatuh_tempo,
               akhir_masa_tenggang, tagihan_pokok, tagihan_bunga)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              pinjaman.id,
              i,
              jatuhTempo.toISOString().slice(0, 10),
              tenggang.toISOString().slice(0, 10),
              pokokPerBulan,
              bungaPerBulan,
            ]
          );
        }
      }
    }

    await connection.commit();

    return res.json({ id: req.params.id });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.delete("/pinjaman/:id", async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE pinjaman SET dihapus_pada = NOW() WHERE external_id = ?",
      [req.params.id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= LAPAK ================= */

router.post("/lapak", async (req, res, next) => {
  try {
    const body = req.body || {};
    const pengguna = await cariPengguna(body.anggotaId);

    if (!pengguna) {
      return res.status(400).json({ error: "Pemilik lapak tidak ditemukan." });
    }

    await pool.query(
      `INSERT INTO lapak (external_id, id_pengguna, nama_lapak, status)
       VALUES (?, ?, ?, ?)`,
      [
        body.id || uuid(),
        pengguna.id,
        String(body.nama || "").trim(),
        body.status === "Nonaktif" ? "Nonaktif" : "Aktif",
      ]
    );

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/lapak/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const pengguna = await cariPengguna(body.anggotaId);

    if (!pengguna) {
      return res.status(400).json({ error: "Pemilik lapak tidak ditemukan." });
    }

    await pool.query(
      `UPDATE lapak
          SET id_pengguna = ?, nama_lapak = ?, status = ?
        WHERE external_id = ? AND dihapus_pada IS NULL`,
      [
        pengguna.id,
        String(body.nama || "").trim(),
        body.status === "Nonaktif" ? "Nonaktif" : "Aktif",
        req.params.id,
      ]
    );

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/lapak/:id", async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE lapak SET dihapus_pada = NOW() WHERE external_id = ?",
      [req.params.id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= PRODUK ================= */

router.post("/produk", async (req, res, next) => {
  try {
    const body = req.body || {};
    const [lapakRows] = await pool.query(
      `SELECT id, id_pengguna FROM lapak
        WHERE external_id = ? AND dihapus_pada IS NULL LIMIT 1`,
      [body.lapakId]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak tidak ditemukan." });
    }

    const harga = angka(body.harga);
    const stok = Number(body.stok);

    if (harga <= 0 || stok < 0) {
      return res.status(400).json({ error: "Harga atau stok produk tidak valid." });
    }

    await pool.query(
      `INSERT INTO produk_marketplace
        (external_id, id_penjual, id_lapak, kategori, nama_produk,
         harga, satuan_harga, stok, status)
       VALUES (?, ?, ?, 'MAKANAN_PRODUK', ?, ?, 'PER_ITEM', ?, ?)`,
      [
        body.id || uuid(),
        lapakRows[0].id_pengguna,
        lapakRows[0].id,
        String(body.nama || "").trim(),
        harga,
        stok,
        body.status === "Nonaktif" ? "DIARSIPKAN" : "AKTIF",
      ]
    );

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/produk/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const [lapakRows] = await pool.query(
      `SELECT id, id_pengguna FROM lapak
        WHERE external_id = ? AND dihapus_pada IS NULL LIMIT 1`,
      [body.lapakId]
    );

    if (lapakRows.length === 0) {
      return res.status(400).json({ error: "Lapak tidak ditemukan." });
    }

    await pool.query(
      `UPDATE produk_marketplace
          SET id_penjual = ?, id_lapak = ?, nama_produk = ?,
              harga = ?, stok = ?, status = ?
        WHERE external_id = ? AND dihapus_pada IS NULL`,
      [
        lapakRows[0].id_pengguna,
        lapakRows[0].id,
        String(body.nama || "").trim(),
        angka(body.harga),
        Number(body.stok),
        body.status === "Nonaktif" ? "DIARSIPKAN" : "AKTIF",
        req.params.id,
      ]
    );

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/produk/:id", async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE produk_marketplace SET dihapus_pada = NOW() WHERE external_id = ?",
      [req.params.id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= PESANAN ================= */

router.post("/pesanan", async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const body = req.body || {};
    const pembeli = await cariPengguna(body.pembeliId);

    if (!pembeli) {
      return res.status(400).json({ error: "Pembeli tidak ditemukan." });
    }

    const [produkRows] = await connection.query(
      `SELECT pr.id, pr.id_penjual, pr.nama_produk, pr.harga
         FROM produk_marketplace pr
        WHERE pr.external_id = ? AND pr.dihapus_pada IS NULL
        LIMIT 1`,
      [body.produkId]
    );

    if (produkRows.length === 0) {
      return res.status(400).json({ error: "Produk tidak ditemukan." });
    }

    const produk = produkRows[0];
    const jumlah = Number(body.jumlah);

    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return res.status(400).json({ error: "Jumlah pesanan tidak valid." });
    }

    const subtotal = angka(produk.harga) * jumlah;

    await connection.beginTransaction();

    const [order] = await connection.query(
      `INSERT INTO pesanan_marketplace
        (kode_pesanan, external_id, id_pembeli, id_penjual, total_bayar,
         komisi_koperasi, status, escrow_status)
       VALUES (?, ?, ?, ?, ?, 0, 'DIBAYAR_TERTAHAN', ?)`,
      [
        body.id || "KP-" + uuid().slice(0, 8).toUpperCase(),
        body.id || uuid(),
        pembeli.id,
        produk.id_penjual,
        subtotal,
        body.escrow === "Diteruskan" ? "Diteruskan" : "Ditahan",
      ]
    );

    await connection.query(
      `INSERT INTO detail_pesanan_marketplace
        (id_pesanan, id_produk, nama_produk_saat_beli,
         harga_satuan_saat_beli, jumlah, subtotal)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        order.insertId,
        produk.id,
        produk.nama_produk,
        angka(produk.harga),
        jumlah,
        subtotal,
      ]
    );

    await connection.commit();

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    await connection.rollback().catch(() => {});
    return next(error);
  } finally {
    connection.release();
  }
});

router.put("/pesanan/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const statusMap = {
      Diproses: "DIPROSES",
      Selesai: "SELESAI",
      Dibatalkan: "DIBATALKAN",
      Sengketa: "SENGKETA",
      Dikembalikan: "DIKEMBALIKAN",
    };

    const statusDb = statusMap[body.status] || "DIPROSES";
    const escrow = String(body.escrow || "Ditahan");

    await pool.query(
      `UPDATE pesanan_marketplace
          SET status = ?, escrow_status = ?,
              waktu_selesai = CASE WHEN ? = 'SELESAI'
                                   THEN COALESCE(waktu_selesai, NOW())
                                   ELSE waktu_selesai END
        WHERE external_id = ? AND dihapus_pada IS NULL`,
      [statusDb, escrow, statusDb, req.params.id]
    );

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/pesanan/:id", async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE pesanan_marketplace SET dihapus_pada = NOW() WHERE external_id = ?",
      [req.params.id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= RIWAYAT TRANSAKSI ================= */

router.post("/riwayat", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nominal = angka(body.nominal);

    if (!String(body.nama || "").trim() || nominal <= 0) {
      return res.status(400).json({ error: "Data riwayat tidak valid." });
    }

    const [rows] = await pool.query(
      `SELECT id FROM pengguna
        WHERE nim = ? AND dihapus_pada IS NULL LIMIT 1`,
      [String(body.nim || "").trim()]
    );

    const status = ["Berhasil", "Diproses", "Ditolak"].includes(body.status)
      ? body.status
      : "Berhasil";

    await pool.query(
      `INSERT INTO riwayat_transaksi
        (external_id, id_pengguna, nama, nim, jenis, nominal, tanggal,
         status, keterangan)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        body.id || "TRX-" + uuid().slice(0, 8).toUpperCase(),
        rows[0]?.id || null,
        String(body.nama).trim(),
        String(body.nim || "-").trim(),
        String(body.jenis || "Top Up"),
        nominal,
        toDateOnly(body.tanggal),
        status,
        String(body.keterangan || ""),
      ]
    );

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/riwayat/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nominal = angka(body.nominal);

    if (nominal <= 0) {
      return res.status(400).json({ error: "Nominal riwayat tidak valid." });
    }

    await pool.query(
      `UPDATE riwayat_transaksi
          SET nama = ?, nim = ?, jenis = ?, nominal = ?, tanggal = ?,
              status = ?, keterangan = ?
        WHERE external_id = ? AND dihapus_pada IS NULL`,
      [
        String(body.nama || "").trim(),
        String(body.nim || "-").trim(),
        String(body.jenis || "Top Up"),
        nominal,
        toDateOnly(body.tanggal),
        ["Berhasil", "Diproses", "Ditolak"].includes(body.status)
          ? body.status
          : "Berhasil",
        String(body.keterangan || ""),
        req.params.id,
      ]
    );

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/riwayat/:id", async (req, res, next) => {
  try {
    await pool.query(
      "UPDATE riwayat_transaksi SET dihapus_pada = NOW() WHERE external_id = ?",
      [req.params.id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= AUDIT LOG ================= */

router.post("/logs", async (req, res, next) => {
  try {
    const body = req.body || {};
    const id = body.id || "LOG-" + uuid().slice(0, 8).toUpperCase();

    await pool.query(
      `INSERT INTO log_aktivitas
        (external_id, id_pelaku, peran_pelaku, jenis_aksi, nama_tabel,
         id_data, keterangan, status)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
      [
        id,
        req.user.id,
        body.role || req.user.jabatan || req.user.peran,
        String(body.aktivitas || "Aktivitas"),
        String(body.modul || "Umum"),
        String(body.keterangan || ""),
        String(body.status || "Berhasil"),
      ]
    );

    return res.status(201).json({
      id,
      admin: req.user.nama_lengkap,
      role: body.role || req.user.jabatan || req.user.peran,
      waktu: new Date().toISOString(),
      modul: String(body.modul || "Umum"),
      aktivitas: String(body.aktivitas || "Aktivitas"),
      keterangan: String(body.keterangan || ""),
      status: String(body.status || "Berhasil"),
    });
  } catch (error) {
    return next(error);
  }
});

/* ================= PROFIL ================= */

router.put("/profile", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = String(body.nama || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const telepon = String(body.telepon || "").trim();

    if (!nama || !email) {
      return res.status(400).json({ error: "Nama dan email wajib diisi." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM pengguna
        WHERE email = ? AND id <> ? AND dihapus_pada IS NULL LIMIT 1`,
      [email, req.user.id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Email sudah digunakan akun lain." });
    }

    await pool.query(
      `UPDATE pengguna
          SET nama_lengkap = ?, email = ?, no_hp = COALESCE(NULLIF(?, ''), no_hp)
        WHERE id = ?`,
      [nama, email, telepon, req.user.id]
    );

    const [rows] = await pool.query(
      `SELECT nama_lengkap, email, no_hp, jabatan, status_verifikasi
         FROM pengguna WHERE id = ? LIMIT 1`,
      [req.user.id]
    );

    return res.json(mapProfile(rows[0]));
  } catch (error) {
    return next(error);
  }
});

/* ================= MANAJEMEN ADMIN ================= */

router.post("/admins", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = String(body.nama || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const role = String(body.role || "Administrator");
    const password = String(body.password || "");

    if (!nama || !email) {
      return res.status(400).json({ error: "Nama dan email wajib diisi." });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: "Kata sandi minimal 8 karakter." });
    }

    const [duplikat] = await pool.query(
      "SELECT id FROM pengguna WHERE email = ? AND dihapus_pada IS NULL LIMIT 1",
      [email]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Email admin sudah digunakan." });
    }

    const hash = await bcrypt.hash(password, 10);
    const nik = await buatNikUnik();
    const peran = role === "Ketua Koperasi" ? "kepala_koperasi" : "admin_aplikasi";
    const aktif = body.status !== "Nonaktif";

    await pool.query(
      `INSERT INTO pengguna
        (external_id, nama_lengkap, email, kata_sandi, no_hp, peran,
         kategori_akun, nik, status_verifikasi, jabatan,
         tanggal_terverifikasi)
       VALUES (?, ?, ?, ?, ?, ?, 'umum', ?, ?, ?, ?)`,
      [
        body.id || uuid(),
        nama,
        email,
        hash,
        "08" + String(crypto.randomInt(1000000000, 9999999999)),
        peran,
        nik,
        aktif ? "TERVERIFIKASI" : "DIBLOKIR",
        role,
        aktif ? new Date() : null,
      ]
    );

    return res.status(201).json({ id: body.id || null });
  } catch (error) {
    return next(error);
  }
});

router.put("/admins/:id", async (req, res, next) => {
  try {
    const body = req.body || {};
    const [rows] = await pool.query(
      `SELECT id FROM pengguna
        WHERE external_id = ? AND peran IN ('admin_aplikasi', 'kepala_koperasi')
          AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Admin tidak ditemukan." });
    }

    const nama = String(body.nama || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const role = String(body.role || "Administrator");
    const aktif = body.status !== "Nonaktif";
    const password = String(body.password || "");

    if (!nama || !email) {
      return res.status(400).json({ error: "Nama dan email wajib diisi." });
    }

    const [duplikat] = await pool.query(
      `SELECT id FROM pengguna
        WHERE email = ? AND id <> ? AND dihapus_pada IS NULL LIMIT 1`,
      [email, rows[0].id]
    );

    if (duplikat.length > 0) {
      return res.status(409).json({ error: "Email admin sudah digunakan." });
    }

    const peran = role === "Ketua Koperasi" ? "kepala_koperasi" : "admin_aplikasi";

    await pool.query(
      `UPDATE pengguna
          SET nama_lengkap = ?, email = ?, jabatan = ?, peran = ?,
              status_verifikasi = ?,
              tanggal_terverifikasi = CASE
                WHEN ? = 'TERVERIFIKASI' THEN COALESCE(tanggal_terverifikasi, NOW())
                ELSE NULL
              END,
              kata_sandi = CASE WHEN ? <> '' THEN ? ELSE kata_sandi END
        WHERE id = ?`,
      [
        nama,
        email,
        role,
        peran,
        aktif ? "TERVERIFIKASI" : "DIBLOKIR",
        aktif ? "TERVERIFIKASI" : "DIBLOKIR",
        password,
        password ? bcrypt.hashSync(password, 10) : "",
        rows[0].id,
      ]
    );

    return res.json({ id: req.params.id });
  } catch (error) {
    return next(error);
  }
});

router.delete("/admins/:id", async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT id FROM pengguna
        WHERE external_id = ?
          AND peran IN ('admin_aplikasi', 'kepala_koperasi')
          AND dihapus_pada IS NULL
        LIMIT 1`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Admin tidak ditemukan." });
    }

    if (rows[0].id === req.user.id) {
      return res.status(400).json({
        error: "Akun yang sedang digunakan tidak dapat dihapus.",
      });
    }

    const [kepala] = await pool.query(
      `SELECT COUNT(*) AS total FROM pengguna
        WHERE peran = 'kepala_koperasi'
          AND dihapus_pada IS NULL
          AND id <> ?`,
      [rows[0].id]
    );

    const [target] = await pool.query(
      "SELECT peran FROM pengguna WHERE id = ? LIMIT 1",
      [rows[0].id]
    );

    if (
      target[0]?.peran === "kepala_koperasi" &&
      Number(kepala[0].total) === 0
    ) {
      return res.status(400).json({
        error: "Minimal satu akun Ketua Koperasi harus tetap aktif.",
      });
    }

    await pool.query(
      "UPDATE pengguna SET dihapus_pada = NOW() WHERE id = ?",
      [rows[0].id]
    );

    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
});

/* ================= PENGATURAN SISTEM ================= */

router.put("/system", async (req, res, next) => {
  try {
    const body = req.body || {};
    const nama = String(body.namaKoperasi || "").trim();

    if (!nama) {
      return res.status(400).json({ error: "Nama koperasi wajib diisi." });
    }

    await pool.query(
      `INSERT INTO pengaturan_sistem
        (id, nama_koperasi, institusi, email, telepon, alamat,
         simpanan_pokok, simpanan_wajib)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         nama_koperasi = VALUES(nama_koperasi),
         institusi = VALUES(institusi),
         email = VALUES(email),
         telepon = VALUES(telepon),
         alamat = VALUES(alamat),
         simpanan_pokok = VALUES(simpanan_pokok),
         simpanan_wajib = VALUES(simpanan_wajib)`,
      [
        nama,
        String(body.institusi || ""),
        String(body.email || ""),
        String(body.telepon || ""),
        String(body.alamat || ""),
        angka(body.simpananPokok),
        angka(body.simpananWajib),
      ]
    );

    return res.json(await getSystem());
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
