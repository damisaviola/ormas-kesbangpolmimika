import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { INITIAL_JENIS_ORMAS } from '@/data/dashboard-data';
import { getServerSession } from '@/lib/session';
import { canManageUsersAndSettings } from '@/lib/menosidak';
import {
  readJsonBody,
  validateJenisOrmasInput,
  validateSafeId,
  validationErrorResponse,
} from '@/lib/validation';

async function requireSuperadmin() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Sesi login diperlukan untuk mengubah master jenis ormas.' },
      { status: 401 }
    );
  }
  if (session.userType !== 'admin' || !canManageUsersAndSettings(session.role)) {
    return NextResponse.json(
      { success: false, message: 'Akses ditolak: hanya Superadmin yang dapat mengubah master jenis ormas.' },
      { status: 403 }
    );
  }
  return null;
}

async function ensureDefaultJenisOrmas() {
  const count = await prisma.jenisOrmas.count();
  if (count === 0) {
    await prisma.jenisOrmas.createMany({
      data: INITIAL_JENIS_ORMAS.map((item) => ({
        id: item.id,
        kode: item.kode,
        namaJenis: item.namaJenis,
        deskripsi: item.deskripsi,
        status: item.status || 'aktif',
      })),
      skipDuplicates: true,
    });
  }
}

export async function GET() {
  try {
    await ensureDefaultJenisOrmas();

    const [list, ormasCounts] = await Promise.all([
      prisma.jenisOrmas.findMany({ orderBy: { createdAt: 'asc' } }),
      prisma.ormas.groupBy({
        by: ['jenisOrmas'],
        _count: { id: true },
      }),
    ]);

    const countMap = new Map<string, number>();
    for (const row of ormasCounts) {
      const key = (row.jenisOrmas || '').trim().toLowerCase();
      countMap.set(key, (countMap.get(key) || 0) + row._count.id);
    }

    const formatted = list.map((item) => ({
      id: item.id,
      kode: item.kode,
      namaJenis: item.namaJenis,
      deskripsi: item.deskripsi,
      jumlahOrmas:
        countMap.get(item.namaJenis.trim().toLowerCase()) ??
        countMap.get(item.kode.trim().toLowerCase()) ??
        0,
      status: (item.status === 'nonaktif' ? 'nonaktif' : 'aktif') as 'aktif' | 'nonaktif',
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching jenis ormas:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil master jenis ormas', error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authError = await requireSuperadmin();
    if (authError) return authError;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (body.resetDefault === true) {
      await prisma.jenisOrmas.deleteMany({});
      await ensureDefaultJenisOrmas();
      return NextResponse.json({
        success: true,
        message: 'Master jenis organisasi dipulihkan ke default di database.',
      });
    }

    const validated = validateJenisOrmasInput(body, false);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const namaJenis = validated.data.namaJenis || '';
    const baseKode =
      validated.data.kode ||
      namaJenis
        .slice(0, 10)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .toUpperCase() ||
      'JENIS';

    const duplicate = await prisma.jenisOrmas.findUnique({ where: { kode: baseKode } });
    const kode = duplicate ? `${baseKode.slice(0, 12)}_${Date.now().toString().slice(-4)}` : baseKode;

    const created = await prisma.jenisOrmas.create({
      data: {
        kode,
        namaJenis,
        deskripsi: validated.data.deskripsi || 'Kategori Organisasi di Kabupaten Mimika.',
        status: validated.data.status || 'aktif',
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: created.id,
          kode: created.kode,
          namaJenis: created.namaJenis,
          deskripsi: created.deskripsi,
          jumlahOrmas: 0,
          status: created.status,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error creating jenis ormas:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan jenis ormas ke database', error: message },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const authError = await requireSuperadmin();
    if (authError) return authError;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateJenisOrmasInput(parsed.data, true);
    if (!validated.ok || !validated.data.id) {
      return validationErrorResponse(validated.ok ? { id: 'ID wajib diisi.' } : validated.errors);
    }

    const { id, namaJenis, kode, deskripsi, status } = validated.data;

    const updated = await prisma.jenisOrmas.update({
      where: { id },
      data: {
        ...(namaJenis ? { namaJenis } : {}),
        ...(kode ? { kode } : {}),
        ...(deskripsi !== undefined ? { deskripsi } : {}),
        ...(status ? { status } : {}),
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating jenis ormas:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui jenis ormas', error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authError = await requireSuperadmin();
    if (authError) return authError;

    const { searchParams } = new URL(req.url);
    const validId = validateSafeId(searchParams.get('id'), 'ID jenis organisasi');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }

    await prisma.jenisOrmas.delete({ where: { id: validId.data } });
    return NextResponse.json({ success: true, message: 'Jenis ormas dihapus dari database.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error deleting jenis ormas:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus jenis ormas', error: message },
      { status: 500 }
    );
  }
}
