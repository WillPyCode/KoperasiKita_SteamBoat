/* KLIEN API KOPERASIKITA */

const TOKEN_KEY = "koperasiToken";
const SESSION_KEY = "koperasiAdminSession";
const STUDENT_TOKEN_KEY = "koperasiStudentToken";
const STUDENT_SESSION_KEY = "koperasiStudentSession";

/* PENYIMPANAN SESI */

function simpan(kunci, nilai) {
  try {
    if (kunci.token) sessionStorage.setItem(kunci.token, nilai.token);
    if (kunci.session) {
      sessionStorage.setItem(kunci.session, JSON.stringify(nilai.session || {}));
    }
  } catch (error) {
    console.error("Gagal menyimpan sesi:", error);
  }
}

function bacaToken(kunci) {
  try {
    return sessionStorage.getItem(kunci);
  } catch {
    return null;
  }
}

function bacaSesi(kunci) {
  try {
    const raw = sessionStorage.getItem(kunci);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error("Gagal membaca sesi:", error);
    return null;
  }
}

function hapus(kunci) {
  try {
    kunci.forEach((item) => sessionStorage.removeItem(item));
  } catch (error) {
    console.error("Gagal menghapus sesi:", error);
  }
}

/* SESI ADMIN */

export function saveSession(token, account) {
  simpan({ token: TOKEN_KEY, session: SESSION_KEY }, { token, session: account });
}

export function getToken() {
  return bacaToken(TOKEN_KEY);
}

export function getSession() {
  return bacaSesi(SESSION_KEY);
}

export function clearSession() {
  hapus([TOKEN_KEY, SESSION_KEY]);
}

export function isAuthenticated() {
  return Boolean(getToken() && getSession());
}

/* SESI MAHASISWA (TERPISAH DARI ADMIN) */

export function saveStudentSession(token, student) {
  simpan(
    { token: STUDENT_TOKEN_KEY, session: STUDENT_SESSION_KEY },
    { token, session: student }
  );
}

export function getStudentToken() {
  return bacaToken(STUDENT_TOKEN_KEY);
}

export function getStudentSession() {
  return bacaSesi(STUDENT_SESSION_KEY);
}

export function clearStudentSession() {
  hapus([STUDENT_TOKEN_KEY, STUDENT_SESSION_KEY]);
}

export function isStudentAuthenticated() {
  return Boolean(getStudentToken() && getStudentSession());
}

/* REQUEST KE BACKEND */

async function request(path, options = {}, token) {
  const { method = "GET", body, auth = true } = options;
  const headers = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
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
    error.data = data;
    throw error;
  }

  return data;
}

/* UNGGAH BERKAS MULTIPART (GAMBAR PRODUK / BUKTI TRANSFER) */

async function upload(path, file, token) {
  const form = new FormData();
  form.append("file", file);

  let response;

  try {
    response = await fetch(`/api${path}`, {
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

export function apiRequest(path, options) {
  return request(path, options, getToken());
}

export function studentRequest(path, options) {
  return request(path, options, getStudentToken());
}

export function uploadFile(file) {
  return upload("/v2/uploads", file, getToken());
}

export function studentUpload(file) {
  return upload("/v2/student/uploads", file, getStudentToken());
}
