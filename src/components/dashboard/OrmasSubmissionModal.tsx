'use client';

import React, { useEffect, useState } from 'react';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_ERROR,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_SELECT,
} from '@/components/dashboard/AppleModal';
import { MIMIKA_DISTRICTS } from '@/lib/menosidak';

export interface OrmasSubmissionPayload {
  id?: string;
  ormasId?: string;
  nomorTiket?: string;
  namaOrganisasi: string;
  namaSingkat?: string;
  jenisOrganisasi: string;
  distrik?: string;
  alamatKantor?: string;
  kodePos?: string;
  noTelepon?: string;
  telepon?: string;
  ketuaUmum?: string;
  pendaftar?: string;
  email?: string;
  emailResmi?: string;
  userId?: string;
  kategori?: string;
  catatan?: string;
  tanggalPengajuan?: string;
  jenisPengajuan?: string;
  status?: string;
}

export interface OrmasInitialData extends Partial<OrmasSubmissionPayload> {
  namaOrmas?: string;
  singkatan?: string;
  jenisOrmas?: string;
  alamatSekretariat?: string;
  alamat?: string;
  teleponKantor?: string;
}

interface OrmasSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newSubmission: OrmasSubmissionPayload) => void;
  initialData?: OrmasInitialData;
}

interface MasterJenisItem {
  kode: string;
  namaJenis: string;
  status: string;
}

const FALLBACK_JENIS_ORMAS = [
  'ORMAS',
  'FKUB',
  'Kepemudaan',
  'Keagamaan',
  'Kebudayaan & Adat',
  'Profesi',
  'Sosial Kemasyarakatan',
  'Lingkungan Hidup',
  'LSM',
] as const;

export default function OrmasSubmissionModal({
  isOpen,
  onClose,
  onSuccess,
  initialData,
}: OrmasSubmissionModalProps) {
  if (!isOpen) return null;

  const modalKey = initialData?.namaOrganisasi || initialData?.namaOrmas || 'new';
  return (
    <OrmasSubmissionModalInner
      key={modalKey}
      onClose={onClose}
      onSuccess={onSuccess}
      initialData={initialData}
    />
  );
}

