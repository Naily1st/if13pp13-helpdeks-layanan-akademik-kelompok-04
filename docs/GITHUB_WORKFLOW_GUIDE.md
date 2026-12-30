# Panduan Alur Kerja GitHub — Kelompok 04 (PPPL)

Panduan singkat ini merangkum cara pakai **Project `#6` (`helpdeks_layanan_akademik-04`)**, **branching**, dan **otomasi** agar papan selalu rapi dan riwayat penilaian tetap aman.

## 1. Tiga View di Project `#6`
- **`Sprint Board`** (filter `tampil:Show`) — Fokus kerja harian tim. Hanya menampilkan kartu yang sedang aktif / perlu dilihat.
- **`Product Backlog`** (Table, tanpa filter) — Daftar lengkap seluruh `EP`, `PB`, dan sub-issues beserta `Status`, `Sub-issues progress`, `Milestone`, `Assignees`, dan `Labels`.
- **`Roadmap & Audit`** (Roadmap, tanpa filter) — Jejak transparan dari Sprint 1 sampai selesai untuk dosen.

> Tidak ada kartu atau issue yang dihapus saat di-hide; sistem hanya mengubah field **`Tampil`** (`Show` / `Hide`).

## 2. Alur Drag & Drop + Otomasi

1. **Mengaktifkan Epic (`EP`)**
   - Drag `EP` ke kolom **`Backlog`** *(atau beri label `sprint-active`)* → dalam ≤15 menit *(atau instan via label)*, semua `PB` di dalamnya otomatis tampil di **`Backlog`** (`Show`) dan `EP` di-hide dari Sprint Board.
2. **Mulai Mengerjakan `PB` (tanpa tanggal kaku)**
   - Siapa pun anggota tim tinggal **drag `PB`** ke kolom **`Ready`** → semua sub-issue (`UI`, `DB`, `IMP`, `QA`, `INT`) otomatis tampil di **`Ready`** (`Show`).
3. **Mengerjakan Sub-issue**
   - Buat branch dari branch integrasi `PB` dengan menyertakan **nomor issue**:
     - Branch `PB`: `feat/pb-04-form-pengajuan` *(dari `main`)*
     - Branch sub-issue: `ui/<nomor>-<slug>`, `db/<nomor>-<slug>`, `imp/<nomor>-<slug>`, `qa/<nomor>-<slug>`, `int/<nomor>-<slug>`
   - Saat branch di-push, kartu sub-issue otomatis pindah ke **`In progress`** dan `PB`-nya ikut **`In progress`**.
   - *(Atau geser kartu secara manual ke `In progress` / `Done`.)*
4. **Menyelesaikan Sub-issue**
   - Buka PR dari branch sub-issue ke branch `feat/pb-...` dengan menyertakan `Closes #<nomor>` di deskripsi PR.
   - Setelah di-merge, GitHub Actions otomatis menutup issue sub-issue tersebut dan mengubah statusnya ke **`Done`**.
5. **Semua Sub-issue dalam 1 `PB` Selesai**
   - `PB` otomatis pindah ke **`In review`** (`Show`), seluruh sub-issues-nya di-hide (`Hide`), dan jika branch `feat/pb-...` tersedia ahead of `main`, Draft PR ke `main` dibuat otomatis.
6. **ACC Naila & Dosen**
   - Beri label **`acc:naila`** *(khusus `Naily1st`/admin)* dan **`acc:dosen`** pada issue `PB` setelah review & merge PR ke `main`.
   - `PB` otomatis **`Closed` & `Done`**.
   - Saat **seluruh `PB` dalam 1 `EP`** sudah berlabel `acc:naila` + `acc:dosen`, **`EP` otomatis `Closed` & `Done` (`Show`)** dan seluruh `PB` anaknya di-hide (`Hide`).

## 3. Sync Manual Kapan Saja
Jika setelah drag-and-drop Anda ingin langsung melihat hasil otomasi tanpa menunggu jadwal 15 menit:
**Tab `Actions` → `Project Board Automation` → `Run workflow`**.

## 4. Setup Sekali (Secret `PROJECT_TOKEN`)
Agar GitHub Actions bisa memperbarui Project `#6` milik user `Naily1st`, tambahkan 1 Classic Personal Access Token (scope **`repo`** dan **`project`**) di:
**`Settings` → `Secrets and variables` → `Actions` → `New repository secret`** dengan nama **`PROJECT_TOKEN`**.
