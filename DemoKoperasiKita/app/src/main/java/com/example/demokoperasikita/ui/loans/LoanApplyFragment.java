package com.example.demokoperasikita.ui.loans;

import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

public class LoanApplyFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private RadioGroup rgLoanTier;
    private RadioGroup rgLoanTenor;

    private EditText etLoanAmount;

    private TextView tvLoanSimulation;

    private CheckBox cbLoanAgreement;

    private View btnSubmitLoan;

    private View root;

    private boolean submitting = false;

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {
        return inflater.inflate(
                R.layout.fragment_loan_apply,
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

        root = view;

        repository = KoperasiDemoRepository.getInstance();

        submitting = false;

        rgLoanTier = view.findViewById(R.id.rgLoanTier);
        rgLoanTenor = view.findViewById(R.id.rgLoanTenor);

        etLoanAmount = view.findViewById(R.id.etLoanAmount);

        tvLoanSimulation =
                view.findViewById(R.id.tvLoanSimulation);

        cbLoanAgreement =
                view.findViewById(R.id.cbLoanAgreement);

        btnSubmitLoan =
                view.findViewById(R.id.btnSubmitLoan);

        View btnCancelLoan =
                view.findViewById(R.id.btnCancelLoan);

        rgLoanTier.setOnCheckedChangeListener(
                (group, checkedId) -> updateSimulation()
        );

        rgLoanTenor.setOnCheckedChangeListener(
                (group, checkedId) -> updateSimulation()
        );

        etLoanAmount.addTextChangedListener(
                new TextWatcher() {

                    @Override
                    public void beforeTextChanged(
                            CharSequence s,
                            int start,
                            int count,
                            int after
                    ) {}

                    @Override
                    public void onTextChanged(
                            CharSequence s,
                            int start,
                            int before,
                            int count
                    ) {
                        updateSimulation();
                    }

                    @Override
                    public void afterTextChanged(
                            Editable s
                    ) {}
                }
        );

        if (cbLoanAgreement != null) {
            cbLoanAgreement.setOnCheckedChangeListener(
                    (buttonView, checked) ->
                            updateButton()
            );
        }

        btnSubmitLoan.setOnClickListener(
                v -> handleSubmitLoan()
        );

        if (btnCancelLoan != null) {
            btnCancelLoan.setOnClickListener(
                    v -> Navigation.findNavController(view)
                            .navigateUp()
            );
        }

        repository.getCurrentUser().observe(
                getViewLifecycleOwner(),
                this::updateUserInformation
        );

        updateSimulation();
    }

    // ==============================
    // INFORMASI ANGGOTA
    // ==============================

    private void updateUserInformation(User user) {

        if (user == null) {

            setText(R.id.tvApplyLoanLimit, "—");

            setText(
                    R.id.tvApplyLoanEligibility,
                    "Data anggota tidak tersedia."
            );

            updateButton();

            return;
        }

        setText(
                R.id.tvApplyLoanLimit,
                repository.calculatePlafondLimit(user)
        );

        setText(
                R.id.tvApplyLoanQualification,
                "Pinjaman mikro anggota"
        );

        String error = membershipError(user);

        setText(
                R.id.tvApplyLoanEligibility,
                error == null
                        ? "Akun terverifikasi dan tanpa tunggakan."
                        : error
        );

        updateSimulation();
    }

    // ==============================
    // INPUT NOMINAL
    // ==============================

    private double getAmount() {

        try {

            double amount = Double.parseDouble(
                    etLoanAmount.getText()
                            .toString()
                            .trim()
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

    private double getLimit(User user) {

        if (user == null) return 0;

        return 500000;
    }

    // ==============================
    // SIMULASI PINJAMAN
    // ==============================

    private void updateSimulation() {

        double amount = getAmount();

        // Iuran bulanan 1,5% dari pokok pinjaman, dana dicairkan penuh.
        double iuranBulanan = Math.round(amount * 0.015);
        double disbursed = amount;

        if (Double.isInfinite(iuranBulanan)
                || Double.isNaN(iuranBulanan)) {

            amount = 0;
            iuranBulanan = 0;
            disbursed = 0;
        }

        setText(
                R.id.tvSelectedTierLimit,
                "Rentang pinjaman: Rp50.000 - Rp500.000"
        );

        setText(
                R.id.tvApplyPrincipal,
                rupiah(amount)
        );

        setText(
                R.id.tvApplyInterestRate,
                "1,5%"
        );

        setText(
                R.id.tvApplyTotalInterest,
                rupiah(iuranBulanan)
        );

        setText(
                R.id.tvApplyTotalRepay,
                rupiah(amount)
        );

        setText(
                R.id.tvApplyMonthlyInstallment,
                rupiah(disbursed)
        );

        tvLoanSimulation.setText(
                "Iuran perbulan " + rupiah(iuranBulanan)
                        + " (1,5%) • Dana dicairkan penuh"
        );

        if (cbLoanAgreement != null) {
            cbLoanAgreement.setChecked(false);
        }

        updateButton();
    }

    // ==============================
    // VALIDASI ANGGOTA
    // ==============================

    private String membershipError(User user) {

        if (user == null) {
            return "Data anggota tidak tersedia.";
        }

        if (!user.isMahasiswa()) {
            return "Fitur khusus mahasiswa.";
        }

        if (!user.isVerified()) {
            return "Akun belum terverifikasi oleh pengurus.";
        }

        if (user.getTunggakanIuran() > 0) {
            return "Masih terdapat tunggakan iuran.";
        }

        return null;
    }

    private String validateForm() {

        User user =
                repository.getCurrentUser().getValue();

        String error = membershipError(user);

        if (error != null) return error;

        if (getAmount() < 50000) {

            return "Minimal nominal Rp50.000.";
        }

        if (getAmount() > 500000) {

            return "Maksimal nominal Rp500.000.";
        }

        return null;
    }

    // ==============================
    // STATUS TOMBOL
    // ==============================

    private void updateButton() {

        boolean agreed =
                cbLoanAgreement == null
                        || cbLoanAgreement.isChecked();

        btnSubmitLoan.setEnabled(
                validateForm() == null
                        && agreed
                        && !submitting
        );
    }

    // ==============================
    // KONFIRMASI PENGAJUAN DEMO
    // ==============================

    private void handleSubmitLoan() {

        if (submitting) return;

        String error = validateForm();

        if (error != null) {

            showMessage(error);

            return;
        }

        if (cbLoanAgreement != null
                && !cbLoanAgreement.isChecked()) {

            return;
        }

        User user =
                repository.getCurrentUser().getValue();

        String userId = user.getId();

        double amount = getAmount();

        // Iuran bulanan 1,5% dari pokok pinjaman, dana dicairkan penuh.
        double iuranBulanan = Math.round(amount * 0.015);
        double disbursed = amount;

        new AlertDialog.Builder(requireContext())
                .setTitle("Konfirmasi Pengajuan")
                .setMessage(
                        "Nominal pinjaman: " + rupiah(amount)
                                + "\nIuran perbulan (1,5%): " + rupiah(iuranBulanan)
                                + "\nDana diterima: " + rupiah(disbursed)
                                + "\nTotal pengembalian: " + rupiah(amount)
                                + "\n\nPengajuan akan diperiksa pengurus koperasi."
                )
                .setNegativeButton("Batal", null)
                .setPositiveButton(
                        "Kirim Pengajuan",
                        (dialog, which) -> submitLoan(
                                userId,
                                1,
                                amount,
                                1
                        )
                )
                .show();
    }

    private void submitLoan(
            String userId,
            int tier,
            double amount,
            int tenor
    ) {

        if (submitting) return;

        User user =
                repository.getCurrentUser().getValue();

        if (user == null
                || !userId.equals(user.getId())) {

            showMessage("Data akun berubah.");

            return;
        }

        String error = validateForm();

        if (error != null) {

            showMessage(error);

            return;
        }

        if (Double.compare(amount, getAmount()) != 0
                || (cbLoanAgreement != null
                && !cbLoanAgreement.isChecked())) {

            showMessage("Periksa kembali rincian pengajuan.");

            return;
        }

        submitting = true;

        updateButton();

        askLoanDetails(tier, amount, tenor);
    }

    private void askLoanDetails(int tier, double amount, int tenor) {

        LinearLayout container = new LinearLayout(requireContext());
        container.setOrientation(LinearLayout.VERTICAL);
        int padding = (int) (20 * getResources().getDisplayMetrics().density);
        container.setPadding(padding, padding / 2, padding, 0);

        EditText etPurpose = new EditText(requireContext());
        etPurpose.setHint("Keperluan dana darurat");
        etPurpose.setInputType(InputType.TYPE_CLASS_TEXT
                | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        container.addView(etPurpose);

        android.widget.TextView infoPencairan = new android.widget.TextView(requireContext());
        infoPencairan.setText("Dana dicairkan otomatis ke saldo KoperasiPay kamu.");
        infoPencairan.setTextSize(12);
        infoPencairan.setPadding(0, padding / 2, 0, 0);
        container.addView(infoPencairan);

        AlertDialog dialog = new AlertDialog.Builder(requireContext())
                .setTitle("Lengkapi Pengajuan")
                .setMessage("Pengajuan ini diteruskan ke pengurus koperasi.")
                .setView(container)
                .setPositiveButton("Kirim", null)
                .setNegativeButton("Batal", null)
                .create();

        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                .setOnClickListener(v -> {

                    String purpose = etPurpose.getText().toString().trim();
                    String account = "KoperasiPay";

                    if (purpose.isEmpty()) {
                        etPurpose.setError("Keperluan wajib diisi");
                        etPurpose.requestFocus();
                        return;
                    }

                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);

                    repository.applyLoan(amount, purpose, account, (error, info) -> {

                        submitting = false;

                        if (getView() != null) {
                            updateButton();
                        }

                        if (error != null) {
                            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);
                            showMessage(error);
                            return;
                        }

                        dialog.dismiss();

                        Toast.makeText(
                                requireContext(),
                                info,
                                Toast.LENGTH_LONG
                        ).show();

                        if (getView() != null) {
                            Navigation.findNavController(requireView()).navigateUp();
                        }
                    });
                }));

        dialog.show();
    }

    // ==============================
    // HELPER
    // ==============================

    private void setText(int id, String text) {

        TextView textView = root.findViewById(id);

        if (textView != null) {

            textView.setText(text);
        }
    }

    private String rupiah(double amount) {

        return KoperasiDemoRepository.formatRupiah(amount);
    }

    private void showMessage(String message) {

        new AlertDialog.Builder(requireContext())
                .setTitle("Informasi Pinjaman")
                .setMessage(message)
                .setPositiveButton("Mengerti", null)
                .show();
    }
}