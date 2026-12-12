'use client';

import React, { useState, useEffect, useCallback } from 'react';
import TableBadge from '@/components/dashboard/TableBadge';
import {
  AppleModal,
  AppleConfirmModal,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_SELECT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_ERROR,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_GROUP,
} from '@/components/dashboard/AppleModal';
import PenggunaLoading from '@/app/dashboard/database/pengguna/loading';
import { UserAccount } from '@/types/dashboard';
import { getRoleDisplayName, isKesbangpolStaffRole } from '@/lib/menosidak';
import { exportToCsv, printReportPdf } from '@/utils/exportUtils';

export default function DatabasePenggunaPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [activeTab, setActiveTab] = useState<'admin' | 'ormas' | 'semua'>('admin');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addAccountType, setAddAccountType] = useState<'admin' | 'ormas'>('admin');
  const [selectedUserForDetail, setSelectedUserForDetail] = useState<UserAccount | null>(null);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<UserAccount | null>(null);
  const [selectedUserForDelete, setSelectedUserForDelete] = useState<UserAccount | null>(null);

  // Feedback Notification & Form Errors
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // New user form state
  const [newUser, setNewUser] = useState<{
    nama: string;
    email: string;
    nip: string;
    role: string;
    instansi: string;
    namaOrmas: string;
    singkatan: string;
    telepon: string;
    password: string;
    confirmPassword: string;
  }>({
    nama: '',
    email: '',
    nip: '',
    role: 'superadmin',
    instansi: 'Badan Kesbangpol Kabupaten Mimika',
    namaOrmas: '',
    singkatan: '',
    telepon: '',
    password: '',
    confirmPassword: '',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/pengguna', { cache: 'no-store' });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setUsers(json.data);
      }
    } catch (err) {
      console.warn('Gagal memuat pengguna dari database:', err);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function fetchInitialUsers() {
      try {
        const res = await fetch('/api/pengguna', { cache: 'no-store' });
        const json = await res.json();
        if (isMounted && json.success && Array.isArray(json.data)) {
          setUsers(json.data);
        }
      } catch (err) {
        console.warn('Gagal memuat pengguna dari database:', err);
      } finally {
        if (isMounted) {
          if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const q = params.get('search') || params.get('q');
            if (q) {
              setSearchTerm(q);
              setActiveTab('semua');
            }
          }
          setIsLoading(false);
        }
      }
    }

    fetchInitialUsers();

    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return <PenggunaLoading />;
  }

  // Helper untuk menentukan apakah akun adalah Staff Kesbangpol (4 peran internal + legacy)
  const isAdminAccount = (u: UserAccount) => {
    return (
      u.userType === 'admin' ||
      isKesbangpolStaffRole(u.rawRole) ||
      isKesbangpolStaffRole(u.role) ||
      u.email.toLowerCase().includes('kesbangpol')
    );
  };

  // Filter lists based on role type
  const adminUsers = users.filter((u) => isAdminAccount(u));
  const ormasUsers = users.filter((u) => !isAdminAccount(u));

  // Filter function by search term and status
  const filterList = (list: UserAccount[]) => {
    return list.filter((u) => {
      const search = searchTerm.toLowerCase();
      const matchesSearch =
        u.nama.toLowerCase().includes(search) ||
        u.email.toLowerCase().includes(search) ||
        (u.nip && u.nip.toLowerCase().includes(search)) ||
        (u.ormasNama && u.ormasNama.toLowerCase().includes(search)) ||
        (u.singkatan && u.singkatan.toLowerCase().includes(search)) ||
        (u.nomorTiket && u.nomorTiket.toLowerCase().includes(search)) ||
        (u.instansi && u.instansi.toLowerCase().includes(search));

      const matchesStatus = statusFilter === 'all' || u.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  };

  const filteredAdminUsers = filterList(adminUsers);
  const filteredOrmasUsers = filterList(ormasUsers);

  // Metrics
  const totalCount = users.length;
  const adminCount = adminUsers.length;
  const ormasCount = ormasUsers.length;
  const activeCount = users.filter((u) => u.status === 'aktif').length;

  // Handle Export CSV
  const handleExportCsv = () => {
    const timestamp = new Date().toISOString().slice(0, 10);
    if (activeTab === 'admin') {
      const headers = ['No', 'ID', 'Nama Petugas', 'NIP', 'Email Kedinasan', 'Peran Otoritas', 'Instansi', 'Status Akun', 'Terakhir Login'];
      const rows = filteredAdminUsers.map((u, i) => [
        i + 1,
        u.id,
        u.nama,
        u.nip || '-',
        u.email,
        u.rawRole === 'verifikator' ? 'Verifikator Berkas' : 'Superadmin Kesbangpol',
        u.instansi || 'Badan Kesbangpol Kabupaten Mimika',
        u.status,
        u.terakhirLogin || '-',
      ]);
      exportToCsv(`Data_Admin_Kesbangpol_Mimika_${timestamp}`, headers, rows);
    } else if (activeTab === 'ormas') {
      const headers = ['No', 'ID', 'Penanggung Jawab', 'Nama Ormas', 'Singkatan', 'Email Ormas', 'Telepon / WA', 'Status Terdaftar', 'Nomor Tiket', 'Status Akun', 'Terakhir Login'];
      const rows = filteredOrmasUsers.map((u, i) => [
        i + 1,
        u.id,
        u.nama,
        u.ormasNama || u.instansi || '-',
        u.singkatan || '-',
        u.email,
        u.telepon || '-',
        u.statusSkt || 'Belum Mengajukan',
        u.nomorTiket || '-',
        u.status,
        u.terakhirLogin || '-',
      ]);
      exportToCsv(`Data_User_Pengajuan_Ormas_Mimika_${timestamp}`, headers, rows);
    } else {
      const headers = ['No', 'ID', 'Kategori Akun', 'Nama Akun / Kontak', 'NIP / Nama Ormas', 'Email', 'Telepon', 'Status Akun', 'Terakhir Login'];
      const rows = [...filteredAdminUsers.map((u, i) => [
        i + 1,
        u.id,
        'Admin Kesbangpol',
        u.nama,
        u.nip ? `NIP. ${u.nip}` : 'Aparatur Kesbangpol',
        u.email,
        u.telepon || '-',
        u.status,
        u.terakhirLogin || '-',
      ]), ...filteredOrmasUsers.map((u, i) => [
        filteredAdminUsers.length + i + 1,
        u.id,
        'User Pengajuan Ormas',
        u.nama,
        u.ormasNama || u.instansi || '-',
        u.email,
        u.telepon || '-',
        u.status,
        u.terakhirLogin || '-',
      ])];
      exportToCsv(`Data_Semua_Pengguna_Kesbangpol_Mimika_${timestamp}`, headers, rows);
    }
  };

  // Handle Print PDF
  const handlePrintPdf = () => {
    if (activeTab === 'admin') {
      const headers = ['Nama Petugas', 'NIP', 'Email Kedinasan', 'Peran Otoritas', 'Status', 'Terakhir Login'];
      const rows = filteredAdminUsers.map((u) => [
        u.nama,
        u.nip || '-',
        u.email,
        u.rawRole === 'verifikator' ? 'Verifikator' : 'Superadmin',
        u.status,
        u.terakhirLogin || '-',
      ]);
      printReportPdf({
        title: 'LAPORAN DATA ADMINISTRATOR & PETUGAS KESBANGPOL',
        subtitle: 'Daftar Aparatur Sipil & Petugas Verifikator Portal SI-ORMAS Kab. Mimika',
        headers,
        rows,
        keteranganFilter: `Total: ${filteredAdminUsers.length} Petugas Terdata`,
      });
    } else if (activeTab === 'ormas') {
      const headers = ['Penanggung Jawab', 'Organisasi / Ormas', 'Email Pengajuan', 'Status Terdaftar', 'Nomor Tiket', 'Status Akun'];
      const rows = filteredOrmasUsers.map((u) => [
        u.nama,
        u.ormasNama || u.instansi || '-',
        u.email,
        u.statusSkt || 'Belum Mengajukan',
        u.nomorTiket || '-',
        u.status,
      ]);
      printReportPdf({
        title: 'LAPORAN DATA USER PENGAJUAN ORMAS (PEMOHON PENDAFTARAN)',
        subtitle: 'Daftar Akun Pemohon dan Organisasi Kemasyarakatan Terdaftar di Mimika',
        headers,
        rows,
        keteranganFilter: `Total: ${filteredOrmasUsers.length} Akun Ormas Terdata`,
      });
    } else {
      const headers = ['Kategori Akun', 'Nama Lengkap / Kontak', 'NIP / Organisasi', 'Email', 'Status Akun', 'Terakhir Login'];
      const rows = [
        ...filteredAdminUsers.map((u) => [
          'Admin Kesbangpol',
          u.nama,
          u.nip ? `NIP. ${u.nip}` : 'Aparatur Kesbangpol',
          u.email,
          u.status,
          u.terakhirLogin || '-',
        ]),
        ...filteredOrmasUsers.map((u) => [
          'User Pengajuan Ormas',
          u.nama,
          u.ormasNama || u.instansi || '-',
          u.email,
          u.status,
          u.terakhirLogin || '-',
        ]),
      ];
      printReportPdf({
        title: 'LAPORAN DATABASE PENGGUNA TERPADU (SI-ORMAS MIMIKA)',
        subtitle: 'Tabel Pemisahan Administrator Kesbangpol & User Pengajuan Ormas',
        headers,
        rows,
        keteranganFilter: `Total: ${users.length} Akun (${adminCount} Admin Kesbangpol, ${ormasCount} User Ormas)`,
      });
    }
  };

  // Submit Handler: Tambah Pengguna Baru
  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newUser.nama.trim() || !newUser.email.trim()) {
      setFormError('Nama dan Alamat Email wajib diisi.');
      return;
    }

    if (addAccountType === 'ormas' && !newUser.namaOrmas.trim()) {
      setFormError('Nama Organisasi Kemasyarakatan (Ormas) wajib diisi.');
      return;
    }

    if (!newUser.password) {
      setFormError('Kata sandi wajib diisi.');
      return;
    }

    if (newUser.password !== newUser.confirmPassword) {
      setFormError('Kata sandi dan Konfirmasi Kata Sandi tidak cocok.');
      return;
    }

    if (newUser.password.length < 6) {
      setFormError('Kata sandi minimal harus 6 karakter.');
      return;
    }

    try {
      const payload = {
        nama: newUser.nama.trim(),
        email: newUser.email.trim().toLowerCase(),
        password: newUser.password,
        role: addAccountType === 'admin' ? newUser.role : 'pengguna',
        nip: addAccountType === 'admin' ? newUser.nip.trim() : null,
        instansi:
          addAccountType === 'admin'
            ? newUser.instansi.trim() || 'Badan Kesbangpol Kabupaten Mimika'
            : newUser.namaOrmas.trim(),
        namaOrmas: addAccountType === 'ormas' ? newUser.namaOrmas.trim() : null,
        telepon: newUser.telepon.trim() || null,
      };

      const res = await fetch('/api/pengguna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!json.success) {
        setFormError(json.message || 'Gagal menyimpan akun ke database.');
        return;
      }

      await loadUsers();
      setNewUser({
        nama: '',
        email: '',
        nip: '',
        role: 'superadmin',
        instansi: 'Badan Kesbangpol Kabupaten Mimika',
        namaOrmas: '',
        singkatan: '',
        telepon: '',
        password: '',
        confirmPassword: '',
      });
      setShowAddModal(false);
      showToast(json.message || `Akun "${newUser.nama}" berhasil disimpan ke database.`);
    } catch {
      setFormError('Gagal menghubungkan ke server database MySQL.');
    }
  };

  // Submit Handler: Edit Pengguna
  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForEdit) return;

    try {
      const res = await fetch('/api/pengguna', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedUserForEdit.id,
          nama: selectedUserForEdit.nama,
          email: selectedUserForEdit.email,
          instansi: selectedUserForEdit.instansi,
          telepon: selectedUserForEdit.telepon,
          nip: selectedUserForEdit.nip,
          status: selectedUserForEdit.status,
          role: selectedUserForEdit.role,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`Data akun "${selectedUserForEdit.nama}" berhasil diperbarui di database.`);
        await loadUsers();
        setSelectedUserForEdit(null);
      } else {
        showToast(json.message || 'Gagal memperbarui pengguna.');
      }
    } catch {
      showToast('Gagal memperbarui pengguna di database.');
    }
  };

  // Submit Handler: Toggle Status
  const handleToggleStatus = async (u: UserAccount) => {
    const nextStatus = u.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      const res = await fetch('/api/pengguna', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.message || 'Gagal memperbarui status pengguna di database.');
        return;
      }
      showToast(
        `Status akun "${u.nama}" berhasil diubah menjadi ${
          nextStatus === 'aktif' ? 'Aktif' : 'Nonaktif'
        }.`
      );
      await loadUsers();
    } catch {
      showToast('Gagal memperbarui status pengguna di database.');
    }
  };

  // Submit Handler: Hapus Pengguna
  const handleDeleteUser = async () => {
    if (!selectedUserForDelete) return;

    try {
      const res = await fetch(`/api/pengguna?id=${encodeURIComponent(selectedUserForDelete.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!json.success) {
        showToast(json.message || 'Gagal menghapus pengguna.');
        setSelectedUserForDelete(null);
        return;
      }
      showToast(`Akun "${selectedUserForDelete.nama}" berhasil dihapus dari database.`);
    } catch {
      showToast('Gagal menghapus pengguna dari database.');
    }

    await loadUsers();
    setSelectedUserForDelete(null);
  };

  const handleResetToDefault = async () => {
    await loadUsers();
    showToast('Data database pengguna telah disinkronkan kembali.');
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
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

      {/* Header & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Database Pengguna
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Manajemen terpisah antara Akun Petugas Kesbangpol dan Akun User Pengajuan Ormas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/10 hover:bg-[#34C759]/15 transition-colors cursor-pointer"
            title="Ekspor daftar ke format CSV"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Ekspor CSV</span>
          </button>

          <button
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
            title="Cetak atau simpan sebagai dokumen PDF"
          >
            <svg className="w-3.5 h-3.5 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <span>Cetak PDF</span>
          </button>

          <button
            onClick={handleResetToDefault}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
            title="Sinkronisasi ulang dari database"
          >
            <svg className="w-3.5 h-3.5 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Segarkan</span>
          </button>

          <button
            onClick={() => {
              setFormError(null);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Tambah Pengguna</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Akun Bento Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('admin')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            activeTab === 'admin' ? 'border-[#0071E3]/60 ring-1 ring-[#0071E3]/25' : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12]'
          }`}
        >
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">Admin Kesbangpol</p>
          <p className="mt-2 text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">{adminCount}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Petugas &amp; Verifikator Pendaftaran</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ormas')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            activeTab === 'ormas' ? 'border-[#34C759]/60 ring-1 ring-[#34C759]/25' : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12]'
          }`}
        >
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">User Pengajuan Ormas</p>
          <p className="mt-2 text-[28px] font-semibold text-[#1D8A38] dark:text-[#30D158] tracking-[-0.03em] tabular-nums leading-none">{ormasCount}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Pemohon Layanan Mandiri</p>
        </button>

        <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">Status Akun Aktif</p>
          <p className="mt-2 text-[28px] font-semibold text-[#0071E3] dark:text-[#0A84FF] tracking-[-0.03em] tabular-nums leading-none">{activeCount}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Dapat login &amp; beraktivitas</p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('semua')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            activeTab === 'semua' ? 'border-[#0071E3]/60 ring-1 ring-[#0071E3]/25' : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12]'
          }`}
        >
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">Total Seluruh Akun</p>
          <p className="mt-2 text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">{totalCount}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Admin + Ormas Terdaftar</p>
        </button>
      </div>

      {/* Main Tab Navigation & Filter Bar */}
      <div className="p-3.5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Segmented Tab Buttons */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] overflow-x-auto max-w-full text-[12px]">
            <button
              onClick={() => setActiveTab('admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              <span>Admin Kesbangpol</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/[0.05] dark:bg-white/[0.1] tabular-nums">
                {adminCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('ormas')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 cursor-pointer ${
                activeTab === 'ormas'
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              <span>User Pengajuan Ormas</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/[0.05] dark:bg-white/[0.1] tabular-nums">
                {ormasCount}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('semua')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 cursor-pointer ${
                activeTab === 'semua'
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              <span>Semua Akun</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-black/[0.05] dark:bg-white/[0.1] tabular-nums">
                {totalCount}
              </span>
            </button>
          </div>

          {/* Search & Status Filter Inline */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="w-full sm:w-64 lg:w-72 relative">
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
                placeholder="Cari nama, NIP, ormas, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 text-[#1D1D1F] dark:text-white placeholder-[#86868B] transition-colors"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status akun"
              className="px-3.5 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[#1D1D1F] dark:text-white font-medium outline-none cursor-pointer border border-transparent focus:border-[#0071E3]/50 transition-colors"
            >
              <option value="all">Semua Status</option>
              <option value="menunggu">Menunggu Persetujuan</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>

            {(searchTerm || statusFilter !== 'all') && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                }}
                className="px-2.5 py-1.5 text-[12px] text-[#0071E3] dark:text-[#0A84FF] font-medium hover:bg-[#0071E3]/10 rounded-full transition-colors cursor-pointer shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================
          TABEL 1: ADMINISTRATOR & PETUGAS KESBANGPOL
          Ditampilkan jika activeTab === 'admin' atau 'semua'
      ======================================================== */}
      {(activeTab === 'admin' || activeTab === 'semua') && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                Administrator & Petugas Verifikator
              </h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                {filteredAdminUsers.length}
              </span>
            </div>
            <p className="text-[12px] text-[#86868B] hidden sm:block">
              Aparatur Sipil Negara & Pengelola Sistem SI-ORMAS
            </p>
          </div>

          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                <thead className="bg-[#FBFBFD] dark:bg-white/[0.02] text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-[0.04em] text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center font-medium">No</th>
                    <th className="py-3 px-4 font-medium">Nama Petugas</th>
                    <th className="py-3 px-4 font-medium">Email</th>
                    <th className="py-3 px-4 font-medium">Peran</th>
                    <th className="py-3 px-4 font-medium">Instansi</th>
                    <th className="py-3 px-4 font-medium">Terakhir Aktif</th>
                    <th className="py-3 px-4 text-center font-medium">Status</th>
                    <th className="py-3 px-4 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {filteredAdminUsers.length > 0 ? (
                    filteredAdminUsers.map((u, idx) => {
                      const isSuper = u.rawRole === 'superadmin' || u.role === 'admin';
                      const initials = u.nama
                        .split(' ')
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase();
                      const isProtectedAdmin = u.email === 'admin.kesbangpol@mimikakab.go.id';

                      return (
                        <tr key={u.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.025] transition-colors">
                          <td className="py-3.5 px-4 text-center text-[#86868B] text-[12px] tabular-nums">{idx + 1}</td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center font-semibold text-[11px] shrink-0">
                                {initials || 'AD'}
                              </div>
                              <div>
                                <p className="font-medium text-[#1D1D1F] dark:text-white leading-tight">
                                  {u.nama}
                                </p>
                                <p className="text-[11px] text-[#86868B] dark:text-[#98989D] mt-0.5 tabular-nums">
                                  {u.nip ? `NIP. ${u.nip}` : 'Aparatur Dinas'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                            {u.email}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full inline-flex items-center gap-1.5 ${
                                isSuper
                                  ? 'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                                  : 'bg-[#5E5CE6]/10 text-[#5E5CE6] dark:bg-[#5E5CE6]/20 dark:text-[#7D7AFF]'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                              {getRoleDisplayName(u.rawRole || u.role)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-[#6E6E73] dark:text-[#98989D] max-w-xs truncate">
                            {u.instansi || 'Badan Kesbangpol Kabupaten Mimika'}
                          </td>
                          <td className="py-3.5 px-4 text-[12px]">
                            <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{u.terakhirLogin || '-'}</p>
                            <p className="text-[11px] text-[#86868B] mt-0.5">Daftar: {u.tanggalDaftar || '-'}</p>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <TableBadge status={u.status} />
                              <button
                                onClick={() => handleToggleStatus(u)}
                                title={u.status === 'aktif' ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                                className="text-[11px] text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white transition-colors cursor-pointer"
                              >
                                {u.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => setSelectedUserForDetail(u)}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#0071E3] hover:bg-[#0071E3]/10 dark:hover:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                                title="Lihat Detail Profil Petugas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => setSelectedUserForEdit(u)}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/[0.05] dark:hover:text-white dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
                                title="Edit Akun Petugas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => setSelectedUserForDelete(u)}
                                disabled={isProtectedAdmin}
                                className={`w-8 h-8 inline-flex items-center justify-center rounded-full transition-colors ${
                                  isProtectedAdmin
                                    ? 'text-[#D1D1D6] dark:text-[#3A3A3C] cursor-not-allowed'
                                    : 'text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 dark:hover:text-[#FF453A] dark:hover:bg-[#FF453A]/15 cursor-pointer'
                                }`}
                                title={
                                  isProtectedAdmin
                                    ? 'Akun Superadmin Utama dilindungi dari penghapusan'
                                    : 'Hapus Akun Petugas'
                                }
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[#86868B] text-[13px]">
                        Tidak ada data petugas administrator yang cocok dengan pencarian atau filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TABEL 2: USER PENGAJUAN (ORMAS / PEMOHON SKT)
          Ditampilkan jika activeTab === 'ormas' atau 'semua'
      ======================================================== */}
      {(activeTab === 'ormas' || activeTab === 'semua') && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                Akun Pengurus Ormas (Pemohon Pendaftaran)
              </h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                {filteredOrmasUsers.length}
              </span>
            </div>
            <p className="text-[12px] text-[#86868B] hidden sm:block">
              Organisasi Kemasyarakatan Terdaftar &amp; Pemohon Pendaftaran
            </p>
          </div>

          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                <thead className="bg-[#FBFBFD] dark:bg-white/[0.02] text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-[0.04em] text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center font-medium">No</th>
                    <th className="py-3 px-4 font-medium">Penanggung Jawab</th>
                    <th className="py-3 px-4 font-medium">Organisasi</th>
                    <th className="py-3 px-4 font-medium">Kontak Akun</th>
                    <th className="py-3 px-4 font-medium">Status Permohonan</th>
                    <th className="py-3 px-4 font-medium">Terakhir Login</th>
                    <th className="py-3 px-4 text-center font-medium">Status</th>
                    <th className="py-3 px-4 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {filteredOrmasUsers.length > 0 ? (
                    filteredOrmasUsers.map((u, idx) => {
                      const rawOrmasTitle = u.ormasNama || u.instansi;
                      const hasOrmas = Boolean(rawOrmasTitle && rawOrmasTitle !== 'Belum Mengajukan' && rawOrmasTitle !== 'Organisasi Kemasyarakatan');
                      const ormasTitle = hasOrmas ? rawOrmasTitle : 'Belum Mengajukan';
                      const initials = u.nama
                        .split(' ')
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase();

                      return (
                        <tr key={u.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.025] transition-colors">
                          <td className="py-3.5 px-4 text-center text-[#86868B] text-[12px] tabular-nums">{idx + 1}</td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] flex items-center justify-center font-semibold text-[11px] shrink-0">
                                {initials || 'OR'}
                              </div>
                              <div>
                                <p className="font-medium text-[#1D1D1F] dark:text-white leading-tight">
                                  {u.nama}
                                </p>
                                <p className="text-[11px] text-[#86868B] dark:text-[#98989D] mt-0.5">
                                  {u.jabatan || 'Penanggung Jawab'}
                                  {u.username ? ` · @${u.username}` : ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="max-w-[220px]">
                              <p className={`font-medium truncate ${hasOrmas ? 'text-[#1D1D1F] dark:text-white' : 'text-[#86868B] dark:text-[#98989D]'}`}>
                                {ormasTitle}
                              </p>
                              {u.singkatan && (
                                <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                                  {u.singkatan}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">{u.email}</p>
                            <p className="text-[11px] text-[#86868B] mt-0.5 tabular-nums">
                              {u.telepon || '-'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="space-y-1">
                              <span
                                className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full inline-flex items-center gap-1.5 ${
                                  u.statusSkt === 'resmi' || u.statusSkt === 'Aktif'
                                    ? 'bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                                    : u.statusSkt === 'menunggu' || u.statusSkt === 'diajukan'
                                    ? 'bg-[#FF9F0A]/12 text-[#B26A00] dark:bg-[#FF9F0A]/15 dark:text-[#FF9F0A]'
                                    : 'bg-[#F5F5F7] text-[#6E6E73] dark:bg-white/[0.07] dark:text-[#98989D]'
                                }`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                                {u.statusSkt === 'resmi' || u.statusSkt === 'Aktif'
                                  ? 'Resmi Terdaftar'
                                  : u.statusSkt === 'menunggu' || u.statusSkt === 'diajukan'
                                  ? 'Menunggu Verifikasi'
                                  : u.statusSkt || 'Belum Ada Pengajuan'}
                              </span>
                              {u.nomorTiket && (
                                <p className="font-mono text-[10px] text-[#86868B] pl-0.5">
                                  {u.nomorTiket}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[12px]">
                            <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">{u.terakhirLogin || '-'}</p>
                            <p className="text-[11px] text-[#86868B] mt-0.5">Daftar: {u.tanggalDaftar || '-'}</p>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <TableBadge status={u.status} />
                              <button
                                onClick={() => handleToggleStatus(u)}
                                title={
                                  u.status === 'aktif'
                                    ? 'Nonaktifkan Akun Ormas'
                                    : u.status === 'menunggu'
                                    ? 'Setujui & Aktifkan Akun Pengurus'
                                    : 'Aktifkan Akun Ormas'
                                }
                                className={`text-[11px] transition-colors cursor-pointer ${
                                  u.status === 'menunggu'
                                    ? 'px-2 py-0.5 rounded-full font-medium bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] hover:bg-[#0071E3]/15'
                                    : 'text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white'
                                }`}
                              >
                                {u.status === 'aktif'
                                  ? 'Nonaktifkan'
                                  : u.status === 'menunggu'
                                  ? 'Setujui Akun'
                                  : 'Aktifkan'}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => setSelectedUserForDetail(u)}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#0071E3] hover:bg-[#0071E3]/10 dark:hover:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                                title="Lihat Profil Ormas & Akun"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => setSelectedUserForEdit(u)}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/[0.05] dark:hover:text-white dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
                                title="Edit Akun Ormas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => setSelectedUserForDelete(u)}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 dark:hover:text-[#FF453A] dark:hover:bg-[#FF453A]/15 transition-colors cursor-pointer"
                                title="Hapus Akun Ormas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[#86868B] text-[13px]">
                        Tidak ada data akun user pengajuan ormas yang cocok dengan filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: TAMBAH PENGGUNA BARU (DENGAN TABS ADMIN & ORMAS)
      ======================================================== */}
      <AppleModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Tambah Akun Pengguna"
        subtitle="Pilih tipe akun untuk menyimpan ke database sistem"
        maxWidth="lg"
        asForm
        onSubmit={handleAddUser}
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
              Simpan Akun
            </button>
          </>
        }
      >
        {formError && <div className={APPLE_MODAL_ERROR}>{formError}</div>}

        {/* Apple Segmented Control: Admin Kesbangpol VS User Pengajuan Ormas */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl">
          <button
            type="button"
            onClick={() => setAddAccountType('admin')}
            className={`py-2 px-3 rounded-[9px] text-[12px] font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              addAccountType === 'admin'
                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            <span>Admin Kesbangpol</span>
          </button>

          <button
            type="button"
            onClick={() => setAddAccountType('ormas')}
            className={`py-2 px-3 rounded-[9px] text-[12px] font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              addAccountType === 'ormas'
                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
            }`}
          >
            <span>User Pengajuan Ormas</span>
          </button>
        </div>

        <div className="space-y-3.5">
          {addAccountType === 'admin' ? (
            <>
              <div>
                <label className={APPLE_MODAL_LABEL}>
                  Nama Lengkap Petugas <span className="text-[#FF3B30]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Bpk. Yohanes Maturbongs, S.STP"
                  value={newUser.nama}
                  onChange={(e) => setNewUser({ ...newUser, nama: e.target.value })}
                  className={APPLE_MODAL_INPUT}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={APPLE_MODAL_LABEL}>NIP Petugas</label>
                  <input
                    type="text"
                    placeholder="19850423 201001 1 002"
                    value={newUser.nip}
                    onChange={(e) => setNewUser({ ...newUser, nip: e.target.value })}
                    className={`${APPLE_MODAL_INPUT} font-mono`}
                  />
                </div>
                <div>
                  <label className={APPLE_MODAL_LABEL}>
                    Email Kedinasan <span className="text-[#FF3B30]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="petugas@mimikakab.go.id"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className={APPLE_MODAL_INPUT}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={APPLE_MODAL_LABEL}>Kewenangan Akun</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className={`${APPLE_MODAL_SELECT} font-medium`}
                  >
                    <option value="superadmin">Admin Aplikasi (Superadmin)</option>
                    <option value="kepala_badan">Kepala Badan</option>
                    <option value="kepala_bidang">Kepala Bidang</option>
                    <option value="verifikator">Operator / Petugas Ormas</option>
                  </select>
                </div>
                <div>
                  <label className={APPLE_MODAL_LABEL}>Satuan Kerja</label>
                  <input
                    type="text"
                    value={newUser.instansi}
                    onChange={(e) => setNewUser({ ...newUser, instansi: e.target.value })}
                    className={APPLE_MODAL_INPUT}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={APPLE_MODAL_LABEL}>
                  Nama Organisasi Kemasyarakatan (Ormas) <span className="text-[#FF3B30]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Yayasan Peduli Mimika Sejahtera"
                  value={newUser.namaOrmas}
                  onChange={(e) => setNewUser({ ...newUser, namaOrmas: e.target.value })}
                  className={APPLE_MODAL_INPUT}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={APPLE_MODAL_LABEL}>
                    Nama Penanggung Jawab <span className="text-[#FF3B30]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nama Ketua Umum / Pengurus"
                    value={newUser.nama}
                    onChange={(e) => setNewUser({ ...newUser, nama: e.target.value })}
                    className={APPLE_MODAL_INPUT}
                  />
                </div>
                <div>
                  <label className={APPLE_MODAL_LABEL}>Singkatan Ormas</label>
                  <input
                    type="text"
                    placeholder="Contoh: YPMS"
                    value={newUser.singkatan}
                    onChange={(e) => setNewUser({ ...newUser, singkatan: e.target.value })}
                    className={APPLE_MODAL_INPUT}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={APPLE_MODAL_LABEL}>
                    Email Akun Ormas <span className="text-[#FF3B30]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="ormas@gmail.com"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className={APPLE_MODAL_INPUT}
                  />
                </div>
                <div>
                  <label className={APPLE_MODAL_LABEL}>No. HP / WhatsApp</label>
                  <input
                    type="text"
                    placeholder="0812-xxxx-xxxx"
                    value={newUser.telepon}
                    onChange={(e) => setNewUser({ ...newUser, telepon: e.target.value })}
                    className={APPLE_MODAL_INPUT}
                  />
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 border-t border-black/[0.05] dark:border-white/[0.07]">
            <div>
              <label className={APPLE_MODAL_LABEL}>
                Kata Sandi <span className="text-[#FF3B30]">*</span>
              </label>
              <input
                type="password"
                required
                placeholder="Minimal 6 karakter"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>
            <div>
              <label className={APPLE_MODAL_LABEL}>
                Konfirmasi Sandi <span className="text-[#FF3B30]">*</span>
              </label>
              <input
                type="password"
                required
                placeholder="Ulangi sandi"
                value={newUser.confirmPassword}
                onChange={(e) => setNewUser({ ...newUser, confirmPassword: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>
          </div>
        </div>
      </AppleModal>

      {/* ========================================================
          MODAL: EDIT PENGGUNA
      ======================================================== */}
      <AppleModal
        isOpen={Boolean(selectedUserForEdit)}
        onClose={() => setSelectedUserForEdit(null)}
        title={
          selectedUserForEdit
            ? `Edit Akun ${isAdminAccount(selectedUserForEdit) ? 'Admin Kesbangpol' : 'User Ormas'}`
            : 'Edit Akun'
        }
        subtitle={selectedUserForEdit?.email}
        maxWidth="md"
        asForm
        onSubmit={handleEditUser}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedUserForEdit(null)}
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
        {selectedUserForEdit && (
          <div className="space-y-3.5">
            <div>
              <label className={APPLE_MODAL_LABEL}>Nama Lengkap / Penanggung Jawab</label>
              <input
                type="text"
                required
                value={selectedUserForEdit.nama}
                onChange={(e) =>
                  setSelectedUserForEdit({ ...selectedUserForEdit, nama: e.target.value })
                }
                className={APPLE_MODAL_INPUT}
              />
            </div>

            {isAdminAccount(selectedUserForEdit) && (
              <div>
                <label className={APPLE_MODAL_LABEL}>NIP Petugas</label>
                <input
                  type="text"
                  value={selectedUserForEdit.nip || ''}
                  onChange={(e) =>
                    setSelectedUserForEdit({ ...selectedUserForEdit, nip: e.target.value })
                  }
                  placeholder="19850423 201001 1 002"
                  className={`${APPLE_MODAL_INPUT} font-mono`}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className={APPLE_MODAL_LABEL}>Alamat Email</label>
                <input
                  type="email"
                  required
                  value={selectedUserForEdit.email}
                  onChange={(e) =>
                    setSelectedUserForEdit({ ...selectedUserForEdit, email: e.target.value })
                  }
                  className={APPLE_MODAL_INPUT}
                />
              </div>
              <div>
                <label className={APPLE_MODAL_LABEL}>Nomor Telepon</label>
                <input
                  type="text"
                  value={selectedUserForEdit.telepon || ''}
                  onChange={(e) =>
                    setSelectedUserForEdit({ ...selectedUserForEdit, telepon: e.target.value })
                  }
                  placeholder="0812-xxxx-xxxx"
                  className={APPLE_MODAL_INPUT}
                />
              </div>
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>
                {isAdminAccount(selectedUserForEdit)
                  ? 'Satuan Kerja / Instansi'
                  : 'Nama Organisasi Kemasyarakatan'}
              </label>
              <input
                type="text"
                value={selectedUserForEdit.instansi || ''}
                onChange={(e) =>
                  setSelectedUserForEdit({ ...selectedUserForEdit, instansi: e.target.value })
                }
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Status Akun</label>
              <select
                value={selectedUserForEdit.status}
                onChange={(e) =>
                  setSelectedUserForEdit({
                    ...selectedUserForEdit,
                    status: e.target.value as 'aktif' | 'nonaktif' | 'menunggu',
                  })
                }
                className={`${APPLE_MODAL_SELECT} font-medium`}
              >
                <option value="aktif">Aktif (Dapat Login)</option>
                <option value="menunggu">Menunggu Persetujuan</option>
                <option value="nonaktif">Nonaktif (Diblokir Sementara)</option>
              </select>
            </div>
          </div>
        )}
      </AppleModal>

      {/* ========================================================
          MODAL: DETAIL PROFIL LENGKAP
      ======================================================== */}
      <AppleModal
        isOpen={Boolean(selectedUserForDetail)}
        onClose={() => setSelectedUserForDetail(null)}
        title={selectedUserForDetail?.nama}
        subtitle={
          selectedUserForDetail ? (
            <span className="font-mono">{selectedUserForDetail.email}</span>
          ) : undefined
        }
        headerLeading={
          selectedUserForDetail ? (
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-[13px] text-white shrink-0 ${
                isAdminAccount(selectedUserForDetail)
                  ? 'bg-[#0071E3] dark:bg-[#0A84FF]'
                  : 'bg-[#34C759] dark:bg-[#30D158]'
              }`}
            >
              {selectedUserForDetail.nama
                .split(' ')
                .slice(0, 2)
                .map((n) => n[0])
                .join('')
                .toUpperCase()}
            </div>
          ) : undefined
        }
        maxWidth="lg"
        footer={
          selectedUserForDetail ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedUserForDetail(null)}
                className={APPLE_MODAL_BTN_SECONDARY}
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const toEdit = selectedUserForDetail;
                  setSelectedUserForDetail(null);
                  setSelectedUserForEdit(toEdit);
                }}
                className={APPLE_MODAL_BTN_PRIMARY}
              >
                Edit Akun Ini
              </button>
            </>
          ) : undefined
        }
      >
        {selectedUserForDetail && (
          <dl className={APPLE_MODAL_GROUP}>
            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-[#86868B]">
                {isAdminAccount(selectedUserForDetail) ? 'Satuan Kerja' : 'Organisasi Kemasyarakatan'}
              </dt>
              <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                {selectedUserForDetail.ormasNama || selectedUserForDetail.instansi || '-'}
              </dd>
            </div>

            {isAdminAccount(selectedUserForDetail) ? (
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">NIP Pegawai</dt>
                <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {selectedUserForDetail.nip
                    ? `NIP. ${selectedUserForDetail.nip}`
                    : 'Aparatur Sipil Negara'}
                </dd>
              </div>
            ) : (
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Nomor Tiket Pengajuan</dt>
                <dd className="font-mono font-medium text-[#1D8A38] dark:text-[#30D158] sm:text-right">
                  {selectedUserForDetail.nomorTiket || 'Belum Ada Pengajuan'}
                </dd>
              </div>
            )}

            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-[#86868B]">Peran Akun</dt>
              <dd className="sm:text-right">
                <span
                  className={`inline-flex px-2.5 py-0.5 text-[11px] font-medium rounded-full ${
                    isAdminAccount(selectedUserForDetail)
                      ? 'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                      : 'bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                  }`}
                >
                  {isAdminAccount(selectedUserForDetail)
                    ? getRoleDisplayName(selectedUserForDetail.rawRole || selectedUserForDetail.role)
                    : 'Pengurus Ormas'}
                </span>
              </dd>
            </div>

            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-[#86868B]">Nomor Telepon / WA</dt>
              <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                {selectedUserForDetail.telepon || '-'}
              </dd>
            </div>

            {selectedUserForDetail.username && (
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Nama Pengguna</dt>
                <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  @{selectedUserForDetail.username}
                </dd>
              </div>
            )}

            {selectedUserForDetail.jabatan && (
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Jabatan</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {selectedUserForDetail.jabatan}
                </dd>
              </div>
            )}

            {selectedUserForDetail.keterangan && (
              <div className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1">
                <dt className="text-[#86868B]">Alasan / Keterangan</dt>
                <dd className="font-normal text-[#1D1D1F] dark:text-white sm:text-right max-w-xs">
                  {selectedUserForDetail.keterangan}
                </dd>
              </div>
            )}

            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-[#86868B]">Status Akun</dt>
              <dd className="sm:text-right">
                <TableBadge status={selectedUserForDetail.status} />
              </dd>
            </div>

            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-[#86868B]">Tanggal Terdaftar</dt>
              <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                {selectedUserForDetail.tanggalDaftar || '-'}
              </dd>
            </div>

            <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <dt className="text-[#86868B]">Terakhir Login</dt>
              <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                {selectedUserForDetail.terakhirLogin || '-'}
              </dd>
            </div>
          </dl>
        )}
      </AppleModal>

      {/* ========================================================
          MODAL: HAPUS PENGGUNA
      ======================================================== */}
      <AppleConfirmModal
        isOpen={Boolean(selectedUserForDelete)}
        onClose={() => setSelectedUserForDelete(null)}
        onConfirm={handleDeleteUser}
        title="Hapus Akun Pengguna?"
        description={
          selectedUserForDelete ? (
            <>
              Apakah Anda yakin ingin menghapus akun{' '}
              <strong className="text-[#1D1D1F] dark:text-white font-semibold">
                {selectedUserForDelete.nama}
              </strong>{' '}
              ({selectedUserForDelete.email})? Tindakan ini tidak dapat dibatalkan.
            </>
          ) : (
            ''
          )
        }
        confirmLabel="Hapus Akun"
        cancelLabel="Batal"
        tone="danger"
      />
    </div>
  );
}
