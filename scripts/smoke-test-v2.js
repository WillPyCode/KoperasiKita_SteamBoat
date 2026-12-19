/**
 * Smoke test end-to-end API konsep terbaru.
 *
 * Prasyarat:
 *   - MySQL berjalan
 *   - Backend berjalan di http://localhost:3000
 *   - Database baru di-reset: node scripts/setup-v2.js
 *
 * Jalankan: node scripts/smoke-test-v2.js
 *
 * Script menguji alur nyata (bukan mock) dan melakukan pembersihan
 * data uji di akhir. Bila dijalankan pada database demo yang sudah
 * dipakai, data uji tetap diberi penanda "SMOKE" agar mudah dikenali.
 */

const BASE = process.env.SMOKE_BASE || "http://localhost:3000";

let lulus = 0;
let gagal = 0;
const kegagalan = [];

function cek(kondisi, label, detail = "") {
  if (kondisi) {
    lulus += 1;
    console.log(`  OK   ${label}`);
  } else {
    gagal += 1;
    kegagalan.push(`${label}${detail ? ` — ${detail}` : ""}`);
    console.log(`  GAGAL ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

async function panggil(path, options = {}) {
  const { method = "GET", body, token, form } = options;
  const headers = {};

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: form || (body === undefined ? undefined : JSON.stringify(body)),
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { status: response.status, data };
}

const adminLogin = () =>
  panggil("/api/auth/login", {
    method: "POST",
    body: { email: "admin@koperasikita.id", password: "admin123" },
  });

const studentLogin = (email, password = "mahasiswa123") =>
  panggil("/api/v2/public/student-login", {
    method: "POST",
    body: { email, password },
  });

/* Iuran bulanan memblokir portal; lunasi via QRIS publik agar skenario uji
   lain bisa berjalan seperti mahasiswa yang sudah aktif. */
async function lunasiPajak(token) {
  const daftar = await panggil("/api/v2/student/pajak", { token });
  const tagihan = (daftar.data?.tagihan || []).find(
    (item) => item.status === "unpaid"
  );

  if (!tagihan) return true;

  const qris = await panggil(`/api/v2/student/pajak/${tagihan.id}/qris`, {
    method: "POST",
    token,
    body: {},
  });
  const tokenPajak =
    (qris.data?.paymentUrl || "").split("/bayar-pajak/")[1] || "";

  if (!tokenPajak) return false;

  const bayar = await panggil(`/api/v2/public/pajak/${tokenPajak}/confirm`, {
    method: "POST",
    body: {},
  });

  return bayar.status === 200;
}

function cariMember(bootstrap, nim) {
  return (bootstrap?.members || []).find((item) => item.nim === nim);
}

function cariProduk(products, nama) {
  return (products || []).find((item) => item.nama === nama);
}

async function main() {
  console.log("== KoperasiKita v2 smoke test ==\n");

  /* ---------- KESEHATAN & AUTENTIKASI ---------- */
  console.log("[1] Kesehatan server & login admin");
  const health = await panggil("/api/health");
  cek(health.status === 200 && health.data?.ok === true, "GET /api/health");

  const login = await adminLogin();
  cek(login.status === 200 && Boolean(login.data?.token), "Login admin");
  const adminToken = login.data?.token;

  const bootstrapAwal = await panggil("/api/v2/bootstrap", { token: adminToken });
  cek(bootstrapAwal.status === 200, "GET /api/v2/bootstrap admin");
  cek(Array.isArray(bootstrapAwal.data?.members), "Bootstrap memuat members");
  cek(Array.isArray(bootstrapAwal.data?.orders), "Bootstrap memuat orders");

  const profileId = bootstrapAwal.data?.profile?.id;
  cek(Boolean(profileId), "Profil admin memiliki id sesi");

  /* ---------- STATUS PENDAFTARAN & DAFTAR ULANG ---------- */
  console.log("\n[2] Pendaftaran mahasiswa & status");
  const nimUji = "2532011";
  const emailUji = "smoke.test@student.univ.ac.id";
  const passwordUji = "mahasiswa123";

  const daftar = await panggil("/api/v2/public/register-student", {
    method: "POST",
    body: {
      nama_lengkap: "Mahasiswa Uji",
      nim: nimUji,
      campus_email: emailUji,
      program_studi: "Teknik Informatika",
      password: passwordUji,
      telepon: "082199990011",
    },
  });
  cek(
    [200, 201].includes(daftar.status),
    "Registrasi mahasiswa baru / daftar ulang",
    `status ${daftar.status}`
  );

  const daftarGanda = await panggil("/api/v2/public/register-student", {
    method: "POST",
    body: {
      nama_lengkap: "Mahasiswa Uji",
      nim: nimUji,
      campus_email: emailUji,
      program_studi: "Teknik Informatika",
      password: passwordUji,
      telepon: "082199990011",
    },
  });
  cek(daftarGanda.status === 409, "Registrasi ganda saat pending ditolak");

  const loginPending = await studentLogin(emailUji, passwordUji);
  cek(loginPending.status === 403, "Login akun pending ditolak 403");

  const bootstrapSetelahDaftar = await panggil("/api/v2/bootstrap", {
    token: adminToken,
  });
  const memberBaru = cariMember(bootstrapSetelahDaftar.data, nimUji);
  cek(Boolean(memberBaru?.id), "Anggota baru tampil di bootstrap Humas");

  if (memberBaru?.id) {
    const verifikasi = await panggil(`/api/v2/members/${memberBaru.id}/verify`, {
      method: "PUT",
      token: adminToken,
      body: { action: "approve" },
    });
    cek(verifikasi.status === 200, "Humas menyetujui anggota");
  }

  const loginSetelahVerifikasi = await studentLogin(emailUji, passwordUji);
  cek(
    loginSetelahVerifikasi.status === 200 && Boolean(loginSetelahVerifikasi.data?.token),
    "Login mahasiswa setelah diverifikasi"
  );
  const studentToken = loginSetelahVerifikasi.data?.token;

  cek(await lunasiPajak(studentToken), "Lunasi iuran bulanan mahasiswa uji");

  /* ---------- RESET KATA SANDI (EMAIL SAJA, TANPA WHATSAPP) ---------- */
  console.log("\n[3] Reset kata sandi (tanpa OTP WhatsApp)");
  const resetTelepon = await panggil("/api/v2/public/password-reset/request", {
    method: "POST",
    body: { telepon: "0821-9999-0011" },
  });
  cek(resetTelepon.status === 400, "Reset via nomor WhatsApp ditolak");

  const resetEmail = await panggil("/api/v2/public/password-reset/request", {
    method: "POST",
    body: { email: emailUji },
  });
  cek(
    [200, 503].includes(resetEmail.status),
    "Reset via email menjawab jujur (200 jika SMTP siap, 503 jika belum)",
    `status ${resetEmail.status}`
  );

  /* ---------- UNGGAH BERKAS ---------- */
  console.log("\n[4] Unggah berkas multipart");
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z0ZkAAAAASUVORK5CYII=",
    "base64"
  );
  const form = new FormData();
  form.append("file", new Blob([png], { type: "image/png" }), "smoke.png");
  const upload = await panggil("/api/v2/uploads", {
    method: "POST",
    token: adminToken,
    form,
  });
  cek(
    upload.status === 201 && String(upload.data?.url || "").startsWith("/uploads/"),
    "Upload multipart mengembalikan URL"
  );

  /* ---------- LAPAK & PRODUK MAHASISWA ---------- */
  console.log("\n[5] Lapak & produk mahasiswa");
  const bootstrapSiswa = await panggil("/api/v2/student/bootstrap", {
    token: studentToken,
  });
  cek(bootstrapSiswa.status === 200, "GET student/bootstrap");

  const buatLapak = await panggil("/api/v2/student/lapak", {
    method: "POST",
    token: studentToken,
    body: {
      nama: "Lapak SMOKE Rizky",
      kategori: "Makanan",
      deskripsi: "Lapak otomatis smoke test.",
      whatsapp: "082199990011",
    },
  });
  cek(buatLapak.status === 201, "Buat lapak mahasiswa");

  const bootstrapLapak = await panggil("/api/v2/student/bootstrap", {
    token: studentToken,
  });
  const lapakId = bootstrapLapak.data?.lapak?.[0]?.id;
  cek(Boolean(lapakId), "Lapak muncul di bootstrap mahasiswa");

  const buatProduk = await panggil("/api/v2/student/products", {
    method: "POST",
    token: studentToken,
    body: {
      lapakId,
      nama: "Produk SMOKE",
      kategori: "Makanan",
      harga: 1000,
      stok: 3,
      deskripsi: "Produk otomatis smoke test.",
      gambarUrl: upload.data?.url || "",
    },
  });
  cek(buatProduk.status === 201, "Buat produk mahasiswa");

  const katalog = await panggil("/api/v2/student/products?search=SMOKE", {
    token: studentToken,
  });
  const produkUji = cariProduk(katalog.data?.products, "Produk SMOKE");
  cek(Boolean(produkUji?.id), "Produk muncul di katalog mahasiswa");
  cek(produkUji?.stok === 3, "Stok awal produk = 3");

  const editProduk = await panggil(`/api/v2/student/products/${produkUji?.id}`, {
    method: "PUT",
    token: studentToken,
    body: {
      lapakId,
      nama: "Produk SMOKE",
      kategori: "Makanan",
      harga: 1000,
      stok: 3,
      deskripsi: "Produk otomatis smoke test (edit).",
      gambarUrl: upload.data?.url || "",
      status: "Aktif",
    },
  });
  cek(editProduk.status === 200, "Edit produk mahasiswa");

  /* ---------- PESANAN & STOK ---------- */
  console.log("\n[6] Pesanan marketplace & stok");
  const loginPembeli = await studentLogin("irwan.bulolo@student.univ.ac.id");
  cek(loginPembeli.status === 200, "Login mahasiswa pembeli");
  const pembeliToken = loginPembeli.data?.token;

  cek(await lunasiPajak(pembeliToken), "Lunasi iuran bulanan pembeli uji");

  const pesanSendiri = await panggil("/api/v2/student/orders", {
    method: "POST",
    token: studentToken,
    body: { produkId: produkUji?.id, jumlah: 1 },
  });
  cek(pesanSendiri.status === 400, "Tidak bisa memesan produk sendiri");

  const pesanan = await panggil("/api/v2/student/orders", {
    method: "POST",
    token: pembeliToken,
    body: {
      produkId: produkUji?.id,
      jumlah: 1,
      metode: "transfer",
      catatan: "Pesanan smoke test",
    },
  });
  cek(pesanan.status === 201, "Buat pesanan", JSON.stringify(pesanan.data));

  const katalogSetelahPesan = await panggil("/api/v2/student/products?search=SMOKE", {
    token: studentToken,
  });
  const produkSetelahPesan = cariProduk(katalogSetelahPesan.data?.products, "Produk SMOKE");
  cek(produkSetelahPesan?.stok === 2, "Stok berkurang saat pesanan dibuat");

  const bootstrapPesanan = await panggil("/api/v2/bootstrap", { token: adminToken });
  const pesananBaru = (bootstrapPesanan.data?.orders || []).find(
    (item) => item.produk === "Produk SMOKE"
  );
  cek(Boolean(pesananBaru?.id), "Pesanan muncul di admin");

  if (pesananBaru?.id) {
    const lompatStatus = await panggil(`/api/v2/orders/${pesananBaru.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "completed" },
    });
    cek(lompatStatus.status === 400, "Transisi status tidak sah ditolak");

    const tolak = await panggil(`/api/v2/orders/${pesananBaru.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "rejected", note: "Uji pembatalan" },
    });
    cek(tolak.status === 200, "Admin menolak pesanan");

    const katalogSetelahTolak = await panggil("/api/v2/student/products?search=SMOKE", {
      token: studentToken,
    });
    const produkSetelahTolak = cariProduk(katalogSetelahTolak.data?.products, "Produk SMOKE");
    cek(produkSetelahTolak?.stok === 3, "Stok dipulihkan saat pesanan ditolak");
  }

  /* Pesanan kedua: bukti -> konfirmasi -> selesai */
  const pesanan2 = await panggil("/api/v2/student/orders", {
    method: "POST",
    token: pembeliToken,
    body: {
      produkId: produkUji?.id,
      jumlah: 1,
      metode: "qris",
      buktiTransferUrl: upload.data?.url || "",
    },
  });
  cek(pesanan2.status === 201, "Pesanan dengan bukti pembayaran");

  const bootstrapPesanan2 = await panggil("/api/v2/bootstrap", { token: adminToken });
  const pesananBaru2 = (bootstrapPesanan2.data?.orders || [])
    .filter((item) => item.produk === "Produk SMOKE")
    .find((item) => item.status === "waiting_verification");
  cek(Boolean(pesananBaru2?.id), "Pesanan masuk waiting_verification");

  if (pesananBaru2?.id) {
    const konfirmasi = await panggil(`/api/v2/orders/${pesananBaru2.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "confirmed" },
    });
    cek(konfirmasi.status === 200, "Admin mengonfirmasi pesanan");

    const selesai = await panggil(`/api/v2/student/orders/${pesananBaru2.id}/selesai`, {
      method: "POST",
      token: pembeliToken,
      body: {},
    });
    cek(selesai.status === 200, "Pembeli menerima pesanan", selesai.data);
  }

  /* ---------- EVENT, KUOTA & DUPLIKAT TENANT ---------- */
  console.log("\n[7] Event & tenant");
  const buatEvent = await panggil("/api/v2/events", {
    method: "POST",
    token: adminToken,
    body: {
      title: "Event SMOKE",
      description: "Event otomatis smoke test.",
      date: "2026-12-25",
      location: "Auditorium Uji",
      quota: 1,
      status: "active",
    },
  });
  cek(buatEvent.status === 201, "Buat event");
  const eventId = buatEvent.data?.id;

  const editEvent = await panggil(`/api/v2/events/${eventId}`, {
    method: "PUT",
    token: adminToken,
    body: {
      title: "Event SMOKE (edit)",
      description: "Event otomatis smoke test.",
      date: "2026-12-26",
      location: "Auditorium Uji",
      quota: 1,
      status: "active",
    },
  });
  cek(editEvent.status === 200, "Edit event");

  const tenant1 = await panggil("/api/v2/student/event-tenants", {
    method: "POST",
    token: pembeliToken,
    body: {
      eventId,
      boothName: "Booth SMOKE 1",
      productSummary: "Produk uji",
      notes: "Butuh meja",
    },
  });
  cek(tenant1.status === 201, "Mahasiswa mendaftar tenant");

  const tenantDuplikat = await panggil("/api/v2/student/event-tenants", {
    method: "POST",
    token: pembeliToken,
    body: { eventId, boothName: "Booth SMOKE 1 lagi" },
  });
  cek(tenantDuplikat.status === 409, "Pendaftaran tenant ganda ditolak");

  const bootstrapTenant = await panggil("/api/v2/bootstrap", { token: adminToken });
  const tenantBaru = (bootstrapTenant.data?.eventTenants || []).find(
    (item) => item.boothName === "Booth SMOKE 1"
  );
  cek(Boolean(tenantBaru?.id), "Tenant muncul di admin");

  if (tenantBaru?.id) {
    const setujuiTenant = await panggil(`/api/v2/event-tenants/${tenantBaru.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { action: "approve", note: "Disetujui smoke test" },
    });
    cek(setujuiTenant.status === 200, "Admin menyetujui tenant");
  }

  const tenantPenuh = await panggil("/api/v2/student/event-tenants", {
    method: "POST",
    token: studentToken,
    body: { eventId, boothName: "Booth SMOKE 2" },
  });
  cek(tenantPenuh.status === 400, "Kuota event penuh ditolak");

  /* ---------- DANA DARURAT ---------- */
  console.log("\n[8] Dana darurat mikro");
  const quote = await panggil("/api/v2/student/emergency-loans/quote?principal=75000", {
    token: pembeliToken,
  });
  cek(quote.status === 200, "Quote biaya dana darurat");
  cek(quote.data?.adminFee === 0, "Tanpa potongan di muka");
  cek(quote.data?.disbursed === 75000, "Dana diterima penuh = 75.000");
  cek(quote.data?.repayment === 75000, "Pengembalian = pokok");

  const pinjaman = await panggil("/api/v2/student/emergency-loans", {
    method: "POST",
    token: pembeliToken,
    body: {
      principal: 75000,
      purpose: "Kebutuhan praktikum (smoke test)",
      account: "BCA 123456 a.n. Smoke",
    },
  });
  cek(pinjaman.status === 201, "Ajukan dana darurat");

  const bootstrapPinjaman = await panggil("/api/v2/bootstrap", { token: adminToken });
  const pinjamanBaru = (bootstrapPinjaman.data?.emergencyLoans || []).find(
    (item) => item.purpose === "Kebutuhan praktikum (smoke test)"
  );
  cek(Boolean(pinjamanBaru?.id), "Pengajuan muncul di admin");

  if (pinjamanBaru?.id) {
    const lompat = await panggil(`/api/v2/emergency-loans/${pinjamanBaru.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "repaid" },
    });
    cek(lompat.status === 400, "Transisi pinjaman tidak sah ditolak");

    const setuju = await panggil(`/api/v2/emergency-loans/${pinjamanBaru.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "approved", note: "Disetujui smoke test" },
    });
    cek(setuju.status === 200, "Admin menyetujui pinjaman");

    const statsAwal = bootstrapPinjaman.data?.stats || {};
    const bootstrapSetelahSetuju = await panggil("/api/v2/bootstrap", { token: adminToken });
    const statsSetelahSetuju = bootstrapSetelahSetuju.data?.stats || {};
    cek(
      statsSetelahSetuju.modalKoperasi === statsAwal.modalKoperasi &&
        statsSetelahSetuju.piutangPinjaman === (statsAwal.piutangPinjaman || 0),
      "Persetujuan belum memotong modal (dana cair saat disbursed)"
    );

    const bayarSebelumCair = await panggil(
      `/api/v2/student/emergency-loans/${pinjamanBaru.id}/bayar`,
      { method: "POST", token: pembeliToken, body: {} }
    );
    cek(bayarSebelumCair.status === 400, "Pembayaran ditolak sebelum pinjaman dicairkan");

    const hapusRiwayatAktif = await panggil(
      `/api/v2/student/emergency-loans/${pinjamanBaru.id}`,
      { method: "DELETE", token: pembeliToken }
    );
    cek(hapusRiwayatAktif.status === 400, "Riwayat pinjaman aktif tidak dapat dihapus mahasiswa");

    const cair = await panggil(`/api/v2/emergency-loans/${pinjamanBaru.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "disbursed" },
    });
    cek(cair.status === 200, "Admin mencairkan pinjaman");

    const hapusAktifAdmin = await panggil(`/api/v2/emergency-loans/${pinjamanBaru.id}`, {
      method: "DELETE",
      token: adminToken,
    });
    cek(hapusAktifAdmin.status === 400, "Admin tidak dapat menghapus pinjaman aktif");

    const statsSebelumCair = bootstrapPinjaman.data?.stats || {};
    const bootstrapSetelahCair = await panggil("/api/v2/bootstrap", { token: adminToken });
    const statsSetelahCair = bootstrapSetelahCair.data?.stats || {};
    cek(
      typeof statsSebelumCair.modalKoperasi === "number" &&
        statsSetelahCair.modalKoperasi === statsSebelumCair.modalKoperasi - 75000 &&
        statsSetelahCair.piutangPinjaman === (statsSebelumCair.piutangPinjaman || 0) + 75000,
      "Pencairan pinjaman memotong modal koperasi & menambah piutang"
    );

    const lunas = await panggil(`/api/v2/emergency-loans/${pinjamanBaru.id}/status`, {
      method: "PUT",
      token: adminToken,
      body: { status: "repaid" },
    });
    cek(lunas.status === 200, "Pinjaman ditandai lunas");

    const bootstrapSetelahLunas = await panggil("/api/v2/bootstrap", { token: adminToken });
    const statsSetelahLunas = bootstrapSetelahLunas.data?.stats || {};
    cek(
      statsSetelahLunas.modalKoperasi === statsSebelumCair.modalKoperasi &&
        statsSetelahLunas.piutangPinjaman === (statsSebelumCair.piutangPinjaman || 0),
      "Pelunasan pinjaman mengembalikan modal koperasi"
    );
  }

  /* ---------- LAPORAN KEUANGAN ADMIN ---------- */
