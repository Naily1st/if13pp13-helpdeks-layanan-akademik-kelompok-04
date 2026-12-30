# Panduan Alur Kerja GitHub — Kelompok 04 (PPPL)

Panduan singkat ini merangkum cara pakai **Project `#6` (`helpdeks_layanan_akademik-04`)**, **branching**, dan **otomasi** agar papan selalu rapi dan riwayat penilaian tetap aman.

## 1. Tiga View di Project `#6`
- **`Sprint Board`** (filter `tampil:Show`) — Fokus kerja harian tim. Hanya menampilkan kartu yang sedang aktif / perlu dilihat.
- **`Product Backlog`** (Table, tanpa filter) — Daftar lengkap seluruh `EP`, `PB`, dan sub-issues beserta `Status`, `Sub-issues progress`, `Milestone`, `Assignees`, dan `Labels`.
- **`Roadmap & Audit`** (Roadmap, tanpa filter) — Jejak transparan dari Sprint 1 sampai selesai untuk dosen.

> Tidak ada kartu atau issue yang dihapus saat di-hide; sistem hanya mengubah field **`Tampil`** (`Show` / `Hide`).

## 2. Aturan Kolom `Sprint Board` (Filter `tampil:Show`)
| Kolom | Isi yang Tampil |
|---|---|
| **`Epic`** | Hanya `EP` yang belum diaktifkan. |
| **`Backlog`** | Hanya `PB` dari `EP` aktif yang belum mulai dikerjakan. |
| **`Ready`** | Sub-issue (`UI`/`DB`/`IMP`/`QA`/`INT`) yang belum selesai dari `PB` yang sedang dikerjakan. |
| **`In progress`** | Sub-issue yang sedang dikerjakan atau sudah selesai (`Closed`), selama `PB`-nya masih punya sub-issue lain yang belum selesai. |
| **`In review`** | **`PB`** yang **100% sub-issues-nya sudah selesai** (`PB` maksimal sampai `In review`, **tidak masuk `Done`**). |
| **`Done`** | **Hanya `EP`** yang seluruh `PB` anaknya sudah di-ACC (`acc:naila` + `acc:dosen`). |

## 3. Alur Drag & Drop + Otomasi

1. **Mengaktifkan Epic (`EP`)**
   - Drag `EP` ke kolom **`Backlog`** *(atau beri label `sprint-active`)* → dalam ≤15 menit *(atau instan via label)*, semua `PB` di dalamnya otomatis tampil di **`Backlog`** (`Show`) dan `EP` di-hide dari Sprint Board.
2. **Mulai Mengerjakan `PB` (tanpa tanggal kaku)**
   - **Cara 1 (Otomatis dari Assign):** Naila meng-assign **semua** sub-issue dalam 1 `PB` ke masing-masing role → otomatis kartu `PB` di-hide dan seluruh sub-issues-nya pindah ke **`Ready`** (`Show`).
   - **Cara 2 (Manual Drag & Drop):** Anggota tim men-drag kartu `PB` dari `Backlog` → **`Ready`** → kartu `PB` otomatis di-hide dan semua sub-issue (`UI`, `DB`, `IMP`, `QA`, `INT`) tampil di **`Ready`** (`Show`).
3. **Mengerjakan & Menyelesaikan Sub-issue**
   - Buat branch dari branch integrasi `PB` dengan menyertakan **nomor issue**:
     - Branch `PB`: `feat/pb-04-form-pengajuan` *(dari `main`)*
     - Branch sub-issue: `ui/<nomor>-<slug>`, `db/<nomor>-<slug>`, `imp/<nomor>-<slug>`, `qa/<nomor>-<slug>`, `int/<nomor>-<slug>`
   - Buka PR dari branch sub-issue ke branch `feat/pb-...` dengan menyertakan `Closes #<nomor>` di deskripsi PR.
   - Setelah PR di-merge, GitHub Actions otomatis menutup issue sub-issue tersebut.
   - Selama **masih ada sub-issue lain di `PB` yang belum selesai**, sub-issue yang sudah selesai tetap tampil di `In progress`.
   - **Urutan Wajib mulai `EP-03` dan seterusnya (`UI`/`DB` → `IMP`/`INT` → `QA`):**
     1. Tahap 1: **`UI` / `DB`** tampil di **`Ready`** lebih dulu (`IMP`, `INT`, `QA` masih terkunci/`Hide`).
     2. Tahap 2: Setelah **semua `UI` / `DB` selesai**, **`IMP` & `INT`** otomatis terbuka ke **`Ready`**.
     3. Tahap 3: Setelah **semua `IMP` & `INT` selesai**, **`QA`** otomatis terbuka ke **`Ready`**.
     *(Aturan urutan ini tidak mengganggu `EP-01` dan `EP-02` yang sudah berjalan.)*
4. **Semua Sub-issue dalam 1 `PB` Selesai (100%)**
   - Seluruh sub-issues di bawah `PB` otomatis di-hide (`Hide`).
   - **`PB` otomatis muncul di `In review` (`Show`)**, dan jika branch `feat/pb-...` tersedia ahead of `main`, Draft PR ke `main` dibuat otomatis.
5. **ACC Naila & Dosen**
   - Beri label **`acc:naila`** *(khusus `Naily1st`/admin)* dan **`acc:dosen`** pada issue `PB` setelah review & merge PR ke `main`.
   - `PB` tetap di **`In review`** sampai seluruh `PB` dalam 1 `EP` sudah di-ACC.
   - Saat **seluruh `PB` dalam 1 `EP`** sudah berlabel `acc:naila` + `acc:dosen`, **`EP` otomatis `Closed` & `Done` (`Show`)** dan seluruh `PB` anaknya di-hide (`Hide`).

## 4. Sync Manual Kapan Saja
Jika setelah drag-and-drop Anda ingin langsung melihat hasil otomasi tanpa menunggu jadwal 15 menit:
**Tab `Actions` → `Project Board Automation` → `Run workflow`**.

## 5. Setup Sekali (Secret `PROJECT_TOKEN`)
Agar GitHub Actions bisa memperbarui Project `#6` milik user `Naily1st`, tambahkan 1 Classic Personal Access Token (scope **`repo`** dan **`project`**) di:
**`Settings` → `Secrets and variables` → `Actions` → `New repository secret`** dengan nama **`PROJECT_TOKEN`**.
