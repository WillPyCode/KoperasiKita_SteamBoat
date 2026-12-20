package com.example.demokoperasikita.adapter;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.Mutation;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class MutationAdapter extends
        RecyclerView.Adapter<MutationAdapter.ViewHolder> {

    private final List<Mutation> mutations =
            new ArrayList<>();

    private final SimpleDateFormat dateFormat =
            new SimpleDateFormat(
                    "dd MMM yyyy HH:mm",
                    new Locale("id", "ID")
            );

    // =========================================
    // UPDATE DATA MUTASI
    // =========================================

    public void setMutations(
            List<Mutation> newMutations
    ) {

        mutations.clear();

        if (newMutations != null) {

            mutations.addAll(newMutations);
        }

        notifyDataSetChanged();
    }

    // =========================================
    // BUAT ITEM MUTASI
    // =========================================

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(
            @NonNull ViewGroup parent,
            int viewType
    ) {

        View view =
                LayoutInflater.from(parent.getContext())
                        .inflate(
                                R.layout.item_mutation,
                                parent,
                                false
                        );

        return new ViewHolder(view);
    }

    // =========================================
    // TAMPILKAN DATA MUTASI
    // =========================================

    @Override
    public void onBindViewHolder(
            @NonNull ViewHolder holder,
            int position
    ) {

        Mutation mutation =
                mutations.get(position);

        // DESKRIPSI TRANSAKSI

        holder.tvMutationDesc.setText(
                mutation.getDescription()
        );

        // TANGGAL TRANSAKSI

        holder.tvMutationDate.setText(

                dateFormat.format(

                        new Date(
                                mutation.getTimestamp()
                        )
                )
        );

        // =====================================
        // CEK TIPE TRANSAKSI
        // LOGIKA BAWAAN PROJECT
        // =====================================

        String type =
                mutation.getType();

        boolean isCredit =

                "TOPUP".equals(type)

                        || "ESCROW_RELEASE".equals(type)

                        || "LOAN_DISBURSE".equals(type);

        // FORMAT NOMINAL

        String prefix =
                isCredit ? "+ " : "- ";

        String amount =
                prefix
                        + KoperasiDemoRepository.formatRupiah(
                        mutation.getAmount()
                );

        holder.tvMutationAmount.setText(amount);

        // =====================================
        // WARNA DAN IKON TRANSAKSI
        // =====================================

        if (isCredit) {

            applyCreditStyle(holder);

        } else {

            applyDebitStyle(holder);
        }
    }

    // =========================================
    // TRANSAKSI MASUK
    // =========================================

    private void applyCreditStyle(
            ViewHolder holder
    ) {

        int greenColor =
                ContextCompat.getColor(
                        holder.itemView.getContext(),
                        R.color.kk_success
                );

        // IKON

        holder.ivMutationIcon.setImageResource(
                R.drawable.ic_kk_mutation_in
        );

        // BACKGROUND IKON

        holder.ivMutationIcon.setBackgroundResource(
                R.drawable.bg_kk_mutation_credit
        );

        // WARNA NOMINAL

        holder.tvMutationAmount.setTextColor(
                greenColor
        );

        // JENIS TRANSAKSI

        holder.tvMutationType.setText(
                "Saldo Masuk"
        );

        holder.tvMutationType.setTextColor(
                greenColor
        );
    }

    // =========================================
    // TRANSAKSI KELUAR
    // =========================================

    private void applyDebitStyle(
            ViewHolder holder
    ) {

        int redColor =
                ContextCompat.getColor(
                        holder.itemView.getContext(),
                        R.color.kk_error
                );

        // IKON

        holder.ivMutationIcon.setImageResource(
                R.drawable.ic_kk_mutation_out
        );

        // BACKGROUND IKON

        holder.ivMutationIcon.setBackgroundResource(
                R.drawable.bg_kk_mutation_debit
        );

        // WARNA NOMINAL

        holder.tvMutationAmount.setTextColor(
                redColor
        );

        // JENIS TRANSAKSI

        holder.tvMutationType.setText(
                "Saldo Keluar"
        );

        holder.tvMutationType.setTextColor(
                redColor
        );
    }

    // =========================================
    // JUMLAH ITEM
    // =========================================

    @Override
    public int getItemCount() {

        return mutations.size();
    }

    // =========================================
    // VIEW HOLDER
    // =========================================

    static class ViewHolder extends
            RecyclerView.ViewHolder {

        ImageView ivMutationIcon;

        TextView tvMutationDesc;

        TextView tvMutationDate;

        TextView tvMutationAmount;

        TextView tvMutationType;

        public ViewHolder(
                @NonNull View itemView
        ) {

            super(itemView);

            ivMutationIcon =
                    itemView.findViewById(
                            R.id.ivMutationIcon
                    );

            tvMutationDesc =
                    itemView.findViewById(
                            R.id.tvMutationDesc
                    );

            tvMutationDate =
                    itemView.findViewById(
                            R.id.tvMutationDate
                    );

            tvMutationAmount =
                    itemView.findViewById(
                            R.id.tvMutationAmount
                    );

            tvMutationType =
                    itemView.findViewById(
                            R.id.tvMutationType
                    );
        }
    }
}