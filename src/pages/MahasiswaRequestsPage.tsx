import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, Plus, Search, Ticket } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MahasiswaHeader } from '../components/mahasiswa/MahasiswaHeader';
import { RequestStatus, ServiceRequestDto } from '../types';

const STATUS_BADGE: Record<RequestStatus, { label: string; cls: string }> = {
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

export function MahasiswaRequestsPage() {
  const { getMyRequests } = useApp();
  const [requests, setRequests] = useState<ServiceRequestDto[]>([]);
  const [searchTicket, setSearchTicket] = useState('');
  const [loading, setLoading] = useState(true);

  const filteredRequests = useMemo(() => {
    const q = searchTicket.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (item) =>
        item.ticketNumber.toLowerCase().includes(q) ||
        item.serviceNama.toLowerCase().includes(q) ||
        item.keperluan.toLowerCase().includes(q)
    );
  }, [requests, searchTicket]);

  useEffect(() => {
    let cancelled = false;
    getMyRequests()
      .then((list) => {
        if (!cancelled) {
          setRequests(list);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [getMyRequests]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F9F8F7]">
      <MahasiswaHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500">
              Dashboard Mahasiswa / Permohonan Saya
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
              Daftar Permohonan Layanan Saya
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-stone-500">
              Riwayat permohonan layanan akademik yang telah Anda ajukan secara
              online beserta status terbarunya.
            </p>
          </div>

          <Link
            to="/mahasiswa/katalog"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Ajukan Layanan Baru
          </Link>
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
              <p className="text-sm font-medium text-stone-500">
                Memuat daftar permohonan Anda...
              </p>
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-stone-300" />
              <h2 className="mt-3 text-base font-semibold text-stone-900">
                Belum Ada Permohonan Layanan
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Anda belum mengajukan permohonan layanan akademik. Pilih layanan
                pada katalog untuk memulai pengajuan.
              </p>
              <Link
                to="/mahasiswa/katalog"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-uisi-900"
              >
                Buka Katalog Layanan
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={searchTicket}
                  onChange={(e) => setSearchTicket(e.target.value)}
                  placeholder="Cari nomor tiket (UISI-...) atau layanan..."
                  aria-label="Cari nomor tiket atau layanan"
                  className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
                />
              </div>

              {filteredRequests.map((item) => {
                const badge = STATUS_BADGE[item.status] ?? STATUS_BADGE.submitted;
                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 transition-colors hover:border-stone-300 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-stone-500">
                        <span className="inline-flex items-center gap-1 rounded-md bg-uisi-50 px-2 py-0.5 font-mono font-semibold text-uisi-800 tabular-nums">
                          <Ticket className="h-3 w-3" />
                          {item.ticketNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-stone-700">
                          {item.serviceKategori}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.unitTujuan}</span>
                      </div>

                      <h2 className="mt-1.5 text-base font-semibold text-stone-900">
                        {item.serviceNama}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-sm text-stone-600">
                        {item.keperluan}
                      </p>
                      <p className="mt-2 text-xs text-stone-400">
                        Semester: {item.semester} · Diajukan{' '}
                        {new Intl.DateTimeFormat('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(item.createdAt))}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end shrink-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.resultDocuments &&
                          item.resultDocuments.length > 0 && (
                            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                              Hasil Tersedia
                            </span>
                          )}
                        <span
                          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <Link
                        to={`/mahasiswa/permohonan/${item.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-uisi-800 underline-offset-4 hover:underline whitespace-nowrap"
                      >
                        Lihat Konfirmasi
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
