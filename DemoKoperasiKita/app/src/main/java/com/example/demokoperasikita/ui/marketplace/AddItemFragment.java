package com.example.demokoperasikita.ui.marketplace;

import android.content.Context;
import android.net.Uri;
import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.InputMethodManager;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioGroup;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import androidx.navigation.Navigation;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.button.MaterialButton;
import com.google.android.material.textfield.TextInputLayout;

import java.util.Objects;

public class AddItemFragment extends Fragment {

    private KoperasiDemoRepository repository;

    private EditText etItemTitle;
    private EditText etItemDesc;
    private EditText etItemPrice;

    private TextInputLayout tilItemTitle;
    private TextInputLayout tilItemDesc;
    private TextInputLayout tilItemPrice;

    private RadioGroup rgCategory;

    private CheckBox cbIsFestival;

    private MaterialButton btnPickProductImage;
    private MaterialButton btnSubmitAddItem;
    private MaterialButton btnCancelAddItem;

    private ImageView ivProductImagePreview;
    private ImageView btnRemoveProductImage;

    private LinearLayout layoutProductImagePlaceholder;

    private TextView tvProductImageStatus;
    private TextView tvItemCategoryInfo;
    private TextView tvItemPriceLabel;
    private TextView tvRentalUnitInfo;
    private TextView tvFestivalInfo;

    private Uri productImageUri;

    private boolean submitting = false;

    private AlertDialog activeDialog;

    // ========================================
    // IMAGE PICKER
    // ========================================

    private final ActivityResultLauncher<String>
            pickImageLauncher = registerForActivityResult(

            new ActivityResultContracts.GetContent(),

            uri -> {

                if (uri != null) {

                    productImageUri = uri;

                    if (getView() != null) {

                        updateImagePreview();
                    }
                }
            }
    );

