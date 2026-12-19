package com.example.demokoperasikita.ui.loans;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.adapter.LoansAdapter;
import com.example.demokoperasikita.model.Loan;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.card.MaterialCardView;
import com.google.android.material.progressindicator.LinearProgressIndicator;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class LoansFragment extends Fragment {

    private KoperasiDemoRepository repository;
    private LoansAdapter adapter;

    private MaterialCardView cardLockedView;

    private LinearLayout containerLoansContent;
    private LinearLayout layoutEmptyLoans;

    private TextView tvLoansLockedTitle;
    private TextView tvLoansLockedDescription;

    private TextView tvPersonalPlafond;
    private TextView tvTierQualification;
    private TextView tvLoanDeposit;
    private TextView tvLoanSavings;
    private TextView tvLoanEligibility;

    private TextView tvTier1Status;
    private TextView tvTier2Status;
    private TextView tvTier3Status;
    private TextView tvTier2Progress;
    private TextView tvTier3Progress;

    private TextView tvLoanPoolPercentage;
    private TextView tvLoanPoolDetail;
    private TextView tvLoanCount;

    private LinearProgressIndicator progressLoanPool;

    private MaterialButton btnApplyLoan;
    private MaterialButton btnLockedLoanKyc;

    private RecyclerView rvLoans;

    private boolean paying = false;

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {
        return inflater.inflate(
                R.layout.fragment_loans,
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

        paying = false;

        initializeViews(view);
        setupRecyclerView();
        setupNavigation(view);
        observeData();
    }

    // ==============================
    // INITIALIZE VIEW
    // ==============================

    private void initializeViews(View view) {

        cardLockedView =
                view.findViewById(R.id.cardLockedView);

        containerLoansContent =
                view.findViewById(R.id.containerLoansContent);

        layoutEmptyLoans =
                view.findViewById(R.id.layoutEmptyLoans);

        tvLoansLockedTitle =
                view.findViewById(R.id.tvLoansLockedTitle);

        tvLoansLockedDescription =
                view.findViewById(R.id.tvLoansLockedDescription);

        tvPersonalPlafond =
                view.findViewById(R.id.tvPersonalPlafond);

        tvTierQualification =
                view.findViewById(R.id.tvTierQualification);

        tvLoanDeposit =
                view.findViewById(R.id.tvLoanDeposit);

        tvLoanSavings =
                view.findViewById(R.id.tvLoanSavings);

        tvLoanEligibility =
                view.findViewById(R.id.tvLoanEligibility);

        tvTier1Status =
                view.findViewById(R.id.tvTier1Status);

        tvTier2Status =
                view.findViewById(R.id.tvTier2Status);

        tvTier3Status =
                view.findViewById(R.id.tvTier3Status);

        tvTier2Progress =
                view.findViewById(R.id.tvTier2Progress);

        tvTier3Progress =
                view.findViewById(R.id.tvTier3Progress);

        tvLoanPoolPercentage =
                view.findViewById(R.id.tvLoanPoolPercentage);

        tvLoanPoolDetail =
                view.findViewById(R.id.tvLoanPoolDetail);

        tvLoanCount =
                view.findViewById(R.id.tvLoanCount);

        progressLoanPool =
                view.findViewById(R.id.progressLoanPool);

        btnApplyLoan =
                view.findViewById(R.id.btnApplyLoan);

        btnLockedLoanKyc =
                view.findViewById(R.id.btnLockedLoanKyc);

        rvLoans =
                view.findViewById(R.id.rvLoans);
    }

    // ==============================
    // RECYCLER VIEW
    // ==============================

    private void setupRecyclerView() {

        rvLoans.setLayoutManager(
                new LinearLayoutManager(requireContext())
        );

        rvLoans.setNestedScrollingEnabled(false);

        adapter = new LoansAdapter(
                new LoansAdapter.OnLoanActionListener() {

                    @Override
                    public void onPayInstallment(Loan loan) {
                        showPaymentConfirmation(loan);
                    }

                    @Override
                    public void onSimulateOverdue(Loan loan) {
                        simulateOverdue(loan);
                    }
                }
        );

        rvLoans.setAdapter(adapter);
    }

    // ==============================
    // NAVIGATION
    // ==============================

    private void setupNavigation(View view) {

        btnApplyLoan.setOnClickListener(v -> {

            User user =
                    repository.getCurrentUser().getValue();

            if (user == null) {
                showMessage("Data anggota tidak tersedia.");
                return;
            }

            if (!user.isMahasiswa()) {
                showMessage(
                        "Fitur khusus anggota mahasiswa."
                );
                return;
            }

            if (!user.isVerified()) {
                showMessage("Akun belum terverifikasi oleh pengurus.");
                return;
            }

            if (user.getTunggakanIuran() > 0) {

                showMessage(
                        "Terdapat tunggakan iuran sebesar "
                                + rupiah(user.getTunggakanIuran())
                );

                return;
            }

            Navigation.findNavController(view)
                    .navigate(R.id.loanApplyFragment);
        });

        btnLockedLoanKyc.setVisibility(View.GONE);
    }

    // ==============================
    // OBSERVE DATA
    // ==============================

    private void observeData() {

        repository.getCurrentUser().observe(
                getViewLifecycleOwner(),
                user -> {

                    if (user == null) {

                        showLocked(
                                "Data Anggota Tidak Tersedia",
                                "Silakan masuk menggunakan akun anggota.",
                                false
                        );

                        updateLoans(null, null);

                        return;
                    }

                    if (!user.isMahasiswa()) {

                        showLocked(
                                "Fitur Khusus Mahasiswa",
                                "Pinjaman Dana Darurat tersedia "
                                        + "untuk mahasiswa terverifikasi.",
                                true
                        );

                        updateLoans(null, null);

                        return;
                    }

                    cardLockedView.setVisibility(View.GONE);
                    containerLoansContent.setVisibility(View.VISIBLE);

                    updateUserInformation(user);
                    updateTierInformation(user);
                    updateEligibility(user);

                    updateLoans(
                            user.getId(),
                            repository.getLoans().getValue()
                    );
                }
        );

        repository.getLoans().observe(
                getViewLifecycleOwner(),
                loans -> {

                    User user =
                            repository.getCurrentUser().getValue();

                    if (user != null && user.isMahasiswa()) {

                        updateLoans(user.getId(), loans);

                    } else {

                        updateLoans(null, null);
                    }
                }
        );

        repository.getCooperativePool().observe(
                getViewLifecycleOwner(),
                pool -> {

                    if (pool == null) {

                        tvLoanPoolPercentage.setText("—");
                        tvLoanPoolDetail.setText(
                                "Data kas belum tersedia."
                        );

                        progressLoanPool.setProgress(0);

                        return;
                    }

                    double percentage =
                            pool.getUsagePercentage();

                    if (Double.isNaN(percentage)
                            || Double.isInfinite(percentage)) {

                        tvLoanPoolPercentage.setText("—");

                        tvLoanPoolDetail.setText(
                                "Data kas belum dapat dihitung."
                        );

                        progressLoanPool.setProgress(0);

                        return;
                    }

                    tvLoanPoolPercentage.setText(
                            String.format(
                                    new Locale("id", "ID"),
                                    "%.1f%%",
                                    percentage
                            )
                    );

                    progressLoanPool.setProgress(
                            (int) Math.max(
                                    0,
                                    Math.min(100, percentage)
                            )
                    );

                    int color = ContextCompat.getColor(
                            requireContext(),
                            percentage >= 75
                                    ? R.color.kk_error
                                    : R.color.kk_teal
                    );

                    progressLoanPool.setIndicatorColor(color);

                    tvLoanPoolPercentage.setTextColor(color);

                    tvLoanPoolDetail.setText(

                            "Total kas: "
                                    + rupiah(pool.getTotalKas())

                                    + "\nPinjaman aktif: "
                                    + rupiah(pool.getTotalPinjamanAktif())

                                    + "\nBatas maksimal 75%: "
                                    + rupiah(pool.getPoolLimit75())
                    );
                }
        );
    }

    // ==============================
    // FITUR TERKUNCI
    // ==============================

    private void showLocked(
            String title,
            String message,
            boolean showKyc
    ) {

        cardLockedView.setVisibility(View.VISIBLE);

        containerLoansContent.setVisibility(View.GONE);

        tvLoansLockedTitle.setText(title);

        tvLoansLockedDescription.setText(message);

        btnLockedLoanKyc.setVisibility(View.GONE);
    }

    // ==============================
    // INFORMASI ANGGOTA
    // ==============================

    private void updateUserInformation(User user) {

        tvPersonalPlafond.setText(
                repository.calculatePlafondLimit(user)
        );

        tvLoanDeposit.setText(
                rupiah(user.getUangJaminan())
        );

        tvLoanSavings.setText(
                rupiah(user.getSimpananWajib())
        );
    }

    // ==============================
    // INFORMASI TIER
    // ==============================

    private void updateTierInformation(User user) {

        boolean verified = user.isVerified();

        tvTierQualification.setText(
                verified
                        ? "Anggota terverifikasi"
                        : "Menunggu verifikasi anggota"
        );

        setTierStatus(
                tvTier1Status,
                verified,
                verified ? "Tersedia" : "Belum Aktif"
        );

        setTierStatus(
                tvTier2Status,
                verified,
                verified ? "0%" : "Belum Aktif"
        );

        setTierStatus(
                tvTier3Status,
                verified,
                verified ? "Pokok" : "Belum Aktif"
        );

        tvTier2Progress.setText(
                "Iuran perbulan 1,5% dari pokok pinjaman."
        );

        tvTier3Progress.setText(
                "Tanpa bunga bulanan."
        );
    }

    private void setTierStatus(
            TextView textView,
            boolean unlocked,
            String label
    ) {

        textView.setText(label);

        textView.setBackgroundResource(
                unlocked
                        ? R.drawable.bg_badge_green
                        : R.drawable.bg_badge_yellow
        );

        textView.setTextColor(
                ContextCompat.getColor(
                        requireContext(),
                        unlocked
                                ? R.color.kk_success
                                : R.color.kk_pending
                )
        );
    }

    // ==============================
    // KELAYAKAN PINJAMAN
    // ==============================

    private void updateEligibility(User user) {

        if (!user.isVerified()) {

            tvLoanEligibility.setText(
                    "Akun belum terverifikasi oleh pengurus."
            );

            tvLoanEligibility.setBackgroundResource(
                    R.drawable.bg_badge_yellow
            );

            tvLoanEligibility.setTextColor(
                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_pending
                    )
            );

            btnApplyLoan.setText(
                    "Verifikasi Anggota"
            );

        } else if (user.getTunggakanIuran() > 0) {

            tvLoanEligibility.setText(
                    "Tunggakan iuran: "
                            + rupiah(user.getTunggakanIuran())
            );

            tvLoanEligibility.setBackgroundResource(
                    R.drawable.bg_badge_red
            );

            tvLoanEligibility.setTextColor(
                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_error
                    )
            );

            btnApplyLoan.setText(
                    "Lihat Kendala Pengajuan"
            );

        } else {

            tvLoanEligibility.setText(
                    "Akun terverifikasi dan tanpa tunggakan. "
                            + "Kelayakan akhir diperiksa oleh sistem."
            );

            tvLoanEligibility.setBackgroundResource(
                    R.drawable.bg_badge_green
            );

            tvLoanEligibility.setTextColor(
                    ContextCompat.getColor(
                            requireContext(),
                            R.color.kk_success
                    )
            );

            btnApplyLoan.setText("Ajukan Pinjaman");
        }
    }

    // ==============================
    // FILTER PINJAMAN ANGGOTA
    // ==============================

    private void updateLoans(
            String userId,
            List<Loan> allLoans
    ) {

        List<Loan> filtered = new ArrayList<>();

        if (userId != null && allLoans != null) {

            for (Loan loan : allLoans) {

                if (loan != null
                        && userId.equals(loan.getUserId())) {

                    filtered.add(loan);
                }
            }
        }

        adapter.setLoans(filtered);

        tvLoanCount.setText(
                filtered.size() + " Pinjaman"
        );

        layoutEmptyLoans.setVisibility(
                filtered.isEmpty()
                        ? View.VISIBLE
                        : View.GONE
        );

        rvLoans.setVisibility(
                filtered.isEmpty()
                        ? View.GONE
                        : View.VISIBLE
        );
    }

    // ==============================
    // VALIDASI PINJAMAN DEMO
    // ==============================

    private boolean isOwnedActiveLoan(Loan loan) {

        User user =
                repository.getCurrentUser().getValue();

        return loan != null
                && user != null
                && user.getId().equals(loan.getUserId())
                && "AKTIF".equals(loan.getStatus());
    }

    // ==============================
    // KONFIRMASI PENGEMBALIAN DANA
    // ==============================

    private void showPaymentConfirmation(Loan loan) {
        if (paying || !isOwnedActiveLoan(loan)) return;

        double total = loan.getTotalRepayment() > 0
                ? loan.getTotalRepayment()
                : loan.getRemainingAmount();
        double sisa = loan.getRemainingAmount() > 0
                ? loan.getRemainingAmount()
                : total;

        if (Double.isNaN(sisa) || Double.isInfinite(sisa) || sisa <= 0) {
            showMessage("Nominal pengembalian tidak valid.");
            return;
        }

        User user = repository.getCurrentUser().getValue();
        double saldo = user != null ? user.getSaldoAktif() : 0;

        final android.widget.EditText input = new android.widget.EditText(requireContext());
        input.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        input.setHint("Nominal pembayaran");
        input.setText(String.valueOf(Math.round(sisa)));
        input.setSelectAllOnFocus(true);

        int pad = Math.round(18 * getResources().getDisplayMetrics().density);
        android.widget.FrameLayout wadah = new android.widget.FrameLayout(requireContext());
        wadah.setPadding(pad, pad / 2, pad, 0);
        wadah.addView(input);

        String info = "Total tagihan: " + rupiah(total)
                + "\nSudah dibayar: " + rupiah(loan.getPaidAmount())
                + "\nSisa tagihan: " + rupiah(sisa)
                + "\nSaldo KoperasiPay: " + rupiah(saldo)
                + "\n\nIsi nominal sebagian untuk cicilan, atau biarkan penuh untuk pelunasan.";

        new AlertDialog.Builder(requireContext())
                .setTitle("Bayar Pinjaman")
                .setMessage(info)
                .setView(wadah)
                .setNegativeButton("Batal", null)
                .setPositiveButton("Bayar", (dialog, which) -> {
                    String teks = input.getText().toString().trim();
                    double nominal;
                    try {
                        nominal = Double.parseDouble(teks.isEmpty() ? "0" : teks);
                    } catch (Exception error) {
                        nominal = 0;
                    }
                    if (nominal <= 0 || Double.isNaN(nominal) || Double.isInfinite(nominal)) {
                        showMessage("Nominal pembayaran tidak valid.");
                        return;
                    }
                    if (nominal > sisa) {
                        showMessage("Pembayaran gagal: nominal melebihi sisa tagihan.");
                        return;
                    }
                    if (nominal > saldo) {
                        showMessage("Pembayaran gagal: saldo KoperasiPay tidak cukup. Lakukan top up terlebih dahulu.");
                        return;
                    }
                    repayLoan(loan, Math.round(nominal));
                })
                .show();
    }

    private void repayLoan(Loan loan, double nominal) {

        if (paying || !isOwnedActiveLoan(loan)) return;

        paying = true;

        repository.repayLoan(loan.getId(), nominal, (error, info) -> {
            paying = false;

            if (!isAdded()) return;

            if (error != null) {
                showMessage(error);
                return;
            }

            showMessage(info != null && !info.trim().isEmpty()
                    ? info
                    : "Pembayaran pinjaman berhasil.");
        });
    }

    // ==============================
    // SIMULASI KETERLAMBATAN
    // ==============================

    private void simulateOverdue(Loan loan) {

        if (!isOwnedActiveLoan(loan)) return;

        showMessage("Simulasi keterlambatan tidak tersedia pada data produksi.");
    }

    // ==============================
    // HELPER
    // ==============================

    private void showMessage(String message) {

        new AlertDialog.Builder(requireContext())
                .setTitle("Informasi Pinjaman")
                .setMessage(message)
                .setPositiveButton("Mengerti", null)
                .show();
    }

    private String rupiah(double amount) {

        return KoperasiDemoRepository.formatRupiah(amount);
    }
}