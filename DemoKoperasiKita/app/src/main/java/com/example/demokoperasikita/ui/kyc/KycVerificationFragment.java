package com.example.demokoperasikita.ui.kyc;

import android.net.Uri;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.card.MaterialCardView;
import com.google.android.material.textfield.TextInputLayout;

public class KycVerificationFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private MaterialCardView cardKycStatus;

    private TextView tvKycStatusTitle;
    private TextView tvKycStatusDetail;
    private TextView tvKycCategoryInfo;

    private RadioGroup rgKycCategory;

    private RadioButton rbKycMahasiswa;
    private RadioButton rbKycDosen;
    private RadioButton rbKycUmum;

    private EditText etNik;
    private EditText etNim;

    private TextInputLayout tilNim;

    private MaterialButton btnPickKtp;
    private MaterialButton btnPickKtm;
    private MaterialButton btnPickJaminan;
    private MaterialButton btnSubmitKyc;

    private Uri ktpUri;
    private Uri ktmUri;
    private Uri jaminanUri;

    private boolean upgradeMode = false;

    // =========================================
    // FILE PICKER KTP
    // =========================================

    private final ActivityResultLauncher<String> pickKtpLauncher =
            registerForActivityResult(

                    new ActivityResultContracts.GetContent(),

                    uri -> {

                        if (uri != null) {

                            ktpUri = uri;

                            if (getView() != null) {

                                updateDocumentButton(
                                        btnPickKtp,
                                        "Foto KTP Dipilih"
                                );
                            }
                        }
                    }
            );

    // =========================================
    // FILE PICKER KTM
    // =========================================

    private final ActivityResultLauncher<String> pickKtmLauncher =
            registerForActivityResult(

                    new ActivityResultContracts.GetContent(),

                    uri -> {

                        if (uri != null) {

                            ktmUri = uri;

                            if (getView() != null) {

                                updateDocumentButton(
                                        btnPickKtm,
                                        "Foto KTM Dipilih"
                                );
                            }
                        }
                    }
            );

    // =========================================
    // FILE PICKER BUKTI JAMINAN
    // =========================================

    private final ActivityResultLauncher<String> pickJaminanLauncher =
            registerForActivityResult(

                    new ActivityResultContracts.GetContent(),

                    uri -> {

                        if (uri != null) {

                            jaminanUri = uri;

                            if (getView() != null) {

                                updateDocumentButton(
                                        btnPickJaminan,
                                        "Bukti Jaminan Dipilih"
                                );
                            }
                        }
                    }
            );

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {

        return inflater.inflate(
                R.layout.fragment_kyc_verification,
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

        setupListeners();

        updateCategoryInfo(
                rgKycCategory.getCheckedRadioButtonId()
        );

        restoreDocumentButtons();

        observeCurrentUser();
    }

    // =========================================
    // INISIALISASI KOMPONEN
    // =========================================

    private void initializeViews(View view) {

        cardKycStatus =
                view.findViewById(R.id.cardKycStatus);

        tvKycStatusTitle =
                view.findViewById(R.id.tvKycStatusTitle);

        tvKycStatusDetail =
                view.findViewById(R.id.tvKycStatusDetail);

        tvKycCategoryInfo =
                view.findViewById(R.id.tvKycCategoryInfo);

        rgKycCategory =
                view.findViewById(R.id.rgKycCategory);

        rbKycMahasiswa =
                view.findViewById(R.id.rbKycMahasiswa);

        rbKycDosen =
                view.findViewById(R.id.rbKycDosen);

        rbKycUmum =
                view.findViewById(R.id.rbKycUmum);

        etNik =
                view.findViewById(R.id.etNik);

        etNim =
                view.findViewById(R.id.etNim);

        tilNim =
                view.findViewById(R.id.tilNim);

        btnPickKtp =
                view.findViewById(R.id.btnPickKtp);

        btnPickKtm =
                view.findViewById(R.id.btnPickKtm);

        btnPickJaminan =
                view.findViewById(R.id.btnPickJaminan);

        btnSubmitKyc =
                view.findViewById(R.id.btnSubmitKyc);
    }

    // =========================================
    // TOMBOL DAN PILIHAN KATEGORI
    // =========================================

    private void setupListeners() {

        btnPickKtp.setOnClickListener(v ->

                pickKtpLauncher.launch("image/*")
        );

        btnPickKtm.setOnClickListener(v ->

                pickKtmLauncher.launch("image/*")
        );

        btnPickJaminan.setOnClickListener(v ->

                pickJaminanLauncher.launch("image/*")
        );

        rgKycCategory.setOnCheckedChangeListener(
                (group, checkedId) ->

                        updateCategoryInfo(checkedId)
        );

        btnSubmitKyc.setOnClickListener(
                v -> handleSubmitKyc()
        );
    }

    // =========================================
    // INFORMASI KATEGORI
    // =========================================

    private void updateCategoryInfo(int checkedId) {

        boolean isMahasiswa =
                checkedId == R.id.rbKycMahasiswa;

        tilNim.setVisibility(
                isMahasiswa && !upgradeMode
                        ? View.VISIBLE
                        : View.GONE
        );

        btnPickKtm.setVisibility(
                isMahasiswa
                        ? View.VISIBLE
                        : View.GONE
        );

        if (checkedId == R.id.rbKycMahasiswa) {

            tvKycCategoryInfo.setText(

                    "Persyaratan Mahasiswa\n"
                            + "• NIK dan Foto KTP\n"
                            + "• NIM dan Foto KTM\n"
                            + "• Jaminan awal Rp25.000\n"
                            + "• Iuran wajib Rp11.000/bulan"
            );

        } else if (checkedId == R.id.rbKycDosen) {

            tvKycCategoryInfo.setText(

                    "Persyaratan Dosen\n"
                            + "• NIK dan Foto KTP\n"
                            + "• Jaminan awal Rp25.000\n"
                            + "• Bebas iuran wajib bulanan"
            );

        } else {

            tvKycCategoryInfo.setText(

                    "Persyaratan Umum / Alumni\n"
                            + "• NIK dan Foto KTP\n"
                            + "• Jaminan awal Rp25.000\n"
                            + "• Bebas iuran wajib bulanan"
            );
        }

        if (upgradeMode) {

            tvKycCategoryInfo.setText(

                    "Upgrade ke Mahasiswa\n"
                            + "Pilih foto KTM untuk mengajukan "
                            + "perubahan kategori keanggotaan."
            );
        }
    }

    // =========================================
    // TAMPILAN DOKUMEN TERPILIH
    // =========================================

    private void updateDocumentButton(
            MaterialButton button,
            String label
    ) {

        button.setText("✓ " + label);

        button.setStrokeColorResource(
                R.color.kk_success
        );

        button.setBackgroundTintList(
                ContextCompat.getColorStateList(
                        requireContext(),
                        R.color.kk_success_bg
                )
        );

        button.setTextColor(
                ContextCompat.getColor(
                        requireContext(),
                        R.color.kk_success
                )
        );

        button.setIconTintResource(
                R.color.kk_success
        );
    }

    private void restoreDocumentButtons() {

        if (ktpUri != null) {

            updateDocumentButton(
                    btnPickKtp,
                    "Foto KTP Dipilih"
            );
        }

        if (ktmUri != null) {

            updateDocumentButton(
                    btnPickKtm,
                    "Foto KTM Dipilih"
            );
        }

        if (jaminanUri != null) {

            updateDocumentButton(
                    btnPickJaminan,
                    "Bukti Jaminan Dipilih"
            );
        }
    }

    // =========================================
    // DATA PENGGUNA
    // =========================================

    private void observeCurrentUser() {

        repository.getCurrentUser().observe(

                getViewLifecycleOwner(),

                user -> {

                    if (user == null) {

                        setFormEnabled(false);

                        return;
                    }

                    String status =
                            user.getStatusVerifikasi();

                    boolean verified =
                            "TERVERIFIKASI".equals(status);

                    boolean pending =
                            "MENUNGGU_VERIFIKASI".equals(status)
                                    || "MENUNGGU_UPGRADE".equals(status);

                    upgradeMode =
                            verified && !user.isMahasiswa();

                    // KATEGORI AKUN

                    if (upgradeMode || user.isMahasiswa()) {

                        rgKycCategory.check(
                                R.id.rbKycMahasiswa
                        );

                    } else if (
                            "dosen".equalsIgnoreCase(
                                    user.getKategori()
                            )
                    ) {

                        rgKycCategory.check(
                                R.id.rbKycDosen
                        );

                    } else {

                        rgKycCategory.check(
                                R.id.rbKycUmum
                        );
                    }

                    // DATA IDENTITAS

                    if (user.getNik() != null) {

                        etNik.setText(user.getNik());
                    }

                    if (user.getNim() != null) {

                        etNim.setText(user.getNim());
                    }

                    // STATUS KYC

                    updateKycStatus(user);

                    updateCategoryInfo(
                            rgKycCategory.getCheckedRadioButtonId()
                    );

                    // AKUN DALAM PEMERIKSAAN

                    if (pending) {

                        setFormEnabled(false);

                        btnSubmitKyc.setText(
                                "Menunggu Pemeriksaan"
                        );

                    } else if (upgradeMode) {

                        setupUpgradeMode();

                    } else if (verified) {

                        setFormEnabled(false);

                        btnSubmitKyc.setText(
                                "Akun Sudah Terverifikasi"
                        );

                    } else {

                        setFormEnabled(true);

                        btnPickKtp.setVisibility(View.VISIBLE);

                        btnPickJaminan.setVisibility(View.VISIBLE);

                        btnSubmitKyc.setText(
                                "Ajukan Verifikasi"
                        );
                    }
                }
        );
    }

    // =========================================
    // STATUS VERIFIKASI
    // =========================================

    private void updateKycStatus(User user) {

        String status =
                user.getStatusVerifikasi();

        if ("TERVERIFIKASI".equals(status)) {

            applyStatusStyle(

                    "TERVERIFIKASI",

                    user.isMahasiswa()
                            ? "Akun Anda telah terverifikasi penuh."
                            : "Akun Anda telah terverifikasi. "
                            + "Anda dapat mengajukan upgrade ke mahasiswa.",

                    R.color.kk_success,

                    R.color.kk_success_bg
            );

        } else if (
                "MENUNGGU_VERIFIKASI".equals(status)
        ) {

            applyStatusStyle(

                    "MENUNGGU VERIFIKASI",

                    "Pengajuan sedang ditinjau oleh Admin. "
                            + "Gunakan Control Demo untuk pengujian.",

                    R.color.kk_pending,

                    R.color.kk_pending_bg
            );

        } else if (
                "MENUNGGU_UPGRADE".equals(status)
        ) {

            applyStatusStyle(

                    "MENUNGGU UPGRADE",

                    "Pengajuan perubahan kategori sedang diperiksa.",

                    R.color.kk_pending,

                    R.color.kk_pending_bg
            );

        } else if ("DITOLAK".equals(status)) {

            String alasan =
                    user.getAlasanPenolakan() != null
                            ? user.getAlasanPenolakan()
                            : "-";

            applyStatusStyle(

                    "VERIFIKASI DITOLAK",

                    "Alasan: " + alasan
                            + "\nSilakan perbaiki pengajuan Anda.",

                    R.color.kk_error,

                    R.color.kk_error_bg
            );

        } else {

            applyStatusStyle(

                    "BELUM TERVERIFIKASI",

                    "Lengkapi data identitas dan dokumen verifikasi.",

                    R.color.kk_pending,

                    R.color.kk_pending_bg
            );
        }
    }

    private void applyStatusStyle(
            String title,
            String description,
            int textColor,
            int backgroundColor
    ) {

        tvKycStatusTitle.setText(title);

        tvKycStatusDetail.setText(description);

        tvKycStatusTitle.setTextColor(

                ContextCompat.getColor(
                        requireContext(),
                        textColor
                )
        );

        cardKycStatus.setCardBackgroundColor(

                ContextCompat.getColor(
                        requireContext(),
                        backgroundColor
                )
        );
    }

    // =========================================
    // AKTIF / NONAKTIF FORM
    // =========================================

    private void setFormEnabled(boolean enabled) {

        rbKycMahasiswa.setEnabled(enabled);

        rbKycDosen.setEnabled(enabled);

        rbKycUmum.setEnabled(enabled);

        etNik.setEnabled(enabled);

        etNim.setEnabled(enabled);

        btnPickKtp.setEnabled(enabled);

        btnPickKtm.setEnabled(enabled);

        btnPickJaminan.setEnabled(enabled);

        btnSubmitKyc.setEnabled(enabled);

        btnSubmitKyc.setAlpha(
                enabled ? 1f : 0.55f
        );
    }

    // =========================================
    // MODE UPGRADE KATEGORI
    // =========================================

    private void setupUpgradeMode() {

        setFormEnabled(false);

        rgKycCategory.check(
                R.id.rbKycMahasiswa
        );

        tilNim.setVisibility(View.GONE);

        btnPickKtp.setVisibility(View.GONE);

        btnPickJaminan.setVisibility(View.GONE);

        btnPickKtm.setVisibility(View.VISIBLE);

        btnPickKtm.setEnabled(true);

        btnSubmitKyc.setEnabled(true);

        btnSubmitKyc.setAlpha(1f);

        btnSubmitKyc.setText(
                "Ajukan Upgrade ke Mahasiswa"
        );
    }

    // =========================================
    // SUBMIT VERIFIKASI KYC
    // =========================================

    private void handleSubmitKyc() {

        User user =
                repository.getCurrentUser().getValue();

        if (user == null) return;

        String status =
                user.getStatusVerifikasi();

        if ("MENUNGGU_VERIFIKASI".equals(status)
                || "MENUNGGU_UPGRADE".equals(status)) {

            Toast.makeText(
                    requireContext(),
                    "Pengajuan masih dalam pemeriksaan.",
                    Toast.LENGTH_SHORT
            ).show();

            return;
        }

        // UPGRADE KATEGORI MAHASISWA

        if (user.isVerified()
                && !user.isMahasiswa()) {

            if (ktmUri == null) {

                Toast.makeText(
                        requireContext(),
                        "Pilih foto KTM untuk pengajuan upgrade.",
                        Toast.LENGTH_SHORT
                ).show();

                return;
            }

            Toast.makeText(
                requireContext(),
                "Pengajuan upgrade kategori belum tersedia di aplikasi. "
                        + "Hubungi pengurus (Humas) melalui panel web KoperasiKita.",
                Toast.LENGTH_LONG
        ).show();
        return;
        }

        if (user.isVerified()) {

            return;
        }

        // AMBIL INPUT IDENTITAS

        String nik =
                etNik.getText().toString().trim();

        String nim =
                etNim.getText().toString().trim();

        // VALIDASI NIK

        if (!nik.matches("[0-9]{16}")) {

            etNik.setError(
                    "NIK harus terdiri dari 16 digit angka"
            );

            etNik.requestFocus();

            return;
        }

        // KATEGORI YANG DIPILIH

        int checkedCategory =
                rgKycCategory.getCheckedRadioButtonId();

        String selectedCategory = "mahasiswa";

        if (checkedCategory == R.id.rbKycDosen) {

            selectedCategory = "dosen";

        } else if (checkedCategory == R.id.rbKycUmum) {

            selectedCategory = "umum";
        }

        // VALIDASI NIM MAHASISWA

        if ("mahasiswa".equals(selectedCategory)
                && nim.isEmpty()) {

            etNim.setError(
                    "NIM Mahasiswa wajib diisi"
            );

            etNim.requestFocus();

            return;
        }

        // API KoperasiKita belum menyediakan endpoint pengajuan KYC dari aplikasi.
        // Verifikasi anggota dilakukan pengurus (Humas) lewat panel admin web.
        Toast.makeText(
                requireContext(),
                "Pengajuan KYC belum tersedia di aplikasi. "
                        + "Verifikasi akun dilakukan pengurus (Humas) melalui panel web KoperasiKita.",
                Toast.LENGTH_LONG
        ).show();
    }
}
