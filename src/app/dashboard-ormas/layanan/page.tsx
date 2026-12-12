'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import QrCodeSvg from '@/components/dashboard/QrCodeSvg';
import { PembinaanItem, RegisteredOrmas } from '@/types/dashboard';
import { evaluatePemutakhiranStatus } from '@/lib/menosidak';
import { buildOrmasQrUrl } from '@/lib/qrHelper';

export default function OrmasLayananPengaduanPage() {
  const [user, setUser] = useState<{
    id?: string;
    nama?: string;
    email?: string;
    telepon?: string;
    ormasId?: string | null;
    ormasNama?: string;
  } | null>(null);
  const [myOrmas, setMyOrmas] = useState<RegisteredOrmas | null>(null);
  const [requests, setRequests] = useState<PembinaanItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    jenisLayanan: 'konsultasi' as 'konsultasi' | 'pengaduan' | 'mediasi',
    judulKegiatan: '',
    materiRingkas: '',
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadOrmasContext = async (activeUser: { id?: string; email?: string; ormasId?: string | null }) => {
    try {
      const params = new URLSearchParams();
      if (activeUser.id) params.set('userId', activeUser.id);
      if (activeUser.email) params.set('email', activeUser.email);

      const ormasRes = await fetch(`/api/ormas?${params.toString()}`, { cache: 'no-store' });
      const ormasJson = await ormasRes.json();
      const matched =
        ormasJson.success && Array.isArray(ormasJson.data)
          ? (ormasJson.data.find((o: RegisteredOrmas) => o.id === activeUser.ormasId) ||
              ormasJson.data[0] ||
              null)
          : null;

      setMyOrmas(matched);

      const targetId = matched?.id || activeUser.ormasId;
      if (targetId) {
        const pbnRes = await fetch(`/api/pembinaan?ormasId=${encodeURIComponent(targetId)}`, {
          cache: 'no-store',
        });
        const pbnJson = await pbnRes.json();
        if (pbnJson.success && Array.isArray(pbnJson.data)) {
          setRequests(pbnJson.data as PembinaanItem[]);
        }
      }
    } catch (err) {
      console.error('Gagal memuat layanan ormas:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function init() {
      if (typeof window === 'undefined') return;
      try {
        await Promise.resolve();
        const raw = localStorage.getItem('kesbangpol_user');
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          setUser(parsed);
          await loadOrmasContext(parsed);
        } else {
          setIsLoading(false);
        }
      } catch {
        if (active) setIsLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.judulKegiatan.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/pembinaan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ormasId: myOrmas?.id || user?.ormasId || null,
          namaOrmas: myOrmas?.namaOrmas || user?.ormasNama || 'Pengurus Ormas',
          jenisLayanan: form.jenisLayanan,
          judulKegiatan: form.judulKegiatan.trim(),
          tanggalKegiatan: new Date().toISOString().slice(0, 10),
          lokasi: 'Portal Online MENOSIDAK KANDA',
          pelapor: user?.nama || 'Pengurus Ormas',
          kontakPelapor: user?.telepon || user?.email || '',
          materiRingkas: form.materiRingkas.trim(),
          status: 'diajukan',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setForm({ jenisLayanan: 'konsultasi', judulKegiatan: '', materiRingkas: '' });
        if (user) await loadOrmasContext(user);
        showToast('Permohonan konsultasi / pengaduan berhasil dikirim ke Bakesbangpol.');
      } else {
        showToast(json.message || 'Gagal mengirim permohonan.');
      }
    } catch {
      showToast('Gagal menghubungkan ke server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const pemutakhiran = myOrmas
    ? evaluatePemutakhiranStatus({
        statusSkt: myOrmas.statusSkt || myOrmas.statusSk,
        masaBerlakuSkt: myOrmas.masaBerlakuSkt || myOrmas.tanggalBerlaku,
        alamatSekretariat: myOrmas.alamatSekretariatMurni || myOrmas.alamat,
        kelengkapanPersen: myOrmas.kelengkapanPersen ?? 0,
        updatedAt: myOrmas.updatedAt,
      })
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
          Layanan &amp; Kartu QR
        </h1>
        <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
          Kelengkapan data, kartu QR verifikasi digital, serta layanan konsultasi atau pengaduan Ormas.
        </p>
      </div>

      {/* Ringkasan Kelengkapan, Pengingat & QR Code Organisasi */}
      {myOrmas && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#0071E3]">Skor Kelengkapan Data</p>
                <h2 className="text-[18px] font-semibold text-[#1D1D1F] dark:text-white">
                  {myOrmas.namaOrmas}
                </h2>
              </div>
              <span className="text-[22px] font-semibold font-mono text-[#0071E3]">
                {myOrmas.kelengkapanPersen ?? 0}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0071E3]"
                style={{ width: `${myOrmas.kelengkapanPersen ?? 0}%` }}
              />
            </div>

            {pemutakhiran && pemutakhiran.alerts.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-[#B26A00]">
                  Pengingat Pemutakhiran Organisasi:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {pemutakhiran.alerts.map((a) => (
                    <span
                      key={a.kode}
                      className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FF9F0A]/15 text-[#B26A00] font-medium"
                    >
                      {a.label}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-[#1D8A38] font-medium">
                Data dan dokumen organisasi Anda dalam kondisi mutakhir.
              </p>
            )}

            <Link
              href="/dashboard-ormas/organisasi"
              className="inline-flex text-[12.5px] font-medium text-[#0071E3] hover:underline"
            >
              Perbarui data &amp; berkas organisasi &rarr;
            </Link>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 flex flex-col items-center justify-center text-center gap-2">
            <QrCodeSvg value={buildOrmasQrUrl(myOrmas.id)} size={110} />
            <Link
              href={`/verifikasi/${myOrmas.id}`}
              target="_blank"
              className="text-[12px] font-medium text-[#0071E3] hover:underline"
            >
              Buka Verifikasi QR Digital &nearr;
            </Link>
          </div>
        </div>
      )}

      {/* Form Pengajuan Konsultasi / Pengaduan / Mediasi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4"
        >
          <h2 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white">
            Ajukan Konsultasi atau Pengaduan
          </h2>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
              Jenis Layanan
            </label>
            <select
              value={form.jenisLayanan}
              onChange={(e) =>
                setForm({
                  ...form,
                  jenisLayanan: e.target.value as 'konsultasi' | 'pengaduan' | 'mediasi',
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
            >
              <option value="konsultasi">Permohonan Konsultasi</option>
              <option value="pengaduan">Pengaduan Permasalahan Ormas</option>
              <option value="mediasi">Fasilitasi Mediasi Sengketa</option>
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
              Perihal / Topik <span className="text-[#FF3B30]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.judulKegiatan}
              onChange={(e) => setForm({ ...form, judulKegiatan: e.target.value })}
              placeholder="Contoh: Konsultasi perpanjangan masa berlaku / pembaruan pengurus"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#6E6E73] mb-1">
              Uraian Permohonan
            </label>
            <textarea
              rows={3}
              value={form.materiRingkas}
              onChange={(e) => setForm({ ...form, materiRingkas: e.target.value })}
              placeholder="Jelaskan keperluan konsultasi, keluhan, atau kronologi permasalahan"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isSubmitting ? 'Mengirim...' : 'Kirim Permohonan Layanan'}
          </button>
        </form>

        {/* Riwayat Layanan Saya */}
        <div className="lg:col-span-7 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
          <div className="p-4 sm:px-5 border-b border-black/[0.05] dark:border-white/[0.06]">
            <h2 className="text-[15px] font-semibold text-[#1D1D1F] dark:text-white">
              Riwayat Pembinaan &amp; Layanan Organisasi
            </h2>
          </div>
          <div className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
            {isLoading ? (
              <p className="p-8 text-center text-[13px] text-[#86868B]">Memuat riwayat...</p>
            ) : requests.length === 0 ? (
              <p className="p-8 text-center text-[13px] text-[#86868B]">
                Belum ada riwayat konsultasi, pengaduan, atau pembinaan untuk organisasi Anda.
              </p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="p-4 sm:px-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium capitalize text-[#0071E3]">
                      {r.jenisLayanan} &middot; {r.tanggalKegiatan}
                    </span>
                    <TableBadge
                      status={
                        r.status === 'selesai'
                          ? 'disetujui'
                          : r.status === 'diproses'
                          ? 'proses'
                          : 'menunggu'
                      }
                      label={r.status}
                    />
                  </div>
                  <p className="text-[14px] font-medium text-[#1D1D1F] dark:text-white">
                    {r.judulKegiatan}
                  </p>
                  {r.materiRingkas && (
                    <p className="text-[12.5px] text-[#6E6E73]">{r.materiRingkas}</p>
                  )}
                  {(r.hasilKegiatan || r.tindakLanjut) && (
                    <div className="mt-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] p-3 text-[12px]">
                      <strong className="text-[#1D1D1F] dark:text-white">Tanggapan / Tindak Lanjut: </strong>
                      <span>{r.hasilKegiatan || r.tindakLanjut}</span>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-full bg-[#1D1D1F] text-white text-xs font-medium shadow-lg flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#34C759]" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
