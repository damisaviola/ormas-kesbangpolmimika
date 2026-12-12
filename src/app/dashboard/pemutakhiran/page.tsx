'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_SELECT,
} from '@/components/dashboard/AppleModal';
import { RegisteredOrmas } from '@/types/dashboard';
import { evaluatePemutakhiranStatus, PemutakhiranAlert } from '@/lib/menosidak';
import { createNotification } from '@/services/notificationService';

type FilterKind = 'needs_action' | 'skt_kadaluarsa' | 'skt_segera_habis' | 'dokumen_kurang' | 'data_usang' | 'all';

interface EvaluatedOrmasRow {
  ormas: RegisteredOrmas;
  alerts: PemutakhiranAlert[];
  needsAction: boolean;
  daysUntilExpiry: number | null;
  daysSinceUpdate: number;
}

export default function PemutakhiranDataPage() {
  const [ormasList, setOrmasList] = useState<RegisteredOrmas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reminderDays, setReminderDays] = useState(60);
  const [staleDays, setStaleDays] = useState(180);
  const [filterKind, setFilterKind] = useState<FilterKind>('needs_action');
  const [searchTerm, setSearchTerm] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const [editingOrmas, setEditingOrmas] = useState<RegisteredOrmas | null>(null);
  const [editForm, setEditForm] = useState({
    alamat: '',
    telepon: '',
    email: '',
    masaBerlakuSkt: '',
    statusSkt: 'Aktif',
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadData = async () => {
    try {
      const [ormasRes, settingsRes] = await Promise.all([
        fetch('/api/ormas', { cache: 'no-store' }),
        fetch('/api/pengaturan', { cache: 'no-store' }),
      ]);
      const ormasJson = await ormasRes.json();
      const settingsJson = await settingsRes.json();

      if (ormasJson.success && Array.isArray(ormasJson.data)) {
        setOrmasList(ormasJson.data as RegisteredOrmas[]);
      }
      if (settingsJson.success && settingsJson.data) {
        setReminderDays(Number(settingsJson.data.batasPengingatHari || 60));
        setStaleDays(Number(settingsJson.data.batasPemutakhiranHari || 180));
      }
    } catch (err) {
      console.error('Gagal memuat data pemutakhiran:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/ormas', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/pengaturan', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([ormasJson, settingsJson]) => {
        if (!active) return;
        if (ormasJson.success && Array.isArray(ormasJson.data)) {
          setOrmasList(ormasJson.data as RegisteredOrmas[]);
        }
        if (settingsJson.success && settingsJson.data) {
          setReminderDays(Number(settingsJson.data.batasPengingatHari || 60));
          setStaleDays(Number(settingsJson.data.batasPemutakhiranHari || 180));
        }
      })
      .catch((err) => console.error('Gagal memuat data pemutakhiran:', err))
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const evaluatedRows = useMemo<EvaluatedOrmasRow[]>(() => {
    return ormasList.map((ormas) => {
      const evaluation = evaluatePemutakhiranStatus({
        statusSkt: ormas.statusSkt || ormas.statusSk,
        masaBerlakuSkt: ormas.masaBerlakuSkt || ormas.tanggalBerlaku,
        alamatSekretariat: ormas.alamatSekretariatMurni || ormas.alamat,
        kelengkapanPersen: ormas.kelengkapanPersen ?? 0,
        updatedAt: ormas.updatedAt,
        batasPengingatHari: reminderDays,
        batasPemutakhiranHari: staleDays,
      });

      return {
        ormas,
        ...evaluation,
      };
    });
  }, [ormasList, reminderDays, staleDays]);

  const counts = useMemo(() => {
    let needsAction = 0;
    let expired = 0;
    let expiringSoon = 0;
    let incomplete = 0;

    for (const row of evaluatedRows) {
      if (row.needsAction) needsAction++;
      if (row.alerts.some((a) => a.kode === 'skt_kadaluarsa')) expired++;
      if (row.alerts.some((a) => a.kode === 'skt_segera_habis')) expiringSoon++;
      if (row.alerts.some((a) => a.kode === 'dokumen_kurang')) incomplete++;
    }

    return { needsAction, expired, expiringSoon, incomplete };
  }, [evaluatedRows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return evaluatedRows.filter((row) => {
      if (filterKind === 'needs_action' && !row.needsAction) return false;
      if (
        filterKind !== 'all' &&
        filterKind !== 'needs_action' &&
        !row.alerts.some((a) => a.kode === filterKind)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        row.ormas.namaOrmas.toLowerCase().includes(q) ||
        (row.ormas.distrik || '').toLowerCase().includes(q) ||
        row.ormas.ketuaUmum.toLowerCase().includes(q)
      );
    });
  }, [evaluatedRows, filterKind, searchTerm]);

  const handleSendReminder = async (row: EvaluatedOrmasRow) => {
    setSendingId(row.ormas.id);
    try {
      const summaryAlert = row.alerts.map((a) => a.label).join('; ') || 'Pemutakhiran berkala data Ormas';
      await createNotification({
        title: `Pengingat Pemutakhiran: ${row.ormas.namaOrmas}`,
        message: `Mohon segera memutakhirkan data organisasi (${summaryAlert}).`,
        type: row.alerts.some((a) => a.severity === 'critical') ? 'warning' : 'info',
        category: 'sistem',
        sender: 'Sistem MENOSIDAK KANDA',
        recipientRole: 'ormas',
        targetOrmas: row.ormas.namaOrmas,
        targetEmail: row.ormas.email !== '-' ? row.ormas.email : undefined,
        link: '/dashboard-ormas/organisasi',
      });
      showToast(`Notifikasi pengingat terkirim untuk "${row.ormas.namaOrmas}".`);
    } catch {
      showToast('Gagal mengirim notifikasi pengingat.');
    } finally {
      setSendingId(null);
    }
  };

  const openQuickEdit = (ormas: RegisteredOrmas) => {
    setEditingOrmas(ormas);
    setEditForm({
      alamat: ormas.alamatSekretariatMurni || ormas.alamat || '',
      telepon: ormas.telepon === '-' ? '' : ormas.telepon,
      email: ormas.email === '-' ? '' : ormas.email,
      masaBerlakuSkt: ormas.masaBerlakuSkt && ormas.masaBerlakuSkt !== '-' ? ormas.masaBerlakuSkt : '',
      statusSkt: ormas.statusSkt || ormas.statusSk || 'Aktif',
    });
  };

  const handleSaveQuickUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrmas) return;
    setIsSavingEdit(true);
    try {
      const res = await fetch('/api/ormas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingOrmas.id,
          alamatSekretariat: editForm.alamat,
          telepon: editForm.telepon,
          email: editForm.email,
          masaBerlakuSkt: editForm.masaBerlakuSkt,
          statusSkt: editForm.statusSkt,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Data pemutakhiran "${editingOrmas.namaOrmas}" disimpan.`);
        setEditingOrmas(null);
        await loadData();
      } else {
        showToast(json.message || 'Gagal memperbarui data Ormas.');
      }
    } catch {
      showToast('Terjadi kesalahan saat menyimpan pemutakhiran.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
            Pemutakhiran Data
          </h1>
          <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
            Pantau izin terdaftar yang kedaluwarsa ({reminderDays} hari) dan kelengkapan berkas Ormas.
          </p>
        </div>

        <Link
          href="/dashboard/pengaturan"
          className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-white dark:bg-[#1C1C1E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors self-start sm:self-auto"
        >
          Pengaturan Ambang
        </Link>
      </div>

      {/* Filter Toolbar with Inline Counts */}
      <div className="p-3.5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'needs_action', label: `Perlu Tindakan (${counts.needsAction})` },
            { id: 'skt_kadaluarsa', label: `Kedaluwarsa (${counts.expired})` },
            { id: 'skt_segera_habis', label: `Segera Habis (${counts.expiringSoon})` },
            { id: 'dokumen_kurang', label: `Berkas Kurang (${counts.incomplete})` },
            { id: 'data_usang', label: 'Data Usang' },
            { id: 'all', label: `Semua (${ormasList.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id as FilterKind)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                filterKind === tab.id
                  ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                  : 'bg-[#F5F5F7] dark:bg-white/[0.07] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F]'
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
          placeholder="Cari Ormas atau distrik..."
          className="w-full md:w-64 px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3] outline-none text-[#1D1D1F] dark:text-white"
        />
      </div>

      {/* Data Table */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead className="text-[#86868B] uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06]">
              <tr>
                <th className="py-3 px-5 font-medium">Organisasi</th>
                <th className="py-3 px-4 font-medium">Status Terdaftar</th>
                <th className="py-3 px-4 font-medium">Skor Data</th>
                <th className="py-3 px-4 font-medium">Peringatan / Keterangan</th>
                <th className="py-3 px-5 text-right font-medium">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#86868B] text-[13px]">
                    Memeriksa status pemutakhiran data Ormas...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#86868B] text-[13px]">
                    Tidak ada organisasi pada kategori pemutakhiran ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const skor = row.ormas.kelengkapanPersen ?? 0;
                  return (
                    <tr key={row.ormas.id} className="hover:bg-[#F5F5F7]/60 dark:hover:bg-white/[0.03]">
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#1D1D1F] dark:text-white">{row.ormas.namaOrmas}</p>
                        <p className="text-[11px] text-[#86868B] mt-0.5">
                          Distrik {row.ormas.distrik || 'Mimika Baru'} &middot; Masa Berlaku: {row.ormas.tanggalBerlaku}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <TableBadge status={row.ormas.statusSk} />
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[12px]">
                        <span
                          className={
                            skor >= 80
                              ? 'text-[#1D8A38] dark:text-[#30D158]'
                              : skor >= 50
                              ? 'text-[#B26A00] dark:text-[#FFB340]'
                              : 'text-[#D70015] dark:text-[#FF6961]'
                          }
                        >
                          {skor}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {row.alerts.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {row.alerts.map((a) => (
                              <span
                                key={a.kode}
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                  a.severity === 'critical'
                                    ? 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
                                    : a.severity === 'warning'
                                    ? 'bg-[#FF9F0A]/15 text-[#B26A00] dark:text-[#FFB340]'
                                    : 'bg-[#0071E3]/10 text-[#0071E3] dark:text-[#0A84FF]'
                                }`}
                              >
                                {a.label}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11.5px] text-[#1D8A38] dark:text-[#30D158]">
                            Mutakhir &amp; Lengkap
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openQuickEdit(row.ormas)}
                          className="px-3 py-1 rounded-full text-[11.5px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white hover:bg-black/[0.08] transition-colors cursor-pointer"
                        >
                          Mutakhirkan
                        </button>
                        <button
                          type="button"
                          disabled={sendingId === row.ormas.id}
                          onClick={() => handleSendReminder(row)}
                          className="px-3 py-1 rounded-full text-[11.5px] font-medium bg-[#0071E3] text-white hover:bg-[#0077ED] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          {sendingId === row.ormas.id ? 'Mengirim...' : 'Kirim Pengingat'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Update Modal */}
      <AppleModal
        isOpen={Boolean(editingOrmas)}
        onClose={() => setEditingOrmas(null)}
        title="Pemutakhiran Cepat Data Ormas"
        subtitle={editingOrmas?.namaOrmas}
        maxWidth="md"
        asForm
        onSubmit={handleSaveQuickUpdate}
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingOrmas(null)}
              className={APPLE_MODAL_BTN_SECONDARY}
            >
              Batal
            </button>
            <button type="submit" disabled={isSavingEdit} className={APPLE_MODAL_BTN_PRIMARY}>
              {isSavingEdit ? 'Menyimpan...' : 'Simpan Pemutakhiran'}
            </button>
          </>
        }
      >
        <div>
          <label className={APPLE_MODAL_LABEL}>Alamat Sekretariat</label>
          <input
            type="text"
            value={editForm.alamat}
            onChange={(e) => setEditForm({ ...editForm, alamat: e.target.value })}
            className={APPLE_MODAL_INPUT}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Telepon / WhatsApp</label>
            <input
              type="text"
              value={editForm.telepon}
              onChange={(e) => setEditForm({ ...editForm, telepon: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Email Resmi</label>
            <input
              type="email"
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={APPLE_MODAL_LABEL}>Masa Berlaku</label>
            <input
              type="text"
              placeholder="Contoh: 31 Desember 2028"
              value={editForm.masaBerlakuSkt}
              onChange={(e) => setEditForm({ ...editForm, masaBerlakuSkt: e.target.value })}
              className={APPLE_MODAL_INPUT}
            />
          </div>
          <div>
            <label className={APPLE_MODAL_LABEL}>Status Terdaftar</label>
            <select
              value={editForm.statusSkt}
              onChange={(e) => setEditForm({ ...editForm, statusSkt: e.target.value })}
              className={APPLE_MODAL_SELECT}
            >
              <option value="Aktif">Aktif</option>
              <option value="Proses Perpanjangan">Proses Perpanjangan</option>
              <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
              <option value="Kadaluarsa">Kadaluarsa</option>
            </select>
          </div>
        </div>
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
