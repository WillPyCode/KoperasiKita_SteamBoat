import { useState, useEffect } from "react";
import {
  UserPlus,
  UserRound,
  Mail,
  Phone,
  LockKeyhole,
  Eye,
  EyeOff,
  X,
  Clock,
  ArrowLeft,
  GraduationCap,
  BadgeCheck
} from "lucide-react";

import { daftarMahasiswa } from "../api/pendaftaran";
import { UIB_PRODI_LIST } from "../utils/prodi";

import "./RegisterModal.css";

export default function RegisterModal({ onClose }) {
  const [form, setForm] = useState({
    nama: "",
    nim: "",
    email: "",
    prodi: "",
    telepon: "",
    password: "",
    confirmPassword: ""
  });

  const [account, setAccount] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [agree, setAgree] = useState(false);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const bersih =
      name === "telepon"
        ? value.replace(/\D/g, "").slice(0, 15)
        : name === "nim"
        ? value.replace(/\D/g, "").slice(0, 10)
        : value;
    setForm((prev) => ({ ...prev, [name]: bersih }));
    setError("");
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    if (form.nama.trim().length < 2) {
      setError("Nama lengkap wajib diisi.");
      return;
    }

    if (!/^[0-9]{5,10}$/.test(form.nim.trim())) {
      setError("NIM tidak valid. Gunakan 5–10 digit angka.");
      return;
    }

    if (!form.email.trim()) {
      setError("Email wajib diisi.");
      return;
    }

    if (form.password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Konfirmasi kata sandi tidak sesuai.");
      return;
    }

    if (form.telepon && !/^[0-9]{9,15}$/.test(form.telepon)) {
      setError("Nomor WhatsApp harus berupa angka 9–15 digit.");
      return;
    }

    if (!agree) {
      setError("Centang pernyataan persetujuan sebelum mendaftar.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await daftarMahasiswa({
        nama: form.nama,
        nim: form.nim,
        email: form.email,
        prodi: form.prodi,
        telepon: form.telepon,
        password: form.password
      });

      setAccount({
        nama: result.account?.nama || form.nama,
        nim: result.account?.nim || form.nim,
        email: result.account?.email || form.email,
        major: result.account?.major || form.prodi,
        status: "pending"
      });
      setForm({
        nama: "",
        nim: "",
        email: "",
        prodi: "",
        telepon: "",
        password: "",
        confirmPassword: ""
      });
      setAgree(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
      setSuccess(true);
    } catch (err) {
      setError(err?.message || "Gagal mendaftar. Silakan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="register-overlay" onClick={onClose}>
      <section
        className="register-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="register-close"
          onClick={onClose}
          aria-label="Tutup registrasi"
        >
          <X size={23} />
        </button>

        {!success ? (
          <>
            <div className="register-icon">
              <UserPlus size={32} />
            </div>

            <h2 id="register-title">Daftar Akun Mahasiswa</h2>

            <p className="register-subtitle">
              Isi data diri Anda. Setelah mendaftar, akun akan diperiksa dan
              disetujui oleh tim Humas koperasi.
            </p>

            <form className="register-form" onSubmit={handleRegister}>
              <label htmlFor="register-nama">
                <UserRound size={17} />
                Nama Lengkap
              </label>

              <input
                id="register-nama"
                name="nama"
                type="text"
                placeholder="Nama sesuai data kampus"
                value={form.nama}
                onChange={handleChange}
                autoComplete="name"
                maxLength={150}
                autoFocus
                required
              />

              <label htmlFor="register-nim">
                <GraduationCap size={17} />
                NIM
              </label>

              <input
                id="register-nim"
                name="nim"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{5,10}"
                maxLength={10}
                placeholder="Contoh: 2532001"
                value={form.nim}
                onChange={handleChange}
                onKeyDown={(e) => {
                  if (
                    e.key.length === 1 &&
                    !/[0-9]/.test(e.key) &&
                    !e.ctrlKey &&
                    !e.metaKey
                  ) {
                    e.preventDefault();
                  }
                }}
                autoComplete="username"
                spellCheck={false}
                required
              />

              <label htmlFor="register-campus-email">
                <Mail size={17} />
                Email
              </label>

              <input
                id="register-campus-email"
                name="email"
                type="email"
                placeholder="nama@email.com"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                inputMode="email"
                maxLength={150}
                spellCheck={false}
                required
              />

              <label htmlFor="register-prodi">
                <GraduationCap size={17} />
                Program Studi
                <span className="field-optional">Opsional</span>
              </label>

              <select
                id="register-prodi"
                name="prodi"
                value={form.prodi}
                onChange={handleChange}
              >
                <option value="">Pilih program studi</option>
                {UIB_PRODI_LIST.map((prodi) => (
                  <option key={prodi} value={prodi}>
                    {prodi}
                  </option>
                ))}
              </select>

              <label htmlFor="register-phone">
                <Phone size={17} />
                Nomor WhatsApp
                <span className="field-optional">Opsional</span>
              </label>

              <input
                id="register-phone"
                name="telepon"
                type="tel"
                placeholder="081234567890"
                value={form.telepon}
                onChange={handleChange}
                onKeyDown={(e) => {
                  if (
                    e.key.length === 1 &&
                    !/[0-9]/.test(e.key) &&
                    !e.ctrlKey &&
                    !e.metaKey
                  ) {
                    e.preventDefault();
                  }
                }}
                autoComplete="tel"
                inputMode="numeric"
                pattern="[0-9]{9,15}"
                maxLength={15}
              />

              <label htmlFor="register-password">
                <LockKeyhole size={17} />
                Kata Sandi
              </label>

              <div className="register-password-wrapper">
                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimal 8 karakter"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  required
                maxLength={72}
                />

                <button
                  type="button"
                  className="register-eye"
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>

              <label htmlFor="register-confirm-password">
                <LockKeyhole size={17} />
                Konfirmasi Kata Sandi
              </label>

              <div className="register-password-wrapper">
                <input
                  id="register-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Ulangi kata sandi"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  required
                maxLength={72}
                />

                <button
                  type="button"
                  className="register-eye"
                  aria-label={
                    showConfirmPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <EyeOff size={20} />
                  ) : (
                    <Eye size={20} />
                  )}
                </button>
              </div>

              <label className="register-check">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => {
                    setAgree(e.target.checked);
                    setError("");
                  }}
                  required
                />
                <span>
                  Saya menyetujui data yang saya isi digunakan untuk verifikasi
                  keanggotaan koperasi.
                </span>
              </label>

              {error && (
                <p className="register-error" role="alert">
                  {error}
                </p>
              )}

              <div className="register-notice">
                <Clock size={19} />
                <p>
                  Setelah mendaftar, akun berstatus <strong>menunggu</strong>{" "}
                  hingga disetujui tim Humas. Setelah disetujui, mahasiswa dapat
                  bertransaksi, membuka lapak, dan mengajukan dana darurat.
                </p>
              </div>

              <button
                type="submit"
                className="register-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Mengirim..." : "Daftar Sekarang"}
              </button>
            </form>

            <div className="register-footer">
              <span>Sudah punya akun?</span>
              <button type="button" onClick={onClose}>
                Masuk
              </button>
            </div>
          </>
        ) : (
          <div className="register-success">
            <div className="register-icon pending">
              <Clock size={40} />
            </div>

            <h2 id="register-title">Menunggu ACC Humas</h2>

            <p className="register-subtitle">
              Pendaftaran berhasil dikirim ke server koperasi.
            </p>

            <div className="register-account-info">
              <span>Nama Lengkap</span>
              <strong>{account?.nama}</strong>

              <span>NIM</span>
              <strong>{account?.nim}</strong>

              <span>Email</span>
              <strong>{account?.email}</strong>

              <span>Program Studi</span>
              <strong>{account?.major || "-"}</strong>

              <span>Status</span>
              <div className="register-status">Menunggu Persetujuan</div>
            </div>

            <p className="register-info-note">
              <BadgeCheck size={17} style={{ verticalAlign: "-3px" }} /> Akun
              tersimpan di database. Tim Humas akan memverifikasi pendaftaran
              sebelum akun dapat digunakan.
            </p>

            <button
              type="button"
              className="register-primary"
              onClick={onClose}
            >
              <ArrowLeft size={18} />
              Kembali ke Login
            </button>

            <a className="register-status-link" href="/mahasiswa">
              Buka Portal Mahasiswa
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
