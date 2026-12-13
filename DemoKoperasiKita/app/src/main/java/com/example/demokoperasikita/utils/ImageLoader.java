package com.example.demokoperasikita.utils;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.util.LruCache;
import android.view.View;
import android.widget.ImageView;

import com.example.demokoperasikita.network.ApiClient;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Pemuat gambar ringan untuk foto produk.
 * Mencoba semua alamat backend (adb reverse maupun emulator) agar foto
 * tetap tampil di perangkat fisik maupun emulator.
 */
public final class ImageLoader {

    private static final String TAG = "KoperasiImage";
    private static final ExecutorService EXECUTOR = Executors.newFixedThreadPool(3);
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final LruCache<String, Bitmap> CACHE = new LruCache<>(60);

    private ImageLoader() {
    }

    public static void load(ImageView target, String path) {
        load(target, path, null);
    }

    /**
     * @param fallback ikon yang tetap tampil sampai foto berhasil diunduh.
     */
    public static void load(ImageView target, String path, ImageView fallback) {
        if (target == null) return;

        if (path == null || path.trim().isEmpty()) {
            target.setImageDrawable(null);
            if (fallback != null) fallback.setVisibility(View.VISIBLE);
            return;
        }

        String key = path.trim();

        target.setTag(key);
        target.setImageDrawable(null);

        if (fallback != null) fallback.setVisibility(View.VISIBLE);

        Bitmap cached = CACHE.get(key);

        if (cached != null) {
            target.setImageBitmap(cached);
            if (fallback != null) fallback.setVisibility(View.GONE);
            return;
        }

        EXECUTOR.execute(() -> {
            Bitmap bitmap = downloadSmart(key);

            if (bitmap == null) {
                Log.w(TAG, "Gagal memuat gambar: " + key);
                return;
            }

            CACHE.put(key, bitmap);

            Log.d(TAG, "Berhasil memuat gambar: " + key);

            MAIN.post(() -> {
                if (key.equals(target.getTag())) {
                    target.setImageBitmap(bitmap);
                    if (fallback != null) fallback.setVisibility(View.GONE);
                }
            });
        });
    }

    private static Bitmap downloadSmart(String path) {
        if (path.startsWith("http://") || path.startsWith("https://")) {
            return download(path);
        }

        for (String base : ApiClient.baseUrls()) {
            Bitmap bitmap = download(base + path);

            if (bitmap != null) return bitmap;
        }

        return null;
    }

    private static Bitmap download(String url) {
        HttpURLConnection connection = null;

        try {
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(12000);
            connection.setInstanceFollowRedirects(true);
            connection.setRequestProperty("Accept", "image/*");

            int status = connection.getResponseCode();

            if (status < 200 || status >= 300) {
                return null;
            }

            try (InputStream input = connection.getInputStream()) {
                return BitmapFactory.decodeStream(input);
            }
        } catch (Exception error) {
            return null;
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
