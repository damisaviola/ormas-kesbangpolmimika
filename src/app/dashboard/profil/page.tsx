'use client';

import React, { useEffect, useState } from 'react';

export default function ProfilPage() {
  const [userId, setUserId] = useState<string>('');
  const [currentEmailRef, setCurrentEmailRef] = useState<string>('admin.kesbangpol@mimikakab.go.id');
  const [nama, setNama] = useState('Administrator Kesbangpol');
  const [email, setEmail] = useState('admin.kesbangpol@mimikakab.go.id');
  const [telepon, setTelepon] = useState('');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [emailMessage, setEmailMessage] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  useEffect(() => {
    let active = true;
    const raw = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
    const session = raw ? JSON.parse(raw) : null;
    const params = new URLSearchParams({ type: 'admin' });
    if (session?.id) params.set('id', session.id);
    if (session?.email) params.set('email', session.email);

    fetch(`/api/profil?${params.toString()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json.success || !json.data) return;
        setUserId(json.data.id || '');
        setNama(json.data.nama || '');
        setEmail(json.data.email || '');
        setCurrentEmailRef(json.data.email || '');
        setTelepon(json.data.telepon || '');
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) return;

    setEmailStatus('saving');
    setEmailMessage('');
    try {
      const res = await fetch('/api/profil', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: userId || undefined,
          currentEmail: currentEmailRef,
          action: 'update_profile',
          nama,
          email,
          telepon,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setEmailStatus('error');
        setEmailMessage(json.message || 'Gagal memperbarui profil administrator.');
        return;
      }

      setCurrentEmailRef(json.data?.email || email);
      if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('kesbangpol_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          localStorage.setItem(
            'kesbangpol_user',
            JSON.stringify({
              ...parsed,
              nama: json.data?.nama || nama,
              email: json.data?.email || email,
              telepon: json.data?.telepon || telepon,
            })
          );
        }
      }

      setEmailStatus('saved');
      setTimeout(() => setEmailStatus('idle'), 3000);
    } catch {
      setEmailStatus('error');
      setEmailMessage('Gagal menghubungi server database.');
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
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

    setIsSavingPassword(true);
    try {
      const res = await fetch('/api/profil', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: userId || undefined,
          currentEmail: currentEmailRef,
          action: 'change_password',
          currentPassword,
          newPassword,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setPasswordStatus({
          type: 'error',
          message: json.message || 'Gagal memperbarui kata sandi.',
        });
        return;
      }

      setPasswordStatus({
        type: 'success',
        message: 'Kata sandi administrator berhasil disimpan ke database.',
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordStatus({ type: 'idle' }), 3500);
    } catch {
      setPasswordStatus({
        type: 'error',
        message: 'Gagal menghubungi server database.',
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="w-full space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Pengaturan Akun Administrator
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Kelola identitas kedinasan dan keamanan akun yang tersimpan di database.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158] self-start sm:self-auto">
          <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]" />
          Akun Aktif
        </span>
      </div>

      {/* Bagian 1: Identitas & Email */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06]">
          <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
            Profil &amp; Email Administrator
          </h2>
          <p className="text-[12px] text-[#86868B] mt-0.5">
            Digunakan untuk autentikasi sistem dan pelaporan.
          </p>
        </div>

        <form onSubmit={handleEmailSubmit} className="p-5 sm:p-6 space-y-4">
          {emailStatus === 'saved' && (
            <div className="p-3 rounded-xl bg-[#34C759]/10 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158]">
              Perubahan profil berhasil disimpan ke database.
            </div>
          )}
          {emailStatus === 'error' && (
            <div className="p-3 rounded-xl bg-[#FF3B30]/10 text-[12px] font-medium text-[#D70015] dark:text-[#FF6961]">
              {emailMessage}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Email Kedinasan
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={emailStatus === 'saving'}
              className="px-5 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {emailStatus === 'saving' ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>

      {/* Bagian 2: Keamanan & Kata Sandi */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Keamanan &amp; Kata Sandi
            </h2>
            <p className="text-[12px] text-[#86868B] mt-0.5">
              Perubahan kata sandi langsung divalidasi terhadap database MySQL.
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
            <div className="p-3.5 rounded-xl bg-[#FF3B30]/10 text-[12px] font-medium text-[#D70015] dark:text-[#FF6961]">
              {passwordStatus.message}
            </div>
          )}

          {passwordStatus.type === 'success' && (
            <div className="p-3.5 rounded-xl bg-[#34C759]/10 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158]">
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
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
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
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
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
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={isSavingPassword}
              className="px-5 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.07] transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSavingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
