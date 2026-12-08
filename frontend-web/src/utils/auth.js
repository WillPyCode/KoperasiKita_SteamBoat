/* =========================
   UTILITAS AUTENTIKASI
   Login, registrasi, dan sesi admin melalui API backend.
========================= */

import {
  apiRequest,
  saveSession,
  getSession,
  clearSession,
  isAuthenticated
} from "../api/client";

/* LOGIN ADMIN */

export async function loginAdmin(email, password) {
  try {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      auth: false,
      body: { email, password }
    });

    saveSession(data.token, data.account);

    return {
      ok: true,
      account: data.account
    };
  } catch (error) {
    return {
      ok: false,
      message: error.message || "Email atau kata sandi salah."
    };
  }
}

/* REGISTRASI AKUN PENGURUS */

export async function registerAdmin({
  nama,
  email,
  telepon,
  password
}) {
  try {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      auth: false,
      body: { nama, email, telepon, password }
    });

    return {
      ok: true,
      account: data.account
    };
  } catch (error) {
    return {
      ok: false,
      message: error.message || "Pendaftaran gagal."
    };
  }
}

/* UBAH KATA SANDI */

export async function changePassword(
  currentPassword,
  newPassword
) {
  try {
    const data = await apiRequest("/auth/password", {
      method: "PUT",
      body: { currentPassword, newPassword }
    });

    return {
      ok: true,
      message: data.message
    };
  } catch (error) {
    return {
      ok: false,
      message: error.message || "Gagal mengubah kata sandi."
    };
  }
}

/* AMBIL SESI ADMIN YANG SEDANG LOGIN */

export function getAdminSession() {
  return getSession();
}

/* HAPUS SESI ADMIN */

export function clearAdminSession() {
  clearSession();
}

/* CEK STATUS LOGIN */

export function cekLogin() {
  return isAuthenticated();
}
