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
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

import androidx.appcompat.app.AppCompatActivity;

import com.example.demokoperasikita.network.ApiClient;
import com.example.demokoperasikita.network.SessionStore;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.ui.auth.LoginActivity;
import com.example.demokoperasikita.utils.WindowInsetsHelper;
import com.google.android.material.bottomnavigation.BottomNavigationView;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Panel admin versi Android: verifikasi anggota, aksi pesanan, persetujuan
 * tenant event, persetujuan/pencairan dana darurat, dan akses ke panel web untuk
 * fitur lanjutan (marketplace, master mahasiswa, pengaturan, audit log).
 */
public class AdminActivity extends AppCompatActivity {

    private FrameLayout content;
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
                renderGagal(result.error());
                return;
            }

            data = result.body;
            laporan = null;
            laporanDimuat = false;
            laporanError = null;
            render();
        });
    }

    private void renderGagal(String pesan) {
        if (content == null) return;
        content.removeAllViews();

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(18), dp(24), dp(18), dp(24));

        root.addView(text("Gagal memuat panel admin", 18,
                getColor(R.color.kk_text_primary), true));
        root.addView(text(pesan == null ? "Periksa koneksi lalu coba lagi." : pesan, 12,
                getColor(R.color.kk_text_secondary), false));
        root.addView(tombol("Muat Ulang", this::muatData));

        content.addView(root);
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

        TextView tv = text(title, 22, getColor(R.color.kk_text_primary), true);
        tv.setPadding(0, dp(4), 0, 0);
        root.addView(tv);

        root.addView(text(sub, 12, getColor(R.color.kk_text_secondary), false));
    }

    /* ============================ BERANDA ============================ */

    private void renderHome(LinearLayout root) {
        judul(root, "PANEL PENGURUS", "Ringkasan Koperasi",
                "Pantau aktivitas anggota dan transaksi hari ini.");

        JSONArray members = data.optJSONArray("members");
        JSONArray products = data.optJSONArray("products");
        JSONArray orders = data.optJSONArray("orders");
        JSONArray loans = data.optJSONArray("emergencyLoans");
        JSONArray tenants = data.optJSONArray("eventTenants");

        LinearLayout stats = new LinearLayout(this);
        stats.setOrientation(LinearLayout.HORIZONTAL);
        stats.setPadding(0, dp(16), 0, 0);
        tambahStat(stats, "Anggota", members == null ? 0 : members.length());
        tambahStat(stats, "Produk", products == null ? 0 : products.length());
        tambahStat(stats, "Pesanan", orders == null ? 0 : orders.length());
        tambahStat(stats, "Dana Darurat", loans == null ? 0 : loans.length());
        root.addView(stats);

        root.addView(judulSeksi("Tenant Event Menunggu Persetujuan"));

        LinearLayout tenantList = new LinearLayout(this);
        tenantList.setOrientation(LinearLayout.VERTICAL);
        tenantList.setPadding(dp(16), dp(4), dp(16), dp(14));

        int tenantPending = 0;

        for (int i = 0; i < (tenants == null ? 0 : tenants.length()); i++) {
            JSONObject tenant = tenants.optJSONObject(i);
            if (tenant == null) continue;
            if (!"pending".equals(tenant.optString("status"))) continue;

            tenantPending++;
            tenantList.addView(baris(
                    tenant.optString("nama", "-") + " · " + tenant.optString("boothName", "-"),
                    tenant.optString("productSummary", "-")
            ));

            LinearLayout aksi = new LinearLayout(this);
            aksi.setOrientation(LinearLayout.HORIZONTAL);
            aksi.addView(tombol("Setujui", () ->
                    ubahTenant(tenant.optLong("id", 0), "approve")));
            aksi.addView(tombol("Tolak", () ->
                    ubahTenant(tenant.optLong("id", 0), "reject")));
            tenantList.addView(aksi);
        }

        if (tenantPending == 0) {
            tenantList.addView(text("Tidak ada tenant yang menunggu persetujuan.", 11,
                    getColor(R.color.kk_text_secondary), false));
        }

        root.addView(kartu(tenantList));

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

        if (batas == 0) {
            list.addView(text("Belum ada pesanan.", 11,
                    getColor(R.color.kk_text_secondary), false));
        }

        root.addView(kartu(list));
    }

    /* ============================ ANGGOTA ============================ */

    private void renderMembers(LinearLayout root) {
        judul(root, "ANGGOTA", "Verifikasi Anggota",
                "Setujui atau tolak pendaftaran mahasiswa baru.");

        JSONArray members = data.optJSONArray("members");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(4), dp(16), dp(14));

        int jumlahPending = 0;

        for (int i = 0; i < (members == null ? 0 : members.length()); i++) {
            JSONObject member = members.optJSONObject(i);
            if (member == null) continue;

            String status = member.optString("status", "");

            list.addView(baris(member.optString("nama", "-"),
                    member.optString("nim", "-") + " · "
                            + member.optString("statusLabel", "")));

            if ("pending".equals(status)) {
                jumlahPending++;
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

        if (jumlahPending == 0) {
            list.addView(text("Tidak ada pendaftar yang menunggu ACC.", 11,
                    getColor(R.color.kk_text_secondary), false));
        }

        root.addView(kartu(list));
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

                Toast.makeText(this,
                        "approve".equals(action) ? "Anggota disetujui." : "Pendaftaran ditolak.",
                        Toast.LENGTH_SHORT).show();
                muatData();
            });
        } catch (Exception ignored) {
        }
    }

    /* ============================ PESANAN ============================ */

    private void renderOrders(LinearLayout root) {
        judul(root, "PESANAN", "Pesanan & Pembayaran",
                "Proses pesanan baru; pembeli menandai selesai untuk mencairkan dana.");

        JSONArray orders = data.optJSONArray("orders");
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL);
        list.setPadding(dp(16), dp(4), dp(16), dp(14));

        int jumlah = orders == null ? 0 : orders.length();

        for (int i = 0; i < jumlah; i++) {
            JSONObject order = orders.optJSONObject(i);
            if (order == null) continue;

            String id = order.optString("id", "");
            String status = order.optString("status", "");

            list.addView(baris(order.optString("kode", "-") + " · "
                            + order.optString("statusLabel", ""),
                    order.optString("produk", "-") + " · " + order.optString("pembeli", "-")
                            + " · " + order.optString("totalLabel", "")));

            LinearLayout aksi = new LinearLayout(this);
            aksi.setOrientation(LinearLayout.HORIZONTAL);

            if ("pending_payment".equals(status)) {
                aksi.addView(tombol("Proses", () -> ubahStatusPesanan(id, "waiting_verification")));
                aksi.addView(tombol("Tolak", () -> ubahStatusPesanan(id, "rejected")));
            } else if ("waiting_verification".equals(status)) {
                aksi.addView(tombol("Konfirmasi", () -> ubahStatusPesanan(id, "confirmed")));
                aksi.addView(tombol("Tolak", () -> ubahStatusPesanan(id, "rejected")));
            }

            if (aksi.getChildCount() > 0) {
                list.addView(aksi);
            }
        }

        if (jumlah == 0) {
            list.addView(text("Belum ada pesanan.", 11,
                    getColor(R.color.kk_text_secondary), false));
        }

        root.addView(kartu(list));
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

    /* ============================ DANA DARURAT ============================ */

    private void renderLoans(LinearLayout root) {
        judul(root, "DANA DARURAT", "Pengajuan Pinjaman",
                "Setujui, tolak, atau cairkan pengajuan mahasiswa.");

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

            double sudahBayar = loan.optDouble("paid", 0);
            double sisaTagihan = loan.optDouble("remaining",
                    loan.optDouble("repayment", 0));
            double dendaSisa = loan.optDouble("dendaOutstanding", 0);
            String rincian = "Dibayar " + rupiah(sudahBayar)
                    + " · Sisa " + rupiah(sisaTagihan);
            if (dendaSisa > 0) {
                rincian += " · Denda " + rupiah(dendaSisa);
            }
            baris.addView(text(rincian, 10,
                    getColor(R.color.kk_text_secondary), false));

            LinearLayout aksi = new LinearLayout(this);
            aksi.setOrientation(LinearLayout.HORIZONTAL);

            String status = loan.optString("status", "");
            long id = loan.optLong("id", 0);

            if ("pending".equals(status)) {
                aksi.addView(tombol("Setujui", () -> ubahStatus(id, "approved")));
                aksi.addView(tombol("Tolak", () -> ubahStatus(id, "rejected")));
            } else if ("approved".equals(status)) {
                aksi.addView(tombol("Cairkan", () -> ubahStatus(id, "disbursed")));
            } else if ("disbursed".equals(status)) {
                aksi.addView(tombol("Tandai Lunas", () -> ubahStatus(id, "repaid")));
            }

            if (aksi.getChildCount() > 0) {
                baris.addView(aksi);
            }

            list.addView(baris);
        }

        root.addView(kartu(list));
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

    /* ============================ TENANT EVENT ============================ */

    private void ubahTenant(long id, String action) {
        try {
            JSONObject body = new JSONObject();
            body.put("action", action);

            api.put("/api/v2/event-tenants/" + id + "/status", body, result -> {
                if (!result.isSuccess()) {
                    Toast.makeText(this, result.error(), Toast.LENGTH_LONG).show();
                    return;
                }

                Toast.makeText(this,
                        "approve".equals(action) ? "Tenant disetujui." : "Tenant ditolak.",
                        Toast.LENGTH_SHORT).show();
                muatData();
            });
        } catch (Exception ignored) {
        }
    }

    /* ============================ AKUN ============================ */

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

        com.google.android.material.button.MaterialButton muatUlang =
                new com.google.android.material.button.MaterialButton(this);
        muatUlang.setText("Muat Ulang Data");
        muatUlang.setTextSize(12);
        muatUlang.setAllCaps(false);
        muatUlang.setTextColor(getColor(R.color.kk_teal_dark));
        muatUlang.setBackgroundTintList(getColorStateList(R.color.kk_mint_light));

        LinearLayout.LayoutParams lpMuat = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        lpMuat.topMargin = dp(14);
        muatUlang.setLayoutParams(lpMuat);
        muatUlang.setOnClickListener(v -> muatData());
        isi.addView(muatUlang);

        com.google.android.material.button.MaterialButton panelWeb =
                new com.google.android.material.button.MaterialButton(this);
        panelWeb.setText("Buka Panel Admin Web (lengkap)");
        panelWeb.setTextSize(12);
        panelWeb.setAllCaps(false);
        panelWeb.setTextColor(getColor(R.color.kk_teal_dark));
        panelWeb.setBackgroundTintList(getColorStateList(R.color.kk_mint_light));

        LinearLayout.LayoutParams lpWeb = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        lpWeb.topMargin = dp(10);
        panelWeb.setLayoutParams(lpWeb);
        panelWeb.setOnClickListener(v -> {
            String base = ApiClient.BASE_URL == null
                    ? "https://koperasikita.rxac.my.id"
                    : ApiClient.BASE_URL.replaceAll("/+$", "");
            Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(base + "/admin"));
            startActivity(browser);
        });
        isi.addView(panelWeb);

        com.google.android.material.button.MaterialButton keluar =
                new com.google.android.material.button.MaterialButton(this);
        keluar.setText("Keluar dari akun");
        keluar.setTextSize(12);
        keluar.setAllCaps(false);
        keluar.setTextColor(getColor(R.color.kk_white));
        keluar.setBackgroundTintList(getColorStateList(R.color.kk_error));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(48));
        lp.topMargin = dp(10);
        keluar.setLayoutParams(lp);
        keluar.setOnClickListener(v -> {
            SessionStore.clear(this);
            startActivity(new Intent(this, LoginActivity.class));
            finish();
        });
        isi.addView(keluar);

        root.addView(kartu(isi));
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

    private String rupiah(double nilai) {
        return KoperasiDemoRepository.formatRupiah(nilai);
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
            root.addView(tombol("Coba Lagi", this::muatUlangLaporan));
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
                {"Aktif", angkaBulat(pinjaman.optLong("aktif", 0))},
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

        root.addView(tombol("Muat Ulang", this::muatUlangLaporan));
    }

    /* ============================ KOMPONEN UI ============================ */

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
        lp.rightMargin = dp(8);
        tombol.setLayoutParams(lp);
        tombol.setOnClickListener(v -> aksi.run());
        return tombol;
    }
}
