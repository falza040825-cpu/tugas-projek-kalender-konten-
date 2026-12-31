# Panduan Deployment & Go-Live — Yayasan Motivator Qur'an Content Operations

Dokumen ini merangkum konfigurasi, arsitektur koneksi, serta langkah operasional untuk menjalankan aplikasi **Yayasan Motivator Qur'an Content Operations** secara lokal maupun *production* (Vercel + Railway/VPS + MySQL).

---

## 1. Arsitektur Koneksi

```text
Browser / HP Tim (Vercel HTTPS)
   └── Fetch API + Authorization: Bearer <JWT> (src/services/apiClient.js)
         └── Backend REST API (Express.js /api/v1 — Railway / Render / VPS)
               └── Database MySQL 8+ (mysql2/promise)
```

- **Frontend:** Vite + Vanilla JavaScript/CSS (tanpa framework berat & tanpa dependency HTTP eksternal).
- **Konfigurasi Mode:** `src/config/appConfig.js` otomatis mengunci fitur demo ketika `VITE_APP_MODE=production` atau ketika `VITE_API_BASE_URL` diarahkan ke server HTTPS non-localhost:
  - Menyembunyikan **Quick Demo Login**, kredensial dummy, dan tombol **Reset dummy** di halaman login.
  - Menyembunyikan **Quick Switch Role** di Topbar dan halaman Manajemen Tim.
  - Memblokir *fallback* login/aktivasi lokal saat server offline.
  - Menyembunyikan tombol Telepon/Video Call lokal (preview kamera tanpa signaling).
  - Mengaktifkan *auto-polling* sinkronisasi berkala (`VITE_SYNC_POLL_INTERVAL_MS`, default `15000` ms) saat sesi JWT aktif.

---

## 2. Menjalankan Secara Lokal (Frontend + Backend + MySQL)

### A. Database & Backend (`sot_backend/backend`)
1. Pastikan MySQL berjalan dan import skema awal dari `sot_backend/database/demoData.sql`.
2. Konfigurasikan `sot_backend/backend/.env`:
   ```env
   PORT=4000
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=password_mysql_anda
   DB_NAME=ymq_content_ops
   JWT_SECRET=ganti_dengan_secret_acak_minimal_32_karakter
   CORS_ORIGIN=http://localhost:5173
   ```
3. Jalankan server backend:
   ```bash
   npm install
   npm run dev
   ```
4. Verifikasi health check: `http://localhost:4000/api/v1/health` harus mengembalikan HTTP `200 OK` dengan `"database": "connected"`.

### B. Frontend (`sot-content-studio`)
1. Salin `.env.example` menjadi `.env` (file `.env` otomatis diabaikan oleh `.gitignore`):
   ```env
   VITE_API_BASE_URL=http://localhost:4000/api/v1
   VITE_API_TIMEOUT_MS=10000
   VITE_APP_MODE=production
   VITE_SYNC_POLL_INTERVAL_MS=15000
   VITE_ENABLE_LOCAL_CALL_PREVIEW=false
   ```
2. Jalankan frontend:
   ```bash
   npm install
   npm run dev
   ```
3. Buka `http://localhost:5173`. Setelah login, indikator **`Server Aktif`** dan tombol sinkronisasi **`↻`** akan tampil di Topbar.

---

## 3. Deploy Production (Railway + MySQL + Vercel)

### Langkah 1 — Deploy Backend & MySQL (Railway)
1. Push folder `sot_backend/backend` ke repository GitHub terpisah (pastikan `.env` dan `node_modules/` ada di `.gitignore`).
2. Di [Railway](https://railway.app), buat **New Project**:
   - Tambahkan **Database → MySQL**, lalu import `demoData.sql` menggunakan kredensial public MySQL Railway.
   - Tambahkan **GitHub Repo** untuk backend Express.js Anda.
3. Atur **Variables** pada service backend Railway:
   ```env
   PORT=4000
   DB_HOST=<MYSQLHOST>
   DB_PORT=<MYSQLPORT>
   DB_USER=<MYSQLUSER>
   DB_PASSWORD=<MYSQLPASSWORD>
   DB_NAME=<MYSQLDATABASE>
   JWT_SECRET=<hasil openssl rand -hex 32>
   CORS_ORIGIN=https://<DOMAIN-VERCEL-ANDA>.vercel.app
   ```
4. Aktifkan **Generate Domain** di tab *Settings → Networking*, lalu pastikan `https://<domain-backend>/api/v1/health` mengembalikan `200 OK`.

### Langkah 2 — Konfigurasi Frontend (Vercel)
Proyek ini sudah dilengkapi `vercel.json` (SPA rewrite) dan `vite.config.js` (`base: '/'`).

1. Buka dashboard proyek di [Vercel](https://vercel.com) → **Settings → Environment Variables**.
2. Tambahkan variabel berikut untuk environment **Production**:
   | Key | Value |
   | --- | --- |
   | `VITE_API_BASE_URL` | `https://<domain-backend-anda>/api/v1` |
   | `VITE_APP_MODE` | `production` |
   | `VITE_SYNC_POLL_INTERVAL_MS` | `15000` |
   | `VITE_ENABLE_LOCAL_CALL_PREVIEW` | `false` |
3. Lakukan **Redeploy** agar Vite menyuntikkan variabel environment tersebut ke bundle produksi.

---

## 4. Checklist Keamanan & UAT Sebelum Dipakai Perusahaan

- [ ] **Kredensial produksi:** Ganti seluruh password akun demo bawaan dengan password kuat dan hapus akun dummy yang tidak dipakai.
- [ ] **Pendaftaran tim resmi:** Login sebagai **Ketua Tim** → buka **Manajemen Tim** → daftarkan email asli anggota tim (*Invite-Only*) → minta masing-masing anggota melakukan aktivasi di tab **Aktivasi Akun**.
- [ ] **Verifikasi Production Mode:** Pastikan di domain Vercel tidak ada tombol *Quick Demo Login*, *Reset dummy*, maupun *Quick Switch Role*.
- [ ] **Uji lintas perangkat (Pilot Test):** Uji 1 siklus penuh (Buat Konten → Estafet → ACC/Revisi/Recall → Upload Media → Publikasi → Diskusi Tim) menggunakan minimal 2 perangkat berbeda (laptop Ketua Tim + HP Anggota Tim).
- [ ] **Penyimpanan & Backup:** Jadwalkan backup rutin database MySQL dan pastikan folder penyimpanan unggahan media berada di volume permanen atau Object Storage (S3/R2/Cloudinary).