console.log("\n[8b] Laporan keuangan admin");
const laporanAdmin = await panggil("/api/v2/finance/report", { token: adminToken });
cek(laporanAdmin.status === 200, "GET laporan keuangan admin");
cek(laporanAdmin.data?.periode?.kode === "semua", "Periode default = semua waktu");
const posisiKas = laporanAdmin.data?.posisiKas || {};
cek(
  posisiKas.totalKas ===
    (posisiKas.totalUangJaminan || 0) +
      (posisiKas.totalSimpananWajib || 0) +
      (posisiKas.totalPinjamanAktif || 0) +
      (posisiKas.pendapatanAdmin || 0),
  "Total kas = jumlah komponen posisi kas"
);
const poolSiswa = await panggil("/api/v2/student/pool", { token: pembeliToken });
cek(
  poolSiswa.status === 200 &&
    posisiKas.totalPinjamanAktif === poolSiswa.data?.totalPinjamanAktif &&
    posisiKas.totalUangJaminan === poolSiswa.data?.totalUangJaminan &&
    posisiKas.totalSimpananWajib === poolSiswa.data?.totalSimpananWajib &&
    posisiKas.pendapatanAdmin === poolSiswa.data?.pendapatanAdmin,
  "Posisi kas laporan sama dengan ringkasan pool mahasiswa"
);
const bulanLaporan = new Date().toISOString().slice(0, 7);
const laporanBulan = await panggil(`/api/v2/finance/report?periode=${bulanLaporan}`, {
  token: adminToken,
});
cek(
  laporanBulan.status === 200 &&
    laporanBulan.data?.periode?.kode === bulanLaporan &&
    Boolean(laporanBulan.data?.periode?.label),
  "Filter periode laporan (YYYY-MM)"
);
cek(
  laporanBulan.data?.posisiKas?.totalKas === posisiKas.totalKas,
  "Posisi kas tidak berubah oleh filter periode"
);
const laporanInvalid = await panggil("/api/v2/finance/report?periode=2026-13", {
  token: adminToken,
});
cek(laporanInvalid.status === 400, "Periode laporan tidak valid ditolak 400");
const laporanSiswa = await panggil("/api/v2/finance/report", { token: pembeliToken });
cek(laporanSiswa.status === 403, "Laporan keuangan ditolak untuk mahasiswa (403)");
const laporanTanpaToken = await panggil("/api/v2/finance/report");
cek(laporanTanpaToken.status === 401, "Laporan keuangan tanpa token ditolak 401");
const laporanGraphql = await fetch(`${BASE}/api/graphql`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${adminToken}`,
  },
  body: JSON.stringify({
    query: "query($periode: String) { adminFinanceReport(periode: $periode) }",
    variables: { periode: "" },
  }),
}).then((r) => r.json());
cek(
  laporanGraphql?.data?.adminFinanceReport?.ok === true &&
    laporanGraphql?.data?.adminFinanceReport?.data?.posisiKas?.totalKas ===
      posisiKas.totalKas,
  "Operasi GraphQL adminFinanceReport"
);

/* ---------- PENGATURAN & PROTEKSI AKUN ---------- */
  console.log("\n[9] Pengaturan & proteksi");
  const simpanSistem = await panggil("/api/v2/system", {
    method: "PUT",
    token: adminToken,
    body: {
      namaKoperasi: "KoperasiKita",
      institusi: "Koperasi Mahasiswa & Ekosistem Kampus",
      email: "admin@koperasikita.id",
      telepon: "021000000",
      alamat: "Kampus",
      simpananPokok: "999999",
      simpananWajib: "888888",
    },
  });
  cek(simpanSistem.status === 200, "Simpan pengaturan sistem");
  cek(
    !("simpananPokok" in (simpanSistem.data || {})) &&
      !("simpananWajib" in (simpanSistem.data || {})),
    "Field simpanan legacy tidak dikembalikan"
  );

  const hapusDiri = await panggil(`/api/v2/admins/${profileId}`, {
    method: "DELETE",
    token: adminToken,
  });
  cek(hapusDiri.status === 400, "Admin tidak dapat menghapus akun sendiri");

  const profilDuplikat = await panggil("/api/v2/profile", {
    method: "PUT",
    token: adminToken,
    body: {
      nama: "Admin",
      email: "admin2@koperasikita.id",
      telepon: "0812",
    },
  });
  cek(profilDuplikat.status === 409, "Email profil duplikat ditolak");

  /* ---------- BERSIHKAN DATA UJI ---------- */
  console.log("\n[10] Pembersihan data uji");

  if (pesananBaru2?.id) {
    await panggil(`/api/v2/orders/${pesananBaru2.id}`, {
      method: "DELETE",
      token: adminToken,
    });
  }

  if (pesananBaru?.id) {
    await panggil(`/api/v2/orders/${pesananBaru.id}`, {
      method: "DELETE",
      token: adminToken,
    });
  }

  if (produkUji?.id) {
    await panggil(`/api/v2/products/${produkUji.id}`, {
      method: "DELETE",
      token: adminToken,
    });
  }

  if (lapakId) {
    await panggil(`/api/v2/lapaks/${lapakId}`, {
      method: "DELETE",
      token: adminToken,
    });
  }

  if (pinjamanBaru?.id) {
    await panggil(`/api/v2/emergency-loans/${pinjamanBaru.id}`, {
      method: "DELETE",
      token: adminToken,
    });
  }

  if (eventId) {
    await panggil(`/api/v2/events/${eventId}`, {
      method: "DELETE",
      token: adminToken,
    });
  }

  if (memberBaru?.id) {
    await panggil(`/api/v2/members/${memberBaru.id}`, {
      method: "DELETE",
      token: adminToken,
    });
  }

  console.log(`\n== Hasil: ${lulus} lulus, ${gagal} gagal ==`);

  if (gagal > 0) {
    console.log("\nRincian kegagalan:");
    kegagalan.forEach((item) => console.log(` - ${item}`));
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("\nSmoke test berhenti karena error:", error);
  process.exitCode = 1;
});
