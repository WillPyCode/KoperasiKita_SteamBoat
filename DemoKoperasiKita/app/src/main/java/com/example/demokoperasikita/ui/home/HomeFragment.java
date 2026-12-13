package com.example.demokoperasikita.ui.home;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.graphics.Rect;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.card.MaterialCardView;
import com.google.android.material.progressindicator.LinearProgressIndicator;

import java.util.Locale;

public class HomeFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private TextView tvUserName;
    private TextView tvStatusBadge;
    private TextView tvUserCategory;

    private MaterialCardView cardKycBanner;
    private MaterialCardView cardArrearsBanner;

    private TextView tvArrearsText;

    private TextView tvSaldoAktif;
    private TextView tvSaldoTertahan;
    private TextView tvUangJaminan;
    private TextView tvSimpananWajib;

    private TextView tvPoolPercentage;
    private TextView tvKasPoolDetail;

    private LinearProgressIndicator progressKasPool;

    // =========================================
    // CREATE VIEW
    // =========================================

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {

        return inflater.inflate(
                R.layout.fragment_home,
                container,
                false
        );
    }

    @Override
    public void onViewCreated(
            @NonNull View view,
            @Nullable Bundle savedInstanceState
    ) {

        super.onViewCreated(view, savedInstanceState);

        repository = KoperasiDemoRepository.getInstance();

        initializeViews(view);

        setupNavigation(view);

        observeRepository();
    }

    // =========================================
    // INISIALISASI KOMPONEN
    // =========================================

    private void initializeViews(View view) {

        tvUserName =
                view.findViewById(R.id.tvUserName);

        tvStatusBadge =
                view.findViewById(R.id.tvStatusBadge);

        tvUserCategory =
                view.findViewById(R.id.tvUserCategory);

        cardKycBanner =
                view.findViewById(R.id.cardKycBanner);

        cardArrearsBanner =
                view.findViewById(R.id.cardArrearsBanner);

        tvArrearsText =
                view.findViewById(R.id.tvArrearsText);

        tvSaldoAktif =
                view.findViewById(R.id.tvSaldoAktif);

        tvSaldoTertahan =
                view.findViewById(R.id.tvSaldoTertahan);

        tvUangJaminan =
                view.findViewById(R.id.tvUangJaminan);

        tvSimpananWajib =
                view.findViewById(R.id.tvSimpananWajib);

        tvPoolPercentage =
                view.findViewById(R.id.tvPoolPercentage);

        tvKasPoolDetail =
                view.findViewById(R.id.tvKasPoolDetail);

        progressKasPool =
                view.findViewById(R.id.progressKasPool);
    }

    // =========================================
    // NAVIGASI BERANDA
    // =========================================

    private void setupNavigation(View view) {

        // VERIFIKASI KYC

        view.findViewById(R.id.btnGoToKyc)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.kycVerificationFragment
                                )
                );

        // TOP UP

        view.findViewById(R.id.btnNavTopUp)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.topUpFragment
                                )
                );

        // TARIK SALDO
        // Belum tersedia sebagai endpoint anggota; disembunyikan.

        View btnNavWithdraw = view.findViewById(R.id.btnNavWithdraw);
        if (btnNavWithdraw != null) {
            btnNavWithdraw.setVisibility(View.GONE);
        }

        // DOMPET KOPERASIPAY

        view.findViewById(R.id.btnNavWallet)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.navigation_wallet
                                )
                );

        // NOTIFIKASI (fitur mobile)

        view.findViewById(R.id.btnNavSavings)
                .setOnClickListener(v ->
                        startActivity(
                                new android.content.Intent(
                                        requireContext(),
                                        com.example.demokoperasikita.ui.notification.NotificationActivity.class
                                )
                        )
                );

        // PINJAMAN

        view.findViewById(R.id.btnNavLoans)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.navigation_loans
                                )
                );

        // MARKETPLACE

        view.findViewById(R.id.btnNavMarketplace)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.navigation_marketplace
                                )
                );

        // BUKA LAPAK / LAPAK SAYA

        view.findViewById(R.id.btnNavStore)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.lapakSayaFragment
                                )
                );

        // PESANAN

        view.findViewById(R.id.btnNavOrders)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.ordersFragment
                                )
                );

        // EVENT TENANT

        view.findViewById(R.id.btnNavTenant)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.navigation_tenant
                                )
                );

        // CONTROL DEMO
        // Dinonaktifkan pada mode data produksi.

        View btnNavAdmin = view.findViewById(R.id.btnNavAdmin);
        if (btnNavAdmin != null) {
            btnNavAdmin.setVisibility(View.GONE);
        }
    }

    // =========================================
    // DATA PENGGUNA
    // =========================================

    private void observeRepository() {

        repository.getCurrentUser().observe(
                getViewLifecycleOwner(),
                user -> {

                    if (user == null) {

                        tvUserName.setText("Anggota");

                        tvUserCategory.setText("");

                        tvStatusBadge.setVisibility(View.GONE);

                        cardKycBanner.setVisibility(View.GONE);

                        cardArrearsBanner.setVisibility(View.GONE);

                        tvSaldoAktif.setText("—");

                        tvSaldoTertahan.setText("—");

                        tvUangJaminan.setText("—");

                        tvSimpananWajib.setText("—");

                        return;
                    }

                    // NAMA PENGGUNA

                    tvUserName.setText(user.getNama());

                    // KATEGORI ANGGOTA

                    String kategori = user.getKategori();

                    String katLabel = "Anggota";

                    if (kategori != null
                            && !kategori.isEmpty()) {

                        katLabel =
                                kategori.substring(0, 1)
                                        .toUpperCase(Locale.ROOT)
                                        + kategori.substring(1);
                    }

                    String catDetail =
                            katLabel + " KoperasiKita";

                    if (user.isMahasiswa()) {

                        catDetail +=
                                " · Simpanan wajib "
                                        + KoperasiDemoRepository
                                        .formatRupiah(
                                                user.getSimpananWajib()
                                        );

                    } else {

                        catDetail +=
                                " · Bebas iuran bulanan";
                    }

                    tvUserCategory.setText(catDetail);

                    // STATUS VERIFIKASI

                    tvStatusBadge.setVisibility(View.VISIBLE);

                    updateVerificationStatus(
                            user.getStatusVerifikasi()
                    );

                    // TUNGGAKAN IURAN

                    if (user.getTunggakanIuran() > 0) {

                        cardArrearsBanner.setVisibility(
                                View.VISIBLE
                        );

                        tvArrearsText.setText(

                                "Ada Tunggakan Iuran Bulanan\n"

                                        + KoperasiDemoRepository
                                        .formatRupiah(
                                                user.getTunggakanIuran()
                                        )
                        );

                    } else {

                        cardArrearsBanner.setVisibility(
                                View.GONE
                        );
                    }

                    // SALDO AKTIF

                    tvSaldoAktif.setText(

                            KoperasiDemoRepository.formatRupiah(
                                    user.getSaldoAktif()
                            )
                    );

                    // SALDO TERTAHAN

                    tvSaldoTertahan.setText(

                            KoperasiDemoRepository.formatRupiah(
                                    user.getSaldoTertahan()
                            )
                    );

                    // UANG JAMINAN

                    tvUangJaminan.setText(

                            KoperasiDemoRepository.formatRupiah(
                                    user.getUangJaminan()
                            )
                    );

                    // SIMPANAN WAJIB

                    tvSimpananWajib.setText(

                            KoperasiDemoRepository.formatRupiah(
                                    user.getSimpananWajib()
                            )
                    );
                }
        );

        // =====================================
        // DATA KAS KOPERASI
        // =====================================

        repository.getCooperativePool().observe(
                getViewLifecycleOwner(),
                pool -> {

                    if (pool == null) {

                        tvPoolPercentage.setText("—");

                        tvKasPoolDetail.setText(
                                "Data kas belum tersedia."
                        );

                        progressKasPool.setProgress(0);

                        return;
                    }

                    double pct =
                            pool.getUsagePercentage();

                    // PERSENTASE KAS

                    tvPoolPercentage.setText(

                            String.format(
                                    new Locale("id", "ID"),
                                    "%.1f%%",
                                    pct
                            )
                    );

                    // PROGRESS BAR

                    int progress = (int) Math.max(
                            0,
                            Math.min(pct, 100)
                    );

                    progressKasPool.setProgressCompat(
                            progress,
                            true
                    );

                    // WARNA INDIKATOR KAS

                    int indicatorColor;

                    if (pct >= 75) {

                        indicatorColor =
                                ContextCompat.getColor(
                                        requireContext(),
                                        R.color.kk_error
                                );

                    } else {

                        indicatorColor =
                                ContextCompat.getColor(
                                        requireContext(),
                                        R.color.kk_teal
                                );
                    }

                    progressKasPool.setIndicatorColor(
                            indicatorColor
                    );

                    tvPoolPercentage.setTextColor(
                            indicatorColor
                    );

                    // =================================
                    // RINCIAN KAS KOPERASI
                    // =================================

                    String totalKas =
                            KoperasiDemoRepository.formatRupiah(
                                    pool.getTotalKas()
                            );

                    String pinjamanAktif =
                            KoperasiDemoRepository.formatRupiah(
                                    pool.getTotalPinjamanAktif()
                            );

                    String batasPinjaman =
                            KoperasiDemoRepository.formatRupiah(
                                    pool.getPoolLimit75()
                            );

                    String poolText =

                            "Total Kas: " + totalKas

                                    + "\n\nPinjaman Aktif: "
                                    + pinjamanAktif

                                    + "\n\nBatas Maksimal 75%: "
                                    + batasPinjaman;

                    tvKasPoolDetail.setText(poolText);
                }
        );
    }

    // =========================================
    // STATUS VERIFIKASI ANGGOTA
    // =========================================

    private void updateVerificationStatus(String status) {

        if ("TERVERIFIKASI".equals(status)) {

            tvStatusBadge.setText("TERVERIFIKASI");

            tvStatusBadge.setBackgroundResource(
                    R.drawable.bg_badge_green
            );

            tvStatusBadge.setTextColor(

                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_success
                    )
            );

            cardKycBanner.setVisibility(View.GONE);

        } else if ("MENUNGGU_VERIFIKASI".equals(status)) {

            tvStatusBadge.setText("MENUNGGU VERIFIKASI");

            tvStatusBadge.setBackgroundResource(
                    R.drawable.bg_badge_yellow
            );

            tvStatusBadge.setTextColor(

                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_pending
                    )
            );

            cardKycBanner.setVisibility(View.GONE);

        } else if ("MENUNGGU_UPGRADE".equals(status)) {

            tvStatusBadge.setText("MENUNGGU UPGRADE");

            tvStatusBadge.setBackgroundResource(
                    R.drawable.bg_badge_yellow
            );

            tvStatusBadge.setTextColor(

                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_pending
                    )
            );

            cardKycBanner.setVisibility(View.GONE);

        } else {

            if ("DITOLAK".equals(status)) {

                tvStatusBadge.setText("VERIFIKASI DITOLAK");

            } else {

                tvStatusBadge.setText("BELUM TERVERIFIKASI");
            }

            tvStatusBadge.setBackgroundResource(
                    R.drawable.bg_badge_red
            );

            tvStatusBadge.setTextColor(

                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_error
                    )
            );

            cardKycBanner.setVisibility(View.GONE);
        }
    }
}