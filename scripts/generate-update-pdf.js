const fs = require("node:fs");
const path = require("node:path");
const PDFDocument = require("pdfkit");

const ROOT = path.resolve(__dirname, "..");
const OUTPUT = path.join(
  ROOT,
  "docs",
  "KoperasiKita_Catatan_Update_Desember_2026.pdf"
);

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

const GREEN_DARK = "#063d32";
const GREEN = "#0b7a5e";
const GREEN_MID = "#159b78";
const GREEN_SOFT = "#eaf8f2";
const GOLD = "#c9a227";
const INK = "#1b2b28";
const MUTED = "#6b7d77";
const LINE = "#dcebe5";
const PAPER = "#f7fbf9";

const doc = new PDFDocument({
  size: "A4",
  bufferPages: true,
  margins: { top: 52, bottom: 56, left: MARGIN, right: MARGIN },
  info: {
    Title: "KoperasiKita - Catatan Update Desember 2026",
    Author: "KoperasiKita",
    Subject: "Sinkronisasi portal web dan aplikasi Android",
    Keywords: "KoperasiKita, update, Android, QRIS, escrow, iuran",
  },
});

doc.pipe(fs.createWriteStream(OUTPUT));

/* =============================== HELPERS =============================== */

function ensureSpace(height) {
  const bottom = doc.page.height - doc.page.margins.bottom - 16;
  if (doc.y + height > bottom) doc.addPage();
}

function section(number, title, subtitle) {
  ensureSpace(150);
  const y = doc.y;
  doc.roundedRect(MARGIN, y, 27, 27, 8).fill(GREEN);
  doc
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(11)
    .text(String(number), MARGIN, y + 8, { width: 27, align: "center" });

  doc
    .fillColor(GREEN_DARK)
    .font("Helvetica-Bold")
    .fontSize(17)
    .text(title, MARGIN + 39, y + 3, { width: CONTENT_W - 39 });

  let lineY = y + 37;

  if (subtitle) {
    doc
      .fillColor(MUTED)
      .font("Helvetica")
      .fontSize(8.8)
      .text(subtitle, MARGIN + 39, y + 27, { width: CONTENT_W - 39 });
    lineY = y + 46;
  }

  doc
    .moveTo(MARGIN, lineY)
    .lineTo(MARGIN + CONTENT_W, lineY)
    .lineWidth(1)
    .strokeColor(LINE)
    .stroke();

  doc.y = lineY + 16;
  doc.x = MARGIN;
}

function paragraph(text, options = {}) {
  const size = options.size || 9.5;
  doc
    .fillColor(options.color || INK)
    .font(options.bold ? "Helvetica-Bold" : "Helvetica")
    .fontSize(size)
    .text(text, MARGIN, doc.y, { lineGap: 3.2, align: options.align || "left" });
  doc.x = MARGIN;
  doc.moveDown(options.after ?? 0.55);
}

function callout(title, body, tone = "green") {
  const padX = 16;
  const padY = 13;
  const accent = 4;
  const textW = CONTENT_W - padX * 2 - accent;

  doc.font("Helvetica-Bold").fontSize(9.7);
  const titleH = title ? doc.heightOfString(title, { width: textW }) : 0;
  doc.font("Helvetica").fontSize(9.2);
  const bodyH = body ? doc.heightOfString(body, { width: textW, lineGap: 2.6 }) : 0;
  const h = padY * 2 + titleH + (body ? 4 + bodyH : 0);

  ensureSpace(h + 16);

  const y = doc.y;
  const bg = tone === "gold" ? "#fdf7e8" : GREEN_SOFT;
  const bar = tone === "gold" ? GOLD : GREEN;
  const titleColor = tone === "gold" ? "#7a5e16" : GREEN_DARK;

  doc.roundedRect(MARGIN, y, CONTENT_W, h, 9).fill(bg);
  doc.roundedRect(MARGIN, y, accent, h, 2).fill(bar);

  let textY = y + padY;

  if (title) {
    doc
      .fillColor(titleColor)
      .font("Helvetica-Bold")
      .fontSize(9.7)
      .text(title, MARGIN + padX + accent, textY, { width: textW });
    textY += titleH + 4;
  }

  if (body) {
    doc
      .fillColor(INK)
      .font("Helvetica")
      .fontSize(9.2)
      .text(body, MARGIN + padX + accent, textY, { width: textW, lineGap: 2.6 });
  }

  doc.y = y + h + 15;
  doc.x = MARGIN;
}

