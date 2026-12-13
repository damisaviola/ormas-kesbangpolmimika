import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { INITIAL_JABATAN } from '@/data/dashboard-data';
import { getServerSession } from '@/lib/session';
import { canManageUsersAndSettings } from '@/lib/menosidak';
import {
  readJsonBody,
  validateJabatanInput,
  validateSafeId,
  validationErrorResponse,
} from '@/lib/validation';

async function requireSuperadmin() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Sesi login diperlukan untuk mengubah master jabatan.' },
      { status: 401 }
    );
  }
  if (session.userType !== 'admin' || !canManageUsersAndSettings(session.role)) {
    return NextResponse.json(
      { success: false, message: 'Akses ditolak: hanya Superadmin yang dapat mengubah master jabatan.' },
      { status: 403 }
    );
  }
  return null;
}

async function ensureDefaultJabatan() {
  const count = await prisma.jabatan.count();
  if (count === 0) {
    await prisma.jabatan.createMany({
      data: INITIAL_JABATAN.map((item) => ({
        id: item.id,
        kode: item.kode,
        namaJabatan: item.namaJabatan,
        tingkat: item.tingkat,
        deskripsi: item.deskripsi,
        status: item.status || 'aktif',
      })),
      skipDuplicates: true,
    });
  }
}

export async function GET() {
  try {
    await ensureDefaultJabatan();
    const list = await prisma.jabatan.findMany({ orderBy: { createdAt: 'asc' } });
    return NextResponse.json({ success: true, data: list });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching master jabatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil master jabatan dari database', error: message },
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

    const validated = validateJabatanInput(parsed.data, false);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const rawKode = validated.data.kode || '';
    const namaJabatan = validated.data.namaJabatan || '';

    const existing = await prisma.jabatan.findUnique({ where: { kode: rawKode } });
    if (existing) {
      return NextResponse.json(
        { success: false, message: `Kode jabatan "${rawKode}" sudah terdaftar.` },
        { status: 409 }
      );
    }

    const created = await prisma.jabatan.create({
      data: {
        kode: rawKode,
        namaJabatan,
        tingkat: validated.data.tingkat || 'Pengurus Harian',
        deskripsi: validated.data.deskripsi || 'Jabatan struktur organisasi.',
        status: validated.data.status || 'aktif',
      },
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error creating master jabatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan jabatan ke database', error: message },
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

    const validated = validateJabatanInput(parsed.data, true);
    if (!validated.ok || !validated.data.id) {
      return validationErrorResponse(validated.ok ? { id: 'ID wajib diisi.' } : validated.errors);
    }

    const { id, kode, namaJabatan, tingkat, deskripsi, status } = validated.data;

    const updated = await prisma.jabatan.update({
      where: { id },
      data: {
        ...(kode ? { kode } : {}),
        ...(namaJabatan ? { namaJabatan } : {}),
        ...(tingkat ? { tingkat } : {}),
        ...(deskripsi !== undefined ? { deskripsi } : {}),
        ...(status ? { status } : {}),
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating master jabatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui jabatan', error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const authError = await requireSuperadmin();
    if (authError) return authError;

    const { searchParams } = new URL(req.url);
    const validId = validateSafeId(searchParams.get('id'), 'ID jabatan');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }

    await prisma.jabatan.delete({ where: { id: validId.data } });
    return NextResponse.json({ success: true, message: 'Jabatan dihapus dari database.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error deleting master jabatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus jabatan', error: message },
      { status: 500 }
    );
  }
}
