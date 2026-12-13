package com.example.demokoperasikita.adapter;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.TenantRegistration;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class TenantAdapter extends RecyclerView.Adapter<TenantAdapter.ViewHolder> {

    private final List<TenantRegistration> items = new ArrayList<>();

    public void setItems(List<TenantRegistration> data) {
        items.clear();

        if (data != null) {
            for (TenantRegistration item : data) {
                if (item != null) items.add(item);
            }
        }

        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_tenant, parent, false);
        return new ViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull ViewHolder holder, int position) {
        TenantRegistration tenant = items.get(position);

        holder.tvBooth.setText(tenant.getBoothName());
        holder.tvEvent.setText(tenant.getEvent()
                + (tenant.getDate().isEmpty() ? "" : " · " + tenant.getDate()));

        String status = tenant.getStatusLabel();

        if (status == null || status.trim().isEmpty()) {
            status = tenant.getStatus();
            status = status == null ? "-" : status.substring(0, 1).toUpperCase(Locale.ROOT)
                    + status.substring(1);
        }

        holder.tvStatus.setText(status);

        boolean approved = "approved".equalsIgnoreCase(tenant.getStatus());
        boolean rejected = "rejected".equalsIgnoreCase(tenant.getStatus());

        holder.tvStatus.setBackgroundResource(
                approved ? R.drawable.bg_badge_green
                        : rejected ? R.drawable.bg_kk_info
                        : R.drawable.bg_badge_yellow);

        holder.tvStatus.setTextColor(
                holder.itemView.getContext().getResources().getColor(
                        approved ? R.color.status_green
                                : rejected ? R.color.kk_error
                                : R.color.kk_pending, null));

        String note = tenant.getAdminNote();

        if (note != null && !note.trim().isEmpty()) {
            holder.tvNote.setVisibility(View.VISIBLE);
            holder.tvNote.setText("Catatan pengurus: " + note);
        } else {
            holder.tvNote.setVisibility(View.GONE);
        }
    }

    @Override
    public int getItemCount() {
        return items.size();
    }

    static class ViewHolder extends RecyclerView.ViewHolder {
        TextView tvBooth;
        TextView tvStatus;
        TextView tvEvent;
        TextView tvNote;

        ViewHolder(@NonNull View itemView) {
            super(itemView);
            tvBooth = itemView.findViewById(R.id.tvTenantBooth);
            tvStatus = itemView.findViewById(R.id.tvTenantStatus);
            tvEvent = itemView.findViewById(R.id.tvTenantEvent);
            tvNote = itemView.findViewById(R.id.tvTenantNote);
        }
    }
}
