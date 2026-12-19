package com.example.demokoperasikita.ui.tax;

import android.content.Intent;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.view.View;
import android.widget.ImageView;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;

import com.example.demokoperasikita.MainActivity;
import com.example.demokoperasikita.R;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.ui.auth.LoginActivity;
import com.example.demokoperasikita.utils.WindowInsetsHelper;

import org.json.JSONObject;

/**
 * Layar pengunci iuran bulanan.
 * Menampilkan QRIS tagihan dan opsi bayar langsung dari KoperasiPay.
 */
public class TaxPaywallActivity extends AppCompatActivity {

    private KoperasiDemoRepository repository;

    private TextView tvPeriode;
    private TextView tvNominal;
    private TextView tvStatus;
    private ImageView ivQris;
    private ProgressBar progress;
    private View btnBayarSaldo;
    private View btnRefresh;

    private String tagihanId = "";
    private String pajakToken = "";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean polling = false;
    private boolean selesai = false;

    private final Runnable pollingRunnable = new Runnable() {
        @Override
        public void run() {
            if (!polling || selesai) return;

            cekStatusDiam();
            handler.postDelayed(this, 4000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        setContentView(R.layout.activity_tax_paywall);

        WindowInsetsHelper.apply(this, R.color.kk_teal_dark, true, true);

        if (getSupportActionBar() != null) {
            getSupportActionBar().hide();
        }

        repository = KoperasiDemoRepository.getInstance();

        tvPeriode = findViewById(R.id.tvTaxPeriode);
        tvNominal = findViewById(R.id.tvTaxNominal);
        tvStatus = findViewById(R.id.tvTaxStatus);
        ivQris = findViewById(R.id.ivTaxQris);
        progress = findViewById(R.id.progressTax);
        btnBayarSaldo = findViewById(R.id.btnTaxBayarSaldo);
        btnRefresh = findViewById(R.id.btnTaxRefresh);

        JSONObject tagihan = repository.getPajakTertunda();

        if (tagihan == null && getIntent().hasExtra("id")) {
            tagihan = new JSONObject();

            try {
                tagihan.put("id", getIntent().getStringExtra("id"));
                tagihan.put("periode", getIntent().getStringExtra("periode"));
                tagihan.put("nominal", getIntent().getDoubleExtra("nominal", 0));
            } catch (Exception ignored) {
            }
        }

        if (tagihan == null) {
            finish();
            return;
        }

        tagihanId = tagihan.optString("id", "");
        double nominal = tagihan.optDouble("nominal", 0);
        String periode = tagihan.optString("periode", "");

        tvPeriode.setText("Periode " + periode);
        tvNominal.setText(KoperasiDemoRepository.formatRupiah(nominal));

        btnBayarSaldo.setOnClickListener(v -> konfirmasiBayarSaldo());
        btnRefresh.setOnClickListener(v -> cekStatusManual());
        findViewById(R.id.btnTaxKeluar).setOnClickListener(v -> keluar());

        muatQris();
    }

    private void muatQris() {
        progress.setVisibility(View.VISIBLE);
        ivQris.setVisibility(View.INVISIBLE);
        tvStatus.setText("Menyiapkan QRIS Biaya Paket Aplikasi...");

        repository.fetchPajakQris(tagihanId, (data, error) -> {
            if (isFinishing()) return;

            progress.setVisibility(View.GONE);
            ivQris.setVisibility(View.VISIBLE);

            if (error != null || data == null) {
                repository.cekPajakLunas((lunas, err) -> {
                    if (isFinishing()) return;

                    if (lunas) {
                        selesai = true;
                        bukaPortal();
                        return;
                    }

                    tvStatus.setText(error != null ? error : "QRIS tidak tersedia.");
                });
                return;
            }

            double total = data.optDouble("total", 0);

            if (total > 0) {
                tvNominal.setText(KoperasiDemoRepository.formatRupiah(total));
            }

            String paymentUrl = data.optString("paymentUrl", "");
            int index = paymentUrl.indexOf("/bayar-pajak/");
            pajakToken = index >= 0
                    ? paymentUrl.substring(index + "/bayar-pajak/".length())
                    : "";

            String dataUrl = data.optString("qrDataUrl", "");
            int comma = dataUrl.indexOf(',');
            String base64 = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;

            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                ivQris.setImageBitmap(
                        BitmapFactory.decodeByteArray(bytes, 0, bytes.length));
            } catch (Exception ignored) {
                ivQris.setImageResource(R.drawable.ic_koperasikita_logo);
            }

            tvStatus.setText(
                    "Pindai QRIS Biaya Paket Aplikasi lewat aplikasi KoperasiPay, atau tekan tombol di bawah untuk bayar dari saldo.");

            mulaiPolling();
        });
    }

    private void konfirmasiBayarSaldo() {
        com.example.demokoperasikita.utils.Konfirmasi.tampilkan(
                this,
                "Bayar Biaya Paket Aplikasi",
                "Potong saldo KoperasiPay sebesar "
                        + tvNominal.getText()
                        + " untuk membuka seluruh menu portal?",
                "Ya, bayar",
                false,
                this::bayarSaldo
        );
    }

    private void bayarSaldo() {
        btnBayarSaldo.setEnabled(false);
        tvStatus.setText("Memproses pembayaran...");

        repository.payPajakFromWallet(tagihanId, (error, info) -> {
            if (isFinishing()) return;

            if (error != null) {
                btnBayarSaldo.setEnabled(true);
                tvStatus.setText(error);
                Toast.makeText(this, error, Toast.LENGTH_LONG).show();
                return;
            }

            selesai = true;
            stopPolling();
            Toast.makeText(this, "Biaya Paket Aplikasi dibayar.", Toast.LENGTH_SHORT).show();
            bukaPortal();
        });
    }

    private void mulaiPolling() {
        if (pajakToken.isEmpty() || polling) return;

        polling = true;
        handler.postDelayed(pollingRunnable, 4000);
    }

    private void stopPolling() {
        polling = false;
        handler.removeCallbacks(pollingRunnable);
    }

    private void cekStatusDiam() {
        if (pajakToken.isEmpty()) return;

        repository.checkPajakPublic(pajakToken, (data, error) -> {
            if (selesai) return;

            if (data == null) {
                // Token bisa sudah tidak berlaku setelah pembayaran;
                // periksa langsung daftar tagihan mahasiswa.
                repository.cekPajakLunas((lunas, err) -> {
                    if (lunas) {
                        selesai = true;
                        stopPolling();
                        bukaPortal();
                    }
                });
                return;
            }

            if ("paid".equalsIgnoreCase(data.optString("status", ""))) {
                selesai = true;
                stopPolling();
                Toast.makeText(this, "Pembayaran Biaya Paket Aplikasi diterima.", Toast.LENGTH_SHORT).show();
                bukaPortal();
            }
        });
    }

    private void cekStatusManual() {
        if (pajakToken.isEmpty()) {
            muatQris();
            return;
        }

        tvStatus.setText("Memeriksa status pembayaran...");

        repository.checkPajakPublic(pajakToken, (data, error) -> {
            if (isFinishing()) return;

            if (error != null || data == null) {
                repository.cekPajakLunas((lunas, err) -> {
                    if (isFinishing()) return;

                    if (lunas) {
                        selesai = true;
                        stopPolling();
                        bukaPortal();
                        return;
                    }

                    tvStatus.setText("Tagihan belum dibayar. Pindai QRIS lalu coba lagi.");
                });
                return;
            }

            if ("paid".equalsIgnoreCase(data.optString("status", ""))) {
                selesai = true;
                stopPolling();
                bukaPortal();
                return;
            }

            tvStatus.setText("Tagihan belum dibayar. Pindai QRIS lalu coba lagi.");
        });
    }

    private void bukaPortal() {
        repository.clearPajakTertunda();

        Intent intent = new Intent(this, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        startActivity(intent);
        finish();
    }

    private void keluar() {
        repository.logout();

        Intent intent = new Intent(this, LoginActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        startActivity(intent);
        finish();
    }

    @Override
    protected void onDestroy() {
        stopPolling();
        super.onDestroy();
    }
}
