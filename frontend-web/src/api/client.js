/* KLIEN API KOPERASIKITA */

const TOKEN_KEY = "koperasiToken";
const SESSION_KEY = "koperasiAdminSession";
const STUDENT_TOKEN_KEY = "koperasiStudentToken";
const STUDENT_SESSION_KEY = "koperasiStudentSession";

/* ID unik tab untuk menghindari refresh ganda dari aksi sendiri. */
function buatClientId() {
  try {
    const tersimpan = sessionStorage.getItem("koperasiClientId");
    if (tersimpan) return tersimpan;
    const baru =
      globalThis.crypto?.randomUUID?.() ||
      `c-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem("koperasiClientId", baru);
    return baru;
  } catch {
    return `c-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

const CLIENT_ID = buatClientId();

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

const GRAPHQL_QUERY =
  "query ApiRequest($input: ApiRequestInput!) { api(input: $input) { status ok data error } }";

const GRAPHQL_MUTATION =
  "mutation ApiRequest($input: ApiRequestInput!) { api(input: $input) { status ok data error } }";

async function request(path, options = {}, token) {
  const { method = "GET", body, auth = true } = options;
  const headers = {
    "Content-Type": "application/json",
    "X-Client-Id": CLIENT_ID
  };

  if (auth && token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;

  try {
    response = await fetch("/api/graphql", {
      method: "POST",
      headers,
      body: JSON.stringify({
        query: method === "GET" ? GRAPHQL_QUERY : GRAPHQL_MUTATION,
        variables: {
          input: {
            path,
            method,
            body: body === undefined ? null : body
          }
        }
      })
    });
  } catch {
    throw new Error(
      "Tidak dapat terhubung ke server. Pastikan backend sedang berjalan."
    );
  }

  let payload = null;

  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      payload?.errors?.[0]?.message ||
        `Permintaan gagal (${response.status}).`
    );
  }

  if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
    throw new Error(payload.errors[0].message || "Terjadi kesalahan GraphQL.");
  }

  const hasil = payload?.data?.api;

  if (!hasil) {
    throw new Error("Respon GraphQL tidak valid.");
  }

  if (!hasil.ok) {
    const error = new Error(
      hasil.error || `Permintaan gagal (${hasil.status}).`
    );
    error.status = hasil.status;
    error.data = hasil.data;
    throw error;
  }

  return hasil.data;
}

/* UNGGAH BERKAS MULTIPART (GAMBAR PRODUK / BUKTI TRANSFER) */

async function upload(path, file, token) {
  const form = new FormData();
  form.append("file", file);

  let response;

  try {
    response = await fetch(`/api${path}`, {
      method: "POST",
      headers: {
        "X-Client-Id": CLIENT_ID,
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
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

/* BERLANGGANAN PERUBAHAN DARI BACKEND (SSE, TANPA POLLING) */

export function subscribeChanges(onChange, options = {}) {
  const token = options.token || getToken();
  if (!token || typeof fetch !== "function") return () => {};

  let selesai = false;
  let controller = null;

  const tunggu = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function jalankan() {
    while (!selesai) {
      controller = new AbortController();

      try {
        const response = await fetch("/api/v2/events", {
          headers: {
            Authorization: `Bearer ${token}`,
            "X-Client-Id": CLIENT_ID,
            Accept: "text/event-stream"
          },
          cache: "no-store",
          signal: controller.signal
        });

        if (!response.ok || !response.body) {
          throw new Error(`stream ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!selesai) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          let potong;

          while ((potong = buffer.indexOf("\n\n")) >= 0) {
            const blok = buffer.slice(0, potong);
            buffer = buffer.slice(potong + 2);

            const dataLine = blok
              .split("\n")
              .find((baris) => baris.startsWith("data:"));

            if (!dataLine) continue;

            try {
              onChange(JSON.parse(dataLine.slice(5).trim()));
            } catch {
              /* abaikan payload yang tidak valid */
            }
          }
        }
      } catch {
        /* koneksi putus: coba lagi selama belum dibatalkan */
      }

      if (!selesai) await tunggu(3000);
    }
  }

  jalankan();

  return () => {
    selesai = true;
    if (controller) controller.abort();
  };
}