function table(headers, rows, widths, options = {}) {
  const fontSize = options.fontSize || 8.6;
  const pad = 7;
  const tableW = widths.reduce((a, b) => a + b, 0);
  const aligns = options.align || [];
  const headerH = 27;

  doc.font("Helvetica").fontSize(fontSize);
  const rowHeights = rows.map((row) => {
    const heights = row.map((cell, i) =>
      doc.heightOfString(String(cell), { width: widths[i] - pad * 2, lineGap: 1 })
    );
    return Math.max(25, Math.max(...heights) + pad * 2);
  });

  const totalH = headerH + rowHeights.reduce((a, b) => a + b, 0);
  ensureSpace(Math.min(totalH + 8, 640));

  let y = doc.y;

  doc.roundedRect(MARGIN, y, tableW, headerH, 7).fill(GREEN_DARK);

  let x = MARGIN;
  headers.forEach((header, i) => {
    doc
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .fontSize(8.1)
      .text(header, x + pad, y + 9, {
        width: widths[i] - pad * 2,
        align: aligns[i] || "left",
        characterSpacing: 0.2,
      });
    x += widths[i];
  });

  y += headerH;

  rows.forEach((row, rowIndex) => {
    const h = rowHeights[rowIndex];

    if (rowIndex % 2 === 0) doc.rect(MARGIN, y, tableW, h).fill(PAPER);

    doc
      .moveTo(MARGIN, y + h)
      .lineTo(MARGIN + tableW, y + h)
      .lineWidth(0.6)
      .strokeColor(LINE)
      .stroke();

    x = MARGIN;
    row.forEach((cell, i) => {
      doc
        .fillColor(i === 0 ? GREEN_DARK : INK)
        .font(i === 0 ? "Helvetica-Bold" : "Helvetica")
        .fontSize(fontSize)
        .text(String(cell), x + pad, y + pad - 1, {
          width: widths[i] - pad * 2,
          align: aligns[i] || "left",
          lineGap: 1,
        });
      x += widths[i];
    });

    y += h;
  });

  doc
    .roundedRect(MARGIN, y - totalH + headerH, tableW, totalH - headerH, 7)
    .lineWidth(0.7)
    .strokeColor(LINE)
    .stroke();

  doc.y = y + 14;
  doc.x = MARGIN;
}

function steps(items) {
  items.forEach((item, index) => {
    doc.font("Helvetica").fontSize(9.2);
    const text = String(item);
    const textW = CONTENT_W - 42;
    const textH = doc.heightOfString(text, { width: textW, lineGap: 2.5 });
    const h = Math.max(30, textH + 12);

    ensureSpace(h + 10);

    const y = doc.y;

    doc.roundedRect(MARGIN, y + 2, 22, 22, 7).fill(index % 2 === 0 ? GREEN : GREEN_MID);
    doc
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .fontSize(8.8)
      .text(String(index + 1), MARGIN, y + 8, { width: 22, align: "center" });

    doc
      .fillColor(INK)
      .font("Helvetica")
      .fontSize(9.2)
      .text(text, MARGIN + 32, y + 6, { width: textW, lineGap: 2.5 });

    doc.y = y + h + 5;

    if (index < items.length - 1) {
      doc
        .moveTo(MARGIN + 32, doc.y - 2)
        .lineTo(MARGIN + CONTENT_W, doc.y - 2)
        .lineWidth(0.5)
        .strokeColor(LINE)
        .stroke();
      doc.y += 6;
    }
  });

  doc.y += 8;
  doc.x = MARGIN;
}

function statCards(items) {
  const gap = 10;
  const cardW = (CONTENT_W - gap * (items.length - 1)) / items.length;
  const h = 62;
  ensureSpace(h + 10);
  const y = doc.y;

  items.forEach((item, i) => {
    const x = MARGIN + i * (cardW + gap);
    doc.roundedRect(x, y, cardW, h, 10).fill(GREEN_SOFT);
    doc
      .fillColor(GREEN_DARK)
      .font("Helvetica-Bold")
      .fontSize(18)
      .text(item.value, x, y + 13, { width: cardW, align: "center" });
    doc
      .fillColor(MUTED)
      .font("Helvetica")
      .fontSize(7.6)
      .text(item.label, x + 4, y + 39, { width: cardW - 8, align: "center" });
  });

  doc.y = y + h + 16;
  doc.x = MARGIN;
}

