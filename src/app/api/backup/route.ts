import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { canManageUsersAndSettings } from '@/lib/menosidak';
import { getServerSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getServerSession();
    if (!session || session.userType !== 'admin' || !canManageUsersAndSettings(session.role)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Akses ditolak: hanya Superadmin yang dapat mencadangkan database.',
        },
        { status: 403 }
      );
    }

    const [
      ormas,
      pengurus,
      dokumen,
      pengajuan,
      riwayatVerifikasi,
      jenisOrmas,
      jabatan,
      logAktivitas,
      admins,
      users,
    ] = await Promise.all([
      prisma.ormas.findMany(),
      prisma.pengurus.findMany(),
      prisma.dokumenPersyaratan.findMany(),
      prisma.pengajuan.findMany(),
      prisma.riwayatVerifikasi.findMany(),
      prisma.jenisOrmas.findMany(),
      prisma.jabatan.findMany(),
      prisma.logAktivitas.findMany({ orderBy: { createdAt: 'desc' }, take: 500 }),
      prisma.adminKesbangpol.findMany({
        select: { id: true, nama: true, email: true, role: true, nip: true, status: true, createdAt: true },
      }),
      prisma.userPengajuan.findMany({
        select: { id: true, nama: true, email: true, telepon: true, namaOrmas: true, role: true, status: true, createdAt: true },
      }),
    ]);

    const [monitoring, pembinaan, logCetak, pengaturan] = await Promise.all([
      prisma.$queryRaw`SELECT * FROM monitoring_ormas ORDER BY created_at DESC`,
      prisma.$queryRaw`SELECT * FROM pembinaan_ormas ORDER BY created_at DESC`,
      prisma.$queryRaw`SELECT * FROM log_cetak ORDER BY created_at DESC`,
      prisma.$queryRaw`SELECT * FROM pengaturan_aplikasi`,
    ]);

    const snapshot = {
      aplikasi: 'MENOSIDAK KANDA - Badan Kesbangpol Kabupaten Mimika',
      exportedAt: new Date().toISOString(),
      ringkasan: {
        ormas: ormas.length,
        pengurus: pengurus.length,
        dokumen: dokumen.length,
        pengajuan: pengajuan.length,
        monitoring: Array.isArray(monitoring) ? monitoring.length : 0,
        pembinaan: Array.isArray(pembinaan) ? pembinaan.length : 0,
        logCetak: Array.isArray(logCetak) ? logCetak.length : 0,
      },
      data: {
        ormas,
        pengurus,
        dokumen,
        pengajuan,
        riwayatVerifikasi,
        monitoring,
        pembinaan,
        logCetak,
        pengaturan,
        jenisOrmas,
        jabatan,
        logAktivitas,
        admins,
        users,
      },
    };

    const jsonString = JSON.stringify(
      snapshot,
      (_key, val) => (typeof val === 'bigint' ? Number(val) : val),
      2
    );

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(jsonString, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="Backup_MENOSIDAK_KANDA_${dateStamp}.json"`,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error backup database:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal membuat cadangan database.', error: message },
      { status: 500 }
    );
  }
}
