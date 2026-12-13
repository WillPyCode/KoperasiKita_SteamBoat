package com.example.demokoperasikita.adapter;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.Loan;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.button.MaterialButton;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class LoansAdapter extends
        RecyclerView.Adapter<LoansAdapter.LoanViewHolder> {

    private final List<Loan> loans = new ArrayList<>();

    private final OnLoanActionListener listener;

    private final SimpleDateFormat dateFormat =
            new SimpleDateFormat(
                    "dd MMM yyyy",
                    new Locale("id", "ID")
            );

    private final NumberFormat numberFormat =
            NumberFormat.getNumberInstance(
                    new Locale("id", "ID")
            );

    // =====================================
    // LISTENER
    // =====================================

    public interface OnLoanActionListener {

        void onPayInstallment(Loan loan);

        void onSimulateOverdue(Loan loan);
    }

    public LoansAdapter(
            OnLoanActionListener listener
    ) {

        this.listener = listener;

        numberFormat.setMaximumFractionDigits(4);
    }

    // =====================================
    // UPDATE DATA
    // =====================================

    public void setLoans(List<Loan> data) {

        loans.clear();

        if (data != null) {

            loans.addAll(data);
        }

        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public LoanViewHolder onCreateViewHolder(
            @NonNull ViewGroup parent,
            int viewType
    ) {

        View view = LayoutInflater
                .from(parent.getContext())
                .inflate(
                        R.layout.item_loan,
                        parent,
                        false
                );

        return new LoanViewHolder(view);
    }

    // =====================================
    // TAMPILKAN DATA PINJAMAN
    // =====================================

    @Override
    public void onBindViewHolder(
            @NonNull LoanViewHolder holder,
            int position
    ) {

        Loan loan = loans.get(position);

        holder.tvLoanTierTitle.setText(
                "Pinjaman Tier " + loan.getTier()
        );

        holder.tvLoanSummary.setText(
                "Tenor " + loan.getTenorMonths()
                        + " bulan"
        );

        holder.tvLoanRemaining.setText(
                formatRupiah(
                        loan.getRemainingAmount()
                )
        );

        holder.tvLoanOriginalAmount.setText(
                formatRupiah(
                        loan.getAmount()
                )
        );

        holder.tvLoanTenor.setText(
                loan.getTenorMonths() + " bulan"
        );

        holder.tvLoanInterest.setText(
                numberFormat.format(
                        loan.getInterestRate() * 100
                ) + "%"
        );

        holder.tvLoanInstallment.setText(
                formatRupiah(
                        loan.getMonthlyInstallment()
                )
        );

        // =================================
        // JATUH TEMPO
        // =================================

        holder.tvLoanDueInfo.setText(
                "Jatuh tempo: "
                        + formatDate(
                        loan.getDueDate()
                )
        );

        holder.tvLoanGracePeriod.setText(
                "Masa tenggang: "
                        + formatDate(
                        loan.getGracePeriodEndDate()
                )
        );

        // =================================
        // DENDA
        // =================================

        double fine = loan.getAccumulatedFine();

        holder.tvLoanFineAmount.setText(
                formatRupiah(fine)
        );

        holder.tvLoanFineCap.setText(
                "Batas maksimal: "
                        + formatRupiah(
                        loan.getMaxFineCapAmount()
                )
        );

        if (loan.getDaysOverdue() > 0) {

            holder.tvLoanFineInfo.setText(
                    "Terlambat "
                            + loan.getDaysOverdue()
                            + " hari"
            );

        } else {

            holder.tvLoanFineInfo.setText(
                    "Tidak ada keterlambatan"
            );
        }

        // =================================
        // ESTIMASI PEMBAYARAN
        // =================================

        double installment = Math.min(
                loan.getMonthlyInstallment(),
                loan.getRemainingAmount()
        );

        double totalPayment = installment + fine;

        boolean validPayment =
                !Double.isNaN(totalPayment)
                        && !Double.isInfinite(totalPayment)
                        && installment >= 0
                        && fine >= 0
                        && totalPayment > 0;

        holder.tvLoanNextPayment.setText(
                validPayment
                        ? formatRupiah(totalPayment)
                        : "—"
        );

        // =================================
        // RESET KOMPONEN RECYCLERVIEW
        // =================================

        holder.layoutLoanActions.setVisibility(
                View.GONE
        );

        holder.layoutLoanNextPayment.setVisibility(
                View.GONE
        );

        holder.btnPayInstallment.setEnabled(false);

        holder.btnPayInstallment.setOnClickListener(
                null
        );

        holder.btnSimulateOverdue.setOnClickListener(
                null
        );

        // =================================
        // STATUS PINJAMAN
        // =================================

        String status = loan.getStatus();

        if (status == null) {

            status = "";
        }

        switch (status) {

            case "AKTIF":

                applyStatus(
                        holder,
                        "Aktif",
                        R.drawable.bg_badge_green,
                        R.color.kk_success
                );

                holder.tvLoanStatusDescription.setText(
                        "Pinjaman aktif. Kembalikan dana dari saldo KoperasiPay."
                );

                holder.layoutLoanActions.setVisibility(
                        View.GONE
                );

                holder.layoutLoanNextPayment.setVisibility(
                        View.VISIBLE
                );

                holder.btnPayInstallment.setEnabled(
                        validPayment
                );

                holder.btnPayInstallment.setOnClickListener(
                        v -> {

                            int currentPosition =
                                    holder.getBindingAdapterPosition();

                            if (listener != null
                                    && currentPosition
                                    != RecyclerView.NO_POSITION) {

                                listener.onPayInstallment(
                                        loans.get(currentPosition)
                                );
                            }
                        }
                );

                holder.btnSimulateOverdue.setOnClickListener(
                        v -> {

                            int currentPosition =
                                    holder.getBindingAdapterPosition();

                            if (listener != null
                                    && currentPosition
                                    != RecyclerView.NO_POSITION) {

                                listener.onSimulateOverdue(
                                        loans.get(currentPosition)
                                );
                            }
                        }
                );

                break;

            case "MENUNGGU_PERSETUJUAN":

                applyStatus(
                        holder,
                        "Menunggu",
                        R.drawable.bg_badge_yellow,
                        R.color.kk_pending
                );

                holder.tvLoanStatusDescription.setText(
                        "Pengajuan menunggu persetujuan pengurus. "
                                + "persetujuan Admin."
                );

                break;

            case "LUNAS":

                applyStatus(
                        holder,
                        "Lunas",
                        R.drawable.bg_badge_green,
                        R.color.kk_success
                );

                holder.tvLoanStatusDescription.setText(
                        "Pinjaman telah dilunasi."
                );

                break;

            case "DITOLAK":

                applyStatus(
                        holder,
                        "Ditolak",
                        R.drawable.bg_badge_red,
                        R.color.kk_error
                );

                holder.tvLoanStatusDescription.setText(
                        "Pengajuan belum disetujui."
                );

                break;

            default:

                applyStatus(
                        holder,
                        status.isEmpty()
                                ? "Tidak diketahui"
                                : status.replace("_", " "),
                        R.drawable.bg_badge_yellow,
                        R.color.kk_pending
                );

                holder.tvLoanStatusDescription.setText(
                        "Status mengikuti data sistem."
                );

                break;
        }

        // Tampilan data nyata: sembunyikan bagian khusus data lama.
        holder.tvLoanTierTitle.setText("Pinjaman Dana Darurat");
        holder.tvLoanSummary.setText(
                "Status: " + holder.tvLoanStatusBadge.getText()
        );
        holder.tvLoanTenor.setText(
                formatRupiah(loan.getInterestAmount())
        );
        holder.tvLoanInterest.setText(
                formatRupiah(Math.max(0, loan.getAmount() - loan.getInterestAmount()))
        );

        holder.layoutLoanActions.setVisibility(View.GONE);
        holder.layoutLoanNextPayment.setVisibility(View.GONE);
        holder.tvLoanGracePeriod.setVisibility(View.GONE);
        holder.tvLoanFineCap.setVisibility(View.GONE);
        holder.tvLoanFineInfo.setVisibility(View.GONE);

        if (holder.tvLoanFineAmount.getParent() instanceof View) {
            ((View) holder.tvLoanFineAmount.getParent()).setVisibility(View.GONE);
        }

        if (holder.tvLoanInstallment.getParent() instanceof View) {
            ((View) holder.tvLoanInstallment.getParent()).setVisibility(View.GONE);
        }
    }

    // =====================================
    // WARNA STATUS
    // =====================================

    private void applyStatus(
            LoanViewHolder holder,
            String text,
            int background,
            int color
    ) {

        holder.tvLoanStatusBadge.setText(text);

        holder.tvLoanStatusBadge.setBackgroundResource(
                background
        );

        holder.tvLoanStatusBadge.setTextColor(
                ContextCompat.getColor(
                        holder.itemView.getContext(),
                        color
                )
        );
    }

    // =====================================
    // FORMAT TANGGAL
    // =====================================

    private String formatDate(long timestamp) {

        if (timestamp <= 0) {

            return "Belum tersedia";
        }

        return dateFormat.format(
                new Date(timestamp)
        );
    }

    // =====================================
    // FORMAT RUPIAH
    // =====================================

    private String formatRupiah(double amount) {

        return KoperasiDemoRepository.formatRupiah(
                amount
        );
    }

    @Override
    public int getItemCount() {

        return loans.size();
    }

    // =====================================
    // VIEW HOLDER
    // =====================================

    public static class LoanViewHolder
            extends RecyclerView.ViewHolder {

        TextView tvLoanTierTitle;
        TextView tvLoanSummary;
        TextView tvLoanStatusBadge;

        TextView tvLoanRemaining;
        TextView tvLoanOriginalAmount;
        TextView tvLoanTenor;
        TextView tvLoanInterest;
        TextView tvLoanInstallment;

        TextView tvLoanDueInfo;
        TextView tvLoanGracePeriod;

        TextView tvLoanFineAmount;
        TextView tvLoanFineCap;
        TextView tvLoanFineInfo;

        TextView tvLoanNextPayment;
        TextView tvLoanStatusDescription;

        LinearLayout layoutLoanNextPayment;
        LinearLayout layoutLoanActions;

        MaterialButton btnPayInstallment;
        MaterialButton btnSimulateOverdue;

        public LoanViewHolder(
                @NonNull View itemView
        ) {

            super(itemView);

            tvLoanTierTitle =
                    itemView.findViewById(
                            R.id.tvLoanTierTitle
                    );

            tvLoanSummary =
                    itemView.findViewById(
                            R.id.tvLoanSummary
                    );

            tvLoanStatusBadge =
                    itemView.findViewById(
                            R.id.tvLoanStatusBadge
                    );

            tvLoanRemaining =
                    itemView.findViewById(
                            R.id.tvLoanRemaining
                    );

            tvLoanOriginalAmount =
                    itemView.findViewById(
                            R.id.tvLoanOriginalAmount
                    );

            tvLoanTenor =
                    itemView.findViewById(
                            R.id.tvLoanTenor
                    );

            tvLoanInterest =
                    itemView.findViewById(
                            R.id.tvLoanInterest
                    );

            tvLoanInstallment =
                    itemView.findViewById(
                            R.id.tvLoanInstallment
                    );

            tvLoanDueInfo =
                    itemView.findViewById(
                            R.id.tvLoanDueInfo
                    );

            tvLoanGracePeriod =
                    itemView.findViewById(
                            R.id.tvLoanGracePeriod
                    );

            tvLoanFineAmount =
                    itemView.findViewById(
                            R.id.tvLoanFineAmount
                    );

            tvLoanFineCap =
                    itemView.findViewById(
                            R.id.tvLoanFineCap
                    );

            tvLoanFineInfo =
                    itemView.findViewById(
                            R.id.tvLoanFineInfo
                    );

            tvLoanNextPayment =
                    itemView.findViewById(
                            R.id.tvLoanNextPayment
                    );

            tvLoanStatusDescription =
                    itemView.findViewById(
                            R.id.tvLoanStatusDescription
                    );

            layoutLoanNextPayment =
                    itemView.findViewById(
                            R.id.layoutLoanNextPayment
                    );

            layoutLoanActions =
                    itemView.findViewById(
                            R.id.layoutLoanActions
                    );

            btnPayInstallment =
                    itemView.findViewById(
                            R.id.btnPayInstallment
                    );

            btnSimulateOverdue =
                    itemView.findViewById(
                            R.id.btnSimulateOverdue
                    );
        }
    }
}