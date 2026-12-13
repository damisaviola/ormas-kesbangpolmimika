import Image from "next/image";
import Link from "next/link";
import DynamicFooterContact from "@/components/DynamicFooterContact";
import { PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";

export default function Footer() {
  return (
    <footer id="kontak" className="bg-white text-[#6E6E73] border-t border-black/[0.08] py-12 sm:py-14">
        <div className={`${PUBLIC_CONTAINER_CLASS} space-y-8 text-[13px]`}>
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-8 pb-8 border-b border-black/[0.08]">
            <div className="flex items-start gap-3.5">
              <Image
                src="/assets/pic/logo_kabupatenmimika_removebg.png"
                alt="Lambang Kabupaten Mimika"
                width={36}
                height={36}
                className="h-9 w-9 object-contain shrink-0 mt-0.5"
              />
              <Image
                src="/assets/pic/logo_kesbangpol.jpeg"
                alt="Logo Kesbangpol Kabupaten Mimika"
                width={36}
                height={36}
                className="h-9 w-9 rounded-lg object-contain bg-black shrink-0 mt-0.5 ring-1 ring-black/10"
              />
              <Image
                src="/assets/pic/meno_adapted.png"
                alt="Logo MENOSIDAK KANDA"
                width={36}
                height={36}
                className="h-9 w-9 object-contain shrink-0 mt-0.5"
              />
              <div className="space-y-0.5">
                <p className="text-[14px] font-semibold text-[#1D1D1F] tracking-[-0.015em] font-heading">
                  MENOSIDAK KANDA
                </p>
                <p className="text-[13px] font-medium text-[#424245]">
                  Badan Kesatuan Bangsa dan Politik Kabupaten Mimika
                </p>
                <p className="text-[12px] text-[#86868B]">
                  Mimika, Papua Tengah
                </p>
              </div>
            </div>

            <DynamicFooterContact />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12px] text-[#86868B]">
            <p>&copy; 2026 Badan Kesatuan Bangsa dan Politik Kabupaten Mimika</p>
            <div className="flex flex-wrap items-center gap-5 text-[#6E6E73]">
              <a href="#beranda" className="hover:text-[#1D1D1F] transition-colors">
                Beranda
              </a>
              <a href="#layanan" className="hover:text-[#1D1D1F] transition-colors">
                Layanan
              </a>
              <a href="#statistik" className="hover:text-[#1D1D1F] transition-colors">
                Statistik
              </a>
              <a href="#daftar-ormas" className="hover:text-[#1D1D1F] transition-colors">
                Direktori
              </a>
              <Link href="/login" className="hover:text-[#1D1D1F] transition-colors">
                Masuk ke sistem
              </Link>
              <Link href="/register" className="hover:text-[#1D1D1F] transition-colors">
                Buat Akun
              </Link>
            </div>
          </div>
        </div>
    </footer>
  );
}
