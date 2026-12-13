import { NextRequest, NextResponse } from 'next/server';
import { MIMIKA_DISTRICTS, parseFlexibleDate } from '@/lib/menosidak';
import {
  ALLOWED_UPLOAD_EXTENSIONS as UPLOAD_EXT_LIST,
  ALLOWED_UPLOAD_MIMES as UPLOAD_MIME_LIST,
  MAX_IMAGE_DATAURL_CHARS,
  MAX_IMAGE_INPUT_BYTES,
  MAX_IMAGE_SERVER_BYTES,
  MAX_PDF_DATAURL_CHARS,
  MAX_PDF_SERVER_BYTES,
  formatUploadBytes,
} from '@/lib/uploadLimits';

export type ValidationErrors = Record<string, string>;

export type ValidationOutcome<T> =
  | { ok: true; data: T }
  | { ok: false; errors: ValidationErrors; message: string };

const EMAIL_REGEX = /^[^\s@<>()[\]\\,;:"']+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/;
const USERNAME_REGEX = /^[a-z0-9._-]{3,40}$/;
const MASTER_CODE_REGEX = /^[A-Z0-9_-]{2,20}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;
const SAFE_SLUG_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const PHONE_CHARS_REGEX = /^[+0-9()\s.-]+$/;
const NIP_CHARS_REGEX = /^[0-9.\s-]+$/;
const KODE_POS_REGEX = /^\d{5}$/;
const NIK_REGEX = /^\d{16}$/;
const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

const CANONICAL_DISTRICTS = new Map(
  MIMIKA_DISTRICTS.map((d) => [d.name.toLowerCase(), d.name])
);

const ALLOWED_UPLOAD_EXTENSIONS = new Set<string>(UPLOAD_EXT_LIST);
const ALLOWED_UPLOAD_MIMES = new Set<string>(UPLOAD_MIME_LIST);

export const STAFF_ROLES = ['superadmin', 'admin'] as const;

export const USER_ACCOUNT_STATUSES = ['menunggu', 'aktif', 'nonaktif'] as const;

export const PENGAJUAN_STATUSES = [
  'disiapkan',
  'diajukan',
  'menunggu',
  'proses',
  'disetujui',
  'resmi',
  'aktif',
  'revisi',
  'ditangguhkan',
  'ditolak',
  'bubar',
] as const;

export const JENIS_PENGAJUAN_LIST = [
  'Pendaftaran Baru',
  'Perpanjangan Masa Berlaku',
  'Pendaftaran Baru SKT',
  'Perpanjangan SKT',
  'Perubahan Data',
  'Pelaporan Kegiatan',
] as const;

export const ORMAS_SKT_STATUSES = [
  'Aktif',
  'Proses Perpanjangan',
  'Menunggu Verifikasi',
  'Kadaluarsa',
  'Ditolak',
  'Perlu Perbaikan',
  'Resmi',
  'Bubar',
] as const;

export const MONITORING_STATUSES = [
  'dijadwalkan',
  'terlaksana',
  'perlu_tindak_lanjut',
] as const;

export const PEMBINAAN_TYPES = [
  'pembinaan',
  'konsultasi',
  'pengaduan',
  'mediasi',
] as const;

export const PEMBINAAN_STATUSES = ['diajukan', 'diproses', 'selesai'] as const;

export const KEGIATAN_CATEGORIES = [
  'Sosial & Kemanusiaan',
  'Rapat / Musyawarah',
  'Pelatihan & Edukasi',
  'Keagamaan',
  'Kebudayaan & Adat',
  'Lingkungan Hidup',
  'Kepemudaan & Olahraga',
  'Kesehatan & Bencana',
  'Lainnya',
] as const;

export const KEGIATAN_STATUSES = ['dilaporkan', 'diterima', 'perlu_perbaikan'] as const;

export const JABATAN_TINGKAT = [
  'Utama',
  'Pengurus Harian',
  'Pembina/Penasihat',
  'Divisi',
] as const;

export const MASTER_STATUSES = ['aktif', 'nonaktif'] as const;

export const CETAK_DOC_TYPES = [
  'profil',
  'rekap',
  'kartu',
  'verifikasi',
  'monitoring',
  'skt',
  'statistik',
  'pembinaan',
] as const;

export const CETAK_FORMATS = ['PDF', 'XLSX', 'PRINT'] as const;

export const NOTIF_TYPES = ['info', 'success', 'warning', 'danger'] as const;
export const NOTIF_CATEGORIES = [
  'sistem',
  'pengajuan',
  'dokumen',
  'anggota',
  'skt',
  'pembinaan',
  'monitoring',
] as const;
export const NOTIF_RECIPIENTS = ['all', 'admin', 'ormas'] as const;

export const DOKUMEN_VERIFY_STATUSES = [
  'sudah_unggah',
  'terverifikasi',
  'perlu_revisi',
] as const;

class ValidationCollector {
  readonly errors: ValidationErrors = {};

  addError(field: string, msg: string): void {
    if (!this.errors[field]) {
      this.errors[field] = msg;
    }
  }

  hasErrors(): boolean {
    return Object.keys(this.errors).length > 0;
  }

  firstMessage(): string {
    const firstKey = Object.keys(this.errors)[0];
    return firstKey ? this.errors[firstKey] : 'Input tidak valid.';
  }

  result<T>(data: T): ValidationOutcome<T> {
    if (this.hasErrors()) {
      return {
        ok: false,
        errors: this.errors,
        message: this.firstMessage(),
      };
    }
    return { ok: true, data };
  }
}

/**
 * Membangun respons HTTP JSON terstandar untuk kegagalan validasi server.
 */
export function validationErrorResponse(
  errors: ValidationErrors | string,
  status = 400
): NextResponse {
  if (typeof errors === 'string') {
    return NextResponse.json(
      { success: false, message: errors, error: errors },
      { status }
    );
  }
  const firstKey = Object.keys(errors)[0];
  const message = firstKey ? errors[firstKey] : 'Data input tidak valid.';
  return NextResponse.json(
    { success: false, message, error: message, errors },
    { status }
  );
}

/**
 * Mengurai body JSON secara aman tanpa melempar error 500 bila payload rusak atau bukan objek.
 */
export async function readJsonBody(
  req: NextRequest
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse }
> {
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: validationErrorResponse('Format body permintaan harus berupa objek JSON.'),
      };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return {
      ok: false,
      response: validationErrorResponse('Body permintaan JSON tidak valid atau tidak dapat dibaca.'),
    };
  }
}

function asTrimmedString(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  if (typeof val !== 'string') return null;
  return val.trim();
}

function checkString(
  v: ValidationCollector,
  field: string,
  val: unknown,
  label: string,
  opts: {
    required?: boolean;
    min?: number;
    max?: number;
    allowDash?: boolean;
  } = {}
): string | null {
  if (val === undefined || val === null) {
    if (opts.required) v.addError(field, `${label} wajib diisi.`);
    return null;
  }
  if (typeof val !== 'string') {
    v.addError(field, `${label} harus berupa teks.`);
    return null;
  }
  const trimmed = val.trim();
  if (!trimmed || (opts.allowDash && trimmed === '-')) {
    if (opts.required) v.addError(field, `${label} wajib diisi.`);
    return null;
  }
  if (opts.min !== undefined && trimmed.length < opts.min) {
    v.addError(field, `${label} minimal harus ${opts.min} karakter.`);
    return null;
  }
  if (opts.max !== undefined && trimmed.length > opts.max) {
    v.addError(field, `${label} maksimal ${opts.max} karakter.`);
    return null;
  }
  return trimmed;
}

function checkEmail(
  v: ValidationCollector,
  field: string,
  val: unknown,
  label = 'Surel',
  opts: { required?: boolean; allowDash?: boolean } = {}
): string | null {
  const str = checkString(v, field, val, label, {
    required: opts.required,
    max: 190,
    allowDash: opts.allowDash,
  });
  if (!str) return null;
  const lower = str.toLowerCase();
  if (!EMAIL_REGEX.test(lower)) {
    v.addError(field, `Format ${label.toLowerCase()} tidak valid.`);
    return null;
  }
  return lower;
}

function checkPhone(
  v: ValidationCollector,
  field: string,
  val: unknown,
  label = 'Nomor telepon',
  opts: { required?: boolean; allowDash?: boolean } = {}
): string | null {
  const str = checkString(v, field, val, label, {
    required: opts.required,
    max: 25,
    allowDash: opts.allowDash,
  });
  if (!str) return null;
  const digits = str.replace(/\D/g, '');
  if (!PHONE_CHARS_REGEX.test(str) || digits.length < 7 || digits.length > 16) {
    v.addError(field, `Format ${label.toLowerCase()} tidak valid (7–16 digit angka).`);
    return null;
  }
  return str;
}

function checkNik(
  v: ValidationCollector,
  field: string,
  val: unknown,
  opts: { required?: boolean } = {}
): string | null {
  const str = checkString(v, field, val, 'NIK', {
    required: opts.required,
    max: 20,
    allowDash: true,
  });
  if (!str) return null;
  const compact = str.replace(/\s+/g, '');
  if (!NIK_REGEX.test(compact)) {
    v.addError(field, 'NIK harus terdiri dari tepat 16 digit angka.');
    return null;
  }
  return compact;
}

function checkNip(
  v: ValidationCollector,
  field: string,
  val: unknown,
  label = 'NIP',
  opts: { required?: boolean; allowDash?: boolean } = {}
): string | null {
  const str = checkString(v, field, val, label, {
    required: opts.required,
    max: 30,
    allowDash: opts.allowDash,
  });
  if (!str) return null;
  const digits = str.replace(/\D/g, '');
  if (!NIP_CHARS_REGEX.test(str) || digits.length < 8) {
    v.addError(field, `${label} harus terdiri dari 8–30 karakter angka yang valid.`);
    return null;
  }
  return str;
}

function checkKodePos(
  v: ValidationCollector,
  field: string,
  val: unknown,
  defaultVal?: string
): string | undefined {
  if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) {
    return defaultVal;
  }
  if (typeof val !== 'string') {
    v.addError(field, 'Kode pos harus berupa teks 5 digit angka.');
    return defaultVal;
  }
  const trimmed = val.trim();
  if (!KODE_POS_REGEX.test(trimmed)) {
    v.addError(field, 'Kode pos harus terdiri dari 5 digit angka.');
    return defaultVal;
  }
  return trimmed;
}

