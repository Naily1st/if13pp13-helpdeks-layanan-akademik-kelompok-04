# Sistem Layanan Akademik UISI (UISI Academic Service System)

Proyek mata kuliah **Proyek Pengembangan Perangkat Lunak (IF13PP13)** — Departemen Informatika, Universitas Internasional Semen Indonesia (UISI).  
Snapshot implementasi ini mencakup keseluruhan **Epic 1 (`EP-01` / Sprint 1): Fitur Dasar Mahasiswa** yang terintegrasi penuh antara antarmuka **React + TypeScript** dengan **Backend REST API (Express)** dan database relasional **SQLite + Drizzle ORM**.

---

## 1. Arsitektur Teknologi

- **Frontend:** React 19, TypeScript, React Router v7, Tailwind CSS v4, Vite 8
- **Backend REST API:** Node.js, Express 4, TypeScript (`tsx`)
- **Database & ORM:** SQLite (`better-sqlite3` dengan mode WAL & Foreign Keys aktif) + **Drizzle ORM** & **Drizzle Kit**
- **Keamanan (`NFR-01`):**
  - Hashing password di sisi server menggunakan algoritma KDF **`scrypt`** (`node:crypto`) dengan *per-user random salt* (16-byte) dan perbandingan *constant-time* (`timingSafeEqual`).
  - Manajemen sesi berbasis server pada tabel `sessions` menggunakan **HTTP-Only Cookie** (`uisi_sla_session`, `SameSite=Lax`) di mana hanya hash SHA-256 dari token yang disimpan pada database.
  - Middleware otorisasi berbasis peran (`requireAuth` & `requireRole`) di sisi backend maupun proteksi rute di sisi frontend.

---

## 2. Struktur Skema Database SQLite (`server/db/schema.ts`)

1. **`users` (`[DB-01]`):** Menyimpan identitas pengguna (`id`, `nama`, `nim` unik, `prodi`, `email` unik, `password_hash`, `password_salt`, `role` [`mahasiswa` | `superadmin`], `created_at`, `updated_at`).
2. **`sessions` (`[DB-01]` / `[NFR-01]`):** Menyimpan sesi login aktif (`id`, `token_hash` unik, `user_id` FK ke `users.id`, `expires_at`, `created_at`).
3. **`service_categories` (`[DB-02]`):** Master kategori layanan akademik (`id`, `nama`, `slug`, `created_at`).
4. **`target_units` (`[DB-02]`):** Master unit penyelenggara tujuan (`id`, `nama`, `kode`, `created_at`).
5. **`services` (`[DB-02]`):** Katalog layanan akademik (`id`, `nama`, `category_id` FK, `target_unit_id` FK, `deskripsi`, `is_active`, `created_at`, `updated_at`).
6. **`service_requirements` (`[DB-02]`):** Daftar dokumen persyaratan terurut per layanan (`id`, `service_id` FK ke `services.id`, `deskripsi`, `urutan`).

---

## 3. Daftar Endpoint REST API Sprint 1 (`EP-01`)

| Metode | Endpoint | Hak Akses | Deskripsi & Kaitan Backlog |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Publik | Pemeriksaan status server API |
| `POST` | `/api/auth/register` | Publik | `[PB-01]` / `[IMP-02]` Registrasi mandiri akun Mahasiswa + validasi input |
| `POST` | `/api/auth/login` | Publik | `[PB-01]`, `[PB-02]`, `[IMP-03]` Autentikasi berbasis role (`mahasiswa` / `superadmin`) |
| `GET` | `/api/auth/me` | Sesi Aktif / Publik | Mengambil profil sesi pengguna yang sedang login |
| `POST` | `/api/auth/logout` | Sesi Aktif | Menghapus sesi di database & membersihkan HTTP-Only Cookie |
| `GET` | `/api/services` | Login (`mahasiswa` / `superadmin`) | `[PB-03]` / `[IMP-05]` Daftar katalog layanan (mendukung `?search=`, `?kategori=`, `?unitTujuan=`) |
| `GET` | `/api/services/:id` | Login (`mahasiswa` / `superadmin`) | `[PB-03]` / `[IMP-05]` Detail informasi lengkap & persyaratan layanan |
| `GET` | `/api/admin/summary` | Khusus `superadmin` | `[PB-02]` / `[IMP-03]` Ringkasan metrik layanan, kategori, unit, & mahasiswa terdaftar |

