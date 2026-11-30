 'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { INITIAL_JENIS_ORMAS } from '@/data/dashboard-data';
import { JenisOrmasItem } from '@/types/dashboard';

const STORAGE_KEY = 'siormas_jenis_organisasi_v2';

export default function DatabaseJenisOrmasPage() {
  const [categories, setCategories] = useState<JenisOrmasItem[]>(INITIAL_JENIS_ORMAS);
  const [searchTerm, setSearchTerm] = useState('');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedForEdit, setSelectedForEdit] = useState<JenisOrmasItem | null>(null);
  const [selectedForDelete, setSelectedForDelete] = useState<JenisOrmasItem | null>(null);

  // Form state for add
  const [newNama, setNewNama] = useState('');
  const [newJumlah, setNewJumlah] = useState<number>(0);
  const [newDeskripsi, setNewDeskripsi] = useState('');

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Load from localStorage or fallback
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCategories(parsed);
        }
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_JENIS_ORMAS));
      }
    } catch {
      // fallback
    }
  }, []);

  const saveToStorage = (data: JenisOrmasItem[]) => {
    setCategories(data);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  };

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

  // Actions
  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNama.trim()) return;

    const item: JenisOrmasItem = {
      id: `JNS-${String(Date.now()).slice(-4)}`,
      kode: newNama.trim().slice(0, 5).toUpperCase(),
      namaJenis: newNama.trim().toUpperCase(),
      deskripsi: newDeskripsi.trim() || 'Kategori Organisasi di Kabupaten Mimika.',
      jumlahOrmas: Number(newJumlah) || 0,
      status: 'aktif',
    };

    const updated = [...categories, item];
    saveToStorage(updated);
    setNewNama('');
    setNewJumlah(0);
    setNewDeskripsi('');
    setShowAddModal(false);
    showToast(`Jenis organisasi "${item.namaJenis}" berhasil ditambahkan.`);
  };

  const handleEditCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForEdit) return;

    const updated = categories.map((c) =>
      c.id === selectedForEdit.id ? selectedForEdit : c
    );
    saveToStorage(updated);
    showToast(`Data jenis organisasi "${selectedForEdit.namaJenis}" berhasil diperbarui.`);
    setSelectedForEdit(null);
  };

  const handleDeleteCategory = () => {
    if (!selectedForDelete) return;

    const updated = categories.filter((c) => c.id !== selectedForDelete.id);
    saveToStorage(updated);
    showToast(`Jenis organisasi "${selectedForDelete.namaJenis}" berhasil dihapus.`);
    setSelectedForDelete(null);
  };

  const handleResetDefault = () => {
    if (confirm('Pulihkan jenis organisasi ke daftar default?')) {
      saveToStorage(INITIAL_JENIS_ORMAS);
      showToast('Data jenis organisasi telah dipulihkan ke default.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[100] flex items-center gap-2.5 px-4 py-2.5 bg-slate-900 text-white rounded-lg shadow-lg border border-slate-700 text-xs">
          <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <span className="font-medium">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            aria-label="Tutup"
            className="text-slate-400 hover:text-white ml-1 p-0.5 cursor-pointer"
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
              {paginatedData.length > 0 ? (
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
      {showAddModal && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 overflow-y-auto modal-backdrop"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddCategory}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl max-w-md w-full shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-black/[0.08] dark:border-white/[0.1] my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card"
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06] shrink-0">
              <div>
                <h3 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  Tambah Jenis Organisasi
                </h3>
                <p className="text-[12px] text-[#86868B]">Buat klasifikasi kategori organisasi baru.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">
                  Nama Jenis Organisasi *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: ORMAS, FKUB, YAYASAN..."
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20 uppercase font-medium"
                />
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">
                  Jumlah Organisasi Terdaftar
                </label>
                <input
                  type="number"
                  min="0"
                  value={newJumlah}
                  onChange={(e) => setNewJumlah(Number(e.target.value))}
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20 font-medium"
                />
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">
                  Deskripsi / Keterangan
                </label>
                <textarea
                  rows={3}
                  placeholder="Keterangan klasifikasi organisasi..."
                  value={newDeskripsi}
                  onChange={(e) => setNewDeskripsi(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#FBFBFD] dark:bg-white/[0.02] border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-full sm:w-auto px-4 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] border border-black/[0.08] dark:border-white/[0.1] rounded-full text-center cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] rounded-full text-center cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Modal: Edit Jenis Organisasi */}
      {selectedForEdit && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 overflow-y-auto modal-backdrop"
          onClick={() => setSelectedForEdit(null)}
        >
          <form
            onSubmit={handleEditCategory}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl max-w-md w-full shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-black/[0.08] dark:border-white/[0.1] my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card"
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06] shrink-0">
              <h3 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                Edit Jenis Organisasi
              </h3>
              <button
                type="button"
                onClick={() => setSelectedForEdit(null)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">
                  Nama Jenis Organisasi
                </label>
                <input
                  type="text"
                  required
                  value={selectedForEdit.namaJenis}
                  onChange={(e) =>
                    setSelectedForEdit({ ...selectedForEdit, namaJenis: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20 uppercase font-medium"
                />
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">
                  Jumlah Organisasi
                </label>
                <input
                  type="number"
                  min="0"
                  value={selectedForEdit.jumlahOrmas}
                  onChange={(e) =>
                    setSelectedForEdit({
                      ...selectedForEdit,
                      jumlahOrmas: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20 font-medium"
                />
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">
                  Deskripsi
                </label>
                <textarea
                  rows={3}
                  value={selectedForEdit.deskripsi}
                  onChange={(e) =>
                    setSelectedForEdit({ ...selectedForEdit, deskripsi: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#FBFBFD] dark:bg-white/[0.02] border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedForEdit(null)}
                className="w-full sm:w-auto px-4 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] border border-black/[0.08] dark:border-white/[0.1] rounded-full text-center cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] rounded-full text-center cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* Modal: Hapus Jenis Organisasi */}
      {selectedForDelete && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 overflow-y-auto modal-backdrop"
          onClick={() => setSelectedForDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl max-w-sm w-full p-6 shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-black/[0.08] dark:border-white/[0.1] space-y-4 text-center my-auto modal-card"
          >
            <div className="w-11 h-11 rounded-full bg-[#FF3B30]/10 text-[#FF3B30] flex items-center justify-center mx-auto shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>

            <div>
              <h3 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                Hapus Jenis Organisasi?
              </h3>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-1">
                Apakah Anda yakin ingin menghapus kategori{' '}
                <strong className="text-[#1D1D1F] dark:text-white font-medium">
                  {selectedForDelete.namaJenis}
                </strong>
                ?
              </p>
            </div>

            <div className="pt-1 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedForDelete(null)}
                className="w-full py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] border border-black/[0.08] dark:border-white/[0.1] rounded-full text-center cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteCategory}
                className="w-full py-2 text-[12px] font-medium text-white bg-[#FF3B30] hover:bg-[#E02E24] rounded-full text-center cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
