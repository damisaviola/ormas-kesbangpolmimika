import crypto from 'crypto';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'kesbangpol_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export interface ServerSessionUser {
  id: string;
  email: string;
  nama: string;
  role: string;
  userType: 'admin' | 'ormas';
}

interface SignedSessionPayload extends ServerSessionUser {
  iat: number;
  exp: number;
}

function getSessionSecret(): string {
  const configured = process.env.AUTH_SECRET || process.env.SESSION_SECRET;
  if (configured && configured.trim().length >= 16) {
    return configured.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AUTH_SECRET atau SESSION_SECRET wajib dikonfigurasi (minimal 16 karakter) di environment produksi.'
    );
  }
  return 'kesbangpol-mimika-menosidak-kanda-dev-session-key';
}

export function signSessionToken(payload: ServerSessionUser): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: SignedSessionPayload = {
    id: payload.id,
    email: payload.email,
    nama: payload.nama,
    role: payload.role,
    userType: payload.userType,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): ServerSessionUser | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, providedSig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encodedPayload)
      .digest('base64url');

    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SignedSessionPayload>;

    if (!decoded || !decoded.id || !decoded.email || !decoded.nama || !decoded.role || !decoded.userType) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof decoded.exp !== 'number' || decoded.exp <= nowSec) {
      return null;
    }

    return {
      id: decoded.id,
      email: decoded.email,
      nama: decoded.nama,
      role: decoded.role,
      userType: decoded.userType,
    };
  } catch {
    return null;
  }
}

export async function setServerSession(user: ServerSessionUser): Promise<void> {
  const cookieStore = await cookies();
  const token = signSessionToken(user);
  const isSecureCookie =
    process.env.COOKIE_SECURE === 'false'
      ? false
      : process.env.NODE_ENV === 'production';
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isSecureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearServerSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getServerSession(): Promise<ServerSessionUser | null> {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawCookie) return null;
    return verifySessionToken(rawCookie);
  } catch {
    return null;
  }
}
