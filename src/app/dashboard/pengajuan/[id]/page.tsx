'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import DocumentChecklistCard from '@/components/dashboard/DocumentChecklistCard';
import DetailPengajuanLoading from '@/app/dashboard/pengajuan/[id]/loading';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
} from '@/components/dashboard/AppleModal';
import { StatusPengajuan, OrmasSubmission } from '@/types/dashboard';
import { fetchSubmissionByIdFromApi, updateSubmissionStatus } from '@/services/submissionStorage';
import { compressDocument } from '@/utils/fileCompression';
import { validateClientUploadFile } from '@/lib/uploadLimits';
import {
  calculateUnifiedOrganisasiProgress,
  getDokumenStatusMeta,
  isImageDocument,
  resolveDokumenKey,
} from '@/lib/menosidak';
import { exportAnggotaPengurusToExcel, printReportPdf } from '@/utils/exportUtils';
import { createNotification } from '@/services/notificationService';

import {
  DEFAULT_JABATAN_OPTIONS,
  DEFAULT_JENIS_ORMAS_OPTIONS,
  fetchActiveJabatanOptions,
  fetchActiveJenisOrmasOptions,
  withCurrentOption,
} from '@/lib/masterOptions';

const METADATA_MEDIA_ITEMS = [
  {
    id: 'profil_metadata',
    title: 'Lampiran Metadata Organisasi',
    desc: 'Berkas profil singkat, struktur, atau lampiran metadata organisasi dari pemohon (PDF, JPG, PNG maks. 5 MB).',
  },
] as const;

const DOKUMEN_ITEMS = [
  { id: 'logo', title: 'Logo Organisasi', desc: 'Logo ormas dalam format dokumen/gambar, PDF atau JPG Max 5 Mb' },
  { id: 'foto', title: 'Foto Kantor', desc: 'Scan foto kantor atau sekretariat tampak depan yang memuat papan nama resmi' },
  { id: 'akta', title: 'Akta Notaris', desc: 'Scan akta notaris pendirian ormas, dengan ekstensi PDF Max 5 Mb' },
  { id: 'npwp', title: 'NPWP', desc: 'Scan NPWP atas nama ormas, dengan ekstensi PDF Max 5 Mb' },
  { id: 'adart', title: 'AD / ART', desc: 'Anggaran Dasar - Anggaran Rumah Tangga, dengan ekstensi PDF Max 5 Mb' },
  { id: 'program', title: 'Dokumen Program Kerja', desc: 'Scan dokumen program kerja organisasi, dengan ekstensi PDF Max 5 Mb' },
  { id: 'kepemilikan', title: 'Dokumen Bukti Kepemilikan', desc: 'Scan dokumen Bukti Kepemilikan atau Surat Perjanjian Kontrak / Ijin Pakai, PDF Max 5 Mb' },
  { id: 'susunan', title: 'Dokumen Susunan Pengurus', desc: 'Scan dokumen Surat Keputusan Susunan Pengurus sesuai AD dan ART, PDF Max 5 Mb' },
] as const;

const SURAT_ITEMS = [
  { id: 'domisili', title: 'Surat Keterangan Domisili', desc: 'Surat Keterangan Domisili Sekretariat organisasi dari Lurah/Kepala Desa' },
  { id: 'formulir', title: 'Scan Formulir', desc: 'Scan Formulir Isian Data Organisasi ditandatangani Ketua & Sekretaris' },
  { id: 'pernyataan', title: 'Surat Pernyataan', desc: 'Scan Surat Pernyataan sesuai Permendagri 57 Tahun 2017' },
  { id: 'keabsahan', title: 'Surat Keabsahan', desc: 'File keabsahan organisasi, dalam format PDF Max 5 Mb' },
  { id: 'pengantar', title: 'Surat Pengantar Keabsahan', desc: 'Surat Pengantar Keabsahan dari Kesbangpol Prov / Kab / Kota' },
  { id: 'kemenkumham', title: 'Surat Pengesahan Kemenkumham / Kemendagri', desc: 'Surat Pengesahan / Terdaftar Ormas di Kemendkumham / Kemendagri' },
] as const;

const APPLE_CARD_CLASS =
  'bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-6';

