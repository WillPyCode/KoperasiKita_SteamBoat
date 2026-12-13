package com.example.demokoperasikita.model;

public class CartItem {
    private String id;
    private String produkId;
    private String nama;
    private double harga;
    private int stok;
    private String gambarUrl;
    private String kategori;
    private String lapakId;
    private String lapak;
    private String penjual;
    private int jumlah;
    private double subtotal;

    public CartItem() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getProdukId() { return produkId; }
    public void setProdukId(String produkId) { this.produkId = produkId; }
    public String getNama() { return nama; }
    public void setNama(String nama) { this.nama = nama; }
    public double getHarga() { return harga; }
    public void setHarga(double harga) { this.harga = harga; }
    public int getStok() { return stok; }
    public void setStok(int stok) { this.stok = stok; }
    public String getGambarUrl() { return gambarUrl; }
    public void setGambarUrl(String gambarUrl) { this.gambarUrl = gambarUrl; }
    public String getKategori() { return kategori; }
    public void setKategori(String kategori) { this.kategori = kategori; }
    public String getLapakId() { return lapakId; }
    public void setLapakId(String lapakId) { this.lapakId = lapakId; }
    public String getLapak() { return lapak; }
    public void setLapak(String lapak) { this.lapak = lapak; }
    public String getPenjual() { return penjual; }
    public void setPenjual(String penjual) { this.penjual = penjual; }
    public int getJumlah() { return jumlah; }
    public void setJumlah(int jumlah) { this.jumlah = jumlah; }
    public double getSubtotal() { return subtotal; }
    public void setSubtotal(double subtotal) { this.subtotal = subtotal; }
}