function codeBlock(lines) {
  const pad = 12;
  doc.font("Courier").fontSize(8.4);
  const h = lines.length * 13 + pad * 2;
  ensureSpace(h + 10);
  const y = doc.y;
  doc.roundedRect(MARGIN, y, CONTENT_W, h, 9).fill("#0d2b24");

  let ty = y + pad;
  lines.forEach((line) => {
    doc.fillColor("#c9f5e4").font("Courier").fontSize(8.4).text(line, MARGIN + pad, ty, {
      width: CONTENT_W - pad * 2,
      lineBreak: false,
    });
    ty += 13;
  });

  doc.y = y + h + 12;
  doc.x = MARGIN;
}

/* =============================== COVER =============================== */

const coverGradient = doc
  .linearGradient(0, 0, PAGE_W, PAGE_H)
  .stop(0, "#053a30")
  .stop(0.55, "#075747")
  .stop(1, "#0b7a5e");

doc.rect(0, 0, PAGE_W, PAGE_H).fill(coverGradient);

doc
  .fillColor("#d9f3e9")
  .font("Helvetica-Bold")
  .fontSize(9)
  .text("KOPERASIKITA  ·  CATATAN UPDATE", MARGIN, 96, { characterSpacing: 2 });

doc
  .fillColor("#ffffff")
  .font("Helvetica-Bold")
  .fontSize(34)
  .text("Satu Koperasi,\nDua Platform", MARGIN, 128, { lineGap: 4 });

doc
  .fillColor("#d9f3e9")
  .font("Helvetica")
  .fontSize(11)
  .text(
    "Sinkronisasi portal web dan aplikasi Android:\niuran bulanan, QRIS gabungan, escrow, dan dana darurat.",
    MARGIN,
    246,
    { lineGap: 5 }
  );

doc.roundedRect(MARGIN, 338, 170, 30, 15).fill("#d9f3e9");
doc
  .fillColor(GREEN_DARK)
  .font("Helvetica-Bold")
  .fontSize(9)
  .text("13 DESEMBER 2026", MARGIN, 348, { width: 170, align: "center", characterSpacing: 1 });

const coverItems = [
  ["01", "Ringkasan update", "Apa yang berubah di versi ini"],
  ["02", "Portal web", "QRIS gabungan dan pengalaman pesanan"],
  ["03", "Aplikasi Android", "Paywall iuran, pesanan, dan pembayaran"],
  ["04", "Perbaikan penting", "Bug yang ditemukan dan dibereskan"],
  ["05", "Hasil pengujian", "Smoke test, build, dan uji emulator"],
  ["06", "Cara mencoba", "Akun tester dan perintah menjalankan"],
];

coverItems.forEach((item, index) => {
  const col = index % 2;
  const row = Math.floor(index / 2);
  const x = MARGIN + col * 250;
  const y = 420 + row * 92;

  doc
    .fillColor("#8fd9c1")
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text(item[0], x, y, { characterSpacing: 1.4 });

  doc
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(12)
    .text(item[1], x, y + 16, { width: 220 });

  doc
    .fillColor("#c9e9dd")
    .font("Helvetica")
    .fontSize(8.4)
    .text(item[2], x, y + 35, { width: 220, lineGap: 2 });
});

doc
  .fillColor("#bfe5d8")
  .font("Helvetica")
  .fontSize(8)
  .text("Branch final-web  ·  commit 2ce943c  ·  KoperasiKita_SteamBoat", MARGIN, PAGE_H - 104);
doc
  .fillColor("#8fd9c1")
  .font("Helvetica")
  .fontSize(8)
  .text("Dokumen internal demo aplikasi koperasi mahasiswa", MARGIN, PAGE_H - 88);

/* =============================== RINGKASAN =============================== */

doc.addPage();

section(
  1,
  "Ringkasan Update",
  "Rilis ini menyatukan perilaku portal web dan aplikasi Android agar konsisten."
);

paragraph(
  "Fokus update kali ini adalah menyamakan pengalaman mahasiswa di web dan Android: " +
    "pembayaran iuran bulanan yang mengunci portal, checkout beberapa lapak dengan satu QRIS, " +
    "penerimaan pesanan oleh pembeli, serta pengembalian dana darurat. Seluruh alur diuji " +
    "langsung terhadap API dan database nyata, bukan data contoh."
);

