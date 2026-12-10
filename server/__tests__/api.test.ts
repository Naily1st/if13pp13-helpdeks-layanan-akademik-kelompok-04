import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { count, eq } from 'drizzle-orm';
import { Pool } from 'pg';
import { createApp } from '../app.ts';
import {
  AppDatabase,
  createDatabaseConnection,
  getDatabaseUrl,
  runMigrations,
} from '../db/index.ts';
import { serviceRequests, users } from '../db/schema.ts';
import { seedDatabase } from '../db/seed.ts';
import { getUploadsRoot } from '../utils/fileStorage.ts';

let server: http.Server;
let baseUrl = '';
let db: AppDatabase;
let pool: Pool;
let initialStudentCount = 0;

const TEST_STUDENT_EMAIL = 'siti.rahmawati@student.uisi.ac.id';
const TEST_CREATED_REQUEST_IDS: string[] = [];

interface HttpTestResponse<T = unknown> {
  status: number;
  cookie: string | null;
  headers: Headers;
  json: {
    success: boolean;
    data?: T;
    error?: string;
    fieldErrors?: Record<string, string>;
  };
}

async function apiRequest<T = unknown>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string | null;
  } = {}
): Promise<HttpTestResponse<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.cookie) {
    headers.Cookie = options.cookie;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const setCookieHeader = res.headers.get('set-cookie');
  const cookiePair = setCookieHeader ? setCookieHeader.split(';')[0] : null;
  const json = (await res.json()) as HttpTestResponse<T>['json'];

  return {
    status: res.status,
    cookie: cookiePair,
    headers: res.headers,
    json,
  };
}

