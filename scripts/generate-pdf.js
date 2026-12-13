const fs = require("node:fs");
const path = require("node:path");
const PDFDocument = require("pdfkit");

const ROOT = path.resolve(__dirname, "..");
const OUTPUT_PROJECT = path.join(ROOT, "docs", "KoperasiKita_Panduan_Aplikasi.pdf");

fs.mkdirSync(path.dirname(OUTPUT_PROJECT), { recursive: true });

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
    Title: "KoperasiKita - Panduan Aplikasi",
    Author: "KoperasiKita",
    Subject: "Panduan aplikasi, akun tester, dan checklist fitur",
  },
});

const stream = fs.createWriteStream(OUTPUT_PROJECT);
doc.pipe(stream);

/* =============================== HELPERS =============================== */

function ensureSpace(height) {
  const bottom = doc.page.height - doc.page.margins.bottom - 16;
  if (doc.y + height > bottom) {
    doc.addPage();
  }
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
  const y = doc.y;
  doc
    .fillColor(options.color || INK)
    .font(options.bold ? "Helvetica-Bold" : "Helvetica")
    .fontSize(size)
    .text(text, MARGIN, y, { lineGap: 3.2, align: options.align || "left" });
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

    if (rowIndex % 2 === 0) {
      doc.rect(MARGIN, y, tableW, h).fill(PAPER);
    }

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

function stepsTwoColumn(items) {
  const gap = 20;
  const colW = (CONTENT_W - gap) / 2;
  const circle = 20;
  const textW = colW - circle - 10;
  const rowGap = 6;

  doc.font("Helvetica").fontSize(8.6);
  const heights = items.map((item) =>
    Math.max(28, doc.heightOfString(String(item), { width: textW, lineGap: 2 }) + 10)
  );

  const rows = Math.ceil(items.length / 2);

  for (let row = 0; row < rows; row += 1) {
    const leftIndex = row * 2;
    const rightIndex = row * 2 + 1;
    const h = Math.max(heights[leftIndex] || 0, heights[rightIndex] || 0);

    ensureSpace(h + rowGap + 4);

    const y = doc.y;

    [leftIndex, rightIndex].forEach((index, column) => {
      if (index >= items.length) return;

      const x = MARGIN + column * (colW + gap);

      doc.roundedRect(x, y + 2, circle, circle, 6).fill(index % 2 === 0 ? GREEN : GREEN_MID);
      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(7.8)
        .text(String(index + 1), x, y + 7, { width: circle, align: "center" });

      doc
        .fillColor(INK)
        .font("Helvetica")
        .fontSize(8.6)
        .text(String(items[index]), x + circle + 9, y + 4, { width: textW, lineGap: 2 });

      doc
        .moveTo(x, y + h - 1)
        .lineTo(x + colW, y + h - 1)
        .lineWidth(0.5)
        .strokeColor(LINE)
        .stroke();
    });

    doc.y = y + h + rowGap;
  }

  doc.x = MARGIN;
  doc.y += 6;
}

function statCards(items) {  const gap = 9;
  const w = (CONTENT_W - gap * 3) / 4;
  const h = 64;

  ensureSpace(h + 18);

  const y = doc.y;

  items.forEach((item, index) => {
    const x = MARGIN + index * (w + gap);
    const dark = index === 0;

    doc.roundedRect(x, y, w, h, 10).fill(dark ? GREEN_DARK : "#f3faf6");

    doc
      .fillColor(dark ? "#ffffff" : GREEN_DARK)
      .font("Helvetica-Bold")
      .fontSize(20)
      .text(String(item.value), x + 12, y + 13, { width: w - 24 });

    doc
      .fillColor(dark ? "#bfe8d9" : MUTED)
      .font("Helvetica")
      .fontSize(7)
      .text(String(item.label).toUpperCase(), x + 12, y + 42, {
        width: w - 24,
        characterSpacing: 0.3,
      });
  });

  doc.y = y + h + 18;
  doc.x = MARGIN;
}

function linkRow(label, url) {
  ensureSpace(38);
  const y = doc.y;

  doc.roundedRect(MARGIN, y, CONTENT_W, 34, 8).fill(PAPER);

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(7)
    .text(String(label).toUpperCase(), MARGIN + 14, y + 7, {
      width: CONTENT_W - 28,
      characterSpacing: 0.7,
    });

  doc
    .fillColor(GREEN)
    .font("Courier-Bold")
    .fontSize(9)
    .text(url, MARGIN + 14, y + 18, { width: CONTENT_W - 28 });

  doc.y = y + 40;
  doc.x = MARGIN;
}

function codeBlock(lines) {
  const lineH = 15;
  const pad = 14;
  const h = pad * 2 + lines.length * lineH;

  ensureSpace(h + 14);

  const y = doc.y;

  doc.roundedRect(MARGIN, y, CONTENT_W, h, 9).fill("#0a2b23");

  lines.forEach((line, index) => {
    doc
      .fillColor("#d8f3e8")
      .font("Courier")
      .fontSize(9)
      .text(line, MARGIN + pad, y + pad + index * lineH, {
        width: CONTENT_W - pad * 2,
      });
  });

  doc.y = y + h + 14;
  doc.x = MARGIN;
}

function tocRow(number, title, description) {
  ensureSpace(46);

  const y = doc.y;

  doc
    .fillColor(GREEN)
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .text(String(number).padStart(2, "0"), MARGIN, y + 2, { width: 34 });

  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(11.2)
    .text(title, MARGIN + 38, y, { width: CONTENT_W - 38 });

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(8.4)
    .text(description, MARGIN + 38, y + 18, { width: CONTENT_W - 38 });

  doc
    .moveTo(MARGIN, y + 38)
    .lineTo(MARGIN + CONTENT_W, y + 38)
    .lineWidth(0.6)
    .strokeColor(LINE)
    .stroke();

  doc.y = y + 44;
  doc.x = MARGIN;
}

/* =============================== COVER =============================== */

const coverGradient = doc
  .linearGradient(0, 0, 0, PAGE_H)
  .stop(0, "#052f27")
  .stop(0.55, "#075c48")
  .stop(1, "#0a7a5d");

doc.rect(0, 0, PAGE_W, PAGE_H).fill(coverGradient);

doc.fillOpacity(0.07).fillColor("#ffffff");
doc.circle(PAGE_W - 30, 105, 155).fill();
doc.circle(20, PAGE_H - 55, 120).fill();
doc.fillOpacity(1);

doc.roundedRect(MARGIN, 58, 178, 24, 12).fill("#0f8f6c");
doc
  .fillColor("#d9f6ea")
  .font("Helvetica-Bold")
  .fontSize(7.4)
  .text("PANDUAN APLIKASI  •  2026", MARGIN + 12, 66, { characterSpacing: 1.1 });

doc
  .fillColor("#ffffff")
  .font("Helvetica-Bold")
  .fontSize(44)
  .text("KoperasiKita", MARGIN, 145);

doc
  .fillColor("#b9e8d7")
  .font("Helvetica")
  .fontSize(15.5)
  .text("Panduan Aplikasi Koperasi Mahasiswa", MARGIN, 202);

doc
  .moveTo(MARGIN, 238)
  .lineTo(MARGIN + 88, 238)
  .lineWidth(3)
  .strokeColor("#6fd3b2")
  .stroke();

doc
  .fillColor("#e6f7f0")
  .font("Helvetica")
  .fontSize(10.4)
  .text(
    "Marketplace, KoperasiPay, kalender agenda, event tenant,\ndan dana darurat dalam satu ekosistem kampus.",
    MARGIN,
    260,
    { lineGap: 4 }
  );

/* Kartu isi dokumen */
doc.roundedRect(MARGIN, 345, CONTENT_W, 255, 16).fill("#ffffff");

doc.fillColor(GREEN_DARK).font("Helvetica-Bold").fontSize(12).text("Isi Dokumen", MARGIN + 26, 370);

const coverItems = [
  ["01", "Ringkasan aplikasi", "Gambaran singkat produk dan teknologinya"],
  ["02", "Akun tester", "Email, NIM, dan kata sandi siap pakai"],
  ["03", "Cara menjalankan", "Perintah terminal dan alamat halaman"],
  ["04", "Demo QRIS & alur uji", "Link publik yang bisa langsung dibuka"],
  ["05", "Checklist fitur", "Daftar uji per peran pengguna"],
  ["06", "Catatan penting", "Batas simulasi dan kesiapan produksi"],
];

coverItems.forEach((item, index) => {
  const x = MARGIN + 26 + (index % 2) * 232;
  const y = 405 + Math.floor(index / 2) * 60;

  doc.roundedRect(x, y, 30, 30, 8).fill(GREEN_SOFT);
  doc
    .fillColor(GREEN)
    .font("Helvetica-Bold")
    .fontSize(9)
    .text(item[0], x, y + 11, { width: 30, align: "center" });

  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(9.4)
    .text(item[1], x + 40, y + 2, { width: 160 });

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(7.6)
    .text(item[2], x + 40, y + 16, { width: 160, lineGap: 1.5 });
});

doc
  .fillColor("#9fd8c5")
  .font("Helvetica")
  .fontSize(8.2)
  .text("Disusun untuk pengujian internal  •  7 Desember 2026", MARGIN, PAGE_H - 88);

doc
  .fillColor("#7ec7b0")
  .font("Helvetica")
  .fontSize(7.2)
  .text("KoperasiKita  •  Versi dokumen 2.0", MARGIN, PAGE_H - 72);

/* =============================== DAFTAR ISI =============================== */

doc.addPage();

doc
  .fillColor(GREEN)
  .font("Helvetica-Bold")
  .fontSize(8)
  .text("DAFTAR ISI", MARGIN, MARGIN, { characterSpacing: 1.4 });

doc
  .fillColor(GREEN_DARK)
  .font("Helvetica-Bold")
  .fontSize(23)
  .text("Yang ada di dalam panduan", MARGIN, MARGIN + 16);

doc
  .fillColor(MUTED)
  .font("Helvetica")
  .fontSize(9.4)
  .text(
    "Dokumen ini disusun singkat agar tester bisa langsung mencoba aplikasi\n" +
      "tanpa perlu membaca kode terlebih dahulu.",
    MARGIN,
    MARGIN + 50,
    { lineGap: 3 }
  );

doc.y = MARGIN + 92;
doc
  .moveTo(MARGIN, doc.y)
  .lineTo(MARGIN + CONTENT_W, doc.y)
  .lineWidth(1)
  .strokeColor(LINE)
  .stroke();
doc.y += 18;

const toc = [
  ["1", "Ringkasan Aplikasi", "Apa yang dibangun dan data awal yang tersedia"],
  ["2", "Akun Tester", "Admin, mahasiswa, dan akun untuk uji pendaftaran"],
  ["3", "Cara Menjalankan", "Instalasi, seed database, build, dan start"],
  ["4", "Halaman Penting & Demo QRIS", "Portal mahasiswa, admin, dan link QRIS publik"],
  ["5", "Alur Uji Cepat", "Urutan pengujian yang disarankan"],
  ["6", "Checklist Fitur", "Daftar fitur per peran pengguna"],
  ["7", "Catatan Penting", "Batas simulasi dan hal yang perlu disiapkan"],
  ["8", "Struktur Proyek", "Letak file utama aplikasi"],
];

toc.forEach((item, index) => tocRow(index + 1, item[1], item[2]));

/* =============================== 1. RINGKASAN =============================== */

doc.addPage();

section(
  1,
  "Ringkasan Aplikasi",
  "Koperasi digital untuk mahasiswa: belanja, dompet, agenda, event, dan pinjaman."
);

paragraph(
  "KoperasiKita adalah aplikasi koperasi mahasiswa berbasis web dengan dua pengalaman utama: " +
    "portal mahasiswa dan panel admin. Mahasiswa dapat mendaftar dengan NIM dan email kampus, " +
    "berbelanja di marketplace, membuka lapak, mendaftar tenant event, menggunakan KoperasiPay, " +
    "serta mengajukan dana darurat mikro."
);

statCards([
  { value: "40", label: "Produk awal" },
  { value: "5", label: "Lapak penjual" },
  { value: "5", label: "Akun mahasiswa" },
  { value: "2", label: "Akun admin" },
]);

paragraph("Teknologi dan keamanan", { bold: true, size: 10.2 });
paragraph(
  "Frontend React + Vite, backend Node.js + Express, dan database MySQL. " +
    "Autentikasi memakai JWT dan bcrypt, stok dikunci transaksional saat checkout, " +
    "dan setiap aktivitas penting tercatat pada audit log."
);

callout(
  "Portal terpisah, data tetap satu",
  "Pengunjung yang membuka alamat utama diarahkan ke portal mahasiswa. " +
    "Panel admin hanya dapat diakses melalui /admin dan memakai akun admin."
);

paragraph("Peran pengguna", { bold: true, size: 10.2 });

table(
  ["Peran", "Akses utama"],
  [
    ["Mahasiswa", "Belanja, keranjang, pesanan, lapak, event tenant, dana darurat, KoperasiPay, profil, dan kalender."],
    ["Admin", "Verifikasi anggota, pesanan, tenant, pinjaman, produk, lapak, mutasi saldo, dan audit log."],
  ],
  [110, 389],
  { fontSize: 8.4 }
);

paragraph("Data awal yang tersedia", { bold: true, size: 10.2 });

table(
  ["Data", "Jumlah", "Keterangan"],
  [
    ["Produk marketplace", "40", "Tersebar pada lima lapak"],
    ["Akun mahasiswa", "5", "Semua sudah terverifikasi"],
    ["Lapak penjual", "5", "Satu lapak per mahasiswa"],
    ["Event aktif", "1", "Festival Kampus 2026"],
    ["Pesanan & pinjaman", "2", "Satu contoh pesanan dan satu dana darurat"],
  ],
  [160, 60, 279],
  { fontSize: 8.4 }
);

/* =============================== 2. AKUN TESTER =============================== */

doc.addPage();

section(
  2,
  "Akun Tester",
  "Gunakan akun di bawah ini untuk mencoba semua peran tanpa mendaftar terlebih dahulu."
);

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
paragraph(
  "Semua akun mahasiswa memakai kata sandi yang sama: mahasiswa123",
  { color: GREEN_DARK, size: 9 }
);

table(
  ["Nama", "NIM", "Email kampus", "Kata sandi"],
  [
    ["Budi Sandira", "2532001", "budi.sandira@student.univ.ac.id", "mahasiswa123"],
    ["Irwan Bulolo", "2532002", "irwan.bulolo@student.univ.ac.id", "mahasiswa123"],
    ["Pari Wijaya", "2532003", "pari.wijaya@student.univ.ac.id", "mahasiswa123"],
    ["Reza Gultom", "2532004", "reza.gultom@student.univ.ac.id", "mahasiswa123"],
    ["Albert Hans", "2532005", "albert.hans@student.univ.ac.id", "mahasiswa123"],
    ["Juan Sanjaya", "2532006", "juan.sanjaya@student.univ.ac.id", "mahasiswa123"],
    ["Pandi Dita", "2532007", "pandi.dita@student.univ.ac.id", "mahasiswa123"],
    ["Alex Henouch", "2532008", "alex.henouch@student.univ.ac.id", "mahasiswa123"],
    ["Putri Sari", "2532009", "putri.sari@student.univ.ac.id", "mahasiswa123"],
  ],
  [127, 52, 216, 104],
  { fontSize: 8.1 }
);

paragraph("Akun untuk menguji pendaftaran", { bold: true, size: 10.2 });

table(
  ["Nama", "NIM", "Email kampus", "Status"],
  [
    ["Mahasiswa Uji", "2532011", "smoke.test@student.univ.ac.id", "Belum terdaftar"],
  ],
  [127, 52, 216, 104],
  { fontSize: 8.1 }
);

callout(
  "Cara cepat mencoba",
  "Masuk sebagai Budi Sandira untuk melihat akun yang sudah punya lapak dan produk. " +
    "Gunakan Mahasiswa Uji untuk mencoba alur daftar, lalu setujui dari panel admin.",
  "gold"
);

/* =============================== 3. CARA MENJALANKAN =============================== */

doc.addPage();

section(
  3,
  "Cara Menjalankan Aplikasi",
  "Jalankan dari folder proyek. Pastikan MySQL sudah aktif sebelum memulai."
);

paragraph("Langkah pertama", { bold: true, size: 10.2 });

codeBlock([
  "npm.cmd install",
  "node scripts/setup-v2.js",
  "npm.cmd run build",
  "npm.cmd start",
]);

paragraph(
  "Perintah setup-v2.js membuat ulang struktur dan data awal. Jalankan hanya saat " +
    "ingin menyiapkan database bersih atau mengulang demo QRIS."
);

paragraph("Alamat aplikasi", { bold: true, size: 10.2 });

table(
  ["Halaman", "Alamat"],
  [
    ["Portal mahasiswa", "http://localhost:3000/mahasiswa"],
    ["Panel admin", "http://localhost:3000/admin"],
    ["Kesehatan API", "http://localhost:3000/api/health"],
  ],
  [160, 339]
);

paragraph(
  "Database default menggunakan MySQL lokal. Konfigurasi koneksi dan alamat publik " +
    "berada pada file .env.",
  { size: 9.2 }
);

callout(
  "Jika port 3000 sudah dipakai",
  "Hentikan proses Node lain terlebih dahulu, lalu jalankan npm.cmd start kembali. " +
    "Aplikasi hanya berjalan jika koneksi database berhasil."
);

paragraph("Perintah bantu", { bold: true, size: 10.2 });

table(
  ["Perintah", "Fungsi"],
  [
    ["npm.cmd test", "Menjalankan smoke test API"],
    ["node scripts/setup-v2.js", "Menyiapkan ulang data awal"],
    ["node scripts/generate-pdf.js", "Membuat ulang dokumen ini"],
  ],
  [230, 269],
  { fontSize: 8.4 }
);

/* =============================== 4. HALAMAN & DEMO QRIS =============================== */

doc.addPage();

section(
  4,
  "Halaman Penting & Demo QRIS",
  "Gunakan alamat berikut saat menguji. Link QRIS di bawah sudah memakai token yang valid."
);

linkRow("Portal mahasiswa", "http://localhost:3000/mahasiswa");
linkRow("Panel admin", "http://localhost:3000/admin");
linkRow("Demo QRIS publik", "http://localhost:3000/bayar/demo-qris-001");

callout(
  "Kenapa /bayar/:token tidak bisa dibuka?",
  "Teks :token adalah placeholder, bukan alamat asli. Alamat yang benar berisi kode " +
    "pesanan, misalnya /bayar/demo-qris-001. Token demo tersebut sudah disiapkan oleh seed.",
  "gold"
);

paragraph("Cara menguji QRIS publik", { bold: true, size: 10.2 });

steps([
  "Buka http://localhost:3000/bayar/demo-qris-001 pada browser komputer atau ponsel.",
  "Periksa rincian pesanan: lapak, daftar barang, total, lokasi, dan jam pengambilan.",
  "Tekan Konfirmasi Pembayaran. Sistem mencatat pembayaran dan meneruskan dana ke penjual.",
  "Halaman berubah menjadi nota Pembayaran Berhasil. Simpan atau tunjukkan nota tersebut.",
  "Untuk mengulang demo, jalankan node scripts/setup-v2.js lalu buka kembali link yang sama.",
]);

callout(
  "Pembeli tetap anonim",
  "Halaman QRIS publik tidak menampilkan identitas pembeli. Dana penjual dikreditkan " +
    "setelah konfirmasi, dan status pesanan berubah menjadi diproses."
);

/* =============================== 5. ALUR UJI CEPAT =============================== */

doc.addPage();

section(
  5,
  "Alur Uji Cepat",
  "Ikuti urutan ini untuk memeriksa alur utama dari pendaftaran sampai pembayaran."
);

steps([
  "Buka portal mahasiswa, cari produk, lalu coba filter kategori, harga, dan urutan.",
  "Masukkan beberapa produk ke keranjang, ubah jumlah, dan hapus salah satu item.",
  "Lakukan checkout, pilih KoperasiPay, dan perhatikan konfirmasi saldo sebelum bayar.",
  "Ulangi checkout dengan QRIS. Unduh atau tampilkan QR, lalu buka halaman pembayaran publik.",
  "Buka detail pesanan, cek status, dan coba batalkan satu pesanan untuk melihat refund.",
  "Masuk ke Lapak Saya, tambah produk baru, lalu edit harga dan stoknya.",
  "Daftar Event Tenant, pilih kategori, dan kirim pendaftaran.",
  "Ajukan Dana Darurat, periksa rincian biaya, dan lihat status pengajuan.",
  "Buka KoperasiPay, sembunyikan saldo, cari mutasi, lalu coba top up dengan OTP WhatsApp.",
  "Buka Profil dan kalender. Tambahkan agenda, lalu ganti bulan dan tahun.",
  "Masuk sebagai admin, setujui pendaftaran Mahasiswa Uji, dan periksa detail anggotanya.",
  "Verifikasi pesanan, tenant, dan pinjaman. Terakhir buka Audit Log.",
]);

callout(
  "Tips pengujian",
  "Gunakan dua jendela browser: satu untuk mahasiswa dan satu untuk admin. " +
    "Dengan begitu, perubahan status dapat langsung terlihat tanpa keluar-masuk akun."
);

/* =============================== 6. CHECKLIST FITUR =============================== */

doc.addPage();

section(
  6,
  "Checklist Fitur",
  "Centang secara manual saat pengujian. Setiap baris mewakili satu skenario utama."
);

paragraph("Portal mahasiswa", { bold: true, size: 10.2 });

stepsTwoColumn([
  "Daftar dengan NIM dan email kampus, lalu cek status pendaftaran.",
  "Login setelah akun disetujui dan lihat sapaan serta ringkasan saldo.",
  "Cari produk, filter kategori, atur rentang harga, dan ubah urutan katalog.",
  "Tambah ke keranjang, ubah jumlah, hapus item, dan lihat badge keranjang.",
  "Checkout multi-item per lapak dengan konfirmasi pembayaran.",
  "Bayar dengan KoperasiPay dan lihat pesan saldo kurang di dalam modal.",
  "Bayar dengan QRIS dan buka halaman publik dari token pesanan.",
  "Batalkan pesanan dan pastikan stok serta saldo kembali.",
  "Kelola lapak: tambah, edit, dan hapus produk beserta gambarnya.",
  "Daftar event tenant dan pantau status persetujuan.",
  "Ajukan dana darurat dan lihat simulasi biaya serta cicilan.",
  "Top up KoperasiPay melalui OTP WhatsApp.",
  "Ubah profil, ganti kata sandi, dan atur notifikasi.",
  "Tambahkan agenda kalender dan periksa agenda otomatis dari pesanan, pinjaman, dan event.",
]);

paragraph("Panel admin", { bold: true, size: 10.2 });

stepsTwoColumn([
  "Setujui atau tolak pendaftaran anggota dengan alasan yang jelas.",
  "Buka detail anggota dan periksa data NIM, email, serta dokumen verifikasi.",
  "Verifikasi pembayaran transfer dan periksa bukti yang diunggah.",
  "Tinjau pengajuan tenant event dan dana darurat.",
  "Periksa stok, produk, lapak, dan mutasi KoperasiPay.",
  "Buka Audit Log untuk melihat jejak aktivitas penting.",
]);

/* =============================== 7. CATATAN PENTING =============================== */

doc.addPage();

section(
  7,
  "Catatan Penting",
  "Baca bagian ini sebelum memakai aplikasi di luar lingkungan pengujian."
);

callout(
  "QRIS masih simulasi internal",
  "QR pada aplikasi ini bukan QRIS berlisensi. Untuk menerima uang nyata, gunakan " +
    "payment gateway resmi seperti Midtrans, Xendit, atau penyerap QRIS berizin.",
  "gold"
);

callout(
  "OTP WhatsApp membutuhkan penyedia",
  "Kode OTP dikirim melalui penyedia WhatsApp. Tanpa token provider, kode akan tampil " +
    "di layar pada mode pengembangan agar alur tetap bisa diuji."
);

callout(
  "Alamat publik untuk scan dari ponsel",
  "Isi PUBLIC_APP_URL pada .env dengan IP LAN komputer, misalnya http://192.168.1.10:3000, " +
    "agar QR dapat dibuka dari kamera ponsel."
);

paragraph("Sebelum dipakai produksi", { bold: true, size: 10.2 });
steps([
  "Aktifkan HTTPS dan domain resmi.",
  "Ganti kredensial default serta rahasiakan file .env.",
  "Siapkan backup database dan pemantauan server.",
  "Terapkan rate limit dan logging keamanan.",
  "Lengkapi syarat dan ketentuan, kebijakan privasi, serta dokumen koperasi.",
]);

/* =============================== 8. STRUKTUR =============================== */

doc.addPage();

section(
  8,
  "Struktur Proyek",
  "Bagian yang paling sering dibuka saat pengembangan atau presentasi."
);

table(
  ["Lokasi", "Isi"],
  [
    ["src/routes/koperasi-v2.js", "API marketplace, KoperasiPay, event, pinjaman"],
    ["scripts/setup-v2.js", "Pembuatan tabel dan data awal"],
    ["databases/seed-v2.sql", "Seed SQL untuk komputer lain"],
    ["frontend-web/src/pages/StudentPortal.jsx", "Portal mahasiswa"],
    ["frontend-web/src/pages/Dashboard.jsx", "Ringkasan panel admin"],
    ["frontend-web/src/components/ProfileCalendar.jsx", "Kalender agenda"],
    ["docs/KoperasiKita_Panduan_Aplikasi.pdf", "Salinan dokumen ini"],
  ],
  [250, 249],
  { fontSize: 8.3 }
);

paragraph(
  "Simpan dokumen ini bersama folder proyek. Jika data direset, jalankan ulang " +
    "setup-v2.js agar akun tester dan demo QRIS tersedia kembali.",
  { size: 9, color: MUTED }
);

doc.moveDown(0.6);
callout(
  "Selesai",
  "Semua akun pada dokumen ini siap dipakai. Mulai dari portal mahasiswa, lalu masuk " +
    "ke panel admin untuk melihat sisi persetujuan dan verifikasi."
);

/* =============================== FOOTER =============================== */

const range = doc.bufferedPageRange();

for (let i = range.start; i < range.start + range.count; i += 1) {
  doc.switchToPage(i);

  if (i === range.start) continue;

  const oldBottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;

  doc
    .moveTo(MARGIN, PAGE_H - 50)
    .lineTo(PAGE_W - MARGIN, PAGE_H - 50)
    .lineWidth(0.6)
    .strokeColor(LINE)
    .stroke();

  doc
    .fillColor("#8fa8a0")
    .font("Helvetica")
    .fontSize(7.2)
    .text("KoperasiKita  •  Panduan Aplikasi", MARGIN, PAGE_H - 41, { width: 230 });

  doc
    .fillColor("#8fa8a0")
    .font("Helvetica")
    .fontSize(7.2)
    .text(
      `Halaman ${i - range.start + 1} dari ${range.count}`,
      PAGE_W - MARGIN - 150,
      PAGE_H - 41,
      { width: 150, align: "right" }
    );

  doc.page.margins.bottom = oldBottom;
}

doc.end();

stream.on("finish", () => {
  console.log("PDF dibuat:");
  console.log(OUTPUT_PROJECT);
});
