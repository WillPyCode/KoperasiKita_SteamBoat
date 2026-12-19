package com.example.demokoperasikita.ui.auth;

import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.util.Patterns;
import android.view.KeyEvent;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;

import com.example.demokoperasikita.MainActivity;import com.example.demokoperasikita.R;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.utils.WindowInsetsHelper;

public class LoginActivity extends AppCompatActivity {

    private EditText etEmail, etPassword;
    private CheckBox cbRememberMe;

    private KoperasiDemoRepository repository;
    private SharedPreferences preferences;

    private static final String PREF_NAME = "KoperasiLogin";
    private static final String KEY_EMAIL = "saved_email";
    private static final String KEY_PASSWORD = "saved_password";
    private static final String KEY_REMEMBER = "remember_me";

    // =========================================
    // ON CREATE
    // =========================================

    @Override
    protected void onCreate(Bundle savedInstanceState) {

        super.onCreate(savedInstanceState);

        setContentView(R.layout.activity_login);

        // =====================================
        // SAFE AREA LOGIN
        // ATAS HIJAU, BAWAH PUTIH
        // =====================================

        WindowInsetsHelper.apply(
                this,
                R.color.kk_teal_dark,
                R.color.kk_surface,
                false,
                true
        );

        if (getSupportActionBar() != null) {
            getSupportActionBar().hide();
        }

        repository = KoperasiDemoRepository.getInstance();

        preferences = getSharedPreferences(
                PREF_NAME,
                MODE_PRIVATE
        );

        etEmail = findViewById(R.id.etEmail);
        etPassword = findViewById(R.id.etPassword);
        cbRememberMe = findViewById(R.id.cbRememberMe);

        // INGAT SAYA

        loadRememberedEmail();

        cbRememberMe.setOnCheckedChangeListener(
                (buttonView, isChecked) -> {

                    if (!isChecked) {

                        preferences.edit()
                                .remove(KEY_EMAIL)
                                .remove(KEY_PASSWORD)
                                .remove(KEY_REMEMBER)
                                .apply();
                    }
                }
        );

        // LOGIN

        findViewById(R.id.btnLogin)
                .setOnClickListener(v ->
                        handleManualLogin());

        // LUPA PASSWORD

        findViewById(R.id.tvForgotPassword)
                .setOnClickListener(v ->
                        showForgotPasswordDialog());

        // REGISTER

        findViewById(R.id.tvRegister)
                .setOnClickListener(v ->
                        showRegisterDialog());

        // SYARAT DAN KETENTUAN

        findViewById(R.id.tvTerms)
                .setOnClickListener(v ->
                        showTermsDialog());
    }

    // =========================================
    // INGAT EMAIL PENGGUNA
    // =========================================

    private void loadRememberedEmail() {

        boolean remembered = preferences.getBoolean(
                KEY_REMEMBER,
                false
        );

        cbRememberMe.setChecked(remembered);

        if (remembered) {

            String savedEmail = preferences.getString(
                    KEY_EMAIL,
                    ""
            );

            etEmail.setText(savedEmail);

            String savedPassword = preferences.getString(
                    KEY_PASSWORD,
                    ""
            );

            if (!savedPassword.isEmpty()) {
                etPassword.setText(savedPassword);
            }
        }
    }

    private void saveRememberedEmail(String email) {
        saveRememberedEmail(email, "");
    }

    private void saveRememberedEmail(String email, String currentPassword) {

        if (cbRememberMe.isChecked()) {

            preferences.edit()
                    .putBoolean(KEY_REMEMBER, true)
                    .putString(KEY_EMAIL, email)
                    .putString(KEY_PASSWORD, currentPassword)
                    .apply();

        } else {

            preferences.edit()
                    .remove(KEY_EMAIL)
                                .remove(KEY_PASSWORD)
                    .remove(KEY_REMEMBER)
                    .apply();
        }
    }

    // =========================================
    // LOGIN MANUAL
    // =========================================

