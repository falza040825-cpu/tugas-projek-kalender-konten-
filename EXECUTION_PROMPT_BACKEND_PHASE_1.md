# EXECUTION PROMPT — Backend Phase 1: Project Foundation & Database Setup

Gunakan prompt ini untuk mengeksekusi **Phase 1 — Project Foundation, Database Pool & Health Check** setelah pengguna menyetujui seluruh dokumen SOT Backend (Phase 0).

---

## Prompt Siap Pakai untuk Agen Backend

```text
Kamu adalah agen backend untuk proyek **Yayasan Motivator Qur'an — Content Operations (StudioFlow)**.
Kita telah menyetujui seluruh dokumen SOT Phase 0. Sekarang jalankan HANYA **Phase 1 — Project Foundation, Database Pool & Health Check** sesuai kontrak kerja.

### 1. Dokumen SOT Wajib Dibaca Terlebih Dahulu
Sebelum menulis satu baris kode pun, baca dan patuhi keempat dokumen berikut:
1. `sot_backend/agent.md` (aturan layer, larangan ORM, larangan string concatenation SQL, wajib phase-gate)
2. `sot_backend/docs/implementation_plan.md` (struktur folder `backend/` & scope Phase 1)
3. `sot_backend/docs/prd.md` (NFR keamanan, transaksi ACID, envelope standar)
4. `sot_backend/docs/API_SPECH.md` (kontrak `GET /api/v1/health` & format response envelope)
5. `sot_backend/database/demoData.sql` (skema 16 tabel MySQL 8+ & data seed)

### 2. Ruang Lingkup Kerja Phase 1 (DILARANG melampaui Phase 1)
Buat direktori `backend/` di root workspace dengan langkah berikut:

1. **Inisialisasi Proyek (`backend/package.json` & `.env.example`):**
   - Gunakan `"type": "module"` (ESM).
   - Install hanya dependency dasar yang disetujui untuk fondasi: `express`, `mysql2`, `dotenv`, `cors`, `helmet`, `bcryptjs` (untuk `seedRunner.js` hash password akun demo).
   - Tambahkan script npm: `"start": "node src/server.js"`, `"dev": "node --watch src/server.js"`, `"db:seed": "node src/utils/seedRunner.js"`.
   - Buat `backend/.env.example` berisi `PORT`, `NODE_ENV`, `CORS_ORIGIN`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=ymq_content_ops`, `JWT_SECRET`, `JWT_EXPIRES_IN=24h`, `UPLOAD_DIR=uploads`.
   - Buat `backend/.gitignore` agar `node_modules/`, `.env`, dan `uploads/*` tidak masuk Git.

2. **Konfigurasi Lingkungan & Pool MySQL (`mysql2/promise` — TANPA ORM):**
   - `backend/src/config/env.js`: muat `.env` dengan nilai default aman untuk dev & validasi variabel penting.
   - `backend/src/config/db.js`: buat connection pool `mysql2/promise` (`connectionLimit: 10`, `waitForConnections: true`, `timezone: '+07:00'`), helper `query(sql, params)`, `pingDatabase()`, dan helper transaksi ACID `withTransaction(callback)` yang menangani `beginTransaction()`, `commit()`, `rollback()`, dan `release()` pada blok `finally`.

3. **Utilitas Inti & Middleware Dasar:**
   - `backend/src/utils/appError.js`: kelas `AppError(statusCode, message, errorCode, errors)`.
   - `backend/src/utils/response.js`: helper `sendSuccess(res, { statusCode, message, data, meta })` dan `sendError(res, { statusCode, message, errorCode, errors })` sesuai envelope standar `API_SPECH.md`.
   - `backend/src/utils/roleConstants.js`: konstanta 5 peran (`Ketua Tim`, `Copywriter`, `Talent`, `Editor`, `Desain Grafis`), 8 tahap Ketua Tim, 4 kolom Anggota Tim, status kanonik, dan urgensi (`Biasa`, `Sedang`, `Penting`).
   - `backend/src/middleware/errorMiddleware.js`: middleware `notFoundHandler` (`404`) dan `globalErrorHandler` (tanpa membocorkan stack trace saat `NODE_ENV=production`).

4. **Express App, Routing Dasar & Health Check Endpoint:**
   - `backend/src/controllers/healthController.js`: handler `getHealth` yang memanggil `pingDatabase()` (`SELECT 1`).
   - `backend/src/routes/healthRoutes.js` & `backend/src/routes/index.js`: mount `/health` di bawah prefix `/api/v1`.
   - `backend/src/app.js`: pasang `helmet()`, `cors()`, `express.json()`, `express.urlencoded()`, mount `/api/v1`, lalu `notFoundHandler` dan `globalErrorHandler`.
   - `backend/src/server.js`: jalankan HTTP server di `env.port` dan tangani graceful shutdown (`SIGINT` / `SIGTERM`) untuk menutup pool MySQL.

5. **Database Seed Runner (`backend/src/utils/seedRunner.js`):**
   - Baca `sot_backend/database/demoData.sql` dan jalankan secara aman ke MySQL (memerlukan `multipleStatements: true` khusus koneksi seed), lalu perbarui `password_hash` pada 7 akun demo (`ketua@tim.com`, `copywriter@tim.com`, `dendi@ymq.demo`, `talent@tim.com`, `editor@tim.com`, `desain@tim.com`, `siti@ymq.demo`) menggunakan hash `bcryptjs` nyata (`cost = 10`) sesuai password demo yang didokumentasikan di `demoData.sql`.

### 3. Checklist Verifikasi Wajib Phase 1
Jalankan dan laporkan hasil jujur dari seluruh pemeriksaan ini:
- [ ] `backend/package.json` tidak memuat ORM apa pun (`prisma`, `sequelize`, `typeorm`, `knex`, dll.).
- [ ] Seluruh file JS lulus cek sintaks (`node --check`).
- [ ] Uji import & start server Express; verifikasi `GET /api/v1/health` mengembalikan HTTP `200` (atau laporkan secara jujur jika service MySQL lokal belum menyala / kredensial `.env` belum dikonfigurasi pengguna).
- [ ] Jika MySQL lokal aktif, jalankan `npm run db:seed` di `backend/` dan verifikasi 16 tabel & seluruh row seed (`7 users`, `13 content_items`, `8 media_assets`, `9 chat_messages`, dll.) terisi tanpa error.
- [ ] Tidak ada file frontend (`src/`, `index.html`, `package.json` root) yang dimodifikasi.

### 4. Stop Condition (Phase Gate Wajib)
- JANGAN mulai mengerjakan endpoint Auth (`POST /auth/login`), Users, Dashboard, Contents, Pipeline, Assets, Notifications, Chat, atau Reports pada Phase 1.
- Setelah laporan Phase 1 selesai (file berubah, hasil validasi, batasan/kendala DB bila ada), wajib berhenti dan tutup laporan dengan:
  **Menunggu persetujuan Phase 2.**
```

