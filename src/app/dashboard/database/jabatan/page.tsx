'use client';

import React, { useEffect, useState } from 'react';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppleModal,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_SELECT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
} from '@/components/dashboard/AppleModal';
import { JabatanItem } from '@/types/dashboard';

export default function DatabaseJabatanPage() {
  const [jabatanList, setJabatanList] = useState<JabatanItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newKode, setNewKode] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newTingkat, setNewTingkat] = useState<'Utama' | 'Pengurus Harian' | 'Pembina/Penasihat' | 'Divisi'>('Pengurus Harian');
  const [newDeskripsi, setNewDeskripsi] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [sortField, setSortField] = useState<keyof JabatanItem>('namaJabatan');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const loadJabatan = async () => {
    try {
      const res = await fetch('/api/master/jabatan', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setJabatanList(json.data as JabatanItem[]);
      }
    } catch {
      showToast('Gagal memuat master jabatan dari database.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/master/jabatan', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success && Array.isArray(json.data)) {
          setJabatanList(json.data as JabatanItem[]);
        }
      })
      .catch(() => {
        if (active) showToast('Gagal memuat master jabatan dari database.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSort = (field: keyof JabatanItem) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const sorted = [...jabatanList].sort((a, b) => {
    let valA = a[sortField] ?? '';
    let valB = b[sortField] ?? '';
    if (typeof valA === 'string') valA = valA.toLowerCase();
    if (typeof valB === 'string') valB = valB.toLowerCase();
    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const handleAddJabatan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newNama.trim() || !newKode.trim()) return;

    try {
      const res = await fetch('/api/master/jabatan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kode: newKode.trim().toUpperCase(),
          namaJabatan: newNama.trim(),
          tingkat: newTingkat,
          deskripsi: newDeskripsi.trim() || 'Jabatan struktur organisasi.',
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setErrorMsg(json.message || 'Gagal menyimpan jabatan.');
        return;
      }

      await loadJabatan();
      setNewKode('');
      setNewNama('');
      setNewDeskripsi('');
      setShowModal(false);
      showToast('Jabatan baru disimpan ke database MySQL.');
    } catch {
      setErrorMsg('Gagal menghubungi server database.');
    }
  };

  const handleDeleteJabatan = async (item: JabatanItem) => {
    try {
      const res = await fetch(`/api/master/jabatan?id=${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        await loadJabatan();
        showToast(`Jabatan "${item.namaJabatan}" dihapus dari database.`);
      } else {
        showToast(json.message || 'Gagal menghapus jabatan.');
      }
    } catch {
      showToast('Gagal menghapus jabatan.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Master Data Jabatan
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Struktur tingkatan jabatan resmi pengurus Ormas yang tersimpan di database Kesbangpol.
          </p>
        </div>

        <button
          onClick={() => {
            setErrorMsg('');
            setShowModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] transition-colors shrink-0 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>Tambah Jabatan</span>
        </button>
      </div>

      {/* Jabatan Table */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">
            <thead className="text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
              <tr>
                <th
                  onClick={() => handleSort('kode')}
                  className="py-3 px-4 sm:px-6 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Kode</span>
                    <span>{sortField === 'kode' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}</span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('namaJabatan')}
                  className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Nama Jabatan</span>
                    <span>{sortField === 'namaJabatan' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}</span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('tingkat')}
                  className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Tingkat Struktur</span>
                    <span>{sortField === 'tingkat' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}</span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('deskripsi')}
                  className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Deskripsi Tugas</span>
                    <span>{sortField === 'deskripsi' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}</span>
                  </div>
                </th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#86868B]">
                    Memuat data jabatan dari database...
                  </td>
                </tr>
              ) : (
                sorted.map((j) => (
                  <tr key={j.id} className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-3.5 px-4 sm:px-6 font-mono text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                      {j.kode}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1D1D1F] dark:text-white">{j.namaJabatan}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] rounded-full">
                        {j.tingkat}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[12px] text-[#6E6E73] dark:text-[#98989D] max-w-xs">
                      {j.deskripsi}
                    </td>
                    <td className="py-3.5 px-4">
                      <TableBadge status={j.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteJabatan(j)}
                        title={`Hapus jabatan ${j.namaJabatan}`}
                        aria-label={`Hapus jabatan ${j.namaJabatan}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 dark:hover:text-[#FF453A] dark:hover:bg-[#FF453A]/15 transition-colors cursor-pointer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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

      {/* Modal Add Jabatan */}
      <AppleModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Tambah Jabatan Baru"
        subtitle="Definisikan peran dan tingkatan struktur kepengurusan Ormas."
        maxWidth="md"
        asForm
        onSubmit={handleAddJabatan}
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Batal
            </button>
            <button type="submit" className={APPLE_MODAL_BTN_PRIMARY}>
              Simpan Jabatan
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-[#FF3B30]/10 text-[12px] font-medium text-[#D70015]">
              {errorMsg}
            </div>
          )}
          <div>
            <label className={APPLE_MODAL_LABEL}>
              Kode Jabatan <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="KETUM, BENDA, KORBID..."
              value={newKode}
              onChange={(e) => setNewKode(e.target.value)}
              className={`${APPLE_MODAL_INPUT} font-mono uppercase`}
            />
          </div>

          <div>
            <label className={APPLE_MODAL_LABEL}>
              Nama Jabatan <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Koordinator Humas"
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
              className={APPLE_MODAL_INPUT}
            />
          </div>

          <div>
            <label className={APPLE_MODAL_LABEL}>Tingkat Struktur</label>
            <select
              value={newTingkat}
              onChange={(e) => setNewTingkat(e.target.value as JabatanItem['tingkat'])}
              className={`${APPLE_MODAL_SELECT} font-medium`}
            >
              <option value="Utama">Utama</option>
              <option value="Pengurus Harian">Pengurus Harian</option>
              <option value="Pembina/Penasihat">Pembina/Penasihat</option>
              <option value="Divisi">Divisi</option>
            </select>
          </div>

          <div>
            <label className={APPLE_MODAL_LABEL}>Deskripsi Tugas</label>
            <textarea
              rows={3}
              placeholder="Deskripsi tugas dan fungsi..."
              value={newDeskripsi}
              onChange={(e) => setNewDeskripsi(e.target.value)}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>
      </AppleModal>

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
