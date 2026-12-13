'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_SELECT,
} from '@/components/dashboard/AppleModal';
import { KegiatanOrmasItem } from '@/types/dashboard';
import { KEGIATAN_CATEGORIES } from '@/lib/validation';
import { exportToCsv, printReportPdf } from '@/utils/exportUtils';

const STATUS_LABELS: Record<KegiatanOrmasItem['status'], string> = {
  dilaporkan: 'Dilaporkan',
  diterima: 'Diterima',
  perlu_perbaikan: 'Perlu Perbaikan',
};

function isPdfDataUrl(url?: string | null): boolean {
  return Boolean(url && url.startsWith('data:application/pdf'));
}

export default function MonitoringKegiatanPanel({ embedded = false }: { embedded?: boolean }) {
  const [items, setItems] = useState<KegiatanOrmasItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | KegiatanOrmasItem['status']>('all');
  const [kategoriFilter, setKategoriFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [selectedItem, setSelectedItem] = useState<KegiatanOrmasItem | null>(null);
  const [reviewForm, setReviewForm] = useState<{
    status: KegiatanOrmasItem['status'];
    catatanVerifikator: string;
  }>({
    status: 'diterima',
    catatanVerifikator: '',
  });
  const [isSavingReview, setIsSavingReview] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadAll = useCallback(async () => {
    try {
      const res = await fetch('/api/kegiatan', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setItems(json.data as KegiatanOrmasItem[]);
      }
    } catch (err) {
      console.error('Gagal memuat laporan kegiatan:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      await Promise.resolve();
      if (!active) return;
      await loadAll();
    }
    void init();
    return () => {
      active = false;
    };
  }, [loadAll]);

  const counts = useMemo(() => {
    return {
      total: items.length,
      dilaporkan: items.filter((i) => i.status === 'dilaporkan').length,
      diterima: items.filter((i) => i.status === 'diterima').length,
      perluPerbaikan: items.filter((i) => i.status === 'perlu_perbaikan').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (kategoriFilter !== 'all' && item.kategoriKegiatan !== kategoriFilter) return false;
      if (!q) return true;
      return (
        item.namaOrmas.toLowerCase().includes(q) ||
        item.judulKegiatan.toLowerCase().includes(q) ||
        item.lokasi.toLowerCase().includes(q) ||
        item.kategoriKegiatan.toLowerCase().includes(q)
      );
    });
  }, [items, statusFilter, kategoriFilter, searchTerm]);

  const openReview = (item: KegiatanOrmasItem) => {
    setSelectedItem(item);
    setReviewForm({
      status: item.status === 'dilaporkan' ? 'diterima' : item.status,
      catatanVerifikator: item.catatanVerifikator || '',
    });
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setIsSavingReview(true);
    try {
      const res = await fetch('/api/kegiatan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedItem.id,
          status: reviewForm.status,
          catatanVerifikator: reviewForm.catatanVerifikator.trim() || null,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSelectedItem(null);
        await loadAll();
        showToast('Tinjauan laporan kegiatan berhasil disimpan.');
      } else {
        showToast(json.message || 'Gagal menyimpan tinjauan.');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat menyimpan tinjauan.');
    } finally {
      setIsSavingReview(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'No',
      'Tanggal',
      'Nama Ormas',
      'Judul Kegiatan',
      'Kategori',
      'Lokasi',
      'Peserta',
      'Penanggung Jawab',
      'Status',
    ];
    const rows = filtered.map((i, idx) => [
      idx + 1,
      i.tanggalKegiatan,
      i.namaOrmas,
      i.judulKegiatan,
      i.kategoriKegiatan,
      i.lokasi,
      i.jumlahPeserta,
      i.penanggungJawab || '-',
      STATUS_LABELS[i.status] || i.status,
    ]);
    exportToCsv(`Rekap_Laporan_Kegiatan_Ormas_${new Date().toISOString().slice(0, 10)}`, headers, rows);
  };

  const handlePrintPdf = () => {
    const headers = ['Tanggal', 'Nama Ormas', 'Judul Kegiatan', 'Kategori', 'Peserta', 'Status'];
    const rows = filtered.map((i) => [
      i.tanggalKegiatan,
      i.namaOrmas,
      i.judulKegiatan,
      i.kategoriKegiatan,
      String(i.jumlahPeserta),
      STATUS_LABELS[i.status] || i.status,
    ]);
    printReportPdf({
      title: 'REKAPITULASI MONITORING LAPORAN KEGIATAN ORMAS',
      subtitle: 'Laporan Pelaksanaan Kegiatan Organisasi Kemasyarakatan Kabupaten Mimika',
      headers,
      rows,
      keteranganFilter: `Total Laporan: ${filtered.length}`,
      orientation: 'landscape',
    });
  };

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
              Monitoring Laporan Kegiatan Ormas
            </h1>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Pantau dan verifikasi laporan kegiatan yang dikirimkan oleh pengurus Ormas.
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3.5 py-2 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
              >
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="px-3.5 py-2 rounded-full text-[12px] font-medium bg-[#0071E3] text-white hover:bg-[#0077ED] transition-colors cursor-pointer"
              >
                Cetak PDF
              </button>
            </div>
          )}
        </div>
      ) : items.length > 0 ? (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
          >
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-[#0071E3] text-white hover:bg-[#0077ED] transition-colors cursor-pointer"
          >
            Cetak PDF
          </button>
        </div>
      ) : null}

      {/* Filter Toolbar */}
      <div className="p-3.5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Semua (${counts.total})` },
            { id: 'dilaporkan', label: `Menunggu Tinjauan (${counts.dilaporkan})` },
            { id: 'diterima', label: `Diterima (${counts.diterima})` },
            { id: 'perlu_perbaikan', label: `Perlu Perbaikan (${counts.perluPerbaikan})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as 'all' | KegiatanOrmasItem['status'])}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.07] text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <select
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            className="px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[#1D1D1F] dark:text-white outline-none cursor-pointer"
          >
            <option value="all">Semua Kategori</option>
            {KEGIATAN_CATEGORIES.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari Ormas, kegiatan, atau lokasi..."
            className="w-full sm:w-64 px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3] outline-none text-[#1D1D1F] dark:text-white"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className="text-[#86868B] uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06]">
              <tr>
                <th className="py-3 px-5 font-medium">Kegiatan &amp; Ormas</th>
                <th className="py-3 px-4 font-medium">Kategori</th>
                <th className="py-3 px-4 font-medium">Tanggal &amp; Lokasi</th>
                <th className="py-3 px-4 font-medium">Peserta</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#86868B] text-[13px]">
                    Memuat laporan kegiatan Ormas...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#86868B] text-[13px]">
                    Belum ada laporan kegiatan Ormas pada kategori ini.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F5F5F7]/60 dark:hover:bg-white/[0.03]">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-[#1D1D1F] dark:text-white">
                        {item.judulKegiatan}
                      </p>
                      <p className="text-[11px] text-[#86868B] mt-0.5">{item.namaOrmas}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-[12px] text-[#0071E3] dark:text-[#0A84FF] font-medium">
                      {item.kategoriKegiatan}
                    </td>
                    <td className="py-3.5 px-4 text-[12px]">
                      <span className="font-mono text-[#1D1D1F] dark:text-white block">
                        {item.tanggalKegiatan}
                      </span>
                      <span className="text-[11px] text-[#86868B] truncate block max-w-[200px]">
                        {item.lokasi}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[12px]">
                      {item.jumlahPeserta} org
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <TableBadge
                        status={item.status}
                        label={STATUS_LABELS[item.status] || item.status}
                      />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openReview(item)}
                        title={`Tinjau laporan ${item.judulKegiatan}`}
                        aria-label={`Tinjau laporan ${item.judulKegiatan}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-full bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] hover:bg-[#0071E3]/20 transition-colors cursor-pointer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tinjau Laporan */}
      <AppleModal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.judulKegiatan}
        subtitle={
          selectedItem
            ? `${selectedItem.namaOrmas} · ${selectedItem.kategoriKegiatan} · ${selectedItem.tanggalKegiatan}`
            : undefined
        }
        maxWidth="lg"
        asForm
        onSubmit={handleSaveReview}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Tutup
            </button>
            <button type="submit" disabled={isSavingReview} className={APPLE_MODAL_BTN_PRIMARY}>
              {isSavingReview ? 'Menyimpan...' : 'Simpan Tinjauan'}
            </button>
          </>
        }
      >
        {selectedItem && (
          <div className="space-y-4 text-[13px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
                <span className="text-[11px] text-[#86868B] block">Lokasi Pelaksanaan</span>
                <p className="font-medium text-[#1D1D1F] dark:text-white mt-0.5">{selectedItem.lokasi}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
                <span className="text-[11px] text-[#86868B] block">Peserta &amp; Penanggung Jawab</span>
                <p className="font-medium text-[#1D1D1F] dark:text-white mt-0.5">
                  {selectedItem.jumlahPeserta} orang
                  {selectedItem.penanggungJawab ? ` · ${selectedItem.penanggungJawab}` : ''}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]">
              <span className="text-[11px] text-[#86868B] block mb-1">Uraian &amp; Hasil Kegiatan</span>
              <p className="text-[#1D1D1F] dark:text-white whitespace-pre-line leading-relaxed">
                {selectedItem.deskripsi}
              </p>
            </div>

            {selectedItem.fotoDokumentasi && (
              <div className="space-y-1.5">
                <span className="text-[11px] text-[#86868B] block">Lampiran Dokumentasi</span>
                {isPdfDataUrl(selectedItem.fotoDokumentasi) ? (
                  <iframe
                    src={selectedItem.fotoDokumentasi}
                    title={selectedItem.judulKegiatan}
                    className="w-full h-64 rounded-xl border border-black/[0.08] bg-white"
                  />
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={selectedItem.fotoDokumentasi}
                    alt={selectedItem.judulKegiatan}
                    className="max-h-64 w-auto rounded-xl border border-black/[0.08] object-contain"
                  />
                )}
              </div>
            )}

            <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
              <div>
                <label className={APPLE_MODAL_LABEL}>Status Tinjauan</label>
                <select
                  value={reviewForm.status}
                  onChange={(e) =>
                    setReviewForm({
                      ...reviewForm,
                      status: e.target.value as KegiatanOrmasItem['status'],
                    })
                  }
                  className={APPLE_MODAL_SELECT}
                >
                  <option value="diterima">Diterima</option>
                  <option value="perlu_perbaikan">Perlu Perbaikan</option>
                  <option value="dilaporkan">Menunggu (Dilaporkan)</option>
                </select>
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Catatan Verifikator (Opsional)</label>
                <textarea
                  rows={3}
                  placeholder="Berikan apresiasi, arahan, atau catatan perbaikan laporan..."
                  value={reviewForm.catatanVerifikator}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, catatanVerifikator: e.target.value })
                  }
                  className={`${APPLE_MODAL_INPUT} resize-none`}
                />
              </div>
            </div>
          </div>
        )}
      </AppleModal>

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
