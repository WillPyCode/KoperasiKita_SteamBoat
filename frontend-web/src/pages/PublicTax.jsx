import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, ShieldCheck, X } from "lucide-react";

import { apiRequest } from "../api/client";
import { rupiah } from "../utils/format";
import { konfirmasi } from "../components/Confirm";

import "./PublicPayment.css";

export default function PublicTax() {
  const { token } = useParams();
  const [tagihan, setTagihan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [cekPesan, setCekPesan] = useState("");

  const cekStatus = async () => {
    setCekPesan("Memeriksa status pembayaran...");

    try {
      const data = await apiRequest(
        `/v2/public/pajak/${encodeURIComponent(token)}`,
        { auth: false }
      );

      setTagihan(data);

      if (data.status === "paid" || data.bisaDibayar === false) {
        setReceipt({
          total: data.total,
          referensi: data.kode || data.referensi || "Sudah dibayar",
        });
        setCekPesan("");
        return;
      }

      setCekPesan("Pembayaran belum diterima. Selesaikan pembayaran lalu cek lagi.");
    } catch (err) {
      setCekPesan(err?.message || "Status pembayaran belum dapat diperiksa.");
    }
  };

  useEffect(() => {
    let aktif = true;

    apiRequest(`/v2/public/pajak/${encodeURIComponent(token)}`, { auth: false })
      .then((data) => {
        if (aktif) setTagihan(data);
      })
      .catch((err) => {
        if (aktif) setError(err?.message || "Tagihan iuran tidak ditemukan.");
      })
      .finally(() => {
        if (aktif) setLoading(false);
      });

    return () => {
      aktif = false;
    };
  }, [token]);

  const bayar = async () => {
    const setuju = await konfirmasi({
      title: "Bayar Iuran Wajib Bulanan",
      message: `Bayar iuran periode ${tagihan.periode} sebesar ${rupiah(
        tagihan.total
      )}?`,
      confirmLabel: "Ya, bayar"
    });

    if (!setuju) return;

    setBusy(true);
    setError("");

    try {
      const hasil = await apiRequest(
        `/v2/public/pajak/${encodeURIComponent(token)}/confirm`,
        { method: "POST", auth: false, body: {} }
      );

      setReceipt(hasil);
    } catch (err) {
      setError(err?.message || "Gagal membayar iuran.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="public-pay-page">
        <div className="public-pay-loading">Memuat tagihan...</div>
      </div>
    );
  }

  if (!tagihan) {
    return (
      <div className="public-pay-page">
        <section className="public-pay-card public-pay-error">
          <X size={42} />
          <h1>Tagihan tidak valid</h1>
          <p>{error || "Tagihan iuran tidak ditemukan."}</p>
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
            <span>Iuran Bulanan</span>
          </div>
        </div>

        {receipt ? (
          <div className="public-pay-success">
            <div className="public-pay-success-icon">
              <CheckCircle2 size={44} />
            </div>
            <h1>Iuran Lunas</h1>
            <p>Akses portal mahasiswa sudah dapat dibuka kembali.</p>

            <div className="public-pay-receipt">
              <div>
                <span>Periode</span>
                <strong>{tagihan.periode}</strong>
              </div>
              <div>
                <span>Total</span>
                <strong>{rupiah(receipt.total || tagihan.total)}</strong>
              </div>
              <div>
                <span>Referensi</span>
                <strong>{receipt.referensi || receipt.kode}</strong>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="public-pay-title">
              <span>Total Iuran</span>
              <h1>{rupiah(tagihan.total)}</h1>
              <p>Periode {tagihan.periode}</p>
            </div>

            <div className="public-pay-meta">
              <div>
                <ShieldCheck size={15} />
                <span>Anggota: {tagihan.nama}</span>
              </div>
            </div>

            {error && <p className="public-pay-alert">{error}</p>}

            {tagihan.bisaDibayar ? (
              <>
                <button
                  type="button"
                  className="public-pay-button"
                  onClick={bayar}
                  disabled={busy}
                >
                  {busy ? "Memproses..." : "Konfirmasi Pembayaran Iuran"}
                </button>

                <button
                  type="button"
                  className="public-pay-check"
                  onClick={cekStatus}
                >
                  Cek Status Pembayaran
                </button>

                {cekPesan && <p className="public-pay-hint">{cekPesan}</p>}
              </>
            ) : (
              <p className="public-pay-alert">Tagihan ini sudah lunas.</p>
            )}

            <p className="public-pay-hint">
              Iuran bulanan dikelola oleh KoperasiKita.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
