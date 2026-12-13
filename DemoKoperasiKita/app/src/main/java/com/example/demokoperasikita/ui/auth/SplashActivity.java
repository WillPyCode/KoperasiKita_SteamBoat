package com.example.demokoperasikita.ui.auth;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import androidx.appcompat.app.AppCompatActivity;

import com.example.demokoperasikita.MainActivity;
import com.example.demokoperasikita.R;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.utils.WindowInsetsHelper;

public class SplashActivity extends AppCompatActivity {

    private final Handler handler =
            new Handler(Looper.getMainLooper());

    private KoperasiDemoRepository repository;

    @Override
    protected void onCreate(Bundle savedInstanceState) {

        super.onCreate(savedInstanceState);

        setContentView(R.layout.activity_kk_splash);

        // SAFE AREA SPLASH SCREEN

        WindowInsetsHelper.apply(
                this,
                R.color.kk_teal_dark,
                R.color.kk_splash_bottom,
                false,
                false
        );

        if (getSupportActionBar() != null) {
            getSupportActionBar().hide();
        }

        repository = KoperasiDemoRepository.getInstance();

        handler.postDelayed(this::checkSession, 1200);
    }

    private void checkSession() {

        if (!repository.isLoggedIn()) {
            openLogin();
            return;
        }

        repository.restoreSession((error, info) -> {

            if (error == null
                    && repository.getCurrentUser().getValue() != null) {

                Intent intent = new Intent(
                        SplashActivity.this,
                        MainActivity.class
                );

                startActivity(intent);
                finish();

            } else if ("PAJAK_BULANAN".equals(error)) {

                Intent intent = new Intent(
                        SplashActivity.this,
                        com.example.demokoperasikita.ui.tax.TaxPaywallActivity.class
                );

                startActivity(intent);
                finish();

            } else {

                openLogin();
            }
        });
    }

    private void openLogin() {

        Intent intent = new Intent(
                SplashActivity.this,
                LoginActivity.class
        );

        startActivity(intent);
        finish();
    }

    @Override
    protected void onDestroy() {

        handler.removeCallbacksAndMessages(null);

        super.onDestroy();
    }
}