before(async () => {
  const connUrl = process.env.TEST_DATABASE_URL?.trim() || getDatabaseUrl();
  const conn = createDatabaseConnection(connUrl);
  db = conn.db;
  pool = conn.pool;

  try {
    await runMigrations(db);
    await seedDatabase(db);
  } catch (err) {
    await pool.end();
    throw new Error(
      `Gagal terhubung ke PostgreSQL (${connUrl}). Pastikan Docker / PostgreSQL berjalan (misal: docker compose up -d). Detail: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  // Bersihkan data sisa test sebelumnya (jika ada) agar pengujian idempoten
  await db.delete(users).where(eq(users.email, TEST_STUDENT_EMAIL));

  const [{ totalStudents }] = await db
    .select({ totalStudents: count() })
    .from(users)
    .where(eq(users.role, 'mahasiswa'));
  initialStudentCount = Number(totalStudents);

  const app = createApp(db);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  if (db) {
    for (const reqId of TEST_CREATED_REQUEST_IDS) {
      await db.delete(serviceRequests).where(eq(serviceRequests.id, reqId));
      await fs
        .rm(path.join(getUploadsRoot(), 'requests', reqId), {
          recursive: true,
          force: true,
        })
        .catch(() => {});
    }
    await db.delete(users).where(eq(users.email, TEST_STUDENT_EMAIL));
  }
  if (server) {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
  if (pool) {
    await pool.end();
  }
});

describe('[QA-01] PB-01: Registrasi, Login Mahasiswa, Validasi Input, dan Keamanan Password', () => {
  it('menolak registrasi apabila format NIM, email, password, atau konfirmasi tidak valid', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        nama: '',
        nim: 'ABC123',
        prodi: '',
        email: 'bukan-email',
        password: '123',
        confirmPassword: '456',
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.json.success, false);
    assert.ok(res.json.fieldErrors?.nama);
    assert.ok(res.json.fieldErrors?.nim);
    assert.ok(res.json.fieldErrors?.prodi);
    assert.ok(res.json.fieldErrors?.email);
    assert.ok(res.json.fieldErrors?.password);
    assert.ok(res.json.fieldErrors?.confirmPassword);
  });

  it('berhasil mendaftarkan akun Mahasiswa baru dan menyimpan password dalam bentuk hash scrypt di PostgreSQL', async () => {
    const rawPassword = 'rahasiaMahasiswa99';
    const res = await apiRequest<{
      id: string;
      email: string;
      nim: string;
      role: string;
      passwordHash?: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: {
        nama: 'Siti Rahmawati',
        nim: '3012310099',
        prodi: 'Informatika',
        email: 'Siti.Rahmawati@student.uisi.ac.id',
        password: rawPassword,
        confirmPassword: rawPassword,
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.email, TEST_STUDENT_EMAIL);
    assert.equal(res.json.data?.role, 'mahasiswa');
    assert.equal(res.json.data?.passwordHash, undefined);

    // Verifikasi langsung ke tabel `users` PostgreSQL bahwa password tidak disimpan plain text
    const dbRecord = await db.query.users.findFirst({
      where: eq(users.email, TEST_STUDENT_EMAIL),
    });
    assert.ok(dbRecord);
    assert.notEqual(dbRecord.passwordHash, rawPassword);
    assert.equal(dbRecord.passwordHash.length, 128); // 64-byte scrypt hex
    assert.equal(dbRecord.passwordSalt.length, 32); // 16-byte salt hex
  });

  it('menolak registrasi jika email atau NIM sudah terdaftar (409 Conflict)', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        nama: 'Duplikat User',
        nim: '3012310099',
        prodi: 'Sistem Informasi',
        email: TEST_STUDENT_EMAIL,
        password: 'password123',
        confirmPassword: 'password123',
      },
    });

    assert.equal(res.status, 409);
    assert.equal(res.json.success, false);
    assert.ok(res.json.fieldErrors?.email);
    assert.ok(res.json.fieldErrors?.nim);
  });

  it('menolak login dengan password yang salah (401 Unauthorized)', async () => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: TEST_STUDENT_EMAIL,
        password: 'salahPassword',
        expectedRole: 'mahasiswa',
      },
    });

    assert.equal(res.status, 401);
    assert.equal(res.json.success, false);
  });

  it('berhasil login menggunakan akun Mahasiswa terdaftar dan menerbitkan HTTP-Only Cookie', async () => {
    const res = await apiRequest<{ email: string; role: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: {
          email: TEST_STUDENT_EMAIL,
          password: 'rahasiaMahasiswa99',
          expectedRole: 'mahasiswa',
        },
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.role, 'mahasiswa');
    assert.ok(res.cookie?.startsWith('uisi_sla_session='));
    assert.match(res.headers.get('set-cookie') ?? '', /HttpOnly/i);
  });
});

describe('[QA-02] PB-02: Autentikasi dan Pembatasan Hak Akses Berdasarkan Role (NFR-01)', () => {
  it('menolak pengguna yang belum login saat mengakses katalog maupun ringkasan Superadmin (401)', async () => {
    const catalogRes = await apiRequest('/api/services');
    assert.equal(catalogRes.status, 401);

    const adminRes = await apiRequest('/api/admin/summary');
    assert.equal(adminRes.status, 401);
  });

  it('menolak akun Mahasiswa yang mencoba masuk melalui portal Login Superadmin (403)', async () => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'budi@student.uisi.ac.id',
        password: 'mahasiswa123',
        expectedRole: 'superadmin',
      },
    });

    assert.equal(res.status, 403);
    assert.equal(res.json.success, false);
  });

  it('menolak akun Superadmin yang mencoba masuk melalui portal Login Mahasiswa (403)', async () => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'admin@uisi.ac.id',
        password: 'admin123',
        expectedRole: 'mahasiswa',
      },
    });

    assert.equal(res.status, 403);
    assert.equal(res.json.success, false);
  });

  it('menolak sesi Mahasiswa saat mencoba mengakses endpoint pengelolaan Superadmin (403)', async () => {
    const loginMhs = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'budi@student.uisi.ac.id',
        password: 'mahasiswa123',
        expectedRole: 'mahasiswa',
      },
    });
    assert.equal(loginMhs.status, 200);

    const adminSummaryRes = await apiRequest('/api/admin/summary', {
      cookie: loginMhs.cookie,
    });
    assert.equal(adminSummaryRes.status, 403);
    assert.equal(adminSummaryRes.json.success, false);
  });

  it('mengizinkan Superadmin mengakses ringkasan sistem dan mencabut sesi setelah logout', async () => {
    const loginAdmin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'admin@uisi.ac.id',
        password: 'admin123',
        expectedRole: 'superadmin',
      },
    });
    assert.equal(loginAdmin.status, 200);
    assert.ok(loginAdmin.cookie);

    const summaryRes = await apiRequest<{
      activeServices: number;
      categoriesCount: number;
      unitsCount: number;
      registeredStudents: number;
    }>('/api/admin/summary', {
      cookie: loginAdmin.cookie,
    });

    assert.equal(summaryRes.status, 200);
    assert.equal(summaryRes.json.success, true);
    assert.equal(summaryRes.json.data?.activeServices, 5);
    assert.equal(summaryRes.json.data?.categoriesCount, 4);
    assert.equal(summaryRes.json.data?.unitsCount, 3);
    assert.equal(
      summaryRes.json.data?.registeredStudents,
      initialStudentCount + 1
    );

    const logoutRes = await apiRequest('/api/auth/logout', {
      method: 'POST',
      cookie: loginAdmin.cookie,
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await apiRequest('/api/admin/summary', {
      cookie: loginAdmin.cookie,
    });
    assert.equal(afterLogoutRes.status, 401);
  });

  it('memblokir percobaan brute-force login beruntun pada satu akun (429 Too Many Requests)', async () => {
    const targetEmail = 'bruteforce.target@student.uisi.ac.id';

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const failRes = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          email: targetEmail,
          password: `wrong-pass-${attempt}`,
          expectedRole: 'mahasiswa',
        },
      });
      assert.equal(failRes.status, 401);
    }

    const blockedRes = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: targetEmail,
        password: 'wrong-pass-6',
        expectedRole: 'mahasiswa',
      },
    });

    assert.equal(blockedRes.status, 429);
    assert.equal(blockedRes.json.success, false);
    assert.ok(blockedRes.headers.get('retry-after'));
  });
});

describe('[QA-03] PB-03: Katalog Layanan Akademik & Integrasi Database PostgreSQL', () => {
  let studentCookie: string | null = null;

  before(async () => {
    const login = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'budi@student.uisi.ac.id',
        password: 'mahasiswa123',
        expectedRole: 'mahasiswa',
      },
    });
    studentCookie = login.cookie;
  });

  it('menampilkan seluruh katalog layanan beserta kategori, deskripsi, persyaratan, dan unit tujuan', async () => {
    const res = await apiRequest<
      Array<{
        id: string;
        nama: string;
        kategori: string;
        unitTujuan: string;
        deskripsi: string;
        persyaratan: string[];
      }>
    >('/api/services', {
      cookie: studentCookie,
    });

    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.length, 5);

    const first = res.json.data?.[0];
    assert.ok(first?.nama);
    assert.ok(first?.kategori);
    assert.ok(first?.unitTujuan);
    assert.ok(first?.deskripsi);
    assert.ok(Array.isArray(first?.persyaratan) && first.persyaratan.length > 0);
  });

  it('mendukung pemfilteran katalog berdasarkan kategori, unit tujuan, dan kata kunci pencarian', async () => {
    const res = await apiRequest<Array<{ id: string; nama: string }>>(
      '/api/services?kategori=Surat+Keterangan&unitTujuan=Bagian+Kemahasiswaan&search=beasiswa',
      {
        cookie: studentCookie,
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.json.data?.length, 1);
    assert.equal(res.json.data?.[0]?.id, 'surat-rekomendasi-beasiswa');

    // Pencarian teks yang hanya berada di tabel relasi `service_requirements` & keamanan karakter wildcard `%`
    const reqSearchRes = await apiRequest<Array<{ id: string }>>(
      '/api/services?search=Kartu+Rencana+Studi',
      {
        cookie: studentCookie,
      }
    );
    assert.equal(reqSearchRes.status, 200);
    assert.equal(reqSearchRes.json.data?.length, 1);
    assert.equal(reqSearchRes.json.data?.[0]?.id, 'transkrip-nilai-sementara');

    const wildcardRes = await apiRequest<Array<{ id: string }>>(
      '/api/services?search=%25%25%25',
      {
        cookie: studentCookie,
      }
    );
    assert.equal(wildcardRes.status, 200);
    assert.equal(wildcardRes.json.data?.length, 0);
  });

  it('mengambil detail layanan berdasarkan ID (200) dan mengembalikan 404 untuk ID tidak dikenal', async () => {
    const detailRes = await apiRequest<{
      id: string;
      nama: string;
      persyaratan: string[];
    }>('/api/services/surat-keterangan-aktif-kuliah', {
      cookie: studentCookie,
    });

    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.json.data?.nama, 'Surat Keterangan Aktif Kuliah');
    assert.equal(detailRes.json.data?.persyaratan.length, 3);

    const notFoundRes = await apiRequest('/api/services/layanan-tidak-ada', {
      cookie: studentCookie,
    });
    assert.equal(notFoundRes.status, 404);
  });
});

describe('[QA-04] PB-04: Formulir Pengajuan Layanan & Penyimpanan ke PostgreSQL', () => {
  let budiCookie: string | null = null;
  let adminCookie: string | null = null;
  let createdRequestId = '';

  before(async () => {
    const [budiLogin, adminLogin] = await Promise.all([
      apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'budi@student.uisi.ac.id',
          password: 'mahasiswa123',
          expectedRole: 'mahasiswa',
        },
      }),
      apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'admin@uisi.ac.id',
          password: 'admin123',
          expectedRole: 'superadmin',
        },
      }),
    ]);

    budiCookie = budiLogin.cookie;
    adminCookie = adminLogin.cookie;
  });

  it('menolak pengajuan layanan tanpa login (401) atau oleh role Superadmin (403)', async () => {
    const unauthRes = await apiRequest('/api/requests', {
      method: 'POST',
      body: {
        serviceId: 'surat-keterangan-aktif-kuliah',
        keperluan: 'Keperluan beasiswa semester ini',
        semester: 'Gasal 2026/2027',
        noHp: '081234567890',
      },
    });
    assert.equal(unauthRes.status, 401);

    const adminRes = await apiRequest('/api/requests', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        serviceId: 'surat-keterangan-aktif-kuliah',
        keperluan: 'Keperluan beasiswa semester ini',
        semester: 'Gasal 2026/2027',
        noHp: '081234567890',
      },
    });
    assert.equal(adminRes.status, 403);
  });

  it('memvalidasi kolom wajib dan format nomor HP pada formulir pengajuan (400)', async () => {
    const res = await apiRequest('/api/requests', {
      method: 'POST',
      cookie: budiCookie,
      body: {
        serviceId: '',
        keperluan: 'singkat',
        semester: '',
        noHp: '12345',
      },
    });

    assert.equal(res.status, 400);
    assert.equal(res.json.success, false);
    assert.ok(res.json.fieldErrors?.serviceId);
    assert.ok(res.json.fieldErrors?.keperluan);
    assert.ok(res.json.fieldErrors?.semester);
    assert.ok(res.json.fieldErrors?.noHp);
  });

  it('mengembalikan 404 jika layanan yang diajukan tidak tersedia di katalog', async () => {
    const res = await apiRequest('/api/requests', {
      method: 'POST',
      cookie: budiCookie,
      body: {
        serviceId: 'layanan-fiktif',
        keperluan: 'Pendaftaran beasiswa unggulan UISI',
        semester: 'Gasal 2026/2027',
        noHp: '081234567890',
      },
    });

    assert.equal(res.status, 404);
    assert.equal(res.json.success, false);
  });

  it('berhasil menyimpan pengajuan layanan ke PostgreSQL beserta log status awal (201)', async () => {
    const res = await apiRequest<{
      id: string;
      serviceId: string;
      status: string;
      statusLogs: Array<{ status: string }>;
    }>('/api/requests', {
      method: 'POST',
      cookie: budiCookie,
      body: {
        serviceId: 'surat-keterangan-aktif-kuliah',
        keperluan: 'Persyaratan administrasi pendaftaran Beasiswa Unggulan 2026',
        semester: 'Gasal 2026/2027',
        noHp: '081234567890',
        catatanTambahan: 'Mohon diterbitkan dalam format PDF bertanda tangan.',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.json.success, true);
    assert.ok(res.json.data?.id.startsWith('req-'));
    assert.equal(res.json.data?.status, 'submitted');
    assert.equal(res.json.data?.statusLogs?.length, 1);
    assert.equal(res.json.data?.statusLogs?.[0]?.status, 'submitted');

    createdRequestId = res.json.data!.id;
    TEST_CREATED_REQUEST_IDS.push(createdRequestId);

    const myListRes = await apiRequest<Array<{ id: string }>>(
      '/api/requests/my',
      {
        cookie: budiCookie,
      }
    );
    assert.equal(myListRes.status, 200);
    assert.ok(myListRes.json.data?.some((item) => item.id === createdRequestId));
  });

  it('melindungi detail permohonan agar tidak dapat diakses oleh mahasiswa lain (403), namun dapat diakses pemilik & Superadmin', async () => {
    // Login sebagai mahasiswa kedua (Siti yang didaftarkan di QA-01) untuk menguji isolasi hak akses
    const sitiLogin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: TEST_STUDENT_EMAIL,
        password: 'rahasiaMahasiswa99',
        expectedRole: 'mahasiswa',
      },
    });
    assert.equal(sitiLogin.status, 200);
    assert.ok(sitiLogin.cookie);

    const otherStudentRes = await apiRequest(
      `/api/requests/${createdRequestId}`,
      {
        cookie: sitiLogin.cookie,
      }
    );
    assert.equal(otherStudentRes.status, 403);

    const ownerRes = await apiRequest(`/api/requests/${createdRequestId}`, {
      cookie: budiCookie,
    });
    assert.equal(ownerRes.status, 200);

    const adminRes = await apiRequest(`/api/requests/${createdRequestId}`, {
      cookie: adminCookie,
    });
    assert.equal(adminRes.status, 200);
  });
});

describe('[QA-05] PB-05: Upload, Validasi, Penyimpanan, dan Keamanan Akses Dokumen Persyaratan', () => {
  let budiCookie: string | null = null;
  let sitiCookie: string | null = null;
  let adminCookie: string | null = null;
  let targetRequestId = '';
  let uploadedDocId = '';

  const VALID_PDF_BYTES = Buffer.from('%PDF-1.4\n%UISI Test Document\n%%EOF');
  const VALID_PNG_BYTES = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const FAKE_PDF_BYTES = Buffer.from('MZ_NOT_A_REAL_PDF_EXECUTABLE');

  async function uploadMultipart(
    reqId: string,
    fileBytes: Buffer,
    fileName: string,
    mimeType: string,
    requirementLabel: string,
    cookie?: string | null
  ) {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(fileBytes)], { type: mimeType }),
      fileName
    );
    form.append('requirementLabel', requirementLabel);

    const headers: Record<string, string> = {};
    if (cookie) {
      headers.Cookie = cookie;
    }

    const res = await fetch(`${baseUrl}/api/requests/${reqId}/documents`, {
      method: 'POST',
      headers,
      body: form,
    });

    const json = (await res.json()) as HttpTestResponse<{
      id: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
    }>['json'];

    return { status: res.status, json };
  }

  before(async () => {
    const [budiLogin, sitiLogin, adminLogin] = await Promise.all([
      apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'budi@student.uisi.ac.id',
          password: 'mahasiswa123',
          expectedRole: 'mahasiswa',
        },
      }),
      apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          email: TEST_STUDENT_EMAIL,
          password: 'rahasiaMahasiswa99',
          expectedRole: 'mahasiswa',
        },
      }),
      apiRequest('/api/auth/login', {
        method: 'POST',
        body: {
          email: 'admin@uisi.ac.id',
          password: 'admin123',
          expectedRole: 'superadmin',
        },
      }),
    ]);

    budiCookie = budiLogin.cookie;
    sitiCookie = sitiLogin.cookie;
    adminCookie = adminLogin.cookie;

    const createRes = await apiRequest<{ id: string }>('/api/requests', {
      method: 'POST',
      cookie: budiCookie,
      body: {
        serviceId: 'surat-keterangan-aktif-kuliah',
        keperluan: 'Pengujian unggah dokumen persyaratan beasiswa UISI',
        semester: 'Gasal 2026/2027',
        noHp: '081234567890',
      },
    });
    assert.equal(createRes.status, 201);
    targetRequestId = createRes.json.data!.id;
    TEST_CREATED_REQUEST_IDS.push(targetRequestId);
  });

  it('menolak berkas dengan tanda tangan format palsu (magic bytes bukan PDF/JPG/PNG) (400)', async () => {
    const res = await uploadMultipart(
      targetRequestId,
      FAKE_PDF_BYTES,
      'palsu.pdf',
      'application/pdf',
      'Scan KTM aktif',
      budiCookie
    );

    assert.equal(res.status, 400);
    assert.equal(res.json.success, false);
  });

  it('menolak berkas yang melebihi batas ukuran 5 MB (400)', async () => {
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 128, 0x20);
    Buffer.from('%PDF-1.4\n').copy(oversized, 0);

    const res = await uploadMultipart(
      targetRequestId,
      oversized,
      'terlalu-besar.pdf',
      'application/pdf',
      'Bukti pembayaran UKT',
      budiCookie
    );

    assert.equal(res.status, 400);
    assert.equal(res.json.success, false);
  });

  it('menolak mahasiswa lain yang mencoba mengunggah dokumen ke permohonan Budi (403)', async () => {
    const res = await uploadMultipart(
      targetRequestId,
      VALID_PDF_BYTES,
      'ktm-siti.pdf',
      'application/pdf',
      'Scan KTM aktif',
      sitiCookie
    );

    assert.equal(res.status, 403);
    assert.equal(res.json.success, false);
  });

  it('berhasil mengunggah dokumen PDF & PNG yang valid dan menyimpannya ke PostgreSQL (201)', async () => {
    const pdfRes = await uploadMultipart(
      targetRequestId,
      VALID_PDF_BYTES,
      'ktm-budi.pdf',
      'application/pdf',
      'Scan Kartu Tanda Mahasiswa (KTM) aktif',
      budiCookie
    );
    assert.equal(pdfRes.status, 201);
    assert.equal(pdfRes.json.success, true);
    assert.equal(pdfRes.json.data?.mimeType, 'application/pdf');
    uploadedDocId = pdfRes.json.data!.id;

    const pngRes = await uploadMultipart(
      targetRequestId,
      VALID_PNG_BYTES,
      'bukti-ukt.png',
      'image/png',
      'Bukti pembayaran UKT semester berjalan',
      budiCookie
    );
    assert.equal(pngRes.status, 201);
    assert.equal(pngRes.json.data?.mimeType, 'image/png');

    // Verifikasi dokumen terhubung di detail permohonan
    const detailRes = await apiRequest<{
      documents: Array<{ id: string; originalName: string }>;
    }>(`/api/requests/${targetRequestId}`, {
      cookie: budiCookie,
    });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.json.data?.documents?.length, 2);
  });

  it('melindungi unduhan dokumen dari pengguna anonim (401) dan mahasiswa lain (403), namun mengizinkan pemilik & Superadmin (200)', async () => {
    const downloadPath = `${baseUrl}/api/requests/${targetRequestId}/documents/${uploadedDocId}/download`;

    const anonRes = await fetch(downloadPath);
    assert.equal(anonRes.status, 401);

    const otherRes = await fetch(downloadPath, {
      headers: { Cookie: sitiCookie! },
    });
    assert.equal(otherRes.status, 403);

    const ownerRes = await fetch(downloadPath, {
      headers: { Cookie: budiCookie! },
    });
    assert.equal(ownerRes.status, 200);
    const ownerBytes = Buffer.from(await ownerRes.arrayBuffer());
    assert.deepEqual(ownerBytes, VALID_PDF_BYTES);

    const adminRes = await fetch(downloadPath, {
      headers: { Cookie: adminCookie! },
    });
    assert.equal(adminRes.status, 200);
  });

  it('mengizinkan pemilik menghapus dokumen yang diunggahnya (200) dan menolak penghapusan oleh mahasiswa lain (403)', async () => {
    const otherDel = await apiRequest(
      `/api/requests/${targetRequestId}/documents/${uploadedDocId}`,
      {
        method: 'DELETE',
        cookie: sitiCookie,
      }
    );
    assert.equal(otherDel.status, 403);

    const ownerDel = await apiRequest(
      `/api/requests/${targetRequestId}/documents/${uploadedDocId}`,
      {
        method: 'DELETE',
        cookie: budiCookie,
      }
    );
    assert.equal(ownerDel.status, 200);
  });
});

describe('[QA-06] PB-06: Generator Nomor Tiket Unik dan Konsistensi PostgreSQL (NFR-03)', () => {
  let budiCookie: string | null = null;

  before(async () => {
    const login = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'budi@student.uisi.ac.id',
        password: 'mahasiswa123',
        expectedRole: 'mahasiswa',
      },
    });
    budiCookie = login.cookie;
  });

  it('menghasilkan nomor tiket unik berformat UISI-YYYY-NNNN pada pengajuan baru dan menyimpannya di PostgreSQL', async () => {
    const res = await apiRequest<{
      id: string;
      ticketNumber: string;
    }>('/api/requests', {
      method: 'POST',
      cookie: budiCookie,
      body: {
        serviceId: 'transkrip-nilai-sementara',
        keperluan: 'Lampiran pendaftaran program magang industri semester ini',
        semester: 'Gasal 2026/2027',
        noHp: '081234567890',
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.json.success, true);
    const ticket = res.json.data!.ticketNumber;
    const reqId = res.json.data!.id;
    TEST_CREATED_REQUEST_IDS.push(reqId);

    assert.match(ticket, /^UISI-\d{4}-\d{4,}$/);

    // Verifikasi langsung di tabel PostgreSQL `service_requests`
    const dbRow = await db.query.serviceRequests.findFirst({
      where: eq(serviceRequests.id, reqId),
    });
    assert.equal(dbRow?.ticketNumber, ticket);

    // Verifikasi detail permohonan dapat dicari langsung menggunakan nomor tiket
    const byTicketRes = await apiRequest<{ id: string; ticketNumber: string }>(
      `/api/requests/${ticket}`,
      {
        cookie: budiCookie,
      }
    );
    assert.equal(byTicketRes.status, 200);
    assert.equal(byTicketRes.json.data?.id, reqId);
    assert.equal(byTicketRes.json.data?.ticketNumber, ticket);
  });

  it('menjamin 5 pengajuan bersamaan (concurrent) menghasilkan 5 nomor tiket berbeda tanpa bentrok', async () => {
    const payloads = Array.from({ length: 5 }, (_, idx) =>
      apiRequest<{ id: string; ticketNumber: string }>('/api/requests', {
        method: 'POST',
        cookie: budiCookie,
        body: {
          serviceId: 'legalisir-dokumen-akademik',
          keperluan: `Pengujian konkurensi generator tiket unik ke-${idx + 1}`,
          semester: 'Gasal 2026/2027',
          noHp: '081234567890',
        },
      })
    );

    const results = await Promise.all(payloads);
    const tickets: string[] = [];

    for (const r of results) {
      assert.equal(r.status, 201);
      assert.ok(r.json.data?.ticketNumber);
      TEST_CREATED_REQUEST_IDS.push(r.json.data!.id);
      tickets.push(r.json.data!.ticketNumber);
    }

    const uniqueTickets = new Set(tickets);
    assert.equal(uniqueTickets.size, 5);
  });
});
