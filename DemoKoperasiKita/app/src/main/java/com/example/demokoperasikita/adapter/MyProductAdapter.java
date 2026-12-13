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
import com.example.demokoperasikita.utils.ImageLoader;

import com.google.android.material.button.MaterialButton;

import java.util.ArrayList;
import java.util.List;

public class MyProductAdapter extends RecyclerView.Adapter<MyProductAdapter.ViewHolder> {

    public interface OnProductAction {
        void onEdit(MarketplaceItem item);
        void onDelete(MarketplaceItem item);
    }

    private final List<MarketplaceItem> items = new ArrayList<>();
    private final OnProductAction listener;

    public MyProductAdapter(OnProductAction listener) {
        this.listener = listener;
    }

    public void setItems(List<MarketplaceItem> data) {
        items.clear();

        if (data != null) {
            for (MarketplaceItem item : data) {
                if (item != null) items.add(item);
            }
        }

        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_my_product, parent, false);
        return new ViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull ViewHolder holder, int position) {
        MarketplaceItem item = items.get(position);

        if (item.getImageUri() != null && !item.getImageUri().trim().isEmpty()) {
            holder.ivPhoto.setVisibility(View.VISIBLE);
            ImageLoader.load(holder.ivPhoto, item.getImageUri(), holder.ivFallback);
        } else {
            holder.ivPhoto.setVisibility(View.GONE);
            holder.ivPhoto.setImageDrawable(null);
            holder.ivFallback.setVisibility(View.VISIBLE);
        }

        holder.tvName.setText(item.getTitle());
        holder.tvMeta.setText(
                KoperasiDemoRepository.formatRupiah(item.getPrice())
                        + " · Stok " + item.getStock());

        holder.tvStatus.setText("Aktif");
        holder.tvStatus.setBackgroundResource(R.drawable.bg_badge_green);
        holder.tvStatus.setTextColor(
                holder.itemView.getContext().getResources()
                        .getColor(R.color.status_green, null));

        holder.btnEdit.setOnClickListener(v -> {
            if (listener != null) listener.onEdit(item);
        });

        holder.btnDelete.setOnClickListener(v -> {
            if (listener != null) listener.onDelete(item);
        });
    }

    @Override
    public int getItemCount() {
        return items.size();
    }

    static class ViewHolder extends RecyclerView.ViewHolder {
        ImageView ivPhoto;
        ImageView ivFallback;
        TextView tvName;
        TextView tvMeta;
        TextView tvStatus;
        MaterialButton btnEdit;
        MaterialButton btnDelete;

        ViewHolder(@NonNull View itemView) {
            super(itemView);
            ivPhoto = itemView.findViewById(R.id.ivMyProductPhoto);
            ivFallback = itemView.findViewById(R.id.ivMyProductFallback);
            tvName = itemView.findViewById(R.id.tvMyProductName);
            tvMeta = itemView.findViewById(R.id.tvMyProductMeta);
            tvStatus = itemView.findViewById(R.id.tvMyProductStatus);
            btnEdit = itemView.findViewById(R.id.btnEditProduct);
            btnDelete = itemView.findViewById(R.id.btnDeleteProduct);
        }
    }
}
