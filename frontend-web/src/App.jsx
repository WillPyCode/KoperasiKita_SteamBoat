import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate
} from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import StudentPortal from "./pages/StudentPortal";
import PublicPayment from "./pages/PublicPayment";
import PublicGroupPayment from "./pages/PublicGroupPayment";
import PublicTax from "./pages/PublicTax";
import Download from "./pages/Download";

import { KoperasiProvider } from "./context/KoperasiContext";
import { ConfirmHost } from "./components/Confirm";
import { cekLogin } from "./utils/auth";

/*
 * /mahasiswa = pintu masuk publik (form login + portal mahasiswa).
 * Jika sesi admin aktif, pengguna langsung diarahkan ke /dashboard agar URL
 * sesuai dengan halaman yang ditampilkan.
 */
function StudentEntry() {
  const navigate = useNavigate();

  if (cekLogin()) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <StudentPortal
      onAdminLogin={() => navigate("/dashboard", { replace: true })}
    />
  );
}

/* /dashboard = Dashboard admin, hanya bisa dibuka dengan sesi admin aktif. */
function AdminDashboard() {
  if (!cekLogin()) {
    return <Navigate to="/mahasiswa" replace />;
  }

  return (
    <KoperasiProvider>
      <Dashboard />
    </KoperasiProvider>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ConfirmHost />

      <Routes>
        {/* Portal mahasiswa adalah halaman utama publik. */}
        <Route
          path="/"
          element={<Navigate to="/mahasiswa" replace />}
        />

        <Route
          path="/mahasiswa"
          element={<StudentEntry />}
        />

        {/* Dashboard admin (muncul setelah login pengurus lewat /mahasiswa). */}
        <Route
          path="/dashboard"
          element={<AdminDashboard />}
        />

        <Route
          path="/bayar/:token"
          element={<PublicPayment />}
        />

        <Route
          path="/bayar-grup/:grup"
          element={<PublicGroupPayment />}
        />

        <Route
          path="/bayar-pajak/:token"
          element={<PublicTax />}
        />

        {/* Halaman unduh aplikasi Android + QR permanen */}
        <Route
          path="/download"
          element={<Download />}
        />

        {/* URL admin lama sudah dihapus: dialihkan ke pintu masuk publik. */}
        <Route
          path="/admin"
          element={<Navigate to="/mahasiswa" replace />}
        />

        <Route
          path="/admin/dashboard"
          element={<Navigate to="/mahasiswa" replace />}
        />

        <Route
          path="*"
          element={<Navigate to="/mahasiswa" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
