package com.example.demokoperasikita.adapter;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.Order;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.button.MaterialButton;

import java.util.ArrayList;
import java.util.List;

public class OrdersAdapter extends
        RecyclerView.Adapter<OrdersAdapter.ViewHolder> {

    public interface OnOrderActionListener {

        void onCompleteClick(Order order);

        void onCancelClick(Order order);

        void onPayClick(Order order);
    }

    private final List<Order> orders =
            new ArrayList<>();

    private String currentUserId;

    private final OnOrderActionListener listener;

    public OrdersAdapter(
            String currentUserId,
            OnOrderActionListener listener
    ) {
        this.currentUserId = currentUserId;
        this.listener = listener;
    }

    public void setCurrentUserId(String userId) {
        this.currentUserId = userId;
        notifyDataSetChanged();
    }

    public void setOrders(List<Order> newOrders) {
        orders.clear();

        if (newOrders != null) {
            for (Order order : newOrders) {
                if (order != null) {
                    orders.add(order);
                }
            }
        }

        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(
            @NonNull ViewGroup parent,
            int viewType
    ) {
        View view = LayoutInflater
                .from(parent.getContext())
                .inflate(R.layout.item_order, parent, false);

        return new ViewHolder(view);
    }

    @Override
    public void onBindViewHolder(
            @NonNull ViewHolder holder,
            int position
    ) {
        Order order = orders.get(position);

        boolean isBuyer = currentUserId != null
                && !currentUserId.isEmpty()
                && currentUserId.equals(order.getBuyerId());

        holder.tvOrderId.setText(
                "ID: " + safeText(order.getKode(), order.getId())
        );

        holder.tvOrderRole.setText(
                order.isGrup()
                        ? "Checkout Bersama"
                        : (isBuyer ? "Pembelian Saya" : "Informasi Pesanan")
        );

        holder.tvOrderTitle.setText(
                safeText(order.getItemTitle(), "Pesanan Marketplace")
        );

        String pembeli = safeText(order.getBuyerName(), "-");
        String penjual = safeText(order.getSellerName(), "-");

        holder.tvOrderParties.setText(
                order.isGrup()
                        ? "Penjual: " + penjual
                        : "Pembeli: " + pembeli + "\nPenjual: " + penjual
        );

        holder.tvOrderParties.append(
                "\n" + order.getPengambilan()
                        + " · " + order.getLokasiAmbil()
                        + (order.getJamAmbil() == null || order.getJamAmbil().isEmpty()
                        ? ""
                        : " · " + order.getJamAmbil())
        );

        holder.tvOrderTotal.setText(
                KoperasiDemoRepository.formatRupiah(order.getTotalPrice())
        );

        holder.btnCompleteOrder.setVisibility(View.GONE);
        holder.btnCompleteOrder.setOnClickListener(null);
        holder.btnCancelOrder.setVisibility(View.GONE);
        holder.btnCancelOrder.setOnClickListener(null);

        String status = order.getStatus();

        if ("SELESAI".equals(status)) {
            holder.tvOrderStatus.setText("Selesai");
            holder.tvOrderStatus.setBackgroundResource(R.drawable.bg_badge_green);
            holder.tvOrderStatus.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_success));
            holder.tvOrderEscrowInfo.setText(
                    "Pesanan selesai. Dana telah diteruskan kepada penjual.");
            holder.tvOrderEscrowInfo.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_success));
            return;
        }

        if ("DIBATALKAN".equals(status)) {
            holder.tvOrderStatus.setText("Dibatalkan");
            holder.tvOrderStatus.setBackgroundResource(R.drawable.bg_kk_info);
            holder.tvOrderStatus.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_error));
            holder.tvOrderEscrowInfo.setText(
                    "Pesanan dibatalkan. Dana dikembalikan ke pembeli.");
            holder.tvOrderEscrowInfo.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_text_secondary));
            return;
        }

        if ("MENUNGGU_PEMBAYARAN".equals(status)) {
            holder.tvOrderStatus.setText("Menunggu Pembayaran");
            holder.tvOrderStatus.setBackgroundResource(R.drawable.bg_badge_yellow);
            holder.tvOrderStatus.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_pending));
            holder.tvOrderEscrowInfo.setText(
                    "Selesaikan pembayaran QRIS agar pesanan diproses penjual.");
            holder.tvOrderEscrowInfo.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_pending));

            if (isBuyer) {
                holder.btnCompleteOrder.setText("Bayar QRIS");
                holder.btnCompleteOrder.setBackgroundTintList(
                        ContextCompat.getColorStateList(
                                holder.itemView.getContext(), R.color.kk_teal));
                holder.btnCompleteOrder.setVisibility(View.VISIBLE);
                holder.btnCompleteOrder.setOnClickListener(v -> {
                    if (listener != null) listener.onPayClick(order);
                });
            }
        } else if ("MENUNGGU_VERIFIKASI".equals(status)) {
            holder.tvOrderStatus.setText("Menunggu Verifikasi");
            holder.tvOrderStatus.setBackgroundResource(R.drawable.bg_badge_yellow);
            holder.tvOrderStatus.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_pending));
            holder.tvOrderEscrowInfo.setText(
                    isBuyer
                            ? "Pembayaran sedang diverifikasi penjual. Pesanan belum dapat diterima."
                            : "Menunggu verifikasi pembayaran dari pembeli.");
            holder.tvOrderEscrowInfo.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_pending));
        } else {
            holder.tvOrderStatus.setText("Diproses");
            holder.tvOrderStatus.setBackgroundResource(R.drawable.bg_badge_yellow);
            holder.tvOrderStatus.setTextColor(ContextCompat.getColor(
                    holder.itemView.getContext(), R.color.kk_pending));

            if (isBuyer && order.isBisaDiselesaikan()) {
                holder.tvOrderEscrowInfo.setText(
                        "Dana ditahan dengan aman. Tekan Diterima setelah pesanan sampai.");
                holder.tvOrderEscrowInfo.setTextColor(ContextCompat.getColor(
                        holder.itemView.getContext(), R.color.kk_teal));
                holder.btnCompleteOrder.setText(
                        order.isGrup() ? "Diterima Semua" : "Diterima");
                holder.btnCompleteOrder
                        .setBackgroundTintList(ContextCompat.getColorStateList(
                                holder.itemView.getContext(), R.color.kk_purple));
                holder.btnCompleteOrder.setVisibility(View.VISIBLE);
                holder.btnCompleteOrder.setOnClickListener(v -> {
                    if (listener != null) listener.onCompleteClick(order);
                });
            } else {
                holder.tvOrderEscrowInfo.setText(
                        isBuyer
                                ? "Pesanan sedang diproses penjual."
                                : "Menunggu pembeli mengonfirmasi pesanan.");
                holder.tvOrderEscrowInfo.setTextColor(ContextCompat.getColor(
                        holder.itemView.getContext(), R.color.kk_teal));
            }
        }

        if (isBuyer && order.isBisaDibatalkan()) {
            holder.btnCancelOrder.setText(
                    order.isGrup() ? "Batalkan Semua" : "Batalkan Pesanan");
            holder.btnCancelOrder.setVisibility(View.VISIBLE);
            holder.btnCancelOrder.setOnClickListener(v -> {
                if (listener != null) listener.onCancelClick(order);
            });
        }
    }

    private String safeText(String value, String fallback) {
        return value == null || value.trim().isEmpty() ? fallback : value;
    }

    @Override
    public int getItemCount() {
        return orders.size();
    }

    static class ViewHolder extends RecyclerView.ViewHolder {

        TextView tvOrderId;
        TextView tvOrderRole;
        TextView tvOrderTitle;
        TextView tvOrderStatus;
        TextView tvOrderParties;
        TextView tvOrderTotal;
        TextView tvOrderEscrowInfo;

        MaterialButton btnCompleteOrder;
        MaterialButton btnCancelOrder;

        public ViewHolder(@NonNull View itemView) {
            super(itemView);

            tvOrderId = itemView.findViewById(R.id.tvOrderId);
            tvOrderRole = itemView.findViewById(R.id.tvOrderRole);
            tvOrderTitle = itemView.findViewById(R.id.tvOrderTitle);
            tvOrderStatus = itemView.findViewById(R.id.tvOrderStatus);
            tvOrderParties = itemView.findViewById(R.id.tvOrderParties);
            tvOrderTotal = itemView.findViewById(R.id.tvOrderTotal);
            tvOrderEscrowInfo = itemView.findViewById(R.id.tvOrderEscrowInfo);
            btnCompleteOrder = itemView.findViewById(R.id.btnCompleteOrder);
            btnCancelOrder = itemView.findViewById(R.id.btnCancelOrder);
        }
    }
}
