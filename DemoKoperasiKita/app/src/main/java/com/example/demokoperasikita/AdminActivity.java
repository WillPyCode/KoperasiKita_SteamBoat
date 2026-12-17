package com.example.demokoperasikita;

import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;

import com.example.demokoperasikita.network.ApiClient;
import com.example.demokoperasikita.network.SessionStore;
import com.example.demokoperasikita.ui.auth.LoginActivity;
import com.example.demokoperasikita.utils.WindowInsetsHelper;
import com.google.android.material.bottomnavigation.BottomNavigationView;

import org.json.JSONArray;
import org.json.JSONObject;

public class AdminActivity extends AppCompatActivity {

    private FrameLayout content;
    private ApiClient api;
    private JSONObject data;
    private int tab = R.id.admin_nav_home;

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView text(String isi, int size, int color, boolean bold) {
        TextView tv = new TextView(this);
        tv.setText(isi);
        tv.setTextSize(size);
        tv.setTextColor(color);
        if (bold) tv.setTypeface(Typeface.DEFAULT_BOLD);
        return tv;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_admin);

        WindowInsetsHelper.apply(this, R.color.kk_teal_dark, true, true);

        if (getSupportActionBar() != null) getSupportActionBar().hide();

        api = ApiClient.getInstance();
        content = findViewById(R.id.adminContent);

        BottomNavigationView nav = findViewById(R.id.adminBottomNav);
        nav.setOnItemSelectedListener(item -> {
            tab = item.getItemId();
            render();
            return true;
        });

