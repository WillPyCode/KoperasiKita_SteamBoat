package com.example.demokoperasikita.ui.savings;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

public class SavingsFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private TextView tvTotalSavings;
    private TextView tvSavingsCategory;
    private TextView tvSavingsVerification;

    private TextView tvHeaderJaminan;
    private TextView tvHeaderSimpanan;

    private TextView tvDetailJaminan;
    private TextView tvDetailSimpanan;

    private TextView tvMonthlyTitle;
    private TextView tvMonthlyAmount;
    private TextView tvMonthlyStatus;

    private TextView tvSavingsArrears;
    private TextView tvSavingsInfo;

    private LinearLayout layoutMonthlyBreakdown;

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {

        return inflater.inflate(
                R.layout.fragment_savings,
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

        tvTotalSavings =
                view.findViewById(R.id.tvTotalSavings);

        tvSavingsCategory =
                view.findViewById(R.id.tvSavingsCategory);

        tvSavingsVerification =
                view.findViewById(R.id.tvSavingsVerification);

        tvHeaderJaminan =
                view.findViewById(R.id.tvHeaderJaminan);

        tvHeaderSimpanan =
                view.findViewById(R.id.tvHeaderSimpanan);

        tvDetailJaminan =
                view.findViewById(R.id.tvDetailJaminan);

        tvDetailSimpanan =
                view.findViewById(R.id.tvDetailSimpanan);

        tvMonthlyTitle =
                view.findViewById(R.id.tvMonthlyTitle);

        tvMonthlyAmount =
                view.findViewById(R.id.tvMonthlyAmount);

        tvMonthlyStatus =
                view.findViewById(R.id.tvMonthlyStatus);

        tvSavingsArrears =
                view.findViewById(R.id.tvSavingsArrears);

        tvSavingsInfo =
                view.findViewById(R.id.tvSavingsInfo);

        layoutMonthlyBreakdown =
                view.findViewById(R.id.layoutMonthlyBreakdown);
    }

    // =========================================
    // NAVIGASI
    // =========================================

    private void setupNavigation(View view) {

        view.findViewById(R.id.btnOpenSavingsWallet)
                .setOnClickListener(v ->

                        Navigation.findNavController(view)
                                .navigate(
                                        R.id.navigation_wallet
                                )
                );
    }

    // =========================================
    // AMBIL DATA REPOSITORY
    // =========================================

    private void observeRepository() {

        repository.getCurrentUser().observe(

                getViewLifecycleOwner(),

                user -> {

                    if (user == null) {

                        clearSavingsData();

                        return;
                    }

                    updateSavingsData(user);

                    updateVerificationStatus(user);

                    updateMonthlyContribution(user);
                }
        );
    }

    // =========================================
    // DATA SIMPANAN
    // =========================================

    private void updateSavingsData(User user) {

        String jaminan =
                KoperasiDemoRepository.formatRupiah(
                        user.getUangJaminan()
                );

        String simpanan =
                KoperasiDemoRepository.formatRupiah(
                        user.getSimpananWajib()
                );

        String total =
                KoperasiDemoRepository.formatRupiah(
                        user.getUangJaminan()
                                + user.getSimpananWajib()
                );

        // TOTAL DANA

        tvTotalSavings.setText(total);

        // HEADER

        tvHeaderJaminan.setText(jaminan);

        tvHeaderSimpanan.setText(simpanan);

        // RINCIAN

        tvDetailJaminan.setText(jaminan);

        tvDetailSimpanan.setText(simpanan);

        // KATEGORI

        if (user.isMahasiswa()) {

            tvSavingsCategory.setText(
                    "Anggota Mahasiswa"
            );

        } else if (
                "dosen".equalsIgnoreCase(
                        user.getKategori()
                )
        ) {

            tvSavingsCategory.setText(
                    "Anggota Dosen"
            );

        } else {

            tvSavingsCategory.setText(
                    "Anggota Umum / Alumni"
            );
        }
    }

    // =========================================
    // STATUS VERIFIKASI
    // =========================================

    private void updateVerificationStatus(User user) {

        String status =
                user.getStatusVerifikasi();

        if ("TERVERIFIKASI".equals(status)) {

            tvSavingsVerification.setText(
                    "✓ Keanggotaan Terverifikasi"
            );

            tvSavingsVerification.setBackgroundResource(
                    R.drawable.bg_badge_green
            );

            tvSavingsVerification.setTextColor(
                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_success
                    )
            );

        } else if (
                "MENUNGGU_VERIFIKASI".equals(status)
                        || "MENUNGGU_UPGRADE".equals(status)
        ) {

            tvSavingsVerification.setText(
                    "Keanggotaan Sedang Diverifikasi"
            );

            tvSavingsVerification.setBackgroundResource(
                    R.drawable.bg_badge_yellow
            );

            tvSavingsVerification.setTextColor(
                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_pending
                    )
            );

        } else {

            tvSavingsVerification.setText(
                    "DITOLAK".equals(status)
                            ? "Verifikasi Keanggotaan Ditolak"
                            : "Keanggotaan Belum Terverifikasi"
            );

            tvSavingsVerification.setBackgroundResource(
                    R.drawable.bg_badge_red
            );

            tvSavingsVerification.setTextColor(
                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_error
                    )
            );
        }
    }

    // =========================================
    // IURAN BULANAN
    // =========================================

    private void updateMonthlyContribution(User user) {

        boolean isMahasiswa =
                user.isMahasiswa();

        boolean hasArrears =
                user.getTunggakanIuran() > 0;

        boolean verified =
                user.isVerified();

        String tunggakan =
                KoperasiDemoRepository.formatRupiah(
                        user.getTunggakanIuran()
                );

        // TUNGGAKAN AKTUAL

        tvSavingsArrears.setText(
                "Tunggakan: " + tunggakan
        );

        if (isMahasiswa) {

            tvMonthlyTitle.setText(
                    "Iuran wajib bulanan"
            );

            tvMonthlyAmount.setText(
                    "1,5% pokok aktif"
            );

            layoutMonthlyBreakdown.setVisibility(
                    View.VISIBLE
            );

            tvSavingsInfo.setText(

                    "Iuran wajib bulanan peminjam = 1,5% x total pokok pinjaman aktif "
                + "(minimal Rp1.000/bulan). Dibayar lewat menu KoperasiPay."
            );

        } else {

            tvMonthlyTitle.setText(
                    "Iuran wajib bulanan"
            );

            tvMonthlyAmount.setText("Rp0");

            layoutMonthlyBreakdown.setVisibility(
                    View.GONE
            );

            tvSavingsInfo.setText(

                    "Anggota Dosen dan Umum / Alumni "
                            + "dibebaskan dari iuran wajib bulanan. "
                            + "Jaminan awal mengikuti ketentuan koperasi."
            );
        }

        // STATUS TUNGGAKAN

        if (hasArrears) {

            applyMonthlyStatus(

                    "Ada Tunggakan",

                    R.drawable.bg_badge_red,

                    R.color.kk_error
            );

            tvSavingsArrears.setTextColor(
                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_error
                    )
            );

        } else if (!isMahasiswa) {

            applyMonthlyStatus(

                    "Bebas Iuran Wajib",

                    R.drawable.bg_badge_green,

                    R.color.kk_success
            );

            setNormalArrearsColor();

        } else if (!verified) {

            applyMonthlyStatus(

                    "Menunggu Verifikasi Anggota",

                    R.drawable.bg_badge_yellow,

                    R.color.kk_pending
            );

            setNormalArrearsColor();

        } else {

            applyMonthlyStatus(

                    "Tanpa Tunggakan",

                    R.drawable.bg_badge_green,

                    R.color.kk_success
            );

            setNormalArrearsColor();
        }
    }

    // =========================================
    // WARNA STATUS IURAN
    // =========================================

    private void applyMonthlyStatus(
            String label,
            int background,
            int color
    ) {

        tvMonthlyStatus.setText(label);

        tvMonthlyStatus.setBackgroundResource(background);

        tvMonthlyStatus.setTextColor(
                ContextCompat.getColor(
                        requireContext(),
                        color
                )
        );
    }

    private void setNormalArrearsColor() {

        tvSavingsArrears.setTextColor(
                ContextCompat.getColor(
                        requireContext(),
                        R.color.kk_text_secondary
                )
        );
    }

    // =========================================
    // JIKA DATA PENGGUNA KOSONG
    // =========================================

    private void clearSavingsData() {

        tvTotalSavings.setText("—");

        tvHeaderJaminan.setText("—");

        tvHeaderSimpanan.setText("—");

        tvDetailJaminan.setText("—");

        tvDetailSimpanan.setText("—");

        tvSavingsCategory.setText(
                "Data anggota tidak tersedia"
        );

        tvSavingsVerification.setText(
                "Status tidak tersedia"
        );

        tvSavingsVerification.setBackgroundResource(
                R.drawable.bg_kk_info
        );

        tvSavingsVerification.setTextColor(
                ContextCompat.getColor(
                        requireContext(),
                        R.color.kk_text_secondary
                )
        );

        tvMonthlyTitle.setText("Iuran Bulanan");

        tvMonthlyAmount.setText("—");

        tvSavingsArrears.setText("Tunggakan: —");

        applyMonthlyStatus(
                "Data Tidak Tersedia",
                R.drawable.bg_badge_yellow,
                R.color.kk_pending
        );

        layoutMonthlyBreakdown.setVisibility(View.GONE);

        setNormalArrearsColor();

        tvSavingsInfo.setText(
                "Silakan masuk menggunakan akun anggota."
        );
    }
}