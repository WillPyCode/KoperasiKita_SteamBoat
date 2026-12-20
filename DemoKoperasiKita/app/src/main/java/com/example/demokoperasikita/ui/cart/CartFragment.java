package com.example.demokoperasikita.ui.cart;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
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
import com.example.demokoperasikita.adapter.CartAdapter;
import com.example.demokoperasikita.model.CartItem;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.utils.Konfirmasi;
import com.example.demokoperasikita.utils.NavUtils;
import com.example.demokoperasikita.utils.PilihPembayaran;

import java.util.List;

public class CartFragment extends Fragment {

    private KoperasiDemoRepository repository;
    private CartAdapter adapter;

    private RecyclerView rvCart;
    private LinearLayout layoutEmpty;
    private View cardSummary;
    private View btnClear;
    private TextView tvSubtitle;
    private TextView tvTotal;
    private TextView tvCount;

    private boolean busy = false;

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {
        return inflater.inflate(R.layout.fragment_cart, container, false);
    }

    @Override
    public void onViewCreated(
            @NonNull View view,
            @Nullable Bundle savedInstanceState
    ) {
        super.onViewCreated(view, savedInstanceState);

        repository = KoperasiDemoRepository.getInstance();

        rvCart = view.findViewById(R.id.rvCart);
        layoutEmpty = view.findViewById(R.id.layoutEmptyCart);
        cardSummary = view.findViewById(R.id.cardCartSummary);
        btnClear = view.findViewById(R.id.btnClearCart);
        tvSubtitle = view.findViewById(R.id.tvCartSubtitle);
        tvTotal = view.findViewById(R.id.tvCartTotal);
        tvCount = view.findViewById(R.id.tvCartCount);

        rvCart.setLayoutManager(new LinearLayoutManager(requireContext()));

        adapter = new CartAdapter(new CartAdapter.OnCartActionListener() {
            @Override
            public void onQtyChange(CartItem item, int jumlah) {
                if (busy) return;

                if (jumlah < 0) return;

                if (jumlah > item.getStok()) {
                    Toast.makeText(requireContext(),
                            "Stok hanya " + item.getStok() + ".", Toast.LENGTH_SHORT).show();
                    return;
                }

                busy = true;
                repository.updateCartQty(item.getId(), jumlah, (error, info) -> {
                    busy = false;
                    if (error != null && isAdded()) {
                        Toast.makeText(requireContext(), error, Toast.LENGTH_SHORT).show();
                    }
                });
            }

            @Override
            public void onRemove(CartItem item) {
                konfirmasiHapus(item);
            }

            @Override
            public void onCheckoutLapak(String lapakId, String lapakName) {
                pilihPembayaran(lapakId, lapakName);
            }
        });

        rvCart.setAdapter(adapter);

        view.findViewById(R.id.btnCartBelanja).setOnClickListener(v ->
                NavUtils.navigateToTopLevel(
                        Navigation.findNavController(v),
                        R.id.navigation_marketplace
                ));

        view.findViewById(R.id.btnCheckoutCart).setOnClickListener(v -> pilihPembayaran());

        btnClear.setOnClickListener(v -> konfirmasiKosongkan());

        repository.getCart().observe(getViewLifecycleOwner(), this::render);
    }

    private void render(List<CartItem> items) {
        int jumlah = 0;
        double total = 0;

        if (items != null) {
            for (CartItem item : items) {
                jumlah += item.getJumlah();
                total += item.getSubtotal();
            }
        }

        adapter.setItems(items);

        boolean kosong = items == null || items.isEmpty();

        layoutEmpty.setVisibility(kosong ? View.VISIBLE : View.GONE);
        rvCart.setVisibility(kosong ? View.GONE : View.VISIBLE);
        cardSummary.setVisibility(kosong ? View.GONE : View.VISIBLE);
        btnClear.setVisibility(kosong ? View.GONE : View.VISIBLE);

        tvSubtitle.setText(
                kosong
                        ? "Belanja dari beberapa lapak sekaligus"
                        : items.size() + " produk dari "
                        + hitungLapak(items) + " lapak");

        tvTotal.setText(KoperasiDemoRepository.formatRupiah(total));
        tvCount.setText(jumlah + " item");
    }

    private int hitungLapak(List<CartItem> items) {
        java.util.HashSet<String> lapak = new java.util.HashSet<>();

        for (CartItem item : items) {
            lapak.add(item.getLapakId() == null ? "" : item.getLapakId());
        }

        return Math.max(1, lapak.size());
    }

    private void konfirmasiHapus(CartItem item) {
        Konfirmasi.tampilkan(
                requireContext(),
                "Hapus item?",
                item.getNama() + " akan dihapus dari keranjang.",
                "Ya, hapus",
                true,
                () -> repository.removeCartItem(item.getId(), (error, info) -> {
                    if (error != null && isAdded()) {
                        Toast.makeText(requireContext(), error, Toast.LENGTH_SHORT).show();
                    }
                })
        );
    }

