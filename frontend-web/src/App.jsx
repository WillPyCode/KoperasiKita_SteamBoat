import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import StudentPortal from "./pages/StudentPortal";
import PublicPayment from "./pages/PublicPayment";
import PublicGroupPayment from "./pages/PublicGroupPayment";
import PublicTax from "./pages/PublicTax";
import Download from "./pages/Download";

import {
  KoperasiProvider
} from "./context/KoperasiContext";

import { ConfirmHost } from "./components/Confirm";

import { cekLogin } from "./utils/auth";

/* PROTEKSI HALAMAN ADMIN */

function ProtectedRoute({ children }) {

  return cekLogin()
    ? children
    : <Navigate to="/admin" replace />;

}

/* JIKA SUDAH LOGIN, /admin LANGSUNG KE DASHBOARD */

function AdminEntry() {

  return cekLogin()
    ? <Navigate to="/admin/dashboard" replace />
    : <Login />;

}

/* HALAMAN UTAMA */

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
          element={<StudentPortal />}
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

        {/* Area admin hanya lewat /admin. */}
        <Route
          path="/admin"
          element={<AdminEntry />}
        />

        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute>

              <KoperasiProvider>

                <Dashboard />

              </KoperasiProvider>

            </ProtectedRoute>
          }
        />

        {/* Alias lama agar tautan /dashboard tidak rusak. */}
        <Route
          path="/dashboard"
          element={<Navigate to="/admin/dashboard" replace />}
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
