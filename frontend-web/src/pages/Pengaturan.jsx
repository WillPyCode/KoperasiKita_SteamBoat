import { useState } from "react";
import {
  UserRound,
  Users,
  Settings,
  ShieldCheck,
  Pencil,
  Plus,
  Mail,
  LockKeyhole,
  Save,
  X,
  Inbox,
  Building2,
  CheckCircle,
  Info,
  Trash2
} from "lucide-react";

import { useKoperasi } from "../context/KoperasiContext";
import { changePassword } from "../utils/auth";

import "./Pengaturan.css";

/* DATA AWAL ADMIN TAMBAHAN */

const initialAdmin = {
  nama: "",
  email: "",
  role: "Bendahara",
  status: "Aktif",
  password: ""
};

/* MENU PENGATURAN */

const menus = [
  { name: "Profil Admin", icon: UserRound },
  { name: "Manajemen Admin", icon: Users },
  { name: "Pengaturan Sistem", icon: Settings },
  { name: "Keamanan & Akses", icon: ShieldCheck }
];

/* HALAMAN PENGATURAN */

export default function Pengaturan() {

  const [tab, setTab] = useState("Profil Admin");

  /* DATA TERHUBUNG DENGAN CONTEXT */

  const {
    profile,
    setProfile,
    admins,
    setAdmins,
    system,
    setSystem,
    tambahLog
  } = useKoperasi();

  /* DRAFT PENGATURAN SISTEM */

  const [systemDraft, setSystemDraft] =
    useState(() => ({ ...system }));

  /* STATE MODAL */

  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({});
  const [message, setMessage] = useState("");

  /* STATE UBAH KATA SANDI */

  const [passwordForm, setPasswordForm] = useState({
    current: "",
    next: "",
    confirm: ""
  });

  const [passwordError, setPasswordError] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] =
    useState(false);

  /* NAVIGASI TAB */

  const changeTab = (value) => {

    setTab(value);
    setMessage("");

    if (value === "Pengaturan Sistem") {
      setSystemDraft({ ...system });
    }

  };

  /* MODAL PROFIL */

  const openProfile = () => {
    setForm({ ...profile });
    setSelected(null);
    setModal("profil");
  };

  /* MODAL ADMIN */

  const openTambahAdmin = () => {
    setForm({ ...initialAdmin });
    setSelected(null);
    setModal("admin");
  };

  const openEditAdmin = (item) => {

    if (
      item.email?.toLowerCase() ===
      profile.email?.toLowerCase()
    ) {
      openProfile();
      return;
    }

    setForm({ ...item, password: "" });
    setSelected(item);
    setModal("admin");
  };

  /* TUTUP MODAL */

  const closeModal = () => {
    setModal(null);
    setSelected(null);
    setForm({});
  };

  /* HAPUS ADMIN (TIDAK UNTUK AKUN SENDIRI / KETUA) */

  const removeAdmin = (item) => {
    if (item.id === profile.id) {
      alert("Anda tidak dapat menghapus akun yang sedang digunakan.");
      return;
    }

    if (item.role === "Ketua Koperasi") {
      alert("Akun ketua koperasi tidak dapat dihapus.");
      return;
    }

    if (!window.confirm(`Hapus admin ${item.nama}?`)) return;

    setAdmins((prev) => prev.filter((row) => row.id !== item.id));
    setMessage(`Admin ${item.nama} dihapus.`);
    tambahLog({
      modul: "Pengaturan",
      aktivitas: "Hapus Admin",
      keterangan: `Menghapus admin ${item.nama} (${item.email}).`,
      status: "Berhasil"
    });
  };

  /* PERUBAHAN INPUT */

  const handleChange = (e) => {

    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value
    }));

  };

  /* SIMPAN PROFIL DAN AUDIT LOG */

  const saveProfile = (e) => {
    e.preventDefault();

    if (!form.nama.trim() || !form.email.trim()) {
      alert("Nama dan email wajib diisi.");
      return;
    }

    /* CEK DUPLIKASI EMAIL */

    const duplicate = admins.some(
      (item) =>
        item.id !== profile.id &&
        item.email.toLowerCase() ===
          form.email.trim().toLowerCase()
    );

    if (duplicate) {
      alert("Email sudah digunakan.");
      return;
    }

    const data = {
      ...profile,
      nama: form.nama.trim(),
      email: form.email.trim(),
      telepon: (form.telepon || "").trim()
    };

    /* DETEKSI PERUBAHAN PROFIL */

    const perubahan = [];

    if (profile.nama !== data.nama) {
      perubahan.push("Nama lengkap");
    }

    if (profile.email !== data.email) {
      perubahan.push("Email");
    }

    if (profile.telepon !== data.telepon) {
      perubahan.push("Nomor HP");
    }

    if (perubahan.length === 0) {
      setMessage("Tidak ada perubahan profil.");
      closeModal();
      return;
    }

    /* UPDATE PROFIL KE CONTEXT */

    setProfile(data);

    /*
      Admin utama otomatis mengikuti profile
      melalui KoperasiContext.
    */

    /* AUDIT LOG EDIT PROFIL */

    tambahLog({
      modul: "Pengaturan",

      aktivitas: "Edit Profil Admin",

      keterangan:
        `Memperbarui profil admin. ` +
        `Informasi yang diperbarui: ` +
        `${perubahan.join(", ")}. ` +
        (
          profile.nama !== data.nama
            ? `Nama sebelumnya: ${profile.nama}. ` +
              `Nama terbaru: ${data.nama}. `
            : ""
        ) +
        `Admin ID: ${profile.id || "-"}.`,

      status: "Berhasil"
    });

    setMessage("Profil berhasil diperbarui.");

    closeModal();
  };

  /* SIMPAN ADMIN DAN AUDIT LOG */

  const saveAdmin = (e) => {
    e.preventDefault();

    if (!form.nama.trim() || !form.email.trim()) {
      alert("Lengkapi nama dan email admin.");
      return;
    }

    /* CEK DUPLIKASI EMAIL */

    const duplicate = admins.some(
      (item) =>
        item.id !== selected?.id &&
        item.email.toLowerCase() ===
          form.email.trim().toLowerCase()
    );

    if (duplicate) {
      alert("Email admin sudah digunakan.");
      return;
    }

    const password = String(form.password || "");

    if (!selected && password.length < 8) {
      alert("Kata sandi admin minimal 8 karakter.");
      return;
    }

    if (password && password.length < 8) {
      alert("Kata sandi baru minimal 8 karakter.");
      return;
    }

    /* AMBIL DATA ADMIN TERBARU */

    const current = selected
      ? admins.find((item) => item.id === selected.id)
      : null;

    if (selected && !current) {
      alert("Data admin tidak ditemukan.");
      return;
    }

    /* LINDUNGI ADMIN YANG SEDANG LOGIN */

    if (current?.id === profile.id) {
      alert("Gunakan menu Profil Admin untuk akun Anda.");
      return;
    }

    /* VALIDASI PERAN ADMIN */

    const validRoles = [
      "Ketua Koperasi",
      "Bendahara",
      "Petugas Marketplace",
      "Administrator"
    ];

    if (
      !validRoles.includes(form.role) ||
      !["Aktif", "Nonaktif"].includes(form.status)
    ) {
      alert("Peran atau status admin tidak valid.");
      return;
    }

    const data = {
      ...form,
      nama: form.nama.trim(),
      email: form.email.trim(),
      password,
      id: current?.id || crypto.randomUUID()
    };

    /* CEK PERUBAHAN ADMIN */

    if (
      current &&
      current.nama === data.nama &&
      current.email === data.email &&
      current.role === data.role &&
      current.status === data.status
    ) {
      setMessage("Tidak ada perubahan data admin.");
      closeModal();
      return;
    }

    /* SIMPAN DATA ADMIN KE CONTEXT */

    setAdmins((prev) =>
      current
        ? prev.map((item) =>
            item.id === current.id
              ? data
              : item
          )
        : [...prev, data]
    );

    /* AUDIT LOG TAMBAH ATAU EDIT ADMIN */

    tambahLog({
      modul: "Pengaturan",

      aktivitas: current
        ? "Edit Admin"
        : "Tambah Admin",

      keterangan: current
        ? `Memperbarui data admin ${current.nama}. ` +
          `Nama terbaru: ${data.nama}. ` +
          `Peran: ${data.role}. ` +
          `Status: ${data.status}. ` +
          `Admin ID: ${data.id}.`

        : `Menambahkan admin ${data.nama}. ` +
          `Peran: ${data.role}. ` +
          `Status: ${data.status}. ` +
          `Admin ID: ${data.id}.`,

      status: "Berhasil"
    });

    /* AUDIT LOG PERUBAHAN PERAN */

    if (current && current.role !== data.role) {

      tambahLog({
        modul: "Pengaturan",

        aktivitas: "Perubahan Peran Admin",

        keterangan:
          `Peran admin ${data.nama} berubah ` +
          `dari ${current.role} menjadi ${data.role}. ` +
          `Admin ID: ${data.id}.`,

        status: "Berhasil"
      });

    }

    /* AUDIT LOG PERUBAHAN STATUS */

    if (current && current.status !== data.status) {

      tambahLog({
        modul: "Pengaturan",

        aktivitas: "Perubahan Status Admin",

        keterangan:
          `Status admin ${data.nama} berubah ` +
          `dari ${current.status} menjadi ${data.status}. ` +
          `Admin ID: ${data.id}.`,

        status: "Berhasil"
      });

    }

    setMessage("Data admin berhasil disimpan.");

    closeModal();
  };

  /* PENGATURAN SISTEM */

  const handleSystemChange = (e) => {

    const { name, value } = e.target;

    setSystemDraft((prev) => ({
      ...prev,
      [name]: value
    }));

  };

  /* RESET PENGATURAN */

  const resetSystem = () => {

    setSystemDraft({ ...system });

    setMessage(
      "Formulir dikembalikan ke pengaturan terakhir."
    );

  };

  /* SIMPAN SISTEM DAN AUDIT LOG */

  const saveSystem = (e) => {
    e.preventDefault();

    if (!systemDraft.namaKoperasi.trim()) {
      alert("Nama koperasi wajib diisi.");
      return;
    }

    const data = {
      ...systemDraft,

      namaKoperasi:
        systemDraft.namaKoperasi.trim(),

      institusi:
        String(systemDraft.institusi || "").trim(),

      email:
        String(systemDraft.email || "").trim(),

      telepon:
        String(systemDraft.telepon || "").trim(),

      alamat:
        String(systemDraft.alamat || "").trim()
    };

    /* CEK INFORMASI YANG BERUBAH */

    const labels = {
      namaKoperasi: "Nama Koperasi",
      institusi: "Nama Institusi",
      email: "Email Koperasi",
      telepon: "Nomor Telepon",
      alamat: "Alamat Koperasi"
    };

    const perubahan = Object.keys(labels).filter(
      (key) => system[key] !== data[key]
    );

    if (perubahan.length === 0) {
      setMessage("Tidak ada perubahan pengaturan.");
      return;
    }

    /* SIMPAN PENGATURAN KE CONTEXT */

    setSystem(data);

    setSystemDraft({ ...data });

    /* AUDIT LOG PENGATURAN SISTEM */

    tambahLog({
      modul: "Pengaturan",

      aktivitas: "Simpan Pengaturan Sistem",

      keterangan:
        `Memperbarui pengaturan sistem koperasi. ` +
        `Informasi yang diperbarui: ` +
        `${perubahan.map((key) => labels[key]).join(", ")}.`,

      status: "Berhasil"
    });

    setMessage(
      "Pengaturan sistem berhasil disimpan."
    );
  };

  /* =========================
     UBAH KATA SANDI
  ========================= */

  const openPassword = () => {
    setPasswordForm({
      current: "",
      next: "",
      confirm: ""
    });

    setPasswordError("");
    setModal("password");
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;

    setPasswordForm((prev) => ({
      ...prev,
      [name]: value
    }));

    setPasswordError("");
  };

  const savePassword = async (e) => {
    e.preventDefault();

    if (passwordSubmitting) return;

    if (passwordForm.next.length < 8) {
      setPasswordError("Kata sandi baru minimal 8 karakter.");
      return;
    }

    if (passwordForm.next !== passwordForm.confirm) {
      setPasswordError("Konfirmasi kata sandi tidak sesuai.");
      return;
    }

    setPasswordSubmitting(true);

    try {
      const result = await changePassword(
        passwordForm.current,
        passwordForm.next
      );

      if (!result.ok) {
        setPasswordError(result.message);
        return;
      }

      setModal(null);

      setMessage(
        "Kata sandi berhasil diperbarui. Gunakan kata sandi baru saat login berikutnya."
      );

      tambahLog({
        modul: "Keamanan",
        aktivitas: "Ubah Kata Sandi",
        keterangan:
          `Admin ${profile.nama} memperbarui kata sandi akun.`,
        status: "Berhasil"
      });
    } catch (error) {
      console.error("Gagal mengubah kata sandi:", error);
      setPasswordError(
        "Terjadi kesalahan saat mengubah kata sandi."
      );
    } finally {
      setPasswordSubmitting(false);
    }
  };

  return (
    <div className="settings-page">

      {/* JUDUL HALAMAN */}

      <div className="dashboard-heading">

        <h1>Pengaturan &amp; Profil Admin</h1>

        <p>
          Kelola informasi akun, tim admin,
          dan pengaturan sistem koperasi.
        </p>

      </div>

      {/* PESAN BERHASIL */}

      {message && (

        <div className="settings-message">

          <CheckCircle size={20} />

          <span>{message}</span>

          <button
            onClick={() => setMessage("")}
            aria-label="Tutup pesan"
          >
            <X size={18} />
          </button>

        </div>

      )}

      <div className="settings-layout">

        {/* NAVIGASI PENGATURAN */}

        <aside className="settings-navigation">

          {menus.map((item) => {

            const Icon = item.icon;

            return (

              <button
                key={item.name}
                className={
                  tab === item.name ? "active" : ""
                }
                onClick={() => changeTab(item.name)}
              >
                <Icon size={20} />
                <span>{item.name}</span>
              </button>

            );

          })}

        </aside>

        <div className="settings-content">

          {/* PROFIL ADMIN */}

          {tab === "Profil Admin" && (

            <section className="settings-card">

              <div className="settings-card-heading">

                <h2>Profil Admin</h2>

                <button
                  className="settings-primary"
                  onClick={openProfile}
                >
                  <Pencil size={17} />
                  Edit Profil
                </button>

              </div>

              <div className="settings-profile-layout">

                <div className="settings-profile-avatar">

                  <div className="settings-avatar">
                    <UserRound size={55} />
                  </div>

                  <h3>{profile.nama}</h3>

                  <p>{profile.role}</p>

                  <span
                    className={`settings-status ${
                      profile.status.toLowerCase()
                    }`}
                  >
                    {profile.status}
                  </span>

                </div>

                <div className="settings-profile-details">

                  {[
                    ["Nama Lengkap", profile.nama],
                    ["Email", profile.email],
                    ["No. HP", profile.telepon || "-"],
                    ["Peran", profile.role],
                    ["Status Akun", profile.status]
                  ].map(([label, value]) => (

                    <div
                      className="settings-detail-row"
                      key={label}
                    >
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>

                  ))}

                </div>

              </div>

            </section>

          )}

          {/* MANAJEMEN ADMIN */}

          {tab === "Manajemen Admin" && (

            <section className="settings-card">

              <div className="settings-card-heading">

                <div>

                  <h2>Manajemen Admin</h2>

                  <p>
                    Kelola akun pengurus koperasi.
                  </p>

                </div>

                <button
                  className="settings-primary"
                  onClick={openTambahAdmin}
                >
                  <Plus size={18} />
                  Tambah Admin
                </button>

              </div>

              <div className="settings-table-scroll">

                <table className="settings-table">

                  <thead>

                    <tr>
                      <th>No</th>
                      <th>Nama Admin</th>
                      <th>Email</th>
                      <th>Peran</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>

                  </thead>

                  <tbody>

                    {admins.length === 0 ? (

                      <tr>

                        <td colSpan={6}>

                          <div className="settings-empty">

                            <Inbox size={44} />

                            <h3>Belum ada admin</h3>

                          </div>

                        </td>

                      </tr>

                    ) : (

                      admins.map((item, index) => (

                        <tr key={item.id}>

                          <td>{index + 1}</td>

                          <td>{item.nama}</td>

                          <td>{item.email}</td>

                          <td>{item.role}</td>

                          <td>

                            <span
                              className={`settings-status ${
                                item.status.toLowerCase()
                              }`}
                            >
                              {item.status}
                            </span>

                          </td>

                          <td>

                            <div className="settings-row-actions">

                              <button
                                className="settings-outline"
                                onClick={() =>
                                  openEditAdmin(item)
                                }
                              >
                                <Pencil size={15} />
                                Edit
                              </button>

                              <button
                                className="settings-outline danger"
                                disabled={
                                  item.id === profile.id ||
                                  item.role === "Ketua Koperasi"
                                }
                                onClick={() => removeAdmin(item)}
                              >
                                <Trash2 size={15} />
                                Hapus
                              </button>

                            </div>

                          </td>

                        </tr>

                      ))

                    )}

                  </tbody>

                </table>

              </div>

              <div className="settings-footer">

                Total {admins.length} admin

              </div>

              <div className="settings-note">

                <Info size={19} />

                <p>
                  Akun admin tersimpan di database.
                  Kata sandi yang dibuat dapat langsung
                  digunakan untuk login setelah akun aktif.
                </p>

              </div>

            </section>

          )}

          {/* PENGATURAN SISTEM */}

          {tab === "Pengaturan Sistem" && (

            <section className="settings-card">

              <div className="settings-card-heading">

                <div>

                  <h2>Pengaturan Sistem</h2>

                  <p>
                    Kelola informasi umum koperasi.
                  </p>

                </div>

                <Building2
                  size={25}
                  color="#006B53"
                />

              </div>

              <form
                className="settings-form"
                onSubmit={saveSystem}
              >

                <div className="settings-form-grid">

                  <label>

                    Nama Koperasi

                    <input
                      name="namaKoperasi"
                      value={systemDraft.namaKoperasi}
                      onChange={handleSystemChange}
                      autoComplete="organization"
                      required
                    />

                  </label>

                  <label>

                    Nama Institusi

                    <input
                      name="institusi"
                      value={systemDraft.institusi}
                      onChange={handleSystemChange}
                      placeholder="Nama kampus"
                      autoComplete="organization"
                    />

                  </label>

                  <label>

                    Email Koperasi

                    <input
                      type="email"
                      name="email"
                      value={systemDraft.email}
                      onChange={handleSystemChange}
                      placeholder="Email koperasi"
                      autoComplete="email"
                      inputMode="email"
                    />

                  </label>

                  <label>

                    Nomor Telepon

                    <input
                      type="tel"
                      name="telepon"
                      value={systemDraft.telepon}
                      onChange={handleSystemChange}
                      placeholder="Nomor telepon"
                      inputMode="tel"
                      autoComplete="tel"
                    />

                  </label>

                </div>

                <label>

                  Alamat Koperasi

                  <textarea
                    name="alamat"
                    value={systemDraft.alamat}
                    onChange={handleSystemChange}
                    placeholder="Masukkan alamat koperasi"
                    rows={3}
                  />

                </label>

                <div className="settings-modal-footer">

                  <button
                    type="button"
                    className="settings-cancel"
                    onClick={resetSystem}
                  >
                    Reset
                  </button>

                  <button
                    type="submit"
                    className="settings-primary"
                  >
                    <Save size={18} />
                    Simpan Pengaturan
                  </button>

                </div>

              </form>

            </section>

          )}

          {/* KEAMANAN DAN AKSES */}

          {tab === "Keamanan & Akses" && (

            <section className="settings-card">

              <div className="settings-card-heading">

                <div>

                  <h2>Keamanan &amp; Akses</h2>

                  <p>
                    Kelola keamanan akun admin.
                  </p>

                </div>

                <ShieldCheck
                  size={27}
                  color="#006B53"
                />

              </div>

              <div className="settings-security-item">

                <div className="settings-security-icon">
                  <LockKeyhole size={25} />
                </div>

                <div className="settings-security-info">

                  <h3>Ubah Kata Sandi</h3>

                  <p>
                    Perbarui kata sandi akun admin.
                  </p>

                </div>

                <button
                  className="settings-outline"
                  onClick={openPassword}
                >
                  Ubah
                </button>

              </div>

              <div className="settings-security-item">

                <div className="settings-security-icon">
                  <Mail size={25} />
                </div>

                <div className="settings-security-info">

                  <h3>Verifikasi Email</h3>

                  <p>
                    Verifikasi email akun admin.
                  </p>

                </div>

                <span className="settings-status pending">
                  Belum tersedia
                </span>

              </div>

              <div className="settings-security-item">

                <div className="settings-security-icon">
                  <ShieldCheck size={25} />
                </div>

                <div className="settings-security-info">

                  <h3>Autentikasi Dua Faktor</h3>

                  <p>
                    Tambahkan lapisan keamanan akun.
                  </p>

                </div>

                <span className="settings-status pending">
                  Belum tersedia
                </span>

              </div>

              <div className="settings-security-item">

                <div className="settings-security-icon">
                  <Users size={25} />
                </div>

                <div className="settings-security-info">

                  <h3>Hak Akses Admin</h3>

                  <p>
                    Peran saat ini: {profile.role}
                  </p>

                </div>

                <span className="settings-status aktif">
                  Sistem
                </span>

              </div>

              <div className="settings-note">

                <Info size={20} />

                <p>
                  Kata sandi disimpan dalam bentuk hash
                  di database dan perubahan langsung
                  berlaku untuk login berikutnya.
                </p>

              </div>

            </section>

          )}

        </div>

      </div>

      {/* MODAL EDIT PROFIL */}

      {modal === "profil" && (

        <div className="settings-overlay">

          <div className="settings-modal">

            <div className="settings-modal-header">

              <h2>Edit Profil Admin</h2>

              <button
                onClick={closeModal}
                aria-label="Tutup"
              >
                <X size={23} />
              </button>

            </div>

            <form
              className="settings-form"
              onSubmit={saveProfile}
            >

              <label>

                Nama Lengkap

                <input
                  name="nama"
                  value={form.nama}
                  onChange={handleChange}
                  autoComplete="name"
                  required
                />

              </label>

              <label>

                Email

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  inputMode="email"
                  required
                />

              </label>

              <label>

                Nomor HP

                <input
                  type="tel"
                  name="telepon"
                  value={form.telepon || ""}
                  onChange={handleChange}
                  placeholder="Masukkan nomor HP"
                  inputMode="tel"
                  autoComplete="tel"
                />

              </label>

              <label>

                Peran

                <input
                  value={profile.role}
                  disabled
                />

              </label>

              <div className="settings-note">

                <Info size={18} />

                <p>
                  Perubahan nama dan email disimpan ke
                  database. Gunakan menu Keamanan &amp; Akses
                  untuk mengganti kata sandi.
                </p>

              </div>

              <div className="settings-modal-footer">

                <button
                  type="button"
                  className="settings-cancel"
                  onClick={closeModal}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="settings-primary"
                >
                  <Save size={17} />
                  Simpan
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* MODAL TAMBAH DAN EDIT ADMIN */}

      {modal === "admin" && (

        <div className="settings-overlay">

          <div className="settings-modal">

            <div className="settings-modal-header">

              <h2>
                {selected
                  ? "Edit Admin"
                  : "Tambah Admin"}
              </h2>

              <button
                onClick={closeModal}
                aria-label="Tutup"
              >
                <X size={23} />
              </button>

            </div>

            <form
              className="settings-form"
              onSubmit={saveAdmin}
            >

              <label>

                Nama Admin

                <input
                  name="nama"
                  value={form.nama}
                  onChange={handleChange}
                  placeholder="Nama lengkap admin"
                  autoComplete="name"
                  required
                />

              </label>

              <label>

                Email

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="Email admin"
                  autoComplete="email"
                  inputMode="email"
                  required
                />

              </label>

              <label>

                Kata Sandi{" "}
                {selected ? "(kosongkan jika tetap)" : ""}

                <input
                  type="password"
                  name="password"
                  value={form.password || ""}
                  onChange={handleChange}
                  placeholder={
                    selected
                      ? "Kosongkan jika tidak diubah"
                      : "Minimal 8 karakter"
                  }
                  minLength={selected ? undefined : 8}
                  required={!selected}
                  autoComplete="new-password"
                />

              </label>

              <label>

                Peran Admin

                <select
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                >

                  <option>Ketua Koperasi</option>

                  <option>Bendahara</option>

                  <option>Petugas Marketplace</option>

                  <option>Administrator</option>

                </select>

              </label>

              <label>

                Status Akun

                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >

                  <option>Aktif</option>

                  <option>Nonaktif</option>

                </select>

              </label>

              <div className="settings-note">

                <Info size={18} />

                <p>
                  Akun disimpan di database. Kata sandi
                  minimal 8 karakter dan dapat digunakan
                  untuk login setelah akun berstatus Aktif.
                </p>

              </div>

              <div className="settings-modal-footer">

                <button
                  type="button"
                  className="settings-cancel"
                  onClick={closeModal}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="settings-primary"
                >
                  <Save size={17} />
                  Simpan
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

      {/* MODAL UBAH KATA SANDI */}

      {modal === "password" && (

        <div className="settings-overlay">

          <div className="settings-modal">

            <div className="settings-modal-header">

              <h2>Ubah Kata Sandi</h2>

              <button
                onClick={closeModal}
                aria-label="Tutup"
              >
                <X size={23} />
              </button>

            </div>

            <form
              className="settings-form"
              onSubmit={savePassword}
            >

              <label>

                Kata Sandi Saat Ini

                <input
                  type="password"
                  name="current"
                  value={passwordForm.current}
                  onChange={handlePasswordChange}
                  placeholder="Masukkan kata sandi saat ini"
                  autoComplete="current-password"
                  required
                />

              </label>

              <label>

                Kata Sandi Baru

                <input
                  type="password"
                  name="next"
                  value={passwordForm.next}
                  onChange={handlePasswordChange}
                  placeholder="Minimal 8 karakter"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />

              </label>

              <label>

                Konfirmasi Kata Sandi Baru

                <input
                  type="password"
                  name="confirm"
                  value={passwordForm.confirm}
                  onChange={handlePasswordChange}
                  placeholder="Ulangi kata sandi baru"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />

              </label>

              {passwordError && (

                <p className="settings-error" role="alert">
                  {passwordError}
                </p>

              )}

              <div className="settings-modal-footer">

                <button
                  type="button"
                  className="settings-cancel"
                  onClick={closeModal}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="settings-primary"
                  disabled={passwordSubmitting}
                >
                  <Save size={17} />
                  {passwordSubmitting
                    ? "Menyimpan..."
                    : "Simpan Kata Sandi"
                  }
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}