function checkNpwp(
  v: ValidationCollector,
  field: string,
  val: unknown
): string | null {
  const str = checkString(v, field, val, 'NPWP Organisasi', {
    max: 35,
    allowDash: true,
  });
  if (!str) return null;
  const digits = str.replace(/[.\-\s]/g, '');
  if (!/^\d{15,16}$/.test(digits)) {
    v.addError(field, 'NPWP harus terdiri dari 15 atau 16 digit angka.');
    return null;
  }
  return str;
}

function checkDistrict(
  v: ValidationCollector,
  field: string,
  val: unknown,
  defaultDistrict = 'Mimika Baru'
): string {
  if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) {
    return defaultDistrict;
  }
  if (typeof val !== 'string') {
    v.addError(field, 'Distrik harus berupa teks.');
    return defaultDistrict;
  }
  const cleaned = val.replace(/^Distrik\s+/i, '').trim();
  const canonical = CANONICAL_DISTRICTS.get(cleaned.toLowerCase());
  if (!canonical) {
    v.addError(field, `Distrik "${cleaned}" tidak terdaftar di Kabupaten Mimika.`);
    return defaultDistrict;
  }
  return canonical;
}

function checkEnum<T extends string>(
  v: ValidationCollector,
  field: string,
  val: unknown,
  label: string,
  allowed: readonly T[],
  opts: { required?: boolean; defaultVal?: T; caseInsensitive?: boolean } = {}
): T | undefined {
  if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) {
    if (opts.required) v.addError(field, `${label} wajib dipilih.`);
    return opts.defaultVal;
  }
  if (typeof val !== 'string') {
    v.addError(field, `${label} tidak valid.`);
    return opts.defaultVal;
  }
  const trimmed = val.trim();
  const match = opts.caseInsensitive
    ? allowed.find((item) => item.toLowerCase() === trimmed.toLowerCase())
    : allowed.find((item) => item === trimmed);
  if (!match) {
    v.addError(field, `${label} "${trimmed}" tidak valid.`);
    return opts.defaultVal;
  }
  return match;
}

function checkCalendarDate(
  v: ValidationCollector,
  field: string,
  val: unknown,
  label: string,
  opts: { required?: boolean; allowDash?: boolean; allowFreeText?: boolean } = {}
): string | null {
  const str = checkString(v, field, val, label, {
    required: opts.required,
    max: 60,
    allowDash: opts.allowDash,
  });
  if (!str) return null;

  const isoMatch = ISO_DATE_REGEX.exec(str);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const utc = new Date(Date.UTC(year, month - 1, day));
    const isReal =
      utc.getUTCFullYear() === year &&
      utc.getUTCMonth() === month - 1 &&
      utc.getUTCDate() === day;
    if (!isReal || year < 1900 || year > 2100) {
      v.addError(field, `Tanggal pada kolom ${label.toLowerCase()} tidak valid.`);
      return null;
    }
    return str;
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(str);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const utc = new Date(Date.UTC(year, month - 1, day));
    const isReal =
      utc.getUTCFullYear() === year &&
      utc.getUTCMonth() === month - 1 &&
      utc.getUTCDate() === day;
    if (!isReal || year < 1900 || year > 2100) {
      v.addError(field, `Tanggal pada kolom ${label.toLowerCase()} tidak valid.`);
      return null;
    }
    return str;
  }

  if (!opts.allowFreeText && !parseFlexibleDate(str)) {
    v.addError(field, `Format tanggal pada kolom ${label.toLowerCase()} tidak valid.`);
    return null;
  }

  return str;
}

function checkIntRange(
  v: ValidationCollector,
  field: string,
  val: unknown,
  label: string,
  opts: { min: number; max: number; defaultVal: number }
): number {
  if (val === undefined || val === null || val === '') return opts.defaultVal;
  const parsed = typeof val === 'number' ? val : Number(String(val).trim());
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    v.addError(field, `${label} harus berupa bilangan bulat.`);
    return opts.defaultVal;
  }
  if (parsed < opts.min || parsed > opts.max) {
    v.addError(field, `${label} harus bernilai antara ${opts.min} hingga ${opts.max}.`);
    return opts.defaultVal;
  }
  return parsed;
}

/** Validasi ID parameter URL / body */
export function validateSafeId(val: unknown, label = 'ID'): ValidationOutcome<string> {
  const v = new ValidationCollector();
  const str = checkString(v, 'id', val, label, { required: true, max: 80 });
  if (str && !SAFE_ID_REGEX.test(str)) {
    v.addError('id', `Format ${label} tidak valid.`);
  }
  return v.result(str || '');
}

/** 1. Auth: Validasi pendaftaran akun */
export function validateRegisterInput(payload: {
  fullName?: unknown;
  username?: unknown;
  email?: unknown;
  telepon?: unknown;
  password?: unknown;
}): ValidationOutcome<{
  fullName: string;
  username: string;
  email: string;
  telepon: string | null;
  password: string;
}> {
  const v = new ValidationCollector();
  const fullName = checkString(v, 'fullName', payload.fullName, 'Nama lengkap', {
    required: true,
    min: 2,
    max: 120,
  });

  const rawUser = checkString(v, 'username', payload.username, 'Nama pengguna', {
    required: true,
    min: 3,
    max: 40,
  });
  const username = rawUser ? rawUser.toLowerCase() : '';
  if (username && !USERNAME_REGEX.test(username)) {
    v.addError(
      'username',
      'Nama pengguna wajib 3–40 karakter (huruf kecil, angka, titik, garis bawah, atau tanda hubung).'
    );
  }

  const email = checkEmail(v, 'email', payload.email, 'Surel', { required: true });
  const telepon = checkPhone(v, 'telepon', payload.telepon, 'Nomor telepon', {
    required: false,
    allowDash: true,
  });

  const password =
    typeof payload.password === 'string' ? payload.password : '';
  if (!password) {
    v.addError('password', 'Kata sandi wajib diisi.');
  } else if (password.length < 6 || password.length > 128) {
    v.addError('password', 'Kata sandi harus terdiri dari 6–128 karakter.');
  }

  return v.result({
    fullName: fullName || '',
    username,
    email: email || '',
    telepon,
    password,
  });
}

/** 2. Auth: Validasi login akun */
export function validateLoginInput(payload: {
  username?: unknown;
  password?: unknown;
}): ValidationOutcome<{ identifier: string; password: string }> {
  const v = new ValidationCollector();
  const rawIdentifier = checkString(
    v,
    'username',
    payload.username,
    'Surel atau nama pengguna',
    { required: true, min: 2, max: 190 }
  );
  if (rawIdentifier && /\s/.test(rawIdentifier)) {
    v.addError('username', 'Surel atau nama pengguna tidak boleh mengandung spasi.');
  }

  const password = typeof payload.password === 'string' ? payload.password : '';
  if (!password) {
    v.addError('password', 'Kata sandi wajib diisi.');
  } else if (password.length > 128) {
    v.addError('password', 'Kata sandi terlalu panjang (maksimal 128 karakter).');
  }

  return v.result({
    identifier: rawIdentifier ? rawIdentifier.toLowerCase() : '',
    password,
  });
}

/** 3. Pengguna: Validasi pembuatan akun dari dashboard admin */
export function validateCreateUserInput(body: Record<string, unknown>): ValidationOutcome<{
  nama: string;
  email: string;
  password: string;
  role: string;
  instansi: string | null;
  namaOrmas: string | null;
  telepon: string | null;
  nip: string | null;
}> {
  const v = new ValidationCollector();
  const nama = checkString(v, 'nama', body.nama, 'Nama lengkap', {
    required: true,
    min: 2,
    max: 120,
  });
  const email = checkEmail(v, 'email', body.email, 'Email', { required: true });

  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) {
    v.addError('password', 'Kata sandi wajib diisi.');
  } else if (password.length < 6 || password.length > 128) {
    v.addError('password', 'Kata sandi harus terdiri dari 6–128 karakter.');
  }

  const allowedRoles = [...STAFF_ROLES, 'pengguna', 'admin_ormas'] as const;
  const role =
    checkEnum(v, 'role', body.role, 'Peran akun', allowedRoles, {
      defaultVal: 'pengguna',
      caseInsensitive: true,
    }) || 'pengguna';

  const instansi = checkString(v, 'instansi', body.instansi, 'Nama instansi', { max: 180 });
  const namaOrmas = checkString(v, 'namaOrmas', body.namaOrmas, 'Nama organisasi', { max: 180 });
  const telepon = checkPhone(v, 'telepon', body.telepon, 'Nomor telepon', { allowDash: true });
  const nip = checkNip(v, 'nip', body.nip, 'NIP', { allowDash: true });

  return v.result({
    nama: nama || '',
    email: email || '',
    password,
    role,
    instansi,
    namaOrmas,
    telepon,
    nip,
  });
}

