import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import jsQR from "jsqr";
import { createPortal } from "react-dom";
import {
  Store,
  ShoppingBag,
  ReceiptText,
  CalendarDays,
  HandCoins,
  UserRound,
  LogOut,
  Lock,
  Search,
  Plus,
  Upload,
  X,
  CheckCircle2,
  Package,
  MapPin,
  Clock,
  Truck,
  Eye,
  EyeOff,
  SlidersHorizontal,
  RotateCcw,
  ShoppingCart,
  Minus,
  Trash2,
  Wallet,
  ScanLine,
  ArrowDownLeft,
  ArrowUpRight,
  Menu,
  LayoutDashboard,
  Settings,
  AlertTriangle,
  Pencil,
  TrendingUp
} from "lucide-react";

import { angkaDariInput, formatRibuan, rupiah } from "../utils/format";
import {
  QUOTE_PINJAMAN_AWAL,
  batasiNominalPinjaman
} from "../utils/pinjaman";

import {
  studentRequest,
  studentUpload,
  saveStudentSession,
  clearStudentSession,
  isStudentAuthenticated,
  getStudentToken,
  subscribeChanges
} from "../api/client";

import { daftarMahasiswa } from "../api/pendaftaran";
import { UIB_PRODI_LIST } from "../utils/prodi";

import { loginAdmin, clearAdminSession } from "../utils/auth";

import { konfirmasi } from "../components/Confirm";
import "./Dashboard.css";
import "./DataAnggota.css";
import "./Modules.css";
import "./StudentPortal.css";
import ProfileCalendar from "../components/ProfileCalendar";



const KATEGORI = ["Makanan", "Minuman", "Jasa", "Fashion", "Elektronik", "Alat Tulis", "Lainnya"];

const statusLabelOrder = {
  pending_payment: "Menunggu Pembayaran",
  waiting_verification: "Diproses",
  confirmed: "Menunggu Konfirmasi",
  completed: "Selesai",
  rejected: "Dibatalkan",
  refunded: "Dana Dikembalikan"
};

const TAB_STORAGE_KEY = "koperasiStudentTab";
const SIDEBAR_STORAGE_KEY = "koperasiStudentSidebar";
const SELLER_TAB_STORAGE_KEY = "koperasiSellerTab";

const STUDENT_TAB_NAMES = [
  "Katalog",
  "Keranjang",
  "KoperasiPay",
  "Pesanan",
  "Lapak Saya",
  "Event Tenant",
  "Dana Darurat",
  "Profil"
];

const SELLER_TABS = [
  { id: "Ringkasan", label: "Ringkasan", icon: LayoutDashboard },
  { id: "Produk", label: "Produk", icon: Package },
  { id: "Tambah Produk", label: "Tambah Produk", icon: Plus },
  { id: "Riwayat", label: "Riwayat Penjualan", icon: ReceiptText },
  { id: "Pengaturan", label: "Pengaturan", icon: Settings }
];

const slugTab = (name) => name.toLowerCase().replace(/\s+/g, "-");
const tabDariSlug = (slug) =>
  STUDENT_TAB_NAMES.find((name) => slugTab(name) === slug) || null;

const bacaTabAwal = () => {
  try {
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    const dariHash = tabDariSlug(hash);
    if (dariHash) return dariHash;

  } catch {
    /* abaikan penyimpanan yang tidak tersedia */
  }

  return "Katalog";
};

const formProdukKosong = (lapakId = "") => ({
  id: "",
  lapakId,
  nama: "",
  kategori: "Makanan",
  harga: "",
  stok: 0,
  deskripsi: "",
  gambarUrl: "",
  status: "Aktif"
});

function Logo() {
  return (
    <div className="student-brand">
      <img src="/logo-mark.png" alt="KoperasiKita" />
      <div>
        <strong>KoperasiKita</strong>
        <span>Portal Mahasiswa</span>
      </div>
    </div>
  );
}

/* =========================
   LOGIN / DAFTAR MAHASISWA
========================= */

