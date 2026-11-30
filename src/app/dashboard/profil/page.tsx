'use client';

import React, { useState } from 'react';

export default function ProfilPage() {
  // Email state
  const [email, setEmail] = useState('admin.kesbangpol@mimikakab.go.id');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      return;
    }
    setEmailStatus('saving');
    setTimeout(() => {
      setEmailStatus('saved');
      setTimeout(() => setEmailStatus('idle'), 3000);
    }, 400);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword) {
      setPasswordStatus({
        type: 'error',
        message: 'Masukkan kata sandi saat ini untuk konfirmasi keamanan.',
      });
      return;
    }

    if (newPassword.length < 6) {
      setPasswordStatus({
        type: 'error',
        message: 'Kata sandi baru minimal terdiri dari 6 karakter.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordStatus({
        type: 'error',
        message: 'Konfirmasi kata sandi tidak cocok dengan kata sandi baru.',
      });
      return;
    }

    // Success
    setPasswordStatus({
      type: 'success',
      message: 'Kata sandi akun administrator berhasil diperbarui.',
    });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');

    setTimeout(() => {
      setPasswordStatus({ type: 'idle' });
    }, 3500);
  };

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Header Halaman Full-Width */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Pengaturan Akun Administrator
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Kelola alamat email kedinasan dan keamanan akses sistem SI-ORMAS Kesbangpol Mimika.
          </p>
        </div>
        <div className="self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]"></span>
            Akun Aktif
          </span>
        </div>
      </div>

      {/* Bagian 1: Email Kedinasan */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06]">
          <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
            Email Administrator
          </h2>
          <p className="text-[12px] text-[#86868B] mt-0.5">
            Alamat email ini digunakan untuk proses masuk ke dashboard dan penerimaan notifikasi verifikasi berkas ormas.
          </p>
        </div>

        <form onSubmit={handleEmailSubmit} className="p-5 sm:p-6 space-y-5">
          {emailStatus === 'saved' && (
            <div className="p-3.5 rounded-xl bg-[#34C759]/10 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158] flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Alamat email berhasil diperbarui.
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
              Email Kedinasan Resmi
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#86868B]">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] border border-transparent rounded-xl text-[#1D1D1F] dark:text-white font-medium focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 transition-colors"
                placeholder="nama@mimikakab.go.id"
              />
            </div>
            <p className="text-[11px] text-[#86868B]">
              Email terdaftar untuk autentikasi sistem dan notifikasi tugas verifikasi.
            </p>
          </div>

          <div className="pt-1 flex items-center gap-3">
            <button
              type="submit"
              disabled={emailStatus === 'saving'}
              className="px-5 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {emailStatus === 'saving' ? 'Menyimpan...' : 'Simpan Email'}
            </button>
          </div>
        </form>
      </div>

      {/* Bagian 2: Keamanan & Kata Sandi */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Keamanan & Kata Sandi
            </h2>
            <p className="text-[12px] text-[#86868B] mt-0.5">
              Perbarui kata sandi akun secara berkala untuk menjaga integritas data sistem.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords(!showPasswords)}
            className="text-[12px] text-[#0071E3] dark:text-[#0A84FF] hover:underline font-medium self-start sm:self-auto cursor-pointer"
          >
            {showPasswords ? 'Sembunyikan Kata Sandi' : 'Tampilkan Kata Sandi'}
          </button>
        </div>

        <form onSubmit={handlePasswordSubmit} className="p-5 sm:p-6 space-y-5">
          {passwordStatus.type === 'error' && (
            <div className="p-3.5 rounded-xl bg-[#FF3B30]/10 text-[12px] font-medium text-[#D70015] dark:text-[#FF6961] flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {passwordStatus.message}
            </div>
          )}

          {passwordStatus.type === 'success' && (
            <div className="p-3.5 rounded-xl bg-[#34C759]/10 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158] flex items-center gap-2">
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {passwordStatus.message}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Kata Sandi Saat Ini
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] border border-transparent rounded-xl text-[#1D1D1F] dark:text-white focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Kata Sandi Baru
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 6 karakter"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] border border-transparent rounded-xl text-[#1D1D1F] dark:text-white focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Ulangi Kata Sandi
              </label>
              <input
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] border border-transparent rounded-xl text-[#1D1D1F] dark:text-white focus:bg-white dark:focus:bg-[#2C2C2E] focus:border-[#0071E3]/50 focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 transition-colors"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              className="px-5 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
            >
              Perbarui Kata Sandi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