/** 4. Pengguna: Validasi pembaruan akun */
export function validateUpdateUserInput(body: Record<string, unknown>): ValidationOutcome<{
  id: string;
  nama?: string;
  email?: string;
  role?: string;
  status?: 'menunggu' | 'aktif' | 'nonaktif';
  instansi?: string;
  telepon?: string | null;
  nip?: string | null;
  password?: string;
}> {
  const v = new ValidationCollector();
  const id = checkString(v, 'id', body.id, 'ID pengguna', { required: true, max: 80 });
  if (id && !SAFE_ID_REGEX.test(id)) {
    v.addError('id', 'Format ID pengguna tidak valid.');
  }

  const nama =
    body.nama !== undefined
      ? checkString(v, 'nama', body.nama, 'Nama lengkap', {
          required: true,
          min: 2,
          max: 120,
        }) || undefined
      : undefined;

  const email =
    body.email !== undefined
      ? checkEmail(v, 'email', body.email, 'Email', { required: true }) || undefined
      : undefined;

  const allowedRoles = [...STAFF_ROLES, 'pengguna', 'admin_ormas'] as const;
  const role =
    body.role !== undefined && body.role !== null && String(body.role).trim() !== ''
      ? checkEnum(v, 'role', body.role, 'Peran akun', allowedRoles, { caseInsensitive: true })
      : undefined;

  const status =
    body.status !== undefined
      ? checkEnum(v, 'status', body.status, 'Status akun', USER_ACCOUNT_STATUSES, {
          required: true,
          caseInsensitive: true,
        })
      : undefined;

  const instansi =
    body.instansi !== undefined
      ? checkString(v, 'instansi', body.instansi, 'Instansi / Ormas', { max: 180 }) || undefined
      : undefined;

  const telepon =
    body.telepon !== undefined
      ? checkPhone(v, 'telepon', body.telepon, 'Nomor telepon', { allowDash: true })
      : undefined;

  const nip =
    body.nip !== undefined
      ? checkNip(v, 'nip', body.nip, 'NIP', { allowDash: true })
      : undefined;

  let password: string | undefined;
  if (body.password !== undefined && body.password !== null && String(body.password).trim() !== '') {
    if (typeof body.password !== 'string') {
      v.addError('password', 'Kata sandi harus berupa teks.');
    } else if (body.password.trim().length < 6 || body.password.trim().length > 128) {
      v.addError('password', 'Kata sandi baru harus terdiri dari 6–128 karakter.');
    } else {
      password = body.password.trim();
    }
  }

  return v.result({
    id: id || '',
    nama,
    email,
    role,
    status,
    instansi,
    telepon,
    nip,
    password,
  });
}

/** 5. Pengajuan SKT: Validasi pengajuan baru */
export function validateCreatePengajuanInput(body: Record<string, unknown>): ValidationOutcome<{
  namaOrganisasi: string;
  namaSingkat: string | null;
  jenisOrganisasi: string;
  kategori: string | null;
  ketuaUmum: string | null;
  ketuaNik: string | null;
  distrik: string;
  alamatKantor: string;
  kodePos: string;
  noTelepon: string | null;
  email: string | null;
  userId: string | null;
  nomorTiket: string | null;
  jenisPengajuan: string;
  catatan: string | null;
}> {
  const v = new ValidationCollector();
  const namaOrganisasi = checkString(v, 'namaOrganisasi', body.namaOrganisasi, 'Nama organisasi', {
    required: true,
    min: 2,
    max: 180,
  });
  const namaSingkat = checkString(v, 'namaSingkat', body.namaSingkat, 'Nama singkat / singkatan', {
    max: 50,
  });
  const jenisOrganisasi =
    checkString(v, 'jenisOrganisasi', body.jenisOrganisasi, 'Jenis organisasi', {
      min: 2,
      max: 80,
    }) || 'ORMAS';
  const kategori = checkString(v, 'kategori', body.kategori, 'Kategori organisasi', { max: 100 });
  const ketuaUmum = checkString(v, 'ketuaUmum', body.ketuaUmum, 'Nama Ketua Umum', {
    min: 2,
    max: 120,
    allowDash: true,
  });
  const ketuaNik = checkNik(v, 'ketuaNik', body.ketuaNik);
  const distrik = checkDistrict(v, 'distrik', body.distrik);
  const alamatKantor =
    checkString(v, 'alamatKantor', body.alamatKantor, 'Alamat sekretariat', {
      min: 3,
      max: 500,
    }) || '';
  const kodePos = checkKodePos(v, 'kodePos', body.kodePos, '99910') || '99910';
  const noTelepon = checkPhone(v, 'noTelepon', body.noTelepon ?? body.telepon, 'Nomor telepon', {
    allowDash: true,
  });
  const email = checkEmail(v, 'email', body.email ?? body.emailResmi, 'Email resmi', {
    allowDash: true,
  });
  const userId = checkString(v, 'userId', body.userId, 'ID pengguna', { max: 80 });
  const nomorTiket = checkString(v, 'nomorTiket', body.nomorTiket, 'Nomor tiket', { max: 60 });
  const jenisPengajuan =
    checkEnum(v, 'jenisPengajuan', body.jenisPengajuan, 'Jenis pengajuan', JENIS_PENGAJUAN_LIST, {
      defaultVal: 'Pendaftaran Baru',
    }) || 'Pendaftaran Baru';
  const catatan = checkString(v, 'catatan', body.catatan, 'Catatan', { max: 1000 });

  return v.result({
    namaOrganisasi: namaOrganisasi || '',
    namaSingkat,
    jenisOrganisasi,
    kategori,
    ketuaUmum,
    ketuaNik,
    distrik,
    alamatKantor,
    kodePos,
    noTelepon,
    email,
    userId,
    nomorTiket,
    jenisPengajuan,
    catatan,
  });
}

/** 6. Pengajuan SKT: Validasi pembaruan status verifikasi */
export function validateUpdatePengajuanStatusInput(body: Record<string, unknown>): ValidationOutcome<{
  id: string;
  status: string;
  catatan?: string | null;
  petugasVerifikator?: string | null;
  nomorRegistrasi?: string | null;
}> {
  const v = new ValidationCollector();
  const id = checkString(v, 'id', body.id, 'ID / Nomor tiket pengajuan', {
    required: true,
    max: 80,
  });
  const status =
    checkEnum(v, 'status', body.status, 'Status pengajuan', PENGAJUAN_STATUSES, {
      required: true,
      caseInsensitive: true,
    }) || 'menunggu';
  const catatan =
    body.catatan !== undefined
      ? checkString(v, 'catatan', body.catatan, 'Catatan verifikator', { max: 1000 })
      : undefined;
  const petugasVerifikator =
    body.petugasVerifikator !== undefined
      ? checkString(v, 'petugasVerifikator', body.petugasVerifikator, 'Nama petugas verifikator', {
          max: 120,
        })
      : undefined;
  const nomorRegistrasi =
    body.nomorRegistrasi !== undefined
      ? checkString(v, 'nomorRegistrasi', body.nomorRegistrasi, 'Nomor registrasi / nomor terdaftar', {
          max: 80,
        })
      : undefined;

  return v.result({
    id: id || '',
    status,
    catatan,
    petugasVerifikator,
    nomorRegistrasi,
  });
}

/** 7. Ormas: Validasi penambahan data Ormas */
export function validateCreateOrmasInput(body: Record<string, unknown>): ValidationOutcome<{
  userId: string | null;
  namaOrmas: string;
  singkatan: string | null;
  jenisOrmas: string;
  kategori: string | null;
  ketuaUmum: string | null;
  ketuaNik: string | null;
  nomorAktaNotaris: string | null;
  namaNotaris: string | null;
  tanggalPendirian: string | null;
  npwpOrmas: string | null;
  alamatSekretariat: string;
  kelurahanDesa: string | null;
  distrik: string;
  kodePos: string;
  teleponKantor: string | null;
  emailResmi: string | null;
  nomorSkt: string | null;
  masaBerlakuSkt: string | null;
  statusSkt: string;
}> {
  const v = new ValidationCollector();
  const namaOrmas = checkString(
    v,
    'namaOrmas',
    body.namaOrmas ?? body.nama,
    'Nama organisasi',
    { required: true, min: 2, max: 180 }
  );
  const singkatan = checkString(v, 'singkatan', body.singkatan, 'Singkatan', { max: 50 });
  const jenisOrmas =
    checkString(v, 'jenisOrmas', body.jenisOrmas ?? body.jenis, 'Jenis organisasi', {
      min: 2,
      max: 80,
    }) || 'ORMAS';
  const kategori = checkString(v, 'kategori', body.kategori, 'Kategori', { max: 100 });
  const ketuaUmum = checkString(
    v,
    'ketuaUmum',
    body.ketuaUmum ?? body.ketua,
    'Nama Ketua Umum',
    { min: 2, max: 120, allowDash: true }
  );
  const ketuaNik = checkNik(v, 'ketuaNik', body.ketuaNik);
  const nomorAktaNotaris = checkString(v, 'nomorAktaNotaris', body.nomorAktaNotaris, 'Nomor akta notaris', {
    max: 100,
    allowDash: true,
  });
  const namaNotaris = checkString(v, 'namaNotaris', body.namaNotaris, 'Nama notaris', {
    max: 120,
    allowDash: true,
  });
  const tanggalPendirian = checkCalendarDate(
    v,
    'tanggalPendirian',
    body.tanggalPendirian,
    'Tanggal pendirian',
    { allowDash: true }
  );
  const npwpOrmas = checkNpwp(v, 'npwpOrmas', body.npwpOrmas);
  const alamatSekretariat =
    checkString(
      v,
      'alamat',
      body.alamatSekretariat ?? body.alamat,
      'Alamat sekretariat',
      { max: 500 }
    ) || '';
  const kelurahanDesa = checkString(v, 'kelurahanDesa', body.kelurahanDesa, 'Kelurahan / Kampung', {
    max: 100,
    allowDash: true,
  });
  const distrik = checkDistrict(v, 'distrik', body.distrik);
  const kodePos = checkKodePos(v, 'kodePos', body.kodePos, '99910') || '99910';
  const teleponKantor = checkPhone(
    v,
    'telepon',
    body.telepon ?? body.teleponKantor,
    'Nomor telepon kantor',
    { allowDash: true }
  );
  const emailResmi = checkEmail(
    v,
    'email',
    body.email ?? body.emailResmi,
    'Email resmi organisasi',
    { allowDash: true }
  );
  const nomorSkt = checkString(v, 'nomorSkt', body.nomorSkt, 'Nomor terdaftar', {
    max: 100,
    allowDash: true,
  });
  const masaBerlakuSkt = checkCalendarDate(
    v,
    'masaBerlakuSkt',
    body.masaBerlakuSkt,
    'Masa berlaku',
    { allowDash: true }
  );
  const statusSkt =
    checkEnum(v, 'statusSkt', body.statusSkt, 'Status terdaftar', ORMAS_SKT_STATUSES, {
      defaultVal: 'Aktif',
      caseInsensitive: true,
    }) || 'Aktif';
  const userId = checkString(v, 'userId', body.userId, 'ID pengguna', { max: 80 });

  return v.result({
    userId,
    namaOrmas: namaOrmas || '',
    singkatan,
    jenisOrmas,
    kategori,
    ketuaUmum,
    ketuaNik,
    nomorAktaNotaris,
    namaNotaris,
    tanggalPendirian,
    npwpOrmas,
    alamatSekretariat,
    kelurahanDesa,
    distrik,
    kodePos,
    teleponKantor,
    emailResmi,
    nomorSkt,
    masaBerlakuSkt,
    statusSkt,
  });
}

