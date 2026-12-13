import { useMemo, useState } from "react";
import {
  Store,
  Search,
  Plus,
  Pencil,
  Trash2,
  Inbox,
  X,
  Package
} from "lucide-react";

import { formatRibuan, rupiah } from "../utils/format";

import { useKoperasi } from "../context/KoperasiContext";
import { uploadFile } from "../api/client";

import { konfirmasi } from "../components/Confirm";
import "./DataAnggota.css";
import "./Modules.css";



const KATEGORI = ["Makanan", "Minuman", "Alat Tulis", "Jasa", "Lainnya"];

const emptyLapak = {
  userId: "",
  nama: "",
  kategori: "Makanan",
  whatsapp: "",
  deskripsi: "",
  status: "Aktif"
};

const emptyProduk = {
  lapakId: "",
  nama: "",
  kategori: "Makanan",
  harga: "10000",
  stok: "10",
  deskripsi: "",
  gambarUrl: "",
  status: "Aktif"
};

export default function Marketplace() {
  const {
    lapaks,
    products,
    members,
    saveLapak,
    deleteLapak,
    saveProduct,
    deleteProduct
  } = useKoperasi();

  const [tab, setTab] = useState("lapak");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [lapakForm, setLapakForm] = useState(emptyLapak);
  const [produkForm, setProdukForm] = useState(emptyProduk);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");

  const verifiedMembers = members.filter((m) => m.status === "verified");
  const keyword = search.toLowerCase().trim();

  const filteredLapaks = useMemo(
    () =>
      lapaks.filter(
        (item) =>
          !keyword ||
          item.nama.toLowerCase().includes(keyword) ||
          item.pemilik.toLowerCase().includes(keyword) ||
          item.kategori.toLowerCase().includes(keyword)
      ),
    [lapaks, keyword]
  );

  const filteredProducts = useMemo(
    () =>
      products.filter(
        (item) =>
          !keyword ||
          item.nama.toLowerCase().includes(keyword) ||
          item.lapak.toLowerCase().includes(keyword) ||
          item.kategori.toLowerCase().includes(keyword)
      ),
    [products, keyword]
  );

  const openLapak = (item) => {
    setError("");
    setSelected(item || null);
    setLapakForm(
      item
        ? {
            userId: item.userId,
            nama: item.nama,
            kategori: item.kategori,
            whatsapp: item.whatsapp,
            deskripsi: item.deskripsi,
            status: item.status
          }
        : emptyLapak
    );
    setModal("lapak");
  };

  const openProduk = (item) => {
    setError("");
    setSelected(item || null);
    setImageFile(null);
    setProdukForm(
      item
        ? {
            lapakId: item.lapakId,
            nama: item.nama,
            kategori: item.kategori,
            harga: String(item.harga),
            stok: String(item.stok),
            deskripsi: item.deskripsi,
            gambarUrl: item.gambarUrl,
            status: item.status
          }
        : emptyProduk
    );
    setModal("produk");
  };

  const submitLapak = async (e) => {
    e.preventDefault();
    setError("");

    if (!lapakForm.userId || !lapakForm.nama.trim()) {
      setError("Pemilik dan nama lapak wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      await saveLapak({ ...lapakForm, id: selected?.id });
      setModal(null);
      setSelected(null);
    } catch (err) {
      setError(err?.message || "Gagal menyimpan lapak.");
    } finally {
      setSaving(false);
    }
  };

  const submitProduk = async (e) => {
    e.preventDefault();
    setError("");

    if (!produkForm.lapakId || !produkForm.nama.trim()) {
      setError("Lapak dan nama produk wajib diisi.");
      return;
    }

    if (Number(produkForm.harga) <= 0 || Number(produkForm.stok) < 0) {
      setError("Harga dan stok tidak valid.");
      return;
    }

    setSaving(true);
    try {
      let gambarUrl = produkForm.gambarUrl;

      if (imageFile) {
        const uploaded = await uploadFile(imageFile);
        gambarUrl = uploaded.url;
      }

      await saveProduct({
        ...produkForm,
        id: selected?.id,
        gambarUrl,
        harga: Number(produkForm.harga),
        stok: Number(produkForm.stok)
      });
      setModal(null);
      setSelected(null);
      setImageFile(null);
    } catch (err) {
      setError(err?.message || "Gagal menyimpan produk.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (type, item) => {
    const label = type === "lapak" ? "lapak" : "produk";
    const setuju = await konfirmasi({
      title: type === "lapak" ? "Hapus Lapak" : "Hapus Produk",
      message: `Hapus ${label} ${item.nama}? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    try {
      if (type === "lapak") await deleteLapak(item.id);
      else await deleteProduct(item.id);
    } catch (err) {
      setPageError(err?.message || "Gagal menghapus data.");
    }
  };

  const changeLapak = (e) => {
    const { name, value } = e.target;
    setLapakForm((prev) => ({ ...prev, [name]: value }));
  };

  const changeProduk = (e) => {
    const { name, value } = e.target;
    setProdukForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="anggota-page">
      {pageError && <p className="module-error">{pageError}</p>}
      <div className="dashboard-heading">
        <h1>Marketplace Lapak Kampus</h1>
        <p>
          Kelola lapak mahasiswa, produk/jasa, harga, stok, dan status
          ketersediaan. Mahasiswa terverifikasi dapat membuka lapak sendiri.
        </p>
      </div>

      <div className="anggota-tabs">
        <button
          className={tab === "lapak" ? "active" : ""}
          onClick={() => {
            setTab("lapak");
            setSearch("");
          }}
        >
          <Store size={19} />
          Lapak
          <span className="kyc-count">{lapaks.length}</span>
        </button>

        <button
          className={tab === "produk" ? "active" : ""}
          onClick={() => {
            setTab("produk");
            setSearch("");
          }}
        >
          <Package size={19} />
          Produk &amp; Jasa
          <span className="kyc-count">{products.length}</span>
        </button>
      </div>

      <div className="anggota-toolbar">
        <div className="anggota-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "lapak"
                ? "Cari lapak, pemilik, atau kategori..."
                : "Cari produk, lapak, atau kategori..."
            }
          />
        </div>

        <button
          className="anggota-primary"
          onClick={() => (tab === "lapak" ? openLapak() : openProduk())}
        >
          <Plus size={19} />
          {tab === "lapak" ? "Tambah Lapak" : "Tambah Produk"}
        </button>
      </div>

      {tab === "lapak" && (
        <section className="anggota-table-card">
          <div className="anggota-table-scroll">
            <table className="anggota-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Lapak</th>
                  <th>Pemilik</th>
                  <th>Kategori</th>
                  <th>WhatsApp</th>
                  <th>Produk</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredLapaks.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <div className="anggota-empty">
                        <Inbox size={44} />
                        <h3>Belum ada lapak</h3>
                        <p>Lapak mahasiswa akan muncul di sini.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredLapaks.map((item, index) => (
                    <tr key={item.id}>
                      <td>{index + 1}</td>
                      <td>{item.nama}</td>
                      <td>
                        {item.pemilik}
                        <br />
                        <small style={{ color: "#7b8794" }}>{item.nim}</small>
                      </td>
                      <td>{item.kategori}</td>
                      <td>{item.whatsapp || "-"}</td>
                      <td>{item.produkCount}</td>
                      <td>
                        <span
                          className={`module-status ${
                            item.status === "Aktif" ? "verified" : "neutral"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <div className="anggota-actions">
                          <button title="Edit" onClick={() => openLapak(item)}>
                            <Pencil size={17} />
                          </button>
                          <button
                            title="Hapus"
                            onClick={() => remove("lapak", item)}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="anggota-table-footer">
            Total {lapaks.length} lapak mahasiswa
          </div>
        </section>
      )}

      {tab === "produk" && (
        <section className="anggota-table-card">
          <div className="anggota-table-scroll">
            <table className="anggota-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Produk / Jasa</th>
                  <th>Lapak</th>
                  <th>Kategori</th>
                  <th>Harga</th>
                  <th>Stok</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <div className="anggota-empty">
                        <Inbox size={44} />
                        <h3>Belum ada produk</h3>
                        <p>Produk dan jasa mahasiswa akan muncul di sini.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((item, index) => (
                    <tr key={item.id}>
                      <td>{index + 1}</td>
                      <td>{item.nama}</td>
                      <td>{item.lapak || "-"}</td>
                      <td>{item.kategori}</td>
                      <td>{rupiah(item.harga)}</td>
                      <td>{item.stok}</td>
                      <td>
                        <span
                          className={`module-status ${
                            item.status === "Aktif" ? "verified" : "neutral"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td>
                        <div className="anggota-actions">
                          <button
                            title="Edit"
                            onClick={() => openProduk(item)}
                          >
                            <Pencil size={17} />
                          </button>
                          <button
                            title="Hapus"
                            onClick={() => remove("produk", item)}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="anggota-table-footer">
            Total {products.length} produk &amp; jasa
          </div>
        </section>
      )}

      {modal === "lapak" && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>{selected ? "Edit Lapak" : "Tambah Lapak"}</h2>
              <button onClick={() => setModal(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submitLapak}>
              <label>Pemilik Lapak</label>
              <select
                name="userId"
                value={lapakForm.userId}
                onChange={changeLapak}
                required
              >
                <option value="">Pilih mahasiswa terverifikasi</option>
                {verifiedMembers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nama} — {item.nim}
                  </option>
                ))}
              </select>

              <label>Nama Lapak</label>
              <input
                name="nama"
                value={lapakForm.nama}
                onChange={changeLapak}
                placeholder="Contoh: Kopi Nadia"
                required
              />

              <label>Kategori Usaha</label>
              <select name="kategori" value={lapakForm.kategori} onChange={changeLapak}>
                {KATEGORI.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <label>Nomor WhatsApp</label>
              <input
                name="whatsapp"
                type="tel"
                inputMode="tel"
                pattern="\+?[0-9]{8,15}"
                maxLength={16}
                value={lapakForm.whatsapp}
                onChange={changeLapak}
                placeholder="08xxxxxxxxxx"
                autoComplete="tel"
              />

              <label>Deskripsi</label>
              <textarea
                name="deskripsi"
                value={lapakForm.deskripsi}
                onChange={changeLapak}
                rows={3}
                placeholder="Jelaskan produk/jasa lapak."
              />

              <label>Status</label>
              <select name="status" value={lapakForm.status} onChange={changeLapak}>
                <option>Aktif</option>
                <option>Nonaktif</option>
              </select>

              {error && <p className="module-error">{error}</p>}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setModal(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="anggota-primary"
                  disabled={saving}
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === "produk" && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>{selected ? "Edit Produk" : "Tambah Produk"}</h2>
              <button onClick={() => setModal(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submitProduk}>
              <label>Lapak</label>
              <select
                name="lapakId"
                value={produkForm.lapakId}
                onChange={changeProduk}
                required
              >
                <option value="">Pilih lapak</option>
                {lapaks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nama} — {item.pemilik}
                  </option>
                ))}
              </select>

              <label>Nama Produk / Jasa</label>
              <input
                name="nama"
                value={produkForm.nama}
                onChange={changeProduk}
                required
              />

              <label>Kategori</label>
              <select name="kategori" value={produkForm.kategori} onChange={changeProduk}>
                {KATEGORI.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <label>Harga (Rp)</label>
              <input
                name="harga"
                type="text"
                inputMode="numeric"
                maxLength={13}
                placeholder="Contoh: 15000"
                value={formatRibuan(produkForm.harga)}
                onChange={(e) =>
                  setProdukForm((prev) => ({
                    ...prev,
                    harga: e.target.value.replace(/\D/g, "")
                  }))
                }
                required
              />

              <label>Stok</label>
              <input
                name="stok"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={produkForm.stok}
                onChange={changeProduk}
                required
              />

              <label>Deskripsi</label>
              <textarea
                name="deskripsi"
                value={produkForm.deskripsi}
                onChange={changeProduk}
                rows={3}
              />

              <label>Unggah Gambar Produk (maks 5 MB)</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                disabled={saving}
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />

              <label>atau URL Gambar Produk</label>
              <input
                name="gambarUrl"
                value={produkForm.gambarUrl}
                onChange={changeProduk}
                placeholder="https://... atau /uploads/produk.jpg"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
              />

              <label>Status</label>
              <select name="status" value={produkForm.status} onChange={changeProduk}>
                <option>Aktif</option>
                <option>Nonaktif</option>
              </select>

              {error && <p className="module-error">{error}</p>}

              <div className="anggota-modal-footer">
                <button
                  type="button"
                  className="anggota-cancel"
                  onClick={() => setModal(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="anggota-primary"
                  disabled={saving}
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
