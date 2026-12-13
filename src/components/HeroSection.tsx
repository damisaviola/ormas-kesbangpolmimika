import Image from "next/image";
import Link from "next/link";
import { PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";

interface HeroSectionProps {
  dashboardHref?: string | null;
}

export default function HeroSection({ dashboardHref = null }: HeroSectionProps) {
  return (
    <section
      id="beranda"
      className="relative w-full pt-[68px] bg-white"
    >
      {/* Full-Viewport Apple-Style Architectural Hero */}
      <div className="relative w-full h-[calc(100dvh-70px)] min-h-[520px] flex items-center justify-center overflow-hidden bg-[#1D1D1F]">
        <Image
          src="/assets/pic/pemda.jpeg"
          alt="Gedung Pusat Pemerintahan Kantor Bupati Kabupaten Mimika"
          fill
          priority
          sizes="100vw"
          quality={85}
          className="object-cover object-center blur-[3px] scale-[1.03] hero-bg-enter"
        />

        {/* Smooth Balanced Apple Keynote Scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/40 to-black/50"
        />

        {/* Centered Apple Display Typography & Minimalist Merah-Putih CTAs */}
        <div className={`relative z-10 ${PUBLIC_CONTAINER_CLASS} text-center`}>
          <div className="max-w-3xl mx-auto space-y-4">
            <p className="hero-enter hero-enter-1 inline-flex items-center gap-2 text-[13px] sm:text-[14px] font-medium tracking-[-0.005em] text-white/90">
              <span
                className="inline-flex h-1.5 w-4 rounded-full overflow-hidden border border-white/40 shrink-0"
                aria-hidden="true"
              >
                <span className="w-1/2 h-full bg-[#C8102E]" />
                <span className="w-1/2 h-full bg-white" />
              </span>
              <span>Badan Kesatuan Bangsa dan Politik Kabupaten Mimika</span>
            </p>

            <h1 className="hero-enter hero-enter-2 text-[40px] sm:text-[54px] md:text-[62px] lg:text-[70px] font-semibold tracking-[-0.04em] leading-[1.04] font-heading text-white">
              MENOSIDAK KANDA
            </h1>

            <p className="hero-enter hero-enter-3 text-[17px] sm:text-[19px] md:text-[21px] font-normal tracking-[-0.016em] leading-[1.45] text-white/88 max-w-2xl mx-auto">
              Sistem Pengelolaan Data Organisasi Kemasyarakatan Kabupaten Mimika.
            </p>
          </div>

          <div className="hero-enter hero-enter-4 mt-8 flex flex-wrap items-center justify-center gap-3.5">
            {dashboardHref ? (
              <Link
                href={dashboardHref}
                className="inline-flex items-center justify-center min-w-[168px] px-8 py-3 rounded-full bg-[#C8102E] hover:bg-[#B00E28] text-white font-medium text-[15px] tracking-[-0.01em]"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-w-[138px] px-7 py-3 rounded-full bg-[#C8102E] hover:bg-[#B00E28] text-white font-medium text-[15px] tracking-[-0.01em]"
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  className="inline-flex items-center justify-center min-w-[138px] px-7 py-3 rounded-full bg-white/95 hover:bg-white text-[#C8102E] font-medium text-[15px] tracking-[-0.01em] border border-white/70"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Minimalist Merah-Putih Hairline Accent Divider */}
      <div className="h-[2px] w-full flex border-b border-black/[0.06]" aria-hidden="true">
        <span className="w-1/2 h-full bg-[#C8102E]" />
        <span className="w-1/2 h-full bg-white" />
      </div>
    </section>
  );
}
