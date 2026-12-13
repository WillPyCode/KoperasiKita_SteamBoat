package com.example.demokoperasikita.ui.lapak;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.adapter.MyProductAdapter;
import com.example.demokoperasikita.model.MarketplaceItem;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.google.android.material.materialswitch.MaterialSwitch;
import com.google.android.material.textfield.TextInputEditText;

import java.util.List;

public class LapakSayaFragment extends Fragment {

    private KoperasiDemoRepository repository;
    private MyProductAdapter adapter;

    private RecyclerView rvProducts;
    private View layoutEmpty;

    private boolean busy = false;

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {
        return inflater.inflate(R.layout.fragment_lapak_saya, container, false);
    }

    @Override
    public void onViewCreated(
            @NonNull View view,
            @Nullable Bundle savedInstanceState
    ) {
        super.onViewCreated(view, savedInstanceState);

        repository = KoperasiDemoRepository.getInstance();

        rvProducts = view.findViewById(R.id.rvMyProducts);
        layoutEmpty = view.findViewById(R.id.layoutEmptyLapak);

        rvProducts.setLayoutManager(new LinearLayoutManager(requireContext()));

        adapter = new MyProductAdapter(new MyProductAdapter.OnProductAction() {
            @Override
            public void onEdit(MarketplaceItem item) {
                bukaDialogEdit(item);
            }

            @Override
            public void onDelete(MarketplaceItem item) {
                konfirmasiHapus(item);
            }
        });

        rvProducts.setAdapter(adapter);

        view.findViewById(R.id.btnTambahProduk).setOnClickListener(v ->
                Navigation.findNavController(v).navigate(R.id.addItemFragment));

        view.findViewById(R.id.btnBukaLapak).setOnClickListener(v ->
                Navigation.findNavController(v).navigate(R.id.addItemFragment));

        repository.getMyProducts().observe(getViewLifecycleOwner(), this::render);
    }

    private void render(List<MarketplaceItem> products) {
        adapter.setItems(products);

        int jumlah = products == null ? 0 : products.size();
        int stok = 0;

        if (products != null) {
            for (MarketplaceItem item : products) stok += item.getStock();
        }

        String nama = repository.getNamaLapakSaya();

        ((android.widget.TextView) requireView().findViewById(R.id.tvLapakName))
                .setText(nama == null || nama.isEmpty() ? "Lapak Saya" : nama);

        ((android.widget.TextView) requireView().findViewById(R.id.tvLapakSummary))
                .setText(jumlah + " produk · " + stok + " stok");

        boolean kosong = jumlah == 0;
        layoutEmpty.setVisibility(kosong ? View.VISIBLE : View.GONE);
        rvProducts.setVisibility(kosong ? View.GONE : View.VISIBLE);
    }

    private void bukaDialogEdit(MarketplaceItem item) {
        if (busy) return;

        View view = LayoutInflater.from(requireContext())
                .inflate(R.layout.dialog_edit_product, null);

        TextInputEditText etHarga = view.findViewById(R.id.etEditHarga);
        TextInputEditText etStok = view.findViewById(R.id.etEditStok);
        MaterialSwitch switchAktif = view.findViewById(R.id.switchAktif);

        etHarga.setText(String.valueOf(Math.round(item.getPrice())));
        etStok.setText(String.valueOf(item.getStock()));

        AlertDialog dialog = new AlertDialog.Builder(requireContext())
                .setTitle("Atur Produk")
                .setMessage(item.getTitle())
                .setView(view)
                .setNegativeButton("Batal", null)
                .setPositiveButton("Simpan", null)
                .create();

        dialog.setOnShowListener(d -> dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                .setOnClickListener(v -> {
                    String hargaText = etHarga.getText() == null
                            ? "" : etHarga.getText().toString().trim();
                    String stokText = etStok.getText() == null
                            ? "" : etStok.getText().toString().trim();

                    double harga;
                    int stok;

                    try {
                        harga = Double.parseDouble(hargaText);
                        stok = Integer.parseInt(stokText);
                    } catch (Exception error) {
                        Toast.makeText(requireContext(),
                                "Harga dan stok harus berupa angka.",
                                Toast.LENGTH_SHORT).show();
                        return;
                    }

                    if (harga <= 0 || stok < 0) {
                        Toast.makeText(requireContext(),
                                "Harga harus lebih dari 0 dan stok tidak boleh negatif.",
                                Toast.LENGTH_SHORT).show();
                        return;
                    }

                    busy = true;
                    v.setEnabled(false);

                    repository.updateProduct(item, harga, stok, switchAktif.isChecked(),
                            (error, info) -> {
                                busy = false;

                                if (!isAdded()) return;

                                if (error != null) {
                                    v.setEnabled(true);
                                    Toast.makeText(requireContext(), error, Toast.LENGTH_LONG).show();
                                    return;
                                }

                                dialog.dismiss();
                                Toast.makeText(requireContext(), info, Toast.LENGTH_SHORT).show();
                            });
                }));

        dialog.show();
    }

    private void konfirmasiHapus(MarketplaceItem item) {
        com.example.demokoperasikita.utils.Konfirmasi.tampilkan(
                requireContext(),
                "Hapus produk?",
                item.getTitle() + " tidak akan tampil lagi di katalog marketplace.",
                "Ya, hapus",
                true,
                () -> repository.deleteProduct(item.getId(), (error, info) -> {
                    if (error != null && isAdded()) {
                        Toast.makeText(requireContext(), error, Toast.LENGTH_LONG).show();
                    }
                })
        );
    }
}
