import { useState, useEffect } from "react";

import {
  Users,
  Store,
  Package,
  Wallet,
  List,
  Hourglass,
  Clock,
  ArrowRight,
  Inbox,
  FileText,
  CalendarDays,
  HandCoins
} from "lucide-react";

import { rupiah } from "../utils/format";
import { labelAktivitas } from "../utils/aktivitas";

import Sidebar from "../components/Sidebar";
import Header from "../components/Header";

import DataAnggota from "./DataAnggota";
import MasterMahasiswa from "./MasterMahasiswa";
import Pesanan from "./Pesanan";
import TopUp from "./TopUp";
import DanaDarurat from "./DanaDarurat";
import LaporanKeuangan from "./LaporanKeuangan";
import Marketplace from "./Marketplace";
import EventTenant from "./EventTenant";
import AuditLog from "./AuditLog";
import Pengaturan from "./Pengaturan";

import { useKoperasi } from "../context/KoperasiContext";

import "./Dashboard.css";

/* FORMAT RUPIAH */



/* FORMAT WAKTU */



/* DAFTAR HALAMAN ADMIN */

const adminPages = [
  { name: "Verifikasi Anggota", component: DataAnggota },
  { name: "Master Mahasiswa", component: MasterMahasiswa },
  { name: "Top Up Saldo", component: TopUp },
  { name: "Pesanan & Pembayaran", component: Pesanan },
  { name: "Dana Darurat", component: DanaDarurat },
  { name: "Laporan Keuangan", component: LaporanKeuangan },
  { name: "Marketplace", component: Marketplace },
  { name: "Event Tenant", component: EventTenant },
  { name: "Audit Log", component: AuditLog },
  { name: "Pengaturan", component: Pengaturan }
];

/* KARTU RINGKASAN */

