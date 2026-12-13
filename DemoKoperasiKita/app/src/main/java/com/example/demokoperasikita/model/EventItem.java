package com.example.demokoperasikita.model;

public class EventItem {
    private long id;
    private String title;
    private String description;
    private String date;
    private String dateLabel;
    private String location;
    private int quota;
    private int tenantCount;
    private String status;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getDate() { return date; }
    public void setDate(String date) { this.date = date; }
    public String getDateLabel() { return dateLabel; }
    public void setDateLabel(String dateLabel) { this.dateLabel = dateLabel; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public int getQuota() { return quota; }
    public void setQuota(int quota) { this.quota = quota; }
    public int getTenantCount() { return tenantCount; }
    public void setTenantCount(int tenantCount) { this.tenantCount = tenantCount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public boolean isActive() { return "active".equalsIgnoreCase(status); }
}
