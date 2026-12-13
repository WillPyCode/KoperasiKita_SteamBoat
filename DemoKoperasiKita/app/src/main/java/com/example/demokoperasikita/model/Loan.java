package com.example.demokoperasikita.model;

public class Loan {
    private String id;
    private String userId;
    private String userName;
    private int tier; // 1, 2, 3
    private double amount; // Pokok
    private int tenorMonths;
    private double interestRate; // 1.5% = 0.015, 1.25% = 0.0125
    private double interestAmount;
    private double totalRepayment;
    private double monthlyInstallment;
    private double remainingAmount;
    private double paidAmount;
    private String status; // "MENUNGGU_PERSETUJUAN", "AKTIF", "LUNAS", "DITOLAK"
    private long startDate;
    private long dueDate;
    private long gracePeriodEndDate; // dueDate + 3 days
    private double dailyFineRate; // Rp 500, Rp 1000, Rp 2000
    private double maxFineCapAmount; // 15%, 20%, 25% of principal
    private double accumulatedFine;
    private int daysOverdue;

    public Loan() {}

    public Loan(String id, String userId, String userName, int tier, double amount, int tenorMonths,
                double interestRate, String status) {
        this.id = id;
        this.userId = userId;
        this.userName = userName;
        this.tier = tier;
        this.amount = amount;
        this.tenorMonths = tenorMonths;
        this.interestRate = interestRate;
        this.status = status;

        this.interestAmount = amount * interestRate * tenorMonths;
        this.totalRepayment = amount + interestAmount;
        this.monthlyInstallment = totalRepayment / tenorMonths;
        this.remainingAmount = totalRepayment;
        this.paidAmount = 0;
        this.startDate = System.currentTimeMillis();
        this.dueDate = startDate + (30L * 24 * 60 * 60 * 1000L * tenorMonths);
        this.gracePeriodEndDate = dueDate + (3L * 24 * 60 * 60 * 1000L);

        if (tier == 1) {
            this.dailyFineRate = 500;
            this.maxFineCapAmount = amount * 0.15;
        } else if (tier == 2) {
            this.dailyFineRate = 1000;
            this.maxFineCapAmount = amount * 0.20;
        } else {
            this.dailyFineRate = 2000;
            this.maxFineCapAmount = amount * 0.25;
        }
        this.accumulatedFine = 0;
        this.daysOverdue = 0;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getUserName() { return userName; }
    public int getTier() { return tier; }
    public double getAmount() { return amount; }
    public int getTenorMonths() { return tenorMonths; }
    public double getInterestRate() { return interestRate; }
    public double getInterestAmount() { return interestAmount; }
    public double getTotalRepayment() { return totalRepayment; }
    public double getMonthlyInstallment() { return monthlyInstallment; }
    public double getRemainingAmount() { return remainingAmount; }
    public void setRemainingAmount(double remainingAmount) { this.remainingAmount = remainingAmount; }
    public double getPaidAmount() { return paidAmount; }
    public void setPaidAmount(double paidAmount) { this.paidAmount = paidAmount; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public long getStartDate() { return startDate; }
    public void setStartDate(long startDate) { this.startDate = startDate; }
    public long getDueDate() { return dueDate; }
    public void setDueDate(long dueDate) { this.dueDate = dueDate; }
    public long getGracePeriodEndDate() { return gracePeriodEndDate; }
    public void setGracePeriodEndDate(long gracePeriodEndDate) { this.gracePeriodEndDate = gracePeriodEndDate; }
    public double getDailyFineRate() { return dailyFineRate; }
    public double getMaxFineCapAmount() { return maxFineCapAmount; }
    public double getAccumulatedFine() { return accumulatedFine; }
    public void setAccumulatedFine(double accumulatedFine) { this.accumulatedFine = accumulatedFine; }
    public int getDaysOverdue() { return daysOverdue; }
    public void setDaysOverdue(int daysOverdue) { this.daysOverdue = daysOverdue; }

    public void setTier(int tier) { this.tier = tier; }
    public void setUserId(String userId) { this.userId = userId; }
    public void setUserName(String userName) { this.userName = userName; }
    public void setAmount(double amount) { this.amount = amount; }
    public void setTenorMonths(int tenorMonths) { this.tenorMonths = tenorMonths; }
    public void setInterestRate(double interestRate) { this.interestRate = interestRate; }
    public void setInterestAmount(double interestAmount) { this.interestAmount = interestAmount; }
    public void setTotalRepayment(double totalRepayment) { this.totalRepayment = totalRepayment; }
    public void setMonthlyInstallment(double monthlyInstallment) { this.monthlyInstallment = monthlyInstallment; }
}
