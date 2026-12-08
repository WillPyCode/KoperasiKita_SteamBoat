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
    { name: "Pesanan & Pembayaran", icon: Wallet },
    { name: "Dana Darurat", icon: FileText },
    { name: "Marketplace", icon: Store },
    { name: "Event Tenant", icon: CalendarDays },
    { name: "Audit Log", icon: ShieldCheck },
    { name: "Pengaturan", icon: Settings }
  ];

  return (
    <aside className="admin-sidebar">

      {/* LOGO KOPERASI */}

      <div className="sidebar-brand">

        <svg
          className="sidebar-logo"
          viewBox="0 0 100 115"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="sidebarGradient"
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="#00D5B8"
              />

              <stop
                offset="100%"
                stopColor="#007F78"
              />
            </linearGradient>
          </defs>

          <path
            d="M50 5 Q70 17 94 20 L94 55
               Q94 85 50 109
               Q6 85 6 55 L6 20 Q30 17 50 5Z"
            fill="url(#sidebarGradient)"
            stroke="white"
            strokeWidth="5"
          />

          <path
            d="M28 55 L44 71 L73 41"
            fill="none"
            stroke="white"
            strokeWidth="8"
            strokeLinejoin="round"
          />
        </svg>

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

