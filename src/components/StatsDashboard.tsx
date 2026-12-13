"use client";

import { useState, useEffect } from "react";
import { PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";
import RevealOnScroll from "@/components/animations/RevealOnScroll";
import CountUpNumber from "@/components/animations/CountUpNumber";

interface StatsSummary {
  total: number;
  resmi: number;
  proses: number;
}

interface OrmasStatRow {
  status?: string;
  statusSk?: string;
}

interface StatsDashboardProps {
  initialStats?: StatsSummary;
}

export default function StatsDashboard({ initialStats }: StatsDashboardProps) {
  const [fetchedStats, setFetchedStats] = useState<StatsSummary | null>(null);
  const stats = fetchedStats ?? initialStats ?? { total: 0, proses: 0, resmi: 0 };

  useEffect(() => {
    let isMounted = true;
    async function loadStatsFromDb() {
      try {
        const res = await fetch("/api/ormas", { cache: "no-store" });
        const json = await res.json();
        if (isMounted && json.success && Array.isArray(json.data)) {
          const rows = json.data as OrmasStatRow[];
          const total = rows.length;
          const resmi = rows.filter(
            (item) => item.status === "Resmi" || item.statusSk === "Aktif"
          ).length;
          const proses = total - resmi;
          setFetchedStats({ total, resmi, proses });
        }
      } catch (err) {
        console.error("Gagal sinkron statistik dari database:", err);
      }
    }

    loadStatsFromDb();
    return () => {
      isMounted = false;
    };
  }, []);

  const safeTotal = stats.total > 0 ? stats.total : 1;
  const resmiPct = stats.total > 0 ? Math.round((stats.resmi / safeTotal) * 100) : 0;
  const prosesPct = stats.total > 0 ? Math.round((stats.proses / safeTotal) * 100) : 0;

  return (
    <section id="statistik" className="py-16 sm:py-20 bg-white border-b border-black/[0.06]">
      <div className={PUBLIC_CONTAINER_CLASS}>
          <RevealOnScroll animation="fade-up" duration={600}>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8 sm:mb-10">
              <div>
                <p className="text-[12px] font-medium text-[#0071E3] tracking-[0.01em] mb-1.5">
                  Data Terintegrasi
                </p>
                <h2 className="text-[28px] sm:text-[34px] font-semibold text-[#1D1D1F] tracking-[-0.032em] leading-[1.12] font-heading">
                  Ringkasan Organisasi.
                </h2>
              </div>
              <p className="text-[14px] sm:text-[15px] text-[#6E6E73] tracking-[-0.01em]">
                Rekapitulasi langsung basis data Bakesbangpol Mimika.
              </p>
            </div>
          </RevealOnScroll>

        {/* 3 Lightweight Apple Bento Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
          {/* Card 1: Total */}
          <RevealOnScroll animation="fade-up" delay={0} duration={650} className="h-full">
          <div className="h-full bg-[#F5F5F7] hover:bg-[#EFEFF2] rounded-[22px] p-6 sm:p-7 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-[#6E6E73]">Total Organisasi</span>
              <span className="w-7 h-7 rounded-full bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <CountUpNumber
                end={stats.total}
                className="text-[44px] sm:text-[50px] font-semibold text-[#1D1D1F] tracking-[-0.04em] leading-none tabular-nums font-heading"
              />
              <span className="text-[12px] font-medium text-[#86868B]">terdaftar</span>
            </div>

            <div className="mt-6">
              <div className="h-1 w-full rounded-full bg-black/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0071E3]"
                  style={{ width: stats.total > 0 ? "100%" : "0%" }}
                />
              </div>
              <p className="text-[12px] text-[#6E6E73] mt-2.5">Semua kategori organisasi</p>
            </div>
          </div>
          </RevealOnScroll>

          {/* Card 2: Dalam Proses */}
          <RevealOnScroll animation="fade-up" delay={110} duration={650} className="h-full">
          <div className="h-full bg-[#F5F5F7] hover:bg-[#EFEFF2] rounded-[22px] p-6 sm:p-7 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-[#6E6E73]">Dalam Verifikasi</span>
              <span className="w-7 h-7 rounded-full bg-[#FF9F0A]/15 text-[#9A5B00] flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <CountUpNumber
                end={stats.proses}
                className="text-[44px] sm:text-[50px] font-semibold text-[#1D1D1F] tracking-[-0.04em] leading-none tabular-nums font-heading"
              />
              <span className="text-[12px] font-medium text-[#9A5B00] tabular-nums">{prosesPct}%</span>
            </div>

            <div className="mt-6">
              <div className="h-1 w-full rounded-full bg-black/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FF9F0A]"
                  style={{ width: `${prosesPct}%` }}
                />
              </div>
              <p className="text-[12px] text-[#6E6E73] mt-2.5">Validasi berkas &amp; lapangan</p>
            </div>
          </div>
          </RevealOnScroll>

          {/* Card 3: Resmi Aktif */}
          <RevealOnScroll animation="fade-up" delay={220} duration={650} className="h-full">
          <div className="h-full bg-[#F5F5F7] hover:bg-[#EFEFF2] rounded-[22px] p-6 sm:p-7 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] font-medium text-[#6E6E73]">Resmi Terdaftar</span>
              <span className="w-7 h-7 rounded-full bg-[#34C759]/15 text-[#1B7A34] flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </span>
            </div>

            <div className="mt-5 flex items-baseline gap-2">
              <CountUpNumber
                end={stats.resmi}
                className="text-[44px] sm:text-[50px] font-semibold text-[#1D1D1F] tracking-[-0.04em] leading-none tabular-nums font-heading"
              />
              <span className="text-[12px] font-medium text-[#1B7A34] tabular-nums">{resmiPct}%</span>
            </div>

            <div className="mt-6">
              <div className="h-1 w-full rounded-full bg-black/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#34C759]"
                  style={{ width: `${resmiPct}%` }}
                />
              </div>
              <p className="text-[12px] text-[#6E6E73] mt-2.5">Memiliki surat resmi aktif &amp; sah</p>
            </div>
          </div>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