    private void handleManualLogin() {

        String email = etEmail.getText()
                .toString().trim();

        String pass = etPassword.getText()
                .toString().trim();

        if (email.isEmpty()) {

            etEmail.setError("Email wajib diisi");
            etEmail.requestFocus();
            return;
        }

        if (!Patterns.EMAIL_ADDRESS.matcher(email).matches()) {

            etEmail.setError("Format email tidak valid");
            etEmail.requestFocus();
            return;
        }

        if (pass.isEmpty()) {

            etPassword.setError("Kata sandi wajib diisi");
            etPassword.requestFocus();
            return;
        }

        final String emailFinal = email;

        View loginButton = findViewById(R.id.btnLogin);
        loginButton.setEnabled(false);

        repository.login(email, pass, (error, info) -> {

            loginButton.setEnabled(true);

            if (error != null) {

                if ("PAJAK_BULANAN".equals(error)) {
                    openTaxPaywall();
                    return;
                }

                // Akun pengurus memakai halaman login yang sama.
                repository.loginAdmin(emailFinal, pass, (adminError, adminInfo) -> {

                    if (adminError == null) {
                        saveRememberedEmail(emailFinal, pass);
                        startActivity(new Intent(
                                LoginActivity.this,
                                com.example.demokoperasikita.AdminActivity.class
                        ));
                        finish();
                        return;
                    }

                    Toast.makeText(
                            LoginActivity.this,
                            error,
                            Toast.LENGTH_LONG
                    ).show();
                });

                return;
            }

            saveRememberedEmail(emailFinal, pass);

            Toast.makeText(
                    this,
                    "Login berhasil!",
                    Toast.LENGTH_SHORT
            ).show();

            openMainActivity();
        });
    }

    // =========================================
    // BUKA BERANDA
    // =========================================

    private void openMainActivity() {

        Intent intent = new Intent(
                LoginActivity.this,
                MainActivity.class
        );

        startActivity(intent);
        finish();
    }

    private void openTaxPaywall() {

        Intent intent = new Intent(
                LoginActivity.this,
                com.example.demokoperasikita.ui.tax.TaxPaywallActivity.class
        );

        startActivity(intent);
        finish();
    }

    // =========================================
    // PENGATURAN TAMPILAN POP-UP
    // =========================================

    private void configureDialog(AlertDialog dialog) {

        Window window = dialog.getWindow();

        if (window != null) {

            window.setBackgroundDrawable(
                    new ColorDrawable(Color.TRANSPARENT)
            );

            int screenWidth = getResources()
                    .getDisplayMetrics().widthPixels;

            int maxWidth = (int) (
                    420 * getResources()
                            .getDisplayMetrics().density
            );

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

            window.setSoftInputMode(
                    WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                            | WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN
            );
        }
    }

    // =========================================
    // STEP 1 : LUPA KATA SANDI
    // =========================================

    private void showForgotPasswordDialog() {

        View dialogView = LayoutInflater.from(this)
                .inflate(
                        R.layout.dialog_forgot_password,
                        null
                );

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setView(dialogView)
                .create();

        EditText etForgotEmail =
                dialogView.findViewById(R.id.etForgotEmail);
        EditText etForgotNim =
                dialogView.findViewById(R.id.etForgotNim);
        EditText etForgotNewPassword =
                dialogView.findViewById(R.id.etForgotNewPassword);
        EditText etForgotConfirmPassword =
                dialogView.findViewById(R.id.etForgotConfirmPassword);

        etForgotEmail.setText(
                etEmail.getText().toString().trim()
        );

        // TOMBOL SILANG

        dialogView.findViewById(R.id.btnCloseForgot)
                .setOnClickListener(v -> dialog.dismiss());

        // KEMBALI KE LOGIN

        dialogView.findViewById(R.id.tvForgotBack)
                .setOnClickListener(v -> dialog.dismiss());

        // RESET LANGSUNG TANPA OTP

        dialogView.findViewById(R.id.btnSendOtp)
                .setOnClickListener(v -> {

                    String email = etForgotEmail.getText()
                            .toString().trim();
                    String nim = etForgotNim.getText()
                            .toString().trim();
                    String newPassword = etForgotNewPassword.getText()
                            .toString();
                    String confirmPassword = etForgotConfirmPassword.getText()
                            .toString();

                    if (email.isEmpty()) {
                        etForgotEmail.setError("Email wajib diisi");
                        etForgotEmail.requestFocus();
                        return;
                    }

                    if (!Patterns.EMAIL_ADDRESS.matcher(email).matches()) {
                        etForgotEmail.setError("Format email tidak valid");
                        etForgotEmail.requestFocus();
                        return;
                    }

                    if (nim.isEmpty()) {
                        etForgotNim.setError("NIM wajib diisi");
                        etForgotNim.requestFocus();
                        return;
                    }

                    if (newPassword.length() < 8) {
                        etForgotNewPassword.setError("Kata sandi minimal 8 karakter");
                        etForgotNewPassword.requestFocus();
                        return;
                    }

                    if (!newPassword.equals(confirmPassword)) {
                        etForgotConfirmPassword.setError("Kata sandi tidak sama");
                        etForgotConfirmPassword.requestFocus();
                        return;
                    }

                    repository.directPasswordReset(email, nim, newPassword, (error, info) -> {

                        if (error != null) {
                            Toast.makeText(
                                    this,
                                    error,
                                    Toast.LENGTH_LONG
                            ).show();
                            return;
                        }

                        dialog.dismiss();

                        new AlertDialog.Builder(this)
                                .setTitle("Kata Sandi Direset")
                                .setMessage(info != null && !info.isEmpty()
                                        ? info
                                        : "Kata sandi berhasil direset. Silakan masuk dengan kata sandi baru.")
                                .setCancelable(false)
                                .setPositiveButton(
                                        "Kembali ke Login",
                                        (d, which) -> {
                                            etEmail.setText(email);
                                            etPassword.setText(newPassword);
                                            etPassword.requestFocus();
                                        }
                                )
                                .show();
                    });
                });

        dialog.show();

        configureDialog(dialog);
    }

