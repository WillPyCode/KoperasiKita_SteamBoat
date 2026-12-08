import { useState, useEffect } from "react";
import {
  UserPlus,
  Mail,
  Phone,
  LockKeyhole,
  Eye,
  EyeOff,
  X,
  Clock,
  ArrowLeft,
  GraduationCap,
  BadgeCheck,
  Search
} from "lucide-react";

import { apiRequest } from "../api/client";

import "./RegisterModal.css";

export default function RegisterModal({ onClose }) {
  const [step, setStep] = useState(1);

  const [form, setForm] = useState({
    nim: "",
    campusEmail: "",
    telepon: "",
    password: "",
    confirmPassword: ""
  });

  const [student, setStudent] = useState(null);
  const [checking, setChecking] = useState(false);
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
    setForm((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  /* STEP 1: COCOKKAN NIM + EMAIL KAMPUS KE MASTER MAHASISWA */

  const handleLookup = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.nim.trim() || !form.campusEmail.trim()) {
      setError("NIM dan email kampus wajib diisi.");
      return;
    }

    setChecking(true);

    try {
      const result = await apiRequest(
        `/v2/public/student-lookup?nim=${encodeURIComponent(
          form.nim.trim()
        )}&campus_email=${encodeURIComponent(form.campusEmail.trim().toLowerCase())}`,
        { auth: false }
      );

      if (!result.found) {
        setError(
          result.message ||
            "NIM dan email kampus tidak cocok dengan data mahasiswa kampus."
        );
        setStudent(null);
        return;
      }

      setStudent(result.student);
      setStep(2);
    } catch (err) {
      setError(err?.message || "Gagal memeriksa data mahasiswa.");
    } finally {
      setChecking(false);
    }
  };

  /* STEP 2: KIRIM PENDAFTARAN */

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");

    if (!student) {
      setStep(1);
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

    if (form.telepon && !/^\+?[0-9]{8,15}$/.test(form.telepon.trim())) {
      setError("Nomor telepon tidak valid.");
      return;
    }

    if (!agree) {
      setError("Centang pernyataan persetujuan sebelum mendaftar.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await apiRequest("/v2/public/register-student", {
        method: "POST",
        auth: false,
        body: {
          nim: student.nim,
          campus_email: student.campusEmail,
          telepon: form.telepon.trim(),
          password: form.password
        }
      });

      setStudent({ ...student, status: result.account?.status });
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
              Gunakan NIM dan email kampus yang terdaftar. Data nama dan
              jurusan akan terisi otomatis dari master mahasiswa.
            </p>

            {step === 1 && (
              <form className="register-form" onSubmit={handleLookup}>
                <label htmlFor="register-nim">
                  <GraduationCap size={17} />
                  NIM
                </label>

                <input
                  id="register-nim"
                  name="nim"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]+"
                  maxLength={30}
                  placeholder="Contoh: 2532001"
                  value={form.nim}
                  onChange={handleChange}
                  autoComplete="username"
                  spellCheck={false}
                  autoFocus
                  required
                />

                <label htmlFor="register-campus-email">
                  <Mail size={17} />
                  Email Kampus
                </label>

                <input
                  id="register-campus-email"
                  name="campusEmail"
                  type="email"
                  placeholder="nama@student.univ.ac.id"
                  value={form.campusEmail}
                  onChange={handleChange}
                  autoComplete="email"
                  inputMode="email"
                  maxLength={150}
                  spellCheck={false}
                  required
                />

                {error && (
                  <p className="register-error" role="alert">
                    {error}
                  </p>
                )}

                <div className="register-notice">
                  <Search size={19} />
                  <p>
                    Sistem mencocokkan NIM &amp; email dengan data kampus
                    sebelum akun dapat dibuat.
                  </p>
                </div>

                <button
                  type="submit"
                  className="register-primary"
                  disabled={checking}
                >
                  {checking ? "Memeriksa data..." : "Lanjutkan"}
                </button>

                <a className="register-status-link" href="/mahasiswa">
                  Sudah mendaftar? Cek status &amp; masuk portal mahasiswa
                </a>
              </form>
            )}

            {step === 2 && student && (
              <form className="register-form" onSubmit={handleRegister}>
                <div className="register-account-info">
                  <span>Nama Lengkap</span>
                  <strong>{student.fullName}</strong>

                  <span>Program Studi</span>
                  <strong>{student.major}</strong>

                  <span>NIM / Angkatan</span>
                  <strong>
                    {student.nim} · {student.angkatan}
                  </strong>
                </div>

                <label htmlFor="register-phone">
                  <Phone size={17} />
                  Nomor WhatsApp (opsional)
                </label>

                <input
                  id="register-phone"
                  name="telepon"
                  type="tel"
                  placeholder="08xxxxxxxxxx"
                  value={form.telepon}
                  onChange={handleChange}
                  autoComplete="tel"
                  inputMode="tel"
                  pattern="\+?[0-9]{8,15}"
                  maxLength={16}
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
                  />

                  <button
                    type="button"
                    className="register-eye"
                    aria-label={
                      showConfirmPassword
                        ? "Sembunyikan kata sandi"
                        : "Tampilkan kata sandi"
                    }
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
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
                    Saya menyetujui data NIM dan email kampus digunakan untuk
                    verifikasi keanggotaan koperasi.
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
                    hingga disetujui tim Humas. Setelah disetujui, mahasiswa
                    dapat bertransaksi, membuka lapak, dan mengajukan dana
                    darurat.
                  </p>
                </div>

                <button
                  type="submit"
                  className="register-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Mengirim..." : "Daftar Sekarang"}
                </button>

                <button
                  type="button"
                  className="register-back"
                  onClick={() => {
                    setStep(1);
                    setError("");
                  }}
                >
                  <ArrowLeft size={17} />
                  Ubah NIM / Email
                </button>
              </form>
            )}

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
              <strong>{student?.fullName}</strong>

              <span>NIM</span>
              <strong>{student?.nim}</strong>

              <span>Email Kampus</span>
              <strong>{student?.campusEmail}</strong>

              <span>Program Studi</span>
              <strong>{student?.major}</strong>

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
