import { useMemo, useState } from "react";
import {
  Users,
  ShieldCheck,
  Search,
  Eye,
  Inbox,
  X,
  CheckCircle,
  XCircle,
  Trash2
} from "lucide-react";

import { useKoperasi } from "../context/KoperasiContext";

import { konfirmasi } from "../components/Confirm";

import "./DataAnggota.css";
import "./Modules.css";

export default function DataAnggota() {
  const { members, verifyMember, deleteMember, resetMemberPassword } = useKoperasi();

  const [tab, setTab] = useState("anggota");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Semua");
  const [selected, setSelected] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");
  const [resetPw, setResetPw] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMessage, setResetMessage] = useState("");

  const sortedMembers = useMemo(
    () =>
      [...members].sort((a, b) => {
        const waktuA = Date.parse(a.tanggalIso || "") || 0;
        const waktuB = Date.parse(b.tanggalIso || "") || 0;
        return waktuB - waktuA || Number(b.userId || 0) - Number(a.userId || 0);
      }),
    [members]
  );

  const pending = useMemo(
    () => sortedMembers.filter((item) => item.status === "pending"),
    [sortedMembers]
  );

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return sortedMembers.filter((item) => {
      const matchesSearch =
        !keyword ||
        item.nama.toLowerCase().includes(keyword) ||
        item.nim.toLowerCase().includes(keyword) ||
        item.email.toLowerCase().includes(keyword);

      const matchesStatus =
        filter === "Semua" || item.status === filter;

      return matchesSearch && matchesStatus;
    });
  }, [sortedMembers, search, filter]);

  const approve = async (item) => {
    const setuju = await konfirmasi({
      title: "Setujui Anggota",
      message: `Setujui pendaftaran ${item.nama} (${item.nim})?`,
      confirmLabel: "Ya, setujui"
    });

    if (!setuju) return;

    setSaving(true);
    setPageError("");
    try {
      await verifyMember(item.id, "approve");
      setSelected(null);
    } catch (err) {
      setPageError(err?.message || "Gagal menyetujui pendaftaran.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (item) => {
    setPageError("");
    setResetMessage("");

    if (resetPw.length < 8) {
      setPageError("Kata sandi baru minimal 8 karakter.");
      return;
    }

    const setuju = await konfirmasi({
      title: "Reset Kata Sandi",
      message: `Reset kata sandi ${item.nama} (${item.nim})? Sesi login lama anggota akan berakhir.`,
      confirmLabel: "Ya, reset",
      danger: true
    });

    if (!setuju) return;

    setResetBusy(true);
    try {
      await resetMemberPassword(item.id, resetPw);
      setResetPw("");
      setResetMessage(`Kata sandi ${item.nama} berhasil direset.`);
    } catch (err) {
      setPageError(err?.message || "Gagal mereset kata sandi.");
    } finally {
      setResetBusy(false);
    }
  };

  const removeMember = async (item) => {
    const setuju = await konfirmasi({
      title: "Hapus Anggota",
      message: `Hapus data anggota ${item.nama} (${item.nim})? Data historis transaksi tetap tersimpan.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    try {
      await deleteMember(item.id);
      setSelected(null);
    } catch (err) {
      setPageError(err?.message || "Gagal menghapus anggota.");
    }
  };

  const submitReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;

    const setuju = await konfirmasi({
      title: "Tolak Pendaftaran",
      message: `Tolak pendaftaran ${rejectTarget.nama} (${rejectTarget.nim})?`,
      confirmLabel: "Ya, tolak",
      danger: true
    });

    if (!setuju) return;

    setSaving(true);
    setError("");

    try {
      await verifyMember(rejectTarget.id, "reject", reason);
      setRejectTarget(null);
      setReason("");
      setSelected(null);
    } catch (err) {
      setError(err?.message || "Gagal menolak pendaftaran.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="anggota-page">
      {pageError && <p className="module-error">{pageError}</p>}
      <div className="dashboard-heading">
        <h1>Verifikasi Anggota</h1>
        <p>
          ACC pendaftaran mahasiswa oleh tim Humas. Hanya akun terverifikasi
          yang dapat bertransaksi, berjualan, dan mengajukan dana darurat.
        </p>
      </div>

      <div className="anggota-tabs">
        <button
          className={tab === "anggota" ? "active" : ""}
          onClick={() => {
            setTab("anggota");
            setFilter("Semua");
            setSearch("");
          }}
        >
          <Users size={19} />
          Semua Anggota
        </button>

        <button
          className={tab === "kyc" ? "active" : ""}
          onClick={() => {
            setTab("kyc");
            setSearch("");
          }}
        >
          <ShieldCheck size={19} />
          Menunggu ACC
          <span className="kyc-count">{pending.length}</span>
        </button>
      </div>

      {tab === "anggota" && (
        <>
          <div className="anggota-toolbar">
            <div className="anggota-search">
              <Search size={19} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIM, atau email..."
              />
            </div>

            <select
              className="anggota-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="Semua">Semua Status</option>
              <option value="pending">Menunggu</option>
              <option value="verified">Terverifikasi</option>
              <option value="rejected">Ditolak</option>
            </select>
          </div>

          <section className="anggota-table-card">
            <div className="anggota-table-scroll">
              <table className="anggota-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama Mahasiswa</th>
                    <th>NIM</th>
                    <th>Program Studi</th>
                    <th>Email Kampus</th>
                    <th>Status</th>
                    <th>Tanggal Daftar</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <div className="anggota-empty">
                          <Inbox size={44} />
                          <h3>
                            {members.length === 0
                              ? "Belum ada anggota"
                              : "Data tidak ditemukan"}
                          </h3>
                          <p>
                            {members.length === 0
                              ? "Pendaftaran mahasiswa akan muncul di sini."
                              : "Coba kata kunci atau filter lain."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((item, index) => (
                      <tr key={item.id}>
                        <td>{index + 1}</td>
                        <td>{item.nama}</td>
                        <td>{item.nim}</td>
                        <td>{item.prodi || "-"}</td>
                        <td>{item.email}</td>
                        <td>
                          <span className={`module-status ${item.status}`}>
                            {item.statusLabel}
                          </span>
                        </td>
                        <td>{item.tanggal}</td>
                        <td>
                          <div className="anggota-actions">
                            <button
                              title="Lihat detail"
                              onClick={() => setSelected(item)}
                            >
                              <Eye size={18} />
                            </button>
                            <button
                              title="Hapus anggota"
                              className="module-danger-icon"
                              onClick={() => removeMember(item)}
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
              Menampilkan {filtered.length} dari {members.length} mahasiswa
            </div>
          </section>
        </>
      )}

      {tab === "kyc" && (
        <>
          <div className="kyc-summary">
            <div className="kyc-card pending">
              <ShieldCheck size={26} />
              <div>
                <p>Menunggu ACC</p>
                <strong>{pending.length}</strong>
              </div>
            </div>
            <div className="kyc-card approved">
              <CheckCircle size={26} />
              <div>
                <p>Terverifikasi</p>
                <strong>
                  {members.filter((item) => item.status === "verified").length}
                </strong>
              </div>
            </div>
            <div className="kyc-card rejected">
              <XCircle size={26} />
              <div>
                <p>Ditolak</p>
                <strong>
                  {members.filter((item) => item.status === "rejected").length}
                </strong>
              </div>
            </div>
          </div>

          <section className="anggota-table-card">
            <h2 className="kyc-title">Daftar Menunggu ACC Humas</h2>
            <div className="anggota-table-scroll">
              <table className="anggota-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama</th>
                    <th>NIM</th>
                    <th>Jurusan</th>
                    <th>Tanggal</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {pending.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <div className="anggota-empty">
                          <Inbox size={44} />
                          <h3>Belum ada pengajuan</h3>
                          <p>Pendaftaran baru akan tampil di sini.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    pending.map((item, index) => (
                      <tr key={item.id}>
                        <td>{index + 1}</td>
                        <td>{item.nama}</td>
                        <td>{item.nim}</td>
                        <td>{item.prodi || "-"}</td>
                        <td>{item.tanggal}</td>
                        <td>
                          <div className="kyc-actions">
                            <button
                              className="kyc-review"
                              onClick={() => setSelected(item)}
                            >
                              Tinjau
                            </button>
                            <button
                              className="kyc-approve"
                              disabled={saving}
                              onClick={() => approve(item)}
                            >
                              Setujui
                            </button>
                            <button
                              className="kyc-reject"
                              onClick={() => setRejectTarget(item)}
                            >
                              Tolak
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Detail */}
      {selected && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <div>
                <h2>Detail Mahasiswa</h2>
                <p className="anggota-modal-subtitle">
                  Periksa data sebelum menyetujui pendaftaran.
                </p>
              </div>
              <button onClick={() => setSelected(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <div className="anggota-detail-profile">
              <div className="anggota-detail-avatar">
                <Users size={40} />
              </div>
              <h3 className="anggota-detail-name">{selected.nama}</h3>
              <span className={`anggota-detail-badge ${selected.status}`}>
                {selected.statusLabel}
              </span>
            </div>

            <div className="anggota-detail-list">
              {[
                ["NIM", selected.nim],
                ["Email", selected.email],
                ["Program Studi", selected.prodi || "-"],
                ["Angkatan", selected.angkatan || "-"],
                ["Nomor HP", selected.telepon || "-"],
                ["Tanggal Daftar", selected.tanggal],
                ["Catatan Penolakan", selected.reason || "-"]
              ].map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>

            {selected.status === "pending" && (
              <div className="anggota-detail-note">
                <ShieldCheck size={18} />
                <p>
                  Menyetujui pendaftaran akan mengaktifkan akses marketplace,
                  KoperasiPay, event tenant, dan dana darurat mahasiswa.
                </p>
              </div>
            )}

            <div className="anggota-detail-note">
              <ShieldCheck size={18} />
              <div style={{ width: "100%" }}>
                <p style={{ marginBottom: 8 }}>
                  Reset kata sandi anggota (jika anggota lupa kata sandi):
                </p>
                <div className="anggota-search">
                  <input
                    type="password"
                    value={resetPw}
                    onChange={(e) => {
                      setResetPw(e.target.value);
                      setResetMessage("");
                    }}
                    placeholder="Kata sandi baru (minimal 8 karakter)"
                    autoComplete="new-password"
                  maxLength={72}
                  />
                  <button
                    type="button"
                    disabled={resetBusy || resetPw.length < 8}
                    onClick={() => handleResetPassword(selected)}
                  >
                    {resetBusy ? "Memproses..." : "Reset Kata Sandi"}
                  </button>
                </div>
                {resetMessage && (
                  <p className="module-hint" role="status">
                    {resetMessage}
                  </p>
                )}
              </div>
            </div>

            <div className="anggota-detail-actions">
              {selected.status === "pending" && (
                <>
                  <button
                    className="anggota-detail-approve"
                    disabled={saving}
                    onClick={() => approve(selected)}
                  >
                    <CheckCircle size={18} />
                    {saving ? "Memproses..." : "Setujui Pendaftaran"}
                  </button>
                  <button
                    className="anggota-detail-reject"
                    disabled={saving}
                    onClick={() => setRejectTarget(selected)}
                  >
                    <XCircle size={18} />
                    Tolak Pendaftaran
                  </button>
                </>
              )}
              <button
                className="anggota-detail-close"
                onClick={() => setSelected(null)}
              >
                Tutup
              </button>
              {selected.status === "verified" && (
                <button
                  className="anggota-detail-reject"
                  disabled={saving}
                  onClick={async () => {
                    const setuju = await konfirmasi({
                      title: "Batalkan Verifikasi",
                      message: `Batalkan verifikasi ${selected.nama} (${selected.nim})? Anggota tidak dapat memakai portal sampai diverifikasi ulang.`,
                      confirmLabel: "Ya, batalkan",
                      danger: true
                    });

                    if (!setuju) return;

                    setSaving(true);
                    setPageError("");
                    try {
                      await verifyMember(selected.id, "unverify");
                      setSelected(null);
                    } catch (err) {
                      setPageError(err?.message || "Gagal membatalkan verifikasi.");
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <XCircle size={18} />
                  Batalkan Verifikasi
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tolak */}
      {rejectTarget && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>Tolak Pendaftaran</h2>
              <button onClick={() => setRejectTarget(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submitReject}>
              <p className="module-hint">
                Pendaftaran <strong>{rejectTarget.nama}</strong> ({rejectTarget.nim})
                akan ditolak. Mahasiswa dapat menghubungi Humas untuk perbaikan.
              </p>

              <label>Alasan Penolakan</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: data NIM dan email kampus tidak sesuai."
                rows={4}
                required
              />

              {error && <p className="module-error">{error}</p>}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setRejectTarget(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="module-btn reject"
                  disabled={saving}
                >
                  {saving ? "Menyimpan..." : "Tolak Pendaftaran"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
