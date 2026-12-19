package com.example.demokoperasikita;

import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AppCompatActivity;
import androidx.appcompat.app.AlertDialog;

import com.example.demokoperasikita.network.ApiClient;
import com.example.demokoperasikita.network.SessionStore;
import com.example.demokoperasikita.ui.auth.LoginActivity;
import com.example.demokoperasikita.utils.WindowInsetsHelper;
import com.google.android.material.bottomnavigation.BottomNavigationView;
import com.google.android.material.button.MaterialButton;
import com.google.android.material.card.MaterialCardView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

public class AdminActivity extends AppCompatActivity {

    private static final int BORDER = 0xFFE3E8F0;
    private static final int DIVIDER = 0xFFEEF1F6;

    private FrameLayout content;
    private BottomNavigationView bottomNav;
    private ApiClient api;
    private JSONObject data;
    private int tab = R.id.admin_nav_home;

    private static final String[] BULAN_SINGKAT = {
            "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
            "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    };

    private JSONObject laporan;
    private String periodeLaporan = "semua";
    private boolean laporanDimuat = false;
    private boolean laporanMemuat = false;
    private String laporanError = null;
    private int laporanSeq = 0;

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
        bottomNav = findViewById(R.id.adminBottomNav);

        bottomNav.setOnItemSelectedListener(item -> {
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
            laporan = null;
            laporanDimuat = false;
            laporanError = null;
            render();
        });
    }

    private void render() {
        if (data == null) return;

        content.removeAllViews();

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.setBackgroundColor(getColor(R.color.kk_background));
        scroll.setClipToPadding(false);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(18), dp(18), dp(18), dp(32));

        scroll.addView(root);
        content.addView(scroll);

