import * as XLSX from 'xlsx';
import {
  AppSettingsData,
  MonitoringItem,
  PembinaanItem,
  RegisteredOrmas,
} from '@/types/dashboard';
import { buildOrmasQrUrl, generateQrDataUrl } from '@/lib/qrHelper';

export type PrintTemplateKey =
  | 'profil'
  | 'rekap'
  | 'kartu'
  | 'verifikasi'
  | 'monitoring'
  | 'skt'
  | 'statistik'
  | 'pembinaan';

export interface OrmasDetailPayload {
  id: string;
  namaOrmas: string;
  singkatan?: string;
  jenisOrmas: string;
  kategori?: string;
  distrik: string;
  kelurahanDesa?: string;
  alamatSekretariat: string;
  telepon?: string;
  email?: string;
  ketuaUmum: string;
  sekretaris?: string;
  bendahara?: string;
  nomorAktaNotaris?: string;
  namaNotaris?: string;
  npwpOrmas?: string;
  tanggalPendirian?: string;
  nomorSkt?: string;
  tanggalTerbitSkt?: string;
  masaBerlakuSkt?: string;
  statusSkt: string;
  isVerified: boolean;
  kelengkapanPersen: number;
  kelengkapanKategori: string;
  updatedAt: string;
  dokumen?: Array<{
    namaDokumen: string;
    statusUnggah: string;
    namaFile: string | null;
    catatanVerifikator: string | null;
  }>;
  latestPengajuan?: {
    nomorTiket: string;
    status: string;
    catatanVerifikator: string | null;
    petugasVerifikator: string | null;
    tanggalPengajuan: string;
  } | null;
}

