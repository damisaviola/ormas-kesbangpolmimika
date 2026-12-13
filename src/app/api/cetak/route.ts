import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { canPrintOfficialSkt, isKesbangpolStaffRole } from '@/lib/menosidak';
import {
  readJsonBody,
  validateCreateCetakInput,
  validationErrorResponse,
} from '@/lib/validation';

interface RawLogCetakRow {
  id: string;
  user_id: string | null;
  nama_user: string;
  peran_user: string;
  jenis_dokumen: string;
  format_keluaran: string;
  nomor_dokumen: string;
  ormas_id: string | null;
  nama_ormas: string | null;
  ringkasan_filter: string | null;
  status_verifikasi: string | null;
  created_at: Date;
}

const DOC_PREFIX: Record<string, string> = {
  profil: 'PRF',
  rekap: 'RKP',
  kartu: 'IDM',
  verifikasi: 'BA-VER',
  monitoring: 'MON',
  skt: '220',
  statistik: 'ST-ORM',
  pembinaan: 'PBN',
};

function buildAutoNumber(jenisDokumen: string, seqNumber: number): string {
  const prefix = DOC_PREFIX[jenisDokumen] || 'DOK';
  const padded = String(seqNumber).padStart(3, '0');
  const year = new Date().getFullYear();
  if (jenisDokumen === 'skt') {
    return `220/${padded}/BKP-MK/${year}`;
  }
  return `${prefix}/${padded}/KESBANGPOL-MK/${year}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengakses riwayat cetak.' },
        { status: 401 }
      );
    }
    if (session.userType !== 'admin' || !isKesbangpolStaffRole(session.role)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak: hanya petugas Bakesbangpol yang berwenang.' },
        { status: 403 }
      );
    }

    const jenisPreview = new URL(req.url).searchParams.get('nextNumberFor');
    const countRows = await prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT COUNT(*) as total FROM log_cetak
    `;
    const totalCount = Number(countRows[0]?.total ?? 0);

    if (jenisPreview) {
      return NextResponse.json({
        success: true,
        nextNomor: buildAutoNumber(jenisPreview, totalCount + 1),
      });
    }

    const rows = await prisma.$queryRaw<RawLogCetakRow[]>`
      SELECT id, user_id, nama_user, peran_user, jenis_dokumen, format_keluaran,
             nomor_dokumen, ormas_id, nama_ormas, ringkasan_filter, status_verifikasi, created_at
      FROM log_cetak
      ORDER BY created_at DESC
      LIMIT 100
    `;

    return NextResponse.json({
      success: true,
      totalCount,
      data: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        namaUser: r.nama_user,
        peranUser: r.peran_user,
        jenisDokumen: r.jenis_dokumen,
        formatKeluaran: r.format_keluaran,
        nomorDokumen: r.nomor_dokumen,
        ormasId: r.ormas_id,
        namaOrmas: r.nama_ormas,
        ringkasanFilter: r.ringkasan_filter,
        statusVerifikasi: r.status_verifikasi,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      })),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error GET log_cetak:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat riwayat cetak dokumen.', error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mencetak dokumen.' },
        { status: 401 }
      );
    }
    if (session.userType !== 'admin' || !isKesbangpolStaffRole(session.role)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Akses ditolak: hanya petugas/pejabat Bakesbangpol yang berwenang mencetak dokumen modul ini.',
        },
        { status: 403 }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreateCetakInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      jenisDokumen,
      formatKeluaran: cleanFormat,
      ormasId,
      namaOrmas,
      ringkasanFilter,
      customNomorDokumen,
    } = validated.data;

    const userId = session.id;
    const namaUser = session.nama;
    const peranUser = session.role;

    let statusVerifikasi = 'Terverifikasi';
    let resolvedNamaOrmas = namaOrmas;

    if (ormasId) {
      const targetOrmas = await prisma.ormas.findUnique({
        where: { id: String(ormasId) },
        include: { pengajuan: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });

      if (!targetOrmas) {
        return NextResponse.json(
          { success: false, message: 'Ormas yang dipilih tidak ditemukan di database.' },
          { status: 404 }
        );
      }

      resolvedNamaOrmas = targetOrmas.namaOrmas;
      const latestStatus = targetOrmas.pengajuan[0]?.status?.toLowerCase() || '';
      const isLegallyVerified =
        targetOrmas.statusSkt === 'Aktif' ||
        targetOrmas.statusSkt === 'Resmi' ||
        Boolean(targetOrmas.nomorSkt) ||
        latestStatus === 'disetujui' ||
        latestStatus === 'resmi';

      statusVerifikasi = isLegallyVerified ? 'Terverifikasi' : 'Belum Diverifikasi';

      // Validasi Ketat Spesifikasi 4.1 #6: SKT hanya boleh dicetak jika syarat legalitas terpenuhi & peran berwenang
      if (jenisDokumen === 'skt') {
        if (!canPrintOfficialSkt(peranUser)) {
          return NextResponse.json(
            {
              success: false,
              message: 'Kewenangan akun Anda tidak diizinkan menerbitkan/mencetak Surat Tanda Terdaftar resmi.',
            },
            { status: 403 }
          );
        }
        if (!isLegallyVerified) {
          return NextResponse.json(
            {
              success: false,
              message:
                'Surat Tanda Terdaftar tidak dapat dicetak: status verifikasi Ormas belum disetujui / syarat legalitas belum terpenuhi.',
            },
            { status: 422 }
          );
        }
      }
    } else if (jenisDokumen === 'skt') {
      return NextResponse.json(
        { success: false, message: 'Pilih Ormas resmi terverifikasi untuk mencetak Surat Tanda Terdaftar.' },
        { status: 400 }
      );
    }

    const countRows = await prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT COUNT(*) as total FROM log_cetak
    `;
    const seq = Number(countRows[0]?.total ?? 0) + 1;
    const nomorDokumen = customNomorDokumen || buildAutoNumber(jenisDokumen, seq);
    const id = `CTK-${randomUUID().slice(0, 8).toUpperCase()}`;

    await prisma.$executeRaw`
      INSERT INTO log_cetak (
        id, user_id, nama_user, peran_user, jenis_dokumen, format_keluaran,
        nomor_dokumen, ormas_id, nama_ormas, ringkasan_filter, status_verifikasi, created_at
      ) VALUES (
        ${id},
        ${userId},
        ${namaUser},
        ${peranUser},
        ${jenisDokumen},
        ${cleanFormat},
        ${nomorDokumen},
        ${ormasId},
        ${resolvedNamaOrmas},
        ${ringkasanFilter},
        ${statusVerifikasi},
        NOW()
      )
    `;

    await prisma.logAktivitas.create({
      data: {
        namaOrmas: resolvedNamaOrmas || 'Rekapitulasi Kabupaten Mimika',
        ormasId,
        aktivitas: `Cetak Dokumen (${cleanFormat})`,
        pesan: `Mencetak template "${jenisDokumen}" (${nomorDokumen}).`,
        oleh: namaUser,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Pencetakan berhasil dicatat dalam log audit.',
        data: { id, nomorDokumen, statusVerifikasi },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error POST log_cetak:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal mencatat log pencetakan.', error: message },
      { status: 500 }
    );
  }
}
