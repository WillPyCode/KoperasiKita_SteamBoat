/**
 * Pengiriman kode OTP melalui email (SMTP) dan/atau WhatsApp.
 *
 * Kanal dipilih dari environment:
 *   OTP_CHANNEL=auto|email|whatsapp   (default: auto)
 *
 * Email memakai SMTP generik sehingga bisa dipakai Gmail, kampus,
 * Mailgun, Brevo, Amazon SES, dan penyedia lain yang menyediakan SMTP.
 * WhatsApp memakai API Fonnte (mudah dipakai di Indonesia) atau endpoint
 * kompatibel yang menerima Authorization token + form target/message.
 *
 * Bila tidak ada kanal yang dikonfigurasi, fungsi mengembalikan
 * { sent: false } dan endpoint reset akan memakai mode lokal (devOtp).
 */

const nodemailer = require("nodemailer");

const teks = (value) => String(value ?? "").trim();

const ada = (value) => Boolean(teks(value));

function normalisasiTelepon(value) {
  let digit = String(value || "").replace(/\D/g, "");

  if (!digit) return "";

  if (digit.startsWith("0")) {
    digit = "62" + digit.slice(1);
  } else if (digit.startsWith("8")) {
    digit = "62" + digit;
  }

  return digit;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function templateEmail({ nama, otp }) {
  const namaAman = escapeHtml(nama || "Pengguna KoperasiKita");

  return {
    subject: "Kode Verifikasi Reset Kata Sandi KoperasiKita",
    text: [
      `Halo ${nama || "Pengguna KoperasiKita"},`,
      "",
      `Kode verifikasi Anda: ${otp}`,
      "",
      "Kode berlaku 10 menit dan hanya dapat digunakan sekali.",
      "Abaikan email ini bila Anda tidak meminta reset kata sandi.",
      "",
      "KoperasiKita",
    ].join("\n"),
    html: `
      <div style="font-family:Inter,Arial,sans-serif;background:#f2f7f5;padding:32px 16px">
        <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dbe7e2;border-radius:18px;overflow:hidden">
          <div style="background:linear-gradient(135deg,#00876a,#006b53);padding:24px 28px;color:#ffffff">
            <div style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;opacity:.9">KoperasiKita</div>
            <h1 style="margin:6px 0 0;font-size:21px">Kode Verifikasi</h1>
          </div>
          <div style="padding:28px">
            <p style="margin:0 0 12px;color:#1f2d3a">Halo <strong>${namaAman}</strong>,</p>
            <p style="margin:0 0 18px;color:#4c625b;line-height:1.6">
              Gunakan kode berikut untuk mengatur ulang kata sandi akun Anda.
            </p>
            <div style="background:#eef7f3;border:1px dashed #a9d8c8;border-radius:14px;padding:18px;text-align:center">
              <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#006b53">${otp}</div>
              <div style="margin-top:6px;font-size:12px;color:#5c6a75">Berlaku 10 menit</div>
            </div>
            <p style="margin:18px 0 0;color:#7b8794;font-size:13px;line-height:1.6">
              Kode hanya dapat dipakai sekali. Abaikan email ini bila Anda tidak
              meminta reset kata sandi.
            </p>
          </div>
        </div>
      </div>
    `,
  };
}

async function kirimEmailOtp({ email, nama, otp }) {
  if (!email) {
    return { sent: false, channel: "email", reason: "Email tidak tersedia." };
  }

  const host = teks(process.env.SMTP_HOST);
  const user = teks(process.env.SMTP_USER);
  const pass = teks(process.env.SMTP_PASS);
  const url = teks(process.env.SMTP_URL);

  if (!url && (!host || !user || !pass)) {
    return {
      sent: false,
      channel: "email",
      reason: "SMTP belum dikonfigurasi.",
    };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE === "true" || (process.env.SMTP_SECURE !== "false" && port === 465);

  const transporter = url
    ? nodemailer.createTransport(url)
    : nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });

  const template = templateEmail({ nama, otp });
  const from = teks(process.env.MAIL_FROM) || user || "no-reply@koperasikita.id";

  await transporter.sendMail({
    from,
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  return { sent: true, channel: "email" };
}

async function kirimWhatsAppOtp({ telepon, nama, otp }) {
  const target = normalisasiTelepon(telepon);
  const token = teks(process.env.WHATSAPP_TOKEN || process.env.FONNTE_TOKEN);

  if (!target || !token) {
    return {
      sent: false,
      channel: "whatsapp",
      reason: "Token WhatsApp atau nomor HP belum tersedia.",
    };
  }

  const endpoint =
    teks(process.env.WHATSAPP_API_URL) || "https://api.fonnte.com/send";

  const pesan = [
    `KoperasiKita — Kode Verifikasi`,
    ``,
    `Halo ${nama || "Pengguna"},`,
    `Kode reset kata sandi Anda: *${otp}*`,
    ``,
    `Kode berlaku 10 menit dan hanya dapat dipakai sekali.`,
    `Abaikan pesan ini bila Anda tidak meminta reset kata sandi.`,
  ].join("\n");

  const body = new URLSearchParams({
    target,
    message: pesan,
    countryCode: "62",
  });

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: token,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(12000),
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || data?.status === false) {
    throw new Error(
      `WhatsApp gateway menolak permintaan (${response.status}): ${
        data?.reason || data?.message || "tanpa keterangan"
      }`
    );
  }

  return { sent: true, channel: "whatsapp" };
}

/**
 * Kirim OTP ke kanal yang tersedia.
 * auto: coba email dulu, lalu WhatsApp bila email gagal/tidak disetel.
 */
async function kirimOtp({ email, telepon, nama, otp, kanal: kanalOverride }) {
  const kanal = String(kanalOverride || process.env.OTP_CHANNEL || "auto").toLowerCase();
  const percobaan = [];

  const cobaEmail = async () => {
    try {
      const hasil = await kirimEmailOtp({ email, nama, otp });
      percobaan.push({ ...hasil });
      return hasil;
    } catch (error) {
      const hasil = {
        sent: false,
        channel: "email",
        reason: error.message,
      };
      percobaan.push(hasil);
      return hasil;
    }
  };

  const cobaWhatsApp = async () => {
    try {
      const hasil = await kirimWhatsAppOtp({ telepon, nama, otp });
      percobaan.push({ ...hasil });
      return hasil;
    } catch (error) {
      const hasil = {
        sent: false,
        channel: "whatsapp",
        reason: error.message,
      };
      percobaan.push(hasil);
      return hasil;
    }
  };

  if (kanal === "email") {
    const hasil = await cobaEmail();
    return { ...hasil, percobaan };
  }

  if (kanal === "whatsapp") {
    const hasil = await cobaWhatsApp();
    return { ...hasil, percobaan };
  }

  const emailHasil = await cobaEmail();

  if (emailHasil.sent) {
    return { ...emailHasil, percobaan };
  }

  const waHasil = await cobaWhatsApp();

  if (waHasil.sent) {
    return { ...waHasil, percobaan };
  }

  return {
    sent: false,
    channel: null,
    reason:
      "Belum ada kanal OTP eksternal yang berhasil. Periksa konfigurasi SMTP/WhatsApp.",
    percobaan,
  };
}

module.exports = {
  kirimOtp,
  kirimEmailOtp,
  kirimWhatsAppOtp,
  normalisasiTelepon,
};