function StudentAuth({ onAuthenticated, onAdminAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    nama: "",
    nim: "",
    email: "",
    prodi: "",
    password: "",
    telepon: ""
  });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const change = (e) => {
    const { name, value } = e.target;
    const bersih =
      name === "telepon"
        ? value.replace(/\D/g, "").slice(0, 15)
        : name === "nim"
        ? value.replace(/\D/g, "").slice(0, 10)
        : value;
    setForm((prev) => ({ ...prev, [name]: bersih }));
  };

  const doLogin = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);

    try {
      let data;

      try {
        data = await studentRequest("/v2/public/student-login", {
          method: "POST",
          auth: false,
          body: { email: form.email, password: form.password }
        });
      } catch (err) {
        /* Akun mahasiswa yang belum di-ACC / diblokir: tampilkan pesannya. */
        if (err?.status === 403) {
          setError(err.message || "Akun belum dapat digunakan.");
          return;
        }

        /* Bukan akun mahasiswa? Coba deteksi sebagai akun pengurus/admin. */
        const admin = await loginAdmin(form.email.trim(), form.password);

        if (admin.ok) {
          clearStudentSession();
          if (typeof onAdminAuthenticated === "function") {
            onAdminAuthenticated(admin.account);
          }
          return;
        }

        setError(
          err?.message || admin.message || "Email atau kata sandi salah."
        );
        return;
      }

      clearAdminSession();
      saveStudentSession(data.token, data.student);
      onAuthenticated(data.student);
    } catch (err) {
      setError(err?.message || "Gagal login.");
    } finally {
      setBusy(false);
    }
  };

  const doRegister = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");

    if (form.password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }

    if (form.password !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak sesuai.");
      return;
    }

    if (!agree) {
      setError("Centang pernyataan persetujuan sebelum mendaftar.");
      return;
    }

    setBusy(true);

    try {
      const data = await daftarMahasiswa({
        nama: form.nama,
        nim: form.nim,
        email: form.email,
        prodi: form.prodi,
        telepon: form.telepon,
        password: form.password
      });

      setInfo(data.message || "Pendaftaran berhasil. Menunggu ACC Humas.");
      setForm({
        nama: "",
        nim: "",
        email: "",
        prodi: "",
        password: "",
        telepon: ""
      });
      setConfirmPassword("");
      setAgree(false);
      setShowPassword(false);
    } catch (err) {
      setError(err?.message || "Pendaftaran gagal.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="student-auth-page">
      <section className="student-auth-card">
        <Logo />

        <div className="student-auth-tabs">
          <button
            type="button"
            className={mode === "login" ? "active" : ""}
            onClick={() => {
              setMode("login");
              setError("");
              setInfo("");
            }}
          >
            Masuk
          </button>
          <button
            type="button"
            className={mode === "register" ? "active" : ""}
            onClick={() => {
              setMode("register");
              setError("");
              setInfo("");
            }}
          >
            Daftar
          </button>
        </div>

        {mode === "login" ? (
          <form className="student-auth-form" onSubmit={doLogin}>
            <label htmlFor="student-login-email">Email Kampus</label>
            <input
              id="student-login-email"
              name="email"
              type="email"
              value={form.email}
              onChange={change}
              placeholder="nama@email.com"
              autoComplete="username"
              inputMode="email"
              maxLength={150}
              spellCheck={false}
              required
            />

            <label htmlFor="student-login-password">Kata Sandi</label>
            <div className="student-password-wrap">
              <input
                id="student-login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={change}
                placeholder="Kata sandi akun mahasiswa"
                autoComplete="current-password"
                required
              maxLength={72}
              />
              <button
                type="button"
                className="student-eye"
                aria-label={
                  showPassword
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
                }
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            {error && <p className="module-error">{error}</p>}

            <button className="student-primary" type="submit" disabled={busy}>
              {busy ? "Memproses..." : "Masuk Portal Mahasiswa"}
            </button>

            <p className="module-hint">
              Akun mahasiswa harus sudah di-ACC Humas sebelum dapat masuk. Jika baru
              mendaftar, tunggu persetujuan tim Humas.
            </p>
          </form>
        ) : (
          <form className={info ? "student-auth-form is-success" : "student-auth-form"} onSubmit={doRegister}>
            <label htmlFor="student-register-nama">Nama Lengkap</label>
            <input
              id="student-register-nama"
              name="nama"
              type="text"
              maxLength={150}
              value={form.nama}
              onChange={(e) => {
                change(e);
              }}
              placeholder="Nama lengkap"
              autoComplete="name"
              required
            />

            <label htmlFor="student-register-nim">NIM</label>
            <input
              id="student-register-nim"
              name="nim"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{5,10}"
              maxLength={10}
              value={form.nim}
              onChange={(e) => {
                change(e);
              }}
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
              placeholder="Contoh: 2532001"
              autoComplete="off"
              spellCheck={false}
              required
            />

            <label htmlFor="student-register-email">Email</label>
            <input
              id="student-register-email"
              name="email"
              type="email"
              value={form.email}
              onChange={(e) => {
                change(e);
              }}
              placeholder="nama@email.com"
              autoComplete="email"
              inputMode="email"
              maxLength={150}
              spellCheck={false}
              required
            />

            <label htmlFor="student-register-prodi">
              Program Studi
              <span className="field-optional">Opsional</span>
            </label>
            <select
              id="student-register-prodi"
              name="prodi"
              value={form.prodi}
              onChange={(e) => {
                change(e);
              }}
            >
              <option value="">Pilih program studi</option>
              {UIB_PRODI_LIST.map((prodi) => (
                <option key={prodi} value={prodi}>
                  {prodi}
                </option>
              ))}
            </select>

            <label htmlFor="student-register-phone">
              Nomor WhatsApp
              <span className="field-optional">Opsional</span>
            </label>
            <input
              id="student-register-phone"
              name="telepon"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{9,15}"
              maxLength={15}
              value={form.telepon}
              onChange={change}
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
              placeholder="081234567890"
              autoComplete="tel"
            />

            <label htmlFor="student-register-password">Kata Sandi</label>
            <div className="student-password-wrap">
              <input
                id="student-register-password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={change}
                placeholder="Minimal 8 karakter"
                autoComplete="new-password"
                minLength={8}
                required
              maxLength={72}
              />
              <button
                type="button"
                className="student-eye"
                aria-label={
                  showPassword
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
                }
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            <label htmlFor="student-register-confirm">
              Konfirmasi Kata Sandi
            </label>
            <div className="student-password-wrap">
              <input
                id="student-register-confirm"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi"
                autoComplete="new-password"
                minLength={8}
                required
              maxLength={72}
              />
            </div>

            <label className="student-checkbox">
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

            {error && <p className="module-error">{error}</p>}
            {info && <p className="student-info">{info}</p>}

            <button className="student-primary" type="submit" disabled={busy}>
              {busy ? "Memproses..." : "Daftar Sebagai Mahasiswa"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

/* =========================
   PORTAL MAHASISWA
========================= */

export default function StudentPortal({ onAdminLogin }) {
  const [authenticated, setAuthenticated] = useState(isStudentAuthenticated());
  const lapakSaveRef = useRef(false);
  const productSaveRef = useRef(false);
  const orderCreateRef = useRef(false);
  const checkoutRef = useRef(false);
  const passwordSaveRef = useRef(false);
  const loanSubmitRef = useRef(false);
  const loanPayRef = useRef(false);
  const loanRequestIdRef = useRef("");
  const loanPayRequestIdRef = useRef("");
  const warningTimerRef = useRef(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const tersimpan = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (tersimpan === "1") return true;
      if (tersimpan === "0") return false;
    } catch {
      /* abaikan penyimpanan yang tidak tersedia */
    }

    return window.innerWidth < 981;
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [tab, setTab] = useState(bacaTabAwal);

  /* Notifikasi otomatis memudar. */
  useEffect(() => {
    if (!info) return undefined;

    const timer = setTimeout(() => setInfo(""), 3000);

    return () => clearTimeout(timer);
  }, [info]);

  const [tagihanPajak, setTagihanPajak] = useState(null);
  const [kunciDenda, setKunciDenda] = useState(null);
  const [pajakQris, setPajakQris] = useState(null);
  const [pajakBusy, setPajakBusy] = useState(false);

  /* Judul tab browser khusus portal mahasiswa. */
  useEffect(() => {
    const sebelumnya = document.title;
    document.title = "KoperasiKita - Portal Mahasiswa";
    return () => {
      document.title = sebelumnya;
    };
  }, []);

  /* Menu aktif tetap tersimpan saat halaman di-refresh. */
  useEffect(() => {
    const urlDasar = `${window.location.pathname}${window.location.search}`;

    /* Saat masih di halaman login, URL tetap /mahasiswa tanpa #tab. */
    if (!authenticated) {
      if (window.location.hash) {
        window.history.replaceState(null, "", urlDasar);
      }
      return;
    }

    try {
      sessionStorage.setItem(TAB_STORAGE_KEY, tab);
    } catch {
      /* abaikan penyimpanan yang tidak tersedia */
    }

    /* Setiap pindah menu, tampilkan halaman dari bagian paling atas. */
    window.scrollTo(0, 0);

    const hashBaru = `#${slugTab(tab)}`;
    if (window.location.hash !== hashBaru) {
      window.history.replaceState(null, "", `${urlDasar}${hashBaru}`);
    }
  }, [tab, authenticated]);

  useEffect(() => {
    if (!authenticated) return undefined;

    const saatHashBerubah = () => {
      const berikutnya = tabDariSlug(
        decodeURIComponent(window.location.hash.replace(/^#/, ""))
      );
      if (berikutnya) setTab(berikutnya);
    };

    window.addEventListener("hashchange", saatHashBerubah);
    return () => window.removeEventListener("hashchange", saatHashBerubah);
  }, [authenticated]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? "1" : "0");
    } catch {
      /* abaikan penyimpanan yang tidak tersedia */
    }
  }, [sidebarCollapsed]);

  /* Katalog */
  const [catalog, setCatalog] = useState([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [kategori, setKategori] = useState("Semua");
  const [hargaMin, setHargaMin] = useState("");
  const [hargaMaks, setHargaMaks] = useState("");
  const [hargaMinDraft, setHargaMinDraft] = useState("");
  const [hargaMaksDraft, setHargaMaksDraft] = useState("");
  const [sort, setSort] = useState("terbaru");
  const [sortDraft, setSortDraft] = useState("terbaru");
  const [orderTarget, setOrderTarget] = useState(null);
  const [orderDetail, setOrderDetail] = useState(null);
  const [cartCheckout, setCartCheckout] = useState(null);
  const [cartMethod, setCartMethod] = useState("qris");
  const [cartNote, setCartNote] = useState("");
  const [cartPickup, setCartPickup] = useState("Ambil di lapak");
  const [cartLokasi, setCartLokasi] = useState("");
  const [cartJam, setCartJam] = useState("");
  const [cartError, setCartError] = useState("");
  const [paymentConfirm, setPaymentConfirm] = useState(null);
  const [qrisOrder, setQrisOrder] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);


  const [receipt, setReceipt] = useState(null);
  const [qrisBusy, setQrisBusy] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanResult, setScanResult] = useState(null);
  const [paySearch, setPaySearch] = useState("");
  const [payFilter, setPayFilter] = useState("SEMUA");
  const [saldoVisible, setSaldoVisible] = useState(false);
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupStep, setTopupStep] = useState(1);
  const [topupNominal, setTopupNominal] = useState("50000");
  const [topupCode, setTopupCode] = useState("");
  const [topupError, setTopupError] = useState("");
  const [topupInfo, setTopupInfo] = useState("");
  const [topupBusy, setTopupBusy] = useState(false);
  const [addedId, setAddedId] = useState("");
  const [orderForm, setOrderForm] = useState({
    jumlah: 1,
    metode: "transfer",
    catatan: "",
    pengambilan: "Ambil di lapak",
    lokasiAmbil: "Gedung A",
    jamAmbil: ""
  });
  /* Pesanan */
  const [proofTarget, setProofTarget] = useState(null);
  const [proofFile, setProofFile] = useState(null);
  const [orderFilter, setOrderFilter] = useState("Semua");

  /* Lapak & produk */
  const [lapakForm, setLapakForm] = useState({
    id: "",
    nama: "",
    kategori: "Makanan",
    deskripsi: "",
    whatsapp: ""
  });
  const [productForm, setProductForm] = useState(() => formProdukKosong());
  const [productFile, setProductFile] = useState(null);
  const [sellerTab, setSellerTab] = useState(() => {
    try {
      const tersimpan = sessionStorage.getItem(SELLER_TAB_STORAGE_KEY);
      const tabTersimpan = tersimpan === "Keuangan" ? "Riwayat" : tersimpan;
      if (SELLER_TABS.some((item) => item.id === tabTersimpan)) {
        return tabTersimpan;
      }
    } catch {
      /* abaikan penyimpanan yang tidak tersedia */
    }

    return "Ringkasan";
  });
  const [sellerSearch, setSellerSearch] = useState("");
  const [sellerStatus, setSellerStatus] = useState("Semua");
  const [riwayatSearch, setRiwayatSearch] = useState("");
  const [mutasiFilter, setMutasiFilter] = useState("Semua");

  useEffect(() => {
    try {
      sessionStorage.setItem(SELLER_TAB_STORAGE_KEY, sellerTab);
    } catch {
      /* abaikan penyimpanan yang tidak tersedia */
    }
  }, [sellerTab]);

  /* Event */
  const [events, setEvents] = useState([]);
  const [tenantForm, setTenantForm] = useState({
    eventId: "",
    boothName: "",
    category: "Makanan",
    productSummary: "",
    notes: ""
  });
  const [tenantAgree, setTenantAgree] = useState(false);

  /* Dana darurat */
  const [loanForm, setLoanForm] = useState(() => {
    const jatuhTempo = new Date();
    jatuhTempo.setDate(jatuhTempo.getDate() + 14);
    return {
      principal: 100000,
      purpose: "",
      account: "",
      dueDate: jatuhTempo.toISOString().slice(0, 10)
    };
  });
  const [loanQuote, setLoanQuote] = useState(QUOTE_PINJAMAN_AWAL);
  const [loanAgree, setLoanAgree] = useState(false);
  const [loanSubmitting, setLoanSubmitting] = useState(false);
  const [loanPay, setLoanPay] = useState(null);
  const [loanPayNominal, setLoanPayNominal] = useState("");
  const [loanPayError, setLoanPayError] = useState("");
  const [loanPayBusy, setLoanPayBusy] = useState(false);

  /* Profil */
  const [profileForm, setProfileForm] = useState({ nama: "", telepon: "", prodi: "" });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState(null);
  const [warningPopup, setWarningPopup] = useState(null);

  const tampilkanPeringatan = (title, message = "") => {
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    setWarningPopup({ id: Date.now(), title, message });
    warningTimerRef.current = setTimeout(() => setWarningPopup(null), 2800);
  };

  useEffect(() => () => {
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
  }, []);

  const handleAuthError = useCallback((err) => {
    if (err?.status === 401) {
      clearStudentSession();
      setAuthenticated(false);
      return true;
    }

    if (err?.status === 402 && err?.data?.tagihan) {
      setTagihanPajak(err.data.tagihan);
      return true;
    }

    return false;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const payload = await studentRequest("/v2/student/bootstrap");
      setTagihanPajak(null);
      setKunciDenda(payload.lockDenda || null);
      setData(payload);
      setProfileForm({
        nama: payload.profile?.nama || "",
        telepon: payload.profile?.telepon || "",
        prodi: payload.profile?.prodi || ""
      });
      return payload;
    } catch (err) {
      if (err?.status === 402 && err?.data?.tagihan) {
        setTagihanPajak(err.data.tagihan);
        return null;
      }

      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal memuat data portal mahasiswa.");
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [handleAuthError]);

  useEffect(() => {
    if (!tagihanPajak) {
      setPajakQris(null);
      return undefined;
    }

    let aktif = true;

    studentRequest(`/v2/student/pajak/${tagihanPajak.id}/qris`, {
      method: "POST",
      body: {}
    })
      .then((hasil) => {
        if (aktif) setPajakQris(hasil);
      })
      .catch(() => {
        if (aktif) setPajakQris(null);
      });

    return () => {
      aktif = false;
    };
  }, [tagihanPajak]);

  const bayarPajak = async () => {
    if (!tagihanPajak || pajakBusy) return;

    const setuju = await konfirmasi({
      title: "Bayar Biaya Paket Aplikasi",
      message: `Bayar Biaya Paket Aplikasi periode ${tagihanPajak.periode} sebesar ${rupiah(
        tagihanPajak.nominal
      )} dari saldo KoperasiPay?`,
      confirmLabel: "Ya, bayar"
    });

    if (!setuju) return;

    setPajakBusy(true);

    try {
      await studentRequest(`/v2/student/pajak/${tagihanPajak.id}/bayar`, {
        method: "POST",
        body: {}
      });
      setTagihanPajak(null);
      await refreshAll();
    } catch (err) {
      setError(err?.message || "Gagal membayar iuran.");
    } finally {
      setPajakBusy(false);
    }
  };

  const loadCatalog = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      params.set("limit", "60");
      if (search.trim()) params.set("search", search.trim());
      if (kategori !== "Semua") params.set("kategori", kategori);
      if (hargaMin) params.set("harga_min", hargaMin);
      if (hargaMaks) params.set("harga_maks", hargaMaks);
      if (sort !== "terbaru") params.set("sort", sort);

      const payload = await studentRequest(
        `/v2/student/products?${params.toString()}`
      );
      setCatalog(payload.products || []);
      setCatalogTotal(Number(payload.total || 0));
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal memuat katalog.");
      }
    }
  }, [search, kategori, hargaMin, hargaMaks, sort, handleAuthError]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refresh(), loadCatalog()]);
  }, [refresh, loadCatalog]);

  const applyHarga = () => {
    const min = angkaDariInput(hargaMinDraft);
    const max = angkaDariInput(hargaMaksDraft);

    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < 0) {
      setError("Rentang harga tidak valid.");
      return;
    }

    if (min > 0 && max > 0 && min > max) {
      setError("Harga minimum tidak boleh lebih besar dari harga maksimum.");
      return;
    }

    setError("");
    setHargaMin(min > 0 ? String(min) : "");
    setHargaMaks(max > 0 ? String(max) : "");
    setSort(sortDraft);
  };

  const resetKatalog = () => {
    setSearch("");
    setKategori("Semua");
    setHargaMin("");
    setHargaMaks("");
    setHargaMinDraft("");
    setHargaMaksDraft("");
    setSort("terbaru");
    setSortDraft("terbaru");
    setError("");
  };

  useEffect(() => {
    if (!authenticated) return;
    refresh();
  }, [authenticated, refresh]);

  useEffect(() => {
    if (!authenticated) return;
    loadCatalog();
  }, [authenticated, loadCatalog]);

  /* Perubahan dari backend (mis. pembayaran QRIS dari HP) langsung disusulkan. */
  useEffect(() => {
    if (!authenticated) return undefined;

    let timerData = null;
    let timerKatalog = null;

    const unsubscribe = subscribeChanges(
      (event) => {
        const topic = event?.topic || "all";

        if (["orders", "wallet", "members", "all"].includes(topic)) {
          clearTimeout(timerData);
          timerData = setTimeout(() => {
            refresh();
          }, 250);
        }

        if (["orders", "catalog", "all"].includes(topic)) {
          clearTimeout(timerKatalog);
          timerKatalog = setTimeout(() => {
            loadCatalog();
          }, 300);
        }
      },
      { token: getStudentToken() }
    );

    return () => {
      clearTimeout(timerData);
      clearTimeout(timerKatalog);
      unsubscribe();
    };
  }, [authenticated, refresh, loadCatalog]);

  useEffect(() => {
    if (!authenticated) return;

    studentRequest("/v2/student/events")
      .then((payload) => {
        const list = payload.events || [];
        setEvents(list);
        setTenantForm((prev) => ({
          ...prev,
          eventId: prev.eventId || String(list[0]?.id || ""),
          boothName:
            prev.boothName ||
            (data?.profile?.nama
              ? `Stan ${data.profile.nama.split(" ")[0]}`
              : "")
        }));
      })
      .catch(() => {});
  }, [authenticated, data?.eventTenants]);

  /* Kutipan biaya selalu diambil dari backend agar angkanya sama. */
  useEffect(() => {
    const principal = Math.round(Number(loanForm.principal) || 0);

    if (!authenticated || principal <= 0) return undefined;

    let aktif = true;

    const timer = setTimeout(() => {
      studentRequest(
        `/v2/student/emergency-loans/quote?principal=${principal}`
      )
        .then((hasil) => {
          if (aktif) setLoanQuote({ ...QUOTE_PINJAMAN_AWAL, ...hasil });
        })
        .catch(() => {
          if (aktif) setLoanQuote(QUOTE_PINJAMAN_AWAL);
        });
    }, 250);

    return () => {
      aktif = false;
      clearTimeout(timer);
    };
  }, [loanForm.principal, authenticated]);

  /* Saat lapak pertama muncul, isi form. */
  useEffect(() => {
    const first = data?.lapak?.[0];
    if (!first) return;
    setLapakForm({
      id: first.id,
      nama: first.nama || "",
      kategori: first.kategori || "Makanan",
      deskripsi: first.deskripsi || "",
      whatsapp: first.whatsapp || ""
    });
  }, [data?.lapak]);

  const logout = () => {
    clearStudentSession();
    setAuthenticated(false);
  };

  const kategoriOptions = useMemo(() => {
    const fromData = [
      ...(catalog || []).map((item) => item.kategori),
      ...(data?.products || []).map((item) => item.kategori)
    ];
    return Array.from(new Set([...KATEGORI, ...fromData])).filter(Boolean);
  }, [catalog, data?.products]);

  const walletMutations = data?.wallet?.mutations || [];

  const filteredMutations = useMemo(() => {
    const keyword = paySearch.toLowerCase().trim();

    return walletMutations.filter((item) => {
      const matchFilter =
        payFilter === "SEMUA" || item.arah === payFilter;
      const matchSearch =
        !keyword ||
        String(item.keterangan || "").toLowerCase().includes(keyword) ||
        String(item.sumber || "").toLowerCase().includes(keyword) ||
        String(item.tanggal || "").toLowerCase().includes(keyword) ||
        String(item.nominal || "").includes(keyword);

      return matchFilter && matchSearch;
    });
  }, [walletMutations, paySearch, payFilter]);

  const paySummary = useMemo(() => {
    return walletMutations.reduce(
      (acc, item) => {
        if (item.arah === "MASUK") acc.masuk += item.nominal;
        else acc.keluar += item.nominal;
        return acc;
      },
      { masuk: 0, keluar: 0 }
    );
  }, [walletMutations]);

  /* Ringkasan pesanan pembeli. */
  const orderSummary = useMemo(() => {
    const list = data?.orders || [];
    const menunggu = list.filter((item) =>
      ["pending_payment", "waiting_verification", "confirmed"].includes(item.status)
    ).length;
    const statusBatal = ["rejected", "cancelled", "refunded"];
    const aktif = list.filter((item) => !item.diarsipkan);
    const selesai = aktif.filter((item) => item.status === "completed").length;
    const dibatalkan = list.filter(
      (item) => !item.logDibatalkanDihapus && statusBatal.includes(item.status)
    ).length;
    const totalBelanja = aktif
      .filter((item) => !statusBatal.includes(item.status))
      .reduce((total, item) => total + Number(item.total || 0), 0);

    return {
      total: aktif.length,
      menunggu: menunggu,
      selesai,
      dibatalkan,
      totalBelanja
    };
  }, [data?.orders]);

  /* Kelompok pesanan dari "Checkout Semua" (satu QRIS gabungan). */
  const grupInfo = useMemo(() => {
    const map = new Map();
    const statusBatal = ["rejected", "cancelled", "refunded"];

    (data?.orders || []).forEach((item) => {
      if (!item.grup || item.diarsipkan) return;

      const info = map.get(item.grup) || {
        grup: item.grup,
        count: 0,
        total: 0,
        first: item.id,
        items: [],
        active: []
      };

      info.count += 1;
      info.items.push(item);
      map.set(item.grup, info);
    });

    map.forEach((info) => {
      info.active = info.items.filter((item) => !statusBatal.includes(item.status));
      info.cancelled = info.items.filter((item) => statusBatal.includes(item.status));
      info.allCancelled = info.items.length > 0 && info.active.length === 0;
      info.total = info.active.reduce(
        (jumlah, item) => jumlah + Number(item.total || 0),
        0
      );
      info.totalAll = info.items.reduce(
        (jumlah, item) => jumlah + Number(item.total || 0),
        0
      );
      info.first = (info.active[0] || info.items[0]).id;
    });

    return map;
  }, [data?.orders]);

  const filteredOrders = useMemo(() => {
    const list = data?.orders || [];
    const statusBatal = ["rejected", "cancelled", "refunded"];

    if (orderFilter === "Menunggu") {
      return list.filter(
        (item) =>
          !item.diarsipkan &&
          ["pending_payment", "waiting_verification", "confirmed"].includes(item.status)
      );
    }

    if (orderFilter === "Selesai") {
      return list.filter((item) => !item.diarsipkan && item.status === "completed");
    }

    if (orderFilter === "Dibatalkan") {
      return list.filter(
        (item) =>
          !item.logDibatalkanDihapus &&
          statusBatal.includes(item.status)
      );
    }

    return list.filter((item) => !item.diarsipkan);
  }, [data?.orders, orderFilter, grupInfo]);

  const tampilOrders = filteredOrders.filter((item) => {
    if (!item.grup) return true;

    const info = grupInfo.get(item.grup);
    const statusBatal = ["rejected", "cancelled", "refunded"];

    /* Di tab Dibatalkan, tampilkan tiap item yang dibatalkan sebagai riwayat. */
    if (orderFilter === "Dibatalkan") {
      return statusBatal.includes(item.status);
    }

    if (statusBatal.includes(item.status)) {
      if (orderFilter !== "Semua") return false;
      if (!info) return true;
      /* Bila grup masih punya pesanan aktif, cukup tampil di dalam ringkasan. */
      if (info.active.length > 0) return false;
      return info.first === item.id;
    }

    return !info || info.first === item.id;
  });

  /* Statistik dan filter workspace lapak. */
  const produkLapak = data?.products || [];

  const lapakSayaIds = useMemo(
    () => (data?.lapak || []).map((item) => item.id),
    [data?.lapak]
  );

  const sellerStats = useMemo(() => {
    const list = data?.products || [];
    const aktif = list.filter((item) => item.status === "Aktif").length;
    const stokHabis = list.filter((item) => Number(item.stok) <= 0).length;
    const stokMenipis = list.filter(
      (item) => Number(item.stok) > 0 && Number(item.stok) <= 5
    ).length;
    const nilaiStok = list.reduce(
      (total, item) => total + Number(item.harga || 0) * Number(item.stok || 0),
      0
    );

    return {
      total: list.length,
      aktif,
      stokHabis,
      stokMenipis,
      perluPerhatian: stokHabis + stokMenipis,
      nilaiStok
    };
  }, [data?.products]);

  const filteredSellerProducts = useMemo(() => {
    const list = data?.products || [];
    const keyword = sellerSearch.trim().toLowerCase();

    return list.filter((item) => {
      const stok = Number(item.stok);
      const cocokCari =
        !keyword ||
        `${item.nama} ${item.kategori}`.toLowerCase().includes(keyword);
      const cocokStatus =
        sellerStatus === "Semua"
          ? true
          : sellerStatus === "Aktif"
          ? item.status === "Aktif"
          : sellerStatus === "Nonaktif"
          ? item.status !== "Aktif"
          : sellerStatus === "Stok Menipis"
          ? stok > 0 && stok <= 5
          : sellerStatus === "Stok Habis"
          ? stok <= 0
          : true;

      return cocokCari && cocokStatus;
    });
  }, [data?.products, sellerSearch, sellerStatus]);

  const produkPerluPerhatian = useMemo(
    () =>
      (data?.products || [])
        .filter((item) => Number(item.stok) <= 5)
        .sort((a, b) => Number(a.stok) - Number(b.stok))
        .slice(0, 4),
    [data?.products]
  );

  const salesMutations = useMemo(
    () =>
      walletMutations.filter(
        (item) => item.sumber === "CAIR_JUALAN" && item.arah === "MASUK"
      ),
    [walletMutations]
  );

  const pendapatanPenjualan = useMemo(
    () =>
      salesMutations.reduce(
        (total, item) => total + Number(item.nominal || 0),
        0
      ),
    [salesMutations]
  );

  const riwayatPenjualan = useMemo(() => {
    const keyword = riwayatSearch.trim().toLowerCase();
    if (!keyword) return salesMutations;

    return salesMutations.filter((item) =>
      `${item.keterangan || ""} ${item.kode || ""} ${item.tanggal || ""}`
        .toLowerCase()
        .includes(keyword)
    );
  }, [salesMutations, riwayatSearch]);

  const rataRataPenjualan = salesMutations.length
    ? Math.round(pendapatanPenjualan / salesMutations.length)
    : 0;

  const mutasiSaldo = useMemo(() => {
    const keyword = riwayatSearch.trim().toLowerCase();

    return walletMutations.filter((item) => {
      const cocokArah =
        mutasiFilter === "Semua" ? true : item.arah === mutasiFilter;
      const cocokCari =
        !keyword ||
        `${item.keterangan || ""} ${item.kode || ""} ${
          item.tanggal || ""
        }`.toLowerCase().includes(keyword);

      return cocokArah && cocokCari;
    });
  }, [walletMutations, mutasiFilter, riwayatSearch]);

  const calendarSystemEvents = useMemo(() => {
    const daftar = [];

    for (const loan of data?.loans || []) {
      if (loan.dueDate) {
        daftar.push({
          id: `loan-${loan.id}`,
          date: loan.dueDate,
          title: `Angsuran ${loan.code}`,
          category: "Pinjaman",
          note: `Pokok ${rupiah(loan.principal)} • ${loan.statusLabel}`,
          system: true
        });
      }
    }

    for (const tenant of data?.eventTenants || []) {
      if (tenant.date) {
        daftar.push({
          id: `event-${tenant.id}`,
          date: tenant.date,
          title: tenant.event,
          category: "Event",
          note: `${tenant.boothName} • ${tenant.statusLabel}`,
          system: true
        });
      }
    }

    for (const order of data?.orders || []) {
      if (order.tanggalIso) {
        daftar.push({
          id: `order-${order.id}`,
          date: order.tanggalIso,
          title: `Pesanan ${order.kode}`,
          category: "Pesanan",
          note: `${order.produk} • ${rupiah(order.total)} • ${order.statusLabel}`,
          system: true
        });
      }
    }

    return daftar;
  }, [data?.loans, data?.eventTenants, data?.orders]);

  if (!authenticated) {
    return (
      <StudentAuth
        onAuthenticated={() => {
          setAuthenticated(true);
        }}
        onAdminAuthenticated={onAdminLogin}
      />
    );
  }

  if (loading && !data) {
    return <div className="student-loading">Memuat portal mahasiswa...</div>;
  }

  const submitOrder = (e) => {
    e.preventDefault();
    if (!orderTarget) return;
    setError("");

    const total = Number(orderTarget.harga) * Number(orderForm.jumlah || 0);

    if (
      orderForm.metode === "koperasipay" &&
      Number(data?.wallet?.saldo || 0) < total
    ) {
      tampilkanPeringatan(
        "Saldo KoperasiPay tidak cukup",
        `Saldo Anda ${rupiah(data?.wallet?.saldo || 0)}, total belanja ${rupiah(total)}.`
      );
      return;
    }

    setPaymentConfirm({
      mode: "direct",
      total,
      metode: orderForm.metode,
      saldo: data?.wallet?.saldo || 0
    });
  };

  const prosesOrder = async () => {
    if (!orderTarget || orderCreateRef.current) return;
    orderCreateRef.current = true;
    setError("");

    if (orderForm.metode === "koperasipay") {
      const setuju = await konfirmasi({
        title: "Bayar dengan KoperasiPay",
        message: `Saldo KoperasiPay akan langsung terpotong untuk pesanan ini. Lanjutkan?`,
        confirmLabel: "Ya, bayar"
      });

      if (!setuju) {
        orderCreateRef.current = false;
        return;
      }
    }

    try {
      const created = await studentRequest("/v2/student/orders", {
        method: "POST",
        body: {
          produkId: orderTarget.id,
          jumlah: Number(orderForm.jumlah),
          metode: orderForm.metode,
          catatan: orderForm.catatan,
          pengambilan: orderForm.pengambilan,
          lokasiAmbil:
            orderForm.pengambilan === "Ambil di lapak"
              ? "Gedung A"
              : orderForm.lokasiAmbil,
          jamAmbil:
            orderForm.pengambilan === "Ambil di lapak"
              ? "08:00 - 16:00"
              : orderForm.jamAmbil
        }
      });

      setOrderTarget(null);
      setOrderForm({
        jumlah: 1,
        metode: "qris",
        catatan: "",
        pengambilan: "Ambil di lapak",
        lokasiAmbil: "Gedung A",
        jamAmbil: ""
      });
      if (orderForm.metode === "qris") {
        const qris = await studentRequest(`/v2/student/orders/${created.id}/qris`);
        setQrisOrder(qris);
      } else {
        setReceipt({
          kode: created.kode,
          total: created.total,
          metode: "KOPERASIPAY",
          saldo: created.saldo
        });
      }

      await refreshAll();
      setTab("Pesanan");
    } catch (err) {
      if (!handleAuthError(err)) {
        const pesan = err?.message || "Gagal membuat pesanan.";
        if (/saldo|tidak cukup|mencukupi/i.test(pesan)) {
          tampilkanPeringatan("Saldo KoperasiPay tidak cukup", pesan);
        } else {
          setError(pesan);
        }
      }
    } finally {
      orderCreateRef.current = false;
    }
  };

  const tambahKeranjang = async (item, jumlah = 1) => {
    setError("");
    try {
      await studentRequest("/v2/student/cart", {
        method: "POST",
        body: { produkId: item.id, jumlah }
      });
      await refreshAll();

      setAddedId(item.id);
      setInfo(`${item.nama} berhasil ditambahkan ke keranjang.`);

      setTimeout(() => setAddedId(""), 1600);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Produk tidak dapat ditambahkan.");
      }
    }
  };

  const ubahJumlahKeranjang = async (item, jumlah) => {
    if (jumlah <= 0) {
      return hapusKeranjang(item);
    }

    setError("");
    try {
      await studentRequest(`/v2/student/cart/${item.id}`, {
        method: "PUT",
        body: { jumlah }
      });
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal mengubah jumlah.");
      }
    }
  };

  const hapusKeranjang = async (item) => {
    setError("");
    try {
      await studentRequest(`/v2/student/cart/${item.id}`, { method: "DELETE" });
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menghapus item.");
      }
    }
  };

  const submitCheckout = (e) => {
    e.preventDefault();
    if (!cartCheckout) return;

    setCartError("");

    if (
      cartMethod === "koperasipay" &&
      Number(data?.wallet?.saldo || 0) < Number(cartCheckout.total)
    ) {
      tampilkanPeringatan(
        "Saldo KoperasiPay tidak cukup",
        `Saldo Anda ${rupiah(data?.wallet?.saldo || 0)}, total belanja ${rupiah(cartCheckout.total)}. Pilih QRIS atau kurangi item.`
      );
      return;
    }

    setPaymentConfirm({
      mode: "cart",
      total: cartCheckout.total,
      metode: cartMethod,
      saldo: data?.wallet?.saldo || 0
    });
  };

  const prosesCheckout = async () => {
    if (!cartCheckout || checkoutRef.current) return;
    checkoutRef.current = true;

    if (cartMethod === "koperasipay") {
      const setuju = await konfirmasi({
        title: "Bayar dengan KoperasiPay",
        message: `Saldo KoperasiPay akan langsung terpotong untuk pesanan ini. Lanjutkan?`,
        confirmLabel: "Ya, bayar"
      });

      if (!setuju) {
        checkoutRef.current = false;
        return;
      }
    }

    try {
      if (cartCheckout.semua) {
        const created = await studentRequest("/v2/student/orders/checkout-all", {
          method: "POST",
          body: {
            metode: cartMethod,
            catatan: cartNote,
            pengambilan: cartPickup,
            lokasiAmbil: cartLokasi,
            jamAmbil: cartJam
          }
        });

        setCartCheckout(null);
        setCartNote("");
        setCartMethod("qris");
        setCartError("");
        setPaymentConfirm(null);

        if (cartMethod === "koperasipay") {
          setReceipt({
            kode: `${created.orders.length} pesanan`,
            total: created.total,
            metode: "KOPERASIPAY",
            saldo: created.saldo
          });
        } else {
          const qris = await studentRequest(
            `/v2/student/orders/grup/${created.grup}/qris`
          );
          setQrisOrder(qris);
        }

        await refreshAll();
        setTab("Pesanan");
        return;
      }

      const created = await studentRequest("/v2/student/orders/checkout", {
        method: "POST",
        body: {
          lapakId: cartCheckout.lapakId,
          metode: cartMethod,
          catatan: cartNote,
          pengambilan: cartPickup,
          lokasiAmbil: cartLokasi,
          jamAmbil: cartJam
        }
      });

      setCartCheckout(null);
      setCartNote("");
      setCartMethod("qris");
      setCartError("");
      setPaymentConfirm(null);

      if (cartMethod === "qris") {
        const qris = await studentRequest(`/v2/student/orders/${created.id}/qris`);
        setQrisOrder(qris);
      } else {
        setReceipt({
          kode: created.kode,
          total: created.total,
          metode: "KOPERASIPAY",
          saldo: created.saldo
        });
      }

      await refreshAll();
      setInfo("Pesanan berhasil masuk ke halaman Pesanan Saya.");
      setTab("Pesanan");
    } catch (err) {
      if (!handleAuthError(err)) {
        const pesan = err?.message || "Gagal membuat pesanan.";
        if (/saldo|tidak cukup|mencukupi/i.test(pesan)) {
          tampilkanPeringatan("Saldo KoperasiPay tidak cukup", pesan);
        } else {
          setCartError(pesan);
        }
      }
    } finally {
      checkoutRef.current = false;
    }
  };

  const lanjutkanPembayaran = () => {
    if (!paymentConfirm) return;
    const mode = paymentConfirm.mode;
    setPaymentConfirm(null);

    if (mode === "cart") {
      prosesCheckout();
    } else {
      prosesOrder();
    }
  };

  const bayarQris = async () => {
    if (!qrisOrder || qrisBusy) return;

    const setuju = await konfirmasi({
      title: "Bayar QRIS",
      message: `Bayar ${rupiah(qrisOrder.total)} dari saldo KoperasiPay untuk ${qrisOrder.kode}?`,
      confirmLabel: "Ya, bayar"
    });

    if (!setuju) return;

    setQrisBusy(true);
    setCartError("");

    try {
      const endpoint = qrisOrder.grup
        ? `/v2/student/orders/grup/${qrisOrder.grup}/qris/pay`
        : `/v2/student/orders/${qrisOrder.id}/qris/pay`;

      const hasil = await studentRequest(endpoint, { method: "POST", body: {} });
      setQrisOrder(null);
      setReceipt({
        kode: hasil.kode || qrisOrder.kode,
        total: hasil.total,
        metode: "QRIS",
        saldo: hasil.saldo,
        referensi: hasil.referensi || "QRIS Gabungan"
      });
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setCartError(err?.message || "Gagal membayar QRIS.");
      }
    } finally {
      setQrisBusy(false);
    }
  };

  const scanQrisFile = async (file) => {
    if (!file) return;

    setScanBusy(true);
    setScanError("");

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(bitmap, 0, 0);

      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, canvas.width, canvas.height);

      if (!code?.data) {
        throw new Error("QR tidak terbaca. Pastikan foto QR jelas dan tidak terpotong.");
      }

      const prefix = "KOPERASIKITA-QRIS:";
      let token = "";
      let grup = "";

      if (code.data.startsWith(prefix)) {
        const payload = JSON.parse(code.data.slice(prefix.length));
        token = payload?.order || "";
      } else if (/^https?:\/\//i.test(code.data) && code.data.includes("/bayar-grup/")) {
        grup = code.data.split("/bayar-grup/")[1]?.split(/[?#]/)[0] || "";
      } else if (
        /^https?:\/\//i.test(code.data) &&
        code.data.includes("/bayar/")
      ) {
        token = code.data.split("/bayar/")[1]?.split(/[?#]/)[0] || "";
      } else {
        throw new Error("QR ini bukan QRIS KoperasiKita.");
      }

      if (grup) {
        const qris = await studentRequest(`/v2/student/orders/grup/${grup}/qris`);
        const items = (data?.orders || [])
          .filter((order) => order.grup === grup)
          .map((order) => ({
            id: order.id,
            nama: order.produk || order.kode,
            jumlah: order.jumlah,
            harga: order.total,
            subtotal: order.total,
            gambarUrl: order.gambar
          }));

        setScanResult({
          grup,
          kode: qris.kode,
          total: qris.total,
          items,
          penjual: `${items.length} penjual`,
          pengambilan: "Ambil di lapak",
          lokasiAmbil: "",
          jamAmbil: "",
          catatan: ""
        });
        return;
      }

      if (!token) {
        throw new Error("Data pesanan pada QR tidak valid.");
      }

      const detail = await studentRequest(`/v2/student/orders/${token}`);

      if (detail.status !== "pending_payment") {
        throw new Error("Pesanan ini sudah dibayar atau tidak dapat dibayar.");
      }

      setScanResult(detail);
    } catch (err) {
      if (!handleAuthError(err)) {
        setScanError(err?.message || "Gagal memindai QRIS.");
      }
    } finally {
      setScanBusy(false);
    }
  };

  const bayarScanResult = async () => {
    if (!scanResult || qrisBusy) return;

    const setuju = await konfirmasi({
      title: "Bayar QRIS",
      message: `Bayar ${rupiah(scanResult.total)} dari saldo KoperasiPay untuk ${scanResult.kode}?`,
      confirmLabel: "Ya, bayar"
    });

    if (!setuju) return;

    setQrisBusy(true);
    setScanError("");

    try {
      const endpoint = scanResult.grup
        ? `/v2/student/orders/grup/${scanResult.grup}/qris/pay`
        : `/v2/student/orders/${scanResult.id}/qris/pay`;

      const hasil = await studentRequest(endpoint, { method: "POST", body: {} });

      setScanResult(null);
      setReceipt({
        kode: hasil.kode,
        total: hasil.total,
        metode: "QRIS",
        saldo: hasil.saldo,
        referensi: hasil.referensi
      });

      setInfo(`Pesanan ${hasil.kode} sudah dibayar.`);
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setScanError(err?.message || "Gagal membayar QRIS.");
      }
    } finally {
      setQrisBusy(false);
    }
  };

  const openTopup = () => {
    setTopupOpen(true);
    setTopupStep(1);
    setTopupNominal("50000");
    setTopupCode("");
    setTopupError("");
    setTopupInfo("");
  };

  const requestTopup = async (e) => {
    e.preventDefault();
    setTopupError("");
    setTopupInfo("");
    setTopupBusy(true);

    try {
      const data = await studentRequest("/v2/student/wallet/topup/request", {
        method: "POST",
        body: { nominal: angkaDariInput(topupNominal) }
      });

      setTopupCode(data.code);
      setTopupInfo(
        data.message || "Top up berhasil. Saldo KoperasiPay langsung bertambah."
      );
      setTopupStep(2);
      refresh().catch(() => {});
    } catch (err) {
      if (!handleAuthError(err)) {
        setTopupError(err?.message || "Gagal membuat permintaan top up.");
      }
    } finally {
      setTopupBusy(false);
    }
  };

  const bukaQrisOrder = async (item) => {
    setError("");
    try {
      const qris = await studentRequest(`/v2/student/orders/${item.id}/qris`);
      setQrisOrder(qris);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal memuat QRIS.");
      }
    }
  };

  const selesaikanGrup = async (info) => {
    const setuju = await konfirmasi({
      title: "Terima Semua Pesanan",
      message: `Tandai ${info.active.length} pesanan aktif (total ${rupiah(
        info.total
      )}) selesai? Dana diteruskan ke masing-masing penjual.`,
      confirmLabel: "Ya, terima semua"
    });

    if (!setuju) return;

    try {
      await studentRequest(`/v2/student/orders/grup/${info.grup}/selesai`, {
        method: "POST",
        body: {}
      });
      tampilkanToast("Pesanan diterima", "Semua pesanan aktif dalam grup sudah selesai.");
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menyelesaikan pesanan grup.");
      }
    }
  };

  const batalkanGrup = async (info) => {
    const setuju = await konfirmasi({
      title: "Batal Semua Pesanan",
      message: `Batalkan ${info.active.length} pesanan aktif sekaligus? Dana yang ditahan dikembalikan ke KoperasiPay kamu.`,
      confirmLabel: "Ya, batalkan semua",
      danger: true
    });

    if (!setuju) return;

    try {
      await studentRequest(`/v2/student/orders/grup/${info.grup}/batal`, {
        method: "POST",
        body: {}
      });
      tampilkanToast("Pesanan dibatalkan", "Dana dikembalikan dan produk masuk lagi ke keranjang.");
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal membatalkan pesanan grup.");
      }
    }
  };

  const hapusItemQris = async (pesanan, info) => {
    const setuju = await konfirmasi({
      title: "Hapus Produk dari QRIS",
      message: `${pesanan.produk || "Produk"} dari ${pesanan.penjual || "penjual"} akan dihapus dari tagihan QRIS. Total QRIS disesuaikan otomatis dan dana dikembalikan bila sudah dibayar.`,
      confirmLabel: "Ya, hapus produk",
      danger: true
    });

    if (!setuju) return;

    setError("");
    try {
      await studentRequest(`/v2/student/orders/${pesanan.id}/cancel`, {
        method: "PUT"
      });

      await refreshAll();

      const grup = info?.grup || pesanan.grup;
      const sisa = await studentRequest(`/v2/student/orders/grup/${grup}/qris`).catch(
        (err) => {
          if (err?.status === 404) return null;
          throw err;
        }
      );

      setQrisOrder(sisa);
      tampilkanToast(
        "Produk dihapus dari QRIS",
        sisa
          ? `Sisa ${sisa.jumlah} pesanan, total ${rupiah(sisa.total)}.`
          : "Tidak ada pesanan tersisa di QRIS ini."
      );
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menghapus produk dari QRIS.");
      }
    }
  };

  const batalkanSemuaPesanan = async () => {
    const bisa = (data?.orders || []).filter((item) =>
      ["pending_payment", "waiting_verification", "confirmed"].includes(
        item.status
      )
    );

    if (bisa.length === 0) {
      setInfo("Tidak ada pesanan yang bisa dibatalkan.");
      return;
    }

    const setuju = await konfirmasi({
      title: "Batalkan Semua Pesanan",
      message: `Batalkan ${bisa.length} pesanan sekaligus? Dana yang masih ditahan dikembalikan ke KoperasiPay kamu dan stok produk dikembalikan ke penjual.`,
      confirmLabel: "Ya, batalkan semua",
      danger: true
    });

    if (!setuju) return;

    try {
      await studentRequest("/v2/student/orders/batal-semua", {
        method: "POST",
        body: {}
      });
      tampilkanToast("Semua pesanan dibatalkan", "Dana dikembalikan dan produk masuk lagi ke keranjang.");
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal membatalkan semua pesanan.");
      }
    }
  };

  const hapusRiwayatPesanan = async (item) => {
    const setuju = await konfirmasi({
      title: "Hapus dari Riwayat",
      message: `Hapus riwayat pesanan ${item.kode || item.produk || ""}? Pesanan tidak akan tampil lagi di daftar Pesanan Saya.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    setError("");
    try {
      await studentRequest(`/v2/student/orders/${item.id}`, {
        method: "DELETE"
      });
      await refreshAll();
      tampilkanToast("Riwayat dihapus", "Pesanan sudah dibersihkan dari daftar.");
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menghapus riwayat pesanan.");
      }
    }
  };

  const hapusSemuaRiwayatDibatalkan = async () => {
    const setuju = await konfirmasi({
      title: "Hapus Semua Riwayat Pembatalan",
      message: "Seluruh log pembatalan akan dihapus dari daftar Pesanan Saya. Tindakan ini tidak dapat dibatalkan.",
      confirmLabel: "Ya, hapus semua",
      danger: true
    });

    if (!setuju) return;

    setError("");
    try {
      await studentRequest("/v2/student/orders/riwayat/dibatalkan", {
        method: "DELETE"
      });
      await refreshAll();
      tampilkanToast("Riwayat dibersihkan", "Semua log pembatalan sudah dihapus.");
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menghapus riwayat pembatalan.");
      }
    }
  };

  const hapusRiwayatGrup = async (info) => {
    const setuju = await konfirmasi({
      title: "Hapus Ringkasan Pesanan",
      message: `Hapus seluruh riwayat pada ringkasan ini (${info.count} pesanan)? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, hapus semua",
      danger: true
    });

    if (!setuju) return;

    setError("");
    try {
      await studentRequest(`/v2/student/orders/grup/${info.grup}`, {
        method: "DELETE"
      });
      await refreshAll();
      tampilkanToast("Riwayat dihapus", "Ringkasan pesanan sudah dibersihkan.");
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menghapus ringkasan pesanan.");
      }
    }
  };

  const bukaQrisGrup = async (grup) => {
    setError("");
    try {
      const qris = await studentRequest(`/v2/student/orders/grup/${grup}/qris`);
      setQrisOrder(qris);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal memuat QRIS gabungan.");
      }
    }
  };

  const bukaDetailPesanan = async (item) => {
    setError("");
    try {
      const detail = await studentRequest(`/v2/student/orders/${item.id}`);
      const info = item.grup ? grupInfo.get(item.grup) : null;

      if (info && info.count > 1) {
        const penjual = [
          ...new Set(info.items.map((p) => p.penjual).filter(Boolean))
        ];
        const lapak = [
          ...new Set(info.items.map((p) => p.lapak).filter(Boolean))
        ];
        const statusUnik = [...new Set(info.items.map((p) => p.status))];
        const pertama = info.items[0] || {};

        setOrderDetail({
          ...detail,
          grup: item.grup,
          grupInfo: info,
          kode: "Checkout Bersama",
          tanggal: `${info.count} pesanan · ${pertama.tanggal || detail.tanggal}`,
          statusLabel:
            statusUnik.length === 1
              ? statusLabelOrder[statusUnik[0]] || statusUnik[0]
              : "Status beragam",
          metode: pertama.metode || detail.metode,
          referensi: pertama.referensi || detail.referensi,
          dibayarPada: pertama.dibayarPada || detail.dibayarPada,
          penjual: penjual.join(", ") || detail.penjual,
          lapak: lapak.join(", ") || detail.lapak,
          lokasiAmbil: lapak.join(", ") || detail.lokasiAmbil,
          items: info.items.map((pesanan) => ({
            id: pesanan.id,
            nama: String(pesanan.produk || pesanan.kode).replace(
              /^\d+\s*x\s*/i,
              ""
            ),
            jumlah: pesanan.jumlah,
            subtotal: pesanan.total,
            gambarUrl: pesanan.gambar
          })),
          total: info.total
        });
        return;
      }

      setOrderDetail(detail);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal memuat detail pesanan.");
      }
    }
  };

  const batalkanPesanan = async (item) => {
    const pesan =
      item.status === "confirmed"
        ? `Batalkan pesanan ${item.kode}? Dana ditahan akan dikembalikan ke KoperasiPay kamu.`
        : `Batalkan pesanan ${item.kode}? Stok akan dikembalikan.`;

    const setuju = await konfirmasi({
      title: "Batalkan Pesanan",
      message: pesan,
      confirmLabel: "Ya, batalkan",
      danger: true
    });

    if (!setuju) return;

    setError("");
    try {
      await studentRequest(`/v2/student/orders/${item.id}/cancel`, {
        method: "PUT"
      });
      setOrderDetail(null);
      await refreshAll();
      setInfo("Pesanan dibatalkan. Dana dikembalikan dan produk masuk lagi ke keranjang.");
      setTimeout(() => setInfo(""), 2500);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal membatalkan pesanan.");
      }
    }
  };

  const selesaikanPesanan = async (item) => {
    const setuju = await konfirmasi({
      title: "Diterima",
      message: `Tandai pesanan ${item.kode} selesai? Dana ${rupiah(
        item.total
      )} akan diteruskan ke penjual.`,
      confirmLabel: "Ya, terima"
    });

    if (!setuju) return;

    setError("");
    try {
      await studentRequest(`/v2/student/orders/${item.id}/selesai`, {
        method: "POST",
        body: {}
      });
      setOrderDetail(null);
      await refreshAll();
      setInfo("Pesanan ditandai selesai. Dana diteruskan ke penjual.");
      setTimeout(() => setInfo(""), 3000);
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menyelesaikan pesanan.");
      }
    }
  };

  const batalkanPengajuanPinjaman = async (item) => {
    if (!item) return;
    const setuju = await konfirmasi({
      title: "Batalkan Pengajuan Pinjaman",
      message: `Batalkan pengajuan dana darurat ${item.code} sebesar ${rupiah(
        item.principal
      )}?`,
      confirmLabel: "Ya, batalkan",
      danger: true
    });
    if (!setuju) return;

    setError("");
    try {
      await studentRequest(`/v2/student/emergency-loans/${item.id}/cancel`, {
        method: "PUT",
        body: {}
      });
      tampilkanToast("Pengajuan Dibatalkan", "Pengajuan dana darurat telah dibatalkan.");
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal membatalkan pengajuan.");
      }
    }
  };

  const hapusRiwayatPinjaman = async (item) => {
    if (!item) return;
    const setuju = await konfirmasi({
      title: "Hapus Riwayat Pengajuan",
      message: `Hapus riwayat pengajuan dana darurat ${item.code} sebesar ${rupiah(
        item.principal
      )}? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });
    if (!setuju) return;

    setError("");
    try {
      await studentRequest(`/v2/student/emergency-loans/${item.id}`, {
        method: "DELETE"
      });
      tampilkanToast("Riwayat Dihapus", "Riwayat pengajuan dana darurat telah dihapus.");
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menghapus riwayat pengajuan.");
      }
    }
  };

  const bukaBayarPinjaman = (item) => {
    setLoanPay(item);
    setLoanPayNominal(formatRibuan(item.remaining ?? item.repayment ?? 0));
    setLoanPayError("");
    loanPayRequestIdRef.current =
      globalThis.crypto?.randomUUID?.() ||
      `bayar-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  };

  const bayarPinjaman = async (e) => {
    e.preventDefault();
    if (!loanPay || loanPayBusy || loanPayRef.current) return;
    loanPayRef.current = true;

    setLoanPayError("");
    const sisa = Number(loanPay.remaining ?? loanPay.repayment ?? 0);
    const saldo = Number(data?.wallet?.saldo || 0);
    const nominal = angkaDariInput(loanPayNominal);

    if (!Number.isFinite(nominal) || nominal <= 0) {
      setLoanPayError("Pembayaran gagal: nominal tidak valid.");
      loanPayRef.current = false;
      return;
    }

    if (nominal > saldo) {
      setLoanPayError("Pembayaran gagal: nominal melebihi saldo KoperasiPay.");
      loanPayRef.current = false;
      return;
    }

    if (nominal > sisa) {
      setLoanPayError(
        `Pembayaran gagal: nominal melebihi sisa tagihan ${rupiah(sisa)}.`
      );
      loanPayRef.current = false;
      return;
    }

    setLoanPayBusy(true);
    try {
      const hasil = await studentRequest(
        `/v2/student/emergency-loans/${loanPay.id}/bayar`,
        {
          method: "POST",
          body: {
            nominal,
            requestId: loanPayRequestIdRef.current
          }
        }
      );
      tampilkanToast(
        hasil?.lunas ? "Pinjaman Lunas" : "Cicilan Diterima",
        hasil?.message ||
          `Pembayaran pinjaman ${loanPay.code} berhasil melalui KoperasiPay.`
      );
      setLoanPay(null);
      loanPayRequestIdRef.current = "";
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setLoanPayError(err?.message || "Pembayaran gagal.");
      }
    } finally {
      loanPayRef.current = false;
      setLoanPayBusy(false);
    }
  };

  const submitProof = async (e) => {
    e.preventDefault();
    if (!proofTarget) return;
    setError("");

    if (!proofFile) {
      setError("Pilih foto bukti pembayaran terlebih dahulu.");
      return;
    }

    try {
      const uploaded = await studentUpload(proofFile);
      const bukti = uploaded.url;

      await studentRequest(`/v2/student/orders/${proofTarget.id}/proof`, {
        method: "PUT",
        body: { buktiTransferUrl: bukti, metode: proofTarget.metode }
      });

      setProofTarget(null);
      setProofFile(null);
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal mengunggah bukti transfer.");
      }
    }
  };

  const tampilkanToast = (title, message) => {
    setInfo(message ? `${title}. ${message}` : title);
    setTimeout(() => setInfo(""), 4000);
  };

  const bukaTambahProduk = () => {
    setProductForm(formProdukKosong(data?.lapak?.[0]?.id || ""));
    setProductFile(null);
    setSellerTab("Tambah Produk");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const batalEditProduk = () => {
    setProductForm(formProdukKosong(data?.lapak?.[0]?.id || ""));
    setProductFile(null);
    setSellerTab("Produk");
  };

  const saveLapak = async (e) => {
    e.preventDefault();
    if (lapakSaveRef.current) return;
    lapakSaveRef.current = true;
    setError("");

    try {
      if (lapakForm.id) {
        await studentRequest(`/v2/student/lapak/${lapakForm.id}`, {
          method: "PUT",
          body: lapakForm
        });
        tampilkanToast(
          "Lapak diperbarui",
          "Profil lapak berhasil disimpan."
        );
      } else {
        await studentRequest("/v2/student/lapak", {
          method: "POST",
          body: lapakForm
        });
        tampilkanToast(
          "Lapak berhasil dibuka",
          "Sekarang Anda bisa mulai menambahkan produk."
        );
        setSellerTab("Ringkasan");
      }

      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menyimpan lapak.");
      }
    } finally {
      lapakSaveRef.current = false;
    }
  };

  const saveProduct = async (e) => {
    e.preventDefault();
    if (productSaveRef.current) return;
    setError("");

    const lapakId = productForm.lapakId || data?.lapak?.[0]?.id || "";
    const harga = Number(productForm.harga);
    const stok = Number(productForm.stok);

    if (!lapakId) {
      setError("Lapak Anda belum tersedia. Muat ulang halaman lalu coba lagi.");
      return;
    }

    if (!productForm.nama.trim()) {
      setError("Nama produk wajib diisi.");
      return;
    }

    if (!Number.isFinite(harga) || harga <= 0) {
      setError("Harga produk harus lebih dari 0.");
      return;
    }

    if (!Number.isInteger(stok) || stok < 0) {
      setError("Stok harus berupa angka bulat 0 atau lebih.");
      return;
    }

    productSaveRef.current = true;

    try {
      let gambarUrl = productForm.gambarUrl;

      if (productFile) {
        const uploaded = await studentUpload(productFile);
        gambarUrl = uploaded.url;
      }

      const body = {
        ...productForm,
        lapakId,
        gambarUrl,
        harga,
        stok
      };

      if (productForm.id) {
        await studentRequest(`/v2/student/products/${productForm.id}`, {
          method: "PUT",
          body
        });
        tampilkanToast(
          "Produk diperbarui",
          `${productForm.nama || "Produk"} berhasil disimpan.`
        );
      } else {
        await studentRequest("/v2/student/products", {
          method: "POST",
          body
        });
        tampilkanToast(
          "Produk ditambahkan",
          `${productForm.nama || "Produk"} sudah tampil di katalog.`
        );
      }

      setProductForm(formProdukKosong(data?.lapak?.[0]?.id || ""));
      setProductFile(null);
      setSellerTab("Produk");
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menyimpan produk.");
      }
    } finally {
      productSaveRef.current = false;
    }
  };

  const editProduct = (item) => {
    setProductForm({
      id: item.id,
      lapakId: item.lapakId || data?.lapak?.[0]?.id || "",
      nama: item.nama || "",
      kategori: item.kategori || "Makanan",
      harga: item.harga || "",
      stok: item.stok || 0,
      deskripsi: item.deskripsi || "",
      gambarUrl: item.gambarUrl || "",
      status: item.status || "Aktif"
    });
    setProductFile(null);
    setSellerTab("Tambah Produk");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteProduct = async (item) => {
    const setuju = await konfirmasi({
      title: "Hapus Produk",
      message: `Hapus produk ${item.nama}? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    try {
      await studentRequest(`/v2/student/products/${item.id}`, {
        method: "DELETE"
      });
      tampilkanToast("Produk dihapus", `${item.nama} sudah dihapus dari lapak.`);
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menghapus produk.");
      }
    }
  };

  const submitTenant = async (e) => {
    e.preventDefault();
    setError("");

    if (!tenantForm.eventId) {
      setError("Pilih event yang ingin diikuti terlebih dahulu.");
      return;
    }

    if (!tenantForm.boothName.trim()) {
      setError("Nama booth wajib diisi.");
      return;
    }

    if (!tenantAgree) {
      setError("Centang pernyataan persetujuan sebelum mendaftar.");
      return;
    }

    const setuju = await konfirmasi({
      title: "Daftar Tenant",
      message: `Kirim pendaftaran tenant "${tenantForm.boothName}"? Pengajuan akan ditinjau admin koperasi.`,
      confirmLabel: "Ya, kirim"
    });

    if (!setuju) return;

    try {
      await studentRequest("/v2/student/event-tenants", {
        method: "POST",
        body: tenantForm
      });
      setTenantForm((prev) => ({
        ...prev,
        boothName: "",
        productSummary: "",
        notes: ""
      }));
      setTenantAgree(false);
      tampilkanToast(
        "Pendaftaran terkirim",
        "Pengajuan tenant Anda menunggu review admin koperasi."
      );
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal mendaftar tenant.");
      }
    }
  };

  const submitLoan = async (e) => {
    e.preventDefault();
    if (loanSubmitRef.current) return;
    loanSubmitRef.current = true;
    setError("");

    try {
      const nominal = Math.round(Number(loanForm.principal) || 0);

      if (nominal < loanQuote.min) {
        setError("Nominal pengajuan minimal Rp50.000.");
        return;
      }

      if (nominal > loanQuote.max) {
        setError("Nominal pengajuan maksimal Rp500.000.");
        return;
      }

      if (!loanAgree) {
        setError("Centang pernyataan pemahaman biaya sebelum mengajukan.");
        return;
      }

      const setuju = await konfirmasi({
        title: "Ajukan Dana Darurat",
        message: `Ajukan pinjaman ${rupiah(nominal)}? Dana dicairkan penuh; iuran bulanan ditagih terpisah.`,
        confirmLabel: "Ya, ajukan"
      });

      if (!setuju) return;

      setLoanSubmitting(true);

      if (!loanRequestIdRef.current) {
        loanRequestIdRef.current =
          globalThis.crypto?.randomUUID?.() ||
          `loan-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }

      await studentRequest("/v2/student/emergency-loans", {
        method: "POST",
        body: {
          ...loanForm,
          account: "KoperasiPay",
          requestId: loanRequestIdRef.current
        }
      });

      loanRequestIdRef.current = "";
      setLoanForm((prev) => ({ ...prev, purpose: "", account: "" }));
      setLoanAgree(false);
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal mengajukan dana darurat.");
      }
    } finally {
      loanSubmitRef.current = false;
      setLoanSubmitting(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setError("");

    try {
      await studentRequest("/v2/student/profile", {
        method: "PUT",
        body: profileForm
      });
      await refreshAll();
    } catch (err) {
      if (!handleAuthError(err)) {
        setError(err?.message || "Gagal menyimpan profil.");
      }
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (passwordSaveRef.current) return;
    setError("");
    setPasswordNotice(null);

    if (!passwordForm.currentPassword) {
      setPasswordNotice({
        type: "error",
        text: "Kata sandi saat ini wajib diisi."
      });
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      setPasswordNotice({
        type: "error",
        text: "Kata sandi baru minimal 8 karakter."
      });
      return;
    }

    if (passwordForm.newPassword.length > 72) {
      setPasswordNotice({
        type: "error",
        text: "Kata sandi baru maksimal 72 karakter."
      });
      return;
    }

    if (passwordForm.newPassword === passwordForm.currentPassword) {
      setPasswordNotice({
        type: "error",
        text: "Kata sandi baru harus berbeda dari kata sandi saat ini."
      });
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordNotice({
        type: "error",
        text: "Konfirmasi kata sandi tidak sesuai."
      });
      return;
    }

    const setuju = await konfirmasi({
      title: "Ubah Kata Sandi",
      message: "Kata sandi lama tidak akan berlaku lagi setelah diubah. Lanjutkan?",
      confirmLabel: "Ya, ubah"
    });

    if (!setuju) return;

    passwordSaveRef.current = true;
    setPasswordBusy(true);

    try {
      const hasil = await studentRequest("/v2/student/password", {
        method: "PUT",
        body: {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword
        }
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
      const pesan = hasil?.message || "Kata sandi berhasil diubah.";
      setPasswordNotice({ type: "success", text: pesan });
      setInfo(pesan);
      setTimeout(() => setInfo(""), 3000);
    } catch (err) {
      if (!handleAuthError(err)) {
        const pesan = err?.message || "Gagal mengubah kata sandi.";
        setPasswordNotice({ type: "error", text: pesan });
      }
    } finally {
      passwordSaveRef.current = false;
      setPasswordBusy(false);
    }
  };

  const tabs = [
    { name: "Katalog", icon: ShoppingBag },
    { name: "Keranjang", icon: ShoppingCart },
    { name: "KoperasiPay", icon: Wallet },
    { name: "Pesanan", icon: ReceiptText },
    { name: "Lapak Saya", icon: Store },
    { name: "Event Tenant", icon: CalendarDays },
    { name: "Dana Darurat", icon: HandCoins },
    { name: "Profil", icon: UserRound }
  ];

  const lapak = data?.lapak?.[0];
  const cart = data?.cart || { items: [], groups: [], total: 0, jumlah: 0 };
  const dendaTerkunci = Boolean(kunciDenda?.locked);

  return (
    <div className={`student-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}${tagihanPajak ? " student-terkunci" : ""}`}>
      <aside className={`student-sidebar ${sidebarCollapsed ? "collapsed" : ""}`}>
        <Logo />

        <div className="student-sidebar-label">PORTAL MAHASISWA</div>

        <nav className="student-nav">
          {tabs.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.name}
                type="button"
                disabled={
                  Boolean(tagihanPajak) ||
                  (dendaTerkunci &&
                    !["Dana Darurat", "KoperasiPay"].includes(item.name))
                }
                className={`${tab === item.name ? "active" : ""}${
                  tagihanPajak ||
                  (dendaTerkunci &&
                    !["Dana Darurat", "KoperasiPay"].includes(item.name))
                    ? " is-disabled"
                    : ""
                }`}
                onClick={() => {
                  setTab(item.name);
                  window.scrollTo(0, 0);
                }}
              >
                <Icon size={19} />
                <span className="student-nav-label">{item.name}</span>
                {item.name === "Keranjang" && cart.jumlah > 0 && (
                  <span key={cart.jumlah} className="student-cart-badge">
                    {cart.jumlah}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="student-sidebar-foot">
          <button type="button" onClick={logout}>
            <LogOut size={18} /> Keluar
          </button>
        </div>

        <svg
          className="student-sidebar-wave"
          viewBox="0 0 280 180"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M-2 80 C70 35 95 130 180 60 S250 10 282 25 V182 H-2 Z"
            fill="#208C8B"
            opacity="0.55"
          />
          <path
            d="M-2 110 C65 70 110 155 190 90 S250 55 282 60 V182 H-2 Z"
            fill="#38B4AB"
            opacity="0.35"
          />
        </svg>
      </aside>

      <main className="student-main">
        {dendaTerkunci && !tagihanPajak && (
          <div
            className="student-panel"
            style={{ margin: "16px 30px 0", borderColor: "#f3c2c2" }}
          >
            <h2>Akun Dikunci: Denda Keterlambatan</h2>
            <p>
              Denda keterlambatan Rp
              {Number(kunciDenda?.outstanding || 0).toLocaleString("id-ID")}
              . Denda Rp500/hari dihitung mulai 2 hari setelah jatuh tempo dan
              tetap berjalan selama akun terkunci. Denda otomatis dipotong dari
              saldo KoperasiPay saat Anda top up. Menu{" "}
              <strong>Dana Darurat</strong> dan{" "}
              <strong>KoperasiPay</strong> tetap dapat dibuka.
            </p>
            <div className="module-actions-row" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="student-primary"
                onClick={() => setTab("KoperasiPay")}
              >
                Buka KoperasiPay (Top Up)
              </button>
              <button
                type="button"
                className="student-secondary"
                onClick={() => setTab("Dana Darurat")}
              >
                Buka Dana Darurat
              </button>
            </div>
          </div>
        )}
        {tagihanPajak && (
          <div className="student-iuran-shield">
            <div className="student-iuran-card">
              <div className="student-lock-icon">
                <Lock size={28} />
              </div>
              <span className="student-lock-tag">Akses Terkunci</span>
              <h2>Bayar Biaya Paket Aplikasi</h2>
              <p>
                Paket Aplikasi periode <strong>{tagihanPajak.periode}</strong> ·{" "}
                <strong>{rupiah(tagihanPajak.nominal)}</strong>. Menu portal
                dinonaktifkan sampai biaya paket aplikasi dibayar.
              </p>

              {pajakQris?.qrDataUrl && (
                <img
                  className="student-iuran-qr"
                  src={pajakQris.qrDataUrl}
                  alt={`QRIS iuran ${tagihanPajak.periode}`}
                />
              )}

              {error && <p className="module-error">{error}</p>}

              <div className="student-lock-actions">
                <button
                  type="button"
                  className="student-link"
                  disabled={pajakBusy}
                  onClick={bayarPajak}
                >
                  {pajakBusy ? "Memproses..." : "Bayar dari KoperasiPay"}
                </button>
              </div>
            </div>
          </div>
        )}
        {info && (
          <p className="student-flash" role="status">
            {info}
          </p>
        )}

        {warningPopup &&
          createPortal(
            <div
              className="student-popup-warning"
              role="alert"
              key={warningPopup.id}
            >
              <AlertTriangle size={19} />
              <div>
                <strong>{warningPopup.title}</strong>
                {warningPopup.message && <p>{warningPopup.message}</p>}
              </div>
            </div>,
            document.body
          )}

        <header className="student-topbar">
          <div className="student-topbar-left">
            <button
              type="button"
              className="student-sidebar-toggle"
              aria-label={
                sidebarCollapsed ? "Buka sidebar" : "Sembunyikan sidebar"
              }
              onClick={() => {
                setSidebarCollapsed((prev) => !prev);
              }}
            >
              <Menu size={20} />
            </button>

            <div>
              <h1>{tab}</h1>
              <p>
                {tab === "Profil"
                  ? "Data akun, keamanan, dan agenda kampus."
                  : `${data?.profile?.nama || ""} • ${data?.profile?.nim || ""}`}
              </p>
            </div>
          </div>

          <div className="student-top-actions">
            <button type="button" onClick={logout} className="student-logout-top">
              <LogOut size={17} /> Keluar
            </button>
          </div>
        </header>

        {error && <div className="student-error">{error}</div>}

        <div className="student-content">
          {tab === "Katalog" && (
            <>
              <div className="student-hero">
                <div>
                  <span className="student-eyebrow">Marketplace Kampus</span>
                  <h2>Belanja dari lapak mahasiswa</h2>
                  <p>
                    Cari makanan, minuman, jasa, dan produk mahasiswa lain.
                    Pesanan diproses setelah bukti pembayaran diverifikasi.
                  </p>
                </div>
                <ShoppingBag size={58} strokeWidth={1.4} />
              </div>

              <div className="student-filter-panel">
                <div className="student-filter-row">
                  <div className="anggota-search student-market-search">
                    <Search size={18} />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari produk, jasa, lapak, atau penjual..."
                      aria-label="Cari produk"
                    />
                  </div>

                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    aria-label="Filter kategori"
                  >
                    <option value="Semua">Semua Kategori</option>
                    {kategoriOptions.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>

                  <select
                    value={sortDraft}
                    onChange={(e) => {
                      setSortDraft(e.target.value);
                      setSort(e.target.value);
                    }}
                    aria-label="Urutkan produk"
                  >
                    <option value="terbaru">Terbaru</option>
                    <option value="termurah">Harga Terendah</option>
                    <option value="termahal">Harga Tertinggi</option>
                    <option value="nama">Nama A–Z</option>
                    <option value="stok">Stok Terbanyak</option>
                  </select>
                </div>

                <div className="student-price-row">
                  <div className="student-price-label">
                    <SlidersHorizontal size={16} />
                    Rentang Harga
                  </div>

                  <div className="student-price-inputs">
                    <div className="student-price-field">
                      <span>Rp</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formatRibuan(hargaMinDraft)}
                        onChange={(e) =>
                          setHargaMinDraft(formatRibuan(e.target.value))
                        }
                        placeholder="Harga minimum"
                        aria-label="Harga minimum"
                      />
                      {hargaMinDraft && (
                        <button
                          type="button"
                          className="student-price-clear"
                          onClick={() => setHargaMinDraft("")}
                          aria-label="Hapus harga minimum"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <span>–</span>
                    <div className="student-price-field">
                      <span>Rp</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formatRibuan(hargaMaksDraft)}
                        onChange={(e) =>
                          setHargaMaksDraft(formatRibuan(e.target.value))
                        }
                        placeholder="Harga maksimum"
                        aria-label="Harga maksimum"
                      />
                      {hargaMaksDraft && (
                        <button
                          type="button"
                          className="student-price-clear"
                          onClick={() => setHargaMaksDraft("")}
                          aria-label="Hapus harga maksimum"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="student-filter-apply"
                    onClick={applyHarga}
                  >
                    Terapkan
                  </button>

                  <button
                    type="button"
                    className="student-filter-reset"
                    onClick={resetKatalog}
                  >
                    <RotateCcw size={15} />
                    Reset
                  </button>
                </div>

                {(search ||
                  kategori !== "Semua" ||
                  hargaMin ||
                  hargaMaks) && (
                  <div className="student-filter-chips">
                    <span>Filter aktif:</span>

                    {search && (
                      <button type="button" onClick={() => setSearch("")}>
                        “{search}” <X size={13} />
                      </button>
                    )}

                    {kategori !== "Semua" && (
                      <button
                        type="button"
                        onClick={() => setKategori("Semua")}
                      >
                        {kategori} <X size={13} />
                      </button>
                    )}

                    {(hargaMin || hargaMaks) && (
                      <button
                        type="button"
                        onClick={() => {
                          setHargaMin("");
                          setHargaMaks("");
                          setHargaMinDraft("");
                          setHargaMaksDraft("");
                        }}
                      >
                        {hargaMin ? `Min ${rupiah(hargaMin)}` : ""}
                        {hargaMin && hargaMaks ? " · " : ""}
                        {hargaMaks ? `Maks ${rupiah(hargaMaks)}` : ""}
                        <X size={13} />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="student-result-bar">
                <strong>{catalogTotal} produk ditemukan</strong>
                <span>
                  {sort === "termurah"
                    ? "Diurutkan dari harga terendah"
                    : sort === "termahal"
                    ? "Diurutkan dari harga tertinggi"
                    : sort === "nama"
                    ? "Diurutkan berdasarkan nama"
                    : sort === "stok"
                    ? "Diurutkan berdasarkan stok"
                    : "Produk terbaru"}
                </span>
              </div>

              <div className="student-product-grid">
                {catalog.length === 0 ? (
                  <div className="student-empty">
                    <Package size={44} />
                    <h3>Belum ada produk</h3>
                    <p>Coba ubah kata kunci atau filter kategori.</p>
                  </div>
                ) : (
                  catalog.map((item) => {
                    const milikSendiri = lapakSayaIds.includes(item.lapakId);

                    return (
                    <article className="student-product-card" key={item.id}>
                      <div className="student-product-image">
                        {item.gambarUrl ? (
                          <img src={item.gambarUrl} alt={item.nama} />
                        ) : (
                          <Package size={42} strokeWidth={1.4} />
                        )}
                        <span className="student-chip student-chip-overlay">
                          {item.kategori}
                        </span>
                        {milikSendiri && (
                          <span className="student-own-badge">
                            <Store size={12} /> Produk Anda
                          </span>
                        )}
                      </div>
                      <div className="student-product-body">
                        <h3>{item.nama}</h3>
                        <p>{item.deskripsi || "Tanpa deskripsi."}</p>
                        <div className="student-product-meta">
                          <strong>{rupiah(item.harga)}</strong>
                          <span>Stok {item.stok}</span>
                        </div>
                        <div className="student-product-seller">
                          <Store size={14} />{" "}
                          {milikSendiri
                            ? item.lapak || "Lapak Anda"
                            : item.lapak || "Lapak mahasiswa"}
                        </div>
                        <div className="student-product-actions">
                          {milikSendiri ? (
                            <>
                              <button
                                type="button"
                                className="student-primary"
                                onClick={() => {
                                  setSellerTab("Produk");
                                  setTab("Lapak Saya");
                                }}
                              >
                                <Settings size={16} /> Kelola Produk
                              </button>
                              <button
                                type="button"
                                className="student-secondary"
                                onClick={() => {
                                  setSellerTab("Ringkasan");
                                  setTab("Lapak Saya");
                                }}
                              >
                                Lihat Lapak
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className={`student-primary ${
                                  addedId === item.id ? "added" : ""
                                }`}
                                disabled={item.stok <= 0}
                                onClick={() => tambahKeranjang(item, 1)}
                              >
                                {addedId === item.id ? (
                                  <>
                                    <CheckCircle2 size={16} />
                                    Ditambahkan
                                  </>
                                ) : (
                                  <>
                                    <ShoppingCart size={16} />
                                    {item.stok <= 0 ? "Stok Habis" : "Tambah"}
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                className="student-secondary"
                                disabled={item.stok <= 0}
                                onClick={() => {
                                  setOrderTarget(item);
                                  setOrderForm({
                                    jumlah: 1,
                                    metode: "qris",
                                    catatan: "",
                                    pengambilan: "Ambil di lapak",
                                    lokasiAmbil: "Gedung A",
                                    jamAmbil: ""
                                  });
                                }}
                              >
                                Beli Sekarang
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </article>
                    );
                  })
                )}
              </div>
            </>
          )}

          {tab === "Keranjang" && (
            <>
              <div className="student-section-head">
                <div>
                  <h2>Keranjang Saya</h2>
                  <p>
                    {cart.jumlah} item dari {cart.groups.length} lapak. Checkout
                    semua lapak sekaligus, atau per lapak jika ingin terpisah.
                  </p>
                </div>
                <ShoppingCart size={28} />
              </div>

              {cart.groups.length === 0 ? (
                <div className="student-empty">
                  <ShoppingCart size={44} />
                  <h3>Keranjang masih kosong</h3>
                  <p>Tambahkan beberapa produk dari katalog terlebih dahulu.</p>
                  <button
                    type="button"
                    className="student-primary"
                    onClick={() => setTab("Katalog")}
                  >
                    Mulai Belanja
                  </button>
                </div>
              ) : (
                <>
                  <div className="student-cart-all">
                    <div>
                      <span>Total semua lapak</span>
                      <strong>{rupiah(cart.total)}</strong>
                      <small>
                        {cart.jumlah} item dari {cart.groups.length} lapak
                      </small>
                    </div>
                    <button
                      type="button"
                      className="student-primary"
                      onClick={() => {
                        setCartCheckout({
                          semua: true,
                          groups: cart.groups,
                          total: cart.total,
                          jumlah: cart.jumlah,
                          lapak: "Semua Lapak",
                          penjual: `${cart.groups.length} penjual`
                        });
                        setCartMethod("qris");
                        setCartNote("");
                        setCartError("");
                      }}
                    >
                      <ShoppingCart size={16} /> Checkout Semua
                    </button>
                  </div>

                  {cart.groups.map((group) => (
                  <section
                    className="student-panel student-cart-group"
                    key={group.lapakId || group.lapak}
                  >
                    <div className="student-cart-head">
                      <div>
                        <strong>{group.lapak}</strong>
                        <span>{group.penjual}</span>
                      </div>
                      <span>{group.jumlah} item</span>
                    </div>

                    <div className="student-cart-items">
                      {group.items.map((item) => (
                        <div className="student-cart-item" key={item.id}>
                          <div className="student-cart-thumb">
                            {item.gambarUrl ? (
                              <img src={item.gambarUrl} alt={item.nama} />
                            ) : (
                              <Package size={22} />
                            )}
                          </div>

                          <div className="student-cart-info">
                            <strong>{item.nama}</strong>
                            <span>{rupiah(item.harga)}</span>
                            <small>Stok tersedia {item.stok}</small>
                          </div>

                          <div className="student-qty">
                            <button
                              type="button"
                              onClick={() =>
                                ubahJumlahKeranjang(item, item.jumlah - 1)
                              }
                              aria-label="Kurangi jumlah"
                            >
                              <Minus size={14} />
                            </button>
                            <span>{item.jumlah}</span>
                            <button
                              type="button"
                              disabled={item.jumlah >= item.stok}
                              onClick={() =>
                                ubahJumlahKeranjang(item, item.jumlah + 1)
                              }
                              aria-label="Tambah jumlah"
                            >
                              <Plus size={14} />
                            </button>
                          </div>

                          <strong className="student-cart-subtotal">
                            {rupiah(item.subtotal)}
                          </strong>

                          <button
                            type="button"
                            className="student-cart-remove"
                            onClick={() => hapusKeranjang(item)}
                            aria-label={`Hapus ${item.nama}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="student-cart-foot">
                      <div>
                        <span>Subtotal lapak</span>
                        <strong>{rupiah(group.total)}</strong>
                      </div>
                      <button
                        type="button"
                        className="student-primary student-primary-amber"
                        onClick={() => {
                          setCartCheckout(group);
                          setCartMethod("qris");
                          setCartNote("");
                          setCartError("");
                        }}
                      >
                        <Store size={16} /> Checkout Lapak Ini
                      </button>
                    </div>
                  </section>
                ))}
                </>
              )}
            </>
          )}

          {tab === "KoperasiPay" && (
            <>
              <div className="student-pay-hero">
                <div>
                  <span className="student-eyebrow">Dompet Koperasi</span>
                  <h2>
                    {saldoVisible
                      ? rupiah(data?.wallet?.saldo || 0)
                      : "Rp ••••••"}
                  </h2>
                  <button
                    type="button"
                    className="student-pay-hide"
                    onClick={() => setSaldoVisible((prev) => !prev)}
                  >
                    {saldoVisible ? <EyeOff size={15} /> : <Eye size={15} />}
                    {saldoVisible ? "Sembunyikan saldo" : "Tampilkan saldo"}
                  </button>
                  <button
                    type="button"
                    className="student-pay-hide"
                    onClick={openTopup}
                  >
                    <Plus size={15} /> Top Up Saldo
                  </button>
                  <p>
                    Saldo KoperasiPay untuk belanja dan menerima hasil penjualan.
                    Dana penjualan masuk otomatis setelah pembayaran dikonfirmasi.
                  </p>
                </div>
                <Wallet size={58} strokeWidth={1.4} />
              </div>

              <div className="student-pay-stats">
                <div className="student-pay-stat in">
                  <span>Total masuk</span>
                  <strong>{rupiah(paySummary.masuk)}</strong>
                </div>
                <div className="student-pay-stat out">
                  <span>Total keluar</span>
                  <strong>{rupiah(paySummary.keluar)}</strong>
                </div>
                <div className="student-pay-stat">
                  <span>Transaksi</span>
                  <strong>{walletMutations.length}</strong>
                </div>
              </div>

              <div className="student-two-column">
                <section className="student-panel">
                  <div className="student-section-head">
                    <div>
                      <h2>Scan / Pilih Foto QRIS</h2>
                      <p>Pindai QRIS KoperasiKita dari galeri untuk membayar pesanan.</p>
                    </div>
                    <ScanLine size={26} />
                  </div>

                  <label className="student-qr-upload">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => scanQrisFile(e.target.files?.[0])}
                      disabled={scanBusy}
                    />
                    <ScanLine size={22} />
                    <span>{scanBusy ? "Memindai QR..." : "Pilih Foto QRIS"}</span>
                  </label>

                  {scanError && (
                    <p className="student-checkout-error" role="alert">
                      {scanError}
                    </p>
                  )}

                  <p className="module-hint">
                    Cara pakai: checkout pesanan dengan metode QRIS, unduh QR, lalu
                    pilih foto QR tersebut di sini. Saldo KoperasiPay akan dipotong
                    dan nota pembayaran muncul.
                  </p>

                  {scanResult && (
                    <div className="student-scan-result">
                      <div className="student-scan-result-head">
                        <div>
                          <span className="student-chip">{scanResult.kode}</span>
                          <strong>Konfirmasi Pembayaran</strong>
                          <p>{scanResult.lapak || scanResult.penjual}</p>
                        </div>
                        <span>{rupiah(scanResult.total)}</span>
                      </div>

                      <div className="student-scan-items">
                        {scanResult.items.map((item) => (
                          <div key={item.id} className="student-scan-item">
                            <div className="student-scan-thumb">
                              {item.gambarUrl ? (
                                <img src={item.gambarUrl} alt={item.nama} />
                              ) : (
                                <Package size={20} />
                              )}
                            </div>
                            <div>
                              <strong>{item.nama}</strong>
                              <span>
                                {item.jumlah}× {rupiah(item.harga)}
                              </span>
                            </div>
                            <strong>{rupiah(item.subtotal)}</strong>
                          </div>
                        ))}
                      </div>

                      <div className="student-scan-meta">
                        <div>
                          <span>Pengambilan</span>
                          <strong>{scanResult.pengambilan || "Ambil di lapak"}</strong>
                        </div>
                        <div>
                          <span>Lokasi</span>
                          <strong>{scanResult.lokasiAmbil || "Gedung A"}</strong>
                        </div>
                        <div>
                          <span>Jam</span>
                          <strong>{scanResult.jamAmbil || "08:00 - 16:00"}</strong>
                        </div>
                        <div>
                          <span>Catatan</span>
                          <strong>{scanResult.catatan || "-"}</strong>
                        </div>
                      </div>

                      <div className="student-scan-total">
                        <span>Total yang akan dibayar</span>
                        <strong>{rupiah(scanResult.total)}</strong>
                      </div>

                      <div className="student-qris-actions">
                        <button
                          type="button"
                          className="student-secondary"
                          onClick={() => setScanResult(null)}
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          className="student-primary"
                          onClick={bayarScanResult}
                          disabled={qrisBusy}
                        >
                          {qrisBusy ? "Memproses..." : "Konfirmasi & Bayar"}
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                <section className="student-panel">
                  <div className="student-section-head">
                    <div>
                      <h2>Riwayat KoperasiPay</h2>
                      <p>Cari dan filter mutasi saldo Anda.</p>
                    </div>
                  </div>

                  <div className="student-pay-tools">
                    <div className="anggota-search">
                      <Search size={17} />
                      <input
                        value={paySearch}
                        onChange={(e) => setPaySearch(e.target.value)}
                        placeholder="Cari keterangan, tanggal, atau nominal..."
                        aria-label="Cari riwayat KoperasiPay"
                      />
                    </div>

                    <div className="student-pay-filter">
                      {[
                        ["SEMUA", "Semua"],
                        ["MASUK", "Masuk"],
                        ["KELUAR", "Keluar"]
                      ].map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          className={payFilter === value ? "active" : ""}
                          onClick={() => setPayFilter(value)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="student-pay-mutations">
                    {filteredMutations.length === 0 && (
                      <div className="student-empty small">
                        <Wallet size={34} />
                        <p>
                          {walletMutations.length === 0
                            ? "Belum ada mutasi saldo."
                            : "Tidak ada mutasi yang cocok dengan pencarian."}
                        </p>
                      </div>
                    )}

                    {filteredMutations.map((item) => (
                      <div className="student-pay-mutation" key={item.kode}>
                        <span
                          className={`student-pay-mutation-icon ${
                            item.arah === "MASUK" ? "in" : "out"
                          }`}
                        >
                          {item.arah === "MASUK" ? (
                            <ArrowDownLeft size={16} />
                          ) : (
                            <ArrowUpRight size={16} />
                          )}
                        </span>
                        <div>
                          <strong>{item.keterangan || item.sumber}</strong>
                          <span>
                            {item.tanggal} • {item.sumber}
                          </span>
                        </div>
                        <strong
                          className={
                            item.arah === "MASUK" ? "student-pay-in" : "student-pay-out"
                          }
                        >
                          {item.arah === "MASUK" ? "+" : "-"} {rupiah(item.nominal)}
                        </strong>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}

          {tab === "Pesanan" && (
            <>
              <div className="student-order-header">
                <div className="student-section-head">
                  <div>
                    <span className="student-eyebrow">Aktivitas Belanja</span>
                    <h2>Pesanan Saya</h2>
                    <p>
                      Pantau status pembayaran, lihat detail, dan kelola semua
                      pesanan Anda di satu tempat.
                    </p>
                  </div>
                </div>
              </div>

              <div className="student-order-summary">
                <article className="student-order-stat">
                  <span className="student-order-stat-icon">
                    <ReceiptText size={18} />
                  </span>
                  <div>
                    <span>Total Pesanan</span>
                    <strong>{orderSummary.total}</strong>
                  </div>
                </article>
                <article className="student-order-stat warn">
                  <span className="student-order-stat-icon">
                    <Clock size={18} />
                  </span>
                  <div>
                    <span>Menunggu</span>
                    <strong>{orderSummary.menunggu}</strong>
                  </div>
                </article>
                <article className="student-order-stat ok">
                  <span className="student-order-stat-icon">
                    <CheckCircle2 size={18} />
                  </span>
                  <div>
                    <span>Dibatalkan</span>
                    <strong>{orderSummary.dibatalkan}</strong>
                  </div>
                </article>
                <article className="student-order-stat total">
                  <span className="student-order-stat-icon">
                    <Wallet size={18} />
                  </span>
                  <div>
                    <span>Total Belanja</span>
                    <strong>{rupiah(orderSummary.totalBelanja)}</strong>
                  </div>
                </article>
              </div>

              <div
                className="student-order-filters"
                role="group"
                aria-label="Filter pesanan"
              >
                {[
                  ["Semua", orderSummary.total],
                  ["Menunggu", orderSummary.menunggu],
                  ["Selesai", orderSummary.selesai],
                  ["Dibatalkan", orderSummary.dibatalkan]
                ].map(([label, jumlah]) => (
                  <button
                    key={label}
                    type="button"
                    className={orderFilter === label ? "active" : ""}
                    onClick={() => setOrderFilter(label)}
                  >
                    {label}
                    <span>{jumlah}</span>
                  </button>
                ))}
              </div>

              {orderFilter === "Semua" &&
                data?.orders?.some((item) =>
                  ["pending_payment", "waiting_verification", "confirmed"].includes(
                    item.status
                  )
                ) && (
                <div className="student-order-bulk">
                  <button
                    type="button"
                    className="student-secondary danger"
                    onClick={batalkanSemuaPesanan}
                  >
                    Batalkan Semua Pesanan
                  </button>
                </div>
              )}

              {orderFilter === "Dibatalkan" && filteredOrders.length > 0 && (
                <div className="student-order-bulk">
                  <button
                    type="button"
                    className="student-secondary danger"
                    onClick={hapusSemuaRiwayatDibatalkan}
                  >
                    <Trash2 size={15} /> Hapus Semua Riwayat
                  </button>
                </div>
              )}

              <div className="student-order-list">
                {(!data?.orders || data.orders.length === 0) && (
                  <div className="student-empty">
                    <ReceiptText size={42} />
                    <h3>Belum ada pesanan</h3>
                    <p>Pesanan yang Anda buat akan tampil di sini.</p>
                  </div>
                )}

                {data?.orders?.length > 0 &&
                  filteredOrders.length === 0 && (
                    <div className="student-empty small">
                      <ReceiptText size={34} />
                      <p>Tidak ada pesanan pada filter ini.</p>
                    </div>
                  )}

                {tampilOrders.map((item) => {
                  const info = item.grup ? grupInfo.get(item.grup) : null;
                  const gabung =
                    Boolean(info && info.count > 1) && orderFilter !== "Dibatalkan";
                  const grupDibatalkan = gabung && Boolean(info?.allCancelled);
                  const statusAktif = gabung
                    ? [...new Set(info.active.map((p) => p.status))]
                    : [];
                  const statusGrup = grupDibatalkan
                    ? "Dibatalkan"
                    : statusAktif.length === 1
                    ? statusLabelOrder[statusAktif[0]] || statusAktif[0]
                    : "Status Beragam";
                  const dibatalkan =
                    !gabung &&
                    (["rejected", "cancelled", "refunded"].includes(item.status) ||
                      orderFilter === "Dibatalkan");

                  if (dibatalkan) {
                    const tampilGambar =
                      orderFilter === "Dibatalkan" && Boolean(item.gambar);

                    return (
                      <article
                        className={`student-order-card is-history${
                          tampilGambar ? " with-photo" : ""
                        }`}
                        key={item.id}
                      >
                        <div className="student-history-row">
                          {tampilGambar ? (
                            <span className="student-history-thumb">
                              <img
                                src={item.gambar}
                                alt={item.produk || "Produk"}
                              />
                            </span>
                          ) : (
                            <span className="student-history-icon">
                              <ReceiptText size={17} />
                            </span>
                          )}
                          <div className="student-history-copy">
                            <strong>{item.produk || "Produk"}</strong>
                            <small>
                              {item.penjual || item.lapak || "Penjual"} ·{" "}
                              {item.grup ? "Checkout Bersama · " : ""}
                              {item.kode} · {item.tanggal}
                            </small>
                          </div>
                          <span className="student-history-price">
                            {rupiah(item.total)}
                          </span>
                          <span className={`module-status ${item.status}`}>
                            {statusLabelOrder[item.status] || item.status}
                          </span>
                          {orderFilter === "Semua" &&
                            item.status === "completed" && (
                              <div className="student-history-actions">
                                <button
                                  type="button"
                                  className="student-icon-btn danger"
                                  aria-label="Hapus riwayat pesanan"
                                  onClick={() => hapusRiwayatPesanan(item)}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                            )}
                        </div>
                      </article>
                    );
                  }

                  return (
                  <article
                    className={`student-order-card${gabung ? " is-group" : ""}${
                      grupDibatalkan ? " is-history" : ""
                    }`}
                    key={item.id}
                  >
                    <div className={`student-order-head${gabung ? " no-thumb" : ""}`}>
                      {!gabung && (
                        <div className="student-order-thumb">
                          {item.gambar ? (
                            <img src={item.gambar} alt={item.produk || "Produk"} />
                          ) : (
                            <Package size={22} />
                          )}
                        </div>
                      )}
                      <div className="student-order-main">
                        <div className="student-order-id-row">
                          <span className="student-chip">
                            {gabung ? "Checkout Bersama" : item.kode}
                          </span>
                          <span className="student-order-date">
                            {item.tanggal}
                          </span>
                        </div>
                        <h3>
                          {gabung
                            ? "Ringkasan Pesanan"
                            : item.produk || "Produk"}
                        </h3>
                        <p>
                          {gabung ? (
                            <>
                              <strong>{info.count} pesanan</strong>
                              <span>•</span>
                              {grupDibatalkan
                                ? `${info.items.length} pesanan dibatalkan`
                                : `${info.active.length} pesanan aktif`}
                              <span>•</span>
                              <strong>
                                {rupiah(grupDibatalkan ? info.totalAll : info.total)}
                              </strong>
                            </>
                          ) : (
                            <>
                              <strong>{item.jumlah} item</strong>
                              <span>•</span>
                              {rupiah(item.total)}
                            </>
                          )}
                        </p>
                      </div>
                      <span
                        className={`module-status ${
                          grupDibatalkan ? "rejected" : gabung ? "mixed" : item.status
                        }`}
                      >
                        {gabung
                          ? statusGrup
                          : statusLabelOrder[item.status] || item.status}
                      </span>
                    </div>

                    {gabung && info.items.length > 0 && (
                      <ul className="student-group-list">
                        {info.items
                          .map((pesanan) => {
                            const dibatalkan = ["rejected", "cancelled", "refunded"].includes(
                              pesanan.status
                            );
                            return (
                              <li
                                key={pesanan.id}
                                className={dibatalkan ? "is-cancelled" : ""}
                              >
                                <span className="student-group-item-main">
                                  <span className="student-group-item-thumb">
                                    {pesanan.gambar ? (
                                      <img src={pesanan.gambar} alt={pesanan.produk || "Produk"} />
                                    ) : (
                                      <Package size={16} />
                                    )}
                                  </span>
                                  <span className="student-group-item-copy">
                                    <strong>{pesanan.produk || "Produk"}</strong>
                                    <small>
                                      {pesanan.penjual || pesanan.lapak || "Penjual"}
                                      {pesanan.kode ? ` · ${pesanan.kode}` : ""}
                                    </small>
                                  </span>
                                </span>
                                <span className="student-group-item-side">
                                  <strong>{rupiah(pesanan.total)}</strong>
                                  <span className={`module-status ${pesanan.status}`}>
                                    {statusLabelOrder[pesanan.status] || pesanan.status}
                                  </span>
                                  {(!dibatalkan &&
                                    (pesanan.bisaDiselesaikan || pesanan.bisaDibatalkan)) ||
                                  dibatalkan ||
                                  pesanan.status === "completed" ? (
                                    <span className="student-group-item-actions">
                                      {!dibatalkan && pesanan.bisaDiselesaikan && (
                                        <button
                                          type="button"
                                          className="student-mini-btn approve"
                                          onClick={() => selesaikanPesanan(pesanan)}
                                        >
                                          Terima
                                        </button>
                                      )}
                                      {!dibatalkan && pesanan.bisaDibatalkan && (
                                        <button
                                          type="button"
                                          className="student-mini-btn reject"
                                          onClick={() => batalkanPesanan(pesanan)}
                                        >
                                          Batalkan
                                        </button>
                                      )}
                                      {orderFilter === "Semua" &&
                                        pesanan.status === "completed" && (
                                          <button
                                            type="button"
                                            className="student-icon-btn danger sm"
                                            aria-label="Hapus riwayat pesanan"
                                            onClick={() => hapusRiwayatPesanan(pesanan)}
                                          >
                                            <Trash2 size={14} />
                                          </button>
                                        )}
                                    </span>
                                  ) : null}
                                </span>
                              </li>
                            );
                          })}
                      </ul>
                    )}

                    <div className="student-order-foot">
                      <div className="student-order-foot-info">
                        <span className="student-order-method">
                          {item.metode === "qris" ? (
                            <ScanLine size={14} />
                          ) : item.metode === "koperasipay" ? (
                            <Wallet size={14} />
                          ) : (
                            <Upload size={14} />
                          )}
                          {item.metode === "qris"
                            ? "QRIS"
                            : item.metode === "koperasipay"
                            ? "KoperasiPay"
                            : "Transfer"}
                        </span>

                        {item.metode === "transfer" &&
                          (item.buktiTransferUrl ? (
                            <button
                              type="button"
                              className="student-order-proof"
                              onClick={(e) => {
                                e.stopPropagation();
                                setProofPreview(item.buktiTransferUrl);
                              }}
                            >
                              <ReceiptText size={14} /> Lihat bukti
                            </button>
                          ) : (
                            <span className="student-order-proof empty">
                              Belum ada bukti
                            </span>
                          ))}
                      </div>

                      <div className="student-order-actions">
                        {gabung &&
                          info.active.length > 0 &&
                          info.active.every((pesanan) => pesanan.status === "confirmed") && (
                            <button
                              type="button"
                              className="module-btn approve"
                              onClick={() => selesaikanGrup(info)}
                            >
                              Diterima Semua
                            </button>
                          )}

                        {gabung &&
                          info.active.length > 0 &&
                          info.active.every((pesanan) => pesanan.bisaDibatalkan) && (
                            <button
                              type="button"
                              className="module-btn reject"
                              onClick={() => batalkanGrup(info)}
                            >
                              Batal Semua
                            </button>
                          )}

                        {orderFilter === "Semua" &&
                          gabung &&
                          info.items.length > 0 &&
                          info.items.every((pesanan) =>
                            ["completed", "rejected", "cancelled", "refunded"].includes(
                              pesanan.status
                            )
                          ) && (
                            <button
                              type="button"
                              className="student-icon-btn danger"
                              title="Hapus ringkasan dari riwayat"
                              aria-label="Hapus ringkasan dari riwayat"
                              onClick={() => hapusRiwayatGrup(info)}
                            >
                              <Trash2 size={16} />
                            </button>
                          )}

                        {item.metode === "transfer" &&
                          ["pending_payment", "waiting_verification"].includes(
                            item.status
                          ) && (
                            <button
                              type="button"
                              className="module-btn primary"
                              onClick={() => {
                                setProofTarget(item);
                                setProofFile(null);
                              }}
                            >
                              <Upload size={15} /> Unggah Bukti
                            </button>
                          )}

                        {item.metode === "qris" &&
                          item.status === "pending_payment" &&
                          (!gabung || info.first === item.id) && (
                            <button
                              type="button"
                              className="module-btn primary"
                              onClick={() =>
                                gabung
                                  ? bukaQrisGrup(item.grup)
                                  : bukaQrisOrder(item)
                              }
                            >
                              <ScanLine size={15} />
                              {gabung ? "Bayar QRIS Gabungan" : "Bayar QRIS"}
                            </button>
                          )}

                        <button
                          type="button"
                          className="module-btn neutral"
                          onClick={() => bukaDetailPesanan(item)}
                        >
                          Detail
                        </button>

                        {!gabung && item.bisaDiselesaikan && (
                          <button
                            type="button"
                            className="module-btn approve"
                            onClick={() => selesaikanPesanan(item)}
                          >
                            Diterima
                          </button>
                        )}

                        {!gabung && item.bisaDibatalkan && (
                          <button
                            type="button"
                            className="module-btn reject"
                            onClick={() => batalkanPesanan(item)}
                          >
                            Batal
                          </button>
                        )}

                        {orderFilter === "Semua" && !gabung && item.status === "completed" && (
                          <button
                            type="button"
                            className="student-icon-btn danger"
                            title="Hapus dari riwayat"
                            aria-label="Hapus dari riwayat"
                            onClick={() => hapusRiwayatPesanan(item)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                  );
                })}
              </div>
            </>
          )}

          {tab === "Lapak Saya" && (
            <div className="seller-workspace">
              {lapak ? (
                <>
                  <section className="seller-head">
                    <span className="seller-head-icon">
                      <Store size={21} />
                    </span>
                    <div className="seller-head-copy">
                      <h2>Lapak Saya — {lapak.nama}</h2>
                      <p>
                        <span className="seller-head-meta-item">
                          Status Lapak: <b>{lapak.status || "Aktif"}</b>
                        </span>
                        <span className="seller-head-meta-item">
                          {sellerStats.total} Produk Terdaftar
                        </span>
                        {lapak.kategori ? (
                          <span className="seller-head-meta-item">
                            {lapak.kategori}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="seller-head-actions">
                      <button
                        type="button"
                        className="seller-head-link"
                        onClick={() => setTab("Katalog")}
                      >
                        Lihat Katalog <ArrowUpRight size={14} />
                      </button>
                    </div>
                  </section>

                  <div className="seller-stats">
                    <article className="seller-stat">
                      <span className="seller-stat-icon">
                        <Package size={19} />
                      </span>
                      <div>
                        <span>Total Produk</span>
                        <strong>{sellerStats.total}</strong>
                      </div>
                    </article>
                    <article className="seller-stat">
                      <span className="seller-stat-icon mint">
                        <CheckCircle2 size={19} />
                      </span>
                      <div>
                        <span>Produk Aktif</span>
                        <strong>{sellerStats.aktif}</strong>
                      </div>
                    </article>
                    <article className="seller-stat">
                      <span className="seller-stat-icon amber">
                        <AlertTriangle size={19} />
                      </span>
                      <div>
                        <span>Perlu Restock</span>
                        <strong>{sellerStats.perluPerhatian}</strong>
                      </div>
                    </article>
                    <article className="seller-stat">
                      <span className="seller-stat-icon blue">
                        <Wallet size={19} />
                      </span>
                      <div>
                        <span>Nilai Stok</span>
                        <strong>{rupiah(sellerStats.nilaiStok)}</strong>
                      </div>
                    </article>
                  </div>

                  <nav className="seller-tabs" aria-label="Menu kelola lapak">
                    {SELLER_TABS.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        className={sellerTab === id ? "active" : ""}
                        onClick={() => setSellerTab(id)}
                      >
                        <Icon size={16} />
                        <span>{label}</span>
                        {id === "Produk" && <em>{sellerStats.total}</em>}
                      </button>
                    ))}
                  </nav>

                  {sellerTab === "Ringkasan" && (
                    <div className="seller-overview-grid">
                      <section className="seller-panel">
                        <div className="seller-panel-head">
                          <div>
                            <h3>Produk Terbaru</h3>
                            <p>Produk yang paling baru Anda tambahkan.</p>
                          </div>
                          <button
                            type="button"
                            className="seller-link"
                            onClick={() => setSellerTab("Produk")}
                          >
                            Lihat semua <ArrowUpRight size={14} />
                          </button>
                        </div>

                        <div className="seller-mini-list">
                          {produkLapak.length === 0 && (
                            <div className="seller-inline-empty">
                              <Package size={28} />
                              <p>
                                Belum ada produk. Tambahkan produk pertama Anda.
                              </p>
                            </div>
                          )}

                          {produkLapak.slice(0, 4).map((item) => (
                            <button
                              type="button"
                              className="seller-mini-row"
                              key={item.id}
                              onClick={() => editProduct(item)}
                            >
                              <span className="seller-mini-thumb">
                                {item.gambarUrl ? (
                                  <img src={item.gambarUrl} alt={item.nama} />
                                ) : (
                                  <Package size={18} />
                                )}
                              </span>
                              <span className="seller-mini-copy">
                                <strong>{item.nama}</strong>
                                <span>
                                  {item.kategori} · Stok {item.stok}
                                </span>
                              </span>
                              <span className="seller-mini-price">
                                {rupiah(item.harga)}
                              </span>
                              <Pencil size={14} />
                            </button>
                          ))}
                        </div>
                      </section>

                      <div className="seller-overview-side">
                        <section className="seller-panel">
                          <div className="seller-panel-head">
                            <div>
                              <h3>Perlu Perhatian</h3>
                              <p>Stok habis atau tinggal sedikit.</p>
                            </div>
                            <AlertTriangle size={18} />
                          </div>

                          <div className="seller-attention-list">
                            {produkPerluPerhatian.length === 0 && (
                              <div className="seller-inline-empty success">
                                <CheckCircle2 size={22} />
                                <p>Semua stok dalam kondisi aman.</p>
                              </div>
                            )}

                            {produkPerluPerhatian.map((item) => (
                              <button
                                type="button"
                                key={item.id}
                                onClick={() => editProduct(item)}
                              >
                                <span
                                  className={`seller-stock-badge ${
                                    Number(item.stok) <= 0 ? "danger" : "warn"
                                  }`}
                                >
                                  {Number(item.stok) <= 0
                                    ? "Habis"
                                    : `${item.stok} tersisa`}
                                </span>
                                <strong>{item.nama}</strong>
                                <Pencil size={14} />
                              </button>
                            ))}
                          </div>
                        </section>

                        <section className="seller-panel seller-quick-panel">
                          <h3>Aksi Cepat</h3>
                          <div className="seller-quick-actions">
                            <button type="button" onClick={bukaTambahProduk}>
                              <Plus size={16} /> Tambah Produk
                            </button>
                            <button
                              type="button"
                              onClick={() => setSellerTab("Riwayat")}
                            >
                              <Wallet size={16} /> Lihat Keuangan
                            </button>
                            <button
                              type="button"
                              onClick={() => setTab("Katalog")}
                            >
                              <ShoppingBag size={16} /> Lihat Katalog
                            </button>
                          </div>
                        </section>
                      </div>
                    </div>
                  )}

                  {sellerTab === "Produk" && (
                    <section className="seller-panel">
                      <div className="seller-panel-head">
                        <div>
                          <h3>Semua Produk</h3>
                          <p>
                            {filteredSellerProducts.length} dari{" "}
                            {sellerStats.total} produk ditampilkan.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="seller-cta primary small"
                          onClick={bukaTambahProduk}
                        >
                          <Plus size={16} /> Produk Baru
                        </button>
                      </div>

                      <div className="seller-toolbar">
                        <div className="seller-search">
                          <Search size={16} />
                          <input
                            value={sellerSearch}
                            onChange={(e) => setSellerSearch(e.target.value)}
                            placeholder="Cari nama atau kategori produk..."
                            aria-label="Cari produk lapak"
                          />
                        </div>

                        <div className="seller-filter-chips">
                          {[
                            "Semua",
                            "Aktif",
                            "Nonaktif",
                            "Stok Menipis",
                            "Stok Habis"
                          ].map((status) => (
                            <button
                              key={status}
                              type="button"
                              className={
                                sellerStatus === status ? "active" : ""
                              }
                              onClick={() => setSellerStatus(status)}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="seller-product-list">
                        {filteredSellerProducts.length === 0 && (
                          <div className="seller-inline-empty">
                            <Package size={28} />
                            <p>Tidak ada produk yang cocok dengan filter.</p>
                          </div>
                        )}

                        {filteredSellerProducts.map((item) => (
                          <article className="seller-product-row" key={item.id}>
                            <span className="seller-product-thumb">
                              {item.gambarUrl ? (
                                <img src={item.gambarUrl} alt={item.nama} />
                              ) : (
                                <Package size={20} />
                              )}
                            </span>
                            <div className="seller-product-info">
                              <strong>{item.nama}</strong>
                              <span>
                                {item.kategori} · Stok {item.stok}
                              </span>
                            </div>
                            <strong className="seller-product-price">
                              {rupiah(item.harga)}
                            </strong>
                            <span
                              className={`seller-status-pill ${
                                item.status === "Aktif" ? "on" : "off"
                              }`}
                            >
                              {item.status}
                            </span>
                            <div className="seller-row-actions">
                              <button
                                type="button"
                                aria-label={`Edit ${item.nama}`}
                                onClick={() => editProduct(item)}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="danger"
                                aria-label={`Hapus ${item.nama}`}
                                onClick={() => deleteProduct(item)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}

                  {sellerTab === "Tambah Produk" && (
                    <div className="seller-editor-grid">
                      <section className="seller-panel">
                        <div className="seller-panel-head">
                          <div>
                            <h3>
                              {productForm.id
                                ? "Edit Produk"
                                : "Tambah Produk Baru"}
                            </h3>
                            <p>
                              {productForm.id
                                ? "Perbarui informasi produk yang sudah ada."
                                : "Lengkapi informasi produk yang ingin dijual."}
                            </p>
                          </div>
                          <Package size={20} />
                        </div>

                        <form className="seller-form" onSubmit={saveProduct}>
                          <label>Nama Produk / Jasa</label>
                          <input
                            value={productForm.nama}
                            onChange={(e) =>
                              setProductForm((prev) => ({
                                ...prev,
                                nama: e.target.value
                              }))
                            }
                            placeholder="Contoh: Risoles Ayam"
                            required
                          />

                          <div className="seller-form-row">
                            <div>
                              <label>Harga (Rp)</label>
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={13}
                                placeholder="Contoh: 15000"
                                value={formatRibuan(productForm.harga)}
                                onChange={(e) =>
                                  setProductForm((prev) => ({
                                    ...prev,
                                    harga: e.target.value.replace(/\D/g, "")
                                  }))
                                }
                                required
                              />
                            </div>
                            <div>
                              <label>Stok</label>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                inputMode="numeric"
                                value={productForm.stok}
                                onChange={(e) =>
                                  setProductForm((prev) => ({
                                    ...prev,
                                    stok: e.target.value
                                  }))
                                }
                                required
                              />
                            </div>
                          </div>

                          <label>Kategori</label>
                          <select
                            value={productForm.kategori}
                            onChange={(e) =>
                              setProductForm((prev) => ({
                                ...prev,
                                kategori: e.target.value
                              }))
                            }
                          >
                            {kategoriOptions.map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>

                          <label>Deskripsi</label>
                          <textarea
                            value={productForm.deskripsi}
                            onChange={(e) =>
                              setProductForm((prev) => ({
                                ...prev,
                                deskripsi: e.target.value
                              }))
                            }
                            rows={3}
                            placeholder="Ceritakan keunggulan produk Anda..."
                          />

                          <label>Gambar Produk (maks 5 MB)</label>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setProductFile(file);

                              if (file) {
                                setProductForm((prev) => ({
                                  ...prev,
                                  gambarUrl: URL.createObjectURL(file)
                                }));
                              }
                            }}
                          />

                          <label className="student-checkbox">
                            <input
                              type="checkbox"
                              checked={productForm.status !== "Nonaktif"}
                              onChange={(e) =>
                                setProductForm((prev) => ({
                                  ...prev,
                                  status: e.target.checked
                                    ? "Aktif"
                                    : "Nonaktif"
                                }))
                              }
                            />
                            <span>
                              Tampilkan produk ini di katalog marketplace selama
                              stok tersedia.
                            </span>
                          </label>

                          <div className="seller-form-actions">
                            <button
                              className="seller-cta primary"
                              type="submit"
                            >
                              {productForm.id ? (
                                <>
                                  <CheckCircle2 size={16} /> Simpan Produk
                                </>
                              ) : (
                                <>
                                  <Plus size={16} /> Tambah Produk
                                </>
                              )}
                            </button>

                            {productForm.id && (
                              <button
                                type="button"
                                className="seller-cta ghost"
                                onClick={batalEditProduk}
                              >
                                Batal Edit
                              </button>
                            )}
                          </div>
                        </form>
                      </section>

                      <aside className="seller-panel seller-preview">
                        <div className="seller-panel-head">
                          <div>
                            <h3>Pratinjau Produk</h3>
                            <p>Tampilan produk di katalog marketplace.</p>
                          </div>
                        </div>

                        <div className="seller-preview-card">
                          <div className="seller-preview-image">
                            {productForm.gambarUrl ? (
                              <img
                                src={productForm.gambarUrl}
                                alt={productForm.nama || "Produk"}
                              />
                            ) : (
                              <Package size={34} />
                            )}
                            <span>{productForm.kategori}</span>
                          </div>
                          <div className="seller-preview-body">
                            <strong>
                              {productForm.nama || "Nama produk Anda"}
                            </strong>
                            <p>
                              {productForm.deskripsi ||
                                "Deskripsi singkat produk akan tampil di sini."}
                            </p>
                            <div>
                              <strong>
                                {productForm.harga
                                  ? rupiah(Number(productForm.harga))
                                  : "Rp 0"}
                              </strong>
                              <span>Stok {productForm.stok || 0}</span>
                            </div>
                          </div>
                        </div>

                        <p className="seller-hint">
                          Gunakan foto yang terang dan jelas agar produk lebih
                          mudah ditemukan pembeli.
                        </p>
                      </aside>
                    </div>
                  )}

                  {sellerTab === "Pengaturan" && (
                    <div className="seller-settings-grid">
                      <section className="seller-panel">
                        <div className="seller-panel-head">
                          <div>
                            <h3>Profil Lapak</h3>
                            <p>
                              Informasi ini tampil di halaman produk dan
                              katalog.
                            </p>
                          </div>
                          <Settings size={20} />
                        </div>

                        <form className="seller-form" onSubmit={saveLapak}>
                          <label>Nama Lapak</label>
                          <input
                            value={lapakForm.nama}
                            onChange={(e) =>
                              setLapakForm((prev) => ({
                                ...prev,
                                nama: e.target.value
                              }))
                            }
                            placeholder="Contoh: Lapak Remansson"
                            required
                          />

                          <label>Kategori</label>
                          <select
                            value={lapakForm.kategori}
                            onChange={(e) =>
                              setLapakForm((prev) => ({
                                ...prev,
                                kategori: e.target.value
                              }))
                            }
                          >
                            {kategoriOptions.map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>

                          <label>WhatsApp</label>
                          <input
                            type="tel"
                            inputMode="tel"
                            pattern="\+?[0-9]{8,15}"
                            maxLength={16}
                            value={lapakForm.whatsapp}
                            onChange={(e) =>
                              setLapakForm((prev) => ({
                                ...prev,
                                whatsapp: e.target.value
                              }))
                            }
                            placeholder="08xxxxxxxxxx"
                            autoComplete="tel"
                          />

                          <label>Deskripsi</label>
                          <textarea
                            value={lapakForm.deskripsi}
                            onChange={(e) =>
                              setLapakForm((prev) => ({
                                ...prev,
                                deskripsi: e.target.value
                              }))
                            }
                            rows={4}
                            placeholder="Ceritakan produk atau jasa lapak Anda"
                          />

                          <div className="seller-form-actions">
                            <button
                              className="seller-cta primary"
                              type="submit"
                            >
                              <CheckCircle2 size={16} /> Simpan Perubahan
                            </button>
                          </div>
                        </form>
                      </section>

                      <aside className="seller-panel seller-info-panel">
                        <div className="seller-panel-head">
                          <div>
                            <h3>Info Toko</h3>
                            <p>Ringkasan lapak yang sedang aktif.</p>
                          </div>
                        </div>

                        <div className="seller-info-list">
                          <div>
                            <span>Status lapak</span>
                            <strong className="seller-live">
                              <i /> {lapak.status || "Aktif"}
                            </strong>
                          </div>
                          <div>
                            <span>Kategori utama</span>
                            <strong>{lapak.kategori}</strong>
                          </div>
                          <div>
                            <span>WhatsApp</span>
                            <strong>{lapak.whatsapp || "Belum diisi"}</strong>
                          </div>
                          <div>
                            <span>Jumlah produk</span>
                            <strong>{sellerStats.total} produk</strong>
                          </div>
                          <div>
                            <span>Nilai stok</span>
                            <strong>{rupiah(sellerStats.nilaiStok)}</strong>
                          </div>
                        </div>

                        <div className="seller-tip">
                          <Store size={18} />
                          <p>
                            Lapak yang lengkap dan responsif meningkatkan
                            kepercayaan pembeli kampus.
                          </p>
                        </div>
                      </aside>
                    </div>
                  )}

                  {sellerTab === "Riwayat" && (
                    <div className="seller-history">
                      <div className="seller-finance-grid">
                        <section className="seller-balance-card">
                          <span className="seller-balance-label">
                            Saldo KoperasiPay
                          </span>
                          <strong>
                            {saldoVisible
                              ? rupiah(data?.wallet?.saldo || 0)
                              : "••••••••"}
                          </strong>
                          <p>
                            Hasil penjualan yang sudah dikonfirmasi otomatis
                            masuk ke saldo ini.
                          </p>
                          <div className="seller-balance-actions">
                            <button
                              type="button"
                              onClick={() => setTab("KoperasiPay")}
                            >
                              <Wallet size={16} /> Buka KoperasiPay
                            </button>
                            <button
                              type="button"
                              onClick={() => setSaldoVisible((prev) => !prev)}
                            >
                              {saldoVisible ? (
                                <EyeOff size={15} />
                              ) : (
                                <Eye size={15} />
                              )}
                              {saldoVisible ? "Sembunyikan" : "Tampilkan"}
                            </button>
                          </div>
                        </section>

                        <section className="seller-panel">
                          <div className="seller-panel-head">
                            <div>
                              <h3>Ringkasan Pendapatan</h3>
                              <p>
                                Total pencairan hasil jualan ke KoperasiPay.
                              </p>
                            </div>
                            <TrendingUp size={20} />
                          </div>

                          <strong className="seller-income">
                            {rupiah(pendapatanPenjualan)}
                          </strong>

                          <div className="seller-mini-stats">
                            <div>
                              <span>Pencairan</span>
                              <strong>{salesMutations.length}x</strong>
                            </div>
                            <div>
                              <span>Rata-rata</span>
                              <strong>{rupiah(rataRataPenjualan)}</strong>
                            </div>
                            <div>
                              <span>Terakhir</span>
                              <strong>
                                {salesMutations[0]?.tanggal || "Belum ada"}
                              </strong>
                            </div>
                          </div>
                        </section>
                      </div>

                      <section className="seller-panel seller-history-panel">
                        <div className="seller-panel-head">
                          <div>
                            <h3>Riwayat Penjualan</h3>
                            <p>
                              {riwayatPenjualan.length} dari{" "}
                              {salesMutations.length} transaksi ditampilkan.
                            </p>
                          </div>
                          <ReceiptText size={20} />
                        </div>

                        <div className="seller-toolbar">
                          <div className="seller-search">
                            <Search size={16} />
                            <input
                              value={riwayatSearch}
                              onChange={(e) =>
                                setRiwayatSearch(e.target.value)
                              }
                              placeholder="Cari keterangan, kode, atau tanggal..."
                              aria-label="Cari riwayat penjualan"
                            />
                          </div>
                        </div>

                        {salesMutations.length === 0 ? (
                          <div className="seller-inline-empty">
                            <Wallet size={26} />
                            <p>
                              Belum ada riwayat penjualan. Pencairan akan muncul
                              otomatis setelah pesanan pembeli selesai.
                            </p>
                          </div>
                        ) : (
                          <div className="seller-history-table">
                            <div className="seller-history-row head">
                              <span>Tanggal</span>
                              <span>Keterangan</span>
                              <span>Kode</span>
                              <span>Nominal</span>
                              <span>Status</span>
                            </div>

                            {riwayatPenjualan.map((item) => (
                              <div
                                className="seller-history-row"
                                key={item.kode || `${item.tanggal}-${item.nominal}`}
                              >
                                <span className="seller-history-date">
                                  {item.tanggal}
                                </span>
                                <span className="seller-history-desc">
                                  <span className="seller-sale-icon">
                                    <ArrowDownLeft size={14} />
                                  </span>
                                  <strong>
                                    {item.keterangan || "Pencairan penjualan"}
                                  </strong>
                                </span>
                                <span className="seller-history-code">
                                  {item.kode || "—"}
                                </span>
                                <strong className="seller-history-amount">
                                  +{rupiah(item.nominal)}
                                </strong>
                                <span className="seller-status-pill on">
                                  Masuk
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {salesMutations.length > 0 &&
                          riwayatPenjualan.length === 0 && (
                            <div className="seller-inline-empty">
                              <Search size={24} />
                              <p>
                                Tidak ada transaksi yang cocok dengan pencarian.
                              </p>
                            </div>
                          )}
                      </section>

                      <section className="seller-panel seller-history-panel">
                        <div className="seller-panel-head">
                          <div>
                            <h3>Mutasi Saldo KoperasiPay</h3>
                            <p>
                              Semua dana masuk dan keluar dari dompet Anda.
                            </p>
                          </div>
                          <Wallet size={20} />
                        </div>

                        <div className="seller-toolbar">
                          <div className="seller-filter-chips">
                            {["Semua", "MASUK", "KELUAR"].map((arah) => (
                              <button
                                key={arah}
                                type="button"
                                className={
                                  mutasiFilter === arah ? "active" : ""
                                }
                                onClick={() => setMutasiFilter(arah)}
                              >
                                {arah === "Semua"
                                  ? "Semua"
                                  : arah === "MASUK"
                                  ? "Dana Masuk"
                                  : "Dana Keluar"}
                              </button>
                            ))}
                          </div>
                        </div>

                        {mutasiSaldo.length === 0 ? (
                          <div className="seller-inline-empty">
                            <Wallet size={26} />
                            <p>
                              {walletMutations.length === 0
                                ? "Belum ada mutasi saldo."
                                : "Tidak ada mutasi pada filter ini."}
                            </p>
                          </div>
                        ) : (
                          <div className="seller-history-table">
                            <div className="seller-history-row head">
                              <span>Tanggal</span>
                              <span>Keterangan</span>
                              <span>Kode</span>
                              <span>Nominal</span>
                              <span>Status</span>
                            </div>

                            {mutasiSaldo.map((item) => (
                              <div
                                className="seller-history-row"
                                key={item.kode}
                              >
                                <span className="seller-history-date">
                                  {item.tanggal}
                                </span>
                                <span className="seller-history-desc">
                                  <span
                                    className={`seller-sale-icon ${
                                      item.arah === "KELUAR" ? "out" : ""
                                    }`}
                                  >
                                    {item.arah === "KELUAR" ? (
                                      <ArrowUpRight size={14} />
                                    ) : (
                                      <ArrowDownLeft size={14} />
                                    )}
                                  </span>
                                  <strong>
                                    {item.keterangan || "Mutasi saldo"}
                                  </strong>
                                </span>
                                <span className="seller-history-code">
                                  {item.kode || "—"}
                                </span>
                                <strong
                                  className={`seller-history-amount ${
                                    item.arah === "KELUAR" ? "out" : ""
                                  }`}
                                >
                                  {item.arah === "KELUAR" ? "−" : "+"}
                                  {rupiah(item.nominal)}
                                </strong>
                                <span
                                  className={`seller-status-pill ${
                                    item.arah === "KELUAR" ? "off" : "on"
                                  }`}
                                >
                                  {item.arah === "KELUAR" ? "Keluar" : "Masuk"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    </div>
                  )}
                </>
              ) : (
                <div className="seller-onboarding">
                  <section className="seller-onboarding-intro">
                    <span className="seller-eyebrow">
                      <Store size={14} /> Workspace Penjual
                    </span>
                    <h2>Buka lapak pertamamu</h2>
                    <p>
                      Punya produk atau jasa? Buka lapak di marketplace kampus
                      dan jangkau pembeli dari seluruh fakultas.
                    </p>
                    <ul>
                      <li>
                        <CheckCircle2 size={17} /> Kelola produk, stok, dan harga
                        dengan mudah.
                      </li>
                      <li>
                        <CheckCircle2 size={17} /> Pembayaran masuk ke saldo
                        KoperasiPay.
                      </li>
                      <li>
                        <CheckCircle2 size={17} /> Ikut event tenant dan buka
                        stan kampus.
                      </li>
                    </ul>
                  </section>

                  <section className="seller-panel">
                    <div className="seller-panel-head">
                      <div>
                        <h3>Buka Lapak</h3>
                        <p>Lengkapi profil lapak Anda untuk memulai.</p>
                      </div>
                      <Store size={20} />
                    </div>

                    <form className="seller-form" onSubmit={saveLapak}>
                      <label>Nama Lapak</label>
                      <input
                        value={lapakForm.nama}
                        onChange={(e) =>
                          setLapakForm((prev) => ({
                            ...prev,
                            nama: e.target.value
                          }))
                        }
                        placeholder="Contoh: Lapak Remansson"
                        required
                      />

                      <label>Kategori</label>
                      <select
                        value={lapakForm.kategori}
                        onChange={(e) =>
                          setLapakForm((prev) => ({
                            ...prev,
                            kategori: e.target.value
                          }))
                        }
                      >
                        {kategoriOptions.map((item) => (
                          <option key={item}>{item}</option>
                        ))}
                      </select>

                      <label>WhatsApp</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        pattern="\+?[0-9]{8,15}"
                        maxLength={16}
                        value={lapakForm.whatsapp}
                        onChange={(e) =>
                          setLapakForm((prev) => ({
                            ...prev,
                            whatsapp: e.target.value
                          }))
                        }
                        placeholder="08xxxxxxxxxx"
                        autoComplete="tel"
                      />

                      <label>Deskripsi</label>
                      <textarea
                        value={lapakForm.deskripsi}
                        onChange={(e) =>
                          setLapakForm((prev) => ({
                            ...prev,
                            deskripsi: e.target.value
                          }))
                        }
                        rows={3}
                        placeholder="Ceritakan produk/jasa lapak Anda"
                      />

                      <div className="seller-form-actions">
                        <button className="seller-cta primary" type="submit">
                          <Store size={16} /> Buka Lapak
                        </button>
                      </div>
                    </form>
                  </section>
                </div>
              )}
            </div>
          )}

          {tab === "Event Tenant" && (
            <>
              <div className="student-hero event">
                <div>
                  <span className="student-eyebrow">Event Koperasi</span>
                  <h2>Buka stan dan jual produkmu di event kampus</h2>
                  <p>
                    Pilih event aktif, ajukan nama booth, kategori produk, dan
                    kebutuhan stan. Pendaftaran akan direview admin koperasi.
                  </p>
                </div>
                <CalendarDays size={58} strokeWidth={1.4} />
              </div>

              <div className="student-two-column">
                <section className="student-panel">
                  <div className="student-section-head">
                    <div>
                      <h2>Daftar Booth Event</h2>
                      <p>Ikuti event koperasi dan buka stan produk Anda.</p>
                    </div>
                    <CalendarDays size={26} />
                  </div>

                  <form className="student-form" onSubmit={submitTenant}>
                    <label>Pilih Event</label>
                    <div className="tenant-event-picker">
                      {events.filter((item) => item.status === "active")
                        .length === 0 && (
                        <div className="tenant-event-empty">
                          <CalendarDays size={22} />
                          <p>Belum ada event yang membuka pendaftaran tenant.</p>
                        </div>
                      )}

                      {events
                        .filter((item) => item.status === "active")
                        .map((item) => (
                          <button
                            type="button"
                            key={item.id}
                            className={
                              tenantForm.eventId === String(item.id)
                                ? "tenant-event-option active"
                                : "tenant-event-option"
                            }
                            onClick={() => {
                              setTenantForm((prev) => ({
                                ...prev,
                                eventId: String(item.id),
                                boothName:
                                  prev.boothName ||
                                  `Stan ${
                                    data?.profile?.nama?.split(" ")[0] ||
                                    "Mahasiswa"
                                  }`
                              }));
                              setError("");
                            }}
                          >
                            <span className="tenant-event-radio" />
                            <span className="tenant-event-copy">
                              <strong>{item.title}</strong>
                              <span className="tenant-event-meta">
                                <Clock size={13} /> {item.dateLabel}
                                {item.location ? ` • ${item.location}` : ""}
                              </span>
                              <span className="tenant-event-meta">
                                Kuota {item.quota} • {item.tenantCount} tenant
                                terdaftar
                              </span>
                            </span>
                          </button>
                        ))}
                    </div>

                    <label>Nama Booth / Stan</label>
                    <input
                      value={tenantForm.boothName}
                      onChange={(e) =>
                        setTenantForm((prev) => ({
                          ...prev,
                          boothName: e.target.value
                        }))
                      }
                      placeholder="Contoh: Stan Risoles Remansson"
                      maxLength={150}
                      required
                    />

                    <label>Kategori Produk</label>
                    <select
                      value={tenantForm.category}
                      onChange={(e) =>
                        setTenantForm((prev) => ({
                          ...prev,
                          category: e.target.value
                        }))
                      }
                    >
                      {KATEGORI.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>

                    <label>Ringkasan Produk</label>
                    <textarea
                      value={tenantForm.productSummary}
                      onChange={(e) =>
                        setTenantForm((prev) => ({
                          ...prev,
                          productSummary: e.target.value
                        }))
                      }
                      rows={2}
                      placeholder="Produk yang akan dijual, misalnya risoles, jas hujan, dan jasa desain."
                    />

                    <label>Catatan untuk Panitia</label>
                    <textarea
                      value={tenantForm.notes}
                      onChange={(e) =>
                        setTenantForm((prev) => ({
                          ...prev,
                          notes: e.target.value
                        }))
                      }
                      rows={2}
                      placeholder="Kebutuhan stan: listrik, meja tambahan, atau lokasi tertentu."
                    />

                    {error && (
                      <p className="calendar-error">{error}</p>
                    )}

                    <label className="student-checkbox">
                      <input
                        type="checkbox"
                        checked={tenantAgree}
                        onChange={(e) => {
                          setTenantAgree(e.target.checked);
                          setError("");
                        }}
                      />
                      <span>
                        Saya memahami pendaftaran akan direview admin koperasi
                        dan bersedia mengikuti ketentuan tenant event.
                      </span>
                    </label>

                    <button
                      className="student-primary"
                      type="submit"
                      disabled={
                        !tenantForm.eventId ||
                        !tenantForm.boothName.trim() ||
                        !tenantAgree
                      }
                    >
                      Daftar Sebagai Tenant
                    </button>
                  </form>
                </section>

                <section className="student-panel">
                  <div className="student-section-head">
                    <div>
                      <h2>Event Aktif</h2>
                      <p>Daftar event yang sedang membuka pendaftaran tenant.</p>
                    </div>
                  </div>

                  <div className="student-event-list">
                    {events.length === 0 && (
                      <div className="student-empty small">
                        <CalendarDays size={34} />
                        <p>Belum ada event.</p>
                      </div>
                    )}

                    {events.map((item) => (
                      <article key={item.id} className="student-event-item">
                        <div>
                          <strong>{item.title}</strong>
                          <p>
                            <MapPin size={13} /> {item.location}
                          </p>
                        </div>
                        <span className={`module-status ${item.status === "active" ? "approved" : "neutral"}`}>
                          {item.status === "active" ? "Aktif" : "Ditutup"}
                        </span>
                        <small>
                          <Clock size={13} /> {item.dateLabel} • kuota {item.quota}
                        </small>
                      </article>
                    ))}
                  </div>
                </section>
              </div>

              <section className="student-panel" style={{ marginTop: 20 }}>
                <div className="student-section-head">
                  <div>
                    <h2>Pendaftaran Tenant Saya</h2>
                    <p>Status pendaftaran booth Anda.</p>
                  </div>
                </div>

                <div className="student-order-list">
                  {(!data?.eventTenants || data.eventTenants.length === 0) && (
                    <div className="student-empty small">
                      <CalendarDays size={34} />
                      <p>Belum ada pendaftaran tenant.</p>
                    </div>
                  )}

                  {(data?.eventTenants || []).map((item) => (
                    <article className="student-order-card" key={item.id}>
                      <div className="student-order-head">
                        <div>
                          <span className="student-chip">{item.event}</span>
                          <h3>{item.boothName}</h3>
                          <p>{item.productSummary || "Tanpa ringkasan"}</p>
                        </div>
                        <span className={`module-status ${item.status}`}>
                          {item.statusLabel}
                        </span>
                      </div>
                      {item.status === "approved" && (
                        <p className="module-hint">
                          Sudah disetujui pengurus. Dana akan masuk ke KoperasiPay
                          setelah pengurus mencairkan pinjaman.
                        </p>
                      )}
                      {item.adminNote && (
                        <p className="module-hint">Catatan admin: {item.adminNote}</p>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            </>
          )}

          {tab === "Dana Darurat" && (
            <>
              <div className="student-hero dana">
                <div>
                  <span className="student-eyebrow">Dana Darurat Mikro</span>
                  <h2>Pinjaman cepat dengan biaya transparan</h2>
                  <p>
                    Nominal Rp50.000-Rp500.000. Dana dicairkan penuh tanpa
                    potongan di muka. Iuran wajib bulanan 1,5% dari pokok pinjaman aktif (minimal Rp1.000) ditagih terpisah.
                  </p>
                </div>
                <HandCoins size={58} strokeWidth={1.4} />
              </div>

              <div className="student-two-column">
                <section className="student-panel">
                  <div className="student-section-head">
                    <div>
                      <h2>Ajukan Dana Darurat</h2>
                      <p>Rincian dihitung dan divalidasi backend.</p>
                    </div>
                  </div>

                  <form className="student-form" onSubmit={submitLoan}>
                    <label>Nominal Pengajuan</label>
                    <div className="student-price-field student-loan-input">
                      <span>Rp</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={formatRibuan(loanForm.principal)}
                        onChange={(e) =>
                          setLoanForm((prev) => ({
                            ...prev,
                            principal: batasiNominalPinjaman(
                              angkaDariInput(e.target.value)
                            )
                          }))
                        }
                        placeholder="50.000"
                        aria-label="Nominal pengajuan dana darurat"
                        required
                      />
                      {loanForm.principal > 0 && (
                        <button
                          type="button"
                          className="student-price-clear"
                          onClick={() =>
                            setLoanForm((prev) => ({ ...prev, principal: 0 }))
                          }
                          aria-label="Hapus nominal"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <p className="module-hint">
                      Minimal Rp50.000, maksimal Rp500.000.
                    </p>

                    <div className="module-fee-box">
                      <h4>Rincian Biaya</h4>
                      <div className="module-fee-row">
                        <span>Pokok pengajuan</span>
                        <strong>{rupiah(loanQuote.principal)}</strong>
                      </div>
                      <div className="module-fee-row">
                        <span>Iuran bulanan (sebelum lunas)</span>
                        <strong>
                          {loanForm.principal > 0
                            ? `- ${rupiah(Math.max(1000, Math.round(Number(loanForm.principal) * 0.015)))} / bulan`
                            : "- Rp0 / bulan"}
                        </strong>
                      </div>
                      <div className="module-fee-row">
                        <span>Dana diterima</span>
                        <strong>{rupiah(loanQuote.disbursed)}</strong>
                      </div>
                      <div className="module-fee-row total">
                        <span>Total pengembalian</span>
                        <strong>{rupiah(loanQuote.repayment)}</strong>
                      </div>
                    </div>

                    <label>Alasan / Keperluan</label>
                    <textarea
                      value={loanForm.purpose}
                      onChange={(e) =>
                        setLoanForm((prev) => ({
                          ...prev,
                          purpose: e.target.value
                        }))
                      }
                      rows={2}
                      placeholder="Contoh: kebutuhan mendesak biaya praktikum"
                      required
                    />

                    <label>Pencairan Dana</label>
                    <p className="module-hint">
                      Dana dicairkan otomatis ke saldo <strong>KoperasiPay</strong> kamu
                      setelah disetujui pengurus.
                    </p>

                    <label>Jatuh Tempo</label>
                    <input
                      type="date"
                      value={loanForm.dueDate}
                      onChange={(e) =>
                        setLoanForm((prev) => ({
                          ...prev,
                          dueDate: e.target.value
                        }))
                      }
                      required
                    />

                    <label className="student-checkbox">
                      <input
                        type="checkbox"
                        checked={loanAgree}
                        onChange={(e) => {
                          setLoanAgree(e.target.checked);
                          setError("");
                        }}
                        required
                      />
                      <span>
                        Saya memahami dana dicairkan penuh{" "}
                        {rupiah(loanQuote.disbursed)} dan iuran bulanan ditagih
                        terpisah setiap bulan.
                      </span>
                    </label>

                    <button
                      className="student-primary"
                      type="submit"
                      disabled={loanSubmitting}
                    >
                      {loanSubmitting ? "Mengajukan..." : "Ajukan Dana Darurat"}
                    </button>
                  </form>
                </section>

                <section className="student-panel">
                  <div className="student-section-head">
                    <div>
                      <h2>Riwayat Pengajuan</h2>
                      <p>Status dan catatan admin.</p>
                    </div>
                  </div>

                  <div className="student-order-list">
                    {(!data?.loans || data.loans.length === 0) && (
                      <div className="student-empty small">
                        <HandCoins size={34} />
                        <p>Belum ada pengajuan dana darurat.</p>
                      </div>
                    )}

                    {(data?.loans || []).map((item) => (
                      <article
                        className="student-order-card"
                        key={item.id}
                        style={{ position: "relative" }}
                      >
                        <div className="student-order-head">
                          <div>
                            <span className="student-chip">{item.code}</span>
                            <h3>{rupiah(item.principal)}</h3>
                            <p>{item.purpose}</p>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            {item.status === "pending" && (
                              <button
                                type="button"
                                title="Batalkan pengajuan"
                                aria-label={`Batalkan pengajuan ${item.code}`}
                                onClick={() => batalkanPengajuanPinjaman(item)}
                                style={{
                                  border: "none",
                                  background: "#fee2e2",
                                  color: "#b91c1c",
                                  borderRadius: 999,
                                  width: 30,
                                  height: 30,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer"
                                }}
                              >
                                <X size={16} />
                              </button>
                            )}
                            <span className={`module-status ${item.status}`}>
                              {item.statusLabel}
                            </span>
                            {["repaid", "rejected"].includes(item.status) && (
                              <button
                                type="button"
                                title="Hapus riwayat pengajuan"
                                aria-label={`Hapus riwayat pengajuan ${item.code}`}
                                onClick={() => hapusRiwayatPinjaman(item)}
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  padding: 0,
                                  color: "#b91c1c",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer"
                                }}
                              >
                                <Trash2 size={18} />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="student-loan-detail">
                          <span>Diterima {rupiah(item.disbursed)}</span>
                          <span>Iuran bulanan ditagih per bulan</span>
                          <span>Jatuh tempo {item.dueDateLabel}</span>
                        </div>
                        {item.adminNote && (
                          <p className="module-hint">Catatan admin: {item.adminNote}</p>
                        )}

                      </article>
                    ))}
                  </div>

                  {(data?.loans || []).some((item) =>
                    item.status === "disbursed"
                  ) && (
                    <div style={{ marginTop: 18 }}>
                      <div className="student-section-head">
                        <div>
                          <h2>Tagihan Pinjaman</h2>
                          <p>Pembayaran melalui saldo KoperasiPay.</p>
                        </div>
                      </div>
                      <div className="student-order-list">
                        {(data?.loans || [])
                          .filter((item) =>
                            item.status === "disbursed"
                          )
                          .map((item) => (
                            <article className="student-order-card" key={`tagihan-${item.id}`}>
                              <div className="student-order-head">
                                <div>
                                  <span className="student-chip">
                                    Tagihan · {item.code}
                                  </span>
                                  <h3>{rupiah(item.remaining ?? item.repayment)}</h3>
                                  <p>
                                    Sisa tagihan pinjaman. Bisa dicicil atau
                                    dilunasi melalui saldo KoperasiPay.
                                  </p>
                                </div>
                                <span className="module-status approved">
                                  Belum Lunas
                                </span>
                              </div>
                              <div className="student-loan-detail">
                                <span>
                                  Total {rupiah(item.repayment)}
                                </span>
                                <span>
                                  Sudah dibayar {rupiah(item.paid || 0)}
                                </span>
                                <span>
                                  Sisa {rupiah(item.remaining ?? item.repayment)}
                                </span>
                                <span>
                                  Saldo KoperasiPay:{" "}
                                  {rupiah(data?.wallet?.saldo || 0)}
                                </span>
                                <span>Jatuh tempo {item.dueDateLabel}</span>
                                <span>
                                  Denda keterlambatan:{" "}
                                  {rupiah(item.dendaOutstanding || 0)}
                                </span>
                              </div>
                              <div className="module-actions-row" style={{ marginTop: 10 }}>
                                <button
                                  type="button"
                                  className="module-btn primary"
                                  onClick={() => bukaBayarPinjaman(item)}
                                >
                                  <HandCoins size={15} /> Bayar
                                </button>
                              </div>
                            </article>
                          ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {tab === "Profil" && (
            <>
              <div className="student-profile-hero">
                <div className="student-profile-top">
                  <div className="student-profile-identity">
                    <div className="student-profile-avatar">
                      {(data?.profile?.nama || "M").charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h2>{data?.profile?.nama}</h2>
                      <p>
                        {data?.profile?.nim} · {data?.profile?.prodi || "Mahasiswa"}
                      </p>
                      <span className="student-profile-verified">
                        <CheckCircle2 size={13} /> Terverifikasi Humas
                      </span>
                    </div>
                  </div>
                </div>

                <dl className="student-profile-stats">
                  <div>
                    <dt>KoperasiPay</dt>
                    <dd>{rupiah(data?.wallet?.saldo || 0)}</dd>
                  </div>
                  <div>
                    <dt>Pesanan</dt>
                    <dd>{data?.orders?.length || 0}</dd>
                  </div>
                  <div>
                    <dt>Lapak</dt>
                    <dd>{data?.lapak?.length || 0}</dd>
                  </div>
                </dl>
              </div>

              <ProfileCalendar
                studentId={data?.profile?.nim || "mahasiswa"}
                systemEvents={calendarSystemEvents}
              />

              <div className="student-two-column">
              <section className="student-panel">
                <div className="student-section-head">
                  <div>
                    <h2>Data Akun</h2>
                    <p>Perbarui nama dan nomor HP yang dipakai koperasi.</p>
                  </div>
                  <UserRound size={26} />
                </div>

                <p className="student-account-email">
                  <span>Email Kampus</span>
                  <strong>{data?.profile?.email}</strong>
                </p>

                <form className="student-form" onSubmit={saveProfile}>
                  <label>Nama Lengkap</label>
                  <input
                    value={profileForm.nama}
                    onChange={(e) =>
                      setProfileForm((prev) => ({
                        ...prev,
                        nama: e.target.value
                      }))
                    }
                    required
                  />
                  <label>Nomor HP</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    pattern="\+?[0-9]{8,15}"
                    maxLength={16}
                    value={profileForm.telepon}
                    onChange={(e) =>
                      setProfileForm((prev) => ({
                        ...prev,
                        telepon: e.target.value
                      }))
                    }
                    autoComplete="tel"
                  />
                  <label>Program Studi</label>
                  <select
                    value={profileForm.prodi}
                    onChange={(e) =>
                      setProfileForm((prev) => ({
                        ...prev,
                        prodi: e.target.value
                      }))
                    }
                  >
                    <option value="">Pilih program studi</option>
                    {profileForm.prodi &&
                      !UIB_PRODI_LIST.includes(profileForm.prodi) && (
                        <option value={profileForm.prodi}>
                          {profileForm.prodi}
                        </option>
                      )}
                    {UIB_PRODI_LIST.map((prodi) => (
                      <option key={prodi} value={prodi}>
                        {prodi}
                      </option>
                    ))}
                  </select>
                  <button className="student-primary" type="submit">
                    Simpan Profil
                  </button>
                </form>
              </section>

              <section className="student-panel">
                <div className="student-section-head">
                  <div>
                    <h2>Ubah Kata Sandi</h2>
                    <p>Gunakan minimal 8 karakter.</p>
                  </div>
                </div>

                <form className="student-form" onSubmit={savePassword} noValidate>
                  <label>Kata Sandi Saat Ini</label>
                  <input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        currentPassword: e.target.value
                      }))
                    }
                    autoComplete="current-password"
                    required
                    maxLength={72}
                  />
                  <label>Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        newPassword: e.target.value
                      }))
                    }
                    autoComplete="new-password"
                    required
                    maxLength={72}
                  />
                  <label>Konfirmasi Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        confirmPassword: e.target.value
                      }))
                    }
                    autoComplete="new-password"
                    required
                    maxLength={72}
                  />
                  {passwordNotice && (
                    <p
                      className={`student-password-notice ${passwordNotice.type}`}
                      role={passwordNotice.type === "error" ? "alert" : "status"}
                    >
                      {passwordNotice.text}
                    </p>
                  )}
                  <button className="student-primary" type="submit" disabled={passwordBusy}>
                    {passwordBusy ? "Menyimpan..." : "Ubah Kata Sandi"}
                  </button>
                </form>

                <div className="student-notif-list">
                  <h3>Notifikasi</h3>
                  {(!data?.notifications || data.notifications.length === 0) && (
                    <p className="module-hint">Belum ada notifikasi.</p>
                  )}
                  {(data?.notifications || []).map((item) => (
                    <div key={item.id} className={`student-notif ${item.type}`}>
                      <CheckCircle2 size={16} />
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
            </>
          )}
        </div>
      </main>

      {/* MODAL PESANAN */}
      {orderTarget && (
        <div className="anggota-modal-overlay" onClick={() => setOrderTarget(null)}>
          <section
            className="anggota-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="anggota-modal-header">
              <div>
                <span className="student-chip">Checkout</span>
                <h2>{orderTarget.nama}</h2>
                <p>
                  {rupiah(orderTarget.harga)} • stok {orderTarget.stok}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderTarget(null)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <form className="student-form" onSubmit={submitOrder}>
              <label>Jumlah</label>
              <input
                type="number"
                min="1"
                max={orderTarget.stok}
                step="1"
                inputMode="numeric"
                value={orderForm.jumlah}
                onChange={(e) =>
                  setOrderForm((prev) => ({
                    ...prev,
                    jumlah: Number(e.target.value)
                  }))
                }
                required
              />

              <label className="student-method-label">Metode Pembayaran</label>
              <select
                className="student-method-select"
                value={orderForm.metode}
                onChange={(e) =>
                  setOrderForm((prev) => ({
                    ...prev,
                    metode: e.target.value
                  }))
                }
              >
                <option value="qris">QRIS</option>
                <option value="koperasipay">
                  KoperasiPay (saldo {rupiah(data?.wallet?.saldo || 0)})
                </option>
              </select>

              <label>Catatan</label>
              <textarea
                value={orderForm.catatan}
                onChange={(e) =>
                  setOrderForm((prev) => ({
                    ...prev,
                    catatan: e.target.value
                  }))
                }
                rows={2}
              />

              <label>Metode Pengambilan</label>
              <select
                value={orderForm.pengambilan}
                onChange={(e) =>
                  setOrderForm((prev) => ({
                    ...prev,
                    pengambilan: e.target.value
                  }))
                }
              >
                <option value="Ambil di lapak">Ambil di lapak (Gedung A)</option>
                <option value="COD / ketemuan">COD / ketemuan</option>
              </select>

              {orderForm.pengambilan !== "Ambil di lapak" && (
                <>
                  <label>Lokasi Ketemuan</label>
                  <input
                    value={orderForm.lokasiAmbil}
                    onChange={(e) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        lokasiAmbil: e.target.value
                      }))
                    }
                    placeholder="Contoh: Gazebo Fakultas Teknik"
                    required
                  />

                  <label>Jam Ketemuan (08:00 - 16:00)</label>
                  <input
                    type="time"
                    min="08:00"
                    max="16:00"
                    value={orderForm.jamAmbil}
                    onChange={(e) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        jamAmbil: e.target.value
                      }))
                    }
                    required
                  />
                </>
              )}

              <div className="module-fee-box">
                <div className="module-fee-row">
                  <span>Subtotal</span>
                  <strong>
                    {rupiah(orderTarget.harga * Number(orderForm.jumlah || 0))}
                  </strong>
                </div>
              </div>

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setOrderTarget(null)}
                >
                  Batal
                </button>
                <button type="submit" className="anggota-primary">
                  <Truck size={16} /> Buat Pesanan
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL BUKTI */}
      {proofTarget && (
        <div className="anggota-modal-overlay" onClick={() => setProofTarget(null)}>
          <section
            className="anggota-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="anggota-modal-header">
              <div>
                <span className="student-chip">{proofTarget.kode}</span>
                <h2>Unggah Bukti Transfer</h2>
                <p>{proofTarget.produk}</p>
              </div>
              <button
                type="button"
                onClick={() => setProofTarget(null)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <form className="student-form" onSubmit={submitProof}>
              <label>Berkas Gambar</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              />

              {proofFile && (
                <p className="module-hint">
                  Berkas dipilih: {proofFile.name} ({Math.round(proofFile.size / 1024)} KB)
                </p>
              )}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setProofTarget(null)}
                >
                  Batal
                </button>
                <button type="submit" className="anggota-primary">
                  <Plus size={16} /> Simpan Bukti
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL CHECKOUT KERANJANG */}
      {cartCheckout && (
        <div className="anggota-modal-overlay" onClick={() => setCartCheckout(null)}>
          <section
            className="anggota-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="anggota-modal-header">
              <div>
                <span className="student-chip">Checkout</span>
                <h2>{cartCheckout.lapak}</h2>
                <p>{cartCheckout.jumlah} item • {cartCheckout.penjual}</p>
              </div>
              <button type="button" onClick={() => setCartCheckout(null)} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>

            <form className="student-form" onSubmit={submitCheckout}>
              <div className="student-cart-summary">
                {cartCheckout.semua
                  ? cartCheckout.groups.map((group) => (
                      <div key={group.lapakId || group.lapak}>
                        <span>
                          {group.lapak} · {group.jumlah} item
                        </span>
                        <strong>{rupiah(group.total)}</strong>
                      </div>
                    ))
                  : cartCheckout.items.map((item) => (
                      <div key={item.id}>
                        <span>
                          {item.jumlah}× {item.nama}
                        </span>
                        <strong>{rupiah(item.subtotal)}</strong>
                      </div>
                    ))}
              </div>

              <div className="module-fee-box">
                <div className="module-fee-row total">
                  <span>Total pembayaran</span>
                  <strong>{rupiah(cartCheckout.total)}</strong>
                </div>
              </div>

              <label className="student-method-label">Metode Pembayaran</label>
              <select
                className="student-method-select"
                value={cartMethod}
                onChange={(e) => {
                  setCartMethod(e.target.value);
                  setCartError("");
                }}
              >
                <option value="qris">QRIS</option>
                <option value="koperasipay">
                  KoperasiPay (saldo {rupiah(data?.wallet?.saldo || 0)})
                </option>
              </select>

              {cartMethod === "koperasipay" && (
                <p className="student-payment-hint">
                  Saldo: {rupiah(data?.wallet?.saldo || 0)} · Total:{" "}
                  {rupiah(cartCheckout.total)}
                </p>
              )}

              {cartError && (
                <p className="student-checkout-error" role="alert">
                  {cartError}
                </p>
              )}

              <label>Catatan untuk Penjual</label>
              <textarea
                value={cartNote}
                onChange={(e) => setCartNote(e.target.value)}
                rows={2}
                placeholder="Contoh: tanpa pedas, ambil di gazebo kampus."
              />

              <label>Metode Pengambilan</label>
              <select
                value={cartPickup}
                onChange={(e) => setCartPickup(e.target.value)}
              >
                <option value="Ambil di lapak">Ambil di lapak</option>
                <option value="COD / ketemuan">COD / ketemuan</option>
              </select>

              {cartPickup !== "Ambil di lapak" && (
                <>
                  <label>Lokasi Ketemuan</label>
                  <input
                    value={cartLokasi}
                    onChange={(e) => setCartLokasi(e.target.value)}
                    placeholder="Contoh: Gazebo Fakultas Teknik"
                    required
                  />

                  <label>Jam Ketemuan</label>
                  <input
                    type="time"
                    value={cartJam}
                    onChange={(e) => setCartJam(e.target.value)}
                    required
                  />
                </>
              )}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setCartCheckout(null)}
                >
                  Batal
                </button>
                <button type="submit" className="anggota-primary">
                  Buat Pesanan
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL DETAIL PESANAN */}
      {orderDetail && (
        <div className="anggota-modal-overlay" onClick={() => setOrderDetail(null)}>
          <section
            className="anggota-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="anggota-modal-header">
              <div>
                <span className="student-chip">{orderDetail.kode}</span>
                <h2>Detail Pesanan</h2>
                <p>{orderDetail.tanggal}</p>
              </div>
              <button type="button" onClick={() => setOrderDetail(null)} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>

            <div className="module-info-grid">
              <div className="module-info-item">
                <span>Status</span>
                <strong>{orderDetail.statusLabel}</strong>
              </div>
              <div className="module-info-item">
                <span>Metode</span>
                <strong>{String(orderDetail.metode).toUpperCase()}</strong>
              </div>
              <div className="module-info-item">
                <span>Penjual</span>
                <strong>{orderDetail.penjual}</strong>
              </div>
              <div className="module-info-item">
                <span>Lapak</span>
                <strong>{orderDetail.lapak || "-"}</strong>
              </div>
              {orderDetail.dibayarPada && (
                <div className="module-info-item">
                  <span>Dibayar</span>
                  <strong>{orderDetail.dibayarPada}</strong>
                </div>
              )}
              {orderDetail.referensi && (
                <div className="module-info-item full">
                  <span>Referensi Pembayaran</span>
                  <strong>{orderDetail.referensi}</strong>
                </div>
              )}
            </div>

            <div className="student-pickup-card">
              <div className="student-pickup-head">
                <MapPin size={17} />
                <span>Pengambilan</span>
                <strong>{orderDetail.pengambilan || "Ambil di lapak"}</strong>
              </div>
              <div className="student-pickup-row">
                <span>Lokasi</span>
                <strong>{orderDetail.lokasiAmbil || "Gedung A"}</strong>
              </div>
              <div className="student-pickup-row">
                  <span>Jam</span>
                  <strong>{orderDetail.jamAmbil || "08:00 - 16:00"}</strong>
                </div>
            </div>

            <div className="student-cart-summary">
              {orderDetail.items.map((item) => (
                <div key={item.id} className="student-order-detail-item">
                  <div className="student-scan-thumb">
                    {item.gambarUrl ? (
                      <img src={item.gambarUrl} alt={item.nama} />
                    ) : (
                      <Package size={18} />
                    )}
                  </div>
                  <span>{item.jumlah}× {item.nama}</span>
                  <strong>{rupiah(item.subtotal)}</strong>
                </div>
              ))}
              <div className="student-cart-summary-total">
                <span>Total</span>
                <strong>{rupiah(orderDetail.total)}</strong>
              </div>
            </div>

            {orderDetail.catatan && (
              <p className="module-hint">Catatan: {orderDetail.catatan}</p>
            )}

            <div className="anggota-modal-footer">
              <button
                type="button"
                className="anggota-cancel"
                onClick={() => setOrderDetail(null)}
              >
                Tutup
              </button>

              {orderDetail.grup ? (
                <>
                  {orderDetail.grupInfo.items.every(
                    (pesanan) => pesanan.status === "confirmed"
                  ) && (
                    <button
                      type="button"
                      className="module-btn approve"
                      onClick={() => {
                        const info = orderDetail.grupInfo;
                        setOrderDetail(null);
                        selesaikanGrup(info);
                      }}
                    >
                      Diterima Semua
                    </button>
                  )}

                  {orderDetail.grupInfo.items.some((pesanan) =>
                    ["pending_payment", "confirmed"].includes(pesanan.status)
                  ) && (
                    <button
                      type="button"
                      className="module-btn reject"
                      onClick={() => {
                        const info = orderDetail.grupInfo;
                        setOrderDetail(null);
                        batalkanGrup(info);
                      }}
                    >
                      Batal Semua
                    </button>
                  )}

                  {orderDetail.grupInfo.items.every(
                    (pesanan) => pesanan.status === "pending_payment"
                  ) && (
                    <button
                      type="button"
                      className="module-btn primary"
                      onClick={() => {
                        const grup = orderDetail.grup;
                        setOrderDetail(null);
                        bukaQrisGrup(grup);
                      }}
                    >
                      <ScanLine size={15} /> Bayar QRIS
                    </button>
                  )}
                </>
              ) : (
                <>
                  {orderDetail.bisaDiselesaikan && (
                    <button
                      type="button"
                      className="module-btn approve"
                      onClick={() => selesaikanPesanan(orderDetail)}
                    >
                      Diterima
                    </button>
                  )}

                  {orderDetail.bisaDibatalkan && (
                    <button
                      type="button"
                      className="module-btn reject"
                      onClick={() => batalkanPesanan(orderDetail)}
                    >
                      Batalkan Pesanan
                    </button>
                  )}

                  {orderDetail.metode === "qris" &&
                    orderDetail.status === "pending_payment" && (
                      <button
                        type="button"
                        className="module-btn primary"
                        onClick={() => {
                          bukaQrisOrder(orderDetail);
                          setOrderDetail(null);
                        }}
                      >
                        <ScanLine size={15} /> Bayar QRIS
                      </button>
                    )}
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {proofPreview && (
        <div
          className="proof-lightbox"
          onClick={() => setProofPreview(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Bukti transfer"
        >
          <button
            type="button"
            className="proof-lightbox-close"
            aria-label="Tutup bukti"
            onClick={() => setProofPreview(null)}
          >
            <X size={22} />
          </button>
          <img
            src={proofPreview}
            alt="Bukti transfer"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {qrisOrder && (
        <div className="anggota-modal-overlay" onClick={() => setQrisOrder(null)}>
          <section
            className="anggota-modal student-qris-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="anggota-modal-header">
              <div>
                <span className="student-chip">QRIS KoperasiKita</span>
                <h2>Pembayaran QRIS</h2>
                <p>{qrisOrder.kode} • {rupiah(qrisOrder.total)}</p>
              </div>
              <button type="button" onClick={() => setQrisOrder(null)} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>

            <div className="student-qris-box">
              <img src={qrisOrder.qrDataUrl} alt={`QRIS ${qrisOrder.kode}`} />
              <strong>{rupiah(qrisOrder.total)}</strong>
              <span>Scan QR ini di KoperasiPay atau unduh lalu pilih foto QR.</span>
            </div>

            {Array.isArray(qrisOrder.items) && qrisOrder.items.length > 0 && (
              <div className="student-qris-items">
                <div className="student-qris-items-head">
                  <span>Rincian tagihan QRIS</span>
                  <span>{qrisOrder.items.length} penjual</span>
                </div>
                {qrisOrder.items.map((pesanan) => (
                  <div className="student-qris-item" key={pesanan.id}>
                    <div className="student-qris-item-copy">
                      <strong>{pesanan.produk || "Produk"}</strong>
                      <small>
                        {pesanan.penjual || "Penjual"} · {pesanan.kode}
                      </small>
                    </div>
                    <div className="student-qris-item-side">
                      <strong>{rupiah(pesanan.total)}</strong>
                      <button
                        type="button"
                        className="student-qris-remove"
                        onClick={() => hapusItemQris(pesanan, { grup: qrisOrder.grup })}
                      >
                        <Trash2 size={14} /> Hapus
                      </button>
                    </div>
                  </div>
                ))}
                <p className="student-qris-note">
                  Hapus salah satu produk bila penjual tidak bisa memenuhi pesanan.
                  Total QRIS dan sisa pesanan otomatis diperbarui.
                </p>
              </div>
            )}

            <p className="module-hint">
              QR dapat dibuka kembali kapan saja dari halaman <strong>Pesanan</strong> →
              tombol <strong>Bayar QRIS</strong>.
            </p>

            {cartError && (
              <p className="student-checkout-error" role="alert">{cartError}</p>
            )}

            <div className="student-qris-actions">
              <a
                className="student-secondary"
                href={qrisOrder.qrDataUrl}
                download={`QRIS-${qrisOrder.kode}.png`}
              >
                Unduh QR
              </a>
              <button
                type="button"
                className="student-primary"
                onClick={bayarQris}
                disabled={qrisBusy}
              >
                {qrisBusy ? "Memproses..." : "Bayar via KoperasiPay"}
              </button>
            </div>

            <p className="module-hint">
              Konfirmasi pembayaran QRIS akan menampilkan nota digital. Untuk
              pembayaran dengan uang nyata, gunakan gateway QRIS resmi.
            </p>
          </section>
        </div>
      )}

      {receipt && (
        <div className="anggota-modal-overlay" onClick={() => setReceipt(null)}>
          <section
            className="anggota-modal student-receipt"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="student-receipt-icon">
              <CheckCircle2 size={36} />
            </div>
            <h2>Pembayaran Berhasil</h2>
            <p className="student-receipt-sub">Nota pembayaran KoperasiKita</p>

            <div className="student-receipt-rows">
              <div><span>Kode</span><strong>{receipt.kode}</strong></div>
              <div><span>Metode</span><strong>{receipt.metode}</strong></div>
              <div><span>Total</span><strong>{rupiah(receipt.total)}</strong></div>
              {receipt.referensi && (
                <div><span>Referensi</span><strong>{receipt.referensi}</strong></div>
              )}
              {receipt.saldo !== undefined && receipt.saldo !== null && (
                <div><span>Saldo tersisa</span><strong>{rupiah(receipt.saldo)}</strong></div>
              )}
            </div>

            <div className="anggota-modal-footer">
              <button
                type="button"
                className="anggota-primary"
                onClick={() => {
                  setReceipt(null);
                  setTab("Pesanan");
                }}
              >
                Lihat Pesanan
              </button>
            </div>
          </section>
        </div>
      )}

      {loanPay && (
        <div className="anggota-modal-overlay" onClick={() => setLoanPay(null)}>
          <section
            className="anggota-modal student-confirm-pay"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="anggota-modal-header">
              <div>
                <span className="student-chip">Tagihan Pinjaman</span>
                <h2>Bayar Pinjaman</h2>
                <p>Pembayaran diproses melalui saldo KoperasiPay Anda.</p>
              </div>
              <button
                type="button"
                onClick={() => setLoanPay(null)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <form className="student-form" onSubmit={bayarPinjaman}>
              <div className="student-lookup-box">
                <strong>Pinjaman {loanPay.code}</strong>
                <span>Total tagihan: {rupiah(loanPay.repayment)}</span>
                <span>Sudah dibayar: {rupiah(loanPay.paid || 0)}</span>
                <span>
                  Sisa tagihan: {rupiah(loanPay.remaining ?? loanPay.repayment)}
                </span>
                <span>
                  Saldo KoperasiPay: {rupiah(data?.wallet?.saldo || 0)}
                </span>
                <span>
                  Denda keterlambatan:{" "}
                  {rupiah(loanPay.dendaOutstanding || 0)}
                </span>
              </div>

              <label>Nominal Cicilan</label>
              <div className="student-price-field">
                <span>Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatRibuan(loanPayNominal)}
                  onChange={(e) => {
                    setLoanPayNominal(formatRibuan(e.target.value));
                    setLoanPayError("");
                  }}
                  placeholder="0"
                  required
                />
              </div>

              <p className="module-hint">
                Pembayaran melalui saldo KoperasiPay. Boleh dicicil: masukkan
                nominal sebagian atau seluruh sisa tagihan. Nominal tidak boleh
                melebihi saldo KoperasiPay maupun sisa tagihan.
              </p>

              {loanPayError && (
                <p className="student-error" role="alert">
                  {loanPayError}
                </p>
              )}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="student-secondary"
                  onClick={() => setLoanPay(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="student-primary"
                  disabled={loanPayBusy}
                >
                  {loanPayBusy ? "Memproses..." : "Bayar Cicilan via KoperasiPay"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {topupOpen && (
        <div className="anggota-modal-overlay" onClick={() => setTopupOpen(false)}>
          <section
            className="anggota-modal student-confirm-pay"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="anggota-modal-header">
              <div>
                <span className="student-chip">KoperasiPay</span>
                <h2>Top Up Saldo</h2>
                <p>Top up langsung menambah saldo KoperasiPay kamu.</p>
              </div>
              <button type="button" onClick={() => setTopupOpen(false)} aria-label="Tutup">
                <X size={20} />
              </button>
            </div>

            {topupStep === 1 ? (
              <form className="student-form" onSubmit={requestTopup}>
                <label>Nominal Top Up</label>
                <div className="student-price-field">
                  <span>Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatRibuan(topupNominal)}
                    onChange={(e) => setTopupNominal(formatRibuan(e.target.value))}
                    placeholder="50.000"
                    required
                  />
                </div>

                <div className="student-topup-quick">
                  {[20000, 50000, 100000, 200000].map((nominal) => (
                    <button
                      key={nominal}
                      type="button"
                      onClick={() => setTopupNominal(formatRibuan(nominal))}
                    >
                      {rupiah(nominal)}
                    </button>
                  ))}
                </div>

                <p className="module-hint">
                  Minimal Rp10.000, maksimal Rp2.000.000. Saldo KoperasiPay
                  langsung bertambah setelah pengajuan.
                </p>

                {topupError && (
                  <p className="student-checkout-error" role="alert">
                    {topupError}
                  </p>
                )}

                <div className="anggota-modal-footer">
                  <button type="button" className="anggota-cancel" onClick={() => setTopupOpen(false)}>
                    Batal
                  </button>
                  <button type="submit" className="anggota-primary" disabled={topupBusy}>
                    {topupBusy ? "Memproses..." : "Top Up Sekarang"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="student-form">
                <div className="student-receipt-rows">
                  <div><span>Kode</span><strong>{topupCode}</strong></div>
                  <div><span>Nominal</span><strong>{rupiah(angkaDariInput(topupNominal))}</strong></div>
                  <div><span>Status</span><strong>Berhasil</strong></div>
                </div>

                <p className="student-info">{topupInfo}</p>

                <p className="module-hint">
                  Saldo sudah otomatis ditambahkan ke KoperasiPay kamu.
                </p>

                <div className="anggota-modal-footer">
                  <button
                    type="button"
                    className="anggota-primary"
                    onClick={() => setTopupOpen(false)}
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {paymentConfirm && (
        <div className="anggota-modal-overlay" onClick={() => setPaymentConfirm(null)}>
          <section
            className="anggota-modal student-confirm-pay"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="student-receipt-icon">
              <Wallet size={32} />
            </div>
            <h2>Konfirmasi Pembayaran</h2>
            <p className="student-receipt-sub">
              Pastikan metode dan nominal sudah benar.
            </p>

            <div className="student-receipt-rows">
              <div>
                <span>Metode</span>
                <strong>{String(paymentConfirm.metode).toUpperCase()}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{rupiah(paymentConfirm.total)}</strong>
              </div>
              {paymentConfirm.metode === "koperasipay" && (
                <>
                  <div>
                    <span>Saldo saat ini</span>
                    <strong>{rupiah(paymentConfirm.saldo)}</strong>
                  </div>
                  <div>
                    <span>Saldo setelah bayar</span>
                    <strong>
                      {rupiah(paymentConfirm.saldo - paymentConfirm.total)}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <p className="module-hint">
              {paymentConfirm.metode === "koperasipay"
                ? "Saldo KoperasiPay akan langsung dipotong setelah Anda menekan Bayar Sekarang."
                : "QRIS akan ditampilkan setelah konfirmasi. Pembayaran dilakukan dengan memindai QR."}
            </p>

            <div className="anggota-modal-footer">
              <button
                type="button"
                className="anggota-cancel"
                onClick={() => setPaymentConfirm(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="anggota-primary"
                onClick={lanjutkanPembayaran}
              >
                Bayar Sekarang
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
