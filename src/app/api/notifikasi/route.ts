import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import {
  readJsonBody,
  validateCreateNotifInput,
  validateSafeId,
  validationErrorResponse,
} from '@/lib/validation';

let isTableInitialized = false;

/**
 * Inisialisasi tabel notifikasi_sistem di MySQL jika belum ada
 */
async function ensureNotificationTable() {
  if (isTableInitialized) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS notifikasi_sistem (
        id VARCHAR(64) PRIMARY KEY,
        judul VARCHAR(255) NOT NULL,
        pesan TEXT NOT NULL,
        tipe VARCHAR(20) DEFAULT 'info',
        kategori VARCHAR(30) DEFAULT 'sistem',
        pengirim VARCHAR(100) NOT NULL,
        peran_target VARCHAR(20) DEFAULT 'all',
        target_ormas VARCHAR(255) NULL,
        target_email VARCHAR(255) NULL,
        tautan VARCHAR(255) NULL,
        dibaca BOOLEAN DEFAULT FALSE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
    isTableInitialized = true;
  } catch (err) {
    console.error('Error ensuring notifikasi_sistem table:', err);
  }
}

interface RawNotifRow {
  id: string;
  judul: string;
  pesan: string;
  tipe: string;
  kategori: string;
  pengirim: string;
  peran_target: string;
  target_ormas: string | null;
  target_email: string | null;
  tautan: string | null;
  dibaca: boolean | number;
  created_at: Date;
}

interface RawLogNotifRow {
  id: string;
  nama_ormas: string | null;
  aktivitas: string;
  pesan: string | null;
  oleh: string | null;
  created_at: Date;
}

