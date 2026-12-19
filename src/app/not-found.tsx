import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col">
      {/* Top Merah-Putih Accent */}
      <div className="h-[3px] w-full flex" aria-hidden="true">
        <span className="w-1/2 h-full bg-[#C8102E]" />
        <span className="w-1/2 h-full bg-white" />
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-16">
        <div className="w-full max-w-lg bg-white rounded-[28px] border border-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.04)] p-8 sm:p-11 text-center">
          {/* 3 Official Logos */}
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

          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#C8102E] mb-2">
            Kesalahan 404
          </p>

          <h1 className="text-[52px] sm:text-[64px] font-semibold tracking-[-0.045em] leading-none font-heading text-[#1D1D1F]">
            404
          </h1>

          <h2 className="mt-3 text-[20px] sm:text-[22px] font-semibold tracking-[-0.02em] text-[#1D1D1F] font-heading">
            Halaman Tidak Ditemukan
          </h2>

          <p className="mt-3 text-[14.5px] leading-[1.6] text-[#6E6E73]">
            Maaf, halaman yang Anda cari tidak tersedia, telah dipindahkan, atau alamat URL yang dimasukkan tidak tepat.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center min-w-[160px] px-6 py-2.5 rounded-full bg-[#C8102E] hover:bg-[#B00E28] text-white font-medium text-[14px] tracking-[-0.01em] transition-colors"
            >
              Kembali ke Beranda
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center min-w-[140px] px-6 py-2.5 rounded-full bg-white hover:bg-[#F5F5F7] text-[#1D1D1F] font-medium text-[14px] tracking-[-0.01em] border border-black/[0.12] transition-colors"
            >
              Masuk Sistem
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
