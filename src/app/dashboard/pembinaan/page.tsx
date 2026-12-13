'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_ERROR,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_SELECT,
} from '@/components/dashboard/AppleModal';
import { PembinaanItem, RegisteredOrmas } from '@/types/dashboard';

const JENIS_LABELS: Record<PembinaanItem['jenisLayanan'], string> = {
  pembinaan: 'Pembinaan',
  konsultasi: 'Konsultasi',
  pengaduan: 'Pengaduan',
  mediasi: 'Mediasi Sengketa',
};

export default function PembinaanPelayananPage() {
  const [items, setItems] = useState<PembinaanItem[]>([]);
  const [ormasList, setOrmasList] = useState<RegisteredOrmas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [jenisFilter, setJenisFilter] = useState<'all' | PembinaanItem['jenisLayanan']>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<PembinaanItem | null>(null);
  const [tindakLanjutForm, setTindakLanjutForm] = useState({
    status: 'diproses' as PembinaanItem['status'],
    hasilKegiatan: '',
    tindakLanjut: '',
  });

  const [form, setForm] = useState({
    ormasId: '',
    namaOrmas: '',
    jenisLayanan: 'pembinaan' as PembinaanItem['jenisLayanan'],
    judulKegiatan: '',
    tanggalKegiatan: new Date().toISOString().slice(0, 10),
    lokasi: 'Kantor Bakesbangpol Kabupaten Mimika',
    narasumber: 'Tim Pembinaan Ormas Kesbangpol',
    pelapor: '',
    kontakPelapor: '',
    materiRingkas: '',
    hasilKegiatan: '',
    tindakLanjut: '',
    status: 'selesai' as PembinaanItem['status'],
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadAll = async () => {
    try {
      const [pbnRes, ormasRes] = await Promise.all([
        fetch('/api/pembinaan', { cache: 'no-store' }),
        fetch('/api/ormas', { cache: 'no-store' }),
      ]);
      const pbnJson = await pbnRes.json();
      const ormasJson = await ormasRes.json();
      if (pbnJson.success && Array.isArray(pbnJson.data)) {
        setItems(pbnJson.data as PembinaanItem[]);
      }
      if (ormasJson.success && Array.isArray(ormasJson.data)) {
        setOrmasList(ormasJson.data as RegisteredOrmas[]);
      }
    } catch (err) {
      console.error('Gagal memuat data pembinaan:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/pembinaan', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/ormas', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([pbnJson, ormasJson]) => {
        if (!active) return;
        if (pbnJson.success && Array.isArray(pbnJson.data)) {
          setItems(pbnJson.data as PembinaanItem[]);
        }
        if (ormasJson.success && Array.isArray(ormasJson.data)) {
          setOrmasList(ormasJson.data as RegisteredOrmas[]);
        }
      })
      .catch((err) => console.error('Gagal memuat data pembinaan:', err))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.judulKegiatan.trim() || !form.tanggalKegiatan) {
      setFormError('Judul kegiatan/layanan dan tanggal wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/pembinaan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!json.success) {
        setFormError(json.message || 'Gagal menyimpan catatan.');
        return;
      }

      setShowAddModal(false);
      setForm({
        ormasId: '',
        namaOrmas: '',
        jenisLayanan: 'pembinaan',
        judulKegiatan: '',
        tanggalKegiatan: new Date().toISOString().slice(0, 10),
        lokasi: 'Kantor Bakesbangpol Kabupaten Mimika',
        narasumber: 'Tim Pembinaan Ormas Kesbangpol',
        pelapor: '',
        kontakPelapor: '',
        materiRingkas: '',
        hasilKegiatan: '',
        tindakLanjut: '',
        status: 'selesai',
      });
      await loadAll();
      showToast('Catatan pembinaan / pelayanan berhasil disimpan.');
    } catch {
      setFormError('Gagal menyimpan data ke server.');
    } finally {
      setIsSaving(false);
    }
  };

  const openDetail = (item: PembinaanItem) => {
    setSelectedDetail(item);
    setTindakLanjutForm({
      status: item.status,
      hasilKegiatan: item.hasilKegiatan || '',
      tindakLanjut: item.tindakLanjut || '',
    });
  };

  const handleUpdateTindakLanjut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    try {
      const res = await fetch('/api/pembinaan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedDetail.id,
          ...tindakLanjutForm,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('Tindak lanjut pembinaan/pelayanan berhasil diperbarui.');
        setSelectedDetail(null);
        await loadAll();
      } else {
        showToast(json.message || 'Gagal memperbarui tindak lanjut.');
      }
    } catch {
      showToast('Gagal memperbarui tindak lanjut.');
    }
  };

  const counts = useMemo(() => {
    return {
      total: items.length,
      pembinaan: items.filter((i) => i.jenisLayanan === 'pembinaan').length,
      konsultasi: items.filter((i) => i.jenisLayanan === 'konsultasi').length,
      pengaduan: items.filter((i) => i.jenisLayanan === 'pengaduan').length,
      mediasi: items.filter((i) => i.jenisLayanan === 'mediasi').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter((i) => {
      if (jenisFilter !== 'all' && i.jenisLayanan !== jenisFilter) return false;
      if (!q) return true;
      return (
        i.judulKegiatan.toLowerCase().includes(q) ||
        i.namaOrmas.toLowerCase().includes(q) ||
        (i.materiRingkas || '').toLowerCase().includes(q)
      );
    });
  }, [items, jenisFilter, searchTerm]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
            Pembinaan &amp; Layanan
          </h1>
          <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
            Riwayat pembinaan, konsultasi, pengaduan, dan mediasi Ormas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/dashboard/cetak?template=pembinaan"
            className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors"
          >
            Cetak Riwayat
          </Link>
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setShowAddModal(true);
            }}
            className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] text-white transition-colors cursor-pointer"
          >
            + Catat Layanan
          </button>
        </div>
      </div>

      {/* Filter Toolbar with Inline Counts */}
      <div className="p-3.5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `Semua (${counts.total})` },
            { id: 'pembinaan', label: `Pembinaan (${counts.pembinaan})` },
            { id: 'konsultasi', label: `Konsultasi (${counts.konsultasi})` },
            { id: 'pengaduan', label: `Pengaduan (${counts.pengaduan})` },
            { id: 'mediasi', label: `Mediasi (${counts.mediasi})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setJenisFilter(tab.id as 'all' | PembinaanItem['jenisLayanan'])}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                jenisFilter === tab.id
                  ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.07] text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Cari judul atau nama Ormas..."
          className="w-full sm:w-64 px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:border-[#0071E3] outline-none"
        />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className="text-[#86868B] uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06]">
              <tr>
                <th className="py-3 px-5 font-medium">Layanan &amp; Topik</th>
                <th className="py-3 px-4 font-medium">Organisasi</th>
                <th className="py-3 px-4 font-medium">Tanggal &amp; Tempat</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#86868B]">
                    Memuat riwayat pembinaan &amp; pelayanan...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#86868B]">
                    Belum ada riwayat pembinaan, konsultasi, atau pengaduan.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => openDetail(item)}
                    className="hover:bg-[#F5F5F7]/60 dark:hover:bg-white/[0.03] cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <span className="inline-block text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-[#0071E3]/10 text-[#0071E3] dark:text-[#0A84FF] mb-1">
                        {JENIS_LABELS[item.jenisLayanan] || item.jenisLayanan}
                      </span>
                      <p className="font-medium text-[#1D1D1F] dark:text-white">{item.judulKegiatan}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[12.5px]">{item.namaOrmas}</td>
                    <td className="py-3.5 px-4 text-[12px]">
                      <p className="font-mono">{item.tanggalKegiatan}</p>
                      <p className="text-[#86868B] truncate max-w-[200px]">{item.lokasi || '-'}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <TableBadge
                        status={
                          item.status === 'selesai'
                            ? 'disetujui'
                            : item.status === 'diproses'
                            ? 'proses'
                            : 'menunggu'
                        }
                        label={item.status === 'selesai' ? 'Selesai' : item.status === 'diproses' ? 'Diproses' : 'Diajukan'}
                      />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(item);
                        }}
                        title={`Tindak lanjut ${item.judulKegiatan}`}
                        aria-label={`Tindak lanjut ${item.judulKegiatan}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/10 dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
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

      {/* Modal Catat Pembinaan / Pelayanan */}
      <AppleModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Catat Pembinaan / Pelayanan Ormas"
        subtitle="Dokumentasikan kegiatan pembinaan, konsultasi, pengaduan, atau mediasi sengketa."
        maxWidth="lg"
        asForm
        onSubmit={handleCreate}
        footer={
          <>
            <button type="button" onClick={() => setShowAddModal(false)} className={APPLE_MODAL_BTN_SECONDARY}>
              Batal
            </button>
            <button type="submit" disabled={isSaving} className={APPLE_MODAL_BTN_PRIMARY}>
              {isSaving ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </>
        }
      >
        {formError && <div className={APPLE_MODAL_ERROR}>{formError}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Jenis Layanan</label>
            <select
              value={form.jenisLayanan}
              onChange={(e) => {
                const nextJenis = e.target.value as PembinaanItem['jenisLayanan'];
                setForm({
                  ...form,
                  jenisLayanan: nextJenis,
                  status: nextJenis === 'pembinaan' ? 'selesai' : 'diajukan',
                });
              }}
              className={APPLE_MODAL_SELECT}
            >
              <option value="pembinaan">Pembinaan Ormas</option>
              <option value="konsultasi">Permohonan Konsultasi</option>
              <option value="pengaduan">Pengaduan Permasalahan</option>
              <option value="mediasi">Fasilitasi Mediasi Sengketa</option>
            </select>
          </div>

          <div>
            <label className={APPLE_MODAL_LABEL}>Ormas Terkait (Opsional untuk Lintas Ormas)</label>
            <select
              value={form.ormasId}
              onChange={(e) => setForm({ ...form, ormasId: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              <option value="">Umum / Lintas Ormas</option>
              {ormasList.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.namaOrmas}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="sm:col-span-2">
            <label className={APPLE_MODAL_LABEL}>
              Judul Kegiatan / Topik Layanan <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.judulKegiatan}
              onChange={(e) => setForm({ ...form, judulKegiatan: e.target.value })}
              placeholder="Contoh: Sosialisasi Tertib Administrasi Ormas 2026"
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Tanggal</label>
            <input
              type="date"
              required
              value={form.tanggalKegiatan}
              onChange={(e) => setForm({ ...form, tanggalKegiatan: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Lokasi / Tempat</label>
            <input
              type="text"
              value={form.lokasi}
              onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Narasumber / Petugas</label>
            <input
              type="text"
              value={form.narasumber}
              onChange={(e) => setForm({ ...form, narasumber: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>

        <div>
          <label className={APPLE_MODAL_LABEL}>Materi / Uraian Permohonan</label>
          <textarea
            rows={2}
            value={form.materiRingkas}
            onChange={(e) => setForm({ ...form, materiRingkas: e.target.value })}
            placeholder="Materi pembinaan atau inti pengaduan/konsultasi"
            className={`${APPLE_MODAL_INPUT} resize-none`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Hasil Kegiatan / Catatan Awal</label>
            <input
              type="text"
              value={form.hasilKegiatan}
              onChange={(e) => setForm({ ...form, hasilKegiatan: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Rekomendasi Tindak Lanjut</label>
            <input
              type="text"
              value={form.tindakLanjut}
              onChange={(e) => setForm({ ...form, tindakLanjut: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>
      </AppleModal>

      {/* Detail & Tindak Lanjut Modal */}
      <AppleModal
        isOpen={Boolean(selectedDetail)}
        onClose={() => setSelectedDetail(null)}
        title={selectedDetail?.judulKegiatan || 'Detail Layanan'}
        subtitle={`${selectedDetail ? JENIS_LABELS[selectedDetail.jenisLayanan] : ''} · ${selectedDetail?.namaOrmas || ''}`}
        maxWidth="md"
        asForm
        onSubmit={handleUpdateTindakLanjut}
        footer={
          <>
            <button type="button" onClick={() => setSelectedDetail(null)} className={APPLE_MODAL_BTN_SECONDARY}>
              Tutup
            </button>
            <button type="submit" className={APPLE_MODAL_BTN_PRIMARY}>
              Simpan Tindak Lanjut
            </button>
          </>
        }
      >
        {selectedDetail && (
          <div className="space-y-3.5 text-[13px]">
            <div className="bg-[#F5F5F7] dark:bg-white/[0.06] rounded-xl p-3.5 space-y-1">
              <p className="text-[11px] text-[#86868B]">Tanggal &amp; Petugas/Pelapor</p>
              <p className="font-medium">
                {selectedDetail.tanggalKegiatan} &middot; {selectedDetail.narasumber || selectedDetail.pelapor || 'Petugas'}
              </p>
              {selectedDetail.materiRingkas && (
                <p className="text-[12px] text-[#424245] dark:text-[#D1D1D6] pt-1">
                  {selectedDetail.materiRingkas}
                </p>
              )}
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Status Tindak Lanjut</label>
              <select
                value={tindakLanjutForm.status}
                onChange={(e) =>
                  setTindakLanjutForm({ ...tindakLanjutForm, status: e.target.value as PembinaanItem['status'] })
                }
                className={APPLE_MODAL_SELECT}
              >
                <option value="diajukan">Diajukan</option>
                <option value="diproses">Sedang Diproses / Mediasi</option>
                <option value="selesai">Selesai</option>
              </select>
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Hasil Kegiatan / Penyelesaian</label>
              <textarea
                rows={2}
                value={tindakLanjutForm.hasilKegiatan}
                onChange={(e) => setTindakLanjutForm({ ...tindakLanjutForm, hasilKegiatan: e.target.value })}
                className={`${APPLE_MODAL_INPUT} resize-none`}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Rekomendasi Tindak Lanjut</label>
              <input
                type="text"
                value={tindakLanjutForm.tindakLanjut}
                onChange={(e) => setTindakLanjutForm({ ...tindakLanjutForm, tindakLanjut: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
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
