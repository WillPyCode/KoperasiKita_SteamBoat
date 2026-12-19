package com.example.demokoperasikita.ui.notification;

import android.content.SharedPreferences;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.utils.WindowInsetsHelper;
import com.google.android.material.appbar.MaterialToolbar;

import java.util.ArrayList;
import java.util.List;

public class NotificationActivity extends AppCompatActivity {

    private KoperasiDemoRepository repository;

    private LinearLayout containerNotifications;
    private LinearLayout layoutEmptyNotification;

    private ScrollView scrollNotification;

    private RadioGroup rgNotificationFilter;
    private TextView tvReadAll;

    private SharedPreferences preferences;

    private String userKey = null;

    private final List<NotificationItem> notifications =
            new ArrayList<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {

        super.onCreate(savedInstanceState);

        setContentView(R.layout.activity_notification);

        // =========================================
        // SAFE AREA PIXEL 10
        // =========================================

        WindowInsetsHelper.apply(
                this,
                R.color.kk_teal_dark,
                false,
                false
        );

        if (getSupportActionBar() != null) {
            getSupportActionBar().hide();
        }

        repository = KoperasiDemoRepository.getInstance();

        preferences = getSharedPreferences(
                "KoperasiNotificationDemo",
                MODE_PRIVATE
        );

        initializeViews();

        setupToolbar();

        setupFilters();

        observeBackendNotifications();
    }

    // =========================================
    // NOTIFIKASI DARI BACKEND
    // =========================================

    private void observeBackendNotifications() {

        repository.getCurrentUser().observe(this, user -> {
            if (user != null) {
                userKey = user.getId();
            }
        });

        repository.getNotifications().observe(this, items -> {

            notifications.clear();

            User user = repository.getCurrentUser().getValue();

            if (user == null) {
                renderNotifications();
                return;
            }

            userKey = user.getId();

            addNotification(
                    "welcome",
                    "Selamat Datang",
                    "Halo, " + user.getNama()
                            + "! Akun koperasi Anda terhubung ke server KoperasiKita.",
                    "Informasi aplikasi",
                    R.drawable.ic_kk_notification
            );

            if (items != null) {
                for (com.example.demokoperasikita.model.AppNotification item : items) {

                    int icon = "danger".equalsIgnoreCase(item.getType())
                            ? R.drawable.ic_warning
                            : R.drawable.ic_kk_notification;

                    addNotification(
                            item.getId(),
                            item.getTitle(),
                            item.getMessage(),
                            "Pembaruan koperasi",
                            icon
                    );
                }
            }

            renderNotifications();
        });
    }

    // =========================================
    // INISIALISASI KOMPONEN
    // =========================================

    private void initializeViews() {

        containerNotifications =
                findViewById(R.id.containerNotifications);

        layoutEmptyNotification =
                findViewById(R.id.layoutEmptyNotification);

        scrollNotification =
                findViewById(R.id.scrollNotification);

        rgNotificationFilter =
                findViewById(R.id.rgNotificationFilter);

        tvReadAll =
                findViewById(R.id.tvReadAll);
    }

    // =========================================
    // TOOLBAR NOTIFIKASI
    // =========================================

    private void setupToolbar() {

        MaterialToolbar toolbar =
                findViewById(R.id.toolbarNotification);

        toolbar.setTitle("Notifikasi");

        toolbar.setNavigationIcon(
                R.drawable.ic_kk_arrow_back
        );

        toolbar.setNavigationIconTint(
                ContextCompat.getColor(
                        this,
                        R.color.kk_white
                )
        );

        toolbar.setNavigationContentDescription(
                "Kembali"
        );

        toolbar.setNavigationOnClickListener(
                v -> finish()
        );
    }

    // =========================================
    // FILTER DAN TANDAI SEMUA DIBACA
    // =========================================

