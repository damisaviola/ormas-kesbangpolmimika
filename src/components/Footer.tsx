import Image from "next/image";
import Link from "next/link";
import DynamicFooterContact from "@/components/DynamicFooterContact";
import RevealOnScroll from "@/components/animations/RevealOnScroll";
import { PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";

export default function Footer() {
  return (
    <footer id="kontak" className="relative overflow-hidden bg-[#1D1D1F] text-white/75">
      {/* Minimalist Merah-Putih Hairline Accent Matching Hero */}
      <div className="relative z-10 h-[2px] w-full flex" aria-hidden="true">
        <span className="w-1/2 h-full bg-[#C8102E]" />
        <span className="w-1/2 h-full bg-white/90" />
      </div>

      {/* Matching Kantor Bupati Background Image */}
      <Image
        src="/assets/pic/pemda.jpeg"
        alt="Latar Gedung Pusat Pemerintahan Kabupaten Mimika"
        fill
        sizes="100vw"
        quality={80}
        className="object-cover object-center blur-[3px] scale-[1.03]"
      />

      {/* Balanced Dark Apple Scrim for High Readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#111214]/75 via-[#111214]/82 to-[#0B0C0E]/90"
      />

      <div className="relative z-10 py-12 sm:py-16">
        <RevealOnScroll animation="fade-up" duration={600}>
          <div className={`${PUBLIC_CONTAINER_CLASS} space-y-8 text-[13px]`}>
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 pb-8 border-b border-white/15">
              <div className="flex items-start gap-3.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-2 rounded-2xl bg-white/95 backdrop-blur-md ring-1 ring-white/40 shrink-0">
                  <Image
                    src="/assets/pic/logo_kabupatenmimika_removebg.png"
                    alt="Lambang Kabupaten Mimika"
                    width={32}
                    height={32}
                    className="h-8 w-8 object-contain shrink-0"
                  />
                  <span aria-hidden="true" className="h-5 w-px bg-black/10 shrink-0" />
                  <Image
                    src="/assets/pic/logo_kesbangpol.jpeg"
                    alt="Logo Kesbangpol Kabupaten Mimika"
                    width={32}
                    height={32}
                    className="h-8 w-8 rounded-lg object-contain bg-black shrink-0 ring-1 ring-black/10"
                  />
                  <span aria-hidden="true" className="h-5 w-px bg-black/10 shrink-0" />
                  <Image
                    src="/assets/pic/meno_adapted.png"
                    alt="Logo MENOSIDAK KANDA"
                    width={32}
                    height={32}
                    className="h-8 w-8 object-contain shrink-0"
                  />
                </div>
                <div className="space-y-0.5 pt-0.5">
                  <p className="text-[15px] font-semibold text-white tracking-[-0.015em] font-heading">
                    MENOSIDAK KANDA
                  </p>
                  <p className="text-[13px] font-medium text-white/85">
                    Badan Kesatuan Bangsa dan Politik Kabupaten Mimika
                  </p>
                  <p className="text-[12px] text-white/60">
                    Mimika, Papua Tengah
                  </p>
                </div>
              </div>

              <DynamicFooterContact variant="dark" />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12px] text-white/60">
              <p>&copy; 2026 Badan Kesatuan Bangsa dan Politik Kabupaten Mimika</p>
              <div className="flex flex-wrap items-center gap-5 text-white/75">
                <a href="#beranda" className="hover:text-white transition-colors">
                  Beranda
                </a>
                <a href="#layanan" className="hover:text-white transition-colors">
                  Layanan
                </a>
                <a href="#statistik" className="hover:text-white transition-colors">
                  Statistik
                </a>
                <a href="#daftar-ormas" className="hover:text-white transition-colors">
                  Direktori
                </a>
                <Link href="/login" className="hover:text-white transition-colors">
                  Masuk ke sistem
                </Link>
                <Link href="/register" className="hover:text-white transition-colors">
                  Buat Akun
                </Link>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </footer>
  );
}
