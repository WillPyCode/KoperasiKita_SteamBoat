import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

import { apiRequest, clearSession, subscribeChanges } from "../api/client";

/* =========================================================
   CONTEXT ADMIN KOPERASI — KONSEP TERBARU
   Semua data berasal dari /api/v2 (MySQL).
   ========================================================= */

const KoperasiContext = createContext(null);

const initialProfile = {
  id: "",
  nama: "",
  email: "",
  telepon: "",
  role: "Administrator",
  status: "Aktif"
};

const initialSystem = {
  namaKoperasi: "KoperasiKita",
  institusi: "",
  email: "",
  telepon: "",
  alamat: ""
};

const initialData = {
  members: [],
  masterStudents: [],
  lapaks: [],
  products: [],
  orders: [],
  events: [],
  eventTenants: [],
  emergencyLoans: [],
  logs: [],
  admins: [],
  topups: [],
  profile: initialProfile,
  system: initialSystem,
  stats: {}
};

export function KoperasiProvider({ children }) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const startedRef = useRef(false);
  const dataRef = useRef(initialData);
  const lastErrorRef = useRef(0);

  dataRef.current = data;

  const reportError = useCallback((err) => {
    console.error("API error:", err);

    if (err?.status === 401) {
      clearSession();
      window.location.replace("/");
      return;
    }

    const now = Date.now();

    if (now - lastErrorRef.current > 1200) {
      lastErrorRef.current = now;
      setError(err?.message || "Gagal terhubung ke server. Silakan coba lagi.");
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      setError("");
      const payload = await apiRequest("/v2/bootstrap");

      setData((prev) => ({
        ...prev,
        ...payload,
        stats: payload.stats || {}
      }));

      return payload;
    } catch (err) {
      if (err?.status === 401) {
        clearSession();
        window.location.replace("/");
        return null;
      }

      setError(err?.message || "Gagal memuat data dari server.");
      throw err;
    }
  }, []);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    refresh()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [refresh]);

  /* Backend mendeteksi perubahan (mis. QRIS dibayar dari HP), lalu memberi tahu tab ini. */
  useEffect(() => {
    let timer = null;

    const unsubscribe = subscribeChanges(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        refresh().catch(() => {});
      }, 250);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [refresh]);

  /* Aksi umum: jalankan request lalu muat ulang data. */
  const run = useCallback(
    async (path, options) => {
      try {
        const result = await apiRequest(path, options);
        await refresh().catch(() => {});
        return result;
      } catch (err) {
        reportError(err);
        throw err;
      }
    },
    [refresh, reportError]
  );

  /* ---------------- ANGGOTA / HUMAS ---------------- */

  const verifyMember = useCallback(
    (id, action, reason = "") =>
      run(`/v2/members/${id}/verify`, {
        method: "PUT",
        body: { action, reason }
      }),
    [run]
  );

  const deleteMember = useCallback(
    (id) => run(`/v2/members/${id}`, { method: "DELETE" }),
    [run]
  );

  const resetMemberPassword = useCallback(
    (id, password) =>
      run(`/v2/members/${id}/password`, {
        method: "PUT",
        body: { password }
      }),
    [run]
  );

  const updateTopupStatus = useCallback(
    (id, action) =>
      run(`/v2/wallet-topups/${id}/status`, {
        method: "PUT",
        body: { action }
      }),
    [run]
  );

  /* ---------------- MASTER MAHASISWA ---------------- */

  const saveMasterStudent = useCallback(
    (item) =>
      item.id
        ? run(`/v2/master-students/${item.id}`, { method: "PUT", body: item })
        : run("/v2/master-students", { method: "POST", body: item }),
    [run]
  );

  const deleteMasterStudent = useCallback(
    (id) => run(`/v2/master-students/${id}`, { method: "DELETE" }),
    [run]
  );

  /* ---------------- LAPAK & PRODUK ---------------- */

  const saveLapak = useCallback(
    (item) =>
      item.id
        ? run(`/v2/lapaks/${item.id}`, { method: "PUT", body: item })
        : run("/v2/lapaks", { method: "POST", body: item }),
    [run]
  );

  const deleteLapak = useCallback(
    (id) => run(`/v2/lapaks/${id}`, { method: "DELETE" }),
    [run]
  );

  const saveProduct = useCallback(
    (item) =>
      item.id
        ? run(`/v2/products/${item.id}`, { method: "PUT", body: item })
        : run("/v2/products", { method: "POST", body: item }),
    [run]
  );

  const deleteProduct = useCallback(
    (id) => run(`/v2/products/${id}`, { method: "DELETE" }),
    [run]
  );

  /* ---------------- PESANAN ---------------- */

  const saveOrder = useCallback(
    (item) => run("/v2/orders", { method: "POST", body: item }),
    [run]
  );

  const updateOrderStatus = useCallback(
    (id, status) =>
      run(`/v2/orders/${id}/status`, { method: "PUT", body: { status } }),
    [run]
  );

  const updateOrder = useCallback(
    (id, item) => run(`/v2/orders/${id}`, { method: "PUT", body: item }),
    [run]
  );

  const deleteOrder = useCallback(
    (id) => run(`/v2/orders/${id}`, { method: "DELETE" }),
    [run]
  );

  const deleteOrders = useCallback(
    (ids) => run("/v2/orders", { method: "DELETE", body: { ids } }),
    [run]
  );

  /* ---------------- EVENT & TENANT ---------------- */

  const saveEvent = useCallback(
    (item) =>
      item.id
        ? run(`/v2/events/${item.id}`, { method: "PUT", body: item })
        : run("/v2/events", { method: "POST", body: item }),
    [run]
  );

  const deleteEvent = useCallback(
    (id) => run(`/v2/events/${id}`, { method: "DELETE" }),
    [run]
  );

  const createTenant = useCallback(
    (item) => run("/v2/event-tenants", { method: "POST", body: item }),
    [run]
  );

  const updateTenantStatus = useCallback(
    (id, action, note = "") =>
      run(`/v2/event-tenants/${id}/status`, {
        method: "PUT",
        body: { action, note }
      }),
    [run]
  );

  const deleteTenant = useCallback(
    (id) => run(`/v2/event-tenants/${id}`, { method: "DELETE" }),
    [run]
  );

  /* ---------------- DANA DARURAT ---------------- */

  const saveLoan = useCallback(
    (item) => run("/v2/emergency-loans", { method: "POST", body: item }),
    [run]
  );

  const updateLoanStatus = useCallback(
    (id, status, note = "") =>
      run(`/v2/emergency-loans/${id}/status`, {
        method: "PUT",
        body: { status, note }
      }),
    [run]
  );

  const deleteLoan = useCallback(
    (id) => run(`/v2/emergency-loans/${id}`, { method: "DELETE" }),
    [run]
  );

  /* ---------------- PROFIL ---------------- */

  const setProfile = useCallback(
    (nextOrUpdater) => {
      const prev = dataRef.current.profile;
      const next =
        typeof nextOrUpdater === "function"
          ? nextOrUpdater(prev)
          : nextOrUpdater;

      if (!next) return;

      setData((current) => ({ ...current, profile: next }));

      apiRequest("/v2/profile", { method: "PUT", body: next })
        .then((saved) => {
          setData((current) => ({
            ...current,
            profile: {
              ...current.profile,
              ...saved
            }
          }));
        })
        .catch(reportError);
    },
    [reportError]
  );

  /* ---------------- PENGATURAN SISTEM ---------------- */

  const setSystem = useCallback(
    (nextOrUpdater) => {
      const prev = dataRef.current.system;
      const next =
        typeof nextOrUpdater === "function"
          ? nextOrUpdater(prev)
          : nextOrUpdater;

      if (!next) return;

      setData((current) => ({ ...current, system: next }));

      apiRequest("/v2/system", { method: "PUT", body: next })
        .then((saved) => {
          setData((current) => ({ ...current, system: saved }));
        })
        .catch(reportError);
    },
    [reportError]
  );

  /* ---------------- ADMIN (kompatibel halaman Pengaturan) ---------------- */

  const setAdmins = useCallback(
    (nextOrUpdater) => {
      const prev = dataRef.current.admins;
      const next =
        typeof nextOrUpdater === "function"
          ? nextOrUpdater(prev)
          : nextOrUpdater;

      if (!Array.isArray(next)) return;

      setData((current) => ({ ...current, admins: next }));

      (async () => {
        try {
          const nextMap = new Map(next.map((item) => [item.id, item]));

          for (const item of next) {
            const before = prev.find((row) => row.id === item.id);

            if (!before) {
              await apiRequest("/v2/admins", { method: "POST", body: item });
            } else if (JSON.stringify(before) !== JSON.stringify(item)) {
              await apiRequest(`/v2/admins/${item.id}`, {
                method: "PUT",
                body: item
              });
            }
          }

          for (const before of prev) {
            if (!nextMap.has(before.id)) {
              await apiRequest(`/v2/admins/${before.id}`, { method: "DELETE" });
            }
          }

          await refresh().catch(() => {});
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [refresh, reportError]
  );

  /* ---------------- LOG ---------------- */

  const setLogs = useCallback((nextOrUpdater) => {
    setData((current) => {
      const next =
        typeof nextOrUpdater === "function"
          ? nextOrUpdater(current.logs)
          : nextOrUpdater;

      return Array.isArray(next) ? { ...current, logs: next } : current;
    });
  }, []);

  const tambahLog = useCallback(
    ({ modul, aktivitas, keterangan = "", status = "Berhasil" }) => {
      apiRequest("/v2/logs", {
        method: "POST",
        body: { modul, aktivitas, keterangan, status }
      })
        .then(() => refresh().catch(() => {}))
        .catch(() => {});
    },
    [refresh]
  );

  const deleteLog = useCallback(
    (id) => run(`/v2/logs/${id}`, { method: "DELETE" }),
    [run]
  );

  const deleteLogs = useCallback(
    (ids) => run("/v2/logs", { method: "DELETE", body: { ids } }),
    [run]
  );

  const clearLogs = useCallback(
    () => run("/v2/logs", { method: "DELETE" }),
    [run]
  );

  const value = {
    ...data,

    loading,
    error,
    refresh,

    verifyMember,
    deleteMember,
    resetMemberPassword,
    updateTopupStatus,

    saveMasterStudent,
    deleteMasterStudent,

    saveLapak,
    deleteLapak,
    saveProduct,
    deleteProduct,

    saveOrder,
    updateOrder,
    updateOrderStatus,
    deleteOrder,
    deleteOrders,

    saveEvent,
    deleteEvent,
    createTenant,
    updateTenantStatus,
    deleteTenant,

    saveLoan,
    updateLoanStatus,
    deleteLoan,

    setProfile,
    setSystem,
    setAdmins,
    setLogs,
    tambahLog,
    deleteLog,
    deleteLogs,
    clearLogs
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f4f7f6",
          color: "#006B53",
          fontFamily: "inherit",
          fontWeight: 600
        }}
      >
        Memuat data koperasi...
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#f4f7f6",
          padding: "24px"
        }}
      >
        <div
          style={{
            background: "white",
            padding: "32px",
            borderRadius: "18px",
            maxWidth: "440px",
            textAlign: "center",
            boxShadow: "0 18px 50px rgba(0,0,0,0.08)"
          }}
        >
          <h2 style={{ marginTop: 0 }}>Gagal Memuat Data</h2>
          <p style={{ color: "#64748b" }}>{error}</p>
          <button
            onClick={() => {
              setLoading(true);
              refresh()
                .catch(() => {})
                .finally(() => setLoading(false));
            }}
            style={{
              background: "#006B53",
              color: "white",
              border: 0,
              borderRadius: "10px",
              padding: "12px 22px",
              cursor: "pointer",
              fontWeight: 600
            }}
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <KoperasiContext.Provider value={value}>
      {children}
    </KoperasiContext.Provider>
  );
}

export function useKoperasi() {
  const context = useContext(KoperasiContext);

  if (!context) {
    throw new Error("useKoperasi harus digunakan dalam KoperasiProvider");
  }

  return context;
}
