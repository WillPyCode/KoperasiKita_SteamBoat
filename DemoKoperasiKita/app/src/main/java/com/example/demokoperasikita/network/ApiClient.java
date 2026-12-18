package com.example.demokoperasikita.network;

import android.os.Handler;
import android.os.Looper;

import com.example.demokoperasikita.BuildConfig;
import com.example.demokoperasikita.KoperasiApp;
import com.google.gson.Gson;
import com.google.gson.JsonElement;
import com.google.gson.JsonNull;
import com.google.gson.JsonParser;

import org.json.JSONObject;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import okhttp3.MediaType;
import okhttp3.MultipartBody;
import okhttp3.OkHttpClient;
import okhttp3.RequestBody;
import retrofit2.Call;
import retrofit2.Response;
import retrofit2.Retrofit;
import retrofit2.converter.gson.GsonConverterFactory;

/**
 * Klien API KoperasiKita berbasis Retrofit + Gson.
 *
 * Semua request (GET/POST/PUT/DELETE/multipart) dikirim melalui ApiService
 * (Retrofit) dan di-parse oleh Gson. Hasil tetap dibungkus ApiResult agar
 * kontrak lama dengan Repository tidak berubah.
 */
public final class ApiClient {

    public static final String BASE_URL = BuildConfig.API_BASE_URL;

    /**
     * Urutan alamat backend:
     * 1. localhost perangkat (dipakai bersama "adb reverse tcp:3000 tcp:3000")
     * 2. API_BASE_URL (produksi HTTPS / IP LAN / emulator)
     */
    private static final String[] BASE_URLS = susunBaseUrls();

    private static String[] susunBaseUrls() {
        String utama = BuildConfig.API_BASE_URL == null
                ? "https://koperasikita.rxac.my.id"
                : BuildConfig.API_BASE_URL.trim();

        // Build produksi (HTTPS): hanya server produksi, tidak pernah fallback ke HTTP lokal.
        if (utama.toLowerCase(java.util.Locale.ROOT).startsWith("https://")) {
            return new String[]{utama};
        }

        // Build pengembangan (HTTP): coba localhost perangkat (adb reverse) lalu alamat build.
        if (utama.startsWith("http://127.0.0.1:3000") || utama.startsWith("http://localhost:3000")) {
            return new String[]{utama};
        }

        return new String[]{"http://127.0.0.1:3000", utama};
    }

    /** Daftar alamat backend untuk pemuat gambar. */
    public static String[] baseUrls() {
        return BASE_URLS.clone();
    }

    private static ApiClient instance;

    private final ExecutorService executor = Executors.newFixedThreadPool(3);
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Gson gson = new Gson();
    private final ApiService service;

