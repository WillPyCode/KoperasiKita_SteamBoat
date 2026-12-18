import { useMemo, useState } from "react";
import {
  Search,
  Inbox,
  Clock,
  CheckCircle,
  XCircle,
  Wallet
} from "lucide-react";

import { rupiah } from "../utils/format";
import { useKoperasi } from "../context/KoperasiContext";
import { konfirmasi } from "../components/Confirm";

import "./DataAnggota.css";
import "./Modules.css";

const STATUS_LABEL = {
  pending: "Menunggu",
  confirmed: "Disetujui",
  rejected: "Ditolak"
};

export default function TopUp() {
  const { topups = [], updateTopupStatus } = useKoperasi();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Semua");
  const [savingId, setSavingId] = useState(null);
  const [pageError, setPageError] = useState("");
  const [info, setInfo] = useState("");

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return topups.filter((item) => {
      const cocokStatus = filter === "Semua" || item.status === filter;
      const cocokCari =
        !keyword ||
        String(item.nama || "").toLowerCase().includes(keyword) ||
        String(item.nim || "").toLowerCase().includes(keyword) ||
        String(item.email || "").toLowerCase().includes(keyword) ||
        String(item.kode || "").toLowerCase().includes(keyword);

      return cocokStatus && cocokCari;
    });
  }, [topups, search, filter]);

  const proses = async (item, action) => {
    setPageError("");
    setInfo("");

    const setuju = await konfirmasi({
      title: action === "approve" ? "Setujui Top Up" : "Tolak Top Up",
      message:
        action === "approve"
          ? `Setujui top up ${item.kode} sebesar ${rupiah(item.nominal)} untuk ${item.nama}? Saldo akan langsung ditambahkan.`
          : `Tolak permintaan top up ${item.kode} milik ${item.nama}?`,
      confirmLabel: action === "approve" ? "Ya, setujui" : "Ya, tolak",
      danger: action === "reject"
    });

    if (!setuju) return;

    setSavingId(item.id);
    try {
      await updateTopupStatus(item.id, action);
      setInfo(
        action === "approve"
          ? `Top up ${item.kode} disetujui.`
          : `Top up ${item.kode} ditolak.`
      );
    } catch (err) {
      setPageError(err?.message || "Gagal memproses top up.");
    } finally {
      setSavingId(null);
    }
  };

  const pendingCount = topups.filter((t) => t.status === "pending").length;

  return (
    <div className="anggota-page">
      {pageError && (
        <p className="module-error" role="alert">
          {pageError}
        </p>
      )}
      {info && (
        <p className="student-info" role="status">
          {info}
        </p>
      )}

      <div className="dashboard-heading">
        <h1>Top Up Saldo</h1>
        <p>
          Riwayat top up KoperasiPay dari mahasiswa. Top up sekarang langsung
          masuk ke saldo tanpa verifikasi admin.
        </p>
      </div>

      <div className="kyc-summary">
        <div className="kyc-card pending">
          <Clock size={26} />
          <div>
            <p>Menunggu Verifikasi</p>
            <strong>{pendingCount}</strong>
          </div>
        </div>
        <div className="kyc-card approved">
          <CheckCircle size={26} />
          <div>
            <p>Disetujui</p>
            <strong>
              {topups.filter((t) => t.status === "confirmed").length}
            </strong>
          </div>
        </div>
        <div className="kyc-card rejected">
          <XCircle size={26} />
          <div>
            <p>Ditolak</p>
            <strong>
              {topups.filter((t) => t.status === "rejected").length}
            </strong>
          </div>
        </div>
      </div>

      <div className="anggota-toolbar">
        <div className="anggota-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIM, email, atau kode..."
          />
        </div>

        <select
          className="anggota-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="Semua">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="confirmed">Disetujui</option>
          <option value="rejected">Ditolak</option>
        </select>
      </div>

      <section className="anggota-table-card">
        <div className="anggota-table-scroll">
          <table className="anggota-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Kode</th>
                <th>Nama Mahasiswa</th>
                <th>NIM</th>
                <th>Email</th>
                <th>Nominal</th>
                <th>Status</th>
                <th>Diajukan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="anggota-empty">
                      <Inbox size={44} />
                      <h3>
                        {topups.length === 0
                          ? "Belum ada permintaan top up"
                          : "Data tidak ditemukan"}
                      </h3>
                      <p>
                        {topups.length === 0
                          ? "Permintaan top up mahasiswa akan muncul di sini."
                          : "Coba kata kunci atau filter lain."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td>{item.kode}</td>
                    <td>{item.nama}</td>
                    <td>{item.nim || "-"}</td>
                    <td>{item.email}</td>
                    <td>{rupiah(item.nominal)}</td>
                    <td>
                      <span className={`module-status ${item.status}`}>
                        {STATUS_LABEL[item.status] || item.status}
                      </span>
                    </td>
                    <td>{item.dibuatPada}</td>
                    <td>
                      {item.status === "pending" ? (
                        <div className="anggota-actions">
                          <button
                            title="Setujui top up"
                            disabled={savingId === item.id}
                            onClick={() => proses(item, "approve")}
                          >
                            <CheckCircle size={18} />
                          </button>
                          <button
                            title="Tolak top up"
                            className="module-danger-icon"
                            disabled={savingId === item.id}
                            onClick={() => proses(item, "reject")}
                          >
                            <XCircle size={17} />
                          </button>
                        </div>
                      ) : (
                        <Wallet size={18} />
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="anggota-table-footer">
          Menampilkan {filtered.length} dari {topups.length} permintaan top up
        </div>
      </section>
    </div>
  );
}
