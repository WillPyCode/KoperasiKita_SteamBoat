package com.example.demokoperasikita.utils;

import android.app.Dialog;
import android.content.Context;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.view.LayoutInflater;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.TextView;

import com.example.demokoperasikita.R;
import com.google.android.material.button.MaterialButton;

/**
 * Dialog konfirmasi bergaya aplikasi KoperasiKita (rounded, hijau).
 */
public final class Konfirmasi {

    private Konfirmasi() {
    }

    public static void tampilkan(
            Context context,
            String title,
            String message,
            String confirmLabel,
            boolean danger,
            Runnable onConfirm
    ) {
        if (context == null) return;

        Dialog dialog = new Dialog(context);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);

        View view = LayoutInflater.from(context)
                .inflate(R.layout.dialog_konfirmasi, null);

        dialog.setContentView(view);

        if (dialog.getWindow() != null) {
            dialog.getWindow().setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));

            int width = (int) (context.getResources().getDisplayMetrics().widthPixels * 0.9f);

            dialog.getWindow().setLayout(width, WindowManager.LayoutParams.WRAP_CONTENT);
        }

        TextView tvTitle = view.findViewById(R.id.konfirmasiTitle);
        TextView tvMessage = view.findViewById(R.id.konfirmasiMessage);
        View iconWrap = view.findViewById(R.id.konfirmasiIconWrap);
        ImageView icon = view.findViewById(R.id.konfirmasiIcon);
        MaterialButton btnCancel = view.findViewById(R.id.btnKonfirmasiBatal);
        MaterialButton btnOk = view.findViewById(R.id.btnKonfirmasiYa);

        tvTitle.setText(title);
        tvMessage.setText(message);

        if (confirmLabel != null && !confirmLabel.trim().isEmpty()) {
            btnOk.setText(confirmLabel);
        }

        if (danger) {
            iconWrap.setBackgroundResource(R.drawable.bg_icon_circle_red);
            icon.setImageResource(R.drawable.ic_warning);
            icon.setColorFilter(context.getResources().getColor(R.color.kk_error, null));
            btnOk.setBackgroundTintList(
                    context.getResources().getColorStateList(R.color.kk_error, null));
        }

        btnCancel.setOnClickListener(v -> dialog.dismiss());

        btnOk.setOnClickListener(v -> {
            dialog.dismiss();

            if (onConfirm != null) onConfirm.run();
        });

        dialog.setCanceledOnTouchOutside(true);
        dialog.show();
    }
}