    // =========================================
    // STEP 2 : VERIFIKASI OTP
    // =========================================

    private void showOtpDialog(String email) {

        View dialogView = LayoutInflater.from(this)
                .inflate(
                        R.layout.dialog_verify_otp,
                        null
                );

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setView(dialogView)
                .create();

        TextView tvOtpEmail =
                dialogView.findViewById(R.id.tvOtpEmail);

        tvOtpEmail.setText(email);

        EditText[] otpFields = {

                dialogView.findViewById(R.id.otp1),
                dialogView.findViewById(R.id.otp2),
                dialogView.findViewById(R.id.otp3),
                dialogView.findViewById(R.id.otp4),
                dialogView.findViewById(R.id.otp5),
                dialogView.findViewById(R.id.otp6)
        };

        setupOtpFields(otpFields);

        // TUTUP DIALOG

        dialogView.findViewById(R.id.btnCloseOtp)
                .setOnClickListener(v -> dialog.dismiss());

        // KEMBALI

        dialogView.findViewById(R.id.tvOtpBack)
                .setOnClickListener(v -> {

                    dialog.dismiss();

                    showForgotPasswordDialog();
                });

        // KIRIM ULANG OTP

        dialogView.findViewById(R.id.tvResendOtp)
                .setOnClickListener(v -> {

                    for (EditText field : otpFields) {

                        field.setText("");
                        field.setError(null);
                    }

                    otpFields[0].requestFocus();

                    repository.requestPasswordReset(email, (error, info) -> {

                        Toast.makeText(
                                this,
                                error != null ? error : info,
                                Toast.LENGTH_LONG
                        ).show();
                    });
                });

        // VERIFIKASI OTP

        dialogView.findViewById(R.id.btnVerifyOtp)
                .setOnClickListener(v -> {

                    StringBuilder otpBuilder =
                            new StringBuilder();

                    for (EditText field : otpFields) {

                        String digit = field.getText()
                                .toString().trim();

                        if (digit.length() != 1) {

                            field.setError(
                                    "Isi digit OTP"
                            );

                            field.requestFocus();
                            return;
                        }

                        otpBuilder.append(digit);
                    }

                    String otp = otpBuilder.toString();

                    dialog.dismiss();

                    showResetPasswordDialog(email, otp);
                });

        dialog.show();

        configureDialog(dialog);
    }

    // =========================================
    // PERPINDAHAN OTOMATIS OTP
    // =========================================

    private void setupOtpFields(EditText[] otpFields) {

        for (int i = 0; i < otpFields.length; i++) {

            final int index = i;

            otpFields[i].addTextChangedListener(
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

                            if (s.length() == 1
                                    && index < otpFields.length - 1) {

                                otpFields[index + 1]
                                        .requestFocus();
                            }
                        }

                        @Override
                        public void afterTextChanged(
                                Editable s
                        ) {
                        }
                    }
            );

