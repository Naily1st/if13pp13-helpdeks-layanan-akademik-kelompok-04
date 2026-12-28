import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Search,
  Ticket,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import * as storage from '../../services/storage';
import { validateClientDocumentFile } from '../mahasiswa/DocumentUploadSection';
import {
  RequestStatus,
  ServiceRequestDto,
  TargetUnitDto,
} from '../../types';

const STATUS_META: Record<RequestStatus, { label: string; cls: string }> = {
  submitted: {
    label: 'Diajukan',
    cls: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  in_review: {
    label: 'Sedang Diverifikasi',
    cls: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  revision_needed: {
    label: 'Perlu Perbaikan',
    cls: 'border-orange-200 bg-orange-50 text-orange-800',
  },
  approved: {
    label: 'Disetujui',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  rejected: {
    label: 'Ditolak',
    cls: 'border-red-200 bg-red-50 text-red-800',
  },
  completed: {
    label: 'Selesai',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
};

const ALLOWED_ADMIN_ACTIONS: Record<
  RequestStatus,
  Array<{ status: RequestStatus; label: string; variant: string }>
> = {
  submitted: [
    {
      status: 'in_review',
      label: 'Mulai Verifikasi',
      variant: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
    },
    {
      status: 'revision_needed',
      label: 'Minta Perbaikan',
      variant:
        'border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100',
    },
    {
      status: 'approved',
      label: 'Setujui Permohonan',
      variant:
        'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700',
    },
    {
      status: 'rejected',
      label: 'Tolak Permohonan',
      variant: 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100',
    },
  ],
  in_review: [
    {
      status: 'revision_needed',
      label: 'Minta Perbaikan',
      variant:
        'border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100',
    },
    {
      status: 'approved',
      label: 'Setujui Permohonan',
      variant:
        'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700',
    },
    {
      status: 'rejected',
      label: 'Tolak Permohonan',
      variant: 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100',
    },
    {
      status: 'completed',
      label: 'Tandai Selesai',
      variant: 'border-uisi-800 bg-uisi-800 text-white hover:bg-uisi-900',
    },
  ],
  revision_needed: [
    {
      status: 'in_review',
      label: 'Tinjau Ulang',
      variant: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
    },
    {
      status: 'approved',
      label: 'Setujui Permohonan',
      variant:
        'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700',
    },
    {
      status: 'rejected',
      label: 'Tolak Permohonan',
      variant: 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100',
    },
  ],
  approved: [
    {
      status: 'completed',
      label: 'Tandai Selesai',
      variant: 'border-uisi-800 bg-uisi-800 text-white hover:bg-uisi-900',
    },
    {
      status: 'revision_needed',
      label: 'Minta Perbaikan',
      variant:
        'border-orange-300 bg-orange-50 text-orange-900 hover:bg-orange-100',
    },
  ],
  rejected: [],
  completed: [],
};

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function AdminRequestsManager() {
  const [requests, setRequests] = useState<ServiceRequestDto[]>([]);
  const [units, setUnits] = useState<TargetUnitDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedUnitId, setSelectedUnitId] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedRequest, setSelectedRequest] =
    useState<ServiceRequestDto | null>(null);
  const [catatan, setCatatan] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [resultTitle, setResultTitle] = useState('');
  const [uploadingResult, setUploadingResult] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const loadUnits = useCallback(async () => {
    const res = await storage.getAdminUnits();
    if (res.success && res.data) {
      setUnits(res.data);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await storage.getAdminRequests({
        unitTujuanId: selectedUnitId,
        status: selectedStatus,
        search: searchQuery.trim() || undefined,
      });
      if (res.success && res.data) {
        setRequests(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedUnitId, selectedStatus, searchQuery]);

  useEffect(() => {
    void loadUnits();
  }, [loadUnits]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRequests();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadRequests]);

  const openVerificationModal = async (item: ServiceRequestDto) => {
    setActionError(null);
    setActionSuccess(null);
    setCatatan('');
    setResultTitle(`${item.serviceNama} (Hasil Resmi)`);
    setSelectedRequest(item);
    const detail = await storage.getRequestById(item.id);
    if (detail.success && detail.data) {
      setSelectedRequest(detail.data);
    }
  };

  const handleUploadResult = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedRequest) return;

    setActionError(null);
    setActionSuccess(null);

    const validationErr = validateClientDocumentFile(file);
    if (validationErr) {
      setActionError(validationErr);
      return;
    }

    setUploadingResult(true);
    try {
      const res = await storage.uploadAdminResultDocument(
        selectedRequest.id,
        file,
        resultTitle.trim() || `${selectedRequest.serviceNama} (Hasil Resmi)`
      );
      if (!res.success || !res.data) {
        setActionError(res.error ?? 'Gagal mengunggah dokumen hasil.');
        return;
      }
      setSelectedRequest(res.data);
      setActionSuccess(
        `Dokumen hasil layanan untuk tiket ${res.data.ticketNumber} berhasil diterbitkan.`
      );
      await loadRequests();
    } finally {
      setUploadingResult(false);
    }
  };

  const handleDeleteResult = async (docId: string) => {
    if (!selectedRequest) return;
    setActionError(null);
    setActionSuccess(null);
    const res = await storage.deleteAdminResultDocument(
      selectedRequest.id,
      docId
    );
    if (!res.success || !res.data) {
      setActionError(res.error ?? 'Gagal menghapus dokumen hasil.');
      return;
    }
    setSelectedRequest(res.data);
    setActionSuccess('Dokumen hasil layanan berhasil dihapus.');
    await loadRequests();
  };

  const handleChangeStatus = async (nextStatus: RequestStatus) => {
    if (!selectedRequest) return;
    setActionError(null);
    setActionSuccess(null);
    setUpdatingStatus(true);

    try {
      const res = await storage.updateAdminRequestStatus(
        selectedRequest.id,
        nextStatus,
        catatan.trim() || undefined
      );

      if (!res.success || !res.data) {
        setActionError(res.error ?? 'Gagal memperbarui status permohonan.');
        return;
      }

      setSelectedRequest(res.data);
      setCatatan('');
      setActionSuccess(
        `Status tiket ${res.data.ticketNumber} diperbarui menjadi "${STATUS_META[res.data.status].label}".`
      );
      await loadRequests();
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Pengelolaan &amp; Verifikasi Permohonan
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Tinjau permohonan masuk berdasarkan unit tujuan, periksa dokumen
          persyaratan, dan perbarui status verifikasi.
        </p>
      </div>

      {/* Bilah Filter Unit Tujuan, Status, & Pencarian ([IMP-22]) */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nomor tiket, nama, NIM, atau layanan..."
            className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={selectedUnitId}
            onChange={(e) => setSelectedUnitId(e.target.value)}
            aria-label="Filter unit tujuan"
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-700"
          >
            <option value="ALL">Semua Unit Tujuan</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nama}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            aria-label="Filter status permohonan"
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-700"
          >
            <option value="ALL">Semua Status</option>
            {Object.entries(STATUS_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Daftar Antrean Permohonan ([UI-16]) */}
      {loading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          Memuat daftar permohonan dari PostgreSQL...
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-stone-800">
            Tidak ada permohonan yang cocok dengan filter
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Coba ubah unit tujuan, status, atau kata kunci pencarian.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((item) => {
            const meta = STATUS_META[item.status] ?? STATUS_META.submitted;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-stone-500">
                    <span className="inline-flex items-center gap-1 rounded-md bg-uisi-50 px-2 py-0.5 font-mono font-semibold text-uisi-800 tabular-nums">
                      <Ticket className="h-3 w-3" />
                      {item.ticketNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.unitTujuan}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.documents?.length ?? 0} dokumen</span>
                  </div>

                  <h2 className="mt-1.5 text-base font-semibold text-stone-900">
                    {item.serviceNama}
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-600">
                    Pemohon: <strong>{item.pemohon.nama}</strong>{' '}
                    {item.pemohon.nim ? (
                      <span className="font-mono text-stone-500">
                        ({item.pemohon.nim})
                      </span>
                    ) : null}{' '}
                    · {item.semester} · {formatDateTime(item.createdAt)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end shrink-0">
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${meta.cls}`}
                  >
                    {meta.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => openVerificationModal(item)}
                    className="rounded-lg bg-uisi-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-uisi-900 whitespace-nowrap"
                  >
                    Periksa &amp; Verifikasi
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Detail Verifikasi Permohonan ([UI-17]) */}
      {selectedRequest && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4"
        >
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-uisi-50 px-2.5 py-1 font-mono text-xs font-bold text-uisi-800">
                    {selectedRequest.ticketNumber}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      STATUS_META[selectedRequest.status].cls
                    }`}
                  >
                    {STATUS_META[selectedRequest.status].label}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-stone-900">
                  {selectedRequest.serviceNama}
                </h2>
                <p className="text-xs text-stone-500">
                  {selectedRequest.serviceKategori} ·{' '}
                  {selectedRequest.unitTujuan}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {actionSuccess && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {actionError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-stone-200 bg-[#F9F8F7] p-4 text-xs sm:grid-cols-2">
              <div>
                <p className="font-semibold text-stone-700">Pemohon</p>
                <p className="mt-1 text-stone-900">
                  {selectedRequest.pemohon.nama} (
                  {selectedRequest.pemohon.nim ?? '-'})
                </p>
                <p className="text-stone-500">
                  {selectedRequest.pemohon.prodi ?? '-'} ·{' '}
                  {selectedRequest.noHp}
                </p>
              </div>
              <div>
                <p className="font-semibold text-stone-700">
                  Keperluan ({selectedRequest.semester})
                </p>
                <p className="mt-1 text-stone-800">
                  {selectedRequest.keperluan}
                </p>
                {selectedRequest.catatanTambahan && (
                  <p className="mt-1 text-stone-500">
                    Catatan: {selectedRequest.catatanTambahan}
                  </p>
                )}
              </div>
            </div>

            {/* Daftar Dokumen Persyaratan ([IMP-20]) */}
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-stone-900">
                Dokumen Persyaratan Mahasiswa (
                {selectedRequest.documents?.length ?? 0})
              </h3>
              {!selectedRequest.documents ||
              selectedRequest.documents.length === 0 ? (
                <p className="mt-2 rounded-lg border border-dashed border-stone-200 px-4 py-4 text-center text-xs text-stone-500">
                  Mahasiswa belum mengunggah dokumen persyaratan.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-stone-100 rounded-lg border border-stone-200">
                  {selectedRequest.documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 shrink-0 text-uisi-800" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-stone-900">
                            {doc.originalName}
                          </p>
                          <p className="text-stone-500">
                            {doc.requirementLabel}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={storage.getDocumentDownloadUrl(
                            selectedRequest.id,
                            doc.id,
                            false
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-50 px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Lihat
                        </a>
                        <a
                          href={storage.getDocumentDownloadUrl(
                            selectedRequest.id,
                            doc.id,
                            true
                          )}
                          className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-50 px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100"
                        >
                          <Download className="h-3 w-3" />
                          Unduh
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Panel Keputusan Verifikasi ([IMP-21]) */}
            {ALLOWED_ADMIN_ACTIONS[selectedRequest.status].length > 0 && (
              <div className="mt-5 rounded-xl border border-stone-200 bg-[#F9F8F7] p-4">
                <h3 className="text-sm font-semibold text-stone-900">
                  Keputusan Verifikasi Superadmin
                </h3>
                <textarea
                  rows={2}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Catatan verifikasi (wajib diisi min. 5 karakter jika menolak atau meminta perbaikan dokumen)..."
                  className="mt-2 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {ALLOWED_ADMIN_ACTIONS[selectedRequest.status].map((act) => (
                    <button
                      key={act.status}
                      type="button"
                      disabled={updatingStatus}
                      onClick={() => handleChangeStatus(act.status)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${act.variant}`}
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Penerbitan Dokumen Hasil Layanan ([PB-10] / [UI-20]) */}
            {(selectedRequest.status === 'approved' ||
              selectedRequest.status === 'completed') && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-emerald-950">
                    Penerbitan Dokumen Hasil Layanan
                  </h3>
                  <span className="font-mono text-xs text-emerald-800">
                    {selectedRequest.resultDocuments?.length ?? 0} terbit
                  </span>
                </div>
                <p className="mt-1 text-xs text-emerald-900">
                  Unggah surat/dokumen hasil layanan (PDF, JPG, atau PNG maks. 5
                  MB). Status permohonan otomatis berubah menjadi Selesai.
                </p>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={resultTitle}
                    onChange={(e) => setResultTitle(e.target.value)}
                    placeholder="Judul dokumen hasil layanan..."
                    className="flex-1 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
                  />
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {uploadingResult
                        ? 'Mengunggah...'
                        : 'Unggah Dokumen Hasil'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      disabled={uploadingResult}
                      onChange={handleUploadResult}
                      className="sr-only"
                    />
                  </label>
                </div>

                {selectedRequest.resultDocuments &&
                  selectedRequest.resultDocuments.length > 0 && (
                    <ul className="mt-3 divide-y divide-emerald-100 rounded-lg border border-emerald-200 bg-white">
                      {selectedRequest.resultDocuments.map((resDoc) => (
                        <li
                          key={resDoc.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-stone-900">
                              {resDoc.title}
                            </p>
                            <p className="truncate text-stone-500">
                              {resDoc.originalName}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <a
                              href={storage.getResultDocumentDownloadUrl(
                                selectedRequest.id,
                                resDoc.id,
                                false
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-50 px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Lihat
                            </a>
                            <a
                              href={storage.getResultDocumentDownloadUrl(
                                selectedRequest.id,
                                resDoc.id,
                                true
                              )}
                              className="inline-flex items-center gap-1 rounded border border-stone-200 bg-stone-50 px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100"
                            >
                              <Download className="h-3 w-3" />
                              Unduh
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteResult(resDoc.id)}
                              aria-label={`Hapus ${resDoc.title}`}
                              className="inline-flex items-center rounded border border-red-200 bg-red-50 p-1 text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            )}

            {/* Riwayat Status */}
            {selectedRequest.statusLogs &&
              selectedRequest.statusLogs.length > 0 && (
                <div className="mt-5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
                    <Clock className="h-3.5 w-3.5 text-uisi-800" />
                    <span>Riwayat Perubahan Status</span>
                  </div>
                  <ol className="mt-2 space-y-2 border-l-2 border-stone-200 pl-4 text-xs">
                    {selectedRequest.statusLogs.map((log) => (
                      <li key={log.id} className="relative">
                        <span className="font-semibold text-stone-900">
                          {STATUS_META[log.status]?.label ?? log.status}
                        </span>{' '}
                        <span className="text-stone-400">
                          · {log.changedByNama} · {formatDateTime(log.createdAt)}
                        </span>
                        {log.catatan && (
                          <p className="mt-0.5 text-stone-600">{log.catatan}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
