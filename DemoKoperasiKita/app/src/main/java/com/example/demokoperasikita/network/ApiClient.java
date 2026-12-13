package com.example.demokoperasikita.network;

import android.os.Handler;
import android.os.Looper;

import com.example.demokoperasikita.BuildConfig;
import com.example.demokoperasikita.KoperasiApp;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Klien HTTP tipis untuk API KoperasiKita.
 * Semua permintaan berjalan di background dan hasilnya dikirim ke main thread.
 */
public final class ApiClient {

    public static final String BASE_URL = BuildConfig.API_BASE_URL;

    private static final int CONNECT_TIMEOUT_MS = 5000;
    private static final int READ_TIMEOUT_MS = 20000;

    /**
     * Urutan alamat backend:
     * 1. localhost perangkat (dipakai bersama "adb reverse tcp:3000 tcp:3000")
     * 2. 10.0.2.2 (localhost komputer dari emulator Android)
     */
    private static final String[] BASE_URLS = {
            "http://127.0.0.1:3000",
            BuildConfig.API_BASE_URL
    };

    /** Daftar alamat backend untuk pemuat gambar. */
    public static String[] baseUrls() {
        return BASE_URLS.clone();
    }

    private static ApiClient instance;

    private final ExecutorService executor = Executors.newFixedThreadPool(3);
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private ApiClient() {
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

    public void postMultipart(
            String path,
            String field,
            String fileName,
            String mime,
            byte[] data,
            Callback callback
    ) {
        executor.execute(() -> {
            ApiResult result;

            try {
                result = executeMultipart(path, field, fileName, mime, data);
            } catch (Exception error) {
                android.util.Log.e("KoperasiApi", "upload failed: " + error, error);
                result = new ApiResult(
                        0,
                        errorBody("Gagal mengunggah gambar. Periksa koneksi ke server.")
                );
            }

            ApiResult finalResult = result;
            mainHandler.post(() -> callback.onResult(finalResult));
        });
    }

    private void request(String method, String path, JSONObject body, Callback callback) {
        executor.execute(() -> {
            ApiResult result;

            try {
                result = execute(method, path, body);
            } catch (Exception error) {
                android.util.Log.e("KoperasiApi", "request failed: " + error, error);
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

    private ApiResult execute(String method, String path, JSONObject body) throws Exception {
        Exception lastError = null;

        for (String base : BASE_URLS) {
            try {
                return executeOnce(base, method, path, body);
            } catch (java.io.IOException error) {
                lastError = error;
            }
        }

        throw lastError != null
                ? lastError
                : new IllegalStateException("Tidak ada alamat backend yang dapat dijangkau.");
    }

    private ApiResult executeMultipart(
            String path,
            String field,
            String fileName,
            String mime,
            byte[] data
    ) throws Exception {
        Exception lastError = null;

        for (String base : BASE_URLS) {
            HttpURLConnection connection = null;

            try {
                String boundary = "----KoperasiKita" + System.currentTimeMillis();

                connection = (HttpURLConnection) new URL(base + path).openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
                connection.setReadTimeout(READ_TIMEOUT_MS);
                connection.setDoOutput(true);
                connection.setRequestProperty("Accept", "application/json");
                connection.setRequestProperty(
                        "Content-Type",
                        "multipart/form-data; boundary=" + boundary
                );

                String token = SessionStore.token(KoperasiApp.context());

                if (token != null && !token.isEmpty()) {
                    connection.setRequestProperty("Authorization", "Bearer " + token);
                }

                try (java.io.DataOutputStream output =
                             new java.io.DataOutputStream(connection.getOutputStream())) {
                    output.writeBytes("--" + boundary + "\r\n");
                    output.writeBytes(
                            "Content-Disposition: form-data; name=\"" + field
                                    + "\"; filename=\"" + fileName + "\"\r\n"
                    );
                    output.writeBytes("Content-Type: " + mime + "\r\n\r\n");
                    output.write(data);
                    output.writeBytes("\r\n--" + boundary + "--\r\n");
                    output.flush();
                }

                int status = connection.getResponseCode();
                android.util.Log.d("KoperasiApi", "UPLOAD " + path + " -> " + status);
                InputStream stream = status >= 400
                        ? connection.getErrorStream()
                        : connection.getInputStream();
                String text = read(stream);
                JSONObject json = new JSONObject();

                if (text != null && !text.trim().isEmpty()) {
                    try {
                        json = new JSONObject(text);
                    } catch (JSONException error) {
                        json.put("error", "Respons server tidak dikenali.");
                    }
                }

                return new ApiResult(status, json);

            } catch (java.io.IOException error) {
                lastError = error;
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
            }
        }

        throw lastError != null
                ? lastError
                : new IllegalStateException("Tidak ada alamat backend yang dapat dijangkau.");
    }

    private ApiResult executeOnce(
            String base,
            String method,
            String path,
            JSONObject body
    ) throws Exception {
        HttpURLConnection connection = null;

        try {
            URL url = new URL(base + path);
            connection = (HttpURLConnection) url.openConnection();
            connection.setRequestMethod(method);
            connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
            connection.setReadTimeout(READ_TIMEOUT_MS);
            connection.setRequestProperty("Accept", "application/json");

            String token = SessionStore.token(KoperasiApp.context());

            if (token != null && !token.isEmpty()) {
                connection.setRequestProperty("Authorization", "Bearer " + token);
            }

            if (body != null) {
                byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(payload.length);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");

                try (OutputStream output = connection.getOutputStream()) {
                    output.write(payload);
                }
            }

            int status = connection.getResponseCode();
            android.util.Log.d("KoperasiApi", method + " " + path + " -> " + status);
            InputStream stream = status >= 400
                    ? connection.getErrorStream()
                    : connection.getInputStream();
            String text = read(stream);

            JSONObject json = new JSONObject();

            if (text != null && !text.trim().isEmpty()) {
                try {
                    json = new JSONObject(text);
                } catch (JSONException error) {
                    json.put("error", "Respons server tidak dikenali.");
                }
            }

            return new ApiResult(status, json);

        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private String read(InputStream stream) throws Exception {
        if (stream == null) {
            return "";
        }

        StringBuilder builder = new StringBuilder();

        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;

            while ((line = reader.readLine()) != null) {
                builder.append(line);
            }
        }

        return builder.toString();
    }

    private static JSONObject errorBody(String message) {
        JSONObject body = new JSONObject();

        try {
            body.put("error", message);
        } catch (JSONException ignored) {
        }

        return body;
    }
}
