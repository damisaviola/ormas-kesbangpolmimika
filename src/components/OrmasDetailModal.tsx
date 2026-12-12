"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { OrmasItem } from "@/types/ormas";
import { printOrmasDetailPdf, exportToCsv } from "@/utils/exportUtils";

interface OrmasDetailModalProps {
  ormas: OrmasItem | null;
  onClose: () => void;
}

export default function OrmasDetailModal({ ormas, onClose }: OrmasDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    if (ormas) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [ormas, onClose]);

  if (!ormas || typeof document === "undefined") return null;

  const handleCopyNoSkt = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ormas.noSkt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handlePrint = () => {
    printOrmasDetailPdf({
      namaOrmas: ormas.nama,
      singkatan: ormas.singkatan,
      jenisOrmas: ormas.kategori || ormas.jenis,
      noSkt: ormas.noSkt,
      tanggalBerdiri: ormas.tanggalDaftar,
      ketuaUmum: ormas.ketua,
      alamat: ormas.alamat,
      distrik: ormas.distrik,
      telepon: ormas.telepon,
      statusSkt: ormas.status,
    });
  };

  const handleExportCsv = () => {
    const headers = [
      "Nama Organisasi",
      "Singkatan",
      "Kategori/Jenis",
      "Nomor Terdaftar",
      "Tanggal Terdaftar",
      "Ketua Umum",
      "Alamat",
      "Distrik",
      "Telepon",
      "Status",
    ];
    const rows = [
      [
        ormas.nama,
        ormas.singkatan || "",
        ormas.kategori || ormas.jenis,
        ormas.noSkt,
        ormas.tanggalDaftar,
        ormas.ketua,
        ormas.alamat,
        ormas.distrik,
        ormas.telepon,
        ormas.status,
      ],
    ];
    const safeName = ormas.nama.replace(/[^a-zA-Z0-9_-]/g, "_");
    exportToCsv(`Profil_Ormas_${safeName}`, headers, rows);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-3 sm:p-6 overflow-y-auto modal-backdrop"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[26px] max-w-2xl w-full p-5 sm:p-8 shadow-xl border border-black/[0.06] relative my-auto max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 w-8 h-8 rounded-full bg-[#F5F5F7] hover:bg-[#E8E8ED] flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] transition-colors z-10 cursor-pointer"
          aria-label="Tutup modal"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 pr-0.5 sm:pr-1 space-y-5">
          {/* Header Meta */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] pb-3.5 pr-10">
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#86868B]">
              Bakesbangpol Kabupaten Mimika · Papua Tengah
            </span>
            <span className="text-[12px] font-mono tabular-nums text-[#86868B]">
              ID #{String(ormas.id).padStart(3, "0")}
            </span>
          </div>

          {/* Status & Classification Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {ormas.status === "Resmi" ? (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1B7A34] bg-[#34C759]/12 px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34C759]" />
                Resmi Terdaftar
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#9A5B00] bg-[#FF9F0A]/14 px-3 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF9F0A]" />
                Dalam Proses Verifikasi
              </span>
            )}

            <span className="text-[12px] font-medium text-[#1D1D1F] bg-[#F5F5F7] px-3 py-1 rounded-full">
              {ormas.jenis}
            </span>

            <span className="text-[12px] font-normal text-[#6E6E73] bg-[#F5F5F7] px-3 py-1 rounded-full">
              {ormas.kategori}
            </span>
          </div>

          {/* Title */}
          <div>
            <h3 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] leading-[1.2] tracking-[-0.025em] font-heading">
              {ormas.nama}
            </h3>
            {ormas.singkatan && (
              <p className="text-[14px] text-[#6E6E73] mt-1">
                Singkatan Resmi:{" "}
                <span className="font-mono font-medium text-[#1D1D1F]">{ormas.singkatan}</span>
              </p>
            )}
          </div>

          {/* SKT Card + Grouped Details Sheet */}
          <div className="bg-[#F5F5F7] rounded-[20px] p-4 sm:p-5 space-y-4 text-[14px]">
            <div className="bg-white p-4 rounded-[14px] border border-black/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#86868B] block">
                  Nomor Surat Tanda Terdaftar
                </span>
                <span className="font-mono font-semibold text-[15px] text-[#1D1D1F] mt-1 block select-all break-all">
                  {ormas.noSkt}
                </span>
              </div>
              <button
                onClick={handleCopyNoSkt}
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-medium transition-colors shrink-0 cursor-pointer ${
                  copied
                    ? "bg-[#34C759] text-white"
                    : "bg-[#F5F5F7] hover:bg-[#E8E8ED] text-[#1D1D1F]"
                }`}
              >
                {copied ? "Tersalin" : "Salin Nomor"}
              </button>
            </div>

            <div className="divide-y divide-black/[0.06]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-[13px] text-[#6E6E73]">Ketua Umum</span>
                <span className="sm:col-span-2 font-medium text-[#1D1D1F]">{ormas.ketua}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-[13px] text-[#6E6E73]">Wilayah / Distrik</span>
                <span className="sm:col-span-2 text-[#1D1D1F]">Distrik {ormas.distrik}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-[13px] text-[#6E6E73]">Alamat Sekretariat</span>
                <span className="sm:col-span-2 text-[#1D1D1F] leading-relaxed">{ormas.alamat}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-[13px] text-[#6E6E73]">Kontak Resmi</span>
                <span className="sm:col-span-2 font-mono text-[13px] text-[#1D1D1F]">
                  {ormas.telepon && ormas.telepon !== "-" ? (
                    <a href={`tel:${ormas.telepon}`} className="text-[#0071E3] hover:underline">
                      {ormas.telepon}
                    </a>
                  ) : (
                    <span className="text-[#86868B]">-</span>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-[13px] text-[#6E6E73]">Tanggal Terdaftar</span>
                <span className="sm:col-span-2 text-[#1D1D1F]">{ormas.tanggalDaftar}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 pt-2.5">
                <span className="text-[13px] text-[#6E6E73]">Masa Berlaku</span>
                <span className="sm:col-span-2 text-[#1D1D1F]">
                  <strong className="font-semibold">5 Tahun</strong> sejak tanggal terbit surat resmi
                </span>
              </div>
            </div>
          </div>

          <p className="text-[12px] text-[#6E6E73] leading-relaxed px-1">
            Data bersumber dari register resmi Badan Kesatuan Bangsa dan Politik Kabupaten Mimika sesuai{" "}
            <span className="text-[#1D1D1F] font-medium">UU No. 17 Tahun 2013</span> dan{" "}
            <span className="text-[#1D1D1F] font-medium">Permendagri No. 57 Tahun 2017</span>.
          </p>
        </div>

        {/* Bottom Pill Buttons */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-5 border-t border-black/[0.06] shrink-0 mt-5">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-[13px] font-medium text-[#1D1D1F] bg-[#F5F5F7] hover:bg-[#E8E8ED] transition-colors cursor-pointer"
          >
            <span>Ekspor CSV</span>
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-[13px] font-medium text-[#0071E3] bg-[#0071E3]/10 hover:bg-[#0071E3]/15 transition-colors cursor-pointer"
          >
            <span>Cetak Profil (PDF)</span>
          </button>
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-full text-[13px] font-medium text-white bg-[#1D1D1F] hover:bg-black transition-colors cursor-pointer text-center"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
