# Sistem Layanan Akademik UISI (UISI Academic Service System)

Proyek mata kuliah **Proyek Pengembangan Perangkat Lunak (IF13PP13)** — Departemen Informatika, Universitas Internasional Semen Indonesia (UISI).  
Sistem ini mengintegrasikan antarmuka **React + TypeScript** dengan **Backend REST API (Express)** dan basis data relasional **PostgreSQL + Drizzle ORM**.

---

## 1. Arsitektur Teknologi

- **Frontend:** React 19, TypeScript, React Router v7, Tailwind CSS v4, Vite 8
- **Backend REST API:** Node.js, Express 4, TypeScript (`tsx`)
- **Database & ORM:** **PostgreSQL 16** (`pg` / `node-postgres`) + **Drizzle ORM** & **Drizzle Kit** (dengan penegakan *Foreign Keys* `ON DELETE RESTRICT/CASCADE`, *unique constraints*, dan tipe `ENUM` native)
- **Keamanan (`NFR-01`):**
  - Hashing password di sisi server menggunakan algoritma KDF **`scrypt`** (`node:crypto`) dengan *per-user random salt* (16-byte) dan perbandingan *constant-time* (`timingSafeEqual`).
  - Manajemen sesi berbasis server pada tabel `sessions` menggunakan **HTTP-Only Cookie** (`uisi_sla_session`, `SameSite=Lax`) di mana hanya hash SHA-256 dari token yang disimpan pada database.
  - Pembatasan percobaan login gagal (*rate limiting* `HTTP 429`) dan middleware otorisasi berbasis peran (`requireAuth` & `requireRole`).

---

## 2. Struktur Skema Database PostgreSQL (`server/db/schema.ts`)

1. **`users` (`[DB-01]`):** Menyimpan identitas pengguna (`id`, `nama`, `nim` unik, `prodi`, `email` unik, `password_hash`, `password_salt`, `role` [`user_role` enum: `mahasiswa` | `superadmin`], `created_at`, `updated_at`).
2. **`sessions` (`[DB-01]` / `[NFR-01]`):** Menyimpan sesi login aktif (`id`, `token_hash` unik, `user_id` FK `ON DELETE CASCADE` ke `users.id`, `expires_at`, `created_at`).
3. **`service_categories` (`[DB-02]`):** Master kategori layanan akademik (`id`, `nama`, `slug`, `created_at`).
4. **`target_units` (`[DB-02]`):** Master unit penyelenggara tujuan (`id`, `nama`, `kode`, `created_at`).
5. **`services` (`[DB-02]`):** Katalog layanan akademik (`id`, `nama`, `category_id` FK `ON DELETE RESTRICT`, `target_unit_id` FK `ON DELETE RESTRICT`, `deskripsi`, `is_active`, `created_at`, `updated_at`).
6. **`service_requirements` (`[DB-02]`):** Daftar dokumen persyaratan terurut per layanan (`id` serial, `service_id` FK `ON DELETE CASCADE` ke `services.id`, `deskripsi`, `urutan`).
7. **`service_requests`, `ticket_sequences`, `request_status_logs`, `request_documents`, `request_result_documents` (`[DB-03]` / `EP-02` & `EP-03`):** Mengelola pengajuan layanan, nomor tiket unik (`UISI-YYYY-NNNN`), dokumen persyaratan, riwayat perubahan status, serta dokumen hasil layanan.

---

## 3. Cara Menjalankan Sistem di Lokal

**Prasyarat:** Node.js v20+ dan **Docker Desktop** (atau server PostgreSQL lokal / cloud seperti Neon & Supabase).

1. **Instal dependensi proyek:**
   ```bash
   npm install --legacy-peer-deps
   ```
2. **Nyalakan database PostgreSQL (via Docker Compose):**
   ```bash
   docker compose up -d
   ```
   *(Atau salin `.env.example` menjadi `.env` dan isi `DATABASE_URL` jika menggunakan PostgreSQL eksternal/cloud).*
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
   - Menjalankan pengujian integrasi otomatis (`npm test`):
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

## 4. Data Contoh (Akun Sintetis Aman untuk Pengujian)

| Peran (`Role`) | Portal Login | Email | Password | Keterangan |
| :--- | :--- | :--- | :--- | :--- |
| **Mahasiswa** | `/login` | `budi@student.uisi.ac.id` | `mahasiswa123` | Budi Santoso · NIM `3012310001` · Informatika |
| **Superadmin** | `/admin/login` | `admin@uisi.ac.id` | `admin123` | Superadmin Akademik UISI |

---

## 5. Desain UI/UX (Figma)

- **Prototipe Antarmuka Sistem Layanan Akademik UISI:** [Buka Desain di Figma](https://www.figma.com/design/hFkko1QJbvGo5Z8KG7GnIe/app-pppl-ui?node-id=1-1287&t=0MFSPpLQuvIYQSUz-1)
