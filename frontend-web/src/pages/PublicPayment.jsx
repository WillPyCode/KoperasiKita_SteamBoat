import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  CheckCircle2,
  MapPin,
  Clock,
  Store,
  ShieldCheck,
  Package,
  X
} from "lucide-react";

import { apiRequest } from "../api/client";

import "./PublicPayment.css";

const rupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(value || 0));

export default function PublicPayment() {
  const { token } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    let aktif = true;

    apiRequest(`/v2/public/qris/${encodeURIComponent(token)}`, { auth: false })
      .then((data) => {
        if (aktif) {
          setOrder(data);
          if (["confirmed", "completed"].includes(data.status)) {
            setPaid(true);
            setReceipt({
              kode: data.kode,
              total: data.total,
              referensi: "Sudah dibayar"
            });
          }
        }
      })
      .catch((err) => {
        if (aktif) setError(err?.message || "QRIS tidak ditemukan.");
      })
      .finally(() => {
        if (aktif) setLoading(false);
      });

    return () => {
      aktif = false;
    };
  }, [token]);

  const bayar = async () => {
    setBusy(true);
    setError("");

    try {
      const hasil = await apiRequest(
        `/v2/public/qris/${encodeURIComponent(token)}/confirm`,
        { method: "POST", auth: false, body: {} }
      );

      setReceipt(hasil);
      setPaid(true);
    } catch (err) {
      setError(err?.message || "Gagal mengonfirmasi pembayaran.");
    } finally {
      setBusy(false);
    }
  };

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
          <div className="public-pay-logo">
            <ShieldCheck size={30} />
          </div>
          <div>
            <strong>KoperasiKita</strong>
            <span>Pembayaran QRIS</span>
          </div>
        </div>

        {!paid ? (
          <>
            <div className="public-pay-title">
              <span>Total Pembayaran</span>
              <h1>{rupiah(order.total)}</h1>
              <p>{order.kode}</p>
            </div>

            <div className="public-pay-store">
              <Store size={18} />
              <div>
                <strong>{order.lapak || "Lapak KoperasiKita"}</strong>
                <span>{order.penjual}</span>
              </div>
            </div>

            <div className="public-pay-items">
              {order.items.map((item, index) => (
                <div className="public-pay-item" key={`${item.nama}-${index}`}>
                  <div className="public-pay-thumb">
                    {item.gambarUrl ? (
                      <img src={item.gambarUrl} alt={item.nama} />
                    ) : (
                      <Package size={20} />
                    )}
                  </div>
                  <div>
                    <strong>{item.nama}</strong>
                    <span>
                      {item.jumlah}× {rupiah(item.harga)}
                    </span>
                  </div>
                  <strong>{rupiah(item.subtotal)}</strong>
                </div>
              ))}
            </div>

            <div className="public-pay-meta">
              <div>
                <MapPin size={15} />
                <span>{order.lokasiAmbil || order.lapak || "-"}</span>
              </div>
              <div>
                <Clock size={15} />
                <span>{order.jamAmbil || "Sesuai kesepakatan"}</span>
              </div>
              <div>
                <ShieldCheck size={15} />
                <span>{order.pengambilan || "Ambil di lapak"}</span>
              </div>
            </div>

            {order.catatan && (
              <p className="public-pay-note">Catatan: {order.catatan}</p>
            )}

            {error && <p className="public-pay-alert">{error}</p>}

            <button
              type="button"
              className="public-pay-button"
              onClick={bayar}
              disabled={busy}
            >
              {busy ? "Memproses..." : "Konfirmasi Pembayaran"}
            </button>

            <p className="public-pay-hint">
              Ini adalah konfirmasi pembayaran QRIS KoperasiKita. Dana diteruskan
              ke penjual setelah konfirmasi.
            </p>
          </>
        ) : (
          <div className="public-pay-success">
            <div className="public-pay-success-icon">
              <CheckCircle2 size={44} />
            </div>
            <h1>Pembayaran Berhasil</h1>
            <p>Terima kasih. Pembayaran sudah dikonfirmasi.</p>

            <div className="public-pay-receipt">
              <div><span>Kode</span><strong>{receipt?.kode || order.kode}</strong></div>
              <div><span>Total</span><strong>{rupiah(receipt?.total || order.total)}</strong></div>
              <div><span>Penjual</span><strong>{order.penjual}</strong></div>
              <div><span>Referensi</span><strong>{receipt?.referensi || "-"}</strong></div>
            </div>

            <p className="public-pay-hint">
              Nota ini dapat ditunjukkan kepada penjual saat mengambil pesanan.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