    // ========================================
    // CREATE VIEW
    // ========================================

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {

        return inflater.inflate(
                R.layout.fragment_add_item,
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

        submitting = false;

        initializeViews(view);

        setupImagePicker();

        setupCategory();

        setupFestival();

        setupButtons();

        observeCurrentUser();

        updateImagePreview();

        updateCategoryInformation();

        updateFestivalInformation();
    }

    // ========================================
    // INITIALIZE VIEW
    // ========================================

    private void initializeViews(View view) {

        etItemTitle = view.findViewById(
                R.id.etItemTitle
        );

        etItemDesc = view.findViewById(
                R.id.etItemDesc
        );

        etItemPrice = view.findViewById(
                R.id.etItemPrice
        );

        tilItemTitle = view.findViewById(
                R.id.tilItemTitle
        );

        tilItemDesc = view.findViewById(
                R.id.tilItemDesc
        );

        tilItemPrice = view.findViewById(
                R.id.tilItemPrice
        );

        rgCategory = view.findViewById(
                R.id.rgCategory
        );

        cbIsFestival = view.findViewById(
                R.id.cbIsFestival
        );

        btnPickProductImage = view.findViewById(
                R.id.btnPickProductImage
        );

        btnSubmitAddItem = view.findViewById(
                R.id.btnSubmitAddItem
        );

        btnCancelAddItem = view.findViewById(
                R.id.btnCancelAddItem
        );

        ivProductImagePreview = view.findViewById(
                R.id.ivProductImagePreview
        );

        btnRemoveProductImage = view.findViewById(
                R.id.btnRemoveProductImage
        );

        layoutProductImagePlaceholder =
                view.findViewById(
                        R.id.layoutProductImagePlaceholder
                );

        tvProductImageStatus = view.findViewById(
                R.id.tvProductImageStatus
        );

        tvItemCategoryInfo = view.findViewById(
                R.id.tvItemCategoryInfo
        );

        tvItemPriceLabel = view.findViewById(
                R.id.tvItemPriceLabel
        );

        tvRentalUnitInfo = view.findViewById(
                R.id.tvRentalUnitInfo
        );

        tvFestivalInfo = view.findViewById(
                R.id.tvFestivalInfo
        );
    }

    // ========================================
    // FOTO PRODUK
    // ========================================

    private void setupImagePicker() {

        btnPickProductImage.setOnClickListener(v -> {

            if (submitting) return;

            hideKeyboard();

            pickImageLauncher.launch("image/*");
        });

        btnRemoveProductImage.setOnClickListener(v -> {

            if (submitting) return;

            productImageUri = null;

            updateImagePreview();
        });
    }

    private void updateImagePreview() {

        if (productImageUri != null) {

            try {

                ivProductImagePreview.setImageURI(null);

                ivProductImagePreview.setImageURI(
                        productImageUri
                );

                if (ivProductImagePreview.getDrawable()
                        == null) {

                    throw new IllegalStateException(
                            "Foto tidak dapat dibaca"
                    );
                }

                ivProductImagePreview.setVisibility(
                        View.VISIBLE
                );

                layoutProductImagePlaceholder
                        .setVisibility(View.GONE);

                btnRemoveProductImage.setVisibility(
                        View.VISIBLE
                );

                btnPickProductImage.setText(
                        "Ganti Foto Produk"
                );

                btnPickProductImage
                        .setStrokeColorResource(
                                R.color.kk_success
                        );

                tvProductImageStatus.setText(
                        "Foto produk berhasil dipilih."
                );

                return;

            } catch (RuntimeException e) {

                productImageUri = null;

                Toast.makeText(
                        requireContext(),
                        "Foto tidak dapat ditampilkan.",
                        Toast.LENGTH_SHORT
                ).show();
            }
        }

        ivProductImagePreview.setImageURI(null);

        ivProductImagePreview.setVisibility(
                View.GONE
        );

        layoutProductImagePlaceholder.setVisibility(
                View.VISIBLE
        );

        btnRemoveProductImage.setVisibility(
                View.GONE
        );

        btnPickProductImage.setText(
                "Pilih Foto Produk"
        );

        btnPickProductImage.setStrokeColorResource(
                R.color.kk_teal
        );

        tvProductImageStatus.setText(
                "Foto produk bersifat opsional."
        );
    }

    // ========================================
    // KATEGORI PRODUK
    // ========================================

    private void setupCategory() {

        if (rgCategory.getCheckedRadioButtonId() == -1) {

            rgCategory.check(R.id.rbCatProduk);
        }

        rgCategory.setOnCheckedChangeListener(
                (group, checkedId) ->

                        updateCategoryInformation()
        );
    }

    private void updateCategoryInformation() {

        int checkedId =
                rgCategory.getCheckedRadioButtonId();

        tvRentalUnitInfo.setVisibility(
                View.GONE
        );

        tvItemPriceLabel.setText(
                "Harga Produk"
        );

        if (checkedId == R.id.rbCatJasa) {

            tvItemCategoryInfo.setText(
                    "Untuk jasa desain, les privat, "
                            + "editing, dan keterampilan lainnya."
            );

            tvItemPriceLabel.setText(
                    "Harga Jasa"
            );

        } else if (checkedId == R.id.rbCatRental) {

            tvItemCategoryInfo.setText(
                    "Untuk penyewaan alat, dekorasi, "
                            + "atau paket wisuda."
            );

            tvItemPriceLabel.setText(
                    "Harga Sewa per Hari"
            );

            tvRentalUnitInfo.setVisibility(
                    View.VISIBLE
            );

        } else {

            tvItemCategoryInfo.setText(
                    "Untuk makanan, minuman, "
                            + "dan kebutuhan harian."
            );
        }
    }

    private String getSelectedCategory() {

        int checkedId =
                rgCategory.getCheckedRadioButtonId();

        if (checkedId == R.id.rbCatJasa) {

            return "Jasa";

        } else if (checkedId == R.id.rbCatRental) {

            return "Sewa";
        }

        return "Kuliner";
    }

    private String getRentalUnit() {

        return rgCategory.getCheckedRadioButtonId()
                == R.id.rbCatRental

                ? "HARI"
                : "";
    }

    // ========================================
    // FESTIVAL KAMPUS
    // ========================================

    private void setupFestival() {

        cbIsFestival.setOnCheckedChangeListener(
                (buttonView, isChecked) ->

                        updateFestivalInformation()
        );
    }

    private void updateFestivalInformation() {

        tvFestivalInfo.setVisibility(
                cbIsFestival.isChecked()
                        ? View.VISIBLE
                        : View.GONE
        );
    }

    // ========================================
    // TOMBOL
    // ========================================

    private void setupButtons() {

        btnSubmitAddItem.setOnClickListener(
                v -> handleSubmit()
        );

        btnCancelAddItem.setOnClickListener(v -> {

            if (submitting) return;

            showCancelConfirmation();
        });
    }

    // ========================================
    // KYC
    // ========================================

    private void observeCurrentUser() {

        repository.getCurrentUser().observe(
                getViewLifecycleOwner(),
                user -> {

                    if (submitting) return;

                    if (user == null) {

                        btnSubmitAddItem.setText(
                                "Data Anggota Tidak Tersedia"
                        );

                        btnSubmitAddItem.setEnabled(false);

                    } else if (!user.isVerified()) {

                        btnSubmitAddItem.setText(
                                "Lengkapi Verifikasi KYC"
                        );

                        btnSubmitAddItem.setEnabled(true);

                    } else {

                        btnSubmitAddItem.setText(
                                "Publikasikan Produk"
                        );

                        btnSubmitAddItem.setEnabled(true);
                    }
                }
        );
    }

    private void showKycRequiredDialog() {

        new AlertDialog.Builder(requireContext())

                .setTitle(
                        "Verifikasi KYC Diperlukan"
                )

                .setMessage(
                        "Buka lapak hanya tersedia untuk "
                                + "anggota yang telah "
                                + "terverifikasi KYC."
                )

                .setNegativeButton(
                        "Nanti",
                        null
                )

                .setPositiveButton(
                        "Lengkapi KYC",
                        (dialog, which) ->

                                Navigation.findNavController(
                                        requireView()
                                ).navigate(
                                        R.id.kycVerificationFragment
                                )
                )

                .show();
    }

    // ========================================
    // VALIDASI FORM
    // ========================================

    private void handleSubmit() {

        if (submitting || activeDialog != null) {

            return;
        }

        User user =
                repository.getCurrentUser().getValue();

        if (user == null) {

            showMessage(
                    "Data anggota tidak tersedia."
            );

            return;
        }

        if (!user.isVerified()) {

            showKycRequiredDialog();

            return;
        }

        hideKeyboard();

        tilItemTitle.setError(null);

        tilItemDesc.setError(null);

        tilItemPrice.setError(null);

        String title = etItemTitle.getText()
                .toString()
                .trim();

        String desc = etItemDesc.getText()
                .toString()
                .trim();

        String priceStr = etItemPrice.getText()
                .toString()
                .trim();

        if (title.isEmpty()) {

            tilItemTitle.setError(
                    "Nama produk wajib diisi."
            );

            etItemTitle.requestFocus();

            return;
        }

        if (desc.isEmpty()) {

            tilItemDesc.setError(
                    "Deskripsi produk wajib diisi."
            );

            etItemDesc.requestFocus();

            return;
        }

        if (priceStr.isEmpty()) {

            tilItemPrice.setError(
                    "Harga produk wajib diisi."
            );

            etItemPrice.requestFocus();

            return;
        }

        double price;

        try {

            price = Double.parseDouble(
                    priceStr.replace(",", ".")
            );

            if (Double.isNaN(price)
                    || Double.isInfinite(price)
                    || price <= 0) {

                throw new NumberFormatException();
            }

        } catch (NumberFormatException e) {

            tilItemPrice.setError(
                    "Masukkan harga yang valid."
            );

            etItemPrice.requestFocus();

            return;
        }

        String category =
                getSelectedCategory();

        String rentalUnit =
                getRentalUnit();

        boolean isFestival =
                cbIsFestival.isChecked();

        String imgUri =
                productImageUri != null

                        ? productImageUri.toString()
                        : null;

        showPublishConfirmation(
                user.getId(),
                title,
                desc,
                price,
                category,
                isFestival,
                rentalUnit,
                imgUri
        );
    }

    // ========================================
    // KONFIRMASI PUBLIKASI
    // ========================================

    private void showPublishConfirmation(
            String userId,
            String title,
            String desc,
            double price,
            String category,
            boolean isFestival,
            String rentalUnit,
            String imgUri
    ) {

        String priceText =
                KoperasiDemoRepository.formatRupiah(
                        price
                );

        if (!rentalUnit.isEmpty()) {

            priceText += " / hari";
        }

        String message =

                "Nama produk: " + title

                        + "\nKategori: "
                        + category

                        + "\nHarga: "
                        + priceText

                        + "\nFestival Kampus: "
                        + (isFestival ? "Ya" : "Tidak")

                        + "\nFoto produk: "
                        + (imgUri != null
                        ? "Sudah dipilih"
                        : "Tidak ada")

                        + "\n\nProduk akan ditampilkan "
                        + "pada Marketplace KoperasiKita.";

        activeDialog =
                new AlertDialog.Builder(requireContext())

                        .setTitle(
                                "Publikasikan Produk?"
                        )

                        .setMessage(message)

                        .setNegativeButton(
                                "Periksa Kembali",
                                null
                        )

                        .setPositiveButton(
                                "Publikasikan",
                                (dialog, which) ->

                                        publishItem(
                                                userId,
                                                title,
                                                desc,
                                                price,
                                                category,
                                                isFestival,
                                                rentalUnit,
                                                imgUri
                                        )
                        )

                        .create();

        activeDialog.setOnDismissListener(
                dialog -> activeDialog = null
        );

        activeDialog.show();
    }

    // ========================================
    // PUBLIKASI KE REPOSITORY DEMO
    // ========================================

    private void publishItem(
            String userId,
            String title,
            String desc,
            double price,
            String category,
            boolean isFestival,
            String rentalUnit,
            String imgUri
    ) {

        if (submitting) return;

        User currentUser =
                repository.getCurrentUser().getValue();

        if (currentUser == null
                || !Objects.equals(
                userId,
                currentUser.getId()
        )) {

            showMessage(
                    "Data akun berubah. "
                            + "Silakan coba kembali."
            );

            return;
        }

        if (!currentUser.isVerified()) {

            showKycRequiredDialog();

            return;
        }

        submitting = true;

        btnSubmitAddItem.setEnabled(false);

        btnSubmitAddItem.setText(
                "Memproses..."
        );

        repository.addMarketplaceItem(
                title,
                desc,
                price,
                category,
                isFestival,
                rentalUnit,
                imgUri,
                (error, info) -> {

                    submitting = false;

                    if (getView() != null) {

                        btnSubmitAddItem.setEnabled(true);

                        btnSubmitAddItem.setText(
                                "Publikasikan Produk"
                        );
                    }

                    if (error != null) {

                        showMessage(error);
                        return;
                    }

                    Toast.makeText(
                            requireContext(),
                            info,
                            Toast.LENGTH_LONG
                    ).show();

                    productImageUri = null;

                    if (getView() != null) {

                        Navigation.findNavController(
                                requireView()
                        ).navigateUp();
                    }
                }
        );
    }

    // ========================================
    // BATAL MEMBUAT LAPAK
    // ========================================

    private void showCancelConfirmation() {

        if (activeDialog != null) return;

        boolean hasInput =

                !etItemTitle.getText()
                        .toString().trim().isEmpty()

                        || !etItemDesc.getText()
                        .toString().trim().isEmpty()

                        || !etItemPrice.getText()
                        .toString().trim().isEmpty()

                        || productImageUri != null

                        || cbIsFestival.isChecked()

                        || rgCategory.getCheckedRadioButtonId()
                        != R.id.rbCatProduk;

        if (!hasInput) {

            Navigation.findNavController(
                    requireView()
            ).navigateUp();

            return;
        }

        activeDialog =
                new AlertDialog.Builder(requireContext())

                        .setTitle(
                                "Batalkan Buka Lapak?"
                        )

                        .setMessage(
                                "Informasi produk yang "
                                        + "belum dipublikasikan "
                                        + "akan dibuang."
                        )

                        .setNegativeButton(
                                "Lanjut Mengisi",
                                null
                        )

                        .setPositiveButton(
                                "Batalkan",
                                (dialog, which) -> {

                                    productImageUri = null;

                                    Navigation.findNavController(
                                            requireView()
                                    ).navigateUp();
                                }
                        )

                        .create();

        activeDialog.setOnDismissListener(
                dialog -> activeDialog = null
        );

        activeDialog.show();
    }

    // ========================================
    // HELPER
    // ========================================

    private void hideKeyboard() {

        if (getView() == null) return;

        InputMethodManager imm =
                (InputMethodManager)
                        requireContext().getSystemService(
                                Context.INPUT_METHOD_SERVICE
                        );

        if (imm != null) {

            imm.hideSoftInputFromWindow(
                    getView().getWindowToken(),
                    0
            );
        }
    }

    private void showMessage(String message) {

        if (!isAdded() || getView() == null) return;

        new AlertDialog.Builder(requireContext())

                .setTitle(
                        "Informasi Buka Lapak"
                )

                .setMessage(message)

                .setPositiveButton(
                        "Mengerti",
                        null
                )

                .show();
    }

    @Override
    public void onDestroyView() {

        if (activeDialog != null) {

            activeDialog.dismiss();
        }

        activeDialog = null;

        super.onDestroyView();
    }
}