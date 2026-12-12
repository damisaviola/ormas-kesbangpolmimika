'use server';

import { prisma } from '@/lib/prisma';
import { clearServerSession, setServerSession } from '@/lib/session';
import { matchLocalDemoAccount } from '@/lib/localDemoAuth';
import { validateLoginInput, validateRegisterInput } from '@/lib/validation';

export interface RegisterResult {
  success: boolean;
  message?: string;
  error?: string;
  errors?: Record<string, string>;
  userId?: string;
  ormasId?: string | null;
}

export async function registerUserAction(payload: {
  fullName: string;
  username: string;
  email: string;
  telepon?: string;
  password: string;
}): Promise<RegisterResult> {
  try {
    const validated = validateRegisterInput(payload);
    if (!validated.ok) {
      return {
        success: false,
        error: validated.message,
        errors: validated.errors,
      };
    }

    const { fullName, username: cleanUsername, email: cleanEmail, telepon, password } = validated.data;

    // 1. Cek apakah surel sudah terdaftar di kedua tabel
    const existingAdmin = await prisma.adminKesbangpol.findUnique({
      where: { email: cleanEmail },
    });
    const existingPengajuan = await prisma.userPengajuan.findUnique({
      where: { email: cleanEmail },
    });

    if (existingAdmin || existingPengajuan) {
      return {
        success: false,
        error: 'Surel ini sudah terdaftar di sistem. Silakan gunakan surel lain atau masuk.',
      };
    }

    // 2. Cek apakah nama pengguna sudah digunakan
    const existingUsername = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM user_pengajuan WHERE LOWER(username) = LOWER(${cleanUsername}) LIMIT 1
    `;
    if (existingUsername.length > 0) {
      return {
        success: false,
        error: 'Nama pengguna sudah digunakan. Silakan pilih nama pengguna lain.',
      };
    }

    // 3. Buat akun pengguna saja (aktif agar bisa langsung masuk ke dashboard untuk mendaftarkan Ormas)
    const newUser = await prisma.userPengajuan.create({
      data: {
        nama: fullName,
        email: cleanEmail,
        password: password,
        role: 'admin_ormas',
        status: 'aktif',
        telepon: telepon,
        namaOrmas: null,
      },
    });

    // Simpan username lewat prepared statement agar tetap sinkron baik sebelum/sesudah prisma generate
    await prisma.$executeRaw`
      UPDATE user_pengajuan
      SET username = ${cleanUsername},
          ormas_id = NULL,
          jabatan = NULL,
          keterangan = NULL
      WHERE id = ${newUser.id}
    `;

    // Catat log aktivitas pendaftaran akun baru
    try {
      await prisma.logAktivitas.create({
        data: {
          namaOrmas: null,
          ormasId: null,
          userEmail: cleanEmail,
          aktivitas: 'Pendaftaran Akun Baru',
          pesan: `Akun pengguna baru (@${cleanUsername}) berhasil dibuat. Pendaftaran Ormas dilakukan melalui dashboard.`,
          oleh: fullName,
        },
      });
    } catch (logErr) {
      console.warn('Gagal mencatat log pendaftaran akun:', logErr);
    }

    return {
      success: true,
      message:
        'Akun berhasil dibuat. Silakan masuk untuk mendaftarkan Ormas Anda di dashboard.',
      userId: newUser.id,
      ormasId: null,
    };
  } catch (error) {
    console.error('Kesalahan saat registrasi user di database:', error);
    return {
      success: false,
      error: 'Gagal menghubungkan ke database MySQL. Pastikan service MySQL tetap aktif.',
    };
  }
}

export async function loginUserAction(payload: {
  username: string;
  password: string;
}) {
  try {
    const validated = validateLoginInput(payload);
    if (!validated.ok) {
      return {
        success: false,
        error: validated.message,
        errors: validated.errors,
      };
    }

    const { identifier: cleanIdentifier, password } = validated.data;

    // 0. Akun demo lokal dari .env.local (aktif hanya bila LOCAL_DEMO_ENABLED=true)
    const localDemoMatch = matchLocalDemoAccount(cleanIdentifier, password);
    if (localDemoMatch) {
      await setServerSession(localDemoMatch.sessionUser);
      return {
        success: true,
        user: localDemoMatch.user,
      };
    }

    // 1. Cek di tabel `admin_kesbangpol` (Aparatur / Tim Verifikator)
    const adminUser = await prisma.adminKesbangpol.findUnique({
      where: { email: cleanIdentifier },
    });

    if (adminUser) {
      if (adminUser.status !== 'aktif') {
        return {
          success: false,
          error: 'Akun Administrator Anda sedang dinonaktifkan.',
        };
      }

      if (adminUser.password !== password) {
        return {
          success: false,
          error: 'Kata sandi yang Anda masukkan salah. Silakan coba lagi.',
        };
      }

      // Update waktu login terakhir
      await prisma.adminKesbangpol.update({
        where: { id: adminUser.id },
        data: { terakhirLogin: new Date() },
      });

      await setServerSession({
        id: adminUser.id,
        email: adminUser.email,
        nama: adminUser.nama,
        role: adminUser.role,
        userType: 'admin',
      });

      return {
        success: true,
        user: {
          id: adminUser.id,
          nama: adminUser.nama,
          email: adminUser.email,
          role: adminUser.role, // 'superadmin' | 'verifikator'
          nip: adminUser.nip,
          instansi: adminUser.instansi || 'Badan Kesbangpol Kabupaten Mimika',
          telepon: adminUser.telepon,
          ormasId: null,
          ormasNama: null,
          singkatan: null,
          jenisOrmas: null,
          alamat: null,
          nomorTiket: null,
          statusSkt: null,
        },
      };
    }

    // 2. Jika bukan admin, cari di tabel `user_pengajuan` lewat surel atau nama pengguna
    let ormasUser = await prisma.userPengajuan.findUnique({
      where: { email: cleanIdentifier },
      include: {
        ormas: {
          include: {
            pengajuan: {
              orderBy: { createdAt: 'desc' },
            },
          },
        },
      },
    });

    if (!ormasUser) {
      const matchedByUsername = await prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_pengajuan WHERE LOWER(username) = LOWER(${cleanIdentifier}) LIMIT 1
      `;
      if (matchedByUsername[0]?.id) {
        ormasUser = await prisma.userPengajuan.findUnique({
          where: { id: matchedByUsername[0].id },
          include: {
            ormas: {
              include: {
                pengajuan: {
                  orderBy: { createdAt: 'desc' },
                },
              },
            },
          },
        });
      }
    }

    if (ormasUser) {
      if (ormasUser.status === 'menunggu') {
        return {
          success: false,
          error: 'Akun Anda belum aktif dan menunggu persetujuan petugas Bakesbangpol.',
        };
      }

      if (ormasUser.status !== 'aktif') {
        return {
          success: false,
          error: 'Akun Anda sedang dinonaktifkan oleh administrator Kesbangpol.',
        };
      }

      if (ormasUser.password !== password) {
        return {
          success: false,
          error: 'Kata sandi yang Anda masukkan salah. Silakan coba lagi.',
        };
      }

      // Update waktu login terakhir
      await prisma.userPengajuan.update({
        where: { id: ormasUser.id },
        data: { terakhirLogin: new Date() },
      });

      // Resolve Ormas terkait (baik lewat relasi user_id atau ormas_id yang dipilih saat daftar)
      let userOrmas: (typeof ormasUser.ormas)[number] | null = ormasUser.ormas?.[0] ?? null;
      if (!userOrmas) {
        const linkedRows = await prisma.$queryRaw<Array<{ ormas_id: string | null }>>`
          SELECT ormas_id FROM user_pengajuan WHERE id = ${ormasUser.id} LIMIT 1
        `;
        const linkedOrmasId = linkedRows[0]?.ormas_id;
        if (linkedOrmasId) {
          userOrmas = await prisma.ormas.findUnique({
            where: { id: linkedOrmasId },
            include: {
              pengajuan: {
                orderBy: { createdAt: 'desc' },
              },
            },
          });
        }
      }

      const latestPengajuan = userOrmas?.pengajuan?.[0];

      await setServerSession({
        id: ormasUser.id,
        email: ormasUser.email,
        nama: ormasUser.nama,
        role: ormasUser.role,
        userType: 'ormas',
      });

      return {
        success: true,
        user: {
          id: ormasUser.id,
          nama: ormasUser.nama,
          email: ormasUser.email,
          role: ormasUser.role, // 'admin_ormas'
          instansi: ormasUser.namaOrmas || userOrmas?.namaOrmas || null,
          telepon: ormasUser.telepon,
          ormasId: userOrmas?.id || null,
          ormasNama: userOrmas?.namaOrmas || ormasUser.namaOrmas || '',
          singkatan: userOrmas?.singkatan || '',
          jenisOrmas: userOrmas?.jenisOrmas || '',
          alamat: userOrmas?.alamatSekretariat || '',
          nomorTiket: latestPengajuan?.nomorTiket || null,
          statusSkt: latestPengajuan?.status || userOrmas?.statusSkt || null,
        },
      };
    }

    return {
      success: false,
      error: 'Akun dengan surel atau nama pengguna tersebut tidak ditemukan.',
    };
  } catch (error) {
    console.error('Kesalahan saat login ke database:', error);
    return {
      success: false,
      error: 'Terjadi kegagalan koneksi database saat memproses login.',
    };
  }
}

export async function logoutUserAction() {
  await clearServerSession();
  return { success: true };
}
