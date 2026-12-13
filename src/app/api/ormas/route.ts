import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { calculateKelengkapanOrmas, resolveDistrictInfo } from '@/lib/menosidak';
import { getServerSession } from '@/lib/session';
import {
  readJsonBody,
  validateCreateOrmasInput,
  validateUpdateOrmasInput,
  validationErrorResponse,
} from '@/lib/validation';

function formatOrmasRecord(
  item: {
    id: string;
    userId: string | null;
    namaOrmas: string;
    singkatan: string | null;
    jenisOrmas: string;
    kategori: string | null;
    alamatSekretariat: string;
    kelurahanDesa: string | null;
    distrik: string;
    kabupaten: string;
    provinsi: string;
    kodePos: string | null;
    teleponKantor: string | null;
    emailResmi: string | null;
    nomorAktaNotaris: string | null;
    namaNotaris: string | null;
    npwpOrmas: string | null;
    tanggalTerbitSkt: string | null;
    masaBerlakuSkt: string | null;
    statusSkt: string;
    websiteSosmed: string | null;
    visiMisi: string | null;
    tujuanOrganisasi: string | null;
    tanggalPendirian: string | null;
    nomorSkt: string | null;
    createdAt: Date;
  },
  ketua: string,
  teleponUser: string | null | undefined,
  emailUser: string | null | undefined,
  latestPengajuan?: {
    status?: string | null;
    nomorRegistrasi?: string | null;
    nomorTiket?: string | null;
  } | null,
  extra?: {
    sekretaris?: string;
    bendahara?: string;
    pengurusCount?: number;
    dokumenCount?: number;
    dokumenTerunggahCount?: number;
    dokumen?: Array<{ namaDokumen?: string | null; statusUnggah?: string | null }>;
    pengurus?: Array<{ jabatan?: string | null }>;
    latitude?: number | null;
    longitude?: number | null;
    updatedAt?: Date;
  }
) {
  const cleanDistrik = item.distrik || 'Mimika Baru';
  const fullAddress = item.alamatSekretariat
    ? `${item.alamatSekretariat}, Distrik ${cleanDistrik}`
    : `Distrik ${cleanDistrik}`;

  let statusSk = 'Aktif';
  if (item.statusSkt === 'Proses Perpanjangan') statusSk = 'Perpanjangan';
  else if (item.statusSkt === 'Kadaluarsa') statusSk = 'Kadaluarsa';
  else if (item.statusSkt === 'Menunggu Verifikasi') statusSk = 'Menunggu Verifikasi';

  const isResmi =
    item.statusSkt === 'Aktif' ||
    item.statusSkt === 'Resmi' ||
    Boolean(item.nomorSkt) ||
    latestPengajuan?.status === 'resmi' ||
    latestPengajuan?.status === 'disetujui';

  const statusPublik: 'Resmi' | 'Dalam Proses' = isResmi ? 'Resmi' : 'Dalam Proses';
  const nomorSkt =
    item.nomorSkt ||
    latestPengajuan?.nomorRegistrasi ||
    latestPengajuan?.nomorTiket ||
    'Dalam Verifikasi';

  const tglDaftar =
    item.tanggalPendirian ||
    new Date(item.createdAt).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

  const resolvedTelepon = item.teleponKantor || teleponUser || '-';
  const resolvedEmail = item.emailResmi || emailUser || '-';
  const districtGeo = resolveDistrictInfo(cleanDistrik);
  const kelengkapan = calculateKelengkapanOrmas({
    namaOrmas: item.namaOrmas,
    singkatan: item.singkatan,
    jenisOrmas: item.jenisOrmas,
    alamatSekretariat: item.alamatSekretariat,
    distrik: cleanDistrik,
    kodePos: item.kodePos,
    telepon: item.teleponKantor,
    email: resolvedEmail,
    nomorAktaNotaris: item.nomorAktaNotaris,
    namaNotaris: item.namaNotaris,
    npwpOrmas: item.npwpOrmas,
    visiMisi: item.visiMisi,
    tujuanOrganisasi: item.tujuanOrganisasi,
    nomorSkt: item.nomorSkt,
    statusSkt: item.statusSkt,
    pengurusCount: extra?.pengurusCount ?? (ketua && ketua !== '-' ? 1 : 0),
    dokumenCount: extra?.dokumenCount ?? 0,
    dokumenTerunggahCount: extra?.dokumenTerunggahCount ?? 0,
    dokumen: extra?.dokumen,
    pengurus: extra?.pengurus,
  });

  return {
    id: item.id,
    userId: item.userId,
    namaOrmas: item.namaOrmas,
    nama: item.namaOrmas,
    singkatan: item.singkatan || '',
    jenisOrmas: item.jenisOrmas || 'ORMAS',
    jenis: item.jenisOrmas || 'ORMAS',
    kategori: item.kategori || item.jenisOrmas || 'Lembaga Swadaya Masyarakat',
    ketuaUmum: ketua,
    ketua: ketua,
    sekretaris: extra?.sekretaris || '-',
    bendahara: extra?.bendahara || '-',
    alamat: fullAddress,
    alamatSekretariat: item.alamatSekretariat,
    distrik: cleanDistrik,
    kodePos: item.kodePos || '99910',
    telepon: resolvedTelepon,
    email: resolvedEmail,
    statusSk,
    status: statusPublik,
    nomorSk: nomorSkt,
    noSkt: nomorSkt,
    tanggalBerlaku: item.masaBerlakuSkt || '-',
    tanggalDaftar: tglDaftar,
    alamatSekretariatMurni: item.alamatSekretariat,
    kelurahanDesa: item.kelurahanDesa || '-',
    kabupaten: item.kabupaten || 'Kabupaten Mimika',
    provinsi: item.provinsi || 'Papua Tengah',
    nomorAktaNotaris: item.nomorAktaNotaris || '-',
    namaNotaris: item.namaNotaris || '-',
    npwpOrmas: item.npwpOrmas || '-',
    tanggalTerbitSkt: item.tanggalTerbitSkt || '-',
    masaBerlakuSkt: item.masaBerlakuSkt || '-',
    statusSkt: item.statusSkt || statusSk,
    websiteSosmed: item.websiteSosmed || '-',
    visiMisi: item.visiMisi || '-',
    tujuanOrganisasi: item.tujuanOrganisasi || '-',
    tanggalPendirian: item.tanggalPendirian || tglDaftar,
    kelengkapanPersen: kelengkapan.skor,
    kelengkapanKategori: kelengkapan.kategori,
    missingItems: kelengkapan.missingItems,
    pengurusCount: extra?.pengurusCount ?? 0,
    dokumenCount: extra?.dokumenCount ?? 0,
    dokumenTerunggahCount: extra?.dokumenTerunggahCount ?? 0,
    latitude: extra?.latitude ?? districtGeo.lat,
    longitude: extra?.longitude ?? districtGeo.lng,
    updatedAt: (extra?.updatedAt ?? item.createdAt).toISOString(),
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const email = searchParams.get('email');

    let whereClause: Record<string, unknown> = {};
    if (userId && email) {
      const cleanEmail = email.toLowerCase().trim();
      whereClause = {
        OR: [
          { userId: userId },
          { emailResmi: cleanEmail },
          { user: { email: cleanEmail } },
        ],
      };
    } else if (userId) {
      whereClause = {
        OR: [{ userId: userId }, { user: { id: userId } }],
      };
    } else if (email) {
      const cleanEmail = email.toLowerCase().trim();
      whereClause = {
        OR: [{ emailResmi: cleanEmail }, { user: { email: cleanEmail } }],
      };
    }

    const list = await prisma.ormas.findMany({
      where: whereClause,
      include: {
        user: true,
        pengurus: true,
        dokumen: {
          select: {
            id: true,
            namaDokumen: true,
            statusUnggah: true,
          },
        },
        pengajuan: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    let geoMap = new Map<string, { latitude: number | null; longitude: number | null }>();
    try {
      const geoRows = await prisma.$queryRaw<
        Array<{ id: string; latitude: number | null; longitude: number | null }>
      >`SELECT id, latitude, longitude FROM ormas`;
      geoMap = new Map(geoRows.map((g) => [g.id, { latitude: g.latitude, longitude: g.longitude }]));
    } catch {
      // Abaikan bila kolom koordinat belum ada
    }

    const formatted = list.map((item) => {
      const ketua =
        item.pengurus.find((p) => p.jabatan.toLowerCase().includes('ketua'))?.nama ||
        item.pengurus[0]?.nama ||
        item.user?.nama ||
        '-';
      const sekretaris =
        item.pengurus.find((p) => p.jabatan.toLowerCase().includes('sekretaris'))?.nama || '-';
      const bendahara =
        item.pengurus.find((p) => p.jabatan.toLowerCase().includes('bendahara'))?.nama || '-';
      const uploadedDocs = item.dokumen.filter(
        (d) => d.statusUnggah && d.statusUnggah !== 'belum_unggah'
      ).length;
      const geo = geoMap.get(item.id);

      return formatOrmasRecord(
        item,
        ketua,
        item.user?.telepon,
        item.user?.email,
        item.pengajuan[0] || null,
        {
          sekretaris,
          bendahara,
          pengurusCount: item.pengurus.length,
          dokumenCount: item.dokumen.length,
          dokumenTerunggahCount: uploadedDocs,
          dokumen: item.dokumen,
          pengurus: item.pengurus,
          latitude: geo?.latitude ?? null,
          longitude: geo?.longitude ?? null,
          updatedAt: item.updatedAt,
        }
      );
    });

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching ormas list:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data ormas', error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreateOrmasInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      userId,
      namaOrmas,
      singkatan,
      jenisOrmas,
      kategori,
      ketuaUmum,
      ketuaNik,
      nomorAktaNotaris,
      namaNotaris,
      tanggalPendirian,
      npwpOrmas,
      alamatSekretariat,
      kelurahanDesa,
      distrik: cleanDistrik,
      kodePos,
      teleponKantor,
      emailResmi,
      nomorSkt,
      masaBerlakuSkt,
      statusSkt,
    } = validated.data;

    const session = await getServerSession();
    const effectiveUserId =
      session?.userType === 'ormas' ? session.id : userId;

    // Aturan ketat: 1 akun pengurus Ormas hanya dapat mewakili 1 organisasi saja
    if (effectiveUserId) {
      const existingOwned = await prisma.ormas.findFirst({
        where: { userId: effectiveUserId },
        select: { id: true, namaOrmas: true },
      });
      if (existingOwned) {
        return NextResponse.json(
          {
            success: false,
            message: `Satu akun pengguna Ormas hanya dapat mewakili satu organisasi saja. Akun ini sudah terdaftar untuk "${existingOwned.namaOrmas}".`,
          },
          { status: 409 }
        );
      }
      const linkedRows = await prisma.$queryRaw<Array<{ ormas_id: string | null }>>`
        SELECT ormas_id FROM user_pengajuan WHERE id = ${effectiveUserId} LIMIT 1
      `;
      if (linkedRows[0]?.ormas_id) {
        const linkedOrmas = await prisma.ormas.findUnique({
          where: { id: linkedRows[0].ormas_id },
          select: { id: true, namaOrmas: true },
        });
        if (linkedOrmas) {
          return NextResponse.json(
            {
              success: false,
              message: `Satu akun pengguna Ormas hanya dapat mewakili satu organisasi saja. Akun ini sudah terdaftar untuk "${linkedOrmas.namaOrmas}".`,
            },
            { status: 409 }
          );
        }
      }
    }

    const created = await prisma.ormas.create({
      data: {
        userId: effectiveUserId,
        namaOrmas,
        singkatan,
        jenisOrmas,
        kategori: kategori || jenisOrmas || 'Sosial Kemasyarakatan',
        nomorAktaNotaris,
        namaNotaris,
        tanggalPendirian:
          tanggalPendirian ||
          new Date().toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
        npwpOrmas,
        alamatSekretariat,
        kelurahanDesa,
        distrik: cleanDistrik,
        kodePos,
        teleponKantor,
        emailResmi,
        nomorSkt,
        masaBerlakuSkt,
        statusSkt,
      },
    });

    if (ketuaUmum) {
      await prisma.pengurus.create({
        data: {
          ormasId: created.id,
          nama: ketuaUmum,
          nik: ketuaNik || '',
          jabatan: 'Ketua Umum',
          telepon: created.teleponKantor || '-',
          alamat: created.alamatSekretariat,
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Data Ormas berhasil ditambahkan ke database',
        data: formatOrmasRecord(created, ketuaUmum || '-', null, null, null),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error creating ormas:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menambahkan data ormas', error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateUpdateOrmasInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      targetId,
      cleanEmail,
      previousNamaOrmas,
      namaOrmas: newNama,
      singkatan: newSingkatan,
      jenisOrmas: newJenis,
      alamatSekretariat: newAlamat,
      distrik,
      kodePos: newKodePos,
      teleponKantor: newTelepon,
      emailResmi: nextEmail,
      statusSkt,
      nomorSkt,
      masaBerlakuSkt,
      latitude,
      longitude,
    } = validated.data;

    const existing = await prisma.ormas.findFirst({
      where: targetId
        ? { id: targetId }
        : cleanEmail
        ? { OR: [{ emailResmi: cleanEmail }, { user: { email: cleanEmail } }] }
        : previousNamaOrmas
        ? { namaOrmas: previousNamaOrmas }
        : { namaOrmas: newNama },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: 'Data organisasi belum ditemukan di database.',
        },
        { status: 404 }
      );
    }

    const updated = await prisma.ormas.update({
      where: { id: existing.id },
      data: {
        namaOrmas: newNama || existing.namaOrmas,
        singkatan: newSingkatan !== undefined ? newSingkatan : existing.singkatan,
        jenisOrmas: newJenis || existing.jenisOrmas,
        alamatSekretariat:
          newAlamat !== undefined ? newAlamat || existing.alamatSekretariat : existing.alamatSekretariat,
        distrik: distrik || existing.distrik,
        kodePos: newKodePos !== undefined ? newKodePos : existing.kodePos,
        teleponKantor: newTelepon !== undefined ? newTelepon : existing.teleponKantor,
        emailResmi: nextEmail !== undefined ? nextEmail : existing.emailResmi,
        statusSkt: statusSkt || existing.statusSkt,
        nomorSkt: nomorSkt !== undefined ? nomorSkt : existing.nomorSkt,
        masaBerlakuSkt:
          masaBerlakuSkt !== undefined ? masaBerlakuSkt : existing.masaBerlakuSkt,
      },
    });

    if (typeof latitude === 'number' && typeof longitude === 'number') {
      await prisma.$executeRaw`
        UPDATE ormas SET latitude = ${latitude}, longitude = ${longitude} WHERE id = ${existing.id}
      `;
    }

    return NextResponse.json({
      success: true,
      message: 'Metadata organisasi berhasil diperbarui di database',
      data: updated,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating ormas metadata:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui metadata ormas', error: message },
      { status: 500 }
    );
  }
}
