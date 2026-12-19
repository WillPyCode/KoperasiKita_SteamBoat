import { useMemo, useState } from "react";
import { Search, Inbox, Users, Clock, CheckCircle, XCircle } from "lucide-react";

import { useKoperasi } from "../context/KoperasiContext";

import "./DataAnggota.css";
import "./Modules.css";

export default function MasterMahasiswa() {
  const { members = [] } = useKoperasi();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Semua");

  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return [...members]
      .sort((a, b) => {
        const waktuA = Date.parse(a.tanggalIso || "") || 0;
        const waktuB = Date.parse(b.tanggalIso || "") || 0;
        return waktuB - waktuA || Number(b.userId || 0) - Number(a.userId || 0);
      })
      .filter((item) => {
      const cocokStatus = filter === "Semua" || item.status === filter;
      const cocokCari =
        !keyword ||
        String(item.nama || "").toLowerCase().includes(keyword) ||
        String(item.nim || "").toLowerCase().includes(keyword) ||
        String(item.email || "").toLowerCase().includes(keyword) ||
        String(item.prodi || "").toLowerCase().includes(keyword);

      return cocokStatus && cocokCari;
      });
  }, [members, search, filter]);

  return (
    <div className="anggota-page">
      <div className="dashboard-heading">
        <h1>Master Mahasiswa</h1>
        <p>
          Tinjau semua akun mahasiswa yang terdaftar di koperasi beserta data
          dan status verifikasinya.
        </p>
      </div>

      <div className="kyc-summary">
        <div className="kyc-card pending">
          <Clock size={26} />
          <div>
            <p>Menunggu Verifikasi</p>
            <strong>
              {members.filter((m) => m.status === "pending").length}
            </strong>
          </div>
        </div>
        <div className="kyc-card approved">
          <CheckCircle size={26} />
          <div>
            <p>Terverifikasi</p>
            <strong>
              {members.filter((m) => m.status === "verified").length}
            </strong>
          </div>
        </div>
        <div className="kyc-card rejected">
          <XCircle size={26} />
          <div>
            <p>Ditolak / Diblokir</p>
            <strong>
              {members.filter((m) => m.status === "rejected").length}
            </strong>
          </div>
        </div>
        <div className="kyc-card total">
          <Users size={26} />
          <div>
            <p>Total Akun Terdaftar</p>
            <strong>{members.length}</strong>
          </div>
        </div>
      </div>

      <div className="anggota-toolbar">
        <div className="anggota-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIM, email, atau program studi..."
          />
        </div>

        <select
          className="anggota-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="Semua">Semua Status</option>
          <option value="pending">Menunggu</option>
          <option value="verified">Terverifikasi</option>
          <option value="rejected">Ditolak / Diblokir</option>
        </select>
      </div>

      <section className="anggota-table-card">
        <div className="anggota-table-scroll">
          <table className="anggota-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Nama Mahasiswa</th>
                <th>NIM</th>
                <th>Program Studi</th>
                <th>Email</th>
                <th>No. HP</th>
                <th>Status</th>
                <th>Tanggal Daftar</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="anggota-empty">
                      <Inbox size={44} />
                      <h3>
                        {members.length === 0
                          ? "Belum ada akun terdaftar"
                          : "Data tidak ditemukan"}
                      </h3>
                      <p>
                        {members.length === 0
                          ? "Akun mahasiswa yang mendaftar akan muncul di sini."
                          : "Coba kata kunci atau filter lain."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td>{item.nama}</td>
                    <td>{item.nim || "-"}</td>
                    <td>{item.prodi || "-"}</td>
                    <td>{item.email}</td>
                    <td>{item.telepon || "-"}</td>
                    <td>
                      <span className={`module-status ${item.status}`}>
                        {item.statusLabel}
                      </span>
                    </td>
                    <td>{item.tanggal}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="anggota-table-footer">
          Menampilkan {filtered.length} dari {members.length} akun terdaftar
        </div>
      </section>
    </div>
  );
}