statCards([
  { value: "67/67", label: "Smoke test lulus" },
  { value: "9", label: "Akun mahasiswa" },
  { value: "40", label: "Produk awal" },
  { value: "2", label: "Platform sinkron" },
]);

paragraph("Yang paling terasa", { bold: true, size: 10.2 });

table(
  ["Area", "Perubahan besar"],
  [
    ["Iuran bulanan", "Portal terkunci dengan QRIS + tombol bayar dari KoperasiPay, di web maupun Android."],
    ["Checkout bersama", "Semua lapak dibayar dengan satu QRIS; total gabungan dan riwayat penjual digabung."],
    ["Pesanan", "Pembeli menekan Diterima untuk mencairkan escrow atau Batalkan untuk refund."],
    ["Dana darurat", "Pencairan penuh tanpa potongan awal dan pengembalian penuh dari saldo."],
    ["Aplikasi Android", "Layar paywall baru, dialog QRIS, aksi pesanan nyata, dan label Kembalikan Dana."],
  ],
  [120, 379],
  { fontSize: 8.4 }
);

callout(
  "Satu database, dua antarmuka",
  "Web React dan aplikasi Android memakai REST API /api/v2 yang sama. Perubahan stok, saldo, " +
    "escrow, dan status pesanan langsung terlihat di kedua platform."
);

/* =============================== WEB =============================== */

doc.addPage();

section(2, "Portal Web", "Perbaikan alur belanja, pembayaran, dan tampilan katalog.");

paragraph("Checkout dan pembayaran", { bold: true, size: 10.2 });

table(
  ["Fitur", "Perilaku sekarang"],
  [
    ["Checkout Semua", "Membuat pesanan per lapak dalam satu grup pembayaran."],
    ["Satu QRIS gabungan", "Total seluruh pesanan, dibayar sekali, tanpa memotong saldo KoperasiPay."],
    ["Detail gabungan", "Satu modal berisi semua item, penjual digabung, total, serta aksi terima/batal."],
    ["Scan QRIS gabungan", "QR /bayar-grup/ dikenali KoperasiPay dan langsung melunasi grup."],
    ["Aksi grup", "Diterima Semua mencairkan escrow ke tiap penjual; Batal Semua mengembalikan dana."],
  ],
  [130, 369],
  { fontSize: 8.4 }
);

paragraph("Tampilan dan kenyamanan", { bold: true, size: 10.2 });

table(
  ["Perbaikan", "Dampak"],
  [
    ["Gambar produk seragam", "Semua foto (termasuk portrait) tampil 4:3 dengan crop rapi."],
    ["Pratinjau tambah produk", "Gambar pilihan langsung tampil sebelum disimpan."],
    ["Validasi produk", "Nama, harga, stok, dan lapak diperiksa sebelum dikirim."],
    ["Notifikasi halus", "Toast muncul lalu memudar otomatis dalam 3 detik."],
    ["Layout pesanan", "Thumbnail menempel ke judul, status chip tidak bertabrakan."],
  ],
  [150, 349],
  { fontSize: 8.4 }
);

callout(
  "Iuran bulanan di web",
  "Mahasiswa yang belum membayar iuran melihat kartu terkunci berisi QRIS dan tautan " +
    "Bayar dari KoperasiPay. Menu portal dinonaktifkan sampai tagihan lunas.",
  "gold"
);

/* =============================== ANDROID =============================== */

doc.addPage();

section(
  3,
  "Aplikasi Android",
  "Penyelarasan fitur dengan portal web, diuji langsung di emulator."
);

paragraph("Fitur baru dan yang disinkronkan", { bold: true, size: 10.2 });

table(
  ["Fitur", "Implementasi"],
  [
    ["Paywall iuran", "Layar khusus: periode, nominal, QRIS, tombol bayar saldo, cek status otomatis."],
    ["Pesanan", "Tombol Diterima dan Batalkan memanggil API nyata, bukan lagi pesan demo."],
    ["QRIS pesanan", "Dialog QR dari server, tombol Saya Sudah Bayar, mendukung grup."],
    ["Checkout bersama", "Kartu digabung: Checkout Bersama · N pesanan dengan penjual dipisah koma."],
    ["Marketplace", "Pilihan pembayaran KoperasiPay atau QRIS saat checkout."],
    ["Dana darurat", "Tombol Kembalikan Dana memotong saldo dan melunasi pinjaman."],
    ["Refresh", "Daftar pesanan memuat ulang otomatis setiap halaman dibuka."],
  ],
  [125, 374],
  { fontSize: 8.4 }
);