        if (tab == R.id.admin_nav_members) {
            renderMembers(root);
        } else if (tab == R.id.admin_nav_orders) {
            renderOrders(root);
        } else if (tab == R.id.admin_nav_loans) {
            renderLoans(root);
        } else if (tab == R.id.admin_nav_laporan) {
            renderLaporan(root);
        } else if (tab == R.id.admin_nav_account) {
            renderAccount(root);
        } else {
            renderHome(root);
        }
    }

    private void judul(LinearLayout root, String eyebrow, String title, String sub) {
        root.addView(text(eyebrow, 10, getColor(R.color.kk_teal), true));

        TextView tv = text(title, 23, getColor(R.color.kk_text_primary), true);
        tv.setPadding(0, dp(5), 0, 0);
        root.addView(tv);

        TextView subTv = text(sub, 12, getColor(R.color.kk_text_secondary), false);
        subTv.setPadding(0, dp(5), 0, 0);
        subTv.setLineSpacing(0, 1.25f);
        root.addView(subTv);
    }

    private void renderHome(LinearLayout root) {
        judul(root, "PANEL PENGURUS", "Ringkasan Koperasi",
                "Pantau aktivitas anggota dan transaksi hari ini.");

        JSONArray members = data.optJSONArray("members");
        JSONArray products = data.optJSONArray("products");
        JSONArray orders = data.optJSONArray("orders");
        JSONArray loans = data.optJSONArray("emergencyLoans");

        int pendingMembers = 0;
        int verifiedMembers = 0;
        if (members != null) {
            for (int i = 0; i < members.length(); i++) {
                JSONObject member = members.optJSONObject(i);
                if (member == null) continue;
                String status = member.optString("status");
                if ("pending".equals(status)) pendingMembers++;
                if ("verified".equals(status)) verifiedMembers++;
            }
        }

        int pendingOrders = 0;
        if (orders != null) {
            for (int i = 0; i < orders.length(); i++) {
                JSONObject order = orders.optJSONObject(i);
                if (order == null) continue;
                if ("waiting_verification".equals(order.optString("status"))) pendingOrders++;
            }
        }

        if (pendingMembers > 0) {
            root.addView(kartuPending(pendingMembers));
        }

        LinearLayout baris1 = new LinearLayout(this);
        baris1.setOrientation(LinearLayout.HORIZONTAL);
        baris1.setPadding(0, dp(14), 0, 0);
        LinearLayout.LayoutParams lpBaris = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
        baris1.setLayoutParams(lpBaris);

        LinearLayout baris2 = new LinearLayout(this);
        baris2.setOrientation(LinearLayout.HORIZONTAL);
        baris2.setPadding(0, dp(10), 0, 0);

        baris1.addView(tambahStat(R.drawable.ic_kk_user_add, "Anggota Aktif",
                String.valueOf(verifiedMembers), R.color.kk_teal));
        baris1.addView(tambahStat(R.drawable.ic_kk_orders, "Menunggu ACC",
                String.valueOf(pendingMembers), R.color.kk_pending));
        baris2.addView(tambahStat(R.drawable.ic_cart, "Produk",
                String.valueOf(products == null ? 0 : products.length()), R.color.kk_teal));
        baris2.addView(tambahStat(R.drawable.ic_loan, "Dana Darurat",
                String.valueOf(loans == null ? 0 : loans.length()), R.color.kk_teal));

        root.addView(baris1);
        root.addView(baris2);

        if (pendingOrders > 0) {
            root.addView(kartuInfo("Pesanan perlu diproses",
                    pendingOrders + " pesanan menunggu verifikasi pembayaran.",
                    R.color.kk_pending_bg, R.color.kk_pending));
        }

        root.addView(judulSeksi("Pesanan Terbaru"));

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(6), dp(16), dp(12));

        int batas = Math.min(6, orders == null ? 0 : orders.length());

        if (batas == 0) {
            list.addView(emptyState("Belum ada pesanan", "Pesanan mahasiswa akan tampil di sini."));
        } else {
            for (int i = 0; i < batas; i++) {
                JSONObject order = orders.optJSONObject(i);
                if (order == null) continue;

                if (i > 0) list.addView(divider());

                LinearLayout item = new LinearLayout(this);
                item.setOrientation(LinearLayout.HORIZONTAL);
                item.setGravity(Gravity.CENTER_VERTICAL);
                item.setPadding(0, dp(10), 0, dp(10));

                LinearLayout kiri = new LinearLayout(this);
                kiri.setOrientation(LinearLayout.VERTICAL);
                kiri.setLayoutParams(new LinearLayout.LayoutParams(0,
                        ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                kiri.addView(text(order.optString("kode", "-"), 12,
                        getColor(R.color.kk_text_primary), true));

                TextView sub = text(order.optString("produk", "-") + " · "
                                + order.optString("pembeli", "-"),
                        11, getColor(R.color.kk_text_secondary), false);
                sub.setPadding(0, dp(2), 0, 0);
                kiri.addView(sub);

                item.addView(kiri);
                item.addView(badge(order.optString("statusLabel", "-"),
                        order.optString("status", "")));
                item.addView(text("  ›", 18,
                        getColor(R.color.kk_text_secondary), false));
                item.setClickable(true);
                item.setFocusable(true);
                item.setOnClickListener(v -> showOrderDetail(order));

                list.addView(item);
            }
        }

        root.addView(kartu(list));
    }

    private View kartuPending(int jumlah) {
        MaterialCardView card = new MaterialCardView(this);
        card.setCardBackgroundColor(getColor(R.color.kk_pending_bg));
        card.setRadius(dp(16));
        card.setCardElevation(0);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(16);
        card.setLayoutParams(lp);

        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.HORIZONTAL);
        isi.setGravity(Gravity.CENTER_VERTICAL);
        isi.setPadding(dp(16), dp(14), dp(12), dp(14));

        LinearLayout teks = new LinearLayout(this);
        teks.setOrientation(LinearLayout.VERTICAL);
        teks.setLayoutParams(new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        teks.addView(text("Pendaftaran menunggu ACC", 13,
                getColor(R.color.kk_pending), true));
        TextView sub = text(jumlah + " mahasiswa perlu diverifikasi Humas.",
                11, getColor(R.color.kk_text_secondary), false);
        sub.setPadding(0, dp(3), 0, 0);
        teks.addView(sub);
        isi.addView(teks);

        MaterialButton buka = new MaterialButton(this);
        buka.setText("Tinjau");
        buka.setTextSize(11);
        buka.setAllCaps(false);
        buka.setTextColor(Color.WHITE);
        buka.setBackgroundTintList(ColorStateList.valueOf(getColor(R.color.kk_pending)));
        buka.setCornerRadius(dp(10));
        buka.setInsetTop(0);
        buka.setInsetBottom(0);
        buka.setMinWidth(0);
        buka.setMinimumWidth(0);
        buka.setPadding(dp(14), 0, dp(14), 0);
        buka.setOnClickListener(v -> {
            tab = R.id.admin_nav_members;
            bottomNav.setSelectedItemId(R.id.admin_nav_members);
        });
        isi.addView(buka);

        card.addView(isi);
        return card;
    }

    private View tambahStat(int iconRes, String label, String nilai, int warnaRes) {
        MaterialCardView card = new MaterialCardView(this);
        card.setCardBackgroundColor(Color.WHITE);
        card.setRadius(dp(16));
        card.setCardElevation(0);
        card.setStrokeColor(BORDER);
        card.setStrokeWidth(dp(1));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(dp(4), 0, dp(4), 0);
        card.setLayoutParams(lp);

        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setPadding(dp(14), dp(14), dp(14), dp(14));

        FrameLayout iconWrap = new FrameLayout(this);
        iconWrap.setBackgroundResource(R.drawable.bg_kk_icon_soft);
        LinearLayout.LayoutParams lpIcon = new LinearLayout.LayoutParams(dp(36), dp(36));
        iconWrap.setLayoutParams(lpIcon);

        ImageView icon = new ImageView(this);
        FrameLayout.LayoutParams lpImg = new FrameLayout.LayoutParams(dp(20), dp(20));
        lpImg.gravity = Gravity.CENTER;
        icon.setLayoutParams(lpImg);
        icon.setImageResource(iconRes);
        icon.setImageTintList(ColorStateList.valueOf(getColor(warnaRes)));
        iconWrap.addView(icon);
        isi.addView(iconWrap);

        TextView angka = text(nilai, 21, getColor(warnaRes), true);
        angka.setPadding(0, dp(12), 0, 0);
        isi.addView(angka);

        TextView tvLabel = text(label, 11, getColor(R.color.kk_text_secondary), false);
        tvLabel.setPadding(0, dp(2), 0, 0);
        isi.addView(tvLabel);

        card.addView(isi);
        return card;
    }

    private View kartuInfo(String judul, String sub, int bgRes, int colorRes) {
        MaterialCardView card = new MaterialCardView(this);
        card.setCardBackgroundColor(getColor(bgRes));
        card.setRadius(dp(14));
        card.setCardElevation(0);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(12);
        card.setLayoutParams(lp);

        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setPadding(dp(16), dp(13), dp(16), dp(13));
        isi.addView(text(judul, 12, getColor(colorRes), true));
        TextView subTv = text(sub, 11, getColor(R.color.kk_text_secondary), false);
        subTv.setPadding(0, dp(3), 0, 0);
        isi.addView(subTv);

        card.addView(isi);
        return card;
    }

    private void renderMembers(LinearLayout root) {
        judul(root, "ANGGOTA", "Data Anggota",
                "Setujui pendaftaran mahasiswa baru atau tinjau status anggota.");

        renderTenantRequests(root, data.optJSONArray("eventTenants"));

        JSONArray members = data.optJSONArray("members");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(6), dp(16), dp(12));

        if (members == null || members.length() == 0) {
            list.addView(emptyState("Belum ada anggota",
                    "Pendaftaran mahasiswa dari aplikasi akan tampil di sini."));
        } else {
            int ditampilkan = 0;

            for (int pass = 0; pass < 2; pass++) {
                for (int i = 0; i < members.length(); i++) {
                    JSONObject member = members.optJSONObject(i);
                    if (member == null) continue;

                    boolean pending = "pending".equals(member.optString("status"));
                    if (pass == 0 && !pending) continue;
                    if (pass == 1 && pending) continue;

                    if (ditampilkan > 0) list.addView(divider());
                    ditampilkan++;

                    LinearLayout blok = new LinearLayout(this);
                    blok.setOrientation(LinearLayout.VERTICAL);
                    blok.setPadding(0, dp(12), 0, dp(12));

                    LinearLayout atas = new LinearLayout(this);
                    atas.setOrientation(LinearLayout.HORIZONTAL);
                    atas.setGravity(Gravity.CENTER_VERTICAL);

                    LinearLayout teks = new LinearLayout(this);
                    teks.setOrientation(LinearLayout.VERTICAL);
                    teks.setLayoutParams(new LinearLayout.LayoutParams(0,
                            ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                    teks.addView(text(member.optString("nama", "-"), 13,
                            getColor(R.color.kk_text_primary), true));

                    String nim = member.optString("nim", "-");
                    String email = member.optString("email", "");
                    String sub = email.isEmpty() ? nim : nim + " · " + email;
                    TextView tvSub = text(sub, 11,
                            getColor(R.color.kk_text_secondary), false);
                    tvSub.setPadding(0, dp(2), 0, 0);
                    teks.addView(tvSub);

                    atas.addView(teks);
                    atas.addView(badge(member.optString("statusLabel", "-"),
                            member.optString("status", "")));
                    blok.addView(atas);

                    if (pending) {
                        LinearLayout aksi = new LinearLayout(this);
                        aksi.setOrientation(LinearLayout.HORIZONTAL);
                        aksi.setPadding(0, dp(10), 0, 0);

                        MaterialButton setujui = tombol("Setujui",
                                R.color.kk_teal, R.color.kk_white, () ->
                                        verifikasiAnggota(member.optString("id"),
                                                "approve", ""));
                        MaterialButton tolak = tombol("Tolak",
                                R.color.kk_error_bg, R.color.kk_error, () ->
                                        verifikasiAnggota(member.optString("id"),
                                                "reject", "Ditolak oleh pengurus."));

                        LinearLayout.LayoutParams lpSetuju = new LinearLayout.LayoutParams(
                                0, dp(40), 1f);
                        lpSetuju.setMargins(0, 0, dp(5), 0);
                        setujui.setLayoutParams(lpSetuju);

                        LinearLayout.LayoutParams lpTolak = new LinearLayout.LayoutParams(
                                0, dp(40), 1f);
                        lpTolak.setMargins(dp(5), 0, 0, 0);
                        tolak.setLayoutParams(lpTolak);

                        aksi.addView(setujui);
                        aksi.addView(tolak);
                        blok.addView(aksi);
                    }

                    list.addView(blok);
                }
            }
        }

        root.addView(kartu(list));
    }

    private void renderTenantRequests(LinearLayout root, JSONArray tenants) {
        if (tenants == null || tenants.length() == 0) return;

        int pending = 0;
        for (int i = 0; i < tenants.length(); i++) {
            JSONObject tenant = tenants.optJSONObject(i);
            if (tenant != null && "pending".equals(tenant.optString("status"))) {
                pending++;
            }
        }

        root.addView(judulSeksi("Pengajuan Tenant"));
        root.addView(text(
                pending > 0
                        ? pending + " pengajuan menunggu persetujuan"
                        : "Semua pengajuan tenant",
                11, getColor(R.color.kk_text_secondary), false));

        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(4), dp(16), dp(12));

        int ditampilkan = 0;
        for (int pass = 0; pass < 2; pass++) {
            for (int i = 0; i < tenants.length(); i++) {
                JSONObject tenant = tenants.optJSONObject(i);
                if (tenant == null) continue;

                boolean isPending = "pending".equals(tenant.optString("status"));
                if (pass == 0 && !isPending) continue;
                if (pass == 1 && isPending) continue;

                if (ditampilkan > 0) list.addView(divider());
                ditampilkan++;

                LinearLayout blok = new LinearLayout(this);
                blok.setOrientation(LinearLayout.VERTICAL);
                blok.setPadding(0, dp(12), 0, dp(12));

                LinearLayout atas = new LinearLayout(this);
                atas.setOrientation(LinearLayout.HORIZONTAL);
                atas.setGravity(Gravity.CENTER_VERTICAL);

                LinearLayout teks = new LinearLayout(this);
                teks.setOrientation(LinearLayout.VERTICAL);
                teks.setLayoutParams(new LinearLayout.LayoutParams(0,
                        ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                teks.addView(text(tenant.optString("boothName", "-"), 13,
                        getColor(R.color.kk_text_primary), true));

                String event = tenant.optString("event", "");
                String kategori = tenant.optString("category", "");
                TextView tvSub = text(
                        event + (kategori.isEmpty() ? "" : " · " + kategori),
                        11, getColor(R.color.kk_text_secondary), false);
                tvSub.setPadding(0, dp(2), 0, 0);
                teks.addView(tvSub);

                String nama = tenant.optString("nama", "");
                String nim = tenant.optString("nim", "");
                TextView tvPemohon = text(
                        nim.isEmpty() ? nama : nama + " · " + nim,
                        11, getColor(R.color.kk_text_secondary), false);
                tvPemohon.setPadding(0, dp(2), 0, 0);
                teks.addView(tvPemohon);

                atas.addView(teks);
                atas.addView(badge(tenant.optString("statusLabel", "-"),
                        tenant.optString("status", "")));
                blok.addView(atas);

                String ringkasan = tenant.optString("productSummary", "");
                if (!ringkasan.isEmpty()) {
                    TextView tvRing = text("Produk: " + ringkasan, 11,
                            getColor(R.color.kk_text_primary), false);
                    tvRing.setPadding(0, dp(6), 0, 0);
                    blok.addView(tvRing);
                }

                String catatan = tenant.optString("notes", "");
                if (!catatan.isEmpty()) {
                    TextView tvCat = text("Catatan: " + catatan, 11,
                            getColor(R.color.kk_text_secondary), false);
                    tvCat.setPadding(0, dp(2), 0, 0);
                    blok.addView(tvCat);
                }

                if (isPending) {
                    LinearLayout aksi = new LinearLayout(this);
                    aksi.setOrientation(LinearLayout.HORIZONTAL);
                    aksi.setPadding(0, dp(10), 0, 0);

                    MaterialButton setujui = tombol("Setujui",
                            R.color.kk_teal, R.color.kk_white, () ->
                                    verifikasiTenant(tenant.optLong("id", 0), "approve"));
                    MaterialButton tolak = tombol("Tolak",
                            R.color.kk_error_bg, R.color.kk_error, () ->
                                    verifikasiTenant(tenant.optLong("id", 0), "reject"));

                    LinearLayout.LayoutParams lpSetuju = new LinearLayout.LayoutParams(
                            0, dp(40), 1f);
                    lpSetuju.setMargins(0, 0, dp(5), 0);
                    setujui.setLayoutParams(lpSetuju);

                    LinearLayout.LayoutParams lpTolak = new LinearLayout.LayoutParams(
                            0, dp(40), 1f);
                    lpTolak.setMargins(dp(5), 0, 0, 0);
                    tolak.setLayoutParams(lpTolak);

                    aksi.addView(setujui);
                    aksi.addView(tolak);
                    blok.addView(aksi);
                }

                list.addView(blok);
            }
        }

        root.addView(kartu(list));
    }

    private void showOrderDetail(JSONObject order) {
        if (order == null) return;

        ScrollView scroll = new ScrollView(this);
        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setPadding(dp(22), dp(20), dp(22), dp(12));

        isi.addView(text("DETAIL PESANAN", 10,
                getColor(R.color.kk_teal), true));

        TextView judul = text(order.optString("kode", "-"), 22,
                getColor(R.color.kk_text_primary), true);
        judul.setPadding(0, dp(4), 0, dp(10));
        isi.addView(judul);

        String metode = order.optString("metode", "-");
        tambahDetail(isi, "Pembeli", order.optString("pembeli", "-"));
        tambahDetail(isi, "NIM", order.optString("nimPembeli", "-"));
        tambahDetail(isi, "Produk", order.optString("produk", "-"));
        tambahDetail(isi, "Lapak", order.optString("lapak", "-"));
        tambahDetail(isi, "Jumlah", String.valueOf(order.optInt("jumlah", 0)));
        tambahDetail(isi, "Total", "Rp" + rupiah(order.optDouble("total", 0)));
        tambahDetail(isi, "Metode", metode.toUpperCase(Locale.ROOT));
        tambahDetail(isi, "Status", order.optString("statusLabel", "-"));
        tambahDetail(isi, "Tanggal", order.optString("tanggal", "-"));
        String catatan = order.optString("catatan", "");
        tambahDetail(isi, "Catatan Pembeli",
                catatan.isEmpty() ? "-" : catatan);

        String bukti = order.optString("buktiTransferUrl", "");
        tambahDetail(isi, "Bukti Transfer",
                bukti.isEmpty() ? "Belum ada bukti transfer." : bukti);

        if ("transfer".equalsIgnoreCase(metode)) {
            TextView hint = text(
                    "Riwayat pembayaran hanya dapat dilihat. Konfirmasi dan pembatalan dilakukan oleh pembeli dari portal mahasiswa.",
                    11, getColor(R.color.kk_text_secondary), false);
            hint.setPadding(0, dp(12), 0, 0);
            hint.setLineSpacing(0, 1.2f);
            isi.addView(hint);
        }

        scroll.addView(isi);

        String idPesanan = order.optString("id", "");
        String statusPesanan = order.optString("status", "");

        AlertDialog.Builder builder = new AlertDialog.Builder(this)
                .setView(scroll)
                .setNegativeButton("Tutup", null);

        if ("pending_payment".equals(statusPesanan)) {
            builder.setPositiveButton("Proses", (d, w) ->
                    ubahStatusPesanan(idPesanan, "waiting_verification"));
            builder.setNeutralButton("Tolak", (d, w) ->
                    ubahStatusPesanan(idPesanan, "rejected"));
        } else if ("waiting_verification".equals(statusPesanan)) {
            builder.setPositiveButton("Konfirmasi", (d, w) ->
                    ubahStatusPesanan(idPesanan, "confirmed"));
            builder.setNeutralButton("Tolak", (d, w) ->
                    ubahStatusPesanan(idPesanan, "rejected"));
        }

        builder.show();
    }

    private void ubahStatusPesanan(String id, String status) {
        try {
            JSONObject body = new JSONObject();
            body.put("status", status);

            api.put("/api/v2/orders/" + id + "/status", body, result -> {
                if (!result.isSuccess()) {
                    Toast.makeText(this, result.error(), Toast.LENGTH_LONG).show();
                    return;
                }

                Toast.makeText(this, "Status pesanan diperbarui.", Toast.LENGTH_SHORT).show();
                muatData();
            });
        } catch (Exception ignored) {
        }
    }

    private void tambahDetail(LinearLayout parent, String label, String nilai) {
        LinearLayout baris = new LinearLayout(this);
        baris.setOrientation(LinearLayout.VERTICAL);
        baris.setPadding(0, dp(8), 0, dp(8));

        baris.addView(text(label, 11,
                getColor(R.color.kk_text_secondary), false));
        TextView tvNilai = text(nilai == null || nilai.isEmpty() ? "-" : nilai,
                13, getColor(R.color.kk_text_primary), true);
        tvNilai.setPadding(0, dp(2), 0, 0);
        baris.addView(tvNilai);

        parent.addView(baris);
        parent.addView(divider());
    }

    private void verifikasiTenant(long id, String action) {
        try {
            JSONObject body = new JSONObject();
            body.put("action", action);
            body.put("note", "approve".equals(action)
                    ? "Disetujui oleh pengurus."
                    : "Ditolak oleh pengurus.");

            api.put("/api/v2/event-tenants/" + id + "/status", body, result -> {
                if (!result.isSuccess()) {
                    Toast.makeText(this, result.error(), Toast.LENGTH_LONG).show();
                    return;
                }

                Toast.makeText(
                        this,
                        "approve".equals(action)
                                ? "Pengajuan tenant disetujui."
                                : "Pengajuan tenant ditolak.",
                        Toast.LENGTH_SHORT
                ).show();
                muatData();
            });
        } catch (Exception ignored) {
        }
    }

    private void renderOrders(LinearLayout root) {
        judul(root, "PESANAN", "Riwayat Pesanan",
                "Semua pesanan marketplace yang tercatat di koperasi.");

        JSONArray orders = data.optJSONArray("orders");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(6), dp(16), dp(12));

        if (orders == null || orders.length() == 0) {
            list.addView(emptyState("Belum ada pesanan",
                    "Pesanan dari marketplace mahasiswa akan tampil di sini."));
        } else {
            for (int i = 0; i < orders.length(); i++) {
                JSONObject order = orders.optJSONObject(i);
                if (order == null) continue;

                if (i > 0) list.addView(divider());

                LinearLayout blok = new LinearLayout(this);
                blok.setOrientation(LinearLayout.VERTICAL);
                blok.setPadding(0, dp(12), 0, dp(12));

                LinearLayout atas = new LinearLayout(this);
                atas.setOrientation(LinearLayout.HORIZONTAL);
                atas.setGravity(Gravity.CENTER_VERTICAL);

                LinearLayout teks = new LinearLayout(this);
                teks.setOrientation(LinearLayout.VERTICAL);
                teks.setLayoutParams(new LinearLayout.LayoutParams(0,
                        ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                teks.addView(text(order.optString("kode", "-"), 13,
                        getColor(R.color.kk_text_primary), true));

                TextView produk = text(order.optString("produk", "-") + " · "
                                + order.optString("pembeli", "-"),
                        11, getColor(R.color.kk_text_secondary), false);
                produk.setPadding(0, dp(2), 0, 0);
                teks.addView(produk);

                atas.addView(teks);
                atas.addView(badge(order.optString("statusLabel", "-"),
                        order.optString("status", "")));
                blok.addView(atas);

                LinearLayout meta = new LinearLayout(this);
                meta.setOrientation(LinearLayout.HORIZONTAL);
                meta.setPadding(0, dp(8), 0, 0);

                TextView total = text("Rp" + rupiah(order.optDouble("total", 0)),
                        12, getColor(R.color.kk_teal), true);
                total.setLayoutParams(new LinearLayout.LayoutParams(0,
                        ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                meta.addView(total);

                String tanggal = order.optString("tanggal", "");
                if (!tanggal.isEmpty()) {
                    meta.addView(text(tanggal, 10,
                            getColor(R.color.kk_text_secondary), false));
                }
                blok.addView(meta);

                blok.setClickable(true);
                blok.setFocusable(true);
                blok.setOnClickListener(v -> showOrderDetail(order));

                list.addView(blok);
            }
        }

        root.addView(kartu(list));
    }

    private void renderLoans(LinearLayout root) {
        judul(root, "DANA DARURAT", "Pengajuan Pinjaman",
                "Setujui atau cairkan pengajuan dana darurat mahasiswa.");

        JSONArray loans = data.optJSONArray("emergencyLoans");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(6), dp(16), dp(12));

        if (loans == null || loans.length() == 0) {
            list.addView(emptyState("Belum ada pengajuan",
                    "Pengajuan dana darurat mahasiswa akan tampil di sini."));
        } else {
            for (int i = 0; i < loans.length(); i++) {
                JSONObject loan = loans.optJSONObject(i);
                if (loan == null) continue;

                if (i > 0) list.addView(divider());

                LinearLayout blok = new LinearLayout(this);
                blok.setOrientation(LinearLayout.VERTICAL);
                blok.setPadding(0, dp(12), 0, dp(12));

                LinearLayout atas = new LinearLayout(this);
                atas.setOrientation(LinearLayout.HORIZONTAL);
                atas.setGravity(Gravity.CENTER_VERTICAL);

                LinearLayout teks = new LinearLayout(this);
                teks.setOrientation(LinearLayout.VERTICAL);
                teks.setLayoutParams(new LinearLayout.LayoutParams(0,
                        ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

                teks.addView(text(loan.optString("nama", "-"), 13,
                        getColor(R.color.kk_text_primary), true));

                TextView sub = text(loan.optString("code", "-") + " · Rp"
                                + rupiah(loan.optDouble("principal", 0)),
                        11, getColor(R.color.kk_text_secondary), false);
                sub.setPadding(0, dp(2), 0, 0);
                teks.addView(sub);

                atas.addView(teks);
                atas.addView(badge(loan.optString("statusLabel", "-"),
                        loan.optString("status", "")));
                blok.addView(atas);

                double sudahBayar = loan.optDouble("paid", 0);
                double sisaTagihan = loan.optDouble("remaining",
                        loan.optDouble("repayment", 0));
                double dendaSisa = loan.optDouble("dendaOutstanding", 0);
                String rincian = "Dibayar " + rupiah(sudahBayar)
                        + " · Sisa " + rupiah(sisaTagihan);
                if (dendaSisa > 0) {
                    rincian += " · Denda " + rupiah(dendaSisa);
                }
                TextView tvRincian = text(rincian, 11,
                        getColor(R.color.kk_text_secondary), false);
                tvRincian.setPadding(0, dp(6), 0, 0);
                blok.addView(tvRincian);

                String status = loan.optString("status", "");
                long loanId = loan.optLong("id", 0);

                LinearLayout barisAksi = new LinearLayout(this);
                barisAksi.setOrientation(LinearLayout.HORIZONTAL);
                LinearLayout.LayoutParams lpBaris = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, dp(40));
                lpBaris.topMargin = dp(10);
                barisAksi.setLayoutParams(lpBaris);

                if ("pending".equals(status)) {
                    MaterialButton tolak = tombol("Tolak",
                            R.color.kk_error_bg, R.color.kk_error,
                            () -> ubahStatus(loanId, "rejected"));
                    MaterialButton setujui = tombol("Setujui Pengajuan",
                            R.color.kk_teal, R.color.kk_white,
                            () -> ubahStatus(loanId, "approved"));
                    LinearLayout.LayoutParams lpKiri = new LinearLayout.LayoutParams(0, dp(40), 1f);
                    lpKiri.rightMargin = dp(5);
                    LinearLayout.LayoutParams lpKanan = new LinearLayout.LayoutParams(0, dp(40), 1.5f);
                    lpKanan.leftMargin = dp(5);
                    tolak.setLayoutParams(lpKiri);
                    setujui.setLayoutParams(lpKanan);
                    barisAksi.addView(tolak);
                    barisAksi.addView(setujui);
                    blok.addView(barisAksi);
                } else if ("approved".equals(status)) {
                    MaterialButton tolak = tombol("Tolak",
                            R.color.kk_error_bg, R.color.kk_error,
                            () -> ubahStatus(loanId, "rejected"));
                    MaterialButton cairkan = tombol("Cairkan Dana",
                            R.color.kk_purple, R.color.kk_white,
                            () -> ubahStatus(loanId, "disbursed"));
                    LinearLayout.LayoutParams lpKiri = new LinearLayout.LayoutParams(0, dp(40), 1f);
                    lpKiri.rightMargin = dp(5);
                    LinearLayout.LayoutParams lpKanan = new LinearLayout.LayoutParams(0, dp(40), 1.7f);
                    lpKanan.leftMargin = dp(5);
                    tolak.setLayoutParams(lpKiri);
                    cairkan.setLayoutParams(lpKanan);
                    barisAksi.addView(tolak);
                    barisAksi.addView(cairkan);
                    blok.addView(barisAksi);
                } else if ("disbursed".equals(status)) {
                    MaterialButton lunas = tombol("Tandai Lunas",
                            R.color.kk_teal, R.color.kk_white,
                            () -> ubahStatus(loanId, "repaid"));
                    lunas.setLayoutParams(new LinearLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT, dp(40)));
                    barisAksi.addView(lunas);
                    blok.addView(barisAksi);
                }

                list.addView(blok);
            }
        }

        root.addView(kartu(list));
    }

    private void renderAccount(LinearLayout root) {
        judul(root, "AKUN", "Pengaturan Akun",
                "Informasi pengurus yang sedang masuk ke panel.");

        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setPadding(dp(18), dp(18), dp(18), dp(18));

        LinearLayout profil = new LinearLayout(this);
        profil.setOrientation(LinearLayout.HORIZONTAL);
        profil.setGravity(Gravity.CENTER_VERTICAL);

        TextView avatar = text(initial(
                        SessionStore.nama(this).isEmpty()
                                ? "Pengurus Koperasi"
                                : SessionStore.nama(this)),
                18, Color.WHITE, true);
        avatar.setGravity(Gravity.CENTER);
        avatar.setBackgroundResource(R.drawable.bg_kk_avatar_teal);
        avatar.setLayoutParams(new LinearLayout.LayoutParams(dp(52), dp(52)));
        profil.addView(avatar);

        LinearLayout teks = new LinearLayout(this);
        teks.setOrientation(LinearLayout.VERTICAL);
        teks.setPadding(dp(14), 0, 0, 0);
        teks.setLayoutParams(new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        teks.addView(text(SessionStore.nama(this).isEmpty()
                        ? "Pengurus Koperasi" : SessionStore.nama(this),
                16, getColor(R.color.kk_text_primary), true));
        TextView email = text(SessionStore.email(this), 12,
                getColor(R.color.kk_text_secondary), false);
        email.setPadding(0, dp(3), 0, 0);
        teks.addView(email);
        profil.addView(teks);

        isi.addView(profil);

        isi.addView(divider());
        isi.addView(menuItem(R.drawable.ic_kk_web, "Panel Admin Web",
                "Buka dashboard web di dalam aplikasi (login otomatis, tanpa ketik alamat).",
                () -> startActivity(new Intent(this, AdminWebActivity.class))));
        isi.addView(divider());
        isi.addView(menuItem(R.drawable.ic_kk_refresh, "Muat Ulang Data",
                "Segarkan data anggota, pesanan, pinjaman, dan laporan.",
                this::muatData));

        View spacer = new View(this);
        spacer.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(16)));
        isi.addView(spacer);

        MaterialButton keluar = tombol("Keluar dari Akun",
                R.color.kk_error_bg, R.color.kk_error, () -> {
                    SessionStore.clear(this);
                    startActivity(new Intent(this, LoginActivity.class));
                    finish();
                });
        LinearLayout.LayoutParams lpKeluar = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(46));
        lpKeluar.topMargin = dp(10);
        keluar.setLayoutParams(lpKeluar);
        isi.addView(keluar);

        root.addView(kartu(isi));
    }

    private View menuItem(int iconRes, String judul, String sub, Runnable aksi) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(4), dp(12), dp(4), dp(12));
        row.setBackgroundResource(R.drawable.bg_kk_menu_item);
        row.setClickable(true);
        row.setOnClickListener(v -> aksi.run());

        LinearLayout kotakIkon = new LinearLayout(this);
        kotakIkon.setGravity(Gravity.CENTER);
        kotakIkon.setBackgroundResource(R.drawable.bg_kk_icon_soft);
        kotakIkon.setLayoutParams(new LinearLayout.LayoutParams(dp(40), dp(40)));

        ImageView ikon = new ImageView(this);
        ikon.setLayoutParams(new LinearLayout.LayoutParams(dp(21), dp(21)));
        ikon.setImageResource(iconRes);
        ikon.setContentDescription(judul);
        kotakIkon.addView(ikon);
        row.addView(kotakIkon);

        LinearLayout teks = new LinearLayout(this);
        teks.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams lpTeks = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lpTeks.setMargins(dp(12), 0, dp(8), 0);
        teks.setLayoutParams(lpTeks);
        teks.addView(text(judul, 13, getColor(R.color.kk_text_primary), true));
        TextView tvSub = text(sub, 11, getColor(R.color.kk_text_secondary), false);
        tvSub.setPadding(0, dp(2), 0, 0);
        teks.addView(tvSub);
        row.addView(teks);

        row.addView(text("›", 22, getColor(R.color.kk_text_secondary), false));
        return row;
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
        MaterialCardView card = new MaterialCardView(this);

        card.setCardBackgroundColor(Color.WHITE);
        card.setRadius(dp(18));
        card.setCardElevation(0);
        card.setStrokeColor(BORDER);
        card.setStrokeWidth(dp(1));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, dp(12), 0, 0);
        card.setLayoutParams(lp);
        card.addView(isi);
        return card;
    }

    private View divider() {
        View v = new View(this);
        v.setBackgroundColor(DIVIDER);
        v.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(1)));
        return v;
    }

    private View emptyState(String judul, String sub) {
        LinearLayout wrap = new LinearLayout(this);
        wrap.setOrientation(LinearLayout.VERTICAL);
        wrap.setGravity(Gravity.CENTER);
        wrap.setPadding(dp(12), dp(26), dp(12), dp(26));

        TextView tv = text(judul, 13, getColor(R.color.kk_text_primary), true);
        tv.setGravity(Gravity.CENTER);
        wrap.addView(tv);

        TextView tvSub = text(sub, 11, getColor(R.color.kk_text_secondary), false);
        tvSub.setGravity(Gravity.CENTER);
        tvSub.setPadding(0, dp(4), 0, 0);
        wrap.addView(tvSub);
        return wrap;
    }

    private TextView judulSeksi(String judul) {
        TextView tv = text(judul, 16, getColor(R.color.kk_text_primary), true);
        tv.setPadding(0, dp(22), 0, 0);
        return tv;
    }

    private TextView badge(String label, String status) {
        TextView tv = text(label, 10, getColor(R.color.kk_success), true);
        tv.setPadding(dp(9), dp(4), dp(9), dp(4));

        String s = status == null ? "" : status.toLowerCase(Locale.ROOT);
        boolean hijau = s.contains("verified") || s.contains("approved")
                || s.contains("disbursed") || s.contains("selesai")
                || s.contains("completed") || s.contains("aktif")
                || s.contains("repaid") || s.contains("lunas");
        boolean merah = s.contains("rejected") || s.contains("ditolak")
                || s.contains("gagal") || s.contains("dibatalkan")
                || s.contains("diblokir");

        if (hijau) {
            tv.setBackgroundResource(R.drawable.bg_badge_green);
            tv.setTextColor(getColor(R.color.kk_success));
        } else if (merah) {
            tv.setBackgroundResource(R.drawable.bg_badge_red);
            tv.setTextColor(getColor(R.color.kk_error));
        } else {
            tv.setBackgroundResource(R.drawable.bg_badge_yellow);
            tv.setTextColor(getColor(R.color.kk_pending));
        }
        return tv;
    }

    private MaterialButton tombol(String label, int bgRes, int textRes, Runnable aksi) {
        MaterialButton tombol = new MaterialButton(this);
        tombol.setText(label);
        tombol.setTextSize(12);
        tombol.setAllCaps(false);
        tombol.setCornerRadius(dp(11));
        tombol.setInsetTop(0);
        tombol.setInsetBottom(0);
        tombol.setMinWidth(0);
        tombol.setMinimumWidth(0);
        tombol.setBackgroundTintList(ColorStateList.valueOf(getColor(bgRes)));
        tombol.setTextColor(getColor(textRes));
        tombol.setStateListAnimator(null);

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(38));
        lp.topMargin = dp(6);
        tombol.setLayoutParams(lp);
        tombol.setOnClickListener(v -> aksi.run());
        return tombol;
    }

    private String rupiah(double angka) {
        return String.format(Locale.US, "%,.0f", angka).replace(",", ".");
    }

    private String initial(String nama) {
        String bersih = nama == null ? "" : nama.trim();
        if (bersih.isEmpty()) return "K";
        String[] bagian = bersih.split("\\s+");
        if (bagian.length >= 2) {
            return (bagian[0].substring(0, 1)
                    + bagian[1].substring(0, 1)).toUpperCase(Locale.ROOT);
        }
        return bersih.substring(0, Math.min(2, bersih.length()))
                .toUpperCase(Locale.ROOT);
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

    /* ============================ LAPORAN KEUANGAN ============================ */

    private void muatLaporan() {
        laporanMemuat = true;
        laporanError = null;
        final int seq = ++laporanSeq;
        String query = "semua".equals(periodeLaporan)
                ? ""
                : "?periode=" + periodeLaporan;

        api.get("/api/v2/finance/report" + query, result -> {
            if (seq != laporanSeq) return;
            laporanMemuat = false;
            laporanDimuat = true;

            if (!result.isSuccess()) {
                laporanError = result.error();
                if (tab == R.id.admin_nav_laporan) render();
                return;
            }

            laporan = result.body;
            if (tab == R.id.admin_nav_laporan) render();
        });
    }

    private void muatUlangLaporan() {
        muatLaporan();
        if (tab == R.id.admin_nav_laporan) render();
    }

    private List<String[]> opsiPeriodeLaporan() {
        List<String[]> opsi = new ArrayList<>();
        opsi.add(new String[]{"semua", "Semua Waktu"});
        Calendar sekarang = Calendar.getInstance();
        for (int i = 0; i < 6; i++) {
            Calendar waktu = (Calendar) sekarang.clone();
            waktu.add(Calendar.MONTH, -i);
            int tahun = waktu.get(Calendar.YEAR);
            int bulan = waktu.get(Calendar.MONTH);
            String kode = String.format(Locale.US, "%04d-%02d", tahun, bulan + 1);
            opsi.add(new String[]{kode, BULAN_SINGKAT[bulan] + " " + tahun});
        }
        return opsi;
    }

    private String angkaBulat(long nilai) {
        return java.text.NumberFormat.getInstance(new Locale("id", "ID")).format(nilai);
    }

    private String waktuLaporan(String iso) {
        if (iso == null || iso.trim().isEmpty()) return "-";
        try {
            SimpleDateFormat masuk = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
            masuk.setTimeZone(TimeZone.getTimeZone("UTC"));
            Date tanggal = masuk.parse(iso.trim());
            if (tanggal == null) return "-";
            SimpleDateFormat keluar = new SimpleDateFormat("dd MMM yyyy HH:mm", new Locale("id", "ID"));
            return keluar.format(tanggal);
        } catch (Exception error) {
            return "-";
        }
    }

    private View chipPeriode(String kode, String label) {
        com.google.android.material.button.MaterialButton chip =
                new com.google.android.material.button.MaterialButton(this);
        chip.setText(label);
        chip.setTextSize(11);
        chip.setAllCaps(false);
        chip.setMinWidth(0);
        chip.setMinimumWidth(0);
        chip.setPadding(dp(6), 0, dp(6), 0);
        chip.setInsetTop(0);
        chip.setInsetBottom(0);
        chip.setCornerRadius(dp(18));

        boolean aktif = kode.equals(periodeLaporan);
        chip.setBackgroundTintList(android.content.res.ColorStateList.valueOf(
                getColor(aktif ? R.color.kk_teal : R.color.kk_white)));
        chip.setTextColor(getColor(aktif ? R.color.kk_white : R.color.kk_teal));
        chip.setStrokeColor(android.content.res.ColorStateList.valueOf(
                getColor(R.color.kk_border)));
        chip.setStrokeWidth(aktif ? 0 : dp(1));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(38));
        lp.rightMargin = dp(8);
        chip.setLayoutParams(lp);

        chip.setOnClickListener(v -> {
            if (kode.equals(periodeLaporan)) return;
            periodeLaporan = kode;
            laporan = null;
            laporanError = null;
            laporanDimuat = false;
            laporanMemuat = false;
            muatUlangLaporan();
        });
        return chip;
    }

    private View selLaporan(String label, String nilai) {
        LinearLayout kotak = new LinearLayout(this);
        kotak.setOrientation(LinearLayout.VERTICAL);
        kotak.setPadding(dp(10), dp(10), dp(10), dp(10));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(dp(4), 0, dp(4), 0);
        kotak.setLayoutParams(lp);
        kotak.setBackgroundColor(getColor(R.color.kk_mint_light));

        TextView lbl = text(label, 10, getColor(R.color.kk_text_secondary), false);
        lbl.setMaxLines(2);
        kotak.addView(lbl);

        TextView isi = text(nilai, 13, getColor(R.color.kk_text_primary), true);
        isi.setPadding(0, dp(3), 0, 0);
        kotak.addView(isi);
        return kotak;
    }

    private View kartuSeksi(String[][] sel, String totalLabel, String totalNilai) {
        LinearLayout isi = new LinearLayout(this);
        isi.setOrientation(LinearLayout.VERTICAL);
        isi.setPadding(dp(16), dp(12), dp(16), dp(14));

        LinearLayout baris = null;
        for (int i = 0; i < sel.length; i++) {
            if (i % 2 == 0) {
                baris = new LinearLayout(this);
                baris.setOrientation(LinearLayout.HORIZONTAL);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT);
                lp.topMargin = dp(7);
                baris.setLayoutParams(lp);
                isi.addView(baris);
            }

            baris.addView(selLaporan(sel[i][0], sel[i][1]));

            if (baris.getChildCount() == 1) {
                View pengisi = new View(this);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, 1, 1f);
                lp.setMargins(dp(4), 0, dp(4), 0);
                pengisi.setLayoutParams(lp);
                baris.addView(pengisi);
            }
        }

        if (totalLabel != null) {
            LinearLayout total = new LinearLayout(this);
            total.setOrientation(LinearLayout.HORIZONTAL);
            total.setGravity(Gravity.CENTER_VERTICAL);
            total.setPadding(dp(12), dp(12), dp(12), dp(12));
            total.setBackgroundColor(getColor(R.color.kk_mint));

            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(9);
            total.setLayoutParams(lp);

            TextView lbl = text(totalLabel, 12, getColor(R.color.kk_teal_dark), true);
            lbl.setLayoutParams(new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            total.addView(lbl);
            total.addView(text(totalNilai, 15, getColor(R.color.kk_teal_dark), true));
            isi.addView(total);
        }

        return kartu(isi);
    }

    private void renderLaporan(LinearLayout root) {
        judul(root, "LAPORAN KEUANGAN", "Laporan Keuangan",
                "Ringkasan posisi kas dan arus keuangan koperasi.");

        if (!laporanDimuat && !laporanMemuat) {
            muatLaporan();
        }

        HorizontalScrollView gulirChip = new HorizontalScrollView(this);
        gulirChip.setHorizontalScrollBarEnabled(false);
        LinearLayout barisChip = new LinearLayout(this);
        barisChip.setOrientation(LinearLayout.HORIZONTAL);
        barisChip.setPadding(0, dp(14), 0, dp(2));
        for (String[] opsi : opsiPeriodeLaporan()) {
            barisChip.addView(chipPeriode(opsi[0], opsi[1]));
        }
        gulirChip.addView(barisChip);
        root.addView(gulirChip);

        if (laporanMemuat && laporan == null) {
            TextView memuat = text("Memuat laporan keuangan...", 12,
                    getColor(R.color.kk_text_secondary), false);
            memuat.setPadding(0, dp(16), 0, 0);
            root.addView(memuat);
            return;
        }

        if (laporanError != null) {
            TextView galat = text(
                    "Gagal memuat laporan keuangan. "
                            + (laporanError == null ? "" : laporanError),
                    12, getColor(R.color.kk_error), false);
            galat.setPadding(0, dp(16), 0, dp(4));
            root.addView(galat);
            root.addView(tombol("Coba Lagi", R.color.kk_teal, R.color.kk_white, this::muatUlangLaporan));
            return;
        }

        if (laporan == null) return;

        JSONObject kas = laporan.optJSONObject("posisiKas");
        JSONObject iuran = laporan.optJSONObject("iuran");
        JSONObject pinjaman = laporan.optJSONObject("pinjaman");
        JSONObject marketplace = laporan.optJSONObject("marketplace");
        JSONObject periode = laporan.optJSONObject("periode");
        if (kas == null) kas = new JSONObject();
        if (iuran == null) iuran = new JSONObject();
        if (pinjaman == null) pinjaman = new JSONObject();
        if (marketplace == null) marketplace = new JSONObject();

        root.addView(judulSeksi("Posisi Kas Koperasi"));
        root.addView(kartuSeksi(new String[][]{
                {"Uang Jaminan", rupiah(kas.optDouble("totalUangJaminan", 0))},
                {"Simpanan Wajib", rupiah(kas.optDouble("totalSimpananWajib", 0))},
                {"Piutang Pinjaman", rupiah(kas.optDouble("totalPinjamanAktif", 0))},
                {"Pendapatan Admin", rupiah(kas.optDouble("pendapatanAdmin", 0))},
                {"Kas Tersedia (Modal Koperasi)", rupiah(kas.optDouble("kasTersedia", 0))}
        }, "Total Kas Koperasi", rupiah(kas.optDouble("totalKas", 0))));

        root.addView(judulSeksi("Arus Iuran Bulanan"));
        root.addView(kartuSeksi(new String[][]{
                {"Iuran Diterima", rupiah(iuran.optDouble("totalDiterima", 0))},
                {"Tagihan Lunas", angkaBulat(iuran.optLong("jumlahTagihanLunas", 0)) + " tagihan"},
                {"Tunggakan", angkaBulat(iuran.optLong("jumlahTunggakan", 0)) + " tagihan"},
                {"Nominal Tunggakan", rupiah(iuran.optDouble("nominalTunggakan", 0))}
        }, null, null));

        root.addView(judulSeksi("Pinjaman Dana Darurat"));
        root.addView(kartuSeksi(new String[][]{
                {"Pengajuan", angkaBulat(pinjaman.optLong("diajukan", 0))},
                {"Menunggu", angkaBulat(pinjaman.optLong("menunggu", 0))},
                {"Disetujui", angkaBulat(pinjaman.optLong("disetujui", 0))},
                {"Aktif / Dicairkan", angkaBulat(pinjaman.optLong("aktif", 0))},
                {"Lunas", angkaBulat(pinjaman.optLong("lunas", 0))},
                {"Ditolak", angkaBulat(pinjaman.optLong("ditolak", 0))},
                {"Total Dicairkan", rupiah(pinjaman.optDouble("totalDicairkan", 0))},
                {"Total Dilunasi", rupiah(pinjaman.optDouble("totalDilunasi", 0))},
                {"Denda Diterima", rupiah(pinjaman.optDouble("dendaDiterima", 0))},
                {"Denda Tertunggak", rupiah(pinjaman.optDouble("dendaTertunggak", 0))}
        }, null, null));

        root.addView(judulSeksi("Marketplace & Escrow"));
        root.addView(kartuSeksi(new String[][]{
                {"Dana Tertahan (Escrow)", rupiah(marketplace.optDouble("escrowTertahan", 0))},
                {"Menunggu Verifikasi", angkaBulat(marketplace.optLong("menungguVerifikasi", 0)) + " pesanan"},
                {"Pesanan Selesai", angkaBulat(marketplace.optLong("pesananSelesai", 0)) + " pesanan"},
                {"Nilai Pesanan Selesai", rupiah(marketplace.optDouble("nilaiPesananSelesai", 0))}
        }, null, null));

        String labelPeriode = periode != null
                ? periode.optString("label", "Semua Waktu")
                : "Semua Waktu";

        TextView catatan = text(
                "Posisi kas adalah kondisi terkini; angka arus mengikuti periode "
                        + labelPeriode + ".",
                10, getColor(R.color.kk_text_secondary), false);
        catatan.setPadding(0, dp(14), 0, 0);
        root.addView(catatan);

        TextView diperbarui = text(
                "Diperbarui: " + waktuLaporan(laporan.optString("diperbaruiPada", "")),
                10, getColor(R.color.kk_text_secondary), false);
        diperbarui.setPadding(0, dp(2), 0, 0);
        root.addView(diperbarui);

        root.addView(tombol("Muat Ulang", R.color.kk_teal, R.color.kk_white, this::muatUlangLaporan));
    }


}
