package com.example.demokoperasikita.ui.marketplace;

import android.os.Bundle;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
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
import androidx.recyclerview.widget.GridLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.adapter.MarketplaceAdapter;
import com.example.demokoperasikita.model.MarketplaceItem;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.google.android.material.chip.ChipGroup;

import java.util.ArrayList;
import java.util.List;

public class MarketplaceFragment extends Fragment {

    private KoperasiDemoRepository repository;
    private MarketplaceAdapter adapter;
    private List<MarketplaceItem> allItems = new ArrayList<>();
    private String selectedCategory = "Semua";
    private String keyword = "";
    private View layoutEmpty;
    private TextView tvCartBadge;
    private EditText etSearch;

    @Nullable
    @Override
    public View onCreateView(@NonNull LayoutInflater inflater, @Nullable ViewGroup container, @Nullable Bundle savedInstanceState) {
        return inflater.inflate(R.layout.fragment_marketplace, container, false);
    }

    @Override
    public void onViewCreated(@NonNull View view, @Nullable Bundle savedInstanceState) {
        super.onViewCreated(view, savedInstanceState);
        repository = KoperasiDemoRepository.getInstance();

        RecyclerView rvMarketplace = view.findViewById(R.id.rvMarketplace);
        rvMarketplace.setLayoutManager(
                new GridLayoutManager(requireContext(), 2)
        );

        layoutEmpty = view.findViewById(R.id.layoutEmptyMarket);
        tvCartBadge = view.findViewById(R.id.tvCartBadge);
        etSearch = view.findViewById(R.id.etSearch);

        adapter = new MarketplaceAdapter(new MarketplaceAdapter.OnItemClickListener() {
            @Override
            public void onItemClick(MarketplaceItem item) {
                handleItemClicked(item);
            }

            @Override
            public void onCartClick(MarketplaceItem item) {
                tambahKeKeranjang(item);
            }

            @Override
            public void onManageClick(MarketplaceItem item) {
                Navigation.findNavController(requireView())
                        .navigate(R.id.lapakSayaFragment);
            }
        });
        rvMarketplace.setAdapter(adapter);

        etSearch.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
                keyword = s == null ? "" : s.toString().trim().toLowerCase();
                filterAndRenderItems();
            }

