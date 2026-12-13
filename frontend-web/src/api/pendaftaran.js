import { apiRequest } from "./client";

/* ALUR PENDAFTARAN MAHASISWA (DIPAKAI PORTAL DAN MODAL REGISTRASI) */

export function cariMahasiswaInduk(nim, email) {
  const params = new URLSearchParams({
    nim: String(nim || "").trim(),
    campus_email: String(email || "").trim().toLowerCase()
  });

  return apiRequest(`/v2/public/student-lookup?${params.toString()}`, {
    auth: false
  });
}

export function cekStatusPendaftaran(email) {
  const params = new URLSearchParams({
    campus_email: String(email || "").trim().toLowerCase()
  });

  return apiRequest(`/v2/public/registration-status?${params.toString()}`, {
    auth: false
  });
}

export function daftarMahasiswa({ nim, email, telepon, password }) {
  return apiRequest("/v2/public/register-student", {
    method: "POST",
    auth: false,
    body: {
      nim: String(nim || "").trim(),
      campus_email: String(email || "").trim().toLowerCase(),
      telepon: String(telepon || "").trim(),
      password
    }
  });
}
