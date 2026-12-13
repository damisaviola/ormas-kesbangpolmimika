"use client";

import { useState } from "react";
import Link from "next/link";
import { registerUserAction } from "@/actions/auth";
import AuthSplitLayout from "@/components/auth/AuthSplitLayout";
import {
  AUTH_INPUT_CLASS,
  AUTH_LABEL_CLASS,
  AUTH_PRIMARY_BUTTON_CLASS,
  AuthAlert,
  AuthSpinner,
  PasswordInput,
} from "@/components/auth/AuthFields";

export default function RegisterForm() {
  const [nama, setNama] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [telepon, setTelepon] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!nama.trim()) {
      setErrorMessage("Nama lengkap wajib diisi.");
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !/^[a-z0-9._-]{3,40}$/.test(cleanUsername)) {
      setErrorMessage(
        "Nama pengguna wajib 3-40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung)."
      );
      return;
    }

    if (!email.trim()) {
      setErrorMessage("Surel wajib diisi.");
      return;
    }

    if (!password || !confirmPassword) {
      setErrorMessage("Kata sandi dan konfirmasi kata sandi wajib diisi.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Kata sandi minimal harus 6 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Kata sandi dan konfirmasi kata sandi tidak cocok.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await registerUserAction({
        fullName: nama.trim(),
        username: cleanUsername,
        email: email.trim().toLowerCase(),
        telepon: telepon.trim() || undefined,
        password,
      });

      if (!result.success) {
        setErrorMessage(result.error || "Pembuatan akun gagal diproses.");
        setIsLoading(false);
        return;
      }

      setSuccessMessage(
        result.message ||
          "Akun berhasil dibuat. Silakan masuk untuk mendaftarkan Ormas Anda di dashboard."
      );
      setNama("");
      setUsername("");
      setEmail("");
      setTelepon("");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      console.error("Kesalahan saat registrasi ke database:", err);
      setErrorMessage(
        "Gagal menghubungkan ke database MySQL. Pastikan koneksi server aktif."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      leftTitle={
        <>
          Buat Akun
          <span className="block">Layanan Ormas.</span>
        </>
      }
      leftDescription="Buat akun pengguna terlebih dahulu. Pendaftaran dan pengajuan data Ormas dilakukan langsung setelah masuk ke dashboard."
      maxWidthClass="max-w-[420px]"
    >
      <div>
        <h2 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.028em] leading-tight text-[#1D1D1F] dark:text-white font-heading">
          Buat Akun
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[#6E6E73] dark:text-[#98989D] tracking-[-0.008em]">
          Setelah membuat akun, masuk ke dashboard untuk mendaftarkan Ormas Anda.
        </p>
      </div>

      {errorMessage && <AuthAlert variant="error" message={errorMessage} />}
      {successMessage && (
        <div className="mt-4 space-y-2.5">
          <AuthAlert variant="success" message={successMessage} />
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-xl bg-[#0071E3] hover:bg-[#0077ED] px-4 py-2.5 text-[13px] font-medium text-white transition-colors"
          >
            Masuk ke Dashboard &rarr;
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="register-name" className={AUTH_LABEL_CLASS}>
              Nama Lengkap <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama lengkap"
              className={AUTH_INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-username" className={AUTH_LABEL_CLASS}>
              Nama Pengguna <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              id="register-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="pengurus.ormas"
              className={AUTH_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="register-email" className={AUTH_LABEL_CLASS}>
              Email <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className={AUTH_INPUT_CLASS}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-phone" className={AUTH_LABEL_CLASS}>
              Telepon
            </label>
            <input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              value={telepon}
              onChange={(e) => setTelepon(e.target.value)}
              placeholder="0812-xxxx-xxxx"
              className={AUTH_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="register-password" className={AUTH_LABEL_CLASS}>
              Kata Sandi <span className="text-[#FF3B30]">*</span>
            </label>
            <PasswordInput
              id="register-password"
              value={password}
              onChange={setPassword}
              showPassword={showPassword}
              onToggleShow={() => setShowPassword((prev) => !prev)}
              placeholder="Min. 6 karakter"
              autoComplete="new-password"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-confirm-password" className={AUTH_LABEL_CLASS}>
              Konfirmasi Sandi <span className="text-[#FF3B30]">*</span>
            </label>
            <PasswordInput
              id="register-confirm-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              showPassword={showPassword}
              onToggleShow={() => setShowPassword((prev) => !prev)}
              placeholder="Ulangi sandi"
              autoComplete="new-password"
              showToggle={false}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className={AUTH_PRIMARY_BUTTON_CLASS}
        >
          {isLoading ? (
            <>
              <AuthSpinner />
              <span>Membuat Akun...</span>
            </>
          ) : (
            <span>Buat Akun</span>
          )}
        </button>
      </form>

      <div className="mt-7 pt-5 border-t border-black/[0.06] dark:border-white/[0.08] text-center lg:text-left text-[13px] text-[#6E6E73] dark:text-[#98989D]">
        <span>Sudah memiliki akun? </span>
        <Link
          href="/login"
          className="font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
        >
          Masuk
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
