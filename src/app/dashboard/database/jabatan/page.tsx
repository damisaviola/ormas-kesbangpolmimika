'use client';

import React, { useState } from 'react';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppleModal,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_SELECT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
} from '@/components/dashboard/AppleModal';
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
    </div>
  );
}
