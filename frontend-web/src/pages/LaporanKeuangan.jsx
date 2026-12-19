import { useCallback, useEffect, useMemo, useState } from "react";
import { Wallet, FileText, Store, RefreshCw, Inbox } from "lucide-react";

import { rupiah } from "../utils/format";
import { apiRequest } from "../api/client";

import "./LaporanKeuangan.css";

/* Label bulan dibuat manual agar sama persis dengan aplikasi Android. */
const BULAN_SINGKAT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des"
];

function daftarBulan(jumlah = 6) {
  const hasil = [];
  const sekarang = new Date();

  for (let i = 0; i < jumlah; i += 1) {
    const tanggal = new Date(sekarang.getFullYear(), sekarang.getMonth() - i, 1);
    const tahun = tanggal.getFullYear();
    const bulan = tanggal.getMonth();
    hasil.push({
      kode: `${tahun}-${String(bulan + 1).padStart(2, "0")}`,
      label: `${BULAN_SINGKAT[bulan]} ${tahun}`
    });
  }

  return hasil;
}

function angka(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function waktuLaporan(value) {
  if (!value) return "-";
  const tanggal = new Date(value);
  if (Number.isNaN(tanggal.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(tanggal);
}

/* KARTU SEKSI */

function Seksi({ judul, icon: Icon, children }) {
  return (
    <section className="lapkeu-section">
      <div className="lapkeu-section-head">
        <span className="lapkeu-section-icon">
          <Icon size={19} strokeWidth={2} />
        </span>
        <h2>{judul}</h2>
      </div>
      <div className="lapkeu-grid">{children}</div>
    </section>
  );
}

function Sel({ label, nilai, total = false, warn = false, penuh = false }) {
  const kelas = [
    "lapkeu-cell",
    total ? "total" : "",
    warn ? "warn" : "",
    penuh ? "full" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={kelas}>
      <span>{label}</span>
      <strong>{nilai}</strong>
    </div>
  );
}

/* KOMPONEN UTAMA */

export default function LaporanKeuangan() {
  const [periode, setPeriode] = useState("semua");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const daftarPeriode = useMemo(() => daftarBulan(6), []);

  const muat = useCallback((kode, aktif) => {
    const query = kode === "semua" ? "" : `?periode=${encodeURIComponent(kode)}`;
    setLoading(true);
    setError("");

    apiRequest(`/v2/finance/report${query}`)
      .then((hasil) => {
        if (aktif()) setData(hasil);
      })
      .catch((err) => {
        if (aktif()) {
          setError(err?.message || "Gagal memuat laporan keuangan.");
        }
      })
      .finally(() => {
        if (aktif()) setLoading(false);
      });
  }, []);

  useEffect(() => {
    let aktif = true;
    muat(periode, () => aktif);
    return () => {
      aktif = false;
    };
  }, [periode, refreshKey, muat]);

  const segarkan = () => setRefreshKey((nilai) => nilai + 1);

  const kas = data?.posisiKas || {};
  const iuran = data?.iuran || {};
  const pinjaman = data?.pinjaman || {};
  const marketplace = data?.marketplace || {};
  const labelPeriodeAktif =
    periode === "semua"
      ? "Semua Waktu"
      : daftarPeriode.find((item) => item.kode === periode)?.label || periode;

  return (
    <div className="lapkeu-page">
      <div className="dashboard-heading">
        <h1>Laporan Keuangan</h1>
        <p>Ringkasan posisi kas dan arus keuangan koperasi.</p>
      </div>

      <div className="lapkeu-chips" role="group" aria-label="Filter periode laporan">
        <button
          type="button"
          className={`lapkeu-chip ${periode === "semua" ? "active" : ""}`}
          aria-pressed={periode === "semua"}
          onClick={() => setPeriode("semua")}
        >
          Semua Waktu
        </button>

        {daftarPeriode.map((item) => (
          <button
            key={item.kode}
            type="button"
            className={`lapkeu-chip ${periode === item.kode ? "active" : ""}`}
            aria-pressed={periode === item.kode}
            onClick={() => setPeriode(item.kode)}
          >
            {item.label}
          </button>
        ))}

        <button
          type="button"
          className="lapkeu-refresh"
          onClick={segarkan}
          disabled={loading}
          aria-label="Muat ulang laporan keuangan"
        >
          <RefreshCw size={14} />
          Muat Ulang
        </button>
      </div>

      {loading && !data && (
        <div className="lapkeu-state">
          <Inbox size={24} />
          <strong>Memuat laporan keuangan...</strong>
        </div>
      )}

      {error && !loading && (
        <div className="lapkeu-state error" role="alert">
          <strong>Gagal memuat laporan keuangan</strong>
          <span>{error}</span>
          <button type="button" className="lapkeu-retry" onClick={segarkan}>
            Coba Lagi
          </button>
        </div>
      )}

      {error && loading && (
        <div className="lapkeu-state error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <Seksi judul="Posisi Kas Koperasi" icon={Wallet}>
            <Sel label="Uang Jaminan" nilai={rupiah(kas.totalUangJaminan)} />
            <Sel label="Simpanan Wajib" nilai={rupiah(kas.totalSimpananWajib)} />
            <Sel label="Piutang Pinjaman" nilai={rupiah(kas.totalPinjamanAktif)} />
            <Sel label="Pendapatan Admin" nilai={rupiah(kas.pendapatanAdmin)} />
            <Sel
              label="Kas Tersedia (Modal Koperasi)"
              nilai={rupiah(kas.kasTersedia)}
            />
            <Sel
              label="Total Kas Koperasi"
              nilai={rupiah(kas.totalKas)}
              total
              penuh
            />
          </Seksi>

          <Seksi judul="Arus Iuran Bulanan" icon={FileText}>
            <Sel label="Iuran Diterima" nilai={rupiah(iuran.totalDiterima)} />
            <Sel
              label="Tagihan Lunas"
              nilai={`${angka(iuran.jumlahTagihanLunas)} tagihan`}
            />
            <Sel
              label="Tunggakan"
              nilai={`${angka(iuran.jumlahTunggakan)} tagihan`}
              warn={angka(iuran.jumlahTunggakan) > 0}
            />
            <Sel
              label="Nominal Tunggakan"
              nilai={rupiah(iuran.nominalTunggakan)}
              warn={angka(iuran.nominalTunggakan) > 0}
            />
          </Seksi>

          <Seksi judul="Pinjaman Dana Darurat" icon={FileText}>
            <Sel label="Pengajuan" nilai={angka(pinjaman.diajukan)} />
            <Sel label="Menunggu" nilai={angka(pinjaman.menunggu)} />
            <Sel label="Disetujui" nilai={angka(pinjaman.disetujui)} />
            <Sel label="Aktif / Dicairkan" nilai={angka(pinjaman.aktif)} />
            <Sel label="Lunas" nilai={angka(pinjaman.lunas)} />
            <Sel label="Ditolak" nilai={angka(pinjaman.ditolak)} />
            <Sel label="Total Dicairkan" nilai={rupiah(pinjaman.totalDicairkan)} />
            <Sel label="Total Dilunasi" nilai={rupiah(pinjaman.totalDilunasi)} />
            <Sel label="Denda Diterima" nilai={rupiah(pinjaman.dendaDiterima)} />
            <Sel
              label="Denda Tertunggak"
              nilai={rupiah(pinjaman.dendaTertunggak)}
              warn={angka(pinjaman.dendaTertunggak) > 0}
            />
          </Seksi>

          <Seksi judul="Marketplace & Escrow" icon={Store}>
            <Sel
              label="Dana Tertahan (Escrow)"
              nilai={rupiah(marketplace.escrowTertahan)}
            />
            <Sel
              label="Menunggu Verifikasi"
              nilai={`${angka(marketplace.menungguVerifikasi)} pesanan`}
            />
            <Sel
              label="Pesanan Selesai"
              nilai={`${angka(marketplace.pesananSelesai)} pesanan`}
            />
            <Sel
              label="Nilai Pesanan Selesai"
              nilai={rupiah(marketplace.nilaiPesananSelesai)}
            />
          </Seksi>

          <div className="lapkeu-foot">
            <span>
              Posisi kas adalah kondisi terkini; angka arus mengikuti periode{" "}
              <strong>{data?.periode?.label || labelPeriodeAktif}</strong>.
            </span>
            <span>Diperbarui: {waktuLaporan(data?.diperbaruiPada)}</span>
          </div>
        </>
      )}
    </div>
  );
}