            // BACKSPACE

            otpFields[i].setOnKeyListener(
                    (v, keyCode, event) -> {

                        if (keyCode == KeyEvent.KEYCODE_DEL
                                && event.getAction()
                                == KeyEvent.ACTION_DOWN
                                && otpFields[index].getText()
                                .length() == 0
                                && index > 0) {

                            otpFields[index - 1]
                                    .requestFocus();

                            otpFields[index - 1]
                                    .setText("");

                            return true;
                        }

                        return false;
                    }
            );
        }
    }

    // =========================================
    // STEP 3 : KATA SANDI BARU
    // =========================================

    private void showResetPasswordDialog(String email, String otp) {

        View dialogView = LayoutInflater.from(this)
                .inflate(
                        R.layout.dialog_reset_password,
                        null
                );

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setView(dialogView)
                .create();

        EditText etNewPassword =
                dialogView.findViewById(R.id.etNewPassword);

        EditText etConfirmPassword =
                dialogView.findViewById(R.id.etConfirmPassword);

        // TOMBOL SILANG

        dialogView.findViewById(R.id.btnCloseReset)
                .setOnClickListener(v -> dialog.dismiss());

        // RESET PASSWORD SIMULASI

        dialogView.findViewById(R.id.btnResetPassword)
                .setOnClickListener(v -> {

                    String newPassword =
                            etNewPassword.getText().toString();

                    String confirmPassword =
                            etConfirmPassword.getText().toString();

                    if (newPassword.trim().length() < 8) {

                        etNewPassword.setError(
                                "Kata sandi minimal 8 karakter"
                        );

                        etNewPassword.requestFocus();
                        return;
                    }

                    if (confirmPassword.isEmpty()) {

                        etConfirmPassword.setError(
                                "Konfirmasi kata sandi wajib diisi"
                        );

                        etConfirmPassword.requestFocus();
                        return;
                    }

                    if (!newPassword.equals(confirmPassword)) {

                        etConfirmPassword.setError(
                                "Kata sandi tidak sama"
                        );

                        etConfirmPassword.requestFocus();
                        return;
                    }

                    repository.confirmPasswordReset(
                            email,
                            otp,
                            newPassword,
                            (error, info) -> {

                                if (error != null) {

                                    Toast.makeText(
                                            this,
                                            error,
                                            Toast.LENGTH_LONG
                                    ).show();

                                    return;
                                }

                                dialog.dismiss();

                                showResetSuccessDialog(email);
                            }
                    );
                });

        dialog.show();

        configureDialog(dialog);
    }

    // =========================================
    // STEP 4 : SIMULASI RESET SELESAI
    // =========================================

    private void showResetSuccessDialog(String email) {

        new AlertDialog.Builder(this)
                .setTitle("Kata Sandi Diperbarui")
                .setMessage(
                        "Kata sandi akun Anda berhasil diubah.\n\n"
                                + "Silakan masuk kembali menggunakan kata sandi baru."
                )
                .setCancelable(false)
                .setPositiveButton(
                        "Kembali ke Login",
                        (dialog, which) -> {

                            etEmail.setText(email);
                            etPassword.setText("");
                            etPassword.requestFocus();
                        }
                )
                .show();
    }

    // =========================================
    // REGISTRASI PENGGUNA
    // =========================================

    private void showRegisterDialog() {

        View dialogView = LayoutInflater.from(this)
                .inflate(R.layout.dialog_register, null);

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setView(dialogView)
                .create();

        EditText etRegNama =
                dialogView.findViewById(R.id.etRegNama);

        com.google.android.material.textfield.MaterialAutoCompleteTextView etRegProdi =
                dialogView.findViewById(R.id.etRegProdi);

        String[] daftarProdi = {
                "Manajemen", "Akuntansi", "Pariwisata", "Sistem Informasi",
                "Teknologi Informasi", "Teknik Sipil", "Arsitektur",
                "Ilmu Hukum", "Pendidikan Bahasa Inggris", "Biologi",
                "Gizi", "Pendidikan Dokter"
        };
        etRegProdi.setAdapter(new android.widget.ArrayAdapter<>(
                this,
                android.R.layout.simple_list_item_1,
                daftarProdi
        ));
        etRegProdi.setOnClickListener(v -> etRegProdi.showDropDown());

        EditText etRegNim =
                dialogView.findViewById(R.id.etRegNim);

        EditText etRegEmail =
                dialogView.findViewById(R.id.etRegEmail);

        EditText etRegTelepon =
                dialogView.findViewById(R.id.etRegTelepon);

        EditText etRegPassword =
                dialogView.findViewById(R.id.etRegPassword);

        EditText etRegConfirmPassword =
                dialogView.findViewById(R.id.etRegConfirmPassword);

        TextView tvRegStudentInfo =
                dialogView.findViewById(R.id.tvRegStudentInfo);

        CheckBox cbTerms =
                dialogView.findViewById(R.id.cbTerms);

        final String[] lastLookup = {""};

        android.text.TextWatcher lookupWatcher = new android.text.TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }

            @Override
            public void afterTextChanged(Editable s) {
                String nim = etRegNim.getText() == null
                        ? "" : etRegNim.getText().toString().trim();
                String email = etRegEmail.getText() == null
                        ? "" : etRegEmail.getText().toString().trim();

                if (nim.length() < 4
                        || email.isEmpty()
                        || !Patterns.EMAIL_ADDRESS.matcher(email).matches()) {
                    tvRegStudentInfo.setVisibility(View.GONE);
                    lastLookup[0] = "";
                    return;
                }

                String key = nim + "|" + email.toLowerCase(java.util.Locale.ROOT);
                if (key.equals(lastLookup[0])) return;
                lastLookup[0] = key;

                repository.lookupStudent(nim, email, (data, error) -> {
                    if (!key.equals(lastLookup[0])) return;
                    if (error != null || data == null) {
                        tvRegStudentInfo.setText(
                                "Data nama dan jurusan belum dapat dimuat otomatis.");
                        tvRegStudentInfo.setVisibility(View.VISIBLE);
                        return;
                    }
                    if (!data.optBoolean("found", false)) {
                        tvRegStudentInfo.setText(
                                data.optString("message",
                                        "NIM dan email kampus tidak cocok dengan data mahasiswa."));
                        tvRegStudentInfo.setVisibility(View.VISIBLE);
                        return;
                    }
                    org.json.JSONObject student = data.optJSONObject("student");
                    if (student != null) {
                        tvRegStudentInfo.setText(
                                "Nama Lengkap: " + student.optString("fullName", "-")
                                        + "\nProgram Studi: " + student.optString("major", "-")
                                        + "\nAngkatan: " + student.optString("angkatan", "-"));
                        tvRegStudentInfo.setVisibility(View.VISIBLE);

                        String namaLookup = student.optString("fullName", "");
                        String prodiLookup = student.optString("major", "");
                        if (etRegNama.getText() == null || etRegNama.getText().toString().trim().isEmpty()) {
                            etRegNama.setText(namaLookup);
                        }
                        if (etRegProdi.getText() == null || etRegProdi.getText().toString().trim().isEmpty()) {
                            etRegProdi.setText(prodiLookup, false);
                        }
                    }
                });
            }
        };

        etRegNim.addTextChangedListener(lookupWatcher);
        etRegEmail.addTextChangedListener(lookupWatcher);

        // TOMBOL SILANG

        dialogView.findViewById(R.id.btnCloseRegister)
                .setOnClickListener(v -> dialog.dismiss());

        // KEMBALI KE LOGIN

        dialogView.findViewById(R.id.tvBackToLogin)
                .setOnClickListener(v -> dialog.dismiss());

        // TOMBOL DAFTAR

        dialogView.findViewById(R.id.btnSubmitReg)
                .setOnClickListener(v -> {

                    String nama = etRegNama.getText() == null
                            ? "" : etRegNama.getText().toString().trim();

                    String nim = etRegNim.getText()
                            .toString().trim();

                    String prodi = etRegProdi.getText() == null
                            ? "" : etRegProdi.getText().toString().trim();

                    String email = etRegEmail.getText()
                            .toString().trim();

                    String telepon = etRegTelepon.getText()
                            .toString().trim();

                    String pass = etRegPassword.getText()
                            .toString().trim();

                    if (nama.length() < 2) {
                        etRegNama.setError("Nama lengkap wajib diisi");
                        etRegNama.requestFocus();
                        return;
                    }

                    if (nim.isEmpty()) {

                        etRegNim.setError(
                                "NIM wajib diisi"
                        );

                        etRegNim.requestFocus();
                        return;
                    }

                    if (email.isEmpty()) {

                        etRegEmail.setError(
                                "Email kampus wajib diisi"
                        );

                        etRegEmail.requestFocus();
                        return;
                    }

                    if (!Patterns.EMAIL_ADDRESS
                            .matcher(email).matches()) {

                        etRegEmail.setError(
                                "Format email tidak valid"
                        );

                        etRegEmail.requestFocus();
                        return;
                    }

                    if (prodi.isEmpty()) {
                        etRegProdi.setError("Program studi wajib dipilih");
                        etRegProdi.requestFocus();
                        return;
                    }

                    if (telepon.isEmpty()) {

                        etRegTelepon.setError(
                                "Nomor WhatsApp wajib diisi"
                        );

                        etRegTelepon.requestFocus();
                        return;
                    }

                    if (pass.length() < 8) {

                        etRegPassword.setError(
                                "Kata sandi minimal 8 karakter"
                        );

                        etRegPassword.requestFocus();
                        return;
                    }

                    String confirmPass = etRegConfirmPassword.getText() == null
                            ? "" : etRegConfirmPassword.getText().toString().trim();

                    if (!pass.equals(confirmPass)) {

                        etRegConfirmPassword.setError(
                                "Konfirmasi kata sandi tidak sama"
                        );

                        etRegConfirmPassword.requestFocus();
                        return;
                    }

                    // CEK PERSETUJUAN SYARAT

                    if (!cbTerms.isChecked()) {

                        new AlertDialog.Builder(this)
                                .setTitle("Persetujuan Diperlukan")
                                .setMessage(
                                        "Anda harus menyetujui "
                                                + "Syarat & Ketentuan "
                                                + "sebelum mendaftar."
                                )
                                .setNeutralButton(
                                        "Baca Ketentuan",
                                        (d, which) ->
                                                showTermsDialog()
                                )
                                .setPositiveButton(
                                        "Mengerti",
                                        null
                                )
                                .show();

                        return;
                    }

                    // PENDAFTARAN KE BACKEND

                    View submitButton = dialogView.findViewById(R.id.btnSubmitReg);
                    submitButton.setEnabled(false);

                    repository.registerStudent(
                            nama,
                            nim,
                            email,
                            telepon,
                            prodi,
                            pass,
                            (error, info) -> {

                                submitButton.setEnabled(true);

                                if (error != null) {

                                    Toast.makeText(
                                            this,
                                            error,
                                            Toast.LENGTH_LONG
                                    ).show();

                                    return;
                                }

                                dialog.dismiss();

                                new AlertDialog.Builder(this)
                                        .setTitle("Pendaftaran Terkirim")
                                        .setMessage(
                                                info
                                                        + "\n\nAkun Anda akan aktif setelah "
                                                        + "disetujui oleh tim Humas. "
                                                        + "Silakan masuk kembali setelah itu."
                                        )
                                        .setPositiveButton(
                                                "Mengerti",
                                                (d, which) -> {

                                                    etEmail.setText(email);
                                                    etPassword.setText("");
                                                    etPassword.requestFocus();
                                                }
                                        )
                                        .show();
                            }
                    );
                });

        dialog.show();

        configureDialog(dialog);
    }

    // =========================================
    // SYARAT DAN KETENTUAN - DESAIN BARU
    // =========================================

    private void showTermsDialog() {

        View dialogView = LayoutInflater.from(this)
                .inflate(
                        R.layout.dialog_terms_conditions,
                        null
                );

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setView(dialogView)
                .create();

        LinearLayout container =
                dialogView.findViewById(
                        R.id.containerTerms
                );

        // =====================================
        // 01. KEANGGOTAAN DAN VERIFIKASI
        // =====================================

        addTermsSection(
                container,

                "01",

                "Keanggotaan & Verifikasi",

                "BR-01, BR-02, BR-03",

                "Pendaftaran mahasiswa memakai NIM dan email kampus. "
                        + "Pengurus memverifikasi data keanggotaan sebelum akun aktif."

                        + "\n\nAkun yang sudah aktif dapat menggunakan "
                        + "KoperasiPay, marketplace, dan layanan koperasi lainnya."

                        + "\n\nData keanggotaan dikelola oleh pengurus koperasi "
                        + "melalui panel admin."
        );

        // =====================================
        // 02. KOPERASIPAY DAN IURAN BULANAN
        // =====================================

        addTermsSection(
                container,

                "02",

                "KoperasiPay & Iuran Bulanan",

                "BR-04, BR-06, BR-07",

                "• Mahasiswa terverifikasi dikenakan "
                        + "Iuran Wajib Rp11.000/bulan."

                        + "\n\n  Rp10.000 Simpanan Wajib"
                        + "\n  Rp1.000 Biaya Admin"

                        + "\n\n• Jika saldo kurang saat auto-debit, "
                        + "tunggakan bertambah dan menu "
                        + "Pinjaman terkunci sementara."

                        + "\n\n• Penarikan jaminan (Resign) "
                        + "kurang dari 30 hari dikenakan "
                        + "penalti 30%."

                        + "\n\n  Pencairan: Rp17.500."

                        + "\n\n• Resign setelah 30 hari atau lebih "
                        + "cair 100% utuh."
        );

        // =====================================
        // 03. MARKETPLACE DAN ESCROW
        // =====================================

        addTermsSection(
                container,

                "03",

                "Marketplace & Escrow",

                "BR-05, BR-11",

                "• Pembayaran marketplace langsung "
                        + "dipotong dari Saldo Aktif "
                        + "dengan komisi 0%."

                        + "\n\n• Dana ditahan di Saldo Escrow "
                        + "Penjual sampai Pembeli "
                        + "mengonfirmasi 'Pesanan Selesai'."
        );

        // =====================================
        // 04. PINJAMAN DANA DARURAT
        // =====================================

        addTermsSection(
                container,

                "04",

                "Pinjaman Dana Darurat Mahasiswa",

                "BR-08, BR-09, BR-10",

                "• Khusus Mahasiswa Terverifikasi "
                        + "dengan Plafon Personal maksimal 2x "
                        + "(Jaminan + Simpanan Wajib)."

                        + "\n\n• Pengaman Kas Koperasi membatasi "
                        + "total pinjaman aktif maksimal 75% "
                        + "dari total Kas Koperasi."
        );

        // TOMBOL SILANG

        dialogView.findViewById(R.id.btnCloseTerms)
                .setOnClickListener(v -> dialog.dismiss());

        // TOMBOL SAYA MENGERTI

        dialogView.findViewById(R.id.btnUnderstandTerms)
                .setOnClickListener(v -> dialog.dismiss());

        // UKURAN SCROLL RESPONSIF

        ScrollView scrollTerms =
                dialogView.findViewById(R.id.scrollTerms);

        int screenHeight = getResources()
                .getDisplayMetrics().heightPixels;

        float density = getResources()
                .getDisplayMetrics().density;

        int maxHeight = (int) (340 * density);

        int responsiveHeight = (int) (screenHeight * 0.40f);

        ViewGroup.LayoutParams params =
                scrollTerms.getLayoutParams();

        params.height = Math.min(
                maxHeight,
                responsiveHeight
        );

        scrollTerms.setLayoutParams(params);

        // TAMPILKAN DIALOG

        dialog.show();

        configureDialog(dialog);

        scrollTerms.scrollTo(0, 0);
    }

    // =========================================
    // MEMBUAT KARTU SYARAT DAN KETENTUAN
    // =========================================

    private void addTermsSection(
            LinearLayout container,
            String number,
            String title,
            String rule,
            String body
    ) {

        View sectionView = LayoutInflater.from(this)
                .inflate(
                        R.layout.item_terms_section,
                        container,
                        false
                );

        TextView tvNumber =
                sectionView.findViewById(
                        R.id.tvTermsNumber
                );

        TextView tvTitle =
                sectionView.findViewById(
                        R.id.tvTermsTitle
                );

        TextView tvRule =
                sectionView.findViewById(
                        R.id.tvTermsRule
                );

        TextView tvBody =
                sectionView.findViewById(
                        R.id.tvTermsBody
                );

        tvNumber.setText(number);

        tvTitle.setText(title);

        tvRule.setText(rule);

        tvBody.setText(body);

        container.addView(sectionView);
    }
}