    private ApiClient() {
        OkHttpClient client = new OkHttpClient.Builder()
                .connectTimeout(8, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .writeTimeout(20, TimeUnit.SECONDS)
                .build();

        String base = BASE_URL == null ? "https://koperasikita.rxac.my.id" : BASE_URL.trim();

        if (!base.endsWith("/")) {
            base = base + "/";
        }

        Retrofit retrofit = new Retrofit.Builder()
                .baseUrl(base)
                .client(client)
                .addConverterFactory(GsonConverterFactory.create(gson))
                .build();

        service = retrofit.create(ApiService.class);
    }

    public static synchronized ApiClient getInstance() {
        if (instance == null) {
            instance = new ApiClient();
        }
        return instance;
    }

    public interface Callback {
        void onResult(ApiResult result);
    }

    public static final class ApiResult {

        public final int status;
        public final JSONObject body;

        ApiResult(int status, JSONObject body) {
            this.status = status;
            this.body = body == null ? new JSONObject() : body;
        }

        public boolean isSuccess() {
            return status >= 200 && status < 300;
        }

        public String error() {
            String message = body.optString("error", "");

            if (!message.trim().isEmpty()) {
                return message;
            }

            if (status == 401) {
                return "Sesi berakhir. Silakan masuk kembali.";
            }

            return "Permintaan gagal (HTTP " + status + ").";
        }

        public String message() {
            String message = body.optString("message", "");
            return message.trim().isEmpty() ? "Berhasil." : message;
        }
    }

    /* ---------- API PUBLIK ---------- */

    public void get(String path, Callback callback) {
        request("GET", path, null, callback);
    }

    public void post(String path, JSONObject body, Callback callback) {
        request("POST", path, body, callback);
    }

    public void put(String path, JSONObject body, Callback callback) {
        request("PUT", path, body, callback);
    }

    public void delete(String path, Callback callback) {
        request("DELETE", path, null, callback);
    }

    /* ---------- INTERNAL ---------- */

    private Map<String, String> buildHeaders(boolean withJsonContentType) {
        Map<String, String> headers = new HashMap<>();
        headers.put("Accept", "application/json");

        String token = SessionStore.token(KoperasiApp.context());

        if (token != null && !token.isEmpty()) {
            headers.put("Authorization", "Bearer " + token);
        }

        return headers;
    }

    private JSONObject jsonObjectDari(JsonElement element) {
        try {
            if (element == null || element.isJsonNull()) {
                return new JSONObject();
            }
            String raw = gson.toJson(element);
            if (raw == null || !raw.trim().startsWith("{")) {
                JSONObject wrap = new JSONObject();
                wrap.put("data", raw == null ? JSONObject.NULL : raw);
                return wrap;
            }
            return new JSONObject(raw);
        } catch (Exception error) {
            JSONObject fallback = new JSONObject();
            try {
                fallback.put("error", "Respons server tidak dikenali.");
            } catch (Exception ignored) {
            }
            return fallback;
        }
    }

    private JsonElement parseErrorBody(retrofit2.Response<JsonElement> response) {
        try {
            if (response.errorBody() == null) return JsonNull.INSTANCE;
            String text = response.errorBody().string();
            if (text == null || text.trim().isEmpty()) return JsonNull.INSTANCE;
            return JsonParser.parseString(text);
        } catch (Exception error) {
            return JsonNull.INSTANCE;
        }
    }

    private JsonElement parseJson(JSONObject body) {
        if (body == null) return JsonNull.INSTANCE;
        try {
            return JsonParser.parseString(body.toString());
        } catch (Exception error) {
            return new com.google.gson.JsonObject();
        }
    }

    private ApiResult kirimSekali(String base, String method, String path, JSONObject body)
            throws IOException {
        String url = base.replaceAll("/+$", "") + path;
        Map<String, String> headers = buildHeaders(body != null);
        Call<JsonElement> call;

        switch (method) {
            case "POST":
                call = service.post(url, headers, parseJson(body));
                break;
            case "PUT":
                call = service.put(url, headers, parseJson(body));
                break;
            case "DELETE":
                call = service.delete(url, headers);
                break;
            case "GET":
            default:
                call = service.get(url, headers);
                break;
        }

        Response<JsonElement> response = call.execute();
        int status = response.code();
        android.util.Log.d("KoperasiApi", method + " " + path + " -> " + status + " (Retrofit)");

        JsonElement data = response.isSuccessful() ? response.body() : parseErrorBody(response);
        return new ApiResult(status, jsonObjectDari(data));
    }

    private void request(String method, String path, JSONObject body, Callback callback) {
        executor.execute(() -> {
            ApiResult result = null;
            IOException lastError = null;

            for (String base : BASE_URLS) {
                try {
                    result = kirimSekali(base, method, path, body);
                    break;
                } catch (IOException error) {
                    lastError = error;
                } catch (Exception error) {
                    android.util.Log.e("KoperasiApi", "request failed: " + error, error);
                    lastError = new IOException(error.getMessage(), error);
                }
            }

            if (result == null) {
                if (lastError != null) {
                    android.util.Log.e("KoperasiApi", "request failed: " + lastError, lastError);
                }
                result = new ApiResult(
                        0,
                        errorBody(
                                "Tidak dapat terhubung ke server. Periksa koneksi dan pastikan backend KoperasiKita berjalan."
                        )
                );
            }

            ApiResult finalResult = result;
            mainHandler.post(() -> callback.onResult(finalResult));
        });
    }

    public void postMultipart(
            String path,
            String field,
            String fileName,
            String mime,
            byte[] data,
            Callback callback
    ) {
        executor.execute(() -> {
            ApiResult result = null;
            IOException lastError = null;

            for (String base : BASE_URLS) {
                try {
                    RequestBody fileBody = RequestBody.create(
                            data,
                            MediaType.parse(mime == null ? "application/octet-stream" : mime)
                    );
                    MultipartBody.Part part = MultipartBody.Part.createFormData(field, fileName, fileBody);

                    String url = base.replaceAll("/+$", "") + path;
                    Map<String, String> headers = buildHeaders(false);

                    Call<JsonElement> call = service.postMultipart(url, headers, part);
                    Response<JsonElement> response = call.execute();
                    int status = response.code();
                    android.util.Log.d("KoperasiApi", "UPLOAD " + path + " -> " + status + " (Retrofit)");

                    JsonElement isi = response.isSuccessful() ? response.body() : parseErrorBody(response);
                    result = new ApiResult(status, jsonObjectDari(isi));
                    break;
                } catch (IOException error) {
                    lastError = error;
                } catch (Exception error) {
                    android.util.Log.e("KoperasiApi", "upload failed: " + error, error);
                    lastError = new IOException(error.getMessage(), error);
                }
            }

            if (result == null) {
                if (lastError != null) {
                    android.util.Log.e("KoperasiApi", "upload failed: " + lastError, lastError);
                }
                result = new ApiResult(
                        0,
                        errorBody("Gagal mengunggah gambar. Periksa koneksi ke server.")
                );
            }

            ApiResult finalResult = result;
            mainHandler.post(() -> callback.onResult(finalResult));
        });
    }

    private static JSONObject errorBody(String message) {
        JSONObject body = new JSONObject();

        try {
            body.put("error", message);
        } catch (Exception ignored) {
        }

        return body;
    }
}