const APPLE_INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[13px] text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none border border-transparent focus:border-[#0071E3] focus:bg-white dark:focus:bg-[#2C2C2E] focus:ring-[3px] focus:ring-[#0071E3]/15 transition-all';

const APPLE_LABEL_CLASS =
  'block text-[12px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5';

const APPLE_PRIMARY_BTN_CLASS =
  'px-5 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2094FF] rounded-full transition-colors cursor-pointer';

const APPLE_SECONDARY_BTN_CLASS =
  'px-4 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] dark:hover:bg-white/[0.1] border border-black/[0.08] dark:border-white/[0.1] rounded-full transition-colors cursor-pointer';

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

export default function TinjauPengajuanPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const id = resolvedParams.id;

  const [isLoading, setIsLoading] = useState(true);

  // Active Tab state
  const [activeTab, setActiveTab] = useState<'status' | 'metadata' | 'dokumen' | 'surat' | 'pengurus' | 'anggota'>('status');

  // Notification Toast State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Activity Log State
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [logPage, setLogPage] = useState(1);
  const LOGS_PER_PAGE = 10;
  const totalLogPages = Math.max(1, Math.ceil(logs.length / LOGS_PER_PAGE));
  const safeLogPage = Math.min(logPage, totalLogPages);
  const paginatedLogs = logs.slice(
    (safeLogPage - 1) * LOGS_PER_PAGE,
    safeLogPage * LOGS_PER_PAGE
  );

  // Tab 1 Form State (Status & Approval)
  const [approvalStatus, setApprovalStatus] = useState<StatusPengajuan>('menunggu');
  const [approvalPesan, setApprovalPesan] = useState('');
  const [currentStatus, setCurrentStatus] = useState<string>('menunggu');

  // Tab 2 Form State (Metadata)
  const [metadata, setMetadata] = useState({
    namaOrmas: '',
    namaSingkat: '',
    jenisOrganisasi: '',
    alamat: '',
    kodePos: '',
    telepon: '',
  });
  const [ormasId, setOrmasId] = useState('');
  const [pendaftarEmail, setPendaftarEmail] = useState('');
  const [pendaftarNama, setPendaftarNama] = useState('');

  // Tab 5 Pengurus State
  const [ketuaNama, setKetuaNama] = useState('');
  const [sekretarisNama, setSekretarisNama] = useState('');
  const [bendaharaNama, setBendaharaNama] = useState('');
  const [officerFiles, setOfficerFiles] = useState<Record<string, string>>({});

  // Tab 6 Member State & Form
  const [members, setMembers] = useState<MemberItem[]>([]);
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

  // Document Uploads State (8 items)
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, boolean>>({
    logo: false,
    foto: false,
    akta: false,
    npwp: false,
    adart: false,
    program: false,
    kepemilikan: false,
    susunan: false,
  });

  // Surat Items State (7 items)
  const [uploadedSurat, setUploadedSurat] = useState<Record<string, boolean>>({
    permohonan: false,
    domisili: false,
    formulir: false,
    pernyataan: false,
    keabsahan: false,
    pengantar: false,
    kemenkumham: false,
  });

  // Dokumen details & in-page preview state
  const [docDetails, setDocDetails] = useState<Record<string, UploadedDocDetail>>({});
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);
  const [verifyingDocId, setVerifyingDocId] = useState<string | null>(null);
  const [savingPengurusRole, setSavingPengurusRole] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    key: string;
    title: string;
    isSurat: boolean;
    detail: UploadedDocDetail;
  } | null>(null);
  const [verifyNote, setVerifyNote] = useState('');

  const openDocPreview = (
    key: string,
    title: string,
    detail: UploadedDocDetail,
    isSurat: boolean
  ) => {
    setVerifyNote(detail.catatanVerifikator || '');
    setPreviewDoc({ key, title, isSurat, detail });
  };

  const handleVerifyDocument = async (
    key: string,
    title: string,
    nextStatus: 'terverifikasi' | 'perlu_revisi' | 'sudah_unggah',
    isSurat: boolean,
    note?: string
  ) => {
    const existingDetail = docDetails[key];
    if (!existingDetail?.id) {
      if (!ormasId) {
        if (isSurat) {
          setUploadedSurat((prev) => ({ ...prev, [key]: nextStatus !== 'perlu_revisi' }));
        } else {
          setUploadedDocs((prev) => ({ ...prev, [key]: nextStatus !== 'perlu_revisi' }));
        }
        showToast(
          nextStatus === 'terverifikasi'
            ? `Dokumen ${title} ditandai valid ✓`
            : `Status ${title} diperbarui.`
        );
      } else {
        showToast(`Berkas ${title} belum diunggah sehingga belum dapat diverifikasi.`);
      }
      return;
    }

    setVerifyingDocId(key);
    try {
      const res = await fetch('/api/dokumen', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docId: existingDetail?.id,
          ormasId: ormasId || undefined,
          pengajuanId: id,
          namaDokumen: title,
          statusUnggah: nextStatus,
          catatanVerifikator: note !== undefined ? note.trim() : undefined,
          actorName: 'Verifikator Kesbangpol Mimika',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.message || 'Gagal menyimpan verifikasi berkas.');
        return;
      }

      const updatedStatus = json.data?.statusUnggah || nextStatus;
      const updatedNote =
        json.data?.catatanVerifikator !== undefined
          ? json.data.catatanVerifikator
          : note?.trim() || null;

      setDocDetails((prev) => {
        const cur = prev[key];
        if (!cur) return prev;
        return {
          ...prev,
          [key]: {
            ...cur,
            statusUnggah: updatedStatus,
            catatanVerifikator: updatedNote,
          },
        };
      });

      if (isSurat) {
        setUploadedSurat((prev) => ({
          ...prev,
          [key]: updatedStatus !== 'perlu_revisi',
        }));
      } else {
        setUploadedDocs((prev) => ({
          ...prev,
          [key]: updatedStatus !== 'perlu_revisi',
        }));
      }

      const now = new Date();
      const logItem: LogItem = {
        timestamp: `${now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')} ${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`,
        aktivitas: `Verifikasi Berkas: ${title}`,
        pesan:
          updatedStatus === 'terverifikasi'
            ? `Berkas "${title}" diverifikasi oleh Kesbangpol.${updatedNote ? ` Catatan: ${updatedNote}` : ''}`
            : updatedStatus === 'perlu_revisi'
            ? `Berkas "${title}" diminta revisi.${updatedNote ? ` Catatan: ${updatedNote}` : ''}`
            : `Status verifikasi "${title}" diubah ke menunggu.`,
        oleh: 'Verifikator Kesbangpol Mimika',
      };
      setLogs((prev) => [logItem, ...prev]);

      if (previewDoc?.key === key) {
        setPreviewDoc(null);
      }

      showToast(json.message || `Status ${title} disimpan ke database.`);
    } catch {
      showToast('Terjadi kesalahan jaringan saat memverifikasi berkas.');
    } finally {
      setVerifyingDocId(null);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const applySubmission = (sub: OrmasSubmission) => {
      if (!isMounted) return;

      const resolvedOrmasId = sub.ormasId || '';
      setOrmasId(resolvedOrmasId);
      setPendaftarEmail(sub.email || sub.pendaftarEmail || '');
      setPendaftarNama(sub.pendaftar || sub.ketuaUmum || '');
      setMetadata({
        namaOrmas: sub.namaOrmas || '',
        namaSingkat: sub.singkatan || '',
        jenisOrganisasi: sub.jenisOrmas || 'ORMAS',
        alamat: sub.alamatSekretariat ?? sub.alamat ?? '',
        kodePos: sub.kodePos || '99910',
        telepon: sub.telepon || '',
      });
      setKetuaNama(sub.ketuaUmum && sub.ketuaUmum !== '-' ? sub.ketuaUmum : '');
      setApprovalPesan(sub.catatan || '');

      setCurrentStatus(sub.status || 'menunggu');
      setApprovalStatus(sub.status || 'menunggu');

      const actParams = new URLSearchParams();
      if (resolvedOrmasId) actParams.set('ormasId', resolvedOrmasId);
      else if (sub.namaOrmas) actParams.set('namaOrmas', sub.namaOrmas);
      if (actParams.toString()) {
        fetch(`/api/aktivitas?${actParams.toString()}`, { cache: 'no-store' })
          .then((res) => res.json())
          .then((json) => {
            if (isMounted && json.success && Array.isArray(json.data)) {
              setLogs(json.data);
            }
          })
          .catch(() => {});
      }

      const docParams = new URLSearchParams();
      if (resolvedOrmasId) docParams.set('ormasId', resolvedOrmasId);
      else if (sub.namaOrmas) docParams.set('namaOrmas', sub.namaOrmas);
      if (docParams.toString()) {
        fetch(`/api/dokumen?${docParams.toString()}`, { cache: 'no-store' })
          .then((res) => res.json())
          .then((json) => {
            if (!isMounted) return;
            if (json.success && Array.isArray(json.data) && json.data.length > 0) {
              const docMap: Record<string, UploadedDocDetail> = {};
              const upDocs: Record<string, boolean> = {};
              const upSurat: Record<string, boolean> = {};

              json.data.forEach((item: { id?: string; namaDokumen?: string; namaFile?: string; fileUrl?: string; format?: string; statusUnggah?: string; catatanVerifikator?: string | null; deskripsi?: string; tanggalUnggah?: string }) => {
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

              setDocDetails((prev) => ({ ...prev, ...docMap }));
              setUploadedDocs((prev) => ({ ...prev, ...upDocs }));
              setUploadedSurat((prev) => ({ ...prev, ...upSurat }));
            }
          })
          .catch(() => {});
      }

      const memParams = new URLSearchParams();
      if (resolvedOrmasId) memParams.set('ormasId', resolvedOrmasId);
      else if (sub.namaOrmas) memParams.set('namaOrmas', sub.namaOrmas);
      if (memParams.toString()) {
        fetch(`/api/pengurus?${memParams.toString()}`, { cache: 'no-store' })
          .then((res) => res.json())
          .then((json) => {
            if (isMounted && json.success && Array.isArray(json.data) && json.data.length > 0) {
              const mapped: MemberItem[] = json.data.map((item: { id?: string | number; nama?: string; nik?: string; jk?: string; tempatLahir?: string; tanggalLahir?: string; alamat?: string; golDarah?: string; telepon?: string; pekerjaan?: string; jabatan?: string }, idx: number) => ({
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
              setMembers(mapped);

              const ketua = mapped.find((p) => p.jabatan === 'Ketua' || p.jabatan === 'Ketua Umum');
              if (ketua && ketua.nama) setKetuaNama(ketua.nama);
              const sek = mapped.find((p) => p.jabatan === 'Sekretaris' || p.jabatan === 'Sekretaris Umum');
              if (sek && sek.nama) setSekretarisNama(sek.nama);
              const ben = mapped.find((p) => p.jabatan === 'Bendahara' || p.jabatan === 'Bendahara Umum');
              if (ben && ben.nama) setBendaharaNama(ben.nama);
            }
          })
          .catch(() => {});
      }
    };

    const loadCurrent = () => {
      fetchSubmissionByIdFromApi(id)
        .then((found) => {
          if (found) applySubmission(found);
        })
        .finally(() => {
          if (isMounted) setIsLoading(false);
        });
    };

    loadCurrent();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleSaveApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await updateSubmissionStatus(id, approvalStatus, approvalPesan);
    if (!res.success) {
      showToast(res.message || 'Gagal memperbarui status pengajuan ke database.');
      return;
    }

    const now = new Date();
    const dateStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const newLog: LogItem = {
      timestamp: `${dateStr} ${timeStr}`,
      aktivitas: `Status diubah menjadi ${approvalStatus} oleh Verifikator Kesbangpol`,
      pesan: approvalPesan || '-',
      oleh: 'Verifikator Kesbangpol Mimika',
    };
    setLogs([newLog, ...logs]);
    setCurrentStatus(approvalStatus);

    // Kirim notifikasi sistem resmi ke pihak Ormas pemohon
    const statusLower = String(approvalStatus).toLowerCase();
    const statusLabel =
      statusLower === 'disetujui' || statusLower === 'resmi' || statusLower === 'aktif'
        ? 'Disetujui (Resmi Terdaftar)'
        : statusLower === 'proses'
        ? 'Sedang Diproses / Verifikasi Lapangan'
        : statusLower === 'ditangguhkan' || statusLower === 'revisi' || statusLower === 'perlu_revisi'
        ? 'Perlu Perbaikan / Revisi Berkas'
        : statusLower === 'bubar'
        ? 'Bubar / Dicabut'
        : statusLower === 'ditolak'
        ? 'Ditolak'
        : approvalStatus;

    createNotification({
      title: `Status Permohonan Pendaftaran: ${statusLabel}`,
      message: approvalPesan
        ? `Bakesbangpol Kabupaten Mimika memperbarui status permohonan pendaftaran ${metadata.namaOrmas || 'organisasi Anda'} menjadi "${statusLabel}". Catatan Verifikator: "${approvalPesan}"`
        : `Bakesbangpol Kabupaten Mimika memperbarui status permohonan pendaftaran ${metadata.namaOrmas || 'organisasi Anda'} menjadi "${statusLabel}".`,
      type:
        statusLower === 'disetujui' || statusLower === 'resmi'
          ? 'success'
          : statusLower === 'ditolak'
          ? 'danger'
          : statusLower === 'ditangguhkan' || statusLower === 'revisi'
          ? 'warning'
          : 'info',
      category: 'pengajuan',
      sender: 'Bakesbangpol Kabupaten Mimika',
      recipientRole: 'ormas',
      targetOrmas: metadata.namaOrmas || undefined,
      targetEmail: pendaftarEmail || undefined,
      link: '/dashboard-ormas',
    });

    showToast('Status approval & pesan berhasil disimpan!');
  };

  const handleAdminFileUpload = async (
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
      showToast(`Mengompresi ${title}...`);

      const compResult = await compressDocument(rawFile, { preset: 'document' });

      const nowStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const nextDocDetail: UploadedDocDetail = {
        id: docId,
        namaDokumen: title,
        namaFile: compResult.file.name,
        fileUrl: '',
        originalSizeFormatted: compResult.originalSizeFormatted,
        compressedSizeFormatted: compResult.compressedSizeFormatted,
        ratio: `${compResult.ratio}%`,
        tanggalUnggah: nowStr,
        inDatabase: true,
      };

      const formData = new FormData();
      formData.append('file', compResult.file);
      formData.append('docId', docId);
      formData.append('title', title);
      formData.append('originalSize', String(compResult.originalSize));
      if (ormasId) formData.append('ormasId', ormasId);
      formData.append('namaOrmas', metadata.namaOrmas || 'Ormas Mimika');
      formData.append('actorName', 'Verifikator Kesbangpol Mimika');
      formData.append('pengajuanId', id);

      const res = await fetch('/api/dokumen/upload', { method: 'POST', body: formData });
      const resJson = await res.json();

      if (resJson.success) {
        const finalDocDetail: UploadedDocDetail = {
          ...nextDocDetail,
          id: resJson.data?.id || nextDocDetail.id,
          namaFile: resJson.data?.namaFile || nextDocDetail.namaFile,
          fileUrl: resJson.data?.fileUrl || nextDocDetail.fileUrl,
          format: resJson.data?.format || compResult.file.name.split('.').pop()?.toUpperCase(),
          statusUnggah: 'sudah_unggah',
          catatanVerifikator: null,
          originalSizeFormatted: resJson.data?.originalSizeFormatted || nextDocDetail.originalSizeFormatted,
          compressedSizeFormatted: resJson.data?.compressedSizeFormatted || nextDocDetail.compressedSizeFormatted,
          ratio: resJson.data?.ratio || nextDocDetail.ratio,
        };

        if (isSurat) setUploadedSurat((prev) => ({ ...prev, [docId]: true }));
        else setUploadedDocs((prev) => ({ ...prev, [docId]: true }));
        setDocDetails((prev) => ({ ...prev, [docId]: finalDocDetail }));

        const newLog: LogItem = {
          timestamp: `${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')} ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`,
          aktivitas: `Unggah Dokumen ${title}`,
          pesan: `Verifikator mengunggah "${finalDocDetail.namaFile}"`,
          oleh: 'Verifikator Kesbangpol Mimika',
        };
        setLogs((prev) => [newLog, ...prev]);

        if (isSurat) {
          createNotification({
            title: `Dokumen Resmi Terbit: ${title}`,
            message: `Verifikator Bakesbangpol Mimika telah menerbitkan dokumen resmi "${title}" untuk ${metadata.namaOrmas || 'organisasi Anda'}.`,
            type: 'success',
            category: 'skt',
            sender: 'Bakesbangpol Kabupaten Mimika',
            recipientRole: 'ormas',
            targetOrmas: metadata.namaOrmas || undefined,
            link: '/dashboard-ormas/organisasi?tab=dokumen',
          });
        }

        const savedRatio = resJson.data?.ratio || `${compResult.ratio}%`;
        showToast(`${title} berhasil dikompresi (${savedRatio}) & disimpan.`);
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

  // Handler Hapus Berkas oleh Verifikator Admin
  const handleAdminDeleteDocument = async (docId: string, title: string, isSurat: boolean = false) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus berkas "${title}" dari pengajuan ini?`)) {
      return;
    }

    try {
      const res = await fetch('/api/dokumen', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ormasId: ormasId || undefined,
          namaDokumen: title,
          namaOrmas: metadata.namaOrmas,
          actorName: 'Verifikator Kesbangpol Mimika',
          pengajuanId: id,
        }),
      });
      const json = await res.json();
      if (json.success) {
        if (isSurat) setUploadedSurat((prev) => ({ ...prev, [docId]: false }));
        else setUploadedDocs((prev) => ({ ...prev, [docId]: false }));
        setDocDetails((prev) => {
          const next = { ...prev };
          delete next[docId];
          return next;
        });
        showToast(`Berkas "${title}" berhasil dihapus.`);
      } else {
        showToast(`Gagal menghapus berkas: ${json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error deleting document:', err);
      showToast('Terjadi kesalahan jaringan saat menghapus berkas.');
    }
  };

  // Sinkronkan progres kelengkapan menggunakan single source of truth (25 item checklist)
  const docDetailsList = Object.values(docDetails);
  const completeness = calculateUnifiedOrganisasiProgress({
    namaOrmas: metadata.namaOrmas,
    singkatan: metadata.namaSingkat,
    jenisOrmas: metadata.jenisOrganisasi,
    alamatSekretariat: metadata.alamat,
    kodePos: metadata.kodePos,
    telepon: metadata.telepon,
    dokumen: docDetailsList,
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
  const verifiedCoreCount = docDetailsList.filter((d) => {
    const resolved = resolveDokumenKey(d.namaDokumen);
    const isCore =
      ['logo', 'foto', 'akta', 'npwp', 'adart', 'program', 'kepemilikan', 'susunan'].includes(resolved.key) ||
      ['permohonan', 'domisili', 'formulir', 'pernyataan', 'keabsahan', 'pengantar', 'kemenkumham'].includes(resolved.key);
    return isCore && d.statusUnggah === 'terverifikasi';
  }).length;

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/ormas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ormasId: ormasId || undefined,
          userEmail: pendaftarEmail || undefined,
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
        showToast('Metadata organisasi berhasil diperbarui!');
      } else {
        showToast(`Gagal menyimpan metadata: ${json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error saving metadata:', err);
      showToast('Terjadi kesalahan jaringan saat menyimpan metadata.');
    }
  };

  const handleSavePengurus = async (roleTitle: string, nama: string, toastText: string) => {
    const trimmed = nama.trim();
    if (!trimmed) {
      showToast(`Nama ${roleTitle} wajib diisi!`);
      return;
    }

    const roleLower = roleTitle.toLowerCase();
    const existing = members.find((m) => {
      const mRole = m.jabatan.toLowerCase();
      if (roleLower.includes('ketua')) {
        return mRole === 'ketua' || mRole === 'ketua umum';
      }
      if (roleLower.includes('sekretaris')) {
        return mRole === 'sekretaris' || mRole === 'sekretaris umum';
      }
      if (roleLower.includes('bendahara')) {
        return mRole === 'bendahara' || mRole === 'bendahara umum';
      }
      return mRole === roleLower;
    });

    setSavingPengurusRole(roleTitle);
    try {
      const res = await fetch('/api/pengurus', {
        method: existing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          existing
            ? {
                id: existing.id,
                nama: trimmed,
                jabatan: existing.jabatan,
                actorName: 'Verifikator Kesbangpol Mimika',
              }
            : {
                ormasId: ormasId || undefined,
                namaOrmas: metadata.namaOrmas,
                userEmail: pendaftarEmail || undefined,
                nama: trimmed,
                jabatan: roleTitle,
                actorName: 'Verifikator Kesbangpol Mimika',
              }
        ),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.message || `Gagal menyimpan data ${roleTitle}.`);
        return;
      }

      if (existing) {
        setMembers((prev) =>
          prev.map((m) => (m.id === existing.id ? { ...m, nama: trimmed } : m))
        );
      } else {
        setMembers((prev) => [
          ...prev,
          {
            id: json.data?.id || `PGR-${Date.now().toString().slice(-6)}`,
            nama: trimmed,
            nik: '',
            jk: 'Laki-laki',
            tanggalLahir: '-',
            jabatan: roleTitle,
          },
        ]);
      }

      if (roleLower.includes('ketua')) setKetuaNama(trimmed);
      else if (roleLower.includes('sekretaris')) setSekretarisNama(trimmed);
      else if (roleLower.includes('bendahara')) setBendaharaNama(trimmed);

      const now = new Date();
      setLogs((prev) => [
        {
          timestamp: `${now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-')} ${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`,
          aktivitas: existing ? 'Pembaruan Data Anggota / Pengurus' : 'Penambahan Anggota / Pengurus',
          pesan: `Pengurus ${roleTitle} (${trimmed}) disimpan oleh Verifikator Kesbangpol.`,
          oleh: 'Verifikator Kesbangpol Mimika',
        },
        ...prev,
      ]);

      showToast(toastText);
    } catch {
      showToast(`Terjadi kesalahan jaringan saat menyimpan ${roleTitle}.`);
    } finally {
      setSavingPengurusRole(null);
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

  const [memberSearch, setMemberSearch] = useState('');
  const [memberJabatanFilter, setMemberJabatanFilter] = useState('all');
  const [memberPage, setMemberPage] = useState(1);
  const [membersPerPage, setMembersPerPage] = useState(10);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMember.nama.trim()) return;

    try {
      const res = await fetch('/api/pengurus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ormasId: ormasId || undefined,
          namaOrmas: metadata.namaOrmas,
          nama: newMember.nama.trim(),
          nik: newMember.nik.trim(),
          jabatan: newMember.jabatan || 'Anggota',
          telepon: newMember.nomorHp || '-',
          email: pendaftarEmail || '',
          alamat: newMember.alamatDomisili || '-',
          jk: newMember.jk,
          tempatLahir: newMember.tempatLahir,
          tanggalLahir: newMember.tanggalLahir || '-',
          golDarah: newMember.golDarah,
          pekerjaan: newMember.pekerjaan,
          actorName: 'Verifikator Kesbangpol Mimika',
        }),
      });
      const json = await res.json();
      if (json.success) {
        const mObj: MemberItem = {
          id: json.data?.id || `MBR-${Date.now().toString().slice(-6)}`,
          nama: newMember.nama.trim(),
          nik: newMember.nik.trim(),
          jk: newMember.jk,
          tempatLahir: newMember.tempatLahir,
          tanggalLahir: newMember.tanggalLahir || '-',
          alamatDomisili: newMember.alamatDomisili || '-',
          golDarah: newMember.golDarah,
          nomorHp: newMember.nomorHp || '-',
          pekerjaan: newMember.pekerjaan,
          jabatan: newMember.jabatan || 'Anggota',
        };
        setMembers((prev) => [...prev, mObj]);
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
        showToast('Data anggota baru berhasil disimpan!');
      } else {
        showToast(`Gagal menambah anggota: ${json.error || 'Kesalahan server'}`);
      }
    } catch (err) {
      console.error('Error adding member:', err);
      showToast('Terjadi kesalahan jaringan saat menambah anggota.');
    }
  };

  const handleDeleteMember = async (memberId: string | number) => {
    const target = members.find((m) => m.id === memberId);
    if (!confirm(`Apakah Anda yakin ingin menghapus data anggota "${target?.nama || 'Anggota'}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/pengurus?id=${memberId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: memberId,
          actorName: 'Verifikator Kesbangpol Mimika',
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

  // Handler Ekspor Excel Data Pengurus & Anggota (Admin)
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
        filenamePrefix: 'Data_Pengurus_dan_Anggota',
      }
    );
    showToast('Data pengurus & anggota berhasil diekspor ke Excel (.xls)');
  };

  // Handler Cetak PDF Register Anggota Resmi (Admin)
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
      title: `REGISTER VERIFIKASI ANGGOTA - ${metadata.namaOrmas || 'ORGANISASI'}`,
      subtitle: `Daftar Keanggotaan Ormas yang Diverifikasi Bakesbangpol Kabupaten Mimika`,
      headers,
      rows,
      keteranganFilter: `Total Anggota Terverifikasi: ${sortedMembers.length} Orang`,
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

  const totalMemberPages = Math.ceil(sortedMembers.length / membersPerPage) || 1;
  const paginatedMembers = sortedMembers.slice(
    (memberPage - 1) * membersPerPage,
    memberPage * membersPerPage
  );

  if (isLoading) {
    return <DetailPengajuanLoading />;
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white shadow-lg text-xs font-medium flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          {toastMessage}
        </div>
      )}

      {/* Page Header */}
      <div className="space-y-3">
        {/* Top Breadcrumb Nav & ID */}
        <div className="flex items-center justify-between px-1">
          <Link
            href="/dashboard/pengajuan"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 19l-7-7 7-7" />
            </svg>
            Daftar Pengajuan
          </Link>

          <span className="text-[11px] font-mono text-[#86868B]">
            ID: {id}
          </span>
        </div>

        {/* Title & Header Summary Card */}
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="px-2.5 py-0.5 text-[11px] font-medium bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF] rounded-full">
                  Pendaftaran Organisasi
                </span>
                <TableBadge status={currentStatus} />
                {pendaftarEmail && (
                  <span className="px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] rounded-full flex items-center gap-1">
                    <span>{pendaftarEmail}</span>
                  </span>
                )}
              </div>
              <h1 className="text-[20px] sm:text-[24px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em]">
                {metadata.namaOrmas || 'Formulir Pengajuan Baru'}{' '}
                {metadata.namaSingkat ? (
                  <span className="text-[#86868B] text-[16px] font-normal">({metadata.namaSingkat})</span>
                ) : null}
              </h1>
            </div>

            {/* Kelengkapan Berkas Progress Pill */}
            <div className="bg-[#F5F5F7] dark:bg-white/[0.06] px-4 py-3 rounded-2xl shrink-0 self-start sm:self-auto">
              <div className="flex items-center gap-3">
                <div>
                  <p className="text-[11px] font-medium text-[#86868B]">Kelengkapan Berkas</p>
                  <p className={`text-[13px] font-semibold tabular-nums mt-0.5 ${
                    currentCompleteness >= 80
                      ? 'text-[#1D8A38] dark:text-[#30D158]'
                      : currentCompleteness >= 50
                      ? 'text-[#B26A00] dark:text-[#FFB340]'
                      : 'text-[#D70015] dark:text-[#FF6961]'
                  }`}>
                    {currentCompleteness}% ({completeness.completed}/{completeness.total})
                  </p>
                </div>
                <div className="w-24 bg-black/[0.08] dark:bg-white/[0.1] h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      currentCompleteness >= 80
                        ? 'bg-[#34C759]'
                        : currentCompleteness >= 50
                        ? 'bg-[#FF9F0A]'
                        : 'bg-[#FF3B30]'
                    }`}
                    style={{ width: `${currentCompleteness}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Log Aktivitas Card */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-3">
        <div className="flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white">
                Log Aktivitas
              </h2>
              <p className="text-[11px] text-[#86868B]">Riwayat jejak audit &amp; permohonan pendaftaran</p>
            </div>
          </div>
          <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] px-2.5 py-0.5 rounded-full">
            {logs.length} aktivitas
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7]">
            <thead className="text-[#86868B] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
              <tr>
                <th className="py-2.5 px-4 w-44 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Aktivitas</th>
                <th className="py-2.5 px-4 font-medium">Pesan</th>
                <th className="py-2.5 px-4 font-medium">Oleh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[12px] text-[#86868B]">
                    Belum ada log aktivitas tercatat.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((log, i) => (
                  <tr key={`${safeLogPage}-${i}`} className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-[#86868B]">{log.timestamp}</td>
                    <td className="py-2.5 px-4 font-medium text-[#1D1D1F] dark:text-white">{log.aktivitas}</td>
                    <td className="py-2.5 px-4 text-[#6E6E73] dark:text-[#98989D]">{log.pesan}</td>
                    <td className="py-2.5 px-4 font-medium">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                        {log.oleh}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {logs.length > LOGS_PER_PAGE && (
          <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
            <span className="tabular-nums">
              Menampilkan {(safeLogPage - 1) * LOGS_PER_PAGE + 1}–
              {Math.min(safeLogPage * LOGS_PER_PAGE, logs.length)} dari {logs.length} entri
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                disabled={safeLogPage <= 1}
                className="px-3 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white hover:bg-black/[0.03] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Sebelumnya
              </button>
              <span className="px-2.5 py-1 font-medium text-[#1D1D1F] dark:text-white tabular-nums">
                {safeLogPage} / {totalLogPages}
              </span>
              <button
                type="button"
                onClick={() => setLogPage((p) => Math.min(totalLogPages, p + 1))}
                disabled={safeLogPage >= totalLogPages}
                className="px-3 py-1 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white hover:bg-black/[0.03] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Apple Segmented Tab Controller */}
      <div className="bg-[#E8E8ED]/80 dark:bg-white/[0.06] rounded-2xl p-1.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1">
          {[
            {
              id: 'status',
              label: '1. Status & Approval',
              icon: (
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              ),
            },
            {
              id: 'metadata',
              label: '2. Metadata',
              icon: (
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ),
            },
            {
              id: 'dokumen',
              label: '3. Dokumen',
              icon: (
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              ),
            },
            {
              id: 'surat',
              label: '4. Surat',
              icon: (
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              ),
            },
            {
              id: 'pengurus',
              label: '5. Pengurus',
              icon: (
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              ),
            },
            {
              id: 'anggota',
              label: '6. Anggota',
              icon: (
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              ),
            },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() =>
                setActiveTab(
                  tab.id as 'status' | 'metadata' | 'dokumen' | 'surat' | 'pengurus' | 'anggota'
                )
              }
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[12px] font-medium transition-colors text-center cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] font-semibold'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: STATUS & APPROVAL */}
      {activeTab === 'status' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card Status Organisasi */}
          <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06] pb-3">
              <h2 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white">
                Status Organisasi
              </h2>
              <span className="text-[11px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 px-2.5 py-0.5 rounded-full">
                Terverifikasi Sistem
              </span>
            </div>

            <div className="text-[12px] divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Nama Organisasi</span>
                <span className="font-semibold text-[#1D1D1F] dark:text-white">{metadata.namaOrmas || '-'}</span>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Nama Singkat</span>
                <span className="font-medium text-[#1D1D1F] dark:text-white">{metadata.namaSingkat || '-'}</span>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Alamat Kantor / Sekretariat</span>
                <span className="font-medium text-[#1D1D1F] dark:text-white">{metadata.alamat || '-'}</span>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Kode Pos</span>
                <span className="font-mono text-[#1D1D1F] dark:text-white">{metadata.kodePos || '-'}</span>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">No. Telepon</span>
                <span className="font-medium text-[#1D1D1F] dark:text-white">{metadata.telepon || '-'}</span>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Email Pemohon</span>
                <span className="font-medium text-[#0071E3] dark:text-[#0A84FF]">
                  {pendaftarEmail || 'Tidak ada email'}
                </span>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Nama Pendaftar</span>
                <span className="font-medium text-[#1D1D1F] dark:text-white">
                  {pendaftarNama || ketuaNama || '-'}
                </span>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Status</span>
                <div>
                  <TableBadge status={currentStatus} />
                </div>
              </div>
              <div className="py-2.5 grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-[#86868B]">Kelengkapan Data</span>
                <div className="space-y-1.5 w-full">
                  <div className="flex items-center gap-3 w-full">
                    <span className="font-semibold text-[#1D1D1F] dark:text-white whitespace-nowrap shrink-0 tabular-nums">
                      {currentCompleteness}% ({completeness.completed}/{completeness.total})
                    </span>
                    <div className="flex-1 bg-black/[0.06] dark:bg-white/[0.08] h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          currentCompleteness >= 80
                            ? 'bg-[#34C759]'
                            : currentCompleteness >= 50
                            ? 'bg-[#FF9F0A]'
                            : 'bg-[#FF3B30]'
                        }`}
                        style={{ width: `${currentCompleteness}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                    Dokumen terunggah: {completeness.dokumenUploaded + completeness.suratUploaded}/
                    {completeness.dokumenTotal + completeness.suratTotal} · Terverifikasi: {verifiedCoreCount}/
                    {completeness.dokumenTotal + completeness.suratTotal}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex justify-end">
              <button
                onClick={() =>
                  showToast(
                    currentCompleteness === 100
                      ? 'Kelengkapan Data 100%: Seluruh dokumen & identitas telah lengkap.'
                      : `Kelengkapan Data ${currentCompleteness}%: (${completeness.completed} dari ${completeness.total} item berkas/identitas terisi)`
                  )
                }
                className="px-4 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] rounded-full transition-colors cursor-pointer"
              >
                Periksa Kelengkapan
              </button>
            </div>
          </div>

          {/* Card Approval */}
          <form onSubmit={handleSaveApproval} className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.05] dark:border-white/[0.06] pb-3">
              <h2 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white">
                Approval Verifikator
              </h2>
              <span className="text-[11px] font-medium text-[#86868B]">Aksi Verifikator</span>
            </div>

            <div className="space-y-4 text-[12px]">
              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1.5">Keputusan Status Approval</label>
                <select
                  value={approvalStatus}
                  onChange={(e) => setApprovalStatus(e.target.value as StatusPengajuan)}
                  className="w-full px-3.5 py-2.5 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl font-medium text-[#1D1D1F] dark:text-white outline-none focus:ring-2 focus:ring-[#0071E3]/20 cursor-pointer"
                >
                  <option value="menunggu">Menunggu Verifikasi (menunggu)</option>
                  <option value="disiapkan">Disiapkan (disiapkan)</option>
                  <option value="diajukan">Diajukan (diajukan)</option>
                  <option value="proses">Verifikasi Lapangan (proses)</option>
                  <option value="revisi">Perlu Perbaikan / Revisi (revisi)</option>
                  <option value="ditangguhkan">Ditangguhkan (ditangguhkan)</option>
                  <option value="resmi">Disetujui / Resmi Terdaftar (resmi)</option>
                  <option value="ditolak">Ditolak (ditolak)</option>
                  <option value="bubar">Bubar / Dicabut (bubar)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-[#1D1D1F] dark:text-white mb-1.5">Pesan / Catatan Verifikator</label>
                <textarea
                  rows={5}
                  placeholder="Tuliskan catatan hasil pemeriksaan berkas atau instruksi perbaikan..."
                  value={approvalPesan}
                  onChange={(e) => setApprovalPesan(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[#1D1D1F] dark:text-white outline-none focus:ring-2 focus:ring-[#0071E3]/20"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.06] flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 text-[12px] font-medium text-white bg-[#34C759] hover:bg-[#2EB850] rounded-full transition-colors cursor-pointer"
              >
                Simpan Approval
              </button>
            </div>
          </form>
          </div>

          {/* Ringkasan Gambar & Berkas Dikirim Pemohon (Lihat Dulu & Verifikasi) */}
          <div className={APPLE_CARD_CLASS}>
            <div className="border-b border-black/[0.05] dark:border-white/[0.06] pb-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
                  Gambar &amp; Berkas Dikirim Pemohon
                </h2>
                <p className="text-[12px] text-[#86868B] mt-0.5">
                  Periksa pratinjau gambar/dokumen terkompresi dari pemohon sebelum memverifikasi pengajuan.
                </p>
              </div>
              <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] px-3 py-1 rounded-full self-start sm:self-auto tabular-nums">
                {Object.keys(docDetails).length} berkas terunggah
              </span>
            </div>

            {Object.keys(docDetails).length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {Object.entries(docDetails).map(([key, detail]) => {
                  const isSurat = ['permohonan', ...SURAT_ITEMS.map((s) => s.id)].includes(key);
                  const isImg = Boolean(
                    detail.fileUrl && isImageDocument(detail.format, detail.namaFile)
                  );
                  const stMeta = getDokumenStatusMeta(detail.statusUnggah);
                  const isVerifiedDoc = stMeta.status === 'terverifikasi';

                  return (
                    <div
                      key={key}
                      className="rounded-2xl bg-[#F5F5F7]/75 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white leading-snug">
                            {detail.namaDokumen}
                          </h3>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-medium rounded-full shrink-0 ${
                              stMeta.status === 'terverifikasi'
                                ? 'bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]'
                                : stMeta.status === 'perlu_revisi'
                                ? 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]'
                                : 'bg-[#FF9F0A]/14 text-[#B26A00] dark:text-[#FFB340]'
                            }`}
                          >
                            {stMeta.label}
                          </span>
                        </div>

                        {isImg && detail.fileUrl ? (
                          <button
                            type="button"
                            onClick={() => openDocPreview(key, detail.namaDokumen, detail, isSurat)}
                            className="w-full h-36 rounded-xl overflow-hidden bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] block cursor-pointer group"
                            title="Klik untuk memperbesar & verifikasi"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={detail.fileUrl}
                              alt={detail.namaDokumen}
                              className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform"
                            />
                          </button>
                        ) : (
                          <div className="h-20 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.05] dark:border-white/[0.08] px-3.5 flex items-center gap-3">
                            <span className="w-9 h-9 rounded-lg bg-[#0071E3]/10 text-[#0071E3] text-[11px] font-semibold flex items-center justify-center shrink-0">
                              {detail.format || 'PDF'}
                            </span>
                            <div className="min-w-0">
                              <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white truncate">
                                {detail.namaFile}
                              </p>
                              <p className="text-[11px] text-[#86868B] tabular-nums">
                                {detail.compressedSizeFormatted
                                  ? `${detail.originalSizeFormatted} → ${detail.compressedSizeFormatted}`
                                  : detail.tanggalUnggah || 'Tersimpan di database'}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => openDocPreview(key, detail.namaDokumen, detail, isSurat)}
                          className="flex-1 px-3 py-1.5 text-[11.5px] font-medium rounded-full bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-white hover:bg-black/[0.03] transition-colors cursor-pointer"
                        >
                          Lihat Dulu
                        </button>
                        <button
                          type="button"
                          disabled={verifyingDocId === key}
                          onClick={() =>
                            void handleVerifyDocument(
                              key,
                              detail.namaDokumen,
                              isVerifiedDoc ? 'sudah_unggah' : 'terverifikasi',
                              isSurat
                            )
                          }
                          className={`flex-1 px-3 py-1.5 text-[11.5px] font-medium rounded-full text-white transition-colors cursor-pointer disabled:opacity-50 ${
                            isVerifiedDoc
                              ? 'bg-[#34C759] hover:bg-[#2EB850]'
                              : 'bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF]'
                          }`}
                        >
                          {verifyingDocId === key
                            ? 'Menyimpan...'
                            : isVerifiedDoc
                            ? 'Terverifikasi ✓'
                            : 'Verifikasi'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-[#F5F5F7]/75 dark:bg-white/[0.04] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                <span>Pemohon belum mengunggah berkas atau gambar lampiran.</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('metadata')}
                    className="px-3 py-1.5 rounded-full bg-white dark:bg-[#2C2C2E] border border-black/[0.08] text-[#1D1D1F] dark:text-white font-medium cursor-pointer"
                  >
                    Cek Tab Metadata
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('dokumen')}
                    className="px-3 py-1.5 rounded-full bg-[#0071E3] text-white font-medium cursor-pointer"
                  >
                    Cek Tab Dokumen
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: METADATA */}
      {activeTab === 'metadata' && (
        <form onSubmit={handleSaveMetadata} className={APPLE_CARD_CLASS}>
          <div className="border-b border-black/[0.05] dark:border-white/[0.06] pb-3.5">
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
              Tentang Organisasi
            </h2>
            <p className="text-[12px] text-[#86868B] mt-0.5">
              Identitas dasar dan domisili kantor sekretariat
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label className={APPLE_LABEL_CLASS}>Nama Organisasi</label>
              <input
                type="text"
                value={metadata.namaOrmas}
                onChange={(e) => setMetadata({ ...metadata, namaOrmas: e.target.value })}
                className={`${APPLE_INPUT_CLASS} font-medium`}
              />
            </div>

            <div>
              <label className={APPLE_LABEL_CLASS}>Nama Singkat</label>
              <input
                type="text"
                value={metadata.namaSingkat}
                onChange={(e) => setMetadata({ ...metadata, namaSingkat: e.target.value })}
                className={APPLE_INPUT_CLASS}
              />
            </div>

            <div>
              <label className={APPLE_LABEL_CLASS}>Jenis Organisasi</label>
              <select
                value={metadata.jenisOrganisasi}
                onChange={(e) => setMetadata({ ...metadata, jenisOrganisasi: e.target.value })}
                className={`${APPLE_INPUT_CLASS} cursor-pointer`}
              >
                {withCurrentOption(jenisOptions, metadata.jenisOrganisasi).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={APPLE_LABEL_CLASS}>Alamat Kantor</label>
              <input
                type="text"
                value={metadata.alamat}
                onChange={(e) => setMetadata({ ...metadata, alamat: e.target.value })}
                className={APPLE_INPUT_CLASS}
              />
            </div>

            <div>
              <label className={APPLE_LABEL_CLASS}>Kode Pos</label>
              <input
                type="text"
                value={metadata.kodePos}
                onChange={(e) => setMetadata({ ...metadata, kodePos: e.target.value })}
                className={`${APPLE_INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className={APPLE_LABEL_CLASS}>No. Telepon</label>
              <input
                type="text"
                value={metadata.telepon}
                onChange={(e) => setMetadata({ ...metadata, telepon: e.target.value })}
                className={APPLE_INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2">
              <label className={APPLE_LABEL_CLASS}>Email Pemohon (Akun Terdaftar)</label>
              <input
                type="text"
                value={pendaftarEmail || 'Belum terdaftar'}
                readOnly
                className="w-full px-3.5 py-2.5 bg-[#F5F5F7]/60 dark:bg-white/[0.04] rounded-xl text-[13px] text-[#86868B] outline-none cursor-not-allowed"
              />
            </div>
          </div>

          {/* Lampiran Metadata Organisasi dari Pemohon */}
          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.01em]">
                  Lampiran Metadata dari Pemohon
                </h3>
                <p className="text-[12px] text-[#86868B] mt-0.5">
                  Untuk verifikasi Logo &amp; Foto Kantor organisasi, periksa pada{' '}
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
              <span className="text-[11px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 px-3 py-1 rounded-full self-start sm:self-auto shrink-0">
                Terkompresi &bull; Database
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {METADATA_MEDIA_ITEMS.map((doc) => {
                const detail = docDetails[doc.id];
                const isUploaded = Boolean(uploadedDocs[doc.id] || detail);
                const isVerifiedDoc = detail?.statusUnggah === 'terverifikasi' || (!detail && Boolean(uploadedDocs[doc.id]));
                return (
                  <DocumentChecklistCard
                    key={doc.id}
                    docId={doc.id}
                    title={doc.title}
                    description={doc.desc}
                    formatLabel="PDF / JPG"
                    isMainSpan={doc.id === 'profil_metadata'}
                    isUploaded={isUploaded}
                    isUploading={uploadingDocId === doc.id}
                    isVerifying={verifyingDocId === doc.id}
                    detail={detail}
                    verifyLabel="Verifikasi"
                    openLabel="Lihat Dulu"
                    uploadPlaceholder="Unggah PDF/JPG..."
                    onPreview={(d) => openDocPreview(doc.id, doc.title, d, false)}
                    onUpload={(file) => handleAdminFileUpload(doc.id, doc.title, file, false)}
                    onDelete={() => handleAdminDeleteDocument(doc.id, doc.title, false)}
                    onToggleVerify={() =>
                      void handleVerifyDocument(
                        doc.id,
                        doc.title,
                        isVerifiedDoc ? 'sudah_unggah' : 'terverifikasi',
                        false
                      )
                    }
                  />
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row justify-end gap-2.5">
            <button type="submit" className={APPLE_SECONDARY_BTN_CLASS}>
              Simpan Perubahan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dokumen')}
              className={APPLE_PRIMARY_BTN_CLASS}
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: DOKUMEN KELENGKAPAN */}
      {activeTab === 'dokumen' && (
        <div className={APPLE_CARD_CLASS}>
          <div className="border-b border-black/[0.05] dark:border-white/[0.06] pb-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
                  Dokumen Kelengkapan
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 rounded-full">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
                  </svg>
                  Tersimpan di Database
                </span>
              </div>
              <p className="text-[12px] text-[#86868B] mt-0.5">
                Dokumen persyaratan administrasi terkompresi dan tersimpan di database MySQL
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] px-3 py-1 rounded-full self-start sm:self-auto">
              Format: PDF / JPG
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DOKUMEN_ITEMS.map((doc) => {
              const detail = docDetails[doc.id];
              const isUploaded = Boolean(uploadedDocs[doc.id] || detail);
              const isVerifiedDoc = detail?.statusUnggah === 'terverifikasi' || (!detail && Boolean(uploadedDocs[doc.id]));
              return (
                <DocumentChecklistCard
                  key={doc.id}
                  docId={doc.id}
                  title={doc.title}
                  description={doc.desc}
                  formatLabel="PDF / JPG"
                  isUploaded={isUploaded}
                  isUploading={uploadingDocId === doc.id}
                  isVerifying={verifyingDocId === doc.id}
                  detail={detail}
                  verifyLabel="Verifikasi"
                  openLabel="Lihat Dulu"
                  uploadPlaceholder="Unggah PDF/JPG..."
                  onPreview={(d) => openDocPreview(doc.id, doc.title, d, false)}
                  onUpload={(file) => handleAdminFileUpload(doc.id, doc.title, file, false)}
                  onDelete={() => handleAdminDeleteDocument(doc.id, doc.title, false)}
                  onToggleVerify={() =>
                    void handleVerifyDocument(
                      doc.id,
                      doc.title,
                      isVerifiedDoc ? 'sudah_unggah' : 'terverifikasi',
                      false
                    )
                  }
                />
              );
            })}
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('metadata')}
              className={APPLE_SECONDARY_BTN_CLASS}
            >
              &larr; Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('surat')}
              className={APPLE_PRIMARY_BTN_CLASS}
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: SURAT KELENGKAPAN */}
      {activeTab === 'surat' && (
        <div className={APPLE_CARD_CLASS}>
          <div className="border-b border-black/[0.05] dark:border-white/[0.06] pb-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
                  Surat Kelengkapan
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 rounded-full">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
                  </svg>
                  Tersimpan di Database
                </span>
              </div>
              <p className="text-[12px] text-[#86868B] mt-0.5">
                Surat permohonan, rekomendasi, dan pengesahan resmi terkompresi
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] px-3 py-1 rounded-full self-start sm:self-auto">
              Format: PDF / JPG
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DocumentChecklistCard
              docId="permohonan"
              title="Surat Permohonan Pendaftaran"
              description="Scan Surat Permohonan resmi ditandatangani pengurus dengan ekstensi PDF Max 5 Mb"
              formatLabel="Dokumen Utama"
              isMainSpan
              isUploaded={Boolean(uploadedSurat.permohonan || docDetails.permohonan)}
              isUploading={uploadingDocId === 'permohonan'}
              isVerifying={verifyingDocId === 'permohonan'}
              detail={docDetails.permohonan}
              verifyLabel="Verifikasi Surat"
              openLabel="Lihat Dulu"
              uploadPlaceholder="Pilih file PDF..."
              onPreview={(d) => openDocPreview('permohonan', 'Surat Permohonan Pendaftaran', d, true)}
              onUpload={(file) =>
                handleAdminFileUpload('permohonan', 'Surat Permohonan Pendaftaran', file, true)
              }
              onDelete={() =>
                handleAdminDeleteDocument('permohonan', 'Surat Permohonan Pendaftaran', true)
              }
              onToggleVerify={() => {
                const cur = docDetails.permohonan;
                const isVerified = cur?.statusUnggah === 'terverifikasi' || (!cur && Boolean(uploadedSurat.permohonan));
                void handleVerifyDocument(
                  'permohonan',
                  'Surat Permohonan Pendaftaran',
                  isVerified ? 'sudah_unggah' : 'terverifikasi',
                  true
                );
              }}
            />

            {SURAT_ITEMS.map((surat) => {
              const detail = docDetails[surat.id];
              const isUploaded = Boolean(uploadedSurat[surat.id] || detail);
              const isVerifiedDoc = detail?.statusUnggah === 'terverifikasi' || (!detail && Boolean(uploadedSurat[surat.id]));
              return (
                <DocumentChecklistCard
                  key={surat.id}
                  docId={surat.id}
                  title={surat.title}
                  description={surat.desc}
                  formatLabel="PDF (5MB)"
                  isUploaded={isUploaded}
                  isUploading={uploadingDocId === surat.id}
                  isVerifying={verifyingDocId === surat.id}
                  detail={detail}
                  verifyLabel="Verifikasi"
                  openLabel="Lihat Dulu"
                  uploadPlaceholder="Pilih file PDF..."
                  onPreview={(d) => openDocPreview(surat.id, surat.title, d, true)}
                  onUpload={(file) => handleAdminFileUpload(surat.id, surat.title, file, true)}
                  onDelete={() => handleAdminDeleteDocument(surat.id, surat.title, true)}
                  onToggleVerify={() =>
                    void handleVerifyDocument(
                      surat.id,
                      surat.title,
                      isVerifiedDoc ? 'sudah_unggah' : 'terverifikasi',
                      true
                    )
                  }
                />
              );
            })}
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('dokumen')}
              className={APPLE_SECONDARY_BTN_CLASS}
            >
              &larr; Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pengurus')}
              className={APPLE_PRIMARY_BTN_CLASS}
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: DATA PENGURUS */}
      {activeTab === 'pengurus' && (
        <div className={APPLE_CARD_CLASS}>
          <div className="border-b border-black/[0.05] dark:border-white/[0.06] pb-3.5">
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
              Data Pengurus Inti
            </h2>
            <p className="text-[12px] text-[#86868B] mt-0.5">
              Penanggung jawab utama (Ketua Umum, Sekretaris, Bendahara)
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                key: 'ketua',
                roleTitle: 'Ketua Umum',
                nameLabel: 'Nama Lengkap Ketua',
                value: ketuaNama,
                onChange: setKetuaNama,
                badgeClass: 'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]',
                saveLabel: 'Simpan Data Ketua',
                toastText: 'Data Ketua disimpan',
                slots: [
                  { id: 'foto', label: 'Foto Ketua', hint: '4x6 JPG / PNG / PDF Max 5 MB' },
                  { id: 'ktp', label: 'Foto KTP Ketua', hint: 'JPG / PNG / PDF Max 5 MB' },
                  { id: 'biodata', label: 'File Biodata Ketua', hint: 'PDF / JPG Max 5 MB' },
                ],
              },
              {
                key: 'sekretaris',
                roleTitle: 'Sekretaris',
                nameLabel: 'Nama Lengkap Sekretaris',
                value: sekretarisNama,
                onChange: setSekretarisNama,
                badgeClass: 'bg-[#5E5CE6]/12 text-[#5E5CE6] dark:bg-[#5E5CE6]/20 dark:text-[#818CF8]',
                saveLabel: 'Simpan Data Sekretaris',
                toastText: 'Data Sekretaris disimpan',
                slots: [
                  { id: 'foto', label: 'Foto Sekretaris', hint: '4x6 JPG / PNG / PDF Max 5 MB' },
                  { id: 'ktp', label: 'Foto KTP Sekretaris', hint: 'JPG / PNG / PDF Max 5 MB' },
                  { id: 'biodata', label: 'Biodata Sekretaris', hint: 'PDF / JPG Max 5 MB' },
                ],
              },
              {
                key: 'bendahara',
                roleTitle: 'Bendahara',
                nameLabel: 'Nama Lengkap Bendahara',
                value: bendaharaNama,
                onChange: setBendaharaNama,
                badgeClass: 'bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158]',
                saveLabel: 'Simpan Data Bendahara',
                toastText: 'Data Bendahara disimpan',
                slots: [
                  { id: 'foto', label: 'Foto Bendahara', hint: '4x6 JPG / PNG / PDF Max 5 MB' },
                  { id: 'ktp', label: 'Foto KTP Bendahara', hint: 'JPG / PNG / PDF Max 5 MB' },
                  { id: 'biodata', label: 'Biodata Bendahara', hint: 'PDF / JPG Max 5 MB' },
                ],
              },
            ].map((officer) => (
              <div
                key={officer.key}
                className="p-4 sm:p-5 rounded-2xl bg-[#F5F5F7]/75 dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.08] space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`inline-flex items-center px-3 py-1 text-[11px] font-medium rounded-full ${officer.badgeClass}`}>
                    Jabatan: {officer.roleTitle}
                  </span>
                  <span className="text-[11px] text-[#86868B]">Pengurus Inti</span>
                </div>

                <div>
                  <label className={APPLE_LABEL_CLASS}>{officer.nameLabel}</label>
                  <input
                    type="text"
                    value={officer.value}
                    onChange={(e) => officer.onChange(e.target.value)}
                    placeholder={`Masukkan ${officer.nameLabel.toLowerCase()}...`}
                    className="w-full max-w-md px-3.5 py-2.5 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-[13px] font-medium text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none focus:border-[#0071E3] focus:ring-[3px] focus:ring-[#0071E3]/15 transition-all"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {officer.slots.map((slot) => {
                    const fileKey = `${officer.key}-${slot.id}`;
                    const resolvedDocKey = resolveDokumenKey(slot.label).key;
                    const persistedDetail = docDetails[resolvedDocKey];
                    const selectedName = persistedDetail?.namaFile || officerFiles[fileKey];
                    const isUploadingSlot = uploadingDocId === resolvedDocKey;
                    const slotStatus = persistedDetail
                      ? getDokumenStatusMeta(persistedDetail.statusUnggah)
                      : null;
                    const isImg = Boolean(
                      persistedDetail?.fileUrl &&
                        isImageDocument(persistedDetail.format, persistedDetail.namaFile)
                    );

                    return (
                      <div
                        key={fileKey}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                                {slot.label}
                              </p>
                              <p className="text-[11px] text-[#86868B] mt-0.5">{slot.hint}</p>
                            </div>
                            {slotStatus && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                                  slotStatus.status === 'terverifikasi'
                                    ? 'bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]'
                                    : slotStatus.status === 'perlu_revisi'
                                    ? 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]'
                                    : 'bg-[#FF9F0A]/14 text-[#B26A00] dark:text-[#FFB340]'
                                }`}
                              >
                                {slotStatus.label}
                              </span>
                            )}
                          </div>

                          {persistedDetail && isImg && persistedDetail.fileUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                openDocPreview(
                                  resolvedDocKey,
                                  persistedDetail.namaDokumen,
                                  persistedDetail,
                                  false
                                )
                              }
                              className="w-full h-24 rounded-lg overflow-hidden bg-[#F5F5F7] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.08] cursor-pointer block"
                              title="Klik untuk memperbesar & verifikasi"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={persistedDetail.fileUrl}
                                alt={slot.label}
                                className="w-full h-full object-contain"
                              />
                            </button>
                          )}

                          <span className="block text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] truncate">
                            {isUploadingSlot ? 'Mengompresi & mengunggah...' : selectedName || 'Belum ada berkas'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]">
                          {persistedDetail?.fileUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                openDocPreview(
                                  resolvedDocKey,
                                  persistedDetail.namaDokumen,
                                  persistedDetail,
                                  false
                                )
                              }
                              className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/15 transition-colors cursor-pointer"
                            >
                              Lihat &amp; Verifikasi
                            </button>
                          )}
                          {persistedDetail && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleAdminDeleteDocument(
                                  resolvedDocKey,
                                  persistedDetail.namaDokumen,
                                  false
                                )
                              }
                              className="px-2.5 py-1 text-[11px] font-medium rounded-full text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/10 hover:bg-[#FF3B30]/15 transition-colors cursor-pointer"
                            >
                              Hapus
                            </button>
                          )}
                          <label className="ml-auto px-2.5 py-1 text-[11px] font-medium rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.14] transition-colors cursor-pointer">
                            <span>{persistedDetail ? 'Ganti' : 'Unggah'}</span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              disabled={isUploadingSlot}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) {
                                  setOfficerFiles((prev) => ({ ...prev, [fileKey]: f.name }));
                                  void handleAdminFileUpload(resolvedDocKey, slot.label, f, false);
                                }
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    disabled={savingPengurusRole === officer.roleTitle}
                    onClick={() => void handleSavePengurus(officer.roleTitle, officer.value, officer.toastText)}
                    className={`${APPLE_PRIMARY_BTN_CLASS} disabled:opacity-50`}
                  >
                    {savingPengurusRole === officer.roleTitle ? 'Menyimpan...' : officer.saveLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('surat')}
              className={APPLE_SECONDARY_BTN_CLASS}
            >
              &larr; Sebelumnya
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('anggota')}
              className={APPLE_PRIMARY_BTN_CLASS}
            >
              Selanjutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: ANGGOTA */}
      {activeTab === 'anggota' && (
        <div className="space-y-6">
          {/* Bento Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="text-[11px] font-medium text-[#86868B]">Total Anggota</div>
              <div className="text-[24px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums mt-1">
                {members.length}{' '}
                <span className="text-[12px] font-normal text-[#86868B]">Orang</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="text-[11px] font-medium text-[#86868B]">Pengurus Inti</div>
              <div className="text-[24px] sm:text-[26px] font-semibold text-[#0071E3] dark:text-[#0A84FF] tracking-[-0.03em] tabular-nums mt-1">
                {members.filter((m) => m.jabatan.toLowerCase() !== 'anggota').length}{' '}
                <span className="text-[12px] font-normal text-[#86868B]">Orang</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="text-[11px] font-medium text-[#86868B]">Anggota Biasa</div>
              <div className="text-[24px] sm:text-[26px] font-semibold text-[#1D8A38] dark:text-[#30D158] tracking-[-0.03em] tabular-nums mt-1">
                {members.filter((m) => m.jabatan.toLowerCase() === 'anggota').length}{' '}
                <span className="text-[12px] font-normal text-[#86868B]">Orang</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#1C1C1E] p-4 sm:p-5 rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="text-[11px] font-medium text-[#86868B]">Status Data</div>
              <div className="mt-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#34C759]/12 dark:bg-[#30D158]/15 text-[#1D8A38] dark:text-[#30D158] rounded-full text-[11px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] dark:bg-[#30D158]" />
                  Tersinkron Database
                </span>
              </div>
            </div>
          </div>

          {/* Form Tambah Anggota */}
          <form onSubmit={handleAddMember} className={APPLE_CARD_CLASS}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-black/[0.05] dark:border-white/[0.06] pb-3.5">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
                  Tambah Anggota Baru
                </h2>
                <p className="text-[12px] text-[#86868B] mt-0.5">
                  Tambahkan atau daftarkan anggota ke dalam basis data Ormas ini
                </p>
              </div>
              <span className="px-2.5 py-0.5 text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 rounded-full self-start sm:self-auto">
                Admin Kesbangpol
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={APPLE_LABEL_CLASS}>Nama Lengkap</label>
                <input
                  type="text"
                  required
                  placeholder="Nama lengkap anggota..."
                  value={newMember.nama}
                  onChange={(e) => setNewMember({ ...newMember, nama: e.target.value })}
                  className={APPLE_INPUT_CLASS}
                />
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>NIK (16 Digit)</label>
                <input
                  type="text"
                  maxLength={16}
                  placeholder="16 digit NIK KTP"
                  value={newMember.nik}
                  onChange={(e) => setNewMember({ ...newMember, nik: e.target.value.replace(/\D/g, '') })}
                  className={`${APPLE_INPUT_CLASS} font-mono`}
                />
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>Jabatan Dalam Organisasi</label>
                <select
                  value={newMember.jabatan}
                  onChange={(e) => setNewMember({ ...newMember, jabatan: e.target.value })}
                  className={`${APPLE_INPUT_CLASS} font-medium cursor-pointer`}
                >
                  {withCurrentOption(jabatanOptions, newMember.jabatan).map((jab) => (
                    <option key={jab} value={jab}>
                      {jab}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>Jenis Kelamin</label>
                <select
                  value={newMember.jk}
                  onChange={(e) => setNewMember({ ...newMember, jk: e.target.value as 'Laki-laki' | 'Perempuan' })}
                  className={`${APPLE_INPUT_CLASS} cursor-pointer`}
                >
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>Tempat Lahir</label>
                <input
                  type="text"
                  placeholder="Timika, Jayapura..."
                  value={newMember.tempatLahir}
                  onChange={(e) => setNewMember({ ...newMember, tempatLahir: e.target.value })}
                  className={APPLE_INPUT_CLASS}
                />
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>Tanggal Lahir</label>
                <input
                  type="date"
                  value={newMember.tanggalLahir}
                  onChange={(e) => setNewMember({ ...newMember, tanggalLahir: e.target.value })}
                  className={APPLE_INPUT_CLASS}
                />
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>Nomor HP / WhatsApp</label>
                <input
                  type="tel"
                  placeholder="0822..."
                  value={newMember.nomorHp}
                  onChange={(e) => setNewMember({ ...newMember, nomorHp: e.target.value })}
                  className={APPLE_INPUT_CLASS}
                />
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>Pekerjaan / Profesi</label>
                <input
                  type="text"
                  placeholder="Wiraswasta, ASN..."
                  value={newMember.pekerjaan}
                  onChange={(e) => setNewMember({ ...newMember, pekerjaan: e.target.value })}
                  className={APPLE_INPUT_CLASS}
                />
              </div>

              <div>
                <label className={APPLE_LABEL_CLASS}>Golongan Darah</label>
                <select
                  value={newMember.golDarah}
                  onChange={(e) => setNewMember({ ...newMember, golDarah: e.target.value })}
                  className={`${APPLE_INPUT_CLASS} cursor-pointer`}
                >
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="AB">AB</option>
                  <option value="O">O</option>
                  <option value="-">- (Belum Tahu)</option>
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className={APPLE_LABEL_CLASS}>Alamat Domisili Lengkap</label>
                <input
                  type="text"
                  placeholder="Alamat domisili lengkap di Kabupaten Mimika"
                  value={newMember.alamatDomisili}
                  onChange={(e) => setNewMember({ ...newMember, alamatDomisili: e.target.value })}
                  className={APPLE_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] flex justify-end">
              <button
                type="submit"
                className={`${APPLE_PRIMARY_BTN_CLASS} inline-flex items-center justify-center gap-1.5`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span>Tambah Anggota</span>
              </button>
            </div>
          </form>

          {/* Daftar Anggota & Pengurus */}
          <div className={APPLE_CARD_CLASS}>
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-black/[0.05] dark:border-white/[0.06] pb-3.5">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
                  Daftar Anggota &amp; Pengurus ({members.length})
                </h2>
                <p className="text-[12px] text-[#86868B] mt-0.5">
                  Verifikasi data keanggotaan Ormas yang diajukan oleh pemohon
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px]">
                  <input
                    type="text"
                    placeholder="Cari nama, NIK, profesi..."
                    value={memberSearch}
                    onChange={(e) => {
                      setMemberSearch(e.target.value);
                      setMemberPage(1);
                    }}
                    className="w-full pl-9 pr-3.5 py-2 text-[12px] bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none border border-transparent focus:border-[#0071E3] focus:bg-white dark:focus:bg-[#2C2C2E] focus:ring-[3px] focus:ring-[#0071E3]/15 transition-all"
                  />
                  <svg className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>

                <select
                  value={memberJabatanFilter}
                  onChange={(e) => {
                    setMemberJabatanFilter(e.target.value);
                    setMemberPage(1);
                  }}
                  className="bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full px-3.5 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white outline-none cursor-pointer"
                >
                  <option value="all">Semua Jabatan</option>
                  <option value="Ketua">Ketua</option>
                  <option value="Sekretaris">Sekretaris</option>
                  <option value="Bendahara">Bendahara</option>
                  <option value="Anggota">Anggota</option>
                </select>

                <button
                  type="button"
                  onClick={handleExportMembersExcel}
                  className="px-3.5 py-2 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 hover:bg-[#34C759]/20 border border-[#34C759]/25 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Ekspor data pengurus inti & daftar anggota ke Excel (.xls)"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Ekspor Excel</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintMembersPdf}
                  className="px-3.5 py-2 text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 hover:bg-[#0071E3]/18 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Cetak register resmi anggota format PDF"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  <span>Cetak PDF</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-black/[0.05] dark:border-white/[0.08] rounded-xl">
              <table className="w-full text-left text-[12px] text-[#1D1D1F] dark:text-[#F5F5F7] min-w-[850px]">
                <thead className="text-[#86868B] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
                  <tr>
                    <th className="py-3 px-3 w-12 text-center font-medium">No</th>
                    <th
                      onClick={() => handleMemberSort('nama')}
                      className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors font-medium"
                    >
                      <div className="flex items-center gap-1">
                        <span>Nama Lengkap</span>
                        <span>
                          {memberSortField === 'nama' ? (memberSortOrder === 'asc' ? '↑' : '↓') : '↕'}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => handleMemberSort('nik')}
                      className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors font-medium"
                    >
                      <div className="flex items-center gap-1">
                        <span>NIK</span>
                        <span>
                          {memberSortField === 'nik' ? (memberSortOrder === 'asc' ? '↑' : '↓') : '↕'}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => handleMemberSort('jabatan')}
                      className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors font-medium"
                    >
                      <div className="flex items-center gap-1">
                        <span>Jabatan</span>
                        <span>
                          {memberSortField === 'jabatan' ? (memberSortOrder === 'asc' ? '↑' : '↓') : '↕'}
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => handleMemberSort('jk')}
                      className="py-3 px-3 cursor-pointer hover:text-[#1D1D1F] dark:hover:text-white transition-colors text-center font-medium"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>JK</span>
                        <span>
                          {memberSortField === 'jk' ? (memberSortOrder === 'asc' ? '↑' : '↓') : '↕'}
                        </span>
                      </div>
                    </th>
                    <th className="py-3 px-4 font-medium">Tempat, Tanggal Lahir</th>
                    <th className="py-3 px-4 font-medium">Alamat Domisili</th>
                    <th className="py-3 px-4 font-medium">Kontak &amp; Profesi</th>
                    <th className="py-3 px-4 text-center font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                  {paginatedMembers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-[#86868B]">
                        <div className="max-w-xs mx-auto space-y-2">
                          <svg className="w-10 h-10 mx-auto text-[#86868B]/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                          <p className="font-medium text-[#1D1D1F] dark:text-white text-[13px]">
                            Belum ada anggota terdaftar
                          </p>
                          <p className="text-[11px] text-[#86868B]">
                            Pemohon belum mengunggah daftar anggota, atau gunakan formulir di atas untuk menambahkan.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedMembers.map((m, idx) => {
                      const globalIdx = (memberPage - 1) * membersPerPage + idx + 1;
                      const isLeader = ['ketua', 'wakil ketua', 'sekretaris', 'bendahara'].some((k) =>
                        m.jabatan.toLowerCase().includes(k)
                      );
                      return (
                        <tr key={m.id} className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors">
                          <td className="py-3.5 px-3 text-center text-[#86868B] tabular-nums">{globalIdx}</td>
                          <td className="py-3.5 px-4 font-medium text-[#1D1D1F] dark:text-white">
                            {m.nama}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-[#6E6E73] dark:text-[#98989D] whitespace-nowrap">
                            {m.nik || '-'}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                                isLeader
                                  ? 'bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF]'
                                  : 'bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]'
                              }`}
                            >
                              {m.jabatan}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-center font-medium">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                m.jk === 'Perempuan'
                                  ? 'bg-pink-500/10 text-pink-600 dark:text-pink-400'
                                  : 'bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]'
                              }`}
                            >
                              {m.jk === 'Perempuan' ? 'P' : 'L'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#1D1D1F] dark:text-white">
                              {m.tempatLahir || '-'}
                            </div>
                            <div className="text-[11px] font-mono text-[#86868B]">
                              {m.tanggalLahir || '-'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 max-w-[200px] truncate text-[#6E6E73] dark:text-[#98989D]" title={m.alamatDomisili}>
                            {m.alamatDomisili || '-'}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-[#1D1D1F] dark:text-white font-medium">
                              {m.nomorHp || '-'}
                            </div>
                            <div className="text-[11px] text-[#86868B] flex items-center gap-1.5 mt-0.5">
                              <span>{m.pekerjaan || '-'}</span>
                              {m.golDarah && m.golDarah !== '-' && (
                                <span className="px-1.5 py-0.2 bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961] rounded-full font-medium text-[10px]">
                                  {m.golDarah}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center">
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
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Apple Pagination Controls */}
            <div className="pt-3.5 border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
              <div className="flex items-center gap-2.5">
                <span className="tabular-nums">
                  Menampilkan {paginatedMembers.length > 0 ? (memberPage - 1) * membersPerPage + 1 : 0} &ndash;{' '}
                  {Math.min(memberPage * membersPerPage, sortedMembers.length)} dari {sortedMembers.length} anggota
                </span>
                <span className="text-black/15 dark:text-white/15">|</span>
                <div className="flex items-center gap-1.5">
                  <span>Per hal:</span>
                  <select
                    value={membersPerPage}
                    onChange={(e) => {
                      setMembersPerPage(Number(e.target.value));
                      setMemberPage(1);
                    }}
                    className="bg-[#F5F5F7] dark:bg-white/[0.08] rounded-full px-2.5 py-1 text-[12px] font-medium text-[#1D1D1F] dark:text-white outline-none cursor-pointer"
                  >
                    <option value="5">5</option>
                    <option value="10">10</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                <button
                  type="button"
                  disabled={memberPage === 1}
                  onClick={() => setMemberPage(1)}
                  className="px-3 py-1.5 bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] dark:hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed rounded-full font-medium text-[#1D1D1F] dark:text-white transition-colors cursor-pointer"
                >
                  Pertama
                </button>
                <button
                  type="button"
                  disabled={memberPage === 1}
                  onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] dark:hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed rounded-full font-medium text-[#1D1D1F] dark:text-white transition-colors cursor-pointer"
                >
                  Sebelumnya
                </button>
                <span className="px-3.5 py-1.5 font-semibold text-white bg-[#0071E3] dark:bg-[#0A84FF] rounded-full tabular-nums">
                  {memberPage} / {totalMemberPages}
                </span>
                <button
                  type="button"
                  disabled={memberPage >= totalMemberPages}
                  onClick={() => setMemberPage((p) => Math.min(totalMemberPages, p + 1))}
                  className="px-3 py-1.5 bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] dark:hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed rounded-full font-medium text-[#1D1D1F] dark:text-white transition-colors cursor-pointer"
                >
                  Selanjutnya
                </button>
                <button
                  type="button"
                  disabled={memberPage >= totalMemberPages}
                  onClick={() => setMemberPage(totalMemberPages)}
                  className="px-3 py-1.5 bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] dark:hover:bg-white/[0.14] disabled:opacity-40 disabled:cursor-not-allowed rounded-full font-medium text-[#1D1D1F] dark:text-white transition-colors cursor-pointer"
                >
                  Terakhir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau & Verifikasi Berkas Langsung (Lihat Dulu & Verifikasi) */}
      <AppleModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        maxWidth="2xl"
        title={previewDoc?.title || 'Pratinjau Berkas'}
        subtitle={
          previewDoc
            ? `${previewDoc.detail.namaFile}${
                previewDoc.detail.compressedSizeFormatted
                  ? ` · ${previewDoc.detail.originalSizeFormatted} → ${previewDoc.detail.compressedSizeFormatted}`
                  : ''
              }`
            : undefined
        }
        headerMeta={
          previewDoc ? (
            <span
              className={`px-2.5 py-0.5 text-[11px] font-medium rounded-full ${
                previewDoc.detail.statusUnggah === 'terverifikasi'
                  ? 'bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]'
                  : previewDoc.detail.statusUnggah === 'perlu_revisi'
                  ? 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]'
                  : 'bg-[#FF9F0A]/14 text-[#B26A00] dark:text-[#FFB340]'
              }`}
            >
              {getDokumenStatusMeta(previewDoc.detail.statusUnggah).label}
            </span>
          ) : undefined
        }
        footer={
          previewDoc ? (
            <>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className={APPLE_MODAL_BTN_SECONDARY}
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={verifyingDocId === previewDoc.key}
                onClick={() =>
                  void handleVerifyDocument(
                    previewDoc.key,
                    previewDoc.title,
                    'perlu_revisi',
                    previewDoc.isSurat,
                    verifyNote
                  )
                }
                className="px-4 py-2 text-[12px] font-medium text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/10 hover:bg-[#FF3B30]/15 rounded-full transition-colors cursor-pointer disabled:opacity-50"
              >
                Minta Revisi
              </button>
              <button
                type="button"
                disabled={verifyingDocId === previewDoc.key}
                onClick={() =>
                  void handleVerifyDocument(
                    previewDoc.key,
                    previewDoc.title,
                    'terverifikasi',
                    previewDoc.isSurat,
                    verifyNote
                  )
                }
                className={APPLE_MODAL_BTN_PRIMARY}
              >
                {verifyingDocId === previewDoc.key ? 'Menyimpan...' : 'Setujui & Verifikasi ✓'}
              </button>
            </>
          ) : undefined
        }
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] p-3 flex items-center justify-center min-h-[260px]">
              {isImageDocument(previewDoc.detail.format, previewDoc.detail.namaFile) ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewDoc.detail.fileUrl}
                  alt={previewDoc.title}
                  className="max-h-[55vh] w-auto rounded-xl object-contain"
                />
              ) : (
                <iframe
                  src={previewDoc.detail.fileUrl}
                  title={previewDoc.title}
                  className="w-full h-[55vh] rounded-xl bg-white"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-[#86868B]">
                Diunggah: {previewDoc.detail.tanggalUnggah || 'Tersimpan di database MySQL'}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.detail.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white font-medium hover:bg-black/[0.05]"
                >
                  Buka di Tab Baru ↗
                </a>
                <a
                  href={`${previewDoc.detail.fileUrl}?download=1`}
                  className="px-3 py-1.5 rounded-full bg-[#0071E3]/10 text-[#0071E3] dark:text-[#0A84FF] font-medium hover:bg-[#0071E3]/15"
                >
                  Unduh Berkas
                </a>
              </div>
            </div>

            <div>
              <label className={APPLE_LABEL_CLASS}>
                Catatan Verifikator untuk Berkas Ini (Opsional)
              </label>
              <input
                type="text"
                value={verifyNote}
                onChange={(e) => setVerifyNote(e.target.value)}
                placeholder="Misal: Foto jelas & sesuai, atau Mohon unggah ulang resolusi lebih jelas..."
                className={APPLE_INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </AppleModal>
    </div>
  );
}