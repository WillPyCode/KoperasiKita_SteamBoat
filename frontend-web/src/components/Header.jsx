import { useState } from "react";
import {
  Bell,
  UserRound,
  ChevronDown,
  LogOut,
  Inbox
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { useKoperasi } from "../context/KoperasiContext";
import { clearAdminSession } from "../utils/auth";

export default function Header() {

  /* DATA PROFIL DARI CONTEXT */

  const {
    profile,
    tambahLog,
    members,
    orders,
    emergencyLoans,
    eventTenants
  } = useKoperasi();

  /* STATE HEADER */

  const [showProfile, setShowProfile] =
    useState(false);

  const [showNotification, setShowNotification] =
    useState(false);

  const navigate = useNavigate();

  /* LOGOUT ADMIN */

  const handleLogout = () => {

    /* AUDIT LOG LOGOUT */

    tambahLog({
      modul: "Autentikasi",

      aktivitas: "Logout Admin",

      keterangan:
        `Admin ${profile.nama} ` +
        `keluar dari sistem KoperasiKita.`,

      status: "Berhasil"
    });

    /* HAPUS SESSION LOGIN */

    clearAdminSession();

    setShowProfile(false);
    setShowNotification(false);

    /* KEMBALI KE HALAMAN LOGIN TERPADU (/mahasiswa) */

    window.dispatchEvent(new Event("koperasi-session-change"));

    navigate("/mahasiswa", { replace: true });
  };

  /* NOTIFIKASI NYATA DARI DATA PERSETUJUAN */

  const notifications = [
    ...(members || [])
      .filter((item) => item.status === "pending")
      .map((item) => ({
        id: `member-${item.id}`,
        title: "Pendaftaran anggota baru",
        message: `${item.nama} (${item.nim}) menunggu ACC Humas.`,
        menu: "Verifikasi Anggota"
      })),
    ...(orders || [])
      .filter((item) => item.status === "waiting_verification")
      .map((item) => ({
        id: `order-${item.id}`,
        title: "Bukti pembayaran baru",
        message: `${item.kode} dari ${item.pembeli} menunggu verifikasi.`,
        menu: "Pesanan & Pembayaran"
      })),
    ...(emergencyLoans || [])
      .filter((item) => item.status === "pending")
      .map((item) => ({
        id: `loan-${item.id}`,
        title: "Pengajuan dana darurat",
        message: `${item.nama} mengajukan ${new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0
        }).format(item.principal)}.`,
        menu: "Dana Darurat"
      })),
    ...(eventTenants || [])
      .filter((item) => item.status === "pending")
      .map((item) => ({
        id: `tenant-${item.id}`,
        title: "Pendaftaran tenant event",
        message: `${item.nama} — ${item.boothName}.`,
        menu: "Event Tenant"
      }))
  ].slice(0, 8);

  const openNotification = (item) => {
    setShowNotification(false);
    window.dispatchEvent(
      new CustomEvent("koperasi:navigate", { detail: item.menu })
    );
  };

  return (
    <header className="admin-header">

      <div className="header-actions">

        {/* NOTIFIKASI */}

        <div className="header-wrapper">

          <button
            className="notification-button"
            aria-label="Notifikasi"
            aria-expanded={showNotification}
            onClick={() => {
              setShowNotification((prev) => !prev);
              setShowProfile(false);
            }}
          >
            <Bell size={23} />
            {notifications.length > 0 && (
              <span className="notification-badge">
                {notifications.length > 9 ? "9+" : notifications.length}
              </span>
            )}
          </button>

          {showNotification && (

            <div className="notification-dropdown">

              <h4>Notifikasi</h4>

              {notifications.length === 0 ? (
                <div className="notification-empty">
                  <Inbox size={30} />
                  <p>Belum ada notifikasi</p>
                </div>
              ) : (
                <div className="notification-list">
                  {notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="notification-list-item"
                      onClick={() => openNotification(item)}
                    >
                      <strong>{item.title}</strong>
                      <span>{item.message}</span>
                    </button>
                  ))}
                </div>
              )}

            </div>

          )}

        </div>

        <div className="header-divider" />

        {/* PROFIL ADMIN */}

        <div className="header-wrapper">

          <button
            className="admin-profile"
            aria-label="Profil Admin"
            aria-expanded={showProfile}
            onClick={() => {
              setShowProfile((prev) => !prev);
              setShowNotification(false);
            }}
          >

            <div className="profile-avatar">

              <UserRound size={25} fill="white" />

            </div>

            {/* NAMA DAN PERAN OTOMATIS */}

            <div className="profile-info">

              <strong>
                {profile.nama}
              </strong>

              <span>
                {profile.role}
              </span>

            </div>

            <ChevronDown size={19} />

          </button>

          {/* DROPDOWN PROFIL */}

          {showProfile && (

            <div className="profile-dropdown">

              <div className="dropdown-info">

                <strong>
                  {profile.nama}
                </strong>

                <p>
                  {profile.email}
                </p>

              </div>

              <button onClick={handleLogout}>

                <LogOut size={18} />

                Keluar

              </button>

            </div>

          )}

        </div>

      </div>

    </header>
  );
}