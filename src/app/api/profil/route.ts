import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { hashPassword, verifyPassword } from '@/lib/password';
import {
  readJsonBody,
  validateChangePasswordInput,
  validateUpdateProfilInput,
  validationErrorResponse,
} from '@/lib/validation';

interface UserKeteranganExtra {
  alamatTinggal?: string;
  notifWa?: boolean;
  notifEmail?: boolean;
  notifAgenda?: boolean;
}

function parseKeteranganExtra(raw: string | null | undefined): UserKeteranganExtra {
  if (!raw) return {};
  try {
    if (raw.startsWith('{')) {
      return JSON.parse(raw) as UserKeteranganExtra;
    }
  } catch {
    // Plain text fallback
  }
  return {};
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk mengakses profil.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedId = searchParams.get('id');
    const requestedEmail = searchParams.get('email')?.toLowerCase().trim();
    const isAdmin = session.userType === 'admin';
    const id = isAdmin ? requestedId || session.id : session.id;
    const email = isAdmin ? requestedEmail || session.email.toLowerCase().trim() : session.email.toLowerCase().trim();
    const userType = isAdmin ? searchParams.get('type') || 'admin' : 'ormas';

    if (userType !== 'ormas') {
      const admin = id
        ? await prisma.adminKesbangpol.findUnique({ where: { id } })
        : email
        ? await prisma.adminKesbangpol.findUnique({ where: { email } })
        : null;

      if (admin) {
        return NextResponse.json({
          success: true,
          type: 'admin',
          data: {
            id: admin.id,
            nama: admin.nama,
            email: admin.email,
            nip: admin.nip || '',
            jabatan: admin.jabatan || '',
            instansi: admin.instansi || 'Badan Kesbangpol Kabupaten Mimika',
            telepon: admin.telepon || '',
            role: admin.role,
          },
        });
      }
    }

    if (userType !== 'admin') {
      const ormasUser = id
        ? await prisma.userPengajuan.findUnique({
            where: { id },
            include: { ormas: { take: 1 } },
          })
        : email
        ? await prisma.userPengajuan.findUnique({
            where: { email },
            include: { ormas: { take: 1 } },
          })
        : null;

      if (ormasUser) {
        const extraRows = await prisma.$queryRaw<
          Array<{
            username: string | null;
            jabatan: string | null;
            keterangan: string | null;
            ormas_id: string | null;
          }>
        >`SELECT username, jabatan, keterangan, ormas_id FROM user_pengajuan WHERE id = ${ormasUser.id} LIMIT 1`;
        const extraCol = extraRows[0];
        const parsedExtra = parseKeteranganExtra(extraCol?.keterangan);

        return NextResponse.json({
          success: true,
          type: 'ormas',
          data: {
            id: ormasUser.id,
            nama: ormasUser.nama,
            username: extraCol?.username || '',
            email: ormasUser.email,
            nik: ormasUser.nik || '',
            telepon: ormasUser.telepon || '',
            jabatan: extraCol?.jabatan || '',
            namaOrmas: ormasUser.namaOrmas || ormasUser.ormas?.[0]?.namaOrmas || '',
            alamatTinggal: parsedExtra.alamatTinggal || '',
            notifWa: parsedExtra.notifWa ?? true,
            notifEmail: parsedExtra.notifEmail ?? true,
            notifAgenda: parsedExtra.notifAgenda ?? false,
            role: ormasUser.role,
          },
        });
      }
    }

    return NextResponse.json(
      { success: false, message: 'Profil pengguna tidak ditemukan.' },
      { status: 404 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching profile:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil profil dari database', error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, message: 'Sesi login diperlukan untuk memperbarui profil.' },
        { status: 401 }
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    const id = session.id;
    const cleanCurrentEmail = session.email.toLowerCase().trim();
    const action = typeof body.action === 'string' ? body.action.trim() : 'update_profile';

    if (action !== 'update_profile' && action !== 'change_password') {
      return validationErrorResponse({ action: 'Jenis aksi profil tidak valid.' });
    }

    if (!id && !cleanCurrentEmail) {
      return validationErrorResponse('Identitas akun pengguna wajib disertakan.');
    }

    // 1. Cari di admin_kesbangpol terlebih dahulu
    const admin = id
      ? await prisma.adminKesbangpol.findUnique({ where: { id } })
      : cleanCurrentEmail
      ? await prisma.adminKesbangpol.findUnique({ where: { email: cleanCurrentEmail } })
      : null;

    if (admin) {
      if (action === 'change_password') {
        const pwVal = validateChangePasswordInput(body);
        if (!pwVal.ok) return validationErrorResponse(pwVal.errors);

        if (!verifyPassword(pwVal.data.currentPassword, admin.password).valid) {
          return validationErrorResponse({ currentPassword: 'Kata sandi saat ini tidak sesuai.' });
        }

        await prisma.adminKesbangpol.update({
          where: { id: admin.id },
          data: { password: hashPassword(pwVal.data.newPassword) },
        });
        return NextResponse.json({
          success: true,
          message: 'Kata sandi administrator berhasil diperbarui di database.',
        });
      }

      const profVal = validateUpdateProfilInput(body);
      if (!profVal.ok) return validationErrorResponse(profVal.errors);

      const nextEmail = profVal.data.email || admin.email;
      if (nextEmail !== admin.email) {
        const [dupAdmin, dupUser] = await Promise.all([
          prisma.adminKesbangpol.findUnique({ where: { email: nextEmail } }),
          prisma.userPengajuan.findUnique({ where: { email: nextEmail } }),
        ]);
        if (dupAdmin || dupUser) {
          return validationErrorResponse({
            email: 'Alamat surel tersebut sudah digunakan oleh akun lain.',
          }, 409);
        }
      }

      const updated = await prisma.adminKesbangpol.update({
        where: { id: admin.id },
        data: {
          ...(profVal.data.nama !== undefined ? { nama: profVal.data.nama } : {}),
          email: nextEmail,
          ...(profVal.data.telepon !== undefined ? { telepon: profVal.data.telepon } : {}),
          ...(profVal.data.nip !== undefined ? { nip: profVal.data.nip } : {}),
          ...(profVal.data.jabatan !== undefined ? { jabatan: profVal.data.jabatan } : {}),
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Profil administrator berhasil disimpan ke database.',
        data: {
          id: updated.id,
          nama: updated.nama,
          email: updated.email,
          telepon: updated.telepon || '',
          nip: updated.nip || '',
          jabatan: updated.jabatan || '',
        },
      });
    }

    // 2. Cari di user_pengajuan
    const ormasUser = id
      ? await prisma.userPengajuan.findUnique({ where: { id } })
      : cleanCurrentEmail
      ? await prisma.userPengajuan.findUnique({ where: { email: cleanCurrentEmail } })
      : null;

    if (ormasUser) {
      if (action === 'change_password') {
        const pwVal = validateChangePasswordInput(body);
        if (!pwVal.ok) return validationErrorResponse(pwVal.errors);

        if (!verifyPassword(pwVal.data.currentPassword, ormasUser.password).valid) {
          return validationErrorResponse({ currentPassword: 'Kata sandi lama tidak sesuai.' });
        }

        await prisma.userPengajuan.update({
          where: { id: ormasUser.id },
          data: { password: hashPassword(pwVal.data.newPassword) },
        });
        return NextResponse.json({
          success: true,
          message: 'Kata sandi akun berhasil diperbarui di database.',
        });
      }

      const profVal = validateUpdateProfilInput(body);
      if (!profVal.ok) return validationErrorResponse(profVal.errors);

      const nextEmail = profVal.data.email || ormasUser.email;
      if (nextEmail !== ormasUser.email) {
        const [dupAdmin, dupUser] = await Promise.all([
          prisma.adminKesbangpol.findUnique({ where: { email: nextEmail } }),
          prisma.userPengajuan.findUnique({ where: { email: nextEmail } }),
        ]);
        if (dupAdmin || dupUser) {
          return validationErrorResponse({
            email: 'Alamat surel tersebut sudah digunakan oleh akun lain.',
          }, 409);
        }
      }

      const updated = await prisma.userPengajuan.update({
        where: { id: ormasUser.id },
        data: {
          ...(profVal.data.nama !== undefined ? { nama: profVal.data.nama } : {}),
          email: nextEmail,
          ...(profVal.data.telepon !== undefined ? { telepon: profVal.data.telepon } : {}),
          ...(profVal.data.nik !== undefined ? { nik: profVal.data.nik } : {}),
        },
      });

      const extraJson = JSON.stringify({
        alamatTinggal: profVal.data.alamatTinggal ?? '',
        notifWa: profVal.data.notifWa ?? true,
        notifEmail: profVal.data.notifEmail ?? true,
        notifAgenda: profVal.data.notifAgenda ?? false,
      });

      await prisma.$executeRaw`
        UPDATE user_pengajuan
        SET jabatan = ${profVal.data.jabatan ?? null},
            keterangan = ${extraJson}
        WHERE id = ${ormasUser.id}
      `;

      return NextResponse.json({
        success: true,
        message: 'Profil akun berhasil disimpan ke database.',
        data: {
          id: updated.id,
          nama: updated.nama,
          email: updated.email,
          telepon: updated.telepon || '',
          nik: updated.nik || '',
          jabatan: profVal.data.jabatan || '',
          alamatTinggal: profVal.data.alamatTinggal || '',
        },
      });
    }

    return NextResponse.json(
      { success: false, message: 'Akun pengguna tidak ditemukan di database.' },
      { status: 404 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating profile:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan pembaruan profil ke database', error: message },
      { status: 500 }
    );
  }
}
