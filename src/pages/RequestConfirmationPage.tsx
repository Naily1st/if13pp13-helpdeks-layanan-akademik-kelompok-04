import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Ticket,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MahasiswaHeader } from '../components/mahasiswa/MahasiswaHeader';
import { DocumentUploadSection } from '../components/mahasiswa/DocumentUploadSection';
import { RequestStatus, ServiceRequestDto } from '../types';

const STATUS_META: Record<
  RequestStatus,
  { label: string; className: string }
> = {
  submitted: {
    label: 'Diajukan',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  in_review: {
    label: 'Sedang Diverifikasi',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  revision_needed: {
    label: 'Perlu Perbaikan',
    className: 'border-orange-200 bg-orange-50 text-orange-800',
  },
  approved: {
    label: 'Disetujui',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  rejected: {
    label: 'Ditolak',
    className: 'border-red-200 bg-red-50 text-red-800',
  },
  completed: {
    label: 'Selesai',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
};

interface ConfirmationLocationState {
  justSubmitted?: boolean;
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function RequestConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navState =
    (location.state as ConfirmationLocationState | null) ?? null;
  const { getRequestById } = useApp();

  const [requestData, setRequestData] = useState<ServiceRequestDto | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedTicket, setCopiedTicket] = useState(false);

  const handleCopyTicket = async (ticketNumber: string) => {
    try {
      await navigator.clipboard.writeText(ticketNumber);
      setCopiedTicket(true);
      window.setTimeout(() => setCopiedTicket(false), 2000);
    } catch {
      // Abaikan jika akses clipboard dibatasi browser
    }
  };

  const loadRequestDetail = useCallback(async () => {
    if (!id) {
      setError('ID permohonan tidak valid.');
      setLoading(false);
      return;
    }

    const res = await getRequestById(id);
    if (!res.success || !res.data) {
      setError(res.error ?? 'Data permohonan tidak ditemukan.');
      setRequestData(null);
    } else {
      setError(null);
      setRequestData(res.data);
    }
  }, [id, getRequestById]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    loadRequestDetail().finally(() => {
      if (!cancelled) {
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadRequestDetail]);

  const statusMeta = requestData
    ? STATUS_META[requestData.status]
    : STATUS_META.submitted;

  return (
    <div className="flex min-h-screen flex-col bg-[#F9F8F7]">
      <MahasiswaHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-8 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/mahasiswa/permohonan"
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 transition-colors hover:text-uisi-800 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Daftar Permohonan Saya
          </Link>

          <Link
            to="/mahasiswa/katalog"
            className="text-sm font-semibold text-uisi-800 underline-offset-4 hover:underline"
          >
            Jelajahi Katalog Layanan
          </Link>
        </div>

        {loading ? (
          <section className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
            <p className="text-sm font-medium text-stone-500">
              Memuat konfirmasi dan rincian permohonan...
            </p>
          </section>
        ) : error || !requestData ? (
          <section className="rounded-xl border border-red-200 bg-white px-6 py-12 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
            <h1 className="mt-3 text-lg font-semibold text-stone-900">
              Tidak Dapat Membuka Permohonan
            </h1>
            <p className="mt-1.5 text-sm text-stone-600">
              {error ?? 'Data permohonan tidak tersedia.'}
            </p>
            <Link
              to="/mahasiswa/permohonan"
              className="mt-6 inline-flex items-center rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-uisi-900"
            >
              Kembali ke Daftar Permohonan
            </Link>
          </section>
        ) : (
          <div className="space-y-6">
            {navState?.justSubmitted && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">
                    Pengajuan Layanan Berhasil Dikirim
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    Sistem telah menerbitkan nomor tiket unik{' '}
                    <span className="font-mono font-bold">
                      {requestData.ticketNumber}
                    </span>{' '}
                    untuk permohonan Anda. Simpan nomor tiket ini untuk memantau
                    perkembangan layanan.
                  </p>
                </div>
              </div>
            )}

            {/* Kartu Informasi Nomor Tiket Permohonan [PB-06 / UI-11] */}
            <section
              aria-label="Informasi nomor tiket permohonan"
              className="flex flex-col justify-between gap-4 rounded-xl border border-uisi-800/20 bg-white px-6 py-5 sm:flex-row sm:items-center sm:px-8"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-uisi-50 text-uisi-800">
                  <Ticket className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-stone-500">
                    Nomor Tiket Permohonan
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-uisi-800 tabular-nums">
                    {requestData.ticketNumber}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Gunakan nomor tiket ini sebagai referensi resmi saat
                    berkomunikasi dengan unit penyelenggara.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCopyTicket(requestData.ticketNumber)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition-colors hover:border-uisi-800/40 hover:bg-uisi-50 hover:text-uisi-800 whitespace-nowrap shrink-0"
              >
                {copiedTicket ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Salin Nomor Tiket
                  </>
                )}
              </button>
            </section>

            {/* Kartu Konfirmasi Permohonan */}
            <article className="rounded-xl border border-stone-200 bg-white">
              <div className="border-b border-stone-200 px-6 py-6 sm:px-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-500">
                      <span className="text-uisi-800">
                        {requestData.serviceKategori}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{requestData.unitTujuan}</span>
                    </div>
                    <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-stone-900">
                      {requestData.serviceNama}
                    </h1>
                    <p className="mt-1 font-mono text-xs text-stone-500">
                      ID Permohonan: {requestData.id}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.className}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 border-b border-stone-200 px-6 py-6 sm:grid-cols-2 sm:px-8">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Data Pemohon
                  </h2>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-stone-500">Nama</dt>
                      <dd className="font-medium text-stone-900 text-right">
                        {requestData.pemohon.nama}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-stone-500">NIM</dt>
                      <dd className="font-mono text-stone-900 tabular-nums">
                        {requestData.pemohon.nim ?? '-'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-stone-500">Program Studi</dt>
                      <dd className="text-stone-900 text-right">
                        {requestData.pemohon.prodi ?? '-'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-stone-500">No. WhatsApp / HP</dt>
                      <dd className="font-mono text-stone-900 tabular-nums">
                        {requestData.noHp}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Detail Pengajuan
                  </h2>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-stone-500">Semester</dt>
                      <dd className="font-medium text-stone-900 text-right">
                        {requestData.semester}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-stone-500">Diajukan Pada</dt>
                      <dd className="text-stone-900 text-right">
                        {formatDateTime(requestData.createdAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4">
                    <p className="text-xs font-medium text-stone-500">
                      Keperluan Pengajuan
                    </p>
                    <p className="mt-1 rounded-lg border border-stone-100 bg-[#F9F8F7] p-3 text-sm leading-relaxed text-stone-700">
                      {requestData.keperluan}
                    </p>
                  </div>

                  {requestData.catatanTambahan && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-stone-500">
                        Catatan Tambahan
                      </p>
                      <p className="mt-1 text-sm text-stone-600">
                        {requestData.catatanTambahan}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Dokumen Persyaratan [PB-05] */}
              <DocumentUploadSection
                requestId={requestData.id}
                requirements={requestData.servicePersyaratan ?? []}
                documents={requestData.documents ?? []}
                canEdit={
                  requestData.status === 'submitted' ||
                  requestData.status === 'revision_needed'
                }
                onChanged={loadRequestDetail}
              />

              {/* Riwayat Status */}
              {requestData.statusLogs && requestData.statusLogs.length > 0 && (
                <div className="border-t border-stone-200 px-6 py-6 sm:px-8">
                  <div className="flex items-center gap-2 text-sm font-semibold text-stone-900">
                    <Clock className="h-4 w-4 text-uisi-800" />
                    <h2>Riwayat Status Permohonan</h2>
                  </div>

                  <ol className="mt-4 space-y-3">
                    {requestData.statusLogs.map((log) => (
                      <li
                        key={log.id}
                        className="flex items-start justify-between gap-4 rounded-lg border border-stone-100 bg-[#F9F8F7] px-4 py-3 text-sm"
                      >
                        <div className="flex items-start gap-2.5">
                          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-uisi-800" />
                          <div>
                            <p className="font-semibold text-stone-900">
                              {STATUS_META[log.status]?.label ?? log.status}
                            </p>
                            {log.catatan && (
                              <p className="mt-0.5 text-xs text-stone-600">
                                {log.catatan}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 text-xs text-stone-500">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </article>
          </div>
        )}
      </main>
    </div>
  );
}
