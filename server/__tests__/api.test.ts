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
import {
  serviceCategories,
  serviceRequests,
  services,
  targetUnits,
  users,
} from '../db/schema.ts';
import { seedDatabase } from '../db/seed.ts';
import { getUploadsRoot } from '../utils/fileStorage.ts';

let server: http.Server;
let baseUrl = '';
let db: AppDatabase;
let pool: Pool;
let initialStudentCount = 0;

const TEST_STUDENT_EMAIL = 'siti.rahmawati@student.uisi.ac.id';
const TEST_CREATED_REQUEST_IDS: string[] = [];
const TEST_CREATED_SERVICE_IDS: string[] = [];
const TEST_CREATED_CATEGORY_IDS: string[] = [];
const TEST_CREATED_UNIT_IDS: string[] = [];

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
      await fs
        .rm(path.join(getUploadsRoot(), 'results', reqId), {
          recursive: true,
          force: true,
        })
        .catch(() => {});
    }
    for (const srvId of TEST_CREATED_SERVICE_IDS) {
      await db.delete(services).where(eq(services.id, srvId));
    }
    for (const catId of TEST_CREATED_CATEGORY_IDS) {
      await db.delete(serviceCategories).where(eq(serviceCategories.id, catId));
    }
    for (const unitId of TEST_CREATED_UNIT_IDS) {
      await db.delete(targetUnits).where(eq(targetUnits.id, unitId));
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

describe('[QA-12] PB-07: Manajemen Katalog, Kategori, Persyaratan, dan Unit Tujuan oleh Superadmin', () => {
  let budiCookie: string | null = null;
  let adminCookie: string | null = null;
  let createdCatId = '';
  let createdUnitId = '';
  let createdServiceId = '';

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

  it('menolak Mahasiswa maupun pengguna anonim mengakses endpoint manajemen katalog Superadmin (401/403)', async () => {
    const anonRes = await apiRequest('/api/admin/services');
    assert.equal(anonRes.status, 401);

    const mhsRes = await apiRequest('/api/admin/services', {
      cookie: budiCookie,
    });
    assert.equal(mhsRes.status, 403);

    const mhsCreateRes = await apiRequest('/api/admin/categories', {
      method: 'POST',
      cookie: budiCookie,
      body: { nama: 'Kategori Ilegal' },
    });
    assert.equal(mhsCreateRes.status, 403);
  });

  it('mengizinkan Superadmin mengelola master kategori dan unit tujuan (tambah & ubah)', async () => {
    const catRes = await apiRequest<{ id: string; nama: string }>(
      '/api/admin/categories',
      {
        method: 'POST',
        cookie: adminCookie,
        body: { nama: 'Wisuda & Alumni Uji' },
      }
    );
    assert.equal(catRes.status, 201);
    createdCatId = catRes.json.data!.id;
    TEST_CREATED_CATEGORY_IDS.push(createdCatId);

    const catUpdate = await apiRequest<{ nama: string }>(
      `/api/admin/categories/${createdCatId}`,
      {
        method: 'PUT',
        cookie: adminCookie,
        body: { nama: 'Wisuda & Alumni UISI' },
      }
    );
    assert.equal(catUpdate.status, 200);
    assert.equal(catUpdate.json.data?.nama, 'Wisuda & Alumni UISI');

    const unitRes = await apiRequest<{ id: string; nama: string; kode: string }>(
      '/api/admin/units',
      {
        method: 'POST',
        cookie: adminCookie,
        body: { nama: 'Pusat Karir & Alumni', kode: 'PKA' },
      }
    );
    assert.equal(unitRes.status, 201);
    createdUnitId = unitRes.json.data!.id;
    TEST_CREATED_UNIT_IDS.push(createdUnitId);

    const unitUpdate = await apiRequest<{ kode: string }>(
      `/api/admin/units/${createdUnitId}`,
      {
        method: 'PUT',
        cookie: adminCookie,
        body: { nama: 'Pusat Karir & Alumni UISI', kode: 'PKA-UISI' },
      }
    );
    assert.equal(unitUpdate.status, 200);
    assert.equal(unitUpdate.json.data?.kode, 'PKA-UISI');
  });

  it('memvalidasi form layanan baru dan berhasil menambah serta mengubah layanan beserta persyaratannya', async () => {
    const invalidRes = await apiRequest('/api/admin/services', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        nama: 'ab',
        categoryId: '',
        targetUnitId: '',
        deskripsi: 'pendek',
        persyaratan: [],
      },
    });
    assert.equal(invalidRes.status, 400);
    assert.ok(invalidRes.json.fieldErrors?.nama);
    assert.ok(invalidRes.json.fieldErrors?.persyaratan);

    const createRes = await apiRequest<{
      id: string;
      nama: string;
      kategori: string;
      unitTujuan: string;
      persyaratan: string[];
    }>('/api/admin/services', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        nama: 'Surat Keterangan Lulus Uji',
        categoryId: createdCatId,
        targetUnitId: createdUnitId,
        deskripsi:
          'Penerbitan surat keterangan lulus sementara sebelum ijazah resmi diterbitkan.',
        persyaratan: ['Scan KTM terakhir', 'Bebas tanggungan perpustakaan'],
      },
    });
    assert.equal(createRes.status, 201);
    createdServiceId = createRes.json.data!.id;
    TEST_CREATED_SERVICE_IDS.push(createdServiceId);
    assert.equal(createRes.json.data?.kategori, 'Wisuda & Alumni UISI');
    assert.equal(createRes.json.data?.unitTujuan, 'Pusat Karir & Alumni UISI');
    assert.equal(createRes.json.data?.persyaratan.length, 2);

    // Mencegah hapus kategori yang masih dipakai oleh layanan (409)
    const delUsedCat = await apiRequest(
      `/api/admin/categories/${createdCatId}`,
      {
        method: 'DELETE',
        cookie: adminCookie,
      }
    );
    assert.equal(delUsedCat.status, 409);

    // Edit layanan & perbarui persyaratannya
    const updateRes = await apiRequest<{
      nama: string;
      persyaratan: string[];
    }>(`/api/admin/services/${createdServiceId}`, {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        nama: 'Surat Keterangan Lulus (SKL)',
        categoryId: createdCatId,
        targetUnitId: createdUnitId,
        deskripsi:
          'Penerbitan SKL resmi untuk keperluan melamar pekerjaan atau studi lanjut.',
        persyaratan: [
          'Scan KTM terakhir',
          'Bebas tanggungan perpustakaan',
          'Berita acara yudisium',
        ],
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.json.data?.nama, 'Surat Keterangan Lulus (SKL)');
    assert.equal(updateRes.json.data?.persyaratan.length, 3);
  });

  it('menghapus layanan permanen jika belum pernah diajukan dan mengarsipkan (soft delete) jika sudah ada permohonan', async () => {
    // 1. Layanan yang sudah punya transaksi permohonan diarsipkan (soft delete)
    const reqRes = await apiRequest<{ id: string }>('/api/requests', {
      method: 'POST',
      cookie: budiCookie,
      body: {
        serviceId: createdServiceId,
        keperluan: 'Melamar pekerjaan pasca yudisium semester ini',
        semester: 'Gasal 2026/2027',
        noHp: '081234567890',
      },
    });
    assert.equal(reqRes.status, 201);
    TEST_CREATED_REQUEST_IDS.push(reqRes.json.data!.id);

    const archiveRes = await apiRequest<{ mode: string }>(
      `/api/admin/services/${createdServiceId}`,
      {
        method: 'DELETE',
        cookie: adminCookie,
      }
    );
    assert.equal(archiveRes.status, 200);
    assert.equal(archiveRes.json.data?.mode, 'archived');

    // Layanan terarsip tidak tampil lagi di katalog mahasiswa
    const catalogDetailRes = await apiRequest(
      `/api/services/${createdServiceId}`,
      {
        cookie: budiCookie,
      }
    );
    assert.equal(catalogDetailRes.status, 404);

    // 2. Layanan baru tanpa transaksi dihapus permanen (hard delete)
    const freshSrvRes = await apiRequest<{ id: string }>('/api/admin/services', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        nama: 'Layanan Sementara Hapus',
        categoryId: createdCatId,
        targetUnitId: createdUnitId,
        deskripsi: 'Layanan sementara untuk menguji hard delete di PostgreSQL.',
        persyaratan: ['Scan KTM'],
      },
    });
    assert.equal(freshSrvRes.status, 201);

    const hardDelRes = await apiRequest<{ mode: string }>(
      `/api/admin/services/${freshSrvRes.json.data!.id}`,
      {
        method: 'DELETE',
        cookie: adminCookie,
      }
    );
    assert.equal(hardDelRes.status, 200);
    assert.equal(hardDelRes.json.data?.mode, 'deleted');
  });
});

