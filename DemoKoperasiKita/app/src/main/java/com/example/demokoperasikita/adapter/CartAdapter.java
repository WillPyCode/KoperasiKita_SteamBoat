package com.example.demokoperasikita.adapter;

import android.view.LayoutInflater;
import android.view.inputmethod.EditorInfo;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.CartItem;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.utils.ImageLoader;

import com.google.android.material.button.MaterialButton;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class CartAdapter extends RecyclerView.Adapter<RecyclerView.ViewHolder> {

    public interface OnCartActionListener {
        void onQtyChange(CartItem item, int jumlah);
        void onRemove(CartItem item);
        void onCheckoutLapak(String lapakId, String lapakName);
    }

    private static final int TYPE_HEADER = 1;
    private static final int TYPE_ITEM = 2;

    private final List<Object> rows = new ArrayList<>();
    private final OnCartActionListener listener;

    public CartAdapter(OnCartActionListener listener) {
        this.listener = listener;
    }

    public void setItems(List<CartItem> data) {
        rows.clear();

        if (data != null) {
            Map<String, List<CartItem>> grup = new LinkedHashMap<>();

            for (CartItem item : data) {
                if (item == null) continue;

                String key = item.getLapakId() == null || item.getLapakId().isEmpty()
                        ? (item.getLapak() == null ? "lainnya" : item.getLapak())
                        : item.getLapakId();

                grup.computeIfAbsent(key, k -> new ArrayList<>()).add(item);
            }

            for (List<CartItem> items : grup.values()) {
                rows.add(new Group(items));
                rows.addAll(items);
            }
        }

        notifyDataSetChanged();
    }

    @Override
    public int getItemViewType(int position) {
        return rows.get(position) instanceof Group ? TYPE_HEADER : TYPE_ITEM;
    }

    @NonNull
    @Override
    public RecyclerView.ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        if (viewType == TYPE_HEADER) {
            View view = LayoutInflater.from(parent.getContext())
                    .inflate(R.layout.item_cart_group, parent, false);
            return new GroupHolder(view);
        }

        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_cart, parent, false);
        return new ItemHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull RecyclerView.ViewHolder holder, int position) {
        Object row = rows.get(position);

        if (holder instanceof GroupHolder && row instanceof Group) {
            bindGroup((GroupHolder) holder, (Group) row);
        } else if (holder instanceof ItemHolder && row instanceof CartItem) {
            bindItem((ItemHolder) holder, (CartItem) row);
        }
    }

    private void bindGroup(GroupHolder holder, Group group) {
        CartItem first = group.items.get(0);
        int jumlah = 0;
        double total = 0;

        for (CartItem item : group.items) {
            jumlah += item.getJumlah();
            total += item.getSubtotal();
        }

        holder.tvLapak.setText(safe(first.getLapak(), "Lapak"));
        holder.tvInfo.setText(group.items.size() + " produk · "
                + KoperasiDemoRepository.formatRupiah(total));

        final int jumlahFinal = jumlah;

        holder.btnCheckout.setEnabled(jumlahFinal > 0);
        holder.btnCheckout.setAlpha(jumlahFinal > 0 ? 1f : 0.4f);
        holder.btnCheckout.setOnClickListener(v -> {
            if (listener != null) {
                listener.onCheckoutLapak(first.getLapakId(), first.getLapak());
            }
        });
    }

    private void bindItem(ItemHolder holder, CartItem item) {
        String gambar = item.getGambarUrl();

        if (gambar != null && !gambar.trim().isEmpty()) {
            holder.ivPhoto.setVisibility(View.VISIBLE);
            ImageLoader.load(holder.ivPhoto, gambar, holder.ivFallback);
        } else {
            holder.ivPhoto.setVisibility(View.GONE);
            holder.ivPhoto.setImageDrawable(null);
            holder.ivFallback.setVisibility(View.VISIBLE);
        }

        holder.tvName.setText(safe(item.getNama(), "Produk"));
        holder.tvSeller.setText(safe(item.getPenjual(), "Penjual"));
        holder.tvPrice.setText(KoperasiDemoRepository.formatRupiah(item.getHarga()));
        holder.tvSubtotal.setText(KoperasiDemoRepository.formatRupiah(item.getSubtotal()));

        holder.etQty.setOnFocusChangeListener(null);
        holder.etQty.setText(String.valueOf(item.getJumlah()));
        holder.etQty.setSelection(holder.etQty.getText().length());
        holder.etQty.setTextColor(
                item.getJumlah() == 0
                        ? holder.itemView.getContext().getResources().getColor(R.color.kk_placeholder, null)
                        : holder.itemView.getContext().getResources().getColor(R.color.kk_text_primary, null)
        );

        holder.etQty.setOnFocusChangeListener((v, hasFocus) -> {
            if (!hasFocus) simpanQty(holder, item);
        });

        holder.etQty.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                simpanQty(holder, item);
                v.clearFocus();
                return true;
            }

            return false;
        });

        holder.btnMinus.setOnClickListener(v -> {
            if (listener == null) return;

            int qty = bacaQty(holder.etQty, item);
            listener.onQtyChange(item, Math.max(0, qty - 1));
        });

        holder.btnPlus.setOnClickListener(v -> {
            if (listener == null) return;

            int qty = bacaQty(holder.etQty, item);
            listener.onQtyChange(item, Math.min(item.getStok(), qty + 1));
        });

        holder.btnRemove.setOnClickListener(v -> {
            if (listener != null) listener.onRemove(item);
        });
    }

    private int bacaQty(EditText input, CartItem item) {
        String teks = input.getText() == null ? "" : input.getText().toString().trim();

        if (teks.isEmpty()) return 0;

        try {
            return Math.max(0, Math.min(item.getStok(), Integer.parseInt(teks)));
        } catch (Exception error) {
            return item.getJumlah();
        }
    }

    private void simpanQty(ItemHolder holder, CartItem item) {
        int qty = bacaQty(holder.etQty, item);

        holder.etQty.setText(String.valueOf(qty));
        holder.etQty.setSelection(holder.etQty.getText().length());

        if (qty == item.getJumlah()) return;

        if (listener != null) listener.onQtyChange(item, qty);
    }

    private String safe(String value, String fallback) {
        return value == null || value.trim().isEmpty() ? fallback : value;
    }

    @Override
    public int getItemCount() {
        return rows.size();
    }

    private static class Group {
        final List<CartItem> items;

        Group(List<CartItem> items) {
            this.items = items;
        }
    }

    static class GroupHolder extends RecyclerView.ViewHolder {
        TextView tvLapak;
        TextView tvInfo;
        MaterialButton btnCheckout;

        GroupHolder(@NonNull View itemView) {
            super(itemView);
            tvLapak = itemView.findViewById(R.id.tvCartGroupLapak);
            tvInfo = itemView.findViewById(R.id.tvCartGroupInfo);
            btnCheckout = itemView.findViewById(R.id.btnCheckoutLapak);
        }
    }

    static class ItemHolder extends RecyclerView.ViewHolder {
        ImageView ivPhoto;
        ImageView ivFallback;
        TextView tvName;
        TextView tvSeller;
        TextView tvPrice;
        EditText etQty;
        TextView tvSubtotal;

        MaterialButton btnMinus;
        MaterialButton btnPlus;
        MaterialButton btnRemove;

        ItemHolder(@NonNull View itemView) {
            super(itemView);

            ivPhoto = itemView.findViewById(R.id.ivCartPhoto);
            ivFallback = itemView.findViewById(R.id.ivCartFallback);
            tvName = itemView.findViewById(R.id.tvCartName);
            tvSeller = itemView.findViewById(R.id.tvCartSeller);
            tvPrice = itemView.findViewById(R.id.tvCartPrice);
            etQty = itemView.findViewById(R.id.etCartQty);
            tvSubtotal = itemView.findViewById(R.id.tvCartSubtotal);
            btnMinus = itemView.findViewById(R.id.btnCartMinus);
            btnPlus = itemView.findViewById(R.id.btnCartPlus);
            btnRemove = itemView.findViewById(R.id.btnCartRemove);
        }
    }
}
