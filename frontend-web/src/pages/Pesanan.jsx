import { useMemo, useState } from "react";
import {
  Wallet,
  Search,
  Plus,
  Eye,
  Inbox,
  X,
  CheckCircle,
  Clock,
  RotateCcw,
  Trash2
} from "lucide-react";

import { useKoperasi } from "../context/KoperasiContext";
import { uploadFile } from "../api/client";

import "./DataAnggota.css";
import "./Modules.css";

const rupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));

const FILTERS = [
  { value: "all", label: "Semua" },
  { value: "waiting_verification", label: "Menunggu Verifikasi" },
  { value: "pending_payment", label: "Belum Bayar" },
  { value: "confirmed", label: "Dikonfirmasi" },
  { value: "completed", label: "Selesai" },
  { value: "rejected", label: "Ditolak" }
];

const emptyForm = {
  pembeliId: "",
  produkId: "",
  jumlah: "1",
  metode: "transfer",
  catatan: "",
  buktiTransferUrl: ""
};

export default function Pesanan() {
  const {
    orders,
    members,
    products,
    saveOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder
  } = useKoperasi();

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [proofInput, setProofInput] = useState("");
  const [proofFile, setProofFile] = useState(null);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const verifiedMembers = members.filter((m) => m.status === "verified");

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return orders.filter((item) => {
      const matchStatus = filter === "all" || item.status === filter;
      const matchSearch =
        !keyword ||
        item.kode.toLowerCase().includes(keyword) ||
        item.pembeli.toLowerCase().includes(keyword) ||
        item.produk.toLowerCase().includes(keyword);

      return matchStatus && matchSearch;
    });
  }, [orders, filter, search]);

  const setStatus = async (id, status) => {
    setSaving(true);
    try {
      await updateOrderStatus(id, status);
      setSelected((prev) => (prev ? { ...prev, status } : prev));
    } finally {
      setSaving(false);
    }
  };

  const removeOrder = async (item) => {
    if (!window.confirm(`Hapus pesanan ${item.kode}? Tindakan ini tidak dapat dibatalkan.`)) {
      return;
    }

    try {
      await deleteOrder(item.id);
      setSelected(null);
    } catch (err) {
      alert(err?.message || "Gagal menghapus pesanan.");
    }
  };

  const saveProof = async (e) => {
    e.preventDefault();
    if (!selected) return;

    if (!proofFile && !proofInput.trim()) {
      alert("Pilih berkas gambar atau isi URL bukti transfer.");
      return;
    }

    setSaving(true);
    try {
      let url = proofInput.trim();

      if (proofFile) {
        const uploaded = await uploadFile(proofFile);
        url = uploaded.url;
      }

      await updateOrder(selected.id, {
        metode: selected.metode,
        catatan: selected.catatan,
        buktiTransferUrl: url
      });
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              buktiTransferUrl: url,
              status:
                prev.status === "pending_payment"
                  ? "waiting_verification"
                  : prev.status
            }
          : prev
      );
      setProofInput("");
      setProofFile(null);
    } catch (err) {
      alert(err?.message || "Gagal mengunggah bukti transfer.");
    } finally {
      setSaving(false);
    }
  };

  const submitOrder = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.pembeliId || !form.produkId) {
      setError("Pilih pembeli dan produk terlebih dahulu.");
      return;
    }

    setSaving(true);

    try {
      await saveOrder({
        ...form,
        jumlah: Number(form.jumlah)
      });
      setModal(false);
      setForm(emptyForm);
    } catch (err) {
      setError(err?.message || "Gagal membuat pesanan.");
    } finally {
      setSaving(false);
    }
  };

  const change = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="anggota-page">
      <div className="dashboard-heading">
        <h1>Pesanan &amp; Pembayaran</h1>
        <p>
          Verifikasi bukti transfer/QRIS pesanan lapak kampus. Alur status:
          menunggu pembayaran → menunggu verifikasi → dikonfirmasi → selesai.
        </p>
      </div>

      <div className="kyc-summary">
        <div className="kyc-card pending">
          <Clock size={26} />
          <div>
            <p>Menunggu Verifikasi</p>
            <strong>
              {orders.filter((o) => o.status === "waiting_verification").length}
            </strong>
          </div>
        </div>
        <div className="kyc-card approved">
          <CheckCircle size={26} />
          <div>
            <p>Selesai</p>
            <strong>{orders.filter((o) => o.status === "completed").length}</strong>
          </div>
        </div>
        <div className="kyc-card rejected">
          <RotateCcw size={26} />
          <div>
            <p>Ditolak</p>
            <strong>{orders.filter((o) => o.status === "rejected").length}</strong>
          </div>
        </div>
      </div>

      <div className="anggota-toolbar">
        <div className="anggota-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, pembeli, atau produk..."
          />
        </div>

        <select
          className="anggota-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {FILTERS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <button className="anggota-primary" onClick={() => setModal(true)}>
          <Plus size={19} />
          Buat Pesanan
        </button>
      </div>

      <section className="anggota-table-card">
        <div className="anggota-table-scroll">
          <table className="anggota-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Kode</th>
                <th>Pembeli</th>
                <th>Produk</th>
                <th>Jumlah</th>
                <th>Total</th>
                <th>Metode</th>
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
                      <h3>Belum ada pesanan</h3>
                      <p>Pesanan mahasiswa akan tampil di sini.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td>{item.kode}</td>
                    <td>{item.pembeli}</td>
                    <td>{item.produk || "-"}</td>
                    <td>{item.jumlah}</td>
                    <td>{rupiah(item.total)}</td>
                    <td style={{ textTransform: "uppercase" }}>{item.metode}</td>
                    <td>
                      <span className={`module-status ${item.status}`}>
                        {item.statusLabel}
                      </span>
                    </td>
                    <td>
                      <div className="anggota-actions">
                        <button
                          title="Lihat detail"
                          onClick={() => {
                            setSelected(item);
                            setProofInput("");
                          }}
                        >
                          <Eye size={18} />
                        </button>
                        <button
                          title="Hapus pesanan"
                          className="module-danger-icon"
                          onClick={() => removeOrder(item)}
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
          Menampilkan {filtered.length} dari {orders.length} pesanan
        </div>
      </section>

      {/* Detail pesanan */}
      {selected && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>Detail Pesanan {selected.kode}</h2>
              <button onClick={() => setSelected(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <div className="module-info-grid">
              <div className="module-info-item">
                <span>Pembeli</span>
                <strong>{selected.pembeli}</strong>
              </div>
              <div className="module-info-item">
                <span>NIM</span>
                <strong>{selected.nimPembeli || "-"}</strong>
              </div>
              <div className="module-info-item">
                <span>Produk</span>
                <strong>{selected.produk || "-"}</strong>
              </div>
              <div className="module-info-item">
                <span>Lapak</span>
                <strong>{selected.lapak || "-"}</strong>
              </div>
              <div className="module-info-item">
                <span>Jumlah</span>
                <strong>{selected.jumlah}</strong>
              </div>
              <div className="module-info-item">
                <span>Total</span>
                <strong>{rupiah(selected.total)}</strong>
              </div>
              <div className="module-info-item">
                <span>Metode</span>
                <strong style={{ textTransform: "uppercase" }}>{selected.metode}</strong>
              </div>
              <div className="module-info-item">
                <span>Status</span>
                <strong>{selected.statusLabel}</strong>
              </div>
              <div className="module-info-item full">
                <span>Catatan Pembeli</span>
                <strong>{selected.catatan || "-"}</strong>
              </div>
            </div>

            {selected.metode === "transfer" ? (
              <>
                <div className="module-proof">
                  {selected.buktiTransferUrl ? (
                    <>
                      <img
                        src={selected.buktiTransferUrl}
                        alt="Bukti transfer"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                      <span>{selected.buktiTransferUrl}</span>
                    </>
                  ) : (
                    <span>Belum ada bukti transfer yang diunggah.</span>
                  )}
                </div>

                <form className="module-form" onSubmit={saveProof}>
                  <label>Unggah Bukti Transfer (JPG/PNG, maks 5 MB)</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={saving}
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  />

                  <p className="module-hint">
                    Khusus pembayaran transfer manual. QRIS dan KoperasiPay tidak
                    memerlukan bukti unggah.
                  </p>
                  <button
                    className="module-btn neutral"
                    type="submit"
                    disabled={saving || !proofFile}
                  >
                    {saving ? "Mengunggah..." : "Simpan Bukti"}
                  </button>
                </form>
              </>
            ) : (
              <p className="module-hint">
                Pembayaran {String(selected.metode).toUpperCase()} tidak
                memerlukan bukti transfer. Status pembayaran tercatat otomatis.
              </p>
            )}

            <div className="module-actions-row" style={{ marginTop: 16 }}>
              {selected.status === "pending_payment" && (
                <button
                  className="module-btn warn"
                  disabled={saving}
                  onClick={() => setStatus(selected.id, "waiting_verification")}
                >
                  Tandai Sudah Bayar
                </button>
              )}

              {selected.status === "waiting_verification" && (
                <>
                  <button
                    className="module-btn approve"
                    disabled={saving}
                    onClick={() => setStatus(selected.id, "confirmed")}
                  >
                    Konfirmasi Pembayaran
                  </button>
                  <button
                    className="module-btn reject"
                    disabled={saving}
                    onClick={() => setStatus(selected.id, "rejected")}
                  >
                    Tolak
                  </button>
                </>
              )}

              {selected.status === "confirmed" && (
                <button
                  className="module-btn primary"
                  disabled={saving}
                  onClick={() => setStatus(selected.id, "completed")}
                >
                  Tandai Selesai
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

      {/* Buat pesanan */}
      {modal && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>Buat Pesanan</h2>
              <button onClick={() => setModal(false)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submitOrder}>
              <label>Pembeli</label>
              <select name="pembeliId" value={form.pembeliId} onChange={change} required>
                <option value="">Pilih mahasiswa terverifikasi</option>
                {verifiedMembers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nama} — {item.nim}
                  </option>
                ))}
              </select>

              <label>Produk</label>
              <select name="produkId" value={form.produkId} onChange={change} required>
                <option value="">Pilih produk</option>
                {products.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nama} — {rupiah(item.harga)} ({item.lapak})
                  </option>
                ))}
              </select>

              <label>Jumlah</label>
              <input
                name="jumlah"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={form.jumlah}
                onChange={change}
                required
              />

              <label>Metode Pembayaran</label>
              <select name="metode" value={form.metode} onChange={change}>
                <option value="transfer">Transfer Bank</option>
                <option value="qris">QRIS</option>
              </select>

              <label>Catatan</label>
              <textarea
                name="catatan"
                value={form.catatan}
                onChange={change}
                rows={3}
                placeholder="Contoh: tanpa pedas, ambil di gazebo kampus."
              />

              <label>URL Bukti Transfer (opsional)</label>
              <input
                name="buktiTransferUrl"
                value={form.buktiTransferUrl}
                onChange={change}
                placeholder="https://... atau /uploads/bukti.png"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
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
                  {saving ? "Menyimpan..." : "Buat Pesanan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
