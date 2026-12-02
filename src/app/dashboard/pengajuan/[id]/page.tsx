'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import DocumentChecklistCard from '@/components/dashboard/DocumentChecklistCard';
import DetailPengajuanLoading from '@/app/dashboard/pengajuan/[id]/loading';
import { StatusPengajuan } from '@/types/dashboard';
import { getSubmissionById, syncSubmissionsFromApi, updateSubmissionStatus } from '@/services/submissionStorage';
import { compressDocument } from '@/utils/fileCompression';
import { exportToCsv, printReportPdf } from '@/utils/exportUtils';
import { createNotification } from '@/services/notificationService';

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
  originalSizeFormatted?: string;
  compressedSizeFormatted?: string;
  ratio?: string;
  tanggalUnggah?: string;
  inDatabase?: boolean;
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

  // Tab 1 Form State (Status & Approval)
  const [approvalStatus, setApprovalStatus] = useState<StatusPengajuan>('diajukan');
  const [approvalPesan, setApprovalPesan] = useState('');
  const [currentStatus, setCurrentStatus] = useState<string>('diajukan');

  // Tab 2 Form State (Metadata)
  const [metadata, setMetadata] = useState({
    namaOrmas: '',
    namaSingkat: '',
    jenisOrganisasi: '',
    alamat: '',
    kodePos: '',
    telepon: '',
  });
  const [pendaftarEmail, setPendaftarEmail] = useState('');
  const [pendaftarNama, setPendaftarNama] = useState('');

  // Tab 5 Pengurus State
  const [ketuaNama, setKetuaNama] = useState('');
  const [sekretarisNama, setSekretarisNama] = useState('');
  const [bendaharaNama, setBendaharaNama] = useState('');
  const [officerFiles, setOfficerFiles] = useState<Record<string, string>>({});

  // Tab 6 Member State & Form
  const [members, setMembers] = useState<MemberItem[]>([]);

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

  // Dokumen details state
  const [docDetails, setDocDetails] = useState<Record<string, UploadedDocDetail>>({});
  const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const applySubmission = (sub: NonNullable<ReturnType<typeof getSubmissionById>>) => {
      if (!isMounted) return;

      setPendaftarEmail(sub.email || sub.pendaftarEmail || '');
      setPendaftarNama(sub.pendaftar || sub.ketuaUmum || '');
      setMetadata({
        namaOrmas: sub.namaOrmas || '',
        namaSingkat: sub.singkatan || '',
        jenisOrganisasi: sub.jenisOrmas || 'ORMAS',
        alamat: sub.alamat || '',
        kodePos: sub.kodePos || '99910',
        telepon: sub.telepon || '',
      });
      setKetuaNama(sub.ketuaUmum || sub.pendaftar || '');

      setCurrentStatus(sub.status || 'diajukan');
      setApprovalStatus(sub.status || 'diajukan');

      setLogs([
        {
          timestamp: `${sub.tanggalPengajuan} 08:30:00`,
          aktivitas: `Pengajuan disiapkan dan didaftarkan oleh ${sub.namaOrmas}`,
          pesan: sub.catatan || `Pendaftaran diajukan secara daring melalui portal Ormas Mimika (No: ${sub.nomorRegistrasi || sub.id})`,
          oleh: sub.namaOrmas,
        },
        {
          timestamp: `${sub.tanggalPengajuan} 09:00:00`,
          aktivitas: `Berkas permohonan masuk ke sistem verifikasi Bakesbangpol Mimika`,
          pesan: 'Menunggu pemeriksaan berkas dan administrasi oleh petugas verifikator',
          oleh: 'Sistem SI-ORMAS',
        },
      ]);

      // Ambil riwayat log aktivitas tambahan dari API jika ada
      if (sub.namaOrmas) {
        fetch(`/api/aktivitas?namaOrmas=${encodeURIComponent(sub.namaOrmas)}`)
          .then((res) => res.json())
          .then((json) => {
            if (isMounted && json.success && Array.isArray(json.data) && json.data.length > 0) {
              setLogs(json.data);
            }
          })
          .catch(() => {});
      }

      // Ambil dokumen tambahan dari API jika ada
      const ormasQuery = sub.namaOrmas ? encodeURIComponent(sub.namaOrmas) : '';
      if (ormasQuery) {
        fetch(`/api/dokumen?namaOrmas=${ormasQuery}`)
          .then((res) => res.json())
          .then((json) => {
            if (!isMounted) return;
            if (json.success && Array.isArray(json.data) && json.data.length > 0) {
              const docMap: Record<string, UploadedDocDetail> = {};
              const upDocs: Record<string, boolean> = {};
              const upSurat: Record<string, boolean> = {};

              const titleToKey: Record<string, { key: string; isSurat: boolean }> = {
                'logo organisasi': { key: 'logo', isSurat: false },
                'foto kantor': { key: 'foto', isSurat: false },
                'akta notaris': { key: 'akta', isSurat: false },
                'npwp': { key: 'npwp', isSurat: false },
                'ad / art': { key: 'adart', isSurat: false },
                'dokumen program kerja': { key: 'program', isSurat: false },
                'dokumen bukti kepemilikan': { key: 'kepemilikan', isSurat: false },
                'dokumen susunan pengurus': { key: 'susunan', isSurat: false },
                'surat permohonan pendaftaran': { key: 'permohonan', isSurat: true },
                'surat permohonan': { key: 'permohonan', isSurat: true },
                'surat keterangan domisili': { key: 'domisili', isSurat: true },
                'scan formulir': { key: 'formulir', isSurat: true },
                'surat pernyataan': { key: 'pernyataan', isSurat: true },
                'surat keabsahan': { key: 'keabsahan', isSurat: true },
                'surat pengantar keabsahan': { key: 'pengantar', isSurat: true },
                'surat pengesahan kemenkumham / kemendagri': { key: 'kemenkumham', isSurat: true },
              };

              json.data.forEach((item: any) => {
                const lowerTitle = (item.namaDokumen || '').toLowerCase();
                let matched = titleToKey[lowerTitle];
                if (!matched) {
                  const foundKey = Object.keys(titleToKey).find((k) => lowerTitle.includes(k));
                  if (foundKey) matched = titleToKey[foundKey];
                }

                const key = matched ? matched.key : lowerTitle.replace(/[^a-z0-9]/g, '_');
                const isSurat = matched ? matched.isSurat : false;

                if (isSurat) {
                  upSurat[key] = true;
                } else {
                  upDocs[key] = true;
                }

                docMap[key] = {
                  id: item.id,
                  namaDokumen: item.namaDokumen,
                  namaFile: item.namaFile || `${item.namaDokumen}.pdf`,
                  fileUrl: item.fileUrl || '/uploads/dokumen/sample_dokumen.pdf',
                  originalSizeFormatted: '2.4 MB',
                  compressedSizeFormatted: '512 KB',
                  ratio: '78%',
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

              setDocDetails((prev) => ({ ...docMap, ...prev }));
              setUploadedDocs((prev) => ({ ...upDocs, ...prev }));
              setUploadedSurat((prev) => ({ ...upSurat, ...prev }));
            }
          })
          .catch(() => {});
      }

      // Ambil anggota tambahan dari API jika ada
      if (sub.namaOrmas) {
        fetch(`/api/pengurus?namaOrmas=${encodeURIComponent(sub.namaOrmas)}`)
          .then((res) => res.json())
          .then((json) => {
            if (isMounted && json.success && Array.isArray(json.data) && json.data.length > 0) {
              const mapped: MemberItem[] = json.data.map((item: any, idx: number) => ({
                id: item.id || idx + 1,
                nama: item.nama,
                nik: item.nik,
                jk: item.jk || 'Laki-laki',
                tempatLahir: item.tempatLahir || '',
                tanggalLahir: item.tanggalLahir || '-',
                alamatDomisili: item.alamat || '',
                golDarah: item.golDarah || 'A',
                nomorHp: item.telepon || '',
                pekerjaan: item.pekerjaan || '',
                jabatan: item.jabatan || 'Anggota',
              }));
              setMembers(mapped);

              const ketua = json.data.find((p: any) => p.jabatan === 'Ketua' || p.jabatan === 'Ketua Umum');
              if (ketua && ketua.nama) setKetuaNama(ketua.nama);
              const sek = json.data.find((p: any) => p.jabatan === 'Sekretaris' || p.jabatan === 'Sekretaris Umum');
              if (sek && sek.nama) setSekretarisNama(sek.nama);
              const ben = json.data.find((p: any) => p.jabatan === 'Bendahara' || p.jabatan === 'Bendahara Umum');
              if (ben && ben.nama) setBendaharaNama(ben.nama);
            }
          })
          .catch(() => {});
      }
    };

    const loadCurrent = () => {
      const cachedSub = getSubmissionById(id);
      if (cachedSub) {
        applySubmission(cachedSub);
        setIsLoading(false);
      } else {
        syncSubmissionsFromApi()
          .then((list) => {
            const found = list.find((s) => s.id === id || s.nomorRegistrasi === id);
            if (found) applySubmission(found);
          })
          .finally(() => {
            if (isMounted) setIsLoading(false);
          });
      }
    };

    loadCurrent();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleSaveApproval = (e: React.FormEvent) => {
    e.preventDefault();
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
    updateSubmissionStatus(id, approvalStatus, approvalPesan);

    // Kirim notifikasi sistem resmi ke pihak Ormas pemohon
    const statusLower = String(approvalStatus).toLowerCase();
    const statusLabel =
      statusLower === 'disetujui' || statusLower === 'resmi'
        ? 'Disetujui (SKT Terbit)'
        : statusLower === 'proses'
        ? 'Sedang Diproses / Verifikasi Lapangan'
        : statusLower === 'ditangguhkan' || statusLower === 'revisi'
        ? 'Perlu Perbaikan / Revisi Berkas'
        : statusLower === 'ditolak'
        ? 'Ditolak'
        : approvalStatus;

    createNotification({
      title: `Status Permohonan SKT: ${statusLabel}`,
      message: approvalPesan
        ? `Bakesbangpol Kabupaten Mimika memperbarui status permohonan SKT ${metadata.namaOrmas || 'organisasi Anda'} menjadi "${statusLabel}". Catatan Verifikator: "${approvalPesan}"`
        : `Bakesbangpol Kabupaten Mimika memperbarui status permohonan SKT ${metadata.namaOrmas || 'organisasi Anda'} menjadi "${statusLabel}".`,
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
    try {
      setUploadingDocId(docId);
      showToast(`Mengompresi ${title}...`);

      const compResult = await compressDocument(rawFile);
      let fileUrl = '/uploads/dokumen/sample_dokumen.pdf';
      if (compResult.file.size <= 120 * 1024) {
        try {
          fileUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '/uploads/dokumen/sample_dokumen.pdf');
            reader.onerror = () => resolve('/uploads/dokumen/sample_dokumen.pdf');
            reader.readAsDataURL(compResult.file);
          });
        } catch {
          // fallback
        }
      }

      const nowStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      const nextDocDetail: UploadedDocDetail = {
        id: `DOC-${Date.now().toString().slice(-6)}`,
        namaDokumen: title,
        namaFile: compResult.file.name,
        fileUrl,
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

        showToast(`${title} berhasil dikompresi (${compResult.ratio}%) & disimpan.`);
      } else {
        showToast(`Gagal mengunggah: ${resJson.error || 'Kesalahan server'}`);
      }
    } catch (err: any) {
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

  // Calculate completeness percentage dynamically
  const calculateCompleteness = () => {
    let completed = 0;
    let total = 0;

    // 1. Metadata fields (6 items)
    const metaKeys = ['namaOrmas', 'namaSingkat', 'jenisOrganisasi', 'alamat', 'kodePos', 'telepon'] as const;
    metaKeys.forEach((key) => {
      total += 1;
      if (metadata[key] && metadata[key].trim() !== '') completed += 1;
    });

    // 2. Dokumen items (8 items)
    const docKeys = Object.keys(uploadedDocs);
    total += docKeys.length;
    docKeys.forEach((key) => {
      if (uploadedDocs[key]) completed += 1;
    });

    // 3. Surat items (7 items)
    const suratKeys = Object.keys(uploadedSurat);
    total += suratKeys.length;
    suratKeys.forEach((key) => {
      if (uploadedSurat[key]) completed += 1;
    });

    // 4. Pengurus (3 items)
    total += 3;
    if (ketuaNama.trim() !== '') completed += 1;
    if (sekretarisNama.trim() !== '') completed += 1;
    if (bendaharaNama.trim() !== '') completed += 1;

    // 5. Anggota (1 item)
    total += 1;
    if (members.length > 0) completed += 1;

    return {
      percentage: Math.round((completed / total) * 100),
      completed,
      total,
      remaining: total - completed,
    };
  };

  const completeness = calculateCompleteness();
  const currentCompleteness = completeness.percentage;

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/ormas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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

  // Handler Ekspor CSV Daftar Anggota (Admin)
  const handleExportMembersCsv = () => {
    const headers = [
      'No',
      'Nama Lengkap',
      'NIK',
      'Jabatan Dalam Ormas',
      'Jenis Kelamin',
      'Tempat Lahir',
      'Tanggal Lahir',
      'Alamat Domisili',
      'Golongan Darah',
      'Nomor HP / WhatsApp',
      'Pekerjaan',
    ];

    const rows = sortedMembers.map((m, idx) => [
      idx + 1,
      m.nama,
      m.nik || '-',
      m.jabatan,
      m.jk,
      m.tempatLahir || '-',
      m.tanggalLahir,
      m.alamatDomisili || '-',
      m.golDarah || '-',
      m.nomorHp || '-',
      m.pekerjaan || '-',
    ]);

    const safeName = (metadata.namaOrmas || 'Ormas').replace(/[^a-zA-Z0-9_-]/g, '_');
    const timestamp = new Date().toISOString().slice(0, 10);
    exportToCsv(`Verifikasi_Anggota_${safeName}_${timestamp}`, headers, rows);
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
              {logs.map((log, i) => (
                <tr key={i} className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors">
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#86868B]">{log.timestamp}</td>
                  <td className="py-2.5 px-4 font-medium text-[#1D1D1F] dark:text-white">{log.aktivitas}</td>
                  <td className="py-2.5 px-4 text-[#6E6E73] dark:text-[#98989D]">{log.pesan}</td>
                  <td className="py-2.5 px-4 font-medium">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                      {log.oleh}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
              onClick={() => setActiveTab(tab.id as any)}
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
                  <option value="disiapkan">disiapkan</option>
                  <option value="diajukan">diajukan</option>
                  <option value="ditolak">ditolak</option>
                  <option value="resmi">resmi</option>
                  <option value="bubar">bubar</option>
                  <option value="ditangguhkan">ditangguhkan</option>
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
              <input
                type="text"
                value={metadata.jenisOrganisasi}
                onChange={(e) => setMetadata({ ...metadata, jenisOrganisasi: e.target.value })}
                className={APPLE_INPUT_CLASS}
              />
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
              const isUploaded = Boolean(uploadedDocs[doc.id]);
              return (
                <DocumentChecklistCard
                  key={doc.id}
                  docId={doc.id}
                  title={doc.title}
                  description={doc.desc}
                  formatLabel="PDF / JPG"
                  isUploaded={isUploaded}
                  isUploading={uploadingDocId === doc.id}
                  detail={docDetails[doc.id]}
                  verifyLabel="Verifikasi"
                  openLabel="Pratinjau"
                  uploadPlaceholder="Unggah PDF/JPG..."
                  onUpload={(file) => handleAdminFileUpload(doc.id, doc.title, file, false)}
                  onDelete={() => handleAdminDeleteDocument(doc.id, doc.title, false)}
                  onToggleVerify={() => {
                    const nextState = !isUploaded;
                    setUploadedDocs((prev) => ({ ...prev, [doc.id]: nextState }));
                    showToast(nextState ? `Dokumen ${doc.title} diverifikasi ✓` : `Dokumen ${doc.title} dibatalkan`);
                  }}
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
              isUploaded={Boolean(uploadedSurat.permohonan)}
              isUploading={uploadingDocId === 'permohonan'}
              detail={docDetails.permohonan}
              verifyLabel="Verifikasi Surat"
              openLabel="Pratinjau"
              uploadPlaceholder="Pilih file PDF..."
              extraFields={
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className={APPLE_LABEL_CLASS}>Nomor Surat</label>
                    <input
                      type="text"
                      defaultValue="01/IWAPI/MMK/X/2022"
                      className="w-full px-3.5 py-2 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-[12px] text-[#1D1D1F] dark:text-white outline-none focus:border-[#0071E3] focus:ring-[3px] focus:ring-[#0071E3]/15 transition-all"
                    />
                  </div>
                  <div>
                    <label className={APPLE_LABEL_CLASS}>Tanggal Surat</label>
                    <input
                      type="date"
                      defaultValue="2022-10-15"
                      className="w-full px-3.5 py-2 bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] rounded-xl text-[12px] text-[#1D1D1F] dark:text-white outline-none focus:border-[#0071E3] focus:ring-[3px] focus:ring-[#0071E3]/15 transition-all"
                    />
                  </div>
                </div>
              }
              onUpload={(file) =>
                handleAdminFileUpload('permohonan', 'Surat Permohonan Pendaftaran', file, true)
              }
              onDelete={() =>
                handleAdminDeleteDocument('permohonan', 'Surat Permohonan Pendaftaran', true)
              }
              onToggleVerify={() => {
                const nextState = !uploadedSurat.permohonan;
                setUploadedSurat((prev) => ({ ...prev, permohonan: nextState }));
                showToast(nextState ? 'Surat Permohonan diverifikasi ✓' : 'Surat Permohonan dibatalkan');
              }}
            />

            {SURAT_ITEMS.map((surat) => {
              const isUploaded = Boolean(uploadedSurat[surat.id]);
              return (
                <DocumentChecklistCard
                  key={surat.id}
                  docId={surat.id}
                  title={surat.title}
                  description={surat.desc}
                  formatLabel="PDF (5MB)"
                  isUploaded={isUploaded}
                  isUploading={uploadingDocId === surat.id}
                  detail={docDetails[surat.id]}
                  verifyLabel="Verifikasi"
                  openLabel="Pratinjau"
                  uploadPlaceholder="Pilih file PDF..."
                  onUpload={(file) => handleAdminFileUpload(surat.id, surat.title, file, true)}
                  onDelete={() => handleAdminDeleteDocument(surat.id, surat.title, true)}
                  onToggleVerify={() => {
                    const nextState = !isUploaded;
                    setUploadedSurat((prev) => ({ ...prev, [surat.id]: nextState }));
                    showToast(nextState ? `Surat ${surat.title} diverifikasi ✓` : `Surat ${surat.title} dibatalkan`);
                  }}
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
                  { id: 'foto', label: 'Foto Ketua', hint: '4x6 PDF Max 1 MB' },
                  { id: 'ktp', label: 'Scan KTP Ketua', hint: 'PDF Max 1 MB' },
                  { id: 'biodata', label: 'File Biodata Ketua', hint: 'PDF Max 1 MB' },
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
                  { id: 'foto', label: 'Foto Sekretaris', hint: '4x6 PDF Max 1 MB' },
                  { id: 'ktp', label: 'Scan KTP Sekretaris', hint: 'PDF Max 1 MB' },
                  { id: 'biodata', label: 'Biodata Sekretaris', hint: 'PDF Max 1 MB' },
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
                  { id: 'foto', label: 'Foto Bendahara', hint: '4x6 PDF Max 1 MB' },
                  { id: 'ktp', label: 'Scan KTP Bendahara', hint: 'PDF Max 1 MB' },
                  { id: 'biodata', label: 'Biodata Bendahara', hint: 'PDF Max 1 MB' },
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
                    const selectedName = officerFiles[fileKey];
                    return (
                      <label
                        key={fileKey}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] hover:border-[#0071E3] dark:hover:border-[#0A84FF] transition-colors cursor-pointer flex flex-col justify-between gap-2 group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white">
                              {slot.label}
                            </p>
                            <p className="text-[11px] text-[#86868B] mt-0.5">{slot.hint}</p>
                          </div>
                          <span className="w-7 h-7 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] text-[#86868B] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] flex items-center justify-center shrink-0 transition-colors">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] truncate">
                          {selectedName || 'Pilih berkas...'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setOfficerFiles((prev) => ({ ...prev, [fileKey]: f.name }));
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => showToast(officer.toastText)}
                    className={APPLE_PRIMARY_BTN_CLASS}
                  >
                    {officer.saveLabel}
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
                  <option value="Ketua">Ketua</option>
                  <option value="Wakil Ketua">Wakil Ketua</option>
                  <option value="Sekretaris">Sekretaris</option>
                  <option value="Wakil Sekretaris">Wakil Sekretaris</option>
                  <option value="Bendahara">Bendahara</option>
                  <option value="Wakil Bendahara">Wakil Bendahara</option>
                  <option value="Koordinator Lapangan">Koordinator Lapangan</option>
                  <option value="Ketua Bidang">Ketua Bidang</option>
                  <option value="Humas">Humas</option>
                  <option value="Dewan Penasihat">Dewan Penasihat</option>
                  <option value="Anggota">Anggota</option>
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
                  onClick={handleExportMembersCsv}
                  className="px-3.5 py-2 text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 hover:bg-[#34C759]/20 rounded-full inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Ekspor daftar anggota ke spreadsheet CSV"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Ekspor CSV</span>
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
                              className="px-2.5 py-1 text-[11px] font-medium text-[#D70015] dark:text-[#FF6961] hover:bg-[#FF3B30]/10 rounded-full transition-colors cursor-pointer"
                            >
                              Hapus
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
    </div>
  );
}