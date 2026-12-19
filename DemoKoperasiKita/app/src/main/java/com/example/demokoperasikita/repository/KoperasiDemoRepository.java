package com.example.demokoperasikita.repository;

import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;

import com.example.demokoperasikita.KoperasiApp;
import com.example.demokoperasikita.model.AppNotification;
import com.example.demokoperasikita.model.CartItem;
import com.example.demokoperasikita.model.CooperativePool;
import com.example.demokoperasikita.model.EventItem;
import com.example.demokoperasikita.model.TenantRegistration;
import com.example.demokoperasikita.model.Loan;
import com.example.demokoperasikita.model.MarketplaceItem;
import com.example.demokoperasikita.model.Mutation;
import com.example.demokoperasikita.model.Order;
import com.example.demokoperasikita.model.User;
import com.example.demokoperasikita.network.ApiClient;
import com.example.demokoperasikita.network.SessionStore;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Sumber data tunggal aplikasi Android.
 *
 * Seluruh data anggota diambil dari API KoperasiKita yang sama dengan portal web
 * (/api/v2). Tidak ada lagi data contoh yang disimpan di perangkat.
 */
public class KoperasiDemoRepository {

    private static KoperasiDemoRepository instance;

    private final MutableLiveData<User> currentUser = new MutableLiveData<>();
    private final MutableLiveData<List<MarketplaceItem>> marketplaceItems =
            new MutableLiveData<>(new ArrayList<>());
    private final MutableLiveData<List<Order>> orders =
            new MutableLiveData<>(new ArrayList<>());
    private final MutableLiveData<List<CartItem>> cart =
            new MutableLiveData<>(new ArrayList<>());
    private final MutableLiveData<List<MarketplaceItem>> myProducts =
            new MutableLiveData<>(new ArrayList<>());
    private final MutableLiveData<List<EventItem>> events =
            new MutableLiveData<>(new ArrayList<>());
    private final MutableLiveData<List<TenantRegistration>> eventTenants =
            new MutableLiveData<>(new ArrayList<>());
    private volatile String namaLapakSaya = "";
    private final java.util.Set<String> lapakSayaIds = new java.util.HashSet<>();
    private final MutableLiveData<List<Loan>> loans =
            new MutableLiveData<>(new ArrayList<>());
    private final MutableLiveData<List<Mutation>> mutations =
            new MutableLiveData<>(new ArrayList<>());
    private final MutableLiveData<CooperativePool> cooperativePool =
            new MutableLiveData<>(new CooperativePool());
    private final MutableLiveData<List<AppNotification>> notifications =
            new MutableLiveData<>(new ArrayList<>());

    private final ApiClient api = ApiClient.getInstance();

    /* Tagihan iuran bulanan yang membuat portal terkunci (HTTP 402). */
    private volatile JSONObject pajakTertunda = null;

    public JSONObject getPajakTertunda() {
        return pajakTertunda;
    }

    public void clearPajakTertunda() {
        pajakTertunda = null;
    }

    public interface ResultCallback {
        /**
         * @param error pesan kesalahan, atau null bila berhasil.
         * @param info  pesan tambahan dari server (opsional).
         */
        void onDone(String error, String info);
    }

    public interface TopUpCallback {
        void onReady(TopUpChallenge challenge, String error);
    }

    public static final class TopUpChallenge {

        public final String code;
        public final String devOtp;
        public final String message;
        public final boolean butuhOtp;

        TopUpChallenge(String code, String devOtp, String message) {
            this(code, devOtp, message, true);
        }

        TopUpChallenge(String code, String devOtp, String message, boolean butuhOtp) {
            this.code = code;
            this.devOtp = devOtp;
            this.message = message;
            this.butuhOtp = butuhOtp;
        }
    }

    public static synchronized KoperasiDemoRepository getInstance() {
        if (instance == null) {
            instance = new KoperasiDemoRepository();
        }
        return instance;
    }

    private KoperasiDemoRepository() {
    }

    // ==========================================
    // PENGAMBIL DATA LIVEDATA
    // ==========================================

    public LiveData<User> getCurrentUser() { return currentUser; }
    public LiveData<List<MarketplaceItem>> getMarketplaceItems() { return marketplaceItems; }
    public LiveData<List<Order>> getOrders() { return orders; }
    public LiveData<List<CartItem>> getCart() { return cart; }
    public LiveData<List<MarketplaceItem>> getMyProducts() { return myProducts; }
    public LiveData<List<EventItem>> getEvents() { return events; }
    public LiveData<List<TenantRegistration>> getEventTenants() { return eventTenants; }
    public String getNamaLapakSaya() { return namaLapakSaya; }
    public boolean isLapakSaya(String lapakId) { return lapakId != null && lapakSayaIds.contains(lapakId); }
    public LiveData<List<Loan>> getLoans() { return loans; }
    public LiveData<List<Mutation>> getMutations() { return mutations; }
    public LiveData<CooperativePool> getCooperativePool() { return cooperativePool; }
    public LiveData<List<AppNotification>> getNotifications() { return notifications; }

    // ==========================================
    // AUTENTIKASI
    // ==========================================

    public void loginAdmin(String email, String password, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("email", email);
            body.put("password", password);
        } catch (Exception ignored) {
        }

