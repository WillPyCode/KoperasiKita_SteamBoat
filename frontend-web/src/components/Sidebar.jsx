import {
  House,
  Users,
  GraduationCap,
  Wallet,
  FileText,
  Store,
  CalendarDays,
  ShieldCheck,
  Settings
} from "lucide-react";

export default function Sidebar({ active, onMenuClick }) {

  const menus = [
    { name: "Dashboard", icon: House },
    { name: "Verifikasi Anggota", icon: Users },
    { name: "Master Mahasiswa", icon: GraduationCap },
    { name: "Top Up Saldo", icon: Wallet },
    { name: "Pesanan & Pembayaran", icon: Wallet },
    { name: "Dana Darurat", icon: FileText },
    { name: "Laporan Keuangan", icon: Wallet },
    { name: "Marketplace", icon: Store },
    { name: "Event Tenant", icon: CalendarDays },
    { name: "Audit Log", icon: ShieldCheck },
    { name: "Pengaturan", icon: Settings }
  ];

  return (
    <aside className="admin-sidebar">

      {/* LOGO KOPERASI */}

      <div className="sidebar-brand">

        <img
          className="sidebar-logo"
          src="/logo-mark.png"
          alt="KoperasiKita"
        />

        <div>

          <h2>KoperasiKita</h2>

          <p>
            Koperasi Mahasiswa &amp;
            <br />
            Ekosistem Kampus
          </p>

        </div>

      </div>

      {/* LABEL ADMIN */}

      <div className="sidebar-label">
        ADMIN PANEL
      </div>

      {/* MENU NAVIGASI */}

      <nav
        className="sidebar-nav"
        aria-label="Navigasi Admin"
      >

        {menus.map((menu) => {

          const Icon = menu.icon;
          const isActive = active === menu.name;

          return (
            <button
              key={menu.name}
              type="button"
              className={`sidebar-menu ${
                isActive ? "active" : ""
              }`}
              aria-label={menu.name}
              aria-current={isActive ? "page" : undefined}
              title={menu.name}
              onClick={() => onMenuClick(menu.name)}
            >

              <Icon
                size={23}
                strokeWidth={1.8}
              />

              <span>{menu.name}</span>

            </button>
          );

        })}

      </nav>

      {/* GELOMBANG BACKGROUND */}

      <svg
        className="sidebar-wave"
        viewBox="0 0 280 180"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          width: "100%",
          pointerEvents: "none"
        }}
      >

        <path
          d="M-2 80
             C70 35 95 130 180 60
             S250 10 282 25
             V182 H-2 Z"
          fill="#208C8B"
          opacity="0.65"
        />

        <path
          d="M-2 110
             C65 70 110 155 190 90
             S250 55 282 60
             V182 H-2 Z"
          fill="#38B4AB"
          opacity="0.45"
        />

      </svg>

    </aside>
  );
}