/** 8. Ormas: Validasi pembaruan metadata & koordinat Ormas */
export function validateUpdateOrmasInput(body: Record<string, unknown>): ValidationOutcome<{
  targetId?: string;
  cleanEmail?: string;
  previousNamaOrmas?: string;
  namaOrmas?: string;
  singkatan?: string | null;
  jenisOrmas?: string;
  alamatSekretariat?: string;
  distrik?: string;
  kodePos?: string;
  teleponKantor?: string | null;
  emailResmi?: string | null;
  statusSkt?: string;
  nomorSkt?: string | null;
  masaBerlakuSkt?: string | null;
  latitude?: number;
  longitude?: number;
}> {
  const v = new ValidationCollector();
  const targetId = checkString(v, 'id', body.ormasId ?? body.id, 'ID Ormas', { max: 80 }) || undefined;
  const cleanEmail = checkEmail(v, 'userEmail', body.userEmail, 'Email pengguna') || undefined;
  const previousNamaOrmas =
    checkString(v, 'previousNamaOrmas', body.previousNamaOrmas, 'Nama organisasi sebelumnya', {
      max: 180,
    }) || undefined;

  const rawNama = body.namaOrmas;
  const namaOrmas =
    rawNama !== undefined
      ? checkString(v, 'namaOrmas', rawNama, 'Nama organisasi', {
          required: true,
          min: 2,
          max: 180,
        }) || undefined
      : undefined;

  if (!targetId && !cleanEmail && !previousNamaOrmas && !namaOrmas) {
    v.addError('id', 'Target organisasi wajib diidentifikasi.');
  }

  const rawSingkatan = body.namaSingkat ?? body.singkatan;
  const singkatan =
    rawSingkatan !== undefined
      ? checkString(v, 'singkatan', rawSingkatan, 'Nama singkat', { max: 50 })
      : undefined;

  const rawJenis = body.jenisOrganisasi ?? body.jenisOrmas;
  const jenisOrmas =
    rawJenis !== undefined && rawJenis !== null && String(rawJenis).trim() !== ''
      ? checkString(v, 'jenisOrmas', rawJenis, 'Jenis organisasi', {
          min: 2,
          max: 80,
        }) || undefined
      : undefined;

  const rawAlamat = body.alamatSekretariat ?? body.alamat;
  const alamatSekretariat =
    rawAlamat !== undefined
      ? checkString(v, 'alamat', rawAlamat, 'Alamat sekretariat', { max: 500 }) || undefined
      : undefined;

  const distrik =
    body.distrik !== undefined && body.distrik !== null && String(body.distrik).trim() !== ''
      ? checkDistrict(v, 'distrik', body.distrik)
      : undefined;

  const kodePos =
    body.kodePos !== undefined && body.kodePos !== null && String(body.kodePos).trim() !== ''
      ? checkKodePos(v, 'kodePos', body.kodePos)
      : undefined;

  const teleponKantor =
    body.telepon !== undefined
      ? checkPhone(v, 'telepon', body.telepon, 'Nomor telepon', { allowDash: true })
      : undefined;

  const emailResmi =
    body.email !== undefined
      ? checkEmail(v, 'email', body.email, 'Email resmi', { allowDash: true })
      : undefined;

  const statusSkt =
    body.statusSkt !== undefined && body.statusSkt !== null && String(body.statusSkt).trim() !== ''
      ? checkEnum(v, 'statusSkt', body.statusSkt, 'Status terdaftar', ORMAS_SKT_STATUSES, {
          caseInsensitive: true,
        })
      : undefined;

  const nomorSkt =
    body.nomorSkt !== undefined
      ? checkString(v, 'nomorSkt', body.nomorSkt, 'Nomor terdaftar', { max: 100, allowDash: true })
      : undefined;

  const masaBerlakuSkt =
    body.masaBerlakuSkt !== undefined
      ? checkCalendarDate(v, 'masaBerlakuSkt', body.masaBerlakuSkt, 'Masa berlaku', {
          allowDash: true,
        })
      : undefined;

  let latitude: number | undefined;
  let longitude: number | undefined;
  if (body.latitude !== undefined || body.longitude !== undefined) {
    const latNum = typeof body.latitude === 'number' ? body.latitude : Number(body.latitude);
    const lngNum = typeof body.longitude === 'number' ? body.longitude : Number(body.longitude);
    if (
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      v.addError('latitude', 'Koordinat lintang dan bujur tidak valid.');
    } else {
      latitude = latNum;
      longitude = lngNum;
    }
  }

  return v.result({
    targetId,
    cleanEmail,
    previousNamaOrmas,
    namaOrmas,
    singkatan,
    jenisOrmas,
    alamatSekretariat,
    distrik,
    kodePos,
    teleponKantor,
    emailResmi,
    statusSkt,
    nomorSkt,
    masaBerlakuSkt,
    latitude,
    longitude,
  });
}

/** 9. Pengurus / Anggota: Validasi tambah anggota/pengurus */
export function validateCreatePengurusInput(body: Record<string, unknown>): ValidationOutcome<{
  ormasId: string | null;
  namaOrmas: string | null;
  userEmail: string | null;
  nama: string;
  nik: string;
  jabatan: string;
  telepon: string;
  email: string | null;
  alamat: string;
  jk: string;
  tempatLahir: string;
  tanggalLahir: string;
  golDarah: string;
  pekerjaan: string;
  fotoUrl: string | null;
  actorName: string | null;
}> {
  const v = new ValidationCollector();
  const nama = checkString(v, 'nama', body.nama, 'Nama lengkap anggota', {
    required: true,
    min: 2,
    max: 120,
  });
  const nik = checkNik(v, 'nik', body.nik) || '';
  const jabatan =
    checkString(v, 'jabatan', body.jabatan, 'Jabatan', { min: 2, max: 100 }) || 'Anggota';
  const telepon =
    checkPhone(v, 'telepon', body.telepon, 'Nomor telepon / HP', { allowDash: true }) || '-';
  const email = checkEmail(v, 'email', body.email, 'Email anggota', { allowDash: true });
  const alamat =
    checkString(v, 'alamat', body.alamat, 'Alamat domisili', { max: 500, allowDash: true }) ||
    'Kabupaten Mimika';
  const jk =
    checkEnum(v, 'jk', body.jk, 'Jenis kelamin', ['Laki-laki', 'Perempuan'] as const, {
      defaultVal: 'Laki-laki',
      caseInsensitive: true,
    }) || 'Laki-laki';
  const tempatLahir =
    checkString(v, 'tempatLahir', body.tempatLahir, 'Tempat lahir', { max: 100, allowDash: true }) ||
    '';
  const tanggalLahir =
    checkCalendarDate(v, 'tanggalLahir', body.tanggalLahir, 'Tanggal lahir', { allowDash: true }) ||
    '';
  const golDarah =
    checkEnum(v, 'golDarah', body.golDarah, 'Golongan darah', ['A', 'B', 'AB', 'O', '-'] as const, {
      defaultVal: 'A',
      caseInsensitive: true,
    }) || 'A';
  const pekerjaan =
    checkString(v, 'pekerjaan', body.pekerjaan, 'Pekerjaan', { max: 100, allowDash: true }) || '';
  const fotoUrl = checkString(v, 'fotoUrl', body.fotoUrl, 'URL foto', { max: 2000 });
  const ormasId = checkString(v, 'ormasId', body.ormasId, 'ID Ormas', { max: 80 });
  const namaOrmas = checkString(v, 'namaOrmas', body.namaOrmas, 'Nama Ormas', { max: 180 });
  const userEmail = checkEmail(v, 'userEmail', body.userEmail, 'Email pengguna');
  const actorName = checkString(v, 'actorName', body.actorName, 'Nama pelaku', { max: 120 });

  return v.result({
    ormasId,
    namaOrmas,
    userEmail,
    nama: nama || '',
    nik,
    jabatan,
    telepon,
    email,
    alamat,
    jk,
    tempatLahir,
    tanggalLahir,
    golDarah,
    pekerjaan,
    fotoUrl,
    actorName,
  });
}

/** 10. Pengurus / Anggota: Validasi edit anggota/pengurus */
export function validateUpdatePengurusInput(body: Record<string, unknown>): ValidationOutcome<{
  id: string;
  nama?: string;
  nik?: string;
  jabatan?: string;
  telepon?: string;
  email?: string | null;
  alamat?: string;
  jk?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  golDarah?: string;
  pekerjaan?: string;
  fotoUrl?: string | null;
  actorName?: string | null;
}> {
  const v = new ValidationCollector();
  const id = checkString(v, 'id', body.id, 'ID anggota', { required: true, max: 80 });
  if (id && !SAFE_ID_REGEX.test(id)) {
    v.addError('id', 'Format ID anggota tidak valid.');
  }

  const nama =
    body.nama !== undefined
      ? checkString(v, 'nama', body.nama, 'Nama lengkap anggota', {
          required: true,
          min: 2,
          max: 120,
        }) || undefined
      : undefined;

  const nik =
    body.nik !== undefined ? checkNik(v, 'nik', body.nik) ?? '' : undefined;

  const jabatan =
    body.jabatan !== undefined
      ? checkString(v, 'jabatan', body.jabatan, 'Jabatan', {
          required: true,
          min: 2,
          max: 100,
        }) || undefined
      : undefined;

  const telepon =
    body.telepon !== undefined
      ? checkPhone(v, 'telepon', body.telepon, 'Nomor telepon / HP', { allowDash: true }) || '-'
      : undefined;

  const email =
    body.email !== undefined
      ? checkEmail(v, 'email', body.email, 'Email anggota', { allowDash: true })
      : undefined;

  const alamat =
    body.alamat !== undefined
      ? checkString(v, 'alamat', body.alamat, 'Alamat domisili', { max: 500, allowDash: true }) ||
        '-'
      : undefined;

  const jk =
    body.jk !== undefined
      ? checkEnum(v, 'jk', body.jk, 'Jenis kelamin', ['Laki-laki', 'Perempuan'] as const, {
          caseInsensitive: true,
        })
      : undefined;

  const tempatLahir =
    body.tempatLahir !== undefined
      ? checkString(v, 'tempatLahir', body.tempatLahir, 'Tempat lahir', {
          max: 100,
          allowDash: true,
        }) || ''
      : undefined;

  const tanggalLahir =
    body.tanggalLahir !== undefined
      ? checkCalendarDate(v, 'tanggalLahir', body.tanggalLahir, 'Tanggal lahir', {
          allowDash: true,
        }) || ''
      : undefined;

  const golDarah =
    body.golDarah !== undefined
      ? checkEnum(v, 'golDarah', body.golDarah, 'Golongan darah', ['A', 'B', 'AB', 'O', '-'] as const, {
          caseInsensitive: true,
        })
      : undefined;

  const pekerjaan =
    body.pekerjaan !== undefined
      ? checkString(v, 'pekerjaan', body.pekerjaan, 'Pekerjaan', { max: 100, allowDash: true }) ||
        ''
      : undefined;

  const fotoUrl =
    body.fotoUrl !== undefined
      ? checkString(v, 'fotoUrl', body.fotoUrl, 'URL foto', { max: 2000 })
      : undefined;

  const actorName =
    body.actorName !== undefined
      ? checkString(v, 'actorName', body.actorName, 'Nama pelaku', { max: 120 })
      : undefined;

  return v.result({
    id: id || '',
    nama,
    nik,
    jabatan,
    telepon,
    email,
    alamat,
    jk,
    tempatLahir,
    tanggalLahir,
    golDarah,
    pekerjaan,
    fotoUrl,
    actorName,
  });
}