paragraph("Alur iuran di aplikasi", { bold: true, size: 10.2 });

steps([
  "Login sebagai mahasiswa yang belum membayar iuran bulan ini.",
  "Aplikasi menampilkan layar Akses Portal Terkunci beserta QRIS tagihan.",
  "Pindai QRIS memakai KoperasiPay, atau tekan Bayar dari KoperasiPay.",
  "Setelah lunas, aplikasi membuka Beranda dan seluruh menu aktif kembali.",
]);

callout(
  "Hasil uji emulator",
  "Paywall tampil untuk akun menunggak, pembayaran saldo mengubah status tagihan menjadi paid, " +
    "dan portal langsung terbuka. QRIS grup berhasil dibayar dari aplikasi (status pesanan menjadi " +
    "Dana Tertahan) dan tercatat benar di database."
);

/* =============================== PERBAIKAN =============================== */

doc.addPage();

section(4, "Perbaikan Penting", "Bug nyata yang ditemukan saat pengujian akhir.");

table(
  ["Masalah", "Penyebab", "Perbaikan"],
  [
    [
      "QRIS gabungan gagal 500",
      "Respons masih memakai variabel bayar.saldo setelah blok potong saldo dihapus.",
      "Respons memakai saldo null; QRIS tidak memotong KoperasiPay.",
    ],
    [
      "Approve dana darurat gagal",
      "Kode menulis sumber_transaksi 'PINJAMAN', sedangkan enum database 'CAIR_PINJAMAN'.",
      "Semua query diselaraskan ke CAIR_PINJAMAN; pencairan kembali normal.",
    ],
    [
      "Gambar katalog melebar",
      "Gambar portrait memaksa tinggi kartu karena min-height flex item.",
      "Gambar absolute + object-fit cover, rasio 4:3, min-height 0.",
    ],
    [
      "Smoke test terblokir iuran",
      "Akun uji otomatis punya tagihan bulanan sehingga API menolak 402.",
      "Test melunasi iuran lewat QRIS publik sebelum skenario lain berjalan.",
    ],
  ],
  [112, 200, 187],
  { fontSize: 7.9 }
);

callout(
  "Dampak",
  "Empat perbaikan ini membuat pembayaran grup, pencairan pinjaman, katalog produk, dan " +
    "pengujian otomatis kembali berjalan tanpa intervensi manual."
);

/* =============================== PENGUJIAN =============================== */

section(5, "Hasil Pengujian", "Semua pemeriksaan dijalankan pada server dan database lokal.");

table(
  ["Pemeriksaan", "Hasil"],
  [
    ["Smoke test backend (skenario API)", "67 lulus, 0 gagal"],
    ["Build frontend web", "Berhasil (Vite)"],
    ["Build aplikasi Android (assembleDebug)", "Berhasil"],
    ["Uji emulator: paywall iuran + bayar saldo", "Berhasil, tagihan menjadi paid"],
    ["Uji emulator: QRIS grup", "Berhasil, status pesanan Dana Tertahan"],
    ["Uji emulator: kartu checkout bersama", "2 pesanan, penjual digabung, tombol tampil"],
    ["Kondisi database akhir", "40 produk, 0 log aktivitas, 9 iuran belum bayar"],
  ],
  [280, 219],
  { fontSize: 8.4 }
);

paragraph("Bukti alur pembayaran grup", { bold: true, size: 10.2 });
paragraph(
  "Stok setiap produk berkurang sesuai jumlah checkout. Setelah QRIS grup dibayar, ketiga pesanan " +
    "berstatus confirmed dengan escrow Ditahan. Saat pembeli menekan Diterima, saldo tiap penjual " +
    "bertambah tepat sebesar nilai pesanannya dan status berubah menjadi completed / Diteruskan."
);

/* =============================== CARA MENCOBA =============================== */

doc.addPage();

section(6, "Cara Mencoba", "Akun tester dan perintah menjalankan aplikasi.");

paragraph("Akun admin", { bold: true, size: 10.2 });

table(
  ["Peran", "Email", "Kata sandi"],
  [
    ["Ketua Koperasi", "admin@koperasikita.id", "admin123"],
    ["Bendahara", "admin2@koperasikita.id", "admin12345"],
  ],
  [120, 250, 129]
);

paragraph("Akun mahasiswa", { bold: true, size: 10.2 });
paragraph("Semua akun mahasiswa memakai kata sandi: mahasiswa123", {
  color: GREEN_DARK,
  size: 9,
});