---

## 4. Cara Menjalankan Sistem di Lokal

**Prasyarat:** Node.js v20+ (direkomendasikan Node.js v22 LTS).

1. **Instal dependensi proyek:**
   ```bash
   npm install --legacy-peer-deps
   ```
2. **(Opsional) Konfigurasi environment:**  
   Secara bawaan sistem otomatis membuat berkas SQLite di `./data/uisi_academic.sqlite` dan menjalankan server API pada port `3001`. Anda dapat menyalin `.env.example` menjadi `.env` bila ingin mengubah port atau lokasi database.
3. **Jalankan migrasi & seeder awal (otomatis juga dijalankan saat server start):**
   ```bash
   npm run db:seed
   ```
4. **Jalankan sistem (Backend API + Frontend Vite secara bersamaan):**
   ```bash
   npm run dev
   ```
   - **Aplikasi Web (Frontend):** http://localhost:3000/
   - **Backend REST API:** http://localhost:3001/api/health
5. **Perintah tambahan untuk pengujian & inspeksi database:**
   - Menjalankan pengujian integrasi otomatis Sprint 1 (`[QA-01]`, `[QA-02]`, `[QA-03]`):
     ```bash
     npm test
     ```
   - Pemeriksaan tipe TypeScript (`tsc --noEmit`):
     ```bash
     npm run lint
     ```
   - Membuka antarmuka tabel **Drizzle Studio**:
     ```bash
     npm run db:studio
     ```

---

## 5. Data Contoh (Akun Sintetis Aman untuk Pengujian)

Seluruh data uji menggunakan identitas sintetis sesuai kebijakan etika data pada PRD:

| Peran (`Role`) | Portal Login | Email | Password | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| **Mahasiswa** | `/login` | `budi@student.uisi.ac.id` | `mahasiswa123` | Budi Santoso · NIM `3012310001` · Informatika |
| **Superadmin** | `/admin/login` | `admin@uisi.ac.id` | `admin123` | Superadmin Akademik UISI |

---

## 6. Batas Aktual Implementasi (Status Versi UTS)

### Selesai & Berfungsi Penuh (`EP-01` / Sprint 1)
- **`[PB-01]` Registrasi dan Login Mahasiswa (`FR-01`):** Formulir registrasi mandiri, validasi field di sisi frontend & backend (termasuk format angka NIM, format email, kecocokan & panjang password, cek duplikasi email/NIM), hashing password `scrypt`, serta login mahasiswa.
- **`[PB-02]` Autentikasi dan Hak Akses Pengguna (`FR-02`, `NFR-01`):** Pemisahan portal login Mahasiswa (`/login`) dan Superadmin (`/admin/login`), sesi HTTP-Only Cookie di database `sessions`, pembatasan akses halaman & endpoint API berdasarkan role, serta dashboard awal masing-masing role.
- **`[PB-03]` Katalog Layanan Akademik (`FR-03`):** Skema relasional katalog layanan di SQLite + Drizzle ORM, pencarian & pemfilteran berdasarkan kategori dan unit tujuan, serta halaman detail informasi layanan beserta daftar persyaratan dokumen.

### Belum Selesai / Direncanakan untuk Iterasi Berikutnya (`EP-02` / Sprint 2+)
- **`[PB-04]` Formulir Pengajuan Layanan (`FR-04`):** Saat ini tombol *"Ajukan Layanan (Sprint 2)"* pada halaman detail layanan dinonaktifkan sebagai penanda batas iterasi.
- **`[PB-05]` Upload Dokumen Persyaratan (`FR-05`)** dan **`[PB-06]` Generator Nomor Tiket Permohonan (`FR-06`)**.
- **Modul Pengelolaan Permohonan & CRUD Katalog pada Dashboard Superadmin (`FR-07` s.d. `FR-10`):** Saat ini tersedia dalam bentuk kerangka navigasi terproteksi pada panel Superadmin.

---

## 7. Desain UI/UX (Figma)

- **Prototipe Antarmuka Sistem Layanan Akademik UISI:** [Buka Desain di Figma](https://www.figma.com/design/hFkko1QJbvGo5Z8KG7GnIe/app-pppl-ui?node-id=1-1287&t=0MFSPpLQuvIYQSUz-1)
