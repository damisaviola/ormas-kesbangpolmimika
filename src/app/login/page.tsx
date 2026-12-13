"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginUserAction } from "@/actions/auth";
import { isKesbangpolStaffRole } from "@/lib/menosidak";
import { saveLoginNotice } from "@/services/notificationService";
import AuthSplitLayout from "@/components/auth/AuthSplitLayout";
import {
  AUTH_INPUT_CLASS,
  AUTH_LABEL_CLASS,
  AUTH_PRIMARY_BUTTON_CLASS,
  AuthAlert,
  AuthSpinner,
  PasswordInput,
} from "@/components/auth/AuthFields";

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
      setErrorMessage("Silakan isi Surel atau Nama Pengguna dan Kata Sandi Anda.");
      return;
    }

    setIsLoading(true);

    try {
      const result = await loginUserAction({
        username,
        password,
      });

      if (!result.success || !result.user) {
        setErrorMessage(
          result.error || "Login gagal. Periksa kembali email dan kata sandi Anda."
        );
        setIsLoading(false);
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.removeItem("siormas_submissions_list");
        localStorage.removeItem("siormas_notifications_cache_v1");
        localStorage.setItem("kesbangpol_user", JSON.stringify(result.user));
        saveLoginNotice({
          nama: result.user.nama || "Pengguna",
          roleLabel: isKesbangpolStaffRole(result.user.role) ? "Superadmin" : "Portal Ormas",
          ormasNama: result.user.ormasNama || result.user.instansi || null,
          waktu: new Date().toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        window.dispatchEvent(new Event("storage"));
      }

      if (isKesbangpolStaffRole(result.user.role)) {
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
    <AuthSplitLayout
      leftTitle={
        <>
          Portal Layanan
          <span className="block">Ormas Mimika.</span>
        </>
      }
      leftDescription="Pendaftaran dan pengelolaan data organisasi kemasyarakatan Badan Kesbangpol Kabupaten Mimika."
      maxWidthClass="max-w-[360px]"
    >
      <div>
        <h2 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.028em] leading-tight text-[#1D1D1F] dark:text-white font-heading">
          Masuk
        </h2>
        <p className="mt-1.5 text-[13.5px] text-[#6E6E73] dark:text-[#98989D] tracking-[-0.008em]">
          Gunakan akun Kesbangpol atau Ormas Anda.
        </p>
      </div>

      {errorMessage && <AuthAlert variant="error" message={errorMessage} />}

      <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className={AUTH_LABEL_CLASS}>
            Email atau Nama Pengguna
          </label>
          <input
            id="login-email"
            type="text"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="nama@email.com atau username"
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="login-password" className={AUTH_LABEL_CLASS}>
            Kata Sandi
          </label>
          <PasswordInput
            id="login-password"
            value={password}
            onChange={setPassword}
            showPassword={showPassword}
            onToggleShow={() => setShowPassword((prev) => !prev)}
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className={AUTH_PRIMARY_BUTTON_CLASS}
        >
          {isLoading ? (
            <>
              <AuthSpinner />
              <span>Memverifikasi...</span>
            </>
          ) : (
            <span>Masuk</span>
          )}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-black/[0.06] dark:border-white/[0.08] text-center lg:text-left text-[13px] text-[#6E6E73] dark:text-[#98989D]">
        <span>Belum memiliki akun? </span>
        <Link
          href="/register"
          className="font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
        >
          Buat akun
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