function SummaryCard({ title, value, icon: Icon, color }) {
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

/* KOMPONEN TABEL DASHBOARD */

function DashboardTable({
  title,
  icon: Icon,
  columns,
  rows = [],
  message,
  description,
  onViewAll
}) {
  return (
    <section className="dashboard-table-card">
      <div className="table-card-heading">
        <div className="table-title">
          <Icon size={25} />
          <h2>{title}</h2>
        </div>

        <button className="view-all" onClick={onViewAll}>
          Lihat Semua
          <ArrowRight size={17} />
        </button>
      </div>

      <div className="table-scroll">
        <table className="admin-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <div className="empty-state">
                    <Inbox size={38} strokeWidth={1.5} />
                    <h3>{message}</h3>
                    <p>{description}</p>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="dashboard-data-row">
                  {row.cells.map((cell, index) => (
                    <td key={index}>{cell}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* HALAMAN UTAMA ADMIN */

export default function Dashboard() {
  const [activeMenu, setActiveMenu] = useState("Dashboard");

  /* Judul tab browser khusus panel admin. */
  useEffect(() => {
    const sebelumnya = document.title;
    document.title = "KoperasiKita - Admin Panel";
    return () => {
      document.title = sebelumnya;
    };
  }, []);

  const {
    members,
    orders,
    emergencyLoans,
    eventTenants,
    topups,
    products,
    lapaks,
    logs,
    stats,
    error
  } = useKoperasi();

  const handleMenuClick = (name) => {
    setActiveMenu(name);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const handleNavigate = (event) => {
      if (event?.detail) {
        setActiveMenu(event.detail);
        window.scrollTo(0, 0);
      }
    };

    window.addEventListener("koperasi:navigate", handleNavigate);
    return () => window.removeEventListener("koperasi:navigate", handleNavigate);
  }, []);

  /* AKTIVITAS TERBARU */

  const aktivitasRows = (logs || []).slice(0, 5).map((item, index) => ({
    id: item.id,
    cells: [index + 1, item.admin, labelAktivitas(item.aktivitas)]
  }));

  /* MENUNGGU PERSETUJUAN */

  const pendingItems = [
    ...(members || [])
      .filter((item) => item.status === "pending")
      .map((item) => ({
        id: `member-${item.id}`,
        jenis: "Verifikasi Anggota",
        nama: item.nama,
        nominal: "-",
        menu: "Verifikasi Anggota"
      })),

    ...(topups || [])
      .filter((item) => item.status === "pending")
      .map((item) => ({
        id: `topup-${item.id}`,
        jenis: "Top Up Saldo",
        nama: item.nama,
        nominal: rupiah(item.nominal),
        menu: "Top Up Saldo"
      })),

    ...(emergencyLoans || [])
      .filter((item) => item.status === "pending")
      .map((item) => ({
        id: `loan-${item.id}`,
        jenis: "Dana Darurat",
        nama: item.nama,
        nominal: rupiah(item.principal),
        menu: "Dana Darurat"
      })),

    ...(eventTenants || [])
      .filter((item) => item.status === "pending")
      .map((item) => ({
        id: `tenant-${item.id}`,
        jenis: "Event Tenant",
        nama: item.nama,
        nominal: "-",
        menu: "Event Tenant"
      }))
  ];

  const pendingRows = pendingItems.slice(0, 5).map((item, index) => ({
    id: item.id,
    cells: [
      index + 1,
      item.jenis,
      item.nama,
      item.nominal,
      <button
        key="review"
        className="dashboard-review"
        onClick={() => handleMenuClick(item.menu)}
      >
        Tinjau
      </button>
    ]
  }));

  /* PESANAN TERBARU */

  const transaksiRows = (orders || []).slice(0, 5).map((item, index) => ({
    id: item.id,
    cells: [
      index + 1,
      item.kode,
      item.pembeli,
      item.produk || "-",
      rupiah(item.total),
      <span
        key="status"
        className={`dashboard-status ${String(item.status).toLowerCase()}`}
      >
        {item.statusLabel}
      </span>
    ]
  }));

  return (
    <div className="admin-layout">
      <Sidebar active={activeMenu} onMenuClick={handleMenuClick} />

      <div className="admin-main">
        <Header />

        <main className="dashboard-content">
          {error && (
            <p className="module-error" role="alert">
              {error}
            </p>
          )}

          {activeMenu === "Dashboard" && (
            <>
              <div className="dashboard-heading">
                <h1>Dashboard Admin</h1>
                <p>
                  Ringkasan ekosistem koperasi mahasiswa: keanggotaan,
                  marketplace, event, dan dana darurat.
                </p>
              </div>

              <div className="summary-grid">
                <SummaryCard
                  title="Anggota Terverifikasi"
                  value={stats?.totalMembers ?? members.length}
                  icon={Users}
                  color="green"
                />

                <SummaryCard
                  title="Lapak Aktif"
                  value={stats?.totalLapaks ?? lapaks.length}
                  icon={Store}
                  color="purple"
                />

                <SummaryCard
                  title="Produk & Jasa"
                  value={stats?.totalProducts ?? products.length}
                  icon={Package}
                  color="green"
                />

                <SummaryCard
                  title="Modal Koperasi"
                  value={rupiah(stats?.modalKoperasi ?? 0)}
                  icon={Wallet}
                  color="green"
                />

                <SummaryCard
                  title="Piutang Pinjaman"
                  value={rupiah(stats?.piutangPinjaman ?? 0)}
                  icon={HandCoins}
                  color="purple"
                />

                <SummaryCard
                  title="Menunggu Verifikasi"
                  value={
                    (stats?.pendingMembers || 0) +
                    (stats?.pendingTenants || 0) +
                    (stats?.pendingLoans || 0)
                  }
                  icon={Wallet}
                  color="purple"
                />
              </div>

              <div className="dashboard-middle-grid">
                <DashboardTable
                  title="Aktivitas Terbaru"
                  icon={List}
                  columns={["No", "Nama", "Aktivitas"]}
                  rows={aktivitasRows}
                  message="Belum ada aktivitas"
                  description="Aktivitas akan muncul di sini setelah ada data."
                  onViewAll={() => handleMenuClick("Audit Log")}
                />

                <DashboardTable
                  title="Menunggu Persetujuan"
                  icon={Hourglass}
                  columns={["No", "Jenis Pengajuan", "Nama", "Nominal", "Aksi"]}
                  rows={pendingRows}
                  message="Belum ada pengajuan"
                  description="Pengajuan yang menunggu persetujuan akan muncul di sini."
                  onViewAll={() => handleMenuClick("Menunggu Persetujuan")}
                />
              </div>

              <DashboardTable
                title="Pesanan Terbaru"
                icon={Clock}
                columns={[
                  "No",
                  "Kode",
                  "Pembeli",
                  "Produk",
                  "Nominal",
                  "Status"
                ]}
                rows={transaksiRows}
                message="Belum ada pesanan"
                description="Riwayat pesanan marketplace akan muncul di sini."
                onViewAll={() => handleMenuClick("Pesanan & Pembayaran")}
              />
            </>
          )}

          {adminPages.map((page) => {
            const Page = page.component;

            return (
              <div key={page.name} hidden={activeMenu !== page.name}>
                <Page />
              </div>
            );
          })}

          {activeMenu === "Menunggu Persetujuan" && (
            <>
              <div className="dashboard-heading">
                <h1>Menunggu Persetujuan</h1>
                <p>Pilih jenis pengajuan yang ingin ditinjau.</p>
              </div>

              <div className="summary-grid">
                {[
                  {
                    name: "Verifikasi Anggota",
                    menu: "Verifikasi Anggota",
                    icon: Users,
                    count: stats?.pendingMembers || 0
                  },
                  {
                    name: "Bukti Pembayaran",
                    menu: "Pesanan & Pembayaran",
                    icon: Wallet,
                    count: stats?.pendingOrders || 0
                  },
                  {
                    name: "Dana Darurat",
                    menu: "Dana Darurat",
                    icon: FileText,
                    count: stats?.pendingLoans || 0
                  },
                  {
                    name: "Event Tenant",
                    menu: "Event Tenant",
                    icon: CalendarDays,
                    count: stats?.pendingTenants || 0
                  }
                ].map((item) => {
                  const Icon = item.icon;

                  return (
                    <button
                      key={item.name}
                      className="approval-card"
                      onClick={() => handleMenuClick(item.menu)}
                    >
                      <div className="approval-icon">
                        <Icon size={28} />
                      </div>

                      <div className="approval-info">
                        <strong>{item.name}</strong>
                        <p>{item.count} pengajuan</p>
                      </div>

                      <ArrowRight size={19} />
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
