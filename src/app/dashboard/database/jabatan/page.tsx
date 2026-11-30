'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import TableBadge from '@/components/dashboard/TableBadge';
import { INITIAL_JABATAN } from '@/data/dashboard-data';
import { JabatanItem } from '@/types/dashboard';

export default function DatabaseJabatanPage() {
  const [jabatanList, setJabatanList] = useState<JabatanItem[]>(INITIAL_JABATAN);
  const [showModal, setShowModal] = useState(false);
  const [newKode, setNewKode] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newTingkat, setNewTingkat] = useState<'Utama' | 'Pengurus Harian' | 'Pembina/Penasihat' | 'Divisi'>('Pengurus Harian');
  const [newDeskripsi, setNewDeskripsi] = useState('');

  const [sortField, setSortField] = useState<keyof JabatanItem>('namaJabatan');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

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

  const handleAddJabatan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNama || !newKode) return;

    const item: JabatanItem = {
      id: `JBT-00${jabatanList.length + 1}`,
      kode: newKode.toUpperCase(),
      namaJabatan: newNama,
      tingkat: newTingkat,
      deskripsi: newDeskripsi || 'Jabatan struktur organisasi.',
      status: 'aktif',
    };

    setJabatanList([...jabatanList, item]);
    setNewKode('');
    setNewNama('');
    setNewDeskripsi('');
    setShowModal(false);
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
            Struktur tingkatan jabatan resmi pengurus Ormas yang terdaftar di Kesbangpol.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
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
                    <span>
                      {sortField === 'kode' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('namaJabatan')}
                  className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Nama Jabatan</span>
                    <span>
                      {sortField === 'namaJabatan' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('tingkat')}
                  className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Tingkat Struktur</span>
                    <span>
                      {sortField === 'tingkat' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th
                  onClick={() => handleSort('deskripsi')}
                  className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors group font-medium"
                >
                  <div className="flex items-center gap-1">
                    <span>Deskripsi Tugas</span>
                    <span>
                      {sortField === 'deskripsi' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </div>
                </th>
                <th className="py-3 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {sorted.map((j) => (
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
                  <td className="py-3.5 px-4 text-[12px] text-[#6E6E73] dark:text-[#98989D] max-w-xs">{j.deskripsi}</td>
                  <td className="py-3.5 px-4">
                    <TableBadge status={j.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add Jabatan */}
      {showModal && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 overflow-y-auto modal-backdrop"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleAddJabatan}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl max-w-md w-full shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-black/[0.08] dark:border-white/[0.1] my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card"
          >
            <div className="px-5 py-4 flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06] shrink-0">
              <h3 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">Tambah Jabatan Baru</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">Kode Jabatan</label>
                <input
                  type="text"
                  required
                  placeholder="KETUM, BENDA, KORBID..."
                  value={newKode}
                  onChange={(e) => setNewKode(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none font-mono uppercase text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">Nama Jabatan</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Koordinator Humas"
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">Tingkat Struktur</label>
                <select
                  value={newTingkat}
                  onChange={(e) => setNewTingkat(e.target.value as any)}
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl font-medium outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20"
                >
                  <option value="Utama">Utama</option>
                  <option value="Pengurus Harian">Pengurus Harian</option>
                  <option value="Pembina/Penasihat">Pembina/Penasihat</option>
                  <option value="Divisi">Divisi</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1">Deskripsi Tugas</label>
                <textarea
                  rows={3}
                  placeholder="Deskripsi tugas dan fungsi..."
                  value={newDeskripsi}
                  onChange={(e) => setNewDeskripsi(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl outline-none text-[#1D1D1F] dark:text-white focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#FBFBFD] dark:bg-white/[0.02] border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-full sm:w-auto px-4 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] border border-black/[0.08] dark:border-white/[0.1] rounded-full text-center cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="w-full sm:w-auto px-5 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] rounded-full text-center cursor-pointer"
              >
                Simpan Jabatan
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
}
