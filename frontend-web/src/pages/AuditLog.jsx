import { useState } from "react";
import {
  Activity,
  CalendarDays,
  ShieldCheck,
  Search,
  Download,
  RotateCcw,
  Inbox,
  Eye,
  X,
  Trash2
} from "lucide-react";

import { formatWaktu } from "../utils/format";
import { labelAktivitas } from "../utils/aktivitas";

import { useKoperasi } from "../context/KoperasiContext";
import { konfirmasi } from "../components/Confirm";

import "./AuditLog.css";

const MODUL_LABEL = {
  pengguna: "Anggota",
  mahasiswa_induk: "Master Mahasiswa",
  lapak: "Marketplace",
  produk_marketplace: "Marketplace",
  pesanan_marketplace: "Pesanan",
  acara_kampus: "Event",
  tenant_event: "Event",
  pinjaman_darurat: "Dana Darurat",
  pengaturan_sistem: "Pengaturan",
  uploads: "Uploads",
  log_aktivitas: "Sistem",
  Autentikasi: "Autentikasi",
  Pengaturan: "Pengaturan",
  Keamanan: "Keamanan",
  Sistem: "Sistem"
};

const labelModul = (nilai) => MODUL_LABEL[nilai] || "Sistem";

const modules = [
  "Autentikasi",
  "Anggota",
  "Master Mahasiswa",
  "Marketplace",
  "Pesanan",
  "Event",
  "Dana Darurat",
  "Pengaturan",
  "Uploads",
  "Keamanan",
  "Sistem"
];

/* FORMAT TANGGAL DAN WAKTU */



const tanggalLokal = (value) =>
  new Date(value).toLocaleDateString("en-CA");

/* KARTU RINGKASAN */

function AuditCard({ title, value, icon: Icon, color }) {
  return (
    <div className={`summary-card ${color}`}>

      <div className="summary-icon">
        <Icon size={31} strokeWidth={1.9} />
      </div>

      <div className="summary-info">
        <h3>{title}</h3>
        <strong>{value}</strong>
      </div>

    </div>
  );
}

/* HALAMAN AUDIT LOG */

