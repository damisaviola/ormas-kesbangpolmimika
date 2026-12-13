import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { isKesbangpolStaffRole } from '@/lib/menosidak';
import {
  readJsonBody,
  validateCreatePembinaanInput,
  validateSafeId,
  validateUpdatePembinaanInput,
  validationErrorResponse,
} from '@/lib/validation';

interface RawPembinaanRow {
  id: string;
  ormas_id: string | null;
  nama_ormas: string;
  jenis_layanan: string;
  judul_kegiatan: string;
  tanggal_kegiatan: string;
  lokasi: string | null;
  narasumber: string | null;
  pelapor: string | null;
  kontak_pelapor: string | null;
  materi_ringkas: string | null;
  hasil_kegiatan: string | null;
  tindak_lanjut: string | null;
  status: string;
  created_at: Date;
}

function mapPembinaanRow(r: RawPembinaanRow) {
  return {
    id: r.id,
    ormasId: r.ormas_id,
    namaOrmas: r.nama_ormas,
    jenisLayanan: r.jenis_layanan,
    judulKegiatan: r.judul_kegiatan,
    tanggalKegiatan: r.tanggal_kegiatan,
    lokasi: r.lokasi,
    narasumber: r.narasumber,
    pelapor: r.pelapor,
    kontakPelapor: r.kontak_pelapor,
    materiRingkas: r.materi_ringkas,
    hasilKegiatan: r.hasil_kegiatan,
    tindakLanjut: r.tindak_lanjut,
    status: r.status,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  };
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengakses data pembinaan.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    let ormasId = searchParams.get('ormasId');
    const jenis = searchParams.get('jenis');

    if (session.userType !== 'admin') {
      const ownedOrmas = await prisma.ormas.findFirst({
        where: { OR: [{ userId: session.id }, { emailResmi: session.email }] },
        select: { id: true },
      });
      if (!ownedOrmas) {
        return NextResponse.json({ success: true, data: [] });
      }
      ormasId = ownedOrmas.id;
    }

    let rows: RawPembinaanRow[];
    if (ormasId && jenis) {
      rows = await prisma.$queryRaw<RawPembinaanRow[]>`
        SELECT * FROM pembinaan_ormas
        WHERE ormas_id = ${ormasId} AND jenis_layanan = ${jenis}
        ORDER BY created_at DESC
      `;
    } else if (ormasId) {
      rows = await prisma.$queryRaw<RawPembinaanRow[]>`
        SELECT * FROM pembinaan_ormas WHERE ormas_id = ${ormasId} ORDER BY created_at DESC
      `;
    } else if (jenis && jenis !== 'all') {
      rows = await prisma.$queryRaw<RawPembinaanRow[]>`
        SELECT * FROM pembinaan_ormas WHERE jenis_layanan = ${jenis} ORDER BY created_at DESC
      `;
    } else {
      rows = await prisma.$queryRaw<RawPembinaanRow[]>`
        SELECT * FROM pembinaan_ormas ORDER BY created_at DESC
      `;
    }

    return NextResponse.json({ success: true, data: rows.map(mapPembinaanRow) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error GET pembinaan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat riwayat pembinaan & pelayanan.', error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengirim catatan pembinaan.' },
        { status: 401 }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreatePembinaanInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      ormasId,
      namaOrmas,
      jenisLayanan: cleanJenis,
      judulKegiatan,
      tanggalKegiatan,
      lokasi,
      narasumber,
      pelapor,
      kontakPelapor,
      materiRingkas,
      hasilKegiatan,
      tindakLanjut,
      status: cleanStatus,
    } = validated.data;

    let resolvedNamaOrmas = namaOrmas || 'Umum / Lintas Ormas';
    let resolvedOrmasId: string | null = ormasId || null;

    if (session.userType !== 'admin') {
      const ownedOrmas = await prisma.ormas.findFirst({
        where: { OR: [{ userId: session.id }, { emailResmi: session.email }] },
        select: { id: true, namaOrmas: true },
      });
      resolvedOrmasId = ownedOrmas?.id || null;
      resolvedNamaOrmas = ownedOrmas?.namaOrmas || session.nama || resolvedNamaOrmas;
    } else if (resolvedOrmasId) {
      const ormasRow = await prisma.ormas.findUnique({
        where: { id: resolvedOrmasId },
        select: { id: true, namaOrmas: true },
      });
      if (ormasRow) {
        resolvedOrmasId = ormasRow.id;
        resolvedNamaOrmas = ormasRow.namaOrmas;
      } else {
        resolvedOrmasId = null;
      }
    }

    const newId = `PBN-${randomUUID().slice(0, 8).toUpperCase()}`;

    await prisma.$executeRaw`
      INSERT INTO pembinaan_ormas (
        id, ormas_id, nama_ormas, jenis_layanan, judul_kegiatan, tanggal_kegiatan,
        lokasi, narasumber, pelapor, kontak_pelapor, materi_ringkas, hasil_kegiatan,
        tindak_lanjut, status, created_at, updated_at
      ) VALUES (
        ${newId},
        ${resolvedOrmasId},
        ${resolvedNamaOrmas},
        ${cleanJenis},
        ${judulKegiatan},
        ${tanggalKegiatan},
        ${lokasi},
        ${narasumber},
        ${pelapor},
        ${kontakPelapor},
        ${materiRingkas},
        ${hasilKegiatan},
        ${tindakLanjut},
        ${cleanStatus},
        NOW(),
        NOW()
      )
    `;

    await prisma.logAktivitas.create({
      data: {
        namaOrmas: resolvedNamaOrmas,
        ormasId: resolvedOrmasId,
        aktivitas: `Layanan ${cleanJenis.charAt(0).toUpperCase() + cleanJenis.slice(1)} Ormas`,
        pesan: `${judulKegiatan} (${cleanStatus})`,
        oleh: pelapor || narasumber || 'Petugas Kesbangpol',
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Catatan pembinaan/pelayanan berhasil disimpan.',
        data: { id: newId },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error POST pembinaan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan catatan pembinaan/pelayanan.', error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan.' },
        { status: 401 }
      );
    }
    if (session.userType !== 'admin' || !isKesbangpolStaffRole(session.role)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak: hanya petugas Bakesbangpol yang dapat memperbarui status pembinaan.' },
        { status: 403 }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateUpdatePembinaanInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const { id, status, hasilKegiatan, tindakLanjut, narasumber } = validated.data;

    await prisma.$executeRaw`
      UPDATE pembinaan_ormas
      SET status = COALESCE(${status ?? null}, status),
          hasil_kegiatan = COALESCE(${hasilKegiatan ?? null}, hasil_kegiatan),
          tindak_lanjut = COALESCE(${tindakLanjut ?? null}, tindak_lanjut),
          narasumber = COALESCE(${narasumber ?? null}, narasumber),
          updated_at = NOW()
      WHERE id = ${id}
    `;

    return NextResponse.json({ success: true, message: 'Status tindak lanjut berhasil diperbarui.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, message: 'Gagal memperbarui data.', error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan.' },
        { status: 401 }
      );
    }
    if (session.userType !== 'admin' || !isKesbangpolStaffRole(session.role)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak: hanya petugas Bakesbangpol yang dapat menghapus catatan pembinaan.' },
        { status: 403 }
      );
    }

    const validId = validateSafeId(new URL(req.url).searchParams.get('id'), 'ID pembinaan');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }
    await prisma.$executeRaw`DELETE FROM pembinaan_ormas WHERE id = ${validId.data}`;
    return NextResponse.json({ success: true, message: 'Catatan berhasil dihapus.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, message: 'Gagal menghapus data.', error: message }, { status: 500 });
  }
}
