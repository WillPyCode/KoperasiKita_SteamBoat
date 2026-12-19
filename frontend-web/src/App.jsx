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
 * Jika sesi admin aktif, pengguna langsung diarahkan ke /admin agar URL
 * sesuai dengan halaman yang ditampilkan.
 */
function StudentEntry() {
  const navigate = useNavigate();

  if (cekLogin()) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <StudentPortal
      onAdminLogin={() => navigate("/admin", { replace: true })}
    />
  );
}

/* /admin = Dashboard admin, hanya bisa dibuka dengan sesi admin aktif. */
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
          path="/admin"
          element={<AdminDashboard />}
        />

        {/* Alias lama diarahkan ke /admin (tanpa sesi admin -> /mahasiswa). */}
        <Route
          path="/admin/dashboard"
          element={<Navigate to="/admin" replace />}
        />

        <Route
          path="/dashboard"
          element={<Navigate to="/admin" replace />}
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

        <Route
          path="*"
          element={<Navigate to="/mahasiswa" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
