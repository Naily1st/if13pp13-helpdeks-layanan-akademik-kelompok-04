import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckSquare,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MahasiswaHeader } from '../components/mahasiswa/MahasiswaHeader';
import { validateClientDocumentFile } from '../components/mahasiswa/DocumentUploadSection';
import { CreateRequestFieldErrors, KatalogLayanan } from '../types';

const SEMESTER_OPTIONS = [
  'Gasal 2026/2027',
  'Genap 2026/2027',
  'Gasal 2025/2026',
  'Genap 2025/2026',
];

export function ServiceRequestFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    currentUser,
    getServiceById,
    fetchServiceById,
    createServiceRequest,
    uploadRequestDocument,
  } = useApp();

  const cachedService = id ? getServiceById(id) : undefined;
  const [service, setService] = useState<KatalogLayanan | undefined>(
    cachedService
  );
  const [loadingService, setLoadingService] = useState<boolean>(
    Boolean(id && !cachedService)
  );

  const [semester, setSemester] = useState('Gasal 2026/2027');
  const [noHp, setNoHp] = useState('');
  const [keperluan, setKeperluan] = useState('');
  const [catatanTambahan, setCatatanTambahan] = useState('');
  const [pendingFiles, setPendingFiles] = useState<
    Record<string, File | undefined>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<CreateRequestFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!id) {
      setService(undefined);
      setLoadingService(false);
      return;
    }

    const existing = getServiceById(id);
    if (existing) {
      setService(existing);
    } else {
      setLoadingService(true);
    }

    fetchServiceById(id)
      .then((fresh) => {
        if (!cancelled) {
          setService(fresh);
          setLoadingService(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadingService(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, fetchServiceById, getServiceById]);

  const clearFieldError = (field: keyof CreateRequestFieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSelectPendingFile = (
    requirementLabel: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateClientDocumentFile(file);
    if (validationError) {
      setFormError(`${requirementLabel}: ${validationError}`);
      return;
    }

    setFormError(null);
    setPendingFiles((prev) => ({ ...prev, [requirementLabel]: file }));
  };

  const handleRemovePendingFile = (requirementLabel: string) => {
    setPendingFiles((prev) => {
      const next = { ...prev };
      delete next[requirementLabel];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!service) return;

    setFormError(null);

    const nextErrors: CreateRequestFieldErrors = {};
    if (!semester.trim()) {
      nextErrors.semester = 'Semester berjalan wajib dipilih.';
    }
    if (!noHp.trim()) {
      nextErrors.noHp = 'Nomor WhatsApp / HP aktif wajib diisi.';
    }
    if (!keperluan.trim()) {
      nextErrors.keperluan = 'Keperluan pengajuan layanan wajib diisi.';
    } else if (keperluan.trim().length < 10) {
      nextErrors.keperluan =
        'Keperluan pengajuan minimal terdiri dari 10 karakter.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError('Mohon lengkapi seluruh kolom wajib pada formulir.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const result = await createServiceRequest({
        serviceId: service.id,
        semester,
        noHp,
        keperluan,
        catatanTambahan,
      });

      if (!result.success || !result.data) {
        setFieldErrors(result.fieldErrors ?? {});
        setFormError(
          result.error ?? 'Pengajuan permohonan gagal disimpan. Coba lagi.'
        );
        return;
      }

      const createdRequestId = result.data.id;
      const entries = Object.entries(pendingFiles).filter(
        (pair): pair is [string, File] => Boolean(pair[1])
      );

      for (const [label, file] of entries) {
        await uploadRequestDocument(createdRequestId, file, label);
      }

      navigate(`/mahasiswa/permohonan/${createdRequestId}`, {
        replace: true,
        state: { justSubmitted: true },
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = (hasError?: string) =>
    `mt-1.5 block w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
        : 'border-stone-300 focus:border-uisi-800 focus:ring-uisi-800/15'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F9F8F7]">
      <MahasiswaHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-8 lg:px-8">
        <div className="mb-6">
          <Link
            to={id ? `/mahasiswa/layanan/${id}` : '/mahasiswa/katalog'}
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 transition-colors hover:text-uisi-800 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Detail Layanan
          </Link>
        </div>

        {loadingService ? (
          <section className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
            <p className="text-sm font-medium text-stone-500">
              Memuat formulir pengajuan layanan...
            </p>
          </section>
        ) : !service ? (
          <section className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
            <h1 className="text-lg font-semibold text-stone-900">
              Layanan Tidak Ditemukan
            </h1>
            <p className="mt-2 text-sm text-stone-500">
              Layanan yang ingin Anda ajukan tidak tersedia pada katalog.
            </p>
            <Link
              to="/mahasiswa/katalog"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900"
            >
              Kembali ke Katalog Layanan
            </Link>
          </section>
        ) : (
          <div className="space-y-6">
            {/* Header Formulir */}
            <section className="rounded-xl border border-stone-200 bg-white px-6 py-6 sm:px-8">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-500">
                <span className="text-uisi-800">{service.kategori}</span>
                <span aria-hidden="true">·</span>
                <span>{service.unitTujuan}</span>
              </div>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-stone-900">
                Formulir Pengajuan: {service.nama}
              </h1>
              <p className="mt-1.5 text-sm text-stone-500">
                Lengkapi informasi permohonan di bawah ini untuk mengajukan
                layanan secara online.
              </p>

              {/* Ringkasan Identitas Pemohon */}
              <dl className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-stone-200 bg-[#F9F8F7] p-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-stone-500">
                    Nama Pemohon
                  </dt>
                  <dd className="mt-0.5 font-semibold text-stone-900">
                    {currentUser?.nama}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-stone-500">NIM</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium text-stone-900 tabular-nums">
                    {currentUser?.nim ?? '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-stone-500">
                    Program Studi
                  </dt>
                  <dd className="mt-0.5 font-medium text-stone-900">
                    {currentUser?.prodi ?? '-'}
                  </dd>
                </div>
              </dl>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Form Pengisian */}
              <section className="rounded-xl border border-stone-200 bg-white p-6 sm:p-8 lg:col-span-8">
                <h2 className="text-base font-semibold text-stone-900">
                  Data Permohonan Layanan
                </h2>

                {formError && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <span>{formError}</span>
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  className="mt-5 space-y-5"
                  noValidate
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="req-semester"
                        className="block text-sm font-medium text-stone-700"
                      >
                        Semester Berjalan <span className="text-uisi-800">*</span>
                      </label>
                      <select
                        id="req-semester"
                        value={semester}
                        onChange={(e) => {
                          setSemester(e.target.value);
                          clearFieldError('semester');
                        }}
                        aria-invalid={Boolean(fieldErrors.semester)}
                        className={inputClass(fieldErrors.semester)}
                      >
                        {SEMESTER_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.semester && (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {fieldErrors.semester}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="req-nohp"
                        className="block text-sm font-medium text-stone-700"
                      >
                        No. WhatsApp / HP Aktif{' '}
                        <span className="text-uisi-800">*</span>
                      </label>
                      <input
                        id="req-nohp"
                        type="tel"
                        required
                        aria-invalid={Boolean(fieldErrors.noHp)}
                        value={noHp}
                        onChange={(e) => {
                          setNoHp(e.target.value);
                          clearFieldError('noHp');
                        }}
                        placeholder="081234567890"
                        className={`${inputClass(fieldErrors.noHp)} font-mono tabular-nums placeholder:font-sans`}
                      />
                      {fieldErrors.noHp && (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          {fieldErrors.noHp}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="req-keperluan"
                      className="block text-sm font-medium text-stone-700"
                    >
                      Keperluan / Alasan Pengajuan{' '}
                      <span className="text-uisi-800">*</span>
                    </label>
                    <textarea
                      id="req-keperluan"
                      rows={4}
                      required
                      aria-invalid={Boolean(fieldErrors.keperluan)}
                      value={keperluan}
                      onChange={(e) => {
                        setKeperluan(e.target.value);
                        clearFieldError('keperluan');
                      }}
                      placeholder="Jelaskan keperluan Anda secara singkat dan jelas (minimal 10 karakter), misalnya: Persyaratan pendaftaran Beasiswa Unggulan Semester Gasal 2026/2027."
                      className={inputClass(fieldErrors.keperluan)}
                    />
                    {fieldErrors.keperluan && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.keperluan}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="req-catatan"
                      className="block text-sm font-medium text-stone-700"
                    >
                      Catatan Tambahan{' '}
                      <span className="text-xs font-normal text-stone-400">
                        (Opsional)
                      </span>
                    </label>
                    <textarea
                      id="req-catatan"
                      rows={2}
                      value={catatanTambahan}
                      onChange={(e) => setCatatanTambahan(e.target.value)}
                      placeholder="Keterangan tambahan untuk pengelola akademik jika diperlukan."
                      className={inputClass(fieldErrors.catatanTambahan)}
                    />
                  </div>

                  <div className="flex flex-col-reverse gap-3 border-t border-stone-100 pt-5 sm:flex-row sm:items-center sm:justify-end">
                    <Link
                      to={`/mahasiswa/layanan/${service.id}`}
                      className="inline-flex items-center justify-center rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
                    >
                      Batal
                    </Link>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-uisi-800 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-uisi-800"
                    >
                      <Send className="h-4 w-4" />
                      {submitting
                        ? 'Menyimpan Permohonan...'
                        : 'Kirim Pengajuan Layanan'}
                    </button>
                  </div>
                </form>
              </section>

              {/* Ringkasan & Unggah Persyaratan */}
              <aside className="rounded-xl border border-stone-200 bg-white p-6 lg:col-span-4 h-fit">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                  <CheckSquare className="h-4 w-4 text-uisi-800" />
                  <h2>Unggah Dokumen Persyaratan</h2>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                  Format: PDF, JPG, atau PNG (maks. 5 MB). Anda dapat melampirkan
                  sekarang atau melengkapinya setelah pengajuan dibuat.
                </p>

                <ul className="mt-4 space-y-3 text-xs text-stone-700">
                  {service.persyaratan.map((item, idx) => {
                    const selectedFile = pendingFiles[item];
                    return (
                      <li
                        key={idx}
                        className="rounded-lg border border-stone-200 bg-[#F9F8F7] p-3"
                      >
                        <div className="flex items-start gap-2">
                          <span className="font-mono font-semibold text-uisi-800 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span className="font-medium leading-relaxed text-stone-800">
                            {item}
                          </span>
                        </div>

                        {selectedFile ? (
                          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-emerald-900">
                            <span className="truncate font-medium">
                              {selectedFile.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemovePendingFile(item)}
                              aria-label={`Batalkan ${selectedFile.name}`}
                              className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <label className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-uisi-800/40 hover:text-uisi-800">
                            <Paperclip className="h-3.5 w-3.5" />
                            <span>Pilih Berkas</span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                              onChange={(e) => handleSelectPendingFile(item, e)}
                              className="sr-only"
                            />
                          </label>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
