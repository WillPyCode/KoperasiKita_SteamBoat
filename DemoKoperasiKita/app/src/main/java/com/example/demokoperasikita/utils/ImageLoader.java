package com.example.demokoperasikita.utils;

import android.graphics.drawable.Drawable;
import android.view.View;
import android.widget.ImageView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.bumptech.glide.Glide;
import com.bumptech.glide.load.engine.GlideException;
import com.bumptech.glide.load.DataSource;
import com.bumptech.glide.load.engine.DiskCacheStrategy;
import com.bumptech.glide.request.RequestListener;
import com.bumptech.glide.request.target.Target;
import com.example.demokoperasikita.network.ApiClient;

/**
 * Pemuat gambar KoperasiKita berbasis Glide.
 * URL relatif (mis. "/products/risoles.jpg") digabung dengan API_BASE_URL.
 * Ikon cadangan ditampilkan sampai gambar selesai dimuat.
 */
public final class ImageLoader {

    private ImageLoader() {
    }

    public static void load(ImageView target, String path) {
        load(target, path, null);
    }

    public static void load(ImageView target, String path, ImageView fallback) {
        if (target == null) return;

        if (path == null || path.trim().isEmpty()) {
            target.setImageDrawable(null);
            if (fallback != null) fallback.setVisibility(View.VISIBLE);
            return;
        }

        String url = absolutkan(path.trim());

        if (fallback != null) fallback.setVisibility(View.VISIBLE);

        Glide.with(target.getContext())
                .load(url)
                .centerCrop()
                .diskCacheStrategy(DiskCacheStrategy.AUTOMATIC)
                .listener(new RequestListener<Drawable>() {
                    @Override
                    public boolean onLoadFailed(
                            @Nullable GlideException e,
                            Object model,
                            @NonNull Target<Drawable> t,
                            boolean isFirstResource
                    ) {
                        target.setImageDrawable(null);
                        if (fallback != null) fallback.setVisibility(View.VISIBLE);
                        return true;
                    }

                    @Override
                    public boolean onResourceReady(
                            @NonNull Drawable resource,
                            @NonNull Object model,
                            Target<Drawable> t,
                            @NonNull DataSource dataSource,
                            boolean isFirstResource
                    ) {
                        if (fallback != null) fallback.setVisibility(View.GONE);
                        return false;
                    }
                })
                .into(target);
    }

    private static String absolutkan(String path) {
        if (path.startsWith("http://") || path.startsWith("https://")) {
            return path;
        }

        String base = ApiClient.BASE_URL == null ? "" : ApiClient.BASE_URL.trim().replaceAll("/+$", "");
        return base + (path.startsWith("/") ? path : "/" + path);
    }
}
