import { Download as DownloadIcon, QrCode, Smartphone, ShieldCheck } from "lucide-react";
import "./Download.css";

const APK_URL = "/download/koperasikita.apk";
const QR_URL = "/download/qr-apk.png";

export default function Download() {
  return (
    <div className="download-page">
      <section className="download-card">
        <div className="download-brand">
          <img src="/logo-mark.png" alt="KoperasiKita" />
          <div>
            <strong>KoperasiKita</strong>
            <span>Aplikasi Android</span>
          </div>
        </div>

        <h1>Unduh Aplikasi KoperasiKita</h1>
        <p className="download-lead">
          Pindai QR di bawah dengan kamera HP, atau tekan tombol unduh. Setelah terpasang,
          masuk memakai akun kampus yang sudah disetujui Humas.
        </p>

        <div className="download-grid">
          <div className="download-qr">
            <img src={QR_URL} alt="QR unduh aplikasi KoperasiKita" />
            <span><QrCode size={14} /> Pindai dengan kamera HP</span>
          </div>

          <div className="download-info">
            <a className="download-button" href={APK_URL} download>
              <DownloadIcon size={18} /> Unduh APK (Android)
            </a>

            <ol className="download-steps">
              <li><Smartphone size={15} /> Buka APK yang terunduh, pilih <strong>Instal</strong>.</li>
              <li>Jika muncul peringatan “instalasi dari sumber tidak dikenal”, izinkan untuk browser/file manager.</li>
              <li>Buka aplikasi <strong>KoperasiKita</strong>, lalu masuk dengan email kampus dan kata sandi akun yang sudah disetujui Humas.</li>
              <li><ShieldCheck size={15} /> Aplikasi terhubung lewat HTTPS ke server KoperasiKita dan memakai API yang sama dengan portal web.</li>
            </ol>

            <p className="download-note">
              Data katalog, pesanan, saldo KoperasiPay, dan pengajuan dana darurat
              langsung sinkron dengan portal web.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
