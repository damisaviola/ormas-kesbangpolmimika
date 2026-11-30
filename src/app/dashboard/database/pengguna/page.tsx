'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import TableBadge from '@/components/dashboard/TableBadge';
import PenggunaLoading from '@/app/dashboard/database/pengguna/loading';
import { UserAccount } from '@/types/dashboard';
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
        if (isMounted) setIsLoading(false);
      }
    }

    fetchInitialUsers();

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('search') || params.get('q');
      if (q) {
        setSearchTerm(q);
        setActiveTab('semua');
      }
    }

    return () => {
      isMounted = false;
    };
  }, []);

  if (isLoading) {
    return <PenggunaLoading />;
  }

  // Helper untuk menentukan apakah akun adalah Admin Kesbangpol
  const isAdminAccount = (u: UserAccount) => {
    return (
      u.userType === 'admin' ||
      u.role === 'admin' ||
      u.rawRole === 'superadmin' ||
      u.rawRole === 'verifikator' ||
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
      const headers = ['No', 'ID', 'Penanggung Jawab', 'Nama Ormas', 'Singkatan', 'Email Ormas', 'Telepon / WA', 'Status SKT', 'Nomor Tiket', 'Status Akun', 'Terakhir Login'];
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
      const headers = ['Penanggung Jawab', 'Organisasi / Ormas', 'Email Pengajuan', 'Status SKT', 'Nomor Tiket', 'Status Akun'];
      const rows = filteredOrmasUsers.map((u) => [
        u.nama,
        u.ormasNama || u.instansi || '-',
        u.email,
        u.statusSkt || 'Belum Mengajukan',
        u.nomorTiket || '-',
        u.status,
      ]);
      printReportPdf({
        title: 'LAPORAN DATA USER PENGAJUAN ORMAS (PEMOHON SKT)',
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
      } else {
        showToast(json.message || 'Gagal memperbarui pengguna.');
      }
    } catch {
      showToast('Gagal memperbarui pengguna di database.');
    }

    await loadUsers();
    setSelectedUserForEdit(null);
  };

  // Submit Handler: Toggle Status
  const handleToggleStatus = async (u: UserAccount) => {
    const nextStatus = u.status === 'aktif' ? 'nonaktif' : 'aktif';
    try {
      await fetch('/api/pengguna', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: u.id, status: nextStatus }),
      });
      showToast(
        `Status akun "${u.nama}" berhasil diubah menjadi ${
          nextStatus === 'aktif' ? 'Aktif' : 'Nonaktif'
        }.`
      );
    } catch {
      showToast('Gagal memperbarui status pengguna di database.');
    }
    await loadUsers();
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
          <p className="mt-2 text-[11px] text-[#86868B]">Petugas &amp; Verifikator SKT</p>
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
      <div className="p-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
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

          {/* Search Input */}
          <div className="w-full md:w-80 relative">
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
              className="w-full pl-9 pr-4 py-2 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full border border-transparent focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 text-[#1D1D1F] dark:text-white placeholder-[#86868B] transition-colors"
            />
          </div>
        </div>

        {/* Secondary Filter: Status */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-black/[0.05] dark:border-white/[0.06] text-[12px]">
          <span className="text-[11px] font-medium text-[#86868B]">Filter Status Akun:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white font-medium outline-none cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>

          {(searchTerm || statusFilter !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
              }}
              className="text-[11px] text-[#0071E3] dark:text-[#0A84FF] font-medium hover:underline ml-auto cursor-pointer"
            >
              Reset Filter
            </button>
          )}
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
                <thead className="text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center">No</th>
                    <th className="py-3 px-4">Nama Petugas & NIP</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Peran</th>
                    <th className="py-3 px-4">Instansi</th>
                    <th className="py-3 px-4">Terakhir Aktif</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredAdminUsers.length > 0 ? (
                    filteredAdminUsers.map((u, idx) => {
                      const isSuper = u.rawRole === 'superadmin' || u.role === 'admin';
                      const initials = u.nama
                        .split(' ')
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase();

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 px-4 text-center text-slate-400 font-medium">{idx + 1}</td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 flex items-center justify-center font-medium text-xs shrink-0 border border-slate-200/60 dark:border-slate-700">
                                {initials || 'AD'}
                              </div>
                              <div>
                                <p className="font-medium text-slate-900 dark:text-white leading-tight">
                                  {u.nama}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                  {u.nip ? `NIP. ${u.nip}` : 'NIP. Aparatur Dinas'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {u.email}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2 py-0.5 text-[11px] font-medium rounded-full inline-flex items-center gap-1.5 ${
                                isSuper
                                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/50 dark:border-blue-800'
                                  : 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200/50 dark:border-purple-800'
                              }`}
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                              {isSuper ? 'Superadmin' : 'Verifikator'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-normal text-slate-600 dark:text-slate-300 max-w-xs truncate">
                            {u.instansi || 'Badan Kesbangpol Kabupaten Mimika'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 text-xs">
                            <p className="font-medium text-slate-700 dark:text-slate-300">{u.terakhirLogin || '-'}</p>
                            <p className="text-[11px] text-slate-400">Daftar: {u.tanggalDaftar || '-'}</p>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <TableBadge status={u.status} />
                              <button
                                onClick={() => handleToggleStatus(u)}
                                title={u.status === 'aktif' ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                                className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                              >
                                {u.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {/* Detail */}
                              <button
                                onClick={() => setSelectedUserForDetail(u)}
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                                title="Lihat Detail Profil Petugas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              {/* Edit */}
                              <button
                                onClick={() => setSelectedUserForEdit(u)}
                                className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                                title="Edit Akun Petugas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              {/* Delete */}
                              {/* Delete */}
                              <button
                                onClick={() => setSelectedUserForDelete(u)}
                                disabled={u.email === 'admin.kesbangpol@mimikakab.go.id'}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  u.email === 'admin.kesbangpol@mimikakab.go.id'
                                    ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                                    : 'text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                }`}
                                title={
                                  u.email === 'admin.kesbangpol@mimikakab.go.id'
                                    ? 'Akun Superadmin Utama dilindungi dari penghapusan'
                                    : 'Hapus Akun Petugas'
                                }
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400 font-medium">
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
                Akun Pengurus Ormas (Pemohon SKT)
              </h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                {filteredOrmasUsers.length}
              </span>
            </div>
            <p className="text-[12px] text-[#86868B] hidden sm:block">
              Organisasi Kemasyarakatan Terdaftar & Pemohon SKT
            </p>
          </div>

          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                <thead className="text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center">No</th>
                    <th className="py-3 px-4">Penanggung Jawab</th>
                    <th className="py-3 px-4">Organisasi</th>
                    <th className="py-3 px-4">Kontak Akun</th>
                    <th className="py-3 px-4">Status Permohonan</th>
                    <th className="py-3 px-4">Terakhir Login</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredOrmasUsers.length > 0 ? (
                    filteredOrmasUsers.map((u, idx) => {
                      const ormasTitle = u.ormasNama || u.instansi || 'Organisasi Baru';
                      const initials = u.nama
                        .split(' ')
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase();

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 px-4 text-center text-slate-400 font-medium">{idx + 1}</td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 flex items-center justify-center font-medium text-xs shrink-0 border border-slate-200/60 dark:border-slate-700">
                                {initials || 'OR'}
                              </div>
                              <div>
                                <p className="font-medium text-slate-900 dark:text-white leading-tight">
                                  {u.nama}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  Penanggung Jawab
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div>
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {ormasTitle}
                              </p>
                              {u.singkatan && (
                                <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700">
                                  {u.singkatan}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">{u.email}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {u.telepon || '-'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              <span
                                className={`px-2 py-0.5 text-[11px] font-medium rounded-full inline-flex items-center gap-1.5 ${
                                  u.statusSkt === 'resmi' || u.statusSkt === 'Aktif'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800'
                                    : u.statusSkt === 'menunggu' || u.statusSkt === 'diajukan'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200/50 dark:border-amber-800'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                                {u.statusSkt === 'resmi' || u.statusSkt === 'Aktif'
                                  ? 'SKT Resmi Terbit'
                                  : u.statusSkt === 'menunggu' || u.statusSkt === 'diajukan'
                                  ? 'Menunggu Verifikasi'
                                  : u.statusSkt || 'Belum Mengajukan'}
                              </span>
                              {u.nomorTiket && (
                                <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 pl-0.5">
                                  {u.nomorTiket}
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 text-xs">
                            <p className="font-medium text-slate-700 dark:text-slate-300">{u.terakhirLogin || '-'}</p>
                            <p className="text-[11px] text-slate-400">Daftar: {u.tanggalDaftar || '-'}</p>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <TableBadge status={u.status} />
                              <button
                                onClick={() => handleToggleStatus(u)}
                                title={u.status === 'aktif' ? 'Nonaktifkan Akun Ormas' : 'Aktifkan Akun Ormas'}
                                className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                              >
                                {u.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {/* Detail */}
                              <button
                                onClick={() => setSelectedUserForDetail(u)}
                                className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                                title="Lihat Profil Ormas & Akun"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              {/* Edit */}
                              <button
                                onClick={() => setSelectedUserForEdit(u)}
                                className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                                title="Edit Akun Ormas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              {/* Delete */}
                              <button
                                onClick={() => setSelectedUserForDelete(u)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                                title="Hapus Akun Ormas"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-400 font-medium">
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
      {showAddModal && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto modal-backdrop"
          onClick={() => setShowAddModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-xl max-w-lg w-full shadow-xl border border-slate-200 dark:border-slate-800 my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Tambah Akun Pengguna
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pilih tipe akun untuk menyimpan ke database sistem
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="px-5 pt-4 space-y-3 overflow-y-auto flex-1">
              {/* Error Message */}
              {formError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 dark:bg-rose-950/60 dark:border-rose-900 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {formError}
                </div>
              )}

              {/* Type Switcher: Admin Kesbangpol VS User Pengajuan Ormas */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAddAccountType('admin')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    addAccountType === 'admin'
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>Admin Kesbangpol</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAddAccountType('ormas')}
                  className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                    addAccountType === 'ormas'
                      ? 'bg-slate-900 text-white dark:bg-emerald-600'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>User Pengajuan Ormas</span>
                </button>
              </div>

              {/* Form */}
              <form id="add-user-form" onSubmit={handleAddUser} className="space-y-3 text-xs pb-4">
                {addAccountType === 'admin' ? (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nama Lengkap Petugas <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Bpk. Yohanes Maturbongs, S.STP"
                        value={newUser.nama}
                        onChange={(e) => setNewUser({ ...newUser, nama: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          NIP Petugas
                        </label>
                        <input
                          type="text"
                          placeholder="19850423 201001 1 002"
                          value={newUser.nip}
                          onChange={(e) => setNewUser({ ...newUser, nip: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Email Kedinasan <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="petugas@mimikakab.go.id"
                          value={newUser.email}
                          onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Kewenangan Akun
                        </label>
                        <select
                          value={newUser.role}
                          onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-800 dark:text-slate-200 outline-none"
                        >
                          <option value="superadmin">Superadmin Kesbangpol</option>
                          <option value="verifikator">Petugas Verifikator Berkas</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Satuan Kerja
                        </label>
                        <input
                          type="text"
                          value={newUser.instansi}
                          onChange={(e) => setNewUser({ ...newUser, instansi: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nama Organisasi Kemasyarakatan (Ormas) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Yayasan Peduli Mimika Sejahtera"
                        value={newUser.namaOrmas}
                        onChange={(e) => setNewUser({ ...newUser, namaOrmas: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Nama Penanggung Jawab <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Nama Ketua Umum / Pengurus"
                          value={newUser.nama}
                          onChange={(e) => setNewUser({ ...newUser, nama: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Singkatan Ormas
                        </label>
                        <input
                          type="text"
                          placeholder="Contoh: YPMS"
                          value={newUser.singkatan}
                          onChange={(e) => setNewUser({ ...newUser, singkatan: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-emerald-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Email Akun Ormas <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="ormas@gmail.com"
                          value={newUser.email}
                          onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          No. HP / WhatsApp
                        </label>
                        <input
                          type="text"
                          placeholder="0812-xxxx-xxxx"
                          value={newUser.telepon}
                          onChange={(e) => setNewUser({ ...newUser, telepon: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Kata Sandi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Minimal 6 karakter"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Konfirmasi Sandi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Ulangi sandi"
                      value={newUser.confirmPassword}
                      onChange={(e) => setNewUser({ ...newUser, confirmPassword: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                    />
                  </div>
                </div>
              </form>
            </div>

            <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                form="add-user-form"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
              >
                Simpan Akun
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================
          MODAL: EDIT PENGGUNA
      ======================================================== */}
      {selectedUserForEdit && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto modal-backdrop"
          onClick={() => setSelectedUserForEdit(null)}
        >
          <form
            onSubmit={handleEditUser}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-xl max-w-md w-full shadow-xl border border-slate-200 dark:border-slate-800 my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Edit Akun {isAdminAccount(selectedUserForEdit) ? 'Admin Kesbangpol' : 'User Ormas'}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedUserForEdit(null)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="px-5 py-4 space-y-3 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Lengkap / Penanggung Jawab
                </label>
                <input
                  type="text"
                  required
                  value={selectedUserForEdit.nama}
                  onChange={(e) =>
                    setSelectedUserForEdit({ ...selectedUserForEdit, nama: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                />
              </div>

              {isAdminAccount(selectedUserForEdit) && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    NIP Petugas
                  </label>
                  <input
                    type="text"
                    value={selectedUserForEdit.nip || ''}
                    onChange={(e) =>
                      setSelectedUserForEdit({ ...selectedUserForEdit, nip: e.target.value })
                    }
                    placeholder="19850423 201001 1 002"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Alamat Email
                  </label>
                  <input
                    type="email"
                    required
                    value={selectedUserForEdit.email}
                    onChange={(e) =>
                      setSelectedUserForEdit({ ...selectedUserForEdit, email: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nomor Telepon
                  </label>
                  <input
                    type="text"
                    value={selectedUserForEdit.telepon || ''}
                    onChange={(e) =>
                      setSelectedUserForEdit({ ...selectedUserForEdit, telepon: e.target.value })
                    }
                    placeholder="0812-xxxx-xxxx"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isAdminAccount(selectedUserForEdit) ? 'Satuan Kerja / Instansi' : 'Nama Organisasi Kemasyarakatan'}
                </label>
                <input
                  type="text"
                  value={selectedUserForEdit.instansi || ''}
                  onChange={(e) =>
                    setSelectedUserForEdit({ ...selectedUserForEdit, instansi: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none text-slate-900 dark:text-slate-100 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Status Akun
                </label>
                <select
                  value={selectedUserForEdit.status}
                  onChange={(e) =>
                    setSelectedUserForEdit({
                      ...selectedUserForEdit,
                      status: e.target.value as 'aktif' | 'nonaktif',
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium text-slate-800 dark:text-slate-200 outline-none"
                >
                  <option value="aktif">Aktif (Dapat Login)</option>
                  <option value="nonaktif">Nonaktif (Diblokir Sementara)</option>
                </select>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedUserForEdit(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* ========================================================
          MODAL: DETAIL PROFIL LENGKAP
      ======================================================== */}
      {selectedUserForDetail && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto modal-backdrop"
          onClick={() => setSelectedUserForDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-xl max-w-lg w-full shadow-xl border border-slate-200 dark:border-slate-800 my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 ${
                    isAdminAccount(selectedUserForDetail) ? 'bg-blue-600' : 'bg-emerald-600'
                  }`}
                >
                  {selectedUserForDetail.nama
                    .split(' ')
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {selectedUserForDetail.nama}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                    {selectedUserForDetail.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserForDetail(null)}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Detail List (Clean Key-Value Rows) */}
            <div className="px-5 py-2 overflow-y-auto flex-1">
              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500 dark:text-slate-400 font-medium">
                    {isAdminAccount(selectedUserForDetail) ? 'Satuan Kerja' : 'Organisasi Kemasyarakatan'}
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100 sm:text-right">
                    {selectedUserForDetail.ormasNama || selectedUserForDetail.instansi || '-'}
                  </dd>
                </div>

                {isAdminAccount(selectedUserForDetail) ? (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">NIP Pegawai</dt>
                    <dd className="font-mono font-semibold text-slate-800 dark:text-slate-200 sm:text-right">
                      {selectedUserForDetail.nip ? `NIP. ${selectedUserForDetail.nip}` : 'Aparatur Sipil Negara'}
                    </dd>
                  </div>
                ) : (
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">Nomor Tiket Pengajuan</dt>
                    <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 sm:text-right">
                      {selectedUserForDetail.nomorTiket || 'Belum Ada Pengajuan'}
                    </dd>
                  </div>
                )}

                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500 dark:text-slate-400 font-medium">Peran Akun</dt>
                  <dd className="sm:text-right">
                    <span
                      className={`inline-flex px-2 py-0.5 text-[11px] font-semibold rounded-md ${
                        isAdminAccount(selectedUserForDetail)
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}
                    >
                      {isAdminAccount(selectedUserForDetail)
                        ? selectedUserForDetail.rawRole === 'verifikator'
                          ? 'Verifikator Berkas'
                          : 'Superadmin Kesbangpol'
                        : 'User Pengajuan Ormas'}
                    </span>
                  </dd>
                </div>

                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500 dark:text-slate-400 font-medium">Nomor Telepon / WA</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 sm:text-right">
                    {selectedUserForDetail.telepon || '-'}
                  </dd>
                </div>

                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500 dark:text-slate-400 font-medium">Status Akun</dt>
                  <dd className="sm:text-right">
                    <TableBadge status={selectedUserForDetail.status} />
                  </dd>
                </div>

                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500 dark:text-slate-400 font-medium">Tanggal Terdaftar</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 sm:text-right">
                    {selectedUserForDetail.tanggalDaftar || '-'}
                  </dd>
                </div>

                <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-slate-500 dark:text-slate-400 font-medium">Terakhir Login</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 sm:text-right">
                    {selectedUserForDetail.terakhirLogin || '-'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedUserForDetail(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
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
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
              >
                Edit Akun Ini
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================
          MODAL: HAPUS PENGGUNA
      ======================================================== */}
      {selectedUserForDelete && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto modal-backdrop"
          onClick={() => setSelectedUserForDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-xl max-w-sm w-full p-5 shadow-xl border border-slate-200 dark:border-slate-800 space-y-4 text-center my-auto modal-card"
          >
            <div className="w-11 h-11 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-100 dark:border-rose-900/60 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>

            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Hapus Akun Pengguna?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Apakah Anda yakin ingin menghapus akun{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {selectedUserForDelete.nama}
                </strong>{' '}
                ({selectedUserForDelete.email})? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>

            <div className="pt-1 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedUserForDelete(null)}
                className="w-full py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                className="w-full py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors cursor-pointer"
              >
                Hapus Akun
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
