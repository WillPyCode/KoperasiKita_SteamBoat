/* KLIEN API KOPERASIKITA */

const TOKEN_KEY = "koperasiToken";
const SESSION_KEY = "koperasiAdminSession";

/* SIMPAN SESI LOGIN (HANYA TOKEN, BUKAN DATA APLIKASI) */

export function saveSession(token, account) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(account));
  } catch (error) {
    console.error("Gagal menyimpan sesi:", error);
  }
}

export function getToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error("Gagal membaca sesi:", error);
    return null;
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem("adminDemo");
  } catch (error) {
    console.error("Gagal menghapus sesi:", error);
  }
}

export function isAuthenticated() {
  return Boolean(getToken() && getSession());
}

/* REQUEST KE BACKEND */

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    auth = true
  } = options;

  const headers = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;

  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server. Pastikan backend sedang berjalan."
    );
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(
      data?.error || `Permintaan gagal (${response.status}).`
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

/* UNGGAH BERKAS MULTIPART (GAMBAR PRODUK / BUKTI TRANSFER) */

export async function uploadFile(file) {
  const token = getToken();
  const form = new FormData();
  form.append("file", file);

  let response;

  try {
    response = await fetch("/api/v2/uploads", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form
    });
  } catch {
    throw new Error(
      "Tidak dapat mengunggah berkas. Pastikan backend sedang berjalan."
    );
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || `Unggah gagal (${response.status}).`);
  }

  return data;
}

/* =========================
   SESI MAHASISWA (TERPISAH DARI ADMIN)
========================= */

const STUDENT_TOKEN_KEY = "koperasiStudentToken";
const STUDENT_SESSION_KEY = "koperasiStudentSession";

export function saveStudentSession(token, student) {
  try {
    sessionStorage.setItem(STUDENT_TOKEN_KEY, token);
    sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(student || {}));
  } catch (error) {
    console.error("Gagal menyimpan sesi mahasiswa:", error);
  }
}

export function getStudentToken() {
  try {
    return sessionStorage.getItem(STUDENT_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStudentSession() {
  try {
    const raw = sessionStorage.getItem(STUDENT_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearStudentSession() {
  try {
    sessionStorage.removeItem(STUDENT_TOKEN_KEY);
    sessionStorage.removeItem(STUDENT_SESSION_KEY);
  } catch (error) {
    console.error("Gagal menghapus sesi mahasiswa:", error);
  }
}

export function isStudentAuthenticated() {
  return Boolean(getStudentToken() && getStudentSession());
}

/* REQUEST API MAHASISWA */

export async function studentRequest(path, options = {}) {
  const { method = "GET", body, auth = true } = options;
  const headers = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getStudentToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;

  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server. Pastikan backend sedang berjalan."
    );
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const error = new Error(
      data?.error || `Permintaan gagal (${response.status}).`
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

/* UNGGAH BERKAS SEBAGAI MAHASISWA */

export async function studentUpload(file) {
  const token = getStudentToken();
  const form = new FormData();
  form.append("file", file);

  let response;

  try {
    response = await fetch("/api/v2/student/uploads", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form
    });
  } catch {
    throw new Error(
      "Tidak dapat mengunggah berkas. Pastikan backend sedang berjalan."
    );
  }

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(data?.error || `Unggah gagal (${response.status}).`);
  }

  return data;
}
