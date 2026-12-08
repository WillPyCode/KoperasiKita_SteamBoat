import { useState } from "react";
import {
  Activity,
  CalendarDays,
  CheckCircle,
  ShieldAlert,
  ShieldCheck,
  Search,
  Download,
  RotateCcw,
  Inbox,
  Eye,
  X
} from "lucide-react";

import { useKoperasi } from "../context/KoperasiContext";

import "./AuditLog.css";

const modules = [
  "pengguna",
  "master_students",
  "lapak",
  "produk_marketplace",
  "pesanan_marketplace",
  "events",
  "event_tenants",
  "emergency_loans",
  "pengaturan_sistem",
  "Sistem"
];

/* FORMAT TANGGAL DAN WAKTU */

const formatWaktu = (value) =>
  new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });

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

  const { logs, refresh } = useKoperasi();

  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] =
    useState("Semua");

  const [statusFilter, setStatusFilter] =
    useState("Semua");

  const [dateFilter, setDateFilter] =
    useState("");

  const [selected, setSelected] = useState(null);

  /* RINGKASAN AKTIVITAS */

  const today = tanggalLokal(new Date());

  const aktivitasHariIni = logs.filter(
    (item) => tanggalLokal(item.waktu) === today
  );

  const berhasil = logs.filter(
    (item) => item.status === "Berhasil"
  );

  const gagal = logs.filter(
    (item) => item.status === "Gagal"
  );

  /* FILTER AKTIVITAS */

  const filteredLogs = logs.filter((item) => {
    const keyword = search.trim().toLowerCase();

    const matchesSearch = [
      item.id,
      item.admin,
      item.modul,
      item.aktivitas,
      item.keterangan
    ].join(" ").toLowerCase().includes(keyword);

    const matchesModule =
      moduleFilter === "Semua" ||
      item.modul === moduleFilter;

    const matchesStatus =
      statusFilter === "Semua" ||
      item.status === statusFilter;

    const matchesDate =
      !dateFilter ||
      tanggalLokal(item.waktu) === dateFilter;

    return (
      matchesSearch &&
      matchesModule &&
      matchesStatus &&
      matchesDate
    );
  });

  /* RESET FILTER */

  const resetFilter = () => {
    setSearch("");
    setModuleFilter("Semua");
    setStatusFilter("Semua");
    setDateFilter("");
  };

  /* MUAT ULANG LOG DARI SERVER */

  const handleRefresh = async () => {
    try {
      await refresh();
    } catch {
      /* error sudah ditangani context */
    }
  };

  /* EXPORT CSV */

  const exportLog = () => {
    if (filteredLogs.length === 0) {
      alert("Belum ada aktivitas untuk diexport.");
      return;
    }

    const headers = [
      "ID Log",
      "Waktu",
      "Admin",
      "Role",
      "Modul",
      "Aktivitas",
      "Status",
      "Keterangan"
    ];

    const rows = filteredLogs.map((item) => [
      item.id,
      formatWaktu(item.waktu),
      item.admin,
      item.role,
      item.modul,
      item.aktivitas,
      item.status,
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

        <AuditCard
          title="Aktivitas Berhasil"
          value={berhasil.length}
          icon={CheckCircle}
          color="green"
        />

        <AuditCard
          title="Aktivitas Gagal"
          value={gagal.length}
          icon={ShieldAlert}
          color="red"
        />

      </div>

      {/* SEARCH DAN FILTER */}

      <div className="audit-toolbar">

        <div className="audit-search">

          <Search size={19} />

          <input
            placeholder="Cari admin, modul, atau aktivitas..."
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
          <option value="Semua">Semua Modul</option>

          {modules.map((item) => (
            <option key={item}>{item}</option>
          ))}

        </select>

        <select
          className="audit-filter"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value)
          }
        >
          <option value="Semua">Semua Status</option>
          <option>Berhasil</option>
          <option>Gagal</option>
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
          className="audit-outline"
          onClick={handleRefresh}
        >
          <RotateCcw size={18} />
          Muat Ulang Log
        </button>

        <button
          className="audit-primary"
          onClick={exportLog}
        >
          <Download size={18} />
          Export Log
        </button>

      </div>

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
                <th>Waktu</th>
                <th>Admin</th>
                <th>Modul</th>
                <th>Aktivitas</th>
                <th>Status</th>
                <th>Aksi</th>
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

                    <td>{item.modul}</td>

                    <td>{item.aktivitas}</td>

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
                      <button
                        className="audit-detail-button"
                        title="Lihat Detail"
                        aria-label="Lihat detail aktivitas"
                        onClick={() => setSelected(item)}
                      >
                        <Eye size={18} />
                      </button>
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
              {selected.aktivitas}
            </h3>

            <div className="audit-detail-list">

              {[
                ["ID Log", selected.id],
                ["Waktu", formatWaktu(selected.waktu)],
                ["Admin", selected.admin],
                ["Role", selected.role],
                ["Modul", selected.modul],
                ["Aktivitas", selected.aktivitas],
                ["Status", selected.status],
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