interface FormattedNotifItem {
  id: string;
  title: string;
  message: string;
  type: string;
  category: string;
  sender: string;
  recipientRole: string;
  targetOrmas: string | null;
  targetEmail: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

// GET: Mengambil daftar notifikasi untuk peran (admin / ormas / all)
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengakses notifikasi.' },
        { status: 401 }
      );
    }

    await ensureNotificationTable();

    const { searchParams } = new URL(req.url);
    const isAdmin = session.userType === 'admin';
    let role = (searchParams.get('role') || (isAdmin ? 'admin' : 'ormas')).toLowerCase();
    let namaOrmas = searchParams.get('namaOrmas')?.trim();
    let email = searchParams.get('email')?.trim();

    if (!isAdmin) {
      role = 'ormas';
      email = session.email;
      const ownedOrmas = await prisma.ormas.findFirst({
        where: { OR: [{ userId: session.id }, { emailResmi: session.email }] },
        select: { namaOrmas: true },
      });
      namaOrmas = ownedOrmas?.namaOrmas || undefined;
    }

    // 1. Ambil dari tabel notifikasi_sistem
    let query = `
      SELECT id, judul, pesan, tipe, kategori, pengirim, peran_target, target_ormas, target_email, tautan, dibaca, created_at
      FROM notifikasi_sistem
    `;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (role === 'admin') {
      conditions.push(`(peran_target = 'admin' OR peran_target = 'all')`);
      if (email) {
        conditions.push(`(target_email IS NULL OR target_email = '' OR LOWER(target_email) = LOWER(?))`);
        params.push(email);
      }
    } else if (role === 'ormas') {
      conditions.push(`(peran_target = 'ormas' OR peran_target = 'all')`);
      if (namaOrmas && email) {
        conditions.push(
          `((target_email IS NOT NULL AND target_email != '' AND LOWER(target_email) = LOWER(?)) OR ((target_email IS NULL OR target_email = '') AND (target_ormas IS NULL OR target_ormas = '' OR LOWER(target_ormas) = LOWER(?))))`
        );
        params.push(email, namaOrmas);
      } else if (email) {
        conditions.push(`(target_email IS NULL OR target_email = '' OR LOWER(target_email) = LOWER(?))`);
        params.push(email);
      } else if (namaOrmas) {
        conditions.push(`(target_ormas IS NULL OR target_ormas = '' OR LOWER(target_ormas) = LOWER(?))`);
        params.push(namaOrmas);
      }
    }

    if (conditions.length > 0) {
      query += ` WHERE ` + conditions.join(' AND ');
    }

    query += ` ORDER BY created_at DESC LIMIT 50`;

    let directNotifs: RawNotifRow[] = [];
    try {
      directNotifs = (await prisma.$queryRawUnsafe(query, ...params)) as RawNotifRow[];
    } catch (dbErr) {
      console.error('Error querying notifikasi_sistem:', dbErr);
    }

    const combinedNotifs: FormattedNotifItem[] = directNotifs.map((row) => ({
      id: row.id,
      title: row.judul,
      message: row.pesan,
      type: row.tipe,
      category: row.kategori || 'sistem',
      sender: row.pengirim,
      recipientRole: row.peran_target,
      targetOrmas: row.target_ormas,
      targetEmail: row.target_email,
      link: row.tautan,
      isRead: Boolean(row.dibaca),
      createdAt: new Date(row.created_at).toISOString(),
    }));

    // Ambil log aktivitas terbaru untuk melengkapi notifikasi
    try {
      const logs = (await prisma.$queryRawUnsafe(
        `SELECT id, nama_ormas, aktivitas, pesan, oleh, created_at FROM log_aktivitas ORDER BY created_at DESC LIMIT 20`
      )) as RawLogNotifRow[];

      for (const log of logs) {
        const isFromKesbang =
          log.oleh?.toLowerCase().includes('kesbangpol') ||
          log.oleh?.toLowerCase().includes('verifikator') ||
          log.oleh?.toLowerCase().includes('admin');

        const notifRecipient = isFromKesbang ? 'ormas' : 'admin';

        // Filter apakah log relevan untuk role yang meminta
        if (role !== 'all' && role !== notifRecipient) continue;
        if (role === 'ormas' && namaOrmas && log.nama_ormas && log.nama_ormas.toLowerCase() !== namaOrmas.toLowerCase()) {
          continue;
        }

        const syntheticId = `LOGNOTIF-${log.id}`;
        // Jangan duplikat jika sudah ada di directNotifs
        if (combinedNotifs.some((n) => n.id === syntheticId || n.id === log.id)) continue;

        let notifType = 'info';
        let notifCategory = 'sistem';
        const actLower = (log.aktivitas || '').toLowerCase();
        const msgLower = (log.pesan || '').toLowerCase();

        if (actLower.includes('setuju') || actLower.includes('resmi') || msgLower.includes('disetujui')) {
          notifType = 'success';
          notifCategory = 'pengajuan';
        } else if (actLower.includes('revisi') || actLower.includes('perbaikan') || msgLower.includes('revisi')) {
          notifType = 'warning';
          notifCategory = 'pengajuan';
        } else if (actLower.includes('tolak') || msgLower.includes('ditolak')) {
          notifType = 'danger';
          notifCategory = 'pengajuan';
        } else if (actLower.includes('dokumen') || actLower.includes('berkas')) {
          notifType = 'info';
          notifCategory = 'dokumen';
        } else if (actLower.includes('anggota') || actLower.includes('pengurus')) {
          notifType = 'info';
          notifCategory = 'anggota';
        }

        let link = null;
        if (notifRecipient === 'admin') {
          link = notifCategory === 'anggota' ? '/dashboard/organisasi' : '/dashboard/pengajuan';
        } else {
          link =
            notifCategory === 'dokumen'
              ? '/dashboard-ormas/organisasi?tab=dokumen'
              : notifCategory === 'anggota'
              ? '/dashboard-ormas/organisasi?tab=pengurus'
              : '/dashboard-ormas';
        }

        combinedNotifs.push({
          id: syntheticId,
          title: log.aktivitas,
          message: log.pesan && log.pesan !== '-' ? log.pesan : `Pembaruan data terkait ${log.nama_ormas || 'organisasi'}`,
          type: notifType,
          category: notifCategory,
          sender: log.oleh || (isFromKesbang ? 'Bakesbangpol Mimika' : `Pemohon (${log.nama_ormas})`),
          recipientRole: notifRecipient,
          targetOrmas: log.nama_ormas,
          targetEmail: null,
          link,
          isRead: false,
          createdAt: new Date(log.created_at).toISOString(),
        });
      }
    } catch (logErr) {
      console.warn('Error reading log_aktivitas for notifications:', logErr);
    }

    // Urutkan berdasarkan createdAt DESC (tanpa membuat data notifikasi dummy)
    combinedNotifs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json({
      success: true,
      data: combinedNotifs.slice(0, 50),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error fetching notifications:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil notifikasi', error: message },
      { status: 500 }
    );
  }
}

// POST: Menambahkan notifikasi baru ke database MySQL
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengirim notifikasi.' },
        { status: 401 }
      );
    }

    await ensureNotificationTable();

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreateNotifInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      id,
      title,
      message,
      type,
      category,
      sender,
      recipientRole,
      targetOrmas,
      targetEmail,
      link,
    } = validated.data;

    const notifId = id || `NOTIF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO notifikasi_sistem (id, judul, pesan, tipe, kategori, pengirim, peran_target, target_ormas, target_email, tautan, dibaca, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, UTC_TIMESTAMP())`,
      notifId,
      title,
      message,
      type,
      category,
      sender,
      recipientRole,
      targetOrmas,
      targetEmail,
      link
    );

    return NextResponse.json({
      success: true,
      message: 'Notifikasi berhasil dibuat',
      data: {
        id: notifId,
        title,
        message,
        type,
        category,
        sender,
        recipientRole,
        targetOrmas,
        targetEmail,
        link,
        isRead: false,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error creating notification:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal membuat notifikasi', error: message },
      { status: 500 }
    );
  }
}