    private void setupFilters() {

        rgNotificationFilter.check(
                R.id.rbNotificationAll
        );

        rgNotificationFilter.setOnCheckedChangeListener(
                (group, checkedId) ->
                        renderNotifications()
        );

        tvReadAll.setOnClickListener(v -> {

            if (userKey == null) return;

            SharedPreferences.Editor editor =
                    preferences.edit();

            for (NotificationItem item : notifications) {

                item.read = true;

                editor.putBoolean(
                        getReadKey(item.id),
                        true
                );
            }

            editor.apply();

            renderNotifications();
        });
    }

    // =========================================
    // AMBIL INFORMASI AKUN DEMO
    // =========================================

    private void observeUser() {

        repository.getCurrentUser().observe(
                this,
                user -> {

                    notifications.clear();

                    if (user == null) {

                        userKey = null;

                        renderNotifications();

                        return;
                    }

                    // IDENTITAS SEMENTARA UNTUK DEMO

                    userKey =
                            user.getNama()
                                    + "_"
                                    + user.getKategori();

                    String status =
                            user.getStatusVerifikasi();

                    // NOTIFIKASI STATUS AKUN

                    if ("TERVERIFIKASI".equals(status)) {

                        addNotification(

                                "kyc_verified",

                                "Verifikasi Akun Berhasil",

                                "Akunmu saat ini sudah "
                                        + "terverifikasi. "
                                        + "Layanan koperasi dapat "
                                        + "digunakan sesuai ketentuan.",

                                "Status akun demo",

                                R.drawable.ic_koperasikita_logo
                        );

                    } else if (
                            "MENUNGGU_VERIFIKASI".equals(status)
                                    || "MENUNGGU_UPGRADE".equals(status)
                    ) {

                        addNotification(

                                "kyc_pending",

                                "Verifikasi Sedang Diproses",

                                "Pengajuan verifikasi akunmu "
                                        + "sedang menunggu pemeriksaan.",

                                "Status akun demo",

                                R.drawable.ic_kk_notification
                        );

                    } else if ("DITOLAK".equals(status)) {

                        addNotification(

                                "kyc_rejected",

                                "Verifikasi Akun Ditolak",

                                "Periksa kembali persyaratan "
                                        + "dan dokumen verifikasi akunmu.",

                                "Status akun demo",

                                R.drawable.ic_warning
                        );

                    } else {

                        addNotification(

                                "kyc_unverified",

                                "Lengkapi Verifikasi Akun",

                                "Tunggu verifikasi pengurus untuk "
                                        + "mengaktifkan layanan koperasi.",

                                "Status akun demo",

                                R.drawable.ic_warning
                        );
                    }

                    // NOTIFIKASI TUNGGAKAN

                    if (user.getTunggakanIuran() > 0) {

                        String tunggakan =
                                KoperasiDemoRepository
                                        .formatRupiah(
                                                user.getTunggakanIuran()
                                        );

                        addNotification(

                                "arrears_" + tunggakan,

                                "Tunggakan Iuran Bulanan",

                                "Terdapat tunggakan iuran sebesar "
                                        + tunggakan
                                        + ". Periksa informasi pada "
                                        + "Dompet KoperasiPay.",

                                "Informasi iuran demo",

                                R.drawable.ic_warning
                        );
                    }

                    // PENGINGAT MAHASISWA

                    if (user.isMahasiswa()) {

                        addNotification(

                                "monthly_reminder",

                                "Pengingat Iuran Bulanan",

                                "Iuran wajib mahasiswa adalah "
                                        + "Rp11.000 per bulan sesuai "
                                        + "ketentuan koperasi.",

                                "Informasi keanggotaan",

                                R.drawable.ic_wallet
                        );
                    }

                    // NOTIFIKASI SELAMAT DATANG

                    addNotification(

                            "welcome",

                            "Selamat Datang!",

                            "Halo, "
                                    + user.getNama()
                                    + "! Terima kasih telah "
                                    + "bergabung dengan KoperasiKita.",

                            "Informasi aplikasi",

                            R.drawable.ic_kk_notification
                    );

                    renderNotifications();
                }
        );
    }