/** 11. Dokumen: Validasi FormData unggah berkas */
export function validateUploadDokumenFormData(formData: FormData): ValidationOutcome<{
  file: File;
  ext: string;
  docId: string;
  title: string;
  originalSize: number | null;
  ormasId: string | null;
  namaOrmas: string | null;
  userEmail: string | null;
  actorName: string | null;
  pengajuanId: string | null;
}> {
  const v = new ValidationCollector();
  const rawFile = formData.get('file');
  const rawDocId = asTrimmedString(formData.get('docId')) || 'dokumen';
  const rawTitle = asTrimmedString(formData.get('title')) || 'Dokumen Persyaratan';
  const rawOriginalSize = formData.get('originalSize');

  let originalSize: number | null = null;
  if (rawOriginalSize !== null && rawOriginalSize !== '') {
    const num = Number(rawOriginalSize);
    const maxAllowedOriginal = Math.max(MAX_PDF_SERVER_BYTES, MAX_IMAGE_INPUT_BYTES);
    if (!Number.isFinite(num) || num <= 0 || num > maxAllowedOriginal) {
      v.addError('originalSize', 'Ukuran asli berkas melebihi batas maksimal 5 MB atau tidak valid.');
    } else {
      originalSize = Math.round(num);
    }
  }

  if (!(rawFile instanceof File)) {
    v.addError('file', 'Berkas dokumen wajib diunggah.');
  } else {
    const fileName = (rawFile.name || '').trim();
    const dotIndex = fileName.lastIndexOf('.');
    const ext = dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : '.pdf';
    if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
      v.addError(
        'file',
        'Format berkas tidak didukung. Gunakan PDF, JPG, JPEG, PNG, atau WEBP.'
      );
    }

    const mime = (rawFile.type || '').toLowerCase();
    if (!ALLOWED_UPLOAD_MIMES.has(mime)) {
      v.addError('file', `Tipe MIME berkas "${mime}" tidak diizinkan.`);
    }

    const isPdf = ext === '.pdf' || mime === 'application/pdf';
    const maxBytes = isPdf ? MAX_PDF_SERVER_BYTES : MAX_IMAGE_SERVER_BYTES;

    if (rawFile.size <= 0) {
      v.addError('file', 'Berkas tidak boleh kosong (0 byte).');
    } else if (rawFile.size > maxBytes) {
      v.addError(
        'file',
        isPdf
          ? `Ukuran file PDF melebihi batas maksimal ${formatUploadBytes(MAX_PDF_SERVER_BYTES, 0)}.`
          : `Ukuran foto setelah kompresi melebihi batas maksimal ${formatUploadBytes(MAX_IMAGE_SERVER_BYTES)}.`
      );
    }
  }

  if (!SAFE_SLUG_REGEX.test(rawDocId)) {
    v.addError('docId', 'Kode jenis dokumen tidak valid.');
  }
  if (rawTitle.length < 2 || rawTitle.length > 160) {
    v.addError('title', 'Nama dokumen harus terdiri dari 2–160 karakter.');
  }

  const ormasId = checkString(v, 'ormasId', formData.get('ormasId'), 'ID Ormas', { max: 80 });
  const namaOrmas = checkString(v, 'namaOrmas', formData.get('namaOrmas'), 'Nama Ormas', { max: 180 });
  const userEmail = checkEmail(v, 'userEmail', formData.get('userEmail'), 'Email pengguna');
  const actorName = checkString(v, 'actorName', formData.get('actorName'), 'Nama pelaku', { max: 120 });
  const pengajuanId = checkString(v, 'pengajuanId', formData.get('pengajuanId'), 'ID pengajuan', { max: 80 });

  const fileObj = rawFile instanceof File ? rawFile : (null as unknown as File);
  const fileName = fileObj?.name || 'dokumen.pdf';
  const dotIdx = fileName.lastIndexOf('.');
  const cleanExt = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : '.pdf';

  return v.result({
    file: fileObj,
    ext: cleanExt,
    docId: rawDocId,
    title: rawTitle,
    originalSize,
    ormasId,
    namaOrmas,
    userEmail,
    actorName,
    pengajuanId,
  });
}

/** 12. Master Jabatan */
export function validateJabatanInput(
  body: Record<string, unknown>,
  isUpdate = false
): ValidationOutcome<{
  id?: string;
  kode?: string;
  namaJabatan?: string;
  tingkat?: string;
  deskripsi?: string;
  status?: 'aktif' | 'nonaktif';
}> {
  const v = new ValidationCollector();
  let id: string | undefined;
  if (isUpdate) {
    id = checkString(v, 'id', body.id, 'ID jabatan', { required: true, max: 80 }) || undefined;
    if (id && !SAFE_ID_REGEX.test(id)) v.addError('id', 'Format ID jabatan tidak valid.');
  }

  const rawKode = checkString(v, 'kode', body.kode, 'Kode jabatan', {
    required: !isUpdate,
    min: 2,
    max: 20,
  });
  const kode = rawKode ? rawKode.toUpperCase() : undefined;
  if (kode && !MASTER_CODE_REGEX.test(kode)) {
    v.addError('kode', 'Kode jabatan wajib 2–20 karakter huruf besar, angka, _ atau -.');
  }

  const namaJabatan =
    !isUpdate || body.namaJabatan !== undefined
      ? checkString(v, 'namaJabatan', body.namaJabatan, 'Nama jabatan', {
          required: true,
          min: 2,
          max: 100,
        }) || undefined
      : undefined;

  const tingkat =
    !isUpdate || body.tingkat !== undefined
      ? checkEnum(v, 'tingkat', body.tingkat, 'Tingkat jabatan', JABATAN_TINGKAT, {
          defaultVal: isUpdate ? undefined : 'Pengurus Harian',
          required: isUpdate && body.tingkat !== undefined,
        })
      : undefined;

  const deskripsi =
    body.deskripsi !== undefined
      ? checkString(v, 'deskripsi', body.deskripsi, 'Deskripsi jabatan', { max: 500 }) ?? ''
      : undefined;

  const status =
    body.status !== undefined
      ? checkEnum(v, 'status', body.status, 'Status', MASTER_STATUSES, {
          defaultVal: isUpdate ? undefined : 'aktif',
          caseInsensitive: true,
        })
      : undefined;

  return v.result({ id, kode, namaJabatan, tingkat, deskripsi, status });
}

/** 13. Master Jenis Ormas */
export function validateJenisOrmasInput(
  body: Record<string, unknown>,
  isUpdate = false
): ValidationOutcome<{
  id?: string;
  namaJenis?: string;
  kode?: string;
  deskripsi?: string;
  status?: 'aktif' | 'nonaktif';
}> {
  const v = new ValidationCollector();
  let id: string | undefined;
  if (isUpdate) {
    id = checkString(v, 'id', body.id, 'ID jenis organisasi', { required: true, max: 80 }) || undefined;
    if (id && !SAFE_ID_REGEX.test(id)) v.addError('id', 'Format ID jenis organisasi tidak valid.');
  }

  const rawNama =
    !isUpdate || body.namaJenis !== undefined
      ? checkString(v, 'namaJenis', body.namaJenis, 'Nama jenis organisasi', {
          required: true,
          min: 2,
          max: 100,
        })
      : null;
  const namaJenis = rawNama ? rawNama.toUpperCase() : undefined;

  let kode: string | undefined;
  if (body.kode !== undefined && body.kode !== null && String(body.kode).trim() !== '') {
    const rawKode = checkString(v, 'kode', body.kode, 'Kode jenis', { min: 2, max: 20 });
    if (rawKode) {
      kode = rawKode.toUpperCase();
      if (!MASTER_CODE_REGEX.test(kode)) {
        v.addError('kode', 'Kode jenis wajib 2–20 karakter huruf besar, angka, _ atau -.');
      }
    }
  }

  const deskripsi =
    body.deskripsi !== undefined
      ? checkString(v, 'deskripsi', body.deskripsi, 'Deskripsi', { max: 500 }) ?? ''
      : undefined;

  const status =
    body.status !== undefined
      ? checkEnum(v, 'status', body.status, 'Status', MASTER_STATUSES, {
          defaultVal: isUpdate ? undefined : 'aktif',
          caseInsensitive: true,
        })
      : undefined;

  return v.result({ id, namaJenis, kode, deskripsi, status });
}

