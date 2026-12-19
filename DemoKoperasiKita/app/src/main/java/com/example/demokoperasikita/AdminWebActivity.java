package com.example.demokoperasikita;

import android.annotation.SuppressLint;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ImageButton;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import com.example.demokoperasikita.network.ApiClient;
import com.example.demokoperasikita.network.SessionStore;
import com.example.demokoperasikita.utils.WindowInsetsHelper;

import org.json.JSONObject;

/**
 * Panel admin web di dalam aplikasi.
 * Membuka dashboard web KoperasiKita dan menyuntikkan sesi admin yang sedang
 * login ke sessionStorage WebView, sehingga pengurus tidak perlu mengetik
 * alamat maupun login ulang di browser.
 */
public class AdminWebActivity extends AppCompatActivity {

    private WebView webView;
    private ProgressBar progressBar;
    private String baseUrl;
    private boolean sesiDisuntik = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_admin_web);

        WindowInsetsHelper.apply(this, R.color.kk_teal_dark, true, true);
        if (getSupportActionBar() != null) getSupportActionBar().hide();

        baseUrl = ApiClient.BASE_URL == null
                ? "https://koperasikita.rxac.my.id"
                : ApiClient.BASE_URL.trim().replaceAll("/+$", "");

        webView = findViewById(R.id.webAdmin);
        progressBar = findViewById(R.id.pbAdminWeb);

        TextView tvUrl = findViewById(R.id.tvAdminWebUrl);
        tvUrl.setText(baseUrl.replaceFirst("^https?://", ""));

        ImageButton btnBack = findViewById(R.id.btnAdminWebBack);
        btnBack.setOnClickListener(v -> {
            if (webView.canGoBack()) {
                webView.goBack();
            } else {
                finish();
            }
        });

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progressBar.setVisibility(View.GONE);
                suntikSesi(view, url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl() == null ? "" : request.getUrl().toString();
                boolean internal = url.startsWith(baseUrl)
                        || url.startsWith("http://localhost")
                        || url.startsWith("http://127.0.0.1")
                        || url.startsWith("http://10.0.2.2");
                return !internal;
            }
        });

        if (SessionStore.hasSession(this)) {
            webView.loadUrl(baseUrl + "/dashboard");
        } else {
            webView.loadUrl(baseUrl + "/mahasiswa");
        }
    }

    /**
     * Jika WebView belum punya sesi web, salin token & identitas admin dari
     * SessionStore ke sessionStorage lalu buka /dashboard. Halaman login web
     * juga tidak perlu diketik ulang.
     */
    private void suntikSesi(WebView view, String url) {
        if (sesiDisuntik) return;

        String token = SessionStore.token(this);
        if (token == null || token.trim().isEmpty()) return;
        if (url == null || !url.startsWith(baseUrl)) return;

        String nama = SessionStore.nama(this);
        String email = SessionStore.email(this);
        String akun;
        try {
            JSONObject obj = new JSONObject();
            obj.put("nama", nama == null || nama.isEmpty()
                    ? "Pengurus Koperasi" : nama);
            obj.put("email", email == null ? "" : email);
            akun = obj.toString();
        } catch (Exception error) {
            akun = "{}";
        }

        String target = JSONObject.quote(baseUrl + "/dashboard");
        String js = "(function(){try{"
                + "var token=" + JSONObject.quote(token) + ";"
                + "var akun=" + JSONObject.quote(akun) + ";"
                + "if(!sessionStorage.getItem('koperasiToken')){"
                + "sessionStorage.setItem('koperasiToken',token);"
                + "sessionStorage.setItem('koperasiAdminSession',akun);"
                + "location.replace(" + target + ");"
                + "return;}"
                + "if(location.pathname!=='/dashboard'){location.replace(" + target + ");}"
                + "}catch(e){}})();";

        sesiDisuntik = true;
        view.evaluateJavascript(js, null);
    }
}
