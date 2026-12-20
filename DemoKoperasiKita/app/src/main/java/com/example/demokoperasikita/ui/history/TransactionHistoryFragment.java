package com.example.demokoperasikita.ui.history;

import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.adapter.MutationAdapter;
import com.example.demokoperasikita.model.Mutation;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;

import com.google.android.material.chip.ChipGroup;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class TransactionHistoryFragment extends Fragment {

    private KoperasiDemoRepository repository;
    private MutationAdapter adapter;

    private RecyclerView rvTransactionHistory;
    private LinearLayout layoutEmptyHistory;

    private TextView tvHistoryIncome;
    private TextView tvHistoryExpense;
    private TextView tvHistoryTotalCount;
    private TextView tvHistorySectionTitle;
    private TextView tvHistoryFilteredCount;

    private TextView tvEmptyHistoryTitle;
    private TextView tvEmptyHistoryDescription;

    private EditText etSearchHistory;

    private View btnClearHistorySearch;
    private View btnResetHistoryFilter;

    private ChipGroup chipGroupHistory;

    private final List<Mutation> allMutations =
            new ArrayList<>();

    private String selectedFilter = "SEMUA";
    private String searchQuery = "";

    // =====================================
    // CREATE VIEW
    // =====================================

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {

        return inflater.inflate(
                R.layout.fragment_transaction_history,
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

        selectedFilter = "SEMUA";
        searchQuery = "";

        allMutations.clear();

        initializeViews(view);

        setupRecyclerView();

        setupSearch();

        setupFilter();

        observeMutations();

        observeCurrentUser();
    }

    // =====================================
    // INITIALIZE VIEW
    // =====================================

    private void initializeViews(View view) {

        rvTransactionHistory = view.findViewById(
                R.id.rvTransactionHistory
        );

        layoutEmptyHistory = view.findViewById(
                R.id.layoutEmptyHistory
        );

        tvHistoryIncome = view.findViewById(
                R.id.tvHistoryIncome
        );

        tvHistoryExpense = view.findViewById(
                R.id.tvHistoryExpense
        );

        tvHistoryTotalCount = view.findViewById(
                R.id.tvHistoryTotalCount
        );

        tvHistorySectionTitle = view.findViewById(
                R.id.tvHistorySectionTitle
        );

        tvHistoryFilteredCount = view.findViewById(
                R.id.tvHistoryFilteredCount
        );

        tvEmptyHistoryTitle = view.findViewById(
                R.id.tvEmptyHistoryTitle
        );

        tvEmptyHistoryDescription = view.findViewById(
                R.id.tvEmptyHistoryDescription
        );

        etSearchHistory = view.findViewById(
                R.id.etSearchHistory
        );

        btnClearHistorySearch = view.findViewById(
                R.id.btnClearHistorySearch
        );

        btnResetHistoryFilter = view.findViewById(
                R.id.btnResetHistoryFilter
        );

        chipGroupHistory = view.findViewById(
                R.id.chipGroupHistory
        );
    }

    // =====================================
    // RECYCLER VIEW
    // =====================================

    private void setupRecyclerView() {

        rvTransactionHistory.setLayoutManager(
                new LinearLayoutManager(requireContext())
        );

        adapter = new MutationAdapter();

        rvTransactionHistory.setAdapter(adapter);
    }

    // =====================================
    // SEARCH
    // =====================================

    private void setupSearch() {

        etSearchHistory.addTextChangedListener(
                new TextWatcher() {

                    @Override
                    public void beforeTextChanged(
                            CharSequence s,
                            int start,
                            int count,
                            int after
                    ) {
                    }

                    @Override
                    public void onTextChanged(
                            CharSequence s,
                            int start,
                            int before,
                            int count
                    ) {

                        searchQuery = s.toString()
                                .trim()
                                .toLowerCase(Locale.ROOT);

                        btnClearHistorySearch.setVisibility(
                                s.length() == 0
                                        ? View.GONE
                                        : View.VISIBLE
                        );

                        filterAndRender();
                    }

                    @Override
                    public void afterTextChanged(
                            Editable s
                    ) {
                    }
                }
        );

        btnClearHistorySearch.setOnClickListener(v -> {

            etSearchHistory.setText("");
        });

        btnResetHistoryFilter.setOnClickListener(v -> {

            etSearchHistory.setText("");

            chipGroupHistory.check(
                    R.id.chipHistoryAll
            );

            selectedFilter = "SEMUA";

            filterAndRender();
        });
    }

    // =====================================
    // FILTER TRANSAKSI
    // =====================================

    private void setupFilter() {

        chipGroupHistory.check(
                R.id.chipHistoryAll
        );

        chipGroupHistory.setOnCheckedStateChangeListener(
                (group, checkedIds) -> {

                    if (checkedIds.contains(
                            R.id.chipHistoryIncome
                    )) {

                        selectedFilter = "MASUK";

                    } else if (checkedIds.contains(
                            R.id.chipHistoryExpense
                    )) {

                        selectedFilter = "KELUAR";

                    } else {

                        selectedFilter = "SEMUA";
                    }

                    filterAndRender();
                }
        );
    }

    // =====================================
    // OBSERVE REPOSITORY
    // =====================================

    private void observeMutations() {

        repository.getMutations().observe(
                getViewLifecycleOwner(),
                mutations -> {

                    allMutations.clear();

                    if (mutations != null) {

                        for (Mutation mutation : mutations) {

                            if (mutation != null) {

                                allMutations.add(mutation);
                            }
                        }
                    }

                    allMutations.sort(
                            (a, b) -> Long.compare(
                                    b.getTimestamp(),
                                    a.getTimestamp()
                            )
                    );

                    updateSummary();

                    filterAndRender();
                }
        );
    }

    private void observeCurrentUser() {

        repository.getCurrentUser().observe(
                getViewLifecycleOwner(),
                user -> {

                    updateSummary();

                    filterAndRender();
                }
        );
    }

    // =====================================
    // TIPE TRANSAKSI
    // Mengikuti MutationAdapter sebelumnya
    // =====================================

    private boolean isIncome(Mutation mutation) {

        String type = mutation.getType();

        return "TOPUP".equals(type)

                || "ESCROW_RELEASE".equals(type)

                || "LOAN_DISBURSE".equals(type);
    }

    // =====================================
    // RINGKASAN TRANSAKSI
    // =====================================

    private void updateSummary() {

        double income = 0;
        double expense = 0;
        int totalCount = 0;

        if (repository.getCurrentUser().getValue()
                != null) {

            totalCount = allMutations.size();

            for (Mutation mutation : allMutations) {

                double amount = Math.abs(
                        mutation.getAmount()
                );

                if (Double.isNaN(amount)
                        || Double.isInfinite(amount)) {

                    continue;
                }

                if (isIncome(mutation)) {

                    income += amount;

                } else {

                    expense += amount;
                }
            }
        }

        tvHistoryIncome.setText(
                rupiah(income)
        );

        tvHistoryExpense.setText(
                rupiah(expense)
        );

        tvHistoryTotalCount.setText(
                totalCount + " Transaksi Tercatat"
        );
    }

    // =====================================
    // FILTER DAN TAMPILKAN DATA
    // =====================================

    private void filterAndRender() {

        List<Mutation> filtered =
                new ArrayList<>();

        boolean hasUser =
                repository.getCurrentUser().getValue()
                        != null;

        if (hasUser) {

            for (Mutation mutation : allMutations) {

                boolean income = isIncome(mutation);

                boolean matchesFilter =

                        "SEMUA".equals(selectedFilter)

                                || ("MASUK".equals(selectedFilter)
                                && income)

                                || ("KELUAR".equals(selectedFilter)
                                && !income);

                boolean matchesSearch =
                        matchesSearchQuery(mutation);

                if (matchesFilter && matchesSearch) {

                    filtered.add(mutation);
                }
            }
        }

        adapter.setMutations(filtered);

        tvHistoryFilteredCount.setText(
                filtered.size() + " Transaksi"
        );

        if ("MASUK".equals(selectedFilter)) {

            tvHistorySectionTitle.setText(
                    "Dana Masuk"
            );

        } else if ("KELUAR".equals(selectedFilter)) {

            tvHistorySectionTitle.setText(
                    "Dana Keluar"
            );

        } else {

            tvHistorySectionTitle.setText(
                    "Daftar Transaksi"
            );
        }

        updateEmptyState(
                filtered.isEmpty(),
                hasUser
        );
    }

    // =====================================
    // PENCOCOKAN SEARCH
    // =====================================

    private boolean matchesSearchQuery(
            Mutation mutation
    ) {

        if (searchQuery.isEmpty()) {

            return true;
        }

        String description =
                mutation.getDescription() != null

                        ? mutation.getDescription()
                        : "";

        String type =
                mutation.getType() != null

                        ? mutation.getType()
                        : "";

        String date =
                new SimpleDateFormat(
                        "dd MMM yyyy HH:mm",
                        new Locale("id", "ID")
                ).format(
                        new Date(mutation.getTimestamp())
                );

        String searchableText =

                description

                        + " " + type

                        + " " + type.replace("_", " ")

                        + " " + date

                        + " " + rupiah(
                        mutation.getAmount()
                )

                        + " " + (long) mutation.getAmount();

        return searchableText
                .toLowerCase(Locale.ROOT)
                .contains(searchQuery);
    }

    // =====================================
    // EMPTY STATE
    // =====================================

    private void updateEmptyState(
            boolean empty,
            boolean hasUser
    ) {

        rvTransactionHistory.setVisibility(
                empty ? View.GONE : View.VISIBLE
        );

        layoutEmptyHistory.setVisibility(
                empty ? View.VISIBLE : View.GONE
        );

        if (!empty) return;

        if (!hasUser) {

            tvEmptyHistoryTitle.setText(
                    "Data Anggota Tidak Tersedia"
            );

            tvEmptyHistoryDescription.setText(
                    "Silakan masuk menggunakan akun anggota."
            );

            btnResetHistoryFilter.setVisibility(
                    View.GONE
            );

        } else if (allMutations.isEmpty()) {

            tvEmptyHistoryTitle.setText(
                    "Belum Ada Transaksi"
            );

            tvEmptyHistoryDescription.setText(
                    "Riwayat mutasi KoperasiPay "
                            + "akan ditampilkan di sini."
            );

            btnResetHistoryFilter.setVisibility(
                    View.GONE
            );

        } else {

            tvEmptyHistoryTitle.setText(
                    "Transaksi Tidak Ditemukan"
            );

            tvEmptyHistoryDescription.setText(
                    "Coba kata kunci lain atau "
                            + "ubah filter transaksi."
            );

            btnResetHistoryFilter.setVisibility(
                    View.VISIBLE
            );
        }
    }

    // =====================================
    // HELPER FORMAT RUPIAH
    // =====================================

    private String rupiah(double amount) {

        return KoperasiDemoRepository.formatRupiah(
                amount
        );
    }
}