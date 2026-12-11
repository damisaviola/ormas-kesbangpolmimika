import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import {
  compressDocumentBuffer,
  ensureDokumenStorageColumns,
} from '@/lib/dokumenStorage';
import { validateUploadDokumenFormData, validationErrorResponse } from '@/lib/validation';
import fs from 'fs';
import path from 'path';

// Format helper
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession();
    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      return validationErrorResponse('Format multipart/form-data unggahan berkas tidak valid.');
    }

    const validated = validateUploadDokumenFormData(formData);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      file,
      ext: cleanExt,
      docId,
      title,
      originalSize: clientOriginalSize,
      ormasId: ormasIdParam,
      namaOrmas: namaOrmasParam,
      userEmail: userEmailParam,
      actorName: actorNameParam,
      pengajuanId: pengajuanIdParam,
    } = validated.data;

    // 1. Tentukan target ormas di database secara ketat sesuai ID / akun pemohon
    let targetOrmas = null;
    if (ormasIdParam) {
      targetOrmas = await prisma.ormas.findUnique({
        where: { id: ormasIdParam },
      });
    }

    if (!targetOrmas && pengajuanIdParam) {
      const pengajuan = await prisma.pengajuan.findFirst({
        where: {
          OR: [{ id: pengajuanIdParam }, { nomorTiket: pengajuanIdParam }],
        },
        include: { ormas: true },
      });
      targetOrmas = pengajuan?.ormas || null;
    }

    const effectiveEmail =
      session?.userType === 'ormas' ? session.email.toLowerCase().trim() : userEmailParam;

    if (!targetOrmas && (session?.userType === 'ormas' || effectiveEmail)) {
      targetOrmas = await prisma.ormas.findFirst({
        where: {
          OR: [
            ...(session?.userType === 'ormas' ? [{ userId: session.id }] : []),
            ...(effectiveEmail
              ? [{ emailResmi: effectiveEmail }, { user: { email: effectiveEmail } }]
              : []),
          ],
          ...(namaOrmasParam ? { namaOrmas: { contains: namaOrmasParam } } : {}),
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!targetOrmas && namaOrmasParam && namaOrmasParam !== 'Ormas Mimika' && namaOrmasParam !== 'Organisasi Baru') {
      targetOrmas = await prisma.ormas.findFirst({
        where: {
          OR: [
            { namaOrmas: { equals: namaOrmasParam } },
            { namaOrmas: { contains: namaOrmasParam } },
            { singkatan: { equals: namaOrmasParam } },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!targetOrmas) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Organisasi target belum ditemukan untuk akun ini. Silakan daftarkan organisasi terlebih dahulu.',
        },
        { status: 404 }
      );
    }

    // 2. Baca buffer file, pastikan kolom DB siap, lalu kompres pada sisi server
    await ensureDokumenStorageColumns();

    const buffer = Buffer.from(await file.arrayBuffer());
    const originalSize = clientOriginalSize
      ? Math.max(file.size, clientOriginalSize)
      : file.size;

    const compressed = compressDocumentBuffer(buffer, cleanExt, file.type);
    const compressedSize = compressed.compressedSize;
    const originalSizeFormatted = formatBytes(originalSize);
    const compressedSizeFormatted = formatBytes(compressedSize);
    const savingsRatio =
      originalSize > 0 && originalSize > compressedSize
        ? Math.round(((originalSize - compressedSize) / originalSize) * 100)
        : 0;

    // 3. Simpan / Perbarui data dokumen dan BLOB terkompresi langsung di database MySQL
    const existingDoc = await prisma.dokumenPersyaratan.findFirst({
      where: {
        ormasId: targetOrmas.id,
        namaDokumen: title,
      },
    });

    // Hapus file disk lama jika sebelumnya berasal dari /uploads/dokumen/
    if (existingDoc?.fileUrl && existingDoc.fileUrl.startsWith('/uploads/')) {
      try {
        const publicRoot = path.resolve(process.cwd(), 'public');
        const oldDiskPath = path.resolve(publicRoot, existingDoc.fileUrl.slice(1));
        if (oldDiskPath.startsWith(publicRoot) && fs.existsSync(oldDiskPath)) {
          fs.unlinkSync(oldDiskPath);
        }
      } catch {
        // Abaikan jika gagal hapus berkas usang
      }
    }

    const isReplacing = Boolean(existingDoc && existingDoc.statusUnggah === 'sudah_unggah' && existingDoc.namaFile);
    const oldFileName = existingDoc?.namaFile || '';

    let savedDoc;
    const formatUpper = cleanExt.replace('.', '').toUpperCase();
    const deskripsiKompresi = `Dikompresi dari ${originalSizeFormatted} menjadi ${compressedSizeFormatted} (Hemat ${savingsRatio}%)`;

    if (existingDoc) {
      savedDoc = await prisma.dokumenPersyaratan.update({
        where: { id: existingDoc.id },
        data: {
          statusUnggah: 'sudah_unggah',
          namaFile: file.name,
          fileUrl: `/api/dokumen/file/${existingDoc.id}`,
          format: formatUpper,
          tanggalUnggah: new Date(),
          deskripsi: deskripsiKompresi,
        },
      });
    } else {
      const created = await prisma.dokumenPersyaratan.create({
        data: {
          ormasId: targetOrmas.id,
          namaDokumen: title,
          wajib: true,
          format: formatUpper,
          ukuranMaks: '10 MB',
          statusUnggah: 'sudah_unggah',
          namaFile: file.name,
          fileUrl: '',
          tanggalUnggah: new Date(),
          deskripsi: deskripsiKompresi,
        },
      });
      savedDoc = await prisma.dokumenPersyaratan.update({
        where: { id: created.id },
        data: { fileUrl: `/api/dokumen/file/${created.id}` },
      });
    }

    await prisma.$executeRaw`
      UPDATE dokumen_persyaratan
      SET file_data = ${compressed.payloadBuffer},
          mime_type = ${compressed.resolvedMime},
          compression_encoding = ${compressed.encoding},
          original_size = ${originalSize},
          compressed_size = ${compressedSize}
      WHERE id = ${savedDoc.id}
    `;

    const publicUrl = `/api/dokumen/file/${savedDoc.id}`;

    // 5. Catat otomatis riwayat ke tabel log_aktivitas
    let activityLogData = null;
    try {
      const logId = `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const logAktivitas = isReplacing ? `Ganti Berkas: ${title}` : `Unggah Dokumen: ${title}`;
      const logPesan = isReplacing
        ? `Berkas lama "${oldFileName}" diganti dengan "${file.name}" (dikompres ${savingsRatio}% hemat, dari ${originalSizeFormatted} menjadi ${compressedSizeFormatted})`
        : `Berkas "${file.name}" berhasil diunggah & dikompres (${savingsRatio}% hemat, dari ${originalSizeFormatted} menjadi ${compressedSizeFormatted})`;
      const logOleh = actorNameParam || targetOrmas.namaOrmas || 'Pemohon Ormas';
      const userEmailToLog = userEmailParam || targetOrmas.emailResmi || null;

      await prisma.$executeRawUnsafe(
        `INSERT INTO log_aktivitas (id, nama_ormas, ormas_id, pengajuan_id, user_email, aktivitas, pesan, oleh, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        logId,
        targetOrmas.namaOrmas || null,
        targetOrmas.id || null,
        pengajuanIdParam || null,
        userEmailToLog,
        logAktivitas,
        logPesan,
        logOleh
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

      activityLogData = {
        timestamp: `${dateStr} ${timeStr}`,
        aktivitas: logAktivitas,
        pesan: logPesan,
        oleh: logOleh,
      };
    } catch (logErr) {
      console.error('Error logging upload activity in upload route:', logErr);
    }

    return NextResponse.json({
      success: true,
      message: `Dokumen "${title}" berhasil dikompresi dan disimpan ke database`,
      data: {
        id: savedDoc.id,
        docId,
        namaDokumen: title,
        namaFile: file.name,
        fileUrl: publicUrl,
        format: formatUpper,
        originalSizeFormatted,
        compressedSizeFormatted,
        ratio: `${savingsRatio}%`,
        statusUnggah: 'sudah_unggah',
        tanggalUnggah: new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
      activityLog: activityLogData,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error uploading & compressing dokumen:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Gagal mengompresi dan mengunggah dokumen ke database',
        error: message,
      },
      { status: 500 }
    );
  }
}
