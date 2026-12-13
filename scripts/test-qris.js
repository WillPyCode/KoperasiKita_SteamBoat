/* Uji alur QRIS tanpa OTP. */
require("dotenv").config({ quiet: true });

const mysql = require("mysql2/promise");

const BASE = process.env.SMOKE_BASE || "http://localhost:3100";

/* Pesanan uji dihapus lagi setelah selesai agar data demo tetap bersih. */
const ujiOrders = [];

async function bersihkanUji() {
  if (ujiOrders.length === 0) return;

  const koneksi = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "db_koperasi_kampus"
  });

  const [orders] = await koneksi.query(
    "SELECT id FROM pesanan_marketplace WHERE id_eksternal IN (?)",
    [ujiOrders]
  );

  for (const order of orders) {
    const [mutasi] = await koneksi.query(
      "SELECT id, id_dompet, arah_dana, nominal FROM mutasi_dompet WHERE id_referensi = ?",
      [order.id]
    );

    for (const baris of mutasi) {
      const selisih =
        baris.arah_dana === "MASUK" ? -Number(baris.nominal) : Number(baris.nominal);

      await koneksi.query(
        "UPDATE dompet SET saldo_aktif = saldo_aktif + ? WHERE id = ?",
        [selisih, baris.id_dompet]
      );
      await koneksi.query("DELETE FROM mutasi_dompet WHERE id = ?", [baris.id]);
    }

    const [detail] = await koneksi.query(
      "SELECT id_produk, jumlah FROM detail_pesanan_marketplace WHERE id_pesanan = ?",
      [order.id]
    );

    for (const item of detail) {
      if (item.id_produk) {
        await koneksi.query(
          "UPDATE produk_marketplace SET stok = stok + ? WHERE id = ?",
          [item.jumlah, item.id_produk]
        );
      }
    }

    await koneksi.query("DELETE FROM detail_pesanan_marketplace WHERE id_pesanan = ?", [
      order.id
    ]);
    await koneksi.query("DELETE FROM pesanan_marketplace WHERE id = ?", [order.id]);
  }

  await koneksi.end();
  ujiOrders.length = 0;
}


