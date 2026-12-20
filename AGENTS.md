# Aturan Kerja Dua Tab OpenCode (Satu Folder)

Proyek ini dipakai **dua sesi OpenCode sekaligus pada folder yang sama**.
Saat memulai, pengguna akan menyebut **"kamu tab 1"** atau **"kamu tab 2"**.
Patuhi batas wilayah di bawah ini. Tujuannya supaya kedua tab tidak saling
menimpa pekerjaan.

## 1. Wilayah file

### Tab 1 — Portal Mahasiswa
Boleh mengedit:
- `frontend-web/src/pages/StudentPortal.jsx`
- `frontend-web/src/pages/StudentPortal.css`
- `frontend-web/src/components/ProfileCalendar.jsx`
- `frontend-web/src/components/ProfileCalendar.css`
- `frontend-web/src/pages/PublicPayment.jsx`
- `frontend-web/src/pages/PublicPayment.css`

### Tab 2 — Panel Admin & Autentikasi
Boleh mengedit:
- `frontend-web/src/pages/Dashboard.*`
- `frontend-web/src/pages/DataAnggota.*`
- `frontend-web/src/pages/MasterMahasiswa.jsx`
- `frontend-web/src/pages/Pesanan.jsx`
- `frontend-web/src/pages/Marketplace.*`
- `frontend-web/src/pages/EventTenant.jsx`
- `frontend-web/src/pages/DanaDarurat.jsx`
- `frontend-web/src/pages/Pengaturan.*`
- `frontend-web/src/pages/AuditLog.*`
- `frontend-web/src/pages/Login.*`
- `frontend-web/src/components/RegisterModal.*`
- `frontend-web/src/components/Sidebar.jsx`
- `frontend-web/src/components/Header.jsx`

### File bersama — WAJIB izin pengguna sebelum diubah
- `frontend-web/src/App.jsx`, `App.css`, `main.jsx`, `index.css`
- `frontend-web/src/pages/Modules.css` (dipakai portal & admin)
- `package.json`, `package-lock.json`, `vite.config.mjs`
- `.env`, `server.js`, `src/**`, `databases/**`, `scripts/**`
- `AGENTS.md`
- `uploads/**`

Jangan mengedit file milik tab lain. Jika terpaksa, **berhenti dan tanya**.

## 2. Larangan (agar tidak saling mengganggu)
- Jangan `git checkout`, `git switch`, `git reset`, `git stash`, `git merge`,
  `git rebase`, atau pindah branch. Branch tetap `final-web`.
- Jangan commit/push kecuali diminta, dan hanya satu tab yang melakukannya.
- Jangan `npm run setup`, drop database, atau mengubah data seed saat tab lain aktif.
- Jangan `npm install` tanpa memberi tahu (mengubah `package.json` bersama).
- Jangan menghapus atau mengganti nama file yang bukan buatanmu.
- Jangan menjalankan server backend kedua (port 3000 dipakai bersama).

## 3. Runtime
- Backend: satu instance di `http://localhost:3000` (jangan start ulang tanpa memberi tahu).
- Dev server:
  - Tab 1 → `http://localhost:5173` (`npm run dev -- --port 5173`)
  - Tab 2 → `http://localhost:5174` (`npm run dev -- --port 5174`)
- Database dipakai bersama (`db_koperasi_kampus`). Perubahan data terlihat di dua tab.
- Perubahan kode langsung terlihat di dua tab (satu folder, hot reload).

## 4. Kalau butuh file bersama
Tulis dulu di jawaban: file apa, bagian mana, dan alasannya. Tunggu konfirmasi
pengguna sebelum mengedit. Ini mencegah dua tab menimpa baris yang sama.