    private void konfirmasiKosongkan() {
        Konfirmasi.tampilkan(
                requireContext(),
                "Kosongkan keranjang?",
                "Semua produk akan dihapus dari keranjang.",
                "Ya, kosongkan",
                true,
                () -> {
                    List<CartItem> items = repository.getCart().getValue();

                    if (items == null || items.isEmpty()) return;

                    for (CartItem item : new java.util.ArrayList<>(items)) {
                        repository.removeCartItem(item.getId(), (error, info) -> {
                        });
                    }
                }
        );
    }

    private void pilihPembayaran() {
        pilihPembayaran("", "");
    }

    private void pilihPembayaran(String lapakId, String lapakName) {
        if (busy) return;

        List<CartItem> items = repository.getCart().getValue();

        if (items == null || items.isEmpty()) {
            Toast.makeText(requireContext(), "Keranjang masih kosong.", Toast.LENGTH_SHORT).show();
            return;
        }

        int aktif = 0;

        for (CartItem item : items) {
            if (item.getJumlah() > 0) aktif++;
        }

        if (aktif == 0) {
            Toast.makeText(requireContext(),
                    "Jumlah semua produk masih 0. Tambahkan jumlah dulu.",
                    Toast.LENGTH_LONG).show();
            return;
        }

        boolean satuan = lapakId != null && !lapakId.isEmpty();
        String judul = satuan
                ? "Checkout " + (lapakName == null || lapakName.isEmpty() ? "lapak ini" : lapakName)
                : "Checkout Semua";

        String pesan = satuan
                ? "Bayar produk dari lapak ini saja. Produk lapak lain tetap di keranjang."
                : "Bayar seluruh produk dari " + hitungLapak(items) + " lapak dalam satu transaksi?";

        new AlertDialog.Builder(requireContext())
                .setTitle("Metode Pengambilan")
                .setItems(new String[]{
                        "Ambil di lapak (Gedung A)",
                        "COD / ketemuan"
                }, (dialog, which) -> {
                    if (which == 0) {
                        PilihPembayaran.tampilkan(
                                requireContext(),
                                judul,
                                pesan,
                                metode -> checkout(
                                        satuan,
                                        lapakId,
                                        metode,
                                        "Ambil di lapak",
                                        "Gedung A",
                                        "08:00 - 16:00"
                                )
                        );
                    } else {
                        mintaDetailCod(satuan, lapakId, judul, pesan);
                    }
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    private void mintaDetailCod(
            boolean satuan,
            String lapakId,
            String judul,
            String pesan
    ) {
        LinearLayout container = new LinearLayout(requireContext());
        container.setOrientation(LinearLayout.VERTICAL);

        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        container.setPadding(pad, pad / 2, pad, 0);

        EditText etLokasi = new EditText(requireContext());
        etLokasi.setHint("Lokasi ketemuan");
        container.addView(etLokasi);

        EditText etJam = new EditText(requireContext());
        etJam.setHint("Jam (08:00 - 16:00)");
        container.addView(etJam);

        AlertDialog dialog = new AlertDialog.Builder(requireContext())
                .setTitle("Detail COD")
                .setView(container)
                .setPositiveButton("Lanjut", null)
                .setNegativeButton("Batal", null)
                .create();

        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                .setOnClickListener(v -> {
                    String lokasi = etLokasi.getText().toString().trim();
                    String jam = etJam.getText().toString().trim();

                    if (lokasi.isEmpty()) {
                        etLokasi.setError("Lokasi wajib diisi");
                        return;
                    }

                    if (!jam.matches("^([01]?\\d|2[0-3]):[0-5]\\d$")) {
                        etJam.setError("Format jam HH:MM");
                        return;
                    }

                    int menit = Integer.parseInt(jam.split(":")[0]) * 60
                            + Integer.parseInt(jam.split(":")[1]);

                    if (menit < 8 * 60 || menit > 16 * 60) {
                        etJam.setError("Jam 08:00 - 16:00");
                        return;
                    }

                    dialog.dismiss();

                    PilihPembayaran.tampilkan(
                            requireContext(),
                            judul,
                            pesan,
                            metode -> checkout(
                                    satuan,
                                    lapakId,
                                    metode,
                                    "COD / ketemuan",
                                    lokasi,
                                    jam
                            )
                    );
                }));

        dialog.show();
    }

    private void checkout(
            boolean satuan,
            String lapakId,
            String metode,
            String pengambilan,
            String lokasi,
            String jam
    ) {
        busy = true;

        KoperasiDemoRepository.ResultCallback callback = (error, info) -> {
            busy = false;

            if (!isAdded()) return;

            if (error != null) {
                Toast.makeText(requireContext(), error, Toast.LENGTH_LONG).show();
                return;
            }

            Toast.makeText(requireContext(), info, Toast.LENGTH_LONG).show();

            if (getView() != null) {
                Navigation.findNavController(getView()).navigate(R.id.ordersFragment);
            }
        };

        if (satuan) {
            repository.checkoutLapakCart(lapakId, metode, pengambilan, lokasi, jam, callback);
        } else {
            repository.checkoutAllCart(metode, pengambilan, lokasi, jam, callback);
        }
    }
}
