import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,  CheckCircle2
} from "lucide-react";

import "./ProfileCalendar.css";

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember"
];

const KATEGORI = ["Pajak", "Aplikasi", "Pembayaran", "Akademik", "Lainnya"];

const tanggalKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

const formatTanggal = (value) => {
  const date = new Date(`${value}T00:00:00`);
  return `${date.getDate()} ${BULAN[date.getMonth()]} ${date.getFullYear()}`;
};

export default function ProfileCalendar({ studentId, systemEvents = [] }) {
  const hariIni = new Date();
  const [bulan, setBulan] = useState(hariIni.getMonth());
  const [tahun, setTahun] = useState(hariIni.getFullYear());
  const [events, setEvents] = useState([]);
  const [selectedDate, setSelectedDate] = useState(tanggalKey(hariIni));
  const [form, setForm] = useState({
    title: "",
    category: "Pembayaran",
    note: ""
  });
  const [error, setError] = useState("");

  const storageKey = `koperasiCalendar:${studentId || "mahasiswa"}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setEvents(raw ? JSON.parse(raw) : []);
    } catch {
      setEvents([]);
    }
  }, [storageKey]);

  const simpanEvents = (next) => {
    setEvents(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* abaikan */
    }
  };

  const tahunOptions = useMemo(() => {
    const now = new Date().getFullYear();
    return Array.from({ length: 9 }, (_, i) => now - 2 + i);
  }, []);

  const firstDay = new Date(tahun, bulan, 1);
  const daysInMonth = new Date(tahun, bulan + 1, 0).getDate();
  const offset = (firstDay.getDay() + 6) % 7;

  const calendarDays = useMemo(() => {
    const cells = [];

    for (let i = 0; i < offset; i += 1) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(tahun, bulan, day);
      cells.push({
        day,
        key: tanggalKey(date),
        weekend: date.getDay() === 0 || date.getDay() === 6,
        isToday: tanggalKey(date) === tanggalKey(hariIni)
      });
    }

    return cells;
  }, [bulan, tahun, daysInMonth, offset, hariIni]);

  const eventsByDate = useMemo(() => {
    const map = new Map();

    for (const event of [...events, ...systemEvents]) {
      const list = map.get(event.date) || [];
      list.push(event);
      map.set(event.date, list);
    }

    return map;
  }, [events, systemEvents]);

  const agendaBulanIni = useMemo(
    () =>
      [...events, ...systemEvents]
        .filter((event) => {
          const date = new Date(`${event.date}T00:00:00`);
          return date.getMonth() === bulan && date.getFullYear() === tahun;
        })
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events, systemEvents, bulan, tahun]
  );

  const gantiBulan = (arah) => {
    if (arah < 0) {
      if (bulan === 0) {
        setBulan(11);
        setTahun((prev) => prev - 1);
      } else {
        setBulan((prev) => prev - 1);
      }
    } else if (bulan === 11) {
      setBulan(0);
      setTahun((prev) => prev + 1);
    } else {
      setBulan((prev) => prev + 1);
    }
  };

  const pilihTanggal = (key) => {
    setSelectedDate(key);
    setError("");
    setForm({ title: "", category: "Pembayaran", note: "" });
  };

  const keHariIni = () => {
    const now = new Date();
    setBulan(now.getMonth());
    setTahun(now.getFullYear());
    setSelectedDate(tanggalKey(now));
  };

  const tambahAgenda = (e) => {
    e.preventDefault();

    if (!form.title.trim()) {
      setError("Nama agenda wajib diisi.");
      return;
    }

    const baru = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      title: form.title.trim(),
      category: form.category,
      note: form.note.trim()
    };

    simpanEvents([...events, baru]);
    setForm({ title: "", category: "Pembayaran", note: "" });
    setError("");
  };

  const hapusAgenda = (id) => {
    simpanEvents(events.filter((event) => event.id !== id));
  };

  return (
    <section className="profile-calendar">
      <div className="profile-calendar-head">
        <div>
          <span className="calendar-eyebrow">Agenda Penting</span>
          <h2>Kalender Pembayaran</h2>
          <p>
            Pantau pajak aplikasi, iuran, dan agenda kampus dalam satu kalender.
          </p>
        </div>
        <div className="calendar-head-meta">
          <span className="calendar-head-badge">
            {agendaBulanIni.length} agenda bulan ini
          </span>
          <button
            type="button"
            className="calendar-today-btn"
            onClick={keHariIni}
          >
            Hari ini
          </button>
        </div>
      </div>

      <div className="profile-calendar-layout">
        <div className="calendar-panel">
          <div className="calendar-toolbar">
            <button
              type="button"
              onClick={() => gantiBulan(-1)}
              aria-label="Bulan sebelumnya"
            >
              <ChevronLeft size={18} />
            </button>

            <div className="calendar-selectors">
              <select
                value={bulan}
                onChange={(e) => setBulan(Number(e.target.value))}
                aria-label="Pilih bulan"
              >
                {BULAN.map((nama, index) => (
                  <option key={nama} value={index}>
                    {nama}
                  </option>
                ))}
              </select>

              <select
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value))}
                aria-label="Pilih tahun"
              >
                {tahunOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => gantiBulan(1)}
              aria-label="Bulan berikutnya"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="calendar-weekdays">
            {HARI.map((hari, index) => (
              <span key={hari} className={index > 4 ? "weekend" : ""}>
                {hari}
              </span>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarDays.map((cell, index) => {
              if (!cell) {
                return (
                  <span key={`empty-${index}`} className="calendar-empty" />
                );
              }

              const daftar = eventsByDate.get(cell.key) || [];

              return (
                <button
                  key={cell.key}
                  type="button"
                  className={`calendar-day ${cell.isToday ? "today" : ""} ${
                    selectedDate === cell.key ? "selected" : ""
                  } ${cell.weekend ? "weekend" : ""} ${
                    daftar.length > 0 ? "has-event" : ""
                  }`}
                  onClick={() => pilihTanggal(cell.key)}
                  aria-label={`${cell.day} ${BULAN[bulan]} ${tahun}`}
                >
                  <span className="calendar-day-num">{cell.day}</span>
                  {daftar.length > 0 && (
                    <span className="calendar-dots">
                      {daftar.slice(0, 3).map((item, dotIndex) => (
                        <i
                          key={`${item.id}-${dotIndex}`}
                          className={String(
                            item.category || ""
                          ).toLowerCase()}
                        />
                      ))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="calendar-side">
          <div className="calendar-agenda-head">
            <div>
              <span>Tanggal dipilih</span>
              <strong>{formatTanggal(selectedDate)}</strong>
            </div>
            <CalendarDays size={20} />
          </div>

          <form className="calendar-form" onSubmit={tambahAgenda}>
            <label>Nama Agenda</label>
            <input
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="Contoh: Bayar pajak aplikasi"
              required
            />

            <div className="calendar-form-row">
              <div>
                <label>Tanggal</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label>Kategori</label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                >
                  {KATEGORI.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>
            </div>

            <label>Catatan</label>
            <textarea
              value={form.note}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, note: e.target.value }))
              }
              rows={2}
              placeholder="Nominal, link pembayaran, atau keterangan lain."
            />

            {error && <p className="calendar-error">{error}</p>}

            <button type="submit" className="calendar-save">
              <Plus size={16} /> Simpan Agenda
            </button>
          </form>
        </div>
      </div>

      <div className="calendar-agenda-section">
        <div className="calendar-agenda-list-head">
          <div>
            <strong>Agenda bulan ini</strong>
            <span>
              {agendaBulanIni.length} agenda • {BULAN[bulan]} {tahun}
            </span>
          </div>
          <CalendarDays size={18} />
        </div>

        {agendaBulanIni.length === 0 && (
          <div className="calendar-empty-state">
            <CalendarDays size={28} />
            <p>Belum ada agenda bulan ini. Tambahkan lewat formulir di atas.</p>
          </div>
        )}

        {agendaBulanIni.length > 0 && (
          <div className="calendar-agenda-grid">
            {agendaBulanIni.map((event) => (
              <article
                className={`calendar-agenda-card ${String(
                  event.category || ""
                ).toLowerCase()}`}
                key={event.id}
              >
                <span
                  className={`calendar-agenda-icon ${String(
                    event.category || ""
                  ).toLowerCase()}`}
                >
                  <CheckCircle2 size={15} />
                </span>

                <div className="calendar-agenda-copy">
                  <strong>{event.title}</strong>
                  <span>
                    {formatTanggal(event.date)} • {event.category}
                  </span>
                  {event.note && <p>{event.note}</p>}
                </div>

                {!event.system && (
                  <button
                    type="button"
                    onClick={() => hapusAgenda(event.id)}
                    aria-label="Hapus agenda"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