table(
  ["Nama", "NIM", "Email kampus"],
  [
    ["Budi Sandira", "2532001", "budi.sandira@student.univ.ac.id"],
    ["Irwan Bulolo", "2532002", "irwan.bulolo@student.univ.ac.id"],
    ["Pari Wijaya", "2532003", "pari.wijaya@student.univ.ac.id"],
    ["Reza Gultom", "2532004", "reza.gultom@student.univ.ac.id"],
    ["Albert Hans", "2532005", "albert.hans@student.univ.ac.id"],
    ["Juan Sanjaya", "2532006", "juan.sanjaya@student.univ.ac.id"],
    ["Pandi Dita", "2532007", "pandi.dita@student.univ.ac.id"],
    ["Alex Henouch", "2532008", "alex.henouch@student.univ.ac.id"],
    ["Putri Sari", "2532009", "putri.sari@student.univ.ac.id"],
  ],
  [120, 55, 324],
  { fontSize: 8.2 }
);

paragraph("Menjalankan web", { bold: true, size: 10.2 });
codeBlock([
  "npm.cmd install",
  "node scripts/setup-v2.js",
  "npm.cmd run build",
  "npm.cmd start",
  "# http://localhost:3000/mahasiswa  |  /admin",
]);

paragraph("Menjalankan aplikasi Android", { bold: true, size: 10.2 });
codeBlock([
  "cd DemoKoperasiKita",
  "adb reverse tcp:3000 tcp:3000",
  ".\\gradlew.bat :app:installDebug",
  "# API default: http://10.0.2.2:3000 (emulator)",
]);

callout(
  "Tips demo",
  "Gunakan akun dengan iuran belum dibayar untuk memperlihatkan paywall, lalu bayar dari saldo. " +
    "Untuk demo checkout bersama, tambahkan produk dari beberapa lapak ke keranjang lalu pilih " +
    "Checkout Semua di web atau belanja QRIS dari Android.",
  "gold"
);

/* =============================== PENUTUP =============================== */

section(7, "Catatan Rilis", "Ringkasan teknis untuk pengembang dan penguji.");

table(
  ["Item", "Keterangan"],
  [
    ["Branch", "final-web"],
    ["Commit", "2ce943c - Update besar: sinkronisasi portal web dan aplikasi Android"],
    ["Backend", "Express + MySQL, REST /api/v2"],
    ["Frontend", "React + Vite"],
    ["Android", "Java, minSdk 30, targetSdk 37"],
    ["APK uji", "DemoKoperasiKita/app/build/outputs/apk/debug/app-debug.apk"],
  ],
  [110, 389],
  { fontSize: 8.4 }
);

paragraph("Endpoint kunci", { bold: true, size: 10.2 });
codeBlock([
  "POST /api/v2/student/orders/checkout-all",
  "GET  /api/v2/student/orders/grup/:grup/qris",
  "POST /api/v2/student/orders/grup/:grup/qris/pay",
  "POST /api/v2/student/orders/grup/:grup/selesai",
  "GET  /api/v2/student/pajak",
  "POST /api/v2/student/pajak/:id/qris",
  "POST /api/v2/student/emergency-loans/:id/bayar",
]);

callout(
  "Penutup",
  "Update ini membuat portal web dan aplikasi Android berbicara dengan bahasa yang sama: " +
    "satu tagihan iuran, satu QRIS untuk banyak lapak, dan satu tombol Diterima untuk mencairkan escrow."
);

/* =============================== FOOTER =============================== */

const range = doc.bufferedPageRange();

for (let i = 0; i < range.count; i += 1) {
  doc.switchToPage(range.start + i);

  if (i === 0) continue;

  doc
    .moveTo(MARGIN, PAGE_H - 44)
    .lineTo(PAGE_W - MARGIN, PAGE_H - 44)
    .lineWidth(0.6)
    .strokeColor(LINE)
    .stroke();

  const bottomMargin = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(7.6)
    .text("KoperasiKita  ·  Catatan Update Desember 2026", MARGIN, PAGE_H - 34);

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(7.6)
    .text(`${i + 1} / ${range.count - 1}`, MARGIN, PAGE_H - 34, {
      width: CONTENT_W,
      align: "right",
    });

  doc.page.margins.bottom = bottomMargin;
}

doc.end();

doc.on("end", () => {});
