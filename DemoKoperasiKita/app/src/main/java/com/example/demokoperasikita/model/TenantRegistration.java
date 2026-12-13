package com.example.demokoperasikita.model;

public class TenantRegistration {
    private long id;
    private String event;
    private String date;
    private String boothName;
    private String category;
    private String productSummary;
    private String notes;
    private String status;
    private String statusLabel;
    private String adminNote;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }
    public String getEvent() { return event; }
    public void setEvent(String event) { this.event = event; }
    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }
    public String getBoothName() { return boothName; }
    public void setBoothName(String boothName) { this.boothName = boothName; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getProductSummary() { return productSummary; }
    public void setProductSummary(String productSummary) { this.productSummary = productSummary; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getStatusLabel() { return statusLabel; }
    public void setStatusLabel(String statusLabel) { this.statusLabel = statusLabel; }
    public String getAdminNote() { return adminNote; }
    public void setAdminNote(String adminNote) { this.adminNote = adminNote; }
}