async function panggil(path, { method = "GET", token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
}

async function login(email) {
  const r = await panggil("/api/v2/public/student-login", {
    method: "POST",
    body: { email, password: "mahasiswa123" }
  });
  if (r.status !== 200) throw new Error("login " + email + " -> " + r.status);
  return r.data.token;
}

let lulus = 0;
let gagal = 0;
function cek(ok, label, info) {
  if (ok) {
    lulus++;
    console.log("  OK   " + label);
  } else {
    gagal++;
    console.log("  GAGAL " + label + (info ? " — " + JSON.stringify(info) : ""));
  }
}

(async () => {
  const pembeli = await login("irwan.bulolo@student.univ.ac.id");
  const pembayarLain = await login("pari.wijaya@student.univ.ac.id");

  const katalog = await panggil("/api/v2/student/products?limit=60", { token: pembeli });
  const produkList = katalog.data.products || [];

  console.log("\n[1] Buat pesanan QRIS");
  let order = null;

  for (const produk of produkList) {
    if (produk.stok < 1) continue;
    const buat = await panggil("/api/v2/student/orders", {
      method: "POST",
      token: pembeli,
      body: { produkId: produk.id, jumlah: 1, metode: "qris", catatan: "uji qris" }
    });
    if (buat.status === 200 || buat.status === 201) {
      order = buat.data;
      ujiOrders.push(order.id);
      break;
    }
  }

  cek(Boolean(order?.id), "Pesanan QRIS dibuat");
  if (!order) throw new Error("gagal membuat pesanan QRIS");
  const orderId = order.id;

  console.log("\n[2] QR pesanan");
  const qris = await panggil(`/api/v2/student/orders/${orderId}/qris`, { token: pembeli });
  cek(qris.status === 200, "GET qris 200", qris.status);
  cek(
    typeof qris.data?.qrDataUrl === "string" && qris.data.qrDataUrl.startsWith("data:image/png"),
    "QR berupa PNG data URL"
  );
  cek(
    typeof qris.data?.paymentUrl === "string" && qris.data.paymentUrl.includes("/bayar/"),
    "paymentUrl menuju halaman bayar",
    qris.data?.paymentUrl
  );
  cek(qris.data?.payload === undefined, "field payload duplikat sudah hilang");

  console.log("\n[3] Halaman publik");
  const publik = await panggil(`/api/v2/public/qris/${orderId}`);
  cek(publik.status === 200, "GET publik 200", publik.status);
  cek(publik.data?.bisaDibayar === true, "bisaDibayar true");
  cek(Boolean(publik.data?.lapak), "nama lapak terisi", publik.data?.lapak);
  cek(Array.isArray(publik.data?.items) && publik.data.items.length > 0, "rincian item ada");

  console.log("\n[4] Pemindai mahasiswa lain");
  const lihat = await panggil(`/api/v2/student/orders/${orderId}`, { token: pembayarLain });
  cek(lihat.status === 200, "Mahasiswa lain bisa melihat pesanan QRIS pending", lihat.status);
  cek(lihat.data?.kode === qris.data?.kode, "kode pesanan sama");

  console.log("\n[5] Bayar dari saldo mahasiswa lain");
  const bayar = await panggil(`/api/v2/student/orders/${orderId}/qris/pay`, {
    method: "POST",
    token: pembayarLain,
    body: {}
  });
  cek(bayar.status === 200, "Pembayaran QRIS berhasil", bayar);
  cek(bayar.data?.status === "confirmed", "Status confirmed");

  const ulang = await panggil(`/api/v2/student/orders/${orderId}/qris/pay`, {
    method: "POST",
    token: pembayarLain,
    body: {}
  });
  cek(ulang.status === 400, "Pembayaran ganda ditolak", ulang.status);

  const publikLagi = await panggil(`/api/v2/public/qris/${orderId}`);
  cek(publikLagi.data?.bisaDibayar === false, "bisaDibayar false setelah lunas");

  const konfirmasi = await panggil(`/api/v2/public/qris/${orderId}/confirm`, {
    method: "POST",
    body: {}
  });
  cek(konfirmasi.data?.alreadyPaid === true, "Konfirmasi publik mendeteksi sudah lunas");
  cek(
    typeof konfirmasi.data?.referensi === "string" && konfirmasi.data.referensi.length > 0,
    "referensi ikut dikembalikan"
  );

  console.log("\n[6] Metode non-QRIS ditolak");
  let transfer = null;
  for (const produk of produkList) {
    if (produk.stok < 1) continue;
    const buat = await panggil("/api/v2/student/orders", {
      method: "POST",
      token: pembeli,
      body: { produkId: produk.id, jumlah: 1, metode: "transfer", catatan: "uji transfer" }
    });
    if (buat.status === 200 || buat.status === 201) {
      transfer = buat.data;
      ujiOrders.push(transfer.id);
      break;
    }
  }

  const qrisTransfer = await panggil(`/api/v2/student/orders/${transfer?.id}/qris`, {
    token: pembeli
  });
  cek(qrisTransfer.status === 400, "QRIS ditolak untuk pesanan transfer", qrisTransfer.status);

  const publikTransfer = await panggil(`/api/v2/public/qris/${transfer?.id}`);
  cek(publikTransfer.status === 400, "Halaman publik menolak pesanan transfer", publikTransfer.status);

  console.log(`\n== Hasil QRIS: ${lulus} lulus, ${gagal} gagal ==`);
  if (gagal > 0) process.exitCode = 1;
})()
  .catch((e) => {
    console.error("ERROR:", e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await bersihkanUji();
      console.log("Data uji QRIS dibersihkan.");
    } catch (err) {
      console.error("Gagal membersihkan data uji:", err.message);
    }
  });
