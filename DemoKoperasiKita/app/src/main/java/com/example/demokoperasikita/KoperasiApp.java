package com.example.demokoperasikita;

import android.app.Application;
import android.content.Context;

/**
 * Menyimpan Application Context agar lapisan jaringan dan sesi dapat dipakai
 * tanpa harus mengoper Context ke setiap pemanggilan repository.
 */
public class KoperasiApp extends Application {

    private static Context appContext;

    @Override
    public void onCreate() {
        super.onCreate();
        appContext = getApplicationContext();
    }

    public static Context context() {
        return appContext;
    }
}
