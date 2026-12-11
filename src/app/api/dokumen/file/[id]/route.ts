import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import {
  decompressDocumentBuffer,
  ensureDokumenStorageColumns,
  resolveDocumentMime,
} from '@/lib/dokumenStorage';
import { validateSafeId, validationErrorResponse } from '@/lib/validation';

interface RawDocFileRow {
  id: string;
  nama_file: string | null;
  format: string;
  file_url: string | null;
  file_data: Uint8Array | Buffer | null;
  mime_type: string | null;
  compression_encoding: string | null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const validId = validateSafeId(id, 'ID dokumen');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }

    await ensureDokumenStorageColumns();

    const rows = await prisma.$queryRaw<RawDocFileRow[]>`
      SELECT id, nama_file, format, file_url, file_data, mime_type, compression_encoding
      FROM dokumen_persyaratan
      WHERE id = ${validId.data}
      LIMIT 1
    `;

    const doc = rows[0];
    if (!doc) {
      return NextResponse.json(
        { success: false, message: 'Berkas dokumen tidak ditemukan di database.' },
        { status: 404 }
      );
    }

    const downloadRequested = new URL(req.url).searchParams.get('download') === '1';
    const safeFileName = (doc.nama_file || `dokumen.${(doc.format || 'pdf').toLowerCase()}`).replace(
      /["\r\n]/g,
      '_'
    );
    const mimeType = resolveDocumentMime(doc.format, doc.mime_type);
    const disposition = downloadRequested ? 'attachment' : 'inline';

    if (doc.file_data) {
      const rawBuffer = Buffer.isBuffer(doc.file_data)
        ? doc.file_data
        : Buffer.from(doc.file_data);
      const outputBuffer = decompressDocumentBuffer(rawBuffer, doc.compression_encoding);

      return new NextResponse(new Uint8Array(outputBuffer), {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Disposition': `${disposition}; filename="${safeFileName}"`,
          'Content-Length': String(outputBuffer.length),
          'Cache-Control': 'private, max-age=300',
        },
      });
    }

    // Fallback aman untuk berkas lama yang tersimpan pada disk sebelum migrasi ke BLOB database
    if (doc.file_url && doc.file_url.startsWith('/uploads/')) {
      const publicRoot = path.resolve(process.cwd(), 'public');
      const diskPath = path.resolve(publicRoot, doc.file_url.slice(1));
      if (diskPath.startsWith(publicRoot) && fs.existsSync(diskPath)) {
        const diskBuffer = fs.readFileSync(diskPath);
        return new NextResponse(new Uint8Array(diskBuffer), {
          status: 200,
          headers: {
            'Content-Type': mimeType,
            'Content-Disposition': `${disposition}; filename="${safeFileName}"`,
            'Content-Length': String(diskBuffer.length),
            'Cache-Control': 'private, max-age=300',
          },
        });
      }
    }

    return NextResponse.json(
      { success: false, message: 'Konten berkas belum tersedia di penyimpanan.' },
      { status: 404 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error serving document file from DB:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat berkas dari database.', error: message },
      { status: 500 }
    );
  }
}
