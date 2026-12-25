import fs from 'node:fs/promises';
import { NextFunction, Request, Response, Router } from 'express';
import { and, asc, desc, eq, or } from 'drizzle-orm';
import multer from 'multer';
import { AppDatabase } from '../db/index.ts';
import {
  requestDocuments,
  requestResultDocuments,
  requestStatusLogs,
  serviceRequests,
  serviceRequirements,
  services,
} from '../db/schema.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { generateEntityId } from '../utils/crypto.ts';
import {
  ALLOWED_DOCUMENT_EXTENSIONS_LABEL,
  deleteRequestDocumentFile,
  detectMimeFromBuffer,
  MAX_DOCUMENT_SIZE_BYTES,
  resolveRequestDocumentPath,
  resolveRequestResultPath,
  sanitizeOriginalFilename,
  saveRequestDocumentFile,
} from '../utils/fileStorage.ts';
import {
  mapDocumentRowToDto,
  mapRequestRowToDto,
} from '../utils/requestMapper.ts';
import { generateUniqueTicketNumber } from '../utils/ticketGenerator.ts';
import type {
  CreateRequestFieldErrors,
  CreateServiceRequestPayload,
} from '../../src/types/index.ts';

const PHONE_REGEX = /^(\+62|62|0)8\d{7,12}$/;

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOCUMENT_SIZE_BYTES,
    files: 1,
  },
});

function handleSingleFileUpload(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  uploadMiddleware.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          success: false,
          error: 'Ukuran berkas melebihi batas maksimal 5 MB.',
        });
        return;
      }
      res.status(400).json({
        success: false,
        error: `Gagal memproses berkas unggahan (${err.message}).`,
      });
      return;
    }

    next(err);
  });
}

