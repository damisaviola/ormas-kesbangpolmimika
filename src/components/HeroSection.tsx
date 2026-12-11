import Image from "next/image";
import Link from "next/link";
import RevealOnScroll from "@/components/animations/RevealOnScroll";
import { PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";

export default function HeroSection() {
  return (
    <section
      id="beranda"
      className="relative w-full min-h-dvh flex items-center justify-center pt-24 sm:pt-32 pb-14 sm:pb-24 overflow-hidden border-b border-slate-800 bg-slate-950"
    >
      {/* Background Image Pemda dengan Ambient Glow & Matte Overlay */}
      <div className="absolute inset-0 z-0 w-full h-full">
        <Image
          src="/assets/pic/pemda.jpeg"
          alt="Gedung Pemda Mimika"
          fill
          priority
          sizes="100vw"
          quality={75}
          className="object-cover object-center opacity-30"
        />
        {/* Gradient Overlay untuk Kedalaman Visual yang Elegan */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/75 to-slate-950"></div>
        {/* Lightweight Radial Soft Ambient Light */}
        <div
          className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] sm:w-[850px] lg:w-[1150px] h-[350px] sm:h-[450px] pointer-events-none"
          style={{
            background: "radial-gradient(ellipse at center, rgba(37, 99, 235, 0.16) 0%, rgba(37, 99, 235, 0) 70%)",
          }}
        />
      </div>

      <div className={`relative z-10 ${PUBLIC_CONTAINER_CLASS} text-center space-y-6 sm:space-y-8`}>
        {/* Main Hero Title - Apple Display Proportions */}
        <RevealOnScroll animation="fade-up" duration={500} delay={80}>
          <div className="space-y-4 sm:space-y-5">
            <p className="text-[13px] sm:text-[15px] font-medium text-sky-200/90 tracking-[-0.01em]">
              Badan Kesatuan Bangsa dan Politik Kabupaten Mimika
            </p>
            <h1 className="text-[34px] sm:text-[48px] md:text-[56px] lg:text-[64px] xl:text-[72px] font-semibold tracking-[-0.036em] leading-[1.06] font-heading bg-gradient-to-r from-white via-sky-100 to-blue-200 bg-clip-text text-transparent">
              MENOSIDAK KANDA
            </h1>
            <p className="text-[15px] sm:text-[17px] md:text-[18px] lg:text-[19px] text-slate-300/95 leading-[1.6] max-w-3xl lg:max-w-4xl mx-auto font-normal tracking-[-0.01em]">
              Mengoptimalkan pengelolaan data organisasi kemasyarakatan yang lengkap, akurat, mutakhir, aman, dan akuntabel.
            </p>
          </div>
        </RevealOnScroll>

        {/* Action Buttons - Ringkas & Fokus */}
        <RevealOnScroll animation="fade-up" duration={500} delay={150}>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 sm:px-7 py-3 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white font-medium text-[14px] sm:text-[15px] tracking-[-0.01em] transition-colors"
            >
              <span>Masuk Aplikasi</span>
              <svg className="w-4 h-4 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
              </svg>
            </Link>

            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/10 hover:bg-white/15 text-white font-medium text-[14px] sm:text-[15px] tracking-[-0.01em] border border-white/15 transition-colors"
            >
              <span>Buat Akun</span>
              <span className="text-sky-300" aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </RevealOnScroll>

      </div>
    </section>
  );
}
