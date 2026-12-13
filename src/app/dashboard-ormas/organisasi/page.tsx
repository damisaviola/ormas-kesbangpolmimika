'use client';

import React, { useState, useEffect } from 'react';
import TableBadge from '@/components/dashboard/TableBadge';
import OrmasSubmissionModal, { OrmasSubmissionPayload } from '@/components/dashboard/OrmasSubmissionModal';
import { compressDocument } from '@/utils/fileCompression';
import { validateClientUploadFile } from '@/lib/uploadLimits';
import {
  DEFAULT_JABATAN_OPTIONS,
  DEFAULT_JENIS_ORMAS_OPTIONS,
  fetchActiveJabatanOptions,
  fetchActiveJenisOrmasOptions,
  withCurrentOption,
} from '@/lib/masterOptions';
import {
  calculateUnifiedOrganisasiProgress,
  getDokumenStatusMeta,
  isImageDocument,
  resolveDokumenKey,
} from '@/lib/menosidak';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_INPUT,
  APPLE_MODAL_LABEL,
  APPLE_MODAL_SELECT,
} from '@/components/dashboard/AppleModal';

type OrganisasiTabId = 'status' | 'metadata' | 'dokumen' | 'surat' | 'pengurus' | 'anggota';

const APPLE_CARD_CLASS =
  'bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)]';
const APPLE_INNER_CARD_CLASS =
  'p-4 sm:p-5 rounded-2xl bg-[#F5F5F7]/75 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08]';

const ORGANISASI_TABS: ReadonlyArray<{ id: OrganisasiTabId; label: string }> = [
  { id: 'status', label: '1. Status' },
  { id: 'metadata', label: '2. Metadata' },
  { id: 'dokumen', label: '3. Dokumen' },
  { id: 'surat', label: '4. Surat' },
  { id: 'pengurus', label: '5. Pengurus' },
  { id: 'anggota', label: '6. Anggota' },
];

const METADATA_MEDIA_ITEMS = [
  {
    id: 'profil_metadata',
    title: 'Lampiran Metadata Organisasi',
    desc: 'Berkas profil singkat, struktur, atau brosur organisasi (PDF, JPG, atau PNG, maks. 5 MB).',
  },
] as const;

const DOKUMEN_ITEMS = [
  { id: 'logo', title: 'Logo Organisasi', desc: 'Logo resmi organisasi (PDF, JPG, atau PNG, maks. 5 MB).' },
  { id: 'foto', title: 'Foto Kantor', desc: 'Foto kantor sekretariat tampak depan beserta papan nama resmi.' },
  { id: 'akta', title: 'Akta Notaris', desc: 'Scan akta pendirian organisasi dari notaris (PDF, maks. 5 MB).' },
  { id: 'npwp', title: 'NPWP', desc: 'Scan NPWP atas nama organisasi (PDF, maks. 5 MB).' },
  { id: 'adart', title: 'AD / ART', desc: 'Anggaran Dasar dan Anggaran Rumah Tangga resmi organisasi.' },
  { id: 'program', title: 'Dokumen Program Kerja', desc: 'Rancangan program kerja organisasi 1–5 tahun.' },
  { id: 'kepemilikan', title: 'Dokumen Bukti Kepemilikan', desc: 'Bukti kepemilikan kantor atau surat kontrak / izin pakai sekretariat.' },
  { id: 'susunan', title: 'Dokumen Susunan Pengurus', desc: 'Surat Keputusan (SK) susunan pengurus sesuai AD / ART terbaru.' },
] as const;

const SURAT_ITEMS = [
  {
    id: 'permohonan',
    title: 'Surat Permohonan Pendaftaran',
    desc: 'Scan surat permohonan resmi yang ditandatangani pengurus (PDF, maks. 5 MB).',
    badge: 'Dokumen Utama',
  },
  {
    id: 'domisili',
    title: 'Surat Keterangan Domisili',
    desc: 'Surat keterangan domisili sekretariat dari Lurah / Kepala Kampung.',
    badge: 'PDF / JPG',
  },
  {
    id: 'formulir',
    title: 'Scan Formulir',
    desc: 'Formulir isian data organisasi yang ditandatangani Ketua & Sekretaris.',
    badge: 'PDF / JPG',
  },
  {
    id: 'pernyataan',
    title: 'Surat Pernyataan',
    desc: 'Surat pernyataan sesuai ketentuan Permendagri Nomor 57 Tahun 2017.',
    badge: 'PDF / JPG',
  },
  {
    id: 'keabsahan',
    title: 'Surat Keabsahan',
    desc: 'Dokumen keabsahan organisasi dalam format PDF (maks. 5 MB).',
    badge: 'PDF / JPG',
  },
  {
    id: 'pengantar',
    title: 'Surat Pengantar Keabsahan',
    desc: 'Surat pengantar keabsahan dari Bakesbangpol Provinsi / Kabupaten.',
    badge: 'PDF / JPG',
  },
  {
    id: 'kemenkumham',
    title: 'Surat Pengesahan Kemenkumham / Kemendagri',
    desc: 'SK pengesahan atau surat terdaftar Ormas dari Kemenkumham / Kemendagri.',
    badge: 'PDF / JPG',
  },
] as const;

interface LogItem {
  timestamp: string;
  aktivitas: string;
  pesan: string;
  oleh: string;
}

interface MemberItem {
  id: string | number;
  nama: string;
  nik?: string;
  jk: 'Laki-laki' | 'Perempuan';
  tempatLahir?: string;
  tanggalLahir: string;
  alamatDomisili?: string;
  golDarah?: string;
  nomorHp?: string;
  pekerjaan?: string;
  jabatan: string;
}

import { exportAnggotaPengurusToExcel, printReportPdf } from '@/utils/exportUtils';
import { createNotification } from '@/services/notificationService';

interface PengurusApiItem {
  id?: string | number;
  nama?: string;
  nik?: string;
  jk?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  golDarah?: string;
  telepon?: string;
  pekerjaan?: string;
  jabatan?: string;
}

interface DokumenApiItem {
  id?: string;
  namaDokumen?: string;
  namaFile?: string;
  fileUrl?: string;
  format?: string;
  statusUnggah?: string;
  catatanVerifikator?: string | null;
  deskripsi?: string;
  tanggalUnggah?: string;
}

function parseCompressionInfo(deskripsi?: string | null) {
  if (!deskripsi) return {};
  const match = deskripsi.match(/Dikompresi dari (.+?) menjadi (.+?) \(Hemat (.+?)\)/i);
  if (!match) return {};
  return {
    originalSizeFormatted: match[1],
    compressedSizeFormatted: match[2],
    ratio: match[3],
  };
}

export interface UploadedDocDetail {
  id?: string;
  namaDokumen: string;
  namaFile: string;
  fileUrl: string;
  format?: string;
  statusUnggah?: string;
  catatanVerifikator?: string | null;
  originalSizeFormatted?: string;
  compressedSizeFormatted?: string;
  ratio?: string;
  tanggalUnggah?: string;
  inDatabase?: boolean;
}

