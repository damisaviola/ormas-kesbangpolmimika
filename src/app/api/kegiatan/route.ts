import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { isKesbangpolStaffRole } from '@/lib/menosidak';
import {
  readJsonBody,
  validateCreateKegiatanInput,
  validateSafeId,
  validateUpdateKegiatanInput,
  validationErrorResponse,
} from '@/lib/validation';

let isKegiatanTableReady = false;

async function ensureKegiatanTable() {
  if (isKegiatanTableReady) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS kegiatan_ormas (
        id VARCHAR(64) PRIMARY KEY,
        ormas_id VARCHAR(191) NOT NULL,
        nama_ormas VARCHAR(255) NOT NULL,
        user_email VARCHAR(191) NULL,
        judul_kegiatan VARCHAR(255) NOT NULL,
        kategori_kegiatan VARCHAR(80) NOT NULL,
        tanggal_kegiatan VARCHAR(60) NOT NULL,
        lokasi TEXT NOT NULL,
        jumlah_peserta INT DEFAULT 0,
        penanggung_jawab VARCHAR(150) NULL,
        deskripsi TEXT NOT NULL,
        foto_dokumentasi LONGTEXT NULL,
        status VARCHAR(30) DEFAULT 'dilaporkan',
        catatan_verifikator TEXT NULL,
        created_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
        updated_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        INDEX idx_kegiatan_ormas_id (ormas_id)
      );
    `);
    isKegiatanTableReady = true;
  } catch (err) {
    console.error('Error ensuring kegiatan_ormas table:', err);
  }
}

interface RawKegiatanRow {
  id: string;
  ormas_id: string;
  nama_ormas: string;
  user_email: string | null;
  judul_kegiatan: string;
  kategori_kegiatan: string;
  tanggal_kegiatan: string;
  lokasi: string;
  jumlah_peserta: number | bigint;
  penanggung_jawab: string | null;
  deskripsi: string;
  foto_dokumentasi: string | null;
  status: string;
  catatan_verifikator: string | null;
  created_at: Date;
  updated_at: Date;
}

function mapKegiatanRow(r: RawKegiatanRow) {
  return {
    id: r.id,
    ormasId: r.ormas_id,
    namaOrmas: r.nama_ormas,
    userEmail: r.user_email,
    judulKegiatan: r.judul_kegiatan,
    kategoriKegiatan: r.kategori_kegiatan,
    tanggalKegiatan: r.tanggal_kegiatan,
    lokasi: r.lokasi,
    jumlahPeserta: Number(r.jumlah_peserta || 0),
    penanggungJawab: r.penanggung_jawab,
    deskripsi: r.deskripsi,
    fotoDokumentasi: r.foto_dokumentasi,
    status: (r.status || 'dilaporkan') as 'dilaporkan' | 'diterima' | 'perlu_perbaikan',
    catatanVerifikator: r.catatan_verifikator,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at),
  };
}

async function resolveOrmasForActor(params: {
  session: Awaited<ReturnType<typeof getServerSession>>;
  ormasId?: string | null;
  userEmail?: string | null;
  namaOrmas?: string | null;
}) {
  const { session, ormasId, userEmail, namaOrmas } = params;

  if (session?.userType === 'ormas') {
    const cleanSessionEmail = session.email.toLowerCase().trim();
    const byOwner = await prisma.ormas.findFirst({
      where: {
        ...(ormasId ? { id: ormasId } : {}),
        OR: [
          { userId: session.id },
          { emailResmi: cleanSessionEmail },
          { user: { email: cleanSessionEmail } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, namaOrmas: true, emailResmi: true, userId: true },
    });
    if (byOwner) return byOwner;

    const linkedRows = await prisma.$queryRaw<Array<{ ormas_id: string | null }>>`
      SELECT ormas_id FROM user_pengajuan WHERE id = ${session.id} LIMIT 1
    `;
    if (linkedRows[0]?.ormas_id) {
      return prisma.ormas.findUnique({
        where: { id: linkedRows[0].ormas_id },
        select: { id: true, namaOrmas: true, emailResmi: true, userId: true },
      });
    }
    return null;
  }

  if (ormasId) {
    return prisma.ormas.findUnique({
      where: { id: ormasId },
      select: { id: true, namaOrmas: true, emailResmi: true, userId: true },
    });
  }

  if (userEmail) {
    const cleanEmail = userEmail.toLowerCase().trim();
    return prisma.ormas.findFirst({
      where: {
        OR: [{ emailResmi: cleanEmail }, { user: { email: cleanEmail } }],
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, namaOrmas: true, emailResmi: true, userId: true },
    });
  }

  if (namaOrmas) {
    return prisma.ormas.findFirst({
      where: { namaOrmas: { equals: namaOrmas } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, namaOrmas: true, emailResmi: true, userId: true },
    });
  }

  return null;
}

export async function GET(req: NextRequest) {
  try {
    await ensureKegiatanTable();

    const { searchParams } = new URL(req.url);
    const session = await getServerSession();
    const ormasIdParam = searchParams.get('ormasId')?.trim() || '';
    const emailParam = searchParams.get('email')?.trim().toLowerCase() || '';

    let targetOrmasId: string | null = ormasIdParam || null;

    if (session?.userType === 'ormas') {
      const owned = await resolveOrmasForActor({
        session,
        ormasId: ormasIdParam || null,
      });
      if (!owned) {
        return NextResponse.json({ success: true, data: [] });
      }
      targetOrmasId = owned.id;
    } else if (!targetOrmasId && emailParam) {
      const matched = await resolveOrmasForActor({
        session: null,
        userEmail: emailParam,
      });
      if (!matched) {
        return NextResponse.json({ success: true, data: [] });
      }
      targetOrmasId = matched.id;
    }

    const rows = targetOrmasId
      ? await prisma.$queryRaw<RawKegiatanRow[]>`
          SELECT * FROM kegiatan_ormas
          WHERE ormas_id = ${targetOrmasId}
          ORDER BY tanggal_kegiatan DESC, created_at DESC
        `
      : await prisma.$queryRaw<RawKegiatanRow[]>`
          SELECT * FROM kegiatan_ormas
          ORDER BY tanggal_kegiatan DESC, created_at DESC
        `;

    return NextResponse.json({ success: true, data: rows.map(mapKegiatanRow) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error GET kegiatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat laporan kegiatan Ormas.', error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureKegiatanTable();

    const session = await getServerSession();
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreateKegiatanInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      ormasId,
      namaOrmas,
      userEmail,
      judulKegiatan,
      kategoriKegiatan,
      tanggalKegiatan,
      lokasi,
      jumlahPeserta,
      penanggungJawab,
      deskripsi,
      fotoDokumentasi,
    } = validated.data;

    const targetOrmas = await resolveOrmasForActor({
      session,
      ormasId,
      userEmail,
      namaOrmas,
    });

    if (!targetOrmas) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Data organisasi belum ditemukan untuk akun ini. Silakan daftarkan organisasi terlebih dahulu.',
        },
        { status: 400 }
      );
    }

    const newId = `KGT-${randomUUID().slice(0, 8).toUpperCase()}`;
    const resolvedEmail =
      session?.email?.toLowerCase().trim() || userEmail || targetOrmas.emailResmi || null;

    await prisma.$executeRaw`
      INSERT INTO kegiatan_ormas (
        id, ormas_id, nama_ormas, user_email, judul_kegiatan, kategori_kegiatan,
        tanggal_kegiatan, lokasi, jumlah_peserta, penanggung_jawab, deskripsi,
        foto_dokumentasi, status, catatan_verifikator, created_at, updated_at
      ) VALUES (
        ${newId},
        ${targetOrmas.id},
        ${targetOrmas.namaOrmas},
        ${resolvedEmail},
        ${judulKegiatan},
        ${kategoriKegiatan},
        ${tanggalKegiatan},
        ${lokasi},
        ${jumlahPeserta},
        ${penanggungJawab},
        ${deskripsi},
        ${fotoDokumentasi},
        'dilaporkan',
        ${null},
        UTC_TIMESTAMP(3),
        UTC_TIMESTAMP(3)
      )
    `;

    try {
      await prisma.logAktivitas.create({
        data: {
          namaOrmas: targetOrmas.namaOrmas,
          ormasId: targetOrmas.id,
          userEmail: resolvedEmail,
          aktivitas: 'Laporan Kegiatan Ormas',
          pesan: `Menambahkan laporan kegiatan "${judulKegiatan}" (${kategoriKegiatan}) tanggal ${tanggalKegiatan}.`,
          oleh: penanggungJawab || session?.nama || targetOrmas.namaOrmas,
        },
      });
    } catch (logErr) {
      console.warn('Error logging kegiatan activity:', logErr);
    }

    try {
      const notifId = `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await prisma.$executeRawUnsafe(
        `INSERT INTO notifikasi_sistem (id, judul, pesan, tipe, kategori, pengirim, peran_target, target_ormas, target_email, tautan, dibaca, created_at)
         VALUES (?, ?, ?, 'info', 'sistem', ?, 'admin', ?, ?, ?, FALSE, UTC_TIMESTAMP())`,
        notifId,
        `Laporan Kegiatan Baru: ${targetOrmas.namaOrmas}`,
        `${targetOrmas.namaOrmas} melaporkan kegiatan "${judulKegiatan}" (${tanggalKegiatan}, ${jumlahPeserta} peserta).`,
        targetOrmas.namaOrmas,
        targetOrmas.namaOrmas,
        resolvedEmail,
        '/dashboard/monitoring'
      );
    } catch (notifErr) {
      console.warn('Error creating admin notification for kegiatan:', notifErr);
    }

    const createdRows = await prisma.$queryRaw<RawKegiatanRow[]>`
      SELECT * FROM kegiatan_ormas WHERE id = ${newId} LIMIT 1
    `;

    return NextResponse.json(
      {
        success: true,
        message: 'Laporan kegiatan berhasil disimpan dan dikirim ke Bakesbangpol.',
        data: createdRows[0] ? mapKegiatanRow(createdRows[0]) : { id: newId },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error POST kegiatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan laporan kegiatan.', error: message },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    await ensureKegiatanTable();

    const session = await getServerSession();
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateUpdateKegiatanInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      id,
      judulKegiatan,
      kategoriKegiatan,
      tanggalKegiatan,
      lokasi,
      jumlahPeserta,
      penanggungJawab,
      deskripsi,
      fotoDokumentasi,
    } = validated.data;

    const existingRows = await prisma.$queryRaw<RawKegiatanRow[]>`
      SELECT * FROM kegiatan_ormas WHERE id = ${id} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Laporan kegiatan tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (session?.userType === 'ormas') {
      const owned = await resolveOrmasForActor({ session, ormasId: existing.ormas_id });
      if (!owned || owned.id !== existing.ormas_id) {
        return NextResponse.json(
          { success: false, message: 'Anda tidak berwenang mengubah laporan organisasi lain.' },
          { status: 403 }
        );
      }
    }

    const nextStatus =
      session?.userType === 'ormas' && existing.status === 'perlu_perbaikan'
        ? 'dilaporkan'
        : existing.status;

    const nextFoto =
      fotoDokumentasi !== undefined ? fotoDokumentasi : existing.foto_dokumentasi;

    await prisma.$executeRaw`
      UPDATE kegiatan_ormas
      SET judul_kegiatan = ${judulKegiatan ?? existing.judul_kegiatan},
          kategori_kegiatan = ${kategoriKegiatan ?? existing.kategori_kegiatan},
          tanggal_kegiatan = ${tanggalKegiatan ?? existing.tanggal_kegiatan},
          lokasi = ${lokasi ?? existing.lokasi},
          jumlah_peserta = ${jumlahPeserta ?? Number(existing.jumlah_peserta || 0)},
          penanggung_jawab = ${penanggungJawab !== undefined ? penanggungJawab : existing.penanggung_jawab},
          deskripsi = ${deskripsi ?? existing.deskripsi},
          foto_dokumentasi = ${nextFoto},
          status = ${nextStatus},
          updated_at = UTC_TIMESTAMP(3)
      WHERE id = ${id}
    `;

    const updatedRows = await prisma.$queryRaw<RawKegiatanRow[]>`
      SELECT * FROM kegiatan_ormas WHERE id = ${id} LIMIT 1
    `;

    return NextResponse.json({
      success: true,
      message: 'Laporan kegiatan berhasil diperbarui.',
      data: updatedRows[0] ? mapKegiatanRow(updatedRows[0]) : undefined,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error PUT kegiatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui laporan kegiatan.', error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureKegiatanTable();

    const session = await getServerSession();
    if (session && !isKesbangpolStaffRole(session.role)) {
      return NextResponse.json(
        { success: false, message: 'Hanya petugas Bakesbangpol yang berwenang memverifikasi laporan.' },
        { status: 403 }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateUpdateKegiatanInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const { id, status, catatanVerifikator } = validated.data;
    if (!status) {
      return validationErrorResponse({ status: 'Status verifikasi wajib dipilih.' });
    }

    const existingRows = await prisma.$queryRaw<RawKegiatanRow[]>`
      SELECT * FROM kegiatan_ormas WHERE id = ${id} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Laporan kegiatan tidak ditemukan.' },
        { status: 404 }
      );
    }

    await prisma.$executeRaw`
      UPDATE kegiatan_ormas
      SET status = ${status},
          catatan_verifikator = ${catatanVerifikator !== undefined ? catatanVerifikator : existing.catatan_verifikator},
          updated_at = UTC_TIMESTAMP(3)
      WHERE id = ${id}
    `;

    try {
      const statusLabel =
        status === 'diterima'
          ? 'Diterima'
          : status === 'perlu_perbaikan'
          ? 'Perlu Perbaikan'
          : 'Dilaporkan';
      await prisma.logAktivitas.create({
        data: {
          namaOrmas: existing.nama_ormas,
          ormasId: existing.ormas_id,
          userEmail: existing.user_email,
          aktivitas: `Tinjauan Laporan Kegiatan: ${statusLabel}`,
          pesan: `Laporan "${existing.judul_kegiatan}" ditetapkan ${statusLabel}.${catatanVerifikator ? ` Catatan: ${catatanVerifikator}` : ''}`,
          oleh: session?.nama || 'Verifikator Kesbangpol Mimika',
        },
      });
    } catch (logErr) {
      console.warn('Error logging kegiatan review:', logErr);
    }

    try {
      const notifId = `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const statusLabel = status === 'diterima' ? 'Diterima' : 'Perlu Perbaikan';
      await prisma.$executeRawUnsafe(
        `INSERT INTO notifikasi_sistem (id, judul, pesan, tipe, kategori, pengirim, peran_target, target_ormas, target_email, tautan, dibaca, created_at)
         VALUES (?, ?, ?, ?, 'sistem', 'Bakesbangpol Kabupaten Mimika', 'ormas', ?, ?, ?, FALSE, UTC_TIMESTAMP())`,
        notifId,
        `Laporan Kegiatan ${statusLabel}`,
        `Laporan kegiatan "${existing.judul_kegiatan}" telah ditinjau (${statusLabel}).${catatanVerifikator ? ` Catatan: ${catatanVerifikator}` : ''}`,
        status === 'diterima' ? 'success' : 'warning',
        existing.nama_ormas,
        existing.user_email,
        '/dashboard-ormas/kegiatan'
      );
    } catch (notifErr) {
      console.warn('Error notifying ormas on kegiatan review:', notifErr);
    }

    const updatedRows = await prisma.$queryRaw<RawKegiatanRow[]>`
      SELECT * FROM kegiatan_ormas WHERE id = ${id} LIMIT 1
    `;

    return NextResponse.json({
      success: true,
      message: 'Status laporan kegiatan berhasil diperbarui.',
      data: updatedRows[0] ? mapKegiatanRow(updatedRows[0]) : undefined,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error PATCH kegiatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui status laporan kegiatan.', error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureKegiatanTable();

    const session = await getServerSession();
    const validId = validateSafeId(new URL(req.url).searchParams.get('id'), 'ID laporan kegiatan');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }

    const existingRows = await prisma.$queryRaw<RawKegiatanRow[]>`
      SELECT * FROM kegiatan_ormas WHERE id = ${validId.data} LIMIT 1
    `;
    const existing = existingRows[0];
    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Laporan kegiatan tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (session?.userType === 'ormas') {
      const owned = await resolveOrmasForActor({ session, ormasId: existing.ormas_id });
      if (!owned || owned.id !== existing.ormas_id) {
        return NextResponse.json(
          { success: false, message: 'Tidak diizinkan menghapus laporan milik organisasi lain.' },
          { status: 403 }
        );
      }
    }

    await prisma.$executeRaw`DELETE FROM kegiatan_ormas WHERE id = ${validId.data}`;

    try {
      await prisma.logAktivitas.create({
        data: {
          namaOrmas: existing.nama_ormas,
          ormasId: existing.ormas_id,
          userEmail: existing.user_email,
          aktivitas: 'Hapus Laporan Kegiatan',
          pesan: `Laporan kegiatan "${existing.judul_kegiatan}" dihapus.`,
          oleh: session?.nama || existing.nama_ormas,
        },
      });
    } catch {
      // Abaikan error log
    }

    return NextResponse.json({ success: true, message: 'Laporan kegiatan berhasil dihapus.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error DELETE kegiatan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus laporan kegiatan.', error: message },
      { status: 500 }
    );
  }
}
