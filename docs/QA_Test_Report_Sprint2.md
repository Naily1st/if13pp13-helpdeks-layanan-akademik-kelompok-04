# Dokumen Pengujian Perangkat Lunak (Test Case) & Audit Kesesuaian — Sprint 2

**Proyek:** Sistem Layanan Akademik UISI Berbasis Website (*UISI Academic Service System*)  
**Mata Kuliah:** IF13PP13 — Proyek Pengembangan Perangkat Lunak (Departemen Informatika UISI)  
**Versi Dokumen:** Versi 2.0 (Migrasi PostgreSQL 16, Formulir Pengajuan, Upload Dokumen, & Nomor Tiket Unik) — 14 Desember 2026 (Sprint 2 Review)

---

## 1. Identitas Dokumen & Proyek

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Produk / Proyek** | Sistem Layanan Akademik UISI Berbasis Website (*UISI Academic Service System*) |
| **Kode & Mata Kuliah** | IF13PP13 — Proyek Pengembangan Perangkat Lunak |
| **Cakupan Dokumen** | Sprint 2 — `[EP-02]` Pengajuan Layanan Akademik (`PB-04` (#48), `PB-05` (#49), `PB-06` (#50)) |
| **Tugas QA Terkait (GitHub Issues)** | `#93 [QA-05]`, `#94 [QA-06]`, `#95 [QA-07]` *(unassigned)*, `#101 [QA-08]`, `#102 [QA-09]`, `#107 [QA-10]`, `#108 [QA-11]` |
| **Padanan Kode Backlog CSV** | `[QA-04]` (`PB-04`), `[QA-05]` (`PB-05`), `[QA-06]` (`PB-06`) pada `Backlog_Sprint_UISI.csv` |
| **Ketua / Product Manager** | Naila Nur Hidayah (3012310029) |
| **Anggota Kelompok 4** | 1. Ruziqna Hadikafilardi Muhtarom (3012310039)<br>2. Naila Nur Hidayah (3012310029)<br>3. Gizha Nasywa I P (3012310012)<br>4. Em Sandi Satu Wiyanto (3012210013)<br>5. Moh. Arlyano Swandaru (3012310044) |
| **Tanggal Pengujian** | 14 Desember 2026 (Branch `feat/sprint-2`, commit `b5f96db`) |
| **Artefak yang Diuji** | 1. **Frontend React + TypeScript** (`src/pages/ServiceRequestFormPage.tsx`, `RequestConfirmationPage.tsx`, `MahasiswaRequestsPage.tsx`, `ServiceDetailPage.tsx`, `src/components/mahasiswa/DocumentUploadSection.tsx`; lulus `npm run lint` / `tsc --noEmit` 0 error)<br>2. **Backend REST API & PostgreSQL 16** (`server/routes/requests.ts`, `server/utils/fileStorage.ts`, `server/utils/ticketGenerator.ts`, `server/db/schema.ts`; lulus `npm test` **27/27 pass**)<br>3. **Dokumen PRD** (`PRD_Sistem_Layanan_Akademik_UISI.pdf` — `FR-04`, `FR-05`, `FR-06`, `NFR-01`, `NFR-02`, `NFR-03`) & **GitHub Project Board** (`helpdeks_layanan_akademik-04`) |

---

## 2. Tujuan, Ruang Lingkup, Pemetaan Issue, & Lingkungan Pengujian

### 2.1 Tujuan Pengujian

Dokumen ini disusun untuk memverifikasi secara objektif bahwa implementasi **Sprint 2 (`[EP-02] Pengajuan Layanan Akademik`)** pada aplikasi web *full-stack* (Frontend React 19 + Backend Express 4 REST API + Database **PostgreSQL 16** & Drizzle ORM pada branch `feat/sprint-2`) telah memenuhi seluruh kebutuhan fungsional (`FR-04`, `FR-05`, `FR-06`), kebutuhan non-fungsional keamanan, etika antarmuka, dan kualitas data (`NFR-01`, `NFR-02`, `NFR-03`), serta seluruh *User Acceptance Criteria* pada `#48`, `#49`, dan `#50`.

### 2.2 Pemetaan Silang Sub-Issue GitHub vs Backlog CSV

| Backlog & Referensi | GitHub Sub-Issue QA | Assignee GitHub | Padanan Backlog CSV (`Backlog_Sprint_UISI.csv`) | Cakupan Test Case Dokumen Ini |
| :--- | :--- | :---: | :---: | :--- |
| **`PB-04`** (#48)<br>Formulir Pengajuan (`FR-04`) | `#93 [QA-05]` — Menguji pengisian dan pengiriman formulir | `@emsandisatuwiyanto` | `[QA-04]` | `TC-S2-01` s.d. `TC-S2-07`, `API-S2-01` s.d. `API-S2-05`, `DB-S2-01` |
| **`PB-04`** (#48) | `#94 [QA-06]` — Menguji upload dan validasi dokumen | `@emsandisatuwiyanto` | *(Overlap dengan `PB-05`)* | `TC-S2-05`, `TC-S2-08` s.d. `TC-S2-10`, `API-S2-06` s.d. `API-S2-09` |
| **`PB-04`** (#48) | `#95 [QA-07]` — Menguji konsistensi penyimpanan dokumen & keterhubungannya | *(Unassigned — lihat `GAP-S2-01`)* | *(Overlap dengan `PB-05`)* | `TC-S2-08`, `TC-S2-11`, `TC-S2-12`, `DB-S2-01` |
| **`PB-05`** (#49)<br>Upload Dokumen (`FR-05`, `NFR-01`) | `#101 [QA-08]` — Menguji upload dan validasi dokumen | `@emsandisatuwiyanto` | `[QA-05]` | `TC-S2-08`, `TC-S2-09`, `TC-S2-10`, `API-S2-06`, `API-S2-07`, `API-S2-09` |
| **`PB-05`** (#49) | `#102 [QA-09]` — Menguji konsistensi penyimpanan dan keterhubungan dokumen | `@emsandisatuwiyanto` | `[QA-05]` *(pecahan)* | `TC-S2-11`, `TC-S2-12`, `TC-S2-13`, `API-S2-08`, `API-S2-10`, `API-S2-11`, `DB-S2-01` |
| **`PB-06`** (#50)<br>Nomor Tiket (`FR-06`, `NFR-03`) | `#107 [QA-10]` — Menguji keunikan dan pembuatan nomor tiket | `@emsandisatuwiyanto` | `[QA-06]` | `TC-S2-05`, `TC-S2-14`, `TC-S2-15`, `TC-S2-17`, `API-S2-12` |
| **`PB-06`** (#50) | `#108 [QA-11]` — Menguji keunikan nomor tiket, pencegahan duplikasi, & keterhubungannya | `@emsandisatuwiyanto` | `[QA-06]` *(pecahan)* | `TC-S2-15`, `TC-S2-16`, `API-S2-12`, `API-S2-13`, `DB-S2-01` |

### 2.3 Metode, Lingkungan, & Bahan Uji

- **Metode Pengujian:**
  1. *Black-Box E2E UI & Security Testing* berbasis Chromium (Playwright) terhadap aplikasi berjalan (`http://localhost:3000` & `http://localhost:3001`) — **17 skenario (`TC-S2-01` s.d. `TC-S2-17`)**.
  2. *Automated REST API & PostgreSQL Integration Testing* via `npm test` (`tsx server/__tests__/api.test.ts`, berbasis `node:test`) — **27 skenario lulus 100%** (14 skenario regresi Sprint 1 + **13 skenario baru Sprint 2** dalam ~2,11 detik).
  3. *Direct Database & Filesystem Consistency Verification* via `psql` terhadap PostgreSQL 16 (`service_requests`, `request_documents`, `ticket_sequences`, `request_status_logs`) dan inspeksi folder berkas fisik `uploads/requests/<requestId>/` (`DB-S2-01`).
  4. *Static Type Checking & Code Audit* via `npm run lint` (`tsc --noEmit` — 0 error).
- **Akun Uji:**
  - **Mahasiswa 1 (Pemilik):** `budi@student.uisi.ac.id` / `mahasiswa123` (Budi Santoso, NIM `3012310001`, Prodi Informatika)
  - **Mahasiswa 2 (Isolasi Akses):** `siti.qa.sprint2@student.uisi.ac.id` / `passwordQA123` (Siti Rahmawati QA, NIM `3012319992`, Prodi Sistem Informasi — dibersihkan setelah uji selesai)
  - **Superadmin:** `admin@uisi.ac.id` / `admin123`
- **Berkas Uji Upload (`/home/em/qa-sprint2-files/`):**
  - `dokumen_valid.pdf` (602 B, header `%PDF-1.4`)
  - `foto_valid.png` (190 B, header PNG `89 50 4E 47 0D 0A 1A 0A`)
  - `file_palsu.pdf` (94 B, berekstensi `.pdf` namun *magic bytes* bukan PDF/JPG/PNG)
  - `file_besar_6mb.pdf` (5,4 MB, melebihi batas maksimal 5 MB)

---

## 3. Matriks Audit Kesesuaian: Sprint 2 vs Implementasi Kodingan

| Item Backlog & Referensi | Sub-Issue Sprint 2 | Implementasi Frontend & Backend | Status Kesesuaian |
| :--- | :--- | :--- | :---: |
| **`PB-04`**<br>Formulir Pengajuan Layanan<br>*(Ref: `FR-04`, `NFR-02`, `NFR-03`, #48)* | `UI-10`, `UI-11`, `DB-03`, `IMP-09`, `IMP-10`, `QA-05`, `QA-06`, `QA-07` | **Frontend:** Tombol aktif `Ajukan Layanan Ini` pada `ServiceDetailPage.tsx` mengarah ke `/mahasiswa/layanan/:id/ajukan` (`ServiceRequestFormPage.tsx`). Menampilkan ringkasan identitas pemohon otomatis, input Semester, No. HP, Keperluan (min. 10 karakter), Catatan Tambahan, panel lampiran persyaratan, serta halaman konfirmasi `/mahasiswa/permohonan/:id` (`RequestConfirmationPage.tsx`) dan daftar `/mahasiswa/permohonan` (`MahasiswaRequestsPage.tsx`).<br><br>**Backend & DB (`[DB-03]`):** `POST /api/requests`, `GET /api/requests/my`, `GET /api/requests/:id` pada `server/routes/requests.ts`; validasi kolom wajib, panjang keperluan, dan regex nomor HP Indonesia (`PHONE_REGEX`); tabel PostgreSQL `service_requests` & `request_status_logs` dengan *Foreign Key* ke `users` & `services` serta proteksi isolasi akses lintas mahasiswa (`HTTP 403`). | **Sesuai** |
| **`PB-05`**<br>Upload Dokumen Persyaratan<br>*(Ref: `FR-05`, `NFR-01`, `NFR-02`, #49)* | `UI-12`, `IMP-11`, `IMP-12`, `IMP-13`, `INT-02`, `QA-08`, `QA-09` | **Frontend:** Panel pra-unggah pada `ServiceRequestFormPage.tsx` dan komponen `DocumentUploadSection.tsx` (dropdown jenis persyaratan, tombol *Unggah Dokumen*, validasi klien MIME & batas 5 MB, daftar berkas terunggah dengan aksi *Lihat*, *Unduh*, dan *Hapus*).<br><br>**Backend & DB:** `POST /api/requests/:id/documents`, `GET /api/requests/:id/documents/:docId/download`, dan `DELETE /api/requests/:id/documents/:docId` pada `server/routes/requests.ts` + `server/utils/fileStorage.ts`. Menggunakan `multer` memory storage (batas 5 MB), deteksi **magic bytes** (`detectMimeFromBuffer`: PDF/PNG/JPEG), sanitasi nama berkas & proteksi *path traversal*, header `X-Content-Type-Options: nosniff`, *rollback* berkas fisik jika insert DB gagal, serta otorisasi ketat (hanya pemilik atau Superadmin). | **Sesuai** *(dengan 1 catatan UX minor: `GAP-S2-02`)* |
| **`PB-06`**<br>Pembuatan Nomor Tiket Permohonan<br>*(Ref: `FR-06`, `NFR-02`, `NFR-03`, #50)* | `UI-13`, `IMP-14`, `IMP-15`, `INT-03`, `QA-10`, `QA-11` | **Frontend:** Kartu khusus **Nomor Tiket Permohonan** (`UISI-YYYY-NNNN`) pada `RequestConfirmationPage.tsx` lengkap dengan banner konfirmasi, tombol **Salin Nomor Tiket** (`Tersalin`), tampilan badge nomor tiket di `MahasiswaRequestsPage.tsx`, serta kolom pencarian berdasarkan nomor tiket.<br><br>**Backend & DB:** `generateUniqueTicketNumber()` pada `server/utils/ticketGenerator.ts` memakai operasi atomik PostgreSQL `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` pada tabel `ticket_sequences` di dalam transaksi `db.transaction()`, dengan *unique constraint* pada `service_requests.ticket_number`. Endpoint `GET /api/requests/:id` mendukung pencarian langsung menggunakan ID maupun nomor tiket. | **Sesuai** |

---

## 4. Rincian Skenario Pengujian (Test Case) Sprint 2

### 4.1 Modul Formulir Pengajuan Layanan (`PB-04`, `FR-04`, #48 — `#93 [QA-05]`)

| Test ID | Skenario Pengujian | Pre-Condition | Langkah Pengujian | Data Uji | Expected Result | Actual Result | Status | Bukti Uji / Evidence |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **TC-S2-01** | Verifikasi tombol pengajuan layanan aktif pada halaman Detail Layanan | Login sebagai Mahasiswa (`budi@student.uisi.ac.id`) | 1. Buka `/mahasiswa/layanan/surat-keterangan-aktif-kuliah`.<br>2. Periksa tombol aksi pengajuan di bagian bawah kartu detail. | Layanan: `surat-keterangan-aktif-kuliah` | Tombol pengajuan aktif (tidak lagi nonaktif seperti Sprint 1) dan mengarah ke `/mahasiswa/layanan/surat-keterangan-aktif-kuliah/ajukan`. | Tombol **`Ajukan Layanan Ini`** tampil aktif dengan tautan menuju `/mahasiswa/layanan/surat-keterangan-aktif-kuliah/ajukan`. | **Pass** | Lampiran A.1 (`S2-TC01`) |
| **TC-S2-02** | Membuka formulir pengajuan & verifikasi identitas mahasiswa otomatis | Berada di halaman detail layanan | 1. Klik tombol **Ajukan Layanan Ini**.<br>2. Periksa ringkasan identitas pemohon, kolom input, dan panel dokumen persyaratan. | Akun: `Budi Santoso` (`3012310001`, Informatika) | Halaman `/mahasiswa/layanan/surat-keterangan-aktif-kuliah/ajukan` tampil memuat identitas pemohon otomatis, field Semester, No. HP, Keperluan, Catatan Tambahan, dan daftar 3 persyaratan. | Seluruh identitas (`Budi Santoso`, NIM `3012310001`, Prodi `Informatika`), field formulir, serta 3 slot persyaratan tampil lengkap dan responsif. | **Pass** | Lampiran A.2 (`S2-TC02`) |
| **TC-S2-03** | Validasi penolakan saat kolom wajib formulir dikosongkan | Berada di halaman formulir pengajuan | 1. Kosongkan field No. WhatsApp/HP dan Keperluan.<br>2. Klik **Kirim Pengajuan Layanan**. | No. HP: `""`<br>Keperluan: `""` | Sistem menolak pengiriman dan menampilkan alert *"Mohon lengkapi seluruh kolom wajib pada formulir."* beserta pesan error inline di bawah No. HP dan Keperluan. | Validasi klien memblokir submit tanpa menulis ke PostgreSQL; banner `role="alert"` menampilkan *"Mohon lengkapi seluruh kolom wajib pada formulir."* disertai error inline pada kedua field wajib. | **Pass** | Lampiran A.3 (`S2-TC03`) |
| **TC-S2-04** | Validasi panjang minimal keperluan (< 10 karakter) & format No. HP tidak valid | Berada di halaman formulir pengajuan | 1. Uji keperluan `"singkat"` (< 10 karakter).<br>2. Isi keperluan valid (> 10 karakter) namun No. HP `"12345"`.<br>3. Klik **Kirim Pengajuan Layanan**. | Keperluan: `"singkat"` lalu valid<br>No. HP: `"12345"` | Sistem menolak keperluan < 10 karakter di klien, serta server `POST /api/requests` (`HTTP 400`) menolak format No. HP tidak valid dengan pesan *"Format nomor HP tidak valid (contoh: 081234567890 atau +6281234567890)."* | Keperluan singkat ditolak validasi klien; saat keperluan valid dan No. HP `"12345"`, server mengembalikan `HTTP 400` dan UI menampilkan banner *"Mohon periksa kembali isian formulir pengajuan layanan."* beserta pesan error spesifik di bawah kolom No. HP. | **Pass** | Lampiran A.4 (`S2-TC04`) |
| **TC-S2-05** | Pengisian formulir valid disertai berkas awal PDF dan penyimpanan ke PostgreSQL | Berada di halaman formulir pengajuan | 1. Pilih Semester `Gasal 2026/2027`, isi No. HP `081234567890`, isi Keperluan & Catatan.<br>2. Lampirkan `dokumen_valid.pdf` pada persyaratan 1.<br>3. Klik **Kirim Pengajuan Layanan**. | No. HP: `081234567890`<br>Keperluan: *Persyaratan administrasi pendaftaran Beasiswa Unggulan UISI Semester Gasal 2026/2027*<br>Berkas: `dokumen_valid.pdf` | Data tersimpan di PostgreSQL (`service_requests`, `request_status_logs`, `request_documents`), nomor tiket unik diterbitkan, dan browser diarahkan ke `/mahasiswa/permohonan/:id` dengan banner sukses. | `POST /api/requests` (`HTTP 201`) membuat permohonan `req-317f26b3` dengan tiket **`UISI-2026-0052`**, status `Diajukan`, riwayat status awal tercatat, `dokumen_valid.pdf` terunggah (`1 berkas`), dan banner hijau *"Pengajuan Layanan Berhasil Dikirim"* tampil. | **Pass** | Lampiran A.5 (`S2-TC05`) |
| **TC-S2-06** | Akses formulir pengajuan dengan ID layanan tidak valid | Login sebagai Mahasiswa | 1. Akses langsung URL `/mahasiswa/layanan/id-layanan-tidak-ada/ajukan`. | ID: `id-layanan-tidak-ada` | Sistem menampilkan halaman *error state* *"Layanan Tidak Ditemukan"* beserta tombol **Kembali ke Katalog Layanan** tanpa crash. | `ServiceRequestFormPage.tsx` merender pesan *"Layanan Tidak Ditemukan"* beserta tombol navigasi kembali ke `/mahasiswa/katalog`. | **Pass** | Lampiran A.6 (`S2-TC06`) |
| **TC-S2-07** | Isolasi hak akses: mahasiswa lain mencoba mengakses detail permohonan Budi | Login sebagai Mahasiswa 2 (`siti.qa.sprint2@student.uisi.ac.id`) | 1. Akses langsung URL `/mahasiswa/permohonan/req-317f26b3` milik Budi. | Viewer: `siti.qa.sprint2@student.uisi.ac.id`<br>Target: `req-317f26b3` | Server menolak dengan `HTTP 403` dan UI menampilkan pesan *"Akses ditolak. Anda tidak berwenang melihat permohonan milik mahasiswa lain."* | `GET /api/requests/req-317f26b3` mengembalikan `HTTP 403 Forbidden`; halaman menampilkan kartu peringatan *"Tidak Dapat Membuka Permohonan — Akses ditolak. Anda tidak berwenang melihat permohonan milik mahasiswa lain."* | **Pass** | Lampiran A.7 (`S2-TC07`) |

### 4.2 Modul Upload, Validasi, Penyimpanan, & Hak Akses Dokumen (`PB-05`, `FR-05`, `NFR-01`, #49 — `#94 [QA-06]`, `#95 [QA-07]`, `#101 [QA-08]`, `#102 [QA-09]`)

| Test ID | Skenario Pengujian | Pre-Condition | Langkah Pengujian | Data Uji | Expected Result | Actual Result | Status | Bukti Uji / Evidence |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **TC-S2-08** | Upload dokumen PNG valid tambahan & verifikasi daftar berkas terhubung | Login sebagai Budi di `/mahasiswa/permohonan/req-317f26b3` (sudah ada `dokumen_valid.pdf`) | 1. Pilih jenis persyaratan ke-2 (*Bukti pembayaran UKT semester berjalan*).<br>2. Klik **Unggah Dokumen** dan pilih `foto_valid.png`. | Berkas: `foto_valid.png` (`190 B`, `image/png`) | `POST /api/requests/:id/documents` mengembalikan `HTTP 201`; daftar berkas bertambah menjadi `2 berkas` (`dokumen_valid.pdf` & `foto_valid.png`) lengkap dengan label, ukuran, dan tombol Lihat/Unduh/Hapus. | Berkas berhasil tersimpan ke PostgreSQL (`request_documents`) dan disk (`uploads/requests/req-317f26b3/`). UI memperbarui penghitung menjadi `2 berkas` dengan informasi lengkap pada kedua berkas. | **Pass** | Lampiran A.8 (`S2-TC08`) |
| **TC-S2-09** | Penolakan unggahan berkas berformat palsu (*magic bytes* tidak valid) | Berada di bagian *Dokumen Persyaratan Terunggah* pada detail permohonan | 1. Klik **Unggah Dokumen** dan pilih `file_palsu.pdf` (ekstensi `.pdf`, isi bukan PDF). | Berkas: `file_palsu.pdf` (`94 B`, isi teks palsu) | Validasi *magic bytes* server (`detectMimeFromBuffer`) menolak dengan `HTTP 400`, file tidak disimpan, dan UI menampilkan alert *"Format berkas tidak valid atau tidak didukung. Hanya menerima PDF, JPG, atau PNG."* | Server menolak unggahan (`HTTP 400`); banner alert merah tampil tepat di atas form upload dengan teks persis sesuai spesifikasi dan jumlah berkas tetap `2 berkas`. | **Pass** | Lampiran A.9 (`S2-TC09`) |
| **TC-S2-10** | Penolakan unggahan berkas melebihi batas ukuran maksimal 5 MB | Berada di bagian *Dokumen Persyaratan Terunggah* | 1. Klik **Unggah Dokumen** dan pilih `file_besar_6mb.pdf` (`5.4 MB`). | Berkas: `file_besar_6mb.pdf` (`5.4 MB` > `5 MB`) | Sistem memblokir unggahan dan menampilkan pesan *"Ukuran berkas melebihi batas maksimal 5 MB."* tanpa menyimpan ke disk/database. | Validasi batas ukuran (`5 * 1024 * 1024` byte) menolak berkas; banner alert merah menampilkan *"Ukuran berkas melebihi batas maksimal 5 MB."* dan daftar berkas tetap `2 berkas`. | **Pass** | Lampiran A.10 (`S2-TC10`) |
| **TC-S2-11** | Verifikasi pratinjau & unduh dokumen terunggah oleh pemilik permohonan | Login sebagai Budi di `/mahasiswa/permohonan/req-317f26b3` | 1. Akses endpoint **Lihat / Unduh** pada `dokumen_valid.pdf` dan `foto_valid.png`.<br>2. Periksa HTTP status, header keamanan, dan kesesuaian isi byte. | `GET /api/requests/req-317f26b3/documents/:docId/download` | Server mengembalikan `HTTP 200`, `Content-Type` sesuai (`application/pdf` & `image/png`), header `X-Content-Type-Options: nosniff`, dan payload byte identik dengan berkas asli. | PDF mengembalikan `200 OK` (`application/pdf`, `602 bytes`, header `%PDF-1.4`, `nosniff`); PNG mengembalikan `200 OK` (`image/png`, `190 bytes`, magic bytes `89 50 4e 47 0d 0a 1a 0a`, `nosniff`). | **Pass** | Lampiran A.11 (`S2-TC11`) |
| **TC-S2-12** | Penghapusan dokumen persyaratan oleh pemilik & konsistensi disk/DB | Login sebagai Budi di `/mahasiswa/permohonan/req-317f26b3` (`2 berkas`) | 1. Klik tombol **Hapus** (ikon tempat sampah) pada `foto_valid.png`. | Target: `foto_valid.png` | `DELETE /api/requests/:id/documents/:docId` (`HTTP 200`) menghapus baris di `request_documents` dan berkas fisik di disk; UI diperbarui menjadi `1 berkas`. | Penghapusan berhasil (`HTTP 200`); UI langsung diperbarui menjadi `1 berkas` (hanya `dokumen_valid.pdf` tersisa) dan berkas fisik terkait terhapus dari server. | **Pass** | Lampiran A.12 (`S2-TC12`) |
| **TC-S2-13** | Proteksi keamanan akses dokumen lintas peran (`NFR-01`) | Dokumen `dokumen_valid.pdf` tersimpan pada permohonan Budi (`req-317f26b3`) | 1. Akses URL unduh dokumen tanpa sesi (Anonim).<br>2. Akses dengan sesi Mahasiswa lain (`siti.qa.sprint2`).<br>3. Akses dengan sesi Budi (Pemilik) & Superadmin (`admin@uisi.ac.id`). | URL: `/api/requests/req-317f26b3/documents/doc-3ddde9b3/download` | Anonim ditolak `HTTP 401`; Mahasiswa lain ditolak `HTTP 403`; Pemilik diizinkan `HTTP 200`; Superadmin diizinkan `HTTP 200`. | Terverifikasi 100%: Anonim -> `401 Unauthorized`, Mahasiswa lain -> `403 Forbidden`, Pemilik -> `200 OK` (`602 bytes`), Superadmin -> `200 OK` (`602 bytes`). | **Pass** | Lampiran A.13 (`S2-TC13`) |

### 4.3 Modul Pembuatan Nomor Tiket Unik, Pencegahan Duplikasi, & Responsivitas (`PB-06`, `FR-06`, `NFR-02`, `NFR-03`, #50 — `#107 [QA-10]`, `#108 [QA-11]`)

| Test ID | Skenario Pengujian | Pre-Condition | Langkah Pengujian | Data Uji | Expected Result | Actual Result | Status | Bukti Uji / Evidence |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| **TC-S2-14** | Menampilkan kartu informasi nomor tiket unik & fitur Salin Nomor Tiket | Berada di halaman konfirmasi `/mahasiswa/permohonan/req-317f26b3` | 1. Periksa format nomor tiket pada kartu *Nomor Tiket Permohonan*.<br>2. Klik tombol **Salin Nomor Tiket**. | Tiket: `UISI-2026-0052` | Nomor tiket tampil mencolok dengan format `UISI-YYYY-NNNN`; setelah tombol diklik, label berubah menjadi **Tersalin** dan nilai clipboard sama persis dengan nomor tiket. | Kartu menampilkan **`UISI-2026-0052`**, tombol berubah ke **`Tersalin`** dengan ikon centang hijau, dan isi clipboard terverifikasi **`UISI-2026-0052`**. | **Pass** | Lampiran A.14 (`S2-TC14`) |
| **TC-S2-15** | Verifikasi keunikan nomor tiket pada permohonan berbeda (tanpa duplikasi) | Login sebagai Budi (sudah memiliki tiket `UISI-2026-0052`) | 1. Ajukan permohonan kedua pada layanan *Transkrip Nilai Sementara*.<br>2. Buka halaman `/mahasiswa/permohonan` (*Daftar Permohonan Saya*). | Layanan 2: `transkrip-nilai-sementara`<br>Keperluan: *Lampiran pendaftaran program magang industri semester berjalan* | Permohonan kedua memperoleh nomor tiket unik berurutan berbeda dari permohonan pertama; keduanya tampil rapi pada Daftar Permohonan Saya. | Permohonan kedua (`req-501b81d8`) memperoleh tiket **`UISI-2026-0053`** (berbeda & berurutan dari `UISI-2026-0052`); daftar menampilkan seluruh tiket tanpa duplikasi. | **Pass** | Lampiran A.15 (`S2-TC15`) |
| **TC-S2-16** | Pencarian permohonan berdasarkan nomor tiket & keterhubungan akses langsung via nomor tiket | Berada di `/mahasiswa/permohonan` dengan ≥ 2 permohonan | 1. Ketik `UISI-2026-0052` pada kolom pencarian.<br>2. Akses langsung URL `/mahasiswa/permohonan/UISI-2026-0052`. | Kata kunci & URL: `UISI-2026-0052` | Daftar tersaring tepat ke permohonan `Surat Keterangan Aktif Kuliah`; akses langsung via nomor tiket membuka detail permohonan `req-317f26b3` yang terhubung. | Filter pencarian menampilkan hanya permohonan `UISI-2026-0052`, dan navigasi langsung ke `/mahasiswa/permohonan/UISI-2026-0052` memuat detail `req-317f26b3` secara akurat. | **Pass** | Lampiran A.16 (`S2-TC16`) |
| **TC-S2-17** | Uji tampilan responsif mobile (`390×844`) & konsistensi tata letak (`NFR-02`) | Login sebagai Budi | 1. Ubah viewport browser ke `390×844` (mobile).<br>2. Buka `/mahasiswa/permohonan/req-317f26b3`.<br>3. Cek *horizontal overflow* dan keterbacaan komponen. | Viewport: `390×844 px` | Seluruh kartu nomor tiket, rincian pengajuan, upload dokumen, dan riwayat status tersusun vertikal rapi tanpa *horizontal scroll overflow*. | Tata letak beradaptasi penuh dalam 1 kolom rapi, tombol *Salin Nomor Tiket* dan *Unggah Dokumen* mudah diakses, dan `hasHorizontalOverflow === false`. | **Pass** | Lampiran A.17 (`S2-TC17`) |

### 4.4 Pengujian Integrasi Otomatis REST API & Verifikasi Konsistensi PostgreSQL (`npm test` & `psql`)

Pengujian otomatis dijalankan via `npm run lint && npm test` (`tsx server/__tests__/api.test.ts`). Seluruh **27 skenario otomatis** pada **6 suite** (`[QA-01]` s.d. `[QA-06]`) lulus **100%** (durasi ~2,11 detik; 14 skenario regresi Sprint 1 + **13 skenario baru Sprint 2**):

| Test ID | Suite / Issue | Endpoint | Skenario Pengujian Otomatis | Expected & Hasil Aktual (Verifikasi) | Status |
| :---: | :---: | :--- | :--- | :--- | :---: |
| **API-S2-01** | `PB-04` (`#93`) | `POST /api/requests` | Penolakan pengajuan tanpa login (`401`) atau oleh Superadmin (`403`) | Lulus: Guest ditolak `401`, Superadmin ditolak `403`. | **Pass** |
| **API-S2-02** | `PB-04` (`#93`) | `POST /api/requests` | Validasi kolom wajib & format nomor HP (`400`) | Lulus: `400` dengan `fieldErrors` pada `serviceId`, `keperluan`, `semester`, `noHp`. | **Pass** |
| **API-S2-03** | `PB-04` (`#93`) | `POST /api/requests` | Layanan tidak tersedia/fiktif mengembalikan `404` | Lulus: `layanan-fiktif` ditolak `404 Not Found`. | **Pass** |
| **API-S2-04** | `PB-04` (`#93`) | `POST /api/requests`, `GET /api/requests/my` | Simpan permohonan ke PostgreSQL beserta log status awal `submitted` (`201`) | Lulus: `201`, ID `req-*`, `statusLogs[0].status === 'submitted'`, muncul di `/api/requests/my`. | **Pass** |
| **API-S2-05** | `PB-04` (`#93`) | `GET /api/requests/:id` | Isolasi akses permohonan: Mahasiswa lain `403`, Pemilik `200`, Superadmin `200` | Lulus: akses lintas mahasiswa diblokir `403`, pemilik & admin `200`. | **Pass** |
| **API-S2-06** | `PB-05` (`#94`, `#101`) | `POST /api/requests/:id/documents` | Penolakan berkas berformat palsu (*magic bytes* bukan PDF/JPG/PNG) (`400`) | Lulus: `palsu.pdf` (`MZ_NOT_A_REAL_PDF_EXECUTABLE`) ditolak `400`. | **Pass** |
| **API-S2-07** | `PB-05` (`#94`, `#101`) | `POST /api/requests/:id/documents` | Penolakan berkas melebihi batas ukuran 5 MB (`400`) | Lulus: buffer 5 MB + 128 B ditolak `400`. | **Pass** |
| **API-S2-08** | `PB-05` (`#102`) | `POST /api/requests/:id/documents` | Penolakan mahasiswa lain mengunggah dokumen ke permohonan Budi (`403`) | Lulus: ditolak `403 Forbidden`. | **Pass** |
| **API-S2-09** | `PB-05` (`#94`, `#95`, `#101`, `#102`) | `POST /api/requests/:id/documents` | Upload PDF & PNG valid tersimpan ke PostgreSQL & terhubung ke detail permohonan (`201`) | Lulus: keduanya `201`, `documents.length === 2` pada `GET /api/requests/:id`. | **Pass** |
| **API-S2-10** | `PB-05` (`#102`) | `GET .../documents/:docId/download` | Proteksi unduhan: Anonim `401`, Mahasiswa lain `403`, Pemilik `200` (byte identik), Superadmin `200` | Lulus: seluruh status & integritas byte cocok 100%. | **Pass** |
| **API-S2-11** | `PB-05` (`#95`, `#102`) | `DELETE .../documents/:docId` | Pemilik dapat menghapus dokumen (`200`), mahasiswa lain ditolak (`403`) | Lulus: mahasiswa lain `403`, pemilik `200`. | **Pass** |
| **API-S2-12** | `PB-06` (`#107`, `#108`) | `POST /api/requests`, `GET /api/requests/:ticket` | Nomor tiket `UISI-YYYY-NNNN` tersimpan di PostgreSQL & dapat dicari langsung via nomor tiket | Lulus: cocok regex `^UISI-\d{4}-\d{4,}$`, terverifikasi langsung pada tabel `service_requests` & endpoint `GET /api/requests/:ticket`. | **Pass** |
| **API-S2-13** | `PB-06` (`#108`) | `POST /api/requests` (5× *concurrent*) | Pencegahan duplikasi tiket pada 5 pengajuan bersamaan (`Promise.all`) (`NFR-03`) | Lulus: 5/5 `HTTP 201` menghasilkan **5 nomor tiket unik berbeda** (`Set.size === 5`) tanpa *race condition*. | **Pass** |
| **DB-S2-01** | `DB-03` (`#95`, `#102`, `#108`) | PostgreSQL `psql` + Disk `uploads/` | Verifikasi langsung keterhubungan baris `service_requests`, `request_documents`, `ticket_sequences`, `request_status_logs`, & berkas fisik | Lulus: `req-317f26b3` (`UISI-2026-0052`) terhubung dengan `doc-3ddde9b3` (`602 B`) & `doc-ad554797` (`190 B`) pada DB dan direktori fisik `uploads/requests/req-317f26b3/`; `ticket_sequences.last_number = 53` sinkron dengan tiket terbaru `UISI-2026-0053` (`Lampiran A.18`). | **Pass** |

---

## 5. Ringkasan Hasil Pengujian & Daftar Temuan (Audit & Gap Log)

### 5.1 Rekapitulasi Hasil Pengujian Sprint 2

| Modul Pengujian | Referensi Backlog & Issues | Jumlah Test Case | Pass | Fail | Tingkat Kelulusan |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Formulir Pengajuan Layanan (*Black-Box E2E*) | `PB-04` (`#48`, `#93`) | 7 | 7 | 0 | **100%** |
| Upload, Validasi & Hak Akses Dokumen (*Black-Box E2E*) | `PB-05` (`#49`, `#94`, `#95`, `#101`, `#102`) | 6 | 6 | 0 | **100%** |
| Nomor Tiket Unik, Pencarian & Responsivitas (*Black-Box E2E*) | `PB-06` (`#50`, `#107`, `#108`) | 4 | 4 | 0 | **100%** |
| Automated API & PostgreSQL Integration Test — Sprint 2 (`npm test`) | `PB-04` s.d. `PB-06` (`[QA-04]`–`[QA-06]`) | 13 | 13 | 0 | **100%** |
| Regresi Otomatis Sprint 1 (`npm test`: `PB-01` s.d. `PB-03`) | `EP-01` (`[QA-01]`–`[QA-03]`) | 14 | 14 | 0 | **100%** |
| Verifikasi Langsung Database PostgreSQL & Disk (`DB-S2-01`) | `DB-03` (`#95`, `#102`, `#108`) | 1 | 1 | 0 | **100%** |
| **Total Keseluruhan Pengujian Sprint 2 (Termasuk Regresi)** | **`EP-02` + Regresi `EP-01`** | **45** | **45** | **0** | **100%** |

### 5.2 Daftar Temuan Audit & Gap Log Sprint 2

| ID Temuan | Kategori | Deskripsi & Hasil Verifikasi | Tingkat Dampak | Status | Rekomendasi / Tindak Lanjut |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **GAP-S2-01** | Administrasi Backlog & GitHub Issues | Terdapat perbedaan penomoran task QA antara `Backlog_Sprint_UISI.csv` (`[QA-04]` s.d. `[QA-06]`) dan GitHub Issues (`#93 [QA-05]` s.d. `#108 [QA-11]`). Selain itu, sub-issue `#94 [QA-06]` dan `#95 [QA-07]` di bawah `#48 [PB-04]` tumpang tindih dengan `#101 [QA-08]` dan `#102 [QA-09]` di bawah `#49 [PB-05]`, serta `#95 [QA-07]` belum memiliki *assignee*. | **Rendah**<br>*(Administratif)* | **Terbuka**<br>*(Konfirmasi PM)* | PM dapat merapikan *assignee* `#95 [QA-07]` (atau menutupnya sebagai duplikat `#102 [QA-09]`) serta menjaga konsistensi penomoran ID task pada Sprint 3 (`EP-03`). |
| **GAP-S2-02** | UX Error Feedback (Upload Pra-Submit) | Pada `src/pages/ServiceRequestFormPage.tsx` (baris 169–171), saat berkas pra-lampiran berformat palsu (`file_palsu.pdf` yang lolos cek ekstensi/MIME browser) dikirim setelah permohonan dibuat, pemanggilan `await uploadRequestDocument(...)` tidak memeriksa `res.success` sehingga penolakan server `HTTP 400` tidak ditampilkan sebagai banner peringatan pada halaman konfirmasi tujuan *(meskipun berkas palsu tetap aman ditolak oleh backend dan halaman detail permohonan sudah menampilkan alert error dengan baik saat unggah langsung)*. | **Rendah–Sedang**<br>*(UX)* | **Terbuka**<br>*(Perbaikan Minor)* | Kumpulkan daftar berkas yang gagal terunggah pada `handleSubmit()`, lalu kirim melalui `location.state.uploadWarnings` ke `RequestConfirmationPage.tsx` agar mahasiswa menerima pemberitahuan jelas untuk mengunggah ulang berkas yang valid. |
| **GAP-S2-03** | Dokumentasi Teknis (`README.md`) | Bagian *2. Struktur Skema Database PostgreSQL* pada `README.md` baru mencantumkan 6 tabel Sprint 1 dan belum menambahkan 4 tabel baru Sprint 2 (`service_requests`, `request_documents`, `request_status_logs`, `ticket_sequences`). | **Rendah**<br>*(Dokumentasi)* | **Terbuka** | Perbarui daftar skema tabel pada `README.md` agar sinkron dengan `server/db/schema.ts` sebelum merge ke `main`. |

---

## 6. Kesimpulan & Lembar Pengesahan

Berdasarkan hasil pengujian fungsional *Black-Box E2E* (**17/17 Pass**), pengujian integrasi otomatis REST API & PostgreSQL via `npm test` (**27/27 Pass**, termasuk 13 skenario baru Sprint 2 & 14 skenario regresi Sprint 1), verifikasi langsung integritas database PostgreSQL & berkas fisik (`DB-S2-01` **Pass**), serta pemeriksaan tipe TypeScript (`npm run lint` — **0 error**), seluruh kebutuhan fungsional (`FR-04`, `FR-05`, `FR-06`) dan non-fungsional (`NFR-01`, `NFR-02`, `NFR-03`) pada **Sprint 2 (`[EP-02]`)** dinyatakan **terpenuhi 100%** (total **45/45 skenario lulus**). Sistem Layanan Akademik UISI Sprint 2 dinyatakan **layak dan siap dilanjutkan ke Sprint 3 (`[EP-03]`)** dengan memperhatikan 3 catatan tindak lanjut minor (`GAP-S2-01` s.d. `GAP-S2-03`).

| Peran | Nama | NIM | Tanggal | Status Persetujuan |
| :--- | :--- | :---: | :---: | :---: |
| **Product Manager / Ketua** | Naila Nur Hidayah | 3012310029 | ___ / 12 / 2026 | **Disetujui / Revisi** |
| **QA / Penguji** | Em Sandi Satu Wiyanto | 3012210013 | 14 / 12 / 2026 | **Selesai Diuji** |
| **Developer** | Ruziqna Hadikafilardi Muhtarom | 3012310039 | ___ / 12 / 2026 | **Terverifikasi** |

---

## Lampiran A: Daftar Bukti Eksekusi Pengujian (Screenshot Sprint 2)

Seluruh **19 screenshot bukti pengujian** tersimpan di direktori `docs/evidence-sprint-2/` dan tertanam lengkap pada dokumen Word `docs/QA_Test_Report_Sprint2.docx`:

- **Gambar A.1 (`TC-S2-01`):** `docs/evidence-sprint-2/S2-TC01_detail_layanan_tombol_ajukan.png` — Detail layanan dengan tombol *Ajukan Layanan Ini* aktif
- **Gambar A.2 (`TC-S2-02`):** `docs/evidence-sprint-2/S2-TC02_form_pengajuan_identitas_terisi.png` — Formulir pengajuan layanan dengan identitas mahasiswa otomatis & slot persyaratan
- **Gambar A.3 (`TC-S2-03`):** `docs/evidence-sprint-2/S2-TC03_form_validasi_kolom_wajib_kosong.png` — Validasi penolakan kolom wajib formulir kosong
- **Gambar A.4 (`TC-S2-04`):** `docs/evidence-sprint-2/S2-TC04_form_validasi_format_hp_dan_keperluan.png` — Validasi format No. HP tidak valid & panjang keperluan
- **Gambar A.5 (`TC-S2-05`):** `docs/evidence-sprint-2/S2-TC05_form_pengajuan_valid_dan_konfirmasi.png` — Pengajuan valid berhasil disimpan dengan nomor tiket `UISI-2026-0052` & dokumen awal
- **Gambar A.6 (`TC-S2-06`):** `docs/evidence-sprint-2/S2-TC06_form_layanan_id_tidak_valid.png` — Penanganan ID layanan tidak valid pada rute formulir pengajuan
- **Gambar A.7 (`TC-S2-07`):** `docs/evidence-sprint-2/S2-TC07_isolasi_akses_permohonan_mahasiswa_lain.png` — Isolasi hak akses: mahasiswa lain ditolak (`403`) melihat permohonan Budi
- **Gambar A.8 (`TC-S2-08`):** `docs/evidence-sprint-2/S2-TC08_upload_valid_pdf_dan_png.png` — Upload dokumen PDF & PNG valid (`2 berkas` tampil & terhubung)
- **Gambar A.9 (`TC-S2-09`):** `docs/evidence-sprint-2/S2-TC09_upload_tolak_format_palsu_magic_bytes.png` — Penolakan berkas palsu (`file_palsu.pdf`) oleh validasi *magic bytes* server (`400`)
- **Gambar A.10 (`TC-S2-10`):** `docs/evidence-sprint-2/S2-TC10_upload_tolak_ukuran_lebih_5mb.png` — Penolakan berkas melebihi 5 MB (`file_besar_6mb.pdf`)
- **Gambar A.11 (`TC-S2-11`):** `docs/evidence-sprint-2/S2-TC11_dokumen_preview_pemilik.png` — Verifikasi unduh/pratinjau dokumen oleh pemilik (`200 OK`, `nosniff`, integritas byte)
- **Gambar A.12 (`TC-S2-12`):** `docs/evidence-sprint-2/S2-TC12_dokumen_hapus_oleh_pemilik.png` — Penghapusan dokumen oleh pemilik (`1 berkas` tersisa)
- **Gambar A.13 (`TC-S2-13`):** `docs/evidence-sprint-2/S2-TC13_dokumen_proteksi_akses_tidak_berwenang.png` — Proteksi akses dokumen: Anonim `401`, Mahasiswa lain `403`, Pemilik `200`, Superadmin `200`
- **Gambar A.14 (`TC-S2-14`):** `docs/evidence-sprint-2/S2-TC14_tiket_tampil_dan_salin_nomor_tiket.png` — Tampilan kartu nomor tiket unik & fitur *Salin Nomor Tiket* (`Tersalin`)
- **Gambar A.15 (`TC-S2-15`):** `docs/evidence-sprint-2/S2-TC15_tiket_unik_daftar_permohonan.png` — Daftar Permohonan Saya menampilkan tiket unik berurutan (`UISI-2026-0052` & `UISI-2026-0053`)
- **Gambar A.16 (`TC-S2-16`):** `docs/evidence-sprint-2/S2-TC16_pencarian_dan_filter_nomor_tiket.png` — Pencarian berdasarkan nomor tiket & keterhubungan langsung via URL nomor tiket
- **Gambar A.17 (`TC-S2-17`):** `docs/evidence-sprint-2/S2-TC17_responsif_mobile_detail_dan_tiket.png` — Uji responsivitas mobile (`390×844`) tanpa *horizontal overflow*
- **Gambar A.18 (`DB-S2-01`):** `docs/evidence-sprint-2/S2-DB-01_verifikasi_postgresql_konsistensi.png` — Verifikasi langsung tabel PostgreSQL (`service_requests`, `request_documents`, `ticket_sequences`, `request_status_logs`) & berkas fisik `uploads/`
- **Gambar A.19 (`AUTO-S2-01`):** `docs/evidence-sprint-2/S2-AUTO-01_lint_dan_api_test_27_pass.png` — Output eksekusi `npm run lint` (0 error) & `npm test` (27/27 Pass)

---

## Lampiran B: Draf Komentar Bukti Pengujian per GitHub Issue (Siap Tempel)

### 1. Issue `#93` — `[QA-05] Menguji pengisian dan pengiriman formulir`
> **Hasil Pengujian QA — PASS (100%)**
> - **Black-Box E2E (`TC-S2-01` s.d. `TC-S2-07`):** Tombol *Ajukan Layanan Ini* aktif, formulir memuat identitas pemohon otomatis, validasi kolom wajib kosong & format No. HP/keperluan < 10 karakter menolak input tidak valid, pengajuan valid tersimpan (`req-317f26b3`, tiket `UISI-2026-0052`), rute ID layanan fiktif tertangani tanpa crash, dan akses lintas mahasiswa diblokir (`HTTP 403`).
> - **Automated API Test (`npm test` — `[QA-04]` PB-04):** 5/5 Pass.
> - **Bukti Screenshot:** `S2-TC01` s.d. `S2-TC07`, `S2-DB-01`, `S2-AUTO-01` pada `docs/evidence-sprint-2/` & `docs/QA_Test_Report_Sprint2.md`.

### 2. Issue `#94` — `[QA-06] Menguji upload dan validasi dokumen` & Issue `#101` — `[QA-08] Menguji upload dan validasi dokumen`
> **Hasil Pengujian QA — PASS (100%)** *(Catatan: `#94` di `PB-04` tumpang tindih dengan `#101` di `PB-05`, tercatat pada `GAP-S2-01`)*
> - **Black-Box E2E (`TC-S2-08`, `TC-S2-09`, `TC-S2-10`):** Upload `dokumen_valid.pdf` (`602 B`) & `foto_valid.png` (`190 B`) berhasil (`201`), berkas berformat palsu `file_palsu.pdf` ditolak oleh validasi *magic bytes* server (`400`), dan berkas `file_besar_6mb.pdf` (`5.4 MB`) ditolak karena melebihi batas 5 MB.
> - **Automated API Test (`npm test` — `[QA-05]` PB-05):** 6/6 Pass.
> - **Catatan Minor (`GAP-S2-02`):** Error unggah berkas palsu saat pra-submit di `ServiceRequestFormPage.tsx` sebaiknya diteruskan sebagai banner peringatan ke halaman konfirmasi (meski backend tetap aman menolak berkas palsu).
> - **Bukti Screenshot:** `S2-TC08`, `S2-TC09`, `S2-TC10`, `S2-AUTO-01` pada `docs/evidence-sprint-2/`.

### 3. Issue `#95` — `[QA-07]` *(unassigned)* & Issue `#102` — `[QA-09] Menguji konsistensi penyimpanan dan keterhubungan dokumen`
> **Hasil Pengujian QA — PASS (100%)** *(Catatan: `#95` belum memiliki assignee dan tumpang tindih dengan `#102`, tercatat pada `GAP-S2-01`)*
> - **Black-Box E2E & Security (`TC-S2-11`, `TC-S2-12`, `TC-S2-13`):** Pemilik berhasil melihat & mengunduh dokumen (`200 OK`, `X-Content-Type-Options: nosniff`, payload byte identik), penghapusan dokumen oleh pemilik sinkron antara UI, database, dan disk, serta proteksi akses terpenuhi (Anonim `401`, Mahasiswa lain `403`, Pemilik `200`, Superadmin `200`).
> - **Verifikasi Database & Disk (`DB-S2-01`):** Metadata `request_documents` (`doc-3ddde9b3`, `doc-ad554797`) terhubung FK ke `req-317f26b3` (`UISI-2026-0052`) dan cocok 100% dengan berkas fisik pada `uploads/requests/req-317f26b3/`.
> - **Bukti Screenshot:** `S2-TC11`, `S2-TC12`, `S2-TC13`, `S2-DB-01`, `S2-AUTO-01` pada `docs/evidence-sprint-2/`.

### 4. Issue `#107` — `[QA-10] Menguji keunikan dan pembuatan nomor tiket`
> **Hasil Pengujian QA — PASS (100%)**
> - **Black-Box E2E (`TC-S2-05`, `TC-S2-14`, `TC-S2-15`, `TC-S2-17`):** Nomor tiket unik berformat `UISI-YYYY-NNNN` (`UISI-2026-0052` & `UISI-2026-0053`) otomatis terbit dan ditampilkan pada kartu konfirmasi & daftar permohonan, tombol *Salin Nomor Tiket* menyalin tepat ke clipboard, dan tampilan responsif di viewport mobile (`390×844`) tanpa *overflow*.
> - **Bukti Screenshot:** `S2-TC05`, `S2-TC14`, `S2-TC15`, `S2-TC17`, `S2-AUTO-01` pada `docs/evidence-sprint-2/`.

### 5. Issue `#108` — `[QA-11] Menguji keunikan nomor tiket, pencegahan duplikasi, dan keterhubungannya dengan data permohonan`
> **Hasil Pengujian QA — PASS (100%)**
> - **Black-Box E2E & DB (`TC-S2-15`, `TC-S2-16`, `DB-S2-01`):** Pencarian nomor tiket di Daftar Permohonan akurat, akses langsung URL `/mahasiswa/permohonan/UISI-2026-0052` membuka permohonan terhubung `req-317f26b3`, serta tabel `service_requests.ticket_number` (unique constraint) & `ticket_sequences.last_number` sinkron di PostgreSQL.
> - **Uji Konkurensi Otomatis (`npm test` — `[QA-06]` PB-06):** 5 pengajuan paralel bersamaan (`Promise.all`) menghasilkan 5 nomor tiket berbeda (`Set.size === 5`) tanpa duplikasi maupun *race condition* berkat operasi atomik `INSERT ... ON CONFLICT DO UPDATE ... RETURNING`.
> - **Bukti Screenshot:** `S2-TC15`, `S2-TC16`, `S2-DB-01`, `S2-AUTO-01` pada `docs/evidence-sprint-2/`.
