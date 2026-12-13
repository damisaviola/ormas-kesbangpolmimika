import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { canManageUsersAndSettings } from '@/lib/menosidak';
import {
  readJsonBody,
  validatePengaturanInput,
  validationErrorResponse,
} from '@/lib/validation';

interface RawSettingsRow {
  id: string;
  nama_instansi: string;
  alamat_kantor: string;
  telepon_kontak: string;
  email_layanan: string;
  jam_layanan: string;
  nama_kepala_badan: string;
  nip_kepala_badan: string;
  jabatan_penandatangan: string;
  batas_pengingat_hari: number;
  batas_pemutakhiran_hari: number;
}

async function ensureDefaultSettings() {
  await prisma.$executeRaw`
    INSERT IGNORE INTO pengaturan_aplikasi (
      id, nama_instansi, alamat_kantor, telepon_kontak, email_layanan, jam_layanan,
      nama_kepala_badan, nip_kepala_badan, jabatan_penandatangan,
      batas_pengingat_hari, batas_pemutakhiran_hari, updated_at
    ) VALUES (
      'default',
      'Badan Kesatuan Bangsa dan Politik Kabupaten Mimika',
      'Kantor Bakesbangpol Kabupaten Mimika, Papua Tengah',
      '',
      'kesbangpol@mimikakab.go.id',
      'Senin–Jumat, 08.00–16.00 WIT',
      'Kepala Badan Kesbangpol Kabupaten Mimika',
      '19850423 201001 1 002',
      'Kepala Badan Kesatuan Bangsa dan Politik',
      60,
      180,
      NOW()
    )
  `;
}

export async function GET() {
  try {
    await ensureDefaultSettings();
    const rows = await prisma.$queryRaw<RawSettingsRow[]>`
      SELECT id, nama_instansi, alamat_kantor, telepon_kontak, email_layanan, jam_layanan,
             nama_kepala_badan, nip_kepala_badan, jabatan_penandatangan,
             batas_pengingat_hari, batas_pemutakhiran_hari
      FROM pengaturan_aplikasi
      WHERE id = 'default'
      LIMIT 1
    `;
    const row = rows[0];
    return NextResponse.json({
      success: true,
      data: row
        ? {
            id: row.id,
            namaInstansi: row.nama_instansi,
            alamatKantor: row.alamat_kantor,
            teleponKontak: row.telepon_kontak || '',
            emailLayanan: row.email_layanan,
            jamLayanan: row.jam_layanan,
            namaKepalaBadan: row.nama_kepala_badan,
            nipKepalaBadan: row.nip_kepala_badan,
            jabatanPenandatangan: row.jabatan_penandatangan,
            batasPengingatHari: Number(row.batas_pengingat_hari || 60),
            batasPemutakhiranHari: Number(row.batas_pemutakhiran_hari || 180),
          }
        : null,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error GET pengaturan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat pengaturan aplikasi.', error: message },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengubah pengaturan aplikasi.' },
        { status: 401 }
      );
    }
    if (session.userType !== 'admin' || !canManageUsersAndSettings(session.role)) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak: hanya Superadmin yang dapat mengubah pengaturan.' },
        { status: 403 }
      );
    }

    await ensureDefaultSettings();
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validatePengaturanInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      namaInstansi,
      alamatKantor,
      teleponKontak,
      emailLayanan,
      jamLayanan,
      namaKepalaBadan,
      nipKepalaBadan,
      jabatanPenandatangan,
      batasPengingatHari,
      batasPemutakhiranHari,
      updatedBy,
    } = validated.data;

    await prisma.$executeRaw`
      UPDATE pengaturan_aplikasi
      SET nama_instansi = ${namaInstansi},
          alamat_kantor = ${alamatKantor},
          telepon_kontak = ${teleponKontak},
          email_layanan = ${emailLayanan},
          jam_layanan = ${jamLayanan},
          nama_kepala_badan = ${namaKepalaBadan},
          nip_kepala_badan = ${nipKepalaBadan},
          jabatan_penandatangan = ${jabatanPenandatangan},
          batas_pengingat_hari = ${batasPengingatHari},
          batas_pemutakhiran_hari = ${batasPemutakhiranHari},
          updated_at = NOW()
      WHERE id = 'default'
    `;

    await prisma.logAktivitas.create({
      data: {
        aktivitas: 'Pembaruan Pengaturan Aplikasi',
        pesan: 'Konfigurasi kontak resmi, penandatangan dokumen, dan ambang pengingat diperbarui.',
        oleh: session.nama || updatedBy,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Pengaturan aplikasi berhasil disimpan ke database.',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error PUT pengaturan:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan pengaturan aplikasi.', error: message },
      { status: 500 }
    );
  }
}
