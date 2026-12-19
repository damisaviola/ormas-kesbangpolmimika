"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("Application runtime error:", error);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col">
      {/* Top Merah-Putih Accent */}
      <div className="h-[3px] w-full flex" aria-hidden="true">
        <span className="w-1/2 h-full bg-[#C8102E]" />
        <span className="w-1/2 h-full bg-white" />
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg bg-white rounded-[28px] border border-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-8 sm:p-11 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#F5F5F7] mb-7">
            <Image
              src="/assets/pic/logo_kabupatenmimika_removebg.png"
              alt="Lambang Kabupaten Mimika"
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
            <span aria-hidden="true" className="h-4 w-px bg-black/10" />
            <Image
              src="/assets/pic/logo_kesbangpol.jpeg"
              alt="Logo Kesbangpol Mimika"
              width={28}
              height={28}
              className="h-7 w-7 rounded-md object-contain bg-black"
            />
            <span aria-hidden="true" className="h-4 w-px bg-black/10" />
            <Image
              src="/assets/pic/meno_adapted.png"
              alt="Logo MENOSIDAK KANDA"
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
          </div>

          <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-[#C8102E]/10 text-[#C8102E] flex items-center justify-center">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
              />
            </svg>
          </div>

          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#C8102E] mb-1.5">
            Terjadi Kendala Sistem
          </p>

          <h1 className="text-[22px] sm:text-[25px] font-semibold tracking-[-0.025em] text-[#1D1D1F] font-heading">
            Halaman Tidak Dapat Dimuat
          </h1>

          <p className="mt-3 text-[14.5px] leading-[1.6] text-[#6E6E73]">
            Terjadi gangguan sementara saat memproses permintaan Anda. Silakan muat ulang halaman atau kembali ke beranda.
          </p>

          {error.digest && (
            <p className="mt-3 text-[11.5px] font-mono text-[#86868B]">
              Kode Referensi: {error.digest}
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center justify-center min-w-[155px] px-6 py-2.5 rounded-full bg-[#C8102E] hover:bg-[#B00E28] text-white font-medium text-[14px] tracking-[-0.01em] transition-colors cursor-pointer"
            >
              Coba Muat Ulang
            </button>
            <Link
              href="/"
              className="inline-flex items-center justify-center min-w-[155px] px-6 py-2.5 rounded-full bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] font-medium text-[14px] tracking-[-0.01em] border border-black/[0.12] transition-colors"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>

      <footer className="py-5 text-center text-[12px] text-[#86868B]">
        &copy; 2026 Badan Kesatuan Bangsa dan Politik Kabupaten Mimika &middot; MENOSIDAK KANDA
      </footer>
    </main>
  );
}
