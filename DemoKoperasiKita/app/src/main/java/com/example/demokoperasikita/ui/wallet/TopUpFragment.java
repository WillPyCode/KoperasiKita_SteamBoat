package com.example.demokoperasikita.ui.wallet;

import android.net.Uri;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.RadioGroup;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputLayout;

public class TopUpFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private EditText etTopUpAmount;

    private TextInputLayout tilTopUpAmount;

    private RadioGroup rgTopUpAmount;

    private MaterialButton btnPickTopUpProof;
    private MaterialButton btnSubmitTopUp;

    private TextView tvTopUpTotal;
    private TextView tvTopUpProofStatus;

    private ImageView ivTopUpProof;

    private Uri topUpProofUri;

    private boolean updatingAmount = false;

    private boolean submitting = false;

    private static final double MIN_TOP_UP = 10000;

    // =========================================
    // FILE PICKER BUKTI TRANSFER
    // =========================================

    private final ActivityResultLauncher<String> pickProofLauncher =
            registerForActivityResult(

                    new ActivityResultContracts.GetContent(),

                    uri -> {

                        if (uri != null) {

                            topUpProofUri = uri;

                            if (getView() != null) {

                                showSelectedProof();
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
                R.layout.fragment_top_up,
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

        submitting = false;

        initializeViews(view);

        setupQuickAmount();

        setupAmountWatcher();

        setupListeners();

        updateAmountSummary();

        if (topUpProofUri != null) {

            showSelectedProof();
        }
    }

    // =========================================
    // INISIALISASI KOMPONEN
    // =========================================

    private void initializeViews(View view) {

        etTopUpAmount =
                view.findViewById(
                        R.id.etTopUpAmount
                );

        tilTopUpAmount =
                view.findViewById(
                        R.id.tilTopUpAmount
                );

        rgTopUpAmount =
                view.findViewById(
                        R.id.rgTopUpAmount
                );

        btnPickTopUpProof =
                view.findViewById(
                        R.id.btnPickTopUpProof
                );

        btnSubmitTopUp =
                view.findViewById(
                        R.id.btnSubmitTopUp
                );

        tvTopUpTotal =
                view.findViewById(
                        R.id.tvTopUpTotal
                );

        tvTopUpProofStatus =
                view.findViewById(
                        R.id.tvTopUpProofStatus
                );

        ivTopUpProof =
                view.findViewById(
                        R.id.ivTopUpProof
                );
    }

    // =========================================
    // PILIHAN NOMINAL CEPAT
    // =========================================

    private void setupQuickAmount() {

        rgTopUpAmount.setOnCheckedChangeListener(

                (group, checkedId) -> {

                    if (updatingAmount) return;

                    if (checkedId == R.id.rbTopUp25) {

                        setQuickAmount("25000");

                    } else if (
                            checkedId == R.id.rbTopUp50
                    ) {

                        setQuickAmount("50000");

                    } else if (
                            checkedId == R.id.rbTopUp100
                    ) {

                        setQuickAmount("100000");

                    } else if (
                            checkedId == R.id.rbTopUp200
                    ) {

                        setQuickAmount("200000");
                    }
                }
        );
    }

    private void setQuickAmount(String amount) {

        updatingAmount = true;

        etTopUpAmount.setText(amount);

        etTopUpAmount.setSelection(
                etTopUpAmount.getText().length()
        );

        updatingAmount = false;

        tilTopUpAmount.setError(null);

        updateAmountSummary();
    }

    // =========================================
    // INPUT NOMINAL MANUAL
    // =========================================

    private void setupAmountWatcher() {

        etTopUpAmount.addTextChangedListener(

                new TextWatcher() {

                    @Override
                    public void beforeTextChanged(
                            CharSequence s,
                            int start,
                            int count,
                            int after
                    ) {
                    }

                    @Override
                    public void onTextChanged(
                            CharSequence s,
                            int start,
                            int before,
                            int count
                    ) {

                        tilTopUpAmount.setError(null);

                        updateAmountSummary();

                        if (!updatingAmount) {

                            syncQuickAmountSelection();
                        }
                    }

                    @Override
                    public void afterTextChanged(
                            Editable s
                    ) {
                    }
                }
        );
    }

    // =========================================
    // SINKRONISASI PILIHAN NOMINAL
    // =========================================

    private void syncQuickAmountSelection() {

        double amount = getEnteredAmount();

        updatingAmount = true;

        if (amount == 25000) {

            rgTopUpAmount.check(
                    R.id.rbTopUp25
            );

        } else if (amount == 50000) {

            rgTopUpAmount.check(
                    R.id.rbTopUp50
            );

        } else if (amount == 100000) {

            rgTopUpAmount.check(
                    R.id.rbTopUp100
            );

        } else if (amount == 200000) {

            rgTopUpAmount.check(
                    R.id.rbTopUp200
            );

        } else {

            rgTopUpAmount.clearCheck();
        }

        updatingAmount = false;
    }

    // =========================================
    // AMBIL NOMINAL INPUT
    // =========================================

    private double getEnteredAmount() {

        String amountString =
                etTopUpAmount.getText()
                        .toString()
                        .trim();

        if (amountString.isEmpty()) {

            return 0;
        }

        try {

            double amount =
                    Double.parseDouble(
                            amountString
                    );

            if (Double.isNaN(amount)
                    || Double.isInfinite(amount)
                    || amount < 0) {

                return 0;
            }

            return amount;

        } catch (NumberFormatException e) {

            return 0;
        }
    }

    // =========================================
    // UPDATE RINGKASAN NOMINAL
    // =========================================

    private void updateAmountSummary() {

        double amount =
                getEnteredAmount();

        tvTopUpTotal.setText(

                KoperasiDemoRepository.formatRupiah(
                        amount
                )
        );
    }

    // =========================================
    // LISTENER TOMBOL
    // =========================================

    private void setupListeners() {

        btnPickTopUpProof.setOnClickListener(

                v -> pickProofLauncher.launch(
                        "image/*"
                )
        );

        btnSubmitTopUp.setOnClickListener(

                v -> handleSubmitTopUp()
        );
    }

    // =========================================
    // PREVIEW BUKTI TRANSFER
    // =========================================

    private void showSelectedProof() {

        if (topUpProofUri == null) return;

        try {

            ivTopUpProof.setImageURI(
                    topUpProofUri
            );

            if (ivTopUpProof.getDrawable() != null) {

                ivTopUpProof.setVisibility(
                        View.VISIBLE
                );

            } else {

                ivTopUpProof.setVisibility(
                        View.GONE
                );
            }

        } catch (RuntimeException e) {

            ivTopUpProof.setVisibility(
                    View.GONE
            );
        }

        btnPickTopUpProof.setText(
                "Ganti Bukti Transfer"
        );

        btnPickTopUpProof.setStrokeWidth(2);

        btnPickTopUpProof.setStrokeColorResource(
                R.color.kk_success
        );

        btnPickTopUpProof.setTextColor(

                ContextCompat.getColor(
                        requireContext(),
                        R.color.kk_success
                )
        );

        btnPickTopUpProof.setIconTintResource(
                R.color.kk_success
        );

        btnPickTopUpProof.setBackgroundTintList(

                ContextCompat.getColorStateList(
                        requireContext(),
                        R.color.kk_success_bg
                )
        );

        tvTopUpProofStatus.setText(
                "✓ Bukti transfer dipilih"
        );

        tvTopUpProofStatus.setTextColor(

                ContextCompat.getColor(
                        requireContext(),
                        R.color.kk_success
                )
        );
    }

    // =========================================
    // VALIDASI DAN KONFIRMASI TOP UP
    // =========================================

    private void handleSubmitTopUp() {

        if (submitting) return;

        User user =
                repository.getCurrentUser().getValue();

        // VALIDASI KYC

        if (user == null || !user.isVerified()) {

            showKycRequiredDialog();

            return;
        }

        // VALIDASI INPUT KOSONG

        String amountString =
                etTopUpAmount.getText()
                        .toString()
                        .trim();

        if (amountString.isEmpty()) {

            tilTopUpAmount.setError(
                    "Nominal wajib diisi"
            );

            etTopUpAmount.requestFocus();

            return;
        }

        // VALIDASI NOMINAL

        double amount =
                getEnteredAmount();

        if (amount < MIN_TOP_UP) {

            tilTopUpAmount.setError(
                    "Minimal Top Up Rp10.000"
            );

            etTopUpAmount.requestFocus();

            return;
        }

        tilTopUpAmount.setError(null);

        // KONFIRMASI

        showConfirmationDialog(amount);
    }

    // =========================================
    // DIALOG KONFIRMASI TOP UP
    // =========================================

    private void showConfirmationDialog(
            double amount
    ) {

        String formattedAmount =
                KoperasiDemoRepository.formatRupiah(
                        amount
                );

        new AlertDialog.Builder(requireContext())

                .setTitle("Konfirmasi Top Up")

                .setMessage(

                        "Nominal top up: "
                                + formattedAmount

                                + "\n\nKode verifikasi (OTP) 6 digit "
                                + "akan dibuat untuk menyelesaikan top up."
                )

                .setNegativeButton(
                        "Batal",
                        null
                )

                .setPositiveButton(

                        "Lanjutkan",

                        (dialog, which) ->

                                submitTopUp(amount)
                )

                .show();
    }

    // =========================================
    // SUBMIT TOP UP KE REPOSITORY DEMO
    // =========================================

    private void submitTopUp(double amount) {

        if (submitting) return;

        User user =
                repository.getCurrentUser().getValue();

        if (user == null || !user.isVerified()) {

            showKycRequiredDialog();

            return;
        }

        submitting = true;

        btnSubmitTopUp.setEnabled(false);

        repository.requestTopUp(amount, (challenge, error) -> {

            submitting = false;

            if (getView() != null) {
                btnSubmitTopUp.setEnabled(true);
            }

            if (error != null) {

                Toast.makeText(
                        requireContext(),
                        error,
                        Toast.LENGTH_LONG
                ).show();

                return;
            }

            if (getView() == null) return;

            if (challenge != null && !challenge.butuhOtp) {
                Toast.makeText(
                        requireContext(),
                        challenge.message != null && !challenge.message.isEmpty()
                                ? challenge.message
                                : "Top up berhasil. Saldo KoperasiPay bertambah.",
                        Toast.LENGTH_LONG
                ).show();

                Navigation.findNavController(
                        requireView()
                ).navigateUp();
                return;
            }

            showOtpDialog(challenge);
        });
    }

    private void showOtpDialog(KoperasiDemoRepository.TopUpChallenge challenge) {

        EditText inputOtp = new EditText(requireContext());
        inputOtp.setHint("6 digit kode OTP");
        inputOtp.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        inputOtp.setFilters(new android.text.InputFilter[]{
                new android.text.InputFilter.LengthFilter(6)
        });

        StringBuilder message = new StringBuilder(
                challenge != null && challenge.message != null
                        ? challenge.message
                        : "Masukkan kode OTP 6 digit."
        );

        if (challenge != null
                && challenge.devOtp != null
                && !challenge.devOtp.isEmpty()) {
            inputOtp.setText(challenge.devOtp);
            message.append("\n\nKode OTP: ").append(challenge.devOtp);
        }

        new AlertDialog.Builder(requireContext())
                .setTitle("Verifikasi OTP Top Up")
                .setMessage(message.toString())
                .setView(inputOtp)
                .setNegativeButton("Batal", null)
                .setPositiveButton("Konfirmasi", (dialog, which) -> {

                    String otp = inputOtp.getText().toString().trim();

                    if (otp.length() != 6) {
                        Toast.makeText(
                                requireContext(),
                                "Kode OTP harus 6 digit.",
                                Toast.LENGTH_SHORT
                        ).show();
                        return;
                    }

                    submitting = true;
                    btnSubmitTopUp.setEnabled(false);

                    repository.confirmTopUp(
                            challenge != null ? challenge.code : "",
                            otp,
                            (error, info) -> {

                                submitting = false;

                                if (getView() == null) return;

                                btnSubmitTopUp.setEnabled(true);

                                if (error != null) {
                                    Toast.makeText(
                                            requireContext(),
                                            error,
                                            Toast.LENGTH_LONG
                                    ).show();
                                    return;
                                }

                                Toast.makeText(
                                        requireContext(),
                                        info,
                                        Toast.LENGTH_LONG
                                ).show();

                                Navigation.findNavController(
                                        requireView()
                                ).navigateUp();
                            }
                    );
                })
                .show();
    }

    // =========================================
    // DIALOG KYC
    // =========================================

    private void showKycRequiredDialog() {

        new AlertDialog.Builder(requireContext())
                .setTitle("Akun Belum Terverifikasi")
                .setMessage("Top Up hanya dapat digunakan oleh anggota yang sudah diverifikasi pengurus koperasi.")
                .setPositiveButton("Mengerti", null)
                .show();
    }
}