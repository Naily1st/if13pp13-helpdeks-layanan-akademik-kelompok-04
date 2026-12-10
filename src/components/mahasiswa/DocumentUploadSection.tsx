import React, { useState } from 'react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getDocumentDownloadUrl } from '../../services/storage';
import { RequestDocumentDto } from '../../types';

const MAX_CLIENT_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export function validateClientDocumentFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return 'Format berkas tidak valid. Hanya menerima PDF, JPG, atau PNG.';
  }
  if (file.size > MAX_CLIENT_SIZE_BYTES) {
    return 'Ukuran berkas melebihi batas maksimal 5 MB.';
  }
  return null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface DocumentUploadSectionProps {
  requestId: string;
  requirements: string[];
  documents: RequestDocumentDto[];
  canEdit: boolean;
  onChanged: () => Promise<void> | void;
}

export function DocumentUploadSection({
  requestId,
  requirements,
  documents,
  canEdit,
  onChanged,
}: DocumentUploadSectionProps) {
  const { uploadRequestDocument, deleteRequestDocument } = useApp();

  const [selectedLabel, setSelectedLabel] = useState(
    requirements[0] ?? 'Dokumen Persyaratan'
  );
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    const clientError = validateClientDocumentFile(file);
    if (clientError) {
      setError(clientError);
      return;
    }

    setUploading(true);
    try {
      const res = await uploadRequestDocument(
        requestId,
        file,
        selectedLabel || 'Dokumen Persyaratan'
      );
      if (!res.success) {
        setError(res.error ?? 'Gagal mengunggah dokumen.');
        return;
      }
      await onChanged();
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setError(null);
    setDeletingId(docId);
    try {
      const res = await deleteRequestDocument(requestId, docId);
      if (!res.success) {
        setError(res.error ?? 'Gagal menghapus dokumen.');
        return;
      }
      await onChanged();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="border-t border-stone-200 px-6 py-6 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-stone-900">
            Dokumen Persyaratan Terunggah
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Format yang diterima: PDF, JPG, atau PNG (maksimal 5 MB per berkas).
          </p>
        </div>
        <span className="font-mono text-xs text-stone-500 tabular-nums">
          {documents.length} berkas
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {canEdit && (
        <div className="mt-4 flex flex-col gap-3 rounded-lg border border-stone-200 bg-[#F9F8F7] p-4 sm:flex-row sm:items-center">
          <div className="flex-1 min-w-0">
            <label
              htmlFor="doc-req-label"
              className="block text-xs font-medium text-stone-600"
            >
              Jenis Persyaratan
            </label>
            <select
              id="doc-req-label"
              value={selectedLabel}
              onChange={(e) => setSelectedLabel(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-800 focus:border-uisi-800 focus:outline-none focus:ring-2 focus:ring-uisi-800/15"
            >
              {requirements.map((reqItem, idx) => (
                <option key={idx} value={reqItem}>
                  {reqItem}
                </option>
              ))}
              <option value="Dokumen Pendukung Lainnya">
                Dokumen Pendukung Lainnya
              </option>
            </select>
          </div>

          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-uisi-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-uisi-900 whitespace-nowrap shrink-0 sm:mt-4">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Mengunggah...' : 'Unggah Dokumen'}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              disabled={uploading}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        </div>
      )}

      {documents.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-stone-200 px-4 py-5 text-center text-xs text-stone-500">
          Belum ada dokumen persyaratan yang diunggah untuk permohonan ini.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3 min-w-0">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-uisi-800" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {doc.originalName}
                  </p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {doc.requirementLabel} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatFileSize(doc.sizeBytes)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={getDocumentDownloadUrl(requestId, doc.id, false)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Lihat
                </a>
                <a
                  href={getDocumentDownloadUrl(requestId, doc.id, true)}
                  className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh
                </a>
                {canEdit && (
                  <button
                    type="button"
                    disabled={deletingId === doc.id}
                    onClick={() => handleDelete(doc.id)}
                    aria-label={`Hapus ${doc.originalName}`}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
