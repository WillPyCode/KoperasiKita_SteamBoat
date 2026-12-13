package com.example.demokoperasikita.ui.wallet;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.adapter.MutationAdapter;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.example.demokoperasikita.utils.Konfirmasi;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.MultiFormatReader;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import java.io.InputStream;

public class WalletFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private TextView tvWalletBalance;
    private TextView tvWalletDetail;

    private TextView tvWalletEscrow;
    private TextView tvWalletJaminan;
    private TextView tvWalletSimpanan;

    private LinearLayout layoutEmptyWallet;

    private RecyclerView rvMutations;

    private MutationAdapter adapter;

    private final ActivityResultLauncher<String> pilihGambarQris =
            registerForActivityResult(
                    new ActivityResultContracts.GetContent(),
                    uri -> {
                        if (uri != null) prosesScanQris(uri);
                    }
            );

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {

        return inflater.inflate(
                R.layout.fragment_wallet,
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

        view.findViewById(R.id.btnViewAllTransactions)
                .setOnClickListener(v -> {

                    Navigation.findNavController(view)
                            .navigate(
                                    R.id.transactionHistoryFragment
                            );
                });

        repository = KoperasiDemoRepository.getInstance();

        initializeViews(view);

        setupRecyclerView();

        setupNavigation(view);

        observeRepository();
    }

    // =========================================
    // INISIALISASI KOMPONEN
    // =========================================

    private void initializeViews(View view) {

        tvWalletBalance =
                view.findViewById(R.id.tvWalletBalance);

        tvWalletDetail =
                view.findViewById(R.id.tvWalletDetail);

        tvWalletEscrow =
                view.findViewById(R.id.tvWalletEscrow);

        tvWalletJaminan =
                view.findViewById(R.id.tvWalletJaminan);

        tvWalletSimpanan =
                view.findViewById(R.id.tvWalletSimpanan);

        layoutEmptyWallet =
                view.findViewById(R.id.layoutEmptyWallet);

        rvMutations =
                view.findViewById(R.id.rvMutations);
    }

    // =========================================
    // RECYCLER VIEW
    // =========================================

    private void setupRecyclerView() {

        rvMutations.setLayoutManager(

                new LinearLayoutManager(requireContext())
        );

        rvMutations.setNestedScrollingEnabled(false);

        adapter = new MutationAdapter();

        rvMutations.setAdapter(adapter);
    }

    // =========================================
    // NAVIGASI MENU KOPERASIPAY
    // =========================================

    private void setupNavigation(View view) {

        // TOP UP

        view.findViewById(R.id.btnTopUp)
                .setOnClickListener(v -> {

                    navigateIfVerified(
                            view,
                            R.id.topUpFragment
                    );
                });

        // SCAN QRIS
        View btnScan = view.findViewById(R.id.btnScanQris);

        if (btnScan != null) {
            btnScan.setOnClickListener(v -> pilihGambarQris.launch("image/*"));
        }

        // RESIGN belum tersedia sebagai endpoint anggota.
        View btnResign = view.findViewById(R.id.btnResign);

        if (btnResign != null) {
            btnResign.setVisibility(View.GONE);
        }
    }

    private String bacaQr(Bitmap asli) {
        int max = Math.max(asli.getWidth(), asli.getHeight());
        Bitmap bitmap = asli;

        if (max > 1600) {
            float skala = 1600f / max;
            bitmap = Bitmap.createScaledBitmap(
                    asli,
                    Math.max(1, Math.round(asli.getWidth() * skala)),
                    Math.max(1, Math.round(asli.getHeight() * skala)),
                    true
            );
        }

        for (int rotasi = 0; rotasi < 360; rotasi += 90) {
            Bitmap proses;

            if (rotasi == 0) {
                proses = bitmap;
            } else {
                android.graphics.Matrix matrix = new android.graphics.Matrix();
                matrix.postRotate(rotasi);
                proses = Bitmap.createBitmap(
                        bitmap, 0, 0,
                        bitmap.getWidth(), bitmap.getHeight(),
                        matrix,
                        true
                );
            }

            int width = proses.getWidth();
            int height = proses.getHeight();
            int[] pixels = new int[width * height];
            proses.getPixels(pixels, 0, width, 0, 0, width, height);

            RGBLuminanceSource source = new RGBLuminanceSource(width, height, pixels);
            BinaryBitmap binary = new BinaryBitmap(new HybridBinarizer(source));

            try {
                java.util.EnumMap<com.google.zxing.DecodeHintType, Object> hints =
                        new java.util.EnumMap<>(com.google.zxing.DecodeHintType.class);
                hints.put(com.google.zxing.DecodeHintType.TRY_HARDER, Boolean.TRUE);
                hints.put(
                        com.google.zxing.DecodeHintType.POSSIBLE_FORMATS,
                        java.util.Collections.singletonList(com.google.zxing.BarcodeFormat.QR_CODE)
                );

                MultiFormatReader reader = new MultiFormatReader();
                reader.setHints(hints);

                return reader.decodeWithState(binary).getText();
            } catch (Exception ignored) {
                // coba rotasi berikutnya
            } finally {
                new MultiFormatReader().reset();
            }
        }

        return null;
    }

    private void prosesScanQris(Uri uri) {
        try {
            InputStream input = requireContext().getContentResolver().openInputStream(uri);
            Bitmap bitmap = BitmapFactory.decodeStream(input);

            if (input != null) input.close();

            if (bitmap == null) {
                Konfirmasi.tampilkan(requireContext(), "QR tidak terbaca",
                        "Gambar tidak dapat dibuka. Coba pilih tangkapan layar QRIS lain.",
                        "Mengerti", true, null);
                return;
            }

            String isi = bacaQr(bitmap);

            if (isi == null) {
                Konfirmasi.tampilkan(requireContext(), "QR tidak terbaca",
                        "Coba pilih gambar QRIS yang lebih jelas atau lebih besar.",
                        "Mengerti", true, null);
                return;
            }

            Konfirmasi.tampilkan(
                    requireContext(),
                    "Konfirmasi Pembayaran QRIS",
                    "Bayar QRIS ini sekarang dari aplikasi?",
                    "Ya, bayar",
                    false,
                    () -> repository.payScannedQris(isi, (error, info) -> {
                        if (!isAdded()) return;

                        if (error != null) {
                            Konfirmasi.tampilkan(requireContext(), "Pembayaran gagal",
                                    error, "Mengerti", true, null);
                            return;
                        }

                        Konfirmasi.tampilkan(requireContext(), "Pembayaran berhasil",
                                "QRIS berhasil dibayar. Pesananmu sudah diproses penjual.",
                                "Selesai", false, null);
                    })
            );
        } catch (Exception error) {
            Konfirmasi.tampilkan(requireContext(), "QR tidak terbaca",
                    "Pastikan gambar memuat QRIS KoperasiKita dengan jelas.",
                    "Mengerti", true, null);
        }
    }

    // =========================================
    // VALIDASI KYC SEBELUM TRANSAKSI
    // =========================================

    private void navigateIfVerified(
            View view,
            int destination
    ) {

        User user =
                repository.getCurrentUser().getValue();

        if (user == null || !user.isVerified()) {

            showKycRequiredDialog();

        } else {

            Navigation.findNavController(view)
                    .navigate(destination);
        }
    }

    // =========================================
    // OBSERVE DATA REPOSITORY
    // =========================================

    private void observeRepository() {

        repository.getCurrentUser().observe(

                getViewLifecycleOwner(),

                user -> {

                    if (user == null) {

                        clearWalletData();

                        return;
                    }

                    updateWalletData(user);
                }
        );

        // RIWAYAT MUTASI SALDO

        repository.getMutations().observe(

                getViewLifecycleOwner(),

                mutations -> {

                    if (mutations == null) {

                        adapter.setMutations(
                                java.util.Collections.emptyList()
                        );

                        showEmptyState(true);

                        return;
                    }

                    adapter.setMutations(mutations);

                    showEmptyState(
                            mutations.isEmpty()
                    );
                }
        );
    }

    // =========================================
    // UPDATE DATA SALDO
    // =========================================

    private void updateWalletData(User user) {

        // SALDO AKTIF

        tvWalletBalance.setText(

                KoperasiDemoRepository.formatRupiah(
                        user.getSaldoAktif()
                )
        );

        tvWalletDetail.setText(
                "Saldo tersedia untuk transaksi"
        );

        // SALDO ESCROW

        tvWalletEscrow.setText(

                KoperasiDemoRepository.formatRupiah(
                        user.getSaldoTertahan()
                )
        );

        // UANG JAMINAN

        tvWalletJaminan.setText(

                KoperasiDemoRepository.formatRupiah(
                        user.getUangJaminan()
                )
        );

        // SIMPANAN WAJIB

        tvWalletSimpanan.setText(

                KoperasiDemoRepository.formatRupiah(
                        user.getSimpananWajib()
                )
        );
    }

    // =========================================
    // DATA KOSONG
    // =========================================

    private void clearWalletData() {

        tvWalletBalance.setText("—");

        tvWalletDetail.setText(
                "Data saldo tidak tersedia"
        );

        tvWalletEscrow.setText("—");

        tvWalletJaminan.setText("—");

        tvWalletSimpanan.setText("—");
    }

    // =========================================
    // EMPTY STATE RIWAYAT
    // =========================================

    private void showEmptyState(boolean empty) {

        layoutEmptyWallet.setVisibility(

                empty
                        ? View.VISIBLE
                        : View.GONE
        );

        rvMutations.setVisibility(

                empty
                        ? View.GONE
                        : View.VISIBLE
        );
    }

    // =========================================
    // DIALOG VERIFIKASI KYC
    // =========================================

    private void showKycRequiredDialog() {

        new AlertDialog.Builder(requireContext())

                .setTitle("Aktivasi KYC Diperlukan")

                .setMessage(

                        "Fitur Top Up, Tarik Saldo, dan Resign "
                                + "hanya dapat digunakan oleh akun "
                                + "yang telah terverifikasi.\n\n"
                                + "Silakan lengkapi verifikasi "
                                + "identitas terlebih dahulu."
                )

                .setPositiveButton(

                        "Lengkapi KYC",

                        (dialog, which) -> {

                            Navigation.findNavController(
                                    requireView()
                            ).navigate(
                                    R.id.kycVerificationFragment
                            );
                        }
                )

                .setNegativeButton(
                        "Nanti",
                        null
                )

                .show();
    }
}