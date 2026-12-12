import crypto from 'crypto';
import type { ServerSessionUser } from '@/lib/session';

export interface LocalDemoUserPayload {
  id: string;
  nama: string;
  email: string;
  role: string;
  nip: string | null;
  instansi: string | null;
  telepon: string | null;
  ormasId: string | null;
  ormasNama: string | null;
  singkatan: string | null;
  jenisOrmas: string | null;
  alamat: string | null;
  nomorTiket: string | null;
  statusSkt: string | null;
}

export interface LocalDemoMatch {
  sessionUser: ServerSessionUser;
  user: LocalDemoUserPayload;
}

interface DemoAccountConfig {
  id: string;
  userType: 'admin' | 'ormas';
  email?: string;
  username?: string;
  password?: string;
  nama: string;
  role: string;
  instansi: string | null;
  ormasId: string | null;
  ormasNama: string | null;
  singkatan: string | null;
  jenisOrmas: string | null;
  alamat: string | null;
  nomorTiket: string | null;
  statusSkt: string | null;
}

function matchesSecret(input: string, expected: string): boolean {
  const inputBuf = Buffer.from(input, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (inputBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(inputBuf, expectedBuf);
}

function getConfiguredDemoAccounts(): DemoAccountConfig[] {
  return [
    {
      id: 'demo-local-admin',
      userType: 'admin',
      email: process.env.LOCAL_DEMO_ADMIN_EMAIL,
      username: process.env.LOCAL_DEMO_ADMIN_USERNAME,
      password: process.env.LOCAL_DEMO_ADMIN_PASSWORD,
      nama: process.env.LOCAL_DEMO_ADMIN_NAME?.trim() || 'Admin Demo Kesbangpol',
      role: process.env.LOCAL_DEMO_ADMIN_ROLE?.trim() || 'superadmin',
      instansi: 'Badan Kesbangpol Kabupaten Mimika',
      ormasId: null,
      ormasNama: null,
      singkatan: null,
      jenisOrmas: null,
      alamat: null,
      nomorTiket: null,
      statusSkt: null,
    },
    {
      id: 'demo-local-ormas',
      userType: 'ormas',
      email: process.env.LOCAL_DEMO_ORMAS_EMAIL,
      username: process.env.LOCAL_DEMO_ORMAS_USERNAME,
      password: process.env.LOCAL_DEMO_ORMAS_PASSWORD,
      nama: process.env.LOCAL_DEMO_ORMAS_NAME?.trim() || 'Pengurus Ormas Demo',
      role: process.env.LOCAL_DEMO_ORMAS_ROLE?.trim() || 'admin_ormas',
      instansi: 'Organisasi Kemasyarakatan Demo',
      ormasId: 'demo-ormas-local',
      ormasNama: 'Ormas Demo Lokal Mimika',
      singkatan: 'ODLM',
      jenisOrmas: 'Sosial & Kemasyarakatan',
      alamat: 'Kabupaten Mimika (Mode Demo Lokal)',
      nomorTiket: 'SKT-DEMO-LOCAL',
      statusSkt: 'Proses',
    },
  ];
}

/**
 * Mencocokkan kredensial terhadap akun demo lokal yang didefinisikan di .env.local.
 * Mengembalikan null secara otomatis jika mode demo lokal tidak diaktifkan.
 */
export function matchLocalDemoAccount(
  cleanIdentifier: string,
  password: string
): LocalDemoMatch | null {
  if (process.env.LOCAL_DEMO_ENABLED?.trim().toLowerCase() !== 'true') {
    return null;
  }

  for (const account of getConfiguredDemoAccounts()) {
    const cleanEmail = account.email?.trim().toLowerCase() || '';
    const cleanUsername = account.username?.trim().toLowerCase() || '';
    const expectedPassword = account.password || '';

    if ((!cleanEmail && !cleanUsername) || !expectedPassword) {
      continue;
    }

    const identifierMatched =
      (Boolean(cleanEmail) && cleanIdentifier === cleanEmail) ||
      (Boolean(cleanUsername) && cleanIdentifier === cleanUsername);

    if (!identifierMatched || !matchesSecret(password, expectedPassword)) {
      continue;
    }

    const resolvedEmail = cleanEmail || `${cleanUsername}@demo.local`;

    return {
      sessionUser: {
        id: account.id,
        email: resolvedEmail,
        nama: account.nama,
        role: account.role,
        userType: account.userType,
      },
      user: {
        id: account.id,
        nama: account.nama,
        email: resolvedEmail,
        role: account.role,
        nip: null,
        instansi: account.instansi,
        telepon: null,
        ormasId: account.ormasId,
        ormasNama: account.ormasNama,
        singkatan: account.singkatan,
        jenisOrmas: account.jenisOrmas,
        alamat: account.alamat,
        nomorTiket: account.nomorTiket,
        statusSkt: account.statusSkt,
      },
    };
  }

  return null;
}