// PATCH: Menandai notifikasi telah dibaca
export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan.' },
        { status: 401 }
      );
    }

    await ensureNotificationTable();

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const id = parsed.data.id;
    const action = typeof parsed.data.action === 'string' ? parsed.data.action.trim() : '';
    const isAdmin = session.userType === 'admin';
    let role = typeof parsed.data.role === 'string' ? parsed.data.role.trim().toLowerCase() : '';
    let namaOrmas = typeof parsed.data.namaOrmas === 'string' ? parsed.data.namaOrmas.trim() : '';

    if (!isAdmin) {
      role = 'ormas';
      const ownedOrmas = await prisma.ormas.findFirst({
        where: { OR: [{ userId: session.id }, { emailResmi: session.email }] },
        select: { namaOrmas: true },
      });
      namaOrmas = ownedOrmas?.namaOrmas || '';
    }

    if (action === 'read_all') {
      if (role && role !== 'admin' && role !== 'ormas' && role !== 'all') {
        return validationErrorResponse({ role: 'Peran target notifikasi tidak valid.' });
      }
      let query = `UPDATE notifikasi_sistem SET dibaca = TRUE`;
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (role === 'admin') {
        conditions.push(`(peran_target = 'admin' OR peran_target = 'all')`);
      } else if (role === 'ormas') {
        conditions.push(`(peran_target = 'ormas' OR peran_target = 'all')`);
        if (namaOrmas) {
          conditions.push(`(target_ormas IS NULL OR LOWER(target_ormas) = LOWER(?))`);
          params.push(namaOrmas);
        }
      }

      if (conditions.length > 0) {
        query += ` WHERE ` + conditions.join(' AND ');
      }

      await prisma.$executeRawUnsafe(query, ...params);

      return NextResponse.json({
        success: true,
        message: 'Seluruh notifikasi berhasil ditandai telah dibaca',
      });
    }

    if (id !== undefined && id !== null && String(id).trim() !== '') {
      const validId = validateSafeId(id, 'ID notifikasi');
      if (!validId.ok) return validationErrorResponse(validId.errors);

      await prisma.$executeRawUnsafe(
        `UPDATE notifikasi_sistem SET dibaca = TRUE WHERE id = ?`,
        validId.data
      );

      return NextResponse.json({
        success: true,
        message: 'Notifikasi berhasil ditandai telah dibaca',
      });
    }

    return NextResponse.json(
      { success: false, message: 'Parameter id atau action diperlukan' },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error updating notification status:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui notifikasi', error: message },
      { status: 500 }
    );
  }
}

// DELETE: Menghapus notifikasi
export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan.' },
        { status: 401 }
      );
    }

    await ensureNotificationTable();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const action = searchParams.get('action');
    const isAdmin = session.userType === 'admin';
    let role = searchParams.get('role');
    let namaOrmas = searchParams.get('namaOrmas');

    if (!isAdmin) {
      role = 'ormas';
      const ownedOrmas = await prisma.ormas.findFirst({
        where: { OR: [{ userId: session.id }, { emailResmi: session.email }] },
        select: { namaOrmas: true },
      });
      namaOrmas = ownedOrmas?.namaOrmas || null;
    }

    if (action === 'clear_all') {
      let query = `DELETE FROM notifikasi_sistem`;
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (role === 'admin') {
        conditions.push(`(peran_target = 'admin' OR peran_target = 'all')`);
      } else if (role === 'ormas') {
        conditions.push(`(peran_target = 'ormas' OR peran_target = 'all')`);
        if (namaOrmas) {
          conditions.push(`(target_ormas IS NULL OR LOWER(target_ormas) = LOWER(?))`);
          params.push(namaOrmas);
        }
      }

      if (conditions.length > 0) {
        query += ` WHERE ` + conditions.join(' AND ');
      }

      await prisma.$executeRawUnsafe(query, ...params);

      return NextResponse.json({
        success: true,
        message: 'Seluruh notifikasi berhasil dibersihkan',
      });
    }

    if (id) {
      const validId = validateSafeId(id, 'ID notifikasi');
      if (!validId.ok) return validationErrorResponse(validId.errors);

      await prisma.$executeRawUnsafe(
        `DELETE FROM notifikasi_sistem WHERE id = ?`,
        validId.data
      );

      return NextResponse.json({
        success: true,
        message: 'Notifikasi berhasil dihapus',
      });
    }

    return NextResponse.json(
      { success: false, message: 'Parameter id atau action=clear_all diperlukan' },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error deleting notification:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus notifikasi', error: message },
      { status: 500 }
    );
  }
}
