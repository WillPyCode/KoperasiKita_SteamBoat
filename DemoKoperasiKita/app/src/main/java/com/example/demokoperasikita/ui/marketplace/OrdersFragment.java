package com.example.demokoperasikita.ui.marketplace;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.adapter.OrdersAdapter;
import com.example.demokoperasikita.model.Order;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.utils.Konfirmasi;

import com.google.android.material.chip.ChipGroup;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public class OrdersFragment extends Fragment {

    private KoperasiDemoRepository repository;
    private OrdersAdapter adapter;

    private RecyclerView rvOrders;

    private LinearLayout layoutEmptyOrders;

    private TextView tvOrdersEscrowTotal;
    private TextView tvOrdersActiveCount;
    private TextView tvOrdersCompletedCount;

    private TextView tvOrdersSectionTitle;
    private TextView tvOrdersItemCount;

    private TextView tvEmptyOrdersTitle;
    private TextView tvEmptyOrdersDescription;

    private View btnBackMarketplace;

    private ChipGroup chipGroupOrderFilter;

    private View btnCancelAllOrders;

    private final List<Order> allOrders =
            new ArrayList<>();

    private String selectedStatus = "SEMUA";

    private boolean processing = false;
    private boolean confirmationOpen = false;
    private boolean qrisOpen = false;

    private AlertDialog confirmationDialog;

    // CREATE VIEW

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {

        return inflater.inflate(
                R.layout.fragment_orders,
                container,
                false
        );
    }

    @Override
    public void onViewCreated(
            @NonNull View view,
            @Nullable Bundle savedInstanceState
    ) {
        super.onViewCreated(view, savedInstanceState);

        repository =
                KoperasiDemoRepository.getInstance();

        selectedStatus = "SEMUA";

        processing = false;
        confirmationOpen = false;

        allOrders.clear();

        initializeViews(view);

        setupRecyclerView();

        setupFilter();

        setupNavigation(view);

        observeData();
    }

    @Override
    public void onResume() {
        super.onResume();

        if (repository != null) {
            repository.refresh((error, info) -> {
                // Diamkan: data akan tersegarkan otomatis lewat LiveData.
            });
        }
    }

    // INITIALIZE VIEWS

    private void initializeViews(View view) {

        rvOrders = view.findViewById(
                R.id.rvOrders
        );

        layoutEmptyOrders = view.findViewById(
                R.id.layoutEmptyOrders
        );

        tvOrdersEscrowTotal = view.findViewById(
                R.id.tvOrdersEscrowTotal
        );

        tvOrdersActiveCount = view.findViewById(
                R.id.tvOrdersActiveCount
        );

        tvOrdersCompletedCount = view.findViewById(
                R.id.tvOrdersCompletedCount
        );

        tvOrdersSectionTitle = view.findViewById(
                R.id.tvOrdersSectionTitle
        );

        tvOrdersItemCount = view.findViewById(
                R.id.tvOrdersItemCount
        );

        tvEmptyOrdersTitle = view.findViewById(
                R.id.tvEmptyOrdersTitle
        );

        tvEmptyOrdersDescription = view.findViewById(
                R.id.tvEmptyOrdersDescription
        );

        btnBackMarketplace = view.findViewById(
                R.id.btnBackMarketplace
        );

        chipGroupOrderFilter = view.findViewById(
                R.id.chipGroupOrderFilter
        );

        btnCancelAllOrders = view.findViewById(R.id.btnCancelAllOrders);

        if (btnCancelAllOrders != null) {
            btnCancelAllOrders.setOnClickListener(v -> konfirmasiBatalkanSemua());
        }
    }

    // RECYCLER VIEW

    private void setupRecyclerView() {

        rvOrders.setLayoutManager(
                new LinearLayoutManager(
                        requireContext()
                )
        );

        User user =
                repository.getCurrentUser().getValue();

        String userId =
                user != null ? user.getId() : "";

        adapter = new OrdersAdapter(
                userId,
                new OrdersAdapter.OnOrderActionListener() {
                    @Override
                    public void onCompleteClick(Order order) {
                        showCompleteConfirmation(order);
                    }

                    @Override
                    public void onCancelClick(Order order) {
                        showCancelConfirmation(order);
                    }

                    @Override
                    public void onPayClick(Order order) {
                        showQrisDialog(order);
                    }
                }
        );

        rvOrders.setAdapter(adapter);
    }

    // FILTER STATUS

    private void setupFilter() {

        chipGroupOrderFilter.check(
                R.id.chipOrdersAll
        );

        chipGroupOrderFilter
                .setOnCheckedStateChangeListener(
                        (group, checkedIds) -> {

                            if (checkedIds.contains(
                                    R.id.chipOrdersPending
                            )) {

                                selectedStatus =
                                        "DIBAYAR_TERTAHAN";

                            } else if (checkedIds.contains(
                                    R.id.chipOrdersCompleted
                            )) {

                                selectedStatus = "SELESAI";

                            } else {

                                selectedStatus = "SEMUA";
                            }

                            filterAndRenderOrders();
                        }
                );
    }

    // NAVIGATION

    private void setupNavigation(View view) {

        btnBackMarketplace.setOnClickListener(v -> {

            boolean popped =
                    Navigation.findNavController(view)
                            .popBackStack(
                                    R.id.navigation_marketplace,
                                    false
                            );

            if (!popped) {

                Navigation.findNavController(view)
                        .navigate(
                                R.id.navigation_marketplace
                        );
            }
        });
    }

    // OBSERVE DATA

    private void observeData() {

        repository.getCurrentUser().observe(
                getViewLifecycleOwner(),
                user -> {

                    adapter.setCurrentUserId(
                            user != null
                                    ? user.getId()
                                    : ""
                    );

                    updateSummary();

                    filterAndRenderOrders();
                }
        );

        repository.getOrders().observe(
                getViewLifecycleOwner(),
                orders -> {

                    allOrders.clear();

                    if (orders != null) {

                        for (Order order : orders) {

                            if (order != null) {

                                allOrders.add(order);
                            }
                        }
                    }

                    updateSummary();

                    filterAndRenderOrders();
                }
        );
    }

    // RINGKASAN DANA ESCROW

    private void updateSummary() {

        double escrowTotal = 0;

        int activeCount = 0;

        int completedCount = 0;

        User user =
                repository.getCurrentUser().getValue();

        if (user != null) {

            for (Order order : allOrders) {

                String status = order.getStatus();

                if ("DIBAYAR_TERTAHAN".equals(status)
                        || "MENUNGGU_VERIFIKASI".equals(status)) {
                    activeCount++;

                    double total = order.getTotalPrice();

                    if (!Double.isNaN(total)
                            && !Double.isInfinite(total)
                            && total >= 0) {

                        escrowTotal += total;
                    }

                } else if ("SELESAI".equals(status)) {

                    completedCount++;
                }
            }
        }

        tvOrdersEscrowTotal.setText(
                rupiah(escrowTotal)
        );

        tvOrdersActiveCount.setText(
                String.valueOf(activeCount)
        );

        tvOrdersCompletedCount.setText(
                String.valueOf(completedCount)
        );
    }

    // FILTER DAFTAR PESANAN

    private void filterAndRenderOrders() {

        List<Order> filtered = new ArrayList<>();

        User user =
                repository.getCurrentUser().getValue();

        if (user != null) {

            for (Order order : allOrders) {

                if ("SEMUA".equals(selectedStatus)
                        || selectedStatus.equals(order.getStatus())
                        || ("DIBAYAR_TERTAHAN".equals(selectedStatus)
                        && "MENUNGGU_VERIFIKASI".equals(order.getStatus()))) {

                    filtered.add(order);
                }
            }
        }

        adapter.setOrders(filtered);

        if (btnCancelAllOrders != null) {
            boolean ada = false;
            User current = repository.getCurrentUser().getValue();
            String currentId = current != null ? current.getId() : "";

            for (Order order : allOrders) {
                if (order != null
                        && currentId != null
                        && !currentId.isEmpty()
                        && currentId.equals(order.getBuyerId())
                        && order.isBisaDibatalkan()) {
                    ada = true;
                    break;
                }
            }

            btnCancelAllOrders.setVisibility(ada ? View.VISIBLE : View.GONE);
        }

        tvOrdersItemCount.setText(
                filtered.size() + " Pesanan"
        );

        switch (selectedStatus) {

            case "DIBAYAR_TERTAHAN":

                tvOrdersSectionTitle.setText(
                        "Pesanan Aktif"
                );

                break;

            case "SELESAI":

                tvOrdersSectionTitle.setText(
                        "Pesanan Selesai"
                );

                break;

            default:

                tvOrdersSectionTitle.setText(
                        "Daftar Pesanan"
                );

                break;
        }

        boolean empty = filtered.isEmpty();

        rvOrders.setVisibility(
                empty ? View.GONE : View.VISIBLE
        );

        layoutEmptyOrders.setVisibility(
                empty ? View.VISIBLE : View.GONE
        );

        if (empty) {

            if (user == null) {

                tvEmptyOrdersTitle.setText(
                        "Data Anggota Tidak Tersedia"
                );

                tvEmptyOrdersDescription.setText(
                        "Silakan masuk menggunakan akun anggota."
                );

                btnBackMarketplace.setVisibility(
                        View.GONE
                );

            } else if (allOrders.isEmpty()) {

                tvEmptyOrdersTitle.setText(
                        "Belum Ada Pesanan"
                );

                tvEmptyOrdersDescription.setText(
                        "Pesanan dari marketplace "
                                + "akan ditampilkan di sini."
                );

                btnBackMarketplace.setVisibility(
                        View.VISIBLE
                );

            } else {

                tvEmptyOrdersTitle.setText(
                        "Tidak Ada Pesanan"
                );

                tvEmptyOrdersDescription.setText(
                        "Belum ada pesanan dengan status ini."
                );

                btnBackMarketplace.setVisibility(
                        View.GONE
                );
            }
        }
    }

    // AMBIL DATA PESANAN TERBARU

    private Order findCurrentOrder(Order selectedOrder) {

        if (selectedOrder == null
                || selectedOrder.getId() == null) {

            return null;
        }

        List<Order> latestOrders =
                repository.getOrders().getValue();

        if (latestOrders == null) {

            return null;
        }

        for (Order order : latestOrders) {

            if (order != null
                    && Objects.equals(
                    order.getId(),
                    selectedOrder.getId()
            )) {

                return order;
            }
        }

        return null;
    }

    // VALIDASI PEMBELI

    private boolean canCompleteOrder(Order order) {
        User user = repository.getCurrentUser().getValue();

        return user != null
                && user.getId() != null
                && !user.getId().isEmpty()
                && order != null
                && user.getId().equals(order.getBuyerId())
                && "DIBAYAR_TERTAHAN".equals(order.getStatus())
                && order.isBisaDiselesaikan();
    }

    private boolean canCancelOrder(Order order) {
        User user = repository.getCurrentUser().getValue();

        return user != null
                && user.getId() != null
                && !user.getId().isEmpty()
                && order != null
                && user.getId().equals(order.getBuyerId())
                && order.isBisaDibatalkan();
    }

    // DIALOG KONFIRMASI

    private void showCompleteConfirmation(
            Order selectedOrder
    ) {

        if (processing || confirmationOpen) return;

        Order order = findCurrentOrder(selectedOrder);

        if (!canCompleteOrder(order)) {

            showMessage(
                    "Pesanan tidak dapat diselesaikan "
                            + "oleh akun ini."
            );

            return;
        }

        double confirmedTotal = order.getTotalPrice();

        confirmationOpen = true;

        Konfirmasi.tampilkan(
                requireContext(),
                order.isGrup() ? "Terima semua pesanan?" : "Pesanan sudah diterima?",
                "Produk: " + order.getItemTitle()
                        + "\nPenjual: " + order.getSellerName()
                        + "\nTotal escrow: " + rupiah(confirmedTotal)
                        + "\n\nDana escrow akan diteruskan kepada penjual.",
                order.isGrup() ? "Ya, terima semua" : "Ya, diterima",
                false,
                () -> {
                    confirmationOpen = false;
                    confirmationDialog = null;
                    completeOrder(order, confirmedTotal);
                }
        );

        confirmationOpen = false;
    }

    // PROSES PENYELESAIAN PESANAN

    private void completeOrder(
            Order selectedOrder,
            double confirmedTotal
    ) {

        if (processing) return;

        Order order = findCurrentOrder(selectedOrder);

        if (!canCompleteOrder(order)) {

            showMessage(
                    "Status pesanan berubah atau "
                            + "akun tidak memiliki izin."
            );

            return;
        }

        if (Double.compare(
                order.getTotalPrice(),
                confirmedTotal
        ) != 0) {

            showMessage(
                    "Nominal pesanan berubah. "
                            + "Silakan periksa kembali."
            );

            return;
        }

        processing = true;

        repository.completeOrder(order, (error, info) -> {
            processing = false;

            if (!isAdded()) return;

            if (error != null) {
                showMessage(error);
                return;
            }

            showMessage("Pesanan diterima. Dana escrow diteruskan ke penjual.");
        });
    }

    // PEMBATALAN PESANAN

    private void showCancelConfirmation(Order order) {
        if (processing || order == null) return;

        final Order target = findCurrentOrder(order);

        if (!canCancelOrder(target)) {
            showMessage("Pesanan tidak dapat dibatalkan oleh akun ini.");
            return;
        }

        String pesan = target.isGrup()
                ? "Batalkan " + target.getJumlahPesanan()
                        + " pesanan sekaligus? Dana yang ditahan dikembalikan ke KoperasiPay kamu."
                : "Batalkan pesanan ini? Dana yang ditahan dikembalikan ke KoperasiPay kamu.";

        Konfirmasi.tampilkan(
                requireContext(),
                target.isGrup() ? "Batalkan semua pesanan?" : "Batalkan pesanan?",
                pesan,
                "Ya, batalkan",
                true,
                () -> {
                    processing = true;

                    repository.cancelGroupOrder(target, (error, info) -> {
                        processing = false;

                        if (!isAdded()) return;

                        if (error != null) {
                            showMessage(error);
                            return;
                        }

                        showMessage("Pesanan dibatalkan. Dana dikembalikan.");
                    });
                }
        );
    }

    // PEMBAYARAN QRIS

    private void showQrisDialog(Order order) {
        if (order == null || qrisOpen) return;

        qrisOpen = true;

        repository.fetchOrderQris(order, (data, error) -> {
            if (!isAdded()) return;

            if (error != null || data == null) {
                qrisOpen = false;
                showMessage(error != null ? error : "QRIS tidak tersedia.");
                return;
            }

            View view = LayoutInflater.from(requireContext())
                    .inflate(R.layout.dialog_order_qris, null);

            ImageView image = view.findViewById(R.id.ivQrisImage);
            TextView tvTotal = view.findViewById(R.id.tvQrisTotal);
            TextView tvKode = view.findViewById(R.id.tvQrisKode);

            tvTotal.setText(rupiah(data.optDouble("total", order.getTotalPrice())));
            tvKode.setText(data.optString("kode", order.getKode()));

            String dataUrl = data.optString("qrDataUrl", "");
            int comma = dataUrl.indexOf(',');
            String base64 = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;

            try {
                byte[] bytes = android.util.Base64.decode(
                        base64, android.util.Base64.DEFAULT);
                image.setImageBitmap(
                        android.graphics.BitmapFactory.decodeByteArray(
                                bytes, 0, bytes.length));
            } catch (Exception ignored) {
                image.setImageResource(R.drawable.ic_koperasikita_logo);
            }

            AlertDialog dialog = new AlertDialog.Builder(requireContext())
                    .setTitle("Pembayaran QRIS")
                    .setView(view)
                    .setNegativeButton("Tutup", null)
                    .setNeutralButton("Cek Status", null)
                    .create();

            android.os.Handler handler =
                    new android.os.Handler(android.os.Looper.getMainLooper());

            final boolean[] aktif = {true};

            dialog.setOnShowListener(d -> dialog
                    .getButton(android.app.AlertDialog.BUTTON_NEUTRAL)
                    .setOnClickListener(v -> {
                        v.setEnabled(false);

                        repository.isOrderPaid(order, (paid, cekError) -> {
                            v.setEnabled(true);

                            if (!isAdded()) return;

                            if (cekError != null) {
                                showMessage(cekError);
                                return;
                            }

                            if (paid) {
                                aktif[0] = false;
                                handler.removeCallbacksAndMessages(null);
                                dialog.dismiss();
                                repository.refresh((refreshError, info) -> {});
                                showMessage("Pembayaran QRIS diterima.");
                                return;
                            }

                            showMessage("Pembayaran belum diterima. "
                                    + "Selesaikan scan QRIS, lalu cek status lagi.");
                        });
                    }));

            final Runnable cekPembayaran = new Runnable() {
                @Override
                public void run() {
                    if (!aktif[0] || !isAdded()) return;

                    repository.isOrderPaid(order, (paid, cekError) -> {
                        if (!aktif[0] || !isAdded()) return;

                        if (paid) {
                            aktif[0] = false;
                            dialog.dismiss();
                            repository.refresh((refreshError, info) -> {});
                            showMessage("Pembayaran QRIS diterima.");
                            return;
                        }

                        handler.postDelayed(this, 3000);
                    });
                }
            };

            dialog.setOnDismissListener(d -> {
                aktif[0] = false;
                handler.removeCallbacks(cekPembayaran);
                qrisOpen = false;
            });

            dialog.show();
            handler.postDelayed(cekPembayaran, 2500);
        });
    }

    private void konfirmasiBatalkanSemua() {
        int jumlah = 0;

        User current = repository.getCurrentUser().getValue();
        String currentId = current != null ? current.getId() : "";

        for (Order order : allOrders) {
            if (order != null
                    && currentId != null
                    && !currentId.isEmpty()
                    && currentId.equals(order.getBuyerId())
                    && order.isBisaDibatalkan()) {
                jumlah++;
            }
        }

        if (jumlah == 0) {
            showMessage("Tidak ada pesanan yang bisa dibatalkan.");
            return;
        }

        Konfirmasi.tampilkan(
                requireContext(),
                "Batalkan semua pesanan?",
                jumlah + " pesanan akan dibatalkan. Dana yang masih ditahan "
                        + "dikembalikan ke KoperasiPay kamu.",
                "Ya, batalkan semua",
                true,
                () -> repository.cancelAllOrders((error, info) -> {
                    if (!isAdded()) return;

                    if (error != null) {
                        showMessage(error);
                        return;
                    }

                    showMessage("Semua pesanan dibatalkan.");
                })
        );
    }

    // HELPER

    private String rupiah(double amount) {

        return KoperasiDemoRepository.formatRupiah(
                amount
        );
    }

    private void showMessage(String message) {

        if (!isAdded() || getView() == null) return;

        new AlertDialog.Builder(requireContext())

                .setTitle("Informasi Pesanan")

                .setMessage(message)

                .setPositiveButton(
                        "Mengerti",
                        null
                )

                .show();
    }

    @Override
    public void onDestroyView() {

        if (confirmationDialog != null) {

            confirmationDialog.dismiss();
        }

        confirmationDialog = null;

        confirmationOpen = false;

        super.onDestroyView();
    }
}