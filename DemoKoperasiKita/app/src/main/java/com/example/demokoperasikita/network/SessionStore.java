package com.example.demokoperasikita.network;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Penyimpanan token JWT dan identitas sesi KoperasiKita.
 * Token tidak pernah ditampilkan ke UI dan dihapus saat pengguna keluar.
 */
public final class SessionStore {

    private static final String PREF = "KoperasiSession";
    private static final String KEY_TOKEN = "token";
    private static final String KEY_EMAIL = "email";
    private static final String KEY_USER_ID = "user_id";
    private static final String KEY_NAME = "name";

    private SessionStore() {
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREF, Context.MODE_PRIVATE);
    }

    public static void save(Context context, String token, String userId, String email, String name) {
        prefs(context).edit()
                .putString(KEY_TOKEN, token)
                .putString(KEY_USER_ID, userId)
                .putString(KEY_EMAIL, email)
                .putString(KEY_NAME, name)
                .apply();
    }

    public static String token(Context context) {
        return prefs(context).getString(KEY_TOKEN, null);
    }

    public static String nama(Context context) {
        return prefs(context).getString(KEY_NAME, "");
    }

    public static String email(Context context) {
        return prefs(context).getString(KEY_EMAIL, "");
    }

    public static boolean hasSession(Context context) {
        String token = token(context);
        return token != null && !token.trim().isEmpty();
    }

    public static void clear(Context context) {
        prefs(context).edit().clear().apply();
    }
}
