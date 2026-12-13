import React from "react";
import Image from "next/image";
import Link from "next/link";
import AppleAuroraPanel from "@/components/auth/AppleAuroraPanel";

interface AuthSplitLayoutProps {
  leftTitle: React.ReactNode;
  leftDescription: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Shared Apple-style split-screen shell for authentication routes (/login, /register):
 * interactive inset aurora left panel and cardless minimal form area on the right.
 */
export default function AuthSplitLayout({
  leftTitle,
  leftDescription,
  maxWidthClass = "max-w-[460px] lg:max-w-none",
  children,
}: AuthSplitLayoutProps) {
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

          <div className="my-auto w-full">
            <div className="flex items-center gap-3">
              <Image
                src="/assets/pic/logo_kabupatenmimika_removebg.png"
                alt="Lambang Kabupaten Mimika"
                width={40}
                height={40}
                priority
                className="h-10 w-10 object-contain shrink-0"
              />
              <span className="h-7 w-px bg-white/20" aria-hidden="true" />
              <Image
                src="/assets/pic/logo_kesbangpol.jpeg"
                alt="Logo Kesbangpol Kabupaten Mimika"
                width={40}
                height={40}
                priority
                className="h-10 w-10 rounded-xl object-contain bg-black shrink-0 ring-1 ring-white/20"
              />
              <span className="h-7 w-px bg-white/20" aria-hidden="true" />
              <Image
                src="/assets/pic/meno_adapted.png"
                alt="Logo MENOSIDAK KANDA"
                width={40}
                height={40}
                priority
                className="h-10 w-10 object-contain shrink-0"
              />
            </div>

            <h1 className="mt-7 text-[34px] xl:text-[44px] 2xl:text-[48px] font-semibold tracking-[-0.036em] leading-[1.1] text-white font-heading">
              {leftTitle}
            </h1>
            <p className="mt-4 text-[15px] xl:text-[16px] text-white/75 leading-[1.55] tracking-[-0.01em] max-w-2xl">
              {leftDescription}
            </p>
          </div>

          <p className="text-[12px] text-white/50 tracking-[-0.005em]">
            &copy; 2026 Badan Kesatuan Bangsa dan Politik Kabupaten Mimika
          </p>
        </AppleAuroraPanel>
      </div>

      {/* Right Panel: Cardless Minimal Form Surface */}
      <main className="lg:col-span-6 flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 lg:px-14 lg:py-12 xl:px-20 2xl:px-24 bg-white dark:bg-[#000000]">
        {/* Mobile Header */}
        <header className="flex lg:hidden items-center justify-between">
          <div className="flex items-center gap-2">
            <Image
              src="/assets/pic/logo_kabupatenmimika_removebg.png"
              alt="Lambang Kabupaten Mimika"
              width={32}
              height={32}
              priority
              className="h-8 w-8 object-contain shrink-0"
            />
            <Image
              src="/assets/pic/logo_kesbangpol.jpeg"
              alt="Logo Kesbangpol Kabupaten Mimika"
              width={32}
              height={32}
              priority
              className="h-8 w-8 rounded-lg object-contain bg-black shrink-0 ring-1 ring-black/10"
            />
            <Image
              src="/assets/pic/meno_adapted.png"
              alt="Logo MENOSIDAK KANDA"
              width={32}
              height={32}
              priority
              className="h-8 w-8 object-contain shrink-0"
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

        {/* Centered Cardless Content */}
        <div className={`w-full ${maxWidthClass} mx-auto my-auto py-8`}>
          {children}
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
