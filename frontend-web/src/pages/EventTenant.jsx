import { useMemo, useState } from "react";
import {
  CalendarDays,
  Search,
  Plus,  X,
  Inbox,
  MapPin,
  Users
} from "lucide-react";

import { useKoperasi } from "../context/KoperasiContext";

import { konfirmasi, tanya } from "../components/Confirm";
import "./DataAnggota.css";
import "./Modules.css";

const emptyTenant = {
  eventId: "",
  userId: "",
  boothName: "",
  productSummary: "",
  notes: ""
};

const emptyEvent = {
  title: "",
  description: "",
  date: "",
  location: "",
  quota: "20",
  status: "active"
};

export default function EventTenant() {
  const {
    events,
    eventTenants,
    members,
    saveEvent,
    deleteEvent,
    createTenant,
    updateTenantStatus,
    deleteTenant
  } = useKoperasi();

  const [tab, setTab] = useState("tenant");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [tenantForm, setTenantForm] = useState(emptyTenant);
  const [eventForm, setEventForm] = useState(emptyEvent);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const verifiedMembers = members.filter((m) => m.status === "verified");
  const activeEvents = events.filter((e) => e.status === "active");
  const keyword = search.toLowerCase().trim();

  const filteredTenants = useMemo(
    () =>
      eventTenants.filter((item) => {
        const matchStatus = statusFilter === "all" || item.status === statusFilter;
        const matchSearch =
          !keyword ||
          item.nama.toLowerCase().includes(keyword) ||
          item.boothName.toLowerCase().includes(keyword) ||
          item.event.toLowerCase().includes(keyword) ||
          item.nim.toLowerCase().includes(keyword);

        return matchStatus && matchSearch;
      }),
    [eventTenants, statusFilter, keyword]
  );

  const filteredEvents = useMemo(
    () =>
      events.filter(
        (item) =>
          !keyword ||
          item.title.toLowerCase().includes(keyword) ||
          item.location.toLowerCase().includes(keyword)
      ),
    [events, keyword]
  );

  const changeTenant = (e) => {
    const { name, value } = e.target;
    setTenantForm((prev) => ({ ...prev, [name]: value }));
  };

  const changeEvent = (e) => {
    const { name, value } = e.target;
    setEventForm((prev) => ({ ...prev, [name]: value }));
  };

  const submitTenant = async (e) => {
    e.preventDefault();
    setError("");

    if (!tenantForm.eventId || !tenantForm.userId || !tenantForm.boothName.trim()) {
      setError("Event, mahasiswa, dan nama stan wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      await createTenant({
        ...tenantForm,
        eventId: Number(tenantForm.eventId)
      });
      setModal(null);
      setTenantForm(emptyTenant);
    } catch (err) {
      setError(err?.message || "Gagal mendaftarkan tenant.");
    } finally {
      setSaving(false);
    }
  };

  const openEventModal = (item) => {
    setError("");

    if (item) {
      setEventForm({
        id: item.id,
        title: item.title || "",
        description: item.description || "",
        date: item.date || "",
        location: item.location || "",
        quota: String(item.quota ?? 0),
        status: item.status || "active"
      });
    } else {
      setEventForm(emptyEvent);
    }

    setModal("event");
  };

  const submitEvent = async (e) => {
    e.preventDefault();
    setError("");

    if (
      !eventForm.title.trim() ||
      !eventForm.location.trim() ||
      !eventForm.date
    ) {
      setError("Judul, tanggal, dan lokasi event wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      await saveEvent({
        ...eventForm,
        quota: Number(eventForm.quota) || 0
      });
      setModal(null);
      setEventForm(emptyEvent);
    } catch (err) {
      setError(err?.message || "Gagal menyimpan event.");
    } finally {
      setSaving(false);
    }
  };

  const decide = async (item, action) => {
    let note = "";

    if (action === "reject") {
      const hasil = await tanya({
        title: "Tolak Pendaftaran Tenant",
        message: `Tolak pendaftaran ${item.boothName}?`,
        label: "Alasan penolakan (opsional)",
        placeholder: "Contoh: kuota stan sudah penuh.",
        confirmLabel: "Ya, tolak",
        danger: true
      });

      if (hasil === null) return;
      note = hasil;
    } else {
      const setuju = await konfirmasi({
        title: "Setujui Pendaftaran Tenant",
        message: `Setujui pendaftaran ${item.boothName}?`,
        confirmLabel: "Ya, setujui"
      });

      if (!setuju) return;
    }

    setSaving(true);
    try {
      await updateTenantStatus(item.id, action, note);
    } catch (err) {
      setError(err?.message || "Gagal memperbarui status tenant.");
    } finally {
      setSaving(false);
    }
  };

  const removeTenant = async (item) => {
    const setuju = await konfirmasi({
      title: "Hapus Tenant",
      message: `Hapus pendaftaran tenant ${item.boothName}?`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    try {
      await deleteTenant(item.id);
    } catch (err) {
      setError(err?.message || "Gagal menghapus tenant.");
    }
  };

  const removeEvent = async (item) => {
    const setuju = await konfirmasi({
      title: "Hapus Event",
      message: `Hapus event ${item.title}? Tenant terkait juga akan hilang.`,
      confirmLabel: "Ya, hapus",
      danger: true
    });

    if (!setuju) return;

    try {
      await deleteEvent(item.id);
    } catch (err) {
      setError(err?.message || "Gagal menghapus event.");
    }
  };

  return (
    <div className="anggota-page">
      <div className="dashboard-heading">
        <h1>Event &amp; Event Tenant</h1>
        <p>
          Kelola event koperasi dan pendaftaran stan mahasiswa. Tenant yang
          disetujui berhak membuka booth pada event aktif.
        </p>
      </div>

      <div className="anggota-tabs">
        <button
          className={tab === "tenant" ? "active" : ""}
          onClick={() => {
            setTab("tenant");
            setSearch("");
          }}
        >
          <Users size={19} />
          Pendaftaran Tenant
          <span className="kyc-count">
            {eventTenants.filter((t) => t.status === "pending").length}
          </span>
        </button>

        <button
          className={tab === "event" ? "active" : ""}
          onClick={() => {
            setTab("event");
            setSearch("");
          }}
        >
          <CalendarDays size={19} />
          Daftar Event
          <span className="kyc-count">{events.length}</span>
        </button>
      </div>

      <div className="anggota-toolbar">
        <div className="anggota-search">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "tenant"
                ? "Cari nama, stan, atau event..."
                : "Cari judul atau lokasi event..."
            }
          />
        </div>

        {tab === "tenant" && (
          <select
            className="anggota-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Semua Status</option>
            <option value="pending">Menunggu</option>
            <option value="approved">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </select>
        )}

        <button
          className="anggota-primary"
          onClick={() => {
            if (tab === "tenant") {
              setError("");
              setModal("tenant");
            } else {
              openEventModal(null);
            }
          }}
        >
          <Plus size={19} />
          {tab === "tenant" ? "Daftarkan Tenant" : "Tambah Event"}
        </button>
      </div>

      {tab === "tenant" && (
        <section className="anggota-table-card">
          <div className="anggota-table-scroll">
            <table className="anggota-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Mahasiswa</th>
                  <th>Nama Stan</th>
                  <th>Event</th>
                  <th>Produk</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredTenants.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="anggota-empty">
                        <Inbox size={44} />
                        <h3>Belum ada pendaftaran tenant</h3>
                        <p>Pendaftaran stan mahasiswa akan tampil di sini.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredTenants.map((item, index) => (
                    <tr key={item.id}>
                      <td>{index + 1}</td>
                      <td>
                        {item.nama}
                        <br />
                        <small style={{ color: "#7b8794" }}>{item.nim}</small>
                      </td>
                      <td>{item.boothName}</td>
                      <td>{item.event}</td>
                      <td>{item.productSummary || "-"}</td>
                      <td>
                        <span className={`module-status ${item.status}`}>
                          {item.statusLabel}
                        </span>
                      </td>
                      <td>
                        <div className="module-actions-row">
                          {item.status === "pending" && (
                            <>
                              <button
                                className="module-btn approve"
                                disabled={saving}
                                onClick={() => decide(item, "approve")}
                              >
                                Setujui
                              </button>
                              <button
                                className="module-btn reject"
                                disabled={saving}
                                onClick={() => decide(item, "reject")}
                              >
                                Tolak
                              </button>
                            </>
                          )}
                          <button
                            className="module-btn neutral"
                            onClick={() => removeTenant(item)}
                          >
                            Hapus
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
            Menampilkan {filteredTenants.length} dari {eventTenants.length} pendaftaran
          </div>
        </section>
      )}

      {tab === "event" && (
        <>
          <div className="module-tenant-grid">
            {filteredEvents.map((item) => (
              <div className="module-tenant-card" key={item.id}>
                <h4>{item.title}</h4>
                <p>
                  <MapPin size={14} style={{ verticalAlign: "-2px" }} />{" "}
                  {item.location}
                </p>
                <p>
                  <CalendarDays size={14} style={{ verticalAlign: "-2px" }} />{" "}
                  {item.dateLabel} · kuota {item.quota} · {item.tenantCount} tenant
                </p>
                <span
                  className={`module-status ${
                    item.status === "active" ? "approved" : "neutral"
                  }`}
                >
                  {item.status === "active" ? "Aktif" : "Ditutup"}
                </span>
                <div className="module-actions-row" style={{ marginTop: 10 }}>
                  <button
                    className="module-btn neutral"
                    onClick={() => openEventModal(item)}
                  >
                    Edit
                  </button>
                  <button
                    className="module-btn reject"
                    onClick={() => removeEvent(item)}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}

            {filteredEvents.length === 0 && (
              <div className="anggota-empty" style={{ gridColumn: "1 / -1" }}>
                <Inbox size={44} />
                <h3>Belum ada event</h3>
                <p>Tambahkan event untuk membuka pendaftaran tenant.</p>
              </div>
            )}
          </div>
        </>
      )}

      {/* Modal tenant */}
      {modal === "tenant" && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>Daftarkan Event Tenant</h2>
              <button onClick={() => setModal(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submitTenant}>
              <label>Event</label>
              <select
                name="eventId"
                value={tenantForm.eventId}
                onChange={changeTenant}
                required
              >
                <option value="">Pilih event aktif</option>
                {activeEvents.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {item.dateLabel}
                  </option>
                ))}
              </select>

              <label>Mahasiswa Pemilik Stan</label>
              <select
                name="userId"
                value={tenantForm.userId}
                onChange={changeTenant}
                required
              >
                <option value="">Pilih mahasiswa terverifikasi</option>
                {verifiedMembers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nama} — {item.nim}
                  </option>
                ))}
              </select>

              <label>Nama Stan / Booth</label>
              <input
                name="boothName"
                value={tenantForm.boothName}
                onChange={changeTenant}
                placeholder="Contoh: Stan Risoles Remansson"
                required
              />

              <label>Ringkasan Produk</label>
              <textarea
                name="productSummary"
                value={tenantForm.productSummary}
                onChange={changeTenant}
                rows={3}
                placeholder="Produk/jasa yang dijual di stan."
              />

              <label>Catatan Kebutuhan</label>
              <textarea
                name="notes"
                value={tenantForm.notes}
                onChange={changeTenant}
                rows={2}
                placeholder="Contoh: butuh 1 meja dan akses listrik."
              />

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
                  {saving ? "Menyimpan..." : "Daftarkan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal event */}
      {modal === "event" && (
        <div className="anggota-modal-overlay">
          <div className="anggota-modal">
            <div className="anggota-modal-header">
              <h2>{eventForm.id ? "Edit Event" : "Tambah Event"}</h2>
              <button onClick={() => setModal(null)} aria-label="Tutup">
                <X size={23} />
              </button>
            </div>

            <form className="anggota-form" onSubmit={submitEvent}>
              <label>Judul Event</label>
              <input
                name="title"
                value={eventForm.title}
                onChange={changeEvent}
                required
              />

              <label>Deskripsi</label>
              <textarea
                name="description"
                value={eventForm.description}
                onChange={changeEvent}
                rows={3}
              />

              <label>Tanggal</label>
              <input
                name="date"
                type="date"
                value={eventForm.date}
                onChange={changeEvent}
                required
              />

              <label>Lokasi</label>
              <input
                name="location"
                value={eventForm.location}
                onChange={changeEvent}
                required
              />

              <label>Kuota Tenant</label>
              <input
                name="quota"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={eventForm.quota}
                onChange={changeEvent}
                required
              />

              <label>Status</label>
              <select name="status" value={eventForm.status} onChange={changeEvent}>
                <option value="active">Aktif</option>
                <option value="closed">Ditutup</option>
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
