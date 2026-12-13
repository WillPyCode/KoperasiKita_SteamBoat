import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Clock, MapPin, ShieldCheck, Store, X } from "lucide-react";

import { rupiah } from "../utils/format";
import { apiRequest } from "../api/client";

import "./PublicPayment.css";

export default function PublicGroupPayment() {
  const { grup } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paid, setPaid] = useState(false);
  const [cekPesan, setCekPesan] = useState("");
  const [busy, setBusy] = useState(false);

  const konfirmasiPembayaran = async () => {
    setBusy(true);
    setCekPesan("");

    try {
      await apiRequest(
        `/v2/public/qris-grup/${encodeURIComponent(grup)}/confirm`,
        { method: "POST", auth: false, body: {} }
      );

      setPaid(true);
    } catch (err) {
      setCekPesan(err?.message || "Gagal mengonfirmasi pembayaran.");
    } finally {
      setBusy(false);
    }
  };

  const cekStatusPembayaran = async () => {
    setCekPesan("Memeriksa status pembayaran...");

    try {
      const data = await apiRequest(
        `/v2/public/qris-grup/${encodeURIComponent(grup)}`,
        { auth: false }
      );

      setOrder(data);

      if (data.status === "confirmed" || data.status === "completed") {
        setPaid(true);
        setCekPesan("");
        return;
      }

      setCekPesan("Pembayaran belum diterima. Selesaikan scan QRIS lalu cek lagi.");
    } catch (err) {
      setCekPesan(err?.message || "Status pembayaran belum dapat diperiksa.");
    }
  };

  useEffect(() => {
    let aktif = true;

    const muat = async () => {
      try {
        const data = await apiRequest(
          `/v2/public/qris-grup/${encodeURIComponent(grup)}`,
          { auth: false }
        );

        if (!aktif) return;

        setOrder(data);
        setError("");

        if (data.status === "confirmed" || data.status === "completed") {
          setPaid(true);
        }
      } catch (err) {
        if (aktif) setError(err?.message || "QRIS grup tidak ditemukan.");
      } finally {
        if (aktif) setLoading(false);
      }
    };

    muat();

    return () => {
      aktif = false;
    };
  }, [grup]);

  useEffect(() => {
    if (paid) return undefined;

    const timer = setInterval(async () => {
      try {
        const data = await apiRequest(
          `/v2/public/qris-grup/${encodeURIComponent(grup)}`,
          { auth: false }
        );

        setOrder(data);

        if (data.status === "confirmed" || data.status === "completed") {
          setPaid(true);
        }
      } catch {
        /* coba lagi */
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [grup, paid]);

  if (loading) {
    return (
      <div className="public-pay-page">
        <div className="public-pay-loading">Memuat QRIS...</div>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="public-pay-page">
        <section className="public-pay-card public-pay-error">
          <X size={42} />
          <h1>QRIS tidak valid</h1>
          <p>{error}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="public-pay-page">
      <section className="public-pay-card">
        <div className="public-pay-brand">
          <div className="public-pay-logo"><img src="/logo-mark.png" alt="KoperasiKita" /></div>
          <div>
            <strong>KoperasiKita</strong>
            <span>Pembayaran QRIS Â· checkout bersama</span>
          </div>
        </div>

        {paid ? (
          <div className="public-pay-success">
            <div className="public-pay-success-icon">
              <CheckCircle2 size={44} />
            </div>
            <h1>Pembayaran Berhasil</h1>
            <p>Terima kasih. Seluruh pesanan dalam grup ini sudah dibayar.</p>

            <div className="public-pay-receipt">
              <div>
                <span>Jumlah pesanan</span>
                <strong>{order.pesanan.length} pesanan</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{rupiah(order.total)}</strong>
              </div>
            </div>

            <p className="public-pay-hint">
              Tunjukkan nota ini kepada penjual saat mengambil pesanan.
            </p>
          </div>
        ) : (
          <>
            <div className="public-pay-title">
              <span>Total Pembayaran</span>
              <h1>{rupiah(order.total)}</h1>
              <p>{order.pesanan.length} pesanan dalam satu pembayaran</p>
            </div>

            <div className="public-pay-items">
              {order.pesanan.map((pesanan, index) => (
                <div className="public-pay-item" key={`${pesanan.kode}-${index}`}>
                  <div className="public-pay-thumb">
                    <Store size={20} />
                  </div>
                  <div>
                    <strong>{pesanan.kode}</strong>
                    <span>{pesanan.penjual}</span>
                  </div>
                  <strong>{rupiah(pesanan.total)}</strong>
                </div>
              ))}
            </div>

            <div className="public-pay-meta">
              <div>
                <MapPin size={15} />
                <span>{order.lokasiAmbil || "Gedung A"}</span>
              </div>
              <div>
                <Clock size={15} />
                <span>{order.jamAmbil || "08:00 - 16:00"}</span>
              </div>
              <div>
                <ShieldCheck size={15} />
                <span>{order.pengambilan || "Ambil di lapak"}</span>
              </div>
            </div>

            <div className="public-pay-qris-note">
              <strong>Menunggu pembayaran</strong>
              <p>
                Pindai QRIS dari menu <b>Scan QRIS</b> di KoperasiPay. Halaman
                ini akan otomatis berubah setelah pembayaran diterima.
              </p>
            </div>

            <button
              type="button"
              className="public-pay-button"
              onClick={konfirmasiPembayaran}
              disabled={busy}
            >
              {busy ? "Memproses..." : "Konfirmasi Pembayaran"}
            </button>

            <button
              type="button"
              className="public-pay-check"
              onClick={cekStatusPembayaran}
            >
              Cek Status Pembayaran
            </button>

            {cekPesan && <p className="public-pay-hint">{cekPesan}</p>}

            <p className="public-pay-hint">
              Pembayaran diverifikasi otomatis oleh sistem KoperasiKita.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