/** 14. Monitoring Lapangan */
export function validateCreateMonitoringInput(body: Record<string, unknown>): ValidationOutcome<{
  ormasId: string;
  tanggalMonitoring: string;
  lokasi: string;
  timMonitoring: string;
  kondisiOrganisasi: string;
  kondisiKepengurusan: string;
  checklistJson: string | null;
  aktivitasTerpantau: string | null;
  temuanMasalah: string | null;
  fotoDokumentasi: string | null;
  rekomendasi: string | null;
  status: 'dijadwalkan' | 'terlaksana' | 'perlu_tindak_lanjut';
  dibuatOleh: string;
}> {
  const v = new ValidationCollector();
  const ormasId = checkString(v, 'ormasId', body.ormasId, 'Ormas', { required: true, max: 80 });
  if (ormasId && !SAFE_ID_REGEX.test(ormasId)) {
    v.addError('ormasId', 'ID Ormas tidak valid.');
  }

  const tanggalMonitoring = checkCalendarDate(
    v,
    'tanggalMonitoring',
    body.tanggalMonitoring,
    'Tanggal monitoring',
    { required: true }
  );
  const lokasi = checkString(v, 'lokasi', body.lokasi, 'Lokasi monitoring', {
    required: true,
    min: 3,
    max: 300,
  });
  const timMonitoring =
    checkString(v, 'timMonitoring', body.timMonitoring, 'Tim monitoring', {
      min: 2,
      max: 150,
    }) || 'Tim Monitoring Bakesbangpol Mimika';
  const kondisiOrganisasi =
    checkString(v, 'kondisiOrganisasi', body.kondisiOrganisasi, 'Kondisi organisasi', {
      max: 100,
    }) || 'Aktif Berjalan';
  const kondisiKepengurusan =
    checkString(v, 'kondisiKepengurusan', body.kondisiKepengurusan, 'Kondisi kepengurusan', {
      max: 100,
    }) || 'Lengkap & Sesuai SK';
  const checklistJson = checkString(v, 'checklistJson', body.checklistJson, 'Checklist', {
    max: 4000,
  });
  const aktivitasTerpantau = checkString(
    v,
    'aktivitasTerpantau',
    body.aktivitasTerpantau,
    'Aktivitas terpantau',
    { max: 2000 }
  );
  const temuanMasalah = checkString(v, 'temuanMasalah', body.temuanMasalah, 'Temuan masalah', {
    max: 2000,
  });
  const rekomendasi = checkString(v, 'rekomendasi', body.rekomendasi, 'Rekomendasi', {
    max: 2000,
  });

  let fotoDokumentasi: string | null = null;
  if (body.fotoDokumentasi !== undefined && body.fotoDokumentasi !== null && String(body.fotoDokumentasi).trim() !== '') {
    if (typeof body.fotoDokumentasi !== 'string') {
      v.addError('fotoDokumentasi', 'Foto dokumentasi tidak valid.');
    } else {
      const trimmedFoto = body.fotoDokumentasi.trim();
      if (!DATA_IMAGE_REGEX.test(trimmedFoto)) {
        v.addError('fotoDokumentasi', 'Foto dokumentasi harus berupa gambar PNG, JPG, atau WEBP.');
      } else if (trimmedFoto.length > MAX_IMAGE_DATAURL_CHARS) {
        v.addError('fotoDokumentasi', 'Ukuran foto dokumentasi terlalu besar (maks. ~800 KB sesudah kompresi).');
      } else {
        fotoDokumentasi = trimmedFoto;
      }
    }
  }

  const status =
    checkEnum(v, 'status', body.status, 'Status monitoring', MONITORING_STATUSES, {
      defaultVal: 'terlaksana',
    }) || 'terlaksana';
  const dibuatOleh =
    checkString(v, 'dibuatOleh', body.dibuatOleh, 'Petugas pembuat', { max: 120 }) ||
    'Petugas Kesbangpol';

  return v.result({
    ormasId: ormasId || '',
    tanggalMonitoring: tanggalMonitoring || '',
    lokasi: lokasi || '',
    timMonitoring,
    kondisiOrganisasi,
    kondisiKepengurusan,
    checklistJson,
    aktivitasTerpantau,
    temuanMasalah,
    fotoDokumentasi,
    rekomendasi,
    status,
    dibuatOleh,
  });
}

export function validateUpdateMonitoringInput(body: Record<string, unknown>): ValidationOutcome<{
  id: string;
  status?: 'dijadwalkan' | 'terlaksana' | 'perlu_tindak_lanjut';
  temuanMasalah?: string | null;
  rekomendasi?: string | null;
  kondisiOrganisasi?: string | null;
  kondisiKepengurusan?: string | null;
}> {
  const v = new ValidationCollector();
  const id = checkString(v, 'id', body.id, 'ID monitoring', { required: true, max: 80 });
  if (id && !SAFE_ID_REGEX.test(id)) v.addError('id', 'Format ID monitoring tidak valid.');

  const status =
    body.status !== undefined
      ? checkEnum(v, 'status', body.status, 'Status monitoring', MONITORING_STATUSES, {
          required: true,
        })
      : undefined;
  const temuanMasalah =
    body.temuanMasalah !== undefined
      ? checkString(v, 'temuanMasalah', body.temuanMasalah, 'Temuan masalah', { max: 2000 })
      : undefined;
  const rekomendasi =
    body.rekomendasi !== undefined
      ? checkString(v, 'rekomendasi', body.rekomendasi, 'Rekomendasi', { max: 2000 })
      : undefined;
  const kondisiOrganisasi =
    body.kondisiOrganisasi !== undefined
      ? checkString(v, 'kondisiOrganisasi', body.kondisiOrganisasi, 'Kondisi organisasi', {
          max: 100,
        })
      : undefined;
  const kondisiKepengurusan =
    body.kondisiKepengurusan !== undefined
      ? checkString(v, 'kondisiKepengurusan', body.kondisiKepengurusan, 'Kondisi kepengurusan', {
          max: 100,
        })
      : undefined;

  return v.result({
    id: id || '',
    status,
    temuanMasalah,
    rekomendasi,
    kondisiOrganisasi,
    kondisiKepengurusan,
  });
}

/** 15. Pembinaan, Konsultasi, Pengaduan & Mediasi */
export function validateCreatePembinaanInput(body: Record<string, unknown>): ValidationOutcome<{
  ormasId: string | null;
  namaOrmas: string | null;
  jenisLayanan: 'pembinaan' | 'konsultasi' | 'pengaduan' | 'mediasi';
  judulKegiatan: string;
  tanggalKegiatan: string;
  lokasi: string | null;
  narasumber: string | null;
  pelapor: string | null;
  kontakPelapor: string | null;
  materiRingkas: string | null;
  hasilKegiatan: string | null;
  tindakLanjut: string | null;
  status: 'diajukan' | 'diproses' | 'selesai';
}> {
  const v = new ValidationCollector();
  const ormasId = checkString(v, 'ormasId', body.ormasId, 'ID Ormas', { max: 80 });
  if (ormasId && !SAFE_ID_REGEX.test(ormasId)) v.addError('ormasId', 'ID Ormas tidak valid.');

  const namaOrmas = checkString(v, 'namaOrmas', body.namaOrmas, 'Nama Ormas', { max: 180 });
  const jenisLayanan =
    checkEnum(v, 'jenisLayanan', body.jenisLayanan, 'Jenis layanan', PEMBINAAN_TYPES, {
      defaultVal: 'pembinaan',
    }) || 'pembinaan';
  const judulKegiatan = checkString(
    v,
    'judulKegiatan',
    body.judulKegiatan,
    'Judul kegiatan / permohonan',
    { required: true, min: 3, max: 200 }
  );
  const tanggalKegiatan = checkCalendarDate(
    v,
    'tanggalKegiatan',
    body.tanggalKegiatan,
    'Tanggal kegiatan',
    { required: true }
  );
  const lokasi = checkString(v, 'lokasi', body.lokasi, 'Lokasi', { max: 200 });
  const narasumber = checkString(v, 'narasumber', body.narasumber, 'Narasumber', { max: 120 });
  const pelapor = checkString(v, 'pelapor', body.pelapor, 'Nama pelapor / pemohon', { max: 120 });

  let kontakPelapor: string | null = null;
  const rawKontak = checkString(v, 'kontakPelapor', body.kontakPelapor, 'Kontak pelapor', {
    max: 120,
    allowDash: true,
  });
  if (rawKontak) {
    const isEmail = EMAIL_REGEX.test(rawKontak.toLowerCase());
    const digits = rawKontak.replace(/\D/g, '');
    const isPhone = PHONE_CHARS_REGEX.test(rawKontak) && digits.length >= 7 && digits.length <= 16;
    if (!isEmail && !isPhone) {
      v.addError('kontakPelapor', 'Kontak pelapor harus berupa nomor telepon atau surel yang valid.');
    } else {
      kontakPelapor = isEmail ? rawKontak.toLowerCase() : rawKontak;
    }
  }

  const materiRingkas = checkString(v, 'materiRingkas', body.materiRingkas, 'Materi / uraian', {
    max: 2000,
  });
  const hasilKegiatan = checkString(v, 'hasilKegiatan', body.hasilKegiatan, 'Hasil kegiatan', {
    max: 2000,
  });
  const tindakLanjut = checkString(v, 'tindakLanjut', body.tindakLanjut, 'Tindak lanjut', {
    max: 2000,
  });

  const defaultStatus = jenisLayanan === 'pembinaan' ? 'selesai' : 'diajukan';
  const status =
    checkEnum(v, 'status', body.status, 'Status layanan', PEMBINAAN_STATUSES, {
      defaultVal: defaultStatus,
    }) || defaultStatus;

  return v.result({
    ormasId,
    namaOrmas,
    jenisLayanan,
    judulKegiatan: judulKegiatan || '',
    tanggalKegiatan: tanggalKegiatan || '',
    lokasi,
    narasumber,
    pelapor,
    kontakPelapor,
    materiRingkas,
    hasilKegiatan,
    tindakLanjut,
    status,
  });
}

