import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { isKesbangpolStaffRole } from '@/lib/menosidak';
import {
  readJsonBody,
  validateCreateMonitoringInput,
  validateSafeId,
  validateUpdateMonitoringInput,
  validationErrorResponse,
} from '@/lib/validation';

async function requireAdminSession() {
  const session = await getServerSession();
  if (!session) {
    return {
      error: NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengakses data monitoring.' },
        { status: 401 }
      ),
    };
  }
  if (session.userType !== 'admin' || !isKesbangpolStaffRole(session.role)) {
    return {
      error: NextResponse.json(
        { success: false, message: 'Akses ditolak: hanya petugas Bakesbangpol yang berwenang.' },
        { status: 403 }
      ),
    };
  }
  return { session };
}

interface RawMonitoringRow {
  id: string;
  ormas_id: string;
  nama_ormas: string;
  tanggal_monitoring: string;
  lokasi: string;
  tim_monitoring: string;
  kondisi_organisasi: string;
  kondisi_kepengurusan: string;
  checklist_json: string | null;
  aktivitas_terpantau: string | null;
  temuan_masalah: string | null;
  foto_dokumentasi: string | null;
  rekomendasi: string | null;
  status: string;
  dibuat_oleh: string | null;
  created_at: Date;
}

function mapMonitoringRow(r: RawMonitoringRow) {
  return {
    id: r.id,
    ormasId: r.ormas_id,
    namaOrmas: r.nama_ormas,
    tanggalMonitoring: r.tanggal_monitoring,
    lokasi: r.lokasi,
    timMonitoring: r.tim_monitoring,
    kondisiOrganisasi: r.kondisi_organisasi,
    kondisiKepengurusan: r.kondisi_kepengurusan,
    checklistJson: r.checklist_json,
    aktivitasTerpantau: r.aktivitas_terpantau,
    temuanMasalah: r.temuan_masalah,
    fotoDokumentasi: r.foto_dokumentasi,
    rekomendasi: r.rekomendasi,
    status: r.status,
    dibuatOleh: r.dibuat_oleh,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
  };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if ('error' in auth) return auth.error;

    const ormasId = new URL(req.url).searchParams.get('ormasId');
    const rows = ormasId
      ? await prisma.$queryRaw<RawMonitoringRow[]>`
          SELECT id, ormas_id, nama_ormas, tanggal_monitoring, lokasi, tim_monitoring,
                 kondisi_organisasi, kondisi_kepengurusan, checklist_json, aktivitas_terpantau,
                 temuan_masalah, foto_dokumentasi, rekomendasi, status, dibuat_oleh, created_at
          FROM monitoring_ormas
          WHERE ormas_id = ${ormasId}
          ORDER BY created_at DESC
        `
      : await prisma.$queryRaw<RawMonitoringRow[]>`
          SELECT id, ormas_id, nama_ormas, tanggal_monitoring, lokasi, tim_monitoring,
                 kondisi_organisasi, kondisi_kepengurusan, checklist_json, aktivitas_terpantau,
                 temuan_masalah, foto_dokumentasi, rekomendasi, status, dibuat_oleh, created_at
          FROM monitoring_ormas
          ORDER BY created_at DESC
        `;

    return NextResponse.json({ success: true, data: rows.map(mapMonitoringRow) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error GET monitoring:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat data monitoring Ormas.', error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if ('error' in auth) return auth.error;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreateMonitoringInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      ormasId,
      tanggalMonitoring,
      lokasi,
      timMonitoring,
      kondisiOrganisasi,
      kondisiKepengurusan,
      checklistJson,
      aktivitasTerpantau,
      temuanMasalah,
      fotoDokumentasi,
      rekomendasi,
      status: cleanStatus,
      dibuatOleh,
    } = validated.data;

    const targetOrmas = await prisma.ormas.findUnique({
      where: { id: ormasId },
      select: { id: true, namaOrmas: true },
    });

    if (!targetOrmas) {
      return NextResponse.json(
        { success: false, message: 'Ormas yang dipilih tidak ditemukan.' },
        { status: 404 }
      );
    }

    const newId = `MON-${randomUUID().slice(0, 8).toUpperCase()}`;

    await prisma.$executeRaw`
      INSERT INTO monitoring_ormas (
        id, ormas_id, nama_ormas, tanggal_monitoring, lokasi, tim_monitoring,
        kondisi_organisasi, kondisi_kepengurusan, checklist_json, aktivitas_terpantau,
        temuan_masalah, foto_dokumentasi, rekomendasi, status, dibuat_oleh, created_at, updated_at
      ) VALUES (
        ${newId},
        ${targetOrmas.id},
        ${targetOrmas.namaOrmas},
        ${tanggalMonitoring},
        ${lokasi},
        ${timMonitoring},
        ${kondisiOrganisasi},
        ${kondisiKepengurusan},
        ${checklistJson},
        ${aktivitasTerpantau},
        ${temuanMasalah},
        ${fotoDokumentasi},
        ${rekomendasi},
        ${cleanStatus},
        ${dibuatOleh},
        NOW(),
        NOW()
      )
    `;

    await prisma.logAktivitas.create({
      data: {
        namaOrmas: targetOrmas.namaOrmas,
        ormasId: targetOrmas.id,
        aktivitas: 'Monitoring & Evaluasi Lapangan',
        pesan: `Mencatat hasil monitoring lapangan pada ${tanggalMonitoring} (${cleanStatus}).`,
        oleh: dibuatOleh,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: `Data monitoring untuk "${targetOrmas.namaOrmas}" berhasil disimpan.`,
        data: { id: newId },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error POST monitoring:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan data monitoring.', error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if ('error' in auth) return auth.error;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateUpdateMonitoringInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const { id, status, temuanMasalah, rekomendasi, kondisiOrganisasi, kondisiKepengurusan } = validated.data;

    await prisma.$executeRaw`
      UPDATE monitoring_ormas
      SET status = COALESCE(${status ?? null}, status),
          temuan_masalah = COALESCE(${temuanMasalah ?? null}, temuan_masalah),
          rekomendasi = COALESCE(${rekomendasi ?? null}, rekomendasi),
          kondisi_organisasi = COALESCE(${kondisiOrganisasi ?? null}, kondisi_organisasi),
          kondisi_kepengurusan = COALESCE(${kondisiKepengurusan ?? null}, kondisi_kepengurusan),
          updated_at = NOW()
      WHERE id = ${id}
    `;

    return NextResponse.json({ success: true, message: 'Status monitoring berhasil diperbarui.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, message: 'Gagal memperbarui monitoring.', error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if ('error' in auth) return auth.error;

    const validId = validateSafeId(new URL(req.url).searchParams.get('id'), 'ID monitoring');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }
    await prisma.$executeRaw`DELETE FROM monitoring_ormas WHERE id = ${validId.data}`;
    return NextResponse.json({ success: true, message: 'Catatan monitoring dihapus.' });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ success: false, message: 'Gagal menghapus monitoring.', error: message }, { status: 500 });
  }
}