export interface PrintBuildContext {
  template: PrintTemplateKey;
  nomorDokumen: string;
  settings: AppSettingsData;
  ormasList: RegisteredOrmas[];
  selectedOrmasDetail?: OrmasDetailPayload | null;
  monitoringList: MonitoringItem[];
  pembinaanList: PembinaanItem[];
  filterSummary: string;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTodayIndo(): string {
  return new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function buildKopHtml(settings: AppSettingsData): string {
  const contactLine = settings.teleponKontak
    ? `Telp: ${escapeHtml(settings.teleponKontak)} | Surel: ${escapeHtml(settings.emailLayanan)}`
    : `Surel: ${escapeHtml(settings.emailLayanan)} | ${escapeHtml(settings.jamLayanan)}`;

  return `
    <div class="kop-wrap">
      <img src="/assets/pic/Lambang_Kabupaten_Mimika.jpg" alt="Logo Mimika" class="kop-logo" onerror="this.style.display='none'" />
      <div class="kop-text">
        <div class="kop-top">PEMERINTAH KABUPATEN MIMIKA</div>
        <div class="kop-main">${escapeHtml(settings.namaInstansi).toUpperCase()}</div>
        <div class="kop-sub">${escapeHtml(settings.alamatKantor)}</div>
        <div class="kop-sub">${contactLine}</div>
      </div>
    </div>
    <div class="kop-rule"></div>
  `;
}

function buildSignatureHtml(settings: AppSettingsData, customRole?: string): string {
  return `
    <div class="sig-wrap">
      <div class="sig-box">
        <div>Timika, ${getTodayIndo()}</div>
        <div class="sig-role">${escapeHtml(customRole || settings.jabatanPenandatangan)}</div>
        <div class="sig-name">${escapeHtml(settings.namaKepalaBadan)}</div>
        <div class="sig-nip">NIP. ${escapeHtml(settings.nipKepalaBadan)}</div>
      </div>
    </div>
  `;
}

function wrapHtmlShell(options: {
  title: string;
  landscape?: boolean;
  isCard?: boolean;
  showWatermark?: boolean;
  bodyHtml: string;
}): string {
  const pageRule = options.isCard
    ? '@page { size: A4 portrait; margin: 18mm; }'
    : `@page { size: A4 ${options.landscape ? 'landscape' : 'portrait'}; margin: 14mm 15mm 18mm 15mm; }`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(options.title)}</title>
  <style>
    ${pageRule}
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      font-family: "Helvetica Neue", Arial, sans-serif;
      font-size: 10.5pt;
      color: #1D1D1F;
      background: #FFFFFF;
      margin: 0;
      padding: 16px;
      line-height: 1.45;
      position: relative;
    }
    .watermark {
      position: fixed;
      top: 44%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-32deg);
      font-size: 46pt;
      font-weight: 800;
      letter-spacing: 4px;
      color: rgba(215, 0, 21, 0.13);
      border: 4px solid rgba(215, 0, 21, 0.16);
      padding: 10px 24px;
      pointer-events: none;
      z-index: 999;
      white-space: nowrap;
    }
    .kop-wrap {
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      padding-bottom: 8px;
      min-height: 68px;
    }
    .kop-logo {
      position: absolute;
      left: 4px;
      top: 2px;
      width: 58px;
      height: auto;
    }
    .kop-text { text-align: center; padding: 0 70px; width: 100%; }
    .kop-top { font-size: 11.5pt; font-weight: 700; letter-spacing: 0.4px; }
    .kop-main { font-size: 13pt; font-weight: 800; letter-spacing: 0.3px; margin: 1px 0; }
    .kop-sub { font-size: 8.5pt; color: #4B5563; }
    .kop-rule { border-top: 2.5px solid #111827; border-bottom: 1px solid #111827; height: 4px; margin: 4px 0 14px 0; }
    .doc-title-block { text-align: center; margin-bottom: 14px; }
    .doc-title { font-size: 12.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.3px; text-decoration: underline; }
    .doc-nomor { font-size: 9.5pt; color: #374151; margin-top: 2px; font-family: monospace; }
    .meta-strip {
      display: flex;
      justify-content: space-between;
      font-size: 9pt;
      color: #4B5563;
      border-bottom: 1px dashed #D1D5DB;
      padding-bottom: 6px;
      margin-bottom: 12px;
      gap: 10px;
      flex-wrap: wrap;
    }
    .sec-title {
      background: #F3F4F6;
      border-left: 3.5px solid #0071E3;
      padding: 5px 9px;
      font-size: 9.5pt;
      font-weight: 700;
      text-transform: uppercase;
      margin: 12px 0 6px 0;
    }
    table.kv { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    table.kv td { padding: 5px 8px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
    table.kv td.k { width: 32%; font-weight: 600; color: #374151; background: #FAFAFB; }
    table.grid { width: 100%; border-collapse: collapse; font-size: 8.8pt; margin-top: 6px; }
    table.grid th, table.grid td { border: 1px solid #9CA3AF; padding: 5px 7px; text-align: left; vertical-align: top; }
    table.grid th { background: #F3F4F6; font-weight: 700; text-align: center; }
    table.grid tr:nth-child(even) td { background: #FAFAFC; }
    .badge { display: inline-block; padding: 1.5px 6px; border-radius: 999px; font-size: 8pt; font-weight: 700; }
    .badge-ok { background: #DCFCE7; color: #166534; }
    .badge-warn { background: #FEF3C7; color: #92400E; }
    .sig-wrap { margin-top: 24px; display: flex; justify-content: flex-end; page-break-inside: avoid; }
    .sig-box { width: 250px; text-align: center; font-size: 9.5pt; }
    .sig-role { font-weight: 700; margin: 4px 0 52px 0; }
    .sig-name { font-weight: 700; text-decoration: underline; }
    .sig-nip { font-size: 9pt; color: #374151; }
    .footer-audit {
      margin-top: 18px;
      padding-top: 8px;
      border-top: 1px solid #E5E7EB;
      font-size: 8pt;
      color: #6B7280;
      display: flex;
      justify-content: space-between;
    }
    /* Kartu Identitas ID-Card CR80 */
    .idcard-sheet { display: flex; flex-direction: column; align-items: center; gap: 18px; padding-top: 20px; }
    .idcard {
      width: 340px;
      min-height: 214px;
      border: 1.5px solid #1D1D1F;
      border-radius: 14px;
      padding: 14px 16px;
      background: linear-gradient(155deg, #FFFFFF 0%, #F5F7FA 100%);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      overflow: hidden;
    }
    .idcard-head { display: flex; align-items: center; gap: 10px; border-bottom: 1.5px solid #0071E3; padding-bottom: 8px; }
    .idcard-body { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px 0; }
    .idcard-note { max-width: 480px; font-size: 8.5pt; color: #4B5563; background: #FEFCE8; border: 1px solid #FDE68A; padding: 8px 12px; border-radius: 8px; text-align: center; }
  </style>
</head>
<body>
  ${options.showWatermark ? '<div class="watermark">BELUM DIVERIFIKASI</div>' : ''}
  ${options.bodyHtml}
  <div class="footer-audit">
    <span>MENOSIDAK KANDA &middot; Bakesbangpol Kabupaten Mimika</span>
    <span>Dicetak ${getTodayIndo()}</span>
  </div>
</body>
</html>`;
}

/**
 * Menghasilkan HTML siap-cetak/pratinjau untuk seluruh 8 template dokumen sesuai Spesifikasi Modul Cetak 4.1.
 */
export async function buildPrintHtmlForTemplate(ctx: PrintBuildContext): Promise<string> {
  const { template, nomorDokumen, settings, ormasList, selectedOrmasDetail, monitoringList, pembinaanList, filterSummary } = ctx;
  const ormas = selectedOrmasDetail;
  const needsWatermark = ormas ? !ormas.isVerified : false;

  if (template === 'profil' && ormas) {
    const qrUrl = await generateQrDataUrl(buildOrmasQrUrl(ormas.id), 140);
    const docsRows = (ormas.dokumen || [])
      .map(
        (d, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${escapeHtml(d.namaDokumen)}</td>
        <td>${escapeHtml(d.namaFile || '-')}</td>
        <td style="text-align:center;">${escapeHtml(d.statusUnggah)}</td>
      </tr>`
      )
      .join('');

    const bodyHtml = `
      ${buildKopHtml(settings)}
      <div class="doc-title-block">
        <div class="doc-title">PROFIL DIGITAL ORGANISASI KEMASYARAKATAN</div>
        <div class="doc-nomor">Nomor: ${escapeHtml(nomorDokumen)}</div>
      </div>
      <div class="meta-strip">
        <div>Status: <span class="badge ${ormas.isVerified ? 'badge-ok' : 'badge-warn'}">${escapeHtml(ormas.statusSkt)}</span> &nbsp;|&nbsp; Kelengkapan: <strong>${ormas.kelengkapanPersen}%</strong></div>
        <div>Pemutakhiran Terakhir: ${new Date(ormas.updatedAt).toLocaleDateString('id-ID')}</div>
      </div>
      <div style="display:flex; gap:14px; align-items:flex-start;">
        <div style="flex:1;">
          <div class="sec-title">1. Identitas &amp; Sekretariat</div>
          <table class="kv">
            <tr><td class="k">Nama Organisasi</td><td><strong>${escapeHtml(ormas.namaOrmas)}</strong> ${ormas.singkatan ? `(${escapeHtml(ormas.singkatan)})` : ''}</td></tr>
            <tr><td class="k">Bidang / Jenis</td><td>${escapeHtml(ormas.jenisOrmas)} (${escapeHtml(ormas.kategori || '-')})</td></tr>
            <tr><td class="k">Tanggal Pendirian</td><td>${escapeHtml(ormas.tanggalPendirian || '-')}</td></tr>
            <tr><td class="k">Alamat Sekretariat</td><td>${escapeHtml(ormas.alamatSekretariat)}</td></tr>
            <tr><td class="k">Distrik / Kelurahan</td><td>Distrik ${escapeHtml(ormas.distrik)}, ${escapeHtml(ormas.kelurahanDesa || '-')}</td></tr>
            <tr><td class="k">Kontak Resmi</td><td>Telp: ${escapeHtml(ormas.telepon || '-')} | Email: ${escapeHtml(ormas.email || '-')}</td></tr>
          </table>
        </div>
        ${
          qrUrl
            ? `<div style="width:116px; text-align:center; padding-top:12px;">
                <img src="${qrUrl}" width="96" height="96" style="border:1px solid #E5E7EB; border-radius:8px; padding:4px;" />
                <div style="font-size:7.5pt; color:#6B7280; margin-top:3px;">Scan Verifikasi QR</div>
              </div>`
            : ''
        }
      </div>
      <div class="sec-title">2. Kepengurusan &amp; Legalitas</div>
      <table class="kv">
        <tr><td class="k">Ketua / Pimpinan</td><td><strong>${escapeHtml(ormas.ketuaUmum)}</strong></td></tr>
        <tr><td class="k">Sekretaris</td><td>${escapeHtml(ormas.sekretaris || '-')}</td></tr>
        <tr><td class="k">Akta Notaris / NPWP</td><td>${escapeHtml(ormas.nomorAktaNotaris || '-')} (${escapeHtml(ormas.namaNotaris || '-')}) &middot; NPWP: ${escapeHtml(ormas.npwpOrmas || '-')}</td></tr>
        <tr><td class="k">Nomor SKT &amp; Berlaku</td><td><strong>${escapeHtml(ormas.nomorSkt || '-')}</strong> (${escapeHtml(ormas.masaBerlakuSkt || '-')})</td></tr>
      </table>
      ${
        docsRows
          ? `<div class="sec-title">3. Dokumen Legalitas &amp; Persyaratan</div>
             <table class="grid"><thead><tr><th style="width:32px;">No</th><th>Dokumen</th><th>Berkas</th><th>Status</th></tr></thead><tbody>${docsRows}</tbody></table>`
          : ''
      }
      ${buildSignatureHtml(settings)}
    `;
    return wrapHtmlShell({
      title: `Profil Ormas - ${ormas.namaOrmas}`,
      showWatermark: needsWatermark,
      bodyHtml,
    });
  }

  if (template === 'kartu' && ormas) {
    const qrUrl = await generateQrDataUrl(buildOrmasQrUrl(ormas.id), 160);
    const bodyHtml = `
      <div class="idcard-sheet">
        <div class="idcard">
          ${needsWatermark ? '<div style="position:absolute;top:40%;left:20%;transform:rotate(-20deg);color:rgba(215,0,21,0.18);font-weight:800;font-size:15pt;border:2px solid rgba(215,0,21,0.2);">BELUM DIVERIFIKASI</div>' : ''}
          <div class="idcard-head">
            <img src="/assets/pic/logo_kabupatenmimika_removebg.png" width="30" height="30" style="object-fit:contain;" onerror="this.style.display='none'" />
            <div>
              <div style="font-size:7pt;font-weight:700;color:#6E6E73;letter-spacing:0.4px;">BADAN KESBANGPOL KABUPATEN MIMIKA</div>
              <div style="font-size:9.5pt;font-weight:800;color:#1D1D1F;">KARTU IDENTITAS INTERNAL ORMAS</div>
            </div>
          </div>
          <div class="idcard-body">
            <div style="flex:1;min-width:0;">
              <div style="font-size:10pt;font-weight:800;color:#1D1D1F;line-height:1.2;">${escapeHtml(ormas.namaOrmas)}</div>
              <div style="font-size:7.5pt;font-family:monospace;color:#0071E3;margin-top:3px;">NO. ID: ${escapeHtml(nomorDokumen)}</div>
              <div style="font-size:7.5pt;color:#4B5563;margin-top:4px;">${escapeHtml(ormas.alamatSekretariat)}, Distrik ${escapeHtml(ormas.distrik)}</div>
              <div style="margin-top:6px;">
                <span class="badge ${ormas.isVerified ? 'badge-ok' : 'badge-warn'}">${escapeHtml(ormas.statusSkt)}</span>
              </div>
            </div>
            ${qrUrl ? `<img src="${qrUrl}" width="78" height="78" style="border:1px solid #D1D5DB;border-radius:6px;padding:3px;background:#fff;" />` : ''}
          </div>
          <div style="font-size:6.8pt;color:#6E6E73;border-top:1px solid #E5E7EB;padding-top:5px;display:flex;justify-content:space-between;">
            <span>MENOSIDAK KANDA</span>
            <span>Pindai QR untuk verifikasi digital</span>
          </div>
        </div>
        <div class="idcard-note">
          <strong>Catatan Sistem:</strong> Kartu ini merupakan kartu identitas internal sistem MENOSIDAK KANDA, <strong>bukan pengganti Surat Keterangan Terdaftar (SKT)</strong> atau dokumen legalitas resmi negara.
        </div>
      </div>
    `;
    return wrapHtmlShell({
      title: `Kartu Identitas - ${ormas.namaOrmas}`,
      isCard: true,
      showWatermark: false,
      bodyHtml,
    });
  }

  if (template === 'verifikasi' && ormas) {
    const docs = ormas.dokumen || [];
    const docRows =
      docs.length > 0
        ? docs
            .map(
              (d, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td>${escapeHtml(d.namaDokumen)}</td>
            <td style="text-align:center;">${d.statusUnggah && d.statusUnggah !== 'belum_unggah' ? '✓ Lengkap' : '✕ Belum'}</td>
            <td>${escapeHtml(d.catatanVerifikator || '-')}</td>
          </tr>`
            )
            .join('')
        : '<tr><td colspan="4" style="text-align:center;">Belum ada rincian berkas persyaratan terunggah.</td></tr>';

    const bodyHtml = `
      ${buildKopHtml(settings)}
      <div class="doc-title-block">
        <div class="doc-title">BERITA ACARA HASIL VERIFIKASI &amp; VALIDASI ORMAS</div>
        <div class="doc-nomor">Nomor: ${escapeHtml(nomorDokumen)}</div>
      </div>
      <div class="meta-strip">
        <div>Ormas: <strong>${escapeHtml(ormas.namaOrmas)}</strong></div>
        <div>Status Kelengkapan: <strong>${ormas.kelengkapanPersen}% (${escapeHtml(ormas.kelengkapanKategori)})</strong></div>
      </div>
      <table class="kv">
        <tr><td class="k">Identitas Organisasi</td><td>${escapeHtml(ormas.namaOrmas)} (${escapeHtml(ormas.jenisOrmas)})</td></tr>
        <tr><td class="k">Nomor Tiket Pengajuan</td><td>${escapeHtml(ormas.latestPengajuan?.nomorTiket || '-')}</td></tr>
        <tr><td class="k">Status Verifikasi</td><td><span class="badge ${ormas.isVerified ? 'badge-ok' : 'badge-warn'}">${ormas.isVerified ? 'Lengkap / Terverifikasi' : 'Belum Lengkap / Proses'}</span></td></tr>
        <tr><td class="k">Petugas Pemeriksa</td><td>${escapeHtml(ormas.latestPengajuan?.petugasVerifikator || 'Tim Verifikator Bakesbangpol Mimika')}</td></tr>
        <tr><td class="k">Catatan Pemeriksa</td><td>${escapeHtml(ormas.latestPengajuan?.catatanVerifikator || 'Pemeriksaan berkas administrasi dan legalitas organisasi.')}</td></tr>
      </table>
      <div class="sec-title">Checklist Pemeriksaan Dokumen Persyaratan</div>
      <table class="grid">
        <thead><tr><th style="width:32px;">No</th><th>Nama Dokumen Persyaratan</th><th style="width:110px;">Kelengkapan</th><th>Catatan Pemeriksa</th></tr></thead>
        <tbody>${docRows}</tbody>
      </table>
      ${buildSignatureHtml(settings, 'Mengetahui, Pejabat Berwenang Bakesbangpol')}
    `;
    return wrapHtmlShell({
      title: `Hasil Verifikasi - ${ormas.namaOrmas}`,
      showWatermark: needsWatermark,
      bodyHtml,
    });
  }

  if (template === 'skt' && ormas) {
    const qrUrl = await generateQrDataUrl(buildOrmasQrUrl(ormas.id), 120);
    const bodyHtml = `
      ${buildKopHtml(settings)}
      <div class="doc-title-block">
        <div class="doc-title">SURAT KETERANGAN TERDAFTAR (PENCATATAN ORMAS)</div>
        <div class="doc-nomor">Nomor: ${escapeHtml(nomorDokumen)}</div>
      </div>
      <p style="margin: 12px 0; text-align: justify;">
        Berdasarkan Undang-Undang Nomor 17 Tahun 2013 tentang Organisasi Kemasyarakatan serta Peraturan Menteri Dalam Negeri Nomor 57 Tahun 2017 tentang Pendaftaran dan Pengelolaan Sistem Informasi Organisasi Kemasyarakatan, Kepala ${escapeHtml(settings.namaInstansi)} menerangkan bahwa:
      </p>
      <table class="kv" style="margin: 12px 0;">
        <tr><td class="k">Nama Organisasi</td><td><strong>${escapeHtml(ormas.namaOrmas)}</strong> ${ormas.singkatan ? `(${escapeHtml(ormas.singkatan)})` : ''}</td></tr>
        <tr><td class="k">Bidang / Jenis Kegiatan</td><td>${escapeHtml(ormas.jenisOrmas)}</td></tr>
        <tr><td class="k">Nomor Registrasi / SKT</td><td><strong>${escapeHtml(ormas.nomorSkt || nomorDokumen)}</strong></td></tr>
        <tr><td class="k">Alamat Sekretariat</td><td>${escapeHtml(ormas.alamatSekretariat)}, Distrik ${escapeHtml(ormas.distrik)}, Kabupaten Mimika, Papua Tengah</td></tr>
        <tr><td class="k">Ketua / Pimpinan</td><td>${escapeHtml(ormas.ketuaUmum)}</td></tr>
        <tr><td class="k">Sekretaris</td><td>${escapeHtml(ormas.sekretaris || '-')}</td></tr>
        <tr><td class="k">Dasar Penerbitan</td><td>Akta Notaris ${escapeHtml(ormas.nomorAktaNotaris || '-')} &amp; Hasil Verifikasi Bakesbangpol Mimika</td></tr>
        <tr><td class="k">Tanggal Terbit / Berlaku</td><td>${escapeHtml(ormas.tanggalTerbitSkt && ormas.tanggalTerbitSkt !== '-' ? ormas.tanggalTerbitSkt : getTodayIndo())} s.d. ${escapeHtml(ormas.masaBerlakuSkt && ormas.masaBerlakuSkt !== '-' ? ormas.masaBerlakuSkt : 'Sesuai Ketentuan Berlaku')}</td></tr>
      </table>
      <p style="margin: 12px 0; text-align: justify;">
        Telah tercatat pada Sistem Informasi Data Organisasi Kemasyarakatan (MENOSIDAK KANDA) Kabupaten Mimika dan wajib menyampaikan laporan kegiatan serta pemutakhiran data secara berkala.
      </p>
      <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:20px;">
        ${qrUrl ? `<div style="text-align:center;"><img src="${qrUrl}" width="84" height="84" style="border:1px solid #E5E7EB;padding:3px;" /><div style="font-size:7.5pt;color:#6B7280;">Validasi QR Elektronik</div></div>` : '<div></div>'}
        ${buildSignatureHtml(settings)}
      </div>
    `;
    return wrapHtmlShell({
      title: `SKT - ${ormas.namaOrmas}`,
      showWatermark: !ormas.isVerified,
      bodyHtml,
    });
  }

  if (template === 'monitoring') {
    const relevant = ormas
      ? monitoringList.filter((m) => m.ormasId === ormas.id)
      : monitoringList;
    const rowsHtml =
      relevant.length > 0
        ? relevant
            .map(
              (m, idx) => `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td><strong>${escapeHtml(m.namaOrmas)}</strong></td>
            <td>${escapeHtml(m.tanggalMonitoring)}<br/><small>${escapeHtml(m.lokasi)}</small></td>
            <td>${escapeHtml(m.timMonitoring)}</td>
            <td>${escapeHtml(m.kondisiOrganisasi)} / ${escapeHtml(m.kondisiKepengurusan)}</td>
            <td>${escapeHtml(m.temuanMasalah || '-')}</td>
            <td>${escapeHtml(m.rekomendasi || '-')}</td>
          </tr>`
            )
            .join('')
        : '<tr><td colspan="7" style="text-align:center;">Belum ada catatan kunjungan monitoring lapangan untuk filter ini.</td></tr>';

    const bodyHtml = `
      ${buildKopHtml(settings)}
      <div class="doc-title-block">
        <div class="doc-title">LAPORAN MONITORING DAN EVALUASI ORMAS</div>
        <div class="doc-nomor">Nomor: ${escapeHtml(nomorDokumen)}</div>
      </div>
      <div class="meta-strip">
        <div>Filter: ${escapeHtml(filterSummary || 'Seluruh Ormas')}</div>
        <div>Total Kunjungan: <strong>${relevant.length}</strong></div>
      </div>
      <table class="grid">
        <thead>
          <tr>
            <th style="width:28px;">No</th>
            <th>Nama Ormas</th>
            <th>Tanggal &amp; Lokasi</th>
            <th>Tim Monitoring</th>
            <th>Kondisi &amp; Pengurus</th>
            <th>Temuan Masalah</th>
            <th>Rekomendasi Tindak Lanjut</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${buildSignatureHtml(settings)}
    `;
    return wrapHtmlShell({
      title: 'Laporan Monitoring & Evaluasi Ormas',
      landscape: true,
      showWatermark: needsWatermark,
      bodyHtml,
    });
  }

  if (template === 'statistik') {
    const total = ormasList.length;
    const aktifCount = ormasList.filter((o) => o.status === 'Resmi').length;
    const nonAktifCount = total - aktifCount;
    const lengkapCount = ormasList.filter((o) => (o.kelengkapanPersen ?? 0) >= 80).length;

    const districtMap = new Map<string, number>();
    const bidangMap = new Map<string, number>();
    for (const o of ormasList) {
      const d = o.distrik || 'Mimika Baru';
      const b = o.jenisOrmas || 'Lainnya';
      districtMap.set(d, (districtMap.get(d) || 0) + 1);
      bidangMap.set(b, (bidangMap.get(b) || 0) + 1);
    }

    const distrikRows = Array.from(districtMap.entries())
      .map(
        ([d, c], idx) =>
          `<tr><td style="text-align:center;">${idx + 1}</td><td>Distrik ${escapeHtml(d)}</td><td style="text-align:center;">${c}</td></tr>`
      )
      .join('');
    const bidangRows = Array.from(bidangMap.entries())
      .map(
        ([b, c], idx) =>
          `<tr><td style="text-align:center;">${idx + 1}</td><td>${escapeHtml(b)}</td><td style="text-align:center;">${c}</td></tr>`
      )
      .join('');

    const bodyHtml = `
      ${buildKopHtml(settings)}
      <div class="doc-title-block">
        <div class="doc-title">LAPORAN STATISTIK ORGANISASI KEMASYARAKATAN</div>
        <div class="doc-nomor">Nomor: ${escapeHtml(nomorDokumen)}</div>
      </div>
      <div class="meta-strip">
        <div>Cakupan: ${escapeHtml(filterSummary || 'Kabupaten Mimika')}</div>
        <div>Tanggal Rekap: ${getTodayIndo()}</div>
      </div>
      <div class="sec-title">1. Ringkasan Indikator Utama</div>
      <table class="kv">
        <tr><td class="k">Total Organisasi Terdata</td><td><strong>${total} Ormas</strong></td></tr>
        <tr><td class="k">Rasio Aktif vs Proses / Tidak Aktif</td><td>${aktifCount} Aktif/Resmi (${total > 0 ? Math.round((aktifCount / total) * 100) : 0}%) &middot; ${nonAktifCount} Proses/Tidak Aktif</td></tr>
        <tr><td class="k">Rasio Kelengkapan Data (&ge; 80%)</td><td>${lengkapCount} Ormas Lengkap (${total > 0 ? Math.round((lengkapCount / total) * 100) : 0}%)</td></tr>
      </table>
      <div style="display:flex; gap:14px; margin-top:12px;">
        <div style="flex:1;">
          <div class="sec-title">2. Distribusi per Distrik</div>
          <table class="grid"><thead><tr><th style="width:30px;">No</th><th>Distrik</th><th>Jumlah</th></tr></thead><tbody>${distrikRows}</tbody></table>
        </div>
        <div style="flex:1;">
          <div class="sec-title">3. Distribusi per Bidang</div>
          <table class="grid"><thead><tr><th style="width:30px;">No</th><th>Bidang Kegiatan</th><th>Jumlah</th></tr></thead><tbody>${bidangRows}</tbody></table>
        </div>
      </div>
      ${buildSignatureHtml(settings)}
    `;
    return wrapHtmlShell({
      title: 'Laporan Statistik Ormas Kabupaten Mimika',
      bodyHtml,
    });
  }

  if (template === 'pembinaan') {
    const relevant = ormas
      ? pembinaanList.filter((p) => p.ormasId === ormas.id || p.namaOrmas === ormas.namaOrmas)
      : pembinaanList;

    const rowsHtml =
      relevant.length > 0
        ? relevant
            .map(
              (p, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td><strong>${escapeHtml(p.namaOrmas)}</strong></td>
            <td style="text-transform:capitalize;">${escapeHtml(p.jenisLayanan)}</td>
            <td>${escapeHtml(p.tanggalKegiatan)}<br/><small>${escapeHtml(p.lokasi || '-')}</small></td>
            <td><strong>${escapeHtml(p.judulKegiatan)}</strong><br/><small>${escapeHtml(p.materiRingkas || '-')}</small></td>
            <td>${escapeHtml(p.narasumber || p.pelapor || '-')}</td>
            <td>${escapeHtml(p.hasilKegiatan || '-')}<br/><small>Tindak Lanjut: ${escapeHtml(p.tindakLanjut || '-')}</small></td>
          </tr>`
            )
            .join('')
        : '<tr><td colspan="7" style="text-align:center;">Belum ada riwayat pembinaan atau layanan tercatat.</td></tr>';

    const bodyHtml = `
      ${buildKopHtml(settings)}
      <div class="doc-title-block">
        <div class="doc-title">LAPORAN RIWAYAT PEMBINAAN &amp; PELAYANAN ORMAS</div>
        <div class="doc-nomor">Nomor: ${escapeHtml(nomorDokumen)}</div>
      </div>
      <div class="meta-strip">
        <div>Filter: ${escapeHtml(filterSummary || 'Keseluruhan Ormas')}</div>
        <div>Total Kegiatan: <strong>${relevant.length}</strong></div>
      </div>
      <table class="grid">
        <thead>
          <tr>
            <th style="width:28px;">No</th>
            <th>Organisasi</th>
            <th>Jenis</th>
            <th>Tanggal &amp; Tempat</th>
            <th>Materi / Topik</th>
            <th>Petugas / Narasumber</th>
            <th>Hasil &amp; Tindak Lanjut</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${buildSignatureHtml(settings)}
    `;
    return wrapHtmlShell({
      title: 'Riwayat Pembinaan Ormas',
      landscape: true,
      bodyHtml,
    });
  }

  // Default / Template 2: Cetak Rekapitulasi Data Ormas
  const rekapRows =
    ormasList.length > 0
      ? ormasList
          .map(
            (o, idx) => `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><strong>${escapeHtml(o.namaOrmas)}</strong> ${o.singkatan ? `(${escapeHtml(o.singkatan)})` : ''}</td>
          <td>${escapeHtml(o.alamat)}</td>
          <td>${escapeHtml(o.distrik || 'Mimika Baru')}</td>
          <td>${escapeHtml(o.ketuaUmum)}</td>
          <td>${escapeHtml(o.jenisOrmas)}</td>
          <td style="text-align:center;">${escapeHtml(o.statusSk)}</td>
          <td style="text-align:center;font-family:monospace;">${o.kelengkapanPersen ?? 0}%</td>
        </tr>`
          )
          .join('')
      : '<tr><td colspan="8" style="text-align:center;">Tidak ada data Ormas sesuai filter yang dipilih.</td></tr>';

  const bodyHtml = `
    ${buildKopHtml(settings)}
    <div class="doc-title-block">
      <div class="doc-title">REKAPITULASI DATA ORGANISASI KEMASYARAKATAN</div>
      <div class="doc-nomor">Nomor: ${escapeHtml(nomorDokumen)}</div>
    </div>
    <div class="meta-strip">
      <div>Filter: ${escapeHtml(filterSummary || 'Seluruh Kabupaten Mimika')}</div>
      <div>Total: <strong>${ormasList.length} Ormas</strong></div>
    </div>
    <table class="grid">
      <thead>
        <tr>
          <th style="width:28px;">No</th>
          <th>Nama Ormas</th>
          <th>Alamat Sekretariat</th>
          <th>Distrik</th>
          <th>Ketua</th>
          <th>Bidang</th>
          <th>Status</th>
          <th>Kelengkapan</th>
        </tr>
      </thead>
      <tbody>${rekapRows}</tbody>
    </table>
    ${buildSignatureHtml(settings)}
  `;
  return wrapHtmlShell({
    title: 'Rekapitulasi Data Ormas Kabupaten Mimika',
    landscape: true,
    bodyHtml,
  });
}

/**
 * Ekspor Excel `.xlsx` terstruktur (dengan auto-width, header resmi, dan baris rekap) menggunakan library xlsx.
 */
export function exportTemplateToXlsx(ctx: PrintBuildContext) {
  const wb = XLSX.utils.book_new();
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (ctx.template === 'statistik') {
    const total = ctx.ormasList.length;
    const aktif = ctx.ormasList.filter((o) => o.status === 'Resmi').length;
    const lengkap = ctx.ormasList.filter((o) => (o.kelengkapanPersen ?? 0) >= 80).length;

    const summaryAoa = [
      ['LAPORAN STATISTIK ORGANISASI KEMASYARAKATAN KABUPATEN MIMIKA'],
      [`Nomor Dokumen: ${ctx.nomorDokumen}`, `Filter: ${ctx.filterSummary || 'Semua Data'}`],
      [],
      ['Indikator', 'Nilai', 'Keterangan'],
      ['Total Ormas Terdata', total, 'Seluruh data dalam basis data MENOSIDAK KANDA'],
      ['Ormas Resmi / Aktif', aktif, 'Memiliki SKT aktif / terverifikasi'],
      ['Ormas Dalam Proses / Belum Aktif', total - aktif, 'Menunggu verifikasi atau perpanjangan'],
      ['Data Lengkap (>= 80%)', lengkap, 'Memenuhi ambang kelengkapan dokumen'],
    ];

    const distMap = new Map<string, number>();
    ctx.ormasList.forEach((o) => {
      const key = o.distrik || 'Mimika Baru';
      distMap.set(key, (distMap.get(key) || 0) + 1);
    });
    const distAoa = [
      ['REKAPITULASI DISTRIBUSI PER DISTRIK'],
      [],
      ['No', 'Distrik', 'Jumlah Ormas'],
      ...Array.from(distMap.entries()).map(([d, count], idx) => [idx + 1, `Distrik ${d}`, count]),
      ['TOTAL', '', total],
    ];

    const ws1 = XLSX.utils.aoa_to_sheet(summaryAoa);
    ws1['!cols'] = [{ wch: 36 }, { wch: 16 }, { wch: 48 }];
    const ws2 = XLSX.utils.aoa_to_sheet(distAoa);
    ws2['!cols'] = [{ wch: 8 }, { wch: 28 }, { wch: 16 }];
    ws2['!autofilter'] = { ref: `A3:C${3 + distMap.size}` };

    XLSX.utils.book_append_sheet(wb, ws1, 'Ringkasan Statistik');
    XLSX.utils.book_append_sheet(wb, ws2, 'Per Distrik');
    XLSX.writeFile(wb, `Statistik_Ormas_Mimika_${dateStamp}.xlsx`);
    return;
  }

  if (ctx.template === 'pembinaan') {
    const aoa = [
      ['RIWAYAT PEMBINAAN & PELAYANAN ORMAS KABUPATEN MIMIKA'],
      [`Nomor Dokumen: ${ctx.nomorDokumen}`, `Filter: ${ctx.filterSummary || 'Semua'}`],
      [],
      ['No', 'Nama Organisasi', 'Jenis Layanan', 'Tanggal', 'Tempat', 'Judul / Materi', 'Narasumber / Pelapor', 'Hasil Kegiatan', 'Tindak Lanjut', 'Status'],
      ...ctx.pembinaanList.map((p, idx) => [
        idx + 1,
        p.namaOrmas,
        p.jenisLayanan,
        p.tanggalKegiatan,
        p.lokasi || '-',
        p.judulKegiatan,
        p.narasumber || p.pelapor || '-',
        p.hasilKegiatan || '-',
        p.tindakLanjut || '-',
        p.status,
      ]),
      [],
      ['TOTAL KEGIATAN', ctx.pembinaanList.length],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 32 },
      { wch: 14 },
      { wch: 14 },
      { wch: 26 },
      { wch: 34 },
      { wch: 24 },
      { wch: 28 },
      { wch: 28 },
      { wch: 12 },
    ];
    ws['!autofilter'] = { ref: `A4:J${4 + ctx.pembinaanList.length}` };
    XLSX.utils.book_append_sheet(wb, ws, 'Riwayat Pembinaan');
    XLSX.writeFile(wb, `Riwayat_Pembinaan_Ormas_${dateStamp}.xlsx`);
    return;
  }

  // Default `.xlsx` -> Rekapitulasi Ormas Lengkap
  const aoa = [
    ['REKAPITULASI DATA ORGANISASI KEMASYARAKATAN KABUPATEN MIMIKA'],
    [`Nomor Dokumen: ${ctx.nomorDokumen}`, `Filter: ${ctx.filterSummary || 'Seluruh Kabupaten Mimika'}`],
    [],
    ['No', 'Nama Ormas', 'Singkatan', 'Bidang / Jenis', 'Ketua Umum', 'Distrik', 'Alamat Sekretariat', 'No. SKT / Registrasi', 'Status', 'Skor Kelengkapan (%)', 'Telepon', 'Email'],
    ...ctx.ormasList.map((o, idx) => [
      idx + 1,
      o.namaOrmas,
      o.singkatan || '-',
      o.jenisOrmas,
      o.ketuaUmum,
      o.distrik || 'Mimika Baru',
      o.alamat,
      o.nomorSk,
      o.statusSk,
      o.kelengkapanPersen ?? 0,
      o.telepon,
      o.email,
    ]),
    [],
    ['TOTAL ORMAS', ctx.ormasList.length],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 36 },
    { wch: 14 },
    { wch: 22 },
    { wch: 24 },
    { wch: 18 },
    { wch: 38 },
    { wch: 26 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 24 },
  ];
  ws['!autofilter'] = { ref: `A4:L${4 + ctx.ormasList.length}` };
  XLSX.utils.book_append_sheet(wb, ws, 'Rekapitulasi Ormas');
  XLSX.writeFile(wb, `Rekapitulasi_Ormas_Mimika_${dateStamp}.xlsx`);
}
