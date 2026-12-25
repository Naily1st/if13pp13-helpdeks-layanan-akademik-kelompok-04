import { and, asc, desc, eq } from 'drizzle-orm';
import { AppDatabase } from '../db/index.ts';
import {
  requestDocuments,
  requestResultDocuments,
  requestStatusLogs,
  serviceRequests,
  serviceRequirements,
} from '../db/schema.ts';
import type {
  RequestDocumentDto,
  RequestResultDocumentDto,
  RequestStatus,
  ServiceRequestDto,
} from '../../src/types/index.ts';

export function mapDocumentRowToDto(row: {
  id: string;
  requestId: string;
  requirementLabel: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}): RequestDocumentDto {
  return {
    id: row.id,
    requestId: row.requestId,
    requirementLabel: row.requirementLabel,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapResultDocumentRowToDto(row: {
  id: string;
  requestId: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}): RequestResultDocumentDto {
  return {
    id: row.id,
    requestId: row.requestId,
    title: row.title,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapRequestRowToDto(row: {
  id: string;
  ticketNumber: string;
  serviceId: string;
  status: RequestStatus;
  keperluan: string;
  semester: string;
  noHp: string;
  catatanTambahan: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: {
    id: string;
    nama: string;
    nim: string | null;
    prodi: string | null;
    email: string;
  };
  service: {
    nama: string;
    targetUnitId?: string;
    category: { nama: string };
    targetUnit: { nama: string };
    requirements?: Array<{ deskripsi: string; urutan: number }>;
  };
  documents?: Array<{
    id: string;
    requestId: string;
    requirementLabel: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: Date;
  }>;
  resultDocuments?: Array<{
    id: string;
    requestId: string;
    title: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: Date;
  }>;
  statusLogs?: Array<{
    id: number;
    status: RequestStatus;
    catatan: string | null;
    createdAt: Date;
    changedBy: { nama: string };
  }>;
}): ServiceRequestDto {
  return {
    id: row.id,
    ticketNumber: row.ticketNumber,
    serviceId: row.serviceId,
    serviceNama: row.service.nama,
    serviceKategori: row.service.category.nama,
    unitTujuan: row.service.targetUnit.nama,
    ...(row.service.requirements
      ? {
          servicePersyaratan: [...row.service.requirements]
            .sort((a, b) => a.urutan - b.urutan)
            .map((r) => r.deskripsi),
        }
      : {}),
    pemohon: {
      id: row.user.id,
      nama: row.user.nama,
      ...(row.user.nim ? { nim: row.user.nim } : {}),
      ...(row.user.prodi ? { prodi: row.user.prodi } : {}),
      email: row.user.email,
    },
    status: row.status,
    keperluan: row.keperluan,
    semester: row.semester,
    noHp: row.noHp,
    catatanTambahan: row.catatanTambahan,
    ...(row.documents
      ? {
          documents: row.documents.map(mapDocumentRowToDto),
        }
      : {}),
    ...(row.resultDocuments
      ? {
          resultDocuments: row.resultDocuments.map(mapResultDocumentRowToDto),
        }
      : {}),
    ...(row.statusLogs
      ? {
          statusLogs: row.statusLogs.map((log) => ({
            id: log.id,
            status: log.status,
            catatan: log.catatan,
            changedByNama: log.changedBy.nama,
            createdAt: log.createdAt.toISOString(),
          })),
        }
      : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function findRequestDetailById(
  db: AppDatabase,
  requestId: string
) {
  return db.query.serviceRequests.findFirst({
    where: eq(serviceRequests.id, requestId),
    with: {
      user: true,
      service: {
        with: {
          category: true,
          targetUnit: true,
          requirements: {
            orderBy: [asc(serviceRequirements.urutan)],
          },
        },
      },
      documents: {
        orderBy: [asc(requestDocuments.createdAt)],
      },
      resultDocuments: {
        orderBy: [asc(requestResultDocuments.createdAt)],
      },
      statusLogs: {
        orderBy: [asc(requestStatusLogs.createdAt), asc(requestStatusLogs.id)],
        with: {
          changedBy: true,
        },
      },
    },
  });
}

export async function listAdminRequests(
  db: AppDatabase,
  filters: { status?: RequestStatus; unitTujuanId?: string; search?: string }
): Promise<ServiceRequestDto[]> {
  const conditions = [];
  if (filters.status) {
    conditions.push(eq(serviceRequests.status, filters.status));
  }

  const rows = await db.query.serviceRequests.findMany({
    ...(conditions.length > 0 ? { where: and(...conditions) } : {}),
    orderBy: [desc(serviceRequests.createdAt)],
    with: {
      user: true,
      service: {
        with: {
          category: true,
          targetUnit: true,
        },
      },
      documents: {
        orderBy: [asc(requestDocuments.createdAt)],
      },
      resultDocuments: {
        orderBy: [asc(requestResultDocuments.createdAt)],
      },
      statusLogs: {
        orderBy: [asc(requestStatusLogs.createdAt), asc(requestStatusLogs.id)],
        with: {
          changedBy: true,
        },
      },
    },
  });

  let filtered = rows;

  if (filters.unitTujuanId && filters.unitTujuanId !== 'ALL') {
    filtered = filtered.filter(
      (r) => r.service.targetUnitId === filters.unitTujuanId
    );
  }

  const q = filters.search?.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (r) =>
        r.ticketNumber.toLowerCase().includes(q) ||
        r.service.nama.toLowerCase().includes(q) ||
        r.user.nama.toLowerCase().includes(q) ||
        (r.user.nim ?? '').toLowerCase().includes(q)
    );
  }

  return filtered.map(mapRequestRowToDto);
}