export default function AuditLog() {

  /* DATA TERHUBUNG DENGAN CONTEXT */

  const { logs, deleteLogs, clearLogs } = useKoperasi();

  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [checkedIds, setCheckedIds] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [moduleFilter, setModuleFilter] =
    useState("Semua");

  const [dateFilter, setDateFilter] =
    useState("");

  const [selected, setSelected] = useState(null);

  /* RINGKASAN AKTIVITAS */

  const today = tanggalLokal(new Date());

  const aktivitasHariIni = logs.filter(
    (item) => tanggalLokal(item.waktu) === today
  );

  /* FILTER AKTIVITAS */

  const filteredLogs = logs.filter((item) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      item.id,
      item.admin,
      labelModul(item.modul),
      labelAktivitas(item.aktivitas),
      item.keterangan
    ].join(" ").toLowerCase().includes(keyword);

    const matchesModule =
      moduleFilter === "Semua" ||
      labelModul(item.modul) === moduleFilter;

    const matchesDate =
      !dateFilter ||
      tanggalLokal(item.waktu) === dateFilter;

    return (
      matchesSearch &&
      matchesModule &&
      matchesDate
    );
  });

  /* RESET FILTER */

  const resetFilter = () => {
    setSearch("");
    setModuleFilter("Semua");
    setDateFilter("");
  };

  const idLog = (item) => item.numericId ?? item.id;

  const semuaTerpilih =
    filteredLogs.length > 0 &&
    filteredLogs.every((item) => checkedIds.includes(idLog(item)));

  const togglePilih = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const togglePilihSemua = () => {
    const ids = filteredLogs.map(idLog);

    if (semuaTerpilih) {
      setCheckedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setCheckedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const hapusTerpilih = async () => {
    const ids = checkedIds.filter((id) =>
      logs.some((item) => idLog(item) === id)
    );

    if (ids.length === 0) return;

    const setuju = await konfirmasi({
      title: "Hapus Audit Log Terpilih",
      message: `Hapus ${ids.length} log aktivitas yang dipilih? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, hapus"
    });
    if (!setuju) return;

    setError("");
    setDeleting(true);

    try {
      await deleteLogs(ids);
      setCheckedIds([]);
      if (selected && ids.includes(idLog(selected))) {
        setSelected(null);
      }
    } catch (err) {
      setError(err?.message || "Gagal menghapus log terpilih.");
    } finally {
      setDeleting(false);
    }
  };

  const hapusSemuaLog = async () => {
    if (logs.length === 0) return;
    const setuju = await konfirmasi({
      title: "Hapus Semua Audit Log",
      message: `Hapus seluruh ${logs.length} log aktivitas? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, hapus semua"
    });
    if (!setuju) return;
    setError("");
    setClearing(true);
    try {
      await clearLogs();
      setCheckedIds([]);
      setSelected(null);
    } catch (err) {
      setError(err?.message || "Gagal menghapus semua log.");
    } finally {
      setClearing(false);
    }
  };

  /* EXPORT CSV */

  const exportLog = () => {
    if (filteredLogs.length === 0) return;

    const headers = [
      "ID Log",
      "Tanggal/Waktu",
      "Admin",
      "Role",
      "Jenis",
      "Aktivitas",
      "Keterangan"
    ];

    const rows = filteredLogs.map((item) => [
      item.id,
      formatWaktu(item.waktu),
      item.admin,
      item.role,
      labelModul(item.modul),
      labelAktivitas(item.aktivitas),
      item.keterangan
    ]);

    const escapeCSV = (value) => {
      let text = String(value ?? "");

      if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [headers, ...rows]
      .map((row) =>
        row.map(escapeCSV).join(",")
      )
      .join("\r\n");

    const blob = new Blob(
      ["\uFEFF", csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Audit-Log-KoperasiKita.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  return (
    <div className="audit-page">

      {/* JUDUL HALAMAN */}

      <div className="dashboard-heading">
        <h1>Audit Log</h1>

        <p>
          Pantau riwayat aktivitas dan perubahan
          dalam sistem koperasi.
        </p>
      </div>

      {/* KARTU RINGKASAN */}

      <div className="summary-grid">

        <AuditCard
          title="Total Aktivitas"
          value={logs.length}
          icon={Activity}
          color="green"
        />

        <AuditCard
          title="Aktivitas Hari Ini"
          value={aktivitasHariIni.length}
          icon={CalendarDays}
          color="purple"
        />

      </div>

      {/* SEARCH DAN FILTER */}

      <div className="audit-toolbar">

        <div className="audit-search">

          <Search size={19} />

          <input
            placeholder="Cari nama, jenis, atau aktivitas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

        </div>

        <select
          className="audit-filter"
          value={moduleFilter}
          onChange={(e) =>
            setModuleFilter(e.target.value)
          }
        >
          <option value="Semua">Semua Jenis</option>

          {modules.map((item) => (
            <option key={item}>{item}</option>
          ))}

        </select>

      </div>

      {/* FILTER TANGGAL DAN EXPORT */}

      <div className="audit-toolbar">

        <input
          className="audit-date"
          type="date"
          aria-label="Filter tanggal aktivitas"
          value={dateFilter}
          onChange={(e) =>
            setDateFilter(e.target.value)
          }
        />

        <button
          className="audit-reset"
          onClick={resetFilter}
        >
          <RotateCcw size={17} />
          Reset
        </button>

        <div className="audit-spacer" />

        <button
          className="audit-primary"
          onClick={exportLog}
          disabled={filteredLogs.length === 0}
          title={
            filteredLogs.length === 0
              ? "Belum ada aktivitas untuk diekspor."
              : "Ekspor log yang sedang ditampilkan"
          }
        >
          <Download size={18} />
          Export Log
        </button>

        <button
          className="audit-danger"
          onClick={hapusTerpilih}
          disabled={checkedIds.length === 0 || deleting}
          title={
            checkedIds.length === 0
              ? "Centang log yang ingin dihapus."
              : `Hapus ${checkedIds.length} log yang dipilih`
          }
        >
          <Trash2 size={17} />
          {deleting ? "Menghapus..." : `Hapus Terpilih (${checkedIds.length})`}
        </button>

        <button
          className="audit-danger"
          onClick={hapusSemuaLog}
          disabled={logs.length === 0 || clearing}
          title={
            logs.length === 0
              ? "Belum ada log untuk dihapus."
              : "Hapus semua audit log"
          }
        >
          <Trash2 size={17} />
          {clearing ? "Menghapus..." : "Hapus Semua"}
        </button>

      </div>

      {error && <p className="audit-error" role="alert">{error}</p>}

      {/* TABEL AUDIT LOG */}

      <section className="audit-table-card">

        <div className="audit-heading">
          <ShieldCheck size={24} />
          <h2>Riwayat Aktivitas Sistem</h2>
        </div>

        <div className="audit-table-scroll">

          <table className="audit-table">

            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal/Waktu</th>
                <th>Admin</th>
                <th>Jenis</th>
                <th>Aktivitas</th>
                <th>Status</th>
                <th className="audit-action-head">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua log yang ditampilkan"
                    checked={semuaTerpilih}
                    onChange={togglePilihSemua}
                    disabled={filteredLogs.length === 0}
                  />
                  Aksi
                </th>
              </tr>
            </thead>

            <tbody>

              {filteredLogs.length === 0 ? (

                <tr>
                  <td colSpan={7}>

                    <div className="audit-empty">

                      <Inbox
                        size={44}
                        strokeWidth={1.5}
                      />

                      <h3>
                        {logs.length === 0
                          ? "Belum ada aktivitas"
                          : "Aktivitas tidak ditemukan"}
                      </h3>

                      <p>
                        {logs.length === 0
                          ? "Riwayat aktivitas sistem akan muncul di sini."
                          : "Coba gunakan pencarian atau filter lainnya."}
                      </p>

                    </div>

                  </td>
                </tr>

              ) : (

                filteredLogs.map((item, index) => (

                  <tr key={item.id}>

                    <td>{index + 1}</td>

                    <td>
                      {formatWaktu(item.waktu)}
                    </td>

                    <td>{item.admin}</td>

                    <td>{labelModul(item.modul)}</td>

                    <td>{labelAktivitas(item.aktivitas)}</td>

                    <td>
                      <span
                        className={`audit-status ${
                          item.status.toLowerCase()
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td>
                      <div className="audit-actions">
                        <button
                          className="audit-detail-button"
                          title="Lihat Detail"
                          aria-label="Lihat detail aktivitas"
                          onClick={() => setSelected(item)}
                        >
                          <Eye size={18} />
                        </button>
                        <input
                          type="checkbox"
                          className="audit-checkbox"
                          aria-label={`Pilih log ${labelAktivitas(item.aktivitas)}`}
                          checked={checkedIds.includes(idLog(item))}
                          onChange={() => togglePilih(idLog(item))}
                        />
                      </div>
                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        <div className="audit-footer">
          Menampilkan {filteredLogs.length} dari{" "}
          {logs.length} aktivitas
        </div>

      </section>

      {/* MODAL DETAIL */}

      {selected && (

        <div className="audit-overlay">

          <div
            className="audit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-modal-title"
          >

            <div className="audit-modal-header">

              <h2 id="audit-modal-title">
                Detail Aktivitas
              </h2>

              <button
                aria-label="Tutup"
                onClick={() => setSelected(null)}
              >
                <X size={23} />
              </button>

            </div>

            <div className="audit-detail-icon">
              <ShieldCheck size={36} />
            </div>

            <h3 className="audit-detail-title">
              {labelAktivitas(selected.aktivitas)}
            </h3>

            <div className="audit-detail-list">

              {[
                ["ID Log", selected.id],
                ["Tanggal/Waktu", formatWaktu(selected.waktu)],
                ["Admin", selected.admin],
                ["Role", selected.role],
                ["Jenis", labelModul(selected.modul)],
                ["Aktivitas", labelAktivitas(selected.aktivitas)],
                ["Keterangan", selected.keterangan]
              ].map(([label, value]) => (

                <div key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>

              ))}

            </div>

            <button
              className="audit-primary audit-close"
              onClick={() => setSelected(null)}
            >
              Tutup
            </button>

          </div>

        </div>

      )}

    </div>
  );
}