export function validateUpdatePembinaanInput(body: Record<string, unknown>): ValidationOutcome<{
  id: string;
  status?: 'diajukan' | 'diproses' | 'selesai';
  hasilKegiatan?: string | null;
  tindakLanjut?: string | null;
  narasumber?: string | null;
}> {
  const v = new ValidationCollector();
  const id = checkString(v, 'id', body.id, 'ID catatan pembinaan', { required: true, max: 80 });
  if (id && !SAFE_ID_REGEX.test(id)) v.addError('id', 'Format ID tidak valid.');

  const status =
    body.status !== undefined
      ? checkEnum(v, 'status', body.status, 'Status layanan', PEMBINAAN_STATUSES, {
          required: true,
        })
      : undefined;
  const hasilKegiatan =
    body.hasilKegiatan !== undefined
      ? checkString(v, 'hasilKegiatan', body.hasilKegiatan, 'Hasil kegiatan', { max: 2000 })
      : undefined;
  const tindakLanjut =
    body.tindakLanjut !== undefined
      ? checkString(v, 'tindakLanjut', body.tindakLanjut, 'Tindak lanjut', { max: 2000 })
      : undefined;
  const narasumber =
    body.narasumber !== undefined
      ? checkString(v, 'narasumber', body.narasumber, 'Narasumber', { max: 120 })
      : undefined;

  return v.result({
    id: id || '',
    status,
    hasilKegiatan,
    tindakLanjut,
    narasumber,
  });
}

/** 16. Pengaturan Aplikasi */
export function validatePengaturanInput(body: Record<string, unknown>): ValidationOutcome<{
  namaInstansi: string;
  alamatKantor: string;
  teleponKontak: string;
  emailLayanan: string;
  jamLayanan: string;
  namaKepalaBadan: string;
  nipKepalaBadan: string;
  jabatanPenandatangan: string;
  batasPengingatHari: number;
  batasPemutakhiranHari: number;
  updatedBy: string;
}> {
  const v = new ValidationCollector();
  const namaInstansi = checkString(v, 'namaInstansi', body.namaInstansi, 'Nama instansi resmi', {
    required: true,
    min: 3,
    max: 150,
  });
  const alamatKantor = checkString(v, 'alamatKantor', body.alamatKantor, 'Alamat kantor', {
    required: true,
    min: 5,
    max: 300,
  });
  const teleponKontak =
    checkPhone(v, 'teleponKontak', body.teleponKontak, 'Nomor telepon layanan', {
      required: false,
      allowDash: true,
    }) || '';
  const emailLayanan = checkEmail(v, 'emailLayanan', body.emailLayanan, 'Email layanan', {
    required: true,
  });
  const jamLayanan = checkString(v, 'jamLayanan', body.jamLayanan, 'Jam layanan', {
    required: true,
    min: 3,
    max: 100,
  });
  const namaKepalaBadan = checkString(
    v,
    'namaKepalaBadan',
    body.namaKepalaBadan,
    'Nama Kepala Badan',
    { required: true, min: 3, max: 150 }
  );
  const nipKepalaBadan = checkNip(v, 'nipKepalaBadan', body.nipKepalaBadan, 'NIP Kepala Badan', {
    required: true,
  });
  const jabatanPenandatangan = checkString(
    v,
    'jabatanPenandatangan',
    body.jabatanPenandatangan,
    'Jabatan penandatangan',
    { required: true, min: 3, max: 150 }
  );
  const batasPengingatHari = checkIntRange(
    v,
    'batasPengingatHari',
    body.batasPengingatHari,
    'Batas pengingat masa berlaku (hari)',
    { min: 7, max: 365, defaultVal: 60 }
  );
  const batasPemutakhiranHari = checkIntRange(
    v,
    'batasPemutakhiranHari',
    body.batasPemutakhiranHari,
    'Batas pemutakhiran data (hari)',
    { min: 30, max: 730, defaultVal: 180 }
  );
  const updatedBy =
    checkString(v, 'updatedBy', body.updatedBy, 'Nama pengubah', { max: 120 }) ||
    'Admin Aplikasi';

  return v.result({
    namaInstansi: namaInstansi || '',
    alamatKantor: alamatKantor || '',
    teleponKontak,
    emailLayanan: emailLayanan || '',
    jamLayanan: jamLayanan || '',
    namaKepalaBadan: namaKepalaBadan || '',
    nipKepalaBadan: nipKepalaBadan || '',
    jabatanPenandatangan: jabatanPenandatangan || '',
    batasPengingatHari,
    batasPemutakhiranHari,
    updatedBy,
  });
}

/** 17. Profil Pengguna: Validasi ubah sandi & profil */
export function validateChangePasswordInput(body: Record<string, unknown>): ValidationOutcome<{
  currentPassword: string;
  newPassword: string;
}> {
  const v = new ValidationCollector();
  const currentPassword =
    typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword =
    typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword) {
    v.addError('currentPassword', 'Kata sandi saat ini wajib diisi.');
  } else if (currentPassword.length > 128) {
    v.addError('currentPassword', 'Kata sandi saat ini terlalu panjang.');
  }

  if (!newPassword) {
    v.addError('newPassword', 'Kata sandi baru wajib diisi.');
  } else if (newPassword.length < 6 || newPassword.length > 128) {
    v.addError('newPassword', 'Kata sandi baru harus terdiri dari 6–128 karakter.');
  } else if (currentPassword && newPassword === currentPassword) {
    v.addError('newPassword', 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.');
  }

  return v.result({ currentPassword, newPassword });
}

export function validateUpdateProfilInput(body: Record<string, unknown>): ValidationOutcome<{
  nama?: string;
  email?: string;
  telepon?: string | null;
  nip?: string | null;
  jabatan?: string | null;
  nik?: string | null;
  alamatTinggal?: string;
  notifWa?: boolean;
  notifEmail?: boolean;
  notifAgenda?: boolean;
}> {
  const v = new ValidationCollector();

  const nama =
    body.nama !== undefined
      ? checkString(v, 'nama', body.nama, 'Nama lengkap', {
          required: true,
          min: 2,
          max: 120,
        }) || undefined
      : undefined;

  const email =
    body.email !== undefined
      ? checkEmail(v, 'email', body.email, 'Email', { required: true }) || undefined
      : undefined;

  const telepon =
    body.telepon !== undefined
      ? checkPhone(v, 'telepon', body.telepon, 'Nomor telepon', { allowDash: true })
      : undefined;

  const nip =
    body.nip !== undefined
      ? checkNip(v, 'nip', body.nip, 'NIP', { allowDash: true })
      : undefined;

  const nik =
    body.nik !== undefined ? checkNik(v, 'nik', body.nik) : undefined;

  const jabatan =
    body.jabatan !== undefined
      ? checkString(v, 'jabatan', body.jabatan, 'Jabatan', { max: 120, allowDash: true })
      : undefined;

  const alamatTinggal =
    body.alamatTinggal !== undefined
      ? checkString(v, 'alamatTinggal', body.alamatTinggal, 'Alamat tempat tinggal', {
          max: 500,
        }) || ''
      : undefined;

  return v.result({
    nama,
    email,
    telepon,
    nip,
    jabatan,
    nik,
    alamatTinggal,
    notifWa: typeof body.notifWa === 'boolean' ? body.notifWa : undefined,
    notifEmail: typeof body.notifEmail === 'boolean' ? body.notifEmail : undefined,
    notifAgenda: typeof body.notifAgenda === 'boolean' ? body.notifAgenda : undefined,
  });
}

/** 18. Cetak Dokumen */
export function validateCreateCetakInput(body: Record<string, unknown>): ValidationOutcome<{
  userId: string | null;
  namaUser: string;
  peranUser: string;
  jenisDokumen: (typeof CETAK_DOC_TYPES)[number];
  formatKeluaran: (typeof CETAK_FORMATS)[number];
  ormasId: string | null;
  namaOrmas: string | null;
  ringkasanFilter: string | null;
  customNomorDokumen: string | null;
}> {
  const v = new ValidationCollector();
  const userId = checkString(v, 'userId', body.userId, 'ID pengguna', { max: 80 });
  const namaUser =
    checkString(v, 'namaUser', body.namaUser, 'Nama petugas', { max: 120 }) ||
    'Petugas Bakesbangpol';
  const peranUser =
    checkString(v, 'peranUser', body.peranUser, 'Peran petugas', { required: true, max: 40 }) || '';
  const jenisDokumen =
    checkEnum(v, 'jenisDokumen', body.jenisDokumen, 'Jenis dokumen', CETAK_DOC_TYPES, {
      required: true,
    }) || 'profil';
  const formatKeluaran =
    checkEnum(v, 'formatKeluaran', body.formatKeluaran, 'Format keluaran', CETAK_FORMATS, {
      required: true,
      caseInsensitive: true,
    }) || 'PDF';
  const ormasId = checkString(v, 'ormasId', body.ormasId, 'ID Ormas', { max: 80 });
  if (ormasId && !SAFE_ID_REGEX.test(ormasId)) v.addError('ormasId', 'ID Ormas tidak valid.');
  const namaOrmas = checkString(v, 'namaOrmas', body.namaOrmas, 'Nama Ormas', { max: 180 });
  const ringkasanFilter = checkString(
    v,
    'ringkasanFilter',
    body.ringkasanFilter,
    'Ringkasan filter',
    { max: 300 }
  );
  const customNomorDokumen = checkString(
    v,
    'customNomorDokumen',
    body.customNomorDokumen,
    'Nomor dokumen',
    { max: 80 }
  );

  return v.result({
    userId,
    namaUser,
    peranUser,
    jenisDokumen,
    formatKeluaran,
    ormasId,
    namaOrmas,
    ringkasanFilter,
    customNomorDokumen,
  });
}

/** 19. Log Aktivitas */
export function validateCreateAktivitasInput(body: Record<string, unknown>): ValidationOutcome<{
  namaOrmas: string | null;
  ormasId: string | null;
  pengajuanId: string | null;
  userEmail: string | null;
  aktivitas: string;
  pesan: string;
  oleh: string;
}> {
  const v = new ValidationCollector();
  const namaOrmas = checkString(v, 'namaOrmas', body.namaOrmas, 'Nama Ormas', { max: 180 });
  const ormasId = checkString(v, 'ormasId', body.ormasId, 'ID Ormas', { max: 80 });
  const pengajuanId = checkString(v, 'pengajuanId', body.pengajuanId, 'ID pengajuan', { max: 80 });
  const userEmail = checkEmail(v, 'userEmail', body.userEmail, 'Email pengguna');
  const aktivitas = checkString(v, 'aktivitas', body.aktivitas, 'Judul aktivitas', {
    required: true,
    min: 2,
    max: 150,
  });
  const pesan = checkString(v, 'pesan', body.pesan, 'Pesan aktivitas', {
    required: true,
    min: 2,
    max: 1000,
  });
  const oleh =
    checkString(v, 'oleh', body.oleh, 'Nama pelaku', { max: 120 }) ||
    namaOrmas ||
    'Pemohon Ormas';

  return v.result({
    namaOrmas,
    ormasId,
    pengajuanId,
    userEmail,
    aktivitas: aktivitas || '',
    pesan: pesan || '',
    oleh,
  });
}

