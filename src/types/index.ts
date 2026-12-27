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
  categoryId?: string;
  deskripsi: string;
  persyaratan: string[];
  unitTujuan: string;
  targetUnitId?: string;
  isActive?: boolean;
  createdAt: string;
}

export interface ServiceCategoryDto {
  id: string;
  nama: string;
  slug: string;
  createdAt: string;
}

export interface TargetUnitDto {
  id: string;
  nama: string;
  kode: string;
  createdAt: string;
}

export interface ServicePayload {
  nama: string;
  categoryId: string;
  targetUnitId: string;
  deskripsi: string;
  persyaratan: string[];
}

export interface ServiceFieldErrors {
  nama?: string;
  categoryId?: string;
  targetUnitId?: string;
  deskripsi?: string;
  persyaratan?: string;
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

export type RequestStatus =
  | 'submitted'
  | 'in_review'
  | 'revision_needed'
  | 'approved'
  | 'rejected'
  | 'completed';

export interface CreateServiceRequestPayload {
  serviceId: string;
  keperluan: string;
  semester: string;
  noHp: string;
  catatanTambahan?: string;
}

export interface CreateRequestFieldErrors {
  serviceId?: string;
  keperluan?: string;
  semester?: string;
  noHp?: string;
  catatanTambahan?: string;
}

export interface RequestStatusLogDto {
  id: number;
  status: RequestStatus;
  catatan: string | null;
  changedByNama: string;
  createdAt: string;
}

export interface RequestDocumentDto {
  id: string;
  requestId: string;
  requirementLabel: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface RequestResultDocumentDto {
  id: string;
  requestId: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface ServiceRequestDto {
  id: string;
  ticketNumber: string;
  serviceId: string;
  serviceNama: string;
  serviceKategori: string;
  unitTujuan: string;
  servicePersyaratan?: string[];
  pemohon: {
    id: string;
    nama: string;
    nim?: string;
    prodi?: string;
    email: string;
  };
  status: RequestStatus;
  keperluan: string;
  semester: string;
  noHp: string;
  catatanTambahan: string | null;
  documents?: RequestDocumentDto[];
  resultDocuments?: RequestResultDocumentDto[];
  statusLogs?: RequestStatusLogDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ServiceResult<T = void, E = RegisterFieldErrors> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: E;
}
