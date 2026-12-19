"use client";

import { useEffect } from "react";
import Link from "next/link";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Global application error:", error);
  }, [error]);

  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] font-sans antialiased flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-md bg-white rounded-[28px] border border-black/[0.06] shadow-sm p-8 sm:p-10 text-center">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#C8102E] mb-2">
            Kendala Sistem
          </p>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F]">
            Aplikasi Mengalami Gangguan
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-[#6E6E73]">
            Mohon maaf atas ketidaknyamanan ini. Silakan coba muat ulang halaman atau kembali ke beranda MENOSIDAK KANDA.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="px-6 py-2.5 rounded-full bg-[#C8102E] hover:bg-[#B00E28] text-white font-medium text-[14px] cursor-pointer"
            >
              Muat Ulang
            </button>
            <Link
              href="/"
              className="px-6 py-2.5 rounded-full bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] font-medium text-[14px] border border-black/[0.12]"
            >
              Ke Beranda
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
