import { apiRequest } from "./client";

/* ALUR PENDAFTARAN MAHASISWA (DIPAKAI PORTAL DAN MODAL REGISTRASI) */

export function daftarMahasiswa({
  nama,
  nim,
  email,
  prodi,
  telepon,
  password
}) {
  return apiRequest("/v2/public/register-student", {
    method: "POST",
    auth: false,
    body: {
      nama_lengkap: String(nama || "").trim(),
      nim: String(nim || "").trim(),
      campus_email: String(email || "").trim().toLowerCase(),
      program_studi: String(prodi || "").trim(),
      telepon: String(telepon || "").trim(),
      password
    }
  });
}
