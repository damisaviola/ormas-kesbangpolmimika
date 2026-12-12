'use client';

import React, { useEffect, useState } from 'react';

export default function OrmasProfilPage() {
  const [userId, setUserId] = useState('');
  const [currentEmailRef, setCurrentEmailRef] = useState('');
  const [namaOrmas, setNamaOrmas] = useState('Organisasi Belum Didaftarkan');
  const [nama, setNama] = useState('');
  const [nik, setNik] = useState('');
  const [email, setEmail] = useState('');
  const [telepon, setTelepon] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [alamat, setAlamat] = useState('');

  const [notifWa, setNotifWa] = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [saved, setSaved] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    const raw = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
    const session = raw ? JSON.parse(raw) : null;
    if (!session) return;

    const params = new URLSearchParams({ type: 'ormas' });
    if (session.id) params.set('id', session.id);
    if (session.email) params.set('email', session.email);

    fetch(`/api/profil?${params.toString()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.success && json.data) {
          const d = json.data;
          setUserId(d.id || '');
          setNama(d.nama || '');
          setNik(d.nik || '');
          setEmail(d.email || '');
          setCurrentEmailRef(d.email || '');
          setTelepon(d.telepon || '');
          setJabatan(d.jabatan || '');
          setAlamat(d.alamatTinggal || '');
          if (d.namaOrmas) setNamaOrmas(d.namaOrmas);
          setNotifWa(Boolean(d.notifWa ?? true));
          setNotifEmail(Boolean(d.notifEmail ?? true));
        } else {
          if (session.id) setUserId(session.id);
          if (session.nama) setNama(session.nama);
          if (session.email) {
            setEmail(session.email);
            setCurrentEmailRef(session.email);
          }
          if (session.telepon) setTelepon(session.telepon);
          if (session.ormasNama) setNamaOrmas(session.ormasNama);
        }
      })
      .catch(() => {
        if (!active) return;
        if (session.id) setUserId(session.id);
        if (session.nama) setNama(session.nama);
        if (session.email) {
          setEmail(session.email);
          setCurrentEmailRef(session.email);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const persistProfileToDb = async (overrideNotif?: { wa?: boolean; email?: boolean }) => {
    setIsSavingProfile(true);
    setProfileError('');
    try {
      const res = await fetch('/api/profil', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: userId || undefined,
          currentEmail: currentEmailRef || email,
          action: 'update_profile',
          nama,
          nik,
          email,
          telepon,
          jabatan,
          alamatTinggal: alamat,
          notifWa: overrideNotif?.wa ?? notifWa,
          notifEmail: overrideNotif?.email ?? notifEmail,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setProfileError(json.message || 'Gagal menyimpan profil ke database.');
        return;
      }

      setCurrentEmailRef(json.data?.email || email);
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('kesbangpol_user');
        const parsed = stored ? JSON.parse(stored) : {};
        localStorage.setItem(
          'kesbangpol_user',
          JSON.stringify({
            ...parsed,
            nama: json.data?.nama || nama,
            email: json.data?.email || email,
            telepon: json.data?.telepon || telepon,
          })
        );
        window.dispatchEvent(new Event('storage'));
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 3500);
    } catch {
      setProfileError('Gagal menghubungi server database.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistProfileToDb();
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordSuccess(false);
    setPasswordFeedback('');

    if (!oldPassword || !newPassword || !confirmPassword) {
      setPasswordFeedback('Silakan lengkapi semua kolom kata sandi.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback('Kata sandi baru dan konfirmasi tidak cocok!');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback('Kata sandi baru minimal 6 karakter!');
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await fetch('/api/profil', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: userId || undefined,
          currentEmail: currentEmailRef || email,
          action: 'change_password',
          currentPassword: oldPassword,
          newPassword,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setPasswordFeedback(json.message || 'Gagal memperbarui kata sandi.');
        return;
      }

      setPasswordSuccess(true);
      setPasswordFeedback('Kata sandi berhasil diperbarui di database.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordFeedback(''), 3500);
    } catch {
      setPasswordFeedback('Gagal menghubungkan ke server database.');
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="w-full space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Profil Akun
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Biodata penanggung jawab akun dan keamanan ({namaOrmas}).
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158] self-start sm:self-auto">
          <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]" />
          Akun Aktif
        </span>
      </div>

      {saved && (
        <div className="p-3.5 rounded-xl bg-[#34C759]/10 text-[12.5px] font-medium text-[#1D8A38] dark:text-[#30D158]">
          Perubahan profil akun berhasil disimpan ke database.
        </div>
      )}

      {profileError && (
        <div className="p-3.5 rounded-xl bg-[#FF3B30]/10 text-[12.5px] font-medium text-[#D70015] dark:text-[#FF6961]">
          {profileError}
        </div>
      )}

      {/* Card 1: Personal Info */}
      <form
        onSubmit={handleProfileSubmit}
        className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06]">
          <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
            Identitas Akun
          </h2>
          <p className="text-[12px] text-[#86868B] mt-0.5">
            Digunakan untuk koordinasi verifikasi berkas oleh Bakesbangpol.
          </p>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Nama Lengkap (Sesuai KTP)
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
                NIK
              </label>
              <input
                type="text"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="16 digit NIK"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl font-mono text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Jabatan dalam Organisasi
              </label>
              <input
                type="text"
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                placeholder="Ketua Umum / Sekretaris / Pengurus"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Nomor WhatsApp / Telepon
              </label>
              <input
                type="text"
                value={telepon}
                onChange={(e) => setTelepon(e.target.value)}
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Alamat Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Alamat Domisili
              </label>
              <input
                type="text"
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Alamat di Kabupaten Mimika"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSavingProfile}
              className="px-5 py-2 rounded-full text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSavingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </div>
      </form>

      {/* Card 2: Password */}
      <form
        onSubmit={handlePasswordSubmit}
        className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06]">
          <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
            Keamanan &amp; Kata Sandi
          </h2>
          <p className="text-[12px] text-[#86868B] mt-0.5">
            Perbarui kata sandi akun Anda secara aman.
          </p>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {passwordFeedback && (
            <div
              className={`p-3 rounded-xl text-[12px] font-medium ${
                passwordSuccess
                  ? 'bg-[#34C759]/10 text-[#1D8A38] dark:text-[#30D158]'
                  : 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
              }`}
            >
              {passwordFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Kata Sandi Saat Ini
              </label>
              <input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Kata Sandi Baru
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 6 karakter"
                className="w-full px-3.5 py-2.5 text-[13px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                Ulangi Kata Sandi Baru
              </label>
              <input
                type="password"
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
        </div>
      </form>

      {/* Card 3: Notification Preferences */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-black/[0.05] dark:border-white/[0.06]">
          <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
            Preferensi Notifikasi
          </h2>
          <p className="text-[12px] text-[#86868B] mt-0.5">
            Pilihan tersimpan otomatis ke database akun Anda.
          </p>
        </div>

        <div className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
          <label className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
            <div>
              <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white">
                Notifikasi WhatsApp
              </p>
              <p className="text-[12px] text-[#86868B] mt-0.5">
                Pemberitahuan pembaruan status berkas ke nomor WhatsApp terdaftar.
              </p>
            </div>
            <input
              type="checkbox"
              checked={notifWa}
              onChange={(e) => {
                const next = e.target.checked;
                setNotifWa(next);
                persistProfileToDb({ wa: next });
              }}
              className="w-4 h-4 accent-[#0071E3] rounded"
            />
          </label>

          <label className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
            <div>
              <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white">
                Notifikasi Email
              </p>
              <p className="text-[12px] text-[#86868B] mt-0.5">
                Salinan bukti pengajuan, jadwal tinjauan, dan surat tanda terdaftar ke email Anda.
              </p>
            </div>
            <input
              type="checkbox"
              checked={notifEmail}
              onChange={(e) => {
                const next = e.target.checked;
                setNotifEmail(next);
                persistProfileToDb({ email: next });
              }}
              className="w-4 h-4 accent-[#0071E3] rounded"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