/** 20. Notifikasi Sistem */
export function validateCreateNotifInput(body: Record<string, unknown>): ValidationOutcome<{
  id: string | null;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'danger';
  category: string;
  sender: string;
  recipientRole: 'all' | 'admin' | 'ormas';
  targetOrmas: string | null;
  targetEmail: string | null;
  link: string | null;
}> {
  const v = new ValidationCollector();
  const id = checkString(v, 'id', body.id, 'ID notifikasi', { max: 64 });
  if (id && !SAFE_SLUG_REGEX.test(id)) v.addError('id', 'Format ID notifikasi tidak valid.');

  const title = checkString(v, 'title', body.title, 'Judul notifikasi', {
    required: true,
    min: 2,
    max: 200,
  });
  const message = checkString(v, 'message', body.message, 'Pesan notifikasi', {
    required: true,
    min: 2,
    max: 1500,
  });
  const type =
    checkEnum(v, 'type', body.type, 'Tipe notifikasi', NOTIF_TYPES, { defaultVal: 'info' }) ||
    'info';
  const category =
    checkEnum(v, 'category', body.category, 'Kategori notifikasi', NOTIF_CATEGORIES, {
      defaultVal: 'sistem',
      caseInsensitive: true,
    }) || 'sistem';
  const sender =
    checkString(v, 'sender', body.sender, 'Pengirim', { max: 100 }) || 'Sistem';
  const recipientRole =
    checkEnum(v, 'recipientRole', body.recipientRole, 'Target peran', NOTIF_RECIPIENTS, {
      defaultVal: 'all',
    }) || 'all';
  const targetOrmas = checkString(v, 'targetOrmas', body.targetOrmas, 'Target Ormas', { max: 180 });
  const targetEmail = checkEmail(v, 'targetEmail', body.targetEmail, 'Email target');

  let link: string | null = null;
  const rawLink = checkString(v, 'link', body.link, 'Tautan notifikasi', { max: 255 });
  if (rawLink) {
    if (!rawLink.startsWith('/') || rawLink.startsWith('//')) {
      v.addError('link', 'Tautan notifikasi harus berupa path internal aplikasi yang diawali "/".');
    } else {
      link = rawLink;
    }
  }

  return v.result({
    id,
    title: title || '',
    message: message || '',
    type,
    category,
    sender,
    recipientRole,
    targetOrmas,
    targetEmail,
    link,
  });
}

function checkDokumentasiDataUrl(
  v: ValidationCollector,
  val: unknown
): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  if (typeof val !== 'string') {
    v.addError('fotoDokumentasi', 'Format lampiran dokumentasi tidak valid.');
    return null;
  }
  const trimmed = val.trim();
  if (!trimmed) return null;
  const isImage = DATA_IMAGE_REGEX.test(trimmed);
  const isPdf = /^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/i.test(trimmed);
  if (!isImage && !isPdf) {
    v.addError('fotoDokumentasi', 'Lampiran harus berupa gambar (PNG/JPG/WEBP) atau PDF.');
    return null;
  }
  if (isImage && trimmed.length > MAX_IMAGE_DATAURL_CHARS) {
    v.addError(
      'fotoDokumentasi',
      'Ukuran foto dokumentasi sesudah kompresi melebihi batas maksimal (~800 KB).'
    );
    return null;
  }
  if (isPdf && trimmed.length > MAX_PDF_DATAURL_CHARS) {
    v.addError('fotoDokumentasi', 'Ukuran file PDF dokumentasi melebihi batas maksimal 2 MB.');
    return null;
  }
  return trimmed;
}

/** 21. Laporan Kegiatan Ormas */
export function validateCreateKegiatanInput(body: Record<string, unknown>): ValidationOutcome<{
  ormasId: string | null;
  namaOrmas: string | null;
  userEmail: string | null;
  judulKegiatan: string;
  kategoriKegiatan: string;
  tanggalKegiatan: string;
  lokasi: string;
  jumlahPeserta: number;
  penanggungJawab: string | null;
  deskripsi: string;
  fotoDokumentasi: string | null;
}> {
  const v = new ValidationCollector();
  const ormasId = checkString(v, 'ormasId', body.ormasId, 'ID Ormas', { max: 80 });
  if (ormasId && !SAFE_ID_REGEX.test(ormasId)) v.addError('ormasId', 'ID Ormas tidak valid.');

  const namaOrmas = checkString(v, 'namaOrmas', body.namaOrmas, 'Nama Ormas', { max: 180 });
  const userEmail = checkEmail(v, 'userEmail', body.userEmail, 'Email pelapor');
  const judulKegiatan = checkString(v, 'judulKegiatan', body.judulKegiatan, 'Judul kegiatan', {
    required: true,
    min: 3,
    max: 200,
  });
  const kategoriKegiatan =
    checkEnum(v, 'kategoriKegiatan', body.kategoriKegiatan, 'Kategori kegiatan', KEGIATAN_CATEGORIES, {
      defaultVal: 'Sosial & Kemanusiaan',
      caseInsensitive: true,
    }) || 'Sosial & Kemanusiaan';
  const tanggalKegiatan = checkCalendarDate(
    v,
    'tanggalKegiatan',
    body.tanggalKegiatan,
    'Tanggal kegiatan',
    { required: true }
  );
  const lokasi = checkString(v, 'lokasi', body.lokasi, 'Lokasi pelaksanaan', {
    required: true,
    min: 2,
    max: 300,
  });
  const jumlahPeserta = checkIntRange(v, 'jumlahPeserta', body.jumlahPeserta, 'Jumlah peserta', {
    min: 0,
    max: 100000,
    defaultVal: 0,
  });
  const penanggungJawab = checkString(
    v,
    'penanggungJawab',
    body.penanggungJawab,
    'Penanggung jawab kegiatan',
    { max: 150, allowDash: true }
  );
  const deskripsi = checkString(v, 'deskripsi', body.deskripsi, 'Ringkasan / uraian kegiatan', {
    required: true,
    min: 5,
    max: 4000,
  });
  const fotoDokumentasi = checkDokumentasiDataUrl(v, body.fotoDokumentasi) ?? null;

  return v.result({
    ormasId,
    namaOrmas,
    userEmail,
    judulKegiatan: judulKegiatan || '',
    kategoriKegiatan,
    tanggalKegiatan: tanggalKegiatan || '',
    lokasi: lokasi || '',
    jumlahPeserta,
    penanggungJawab,
    deskripsi: deskripsi || '',
    fotoDokumentasi,
  });
}

export function validateUpdateKegiatanInput(body: Record<string, unknown>): ValidationOutcome<{
  id: string;
  judulKegiatan?: string;
  kategoriKegiatan?: string;
  tanggalKegiatan?: string;
  lokasi?: string;
  jumlahPeserta?: number;
  penanggungJawab?: string | null;
  deskripsi?: string;
  fotoDokumentasi?: string | null;
  status?: 'dilaporkan' | 'diterima' | 'perlu_perbaikan';
  catatanVerifikator?: string | null;
}> {
  const v = new ValidationCollector();
  const id = checkString(v, 'id', body.id, 'ID laporan kegiatan', { required: true, max: 80 });
  if (id && !SAFE_ID_REGEX.test(id)) v.addError('id', 'Format ID laporan tidak valid.');

  const judulKegiatan =
    body.judulKegiatan !== undefined
      ? checkString(v, 'judulKegiatan', body.judulKegiatan, 'Judul kegiatan', {
          required: true,
          min: 3,
          max: 200,
        }) || undefined
      : undefined;
  const kategoriKegiatan =
    body.kategoriKegiatan !== undefined
      ? checkEnum(
          v,
          'kategoriKegiatan',
          body.kategoriKegiatan,
          'Kategori kegiatan',
          KEGIATAN_CATEGORIES,
          { caseInsensitive: true }
        )
      : undefined;
  const tanggalKegiatan =
    body.tanggalKegiatan !== undefined
      ? checkCalendarDate(v, 'tanggalKegiatan', body.tanggalKegiatan, 'Tanggal kegiatan', {
          required: true,
        }) || undefined
      : undefined;
  const lokasi =
    body.lokasi !== undefined
      ? checkString(v, 'lokasi', body.lokasi, 'Lokasi pelaksanaan', {
          required: true,
          min: 2,
          max: 300,
        }) || undefined
      : undefined;
  const jumlahPeserta =
    body.jumlahPeserta !== undefined
      ? checkIntRange(v, 'jumlahPeserta', body.jumlahPeserta, 'Jumlah peserta', {
          min: 0,
          max: 100000,
          defaultVal: 0,
        })
      : undefined;
  const penanggungJawab =
    body.penanggungJawab !== undefined
      ? checkString(v, 'penanggungJawab', body.penanggungJawab, 'Penanggung jawab', {
          max: 150,
          allowDash: true,
        })
      : undefined;
  const deskripsi =
    body.deskripsi !== undefined
      ? checkString(v, 'deskripsi', body.deskripsi, 'Ringkasan kegiatan', {
          required: true,
          min: 5,
          max: 4000,
        }) || undefined
      : undefined;
  const fotoDokumentasi = checkDokumentasiDataUrl(v, body.fotoDokumentasi);
  const status =
    body.status !== undefined
      ? checkEnum(v, 'status', body.status, 'Status laporan', KEGIATAN_STATUSES, {
          required: true,
        })
      : undefined;
  const catatanVerifikator =
    body.catatanVerifikator !== undefined
      ? checkString(v, 'catatanVerifikator', body.catatanVerifikator, 'Catatan verifikator', {
          max: 1500,
        })
      : undefined;

  return v.result({
    id: id || '',
    judulKegiatan,
    kategoriKegiatan,
    tanggalKegiatan,
    lokasi,
    jumlahPeserta,
    penanggungJawab,
    deskripsi,
    fotoDokumentasi,
    status,
    catatanVerifikator,
  });
}
