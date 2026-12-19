'use server';

import crypto from 'crypto';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPassword } from '@/lib/password';
import { clearServerSession, setServerSession } from '@/lib/session';
import { matchLocalDemoAccount } from '@/lib/localDemoAuth';
import {
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure,
} from '@/lib/rateLimit';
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
        password: hashPassword(password),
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

async function recordLoginNotification(params: {
  judul: string;
  pesan: string;
  tipe: 'success' | 'info';
  pengirim: string;
  peranTarget: 'admin' | 'ormas';
  targetOrmas?: string | null;
  targetEmail?: string | null;
  tautan: string;
}) {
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

    const id = `NOTIF-LOGIN-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    await prisma.$executeRawUnsafe(
      `INSERT INTO notifikasi_sistem (id, judul, pesan, tipe, kategori, pengirim, peran_target, target_ormas, target_email, tautan, dibaca, created_at)
       VALUES (?, ?, ?, ?, 'sistem', ?, ?, ?, ?, ?, FALSE, UTC_TIMESTAMP(3))`,
      id,
      params.judul,
      params.pesan,
      params.tipe,
      params.pengirim,
      params.peranTarget,
      params.targetOrmas || null,
      params.targetEmail || null,
      params.tautan
    );
  } catch (err) {
    console.error('Gagal mencatat notifikasi login:', err);
  }
}

function formatWaktuLoginWit(): string {
  return new Date().toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jayapura',
  });
}

const INVALID_CREDENTIALS_MESSAGE =
  'Surel/nama pengguna atau kata sandi yang Anda masukkan salah.';

export async function loginUserAction(payload: {
  username: string;
  password: string;
  expectedUserType?: 'admin' | 'ormas';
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
    const expectedType = payload.expectedUserType;

    // Rate limiting brute-force (per IP & per akun, jendela 15 menit)
    const reqHeaders = await headers();
    const forwardedFor = reqHeaders.get('x-forwarded-for') || '';
    const clientIp =
      forwardedFor.split(',')[0]?.trim() ||
      reqHeaders.get('x-real-ip')?.trim() ||
      'unknown';
    const ipKey = `ip:${clientIp}`;
    const acctKey = `acct:${cleanIdentifier.toLowerCase()}`;

    const ipLimit = checkLoginRateLimit(ipKey, 15);
    if (!ipLimit.allowed) {
      return {
        success: false,
        error: `Terlalu banyak percobaan masuk dari perangkat ini. Silakan coba lagi dalam ${ipLimit.retryAfterMinutes} menit.`,
      };
    }
    const acctLimit = checkLoginRateLimit(acctKey, 7);
    if (!acctLimit.allowed) {
      return {
        success: false,
        error: `Terlalu banyak percobaan kata sandi salah untuk akun ini. Silakan coba lagi dalam ${acctLimit.retryAfterMinutes} menit.`,
      };
    }

    // 0. Akun demo lokal dari .env.local (HANYA di luar produksi & bila LOCAL_DEMO_ENABLED=true)
    const localDemoMatch =
      process.env.NODE_ENV !== 'production'
        ? matchLocalDemoAccount(cleanIdentifier, password)
        : null;
    if (localDemoMatch) {
      if (expectedType && localDemoMatch.sessionUser.userType !== expectedType) {
        return {
          success: false,
          error:
            expectedType === 'admin'
              ? 'Akun ini adalah akun Pengurus Ormas dan tidak dapat login di Portal Admin. Silakan pilih tab Portal Ormas.'
              : 'Akun ini adalah akun Admin Kesbangpol dan tidak dapat login di Portal Ormas. Silakan pilih tab Admin Kesbangpol.',
        };
      }
      await setServerSession(localDemoMatch.sessionUser);
      return {
        success: true,
        user: localDemoMatch.user,
      };
    }

    // 1. Cek di tabel `admin_kesbangpol` (Superadmin)
    const adminUser = await prisma.adminKesbangpol.findUnique({
      where: { email: cleanIdentifier },
    });

    if (adminUser) {
      if (expectedType === 'ormas') {
        return {
          success: false,
          error:
            'Akun ini terdaftar sebagai Admin Kesbangpol dan tidak dapat login di Portal Ormas. Silakan pindah ke tab Admin Kesbangpol.',
        };
      }
      if (adminUser.status !== 'aktif') {
        return {
          success: false,
          error: 'Akun Administrator Anda sedang dinonaktifkan.',
        };
      }

      const pwCheck = verifyPassword(password, adminUser.password);
      if (!pwCheck.valid) {
        recordLoginFailure(ipKey);
        recordLoginFailure(acctKey);
        return {
          success: false,
          error: INVALID_CREDENTIALS_MESSAGE,
        };
      }

      clearLoginFailures(acctKey);

      // Update waktu login terakhir (+ auto-upgrade password legacy ke scrypt hash)
      await prisma.adminKesbangpol.update({
        where: { id: adminUser.id },
        data: {
          terakhirLogin: new Date(),
          ...(pwCheck.needsRehash ? { password: hashPassword(password) } : {}),
        },
      });

      await setServerSession({
        id: adminUser.id,
        email: adminUser.email,
        nama: adminUser.nama,
        role: 'superadmin',
        userType: 'admin',
      });

      const waktuWit = formatWaktuLoginWit();
      await recordLoginNotification({
        judul: 'Login Berhasil — Sesi Superadmin',
        pesan: `Selamat datang kembali, ${adminUser.nama}. Login ke Dashboard Admin tercatat pada ${waktuWit} WIT.`,
        tipe: 'success',
        pengirim: 'Sistem Keamanan',
        peranTarget: 'admin',
        targetEmail: adminUser.email,
        tautan: '/dashboard',
      });

      return {
        success: true,
        user: {
          id: adminUser.id,
          nama: adminUser.nama,
          email: adminUser.email,
          role: 'superadmin',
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
      if (expectedType === 'admin') {
        return {
          success: false,
          error:
            'Akun ini terdaftar sebagai Pengurus Ormas dan tidak dapat login di Portal Admin. Silakan pindah ke tab Portal Ormas.',
        };
      }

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

      const pwCheck = verifyPassword(password, ormasUser.password);
      if (!pwCheck.valid) {
        recordLoginFailure(ipKey);
        recordLoginFailure(acctKey);
        return {
          success: false,
          error: INVALID_CREDENTIALS_MESSAGE,
        };
      }

      clearLoginFailures(acctKey);

      // Update waktu login terakhir (+ auto-upgrade password legacy ke scrypt hash)
      await prisma.userPengajuan.update({
        where: { id: ormasUser.id },
        data: {
          terakhirLogin: new Date(),
          ...(pwCheck.needsRehash ? { password: hashPassword(password) } : {}),
        },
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

      const resolvedOrmasName = userOrmas?.namaOrmas || ormasUser.namaOrmas || null;
      const waktuWit = formatWaktuLoginWit();
      await Promise.all([
        recordLoginNotification({
          judul: 'Login Berhasil — Portal Ormas',
          pesan: `Selamat datang kembali, ${ormasUser.nama}${resolvedOrmasName ? ` (${resolvedOrmasName})` : ''}. Login tercatat pada ${waktuWit} WIT.`,
          tipe: 'success',
          pengirim: 'Sistem Keamanan',
          peranTarget: 'ormas',
          targetOrmas: resolvedOrmasName,
          targetEmail: ormasUser.email,
          tautan: '/dashboard-ormas',
        }),
        recordLoginNotification({
          judul: 'Aktivitas Login Pengguna Ormas',
          pesan: `${ormasUser.nama}${resolvedOrmasName ? ` (${resolvedOrmasName})` : ''} baru saja masuk ke Portal Ormas pada ${waktuWit} WIT.`,
          tipe: 'info',
          pengirim: ormasUser.nama,
          peranTarget: 'admin',
          targetOrmas: resolvedOrmasName,
          tautan: '/dashboard/database/pengguna',
        }),
      ]);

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

    recordLoginFailure(ipKey);
    recordLoginFailure(acctKey);
    return {
      success: false,
      error: INVALID_CREDENTIALS_MESSAGE,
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