        api.post("/api/auth/login", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            JSONObject user = result.body.optJSONObject("user");
            String token = result.body.optString("token", "");

            if (token.isEmpty()) {
                callback.onDone("Respons admin tidak lengkap.", null);
                return;
            }

            SessionStore.save(
                    KoperasiApp.context(),
                    token,
                    user != null ? user.optString("id", "") : "",
                    user != null ? user.optString("email", email) : email,
                    user != null ? user.optString("nama", "Admin") : "Admin"
            );

            callback.onDone(null, "Login admin berhasil.");
        });
    }

    public void login(String email, String password, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("email", email);
            body.put("password", password);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/public/student-login", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            JSONObject student = result.body.optJSONObject("student");
            String token = result.body.optString("token", "");

            if (student == null || token.isEmpty()) {
                callback.onDone("Respons login tidak lengkap.", null);
                return;
            }

            SessionStore.save(
                    KoperasiApp.context(),
                    token,
                    student.optString("id", ""),
                    student.optString("email", email),
                    student.optString("nama", "")
            );

            loadDashboard(callback);
        });
    }

    public void lookupStudent(String nim, String email, JsonCallback callback) {
        try {
            String path = "/api/v2/public/student-lookup?nim="
                    + android.net.Uri.encode(nim == null ? "" : nim.trim())
                    + "&campus_email="
                    + android.net.Uri.encode(email == null ? "" : email.trim().toLowerCase(Locale.ROOT));

            api.get(path, result -> {
                if (!result.isSuccess()) {
                    callback.onResult(null, result.error());
                    return;
                }
                callback.onResult(result.body, null);
            });
        } catch (Exception error) {
            callback.onResult(null, "Gagal memeriksa data mahasiswa.");
        }
    }

    public void registerStudent(
            String nama,
            String nim,
            String email,
            String telepon,
            String programStudi,
            String password,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();

        try {
            body.put("nama_lengkap", nama == null ? "" : nama.trim());
            body.put("nim", nim);
            body.put("campus_email", email);
            body.put("telepon", telepon);
            body.put("program_studi", programStudi == null ? "" : programStudi.trim());
            body.put("password", password);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/public/register-student", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            callback.onDone(null, result.message());
        });
    }

    public void restoreSession(ResultCallback callback) {
        if (!SessionStore.hasSession(KoperasiApp.context())) {
            callback.onDone("Sesi tidak ditemukan.", null);
            return;
        }

        loadDashboard(callback);
    }

    public void logout() {
        SessionStore.clear(KoperasiApp.context());

        currentUser.postValue(null);
        marketplaceItems.postValue(new ArrayList<>());
        cart.postValue(new ArrayList<>());
        orders.postValue(new ArrayList<>());
        loans.postValue(new ArrayList<>());
        mutations.postValue(new ArrayList<>());
        notifications.postValue(new ArrayList<>());
        cooperativePool.postValue(new CooperativePool());
    }

    public void refresh(ResultCallback callback) {
        loadDashboard(callback);
    }

    public boolean isLoggedIn() {
        return SessionStore.hasSession(KoperasiApp.context());
    }

    // ==========================================
    // RINGKASAN BERANDA
    // ==========================================

    private void loadDashboard(ResultCallback callback) {
        api.get("/api/v2/student/bootstrap", bootstrapResult -> {
            if (!bootstrapResult.isSuccess()) {
                if (bootstrapResult.status == 402
                        && bootstrapResult.body.optJSONObject("tagihan") != null) {
                    pajakTertunda = bootstrapResult.body.optJSONObject("tagihan");
                    callback.onDone("PAJAK_BULANAN", null);
                    return;
                }

                if (bootstrapResult.status == 401 || bootstrapResult.status == 403) {
                    SessionStore.clear(KoperasiApp.context());
                }

                callback.onDone(bootstrapResult.error(), null);
                return;
            }

            pajakTertunda = null;

            applyBootstrap(bootstrapResult.body);

            api.get("/api/v2/student/products?limit=60", productResult -> {
                if (productResult.isSuccess()) {
                    applyCatalog(productResult.body);
                }

                api.get("/api/v2/student/pool", poolResult -> {
                    if (poolResult.isSuccess()) {
                        applyPool(poolResult.body);
                    }

                    api.get("/api/v2/student/events", eventResult -> {
                        if (eventResult.isSuccess()) {
                            applyEvents(eventResult.body);
                        }

                        callback.onDone(null, "Data berhasil dimuat.");
                    });
                });
            });
        });
    }

    private void applyBootstrap(JSONObject body) {
        JSONObject profile = body.optJSONObject("profile");
        JSONObject wallet = body.optJSONObject("wallet");

        applyCart(body.optJSONObject("cart"));

        if (profile != null && wallet != null) {
            User user = new User(
                    profile.optString("id", ""),
                    profile.optString("nama", ""),
                    profile.optString("email", ""),
                    "",
                    "mahasiswa",
                    "TERVERIFIKASI",
                    wallet.optDouble("saldo", 0),
                    wallet.optDouble("jaminan", 0),
                    wallet.optDouble("simpananWajib", 0)
            );

            user.setNim(profile.optString("nim", ""));
            user.setNik(profile.optString("nik", ""));
            user.setProdi(profile.optString("prodi", ""));
            user.setSaldoTertahan(wallet.optDouble("tertahan", 0));
            user.setTunggakanIuran(wallet.optDouble("tunggakan", 0));
            user.setTanggalRegistrasi(parseIsoTime(profile.optString("tanggalDaftar", "")));
            user.setTanggalTerverifikasi(parseIsoTime(profile.optString("tanggalTerverifikasi", "")));
            currentUser.postValue(user);
        }

        /* Produk dan lapak milik sendiri (untuk menu Lapak Saya). */
        JSONArray lapakRows = body.optJSONArray("lapak");

        if (lapakRows != null && lapakRows.length() > 0) {
            lapakSayaIds.clear();

            for (int i = 0; i < lapakRows.length(); i++) {
                JSONObject lapak = lapakRows.optJSONObject(i);

                if (lapak != null) {
                    lapakSayaIds.add(lapak.optString("id", ""));
                }
            }

            JSONObject lapak = lapakRows.optJSONObject(0);
            namaLapakSaya = lapak != null ? lapak.optString("nama", "") : "";
        } else {
            lapakSayaIds.clear();
            namaLapakSaya = "";
        }

        List<MarketplaceItem> produkSaya = new ArrayList<>();
        JSONArray productRows = body.optJSONArray("products");

        if (productRows != null) {
            for (int i = 0; i < productRows.length(); i++) {
                JSONObject row = productRows.optJSONObject(i);

                if (row == null) continue;

                MarketplaceItem item = new MarketplaceItem(
                        row.optString("id", ""),
                        "",
                        row.optString("lapak", ""),
                        row.optString("nama", "Produk"),
                        row.optString("deskripsi", ""),
                        row.optDouble("harga", 0),
                        row.optString("kategori", "Lainnya"),
                        false,
                        "",
                        row.optString("gambarUrl", "")
                );

                item.setStock(row.optInt("stok", 0));
                item.setLapakId(row.optString("lapakId", ""));
                produkSaya.add(item);
            }
        }

        myProducts.postValue(produkSaya);

        /* Riwayat pendaftaran tenant milik mahasiswa. */
        List<TenantRegistration> tenantList = new ArrayList<>();
        JSONArray tenantRows = body.optJSONArray("eventTenants");

        if (tenantRows != null) {
            for (int i = 0; i < tenantRows.length(); i++) {
                JSONObject row = tenantRows.optJSONObject(i);

                if (row == null) continue;

                TenantRegistration t = new TenantRegistration();
                t.setId(row.optLong("id", 0));
                t.setEvent(row.optString("event", ""));
                t.setDate(row.optString("date", ""));
                t.setBoothName(row.optString("boothName", ""));
                t.setCategory(row.optString("category", ""));
                t.setProductSummary(row.optString("productSummary", ""));
                t.setNotes(row.optString("notes", ""));
                t.setStatus(row.optString("status", "pending"));
                t.setStatusLabel(row.optString("statusLabel", ""));
                t.setAdminNote(row.optString("adminNote", ""));
                tenantList.add(t);
            }
        }

        eventTenants.postValue(tenantList);

        List<Order> orderList = new ArrayList<>();
        JSONArray orderRows = body.optJSONArray("orders");

        if (orderRows != null) {
            String buyerId = profile != null ? profile.optString("id", "") : "";
            String buyerName = profile != null ? profile.optString("nama", "") : "";

            // Gabungkan pesanan "Checkout Semua" agar tampil satu kartu.
            java.util.Map<String, Order> grupMap = new java.util.LinkedHashMap<>();
            java.util.Map<String, java.util.List<String>> grupPenjual = new java.util.HashMap<>();
            java.util.Map<String, java.util.LinkedHashSet<String>> grupStatus = new java.util.HashMap<>();

            for (int i = 0; i < orderRows.length(); i++) {
                JSONObject row = orderRows.optJSONObject(i);

                if (row == null) {
                    continue;
                }

                String grup = row.optString("grup", "");
                String status = mapOrderStatus(row.optString("status", ""));
                Order order = new Order(
                        row.optString("id", ""),
                        buyerId,
                        buyerName,
                        "",
                        row.optString("lapak", ""),
                        row.optString("penjual", ""),
                        row.optString("produk", "Pesanan Marketplace"),
                        row.optDouble("total", 0),
                        0,
                        "",
                        status,
                        parseIsoTime(row.optString("tanggalIso", ""))
                );

                order.setKode(row.optString("kode", row.optString("id", "")));
                order.setGrup(grup);
                order.setMetode(row.optString("metode", "koperasipay"));
                order.setPengambilan(row.optString("pengambilan", "Ambil di lapak"));
                order.setLokasiAmbil(row.optString("lokasiAmbil", "Gedung A"));
                order.setJamAmbil(row.optString("jamAmbil", ""));
                order.setReferensi(row.optString("referensi", ""));
                order.setTanggal(row.optString("tanggal", ""));
                order.setBisaDiselesaikan(row.optBoolean("bisaDiselesaikan", false));
                order.setBisaDibatalkan(row.optBoolean("bisaDibatalkan", false));

                if (grup.isEmpty()) {
                    orderList.add(order);
                    continue;
                }

                Order induk = grupMap.get(grup);

                if (induk == null) {
                    grupMap.put(grup, order);
                    grupPenjual.put(grup, new ArrayList<>());
                    grupStatus.put(grup, new java.util.LinkedHashSet<>());
                } else {
                    induk = grupMap.get(grup);
                    induk.setTotalPrice(induk.getTotalPrice() + order.getTotalPrice());
                    induk.setJumlahPesanan(induk.getJumlahPesanan() + 1);
                    induk.setItemTitle("Checkout Bersama · " + induk.getJumlahPesanan() + " pesanan");
                    induk.setBisaDiselesaikan(induk.isBisaDiselesaikan() && order.isBisaDiselesaikan());
                    induk.setBisaDibatalkan(induk.isBisaDibatalkan() && order.isBisaDibatalkan());
                }

                if (!row.optString("penjual", "").isEmpty()) {
                    grupPenjual.get(grup).add(row.optString("penjual", ""));
                }

                grupStatus.get(grup).add(status);
            }

            for (java.util.Map.Entry<String, Order> entry : grupMap.entrySet()) {
                Order induk = entry.getValue();
                java.util.List<String> penjual = grupPenjual.get(entry.getKey());
                java.util.LinkedHashSet<String> status = grupStatus.get(entry.getKey());

                if (penjual != null && !penjual.isEmpty()) {
                    induk.setSellerName(android.text.TextUtils.join(", ", penjual));
                }

                if (status != null && status.size() == 1) {
                    induk.setStatus(status.iterator().next());
                } else {
                    induk.setStatus("DIBAYAR_TERTAHAN");
                }

                induk.setItemTitle("Checkout Bersama · "
                        + Math.max(1, induk.getJumlahPesanan()) + " pesanan");

                orderList.add(induk);
            }
        }

        orders.postValue(orderList);

        List<Loan> loanList = new ArrayList<>();
        JSONArray loanRows = body.optJSONArray("loans");

        if (loanRows != null && profile != null) {
            for (int i = 0; i < loanRows.length(); i++) {
                JSONObject row = loanRows.optJSONObject(i);

                if (row == null) {
                    continue;
                }

                Loan loan = new Loan(
                        row.optString("id", ""),
                        profile.optString("id", ""),
                        profile.optString("nama", ""),
                        1,
                        row.optDouble("principal", 0),
                        1,
                        0,
                        mapLoanStatus(row.optString("status", ""))
                );

                loan.setTotalRepayment(row.optDouble("repayment", loan.getTotalRepayment()));
                loan.setRemainingAmount(row.optDouble("remaining",
                        row.optDouble("repayment", loan.getRemainingAmount())));
                loan.setPaidAmount(row.optDouble("paid", 0));
                loan.setInterestAmount(row.optDouble("adminFee", 0));
                loan.setAccumulatedFine(row.optDouble("dendaOutstanding", row.optDouble("denda", 0)));
                loan.setDueDate(parseIsoTime(row.optString("dueDate", "")));

                loanList.add(loan);
            }
        }

        loans.postValue(loanList);

        List<Mutation> mutationList = new ArrayList<>();
        JSONArray mutationRows = wallet != null ? wallet.optJSONArray("mutations") : null;

        if (mutationRows != null && profile != null) {
            for (int i = 0; i < mutationRows.length(); i++) {
                JSONObject row = mutationRows.optJSONObject(i);

                if (row == null) {
                    continue;
                }

                String arah = row.optString("arah", "").toUpperCase(Locale.ROOT);
                boolean masuk = "MASUK".equals(arah);
                String keterangan = row.optString("keterangan", "");

                Mutation mutation = new Mutation(
                        row.optString("kode", ""),
                        profile.optString("id", ""),
                        masuk ? "TOPUP" : "PAYMENT",
                        row.optDouble("nominal", 0),
                        keterangan,
                        parseIsoTime(row.optString("tanggal", "")),
                        "BERHASIL"
                );

                mutationList.add(mutation);
            }
        }

        mutations.postValue(mutationList);

        List<AppNotification> notificationList = new ArrayList<>();
        JSONArray notificationRows = body.optJSONArray("notifications");

        if (notificationRows != null) {
            for (int i = 0; i < notificationRows.length(); i++) {
                JSONObject row = notificationRows.optJSONObject(i);

                if (row == null) {
                    continue;
                }

                notificationList.add(new AppNotification(
                        row.optString("id", ""),
                        row.optString("title", ""),
                        row.optString("message", ""),
                        row.optString("type", "info")
                ));
            }
        }

        notifications.postValue(notificationList);
    }

    private void applyCatalog(JSONObject body) {
        List<MarketplaceItem> items = new ArrayList<>();
        JSONArray rows = body.optJSONArray("products");

        if (rows != null) {
            for (int i = 0; i < rows.length(); i++) {
                JSONObject row = rows.optJSONObject(i);

                if (row == null) {
                    continue;
                }

                MarketplaceItem item = new MarketplaceItem(
                        row.optString("id", ""),
                        "",
                        row.optString("penjual", "Anggota Koperasi"),
                        row.optString("nama", ""),
                        row.optString("deskripsi", ""),
                        row.optDouble("harga", 0),
                        row.optString("kategori", "Lainnya"),
                        false,
                        "",
                        row.optString("gambarUrl", "")
                );

                item.setStock(row.optInt("stok", 0));
                item.setLapakId(row.optString("lapakId", ""));
                items.add(item);
            }
        }

        marketplaceItems.postValue(items);
    }

    private void applyPool(JSONObject body) {
        cooperativePool.postValue(new CooperativePool(
                body.optDouble("totalUangJaminan", 0),
                body.optDouble("totalSimpananWajib", 0),
                body.optDouble("totalPinjamanAktif", 0),
                body.optDouble("pendapatanAdmin", 0)
        ));
    }

    private void applyEvents(JSONObject body) {
        List<EventItem> list = new ArrayList<>();
        JSONArray rows = body.optJSONArray("events");

        if (rows != null) {
            for (int i = 0; i < rows.length(); i++) {
                JSONObject row = rows.optJSONObject(i);

                if (row == null) continue;

                EventItem event = new EventItem();
                event.setId(row.optLong("id", 0));
                event.setTitle(row.optString("title", "Event Kampus"));
                event.setDescription(row.optString("description", ""));
                event.setDate(row.optString("date", ""));
                event.setDateLabel(row.optString("dateLabel", ""));
                event.setLocation(row.optString("location", ""));
                event.setQuota(row.optInt("quota", 0));
                event.setTenantCount(row.optInt("tenantCount", 0));
                event.setStatus(row.optString("status", ""));
                list.add(event);
            }
        }

        events.postValue(list);
    }

    public void fetchEvents(ResultCallback callback) {
        api.get("/api/v2/student/events", result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            applyEvents(result.body);
            callback.onDone(null, null);
        });
    }

    public void registerTenant(
            long eventId,
            String boothName,
            String category,
            String productSummary,
            String notes,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();

        try {
            body.put("eventId", eventId);
            body.put("boothName", boothName);
            body.put("category", category);
            body.put("productSummary", productSummary);
            body.put("notes", notes);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/event-tenants", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Pendaftaran tenant terkirim dan menunggu persetujuan."));
        });
    }

    public void deleteProduct(String productId, ResultCallback callback) {
        api.delete("/api/v2/student/products/" + productId, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Produk dihapus."));
        });
    }

    public void updateProduct(
            MarketplaceItem item,
            double harga,
            int stok,
            boolean aktif,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();

        try {
            body.put("lapakId", item.getLapakId());
            body.put("nama", item.getTitle());
            body.put("deskripsi", item.getDescription());
            body.put("harga", Math.round(harga));
            body.put("stok", stok);
            body.put("kategori", item.getCategory());
            body.put("gambarUrl", item.getImageUri());
            body.put("status", aktif ? "Aktif" : "Nonaktif");
        } catch (Exception ignored) {
        }

        User user = currentUser.getValue();

        api.put("/api/v2/student/products/" + item.getId(), body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Produk diperbarui."));
        });
    }

    // ==========================================
    // KERANJANG
    // ==========================================

    private void applyCart(JSONObject body) {
        List<CartItem> list = new ArrayList<>();

        if (body != null) {
            JSONArray rows = body.optJSONArray("items");

            if (rows != null) {
                for (int i = 0; i < rows.length(); i++) {
                    JSONObject row = rows.optJSONObject(i);

                    if (row == null) continue;

                    CartItem item = new CartItem();
                    item.setId(row.optString("id", ""));
                    item.setProdukId(row.optString("produkId", ""));
                    item.setNama(row.optString("nama", "Produk"));
                    item.setHarga(row.optDouble("harga", 0));
                    item.setStok(row.optInt("stok", 0));
                    item.setGambarUrl(row.optString("gambarUrl", ""));
                    item.setKategori(row.optString("kategori", "Lainnya"));
                    item.setLapakId(row.optString("lapakId", ""));
                    item.setLapak(row.optString("lapak", ""));
                    item.setPenjual(row.optString("penjual", ""));
                    item.setJumlah(row.optInt("jumlah", 1));
                    item.setSubtotal(row.optDouble("subtotal", 0));
                    list.add(item);
                }
            }
        }

        cart.postValue(list);
    }

    public void addToCart(String produkId, int jumlah, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("produkId", produkId);
            body.put("jumlah", Math.max(1, jumlah));
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/cart", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            applyCart(result.body);
            callback.onDone(null, "Ditambahkan ke keranjang.");
        });
    }

    public void updateCartQty(String cartId, int jumlah, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("jumlah", Math.max(0, jumlah));
        } catch (Exception ignored) {
        }

        api.put("/api/v2/student/cart/" + cartId, body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            applyCart(result.body);
            callback.onDone(null, null);
        });
    }

    public void removeCartItem(String cartId, ResultCallback callback) {
        api.delete("/api/v2/student/cart/" + cartId, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            applyCart(result.body);
            callback.onDone(null, "Item dihapus dari keranjang.");
        });
    }

    public void checkoutAllCart(String metode, ResultCallback callback) {
        checkoutAllCart(metode, "Ambil di lapak", "Gedung A", "08:00 - 16:00", callback);
    }

    public void checkoutAllCart(
            String metode,
            String pengambilan,
            String lokasiAmbil,
            String jamAmbil,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();

        try {
            body.put("metode", "qris".equalsIgnoreCase(metode) ? "qris" : "koperasipay");
            body.put("pengambilan", pengambilan);
            body.put("lokasiAmbil", lokasiAmbil);
            body.put("jamAmbil", jamAmbil);
        } catch (Exception ignored) {
        }

        boolean qris = "qris".equalsIgnoreCase(metode);

        api.post("/api/v2/student/orders/checkout-all", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) -> callback.onDone(
                    error,
                    qris
                            ? "Pesanan dibuat. Selesaikan pembayaran QRIS di halaman Pesanan."
                            : "Checkout berhasil dibayar dari KoperasiPay."
            ));
        });
    }

    public void checkoutLapakCart(String lapakId, String metode, ResultCallback callback) {
        checkoutLapakCart(lapakId, metode, "Ambil di lapak", "Gedung A", "08:00 - 16:00", callback);
    }

    public void checkoutLapakCart(
            String lapakId,
            String metode,
            String pengambilan,
            String lokasiAmbil,
            String jamAmbil,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();

        try {
            body.put("lapakId", lapakId);
            body.put("metode", "qris".equalsIgnoreCase(metode) ? "qris" : "koperasipay");
            body.put("pengambilan", pengambilan);
            body.put("lokasiAmbil", lokasiAmbil);
            body.put("jamAmbil", jamAmbil);
        } catch (Exception ignored) {
        }

        boolean qris = "qris".equalsIgnoreCase(metode);

        api.post("/api/v2/student/orders/checkout", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) -> callback.onDone(
                    error,
                    qris
                            ? "Pesanan dibuat. Selesaikan pembayaran QRIS di halaman Pesanan."
                            : "Checkout berhasil dibayar dari KoperasiPay."
            ));
        });
    }

    // ==========================================
    // MARKETPLACE
    // ==========================================

    public void buyMarketplaceItem(MarketplaceItem item, int quantity, ResultCallback callback) {
        buyMarketplaceItem(item, quantity, "koperasipay", "Ambil di lapak", "Gedung A", "08:00 - 16:00", callback);
    }

    public void buyMarketplaceItem(
            MarketplaceItem item,
            int quantity,
            String metode,
            ResultCallback callback
    ) {
        buyMarketplaceItem(item, quantity, metode, "Ambil di lapak", "Gedung A", "08:00 - 16:00", callback);
    }

    public void buyMarketplaceItem(
            MarketplaceItem item,
            int quantity,
            String metode,
            String pengambilan,
            String lokasiAmbil,
            String jamAmbil,
            ResultCallback callback
    ) {
        User user = currentUser.getValue();

        if (user == null) {
            callback.onDone("Sesi pengguna tidak ditemukan.", null);
            return;
        }

        if (!user.isVerified()) {
            callback.onDone("Akun Anda belum terverifikasi.", null);
            return;
        }

        int qty = Math.max(1, quantity);
        boolean qris = "qris".equalsIgnoreCase(metode);
        JSONObject body = new JSONObject();

        try {
            body.put("produkId", item.getId());
            body.put("jumlah", qty);
            body.put("metode", qris ? "qris" : "koperasipay");
            body.put("pengambilan", pengambilan);
            body.put("lokasiAmbil", lokasiAmbil);
            body.put("jamAmbil", jamAmbil);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/orders", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) -> callback.onDone(
                    error,
                    qris
                            ? "Pesanan dibuat. Selesaikan pembayaran QRIS."
                            : "Pesanan berhasil dibuat dan dibayar dari KoperasiPay."
            ));
        });
    }

    public void addMarketplaceItem(
            String title,
            String description,
            double price,
            String category,
            boolean isFestivalItem,
            String rentalUnit,
            String imageUri,
            ResultCallback callback
    ) {
        User user = currentUser.getValue();

        if (user == null) {
            callback.onDone("Sesi pengguna tidak ditemukan.", null);
            return;
        }

        api.get("/api/v2/student/lapak", lapakResult -> {
            if (!lapakResult.isSuccess()) {
                callback.onDone(lapakResult.error(), null);
                return;
            }

            JSONArray lapakRows = lapakResult.body.optJSONArray("lapak");
            String lapakId = "";

            if (lapakRows != null && lapakRows.length() > 0) {
                JSONObject lapak = lapakRows.optJSONObject(0);
                lapakId = lapak != null ? lapak.optString("id", "") : "";
            }

            if (!lapakId.isEmpty()) {
                publishProduct(lapakId, title, description, price, category, imageUri, callback);
                return;
            }

            JSONObject lapakBody = new JSONObject();

            try {
                lapakBody.put("nama", "Lapak " + user.getNama());
                lapakBody.put("deskripsi", "Lapak resmi anggota KoperasiKita.");
                lapakBody.put("kategori", "Lainnya");
            } catch (Exception ignored) {
            }

            api.post("/api/v2/student/lapak", lapakBody, createResult -> {
                if (!createResult.isSuccess()) {
                    callback.onDone(createResult.error(), null);
                    return;
                }

                String newLapakId = createResult.body.optString("id", "");

                if (newLapakId.isEmpty()) {
                    callback.onDone("Lapak baru tidak dapat dibuat.", null);
                    return;
                }

                publishProduct(newLapakId, title, description, price, category, imageUri, callback);
            });
        });
    }

    private void publishProduct(
            String lapakId,
            String title,
            String description,
            double price,
            String category,
            String imageUri,
            ResultCallback callback
    ) {
        if (imageUri == null || imageUri.trim().isEmpty()
                || imageUri.startsWith("http")) {
            createProduct(lapakId, title, description, price, category, imageUri, callback);
            return;
        }

        try {
            android.net.Uri uri = android.net.Uri.parse(imageUri);
            android.content.ContentResolver resolver =
                    KoperasiApp.context().getContentResolver();
            String mime = resolver.getType(uri);

            if (mime == null) {
                mime = "image/jpeg";
            }

            java.io.InputStream input = resolver.openInputStream(uri);

            if (input == null) {
                createProduct(lapakId, title, description, price, category, "", callback);
                return;
            }

            java.io.ByteArrayOutputStream buffer = new java.io.ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int read;

            while ((read = input.read(chunk)) != -1) {
                buffer.write(chunk, 0, read);
            }

            input.close();

            String extension = mime.contains("png") ? "png" : "jpg";

            api.postMultipart(
                    "/api/v2/student/uploads",
                    "file",
                    "produk." + extension,
                    mime,
                    buffer.toByteArray(),
                    uploadResult -> {
                        if (!uploadResult.isSuccess()) {
                            callback.onDone(uploadResult.error(), null);
                            return;
                        }

                        String url = uploadResult.body.optString("url", "");

                        createProduct(
                                lapakId,
                                title,
                                description,
                                price,
                                category,
                                url,
                                callback
                        );
                    }
            );

        } catch (Exception error) {
            createProduct(lapakId, title, description, price, category, "", callback);
        }
    }

    private void createProduct(
            String lapakId,
            String title,
            String description,
            double price,
            String category,
            String imageUrl,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();

        try {
            body.put("lapakId", lapakId);
            body.put("nama", title);
            body.put("deskripsi", description);
            body.put("harga", price);
            body.put("stok", 10);
            body.put("kategori", category);
            body.put("gambarUrl", imageUrl == null ? "" : imageUrl);
            body.put("status", "Aktif");
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/products", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Produk berhasil dipublikasikan."));
        });
    }

    // ==========================================
    // PESANAN
    // ==========================================

    public void cancelOrder(String orderId, ResultCallback callback) {
        api.put("/api/v2/student/orders/" + orderId + "/cancel", new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Pesanan dibatalkan."));
        });
    }

    /* Pembeli menandai pesanan diterima -> escrow diteruskan ke penjual. */
    public void completeOrder(Order order, ResultCallback callback) {
        if (order == null || order.getId() == null || order.getId().isEmpty()) {
            callback.onDone("Pesanan tidak ditemukan.", null);
            return;
        }

        String path = order.isGrup()
                ? "/api/v2/student/orders/grup/" + order.getGrup() + "/selesai"
                : "/api/v2/student/orders/" + order.getId() + "/selesai";

        api.post(path, new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Pesanan diterima. Dana diteruskan ke penjual."));
        });
    }

    public void cancelAllOrders(ResultCallback callback) {
        api.post("/api/v2/student/orders/batal-semua", new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Semua pesanan berhasil dibatalkan."));
        });
    }

    public void cancelGroupOrder(Order order, ResultCallback callback) {        if (order == null || !order.isGrup()) {
            cancelOrder(order == null ? "" : order.getId(), callback);
            return;
        }

        api.post("/api/v2/student/orders/grup/" + order.getGrup() + "/batal",
                new JSONObject(), result -> {
                    if (!result.isSuccess()) {
                        callback.onDone(result.error(), null);
                        return;
                    }

                    loadDashboard((error, info) ->
                            callback.onDone(error, "Semua pesanan dalam grup dibatalkan."));
                });
    }

    /* QRIS pesanan tunggal maupun gabungan. */
    public void fetchOrderQris(Order order, JsonCallback callback) {
        if (order == null) {
            callback.onResult(null, "Pesanan tidak ditemukan.");
            return;
        }

        String path = order.isGrup()
                ? "/api/v2/student/orders/grup/" + order.getGrup() + "/qris"
                : "/api/v2/student/orders/" + order.getId() + "/qris";

        api.get(path, result -> {
            if (!result.isSuccess()) {
                callback.onResult(null, result.error());
                return;
            }

            callback.onResult(result.body, null);
        });
    }

    public void payOrderQris(Order order, ResultCallback callback) {
        if (order == null) {
            callback.onDone("Pesanan tidak ditemukan.", null);
            return;
        }

        String path = order.isGrup()
                ? "/api/v2/student/orders/grup/" + order.getGrup() + "/qris/pay"
                : "/api/v2/student/orders/" + order.getId() + "/qris/pay";

        api.post(path, new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Pembayaran QRIS berhasil."));
        });
    }

    public void checkOrderStatus(Order order, JsonCallback callback) {        if (order == null) {
            callback.onResult(null, "Pesanan tidak ditemukan.");
            return;
        }

        if (order.isGrup()) {
            fetchOrderQris(order, (data, error) -> {
                // Grup yang sudah dibayar tidak lagi mengembalikan QRIS.
                callback.onResult(null, error == null ? "paid" : "pending");
            });
            return;
        }

        api.get("/api/v2/student/orders/" + order.getId(), result -> {
            if (!result.isSuccess()) {
                callback.onResult(null, result.error());
                return;
            }

            callback.onResult(result.body, null);
        });
    }

    /* ==========================================
       PAJAK / IURAN BULANAN
       ========================================== */

    public interface PaidCallback {
        void onResult(boolean paid, String error);
    }

    /** Cek apakah pesanan sudah dibayar (untuk QRIS yang dipindai di luar). */
    public void isOrderPaid(Order order, PaidCallback callback) {
        if (order == null) {
            callback.onResult(false, "Pesanan tidak ditemukan.");
            return;
        }

        if (order.isGrup()) {
            api.get("/api/v2/student/orders/grup/" + order.getGrup() + "/qris", result -> {
                if (result.status == 0) {
                    callback.onResult(false, result.error());
                    return;
                }

                if (result.isSuccess()) {
                    callback.onResult(false, null);
                    return;
                }

                // Grup yang sudah lunas tidak lagi menyediakan QRIS.
                callback.onResult(true, null);
            });
            return;
        }

        api.get("/api/v2/student/orders/" + order.getId(), result -> {
            if (!result.isSuccess()) {
                callback.onResult(false, result.error());
                return;
            }

            String status = result.body.optString("status", "pending_payment");
            callback.onResult(!"pending_payment".equals(status), null);
        });
    }

    /** Bayar QRIS hasil pindai (dari kamera/galeri KoperasiPay). */
    public void payScannedQris(String content, ResultCallback callback) {
        String qr = content == null ? "" : content.trim();
        String grup = "";
        String token = "";

        if (qr.contains("/bayar-pajak/")) {
            String tokenPajak = qr.split("/bayar-pajak/")[1].split("[?#]")[0];

            api.post("/api/v2/public/pajak/" + tokenPajak + "/confirm",
                    new JSONObject(), result -> {
                        if (!result.isSuccess()) {
                            callback.onDone(result.error(), null);
                            return;
                        }

                        loadDashboard((error, info) ->
                                callback.onDone(error, "Iuran bulanan berhasil dibayar."));
                    });
            return;
        }

        if (qr.startsWith("KOPERASIKITA-QRIS:")) {
            try {
                JSONObject payload = new JSONObject(
                        qr.substring("KOPERASIKITA-QRIS:".length()));
                token = payload.optString("order", "");
            } catch (Exception ignored) {
            }
        } else if (qr.contains("/bayar-grup/")) {
            grup = qr.split("/bayar-grup/")[1].split("[?#]")[0];
        } else if (qr.contains("/bayar/")) {
            token = qr.split("/bayar/")[1].split("[?#]")[0];
        }

        if (grup.isEmpty() && token.isEmpty()) {
            callback.onDone("QR ini bukan QRIS KoperasiKita.", null);
            return;
        }

        String path = !grup.isEmpty()
                ? "/api/v2/student/orders/grup/" + grup + "/qris/pay"
                : "/api/v2/student/orders/" + token + "/qris/pay";

        api.post(path, new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Pembayaran QRIS berhasil."));
        });
    }

    public interface JsonCallback {
        void onResult(JSONObject data, String error);
    }

    public void fetchPajakQris(String id, JsonCallback callback) {
        api.post("/api/v2/student/pajak/" + id + "/qris", new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onResult(null, result.error());
                return;
            }

            callback.onResult(result.body, null);
        });
    }

    public void payPajakFromWallet(String id, ResultCallback callback) {
        api.post("/api/v2/student/pajak/" + id + "/bayar", new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            pajakTertunda = null;
            loadDashboard((error, info) ->
                    callback.onDone(error, "Iuran bulanan berhasil dibayar."));
        });
    }

    /** True jika tidak ada lagi tagihan iuran yang belum dibayar. */
    public void cekPajakLunas(PaidCallback callback) {
        api.get("/api/v2/student/pajak", result -> {
            if (!result.isSuccess()) {
                callback.onResult(false, result.error());
                return;
            }

            org.json.JSONArray rows = result.body.optJSONArray("tagihan");
            boolean lunas = true;

            if (rows != null) {
                for (int i = 0; i < rows.length(); i++) {
                    org.json.JSONObject row = rows.optJSONObject(i);

                    if (row != null && "unpaid".equals(row.optString("status"))) {
                        lunas = false;
                        break;
                    }
                }
            }

            callback.onResult(lunas, null);
        });
    }

    public void checkPajakPublic(String token, JsonCallback callback) {        api.get("/api/v2/public/pajak/" + token, result -> {
            if (!result.isSuccess()) {
                callback.onResult(null, result.error());
                return;
            }

            callback.onResult(result.body, null);
        });
    }

    public void confirmPajakPublic(String token, ResultCallback callback) {
        api.post("/api/v2/public/pajak/" + token + "/confirm", new JSONObject(), result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            pajakTertunda = null;
            callback.onDone(null, "Pembayaran iuran diterima.");
        });
    }

    // ==========================================
    // DOMPET
    // ==========================================

    public void requestTopUp(double amount, TopUpCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("nominal", Math.round(amount));
            body.put("withOtp", true);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/wallet/topup/request", body, result -> {
            if (!result.isSuccess()) {
                callback.onReady(null, result.error());
                return;
            }

            String kode = result.body.optString("kode",
                    result.body.optString("code", ""));
            String devOtp = result.body.optString("devOtp", "");
            String pesan = result.body.optString("message", "");
            boolean butuhOtp = result.body.optBoolean(
                    "butuhOtp",
                    !devOtp.isEmpty() || "pending".equals(result.body.optString("status", ""))
            );

            if (!butuhOtp) {
                if (pesan.isEmpty()) {
                    pesan = "Top up berhasil. Saldo KoperasiPay bertambah.";
                }
                TopUpChallenge selesai = new TopUpChallenge(kode, "", pesan, false);
                loadDashboard((dashboardError, info) ->
                        callback.onReady(selesai, null));
                return;
            }

            if (pesan.isEmpty()) {
                pesan = "Masukkan kode OTP 6 digit untuk menyelesaikan top up.";
            }

            callback.onReady(
                    new TopUpChallenge(kode, devOtp, pesan, true),
                    null
            );
        });
    }

    public void confirmTopUp(String code, String otp, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("code", code);
            body.put("otp", otp);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/wallet/topup/confirm", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            String pesan = result.body.optString("message",
                    "Top up berhasil. Saldo KoperasiPay bertambah.");
            loadDashboard((error, info) ->
                    callback.onDone(error, pesan));
        });
    }

    // ==========================================
    // PINJAMAN
    // ==========================================

    public void applyLoan(
            double amount,
            String purpose,
            String account,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();

        try {
            body.put("principal", Math.round(amount));
            body.put("purpose", purpose);
            body.put("account", account);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/emergency-loans", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Pengajuan dana darurat terkirim dan menunggu persetujuan pengurus."));
        });
    }

    /* Kembalikan seluruh dana darurat dari saldo KoperasiPay. */
    public void repayLoan(String loanId, ResultCallback callback) {
        repayLoan(loanId, 0, callback);
    }

    public void repayLoan(String loanId, double nominal, ResultCallback callback) {
        if (loanId == null || loanId.trim().isEmpty()) {
            callback.onDone("Pinjaman tidak ditemukan.", null);
            return;
        }

        JSONObject body = new JSONObject();
        try {
            if (nominal > 0) {
                body.put("nominal", Math.round(nominal));
            }
            body.put("requestId", java.util.UUID.randomUUID().toString());
        } catch (Exception ignored) {
        }

        api.post("/api/v2/student/emergency-loans/" + loanId + "/bayar",
                body, result -> {
                    if (!result.isSuccess()) {
                        callback.onDone(result.error(), null);
                        return;
                    }

                    String pesan = result.body.optString("message", "");
                    String sukses = pesan.trim().isEmpty()
                            ? "Pembayaran pinjaman berhasil."
                            : pesan;
                    loadDashboard((error, info) ->
                            callback.onDone(error, sukses));
                });
    }

    public String calculatePlafondLimit(User user) {
        if (user == null || !user.isMahasiswa()) {
            return "Rp 0";
        }

        // Sama dengan MAKS_PINJAMAN_MIKRO di backend.
        return formatRupiah(500000);
    }

    // ==========================================
    // PROFIL & KEAMANAN
    // ==========================================

    public void updateProfile(String nama, String telepon, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("nama", nama);
            body.put("telepon", telepon);
        } catch (Exception ignored) {
        }

        api.put("/api/v2/student/profile", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            loadDashboard((error, info) ->
                    callback.onDone(error, "Profil berhasil diperbarui."));
        });
    }

    public void changePassword(String currentPassword, String newPassword, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("currentPassword", currentPassword);
            body.put("newPassword", newPassword);
        } catch (Exception ignored) {
        }

        api.put("/api/v2/student/password", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            callback.onDone(null, result.message());
        });
    }

    public void requestPasswordReset(String identity, ResultCallback callback) {
        JSONObject body = new JSONObject();
        String key = identity != null && identity.contains("@") ? "email" : "telepon";

        try {
            body.put(key, identity);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/public/password-reset/request", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            String info = result.body.optString("devOtp", "");
            String message = result.body.optString("message", "Kode verifikasi dikirim.");

            callback.onDone(null, info.isEmpty() ? message : message + "\nKode uji: " + info);
        });
    }

    public void directPasswordReset(String email, String nim, String newPassword, ResultCallback callback) {
        JSONObject body = new JSONObject();

        try {
            body.put("email", email == null ? "" : email.trim().toLowerCase(Locale.ROOT));
            body.put("nim", nim == null ? "" : nim.trim());
            body.put("newPassword", newPassword == null ? "" : newPassword);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/public/password-reset/direct", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            callback.onDone(null, result.body.optString(
                    "message",
                    "Kata sandi berhasil direset. Silakan masuk."
            ));
        });
    }

    public void confirmPasswordReset(
            String identity,
            String otp,
            String newPassword,
            ResultCallback callback
    ) {
        JSONObject body = new JSONObject();
        String key = identity != null && identity.contains("@") ? "email" : "telepon";

        try {
            body.put(key, identity);
            body.put("otp", otp);
            body.put("password", newPassword);
        } catch (Exception ignored) {
        }

        api.post("/api/v2/public/password-reset/confirm", body, result -> {
            if (!result.isSuccess()) {
                callback.onDone(result.error(), null);
                return;
            }

            callback.onDone(null, "Kata sandi berhasil diubah. Silakan masuk.");
        });
    }

    // ==========================================
    // UTILITAS
    // ==========================================

    public static String formatRupiah(double amount) {
        NumberFormat formatter = NumberFormat.getCurrencyInstance(new Locale("id", "ID"));
        formatter.setMaximumFractionDigits(0);
        return formatter.format(amount).replace("Rp", "Rp ");
    }

    private static String mapOrderStatus(String status) {
        switch (status == null ? "" : status) {
            case "selesai":
            case "completed":
                return "SELESAI";
            case "rejected":
            case "refunded":
            case "cancelled":
                return "DIBATALKAN";
            case "pending_payment":
                return "MENUNGGU_PEMBAYARAN";
            case "waiting_verification":
                return "MENUNGGU_VERIFIKASI";
            case "confirmed":
            default:
                return "DIBAYAR_TERTAHAN";
        }
    }

    private static String mapLoanStatus(String status) {
        switch (status) {
            case "approved":
            case "disbursed":
                return "AKTIF";
            case "rejected":
                return "DITOLAK";
            case "paid":
            case "repaid":
                return "LUNAS";
            default:
                return "MENUNGGU_PERSETUJUAN";
        }
    }

    private static long parseIsoTime(String value) {
        if (value == null || value.trim().isEmpty()) {
            return System.currentTimeMillis();
        }

        String[] patterns = {
                "yyyy-MM-dd'T'HH:mm:ss.SSSX",
                "yyyy-MM-dd'T'HH:mm:ssX",
                "yyyy-MM-dd"
        };

        for (String pattern : patterns) {
            try {
                SimpleDateFormat format = new SimpleDateFormat(pattern, Locale.US);
                format.setTimeZone(TimeZone.getTimeZone("UTC"));
                Date date = format.parse(value);
                return date != null ? date.getTime() : System.currentTimeMillis();
            } catch (Exception ignored) {
            }
        }

        return System.currentTimeMillis();
    }

}
