import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { DOKUMEN_VERIFY_STATUSES, readJsonBody, validationErrorResponse } from '@/lib/validation';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const session = await getServerSession();
    const ormasId = searchParams.get('ormasId')?.trim() || '';
    const namaOrmas = searchParams.get('namaOrmas')?.trim() || '';
    const userEmailParam = searchParams.get('userEmail')?.trim().toLowerCase() || '';
    const effectiveEmail =
      session?.userType === 'ormas' ? session.email.toLowerCase().trim() : userEmailParam;

    let resolvedOrmasId: string | null = ormasId || null;

    if (!resolvedOrmasId && (session?.userType === 'ormas' || effectiveEmail)) {
      const ormasByUser = await prisma.ormas.findFirst({
        where: {
          OR: [
            ...(session?.userType === 'ormas' ? [{ userId: session.id }] : []),
            ...(effectiveEmail
              ? [{ emailResmi: effectiveEmail }, { user: { email: effectiveEmail } }]
              : []),
          ],
          ...(namaOrmas ? { namaOrmas: { contains: namaOrmas } } : {}),
        },
        orderBy: { createdAt: 'desc' },
      });
      if (ormasByUser) {
        resolvedOrmasId = ormasByUser.id;
      }
    }

    if (!resolvedOrmasId && namaOrmas) {
      const ormas = await prisma.ormas.findFirst({
        where: {
          OR: [
            { namaOrmas: { equals: namaOrmas } },
            { namaOrmas: { contains: namaOrmas } },
            { singkatan: { equals: namaOrmas } },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });
      if (ormas) {
        resolvedOrmasId = ormas.id;
      }
    }

    if (!resolvedOrmasId) {
      return NextResponse.json({ success: true, data: [] });
    }

    const docs = await prisma.dokumenPersyaratan.findMany({
      where: { ormasId: resolvedOrmasId },
      include: {
        ormas: {
          select: {
            id: true,
            namaOrmas: true,
            singkatan: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json({ success: true, data: docs });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error fetching dokumen:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data dokumen dari database', error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (session?.userType === 'ormas') {
      return NextResponse.json(
        {
          success: false,
          message: 'Hanya verifikator/admin Kesbangpol yang berwenang memverifikasi berkas.',
        },
        { status: 403 }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const docId = typeof body.docId === 'string' ? body.docId.trim() : '';
    const ormasId = typeof body.ormasId === 'string' ? body.ormasId.trim() : '';
    const namaDokumen = typeof body.namaDokumen === 'string' ? body.namaDokumen.trim() : '';
    const pengajuanId = typeof body.pengajuanId === 'string' ? body.pengajuanId.trim() : '';
    const rawStatus = typeof body.statusUnggah === 'string' ? body.statusUnggah.trim().toLowerCase() : '';
    const catatanRaw =
      body.catatanVerifikator !== undefined && body.catatanVerifikator !== null
        ? String(body.catatanVerifikator).trim()
        : undefined;
    const actorName =
      typeof body.actorName === 'string' && body.actorName.trim()
        ? body.actorName.trim().slice(0, 120)
        : session?.nama || 'Verifikator Kesbangpol Mimika';

    if (!docId && (!ormasId || !namaDokumen)) {
      return validationErrorResponse({
        docId: 'ID dokumen atau pasangan ormasId & namaDokumen wajib diisi.',
      });
    }

    if (
      !(DOKUMEN_VERIFY_STATUSES as readonly string[]).includes(rawStatus)
    ) {
      return validationErrorResponse({
        statusUnggah: 'Status verifikasi berkas tidak valid.',
      });
    }

    if (catatanRaw !== undefined && catatanRaw.length > 1000) {
      return validationErrorResponse({
        catatanVerifikator: 'Catatan verifikator maksimal 1000 karakter.',
      });
    }

    let doc = docId
      ? await prisma.dokumenPersyaratan.findUnique({
          where: { id: docId },
          include: { ormas: { select: { id: true, namaOrmas: true, emailResmi: true } } },
        })
      : null;

    if (!doc && ormasId && namaDokumen) {
      doc = await prisma.dokumenPersyaratan.findFirst({
        where: { ormasId, namaDokumen },
        include: { ormas: { select: { id: true, namaOrmas: true, emailResmi: true } } },
      });
    }

    if (!doc) {
      return NextResponse.json(
        { success: false, message: 'Berkas dokumen tidak ditemukan di database.' },
        { status: 404 }
      );
    }

    const updated = await prisma.dokumenPersyaratan.update({
      where: { id: doc.id },
      data: {
        statusUnggah: rawStatus,
        ...(catatanRaw !== undefined ? { catatanVerifikator: catatanRaw || null } : {}),
      },
    });

    try {
      const logId = `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const statusText =
        rawStatus === 'terverifikasi'
          ? 'Terverifikasi'
          : rawStatus === 'perlu_revisi'
          ? 'Perlu Revisi'
          : 'Menunggu Verifikasi';
      const catatanSuffix = catatanRaw ? ` — Catatan: ${catatanRaw}` : '';
      await prisma.$executeRawUnsafe(
        `INSERT INTO log_aktivitas (id, nama_ormas, ormas_id, pengajuan_id, user_email, aktivitas, pesan, oleh, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        logId,
        doc.ormas?.namaOrmas || doc.namaDokumen,
        doc.ormasId,
        pengajuanId || null,
        doc.ormas?.emailResmi || null,
        `Verifikasi Berkas: ${doc.namaDokumen}`,
        `Status berkas "${doc.namaDokumen}" (${doc.namaFile || '-'}) ditetapkan menjadi ${statusText}${catatanSuffix}.`,
        actorName
      );
    } catch (logErr) {
      console.warn('Error logging document verification:', logErr);
    }

    return NextResponse.json({
      success: true,
      message:
        rawStatus === 'terverifikasi'
          ? `Berkas "${doc.namaDokumen}" berhasil diverifikasi.`
          : rawStatus === 'perlu_revisi'
          ? `Berkas "${doc.namaDokumen}" ditandai perlu revisi.`
          : `Status verifikasi "${doc.namaDokumen}" direset ke menunggu.`,
      data: {
        id: updated.id,
        statusUnggah: updated.statusUnggah,
        catatanVerifikator: updated.catatanVerifikator,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error verifying dokumen:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui status verifikasi berkas', error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession();
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const body = parsed.data;
    const docId = typeof body.docId === 'string' ? body.docId.trim() : '';
    const namaDokumen = typeof body.namaDokumen === 'string' ? body.namaDokumen.trim() : '';
    const namaOrmas = typeof body.namaOrmas === 'string' ? body.namaOrmas.trim() : '';
    const ormasId = typeof body.ormasId === 'string' ? body.ormasId.trim() : '';
    const actorName = typeof body.actorName === 'string' ? body.actorName.trim() : '';
    const userEmail = typeof body.userEmail === 'string' ? body.userEmail.trim() : '';
    const pengajuanId = typeof body.pengajuanId === 'string' ? body.pengajuanId.trim() : '';

    if (!docId && !namaDokumen) {
      return validationErrorResponse({
        docId: 'ID dokumen atau nama dokumen wajib disertakan.',
      });
    }
    if (namaDokumen && namaDokumen.length > 160) {
      return validationErrorResponse({
        namaDokumen: 'Nama dokumen maksimal 160 karakter.',
      });
    }

    let targetOrmas = null;
    const cleanEmail =
      session?.userType === 'ormas'
        ? session.email.toLowerCase().trim()
        : userEmail
        ? String(userEmail).toLowerCase().trim()
        : '';

    if (ormasId) {
      targetOrmas = await prisma.ormas.findUnique({ where: { id: ormasId } });
    } else if (pengajuanId) {
      const pg = await prisma.pengajuan.findFirst({
        where: { OR: [{ id: pengajuanId }, { nomorTiket: pengajuanId }] },
        include: { ormas: true },
      });
      targetOrmas = pg?.ormas || null;
    } else if (cleanEmail || session?.userType === 'ormas') {
      targetOrmas = await prisma.ormas.findFirst({
        where: {
          OR: [
            ...(session?.userType === 'ormas' ? [{ userId: session.id }] : []),
            ...(cleanEmail ? [{ emailResmi: cleanEmail }, { user: { email: cleanEmail } }] : []),
          ],
          ...(namaOrmas ? { namaOrmas: { contains: namaOrmas } } : {}),
        },
        orderBy: { createdAt: 'desc' },
      });
    } else if (namaOrmas) {
      targetOrmas = await prisma.ormas.findFirst({
        where: {
          OR: [
            { namaOrmas: { equals: namaOrmas } },
            { namaOrmas: { contains: namaOrmas } },
            { singkatan: { equals: namaOrmas } },
          ],
        },
      });
    }

    let doc = null;
    if (docId) {
      doc = await prisma.dokumenPersyaratan.findUnique({ where: { id: docId } });
    }

    if (!doc && targetOrmas && namaDokumen) {
      doc = await prisma.dokumenPersyaratan.findFirst({
        where: {
          ormasId: targetOrmas.id,
          namaDokumen: namaDokumen,
        },
      });
    }

    if (!doc) {
      return NextResponse.json(
        { success: false, message: 'Dokumen tidak ditemukan pada organisasi tersebut' },
        { status: 404 }
      );
    }

    if (
      session?.userType === 'ormas' &&
      doc.ormasId &&
      targetOrmas &&
      doc.ormasId !== targetOrmas.id
    ) {
      return NextResponse.json(
        { success: false, message: 'Tidak diizinkan menghapus dokumen milik organisasi lain' },
        { status: 403 }
      );
    }

    // 1. Hapus file fisik lama di disk jika masih berasal dari /uploads/
    if (doc.fileUrl && doc.fileUrl.startsWith('/uploads/')) {
      try {
        const fs = await import('fs');
        const path = await import('path');
        const publicRoot = path.resolve(process.cwd(), 'public');
        const fullPath = path.resolve(publicRoot, doc.fileUrl.slice(1));
        if (fullPath.startsWith(publicRoot) && fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
        }
      } catch (fileErr) {
        console.warn('Could not delete physical file:', fileErr);
      }
    }

    // 2. Hapus data dokumen dari tabel dokumen_persyaratan
    await prisma.dokumenPersyaratan.delete({
      where: { id: doc.id },
    });

    // 3. Catat riwayat penghapusan berkas ke log_aktivitas
    const actor = actorName || (targetOrmas?.namaOrmas ?? 'Pemohon Ormas');
    const userEmailToLog = userEmail || targetOrmas?.emailResmi || null;
    const logId = `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const logAktivitas = `Hapus Berkas: ${doc.namaDokumen}`;
    const logPesan = `Berkas "${doc.namaFile || doc.namaDokumen}" berhasil dihapus dari sistem oleh ${actor}.`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO log_aktivitas (id, nama_ormas, ormas_id, pengajuan_id, user_email, aktivitas, pesan, oleh, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      logId,
      targetOrmas?.namaOrmas || doc.namaDokumen,
      targetOrmas?.id || doc.ormasId || null,
      pengajuanId || null,
      userEmailToLog,
      logAktivitas,
      logPesan,
      actor
    );

    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).replace(/\//g, '-');
    const timeStr = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const activityLogData = {
      timestamp: `${dateStr} ${timeStr}`,
      aktivitas: logAktivitas,
      pesan: logPesan,
      oleh: actor,
    };

    return NextResponse.json({
      success: true,
      message: `Berkas "${doc.namaDokumen}" berhasil dihapus dari database.`,
      activityLog: activityLogData,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error deleting dokumen:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus dokumen dari database', error: message },
      { status: 500 }
    );
  }
}

