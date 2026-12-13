import { PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";
import RevealOnScroll from "@/components/animations/RevealOnScroll";

interface ServicePillar {
  title: string;
  description: string;
  iconPath: string;
}

const SERVICE_PILLARS: ServicePillar[] = [
  {
    title: "Pendaftaran & pemutakhiran",
    description:
      "Pengurus Ormas dapat mengajukan akun dan memperbarui data organisasi melalui kanal resmi aplikasi.",
    iconPath:
      "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
  },
  {
    title: "Verifikasi petugas",
    description:
      "Data diverifikasi sesuai kewenangan Bakesbangpol sebelum digunakan untuk monitoring dan laporan.",
    iconPath:
      "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  },
  {
    title: "Laporan & pembinaan",
    description:
      "Pimpinan dan operator memperoleh ringkasan data untuk evaluasi dan pembinaan Ormas.",
    iconPath:
      "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  },
];

/** Section informasi tujuan layanan dan ringkasan alur pelayanan publik tanpa card (editorial Apple-style). */
export default function ServiceInfoSection() {
  return (
    <section id="layanan" className="py-16 sm:py-24 bg-[#F5F5F7] border-b border-black/[0.06]">
      <div className={`${PUBLIC_CONTAINER_CLASS} space-y-12 sm:space-y-14`}>
        {/* Tujuan Layanan */}
        <RevealOnScroll animation="fade-up" duration={650}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-12 items-start">
            <div className="lg:col-span-4">
              <h2 className="text-[28px] sm:text-[34px] font-semibold text-[#1D1D1F] tracking-[-0.032em] leading-[1.12] font-heading">
                Tujuan layanan
              </h2>
            </div>
            <div className="lg:col-span-8">
              <p className="text-[16px] sm:text-[18px] text-[#424245] leading-[1.65] tracking-[-0.014em] max-w-4xl">
                Sistem Informasi Pengelolaan Data Organisasi Kemasyarakatan mendukung pengelolaan data organisasi kemasyarakatan agar lengkap, akurat, mutakhir, aman, dan akuntabel di wilayah Mimika, Papua Tengah.
              </p>
            </div>
          </div>
        </RevealOnScroll>

        {/* Informasi Pelayanan - Open 3-Column Editorial Grid */}
        <div className="space-y-6 sm:space-y-8">
          <RevealOnScroll animation="fade-up" delay={60} duration={600}>
            <h3 className="text-[19px] sm:text-[22px] font-semibold text-[#1D1D1F] tracking-[-0.024em] font-heading">
              Informasi pelayanan
            </h3>
          </RevealOnScroll>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
            {SERVICE_PILLARS.map((item, idx) => (
              <RevealOnScroll
                key={item.title}
                animation="fade-up"
                delay={idx * 110}
                duration={650}
              >
                <div className="border-t border-black/[0.08] pt-5 sm:pt-6 h-full">
                  <svg
                    className="w-5 h-5 text-[#0071E3] mb-3.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d={item.iconPath} />
                  </svg>
                  <h4 className="text-[17px] sm:text-[18px] font-semibold text-[#1D1D1F] tracking-[-0.018em] font-heading">
                    {item.title}
                  </h4>
                  <p className="text-[14px] sm:text-[15px] text-[#6E6E73] leading-[1.6] mt-2">
                    {item.description}
                  </p>
                </div>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
