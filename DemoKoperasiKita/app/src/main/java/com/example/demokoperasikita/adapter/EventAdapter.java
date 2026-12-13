package com.example.demokoperasikita.adapter;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ProgressBar;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.EventItem;

import com.google.android.material.button.MaterialButton;

import java.util.ArrayList;
import java.util.List;

public class EventAdapter extends RecyclerView.Adapter<EventAdapter.ViewHolder> {

    public interface OnRegisterListener {
        void onRegister(EventItem event);
    }

    private final List<EventItem> items = new ArrayList<>();
    private final OnRegisterListener listener;

    public EventAdapter(OnRegisterListener listener) {
        this.listener = listener;
    }

    public void setItems(List<EventItem> data) {
        items.clear();

        if (data != null) {
            for (EventItem item : data) {
                if (item != null) items.add(item);
            }
        }

        notifyDataSetChanged();
    }

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_event, parent, false);
        return new ViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull ViewHolder holder, int position) {
        EventItem event = items.get(position);

        holder.tvTitle.setText(event.getTitle());
        holder.tvDate.setText(
                (event.getDateLabel().isEmpty() ? event.getDate() : event.getDateLabel())
                        + (event.getLocation().isEmpty() ? "" : " · " + event.getLocation()));

        holder.tvDesc.setText(
                event.getDescription().isEmpty()
                        ? "Ayo ikut meramaikan event koperasi kampus."
                        : event.getDescription());

        int quota = Math.max(0, event.getQuota());
        int terisi = Math.max(0, event.getTenantCount());
        int persen = quota > 0 ? Math.min(100, (terisi * 100) / quota) : 0;

        holder.progress.setProgress(persen);
        holder.tvQuota.setText(
                quota > 0
                        ? terisi + " / " + quota + " tenant"
                        : terisi + " tenant terdaftar");

        boolean penuh = quota > 0 && terisi >= quota;
        boolean aktif = event.isActive() && !penuh;

        holder.tvStatus.setText(
                !event.isActive() ? "Ditutup" : (penuh ? "Penuh" : "Dibuka"));

        holder.tvStatus.setBackgroundResource(
                aktif ? R.drawable.bg_badge_green : R.drawable.bg_badge_yellow);

        holder.tvStatus.setTextColor(
                holder.itemView.getContext().getResources().getColor(
                        aktif ? R.color.status_green : R.color.kk_pending, null));

        holder.btnDaftar.setEnabled(aktif);
        holder.btnDaftar.setAlpha(aktif ? 1f : 0.45f);
        holder.btnDaftar.setText(penuh ? "Kuota Penuh" : "Daftar Tenant");
        holder.btnDaftar.setOnClickListener(v -> {
            if (listener != null && aktif) listener.onRegister(event);
        });
    }

    @Override
    public int getItemCount() {
        return items.size();
    }

    static class ViewHolder extends RecyclerView.ViewHolder {
        TextView tvTitle;
        TextView tvStatus;
        TextView tvDate;
        TextView tvDesc;
        TextView tvQuota;
        ProgressBar progress;
        MaterialButton btnDaftar;

        ViewHolder(@NonNull View itemView) {
            super(itemView);
            tvTitle = itemView.findViewById(R.id.tvEventTitle);
            tvStatus = itemView.findViewById(R.id.tvEventStatus);
            tvDate = itemView.findViewById(R.id.tvEventDate);
            tvDesc = itemView.findViewById(R.id.tvEventDesc);
            tvQuota = itemView.findViewById(R.id.tvEventQuota);
            progress = itemView.findViewById(R.id.progressEvent);
            btnDaftar = itemView.findViewById(R.id.btnDaftarTenant);
        }
    }
}
