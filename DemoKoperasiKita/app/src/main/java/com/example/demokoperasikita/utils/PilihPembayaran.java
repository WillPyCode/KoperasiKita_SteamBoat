package com.example.demokoperasikita.utils;

import android.app.Dialog;
import android.content.Context;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.LayoutInflater;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.TextView;

import com.example.demokoperasikita.R;

public final class PilihPembayaran {

    public interface OnMetode {
        void onPilih(String metode);
    }

    private PilihPembayaran() {
    }

    public static void tampilkan(
            Context context,
            String judul,
            String pesan,
            OnMetode listener
    ) {
        if (context == null) return;

        Dialog dialog = new Dialog(context);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);

        View view = LayoutInflater.from(context)
                .inflate(R.layout.dialog_pilih_pembayaran, null);

        dialog.setContentView(view);

        if (dialog.getWindow() != null) {
            dialog.getWindow().setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));

            int width = (int) (context.getResources().getDisplayMetrics().widthPixels * 0.9f);

            dialog.getWindow().setLayout(width, WindowManager.LayoutParams.WRAP_CONTENT);
        }

        ((TextView) view.findViewById(R.id.tvPilihJudul)).setText(judul);
        ((TextView) view.findViewById(R.id.tvPilihPesan)).setText(pesan);

        view.findViewById(R.id.cardPayKoperasiPay).setOnClickListener(v -> {
            dialog.dismiss();
            if (listener != null) listener.onPilih("koperasipay");
        });

        view.findViewById(R.id.cardPayQris).setOnClickListener(v -> {
            dialog.dismiss();
            if (listener != null) listener.onPilih("qris");
        });

        view.findViewById(R.id.btnPayBatal).setOnClickListener(v -> dialog.dismiss());

        dialog.show();
    }
}
