import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import * as storage from '../../services/storage';
import {
  KatalogLayanan,
  ServiceCategoryDto,
  ServiceFieldErrors,
  TargetUnitDto,
} from '../../types';

type CatalogTab = 'layanan' | 'kategori' | 'unit';

interface AdminCatalogManagerProps {
  onCatalogUpdated?: () => void;
}

export function AdminCatalogManager({
  onCatalogUpdated,
}: AdminCatalogManagerProps) {
  const { refreshServices } = useApp();

  const [activeTab, setActiveTab] = useState<CatalogTab>('layanan');
  const [loading, setLoading] = useState(true);
  const [services, setServices] = useState<KatalogLayanan[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryDto[]>([]);
  const [units, setUnits] = useState<TargetUnitDto[]>([]);

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Modal Form Layanan ([UI-15])
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<KatalogLayanan | null>(
    null
  );
  const [srvNama, setSrvNama] = useState('');
  const [srvCategoryId, setSrvCategoryId] = useState('');
  const [srvUnitId, setSrvUnitId] = useState('');
  const [srvDeskripsi, setSrvDeskripsi] = useState('');
  const [srvReqs, setSrvReqs] = useState<string[]>(['']);
  const [srvFieldErrors, setSrvFieldErrors] = useState<ServiceFieldErrors>({});
  const [srvSubmitting, setSrvSubmitting] = useState(false);

  // Form Kategori
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  // Form Unit Tujuan
  const [newUnitName, setNewUnitName] = useState('');
  const [newUnitCode, setNewUnitCode] = useState('');
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editingUnitName, setEditingUnitName] = useState('');
  const [editingUnitCode, setEditingUnitCode] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [srvRes, catRes, unitRes] = await Promise.all([
        storage.getAdminServices(),
        storage.getAdminCategories(),
        storage.getAdminUnits(),
      ]);
      if (srvRes.success && srvRes.data) setServices(srvRes.data);
      if (catRes.success && catRes.data) setCategories(catRes.data);
      if (unitRes.success && unitRes.data) setUnits(unitRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const notifySync = async (message: string) => {
    setBannerError(null);
    setBannerSuccess(message);
    await Promise.all([loadAll(), refreshServices()]);
    onCatalogUpdated?.();
  };

  /* -------------------- HANDLER LAYANAN ([UI-15] / [IMP-17]) -------------------- */

  const openCreateService = () => {
    setEditingService(null);
    setSrvNama('');
    setSrvCategoryId(categories[0]?.id ?? '');
    setSrvUnitId(units[0]?.id ?? '');
    setSrvDeskripsi('');
    setSrvReqs(['']);
    setSrvFieldErrors({});
    setModalOpen(true);
  };

  const openEditService = (srv: KatalogLayanan) => {
    setEditingService(srv);
    setSrvNama(srv.nama);
    setSrvCategoryId(srv.categoryId ?? categories[0]?.id ?? '');
    setSrvUnitId(srv.targetUnitId ?? units[0]?.id ?? '');
    setSrvDeskripsi(srv.deskripsi);
    setSrvReqs(srv.persyaratan.length > 0 ? [...srv.persyaratan] : ['']);
    setSrvFieldErrors({});
    setModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSrvFieldErrors({});
    setBannerError(null);
    setSrvSubmitting(true);

    try {
      const payload = {
        nama: srvNama,
        categoryId: srvCategoryId,
        targetUnitId: srvUnitId,
        deskripsi: srvDeskripsi,
        persyaratan: srvReqs.map((r) => r.trim()).filter(Boolean),
      };

      const res = editingService
        ? await storage.updateAdminService(editingService.id, payload)
        : await storage.createAdminService(payload);

      if (!res.success) {
        setSrvFieldErrors(res.fieldErrors ?? {});
        if (!res.fieldErrors || Object.keys(res.fieldErrors).length === 0) {
          setBannerError(res.error ?? 'Gagal menyimpan data layanan.');
        }
        return;
      }

      setModalOpen(false);
      await notifySync(
        editingService
          ? `Layanan "${res.data?.nama}" berhasil diperbarui.`
          : `Layanan baru "${res.data?.nama}" berhasil ditambahkan ke katalog.`
      );
    } finally {
      setSrvSubmitting(false);
    }
  };

  const handleDeleteService = async (srv: KatalogLayanan) => {
    setBannerError(null);
    setBannerSuccess(null);
    const res = await storage.deleteAdminService(srv.id);
    if (!res.success) {
      setBannerError(res.error ?? 'Gagal menghapus layanan.');
      return;
    }
    const modeMsg =
      res.data?.mode === 'archived'
        ? `Layanan "${srv.nama}" diarsipkan (tetap tersimpan untuk histori permohonan mahasiswa).`
        : `Layanan "${srv.nama}" berhasil dihapus dari katalog.`;
    await notifySync(modeMsg);
  };

  /* -------------------- HANDLER KATEGORI ([IMP-18]) -------------------- */

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    const res = await storage.createAdminCategory(newCategoryName);
    if (!res.success) {
      setBannerError(res.error ?? 'Gagal menambah kategori.');
      return;
    }
    setNewCategoryName('');
    await notifySync(`Kategori "${res.data?.nama}" berhasil ditambahkan.`);
  };

  const handleUpdateCategory = async (id: string) => {
    setBannerError(null);
    const res = await storage.updateAdminCategory(id, editingCatName);
    if (!res.success) {
      setBannerError(res.error ?? 'Gagal mengubah kategori.');
      return;
    }
    setEditingCatId(null);
    await notifySync(`Kategori berhasil diperbarui menjadi "${res.data?.nama}".`);
  };

  const handleDeleteCategory = async (cat: ServiceCategoryDto) => {
    setBannerError(null);
    const res = await storage.deleteAdminCategory(cat.id);
    if (!res.success) {
      setBannerError(res.error ?? 'Gagal menghapus kategori.');
      return;
    }
    await notifySync(`Kategori "${cat.nama}" berhasil dihapus.`);
  };

  /* -------------------- HANDLER UNIT TUJUAN ([IMP-18]) -------------------- */

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    const res = await storage.createAdminUnit(newUnitName, newUnitCode);
    if (!res.success) {
      setBannerError(res.error ?? 'Gagal menambah unit tujuan.');
      return;
    }
    setNewUnitName('');
    setNewUnitCode('');
    await notifySync(`Unit tujuan "${res.data?.nama}" berhasil ditambahkan.`);
  };

  const handleUpdateUnit = async (id: string) => {
    setBannerError(null);
    const res = await storage.updateAdminUnit(
      id,
      editingUnitName,
      editingUnitCode
    );
    if (!res.success) {
      setBannerError(res.error ?? 'Gagal mengubah unit tujuan.');
      return;
    }
    setEditingUnitId(null);
    await notifySync(`Unit tujuan "${res.data?.nama}" berhasil diperbarui.`);
  };

  const handleDeleteUnit = async (unit: TargetUnitDto) => {
    setBannerError(null);
    const res = await storage.deleteAdminUnit(unit.id);
    if (!res.success) {
      setBannerError(res.error ?? 'Gagal menghapus unit tujuan.');
      return;
    }
    await notifySync(`Unit tujuan "${unit.nama}" berhasil dihapus.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Manajemen Katalog Layanan
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Kelola daftar layanan akademik, kategori layanan, unit tujuan
            penyelenggara, dan persyaratan dokumen.
          </p>
        </div>

        {activeTab === 'layanan' && (
          <button
            type="button"
            onClick={openCreateService}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-uisi-900 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Tambah Layanan
          </button>
        )}
      </div>

      {bannerSuccess && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{bannerSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerSuccess(null)}
            className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{bannerError}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="rounded p-0.5 text-red-600 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tab Navigasi Sub-Modul */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        {(
          [
            { key: 'layanan', label: `Daftar Layanan (${services.length})` },
            { key: 'kategori', label: `Kategori (${categories.length})` },
            { key: 'unit', label: `Unit Tujuan (${units.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? 'bg-uisi-800 text-white'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          Memuat data katalog dari PostgreSQL...
        </div>
      ) : activeTab === 'layanan' ? (
        <div className="space-y-4">
          {services.map((srv) => (
            <article
              key={srv.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-start"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-stone-500">
                  <span className="text-uisi-800">{srv.kategori}</span>
                  <span aria-hidden="true">·</span>
                  <span>{srv.unitTujuan}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-stone-400">
                    {srv.persyaratan.length} syarat
                  </span>
                </div>
                <h2 className="mt-1 text-base font-semibold text-stone-900">
                  {srv.nama}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-stone-600">
                  {srv.deskripsi}
                </p>
                <p className="mt-2 text-xs text-stone-500">
                  <strong>Persyaratan:</strong> {srv.persyaratan.join(' · ')}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditService(srv)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteService(srv)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : activeTab === 'kategori' ? (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateCategory}
            className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row"
          >
            <input
              type="text"
              required
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Nama kategori layanan baru (misal: Wisuda & Alumni)"
              className="flex-1 rounded-lg border border-stone-300 px-3.5 py-2 text-sm text-stone-900 focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-uisi-800 px-4 py-2 text-xs font-semibold text-white hover:bg-uisi-900 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Kategori
            </button>
          </form>

          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
            {categories.map((cat) => (
              <li
                key={cat.id}
                className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                {editingCatId === cat.id ? (
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={editingCatName}
                      onChange={(e) => setEditingCatName(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateCategory(cat.id)}
                      className="rounded-lg bg-uisi-800 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-600"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-sm font-semibold text-stone-900">
                        {cat.nama}
                      </p>
                      <p className="font-mono text-xs text-stone-400">
                        {cat.id}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditingCatName(cat.nama);
                        }}
                        className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateUnit}
            className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row"
          >
            <input
              type="text"
              required
              value={newUnitName}
              onChange={(e) => setNewUnitName(e.target.value)}
              placeholder="Nama unit penyelenggara (misal: Perpustakaan UISI)"
              className="flex-1 rounded-lg border border-stone-300 px-3.5 py-2 text-sm text-stone-900 focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
            />
            <input
              type="text"
              required
              value={newUnitCode}
              onChange={(e) => setNewUnitCode(e.target.value)}
              placeholder="Kode (misal: PERPUS)"
              className="sm:w-40 rounded-lg border border-stone-300 px-3.5 py-2 font-mono text-sm uppercase text-stone-900 focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-uisi-800 px-4 py-2 text-xs font-semibold text-white hover:bg-uisi-900 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah Unit
            </button>
          </form>

          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
            {units.map((unit) => (
              <li
                key={unit.id}
                className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                {editingUnitId === unit.id ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editingUnitName}
                      onChange={(e) => setEditingUnitName(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      value={editingUnitCode}
                      onChange={(e) => setEditingUnitCode(e.target.value)}
                      className="w-32 rounded-lg border border-stone-300 px-3 py-1.5 font-mono text-sm uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateUnit(unit.id)}
                      className="rounded-lg bg-uisi-800 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingUnitId(null)}
                      className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-600"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-sm font-semibold text-stone-900">
                        {unit.nama}
                      </p>
                      <p className="font-mono text-xs text-stone-400">
                        Kode: {unit.kode}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUnitId(unit.id);
                          setEditingUnitName(unit.nama);
                          setEditingUnitCode(unit.kode);
                        }}
                        className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUnit(unit)}
                        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                      >
                        Hapus
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Modal Form Tambah & Edit Layanan ([UI-15]) */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="text-lg font-bold text-stone-900">
                {editingService
                  ? 'Ubah Layanan Akademik'
                  : 'Tambah Layanan Akademik Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveService} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-700">
                  Nama Layanan <span className="text-uisi-800">*</span>
                </label>
                <input
                  type="text"
                  value={srvNama}
                  onChange={(e) => setSrvNama(e.target.value)}
                  placeholder="Contoh: Surat Keterangan Lulus (SKL)"
                  className="mt-1 block w-full rounded-lg border border-stone-300 px-3.5 py-2 text-sm focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
                />
                {srvFieldErrors.nama && (
                  <p className="mt-1 text-xs text-red-600">
                    {srvFieldErrors.nama}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-stone-700">
                    Kategori <span className="text-uisi-800">*</span>
                  </label>
                  <select
                    value={srvCategoryId}
                    onChange={(e) => setSrvCategoryId(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.nama}
                      </option>
                    ))}
                  </select>
                  {srvFieldErrors.categoryId && (
                    <p className="mt-1 text-xs text-red-600">
                      {srvFieldErrors.categoryId}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-stone-700">
                    Unit Tujuan <span className="text-uisi-800">*</span>
                  </label>
                  <select
                    value={srvUnitId}
                    onChange={(e) => setSrvUnitId(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nama}
                      </option>
                    ))}
                  </select>
                  {srvFieldErrors.targetUnitId && (
                    <p className="mt-1 text-xs text-red-600">
                      {srvFieldErrors.targetUnitId}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-700">
                  Deskripsi Layanan <span className="text-uisi-800">*</span>
                </label>
                <textarea
                  rows={3}
                  value={srvDeskripsi}
                  onChange={(e) => setSrvDeskripsi(e.target.value)}
                  placeholder="Jelaskan kegunaan dan prosedur singkat layanan..."
                  className="mt-1 block w-full rounded-lg border border-stone-300 px-3.5 py-2 text-sm focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
                />
                {srvFieldErrors.deskripsi && (
                  <p className="mt-1 text-xs text-red-600">
                    {srvFieldErrors.deskripsi}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-stone-700">
                    Daftar Persyaratan Dokumen{' '}
                    <span className="text-uisi-800">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setSrvReqs((prev) => [...prev, ''])}
                    className="text-xs font-semibold text-uisi-800 hover:underline"
                  >
                    + Tambah Baris Syarat
                  </button>
                </div>

                <div className="mt-2 space-y-2">
                  {srvReqs.map((reqText, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-5 font-mono text-xs text-stone-400">
                        {idx + 1}.
                      </span>
                      <input
                        type="text"
                        value={reqText}
                        onChange={(e) =>
                          setSrvReqs((prev) =>
                            prev.map((item, i) =>
                              i === idx ? e.target.value : item
                            )
                          )
                        }
                        placeholder="Contoh: Scan KTM aktif"
                        className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm"
                      />
                      {srvReqs.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSrvReqs((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {srvFieldErrors.persyaratan && (
                  <p className="mt-1 text-xs text-red-600">
                    {srvFieldErrors.persyaratan}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={srvSubmitting}
                  className="rounded-lg bg-uisi-800 px-5 py-2 text-sm font-semibold text-white hover:bg-uisi-900 disabled:opacity-60"
                >
                  {srvSubmitting ? 'Menyimpan...' : 'Simpan Layanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