        muatData();
    }

    private void muatData() {
        api.get("/api/v2/bootstrap", result -> {
            if (!result.isSuccess()) {
                Toast.makeText(this, result.error(), Toast.LENGTH_LONG).show();
                return;
            }

            data = result.body;
            render();
        });
    }

    private void render() {
        if (data == null) return;

        content.removeAllViews();

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(getColor(R.color.kk_background));

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(18), dp(16), dp(18), dp(28));

        scroll.addView(root);
        content.addView(scroll);

        if (tab == R.id.admin_nav_members) {
            renderMembers(root);
        } else if (tab == R.id.admin_nav_orders) {
            renderOrders(root);
        } else if (tab == R.id.admin_nav_loans) {
            renderLoans(root);
        } else if (tab == R.id.admin_nav_account) {
            renderAccount(root);
        } else {
            renderHome(root);
        }
    }

    private void judul(LinearLayout root, String eyebrow, String title, String sub) {
        root.addView(text(eyebrow, 10, getColor(R.color.kk_teal), true));

        TextView tv = text(title, 22, getColor(R.color.kk_text_primary), true);
        tv.setPadding(0, dp(4), 0, 0);
        root.addView(tv);

        root.addView(text(sub, 12, getColor(R.color.kk_text_secondary), false));
    }

    private void renderHome(LinearLayout root) {
        judul(root, "PANEL PENGURUS", "Ringkasan Koperasi",
                "Pantau aktivitas anggota dan transaksi hari ini.");

        JSONArray members = data.optJSONArray("members");
        JSONArray products = data.optJSONArray("products");
        JSONArray orders = data.optJSONArray("orders");
        JSONArray loans = data.optJSONArray("emergencyLoans");

        LinearLayout stats = new LinearLayout(this);
        stats.setOrientation(LinearLayout.HORIZONTAL);
        stats.setPadding(0, dp(16), 0, 0);
        tambahStat(stats, "Anggota", members == null ? 0 : members.length());
        tambahStat(stats, "Produk", products == null ? 0 : products.length());
        tambahStat(stats, "Pesanan", orders == null ? 0 : orders.length());
        tambahStat(stats, "Dana Darurat", loans == null ? 0 : loans.length());
        root.addView(stats);

        root.addView(judulSeksi("Pesanan Terbaru"));
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(4), dp(16), dp(14));

        int batas = Math.min(6, orders == null ? 0 : orders.length());

        for (int i = 0; i < batas; i++) {
            JSONObject order = orders.optJSONObject(i);
            if (order == null) continue;

            list.addView(baris(order.optString("kode", "-"),
                    order.optString("produk", "-") + " · " + order.optString("pembeli", "-")));
        }

        root.addView(kartu(list));
    }

    private void renderMembers(LinearLayout root) {
        judul(root, "ANGGOTA", "Data Anggota",
                "Daftar mahasiswa yang terdaftar di koperasi.");

        JSONArray members = data.optJSONArray("members");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(4), dp(16), dp(14));

        for (int i = 0; i < (members == null ? 0 : members.length()); i++) {
            JSONObject member = members.optJSONObject(i);
            if (member == null) continue;

            list.addView(baris(member.optString("nama", "-"),
                    member.optString("nim", "-") + " · "
                            + member.optString("statusLabel", "")));

            if ("pending".equals(member.optString("status"))) {
                LinearLayout aksi = new LinearLayout(this);
                aksi.setOrientation(LinearLayout.HORIZONTAL);
                aksi.addView(tombol("Setujui", () ->
                        verifikasiAnggota(member.optString("id"), "approve", "")));
                aksi.addView(tombol("Tolak", () ->
                        verifikasiAnggota(member.optString("id"), "reject",
                                "Ditolak oleh pengurus.")));
                list.addView(aksi);
            }
        }

        root.addView(kartu(list));
    }

    private void renderOrders(LinearLayout root) {
        judul(root, "PESANAN", "Riwayat Pesanan",
                "Semua pesanan marketplace yang tercatat.");

        JSONArray orders = data.optJSONArray("orders");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(4), dp(16), dp(14));

        for (int i = 0; i < (orders == null ? 0 : orders.length()); i++) {
            JSONObject order = orders.optJSONObject(i);
            if (order == null) continue;

            list.addView(baris(order.optString("kode", "-") + " · "
                            + order.optString("statusLabel", ""),
                    order.optString("produk", "-") + " · " + order.optString("totalLabel", "")));
        }

        root.addView(kartu(list));
    }

    private void renderLoans(LinearLayout root) {
        judul(root, "DANA DARURAT", "Pengajuan Pinjaman",
                "Setujui atau cairkan pengajuan mahasiswa.");

        JSONArray loans = data.optJSONArray("emergencyLoans");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(6), dp(16), dp(14));

        for (int i = 0; i < (loans == null ? 0 : loans.length()); i++) {
            JSONObject loan = loans.optJSONObject(i);
            if (loan == null) continue;

            LinearLayout baris = new LinearLayout(this);
            baris.setOrientation(LinearLayout.VERTICAL);
            baris.setPadding(0, dp(8), 0, dp(8));

            baris.addView(text(loan.optString("nama", "-"), 13,
                    getColor(R.color.kk_text_primary), true));
            baris.addView(text(loan.optString("code", "-") + " · Rp"
                            + Math.round(loan.optDouble("principal", 0))
                            + " · " + loan.optString("statusLabel", ""),
                    11, getColor(R.color.kk_text_secondary), false));

            String status = loan.optString("status", "");

            if ("pending".equals(status)) {
                baris.addView(tombol("Setujui", () ->
                        ubahStatus(loan.optLong("id", 0), "approved")));
            } else if ("approved".equals(status)) {
                baris.addView(tombol("Cairkan", () ->
                        ubahStatus(loan.optLong("id", 0), "disbursed")));
            }

            list.addView(baris);
        }

        root.addView(kartu(list));
    }

    private void renderAccount(LinearLayout root) {
        judul(root, "AKUN", "Pengaturan Akun",
                "Informasi pengurus yang sedang masuk.");

        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setPadding(dp(16), dp(14), dp(16), dp(14));

        isi.addView(text(
                SessionStore.nama(this).isEmpty() ? "Pengurus Koperasi" : SessionStore.nama(this),
                16, getColor(R.color.kk_text_primary), true));
        isi.addView(text(SessionStore.email(this), 12,
                getColor(R.color.kk_text_secondary), false));

        com.google.android.material.button.MaterialButton keluar =
                new com.google.android.material.button.MaterialButton(this);
        keluar.setText("Keluar dari akun");
        keluar.setTextSize(12);
        keluar.setAllCaps(false);
        keluar.setTextColor(getColor(R.color.kk_white));
        keluar.setBackgroundTintList(getColorStateList(R.color.kk_error));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        lp.topMargin = dp(14);
        keluar.setLayoutParams(lp);
        keluar.setOnClickListener(v -> {
            SessionStore.clear(this);
            startActivity(new Intent(this, LoginActivity.class));
            finish();
        });
        isi.addView(keluar);

        com.google.android.material.button.MaterialButton panelWeb =
                new com.google.android.material.button.MaterialButton(this);
        panelWeb.setText("Buka Panel Admin Web (lengkap)");
        panelWeb.setTextSize(12);
        panelWeb.setAllCaps(false);
        panelWeb.setTextColor(getColor(R.color.kk_teal_dark));
        panelWeb.setBackgroundTintList(getColorStateList(R.color.kk_mint_light));

        LinearLayout.LayoutParams lpWeb = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        lpWeb.topMargin = dp(12);
        panelWeb.setLayoutParams(lpWeb);
        panelWeb.setOnClickListener(v -> {
            Intent browser = new Intent(
                    Intent.ACTION_VIEW,
                    Uri.parse(ApiClient.BASE_URL + "/admin")
            );
            startActivity(browser);
        });
        isi.addView(panelWeb);

        root.addView(kartu(isi));
    }

    private View baris(String judul, String sub) {
        LinearLayout baris = new LinearLayout(this);
        baris.setOrientation(LinearLayout.VERTICAL);
        baris.setPadding(0, dp(6), 0, dp(6));
        baris.addView(text(judul, 12, getColor(R.color.kk_text_primary), true));
        baris.addView(text(sub, 11, getColor(R.color.kk_text_secondary), false));
        return baris;
    }

    private View kartu(LinearLayout isi) {
        com.google.android.material.card.MaterialCardView card =
                new com.google.android.material.card.MaterialCardView(this);

        card.setCardBackgroundColor(Color.WHITE);
        card.setRadius(dp(18));
        card.setCardElevation(0);
        card.setStrokeColor(getColor(R.color.kk_border));
        card.setStrokeWidth(dp(1));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(10), 0, 0);
        card.setLayoutParams(lp);
        card.addView(isi);
        return card;
    }

    private void tambahStat(LinearLayout parent, String label, int angka) {
        LinearLayout kotak = new LinearLayout(this);
        kotak.setOrientation(LinearLayout.VERTICAL);
        kotak.setGravity(Gravity.CENTER);
        kotak.setPadding(dp(6), dp(12), dp(6), dp(12));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(dp(3), 0, dp(3), 0);
        kotak.setLayoutParams(lp);
        kotak.setBackgroundColor(getColor(R.color.kk_mint_light));

        kotak.addView(text(String.valueOf(angka), 20,
                getColor(R.color.kk_teal_dark), true));
        kotak.addView(text(label, 9, getColor(R.color.kk_text_secondary), false));

        parent.addView(kotak);
    }

    private TextView judulSeksi(String judul) {
        TextView tv = text(judul, 16, getColor(R.color.kk_text_primary), true);
        tv.setPadding(0, dp(22), 0, 0);
        return tv;
    }

    private View tombol(String label, Runnable aksi) {
        com.google.android.material.button.MaterialButton tombol =
                new com.google.android.material.button.MaterialButton(this);
        tombol.setText(label);
        tombol.setTextSize(11);
        tombol.setAllCaps(false);
        tombol.setBackgroundTintList(getColorStateList(R.color.kk_teal));
        tombol.setTextColor(Color.WHITE);

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(38));
        lp.topMargin = dp(6);
        tombol.setLayoutParams(lp);
        tombol.setOnClickListener(v -> aksi.run());
        return tombol;
    }

    private void verifikasiAnggota(String idEksternal, String action, String reason) {
        try {
            JSONObject body = new JSONObject();
            body.put("action", action);
            body.put("reason", reason);

            api.put("/api/v2/members/" + idEksternal + "/verify", body, result -> {
                if (!result.isSuccess()) {
                    Toast.makeText(this, result.error(), Toast.LENGTH_LONG).show();
                    return;
                }

                Toast.makeText(
                        this,
                        "approve".equals(action)
                                ? "Anggota disetujui."
                                : "Pendaftaran ditolak.",
                        Toast.LENGTH_SHORT
                ).show();
                muatData();
            });
        } catch (Exception ignored) {
        }
    }

    private void ubahStatus(long id, String status) {
        try {
            JSONObject body = new JSONObject();
            body.put("status", status);

            api.put("/api/v2/emergency-loans/" + id + "/status", body, result -> {
                if (!result.isSuccess()) {
                    Toast.makeText(this, result.error(), Toast.LENGTH_LONG).show();
                    return;
                }

                Toast.makeText(this, "Status dana darurat diperbarui.",
                        Toast.LENGTH_SHORT).show();
                muatData();
            });
        } catch (Exception ignored) {
        }
    }
}
