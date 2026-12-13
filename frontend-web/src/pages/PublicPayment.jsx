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

import { rupiah } from "../utils/format";

import { apiRequest } from "../api/client";

import "./PublicPayment.css";



export default function PublicPayment() {
  const { token } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paid, setPaid] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [cekPesan, setCekPesan] = useState("");
  const [busy, setBusy] = useState(false);

  const konfirmasiPembayaran = async () => {
    setBusy(true);
    setCekPesan("");

    try {
      const hasil = await apiRequest(
        `/v2/public/qris/${encodeURIComponent(token)}/confirm`,
        { method: "POST", auth: false, body: {} }
      );

      setPaid(true);
      setReceipt({
        kode: hasil.kode || order?.kode,
        total: hasil.total || order?.total,
        referensi: hasil.referensi || "Sudah dibayar"
      });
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
        `/v2/public/qris/${encodeURIComponent(token)}`,
        { auth: false }
      );

      setOrder(data);

      if (["confirmed", "completed"].includes(data.status)) {
        setPaid(true);
        setReceipt({
          kode: data.kode,
          total: data.total,
          referensi: data.referensi || "Sudah dibayar"
        });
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

    apiRequest(`/v2/public/qris/${encodeURIComponent(token)}`, { auth: false })
      .then((data) => {
        if (aktif) {
          setOrder(data);
          if (["confirmed", "completed"].includes(data.status)) {
            setPaid(true);
            setReceipt({
              kode: data.kode,
              total: data.total,
              referensi: data.referensi || "Sudah dibayar"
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

  /* Pantau status pembayaran otomatis. */
  useEffect(() => {
    if (paid) return undefined;

    const timer = setInterval(async () => {
      try {
        const data = await apiRequest(
          `/v2/public/qris/${encodeURIComponent(token)}`,
          { auth: false }
        );

        setOrder(data);

        if (["confirmed", "completed"].includes(data.status)) {
          setPaid(true);
          setReceipt({
            kode: data.kode,
            total: data.total,
            referensi: data.referensi || "Sudah dibayar"
          });
        }
      } catch {
        /* coba lagi */
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [token, paid]);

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
                      {item.jumlah}Ã— {rupiah(item.harga)}
                    </span>
                  </div>
                  <strong>{rupiah(item.subtotal)}</strong>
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

            {order.catatan && (
              <p className="public-pay-note">Catatan: {order.catatan}</p>
            )}

            {error && <p className="public-pay-alert">{error}</p>}

            {order.bisaDibayar === false ? (
              <p className="public-pay-alert">
                Pesanan ini sudah dibayar atau tidak dapat dibayar lagi.
              </p>
            ) : (
              <>
                <div className="public-pay-qris-note">
                  <strong>Pembayaran QRIS</strong>
                  <p>
                    Pindai QR ini dari menu <b>Scan QRIS</b> di KoperasiPay.
                    Pembayaran tercatat otomatis setelah dikonfirmasi lewat
                    aplikasi.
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

                {cekPesan && (
                  <p className="public-pay-hint">{cekPesan}</p>
                )}
              </>
            )}

            <p className="public-pay-hint">
              Pembayaran diverifikasi otomatis oleh sistem KoperasiKita.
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
