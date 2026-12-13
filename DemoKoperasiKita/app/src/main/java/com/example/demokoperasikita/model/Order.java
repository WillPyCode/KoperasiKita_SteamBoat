package com.example.demokoperasikita.model;

public class Order {
    private String id;
    private String buyerId;
    private String buyerName;
    private String sellerId;
    private String sellerName;
    private String itemId;
    private String itemTitle;
    private double totalPrice;
    private int rentalDuration; // 0 if regular item
    private String rentalUnit; // "HARI", "JAM", or ""
    private String status; // "DIBAYAR_TERTAHAN", "SELESAI", "DIBATALKAN"
    private long timestamp;

    /* Data tambahan dari portal web (checkout bersama & QRIS). */
    private String kode = "";
    private String grup = "";
    private String metode = "koperasipay";
    private String referensi = "";
    private String tanggal = "";
    private int jumlahPesanan = 1;
    private boolean bisaDiselesaikan;
    private boolean bisaDibatalkan;
    private String pengambilan = "Ambil di lapak";
    private String lokasiAmbil = "Gedung A";
    private String jamAmbil = "";

    public Order() {}

    public Order(String id, String buyerId, String buyerName, String sellerId, String sellerName,
                 String itemId, String itemTitle, double totalPrice, int rentalDuration,
                 String rentalUnit, String status, long timestamp) {
        this.id = id;
        this.buyerId = buyerId;
        this.buyerName = buyerName;
        this.sellerId = sellerId;
        this.sellerName = sellerName;
        this.itemId = itemId;
        this.itemTitle = itemTitle;
        this.totalPrice = totalPrice;
        this.rentalDuration = rentalDuration;
        this.rentalUnit = rentalUnit;
        this.status = status;
        this.timestamp = timestamp;
    }

    public String getId() { return id; }
    public String getBuyerId() { return buyerId; }
    public String getBuyerName() { return buyerName; }
    public String getSellerId() { return sellerId; }
    public String getSellerName() { return sellerName; }
    public String getItemId() { return itemId; }
    public String getItemTitle() { return itemTitle; }
    public double getTotalPrice() { return totalPrice; }
    public int getRentalDuration() { return rentalDuration; }
    public String getRentalUnit() { return rentalUnit; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public long getTimestamp() { return timestamp; }

    public void setTotalPrice(double totalPrice) { this.totalPrice = totalPrice; }
    public void setItemTitle(String itemTitle) { this.itemTitle = itemTitle; }
    public void setSellerName(String sellerName) { this.sellerName = sellerName; }

    public String getKode() { return kode; }
    public void setKode(String kode) { this.kode = kode; }
    public String getGrup() { return grup; }
    public void setGrup(String grup) { this.grup = grup; }
    public boolean isGrup() { return grup != null && !grup.trim().isEmpty(); }
    public String getMetode() { return metode; }
    public void setMetode(String metode) { this.metode = metode; }
    public String getReferensi() { return referensi; }
    public void setReferensi(String referensi) { this.referensi = referensi; }
    public String getTanggal() { return tanggal; }
    public void setTanggal(String tanggal) { this.tanggal = tanggal; }
    public int getJumlahPesanan() { return jumlahPesanan; }
    public void setJumlahPesanan(int jumlahPesanan) { this.jumlahPesanan = jumlahPesanan; }
    public boolean isBisaDiselesaikan() { return bisaDiselesaikan; }
    public void setBisaDiselesaikan(boolean bisaDiselesaikan) { this.bisaDiselesaikan = bisaDiselesaikan; }
    public boolean isBisaDibatalkan() { return bisaDibatalkan; }
    public String getPengambilan() { return pengambilan; }
    public void setPengambilan(String v) { this.pengambilan = v; }
    public String getLokasiAmbil() { return lokasiAmbil; }
    public void setLokasiAmbil(String v) { this.lokasiAmbil = v; }
    public String getJamAmbil() { return jamAmbil; }
    public void setJamAmbil(String v) { this.jamAmbil = v; }
    public void setBisaDibatalkan(boolean bisaDibatalkan) { this.bisaDibatalkan = bisaDibatalkan; }
}
