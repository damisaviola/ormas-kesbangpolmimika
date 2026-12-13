import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { canManageUsersAndSettings } from '@/lib/menosidak';
import { getServerSession } from '@/lib/session';
import { hashPassword } from '@/lib/password';
import {
  readJsonBody,
  STAFF_ROLES,
  validateCreateUserInput,
  validateSafeId,
  validateUpdateUserInput,
  validationErrorResponse,
} from '@/lib/validation';

async function requireSuperadmin() {
  const session = await getServerSession();
  if (!session || session.userType !== 'admin' || !canManageUsersAndSettings(session.role)) {
    return NextResponse.json(
      { success: false, message: 'Akses ditolak: hanya Superadmin yang berwenang mengelola pengguna.' },
      { status: 403 }
    );
  }
  return null;
}

// GET: Mengambil daftar pengguna dari tabel terpisah: `admin_kesbangpol` & `user_pengajuan`
export async function GET(req: NextRequest) {
  try {
    const forbidden = await requireSuperadmin();
    if (forbidden) return forbidden;
    const { searchParams } = new URL(req.url);
    const roleParam = searchParams.get('role');
    const typeParam = searchParams.get('type');
    const searchParam = searchParams.get('search');

    const shouldFetchAdmin =
      typeParam === 'admin' ||
      roleParam === 'admin' ||
      (!typeParam && !roleParam) ||
      typeParam === 'semua';

    const shouldFetchOrmas =
      typeParam === 'pengajuan' ||
      typeParam === 'ormas' ||
      roleParam === 'pengguna' ||
      (!typeParam && !roleParam) ||
      typeParam === 'semua';

    let formattedAdmins: Record<string, unknown>[] = [];
    let formattedOrmas: Record<string, unknown>[] = [];

    // 1. Ambil data dari tabel `admin_kesbangpol`
    if (shouldFetchAdmin) {
      const adminWhere: Prisma.AdminKesbangpolWhereInput = {};
      if (searchParam && searchParam.trim()) {
        const q = searchParam.trim();
        adminWhere.OR = [
          { nama: { contains: q } },
          { email: { contains: q } },
          { nip: { contains: q } },
          { instansi: { contains: q } },
        ];
      }

      const adminUsers = await prisma.adminKesbangpol.findMany({
        where: adminWhere,
        orderBy: { createdAt: 'desc' },
      });

      formattedAdmins = adminUsers.map((u) => ({
        id: u.id,
        nama: u.nama,
        email: u.email,
        nip: u.nip || '-',
        nik: '-',
        role: 'admin',
        rawRole: u.role,
        userType: 'admin',
        status: u.status || 'aktif',
        instansi: u.instansi || 'Badan Kesbangpol Kabupaten Mimika',
        terakhirLogin: u.terakhirLogin
          ? new Date(u.terakhirLogin).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }) + ' WIT'
          : 'Belum pernah login',
        tanggalDaftar: new Date(u.createdAt).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        telepon: u.telepon || '-',
        ormasId: null,
        ormasNama: null,
        singkatan: null,
        statusSkt: null,
        nomorTiket: null,
        jumlahPengajuan: 0,
      }));
    }

    // 2. Ambil data dari tabel `user_pengajuan`
    if (shouldFetchOrmas) {
      const ormasWhere: Prisma.UserPengajuanWhereInput = {};
      if (searchParam && searchParam.trim()) {
        const q = searchParam.trim();
        ormasWhere.OR = [
          { nama: { contains: q } },
          { email: { contains: q } },
          { namaOrmas: { contains: q } },
          { telepon: { contains: q } },
        ];
      }

      const ormasUsers = await prisma.userPengajuan.findMany({
        where: ormasWhere,
        include: {
          ormas: {
            select: {
              id: true,
              namaOrmas: true,
              singkatan: true,
              jenisOrmas: true,
              statusSkt: true,
              teleponKantor: true,
              distrik: true,
              pengajuan: {
                select: {
                  id: true,
                  nomorTiket: true,
                  status: true,
                  tanggalPengajuan: true,
                },
                orderBy: { createdAt: 'desc' },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const extraFields = await prisma.$queryRaw<
        Array<{
          id: string;
          username: string | null;
          ormas_id: string | null;
          jabatan: string | null;
          keterangan: string | null;
        }>
      >`SELECT id, username, ormas_id, jabatan, keterangan FROM user_pengajuan`;
      const extraMap = new Map(extraFields.map((row) => [row.id, row]));

      const linkedOrmasIds = Array.from(
        new Set(extraFields.map((r) => r.ormas_id).filter((v): v is string => Boolean(v)))
      );
      const linkedOrmasList =
        linkedOrmasIds.length > 0
          ? await prisma.ormas.findMany({
              where: { id: { in: linkedOrmasIds } },
              select: {
                id: true,
                namaOrmas: true,
                singkatan: true,
                statusSkt: true,
                teleponKantor: true,
                pengajuan: {
                  select: { id: true, nomorTiket: true, status: true, tanggalPengajuan: true },
                  orderBy: { createdAt: 'desc' },
                },
              },
            })
          : [];
      const linkedOrmasMap = new Map(linkedOrmasList.map((o) => [o.id, o]));

      formattedOrmas = ormasUsers.map((u) => {
        const extra = extraMap.get(u.id);
        const userOrmas =
          u.ormas?.[0] || (extra?.ormas_id ? linkedOrmasMap.get(extra.ormas_id) : undefined);
        const latestPengajuan = userOrmas?.pengajuan?.[0];
        const instansiNama =
          userOrmas?.namaOrmas || u.namaOrmas || 'Belum Mengajukan';

        return {
          id: u.id,
          nama: u.nama,
          username: extra?.username || null,
          jabatan: extra?.jabatan || null,
          keterangan: extra?.keterangan || null,
          email: u.email,
          nip: '-',
          nik: u.nik || '-',
          role: 'pengguna',
          rawRole: u.role,
          userType: 'pengajuan',
          status: u.status || 'aktif',
          instansi: instansiNama,
          terakhirLogin: u.terakhirLogin
            ? new Date(u.terakhirLogin).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              }) + ' WIT'
            : 'Belum pernah login',
          tanggalDaftar: new Date(u.createdAt).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
          telepon: u.telepon || userOrmas?.teleponKantor || '-',
          ormasId: userOrmas?.id || extra?.ormas_id || null,
          ormasNama: instansiNama,
          singkatan: userOrmas?.singkatan || null,
          statusSkt:
            latestPengajuan?.status ||
            userOrmas?.statusSkt ||
            (userOrmas ? 'Menunggu Verifikasi' : 'Belum Ada Pengajuan'),
          nomorTiket: latestPengajuan?.nomorTiket || null,
          jumlahPengajuan: userOrmas?.pengajuan ? userOrmas.pengajuan.length : 0,
        };
      });
    }

    const combined = [...formattedAdmins, ...formattedOrmas];
    return NextResponse.json({ success: true, data: combined });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error fetching users from DB:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data pengguna dari database', error: message },
      { status: 500 }
    );
  }
}

// POST: Membuat pengguna baru langsung di tabel yang sesuai (`admin_kesbangpol` atau `user_pengajuan`)
export async function POST(req: NextRequest) {
  try {
    const forbidden = await requireSuperadmin();
    if (forbidden) return forbidden;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreateUserInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const { nama, email: cleanEmail, password, role, instansi, telepon, nip, namaOrmas } = validated.data;

    // Periksa apakah email sudah terdaftar di admin_kesbangpol atau user_pengajuan
    const existingAdmin = await prisma.adminKesbangpol.findUnique({
      where: { email: cleanEmail },
    });
    const existingPengajuan = await prisma.userPengajuan.findUnique({
      where: { email: cleanEmail },
    });

    if (existingAdmin || existingPengajuan) {
      return validationErrorResponse(
        { email: 'Alamat email ini sudah terdaftar di database sistem.' },
        409
      );
    }

    const isTargetAdmin = (STAFF_ROLES as readonly string[]).includes(role.toLowerCase());

    if (isTargetAdmin) {
      // Simpan ke tabel `admin_kesbangpol` dengan role tunggal superadmin (akses penuh)
      const newAdmin = await prisma.adminKesbangpol.create({
        data: {
          nama,
          email: cleanEmail,
          password: hashPassword(password),
          role: 'superadmin',
          status: 'aktif',
          instansi: instansi || 'Badan Kesbangpol Kabupaten Mimika',
          telepon,
          nip,
        },
      });

      return NextResponse.json({
        success: true,
        message: `Akun Admin Kesbangpol "${nama}" berhasil disimpan ke tabel admin_kesbangpol!`,
        data: newAdmin,
      });
    } else {
      // Simpan ke tabel `user_pengajuan`
      const ormasName = namaOrmas || instansi || `Ormas ${nama}`;
      const newPengajuan = await prisma.userPengajuan.create({
        data: {
          nama,
          email: cleanEmail,
          password: hashPassword(password),
          role: 'admin_ormas',
          status: 'aktif',
          namaOrmas: ormasName,
          telepon,
        },
      });

      // Otomatis buat entitas Ormas di database
      await prisma.ormas.create({
        data: {
          userId: newPengajuan.id,
          namaOrmas: ormasName,
          jenisOrmas: 'Sosial Kemasyarakatan',
          alamatSekretariat: 'Alamat sekretariat belum dilengkapi',
          distrik: 'Mimika Baru',
          teleponKantor: telepon,
          emailResmi: cleanEmail,
          statusSkt: 'Menunggu Verifikasi',
        },
      });

      return NextResponse.json({
        success: true,
        message: `Akun User Pengajuan Ormas "${nama}" berhasil disimpan ke tabel user_pengajuan!`,
        data: newPengajuan,
      });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error creating user in DB:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan pengguna ke database', error: message },
      { status: 500 }
    );
  }
}

// PUT: Memperbarui data pengguna di tabel yang sesuai
export async function PUT(req: NextRequest) {
  try {
    const forbidden = await requireSuperadmin();
    if (forbidden) return forbidden;

    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateUpdateUserInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const { id, nama, email, role, status, instansi, telepon, nip, password } = validated.data;

    // 1. Cek di tabel `admin_kesbangpol`
    const admin = await prisma.adminKesbangpol.findUnique({ where: { id } });
    if (admin) {
      if (email && email !== admin.email) {
        const [dupAdmin, dupUser] = await Promise.all([
          prisma.adminKesbangpol.findUnique({ where: { email } }),
          prisma.userPengajuan.findUnique({ where: { email } }),
        ]);
        if (dupAdmin || dupUser) {
          return validationErrorResponse({ email: 'Alamat email ini sudah digunakan akun lain.' }, 409);
        }
      }

      const updateData: Prisma.AdminKesbangpolUpdateInput = {};
      if (nama) updateData.nama = nama;
      if (email) updateData.email = email;
      if (role) {
        updateData.role = 'superadmin';
      }
      if (status) updateData.status = status;
      if (instansi) updateData.instansi = instansi;
      if (telepon !== undefined) updateData.telepon = telepon;
      if (nip !== undefined) updateData.nip = nip;
      if (password) updateData.password = hashPassword(password);

      const updated = await prisma.adminKesbangpol.update({
        where: { id },
        data: updateData,
      });

      return NextResponse.json({
        success: true,
        message: 'Data admin berhasil diperbarui di tabel admin_kesbangpol!',
        data: updated,
      });
    }

    // 2. Cek di tabel `user_pengajuan`
    const ormasUser = await prisma.userPengajuan.findUnique({ where: { id } });
    if (ormasUser) {
      if (email && email !== ormasUser.email) {
        const [dupAdmin, dupUser] = await Promise.all([
          prisma.adminKesbangpol.findUnique({ where: { email } }),
          prisma.userPengajuan.findUnique({ where: { email } }),
        ]);
        if (dupAdmin || dupUser) {
          return validationErrorResponse({ email: 'Alamat email ini sudah digunakan akun lain.' }, 409);
        }
      }

      const updateData: Prisma.UserPengajuanUpdateInput = {};
      if (nama) updateData.nama = nama;
      if (email) updateData.email = email;
      if (status) updateData.status = status;
      if (instansi) updateData.namaOrmas = instansi;
      if (telepon !== undefined) updateData.telepon = telepon;
      if (password) updateData.password = hashPassword(password);

      const updated = await prisma.userPengajuan.update({
        where: { id },
        data: updateData,
      });

      // Jika diaktifkan/disetujui, tautkan ke Ormas terkait bila Ormas belum memiliki akun pemilik
      if (status === 'aktif') {
        const extraRows = await prisma.$queryRaw<Array<{ ormas_id: string | null }>>`
          SELECT ormas_id FROM user_pengajuan WHERE id = ${id} LIMIT 1
        `;
        const linkedOrmasId = extraRows[0]?.ormas_id;
        if (linkedOrmasId) {
          await prisma.ormas.updateMany({
            where: { id: linkedOrmasId, userId: null },
            data: { userId: id },
          });
        }
      }

      // Update nama ormas jika instansi diubah (kecuali label fallback placeholder)
      if (instansi && instansi !== 'Belum Mengajukan' && instansi !== 'Organisasi Kemasyarakatan') {
        await prisma.ormas.updateMany({
          where: { userId: id },
          data: { namaOrmas: instansi },
        });
      }

      return NextResponse.json({
        success: true,
        message: 'Data pemohon berhasil diperbarui di tabel user_pengajuan!',
        data: updated,
      });
    }

    return NextResponse.json(
      { success: false, message: 'Pengguna tidak ditemukan di database' },
      { status: 404 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error updating user in DB:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui pengguna di database', error: message },
      { status: 500 }
    );
  }
}

// DELETE: Menghapus pengguna langsung dari database MySQL
export async function DELETE(req: NextRequest) {
  try {
    const forbidden = await requireSuperadmin();
    if (forbidden) return forbidden;

    const { searchParams } = new URL(req.url);
    const validId = validateSafeId(searchParams.get('id'), 'ID pengguna');
    if (!validId.ok) {
      return validationErrorResponse(validId.errors);
    }
    const id = validId.data;

    // 1. Cek di tabel `admin_kesbangpol`
    const admin = await prisma.adminKesbangpol.findUnique({ where: { id } });
    if (admin) {
      if (admin.email === 'admin.kesbangpol@mimikakab.go.id') {
        return NextResponse.json(
          { success: false, message: 'Akun Administrator Utama tidak boleh dihapus!' },
          { status: 403 }
        );
      }

      await prisma.adminKesbangpol.delete({ where: { id } });
      return NextResponse.json({
        success: true,
        message: `Akun Admin "${admin.nama}" (${admin.email}) berhasil dihapus dari tabel admin_kesbangpol!`,
      });
    }

    // 2. Cek di tabel `user_pengajuan`
    const ormasUser = await prisma.userPengajuan.findUnique({ where: { id } });
    if (ormasUser) {
      await prisma.userPengajuan.delete({ where: { id } });
      return NextResponse.json({
        success: true,
        message: `Akun User Pengajuan "${ormasUser.nama}" (${ormasUser.email}) berhasil dihapus dari tabel user_pengajuan!`,
      });
    }

    return NextResponse.json(
      { success: false, message: 'Pengguna tidak ditemukan di database' },
      { status: 404 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error deleting user from DB:', message);
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus pengguna dari database', error: message },
      { status: 500 }
    );
  }
}
