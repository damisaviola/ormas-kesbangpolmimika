import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma';
import { calculateKelengkapanOrmas, PUBLIC_CONTAINER_CLASS } from '@/lib/menosidak';

export const dynamic = 'force-dynamic';

export default async function VerifikasiQrOrmasPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const ormas = await prisma.ormas.findUnique({
    where: { id },
    include: {
      pengurus: { select: { nama: true, jabatan: true } },
      dokumen: { select: { id: true, namaDokumen: true, statusUnggah: true } },
      pengajuan: { orderBy: { createdAt: 'desc' }, take: 1, select: { status: true, nomorRegistrasi: true } },
    },
  });

  if (!ormas) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] flex flex-col items-center justify-center p-6">
        <div className="max-w-2xl w-full bg-white rounded-[24px] border border-black/[0.06] p-8 sm:p-10 text-center space-y-4">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em]">Data Ormas Tidak Ditemukan</h1>
          <p className="text-[14px] text-[#6E6E73]">
            Kode verifikasi tidak terdaftar atau organisasi tidak aktif dalam basis data MENOSIDAK KANDA.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#0071E3] text-white text-[13px] font-medium hover:bg-[#0077ED] transition-colors"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  const ketua =
    ormas.pengurus.find((p) => p.jabatan.toLowerCase().includes('ketua'))?.nama ||
    ormas.pengurus[0]?.nama ||
    '-';
  const sekretaris =
    ormas.pengurus.find((p) => p.jabatan.toLowerCase().includes('sekretaris'))?.nama || '-';
  const latestPengajuan = ormas.pengajuan[0];
  const isVerified =
    ormas.statusSkt === 'Aktif' ||
    ormas.statusSkt === 'Resmi' ||
    Boolean(ormas.nomorSkt) ||
    latestPengajuan?.status === 'disetujui' ||
    latestPengajuan?.status === 'resmi';

  const uploadedDocs = ormas.dokumen.filter(
    (d) => d.statusUnggah && d.statusUnggah !== 'belum_unggah'
  ).length;

  const kelengkapan = calculateKelengkapanOrmas({
    namaOrmas: ormas.namaOrmas,
    singkatan: ormas.singkatan,
    jenisOrmas: ormas.jenisOrmas,
    alamatSekretariat: ormas.alamatSekretariat,
    distrik: ormas.distrik,
    kodePos: ormas.kodePos,
    telepon: ormas.teleponKantor,
    email: ormas.emailResmi,
    nomorAktaNotaris: ormas.nomorAktaNotaris,
    namaNotaris: ormas.namaNotaris,
    npwpOrmas: ormas.npwpOrmas,
    visiMisi: ormas.visiMisi,
    tujuanOrganisasi: ormas.tujuanOrganisasi,
    nomorSkt: ormas.nomorSkt,
    statusSkt: ormas.statusSkt,
    pengurusCount: ormas.pengurus.length,
    dokumenCount: ormas.dokumen.length,
    dokumenTerunggahCount: uploadedDocs,
    dokumen: ormas.dokumen,
    pengurus: ormas.pengurus,
  });

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] py-8 sm:py-10 font-sans antialiased">
      <div className={`${PUBLIC_CONTAINER_CLASS} space-y-6`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/assets/pic/logo_kabupatenmimika_removebg.png"
              alt="Logo Mimika"
              width={36}
              height={36}
              className="h-9 w-auto object-contain"
            />
            <div>
              <p className="text-[12px] font-semibold tracking-[-0.01em]">MENOSIDAK KANDA</p>
              <p className="text-[11px] text-[#6E6E73]">
                Badan Kesbangpol Kabupaten Mimika · Papua Tengah
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="text-[12.5px] font-medium text-[#0071E3] hover:underline"
          >
            Portal Web
          </Link>
        </div>

        <div className="bg-white rounded-[24px] border border-black/[0.06] p-6 sm:p-8 space-y-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[12px] font-medium ${
                isVerified
                  ? 'bg-[#34C759]/12 text-[#1D8A38]'
                  : 'bg-[#FF9F0A]/15 text-[#9A5B00]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isVerified ? 'bg-[#34C759]' : 'bg-[#FF9F0A]'
                }`}
              />
              {isVerified ? 'Terverifikasi Resmi Kesbangpol' : 'Status: Belum Diverifikasi / Proses'}
            </span>
            <span className="text-[11.5px] font-mono text-[#86868B]">ID: {ormas.id}</span>
          </div>

          <div>
            <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.028em] leading-tight font-heading">
              {ormas.namaOrmas}
            </h1>
            {ormas.singkatan && (
              <p className="text-[14px] text-[#6E6E73] mt-1">Singkatan: {ormas.singkatan}</p>
            )}
          </div>

          <dl className="grid grid-cols-1 lg:grid-cols-2 lg:gap-x-10 text-[13.5px]">
            <div className="py-3.5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Bidang / Jenis Organisasi</dt>
              <dd className="font-medium text-[#1D1D1F] sm:text-right">{ormas.jenisOrmas}</dd>
            </div>
            <div className="py-3.5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Nomor Registrasi / SKT</dt>
              <dd className="font-mono font-medium text-[#1D1D1F] sm:text-right">
                {ormas.nomorSkt || latestPengajuan?.nomorRegistrasi || 'Dalam Verifikasi'}
              </dd>
            </div>
            <div className="py-3.5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Distrik &amp; Sekretariat</dt>
              <dd className="text-[#1D1D1F] sm:text-right max-w-md lg:max-w-sm">
                {ormas.alamatSekretariat}, Distrik {ormas.distrik}
              </dd>
            </div>
            <div className="py-3.5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Ketua / Pimpinan</dt>
              <dd className="font-medium text-[#1D1D1F] sm:text-right">{ketua}</dd>
            </div>
            <div className="py-3.5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Sekretaris</dt>
              <dd className="text-[#1D1D1F] sm:text-right">{sekretaris}</dd>
            </div>
            <div className="py-3.5 border-b border-black/[0.06] flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Masa Berlaku SKT</dt>
              <dd className="font-mono text-[#1D1D1F] sm:text-right">{ormas.masaBerlakuSkt || '-'}</dd>
            </div>
            <div className="py-3.5 border-b border-black/[0.06] lg:border-b-0 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Skor Kelengkapan Data</dt>
              <dd className="font-mono font-medium text-[#0071E3] sm:text-right">
                {kelengkapan.skor}% ({kelengkapan.kategori})
              </dd>
            </div>
            <div className="py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
              <dt className="text-[#86868B]">Terakhir Dimutakhirkan</dt>
              <dd className="text-[#6E6E73] sm:text-right">
                {ormas.updatedAt.toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </dd>
            </div>
          </dl>

          <div className="rounded-2xl bg-[#F5F5F7] p-4 text-[12px] text-[#6E6E73] leading-relaxed">
            Halaman verifikasi QR Code digital resmi <strong className="text-[#1D1D1F]">MENOSIDAK KANDA</strong>. Data pribadi sensitif (seperti NIK) disembunyikan sesuai kebijakan perlindungan data dan hanya menampilkan informasi publik status legalitas organisasi.
          </div>
        </div>
      </div>
    </div>
  );
}
