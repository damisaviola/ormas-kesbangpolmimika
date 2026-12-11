 'use client';

import React, { useState, useEffect } from 'react';
import {
  AppleModal,
  AppleConfirmModal,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
} from '@/components/dashboard/AppleModal';
import { JenisOrmasItem } from '@/types/dashboard';

export default function DatabaseJenisOrmasPage() {
  const [categories, setCategories] = useState<JenisOrmasItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [selectedForEdit, setSelectedForEdit] = useState<JenisOrmasItem | null>(null);
  const [selectedForDelete, setSelectedForDelete] = useState<JenisOrmasItem | null>(null);

  // Form state for add
  const [newNama, setNewNama] = useState('');
  const [newDeskripsi, setNewDeskripsi] = useState('');

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadFromDb = async () => {
    try {
      const res = await fetch('/api/master/jenis-ormas', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setCategories(json.data as JenisOrmasItem[]);
      }
    } catch {
      showToast('Gagal memuat jenis organisasi dari database.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/master/jenis-ormas', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success && Array.isArray(json.data)) {
          setCategories(json.data as JenisOrmasItem[]);
        }
      })
      .catch(() => {
        if (active) showToast('Gagal memuat jenis organisasi dari database.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Filter
  const filtered = categories.filter((c) =>
    c.namaJenis.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.deskripsi && c.deskripsi.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const paginatedData = filtered.slice(startIndex, startIndex + pageSize);

  // Actions (Persisted directly in MySQL)
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNama.trim()) return;

    try {
      const res = await fetch('/api/master/jenis-ormas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          namaJenis: newNama.trim(),
          deskripsi: newDeskripsi.trim() || 'Kategori Organisasi di Kabupaten Mimika.',
        }),
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.message || 'Gagal menambah jenis organisasi.');
        return;
      }
      await loadFromDb();
      setNewNama('');
      setNewDeskripsi('');
      setShowAddModal(false);
      showToast(`Jenis organisasi "${json.data.namaJenis}" disimpan ke database.`);
    } catch {
      showToast('Gagal menyimpan ke server database.');
    }
  };

  const handleEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForEdit) return;

    try {
      const res = await fetch('/api/master/jenis-ormas', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selectedForEdit),
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.message || 'Gagal memperbarui jenis organisasi.');
        return;
      }
      await loadFromDb();
      showToast(`Data jenis organisasi "${selectedForEdit.namaJenis}" diperbarui di database.`);
      setSelectedForEdit(null);
    } catch {
      showToast('Gagal memperbarui data di server.');
    }
  };

  const handleDeleteCategory = async () => {
    if (!selectedForDelete) return;

    try {
      const res = await fetch(`/api/master/jenis-ormas?id=${encodeURIComponent(selectedForDelete.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.message || 'Gagal menghapus jenis organisasi.');
        return;
      }
      await loadFromDb();
      showToast(`Jenis organisasi "${selectedForDelete.namaJenis}" dihapus dari database.`);
      setSelectedForDelete(null);
    } catch {
      showToast('Gagal menghapus data di server.');
    }
  };

  const handleResetDefault = () => {
    setShowResetModal(true);
  };

  const confirmResetDefault = async () => {
    try {
      const res = await fetch('/api/master/jenis-ormas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetDefault: true }),
      });
      const json = await res.json();
      if (json.success) {
        await loadFromDb();
        showToast('Data jenis organisasi telah dipulihkan ke default di database.');
      }
    } catch {
      showToast('Gagal memulihkan data default.');
    } finally {
      setShowResetModal(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[120] flex items-center gap-2.5 px-4 py-2.5 bg-[#1D1D1F] dark:bg-[#2C2C2E] text-white rounded-full shadow-[0_12px_32px_rgba(0,0,0,0.22)] border border-black/[0.08] dark:border-white/[0.1] text-xs">
          <div className="w-2 h-2 rounded-full bg-[#34C759] shrink-0" />
          <span className="font-medium">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            aria-label="Tutup"
            className="text-white/60 hover:text-white ml-1 p-0.5 cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Page Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Master Jenis Organisasi
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Daftar klasifikasi dan jumlah organisasi kemasyarakatan yang terdaftar di Kesbangpol Mimika.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
            title="Pulihkan data default"
          >
            <svg className="w-3.5 h-3.5 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Reset Default</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Tambah Jenis</span>
          </button>
        </div>
      </div>

      {/* Control Bar: Tampilkan [10 25 50 100] & Search */}
      <div className="p-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
          <span className="font-medium">Tampilkan</span>
          <div className="inline-flex rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] p-0.5">
            {[10, 25, 50, 100].map((size) => (
              <button
                key={size}
                onClick={() => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1 text-[12px] font-medium rounded-lg transition-colors cursor-pointer ${
                  pageSize === size
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
          <span>per halaman</span>
        </div>

        {/* Search Bar Input */}
        <div className="w-full sm:w-72 relative">
          <svg
            className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-2.5 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Cari jenis organisasi..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 text-[#1D1D1F] dark:text-white placeholder-[#86868B] transition-colors"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">
            <thead className="text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
              <tr>
                <th className="py-3 px-4 sm:px-6 w-16 text-center font-medium">No</th>
                <th className="py-3 px-4 font-medium">Nama Jenis Organisasi</th>
                <th className="py-3 px-4 font-medium">Jumlah Terdaftar</th>
                <th className="py-3 px-4 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#86868B] font-medium">
                    Memuat data dari database...
                  </td>
                </tr>
              ) : paginatedData.length > 0 ? (
                paginatedData.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-3.5 px-4 sm:px-6 text-center font-medium text-[#86868B]">
                      {startIndex + idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-[#1D1D1F] dark:text-white">
                          {item.namaJenis}
                        </span>
                        {item.deskripsi && (
                          <span className="text-[12px] text-[#86868B] hidden md:inline">
                            — {item.deskripsi}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                        {item.jumlahOrmas} Organisasi
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setSelectedForEdit(item)}
                          className="p-1.5 text-[#86868B] hover:text-[#0071E3] dark:hover:text-[#0A84FF] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
                          title="Edit Jenis Organisasi"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>

                        <button
                          onClick={() => setSelectedForDelete(item)}
                          className="p-1.5 text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/[0.08] rounded-full transition-colors cursor-pointer"
                          title="Hapus Jenis Organisasi"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-[#86868B] font-medium">
                    Tidak ditemukan jenis organisasi yang sesuai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination Bar */}
        <div className="px-5 py-3.5 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[12px]">
          <div className="text-[#6E6E73] dark:text-[#98989D]">
            Menampilkan {filtered.length > 0 ? startIndex + 1 : 0} sampai{' '}
            {Math.min(startIndex + pageSize, filtered.length)} dari {filtered.length} jenis
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage(1)}
              disabled={validCurrentPage === 1}
              className="px-3 py-1 rounded-full font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Pertama
            </button>

            <button
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={validCurrentPage === 1}
              className="px-3 py-1 rounded-full font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Sebelumnya
            </button>

            <div className="px-3 py-1 text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 rounded-full">
              {validCurrentPage} / {totalPages}
            </div>

            <button
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={validCurrentPage >= totalPages}
              className="px-3 py-1 rounded-full font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Selanjutnya
            </button>

            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={validCurrentPage >= totalPages}
              className="px-3 py-1 rounded-full font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Terakhir
            </button>
          </div>
        </div>
      </div>

      {/* Modal: Tambah Jenis Organisasi */}
      <AppleModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Tambah Jenis Organisasi"
        subtitle="Buat klasifikasi kategori organisasi baru."
        maxWidth="md"
        asForm
        onSubmit={handleAddCategory}
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Batal
            </button>
            <button type="submit" className={APPLE_MODAL_BTN_PRIMARY}>
              Simpan
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>
              Nama Jenis Organisasi <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: ORMAS, FKUB, YAYASAN..."
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              className={`${APPLE_MODAL_INPUT} uppercase font-medium`}
            />
          </div>

          <div>
            <label className={APPLE_MODAL_LABEL}>Deskripsi / Keterangan</label>
            <textarea
              rows={3}
              placeholder="Keterangan klasifikasi organisasi..."
              value={newDeskripsi}
              onChange={(e) => setNewDeskripsi(e.target.value)}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>
      </AppleModal>

      {/* Modal: Edit Jenis Organisasi */}
      <AppleModal
        isOpen={Boolean(selectedForEdit)}
        onClose={() => setSelectedForEdit(null)}
        title="Edit Jenis Organisasi"
        subtitle={selectedForEdit?.namaJenis}
        maxWidth="md"
        asForm
        onSubmit={handleEditCategory}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedForEdit(null)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Batal
            </button>
            <button type="submit" className={APPLE_MODAL_BTN_PRIMARY}>
              Simpan Perubahan
            </button>
          </>
        }
      >
        {selectedForEdit && (
          <div className="space-y-3.5">
            <div>
              <label className={APPLE_MODAL_LABEL}>Nama Jenis Organisasi</label>
              <input
                type="text"
                required
                value={selectedForEdit.namaJenis}
                onChange={(e) =>
                  setSelectedForEdit({ ...selectedForEdit, namaJenis: e.target.value })
                }
                className={`${APPLE_MODAL_INPUT} uppercase font-medium`}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Deskripsi</label>
              <textarea
                rows={3}
                value={selectedForEdit.deskripsi}
                onChange={(e) =>
                  setSelectedForEdit({ ...selectedForEdit, deskripsi: e.target.value })
                }
                className={APPLE_MODAL_INPUT}
              />
            </div>
          </div>
        )}
      </AppleModal>

      {/* Modal: Hapus Jenis Organisasi */}
      <AppleConfirmModal
        isOpen={Boolean(selectedForDelete)}
        onClose={() => setSelectedForDelete(null)}
        onConfirm={handleDeleteCategory}
        title="Hapus Jenis Organisasi?"
        description={
          selectedForDelete ? (
            <>
              Apakah Anda yakin ingin menghapus kategori{' '}
              <strong className="text-[#1D1D1F] dark:text-white font-semibold">
                {selectedForDelete.namaJenis}
              </strong>
              ?
            </>
          ) : (
            ''
          )
        }
        confirmLabel="Hapus"
        cancelLabel="Batal"
        tone="danger"
      />

      {/* Modal: Konfirmasi Reset Default */}
      <AppleConfirmModal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        onConfirm={confirmResetDefault}
        title="Pulihkan Daftar Default?"
        description="Seluruh perubahan kategori jenis organisasi akan dikembalikan ke daftar bawaan sistem."
        confirmLabel="Pulihkan"
        cancelLabel="Batal"
        tone="warning"
      />
    </div>
  );
}