describe('[QA-13][QA-14][QA-15] PB-08 & PB-09: Verifikasi Permohonan per Unit, Perubahan Status, dan Timeline Riwayat', () => {
  let budiCookie: string | null = null;
  let sitiCookie: string | null = null;
  let adminCookie: string | null = null;
  let reqBaaId = '';
  let reqBaaTicket = '';
  let reqProdiId = '';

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

    // Buat 2 permohonan pada unit tujuan berbeda
    const [baaRes, prodiRes] = await Promise.all([
      apiRequest<{ id: string; ticketNumber: string }>('/api/requests', {
        method: 'POST',
        cookie: budiCookie,
        body: {
          serviceId: 'surat-keterangan-aktif-kuliah', // unit-baa
          keperluan: 'Pengajuan surat aktif kuliah untuk beasiswa BAA',
          semester: 'Gasal 2026/2027',
          noHp: '081234567890',
        },
      }),
      apiRequest<{ id: string; ticketNumber: string }>('/api/requests', {
        method: 'POST',
        cookie: budiCookie,
        body: {
          serviceId: 'transkrip-nilai-sementara', // unit-fakultas-prodi
          keperluan: 'Pengajuan transkrip sementara untuk magang Prodi',
          semester: 'Gasal 2026/2027',
          noHp: '081234567890',
        },
      }),
    ]);

    assert.equal(baaRes.status, 201);
    assert.equal(prodiRes.status, 201);

    reqBaaId = baaRes.json.data!.id;
    reqBaaTicket = baaRes.json.data!.ticketNumber;
    reqProdiId = prodiRes.json.data!.id;
    TEST_CREATED_REQUEST_IDS.push(reqBaaId, reqProdiId);
  });

  it('menolak Mahasiswa mengakses daftar maupun pembaruan status permohonan admin (403)', async () => {
    const listRes = await apiRequest('/api/admin/requests', {
      cookie: budiCookie,
    });
    assert.equal(listRes.status, 403);

    const patchRes = await apiRequest(`/api/admin/requests/${reqBaaId}/status`, {
      method: 'PATCH',
      cookie: budiCookie,
      body: { status: 'approved' },
    });
    assert.equal(patchRes.status, 403);
  });

  it('mengizinkan Superadmin memfilter daftar permohonan berdasarkan unit tujuan dan nomor tiket', async () => {
    const baaFilter = await apiRequest<Array<{ id: string; unitTujuan: string }>>(
      `/api/admin/requests?unitTujuanId=unit-baa&search=${reqBaaTicket}`,
      {
        cookie: adminCookie,
      }
    );
    assert.equal(baaFilter.status, 200);
    assert.equal(baaFilter.json.data?.length, 1);
    assert.equal(baaFilter.json.data?.[0]?.id, reqBaaId);
    assert.equal(
      baaFilter.json.data?.[0]?.unitTujuan,
      'Direktorat Akademik (BAA)'
    );

    const prodiFilter = await apiRequest<Array<{ id: string }>>(
      `/api/admin/requests?unitTujuanId=unit-fakultas-prodi&search=${reqBaaTicket}`,
      {
        cookie: adminCookie,
      }
    );
    assert.equal(prodiFilter.status, 200);
    assert.equal(prodiFilter.json.data?.length, 0);
  });

  it('mewajibkan catatan alasan saat Superadmin meminta perbaikan dokumen atau menolak permohonan (400)', async () => {
    const res = await apiRequest(`/api/admin/requests/${reqBaaId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: { status: 'revision_needed', catatan: '' },
    });
    assert.equal(res.status, 400);
  });

  it('mencatat seluruh riwayat transisi status secara konsisten (submitted -> in_review -> revision_needed -> resubmit -> approved) dan terisolasi dari mahasiswa lain', async () => {
    // 1. Superadmin mulai meninjau
    const reviewRes = await apiRequest<{ status: string }>(
      `/api/admin/requests/${reqBaaId}/status`,
      {
        method: 'PATCH',
        cookie: adminCookie,
        body: { status: 'in_review' },
      }
    );
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.json.data?.status, 'in_review');

    // 2. Superadmin meminta perbaikan dokumen
    const revRes = await apiRequest<{ status: string }>(
      `/api/admin/requests/${reqBaaId}/status`,
      {
        method: 'PATCH',
        cookie: adminCookie,
        body: {
          status: 'revision_needed',
          catatan: 'Scan KTM kurang jelas, mohon unggah ulang resolusi lebih baik.',
        },
      }
    );
    assert.equal(revRes.status, 200);
    assert.equal(revRes.json.data?.status, 'revision_needed');

    // 3. Mahasiswa lain tidak boleh resubmit permohonan Budi (403)
    const sitiResubmit = await apiRequest(`/api/requests/${reqBaaId}/resubmit`, {
      method: 'POST',
      cookie: sitiCookie,
      body: { catatan: 'Coba resubmit ilegal' },
    });
    assert.equal(sitiResubmit.status, 403);

    // 4. Budi mengirim ulang setelah perbaikan
    const budiResubmit = await apiRequest<{ status: string }>(
      `/api/requests/${reqBaaId}/resubmit`,
      {
        method: 'POST',
        cookie: budiCookie,
        body: { catatan: 'Scan KTM sudah diperbarui dengan resolusi HD.' },
      }
    );
    assert.equal(budiResubmit.status, 200);
    assert.equal(budiResubmit.json.data?.status, 'submitted');

    // 5. Superadmin menyetujui permohonan
    const approveRes = await apiRequest<{
      status: string;
      statusLogs: Array<{ status: string; catatan: string }>;
    }>(`/api/admin/requests/${reqBaaId}/status`, {
      method: 'PATCH',
      cookie: adminCookie,
      body: {
        status: 'approved',
        catatan: 'Berkas lengkap, permohonan disetujui.',
      },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.json.data?.status, 'approved');

    // Verifikasi urutan lengkap riwayat status (5 log)
    const logStatuses = approveRes.json.data?.statusLogs.map((l) => l.status);
    assert.deepEqual(logStatuses, [
      'submitted',
      'in_review',
      'revision_needed',
      'submitted',
      'approved',
    ]);

    // Mahasiswa lain tetap dilarang melihat detail & riwayat status permohonan Budi (403)
    const sitiView = await apiRequest(`/api/requests/${reqBaaId}`, {
      cookie: sitiCookie,
    });
    assert.equal(sitiView.status, 403);
  });
});

describe('[QA-16] PB-10: Penerbitan, Upload, dan Unduh Aman Dokumen Hasil Layanan (FR-10, NFR-01)', () => {
  let budiCookie: string | null = null;
  let sitiCookie: string | null = null;
  let adminCookie: string | null = null;
  let approvedReqId = '';
  let submittedReqId = '';
  let resultDocId = '';

  const RESULT_PDF_BYTES = Buffer.from(
    '%PDF-1.4\n%Surat Keterangan Aktif Kuliah Final UISI\n%%EOF'
  );
  const FAKE_RESULT_BYTES = Buffer.from('NOT_A_VALID_PDF_FILE');

  async function uploadResultMultipart(
    reqId: string,
    fileBytes: Buffer,
    fileName: string,
    title: string,
    cookie?: string | null
  ) {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(fileBytes)], { type: 'application/pdf' }),
      fileName
    );
    form.append('title', title);

    const headers: Record<string, string> = {};
    if (cookie) {
      headers.Cookie = cookie;
    }

    const res = await fetch(
      `${baseUrl}/api/admin/requests/${reqId}/result-documents`,
      {
        method: 'POST',
        headers,
        body: form,
      }
    );

    const json = (await res.json()) as HttpTestResponse<{
      id: string;
      status: string;
      resultDocuments: Array<{ id: string; title: string }>;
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

    const [req1, req2] = await Promise.all([
      apiRequest<{ id: string }>('/api/requests', {
        method: 'POST',
        cookie: budiCookie,
        body: {
          serviceId: 'surat-keterangan-aktif-kuliah',
          keperluan: 'Pengajuan surat aktif untuk uji terbit dokumen hasil',
          semester: 'Gasal 2026/2027',
          noHp: '081234567890',
        },
      }),
      apiRequest<{ id: string }>('/api/requests', {
        method: 'POST',
        cookie: budiCookie,
        body: {
          serviceId: 'surat-rekomendasi-beasiswa',
          keperluan: 'Permohonan masih berstatus submitted untuk uji tolak upload hasil',
          semester: 'Gasal 2026/2027',
          noHp: '081234567890',
        },
      }),
    ]);

    approvedReqId = req1.json.data!.id;
    submittedReqId = req2.json.data!.id;
    TEST_CREATED_REQUEST_IDS.push(approvedReqId, submittedReqId);

    // Setujui req1 terlebih dahulu agar siap diterbitkan dokumen hasil
    const approveRes = await apiRequest(
      `/api/admin/requests/${approvedReqId}/status`,
      {
        method: 'PATCH',
        cookie: adminCookie,
        body: { status: 'approved', catatan: 'Disetujui untuk penerbitan.' },
      }
    );
    assert.equal(approveRes.status, 200);
  });

  it('menolak Mahasiswa mengunggah dokumen hasil (403) dan menolak unggahan ke permohonan yang belum disetujui (400)', async () => {
    const mhsUpload = await uploadResultMultipart(
      approvedReqId,
      RESULT_PDF_BYTES,
      'ilegal.pdf',
      'Hasil Ilegal',
      budiCookie
    );
    assert.equal(mhsUpload.status, 403);

    const notApprovedUpload = await uploadResultMultipart(
      submittedReqId,
      RESULT_PDF_BYTES,
      'belum-disetujui.pdf',
      'Belum Disetujui',
      adminCookie
    );
    assert.equal(notApprovedUpload.status, 400);

    const fakeBytesUpload = await uploadResultMultipart(
      approvedReqId,
      FAKE_RESULT_BYTES,
      'palsu.pdf',
      'File Palsu',
      adminCookie
    );
    assert.equal(fakeBytesUpload.status, 400);
  });

  it('mengizinkan Superadmin menerbitkan dokumen hasil layanan (201) dan otomatis menyelesaikan status permohonan', async () => {
    const res = await uploadResultMultipart(
      approvedReqId,
      RESULT_PDF_BYTES,
      'surat-aktif-budi.pdf',
      'Surat Keterangan Aktif Kuliah (Final)',
      adminCookie
    );

    assert.equal(res.status, 201);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data?.status, 'completed');
    assert.equal(res.json.data?.resultDocuments?.length, 1);
    resultDocId = res.json.data!.resultDocuments[0].id;
  });

  it('melindungi unduhan dokumen hasil dari pengguna anonim (401) dan mahasiswa lain (403), namun mengizinkan pemilik & Superadmin (200)', async () => {
    const downloadUrl = `${baseUrl}/api/requests/${approvedReqId}/result-documents/${resultDocId}/download`;

    const anonRes = await fetch(downloadUrl);
    assert.equal(anonRes.status, 401);

    const otherRes = await fetch(downloadUrl, {
      headers: { Cookie: sitiCookie! },
    });
    assert.equal(otherRes.status, 403);

    const ownerRes = await fetch(downloadUrl, {
      headers: { Cookie: budiCookie! },
    });
    assert.equal(ownerRes.status, 200);
    const ownerBytes = Buffer.from(await ownerRes.arrayBuffer());
    assert.deepEqual(ownerBytes, RESULT_PDF_BYTES);

    const adminRes = await fetch(downloadUrl, {
      headers: { Cookie: adminCookie! },
    });
    assert.equal(adminRes.status, 200);
  });
});