            @Override
            public void afterTextChanged(Editable s) {
            }
        });

        ChipGroup chipGroup = view.findViewById(R.id.chipGroupCategory);
        chipGroup.setOnCheckedStateChangeListener((group, checkedIds) -> {
            if (checkedIds.contains(R.id.chipProduk)) selectedCategory = "Kuliner";
            else if (checkedIds.contains(R.id.chipJasa)) selectedCategory = "Jasa";
            else if (checkedIds.contains(R.id.chipRental)) selectedCategory = "Sewa";
            else selectedCategory = "Semua";

            filterAndRenderItems();
        });

        view.findViewById(R.id.btnMyOrders).setOnClickListener(v ->
                Navigation.findNavController(view).navigate(R.id.ordersFragment)
        );

        view.findViewById(R.id.btnOpenCart).setOnClickListener(v ->
                Navigation.findNavController(view).navigate(R.id.navigation_cart)
        );

        repository.getCart().observe(getViewLifecycleOwner(), items -> {
            int jumlah = 0;

            if (items != null) {
                for (com.example.demokoperasikita.model.CartItem item : items) {
                    jumlah += item.getJumlah();
                }
            }

            tvCartBadge.setVisibility(jumlah > 0 ? View.VISIBLE : View.GONE);
            tvCartBadge.setText(jumlah > 99 ? "99+" : String.valueOf(jumlah));
        });

        view.findViewById(R.id.fabAddItem).setOnClickListener(v -> {
            User currentUser = repository.getCurrentUser().getValue();
            if (currentUser == null || !currentUser.isVerified()) {
                showKycRequiredDialog();
            } else {
                Navigation.findNavController(view).navigate(R.id.addItemFragment);
            }
        });

        repository.getMarketplaceItems().observe(getViewLifecycleOwner(), items -> {
            allItems = (items != null) ? items : new ArrayList<>();
            filterAndRenderItems();
        });
    }

    private void filterAndRenderItems() {
        List<MarketplaceItem> filtered = new ArrayList<>();

        for (MarketplaceItem item : allItems) {
            boolean cocokKategori = "Semua".equals(selectedCategory)
                    || selectedCategory.equalsIgnoreCase(kategoriTampil(item));

            if (!cocokKategori) continue;

            if (!keyword.isEmpty()) {
                String gabungan = (item.getTitle() + " " + item.getDescription()
                        + " " + item.getSellerName() + " " + item.getCategory())
                        .toLowerCase();

                if (!gabungan.contains(keyword)) continue;
            }

            filtered.add(item);
        }

        adapter.setItems(filtered);

        java.util.Set<String> own = new java.util.HashSet<>();

        for (MarketplaceItem item : allItems) {
            if (repository.isLapakSaya(item.getLapakId())) {
                own.add(item.getLapakId());
            }
        }

        adapter.setOwnLapakIds(own);

        if (layoutEmpty != null) {
            layoutEmpty.setVisibility(filtered.isEmpty() ? View.VISIBLE : View.GONE);
        }
    }

    /** Kategori ringkas yang dipakai chip di aplikasi. */
    private String kategoriTampil(MarketplaceItem item) {
        String nama = item.getTitle() == null ? "" : item.getTitle().toLowerCase();
        String kategori = item.getCategory() == null ? "" : item.getCategory().toLowerCase();

        if (nama.contains("bunga") || nama.contains("buket")
                || nama.contains("bouquet") || nama.contains("wisuda")
                || kategori.contains("sewa")) {
            return "Sewa";
        }

        if (nama.contains("fotokopi") || nama.contains("foto kopi")
                || nama.contains("print") || nama.contains("cetak")
                || kategori.contains("jasa")) {
            return "Jasa";
        }

        if (kategori.contains("makan") || kategori.contains("minum")
                || kategori.contains("kuliner") || kategori.contains("produk")) {
            return "Kuliner";
        }

        return "Lainnya";
    }

    private void tambahKeKeranjang(MarketplaceItem item) {
        User currentUser = repository.getCurrentUser().getValue();

        if (currentUser == null || !currentUser.isVerified()) {
            showKycRequiredDialog();
            return;
        }

        repository.addToCart(item.getId(), 1, (error, info) -> {
            if (!isAdded()) return;

            if (error != null) {
                Toast.makeText(requireContext(), error, Toast.LENGTH_SHORT).show();
                return;
            }

            Toast.makeText(requireContext(),
                    item.getTitle() + " masuk keranjang.",
                    Toast.LENGTH_SHORT).show();
        });
    }

    private void handleItemClicked(MarketplaceItem item) {
        User currentUser = repository.getCurrentUser().getValue();
        if (currentUser == null || !currentUser.isVerified()) {
            showKycRequiredDialog();
            return;
        }

        if (item.getRentalUnit() != null && !item.getRentalUnit().isEmpty()) {
            showRentalDurationDialog(item);
        } else {
            showCheckoutConfirmDialog(item, 1);
        }
    }

    private void showRentalDurationDialog(MarketplaceItem item) {
        final EditText inputDuration = new EditText(requireContext());
        inputDuration.setHint("Masukkan durasi (" + item.getRentalUnit().toLowerCase() + ")");
        inputDuration.setInputType(InputType.TYPE_CLASS_NUMBER);
        inputDuration.setPadding(40, 30, 40, 30);

        new AlertDialog.Builder(requireContext())
                .setTitle("Sewa Alat P2P: " + item.getTitle())
                .setMessage("Masukkan jumlah durasi sewa (" + item.getRentalUnit() + ") seharga " + KoperasiDemoRepository.formatRupiah(item.getPrice()) + "/" + item.getRentalUnit().toLowerCase() + ":")
                .setView(inputDuration)
                .setPositiveButton("Lanjut Pembayaran", (dialog, which) -> {
                    String val = inputDuration.getText().toString().trim();
                    int duration = val.isEmpty() ? 1 : Integer.parseInt(val);
                    showCheckoutConfirmDialog(item, duration);
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    private void showCheckoutConfirmDialog(MarketplaceItem item, int rentalDuration) {
        new AlertDialog.Builder(requireContext())
                .setTitle("Metode Pengambilan")
                .setItems(new String[]{
                        "Ambil di lapak (Gedung A)",
                        "COD / ketemuan"
                }, (dialog, which) -> {
                    if (which == 0) {
                        showPaymentDialog(
                                item,
                                rentalDuration,
                                "Ambil di lapak",
                                "Gedung A",
                                "08:00 - 16:00"
                        );
                    } else {
                        mintaDetailCod(item, rentalDuration);
                    }
                })
                .setNegativeButton("Batal", null)
                .show();
    }

    private void mintaDetailCod(MarketplaceItem item, int rentalDuration) {
        LinearLayout container = new LinearLayout(requireContext());
        container.setOrientation(LinearLayout.VERTICAL);

        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        container.setPadding(pad, pad / 2, pad, 0);

        EditText etLokasi = new EditText(requireContext());
        etLokasi.setHint("Lokasi ketemuan (contoh: Gazebo Teknik)");
        etLokasi.setInputType(InputType.TYPE_CLASS_TEXT);
        container.addView(etLokasi);

        EditText etJam = new EditText(requireContext());
        etJam.setHint("Jam ketemuan (08:00 - 16:00)");
        etJam.setInputType(InputType.TYPE_CLASS_DATETIME);
        container.addView(etJam);

        AlertDialog dialog = new AlertDialog.Builder(requireContext())
                .setTitle("Detail COD")
                .setMessage("Isi lokasi dan jam ketemuan. Jam operasional 08:00 - 16:00.")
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
                        etLokasi.requestFocus();
                        return;
                    }

                    if (!jam.matches("^([01]?\\d|2[0-3]):[0-5]\\d$")) {
                        etJam.setError("Format jam HH:MM");
                        etJam.requestFocus();
                        return;
                    }

                    int menit = Integer.parseInt(jam.split(":")[0]) * 60
                            + Integer.parseInt(jam.split(":")[1]);

                    if (menit < 8 * 60 || menit > 16 * 60) {
                        etJam.setError("Jam harus antara 08:00 dan 16:00");
                        etJam.requestFocus();
                        return;
                    }

                    dialog.dismiss();
                    showPaymentDialog(
                            item,
                            rentalDuration,
                            "COD / ketemuan",
                            lokasi,
                            jam
                    );
                }));

        dialog.show();
    }

    private void showPaymentDialog(
            MarketplaceItem item,
            int rentalDuration,
            String pengambilan,
            String lokasi,
            String jam
    ) {
        int qty = (rentalDuration > 0) ? rentalDuration : 1;
        double totalPrice = item.getPrice() * qty;

        String msg = "Rincian Transaksi Marketplace:\n"
                + "Item: " + item.getTitle() + "\n"
                + "Penjual: " + item.getSellerName() + "\n"
                + "Total Bayar: " + KoperasiDemoRepository.formatRupiah(totalPrice) + "\n"
                + "Pengambilan: " + pengambilan + "\n"
                + "Lokasi: " + lokasi + "\n"
                + "Jam: " + jam + "\n\n"
                + "Dana ditahan di escrow sampai kamu menekan Diterima.";

        new AlertDialog.Builder(requireContext())
                .setTitle("Konfirmasi Checkout")
                .setMessage(msg)
                .setPositiveButton("KoperasiPay", (dialog, which) ->
                        checkout(item, rentalDuration, "koperasipay", pengambilan, lokasi, jam))
                .setNeutralButton("QRIS", (dialog, which) ->
                        checkout(item, rentalDuration, "qris", pengambilan, lokasi, jam))
                .setNegativeButton("Batal", null)
                .show();
    }

    private void checkout(
            MarketplaceItem item,
            int quantity,
            String metode,
            String pengambilan,
            String lokasi,
            String jam
    ) {
        repository.buyMarketplaceItem(
                item,
                quantity,
                metode,
                pengambilan,
                lokasi,
                jam,
                (error, info) -> {
                    if (!isAdded()) return;

                    if (error != null) {
                        Toast.makeText(requireContext(), error, Toast.LENGTH_LONG).show();
                        return;
                    }

                    Toast.makeText(requireContext(), info, Toast.LENGTH_LONG).show();
                    Navigation.findNavController(requireView()).navigate(R.id.ordersFragment);
                }
        );
    }

    private void showKycRequiredDialog() {
        new AlertDialog.Builder(requireContext())
                .setTitle("Aktivasi KYC Diperlukan")
                .setMessage("Fitur Marketplace (Beli, Sewa, & Buka Lapak) hanya dapat digunakan oleh anggota yang telah terverifikasi KYC. Silakan selesaikan verifikasi dokumen terlebih dahulu.")
                .setPositiveButton("Lengkapi KYC", (dialog, which) -> {
                    Navigation.findNavController(requireView()).navigate(R.id.kycVerificationFragment);
                })
                .setNegativeButton("Nanti", null)
                .show();
    }
}
