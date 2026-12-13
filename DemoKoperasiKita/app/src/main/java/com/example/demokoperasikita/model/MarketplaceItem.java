package com.example.demokoperasikita.model;

public class MarketplaceItem {
    private String id;
    private String sellerId;
    private String sellerName;
    private String title;
    private String description;
    private double price;
    private String category; // "Produk & Makanan Harian", "Jasa & Skill", "Barang Bekas (Preloved)", "Sewa Alat (P2P Rental)"
    private boolean isFestivalItem; // PO Festival Kampus • Gratis Sewa Lapak
    private String rentalUnit; // "HARI", "JAM", or ""
    private String imageUri;
    private String lapakId = "";
    private int stock;
    private float rating;

    public MarketplaceItem() {}

    public MarketplaceItem(String id, String sellerId, String sellerName, String title, String description,
                           double price, String category, boolean isFestivalItem, String rentalUnit, String imageUri) {
        this.id = id;
        this.sellerId = sellerId;
        this.sellerName = sellerName;
        this.title = title;
        this.description = description;
        this.price = price;
        this.category = category;
        this.isFestivalItem = isFestivalItem;
        this.rentalUnit = rentalUnit;
        this.imageUri = imageUri;
        this.stock = 10;
        this.rating = 4.8f;
    }

    public String getId() { return id; }
    public String getSellerId() { return sellerId; }
    public String getSellerName() { return sellerName; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public double getPrice() { return price; }
    public String getCategory() { return category; }
    public boolean isFestivalItem() { return isFestivalItem; }
    public String getRentalUnit() { return rentalUnit; }
    public String getImageUri() { return imageUri; }
    public String getLapakId() { return lapakId; }
    public void setLapakId(String lapakId) { this.lapakId = lapakId; }
    public int getStock() { return stock; }
    public void setStock(int stock) { this.stock = stock; }
    public void setSellerId(String sellerId) { this.sellerId = sellerId; }
    public float getRating() { return rating; }
    public void setRating(float rating) { this.rating = rating; }
}