function OrmasSubmissionModalInner({
  onClose,
  onSuccess,
  initialData,
}: Omit<OrmasSubmissionModalProps, 'isOpen'>) {
  const [formData, setFormData] = useState(() => ({
    namaOrganisasi: initialData?.namaOrganisasi || initialData?.namaOrmas || '',
    namaSingkat: initialData?.namaSingkat || initialData?.singkatan || '',
    jenisOrganisasi: initialData?.jenisOrganisasi || initialData?.jenisOrmas || '',
    ketuaUmum: initialData?.ketuaUmum || '',
    distrik: initialData?.distrik || 'Mimika Baru',
    alamatKantor:
      initialData?.alamatKantor || initialData?.alamatSekretariat || initialData?.alamat || '',
    kodePos: initialData?.kodePos || '',
    noTelepon: initialData?.noTelepon || initialData?.teleponKantor || initialData?.telepon || '',
  }));

  const [jenisOptions, setJenisOptions] = useState<string[]>([...FALLBACK_JENIS_ORMAS]);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/master/jenis-ormas', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json.success || !Array.isArray(json.data)) return;
        const activeNames = (json.data as MasterJenisItem[])
          .filter((item) => item.status !== 'nonaktif' && item.namaJenis)
          .map((item) => item.namaJenis.trim());
        if (activeNames.length > 0) {
          setJenisOptions(Array.from(new Set(activeNames)));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!formData.namaOrganisasi.trim()) {
      setErrorMessage('Nama Organisasi wajib diisi.');
      return;
    }

    if (!formData.jenisOrganisasi) {
      setErrorMessage('Silakan pilih Jenis Organisasi.');
      return;
    }

    let userEmail = '';
    let userId = '';
    let userName = '';
    if (typeof window !== 'undefined') {
      try {
        const rawUser = localStorage.getItem('kesbangpol_user');
        if (rawUser) {
          const parsed = JSON.parse(rawUser);
          userEmail = parsed.email || '';
          userId = parsed.id || '';
          userName = parsed.nama || '';
        }
      } catch {
        // Abaikan error membaca sesi
      }
    }

    if (!userEmail && !userId) {
      setErrorMessage('Sesi akun tidak ditemukan. Silakan masuk terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch('/api/pengajuan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          namaOrganisasi: formData.namaOrganisasi.trim(),
          namaSingkat: formData.namaSingkat.trim(),
          jenisOrganisasi: formData.jenisOrganisasi,
          ketuaUmum: formData.ketuaUmum.trim(),
          distrik: formData.distrik,
          alamatKantor: formData.alamatKantor.trim(),
          kodePos: formData.kodePos.trim() || '99910',
          noTelepon: formData.noTelepon.trim(),
          email: userEmail,
          emailResmi: userEmail,
          userId,
          pendaftar: userName || formData.ketuaUmum.trim() || formData.namaOrganisasi.trim(),
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json.message || 'Gagal menyimpan pendaftaran Ormas ke database.');
        return;
      }

      const dbPengajuan = json.data?.pengajuan;
      const dbOrmas = json.data?.ormas;
      const dbFormatted = json.data?.formatted;
      const finalTicket = dbFormatted?.nomorTiket || dbPengajuan?.nomorTiket || '-';

      const persistedEntry: OrmasSubmissionPayload = {
        id: dbPengajuan?.id || dbFormatted?.id,
        ormasId: dbOrmas?.id || dbFormatted?.ormasId,
        nomorTiket: finalTicket,
        namaOrganisasi: dbOrmas?.namaOrmas || formData.namaOrganisasi.trim(),
        namaSingkat: dbOrmas?.singkatan || formData.namaSingkat.trim(),
        jenisOrganisasi: dbOrmas?.jenisOrmas || formData.jenisOrganisasi,
        ketuaUmum: dbFormatted?.ketuaUmum !== '-' ? dbFormatted?.ketuaUmum : formData.ketuaUmum.trim(),
        distrik: dbOrmas?.distrik || formData.distrik,
        alamatKantor: dbOrmas?.alamatSekretariat ?? formData.alamatKantor.trim(),
        kodePos: dbOrmas?.kodePos || formData.kodePos.trim() || '99910',
        noTelepon: dbOrmas?.teleponKantor || formData.noTelepon.trim(),
        email: dbOrmas?.emailResmi || userEmail,
        emailResmi: dbOrmas?.emailResmi || userEmail,
        userId: dbOrmas?.userId || userId,
        pendaftar: dbFormatted?.pendaftar || userName,
        tanggalPengajuan:
          dbFormatted?.tanggalPengajuan ||
          new Date().toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        jenisPengajuan: dbPengajuan?.jenisPengajuan || 'Pendaftaran Baru SKT',
        status: dbPengajuan?.status || 'menunggu',
      };

      if (typeof window !== 'undefined') {
        try {
          const rawUser = localStorage.getItem('kesbangpol_user');
          if (rawUser) {
            const parsed = JSON.parse(rawUser);
            localStorage.setItem(
              'kesbangpol_user',
              JSON.stringify({
                ...parsed,
                ormasId: persistedEntry.ormasId || parsed.ormasId || null,
                ormasNama: persistedEntry.namaOrganisasi,
                singkatan: persistedEntry.namaSingkat || '',
                jenisOrmas: persistedEntry.jenisOrganisasi,
                alamat: persistedEntry.alamatKantor || '',
                nomorTiket: finalTicket,
                statusSkt: 'Menunggu Verifikasi',
              })
            );
            window.dispatchEvent(new Event('storage'));
          }
          window.dispatchEvent(new Event('siormas_submissions_updated'));
          window.dispatchEvent(new Event('siormas_notif_event'));
        } catch {
          // Abaikan error penyimpanan sesi
        }
      }

      onSuccess(persistedEntry);
      onClose();
    } catch {
      setErrorMessage('Gagal menghubungkan ke server database MySQL.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppleModal
      isOpen
      onClose={onClose}
      title="Daftarkan Organisasi"
      subtitle="Data dikirim langsung ke database Bakesbangpol Mimika atas akun Anda."
      maxWidth="md"
      asForm
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className={APPLE_MODAL_BTN_SECONDARY}
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={APPLE_MODAL_BTN_PRIMARY}
          >
            {isSubmitting ? 'Menyimpan...' : 'Kirim Pengajuan'}
          </button>
        </>
      }
    >
      {errorMessage && <div className={APPLE_MODAL_ERROR}>{errorMessage}</div>}

      <div>
        <label className={APPLE_MODAL_LABEL}>
          Nama Organisasi <span className="text-[#FF3B30]">*</span>
        </label>
        <input
          type="text"
          required
          value={formData.namaOrganisasi}
          onChange={(e) => setFormData({ ...formData, namaOrganisasi: e.target.value })}
          placeholder="Nama resmi organisasi kemasyarakatan"
          className={APPLE_MODAL_INPUT}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className={APPLE_MODAL_LABEL}>Nama Singkat</label>
          <input
            type="text"
            value={formData.namaSingkat}
            onChange={(e) => setFormData({ ...formData, namaSingkat: e.target.value })}
            placeholder="Contoh: FPK / KNPI"
            className={APPLE_MODAL_INPUT}
          />
        </div>

        <div>
          <label className={APPLE_MODAL_LABEL}>
            Jenis Organisasi <span className="text-[#FF3B30]">*</span>
          </label>
          <select
            required
            value={formData.jenisOrganisasi}
            onChange={(e) => setFormData({ ...formData, jenisOrganisasi: e.target.value })}
            className={APPLE_MODAL_SELECT}
          >
            <option value="">Pilih jenis</option>
            {formData.jenisOrganisasi && !jenisOptions.includes(formData.jenisOrganisasi) && (
              <option value={formData.jenisOrganisasi}>{formData.jenisOrganisasi}</option>
            )}
            {jenisOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={APPLE_MODAL_LABEL}>Nama Ketua Umum</label>
        <input
          type="text"
          value={formData.ketuaUmum}
          onChange={(e) => setFormData({ ...formData, ketuaUmum: e.target.value })}
          placeholder="Nama lengkap ketua organisasi (opsional)"
          className={APPLE_MODAL_INPUT}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className={APPLE_MODAL_LABEL}>Distrik (Kab. Mimika)</label>
          <select
            value={formData.distrik}
            onChange={(e) => setFormData({ ...formData, distrik: e.target.value })}
            className={APPLE_MODAL_SELECT}
          >
            {MIMIKA_DISTRICTS.map((d) => (
              <option key={d.name} value={d.name}>
                Distrik {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={APPLE_MODAL_LABEL}>Telepon</label>
          <input
            type="text"
            value={formData.noTelepon}
            onChange={(e) => setFormData({ ...formData, noTelepon: e.target.value })}
            placeholder="0812-xxxx-xxxx"
            className={APPLE_MODAL_INPUT}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="sm:col-span-2">
          <label className={APPLE_MODAL_LABEL}>Alamat Sekretariat</label>
          <input
            type="text"
            value={formData.alamatKantor}
            onChange={(e) => setFormData({ ...formData, alamatKantor: e.target.value })}
            placeholder="Jalan / Kelurahan / Kampung"
            className={APPLE_MODAL_INPUT}
          />
        </div>

        <div>
          <label className={APPLE_MODAL_LABEL}>Kode Pos</label>
          <input
            type="text"
            value={formData.kodePos}
            onChange={(e) => setFormData({ ...formData, kodePos: e.target.value })}
            placeholder="99910"
            className={`${APPLE_MODAL_INPUT} font-mono`}
          />
        </div>
      </div>
    </AppleModal>
  );
}
