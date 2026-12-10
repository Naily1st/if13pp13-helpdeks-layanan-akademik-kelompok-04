import {
  AdminSummary,
  CreateRequestFieldErrors,
  CreateServiceRequestPayload,
  KatalogLayanan,
  RegisterFieldErrors,
  RegisterPayload,
  RequestDocumentDto,
  ServiceRequestDto,
  ServiceResult,
  SessionUser,
  UserRole,
} from '../types';

/**
 * HTTP API Client — Sprint 1 (EP-01)
 *
 * [IMP-02], [IMP-03], [IMP-05], [INT-01]
 * Menghubungkan aplikasi frontend React ke server REST API Express + SQLite (Drizzle ORM).
 * Seluruh sesi autentikasi dikelola di sisi server menggunakan HTTP-Only Cookie (`uisi_sla_session`).
 */

const LEGACY_LOCAL_STORAGE_KEYS = [
  'uisi_sla_sprint1_initialized_v3',
  'uisi_sla_sprint1_users_v3',
  'uisi_sla_sprint1_session_v3',
  'uisi_sla_sprint1_services_v3',
] as const;

async function requestApi<T, E = RegisterFieldErrors>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ status: number; body: ServiceResult<T, E> }> {
  try {
    const response = await fetch(endpoint, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    });

    const parsed = (await response.json().catch(() => null)) as
      | ServiceResult<T, E>
      | null;

    if (!parsed || typeof parsed.success !== 'boolean') {
      return {
        status: response.status,
        body: {
          success: false,
          error: response.ok
            ? 'Format respons server tidak dikenali.'
            : `Permintaan gagal diproses (HTTP ${response.status}).`,
        },
      };
    }

    return {
      status: response.status,
      body: parsed,
    };
  } catch {
    return {
      status: 0,
      body: {
        success: false,
        error:
          'Tidak dapat terhubung ke server backend API. Pastikan server berjalan melalui `npm run dev`.',
      },
    };
  }
}

/**
 * Membersihkan sisa data mock `localStorage` versi lama (jika ada)
 * agar browser tidak menyimpan data kredensial atau sesi semu di sisi klien.
 */
export async function initializeStorage(): Promise<void> {
  try {
    for (const key of LEGACY_LOCAL_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Abaikan jika akses storage dibatasi browser
  }
}

/* ============================================================================
 * [PB-01] & [PB-02]: AUTENTIKASI, REGISTRASI, DAN SESI PENGGUNA
 * ========================================================================== */

export async function getCurrentUser(): Promise<SessionUser | null> {
  const { body } = await requestApi<SessionUser | null>('/api/auth/me', {
    method: 'GET',
  });
  if (!body.success || !body.data) {
    return null;
  }
  return body.data;
}

export async function loginByRole(
  email: string,
  password: string,
  expectedRole: UserRole
): Promise<ServiceResult<SessionUser>> {
  const { body } = await requestApi<SessionUser>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      expectedRole,
    }),
  });
  return body;
}

export async function logout(): Promise<void> {
  await requestApi('/api/auth/logout', {
    method: 'POST',
  });
}

export async function registerMahasiswa(
  payload: RegisterPayload
): Promise<ServiceResult<SessionUser>> {
  const { body } = await requestApi<SessionUser>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return body;
}

/* ============================================================================
 * [PB-03]: KATALOG LAYANAN AKADEMIK ([IMP-05] & [INT-01])
 * ========================================================================== */

export async function getServices(params?: {
  search?: string;
  kategori?: string;
  unitTujuan?: string;
}): Promise<KatalogLayanan[]> {
  const searchParams = new URLSearchParams();
  if (params?.search) searchParams.set('search', params.search);
  if (params?.kategori) searchParams.set('kategori', params.kategori);
  if (params?.unitTujuan) searchParams.set('unitTujuan', params.unitTujuan);

  const queryString = searchParams.toString();
  const url = queryString ? `/api/services?${queryString}` : '/api/services';

  const { body } = await requestApi<KatalogLayanan[]>(url, {
    method: 'GET',
  });

  if (!body.success || !Array.isArray(body.data)) {
    return [];
  }
  return body.data;
}

export async function getServiceById(
  id: string
): Promise<KatalogLayanan | undefined> {
  const encodedId = encodeURIComponent(id);
  const { body } = await requestApi<KatalogLayanan>(
    `/api/services/${encodedId}`,
    {
      method: 'GET',
    }
  );
  if (!body.success || !body.data) {
    return undefined;
  }
  return body.data;
}

/* ============================================================================
 * [PB-02]: MODUL RINGKASAN KHUSUS SUPERADMIN
 * ========================================================================== */

export async function getAdminSummary(): Promise<ServiceResult<AdminSummary>> {
  const { body } = await requestApi<AdminSummary>('/api/admin/summary', {
    method: 'GET',
  });
  return body;
}

/* ============================================================================
 * [PB-04]: PENGAJUAN PERMOHONAN LAYANAN AKADEMIK ([IMP-06] & [IMP-07])
 * ========================================================================== */

export async function createServiceRequest(
  payload: CreateServiceRequestPayload
): Promise<ServiceResult<ServiceRequestDto, CreateRequestFieldErrors>> {
  const { body } = await requestApi<
    ServiceRequestDto,
    CreateRequestFieldErrors
  >('/api/requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return body;
}

export async function getMyRequests(): Promise<ServiceRequestDto[]> {
  const { body } = await requestApi<ServiceRequestDto[]>('/api/requests/my', {
    method: 'GET',
  });
  if (!body.success || !Array.isArray(body.data)) {
    return [];
  }
  return body.data;
}

export async function getRequestById(
  id: string
): Promise<ServiceResult<ServiceRequestDto>> {
  const encodedId = encodeURIComponent(id);
  const { body } = await requestApi<ServiceRequestDto>(
    `/api/requests/${encodedId}`,
    {
      method: 'GET',
    }
  );
  return body;
}

/* ============================================================================
 * [PB-05]: UPLOAD & PENGELOLAAN DOKUMEN PERSYARATAN ([IMP-08] & [INT-02])
 * ========================================================================== */

export async function uploadRequestDocument(
  requestId: string,
  file: File,
  requirementLabel: string
): Promise<ServiceResult<RequestDocumentDto>> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('requirementLabel', requirementLabel);

  try {
    const response = await fetch(
      `/api/requests/${encodeURIComponent(requestId)}/documents`,
      {
        method: 'POST',
        credentials: 'include',
        body: formData,
      }
    );

    const parsed = (await response.json().catch(() => null)) as
      | ServiceResult<RequestDocumentDto>
      | null;

    if (!parsed || typeof parsed.success !== 'boolean') {
      return {
        success: false,
        error: `Gagal mengunggah dokumen (HTTP ${response.status}).`,
      };
    }

    return parsed;
  } catch {
    return {
      success: false,
      error: 'Tidak dapat terhubung ke server saat mengunggah dokumen.',
    };
  }
}

export async function deleteRequestDocument(
  requestId: string,
  docId: string
): Promise<ServiceResult> {
  const { body } = await requestApi<void>(
    `/api/requests/${encodeURIComponent(requestId)}/documents/${encodeURIComponent(docId)}`,
    {
      method: 'DELETE',
    }
  );
  return body;
}

export function getDocumentDownloadUrl(
  requestId: string,
  docId: string,
  forceDownload = false
): string {
  const base = `/api/requests/${encodeURIComponent(requestId)}/documents/${encodeURIComponent(docId)}/download`;
  return forceDownload ? `${base}?download=1` : base;
}
