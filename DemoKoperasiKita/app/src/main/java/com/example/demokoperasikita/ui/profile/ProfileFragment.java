package com.example.demokoperasikita.ui.profile;

import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.ui.auth.LoginActivity;
import com.example.demokoperasikita.ui.notification.NotificationActivity;

import java.util.Locale;

public class ProfileFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private TextView tvProfileName;
    private TextView tvProfileEmail;
    private TextView tvProfileCategory;
    private TextView tvProfileBadge;

    private TextView tvProfileNik;
    private TextView tvProfileNim;
    private TextView tvProfileProdi;
    private TextView tvProfileAge;

    private TextView tvProfileTier1;
    private TextView tvProfileTier2;

    private AlertDialog activeDialog;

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
                R.layout.fragment_profile,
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

        repository =
                KoperasiDemoRepository.getInstance();

        initializeViews(view);

        setupNavigation(view);

        observeUser();

        observeLoans();
    }

    private void observeLoans() {

        repository.getLoans().observe(
                getViewLifecycleOwner(),
                list -> {
                    int aktif = 0;
                    int lunas = 0;

                    if (list != null) {
                        for (com.example.demokoperasikita.model.Loan loan : list) {
                            if ("LUNAS".equals(loan.getStatus())) {
                                lunas += 1;
                            } else if ("AKTIF".equals(loan.getStatus())
                                    || "MENUNGGU_PERSETUJUAN".equals(loan.getStatus())) {
                                aktif += 1;
                            }
                        }
                    }

                    tvProfileTier1.setText(aktif + " Kali");
                    tvProfileTier2.setText(lunas + " Kali");
                }
        );
    }

    // =========================================
    // INITIALIZE VIEW
    // =========================================

    private void initializeViews(View view) {

        tvProfileName = view.findViewById(
                R.id.tvProfileName
        );

        tvProfileEmail = view.findViewById(
                R.id.tvProfileEmail
        );

        tvProfileCategory = view.findViewById(
                R.id.tvProfileCategory
        );

        tvProfileBadge = view.findViewById(
                R.id.tvProfileBadge
        );

        tvProfileNik = view.findViewById(
                R.id.tvProfileNik
        );

        tvProfileNik.setVisibility(View.GONE);

        tvProfileNim = view.findViewById(
                R.id.tvProfileNim
        );

        tvProfileProdi = view.findViewById(
                R.id.tvProfileProdi
        );

        tvProfileAge = view.findViewById(
                R.id.tvProfileAge
        );

        tvProfileTier1 = view.findViewById(
                R.id.tvProfileTier1
        );

        tvProfileTier2 = view.findViewById(
                R.id.tvProfileTier2
        );
    }

    // =========================================
    // NAVIGASI
    // =========================================

    private void setupNavigation(View view) {

        // Fitur yang belum tersedia sebagai endpoint anggota disembunyikan.
        View btnKyc = view.findViewById(R.id.btnProfileKyc);
        View btnAudit = view.findViewById(R.id.btnProfileAuditLog);
        View btnDemo = view.findViewById(R.id.btnProfileAdminDemo);

        if (btnKyc != null) btnKyc.setVisibility(View.GONE);
        if (btnAudit != null) btnAudit.setVisibility(View.GONE);
        if (btnDemo != null) btnDemo.setVisibility(View.GONE);

        // RIWAYAT TRANSAKSI

        view.findViewById(R.id.btnProfileHistory)
                .setOnClickListener(v -> {

                    Navigation.findNavController(view)
                            .navigate(
                                    R.id.transactionHistoryFragment
                            );
                });

        // PENGATURAN

        view.findViewById(R.id.btnProfileSettings)
                .setOnClickListener(v -> {

                    showSettingsDialog();
                });

        // LOGOUT

        view.findViewById(R.id.btnProfileLogout)
                .setOnClickListener(v -> {

                    showLogoutConfirmation();
                });
    }

    // =========================================
    // OBSERVE DATA ANGGOTA
    // =========================================

    private void observeUser() {

        repository.getCurrentUser().observe(
                getViewLifecycleOwner(),
                user -> {

                    if (user == null) {

                        clearProfile();

                        return;
                    }

                    tvProfileName.setText(
                            safeText(
                                    user.getNama(),
                                    "Nama Anggota"
                            )
                    );

                    tvProfileEmail.setText(
                            safeText(
                                    user.getEmail(),
                                    "-"
                            )
                    );

                    tvProfileCategory.setText(
                            formatCategory(
                                    user.getKategori()
                            )
                    );

                    // NIK DISAMARKAN

                    tvProfileNik.setText(
                            maskNik(
                                    user.getNik()
                            )
                    );

                    // NIM

                    tvProfileNim.setText(
                            safeText(
                                    user.getNim(),
                                    "-"
                            )
                    );

                    // PROGRAM STUDI

                    tvProfileProdi.setText(
                            safeText(
                                    user.getProdi(),
                                    "-"
                            )
                    );

                    // UMUR AKUN

                    if (user.isVerified()) {

                        tvProfileAge.setText(

                                Math.max(
                                        0,
                                        user.getAccountAgeDays()
                                ) + " Hari"
                        );

                    } else {

                        tvProfileAge.setText(
                                "Belum terverifikasi"
                        );
                    }

                    // STATUS VERIFIKASI

                    updateVerificationBadge(
                            user.isVerified(),
                            user.getStatusVerifikasi()
                    );
                }
        );
    }

    // =========================================
    // STATUS VERIFIKASI
    // =========================================

    private void updateVerificationBadge(
            boolean verified,
            String status
    ) {

        if (verified) {

            tvProfileBadge.setText(
                    "Anggota Terverifikasi"
            );

            applyBadge(
                    R.drawable.bg_badge_green,
                    R.color.kk_success
            );

        } else if ("MENUNGGU_VERIFIKASI".equals(status)) {

            tvProfileBadge.setText(
                    "Menunggu Verifikasi"
            );

            applyBadge(
                    R.drawable.bg_badge_yellow,
                    R.color.kk_pending
            );

        } else if ("MENUNGGU_UPGRADE".equals(status)) {

            tvProfileBadge.setText(
                    "Menunggu Upgrade"
            );

            applyBadge(
                    R.drawable.bg_badge_yellow,
                    R.color.kk_pending
            );

        } else if ("DITOLAK".equals(status)) {

            tvProfileBadge.setText(
                    "Verifikasi Ditolak"
            );

            applyBadge(
                    R.drawable.bg_badge_red,
                    R.color.kk_error
            );

        } else {

            tvProfileBadge.setText(
                    "Belum Terverifikasi"
            );

            applyBadge(
                    R.drawable.bg_badge_yellow,
                    R.color.kk_pending
            );
        }
    }

    private void applyBadge(
            int background,
            int textColor
    ) {

        tvProfileBadge.setBackgroundResource(
                background
        );

        tvProfileBadge.setTextColor(
                ContextCompat.getColor(
                        requireContext(),
                        textColor
                )
        );
    }

    // =========================================
    // CUSTOM DIALOG PENGATURAN
    // =========================================

    private void showSettingsDialog() {

        if (!isAdded() || activeDialog != null) {

            return;
        }

        View dialogView =
                LayoutInflater.from(requireContext())
                        .inflate(
                                R.layout.dialog_settings,
                                null
                        );

        AlertDialog dialog =
                new AlertDialog.Builder(requireContext())
                        .setView(dialogView)
                        .create();

        // TOMBOL SILANG

        dialogView.findViewById(R.id.btnCloseSettings)
                .setOnClickListener(v -> {

                    dismissActiveDialog();
                });

        // TOMBOL TUTUP

        dialogView.findViewById(R.id.btnSettingsDone)
                .setOnClickListener(v -> {

                    dismissActiveDialog();
                });

        // NOTIFIKASI

        dialogView.findViewById(R.id.btnSettingsNotification)
                .setOnClickListener(v -> {

                    dismissActiveDialog();

                    Intent intent =
                            new Intent(
                                    requireContext(),
                                    NotificationActivity.class
                            );

                    startActivity(intent);
                });

        // PRIVASI DAN DATA

        dialogView.findViewById(R.id.btnSettingsPrivacy)
                .setOnClickListener(v -> {

                    dismissActiveDialog();

                    showPrivacyInformation();
                });

        // TENTANG KOPERASIKITA

        dialogView.findViewById(R.id.btnSettingsAbout)
                .setOnClickListener(v -> {

                    dismissActiveDialog();

                    showAboutApplication();
                });

        showCustomDialog(dialog);
    }

    // =========================================
    // PRIVASI DAN DATA
    // =========================================

    private void showPrivacyInformation() {

        showInformationDialog(

                "Privasi dan Data",

                "Informasi keamanan data anggota",

                "PERLINDUNGAN IDENTITAS"

                        + "\n\nNIK disamarkan pada halaman profil "
                        + "untuk mengurangi paparan data identitas."

                        + "\n\nPENGGUNAAN DATA"

                        + "\n\nKoperasiKita saat ini berjalan "
                        + "dalam mode simulasi."

                        + "\n\nGunakan akun, identitas, dokumen, "
                        + "dan saldo dummy selama pengujian aplikasi."

                        + "\n\nKEAMANAN APLIKASI"

                        + "\n\nPengelolaan keamanan data produksi "
                        + "belum diimplementasikan pada halaman ini.",

                "Informasi Privasi KoperasiKita"
        );
    }

    // =========================================
    // TENTANG APLIKASI
    // =========================================

    private void showAboutApplication() {

        showInformationDialog(

                "KoperasiKita",

                "Ekosistem Koperasi Kampus",

                "TENTANG KAMI"

                        + "\n\nKoperasiKita merupakan aplikasi "
                        + "anggota koperasi untuk mendukung "
                        + "ekosistem ekonomi di lingkungan kampus."

                        + "\n\nFITUR APLIKASI"

                        + "\n\n• Simpanan Anggota"

                        + "\n• Dompet Digital KoperasiPay"

                        + "\n• Pinjaman Dana Darurat"

                        + "\n• Marketplace Kampus"

                        + "\n• Transaksi Berbasis Escrow"

                        + "\n• Verifikasi Keanggotaan KYC"

                        + "\n\nSTATUS APLIKASI"

                        + "\n\nAplikasi saat ini berjalan "
                        + "dalam mode simulasi.",

                "© 2026 KoperasiKita"
        );
    }

    // =========================================
    // CUSTOM DIALOG INFORMASI
    // =========================================

    private void showInformationDialog(
            String title,
            String subtitle,
            String message,
            String footer
    ) {

        if (!isAdded() || activeDialog != null) {

            return;
        }

        View dialogView =
                LayoutInflater.from(requireContext())
                        .inflate(
                                R.layout.dialog_settings_information,
                                null
                        );

        AlertDialog dialog =
                new AlertDialog.Builder(requireContext())
                        .setView(dialogView)
                        .create();

        TextView tvTitle =
                dialogView.findViewById(
                        R.id.tvSettingsInfoTitle
                );

        TextView tvSubtitle =
                dialogView.findViewById(
                        R.id.tvSettingsInfoSubtitle
                );

        TextView tvMessage =
                dialogView.findViewById(
                        R.id.tvSettingsInfoMessage
                );

        TextView tvFooter =
                dialogView.findViewById(
                        R.id.tvSettingsInfoFooter
                );

        tvTitle.setText(title);

        tvSubtitle.setText(subtitle);

        tvMessage.setText(message);

        tvFooter.setText(footer);

        // KEMBALI KE PENGATURAN

        dialogView.findViewById(R.id.btnInfoBack)
                .setOnClickListener(v -> {

                    dismissActiveDialog();

                    showSettingsDialog();
                });

        // TUTUP INFORMASI

        dialogView.findViewById(R.id.btnInfoClose)
                .setOnClickListener(v -> {

                    dismissActiveDialog();
                });

        // TOMBOL MENGERTI

        dialogView.findViewById(R.id.btnInfoDone)
                .setOnClickListener(v -> {

                    dismissActiveDialog();

                    showSettingsDialog();
                });

        // UKURAN SCROLL RESPONSIF

        ScrollView scrollInfo =
                dialogView.findViewById(
                        R.id.scrollSettingsInfo
                );

        int screenHeight =
                getResources()
                        .getDisplayMetrics()
                        .heightPixels;

        float density =
                getResources()
                        .getDisplayMetrics()
                        .density;

        int maxHeight =
                (int) (240 * density);

        int responsiveHeight =
                (int) (screenHeight * 0.32f);

        ViewGroup.LayoutParams params =
                scrollInfo.getLayoutParams();

        params.height = Math.min(
                maxHeight,
                responsiveHeight
        );

        scrollInfo.setLayoutParams(params);

        showCustomDialog(dialog);

        scrollInfo.scrollTo(0, 0);
    }

    // =========================================
    // PENGATURAN CUSTOM DIALOG
    // =========================================

    private void showCustomDialog(
            AlertDialog dialog
    ) {

        activeDialog = dialog;

        dialog.setOnDismissListener(d -> {

            if (activeDialog == dialog) {

                activeDialog = null;
            }
        });

        dialog.show();

        Window window = dialog.getWindow();

        if (window != null) {

            window.setBackgroundDrawable(

                    new ColorDrawable(
                            Color.TRANSPARENT
                    )
            );

            int screenWidth =
                    getResources()
                            .getDisplayMetrics()
                            .widthPixels;

            float density =
                    getResources()
                            .getDisplayMetrics()
                            .density;

            int maxWidth =
                    (int) (420 * density);

            int dialogWidth = Math.min(

                    (int) (screenWidth * 0.92),

                    maxWidth
            );

            window.setLayout(

                    dialogWidth,

                    WindowManager.LayoutParams.WRAP_CONTENT
            );

            window.addFlags(
                    WindowManager.LayoutParams.FLAG_DIM_BEHIND
            );

            window.setDimAmount(0.60f);
        }
    }

    private void dismissActiveDialog() {

        AlertDialog dialog = activeDialog;

        activeDialog = null;

        if (dialog != null) {

            dialog.dismiss();
        }
    }

    // =========================================
    // KONFIRMASI LOGOUT
    // =========================================

    private void showLogoutConfirmation() {

        if (activeDialog != null) return;

        activeDialog =
                new AlertDialog.Builder(requireContext())

                        .setTitle(
                                "Keluar dari Akun?"
                        )

                        .setMessage(

                                "Kamu akan kembali ke "
                                        + "halaman masuk KoperasiKita."

                                        + "\n\nKamu dapat masuk kembali "
                                        + "atau menggunakan akun demo lainnya."
                        )

                        .setNegativeButton(
                                "Batal",
                                null
                        )

                        .setPositiveButton(
                                "Keluar",
                                (dialog, which) -> logout()
                        )

                        .create();

        activeDialog.setOnDismissListener(dialog -> {

            if (activeDialog == dialog) {

                activeDialog = null;
            }
        });

        activeDialog.show();

        activeDialog.getButton(
                AlertDialog.BUTTON_POSITIVE
        ).setTextColor(

                ContextCompat.getColor(
                        requireContext(),
                        R.color.kk_error
                )
        );
    }

    private void logout() {

        repository.logout();

        Intent intent =
                new Intent(
                        requireContext(),
                        LoginActivity.class
                );

        intent.addFlags(

                Intent.FLAG_ACTIVITY_NEW_TASK

                        | Intent.FLAG_ACTIVITY_CLEAR_TASK
        );

        startActivity(intent);

        requireActivity().finish();
    }

    // =========================================
    // HELPER NIK
    // =========================================

    private String maskNik(String nik) {

        if (nik == null
                || nik.trim().isEmpty()) {

            return "Belum diisi";
        }

        nik = nik.trim();

        if (nik.length() <= 4) {

            return "••••";
        }

        StringBuilder masked =
                new StringBuilder();

        for (int i = 0; i < nik.length() - 4; i++) {

            masked.append("•");
        }

        masked.append(

                nik.substring(
                        nik.length() - 4
                )
        );

        return masked.toString();
    }

    // =========================================
    // HELPER KATEGORI
    // =========================================

    private String formatCategory(
            String category
    ) {

        if (category == null
                || category.trim().isEmpty()) {

            return "Anggota";
        }

        switch (category.trim()
                .toLowerCase(Locale.ROOT)) {

            case "mahasiswa":

                return "Mahasiswa";

            case "dosen":

                return "Dosen";

            case "umum":

                return "Umum";

            default:

                return category;
        }
    }

    private String safeText(
            String value,
            String fallback
    ) {

        return value == null
                || value.trim().isEmpty()

                ? fallback
                : value;
    }

    // =========================================
    // CLEAR PROFILE
    // =========================================

    private void clearProfile() {

        tvProfileName.setText(
                "Data Anggota Tidak Tersedia"
        );

        tvProfileEmail.setText("-");

        tvProfileCategory.setText("-");

        tvProfileNik.setText("-");

        tvProfileNim.setText("-");

        tvProfileProdi.setText("-");

        tvProfileAge.setText("-");

        tvProfileTier1.setText("0 Kali");

        tvProfileTier2.setText("0 Kali");

        tvProfileBadge.setText(
                "Tidak Ada Data"
        );

        applyBadge(
                R.drawable.bg_badge_yellow,
                R.color.kk_pending
        );
    }

    @Override
    public void onDestroyView() {

        dismissActiveDialog();

        super.onDestroyView();
    }
}