import { useEffect, useState } from "react";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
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
 * Satu pintu masuk untuk mahasiswa dan pengurus/admin di /mahasiswa:
 * - Jika sesi admin aktif, tampilkan Dashboard admin.
 * - Selain itu, tampilkan portal mahasiswa; form login yang sama otomatis
 *   mendeteksi akun admin dan mengarahkannya ke Dashboard.
 */
function PortalEntry() {
  const [adminMode, setAdminMode] = useState(() => cekLogin());

  useEffect(() => {
    const sinkron = () => setAdminMode(cekLogin());
    window.addEventListener("koperasi-session-change", sinkron);
    return () => window.removeEventListener("koperasi-session-change", sinkron);
  }, []);

  if (adminMode) {
    return (
      <KoperasiProvider>
        <Dashboard />
      </KoperasiProvider>
    );
  }

  return (
    <StudentPortal
      onAdminLogin={() => {
        if (window.location.hash) {
          window.history.replaceState(null, "", "/mahasiswa");
        }
        setAdminMode(true);
      }}
    />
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
          element={<PortalEntry />}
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

        {/* URL admin lama sudah dihapus: login admin lewat /mahasiswa. */}
        <Route
          path="/admin"
          element={<Navigate to="/mahasiswa" replace />}
        />

        <Route
          path="/admin/dashboard"
          element={<Navigate to="/mahasiswa" replace />}
        />

        <Route
          path="/dashboard"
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
