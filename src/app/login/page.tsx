"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginUserAction } from "@/actions/auth";
import AppleAuroraPanel from "@/components/auth/AppleAuroraPanel";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!username || !password) {
      setErrorMessage("Silakan isi Alamat E-Mail dan Kata Sandi Anda.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await loginUserAction({ username, password });

      if (!result.success || !result.user) {
        setErrorMessage(
          result.error || "Login gagal. Periksa kembali email dan kata sandi Anda."
        );
        setIsLoading(false);
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem("kesbangpol_user", JSON.stringify(result.user));
      }

      if (
        result.user.role === "superadmin" ||
        result.user.role === "verifikator"
      ) {
        router.push("/dashboard");
      } else {
        router.push("/dashboard-ormas");
      }
    } catch (err) {
      console.error("Kesalahan koneksi login:", err);
      setErrorMessage(
        "Gagal menghubungkan ke server. Pastikan layanan database aktif."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7] grid grid-cols-1 lg:grid-cols-12 font-sans antialiased">
      {/* Left Panel: Inset Rounded Apple Aurora Frame (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 p-3.5 xl:p-4">
        <AppleAuroraPanel className="flex w-full flex-1 rounded-[28px] xl:rounded-[32px] p-9 xl:p-12 ring-1 ring-inset ring-white/[0.14] shadow-[0_14px_40px_rgba(0,0,0,0.08)]">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-[13px] font-medium text-white/75 hover:text-white transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.75}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              <span>Beranda</span>
            </Link>
          </div>

          <div className="my-auto max-w-[400px]">
            <div className="flex items-center gap-3">
              <Image
                src="/assets/pic/logo_kabupatenmimika_removebg.png"
                alt="Lambang Kabupaten Mimika"
                width={40}
                height={40}
                priority
                className="h-10 w-auto object-contain"
              />
              <span
                className="h-7 w-px bg-white/20"
                aria-hidden="true"
              />
              <Image
                src="/assets/pic/meno_adapted.png"
                alt="Logo Bakesbangpol Mimika"
                width={40}
                height={40}
                priority
                className="h-10 w-auto object-contain"
              />
            </div>

            <h1 className="mt-7 text-[34px] xl:text-[40px] font-semibold tracking-[-0.036em] leading-[1.1] text-white font-heading">
              Portal Layanan
              <span className="block">Ormas Mimika.</span>
            </h1>
            <p className="mt-4 text-[15px] text-white/75 leading-[1.55] tracking-[-0.01em] max-w-[350px]">
              Pengajuan SKT dan pengelolaan data organisasi kemasyarakatan Badan
              Kesbangpol Kabupaten Mimika.
            </p>
          </div>

          <p className="text-[12px] text-white/50 tracking-[-0.005em]">
            &copy; 2026 Badan Kesatuan Bangsa dan Politik Kabupaten Mimika
          </p>
        </AppleAuroraPanel>
      </div>

      {/* Right Panel: Cardless Minimal Form Surface */}
      <main className="lg:col-span-6 flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 lg:p-14 xl:p-16 bg-white dark:bg-[#000000]">
        {/* Mobile Header */}
        <header className="flex lg:hidden items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Image
              src="/assets/pic/logo_kabupatenmimika_removebg.png"
              alt="Lambang Kabupaten Mimika"
              width={32}
              height={32}
              priority
              className="h-8 w-auto object-contain"
            />
            <Image
              src="/assets/pic/meno_adapted.png"
              alt="Logo Bakesbangpol Mimika"
              width={32}
              height={32}
              priority
              className="h-8 w-auto object-contain"
            />
            <span className="text-[13px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-white">
              SI-ORMAS
            </span>
          </div>
          <Link
            href="/"
            className="text-[13px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98989D] dark:hover:text-white transition-colors"
          >
            Beranda
          </Link>
        </header>

        <div className="hidden lg:block" aria-hidden="true" />

        {/* Centered Cardless Sign-In Form */}
        <div className="w-full max-w-[360px] mx-auto my-auto py-8">
          <div>
            <h2 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.028em] leading-tight text-[#1D1D1F] dark:text-white font-heading">
              Masuk
            </h2>
            <p className="mt-1.5 text-[13.5px] text-[#6E6E73] dark:text-[#98989D] tracking-[-0.008em]">
              Gunakan akun Kesbangpol atau Ormas Anda.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-6 rounded-[14px] bg-[#FF3B30]/[0.08] dark:bg-[#FF453A]/[0.14] border border-[#FF3B30]/20 px-3.5 py-2.5 text-[12.5px] font-medium text-[#D70015] dark:text-[#FF6961] leading-snug"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="nama@email.com"
                className="w-full h-11 px-3.5 bg-white dark:bg-[#1C1C1E] border border-[#D2D2D7]/90 dark:border-white/[0.16] hover:border-[#B8B8C0] dark:hover:border-white/[0.24] focus:border-[#0071E3] focus:ring-[3px] focus:ring-[#0071E3]/15 rounded-[14px] text-[14px] text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full h-11 pl-3.5 pr-10 bg-white dark:bg-[#1C1C1E] border border-[#D2D2D7]/90 dark:border-white/[0.16] hover:border-[#B8B8C0] dark:hover:border-white/[0.24] focus:border-[#0071E3] focus:ring-[3px] focus:ring-[#0071E3]/15 rounded-[14px] text-[14px] text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.6}
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.6}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.6}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 mt-2 bg-[#0071E3] hover:bg-[#0077ED] active:scale-[0.99] dark:bg-[#0A84FF] dark:hover:bg-[#2094FF] text-white font-medium text-[14px] tracking-[-0.01em] rounded-full transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <svg
                    className="animate-spin h-4 w-4 text-white"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <span>Masuk</span>
              )}
            </button>
          </form>

          {/* Quiet Register Link */}
          <div className="mt-8 pt-6 border-t border-black/[0.06] dark:border-white/[0.08] text-center lg:text-left text-[13px] text-[#6E6E73] dark:text-[#98989D]">
            <span>Belum memiliki akun? </span>
            <Link
              href="/register"
              className="font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
            >
              Daftar sekarang
            </Link>
          </div>
        </div>

        {/* Mobile Footer */}
        <footer className="lg:hidden py-4 text-center text-[11px] text-[#86868B] tracking-[-0.005em]">
          &copy; 2026 Badan Kesatuan Bangsa dan Politik Kabupaten Mimika
        </footer>
        <div className="hidden lg:block" aria-hidden="true" />
      </main>
    </div>
  );
}