export default function OrmasOrganisasiPage() {
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [ormasId, setOrmasId] = useState<string>('');
  const [pengajuanId, setPengajuanId] = useState<string>('');
  const [nomorTiket, setNomorTiket] = useState<string>('');

  // Active Tab state for submitted view (6 tabs matching admin page)
  const [activeTab, setActiveTab] = useState<'status' | 'metadata' | 'dokumen' | 'surat' | 'pengurus' | 'anggota'>('status');

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Activity Log State
  const [logs, setLogs] = useState<LogItem[]>([]);

  // Active logged-in user state
  const [currentUser, setCurrentUser] = useState<{
    id?: string;
    nama?: string;
    email?: string;
    role?: string;
    ormasNama?: string;
    singkatan?: string;
    jenisOrmas?: string;
    nomorTiket?: string;
    statusSkt?: string;
  } | null>(null);

  // Tab 1 & Metadata Form State
  const [currentStatus, setCurrentStatus] = useState<string>('diajukan');
  const [metadata, setMetadata] = useState({
    namaOrmas: '',
    namaSingkat: '',
    jenisOrganisasi: 'Organisasi Kemasyarakatan',
    alamat: '',
    kodePos: '',
    telepon: '',
  });

  // Tab 5 Pengurus State
  const [ketuaNama, setKetuaNama] = useState('');
  const [sekretarisNama, setSekretarisNama] = useState('');
  const [bendaharaNama, setBendaharaNama] = useState('');

  // Tab 6 Member State & Form
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberJabatanFilter, setMemberJabatanFilter] = useState('all');
  const [editingMember, setEditingMember] = useState<MemberItem | null>(null);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [jenisOptions, setJenisOptions] = useState<string[]>([...DEFAULT_JENIS_ORMAS_OPTIONS]);
  const [jabatanOptions, setJabatanOptions] = useState<string[]>([...DEFAULT_JABATAN_OPTIONS]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchActiveJenisOrmasOptions(), fetchActiveJabatanOptions()]).then(
      ([jenisList, jabatanList]) => {
        if (!active) return;
        setJenisOptions(jenisList);
        setJabatanOptions(jabatanList);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    async function loadUserOrganization() {
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
        const activeUser = stored ? JSON.parse(stored) : null;
        if (activeUser) {
          setCurrentUser(activeUser);
        }

        const emailToSearch = activeUser?.email;
        const userIdToSearch = activeUser?.id;

        if (emailToSearch || userIdToSearch) {
          const params = new URLSearchParams();
          if (userIdToSearch) params.append('userId', userIdToSearch);
          if (emailToSearch) params.append('email', emailToSearch);

          const res = await fetch(`/api/pengajuan?${params.toString()}`, { cache: 'no-store' });
          const json = await res.json();
          if (json.success && Array.isArray(json.data) && json.data.length > 0) {
            const latest = json.data[0];
            const resolvedOrmasId = latest.ormasId || '';
            const resolvedPengajuanId = latest.id || '';
            setOrmasId(resolvedOrmasId);
            setPengajuanId(resolvedPengajuanId);
            setNomorTiket(latest.nomorRegistrasi || latest.nomorTiket || '');
            setMetadata({
              namaOrmas: latest.namaOrmas,
              namaSingkat: latest.singkatan || '',
              jenisOrganisasi: latest.jenisOrmas || 'ORMAS',
              alamat: latest.alamatSekretariat ?? latest.alamat ?? '',
              kodePos: latest.kodePos || '99910',
              telepon: latest.telepon || activeUser?.telepon || '',
            });
            setCurrentStatus(latest.status || 'menunggu');
            if (latest.ketuaUmum && latest.ketuaUmum !== '-') {
              setKetuaNama(latest.ketuaUmum);
            }
            setHasSubmitted(true);

            const actParams = new URLSearchParams();
            if (resolvedOrmasId) actParams.set('ormasId', resolvedOrmasId);
            else if (latest.namaOrmas) actParams.set('namaOrmas', latest.namaOrmas);
            if (actParams.toString()) {
              fetch(`/api/aktivitas?${actParams.toString()}`, { cache: 'no-store' })
                .then((r) => r.json())
                .then((actJson) => {
                  if (actJson.success && Array.isArray(actJson.data)) {
                    setLogs(actJson.data);
                  }
                })
                .catch(() => {});
            }
            return;
          }
        }

        setOrmasId('');
        setPengajuanId('');
        setNomorTiket('');
        setHasSubmitted(false);
        setMetadata({
          namaOrmas: '',
          namaSingkat: '',
          jenisOrganisasi: 'ORMAS',
          alamat: '',
          kodePos: '',
          telepon: '',
        });
        setCurrentStatus('belum_diajukan');
        setLogs([]);
      } catch (err) {
        console.error('Error fetching user organization:', err);
        setHasSubmitted(false);
      } finally {
        setIsInitialLoading(false);
      }
    }

    loadUserOrganization();
  }, []);

  // Muat anggota otomatis setelah organisasi pemohon terdeteksi
  useEffect(() => {
    if (!ormasId && !metadata.namaOrmas) return;

    let ignore = false;
    async function loadMembersFromDatabase() {
      try {
        const q = new URLSearchParams();
        if (ormasId) q.append('ormasId', ormasId);
        if (metadata.namaOrmas && metadata.namaOrmas !== 'Organisasi Baru') {
          q.append('namaOrmas', metadata.namaOrmas);
        }
        if (currentUser?.email) {
          q.append('userEmail', currentUser.email);
        }

        const res = await fetch(`/api/pengurus?${q.toString()}`, { cache: 'no-store' });
        const json = await res.json();
        if (!ignore && json.success && Array.isArray(json.data)) {
          const rows = json.data as PengurusApiItem[];
          const mappedMembers: MemberItem[] = rows.map((item, idx) => ({
            id: item.id || idx + 1,
            nama: item.nama || '',
            nik: item.nik,
            jk: item.jk === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
            tempatLahir: item.tempatLahir || '',
            tanggalLahir: item.tanggalLahir || '-',
            alamatDomisili: item.alamat || '',
            golDarah: item.golDarah || 'A',
            nomorHp: item.telepon || '',
            pekerjaan: item.pekerjaan || '',
            jabatan: item.jabatan || 'Anggota',
          }));
          setMembers(mappedMembers);

          const ketua = rows.find((p) => p.jabatan === 'Ketua' || p.jabatan === 'Ketua Umum');
          if (ketua && ketua.nama) setKetuaNama(ketua.nama);
          const sek = rows.find((p) => p.jabatan === 'Sekretaris' || p.jabatan === 'Sekretaris Umum');
          if (sek && sek.nama) setSekretarisNama(sek.nama);
          const ben = rows.find((p) => p.jabatan === 'Bendahara' || p.jabatan === 'Bendahara Umum');
          if (ben && ben.nama) setBendaharaNama(ben.nama);
        }
      } catch (err) {
        console.error('Error loading members from database:', err);
      } finally {
        if (!ignore) setIsLoadingMembers(false);
      }
    }

    void loadMembersFromDatabase();
    return () => {
      ignore = true;
    };
  }, [ormasId, metadata.namaOrmas, currentUser?.email]);

  // Listener URL query parameter (contoh: ?tab=anggota)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const validTabs: OrganisasiTabId[] = ['status', 'metadata', 'dokumen', 'surat', 'pengurus', 'anggota'];
    if (tabParam && validTabs.includes(tabParam as OrganisasiTabId)) {
      const timer = window.setTimeout(() => {
        setActiveTab(tabParam as OrganisasiTabId);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  // Document Uploads State (8 items)
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, boolean>>({});

  // Surat Items State (7 items)
  const [uploadedSurat, setUploadedSurat] = useState<Record<string, boolean>>({});

  // Uploaded Document Details (termasuk status kompresi & record database)
  const [docDetails, setDocDetails] = useState<Record<string, UploadedDocDetail>>({});

  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);

  // Ambil dokumen yang sudah tersimpan di database saat organisasi terdeteksi
  useEffect(() => {
    if (!ormasId && !metadata.namaOrmas) return;

    let ignore = false;
    async function loadDocumentsFromDatabase() {
      try {
        const docQuery = new URLSearchParams();
        if (ormasId) docQuery.set('ormasId', ormasId);
        if (metadata.namaOrmas) docQuery.set('namaOrmas', metadata.namaOrmas);
        if (currentUser?.email) docQuery.set('userEmail', currentUser.email);

        const res = await fetch(`/api/dokumen?${docQuery.toString()}`, { cache: 'no-store' });
        const json = await res.json();
        if (!ignore && json.success && Array.isArray(json.data)) {
          const docMap: Record<string, UploadedDocDetail> = {};
          const upDocs: Record<string, boolean> = {};
          const upSurat: Record<string, boolean> = {};

          (json.data as DokumenApiItem[]).forEach((item) => {
            if (!item.statusUnggah || item.statusUnggah === 'belum_unggah') return;
            const { key, isSurat } = resolveDokumenKey(item.namaDokumen);

            if (item.statusUnggah !== 'perlu_revisi') {
              if (isSurat) {
                upSurat[key] = true;
              } else {
                upDocs[key] = true;
              }
            }

            const docName = item.namaDokumen || key || 'Dokumen';
            const compInfo = parseCompressionInfo(item.deskripsi);

            docMap[key] = {
              id: item.id,
              namaDokumen: docName,
              namaFile: item.namaFile || `${docName}.pdf`,
              fileUrl: item.fileUrl || '',
              format: item.format,
              statusUnggah: item.statusUnggah,
              catatanVerifikator: item.catatanVerifikator || null,
              originalSizeFormatted: compInfo.originalSizeFormatted,
              compressedSizeFormatted: compInfo.compressedSizeFormatted,
              ratio: compInfo.ratio,
              tanggalUnggah: item.tanggalUnggah
                ? new Date(item.tanggalUnggah).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : undefined,
              inDatabase: true,
            };
          });

          setDocDetails(docMap);
          setUploadedDocs(upDocs);
          setUploadedSurat(upSurat);
        }
      } catch (err) {
        console.error('Error fetching documents from database:', err);
      }
    }

    void loadDocumentsFromDatabase();
    return () => {
      ignore = true;
    };
  }, [ormasId, metadata.namaOrmas, currentUser?.email]);

  // Helper mencatat log aktivitas pengguna ke state dan database API
  const logActivity = async (aktivitas: string, pesan: string) => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).replace(/\//g, '-');
    const timeStr = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const actor = metadata.namaOrmas || currentUser?.nama || 'Pemohon Ormas';
    const newLogItem: LogItem = {
      timestamp: `${dateStr} ${timeStr}`,
      aktivitas,
      pesan,
      oleh: actor,
    };

    setLogs((prev) => [newLogItem, ...prev]);

    try {
      await fetch('/api/aktivitas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ormasId: ormasId || null,
          pengajuanId: pengajuanId || null,
          namaOrmas: metadata.namaOrmas || null,
          userEmail: currentUser?.email || null,
          aktivitas,
          pesan,
          oleh: actor,
        }),
      });
    } catch (err) {
      console.error('Failed to persist activity log:', err);
    }
  };

  // Handler Unggah & Kompresi Dokumen ke Database API
  const handleFileUpload = async (
    docId: string,
    title: string,
    rawFile: File,
    isSurat: boolean = false
  ) => {
    const validation = validateClientUploadFile(rawFile, 'pdf-or-image');
    if (!validation.ok) {
      showToast(validation.error);
      return;
    }

    try {
      setUploadingDocId(docId);
      showToast(`Mengompresi & Mengunggah ${title}...`);

      const compResult = await compressDocument(rawFile, { preset: 'document' });

      const formData = new FormData();
      formData.append('file', compResult.file);
      formData.append('docId', docId);
      formData.append('title', title);
      formData.append('originalSize', String(compResult.originalSize));
      if (ormasId) formData.append('ormasId', ormasId);
      if (pengajuanId) formData.append('pengajuanId', pengajuanId);
      formData.append('namaOrmas', metadata.namaOrmas);
      formData.append('actorName', metadata.namaOrmas || currentUser?.nama || 'Pemohon Ormas');
      if (currentUser?.email) {
        formData.append('userEmail', currentUser.email);
      }

      const res = await fetch('/api/dokumen/upload', {
        method: 'POST',
        body: formData,
      });

      const resJson = await res.json();

      if (resJson.success) {
        const nowStr = new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

        const nextDocDetail: UploadedDocDetail = {
          id: resJson.data?.id || `DOC-${Date.now().toString().slice(-6)}`,
          namaDokumen: title,
          namaFile: resJson.data?.namaFile || compResult.file.name,
          fileUrl: resJson.data?.fileUrl || '',
          format: resJson.data?.format || compResult.file.name.split('.').pop()?.toUpperCase(),
          statusUnggah: 'sudah_unggah',
          catatanVerifikator: null,
          originalSizeFormatted: resJson.data?.originalSizeFormatted || compResult.originalSizeFormatted,
          compressedSizeFormatted: resJson.data?.compressedSizeFormatted || compResult.compressedSizeFormatted,
          ratio: resJson.data?.ratio || `${compResult.ratio}%`,
          tanggalUnggah: nowStr,
          inDatabase: true,
        };

        if (isSurat) {
          setUploadedSurat((prev) => ({ ...prev, [docId]: true }));
        } else {
          setUploadedDocs((prev) => ({ ...prev, [docId]: true }));
        }
        setDocDetails((prev) => ({ ...prev, [docId]: nextDocDetail }));

        if (resJson.activityLog) {
          setLogs((prev) => [resJson.activityLog as LogItem, ...prev]);
        }

        createNotification({
          title: `Unggahan Berkas: ${title}`,
          message: `Ormas ${metadata.namaOrmas || 'Pemohon'} telah mengunggah berkas "${title}" untuk diverifikasi.`,
          type: 'info',
          category: 'dokumen',
          sender: metadata.namaOrmas || currentUser?.nama || 'Pemohon Ormas',
          recipientRole: 'admin',
          targetOrmas: metadata.namaOrmas,
          link: pengajuanId ? `/dashboard/pengajuan/${pengajuanId}` : '/dashboard/pengajuan',
        });

        showToast(`${title} berhasil disimpan ke database.`);
      } else {
        showToast(`Gagal mengunggah: ${resJson.message || resJson.error || 'Kesalahan server'}`);
      }
    } catch (err: unknown) {
      console.error('Error uploading file:', err);
      showToast('Terjadi kesalahan saat mengompresi/mengunggah dokumen');
    } finally {
      setUploadingDocId(null);
    }
  };

  // Handler Hapus Berkas dari Database API
  const handleDeleteDocument = async (docId: string, title: string, isSurat: boolean = false) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus berkas "${title}"?`)) {
      return;
    }
    try {
      const existingDetail = docDetails[docId];
      const res = await fetch('/api/dokumen', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docId: existingDetail?.id,
          namaDokumen: title,
          ormasId: ormasId || undefined,
          pengajuanId: pengajuanId || undefined,
          namaOrmas: metadata.namaOrmas,
          actorName: metadata.namaOrmas || currentUser?.nama || 'Pemohon Ormas',
          userEmail: currentUser?.email,
        }),
      });
      const json = await res.json();
      if (json.success) {
        if (isSurat) {
          setUploadedSurat((prev) => ({ ...prev, [docId]: false }));
        } else {
          setUploadedDocs((prev) => ({ ...prev, [docId]: false }));
        }
        setDocDetails((prev) => {
          const next = { ...prev };
          delete next[docId];
          return next;
        });

        if (json.activityLog) {
          setLogs((prev) => [json.activityLog as LogItem, ...prev]);
        }
        showToast(`Berkas "${title}" berhasil dihapus.`);
      } else {
        showToast(`Gagal menghapus berkas: ${json.message || json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error deleting document:', err);
      showToast('Terjadi kesalahan saat menghapus dokumen');
    }
  };

  // Sinkronkan progres kelengkapan menggunakan single source of truth (25 item checklist)
  const completeness = calculateUnifiedOrganisasiProgress({
    namaOrmas: metadata.namaOrmas,
    singkatan: metadata.namaSingkat,
    jenisOrmas: metadata.jenisOrganisasi,
    alamatSekretariat: metadata.alamat,
    kodePos: metadata.kodePos,
    telepon: metadata.telepon,
    dokumen: Object.values(docDetails),
    activeDocKeys: Object.entries(uploadedDocs)
      .filter(([k, ok]) => Boolean(ok) && docDetails[k]?.statusUnggah !== 'perlu_revisi')
      .map(([k]) => k),
    activeSuratKeys: Object.entries(uploadedSurat)
      .filter(([k, ok]) => Boolean(ok) && docDetails[k]?.statusUnggah !== 'perlu_revisi')
      .map(([k]) => k),
    hasKetua: Boolean(ketuaNama.trim()),
    hasSekretaris: Boolean(sekretarisNama.trim()),
    hasBendahara: Boolean(bendaharaNama.trim()),
    totalPengurus: members.length,
  });
  const currentCompleteness = completeness.percentage;

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/ormas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ormasId: ormasId || undefined,
          userEmail: currentUser?.email,
          namaOrmas: metadata.namaOrmas,
          namaSingkat: metadata.namaSingkat,
          jenisOrganisasi: metadata.jenisOrganisasi,
          alamat: metadata.alamat,
          kodePos: metadata.kodePos,
          telepon: metadata.telepon,
        }),
      });
      const json = await res.json();
      if (json.success) {
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('kesbangpol_user');
            if (raw) {
              const parsed = JSON.parse(raw);
              localStorage.setItem(
                'kesbangpol_user',
                JSON.stringify({
                  ...parsed,
                  ormasNama: metadata.namaOrmas,
                  singkatan: metadata.namaSingkat,
                  jenisOrmas: metadata.jenisOrganisasi,
                  alamat: metadata.alamat,
                })
              );
              window.dispatchEvent(new Event('storage'));
            }
          } catch {
            // Abaikan
          }
        }
        logActivity(
          'Pembaruan Identitas & Metadata',
          `Informasi profil organisasi (${metadata.namaOrmas || 'Ormas'}) berhasil disimpan.`
        );
        showToast('Metadata organisasi berhasil diperbarui!');
      } else {
        showToast(`Gagal menyimpan metadata: ${json.message || json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error updating metadata:', err);
      showToast('Terjadi kesalahan jaringan saat menyimpan metadata.');
    }
  };

  const [newMember, setNewMember] = useState({
    nama: '',
    nik: '',
    jk: 'Laki-laki' as 'Laki-laki' | 'Perempuan',
    tempatLahir: '',
    tanggalLahir: '',
    alamatDomisili: '',
    golDarah: 'A',
    nomorHp: '',
    pekerjaan: '',
    jabatan: 'Anggota',
  });

  // Handler Tambah Anggota Baru ke Database MySQL
  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMember.nama.trim()) {
      showToast('Nama lengkap anggota wajib diisi!');
      return;
    }

    try {
      const res = await fetch('/api/pengurus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ormasId: ormasId || undefined,
          namaOrmas: metadata.namaOrmas,
          userEmail: currentUser?.email,
          nama: newMember.nama.trim(),
          nik: newMember.nik.trim(),
          jabatan: newMember.jabatan || 'Anggota',
          telepon: newMember.nomorHp || '-',
          email: currentUser?.email || '',
          alamat: newMember.alamatDomisili || '-',
          jk: newMember.jk,
          tempatLahir: newMember.tempatLahir,
          tanggalLahir: newMember.tanggalLahir || '-',
          golDarah: newMember.golDarah || 'A',
          pekerjaan: newMember.pekerjaan,
          actorName: currentUser?.nama || metadata.namaOrmas,
        }),
      });
      const json = await res.json();
      if (json.success) {
        const newObj: MemberItem = {
          id: json.data?.id || `MBR-${Date.now().toString().slice(-6)}`,
          nama: newMember.nama.trim(),
          nik: newMember.nik.trim(),
          jk: newMember.jk,
          tempatLahir: newMember.tempatLahir,
          tanggalLahir: newMember.tanggalLahir || '-',
          alamatDomisili: newMember.alamatDomisili || '-',
          golDarah: newMember.golDarah || 'A',
          nomorHp: newMember.nomorHp || '-',
          pekerjaan: newMember.pekerjaan || '',
          jabatan: newMember.jabatan || 'Anggota',
        };
        setMembers((prev) => [...prev, newObj]);

        const jabLower = newObj.jabatan.toLowerCase();
        if (jabLower === 'ketua' || jabLower === 'ketua umum') setKetuaNama(newObj.nama);
        else if (jabLower === 'sekretaris' || jabLower === 'sekretaris umum') setSekretarisNama(newObj.nama);
        else if (jabLower === 'bendahara' || jabLower === 'bendahara umum') setBendaharaNama(newObj.nama);

        setNewMember({
          nama: '',
          nik: '',
          jk: 'Laki-laki',
          tempatLahir: '',
          tanggalLahir: '',
          alamatDomisili: '',
          golDarah: 'A',
          nomorHp: '',
          pekerjaan: '',
          jabatan: 'Anggota',
        });

        logActivity(
          'Tambah Anggota / Pengurus',
          `Menambahkan ${newObj.nama} (${newObj.jabatan}) ke daftar keanggotaan.`
        );

        createNotification({
          title: `Pendaftaran Anggota: ${metadata.namaOrmas || 'Ormas'}`,
          message: `Ormas ${metadata.namaOrmas || 'Pemohon'} telah mendaftarkan anggota baru "${newObj.nama}" (${newObj.jabatan}).`,
          type: 'info',
          category: 'anggota',
          sender: metadata.namaOrmas || currentUser?.nama || 'Pemohon Ormas',
          recipientRole: 'admin',
          targetOrmas: metadata.namaOrmas,
          link: '/dashboard/pengajuan',
        });

        showToast('Data anggota berhasil disimpan.');
      } else {
        showToast(`Gagal menambah anggota: ${json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error saving member:', err);
      showToast('Terjadi kesalahan jaringan saat menyimpan data anggota.');
    }
  };

  // Handler Perbarui Anggota (Edit)
  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || !editingMember.nama.trim()) return;

    try {
      const res = await fetch('/api/pengurus', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingMember.id,
          nama: editingMember.nama.trim(),
          nik: editingMember.nik?.trim(),
          jabatan: editingMember.jabatan,
          telepon: editingMember.nomorHp || '-',
          alamat: editingMember.alamatDomisili || '-',
          jk: editingMember.jk,
          tempatLahir: editingMember.tempatLahir,
          tanggalLahir: editingMember.tanggalLahir,
          golDarah: editingMember.golDarah,
          pekerjaan: editingMember.pekerjaan,
          actorName: currentUser?.nama || metadata.namaOrmas,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setMembers((prev) => prev.map((m) => (m.id === editingMember.id ? editingMember : m)));
        setEditingMember(null);
        showToast('Data anggota berhasil diperbarui.');
      } else {
        showToast(`Gagal memperbarui anggota: ${json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error updating member:', err);
      showToast('Terjadi kesalahan jaringan saat memperbarui anggota.');
    }
  };

  // Handler Hapus Anggota
  const handleDeleteMember = async (memberId: string | number) => {
    const target = members.find((m) => m.id === memberId);
    if (!confirm(`Apakah Anda yakin ingin menghapus anggota "${target?.nama || 'Anggota'}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/pengurus?id=${memberId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: memberId,
          actorName: currentUser?.nama || metadata.namaOrmas,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setMembers((prev) => prev.filter((m) => m.id !== memberId));
        showToast(`Anggota "${target?.nama}" berhasil dihapus.`);
      } else {
        showToast(`Gagal menghapus anggota: ${json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error deleting member:', err);
      showToast('Terjadi kesalahan jaringan saat menghapus anggota.');
    }
  };

  // Handler Simpan Data Pengurus (Ketua, Sekretaris, Bendahara)
  const handleSavePengurus = async (jabatan: string, nama: string) => {
    if (!nama.trim()) {
      showToast(`Nama ${jabatan} wajib diisi!`);
      return;
    }

    const trimmed = nama.trim();
    const jabLower = jabatan.toLowerCase();
    const existing = members.find((m) => m.jabatan.toLowerCase() === jabLower);

    try {
      const res = await fetch('/api/pengurus', {
        method: existing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          existing
            ? {
                id: existing.id,
                nama: trimmed,
                jabatan,
                actorName: currentUser?.nama || metadata.namaOrmas,
              }
            : {
                ormasId: ormasId || undefined,
                namaOrmas: metadata.namaOrmas,
                userEmail: currentUser?.email,
                nama: trimmed,
                jabatan,
                actorName: currentUser?.nama || metadata.namaOrmas,
              }
        ),
      });
      const json = await res.json();
      if (json.success) {
        if (existing) {
          setMembers((prev) => prev.map((m) => (m.id === existing.id ? { ...m, nama: trimmed } : m)));
        } else {
          setMembers((prev) => [
            ...prev,
            {
              id: json.data?.id || `PGR-${Date.now().toString().slice(-6)}`,
              nama: trimmed,
              nik: '',
              jk: 'Laki-laki',
              tanggalLahir: '-',
              jabatan,
            },
          ]);
        }

        if (jabLower.includes('ketua')) setKetuaNama(trimmed);
        else if (jabLower.includes('sekretaris')) setSekretarisNama(trimmed);
        else if (jabLower.includes('bendahara')) setBendaharaNama(trimmed);

        logActivity(`Simpan Pengurus ${jabatan}`, `Pengurus ${jabatan} (${trimmed}) berhasil diperbarui.`);
        showToast(`Data ${jabatan} berhasil disimpan.`);
      } else {
        showToast(`Gagal menyimpan pengurus: ${json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error saving pengurus:', err);
      showToast('Terjadi kesalahan jaringan saat menyimpan data pengurus.');
    }
  };

  // Handler Ekspor Excel Daftar Pengurus & Anggota
  const handleExportMembersExcel = () => {
    exportAnggotaPengurusToExcel(
      metadata.namaOrmas || 'Ormas',
      sortedMembers.map((m) => ({
        nama: m.nama,
        nik: m.nik || '-',
        jabatan: m.jabatan,
        jk: m.jk,
        tempatLahir: m.tempatLahir || '-',
        tanggalLahir: m.tanggalLahir,
        alamatDomisili: m.alamatDomisili || '-',
        golDarah: m.golDarah || '-',
        nomorHp: m.nomorHp || '-',
        pekerjaan: m.pekerjaan || '-',
      })),
      {
        singkatan: metadata.namaSingkat || undefined,
        filenamePrefix: 'Daftar_Pengurus_dan_Anggota',
      }
    );
  };

  // Handler Cetak PDF Daftar Anggota Resmi
  const handlePrintMembersPdf = () => {
    const headers = ['Nama Lengkap', 'NIK', 'Jabatan', 'JK', 'TTL', 'Alamat', 'Kontak'];
    const rows = sortedMembers.map((m) => [
      m.nama,
      m.nik || '-',
      m.jabatan,
      m.jk,
      m.tempatLahir ? `${m.tempatLahir}, ${m.tanggalLahir}` : m.tanggalLahir,
      m.alamatDomisili || '-',
      m.nomorHp || '-',
    ]);

    printReportPdf({
      title: `DAFTAR ANGGOTA & PENGURUS - ${metadata.namaOrmas || 'ORGANISASI'}`,
      subtitle: `Register Keanggotaan Resmi Organisasi Kemasyarakatan Kabupaten Mimika`,
      headers,
      rows,
      keteranganFilter: `Total Anggota: ${sortedMembers.length} Orang`,
      orientation: 'landscape',
    });
  };

  // Anggota sorting state
  const [memberSortField, setMemberSortField] = useState<keyof MemberItem>('nama');
  const [memberSortOrder, setMemberSortOrder] = useState<'asc' | 'desc'>('asc');

  const handleMemberSort = (field: keyof MemberItem) => {
    if (memberSortField === field) {
      setMemberSortOrder(memberSortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setMemberSortField(field);
      setMemberSortOrder('asc');
    }
  };

  const filteredMembers = members.filter((m) => {
    const query = memberSearch.toLowerCase();
    const matchesSearch =
      m.nama.toLowerCase().includes(query) ||
      (m.nik && m.nik.includes(query)) ||
      (m.pekerjaan && m.pekerjaan.toLowerCase().includes(query)) ||
      (m.alamatDomisili && m.alamatDomisili.toLowerCase().includes(query));

    const matchesJabatan =
      memberJabatanFilter === 'all' ||
      m.jabatan.toLowerCase() === memberJabatanFilter.toLowerCase();

    return matchesSearch && matchesJabatan;
  });

  const sortedMembers = [...filteredMembers].sort((a, b) => {
    let valA = (a[memberSortField] || '') as string;
    let valB = (b[memberSortField] || '') as string;
    if (typeof valA === 'string') valA = valA.toLowerCase();
    if (typeof valB === 'string') valB = valB.toLowerCase();
    if (valA < valB) return memberSortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return memberSortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const [memberPage, setMemberPage] = useState(1);
  const [membersPerPage, setMembersPerPage] = useState(10);
  const totalMemberPages = Math.ceil(sortedMembers.length / membersPerPage) || 1;
  const paginatedMembers = sortedMembers.slice(
    (memberPage - 1) * membersPerPage,
    memberPage * membersPerPage
  );


  const handleModalSubmitSuccess = (newSub: OrmasSubmissionPayload) => {
    const newOrmasId = newSub.ormasId || '';
    const newPengajuanId = newSub.id || '';
    const newTiket = newSub.nomorTiket || '';

    setOrmasId(newOrmasId);
    setPengajuanId(newPengajuanId);
    setNomorTiket(newTiket);
    setMetadata({
      namaOrmas: newSub.namaOrganisasi || '',
      namaSingkat: newSub.namaSingkat || '',
      jenisOrganisasi: newSub.jenisOrganisasi || 'ORMAS',
      alamat: newSub.alamatKantor || '',
      kodePos: newSub.kodePos || '99910',
      telepon: newSub.noTelepon || '',
    });
    setMembers([]);
    setUploadedDocs({});
    setUploadedSurat({});
    setDocDetails({});
    setKetuaNama(newSub.ketuaUmum || '');
    setSekretarisNama('');
    setBendaharaNama('');
    setCurrentStatus(newSub.status || 'menunggu');
    setHasSubmitted(true);

    const actParams = new URLSearchParams();
    if (newOrmasId) actParams.set('ormasId', newOrmasId);
    else if (newSub.namaOrganisasi) actParams.set('namaOrmas', newSub.namaOrganisasi);
    if (actParams.toString()) {
      fetch(`/api/aktivitas?${actParams.toString()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((actJson) => {
          if (actJson.success && Array.isArray(actJson.data)) {
            setLogs(actJson.data);
          }
        })
        .catch(() => {});
    }

    showToast(`Pengajuan "${newSub.namaOrganisasi}" (${newTiket}) tersimpan di database Bakesbangpol Mimika.`);
  };

  const renderTabIcon = (tabId: OrganisasiTabId) => {
    switch (tabId) {
      case 'status':
        return (
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
        );
      case 'metadata':
        return (
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'dokumen':
        return (
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        );
      case 'surat':
        return (
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        );
      case 'pengurus':
        return (
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        );
      case 'anggota':
        return (
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
        );
    }
  };

  const renderUploadCard = (
    item: { id: string; title: string; desc: string; badge?: string },
    isSurat: boolean
  ) => {
    const isUploaded = isSurat ? uploadedSurat[item.id] : uploadedDocs[item.id];
    const isUploading = uploadingDocId === item.id;
    const detail = docDetails[item.id];
    const docStatusMeta = getDokumenStatusMeta(detail?.statusUnggah || (isUploaded ? 'sudah_unggah' : 'belum_unggah'));

    return (
      <div
        key={item.id}
        className={`${APPLE_INNER_CARD_CLASS} flex flex-col justify-between gap-3.5`}
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white leading-snug">
              {item.title}
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                docStatusMeta.status === 'terverifikasi'
                  ? 'bg-[#34C759]/12 text-[#1D8337] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                  : docStatusMeta.status === 'perlu_revisi'
                  ? 'bg-[#FF3B30]/12 text-[#D70015] dark:bg-[#FF453A]/15 dark:text-[#FF6961]'
                  : docStatusMeta.status === 'sudah_unggah'
                  ? 'bg-[#FF9F0A]/14 text-[#B26A00] dark:bg-[#FF9F0A]/20 dark:text-[#FFB340]'
                  : item.badge === 'Dokumen Utama'
                  ? 'bg-[#FF9F0A]/14 text-[#B26A00] dark:bg-[#FF9F0A]/20 dark:text-[#FFB340]'
                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              {isUploaded ? docStatusMeta.label : item.badge || 'PDF / JPG'}
            </span>
          </div>

          <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
            {item.desc}
          </p>

          {isUploaded && detail && (
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] text-[11px]">
              {detail.fileUrl && isImageDocument(detail.format, detail.namaFile) && (
                <a
                  href={detail.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-lg overflow-hidden bg-[#F5F5F7] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] shrink-0"
                  title="Lihat gambar ukuran penuh"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={detail.fileUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </a>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {detail.namaFile}
                </p>
                <p className="text-[#86868B] dark:text-[#98989D] tabular-nums mt-0.5">
                  {detail.originalSizeFormatted && detail.compressedSizeFormatted ? (
                    <>
                      <span className="line-through opacity-75">{detail.originalSizeFormatted}</span>{' '}
                      &rarr;{' '}
                      <span className="font-medium text-[#1D8337] dark:text-[#30D158]">
                        {detail.compressedSizeFormatted}
                      </span>
                      {detail.ratio ? ` (Hemat ${detail.ratio})` : ''}
                    </>
                  ) : (
                    detail.compressedSizeFormatted || 'Tersimpan di database'
                  )}
                </p>
                {detail.catatanVerifikator && (
                  <p className="text-[10.5px] text-[#0071E3] dark:text-[#0A84FF] mt-1">
                    Catatan Verifikator: {detail.catatanVerifikator}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
          <div className="flex items-center gap-1.5">
            {isUploaded && (
              <>
                {detail?.fileUrl && (
                  <a
                    href={detail.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 text-[11px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.1] rounded-full transition-colors"
                  >
                    Lihat
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteDocument(item.id, item.title, isSurat)}
                  className="px-3 py-1.5 text-[11px] font-medium text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/10 hover:bg-[#FF3B30]/15 rounded-full transition-colors cursor-pointer"
                >
                  Hapus
                </button>
              </>
            )}
          </div>

          <label
            className={`px-4 py-1.5 text-[11px] font-medium rounded-full transition-colors cursor-pointer inline-flex items-center gap-1.5 ml-auto ${
              isUploaded
                ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] dark:hover:bg-white/[0.1]'
                : 'bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2094FF] text-white'
            }`}
          >
            <span>
              {isUploading ? 'Mengompresi...' : isUploaded ? 'Ganti Berkas' : 'Unggah'}
            </span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              disabled={isUploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  handleFileUpload(item.id, item.title, file, isSurat);
                }
                e.target.value = '';
              }}
              className="hidden"
            />
          </label>
        </div>
      </div>
    );
  };

  const progressBarColor =
    currentCompleteness >= 80
      ? 'bg-[#34C759]'
      : currentCompleteness >= 50
      ? 'bg-[#FF9F0A]'
      : 'bg-[#FF3B30]';

  // =========================================================================
  // LOADING STATE (Mencegah tampilan kosong berkedip sebelum data DB dimuat)
  // =========================================================================
  if (isInitialLoading) {
    return (
      <div className="space-y-5 w-full pb-10 animate-pulse">
        <div className="h-8 w-52 rounded-xl bg-black/[0.06] dark:bg-white/[0.08]" />
        <div className="h-32 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08]" />
        <div className="h-44 rounded-2xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08]" />
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: INITIAL EMPTY STATE (Belum Diajukan)
  // =========================================================================
  if (!hasSubmitted) {
    return (
      <div className="space-y-5 w-full pb-10">
        {toastMessage && (
          <div className="fixed top-20 right-4 sm:right-6 z-[100] px-4 py-2.5 rounded-full bg-[#1D1D1F] dark:bg-[#2C2C2E] text-white shadow-[0_8px_24px_rgba(0,0,0,0.2)] border border-white/[0.08] text-[12px] font-medium flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#34C759] shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight font-heading">
            Organisasi
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Ajukan legalitas organisasi dan pantau progres verifikasi Kesbangpol Mimika.
          </p>
        </div>

        <div className={APPLE_CARD_CLASS}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
                Belum Ada Pengajuan Organisasi
              </h2>
              <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] max-w-xl leading-relaxed">
                Lengkapi profil singkat organisasi Anda untuk memulai pengunggahan berkas dan pendaftaran resmi di Bakesbangpol Mimika.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto shrink-0`}
            >
              Ajukan Organisasi
            </button>
          </div>
        </div>

        <div className={APPLE_CARD_CLASS}>
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white">
              Log Aktivitas
            </h2>
            <span className="text-[12px] text-[#86868B] dark:text-[#98989D]">
              {logs.length} entri
            </span>
          </div>
          <div className="p-4 rounded-xl bg-[#F5F5F7]/80 dark:bg-white/[0.04] text-[12px] text-[#6E6E73] dark:text-[#98989D]">
            Belum ada riwayat aktivitas.
          </div>
        </div>

        <OrmasSubmissionModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleModalSubmitSuccess}
          initialData={metadata}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: SUBMITTED STATE
  // =========================================================================
  return (
    <div className="space-y-5 w-full pb-10">
      {toastMessage && (
        <div className="fixed top-20 right-4 sm:right-6 z-[100] px-4 py-2.5 rounded-full bg-[#1D1D1F] dark:bg-[#2C2C2E] text-white shadow-[0_8px_24px_rgba(0,0,0,0.2)] border border-white/[0.08] text-[12px] font-medium flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D]">
            Portal Organisasi Kemasyarakatan
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] font-medium bg-black/[0.04] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]" />
            <span>1 Akun · 1 Organisasi Terdaftar</span>
          </span>
        </div>
      </div>

      {/* Ringkasan Organisasi */}
      <div className={APPLE_CARD_CLASS}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <TableBadge status={currentStatus} />
              {nomorTiket && (
                <span className="text-[11px] font-mono text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 px-2.5 py-0.5 rounded-full">
                  {nomorTiket}
                </span>
              )}
              {currentUser?.email && (
                <span className="text-[12px] text-[#86868B] dark:text-[#98989D]">
                  {currentUser.email}
                </span>
              )}
            </div>
            <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight font-heading truncate">
              {metadata.namaOrmas}{' '}
              {metadata.namaSingkat && (
                <span className="text-[16px] font-normal text-[#86868B] dark:text-[#98989D]">
                  ({metadata.namaSingkat})
                </span>
              )}
            </h1>
          </div>

          <div className="bg-[#F5F5F7] dark:bg-white/[0.06] px-4 py-3 rounded-2xl shrink-0 w-full sm:w-auto sm:min-w-[230px]">
            <div className="flex items-center justify-between gap-3 mb-1.5">
              <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                Kelengkapan Data
              </span>
              <span className="text-[12px] font-semibold text-[#1D1D1F] dark:text-white tabular-nums">
                {currentCompleteness}% ({completeness.completed}/{completeness.total})
              </span>
            </div>
            <div className="w-full h-1.5 bg-black/[0.07] dark:bg-white/[0.1] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                style={{ width: `${currentCompleteness}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Log Aktivitas */}
      <div className={APPLE_CARD_CLASS}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white">
              Log Aktivitas
            </h2>
            <p className="text-[12px] text-[#86868B] dark:text-[#98989D]">
              Riwayat terbaru pembaruan data organisasi
            </p>
          </div>
          <span className="px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] rounded-full tabular-nums">
            {logs.length} entri
          </span>
        </div>

        <div className="overflow-x-auto max-h-56 overflow-y-auto scrollbar-thin">
          <table className="w-full text-left text-[12px] text-[#6E6E73] dark:text-[#98989D] min-w-[520px]">
            <thead className="sticky top-0 bg-white dark:bg-[#1C1C1E] text-[#86868B] font-medium text-[11px] uppercase tracking-[0.04em] border-b border-black/[0.05] dark:border-white/[0.07]">
              <tr>
                <th className="py-2.5 pr-4 w-40">Waktu</th>
                <th className="py-2.5 px-3">Aktivitas</th>
                <th className="py-2.5 px-3">Keterangan</th>
                <th className="py-2.5 pl-3 text-right">Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.06]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[#86868B]">
                    Belum ada aktivitas tercatat.
                  </td>
                </tr>
              ) : (
                logs.map((log, i) => (
                  <tr key={i} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-[#86868B] whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#1D1D1F] dark:text-white whitespace-nowrap">
                      {log.aktivitas}
                    </td>
                    <td className="py-2.5 px-3">{log.pesan}</td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {log.oleh}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Segmented Control (6 Tabs) */}
      <div className="bg-[#E8E8ED]/80 dark:bg-white/[0.06] rounded-2xl p-1.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1">
          {ORGANISASI_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-[12px] transition-all text-center min-w-0 cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] font-semibold'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white font-medium'
                }`}
              >
                {renderTabIcon(tab.id)}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: STATUS                                                             */}
      {/* ========================================================================= */}
      {activeTab === 'status' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          <div className={`${APPLE_CARD_CLASS} flex flex-col justify-between space-y-5`}>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  Identitas Ringkas
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#34C759]/12 text-[#1D8337] dark:bg-[#30D158]/15 dark:text-[#30D158]">
                  Terdaftar
                </span>
              </div>

              <div className="text-[13px] divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                {[
                  { label: 'Nama Organisasi', value: metadata.namaOrmas || '-' },
                  { label: 'Nama Singkat', value: metadata.namaSingkat || '-' },
                  { label: 'Jenis Organisasi', value: metadata.jenisOrganisasi || '-' },
                  { label: 'Alamat Sekretariat', value: metadata.alamat || '-' },
                  { label: 'Kode Pos', value: metadata.kodePos || '-' },
                  { label: 'No. Telepon', value: metadata.telepon || '-' },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                  >
                    <span className="text-[#6E6E73] dark:text-[#98989D]">{row.label}</span>
                    <span className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                      {row.value}
                    </span>
                  </div>
                ))}
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#98989D]">Status Pengajuan</span>
                  <TableBadge status={currentStatus} />
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-[#6E6E73] dark:text-[#98989D]">Kelengkapan</span>
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <span className="font-semibold text-[#1D1D1F] dark:text-white whitespace-nowrap tabular-nums">
                      {currentCompleteness}% ({completeness.completed}/{completeness.total})
                    </span>
                    <div className="flex-1 sm:w-28 h-1.5 bg-black/[0.07] dark:bg-white/[0.1] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                        style={{ width: `${currentCompleteness}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  showToast(
                    `Kelengkapan Data ${currentCompleteness}% (${completeness.completed} dari ${completeness.total} item terisi)`
                  )
                }
                className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto`}
              >
                Periksa Kelengkapan
              </button>
            </div>
          </div>

          <div className={`${APPLE_CARD_CLASS} flex flex-col justify-between space-y-5`}>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  Status Verifikasi
                </h2>
                <span className="text-[12px] text-[#86868B] dark:text-[#98989D]">
                  Bakesbangpol Mimika
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.05] flex items-center justify-between gap-3">
                <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Tahap Saat Ini
                </span>
                <TableBadge status={currentStatus} />
              </div>

              <div className="p-4 rounded-2xl bg-[#F5F5F7]/75 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08] space-y-1.5">
                <p className="text-[12px] font-semibold text-[#1D1D1F] dark:text-white">
                  Catatan Proses Verifikasi
                </p>
                <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                  Permohonan organisasi Anda tercatat dalam sistem dan diperiksa secara bertahap oleh verifikator Badan Kesbangpol Kabupaten Mimika.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/10 text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7] space-y-1">
                <p className="font-semibold text-[#0071E3] dark:text-[#0A84FF]">Langkah Selanjutnya</p>
                <p className="text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                  Lengkapi tab Metadata, Dokumen, Surat, Pengurus, dan Anggota untuk mempercepat penerbitan surat tanda terdaftar.
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveTab('metadata')}
                className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto`}
              >
                Lengkapi Data &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: METADATA                                                           */}
      {/* ========================================================================= */}
      {activeTab === 'metadata' && (
        <form onSubmit={handleSaveMetadata} className={`${APPLE_CARD_CLASS} space-y-6`}>
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Tentang Organisasi
            </h2>
            <p className="text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
              Identitas dasar dan domisili kantor sekretariat
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={APPLE_MODAL_LABEL}>Nama Organisasi</label>
              <input
                type="text"
                value={metadata.namaOrmas}
                onChange={(e) => setMetadata({ ...metadata, namaOrmas: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Nama Singkat</label>
              <input
                type="text"
                value={metadata.namaSingkat}
                onChange={(e) => setMetadata({ ...metadata, namaSingkat: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Jenis Organisasi</label>
              <select
                value={metadata.jenisOrganisasi}
                onChange={(e) => setMetadata({ ...metadata, jenisOrganisasi: e.target.value })}
                className={APPLE_MODAL_SELECT}
              >
                {withCurrentOption(jenisOptions, metadata.jenisOrganisasi).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Alamat Kantor</label>
              <input
                type="text"
                value={metadata.alamat}
                onChange={(e) => setMetadata({ ...metadata, alamat: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Kode Pos</label>
              <input
                type="text"
                value={metadata.kodePos}
                onChange={(e) => setMetadata({ ...metadata, kodePos: e.target.value })}
                className={`${APPLE_MODAL_INPUT} font-mono`}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>No. Telepon</label>
              <input
                type="text"
                value={metadata.telepon}
                onChange={(e) => setMetadata({ ...metadata, telepon: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>
          </div>

          {/* Unggahan Lampiran Metadata Organisasi */}
          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white">
                  Lampiran Metadata Organisasi
                </h3>
                <p className="text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
                  Opsional: unggah brosur/profil singkat organisasi. Untuk Logo &amp; Foto Kantor, unggah di{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('dokumen')}
                    className="text-[#0071E3] dark:text-[#0A84FF] font-medium hover:underline cursor-pointer"
                  >
                    tab 3. Dokumen
                  </button>
                  .
                </p>
              </div>
              <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.06] px-3 py-1 rounded-full self-start sm:self-auto shrink-0">
                Kompresi Otomatis &bull; PDF / JPG / PNG
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {METADATA_MEDIA_ITEMS.map((item) => renderUploadCard(item, false))}
            </div>
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('dokumen')}
              className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto`}
            >
              Selanjutnya &rarr;
            </button>
            <button
              type="submit"
              className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto`}
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: DOKUMEN KELENGKAPAN                                                */}
      {/* ========================================================================= */}
      {activeTab === 'dokumen' && (
        <div className={`${APPLE_CARD_CLASS} space-y-5`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                Dokumen Kelengkapan
              </h2>
              <p className="text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
                Dokumen dikompres otomatis sebelum disimpan ke database Bakesbangpol (maks. 5 MB).
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.06] px-3 py-1 rounded-full self-start sm:self-auto">
              Format: PDF, JPG, PNG
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DOKUMEN_ITEMS.map((doc) => renderUploadCard(doc, false))}
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('metadata')}
              className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto`}
            >
              &larr; Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('surat')}
              className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto`}
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: SURAT KELENGKAPAN                                                  */}
      {/* ========================================================================= */}
      {activeTab === 'surat' && (
        <div className={`${APPLE_CARD_CLASS} space-y-5`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                Surat Kelengkapan
              </h2>
              <p className="text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
                Surat permohonan, keterangan domisili, rekomendasi, dan pengesahan resmi.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.06] px-3 py-1 rounded-full self-start sm:self-auto">
              Format: PDF, JPG, PNG
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SURAT_ITEMS.map((surat) => renderUploadCard(surat, true))}
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('dokumen')}
              className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto`}
            >
              &larr; Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pengurus')}
              className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto`}
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: DATA PENGURUS                                                      */}
      {/* ========================================================================= */}
      {activeTab === 'pengurus' && (
        <div className={`${APPLE_CARD_CLASS} space-y-5`}>
          <div>
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Data Pengurus Inti
            </h2>
            <p className="text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
              Penanggung jawab utama organisasi (Ketua Umum, Sekretaris, dan Bendahara).
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                role: 'Ketua Umum',
                label: 'Nama Lengkap Ketua',
                ktpId: 'ktp_ketua',
                ktpTitle: 'Foto KTP Ketua',
                value: ketuaNama,
                setter: setKetuaNama,
              },
              {
                role: 'Sekretaris',
                label: 'Nama Lengkap Sekretaris',
                ktpId: 'ktp_sekretaris',
                ktpTitle: 'Foto KTP Sekretaris',
                value: sekretarisNama,
                setter: setSekretarisNama,
              },
              {
                role: 'Bendahara',
                label: 'Nama Lengkap Bendahara',
                ktpId: 'ktp_bendahara',
                ktpTitle: 'Foto KTP Bendahara',
                value: bendaharaNama,
                setter: setBendaharaNama,
              },
            ].map((item) => {
              const ktpDetail = docDetails[item.ktpId];
              const isKtpUploaded = Boolean(uploadedDocs[item.ktpId] || ktpDetail);
              const isKtpUploading = uploadingDocId === item.ktpId;
              const ktpStatusMeta = getDokumenStatusMeta(
                ktpDetail?.statusUnggah || (isKtpUploaded ? 'sudah_unggah' : 'belum_unggah')
              );

              return (
                <div
                  key={item.role}
                  className={`${APPLE_INNER_CARD_CLASS} space-y-4`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                          {item.role}
                        </span>
                      </div>
                      <label className={APPLE_MODAL_LABEL}>{item.label}</label>
                      <input
                        type="text"
                        value={item.value}
                        onChange={(e) => item.setter(e.target.value)}
                        placeholder={`Masukkan nama lengkap ${item.role.toLowerCase()}`}
                        className={APPLE_MODAL_INPUT}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSavePengurus(item.role, item.value)}
                      className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto shrink-0`}
                    >
                      Simpan
                    </button>
                  </div>

                  {/* Form Upload Foto KTP Pengurus Inti */}
                  <div className="pt-3.5 border-t border-black/[0.06] dark:border-white/[0.07] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#1D1D1F] dark:text-white">
                          {item.ktpTitle}
                        </p>
                        <p className="text-[11px] text-[#86868B] dark:text-[#98989D]">
                          Unggah foto atau scan KTP yang jelas terbaca (JPG, PNG, WEBP, atau PDF, maks. 5 MB).
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                          ktpStatusMeta.status === 'terverifikasi'
                            ? 'bg-[#34C759]/12 text-[#1D8337] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                            : ktpStatusMeta.status === 'perlu_revisi'
                            ? 'bg-[#FF3B30]/12 text-[#D70015] dark:bg-[#FF453A]/15 dark:text-[#FF6961]'
                            : ktpStatusMeta.status === 'sudah_unggah'
                            ? 'bg-[#FF9F0A]/14 text-[#B26A00] dark:bg-[#FF9F0A]/20 dark:text-[#FFB340]'
                            : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]'
                        }`}
                      >
                        {isKtpUploaded ? ktpStatusMeta.label : 'Belum Diunggah'}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08]">
                      {ktpDetail ? (
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {ktpDetail.fileUrl && isImageDocument(ktpDetail.format, ktpDetail.namaFile) ? (
                            <a
                              href={ktpDetail.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-12 h-9 rounded-lg overflow-hidden bg-[#F5F5F7] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] shrink-0"
                              title="Lihat Foto KTP ukuran penuh"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={ktpDetail.fileUrl}
                                alt={item.ktpTitle}
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ) : (
                            <span className="w-9 h-9 rounded-lg bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] text-[10px] font-semibold flex items-center justify-center shrink-0">
                              {ktpDetail.format || 'FILE'}
                            </span>
                          )}
                          <div className="min-w-0 flex-1 text-[11px]">
                            <p className="truncate font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {ktpDetail.namaFile}
                            </p>
                            <p className="text-[#86868B] dark:text-[#98989D] tabular-nums mt-0.5">
                              {ktpDetail.originalSizeFormatted && ktpDetail.compressedSizeFormatted
                                ? `${ktpDetail.originalSizeFormatted} → ${ktpDetail.compressedSizeFormatted}${ktpDetail.ratio ? ` (Hemat ${ktpDetail.ratio})` : ''}`
                                : 'Tersimpan di database'}
                            </p>
                            {ktpDetail.catatanVerifikator && (
                              <p className="text-[10.5px] text-[#0071E3] dark:text-[#0A84FF] mt-0.5">
                                Catatan Verifikator: {ktpDetail.catatanVerifikator}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-[12px] text-[#86868B] dark:text-[#98989D]">
                          Belum ada foto KTP yang diunggah untuk {item.role}.
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {ktpDetail?.fileUrl && (
                          <a
                            href={ktpDetail.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 text-[11px] font-medium text-[#1D1D1F] dark:text-white bg-[#F5F5F7] dark:bg-[#2C2C2E] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] border border-black/[0.06] dark:border-white/[0.08] rounded-full transition-colors"
                          >
                            Lihat
                          </a>
                        )}
                        {isKtpUploaded && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDocument(item.ktpId, item.ktpTitle, false)}
                            className="px-3 py-1.5 text-[11px] font-medium text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/10 hover:bg-[#FF3B30]/15 rounded-full transition-colors cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                        <label
                          className={`px-3.5 py-1.5 text-[11px] font-medium rounded-full transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                            isKtpUploaded
                              ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] dark:hover:bg-white/[0.1]'
                              : 'bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2094FF] text-white'
                          }`}
                        >
                          <span>
                            {isKtpUploading
                              ? 'Mengompresi...'
                              : isKtpUploaded
                              ? 'Ganti Foto KTP'
                              : 'Unggah Foto KTP'}
                          </span>
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf"
                            disabled={isKtpUploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                handleFileUpload(item.ktpId, item.ktpTitle, file, false);
                              }
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('surat')}
              className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto`}
            >
              &larr; Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('anggota')}
              className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto`}
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: ANGGOTA                                                            */}
      {/* ========================================================================= */}
      {activeTab === 'anggota' && (
        <div className="space-y-5">
          {/* Ringkasan Anggota */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'Total Anggota', value: `${members.length} Orang`, tone: 'text-[#1D1D1F] dark:text-white' },
              {
                label: 'Pengurus Inti',
                value: `${members.filter((m) => m.jabatan.toLowerCase() !== 'anggota').length} Orang`,
                tone: 'text-[#0071E3] dark:text-[#0A84FF]',
              },
              {
                label: 'Anggota Biasa',
                value: `${members.filter((m) => m.jabatan.toLowerCase() === 'anggota').length} Orang`,
                tone: 'text-[#1D8337] dark:text-[#30D158]',
              },
              {
                label: 'Sinkronisasi',
                value: isLoadingMembers ? 'Memuat...' : 'Tersinkron',
                tone: 'text-[#1D8337] dark:text-[#30D158]',
              },
            ].map((stat) => (
              <div key={stat.label} className={APPLE_CARD_CLASS}>
                <p className="text-[12px] font-medium text-[#86868B] dark:text-[#98989D]">{stat.label}</p>
                <p className={`text-[20px] font-semibold mt-1 tabular-nums ${stat.tone}`}>{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Form Tambah Anggota */}
          <form onSubmit={handleAddMember} className={`${APPLE_CARD_CLASS} space-y-5`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  Tambah Anggota / Pengurus
                </h2>
                <p className="text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
                  Data anggota tersimpan langsung ke database keanggotaan Bakesbangpol Mimika.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={APPLE_MODAL_LABEL}>
                  Nama Lengkap <span className="text-[#FF3B30]">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Yohanes Kogoya"
                  value={newMember.nama}
                  onChange={(e) => setNewMember({ ...newMember, nama: e.target.value })}
                  className={APPLE_MODAL_INPUT}
                />
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Nomor Induk Kependudukan (NIK)</label>
                <input
                  type="text"
                  maxLength={16}
                  placeholder="16 digit NIK"
                  value={newMember.nik}
                  onChange={(e) => setNewMember({ ...newMember, nik: e.target.value.replace(/\D/g, '') })}
                  className={`${APPLE_MODAL_INPUT} font-mono`}
                />
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>
                  Jabatan <span className="text-[#FF3B30]">*</span>
                </label>
                <select
                  value={newMember.jabatan}
                  onChange={(e) => setNewMember({ ...newMember, jabatan: e.target.value })}
                  className={APPLE_MODAL_SELECT}
                >
                  {withCurrentOption(jabatanOptions, newMember.jabatan).map((jab) => (
                    <option key={jab} value={jab}>
                      {jab}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Jenis Kelamin</label>
                <select
                  value={newMember.jk}
                  onChange={(e) =>
                    setNewMember({ ...newMember, jk: e.target.value as 'Laki-laki' | 'Perempuan' })
                  }
                  className={APPLE_MODAL_SELECT}
                >
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Tempat Lahir</label>
                <input
                  type="text"
                  placeholder="Contoh: Timika"
                  value={newMember.tempatLahir}
                  onChange={(e) => setNewMember({ ...newMember, tempatLahir: e.target.value })}
                  className={APPLE_MODAL_INPUT}
                />
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Tanggal Lahir</label>
                <input
                  type="date"
                  value={newMember.tanggalLahir}
                  onChange={(e) => setNewMember({ ...newMember, tanggalLahir: e.target.value })}
                  className={`${APPLE_MODAL_INPUT} dark:[color-scheme:dark]`}
                />
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Nomor HP / WhatsApp</label>
                <input
                  type="tel"
                  placeholder="0822xxxxxxxx"
                  value={newMember.nomorHp}
                  onChange={(e) => setNewMember({ ...newMember, nomorHp: e.target.value })}
                  className={APPLE_MODAL_INPUT}
                />
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Pekerjaan</label>
                <input
                  type="text"
                  placeholder="Wiraswasta, PNS, Guru..."
                  value={newMember.pekerjaan}
                  onChange={(e) => setNewMember({ ...newMember, pekerjaan: e.target.value })}
                  className={APPLE_MODAL_INPUT}
                />
              </div>

              <div>
                <label className={APPLE_MODAL_LABEL}>Golongan Darah</label>
                <select
                  value={newMember.golDarah}
                  onChange={(e) => setNewMember({ ...newMember, golDarah: e.target.value })}
                  className={APPLE_MODAL_SELECT}
                >
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="AB">AB</option>
                  <option value="O">O</option>
                  <option value="-">- (Belum Tahu)</option>
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className={APPLE_MODAL_LABEL}>Alamat Domisili</label>
                <input
                  type="text"
                  placeholder="Jl. Cenderawasih SP 2, Distrik Mimika Baru, Kab. Mimika"
                  value={newMember.alamatDomisili}
                  onChange={(e) => setNewMember({ ...newMember, alamatDomisili: e.target.value })}
                  className={APPLE_MODAL_INPUT}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row justify-end gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setNewMember({
                    nama: '',
                    nik: '',
                    jk: 'Laki-laki',
                    tempatLahir: '',
                    tanggalLahir: '',
                    alamatDomisili: '',
                    golDarah: 'A',
                    nomorHp: '',
                    pekerjaan: '',
                    jabatan: 'Anggota',
                  })
                }
                className={`${APPLE_MODAL_BTN_SECONDARY} w-full sm:w-auto`}
              >
                Reset
              </button>
              <button
                type="submit"
                className={`${APPLE_MODAL_BTN_PRIMARY} w-full sm:w-auto`}
              >
                Simpan Anggota
              </button>
            </div>
          </form>

          {/* Daftar Anggota */}
          <div className={`${APPLE_CARD_CLASS} space-y-4`}>
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
                  Daftar Anggota & Pengurus ({members.length})
                </h2>
                <p className="text-[12px] text-[#86868B] dark:text-[#98989D] mt-0.5">
                  Seluruh keanggotaan terdaftar untuk verifikasi Bakesbangpol Mimika.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[190px] flex-1 sm:flex-initial">
                  <input
                    type="text"
                    placeholder="Cari nama, NIK, profesi..."
                    value={memberSearch}
                    onChange={(e) => {
                      setMemberSearch(e.target.value);
                      setMemberPage(1);
                    }}
                    className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none border border-transparent focus:border-[#0071E3] focus:bg-white dark:focus:bg-[#2C2C2E] transition-all"
                  />
                  <svg className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>

                <select
                  value={memberJabatanFilter}
                  onChange={(e) => {
                    setMemberJabatanFilter(e.target.value);
                    setMemberPage(1);
                  }}
                  className="bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full px-3 py-1.5 text-[12px] font-medium text-[#1D1D1F] dark:text-white outline-none cursor-pointer dark:[color-scheme:dark]"
                >
                  <option value="all">Semua Jabatan</option>
                  {jabatanOptions.map((jab) => (
                    <option key={jab} value={jab}>
                      {jab}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleExportMembersExcel}
                  title="Unduh data pengurus inti & daftar anggota dalam format Excel (.xls)"
                  className="px-3.5 py-2 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 hover:bg-[#34C759]/20 border border-[#34C759]/25 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Ekspor Excel</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintMembersPdf}
                  className={APPLE_MODAL_BTN_SECONDARY}
                >
                  Cetak PDF
                </button>
              </div>
            </div>

            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left text-[12px] text-[#6E6E73] dark:text-[#98989D] min-w-[820px]">
                <thead className="text-[#86868B] font-medium uppercase tracking-[0.04em] text-[11px] border-b border-black/[0.05] dark:border-white/[0.07] select-none">
                  <tr>
                    <th className="py-2.5 pr-3 w-10 text-center">No</th>
                    <th
                      onClick={() => handleMemberSort('nama')}
                      className="py-2.5 px-3 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
                    >
                      Nama {memberSortField === 'nama' ? (memberSortOrder === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th
                      onClick={() => handleMemberSort('nik')}
                      className="py-2.5 px-3 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
                    >
                      NIK {memberSortField === 'nik' ? (memberSortOrder === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th
                      onClick={() => handleMemberSort('jabatan')}
                      className="py-2.5 px-3 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
                    >
                      Jabatan {memberSortField === 'jabatan' ? (memberSortOrder === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th
                      onClick={() => handleMemberSort('jk')}
                      className="py-2.5 px-3 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors text-center"
                    >
                      JK {memberSortField === 'jk' ? (memberSortOrder === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th className="py-2.5 px-3">TTL</th>
                    <th className="py-2.5 px-3">Domisili</th>
                    <th className="py-2.5 px-3">Kontak</th>
                    <th className="py-2.5 pl-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.06]">
                  {paginatedMembers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-[#86868B]">
                        Belum ada anggota terdaftar. Gunakan formulir di atas untuk menambahkan anggota.
                      </td>
                    </tr>
                  ) : (
                    paginatedMembers.map((m, idx) => {
                      const globalIdx = (memberPage - 1) * membersPerPage + idx + 1;
                      const isLeader = ['ketua', 'wakil ketua', 'sekretaris', 'bendahara'].some((k) =>
                        m.jabatan.toLowerCase().includes(k)
                      );
                      return (
                        <tr key={m.id} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                          <td className="py-3 pr-3 text-center text-[#86868B] tabular-nums">{globalIdx}</td>
                          <td className="py-3 px-3 font-medium text-[#1D1D1F] dark:text-white">{m.nama}</td>
                          <td className="py-3 px-3 font-mono text-[11px] whitespace-nowrap">{m.nik || '-'}</td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                isLeader
                                  ? 'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                                  : 'bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]'
                              }`}
                            >
                              {m.jabatan}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">{m.jk === 'Perempuan' ? 'P' : 'L'}</td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="text-[#1D1D1F] dark:text-[#F5F5F7]">{m.tempatLahir || '-'}</div>
                            <div className="text-[11px] text-[#86868B]">{m.tanggalLahir || '-'}</div>
                          </td>
                          <td className="py-3 px-3 max-w-[180px] truncate" title={m.alamatDomisili}>
                            {m.alamatDomisili || '-'}
                          </td>
                          <td className="py-3 px-3">
                            <div className="text-[#1D1D1F] dark:text-[#F5F5F7]">{m.nomorHp || '-'}</div>
                            <div className="text-[11px] text-[#86868B]">
                              {m.pekerjaan || '-'}
                              {m.golDarah && m.golDarah !== '-' ? ` · Goldar ${m.golDarah}` : ''}
                            </div>
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingMember(m)}
                                title={`Edit anggota ${m.nama}`}
                                aria-label={`Edit anggota ${m.nama}`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#0071E3] hover:bg-[#0071E3]/10 dark:hover:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMember(m.id)}
                                title={`Hapus anggota ${m.nama}`}
                                aria-label={`Hapus anggota ${m.nama}`}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 dark:hover:text-[#FF453A] dark:hover:bg-[#FF453A]/15 transition-colors cursor-pointer"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#86868B] dark:text-[#98989D]">
              <div className="flex items-center gap-2">
                <span>
                  {paginatedMembers.length > 0 ? (memberPage - 1) * membersPerPage + 1 : 0}–
                  {Math.min(memberPage * membersPerPage, sortedMembers.length)} dari {sortedMembers.length} anggota
                </span>
                <select
                  value={membersPerPage}
                  onChange={(e) => {
                    setMembersPerPage(Number(e.target.value));
                    setMemberPage(1);
                  }}
                  className="bg-[#F5F5F7] dark:bg-white/[0.08] rounded-full px-2.5 py-0.5 text-[12px] font-medium text-[#1D1D1F] dark:text-white outline-none cursor-pointer dark:[color-scheme:dark]"
                >
                  <option value="5">5 / hal</option>
                  <option value="10">10 / hal</option>
                  <option value="25">25 / hal</option>
                  <option value="50">50 / hal</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={memberPage === 1}
                  onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                  className={APPLE_MODAL_BTN_SECONDARY}
                >
                  Sebelumnya
                </button>
                <span className="px-3 py-1.5 text-[12px] font-medium text-[#1D1D1F] dark:text-white tabular-nums">
                  {memberPage} / {totalMemberPages}
                </span>
                <button
                  type="button"
                  disabled={memberPage >= totalMemberPages}
                  onClick={() => setMemberPage((p) => Math.min(totalMemberPages, p + 1))}
                  className={APPLE_MODAL_BTN_SECONDARY}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Anggota */}
      {editingMember && (
        <AppleModal
          isOpen
          onClose={() => setEditingMember(null)}
          title="Edit Data Anggota"
          subtitle="Perbarui informasi keanggotaan dalam database"
          maxWidth="2xl"
          asForm
          onSubmit={handleUpdateMember}
          footer={
            <>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className={APPLE_MODAL_BTN_SECONDARY}
              >
                Batal
              </button>
              <button type="submit" className={APPLE_MODAL_BTN_PRIMARY}>
                Simpan Perubahan
              </button>
            </>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={APPLE_MODAL_LABEL}>
                Nama Lengkap <span className="text-[#FF3B30]">*</span>
              </label>
              <input
                type="text"
                required
                value={editingMember.nama}
                onChange={(e) => setEditingMember({ ...editingMember, nama: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>NIK (16 Digit)</label>
              <input
                type="text"
                maxLength={16}
                value={editingMember.nik || ''}
                onChange={(e) =>
                  setEditingMember({ ...editingMember, nik: e.target.value.replace(/\D/g, '') })
                }
                className={`${APPLE_MODAL_INPUT} font-mono`}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Jabatan Dalam Ormas</label>
              <select
                value={editingMember.jabatan}
                onChange={(e) => setEditingMember({ ...editingMember, jabatan: e.target.value })}
                className={APPLE_MODAL_SELECT}
              >
                {withCurrentOption(jabatanOptions, editingMember.jabatan).map((jab) => (
                  <option key={jab} value={jab}>
                    {jab}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Jenis Kelamin</label>
              <select
                value={editingMember.jk}
                onChange={(e) =>
                  setEditingMember({
                    ...editingMember,
                    jk: e.target.value as 'Laki-laki' | 'Perempuan',
                  })
                }
                className={APPLE_MODAL_SELECT}
              >
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Tempat Lahir</label>
              <input
                type="text"
                value={editingMember.tempatLahir || ''}
                onChange={(e) => setEditingMember({ ...editingMember, tempatLahir: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Tanggal Lahir</label>
              <input
                type="date"
                value={editingMember.tanggalLahir}
                onChange={(e) =>
                  setEditingMember({ ...editingMember, tanggalLahir: e.target.value })
                }
                className={`${APPLE_MODAL_INPUT} dark:[color-scheme:dark]`}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Nomor HP / WhatsApp</label>
              <input
                type="tel"
                value={editingMember.nomorHp || ''}
                onChange={(e) => setEditingMember({ ...editingMember, nomorHp: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Pekerjaan</label>
              <input
                type="text"
                value={editingMember.pekerjaan || ''}
                onChange={(e) => setEditingMember({ ...editingMember, pekerjaan: e.target.value })}
                className={APPLE_MODAL_INPUT}
              />
            </div>

            <div>
              <label className={APPLE_MODAL_LABEL}>Golongan Darah</label>
              <select
                value={editingMember.golDarah || '-'}
                onChange={(e) => setEditingMember({ ...editingMember, golDarah: e.target.value })}
                className={APPLE_MODAL_SELECT}
              >
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="AB">AB</option>
                <option value="O">O</option>
                <option value="-">- (Belum Tahu)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className={APPLE_MODAL_LABEL}>Alamat Domisili</label>
              <input
                type="text"
                value={editingMember.alamatDomisili || ''}
                onChange={(e) =>
                  setEditingMember({ ...editingMember, alamatDomisili: e.target.value })
                }
                className={APPLE_MODAL_INPUT}
              />
            </div>
          </div>
        </AppleModal>
      )}

      {/* Modal Buat Organisasi / Pengajuan Baru */}
      <OrmasSubmissionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleModalSubmitSuccess}
      />
    </div>
  );
}
