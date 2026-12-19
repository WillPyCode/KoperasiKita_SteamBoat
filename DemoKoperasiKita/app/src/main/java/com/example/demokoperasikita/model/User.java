package com.example.demokoperasikita.model;

public class User {
    private String id;
    private String nama;
    private String email;
    private String password;
    private String kategori; // "mahasiswa", "dosen", "umum"
    private String statusVerifikasi; // "BELUM_VERIF", "MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITOLAK", "MENUNGGU_UPGRADE"
    private String nik;
    private String nim;
    private String prodi;
    private String fotoKtpUri;
    private String fotoKtmUri;
    private String buktiJaminanUri;
    private String alasanPenolakan;
    private double saldoAktif;
    private double saldoTertahan; // Escrow
    private double uangJaminan; // Default Rp 25.000 upon verification
    private double simpananWajib; // Accumulated Rp 10.000 / mo
    private double tunggakanIuran; // Unpaid monthly fee
    private int pinjamanLunasTier1Count;
    private int pinjamanLunasTier2Count;
    private long tanggalRegistrasi;
    private long tanggalTerverifikasi;

    public User() {
    }

    public User(String id, String nama, String email, String password, String kategori, String statusVerifikasi,
                double saldoAktif, double uangJaminan, double simpananWajib) {
        this.id = id;
        this.nama = nama;
        this.email = email;
        this.password = password;
        this.kategori = kategori;
        this.statusVerifikasi = statusVerifikasi;
        this.saldoAktif = saldoAktif;
        this.uangJaminan = uangJaminan;
        this.simpananWajib = simpananWajib;
        this.saldoTertahan = 0;
        this.tunggakanIuran = 0;
        this.pinjamanLunasTier1Count = 0;
        this.pinjamanLunasTier2Count = 0;
        this.tanggalRegistrasi = System.currentTimeMillis();
        this.tanggalTerverifikasi = System.currentTimeMillis();
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getNama() { return nama; }
    public void setNama(String nama) { this.nama = nama; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getKategori() { return kategori; }
    public void setKategori(String kategori) { this.kategori = kategori; }

    public String getStatusVerifikasi() { return statusVerifikasi; }
    public void setStatusVerifikasi(String statusVerifikasi) { this.statusVerifikasi = statusVerifikasi; }

    public String getNik() { return nik; }
    public void setNik(String nik) { this.nik = nik; }

    public String getNim() { return nim; }
    public void setNim(String nim) { this.nim = nim; }

    public String getProdi() { return prodi; }
    public void setProdi(String prodi) { this.prodi = prodi; }

    public String getFotoKtpUri() { return fotoKtpUri; }
    public void setFotoKtpUri(String fotoKtpUri) { this.fotoKtpUri = fotoKtpUri; }

    public String getFotoKtmUri() { return fotoKtmUri; }
    public void setFotoKtmUri(String fotoKtmUri) { this.fotoKtmUri = fotoKtmUri; }

    public String getBuktiJaminanUri() { return buktiJaminanUri; }
    public void setBuktiJaminanUri(String buktiJaminanUri) { this.buktiJaminanUri = buktiJaminanUri; }

    public String getAlasanPenolakan() { return alasanPenolakan; }
    public void setAlasanPenolakan(String alasanPenolakan) { this.alasanPenolakan = alasanPenolakan; }

    public double getSaldoAktif() { return saldoAktif; }
    public void setSaldoAktif(double saldoAktif) { this.saldoAktif = saldoAktif; }

    public double getSaldoTertahan() { return saldoTertahan; }
    public void setSaldoTertahan(double saldoTertahan) { this.saldoTertahan = saldoTertahan; }

    public double getUangJaminan() { return uangJaminan; }
    public void setUangJaminan(double uangJaminan) { this.uangJaminan = uangJaminan; }

    public double getSimpananWajib() { return simpananWajib; }
    public void setSimpananWajib(double simpananWajib) { this.simpananWajib = simpananWajib; }

    public double getTunggakanIuran() { return tunggakanIuran; }
    public void setTunggakanIuran(double tunggakanIuran) { this.tunggakanIuran = tunggakanIuran; }

    public int getPinjamanLunasTier1Count() { return pinjamanLunasTier1Count; }
    public void setPinjamanLunasTier1Count(int pinjamanLunasTier1Count) { this.pinjamanLunasTier1Count = pinjamanLunasTier1Count; }

    public int getPinjamanLunasTier2Count() { return pinjamanLunasTier2Count; }
    public void setPinjamanLunasTier2Count(int pinjamanLunasTier2Count) { this.pinjamanLunasTier2Count = pinjamanLunasTier2Count; }

    public long getTanggalRegistrasi() { return tanggalRegistrasi; }
    public void setTanggalRegistrasi(long tanggalRegistrasi) { this.tanggalRegistrasi = tanggalRegistrasi; }

    public long getTanggalTerverifikasi() { return tanggalTerverifikasi; }
    public void setTanggalTerverifikasi(long tanggalTerverifikasi) { this.tanggalTerverifikasi = tanggalTerverifikasi; }

    public boolean isMahasiswa() {
        return "mahasiswa".equalsIgnoreCase(kategori);
    }

    public boolean isVerified() {
        return "TERVERIFIKASI".equalsIgnoreCase(statusVerifikasi);
    }

    public long getAccountAgeDays() {
        if (tanggalTerverifikasi <= 0) return 0;
        long diffMs = System.currentTimeMillis() - tanggalTerverifikasi;
        return diffMs / (1000L * 60 * 60 * 24);
    }
}
