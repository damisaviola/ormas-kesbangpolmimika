'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import MimikaLeafletMap, { DistrictClusterItem } from '@/components/dashboard/MimikaLeafletMap';
import { RegisteredOrmas } from '@/types/dashboard';
import { MIMIKA_DISTRICTS, MimikaDistrictInfo, resolveDistrictInfo } from '@/lib/menosidak';

export default function PetaSebaranPage() {
  const [ormasList, setOrmasList] = useState<RegisteredOrmas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedDistrictName, setSelectedDistrictName] = useState<string>('Mimika Baru');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Resmi' | 'Dalam Proses'>('all');
  const [bidangFilter, setBidangFilter] = useState<string>('all');

  useEffect(() => {
    fetch('/api/ormas', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setOrmasList(json.data as RegisteredOrmas[]);
        }
      })
      .catch((err) => console.error('Gagal memuat data peta sebaran:', err))
      .finally(() => setIsLoading(false));
  }, []);

  const bidangOptions = useMemo(() => {
    return Array.from(new Set(ormasList.map((o) => o.jenisOrmas).filter(Boolean))).sort();
  }, [ormasList]);

  const filteredOrmas = useMemo(() => {
    return ormasList.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (bidangFilter !== 'all' && o.jenisOrmas !== bidangFilter) return false;
      return true;
    });
  }, [ormasList, statusFilter, bidangFilter]);

  const districtClusters = useMemo<DistrictClusterItem[]>(() => {
    const grouped = new Map<string, RegisteredOrmas[]>();
    for (const d of MIMIKA_DISTRICTS) {
      grouped.set(d.name, []);
    }
    for (const o of filteredOrmas) {
      const info = resolveDistrictInfo(o.distrik);
      grouped.get(info.name)?.push(o);
    }

    return MIMIKA_DISTRICTS.map((info: MimikaDistrictInfo) => {
      const items = grouped.get(info.name) || [];
      const resmiCount = items.filter((i) => i.status === 'Resmi').length;
      return {
        info,
        items,
        total: items.length,
        resmiCount,
      };
    });
  }, [filteredOrmas]);

  const selectedCluster =
    districtClusters.find((c) => c.info.name === selectedDistrictName) || districtClusters[0];

  return (
    <div className="space-y-4">
      {/* Simple Header + Compact Inline Filter */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
            Peta Sebaran Ormas
          </h1>
          <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
            Peta wilayah Kabupaten Mimika · {filteredOrmas.length} organisasi ditampilkan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'Resmi' | 'Dalam Proses')}
            aria-label="Filter status Ormas"
            className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[12px] text-[#1D1D1F] dark:text-white outline-none cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="Resmi">Resmi</option>
            <option value="Dalam Proses">Dalam Proses</option>
          </select>

          <select
            value={bidangFilter}
            onChange={(e) => setBidangFilter(e.target.value)}
            aria-label="Filter bidang Ormas"
            className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[12px] text-[#1D1D1F] dark:text-white outline-none cursor-pointer max-w-[180px]"
          >
            <option value="all">Semua Bidang</option>
            {bidangOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <Link
            href="/dashboard/cetak?template=rekap"
            className="px-3.5 py-1.5 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] text-white transition-colors"
          >
            Rekap Distrik
          </Link>
        </div>
      </div>

      {/* Main Map + Clean District Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8">
          <MimikaLeafletMap
            clusters={districtClusters}
            selectedDistrictName={selectedDistrictName}
            onSelectDistrict={setSelectedDistrictName}
          />
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col h-full">
            <div className="pb-3.5 border-b border-black/[0.05] dark:border-white/[0.06] space-y-2.5">
              <select
                value={selectedDistrictName}
                onChange={(e) => setSelectedDistrictName(e.target.value)}
                aria-label="Pilih distrik"
                className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[13px] font-medium text-[#1D1D1F] dark:text-white outline-none cursor-pointer"
              >
                {districtClusters.map((c) => (
                  <option key={c.info.name} value={c.info.name}>
                    Distrik {c.info.name} ({c.total} Ormas)
                  </option>
                ))}
              </select>

              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#86868B]">{selectedCluster.info.wilayah}</span>
                <span className="font-medium text-[#1D1D1F] dark:text-white tabular-nums">
                  {selectedCluster.resmiCount} resmi / {selectedCluster.total} total
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-2 max-h-[360px] overflow-y-auto pr-0.5 flex-1">
              {isLoading ? (
                <p className="text-[12px] text-[#86868B] py-10 text-center">Memuat data peta...</p>
              ) : selectedCluster.items.length === 0 ? (
                <p className="text-[12.5px] text-[#86868B] py-12 text-center">
                  Belum ada Ormas di Distrik {selectedCluster.info.name}.
                </p>
              ) : (
                selectedCluster.items.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[#F5F5F7]/75 dark:bg-white/[0.05] flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white truncate">
                        {item.namaOrmas}
                      </p>
                      <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate mt-0.5">
                        {item.alamat}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <TableBadge status={item.statusSk} />
                        <span className="text-[10.5px] text-[#86868B] tabular-nums">
                          {item.kelengkapanPersen ?? 0}%
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/dashboard/cetak?template=profil&ormasId=${item.id}`}
                      className="text-[11.5px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline shrink-0 pt-0.5"
                    >
                      Cetak
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
