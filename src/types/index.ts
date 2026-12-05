export type UserRole = 'mahasiswa' | 'superadmin';

/**
 * [DB-01] Representasi entitas pengguna pada sisi domain.
 * Penyimpanan password dilakukan di tabel `users` SQLite (server/db/schema.ts)
 * menggunakan hash KDF scrypt + per-user salt dan tidak pernah dikirim ke klien.
 */
export interface User {
  id: string;
  nama: string;
  nim?: string;
  prodi?: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

/**
 * Representasi sesi aktif pengguna yang dikembalikan oleh REST API.
 */
export type SessionUser = User;

/**
 * [DB-02] DTO katalog layanan akademik UISI hasil join tabel
 * `services`, `service_categories`, `target_units`, dan `service_requirements`.
 */
export interface KatalogLayanan {
  id: string;
  nama: string;
  kategori: string;
  deskripsi: string;
  persyaratan: string[];
  unitTujuan: string;
  createdAt: string;
}

/**
 * Ringkasan metrik sistem dari endpoint khusus Superadmin (`GET /api/admin/summary`).
 */
export interface AdminSummary {
  activeServices: number;
  categoriesCount: number;
  unitsCount: number;
  registeredStudents: number;
}

export interface RegisterPayload {
  nama: string;
  nim: string;
  prodi: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface RegisterFieldErrors {
  nama?: string;
  nim?: string;
  prodi?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export interface ServiceResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: RegisterFieldErrors;
}
