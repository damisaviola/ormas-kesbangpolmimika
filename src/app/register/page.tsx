"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function RegisterPage() {
  const router = useRouter();
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [fullName, setFullName] = useState("");
  const [telepon, setTelepon] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!fullName.trim()) {
      setErrorMessage("Nama lengkap penanggung jawab wajib diisi.");
      return;
    }

    if (!email.trim()) {
      setErrorMessage("Alamat email wajib diisi.");
      return;
    }

    if (!password || !confirmPassword) {
      setErrorMessage("Silakan masukkan kata sandi dan konfirmasi kata sandi.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Password dan Konfirmasi Password tidak cocok.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Password minimal harus 6 karakter.");
      return;
    }

    setIsLoading(true);

    try {
      // Menyimpan langsung ke tabel user_pengajuan di MySQL via Prisma Server Action
      const result = await registerUserAction({
        fullName: fullName.trim(),
        telepon: telepon.trim() || undefined,
        email: email.trim().toLowerCase(),
        password,
      });

      if (!result.success) {
        setErrorMessage(result.error || "Pendaftaran gagal diproses.");
        setIsLoading(false);
        return;
      }

      setSuccessMessage(
        "Pendaftaran akun berhasil. Silakan masuk untuk melengkapi profil organisasi Anda..."
      );
      setFullName("");
      setTelepon("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");

      redirectTimerRef.current = setTimeout(() => {
        router.push("/login");
      }, 1500);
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
          Pendaftaran Akun
          <span className="block">Ormas Mimika.</span>
        </>
      }
      leftDescription="Buat akun pemohon untuk mengajukan Surat Keterangan Terdaftar dan melengkapi profil organisasi Anda."
      maxWidthClass="max-w-[390px]"
    >
      <div>
        <h2 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.028em] leading-tight text-[#1D1D1F] dark:text-white font-heading">
          Buat Akun
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[#6E6E73] dark:text-[#98989D] tracking-[-0.008em]">
          Lengkapi data penanggung jawab untuk mulai mendaftar.
        </p>
      </div>

      {errorMessage && <AuthAlert variant="error" message={errorMessage} />}
      {successMessage && <AuthAlert variant="success" message={successMessage} />}

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="register-name" className={AUTH_LABEL_CLASS}>
            Nama Lengkap
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nama lengkap penanggung jawab"
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="register-email" className={AUTH_LABEL_CLASS}>
            Email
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
          <div className="flex items-center justify-between">
            <label htmlFor="register-phone" className={AUTH_LABEL_CLASS}>
              Nomor WhatsApp
            </label>
            <span className="text-[11px] text-[#86868B]">Opsional</span>
          </div>
          <input
            id="register-phone"
            type="tel"
            autoComplete="tel"
            value={telepon}
            onChange={(e) => setTelepon(e.target.value)}
            placeholder="0812-4099-8877"
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="register-password" className={AUTH_LABEL_CLASS}>
              Kata Sandi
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
              Konfirmasi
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
              <span>Mendaftarkan...</span>
            </>
          ) : (
            <span>Buat Akun</span>
          )}
        </button>
      </form>

      <div className="mt-8 pt-6 border-t border-black/[0.06] dark:border-white/[0.08] text-center lg:text-left text-[13px] text-[#6E6E73] dark:text-[#98989D]">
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