export function createRequestsRouter(db: AppDatabase): Router {
  const router = Router();

  router.use(requireAuth);

  /**
   * POST /api/requests
   * [PB-04] & [IMP-07] Menyimpan pengajuan permohonan layanan baru oleh Mahasiswa.
   */
  router.post('/', requireRole('mahasiswa'), async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as Partial<CreateServiceRequestPayload>;

      const serviceId =
        typeof body.serviceId === 'string' ? body.serviceId.trim() : '';
      const keperluan =
        typeof body.keperluan === 'string' ? body.keperluan.trim() : '';
      const semester =
        typeof body.semester === 'string' ? body.semester.trim() : '';
      const rawNoHp =
        typeof body.noHp === 'string'
          ? body.noHp.trim().replace(/[\s-]/g, '')
          : '';
      const catatanTambahan =
        typeof body.catatanTambahan === 'string'
          ? body.catatanTambahan.trim()
          : '';

      const fieldErrors: CreateRequestFieldErrors = {};

      if (!serviceId) {
        fieldErrors.serviceId = 'Jenis layanan wajib dipilih.';
      }
      if (!keperluan) {
        fieldErrors.keperluan = 'Keperluan pengajuan layanan wajib diisi.';
      } else if (keperluan.length < 10) {
        fieldErrors.keperluan =
          'Keperluan pengajuan minimal terdiri dari 10 karakter.';
      }
      if (!semester) {
        fieldErrors.semester = 'Semester berjalan wajib diisi.';
      }
      if (!rawNoHp) {
        fieldErrors.noHp = 'Nomor WhatsApp / HP aktif wajib diisi.';
      } else if (!PHONE_REGEX.test(rawNoHp)) {
        fieldErrors.noHp =
          'Format nomor HP tidak valid (contoh: 081234567890 atau +6281234567890).';
      }

      if (Object.keys(fieldErrors).length > 0) {
        res.status(400).json({
          success: false,
          error: 'Mohon periksa kembali isian formulir pengajuan layanan.',
          fieldErrors,
        });
        return;
      }

      const targetService = await db.query.services.findFirst({
        where: and(eq(services.id, serviceId), eq(services.isActive, true)),
      });

      if (!targetService) {
        res.status(404).json({
          success: false,
          error: 'Layanan akademik yang dipilih tidak tersedia atau tidak aktif.',
        });
        return;
      }

      const currentUser = req.currentUser!;
      const requestId = generateEntityId('req');
      const now = new Date();

      await db.transaction(async (tx) => {
        const ticketNumber = await generateUniqueTicketNumber(tx, now);

        await tx.insert(serviceRequests).values({
          id: requestId,
          ticketNumber,
          userId: currentUser.id,
          serviceId: targetService.id,
          status: 'submitted',
          keperluan,
          semester,
          noHp: rawNoHp,
          catatanTambahan: catatanTambahan || null,
          createdAt: now,
          updatedAt: now,
        });

        await tx.insert(requestStatusLogs).values({
          requestId,
          changedByUserId: currentUser.id,
          status: 'submitted',
          catatan: `Permohonan layanan berhasil diajukan dengan nomor tiket ${ticketNumber}.`,
          createdAt: now,
        });
      });

      const createdRow = await db.query.serviceRequests.findFirst({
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
            orderBy: [asc(requestStatusLogs.createdAt)],
            with: {
              changedBy: true,
            },
          },
        },
      });

      if (!createdRow) {
        res.status(500).json({
          success: false,
          error: 'Gagal memuat data permohonan yang baru disimpan.',
        });
        return;
      }

      res.status(201).json({
        success: true,
        data: mapRequestRowToDto(createdRow),
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/requests/my
   * [PB-04] Mengambil daftar seluruh permohonan milik Mahasiswa yang sedang login.
   */
  router.get('/my', requireRole('mahasiswa'), async (req, res, next) => {
    try {
      const rows = await db.query.serviceRequests.findMany({
        where: eq(serviceRequests.userId, req.currentUser!.id),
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
        },
      });

      res.json({
        success: true,
        data: rows.map(mapRequestRowToDto),
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/requests/:id
   * [PB-04] & [NFR-01] Mengambil detail permohonan beserta dokumen persyaratan & riwayat status.
   */
  router.get('/:id', async (req, res, next) => {
    try {
      const requestId = req.params.id?.trim();
      if (!requestId) {
        res.status(400).json({
          success: false,
          error: 'ID permohonan wajib disertakan.',
        });
        return;
      }

      const row = await db.query.serviceRequests.findFirst({
        where: or(
          eq(serviceRequests.id, requestId),
          eq(serviceRequests.ticketNumber, requestId)
        ),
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
            orderBy: [asc(requestStatusLogs.createdAt)],
            with: {
              changedBy: true,
            },
          },
        },
      });

      if (!row) {
        res.status(404).json({
          success: false,
          error: 'Data permohonan tidak ditemukan.',
        });
        return;
      }

      const viewer = req.currentUser!;
      if (viewer.role !== 'superadmin' && row.userId !== viewer.id) {
        res.status(403).json({
          success: false,
          error:
            'Akses ditolak. Anda tidak berwenang melihat permohonan milik mahasiswa lain.',
        });
        return;
      }

      res.json({
        success: true,
        data: mapRequestRowToDto(row),
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/requests/:id/resubmit
   * [PB-09] Mahasiswa mengirim ulang permohonan setelah melakukan perbaikan dokumen.
   */
  router.post(
    '/:id/resubmit',
    requireRole('mahasiswa'),
    async (req, res, next) => {
      try {
        const requestId = req.params.id?.trim();
        const catatan =
          typeof req.body?.catatan === 'string' ? req.body.catatan.trim() : '';

        const existing = await db.query.serviceRequests.findFirst({
          where: eq(serviceRequests.id, requestId),
        });

        if (!existing) {
          res.status(404).json({
            success: false,
            error: 'Data permohonan tidak ditemukan.',
          });
          return;
        }

        if (existing.userId !== req.currentUser!.id) {
          res.status(403).json({
            success: false,
            error:
              'Akses ditolak. Anda tidak berwenang memperbarui permohonan milik mahasiswa lain.',
          });
          return;
        }

        if (existing.status !== 'revision_needed') {
          res.status(400).json({
            success: false,
            error:
              'Hanya permohonan berstatus Perlu Perbaikan yang dapat dikirim ulang.',
          });
          return;
        }

        const now = new Date();
        await db.transaction(async (tx) => {
          await tx
            .update(serviceRequests)
            .set({
              status: 'submitted',
              updatedAt: now,
            })
            .where(eq(serviceRequests.id, existing.id));

          await tx.insert(requestStatusLogs).values({
            requestId: existing.id,
            changedByUserId: req.currentUser!.id,
            status: 'submitted',
            catatan:
              catatan ||
              'Mahasiswa telah melengkapi perbaikan dokumen dan mengirim ulang permohonan.',
            createdAt: now,
          });
        });

        const updatedRow = await db.query.serviceRequests.findFirst({
          where: eq(serviceRequests.id, existing.id),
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
              orderBy: [
                asc(requestStatusLogs.createdAt),
                asc(requestStatusLogs.id),
              ],
              with: {
                changedBy: true,
              },
            },
          },
        });

        res.json({
          success: true,
          data: mapRequestRowToDto(updatedRow!),
        });
      } catch (err) {
        next(err);
      }
    }
  );

  /**
   * POST /api/requests/:id/documents
   * [PB-05] ([IMP-08], [IMP-09], [IMP-10], [INT-02])
   * Mengunggah dokumen persyaratan ke permohonan milik Mahasiswa terkait.
   */
  router.post(
    '/:id/documents',
    requireRole('mahasiswa'),
    handleSingleFileUpload,
    async (req, res, next) => {
      let savedRequestId: string | null = null;
      let savedStoredName: string | null = null;

      try {
        const requestId = req.params.id?.trim();
        if (!requestId) {
          res.status(400).json({
            success: false,
            error: 'ID permohonan wajib disertakan.',
          });
          return;
        }

        const parentRequest = await db.query.serviceRequests.findFirst({
          where: eq(serviceRequests.id, requestId),
        });

        if (!parentRequest) {
          res.status(404).json({
            success: false,
            error: 'Data permohonan tidak ditemukan.',
          });
          return;
        }

        if (parentRequest.userId !== req.currentUser!.id) {
          res.status(403).json({
            success: false,
            error:
              'Akses ditolak. Anda tidak berwenang mengunggah dokumen ke permohonan mahasiswa lain.',
          });
          return;
        }

        if (
          parentRequest.status !== 'submitted' &&
          parentRequest.status !== 'revision_needed'
        ) {
          res.status(400).json({
            success: false,
            error:
              'Dokumen hanya dapat diunggah pada permohonan yang berstatus Diajukan atau Perlu Perbaikan.',
          });
          return;
        }

        const file = req.file;
        if (!file || !file.buffer || file.buffer.length === 0) {
          res.status(400).json({
            success: false,
            error: 'Berkas dokumen persyaratan wajib dipilih.',
          });
          return;
        }

        if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
          res.status(400).json({
            success: false,
            error: 'Ukuran berkas melebihi batas maksimal 5 MB.',
          });
          return;
        }

        const detected = detectMimeFromBuffer(file.buffer);
        if (!detected) {
          res.status(400).json({
            success: false,
            error: `Format berkas tidak valid atau tidak didukung. Hanya menerima ${ALLOWED_DOCUMENT_EXTENSIONS_LABEL}.`,
          });
          return;
        }

        const rawLabel =
          typeof req.body?.requirementLabel === 'string'
            ? req.body.requirementLabel.trim()
            : '';
        const requirementLabel = (rawLabel || 'Dokumen Persyaratan').slice(
          0,
          255
        );
        const originalName = sanitizeOriginalFilename(file.originalname);

        const docId = generateEntityId('doc');
        const { storedName } = await saveRequestDocumentFile(
          parentRequest.id,
          docId,
          detected.extension,
          file.buffer
        );
        savedRequestId = parentRequest.id;
        savedStoredName = storedName;

        const now = new Date();
        await db.insert(requestDocuments).values({
          id: docId,
          requestId: parentRequest.id,
          requirementLabel,
          originalName,
          storedName,
          mimeType: detected.mimeType,
          sizeBytes: file.size,
          uploadedByUserId: req.currentUser!.id,
          createdAt: now,
        });

        const insertedDoc = await db.query.requestDocuments.findFirst({
          where: eq(requestDocuments.id, docId),
        });

        if (!insertedDoc) {
          throw new Error('Gagal membaca kembali metadata dokumen tersimpan.');
        }

        res.status(201).json({
          success: true,
          data: mapDocumentRowToDto(insertedDoc),
        });
      } catch (err) {
        if (savedRequestId && savedStoredName) {
          await deleteRequestDocumentFile(savedRequestId, savedStoredName);
        }
        next(err);
      }
    }
  );

  /**
   * GET /api/requests/:id/documents/:docId/download
   * [PB-05] & [NFR-01] Mengunduh / melihat dokumen persyaratan secara aman.
   * Hanya dapat diakses oleh Mahasiswa pemilik permohonan atau Superadmin.
   */
  router.get('/:id/documents/:docId/download', async (req, res, next) => {
    try {
      const requestId = req.params.id?.trim();
      const docId = req.params.docId?.trim();

      if (!requestId || !docId) {
        res.status(400).json({
          success: false,
          error: 'ID permohonan dan ID dokumen wajib disertakan.',
        });
        return;
      }

      const docRow = await db.query.requestDocuments.findFirst({
        where: and(
          eq(requestDocuments.id, docId),
          eq(requestDocuments.requestId, requestId)
        ),
        with: {
          request: true,
        },
      });

      if (!docRow || !docRow.request) {
        res.status(404).json({
          success: false,
          error: 'Dokumen persyaratan tidak ditemukan.',
        });
        return;
      }

      const viewer = req.currentUser!;
      if (viewer.role !== 'superadmin' && docRow.request.userId !== viewer.id) {
        res.status(403).json({
          success: false,
          error:
            'Akses ditolak. Anda tidak berwenang mengakses dokumen milik mahasiswa lain.',
        });
        return;
      }

      const fullPath = resolveRequestDocumentPath(requestId, docRow.storedName);
      try {
        await fs.access(fullPath);
      } catch {
        res.status(404).json({
          success: false,
          error: 'Berkas fisik dokumen tidak ditemukan di penyimpanan server.',
        });
        return;
      }

      const forceDownload = req.query.download === '1';
      const disposition = forceDownload ? 'attachment' : 'inline';
      const safeHeaderName = docRow.originalName.replace(/"/g, '');

      res.setHeader('Content-Type', docRow.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${safeHeaderName}"`
      );
      res.sendFile(fullPath);
    } catch (err) {
      next(err);
    }
  });

  /**
   * DELETE /api/requests/:id/documents/:docId
   * [PB-05] Menghapus dokumen persyaratan dari permohonan milik Mahasiswa sendiri.
   */
  router.delete(
    '/:id/documents/:docId',
    requireRole('mahasiswa'),
    async (req, res, next) => {
      try {
        const requestId = req.params.id?.trim();
        const docId = req.params.docId?.trim();

        const docRow = await db.query.requestDocuments.findFirst({
          where: and(
            eq(requestDocuments.id, docId),
            eq(requestDocuments.requestId, requestId)
          ),
          with: {
            request: true,
          },
        });

        if (!docRow || !docRow.request) {
          res.status(404).json({
            success: false,
            error: 'Dokumen persyaratan tidak ditemukan.',
          });
          return;
        }

        if (docRow.request.userId !== req.currentUser!.id) {
          res.status(403).json({
            success: false,
            error:
              'Akses ditolak. Anda tidak berwenang menghapus dokumen milik mahasiswa lain.',
          });
          return;
        }

        if (
          docRow.request.status !== 'submitted' &&
          docRow.request.status !== 'revision_needed'
        ) {
          res.status(400).json({
            success: false,
            error:
              'Dokumen tidak dapat dihapus karena permohonan sedang atau telah selesai diproses.',
          });
          return;
        }

        await db
          .delete(requestDocuments)
          .where(eq(requestDocuments.id, docRow.id));
        await deleteRequestDocumentFile(requestId, docRow.storedName);

        res.json({ success: true });
      } catch (err) {
        next(err);
      }
    }
  );

  /**
   * GET /api/requests/:id/result-documents/:docId/download
   * [PB-10] ([IMP-27], [IMP-29], [NFR-01])
   * Mengunduh / melihat dokumen hasil layanan yang diterbitkan Superadmin.
   * Hanya dapat diakses oleh Mahasiswa pemilik permohonan terkait atau Superadmin.
   */
  router.get(
    '/:id/result-documents/:docId/download',
    async (req, res, next) => {
      try {
        const requestId = req.params.id?.trim();
        const docId = req.params.docId?.trim();

        if (!requestId || !docId) {
          res.status(400).json({
            success: false,
            error: 'ID permohonan dan ID dokumen hasil wajib disertakan.',
          });
          return;
        }

        const docRow = await db.query.requestResultDocuments.findFirst({
          where: and(
            eq(requestResultDocuments.id, docId),
            eq(requestResultDocuments.requestId, requestId)
          ),
          with: {
            request: true,
          },
        });

        if (!docRow || !docRow.request) {
          res.status(404).json({
            success: false,
            error: 'Dokumen hasil layanan tidak ditemukan.',
          });
          return;
        }

        const viewer = req.currentUser!;
        if (
          viewer.role !== 'superadmin' &&
          docRow.request.userId !== viewer.id
        ) {
          res.status(403).json({
            success: false,
            error:
              'Akses ditolak. Anda tidak berwenang mengunduh dokumen hasil milik mahasiswa lain.',
          });
          return;
        }

        const fullPath = resolveRequestResultPath(requestId, docRow.storedName);
        try {
          await fs.access(fullPath);
        } catch {
          res.status(404).json({
            success: false,
            error: 'Berkas fisik dokumen hasil tidak ditemukan di server.',
          });
          return;
        }

        const forceDownload = req.query.download === '1';
        const disposition = forceDownload ? 'attachment' : 'inline';
        const safeHeaderName = docRow.originalName.replace(/"/g, '');

        res.setHeader('Content-Type', docRow.mimeType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
          'Content-Disposition',
          `${disposition}; filename="${safeHeaderName}"`
        );
        res.sendFile(fullPath);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
