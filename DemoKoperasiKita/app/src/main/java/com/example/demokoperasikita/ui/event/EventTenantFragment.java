package com.example.demokoperasikita.ui.event;

import android.os.Bundle;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.LinearLayout;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.fragment.app.Fragment;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import com.example.demokoperasikita.R;
import com.example.demokoperasikita.adapter.EventAdapter;
import com.example.demokoperasikita.adapter.TenantAdapter;
import com.example.demokoperasikita.model.EventItem;
import com.example.demokoperasikita.repository.KoperasiDemoRepository;
import com.google.android.material.textfield.MaterialAutoCompleteTextView;
import com.google.android.material.textfield.TextInputEditText;

public class EventTenantFragment extends Fragment {

    private KoperasiDemoRepository repository;
    private EventAdapter eventAdapter;
    private TenantAdapter tenantAdapter;

    private RecyclerView rvEvents;
    private RecyclerView rvMyTenants;
    private View cardMyTenants;
    private View layoutEmpty;

    private boolean busy = false;

    @Nullable
    @Override
    public View onCreateView(
            @NonNull LayoutInflater inflater,
            @Nullable ViewGroup container,
            @Nullable Bundle savedInstanceState
    ) {
        return inflater.inflate(R.layout.fragment_event, container, false);
    }

    @Override
    public void onViewCreated(
            @NonNull View view,
            @Nullable Bundle savedInstanceState
    ) {
        super.onViewCreated(view, savedInstanceState);

        repository = KoperasiDemoRepository.getInstance();

        rvEvents = view.findViewById(R.id.rvEvents);
        rvMyTenants = view.findViewById(R.id.rvMyTenants);
        cardMyTenants = view.findViewById(R.id.cardMyTenants);
        layoutEmpty = view.findViewById(R.id.layoutEmptyEvents);

        rvEvents.setLayoutManager(new LinearLayoutManager(requireContext()));
        rvMyTenants.setLayoutManager(new LinearLayoutManager(requireContext()));

        eventAdapter = new EventAdapter(this::bukaFormTenant);
        tenantAdapter = new TenantAdapter();

        rvEvents.setAdapter(eventAdapter);
        rvMyTenants.setAdapter(tenantAdapter);

        repository.getEvents().observe(getViewLifecycleOwner(), events -> {
            eventAdapter.setItems(events);
            boolean kosong = events == null || events.isEmpty();
            layoutEmpty.setVisibility(kosong ? View.VISIBLE : View.GONE);
            rvEvents.setVisibility(kosong ? View.GONE : View.VISIBLE);
        });

        repository.getEventTenants().observe(getViewLifecycleOwner(), tenants -> {
            tenantAdapter.setItems(tenants);
            boolean ada = tenants != null && !tenants.isEmpty();
            cardMyTenants.setVisibility(ada ? View.VISIBLE : View.GONE);
        });

        repository.fetchEvents((error, info) -> {
            if (error != null && isAdded()) {
                Toast.makeText(requireContext(), error, Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void bukaFormTenant(EventItem event) {
        if (busy) return;

        View view = LayoutInflater.from(requireContext())
                .inflate(R.layout.dialog_tenant_form, null);

        final String[] KATEGORI = {
                "Makanan", "Minuman", "Jasa", "Fashion",
                "Elektronik", "Alat Tulis", "Lainnya"
        };

        TextInputEditText etBooth = view.findViewById(R.id.etTenantBooth);
        MaterialAutoCompleteTextView etCategory =
                view.findViewById(R.id.etTenantCategory);
        TextInputEditText etSummary = view.findViewById(R.id.etTenantSummary);
        TextInputEditText etNotes = view.findViewById(R.id.etTenantNotes);

        ArrayAdapter<String> kategoriAdapter = new ArrayAdapter<>(
                requireContext(),
                android.R.layout.simple_list_item_1,
                KATEGORI
        );
        etCategory.setAdapter(kategoriAdapter);
        etCategory.setText("Makanan", false);
        etCategory.setOnItemClickListener(
                (parent, v, position, id) ->
                        etCategory.setText(KATEGORI[position], false)
        );

        AlertDialog dialog = new AlertDialog.Builder(requireContext())
                .setTitle("Daftar Tenant · " + event.getTitle())
                .setView(view)
                .setNegativeButton("Batal", null)
                .setPositiveButton("Kirim Pendaftaran", null)
                .create();

        dialog.setOnShowListener(d -> dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                .setOnClickListener(v -> {
                    String namaStan = etBooth.getText() == null
                            ? "" : etBooth.getText().toString().trim();
                    String kategori = etCategory.getText() == null
                            ? "" : etCategory.getText().toString().trim();
                    String ringkasan = etSummary.getText() == null
                            ? "" : etSummary.getText().toString().trim();
                    String catatan = etNotes.getText() == null
                            ? "" : etNotes.getText().toString().trim();

                    if (namaStan.isEmpty()) {
                        etBooth.setError("Nama stan wajib diisi");
                        return;
                    }

                    String booth = namaStan.toLowerCase(java.util.Locale.ROOT)
                            .startsWith("stan ")
                            ? namaStan
                            : "Stan " + namaStan;

                    busy = true;
                    v.setEnabled(false);

                    repository.registerTenant(
                            event.getId(),
                            booth,
                            kategori.isEmpty() ? "Makanan" : kategori,
                            ringkasan,
                            catatan,
                            (error, info) -> {
                                busy = false;

                                if (!isAdded()) return;

                                if (error != null) {
                                    v.setEnabled(true);
                                    Toast.makeText(requireContext(), error, Toast.LENGTH_LONG).show();
                                    return;
                                }

                                dialog.dismiss();
                                Toast.makeText(requireContext(), info, Toast.LENGTH_LONG).show();
                            }
                    );
                }));

        dialog.show();
    }
}
