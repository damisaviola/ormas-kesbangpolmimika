'use client';

import React from 'react';
import type { UploadedDocDetail } from '@/app/dashboard/pengajuan/[id]/page';
import { getDokumenStatusMeta, isImageDocument } from '@/lib/menosidak';

interface DocumentChecklistCardProps {
  docId: string;
  title: string;
  description: string;
  formatLabel: string;
  isUploaded: boolean;
  isUploading: boolean;
  isVerifying?: boolean;
  detail?: UploadedDocDetail;
  verifyLabel?: string;
  openLabel?: string;
  uploadPlaceholder?: string;
  isMainSpan?: boolean;
  extraFields?: React.ReactNode;
  onPreview?: (detail: UploadedDocDetail) => void;
  onUpload: (file: File) => void;
  onDelete: () => void;
  onToggleVerify: () => void;
}

/**
 * Apple-style verification card for regulatory documents and letters in the admin submission review flow.
 */
export default function DocumentChecklistCard({
  title,
  description,
  formatLabel,
  isUploaded,
  isUploading,
  isVerifying = false,
  detail,
  verifyLabel = 'Verifikasi',
  openLabel = 'Lihat Dulu',
  uploadPlaceholder = 'Pilih Berkas...',
  isMainSpan = false,
  extraFields,
  onPreview,
  onUpload,
  onDelete,
  onToggleVerify,
}: DocumentChecklistCardProps) {
  const fileUrl = detail?.fileUrl || '';
  const isImageFile = Boolean(fileUrl && isImageDocument(detail?.format, detail?.namaFile));
  const statusMeta = detail?.statusUnggah
    ? getDokumenStatusMeta(detail.statusUnggah)
    : isUploaded
    ? { status: 'terverifikasi' as const, label: 'Terverifikasi' }
    : { status: 'belum_unggah' as const, label: 'Belum Diunggah' };
  const isDocVerified = statusMeta.status === 'terverifikasi';
  const isNeedsRevision = statusMeta.status === 'perlu_revisi';
  const hasFile = Boolean(detail && fileUrl);
  const canVerify = hasFile || isUploaded;

  return (
    <div
      className={`p-4 sm:p-5 rounded-2xl bg-[#F5F5F7]/75 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08] flex flex-col justify-between gap-4 transition-colors ${
        isMainSpan ? 'col-span-1 md:col-span-2' : ''
      }`}
    >
      <div className="space-y-3">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white leading-snug">
                {title}
              </h3>
              {hasFile && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-full shrink-0 ${
                    isDocVerified
                      ? 'text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15'
                      : isNeedsRevision
                      ? 'text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/12 dark:bg-[#FF453A]/15'
                      : 'text-[#B26A00] dark:text-[#FFB340] bg-[#FF9F0A]/14 dark:bg-[#FF9F0A]/20'
                  }`}
                >
                  {isDocVerified && (
                    <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  {statusMeta.label}
                </span>
              )}
              {!hasFile && isUploaded && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 rounded-full shrink-0">
                  Manual Terverifikasi
                </span>
              )}
            </div>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
              {description}
            </p>
          </div>

          <span className="px-2.5 py-0.5 text-[10px] font-medium font-mono text-[#6E6E73] dark:text-[#98989D] bg-white dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.08] rounded-full shrink-0">
            {formatLabel}
          </span>
        </div>

        {/* Uploaded File Summary Strip */}
        {(hasFile || isUploaded) && detail && (
          <div className="p-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {isImageFile ? (
                  <button
                    type="button"
                    onClick={() => (onPreview ? onPreview(detail) : window.open(fileUrl, '_blank', 'noopener,noreferrer'))}
                    className="w-12 h-12 rounded-lg overflow-hidden bg-[#F5F5F7] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                    title="Klik untuk melihat gambar ukuran penuh"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fileUrl} alt={title} className="w-full h-full object-cover" />
                  </button>
                ) : (
                  <span className="w-9 h-9 rounded-lg bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.75}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white truncate max-w-[200px] sm:max-w-[260px]">
                    {detail.namaFile}
                  </p>
                  {detail.originalSizeFormatted && detail.compressedSizeFormatted ? (
                    <p className="text-[11px] text-[#86868B] tabular-nums">
                      <del className="opacity-70">{detail.originalSizeFormatted}</del>{' '}
                      &rarr;{' '}
                      <span className="font-medium text-[#1D8A38] dark:text-[#30D158]">
                        {detail.compressedSizeFormatted}
                      </span>
                      {detail.ratio && (
                        <span className="ml-1.5 text-[#0071E3] dark:text-[#0A84FF] font-medium">
                          (Hemat {detail.ratio})
                        </span>
                      )}
                    </p>
                  ) : detail.tanggalUnggah ? (
                    <p className="text-[11px] text-[#86868B]">{detail.tanggalUnggah}</p>
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                {fileUrl && (
                  <>
                    {onPreview ? (
                      <button
                        type="button"
                        onClick={() => onPreview(detail)}
                        className="px-3 py-1.5 text-[11px] font-medium rounded-full bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 hover:bg-[#0071E3]/15 text-[#0071E3] dark:text-[#0A84FF] transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        <span>{openLabel}</span>
                      </button>
                    ) : (
                      <a
                        href={fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 text-[11px] font-medium rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] dark:hover:bg-white/[0.14] text-[#1D1D1F] dark:text-white transition-colors inline-flex items-center gap-1"
                      >
                        <svg className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#98989D]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        <span>{openLabel}</span>
                      </a>
                    )}
                    <a
                      href={`${fileUrl}?download=1`}
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] dark:hover:bg-white/[0.14] text-[#6E6E73] dark:text-[#98989D] transition-colors inline-flex items-center"
                      title="Unduh berkas dari database"
                    >
                      Unduh
                    </a>
                  </>
                )}

                <button
                  type="button"
                  onClick={onDelete}
                  title="Hapus berkas oleh verifikator"
                  className="px-2.5 py-1.5 text-[11px] font-medium rounded-full text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/[0.08] hover:bg-[#FF3B30]/[0.15] transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                  <span>Hapus</span>
                </button>
              </div>
            </div>

            {detail.catatanVerifikator && (
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.05] px-2.5 py-1.5 rounded-lg">
                <span className="font-medium text-[#1D1D1F] dark:text-white">Catatan Verifikator:</span>{' '}
                {detail.catatanVerifikator}
              </p>
            )}
          </div>
        )}

        {/* Optional Metadata Inputs (e.g. Nomor & Tanggal Surat) */}
        {extraFields}
      </div>

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
        <label className="flex-1 min-w-0 flex items-center gap-2 px-3.5 py-2 bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:border-[#0071E3] dark:hover:border-[#0A84FF] rounded-full cursor-pointer transition-colors group">
          <svg className="w-3.5 h-3.5 text-[#86868B] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] shrink-0 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          <span className="text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {isUploading
              ? 'Mengompresi...'
              : isUploaded
              ? 'Ganti Berkas...'
              : uploadPlaceholder}
          </span>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            disabled={isUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUpload(file);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>

        <button
          type="button"
          disabled={isVerifying || !canVerify}
          onClick={onToggleVerify}
          title={
            !canVerify
              ? 'Berkas belum diunggah oleh pemohon'
              : isDocVerified
              ? 'Batalkan status terverifikasi'
              : 'Tandai berkas terverifikasi'
          }
          className={`w-full sm:w-auto px-4 py-2 text-[12px] font-medium rounded-full transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 ${
            !canVerify
              ? 'bg-black/[0.06] dark:bg-white/[0.08] text-[#86868B] dark:text-[#8E8E93] cursor-not-allowed'
              : isDocVerified
              ? 'bg-[#34C759] hover:bg-[#2EB850] text-white cursor-pointer disabled:opacity-50'
              : 'bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2094FF] text-white cursor-pointer disabled:opacity-50'
          }`}
        >
          {!canVerify ? (
            <span>Belum Diunggah</span>
          ) : isDocVerified ? (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
              </svg>
              <span>Terverifikasi</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{isVerifying ? 'Menyimpan...' : verifyLabel}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
