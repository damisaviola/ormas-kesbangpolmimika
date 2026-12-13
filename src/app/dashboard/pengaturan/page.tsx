'use client';

import React, { useEffect, useState } from 'react';
import { AppSettingsData } from '@/types/dashboard';
import { canManageUsersAndSettings, getRoleDisplayName } from '@/lib/menosidak';

interface ActivityLogRow {
  id: string;
  namaOrmas: string | null;
  userEmail: string | null;
  aktivitas: string;
  pesan: string;
  oleh: string;
  createdAt: string;
}

export default function PengaturanDanBackupPage() {
  const [activeTab, setActiveTab] = useState<'config' | 'logs' | 'backup'>('config');
  const [settings, setSettings] = useState<AppSettingsData>({
    id: 'default',
    namaInstansi: 'Badan Kesatuan Bangsa dan Politik Kabupaten Mimika',
    alamatKantor: 'Kantor Bakesbangpol Kabupaten Mimika, Papua Tengah',
    teleponKontak: '',
    emailLayanan: 'kesbangpol@mimikakab.go.id',
    jamLayanan: 'Senin–Jumat, 08.00–16.00 WIT',
    namaKepalaBadan: 'Kepala Badan Kesbangpol Kabupaten Mimika',
    nipKepalaBadan: '19850423 201001 1 002',
    jabatanPenandatangan: 'Kepala Badan Kesatuan Bangsa dan Politik',
    batasPengingatHari: 60,
    batasPemutakhiranHari: 180,
  });
  const [logs, setLogs] = useState<ActivityLogRow[]>([]);
  const [currentUser, setCurrentUser] = useState<{ nama?: string; role?: string }>({
    nama: 'Administrator Utama',
    role: 'superadmin',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/pengaturan', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/aktivitas', { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([setJson, logJson]) => {
        if (!active) return;
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('kesbangpol_user');
            if (raw) setCurrentUser(JSON.parse(raw));
          } catch {
            // Abaikan
          }
        }
        if (setJson.success && setJson.data) {
          setSettings(setJson.data as AppSettingsData);
        }
        if (logJson.success && Array.isArray(logJson.data)) {
          setLogs(logJson.data as ActivityLogRow[]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const canAdminConfigure = canManageUsersAndSettings(currentUser?.role);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await fetch('/api/pengaturan', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...settings, updatedBy: currentUser?.nama || 'Admin Aplikasi' }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('Konfigurasi aplikasi, kontak resmi, dan pejabat penandatangan tersimpan.');
      } else {
        showToast(json.message || 'Gagal menyimpan pengaturan.');
      }
    } catch {
      showToast('Gagal menghubungkan ke server pengaturan.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    const role = encodeURIComponent(currentUser?.role || 'superadmin');
    const link = document.createElement('a');
    link.href = `/api/backup?role=${role}`;
    link.download = `Backup_MENOSIDAK_KANDA_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('Mengunduh arsip pencadangan database JSON...');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
            Pengaturan Aplikasi
          </h1>
          <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
            Kontak layanan, penandatangan dokumen, log aktivitas, dan pencadangan data.
          </p>
        </div>

        <span className="inline-flex items-center px-3 py-1 rounded-full text-[11.5px] font-medium bg-[#0071E3]/10 text-[#0071E3] self-start sm:self-auto">
          {getRoleDisplayName(currentUser?.role)}
        </span>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] text-[12px]">
        {[
          { id: 'config', label: 'Konfigurasi' },
          { id: 'logs', label: `Log Aktivitas (${logs.length})` },
          { id: 'backup', label: 'Backup' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as 'config' | 'logs' | 'backup')}
            className={`px-3.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#0071E3] text-white'
                : 'text-[#6E6E73] dark:text-[#98989D]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'config' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 space-y-5"
        >
          {isLoading ? (
            <p className="text-[13px] text-[#86868B]">Memuat konfigurasi aplikasi...</p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Nama Instansi Resmi
                  </label>
                  <input
                    type="text"
                    value={settings.namaInstansi}
                    onChange={(e) => setSettings({ ...settings, namaInstansi: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Alamat Kantor
                  </label>
                  <input
                    type="text"
                    value={settings.alamatKantor}
                    onChange={(e) => setSettings({ ...settings, alamatKantor: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Nomor Telepon Layanan (Footer &amp; KOP)
                  </label>
                  <input
                    type="text"
                    placeholder="Kosongkan jika belum diatur (tampil pesan konfigurasi)"
                    value={settings.teleponKontak}
                    onChange={(e) => setSettings({ ...settings, teleponKontak: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Email Layanan Resmi
                  </label>
                  <input
                    type="email"
                    value={settings.emailLayanan}
                    onChange={(e) => setSettings({ ...settings, emailLayanan: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Jam Pelayanan
                  </label>
                  <input
                    type="text"
                    value={settings.jamLayanan}
                    onChange={(e) => setSettings({ ...settings, jamLayanan: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Jabatan Penandatangan Dokumen Cetak
                  </label>
                  <input
                    type="text"
                    value={settings.jabatanPenandatangan}
                    onChange={(e) =>
                      setSettings({ ...settings, jabatanPenandatangan: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Nama Kepala Badan / Penandatangan
                  </label>
                  <input
                    type="text"
                    value={settings.namaKepalaBadan}
                    onChange={(e) => setSettings({ ...settings, namaKepalaBadan: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    NIP Penandatangan
                  </label>
                  <input
                    type="text"
                    value={settings.nipKepalaBadan}
                    onChange={(e) => setSettings({ ...settings, nipKepalaBadan: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Ambang Pengingat Masa Berlaku (Hari sebelum kedaluwarsa)
                  </label>
                  <input
                    type="number"
                    min={7}
                    max={365}
                    value={settings.batasPengingatHari}
                    onChange={(e) =>
                      setSettings({ ...settings, batasPengingatHari: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
                    Periode Wajib Pemutakhiran Data (Hari)
                  </label>
                  <input
                    type="number"
                    min={30}
                    max={730}
                    value={settings.batasPemutakhiranHari}
                    onChange={(e) =>
                      setSettings({ ...settings, batasPemutakhiranHari: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving || !canAdminConfigure}
                  className="px-6 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Konfigurasi'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {activeTab === 'logs' && (
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="text-[#86868B] uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06]">
                <tr>
                  <th className="py-3 px-5 font-medium">Waktu</th>
                  <th className="py-3 px-4 font-medium">Aktivitas</th>
                  <th className="py-3 px-4 font-medium">Ormas / Konteks</th>
                  <th className="py-3 px-5 font-medium">Pelaksana</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-[#86868B]">
                      Belum ada catatan aktivitas pengguna.
                    </td>
                  </tr>
                ) : (
                  logs.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F5F5F7]/60 dark:hover:bg-white/[0.03]">
                      <td className="py-3 px-5 text-[12px] text-[#6E6E73] whitespace-nowrap">
                        {new Date(row.createdAt).toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#1D1D1F] dark:text-white">{row.aktivitas}</p>
                        <p className="text-[11.5px] text-[#6E6E73] mt-0.5">{row.pesan}</p>
                      </td>
                      <td className="py-3 px-4 text-[12px] text-[#6E6E73]">
                        {row.namaOrmas || row.userEmail || '-'}
                      </td>
                      <td className="py-3 px-5 text-[12px] font-medium">{row.oleh}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'backup' && (
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-6 space-y-4 w-full">
          <div>
            <h2 className="text-[17px] font-semibold text-[#1D1D1F] dark:text-white">
              Pencadangan Data Basis Data (Full Snapshot)
            </h2>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1 leading-relaxed">
              Unduh salinan lengkap seluruh data Ormas, pengurus, dokumen persyaratan, pengajuan pendaftaran, monitoring lapangan, riwayat pembinaan, log cetak, dan konfigurasi sistem dalam format JSON terstruktur.
            </p>
          </div>

          <div className="rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] p-4 text-[12px] text-[#6E6E73] space-y-1">
            <p className="font-medium text-[#1D1D1F] dark:text-white">Kebijakan Keamanan Backup:</p>
            <p>1. Hanya Admin Aplikasi &amp; Kepala Badan yang dapat mengunduh cadangan penuh.</p>
            <p>2. Kata sandi akun tidak diekspor dalam arsip JSON pencadangan.</p>
          </div>

          <button
            type="button"
            disabled={!canAdminConfigure}
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium disabled:opacity-50 transition-colors cursor-pointer"
          >
            Unduh Backup Database (.JSON)
          </button>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
