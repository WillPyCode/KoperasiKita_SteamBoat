import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Eye,
  Inbox,
  X,
  CheckCircle,
  Clock,
  HandCoins,
  Trash2
} from "lucide-react";

import { rupiah } from "../utils/format";
import { QUOTE_PINJAMAN_AWAL } from "../utils/pinjaman";

import { useKoperasi } from "../context/KoperasiContext";
import { apiRequest } from "../api/client";

import { konfirmasi } from "../components/Confirm";
import "./DataAnggota.css";
import "./Modules.css";



const todayPlus = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const emptyForm = {
  userId: "",
  principal: "200000",
  purpose: "",
  account: "",
  dueDate: todayPlus(14)
};

export default function DanaDarurat() {
  const {
    emergencyLoans,
    members,
    saveLoan,
    updateLoanStatus,
    deleteLoan
  } = useKoperasi();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");
  const [quote, setQuote] = useState(QUOTE_PINJAMAN_AWAL);

  const verifiedMembers = members.filter((m) => m.status === "verified");

  /* Kutipan biaya selalu berasal dari backend agar angkanya sama. */
  useEffect(() => {
    const principal = Math.round(Number(form.principal) || 0);

    if (!modal || principal <= 0) {
      return undefined;
    }

    let aktif = true;

    const timer = setTimeout(() => {
      apiRequest(`/v2/emergency-loans/quote?principal=${principal}`)
        .then((hasil) => {
          if (aktif) setQuote({ ...QUOTE_PINJAMAN_AWAL, ...hasil });
        })
        .catch(() => {
          if (aktif) setQuote(QUOTE_PINJAMAN_AWAL);
        });
    }, 250);

    return () => {
      aktif = false;
      clearTimeout(timer);
    };
  }, [form.principal, modal]);

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return emergencyLoans.filter((item) => {
      const matchStatus = statusFilter === "all" || item.status === statusFilter;
      const matchSearch =
        !keyword ||
        item.nama.toLowerCase().includes(keyword) ||
        item.nim.toLowerCase().includes(keyword) ||
        item.code.toLowerCase().includes(keyword);

      return matchStatus && matchSearch;
    });
  }, [emergencyLoans, search, statusFilter]);

  const removeLoan = async (item) => {
    const setuju = await konfirmasi({
      title: "Hapus Pengajuan",
      message: `Hapus pengajuan ${item.code}? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    try {
      await deleteLoan(item.id);
      setSelected(null);
    } catch (err) {
      setPageError(err?.message || "Gagal menghapus pengajuan.");
    }
  };

  const setStatus = async (item, status) => {
    const labelStatus =
      {
        approved: "Disetujui",
        disbursed: "Dicairkan",
        repaid: "Lunas",
        rejected: "Ditolak"
      }[status] || status;

    const setuju = await konfirmasi({
      title: "Ubah Status Pengajuan",
      message: `Ubah status ${item.code} menjadi "${labelStatus}"? Tindakan ini memengaruhi pencairan dana.`,
      confirmLabel: "Ya, ubah"
    });

    if (!setuju) return;

    setSaving(true);
    try {
      await updateLoanStatus(item.id, status);
      setSelected((prev) => (prev ? { ...prev, status } : prev));
    } finally {
      setSaving(false);
    }
  };

  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.userId) {
      setError("Pilih mahasiswa pemohon.");
      return;
    }

    if (!quote.valid) {
      setError(`Nominal harus antara ${rupiah(quote.min)} dan ${rupiah(quote.max)}.`);
      return;
    }

    if (!form.purpose.trim() || !form.account.trim()) {
      setError("Alasan dan rekening pencairan wajib diisi.");
      return;
    }

    const setuju = await konfirmasi({
      title: "Ajukan Dana Darurat",
      message: `Ajukan dana darurat ${rupiah(quote.principal)} untuk mahasiswa terpilih?`,
      confirmLabel: "Ya, ajukan"
    });

    if (!setuju) return;

    setSaving(true);

    try {
      await saveLoan({
        ...form,
        principal: quote.principal
      });
      setModal(false);
      setForm(emptyForm);
    } catch (err) {
      setError(err?.message || "Gagal mengajukan dana darurat.");
    } finally {
      setSaving(false);
    }
  };

  /* Piutang pinjaman = sisa pokok pinjaman yang masih aktif (belum lunas). */
  const piutangPinjaman = emergencyLoans
    .filter((item) => item.status === "disbursed")
    .reduce((total, item) => {
      const sisa = Number(item.remaining);
      if (Number.isFinite(sisa)) return total + Math.max(0, sisa);
      return (
        total +
        Math.max(0, Number(item.repayment || 0) - Number(item.paid || 0))
      );
    }, 0);

  return (
    <div className="anggota-page">
      {pageError && <p className="module-error">{pageError}</p>}
      <div className="dashboard-heading">
        <h1>Dana Darurat Akhir Bulan</h1>
        <p>
          Pinjaman mikro untuk kebutuhan mendesak. Dana dicairkan penuh; iuran wajib bulanan (1,5% dari pokok pinjaman aktif, minimal Rp1.000) ditagih terpisah
          dan ditampilkan transparan sebelum pengajuan disetujui.
        </p>
      </div>

      <div className="kyc-summary">
        <div className="kyc-card pending">
          <Clock size={26} />
          <div>
            <p>Menunggu Persetujuan</p>
            <strong>
              {emergencyLoans.filter((l) => l.status === "pending").length}
            </strong>
          </div>
        </div>
        <div className="kyc-card approved">
          <CheckCircle size={26} />
          <div>
            <p>Aktif / Dicairkan</p>
            <strong>
              {emergencyLoans.filter((l) => l.status === "disbursed").length}
            </strong>
          </div>
        </div>
        <div
            className="kyc-card"
            title="Sisa pokok pinjaman aktif yang belum dibayar anggota (piutang koperasi)."
          >
            <HandCoins size={26} />
            <div>
              <p>Piutang Pinjaman</p>
              <strong style={{ fontSize: "1.05rem" }}>{rupiah(piutangPinjaman)}</strong>
            </div>
          </div>
      </div>

      <div className="anggota-toolbar">
        <div className="anggota-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama, atau NIM..."
          />
        </div>

        <select
          className="anggota-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="approved">Disetujui</option>
          <option value="disbursed">Dicairkan</option>
          <option value="repaid">Lunas</option>
          <option value="rejected">Ditolak</option>
        </select>

        <button className="anggota-primary" onClick={() => setModal(true)}>
          <Plus size={19} />
          Ajukan Dana Darurat
        </button>
      </div>

      <section className="anggota-table-card">
        <div className="anggota-table-scroll">
          <table className="anggota-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Kode</th>
                <th>Pemohon</th>
                <th>Nominal</th>
                <th>Potongan</th>
                <th>Diterima</th>
                <th>Jatuh Tempo</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="anggota-empty">
                      <Inbox size={44} />
                      <h3>Belum ada pengajuan</h3>
                      <p>Pengajuan dana darurat akan tampil di sini.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td>{item.code}</td>
                    <td>{item.nama}</td>
                    <td>{rupiah(item.principal)}</td>
                    <td>{rupiah(item.adminFee)}</td>
                    <td>{rupiah(item.disbursed)}</td>
                    <td>{item.dueDateLabel}</td>
                    <td>
                      <span className={`module-status ${item.status}`}>
                        {item.statusLabel}
                      </span>
                    </td>
                    <td>
                      <div className="anggota-actions">
                        <button
                          title="Lihat detail"
                          onClick={() => setSelected(item)}
                        >
                          <Eye size={18} />
                        </button>
                        {["pending", "repaid", "rejected"].includes(item.status) && (
                          <button
                            title="Hapus pengajuan"
                            className="module-danger-icon"
                            onClick={() => removeLoan(item)}
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="anggota-table-footer">
          Menampilkan {filtered.length} dari {emergencyLoans.length} pengajuan
        </div>
      </section>

      {/* Detail */}
      {selected && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>Detail {selected.code}</h2>
              <button onClick={() => setSelected(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <div className="module-info-grid">
              <div className="module-info-item">
                <span>Pemohon</span>
                <strong>{selected.nama}</strong>
              </div>
              <div className="module-info-item">
                <span>NIM</span>
                <strong>{selected.nim}</strong>
              </div>
              <div className="module-info-item full">
                <span>Alasan Kebutuhan</span>
                <strong>{selected.purpose}</strong>
              </div>
              <div className="module-info-item full">
                <span>Rekening / E-Wallet Pencairan</span>
                <strong>{selected.account}</strong>
              </div>
              <div className="module-info-item">
                <span>Status</span>
                <strong>{selected.statusLabel}</strong>
              </div>
              <div className="module-info-item">
                <span>Pembayaran</span>
                <strong>
                  {selected.lunas
                    ? `Lunas${selected.tanggalLunas ? ` · ${selected.tanggalLunas}` : ""}`
                    : "Belum lunas"}
                </strong>
              </div>
              <div className="module-info-item">
                <span>Jatuh Tempo</span>
                <strong>{selected.dueDateLabel}</strong>
              </div>
            </div>

            <div className="module-fee-box">
              <h4>Rincian Transparan</h4>
              <div className="module-fee-row">
                <span>Nominal Pengajuan</span>
                <strong>{rupiah(selected.principal)}</strong>
              </div>
              <div className="module-fee-row">
                <span>Iuran bulanan (sebelum lunas)</span>
                <strong>Ditagih tiap bulan</strong>
              </div>
              <div className="module-fee-row">
                <span>Dana Bersih Diterima</span>
                <strong>{rupiah(selected.disbursed)}</strong>
              </div>
              <div className="module-fee-row">
                <span>Sudah Dibayar</span>
                <strong>{rupiah(selected.paid || 0)}</strong>
              </div>
              <div className="module-fee-row">
                <span>Denda Keterlambatan</span>
                <strong>{rupiah(selected.denda || 0)}</strong>
              </div>
              <div className="module-fee-row">
                <span>Denda Terbayar / Sisa Denda</span>
                <strong>
                  {rupiah(selected.dendaPaid || 0)} /{" "}
                  {rupiah(selected.dendaOutstanding || 0)}
                </strong>
              </div>
              <div className="module-fee-row">
                <span>Sisa Tagihan</span>
                <strong>{rupiah(selected.remaining ?? selected.repayment)}</strong>
              </div>
              <div className="module-fee-row total">
                <span>Total Pengembalian</span>
                <span>{rupiah(selected.repayment)}</span>
              </div>
            </div>

            {selected.status === "approved" && (
              <p className="module-hint">
                Dana belum dicairkan. Tekan Cairkan Dana untuk mentransfer pokok
                ke KoperasiPay anggota (memotong modal koperasi).
              </p>
            )}

            {selected.adminNote && (
              <p className="module-hint">Catatan admin: {selected.adminNote}</p>
            )}

            <div className="module-actions-row" style={{ marginTop: 16 }}>
              {selected.status === "pending" && (
                <>
                  <button
                    className="module-btn approve"
                    disabled={saving}
                    onClick={() => setStatus(selected, "approved")}
                  >
                    Setujui
                  </button>
                  <button
                    className="module-btn reject"
                    disabled={saving}
                    onClick={() => setStatus(selected, "rejected")}
                  >
                    Tolak
                  </button>
                </>
              )}

              {selected.status === "approved" && (
                <button
                  className="module-btn primary"
                  disabled={saving}
                  onClick={() => setStatus(selected, "disbursed")}
                >
                  Cairkan Dana
                </button>
              )}

              {selected.status === "disbursed" && (
                <button
                  className="module-btn approve"
                  disabled={saving}
                  onClick={() => setStatus(selected, "repaid")}
                >
                  Tandai Lunas
                </button>
              )}

              <button
                className="module-btn neutral"
                onClick={() => setSelected(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ajukan */}
      {modal && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>Ajukan Dana Darurat</h2>
              <button onClick={() => setModal(false)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submit}>
              <label>Mahasiswa Pemohon</label>
              <select name="userId" value={form.userId} onChange={change} required>
                <option value="">Pilih mahasiswa terverifikasi</option>
                {verifiedMembers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nama} — {item.nim}
                  </option>
                ))}
              </select>

              <label>Nominal Pengajuan (Rp{quote.min.toLocaleString("id-ID")} – Rp{quote.max.toLocaleString("id-ID")})</label>
              <input
                name="principal"
                type="number"
                min={quote.min}
                max={quote.max}
                step="1"
                inputMode="numeric"
                value={form.principal}
                onChange={change}
                required
              />

              <div className="module-fee-box">
                <h4>Rincian Otomatis</h4>
                <div className="module-fee-row">
                  <span>Nominal Pengajuan</span>
                  <strong>{rupiah(quote.principal)}</strong>
                </div>
                <div className="module-fee-row">
                  <span>Potongan di Muka (Rp0 - tanpa biaya admin)</span>
                  <strong>Ditagih tiap bulan</strong>
                </div>
                <div className="module-fee-row">
                  <span>Dana Bersih Diterima</span>
                  <strong>{rupiah(quote.disbursed)}</strong>
                </div>
                <div className="module-fee-row total">
                  <span>Total Pengembalian</span>
                  <span>{rupiah(quote.repayment)}</span>
                </div>
              </div>

              <label>Alasan Kebutuhan Mendesak</label>
              <textarea
                name="purpose"
                value={form.purpose}
                onChange={change}
                rows={3}
                placeholder="Contoh: cetak modul praktikum sebelum kiriman bulanan datang."
                required
              />

              <label>Rekening / E-Wallet Pencairan</label>
              <input
                name="account"
                value={form.account}
                onChange={change}
                placeholder="BCA 1234567890 a.n. Nama Mahasiswa"
                required
              />

              <label>Estimasi Tanggal Pengembalian</label>
              <input
                name="dueDate"
                type="date"
                value={form.dueDate}
                onChange={change}
                required
              />

              {error && <p className="module-error">{error}</p>}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setModal(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="anggota-primary"
                  disabled={saving}
                >
                  {saving ? "Menyimpan..." : "Ajukan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
