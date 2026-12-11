import { OrmasSubmission, StatusPengajuan } from '@/types/dashboard';
import { OrmasSubmissionPayload } from '@/components/dashboard/OrmasSubmissionModal';

const STORAGE_EVENT = 'siormas_submissions_updated';

const isBrowser = typeof window !== 'undefined';

/**
 * Mengambil daftar pengajuan langsung dari database MySQL melalui API /api/pengajuan.
 */
export async function syncSubmissionsFromApi(): Promise<OrmasSubmission[]> {
  if (!isBrowser) return [];
  try {
    const res = await fetch('/api/pengajuan', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    const json = await res.json();
    if (json.success && Array.isArray(json.data)) {
      return json.data as OrmasSubmission[];
    }
  } catch (err) {
    console.warn('Gagal menyinkronkan pengajuan dari database:', err);
  }
  return [];
}

/**
 * Mencari satu pengajuan berdasarkan ID atau nomor registrasi / tiket langsung dari database MySQL.
 */
export async function fetchSubmissionByIdFromApi(id: string): Promise<OrmasSubmission | undefined> {
  const list = await syncSubmissionsFromApi();
  return list.find((sub) => sub.id === id || sub.nomorRegistrasi === id);
}

/**
 * Menambahkan pengajuan baru langsung ke database MySQL via /api/pengajuan.
 */
export async function addSubmissionFromPayload(
  payload: OrmasSubmissionPayload
): Promise<OrmasSubmission | null> {
  if (!isBrowser) return null;
  const res = await fetch('/api/pengajuan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    return null;
  }
  window.dispatchEvent(new Event(STORAGE_EVENT));
  return (data.data?.formatted as OrmasSubmission) || null;
}

/**
 * Memperbarui status verifikasi pengajuan langsung di database MySQL via PATCH /api/pengajuan.
 */
export async function updateSubmissionStatus(
  id: string,
  newStatus: StatusPengajuan,
  catatan?: string
): Promise<{ success: boolean; message?: string; nomorRegistrasi?: string }> {
  if (!isBrowser) return { success: false };
  try {
    const res = await fetch('/api/pengajuan', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: newStatus, catatan }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      window.dispatchEvent(new Event(STORAGE_EVENT));
      return {
        success: true,
        nomorRegistrasi: json.data?.nomorRegistrasi || undefined,
      };
    }
    return { success: false, message: json.message };
  } catch (err) {
    console.error('Gagal mengupdate status di database MySQL:', err);
    return { success: false, message: 'Gagal terhubung ke server database.' };
  }
}

/**
 * Subscribe untuk mendengarkan pembaruan daftar pengajuan lalu memuat ulang data dari API database.
 */
export function subscribeToSubmissions(callback: (submissions: OrmasSubmission[]) => void) {
  if (!isBrowser) return () => {};
  const handler = () => {
    void syncSubmissionsFromApi().then(callback);
  };
  window.addEventListener(STORAGE_EVENT, handler);
  return () => {
    window.removeEventListener(STORAGE_EVENT, handler);
  };
}
