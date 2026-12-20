package com.example.demokoperasikita.model;

public class Mutation {
    private String id;
    private String userId;
    private String type; // "TOPUP", "WITHDRAW", "AUTO_DEBIT", "PAYMENT", "ESCROW_RELEASE", "LOAN_DISBURSE", "LOAN_PAYMENT", "PENALTY"
    private double amount;
    private String description;
    private long timestamp;
    private String status; // "BERHASIL", "MENUNGGU", "DITOLAK"

    public Mutation() {}

    public Mutation(String id, String userId, String type, double amount, String description, long timestamp, String status) {
        this.id = id;
        this.userId = userId;
        this.type = type;
        this.amount = amount;
        this.description = description;
        this.timestamp = timestamp;
        this.status = status;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getType() { return type; }
    public double getAmount() { return amount; }
    public String getDescription() { return description; }
    public long getTimestamp() { return timestamp; }
    public String getStatus() { return status; }

    public void setStatus(String status) { this.status = status; }
}
