package com.example.demokoperasikita.adapter;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.MarketplaceItem;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.button.MaterialButton;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class MarketplaceAdapter extends
        RecyclerView.Adapter<MarketplaceAdapter.ViewHolder> {

    // ========================================
    // INTERFACE CLICK
    // ========================================

    public interface OnItemClickListener {

        void onItemClick(MarketplaceItem item);

        void onCartClick(MarketplaceItem item);

        void onManageClick(MarketplaceItem item);
    }

    private final List<MarketplaceItem> items =
            new ArrayList<>();

    private final OnItemClickListener listener;
    private java.util.Set<String> ownLapakIds = new java.util.HashSet<>();

    // ========================================
    // CONSTRUCTOR
    // ========================================

    public MarketplaceAdapter(
            OnItemClickListener listener
    ) {

        this.listener = listener;
    }

    // ========================================
    // UPDATE DATA
    // ========================================

    public void setOwnLapakIds(java.util.Set<String> ids) {
        ownLapakIds = ids == null ? new java.util.HashSet<>() : ids;
        notifyDataSetChanged();
    }

    public void setItems(
            List<MarketplaceItem> newItems
    ) {

        items.clear();

        if (newItems != null) {

            for (MarketplaceItem item : newItems) {

                if (item != null) {

                    items.add(item);
                }
            }
        }

        notifyDataSetChanged();
    }

    // ========================================
    // CREATE VIEW HOLDER
    // ========================================

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(
            @NonNull ViewGroup parent,
            int viewType
    ) {

        View view = LayoutInflater
                .from(parent.getContext())
                .inflate(
                        R.layout.item_marketplace,
                        parent,
                        false
                );

        return new ViewHolder(view);
    }

    // ========================================
    // BIND DATA PRODUK
    // ========================================

    @Override
    public void onBindViewHolder(
            @NonNull ViewHolder holder,
            int position
    ) {

        MarketplaceItem item = items.get(position);

        boolean milikSendiri = item.getLapakId() != null
                && ownLapakIds.contains(item.getLapakId());

        // FOTO PRODUK

        String imagePath = item.getImageUri();

        if (imagePath != null && !imagePath.trim().isEmpty()) {
            holder.ivMarketPhoto.setVisibility(View.VISIBLE);
            holder.ivMarketCategoryIcon.setVisibility(View.VISIBLE);
            com.example.demokoperasikita.utils.ImageLoader.load(
                    holder.ivMarketPhoto,
                    imagePath,
                    holder.ivMarketCategoryIcon
            );
        } else {
            holder.ivMarketPhoto.setVisibility(View.GONE);
            holder.ivMarketPhoto.setImageDrawable(null);
            holder.ivMarketCategoryIcon.setVisibility(View.VISIBLE);
        }

        // NAMA PRODUK

        holder.tvTitle.setText(
                safeText(
                        item.getTitle(),
                        "Produk Marketplace"
                )
        );

        // DESKRIPSI PRODUK

        holder.tvDescription.setText(
                safeText(
                        item.getDescription(),
                        "Tidak ada deskripsi."
                )
        );

        // INFORMASI PENJUAL

        holder.tvSeller.setText(
                safeText(
                        item.getSellerName(),
                        "Anggota Koperasi"
                )
        );

        // KATEGORI

        String category = safeText(
                item.getCategory(),
                "Lainnya"
        );

        applyCategoryStyle(
                holder,
                category,
                item.getTitle()
        );

        // FESTIVAL KAMPUS

        if (item.isFestivalItem()) {

            holder.tvFestivalBadge.setVisibility(
                    View.VISIBLE
            );

            holder.tvFestivalBadge.setText(
                    "PO Festival"
            );

            holder.tvFestivalBadge
                    .setContentDescription(
                            "PO Festival Kampus, Gratis Sewa Lapak"
                    );

        } else {

            holder.tvFestivalBadge.setVisibility(
                    View.GONE
            );

            holder.tvFestivalBadge
                    .setContentDescription(null);
        }

        // HARGA PRODUK

        String priceText =
                KoperasiDemoRepository.formatRupiah(
                        item.getPrice()
                );

        // PRODUK RENTAL

        String rentalUnit = item.getRentalUnit();

        boolean isRental =
                rentalUnit != null
                        && !rentalUnit.trim().isEmpty();

        if (isRental) {

            priceText += " / "
                    + rentalUnit.toLowerCase(
                    Locale.ROOT
            );

            holder.btnBuy.setText(
                    "Sewa"
            );

        } else {

            holder.btnBuy.setText(
                    "Beli"
            );
        }

        holder.tvPrice.setText(priceText);
        holder.tvStock.setText(
                "Stok " + Math.max(0, item.getStock())
        );

        holder.tvOwnBadge.setVisibility(milikSendiri ? View.VISIBLE : View.GONE);
        holder.btnAddCart.setVisibility(milikSendiri ? View.GONE : View.VISIBLE);

        if (milikSendiri) {
            holder.btnBuy.setText("Kelola");
        }

        // CLICK TOMBOL BELI

        holder.btnBuy.setOnClickListener(v -> {
            if (milikSendiri) {
                if (listener != null) listener.onManageClick(item);
                return;
            }

            dispatchItemClick(holder);
        });

        holder.btnAddCart.setOnClickListener(v -> {

            int cartPosition =
                    holder.getBindingAdapterPosition();

            if (cartPosition == RecyclerView.NO_POSITION
                    || cartPosition >= items.size()) {
                return;
            }

            if (listener != null) {
                listener.onCartClick(items.get(cartPosition));
            }
        });

        // CLICK SELURUH CARD

        holder.itemView.setOnClickListener(v -> {
            if (milikSendiri) {
                if (listener != null) listener.onManageClick(item);
                return;
            }

            dispatchItemClick(holder);
        });
    }

    // ========================================
    // STYLE BERDASARKAN KATEGORI
    // ========================================

    private void applyCategoryStyle(
            ViewHolder holder,
            String category,
            String judul
    ) {

        String normalized = category == null
                ? ""
                : category.trim().toLowerCase(Locale.ROOT);

        String nama = judul == null
                ? ""
                : judul.trim().toLowerCase(Locale.ROOT);

        if (nama.contains("bunga")
                || nama.contains("buket")
                || nama.contains("bouquet")
                || nama.contains("wisuda")
                || normalized.contains("sewa")) {

            holder.tvCategory.setText("Sewa");
            holder.ivMarketCategoryIcon.setImageResource(
                    R.drawable.ic_kk_market_rental);
            return;
        }

        if (nama.contains("fotokopi")
                || nama.contains("foto kopi")
                || nama.contains("cetak")
                || nama.contains("print")
                || normalized.contains("jasa")) {

            holder.tvCategory.setText("Jasa");
            holder.ivMarketCategoryIcon.setImageResource(
                    R.drawable.ic_kk_market_service);
            return;
        }

        if (normalized.contains("makan")
                || normalized.contains("minum")
                || normalized.contains("kuliner")
                || normalized.contains("produk")) {

            holder.tvCategory.setText("Kuliner");
            holder.ivMarketCategoryIcon.setImageResource(
                    R.drawable.ic_kk_market_food);
            return;
        }

        holder.tvCategory.setText(
                category == null || category.trim().isEmpty()
                        ? "Lainnya"
                        : category);
        holder.ivMarketCategoryIcon.setImageResource(
                R.drawable.ic_kk_store);
    }

    // ========================================
    // CLICK HANDLER
    // ========================================

    private void dispatchItemClick(
            ViewHolder holder
    ) {

        int position =
                holder.getBindingAdapterPosition();

        if (position == RecyclerView.NO_POSITION) {

            return;
        }

        if (position >= items.size()) {

            return;
        }

        if (listener != null) {

            listener.onItemClick(
                    items.get(position)
            );
        }
    }

    // ========================================
    // HELPER
    // ========================================

    private String safeText(
            String value,
            String fallback
    ) {

        if (value == null
                || value.trim().isEmpty()) {

            return fallback;
        }

        return value;
    }

    @Override
    public int getItemCount() {

        return items.size();
    }

    // ========================================
    // VIEW HOLDER
    // ========================================

    static class ViewHolder
            extends RecyclerView.ViewHolder {

        ImageView ivMarketCategoryIcon;
        ImageView ivMarketPhoto;

        TextView tvFestivalBadge;
        TextView tvCategory;
        TextView tvTitle;
        TextView tvDescription;
        TextView tvPrice;
        TextView tvSeller;
        TextView tvStock;
        TextView tvOwnBadge;

        MaterialButton btnBuy;
        MaterialButton btnAddCart;

        public ViewHolder(
                @NonNull View itemView
        ) {

            super(itemView);

            ivMarketCategoryIcon =
                    itemView.findViewById(
                            R.id.ivMarketCategoryIcon
                    );

            ivMarketPhoto =
                    itemView.findViewById(
                            R.id.ivMarketPhoto
                    );

            tvFestivalBadge =
                    itemView.findViewById(
                            R.id.tvFestivalBadge
                    );

            tvCategory =
                    itemView.findViewById(
                            R.id.tvCategory
                    );

            tvTitle =
                    itemView.findViewById(
                            R.id.tvTitle
                    );

            tvDescription =
                    itemView.findViewById(
                            R.id.tvDescription
                    );

            tvPrice =
                    itemView.findViewById(
                            R.id.tvPrice
                    );

            tvSeller =
                    itemView.findViewById(
                            R.id.tvSeller
                    );

            tvStock =
                    itemView.findViewById(
                            R.id.tvStock
                    );

            tvOwnBadge =
                    itemView.findViewById(
                            R.id.tvOwnBadge
                    );

            btnBuy =
                    itemView.findViewById(
                            R.id.btnBuy
                    );

            btnAddCart =
                    itemView.findViewById(
                            R.id.btnAddCart
                    );
        }
    }
}