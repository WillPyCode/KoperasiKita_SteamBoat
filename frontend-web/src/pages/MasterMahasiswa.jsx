import { useMemo, useState } from "react";
import {  Search,
  Plus,
  Pencil,
  Trash2,
  Inbox,
  X
} from "lucide-react";

import { useKoperasi } from "../context/KoperasiContext";

import { konfirmasi } from "../components/Confirm";
import "./DataAnggota.css";
import "./Modules.css";

const emptyForm = {
  nim: "",
  campusEmail: "",
  fullName: "",
  major: "",
  angkatan: "2025"
};

export default function MasterMahasiswa() {
  const { masterStudents, saveMasterStudent, deleteMasterStudent } = useKoperasi();

  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return masterStudents;

    return masterStudents.filter(
      (item) =>
        item.fullName.toLowerCase().includes(keyword) ||
        item.nim.toLowerCase().includes(keyword) ||
        item.campusEmail.toLowerCase().includes(keyword) ||
        item.major.toLowerCase().includes(keyword)
    );
  }, [masterStudents, search]);

  const openAdd = () => {
    setForm(emptyForm);
    setSelected(null);
    setError("");
    setModal("form");
  };

  const openEdit = (item) => {
    setForm({ ...item, angkatan: String(item.angkatan) });
    setSelected(item);
    setError("");
    setModal("form");
  };

  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (
      !form.nim.trim() ||
      !form.campusEmail.trim() ||
      !form.fullName.trim() ||
      !form.major.trim() ||
      !form.angkatan
    ) {
      setError("Lengkapi seluruh data mahasiswa.");
      return;
    }

    setSaving(true);

    try {
      await saveMasterStudent({
        ...form,
        id: selected?.id,
        nim: form.nim.trim(),
        campusEmail: form.campusEmail.trim().toLowerCase(),
        fullName: form.fullName.trim(),
        major: form.major.trim(),
        angkatan: Number(form.angkatan)
      });

      setModal(null);
      setSelected(null);
      setForm(emptyForm);
    } catch (err) {
      setError(err?.message || "Gagal menyimpan data mahasiswa.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    const setuju = await konfirmasi({
      title: "Hapus Master Mahasiswa",
      message: `Hapus data ${item.fullName} (${item.nim})? Mahasiswa ini tidak akan bisa mendaftar lagi.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    try {
      await deleteMasterStudent(item.id);
    } catch (err) {
      setPageError(err?.message || "Gagal menghapus data.");
    }
  };

  return (
    <div className="anggota-page">
      {pageError && <p className="module-error">{pageError}</p>}
      <div className="dashboard-heading">
        <h1>Master Mahasiswa</h1>
        <p>
          Data acuan kampus untuk pencocokan NIM dan email saat pendaftaran.
          Mahasiswa tidak bisa mendaftar jika datanya tidak ada di sini.
        </p>
      </div>

      <div className="anggota-toolbar">
        <div className="anggota-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIM, email, atau jurusan..."
          />
        </div>

        <button className="anggota-primary" onClick={openAdd}>
          <Plus size={19} />
          Tambah Mahasiswa
        </button>
      </div>

      <section className="anggota-table-card">
        <div className="anggota-table-scroll">
          <table className="anggota-table">
            <thead>
              <tr>
                <th>No</th>
                <th>NIM</th>
                <th>Nama Lengkap</th>
                <th>Email Kampus</th>
                <th>Jurusan</th>
                <th>Angkatan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="anggota-empty">
                      <Inbox size={44} />
                      <h3>
                        {masterStudents.length === 0
                          ? "Belum ada master mahasiswa"
                          : "Data tidak ditemukan"}
                      </h3>
                      <p>
                        {masterStudents.length === 0
                          ? "Tambahkan data mahasiswa agar pendaftaran dapat dicocokkan."
                          : "Coba kata kunci lain."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td>{item.nim}</td>
                    <td>{item.fullName}</td>
                    <td>{item.campusEmail}</td>
                    <td>{item.major}</td>
                    <td>{item.angkatan}</td>
                    <td>
                      <div className="anggota-actions">
                        <button
                          title="Edit"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          title="Hapus"
                          onClick={() => remove(item)}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="anggota-table-footer">
          Total {masterStudents.length} mahasiswa pada master data
        </div>
      </section>

      {modal === "form" && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>
                {selected ? "Edit Master Mahasiswa" : "Tambah Master Mahasiswa"}
              </h2>
              <button onClick={() => setModal(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submit}>
              <label>NIM</label>
              <input
                name="nim"
                value={form.nim}
                onChange={change}
                placeholder="Contoh: 2532001"
                inputMode="numeric"
                pattern="[0-9]+"
                maxLength={30}
                autoComplete="off"
                spellCheck={false}
                required
              />

              <label>Email Kampus</label>
              <input
                name="campusEmail"
                type="email"
                value={form.campusEmail}
                onChange={change}
                placeholder="nama@student.univ.ac.id"
                required
              />

              <label>Nama Lengkap</label>
              <input
                name="fullName"
                value={form.fullName}
                onChange={change}
                required
              />

              <label>Jurusan / Program Studi</label>
              <input
                name="major"
                value={form.major}
                onChange={change}
                required
              />

              <label>Angkatan</label>
              <input
                name="angkatan"
                type="number"
                min="2000"
                max="2100"
                step="1"
                inputMode="numeric"
                value={form.angkatan}
                onChange={change}
                required
              />

              {error && <p className="module-error">{error}</p>}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setModal(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="anggota-primary"
                  disabled={saving}
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
