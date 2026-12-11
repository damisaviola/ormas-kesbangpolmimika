import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { calculateKelengkapanOrmas, resolveDistrictInfo } from '@/lib/menosidak';
import { validateSafeId, validationErrorResponse } from '@/lib/validation';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const validId = validateSafeId(id, 'ID Ormas');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }
    const isPublicOnly = new URL(req.url).searchParams.get('public') === '1';

    const ormas = await prisma.ormas.findUnique({
      where: { id: validId.data },
      include: {
        user: { select: { nama: true, email: true, telepon: true } },
        pengurus: true,
        dokumen: true,
        pengajuan: {
          orderBy: { createdAt: 'desc' },
          include: { riwayatVerifikasi: { orderBy: { createdAt: 'desc' } } },
        },
      },
    });

    if (!ormas) {
      return NextResponse.json(
        { success: false, message: 'Data Ormas tidak ditemukan.' },
        { status: 404 }
      );
    }

    const ketua =
      ormas.pengurus.find((p) => p.jabatan.toLowerCase().includes('ketua'))?.nama ||
      ormas.pengurus[0]?.nama ||
      ormas.user?.nama ||
      '-';
    const sekretaris =
      ormas.pengurus.find((p) => p.jabatan.toLowerCase().includes('sekretaris'))?.nama || '-';
    const bendahara =
      ormas.pengurus.find((p) => p.jabatan.toLowerCase().includes('bendahara'))?.nama || '-';

    const uploadedDocs = ormas.dokumen.filter(
      (d) => d.statusUnggah && d.statusUnggah !== 'belum_unggah'
    ).length;

    const latestPengajuan = ormas.pengajuan[0] || null;
    const isVerified =
      ormas.statusSkt === 'Aktif' ||
      ormas.statusSkt === 'Resmi' ||
      Boolean(ormas.nomorSkt) ||
      latestPengajuan?.status === 'disetujui' ||
      latestPengajuan?.status === 'resmi';

    const kelengkapan = calculateKelengkapanOrmas({
      namaOrmas: ormas.namaOrmas,
      singkatan: ormas.singkatan,
      jenisOrmas: ormas.jenisOrmas,
      alamatSekretariat: ormas.alamatSekretariat,
      distrik: ormas.distrik,
      kodePos: ormas.kodePos,
      telepon: ormas.teleponKantor,
      email: ormas.emailResmi || ormas.user?.email,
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

    const geo = resolveDistrictInfo(ormas.distrik);

    // Query pembinaan & monitoring secara ringkas
    const monitoringRows = await prisma.$queryRaw<
      Array<{
        id: string;
        tanggal_monitoring: string;
        lokasi: string;
        status: string;
        rekomendasi: string | null;
      }>
    >`SELECT id, tanggal_monitoring, lokasi, status, rekomendasi FROM monitoring_ormas WHERE ormas_id = ${id} ORDER BY created_at DESC LIMIT 10`;

    const pembinaanRows = await prisma.$queryRaw<
      Array<{
        id: string;
        jenis_layanan: string;
        judul_kegiatan: string;
        tanggal_kegiatan: string;
        status: string;
        tindak_lanjut: string | null;
      }>
    >`SELECT id, jenis_layanan, judul_kegiatan, tanggal_kegiatan, status, tindak_lanjut FROM pembinaan_ormas WHERE ormas_id = ${id} ORDER BY created_at DESC LIMIT 10`;

    // Mode verifikasi QR publik: lindungi NIK & data sensitif
    if (isPublicOnly) {
      return NextResponse.json({
        success: true,
        data: {
          id: ormas.id,
          namaOrmas: ormas.namaOrmas,
          singkatan: ormas.singkatan || '',
          jenisOrmas: ormas.jenisOrmas,
          kategori: ormas.kategori || ormas.jenisOrmas,
          distrik: ormas.distrik || 'Mimika Baru',
          alamatSekretariat: ormas.alamatSekretariat,
          ketuaUmum: ketua,
          sekretaris,
          nomorSkt: ormas.nomorSkt || latestPengajuan?.nomorRegistrasi || 'Belum Terbit',
          statusSkt: ormas.statusSkt,
          masaBerlakuSkt: ormas.masaBerlakuSkt || '-',
          tanggalPendirian: ormas.tanggalPendirian || '-',
          isVerified,
          kelengkapanPersen: kelengkapan.skor,
          kelengkapanKategori: kelengkapan.kategori,
          updatedAt: ormas.updatedAt.toISOString(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: ormas.id,
        namaOrmas: ormas.namaOrmas,
        singkatan: ormas.singkatan || '',
        jenisOrmas: ormas.jenisOrmas,
        kategori: ormas.kategori || ormas.jenisOrmas,
        distrik: ormas.distrik || 'Mimika Baru',
        kelurahanDesa: ormas.kelurahanDesa || '-',
        alamatSekretariat: ormas.alamatSekretariat,
        kodePos: ormas.kodePos || '99910',
        telepon: ormas.teleponKantor || ormas.user?.telepon || '-',
        email: ormas.emailResmi || ormas.user?.email || '-',
        ketuaUmum: ketua,
        sekretaris,
        bendahara,
        nomorAktaNotaris: ormas.nomorAktaNotaris || '-',
        namaNotaris: ormas.namaNotaris || '-',
        npwpOrmas: ormas.npwpOrmas || '-',
        tanggalPendirian: ormas.tanggalPendirian || '-',
        nomorSkt: ormas.nomorSkt || latestPengajuan?.nomorRegistrasi || 'Dalam Verifikasi',
        tanggalTerbitSkt: ormas.tanggalTerbitSkt || '-',
        masaBerlakuSkt: ormas.masaBerlakuSkt || '-',
        statusSkt: ormas.statusSkt,
        visiMisi: ormas.visiMisi || '-',
        tujuanOrganisasi: ormas.tujuanOrganisasi || '-',
        isVerified,
        kelengkapanPersen: kelengkapan.skor,
        kelengkapanKategori: kelengkapan.kategori,
        missingItems: kelengkapan.missingItems,
        latitude: geo.lat,
        longitude: geo.lng,
        updatedAt: ormas.updatedAt.toISOString(),
        pengurus: ormas.pengurus.map((p) => ({
          id: p.id,
          nama: p.nama,
          jabatan: p.jabatan,
          telepon: p.telepon,
          email: p.email,
        })),
        dokumen: ormas.dokumen.map((d) => ({
          id: d.id,
          namaDokumen: d.namaDokumen,
          wajib: d.wajib,
          statusUnggah: d.statusUnggah,
          namaFile: d.namaFile,
          catatanVerifikator: d.catatanVerifikator,
          tanggalUnggah: d.tanggalUnggah ? d.tanggalUnggah.toISOString() : null,
        })),
        latestPengajuan: latestPengajuan
          ? {
              id: latestPengajuan.id,
              nomorTiket: latestPengajuan.nomorTiket,
              status: latestPengajuan.status,
              tahapanAktif: latestPengajuan.tahapanAktif,
              catatanVerifikator: latestPengajuan.catatanVerifikator,
              petugasVerifikator: latestPengajuan.petugasVerifikator,
              tanggalPengajuan: latestPengajuan.tanggalPengajuan.toISOString(),
              riwayat: latestPengajuan.riwayatVerifikasi,
            }
          : null,
        monitoring: monitoringRows.map((m) => ({
          id: m.id,
          tanggalMonitoring: m.tanggal_monitoring,
          lokasi: m.lokasi,
          status: m.status,
          rekomendasi: m.rekomendasi,
        })),
        pembinaan: pembinaanRows.map((p) => ({
          id: p.id,
          jenisLayanan: p.jenis_layanan,
          judulKegiatan: p.judul_kegiatan,
          tanggalKegiatan: p.tanggal_kegiatan,
          status: p.status,
          tindakLanjut: p.tindak_lanjut,
        })),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching ormas detail:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat detail Ormas.', error: message },
      { status: 500 }
    );
  }
}
