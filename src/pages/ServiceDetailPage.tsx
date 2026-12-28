import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FileCheck2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MahasiswaHeader } from '../components/mahasiswa/MahasiswaHeader';
import { KatalogLayanan } from '../types';

export function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { getServiceById, fetchServiceById } = useApp();

  const cachedService = id ? getServiceById(id) : undefined;
  const [service, setService] = useState<KatalogLayanan | undefined>(
    cachedService
  );
  const [loading, setLoading] = useState<boolean>(Boolean(id && !cachedService));

  useEffect(() => {
    let cancelled = false;
    if (!id) {
      setService(undefined);
      setLoading(false);
      return;
    }

    const existing = getServiceById(id);
    if (existing) {
      setService(existing);
    } else {
      setLoading(true);
    }

    fetchServiceById(id)
      .then((fresh) => {
        if (!cancelled) {
          setService(fresh);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, fetchServiceById, getServiceById]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F9F8F7]">
      <MahasiswaHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-8 lg:px-8">
        {/* Tombol Kembali ke Katalog */}
        <div className="mb-6">
          <Link
            to="/mahasiswa/katalog"
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 transition-colors hover:text-uisi-800 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Katalog Layanan
          </Link>
        </div>

        {loading ? (
          <section className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
            <p className="text-sm font-medium text-stone-500">
              Memuat detail layanan akademik...
            </p>
          </section>
        ) : !service ? (
          <section className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
            <h1 className="text-lg font-semibold text-stone-900">
              Layanan Tidak Ditemukan
            </h1>
            <p className="mt-2 text-sm text-stone-500">
              Data layanan dengan ID tersebut tidak tersedia di dalam katalog
              layanan akademik UISI.
            </p>
            <Link
              to="/mahasiswa/katalog"
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900"
            >
              Kembali ke Katalog Layanan
            </Link>
          </section>
        ) : (
          <article className="rounded-xl border border-stone-200 bg-white">
            {/* Header Detail Layanan */}
            <div className="border-b border-stone-200 px-6 py-6 sm:px-8">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-500">
                <span className="text-uisi-800">{service.kategori}</span>
                <span aria-hidden="true">·</span>
                <span>{service.unitTujuan}</span>
              </div>

              <h1
                className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {service.nama}
              </h1>

              {/* Metadata Terstruktur */}
              <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-stone-100 pt-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-stone-500">
                    Kategori Layanan
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-stone-900">
                    {service.kategori}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-stone-500">
                    Unit Tujuan Penyelenggara
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-stone-900">
                    {service.unitTujuan}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Deskripsi Lengkap */}
            <div className="border-b border-stone-200 px-6 py-6 sm:px-8">
              <h2 className="text-sm font-semibold text-stone-900">
                Deskripsi Lengkap Layanan
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
                {service.deskripsi}
              </p>
            </div>

            {/* Daftar Lengkap Persyaratan */}
            <div className="border-b border-stone-200 px-6 py-6 sm:px-8">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-stone-900">
                  Daftar Lengkap Persyaratan
                </h2>
                <span className="font-mono text-xs text-stone-500 tabular-nums">
                  {service.persyaratan.length} persyaratan
                </span>
              </div>

              <ol className="mt-4 divide-y divide-stone-100">
                {service.persyaratan.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 py-3 first:pt-0 last:pb-0 text-sm text-stone-700"
                  >
                    <span className="w-6 shrink-0 font-mono text-xs font-medium text-uisi-800 tabular-nums leading-5">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Aksi Pengajuan Layanan [PB-04] */}
            <div className="flex flex-col gap-4 bg-[#F9F8F7] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div className="flex items-start gap-2.5 text-sm text-stone-600">
                <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-uisi-800" />
                <span>
                  Pastikan seluruh persyaratan dokumen di atas telah disiapkan
                  sebelum mengisi formulir pengajuan layanan secara online.
                </span>
              </div>

              <Link
                to={`/mahasiswa/layanan/${service.id}/ajukan`}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-uisi-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-uisi-800 whitespace-nowrap shrink-0"
              >
                Ajukan Layanan Ini
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