    // =========================================
    // TAMBAHKAN NOTIFIKASI
    // =========================================

    private void addNotification(
            String id,
            String title,
            String message,
            String time,
            int icon
    ) {

        boolean isRead = preferences.getBoolean(
                getReadKey(id),
                false
        );

        notifications.add(

                new NotificationItem(
                        id,
                        title,
                        message,
                        time,
                        icon,
                        isRead
                )
        );
    }

    private String getReadKey(String id) {

        return "read_"
                + userKey
                + "_"
                + id;
    }

    // =========================================
    // TAMPILKAN DAFTAR NOTIFIKASI
    // =========================================

    private void renderNotifications() {

        containerNotifications.removeAllViews();

        int selectedFilter =
                rgNotificationFilter
                        .getCheckedRadioButtonId();

        int displayedCount = 0;

        boolean hasUnread = false;

        for (NotificationItem item : notifications) {

            if (!item.read) {
                hasUnread = true;
            }

            // FILTER BELUM DIBACA

            if (selectedFilter
                    == R.id.rbNotificationUnread
                    && item.read) {

                continue;
            }

            // FILTER SUDAH DIBACA

            if (selectedFilter
                    == R.id.rbNotificationRead
                    && !item.read) {

                continue;
            }

            // BUAT KARTU NOTIFIKASI

            View itemView =
                    LayoutInflater.from(this)
                            .inflate(
                                    R.layout.item_kk_notification,
                                    containerNotifications,
                                    false
                            );

            TextView title =
                    itemView.findViewById(
                            R.id.tvNotificationTitle
                    );

            TextView message =
                    itemView.findViewById(
                            R.id.tvNotificationMessage
                    );

            TextView time =
                    itemView.findViewById(
                            R.id.tvNotificationTime
                    );

            TextView unreadDot =
                    itemView.findViewById(
                            R.id.tvUnreadDot
                    );

            ImageView icon =
                    itemView.findViewById(
                            R.id.ivNotificationIcon
                    );

            title.setText(item.title);

            message.setText(item.message);

            time.setText(item.time);

            icon.setImageResource(item.icon);

            // WARNA KARTU SESUAI STATUS

            if (item.read) {

                itemView.setBackgroundResource(
                        R.drawable.bg_kk_notification_read
                );

                unreadDot.setVisibility(View.GONE);

            } else {

                itemView.setBackgroundResource(
                        R.drawable.bg_kk_notification_unread
                );

                unreadDot.setVisibility(View.VISIBLE);
            }

            // TANDAI DIBACA SAAT DIKLIK

            itemView.setOnClickListener(v -> {

                if (userKey == null) return;

                item.read = true;

                preferences.edit()
                        .putBoolean(
                                getReadKey(item.id),
                                true
                        )
                        .apply();

                renderNotifications();
            });

            containerNotifications.addView(itemView);

            displayedCount++;
        }

        // EMPTY STATE

        if (displayedCount == 0) {

            layoutEmptyNotification.setVisibility(
                    View.VISIBLE
            );

            scrollNotification.setVisibility(
                    View.GONE
            );

        } else {

            layoutEmptyNotification.setVisibility(
                    View.GONE
            );

            scrollNotification.setVisibility(
                    View.VISIBLE
            );
        }

        // AKTIFKAN / NONAKTIFKAN TANDAI SEMUA

        tvReadAll.setEnabled(hasUnread);

        tvReadAll.setAlpha(
                hasUnread ? 1f : 0.4f
        );
    }

    // =========================================
    // MODEL NOTIFIKASI LOKAL
    // =========================================

    private static class NotificationItem {

        String id;
        String title;
        String message;
        String time;

        int icon;

        boolean read;

        NotificationItem(
                String id,
                String title,
                String message,
                String time,
                int icon,
                boolean read
        ) {

            this.id = id;
            this.title = title;
            this.message = message;
            this.time = time;
            this.icon = icon;
            this.read = read;
        }
    }
}