import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { KatalogLayanan } from '../../types';

export function CatalogReadOnly() {
  const { services, queryServices } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedUnit, setSelectedUnit] = useState<string>('ALL');
  const [filteredServices, setFilteredServices] =
    useState<KatalogLayanan[]>(services);
  const [isFiltering, setIsFiltering] = useState(false);

  const isInitialMount = useRef(true);

  const categories = useMemo(
    () => Array.from(new Set(services.map((srv) => srv.kategori))),
    [services]
  );

  const units = useMemo(
    () => Array.from(new Set(services.map((srv) => srv.unitTujuan))),
    [services]
  );

  // Debounce input kata kunci pencarian agar request API efisien
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Sinkronisasi awal apabila daftar `services` di konteks baru selesai dimuat dan tidak ada filter aktif
  useEffect(() => {
    if (
      !debouncedSearch &&
      selectedCategory === 'ALL' &&
      selectedUnit === 'ALL'
    ) {
      setFilteredServices(services);
    }
  }, [services, debouncedSearch, selectedCategory, selectedUnit]);

  // Eksekusi query filter & pencarian langsung ke endpoint REST API (`GET /api/services`)
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      if (
        !debouncedSearch &&
        selectedCategory === 'ALL' &&
        selectedUnit === 'ALL'
      ) {
        return;
      }
    }

    let cancelled = false;
    setIsFiltering(true);

    queryServices({
      search: debouncedSearch || undefined,
      kategori: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      unitTujuan: selectedUnit !== 'ALL' ? selectedUnit : undefined,
    })
      .then((results) => {
        if (!cancelled) {
          setFilteredServices(results);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsFiltering(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, selectedCategory, selectedUnit, queryServices]);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || selectedCategory !== 'ALL' || selectedUnit !== 'ALL'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedCategory('ALL');
    setSelectedUnit('ALL');
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col gap-3 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-stone-500">
            Dashboard Mahasiswa / Katalog Layanan
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
            Katalog Layanan Akademik
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-stone-500">
            Daftar seluruh layanan administrasi akademik UISI beserta kategori,
            deskripsi, unit tujuan penyelenggara, dan ringkasan persyaratan.
          </p>
        </div>

        <p className="text-xs text-stone-500 tabular-nums whitespace-nowrap">
          {isFiltering ? (
            <span className="text-stone-400">Memuat hasil pencarian...</span>
          ) : (
            <>
              Menampilkan{' '}
              <span className="font-semibold text-stone-800">
                {filteredServices.length}
              </span>{' '}
              dari{' '}
              <span className="font-semibold text-stone-800">
                {services.length}
              </span>{' '}
              layanan
            </>
          )}
        </p>
      </div>

      {/* Bilah Pencarian & Filter */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama layanan, deskripsi, atau syarat..."
              aria-label="Cari nama layanan akademik"
              className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 transition-colors focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
            />
          </div>

          <select
            value={selectedUnit}
            onChange={(e) => setSelectedUnit(e.target.value)}
            aria-label="Filter berdasarkan unit tujuan"
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-700 transition-colors focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
          >
            <option value="ALL">Semua Unit Tujuan</option>
            {units.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-left text-xs font-semibold text-uisi-800 underline-offset-4 hover:underline whitespace-nowrap sm:px-2"
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* Filter Kategori */}
        <div
          role="group"
          aria-label="Filter kategori layanan"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('ALL')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'ALL'
                ? 'bg-uisi-800 text-white'
                : 'border border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
            }`}
          >
            Semua Kategori
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-uisi-800 text-white'
                  : 'border border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Kartu Layanan */}
      {filteredServices.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-stone-900">
            Layanan tidak ditemukan
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Tidak ada layanan yang cocok dengan kata kunci, kategori, atau unit
            tujuan yang dipilih.
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50"
            >
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {filteredServices.map((srv) => (
            <article
              key={srv.id}
              className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-6 transition-colors hover:border-stone-300"
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-500">
                  <span className="text-uisi-800">{srv.kategori}</span>
                  <span aria-hidden="true">·</span>
                  <span>{srv.unitTujuan}</span>
                </div>

                <h2 className="mt-2 text-lg font-semibold tracking-tight text-stone-900">
                  {srv.nama}
                </h2>

                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-stone-600">
                  {srv.deskripsi}
                </p>

                <div className="mt-5 border-t border-stone-100 pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-stone-800">
                      Ringkasan Persyaratan
                    </h3>
                    <span className="font-mono text-xs text-stone-500 tabular-nums">
                      {srv.persyaratan.length} berkas
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                    {srv.persyaratan.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-4 border-t border-stone-100 pt-4">
                <span className="truncate text-xs text-stone-500">
                  Unit Tujuan:{' '}
                  <span className="font-medium text-stone-700">
                    {srv.unitTujuan}
                  </span>
                </span>
                <Link
                  to={`/mahasiswa/layanan/${srv.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-uisi-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-uisi-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-uisi-800 whitespace-nowrap shrink-0"
                >
                  Lihat Detail
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
