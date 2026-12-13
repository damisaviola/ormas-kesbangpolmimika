'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import TableBadge from '@/components/dashboard/TableBadge';
import MimikaLeafletMap, { DistrictClusterItem } from '@/components/dashboard/MimikaLeafletMap';
import { RegisteredOrmas } from '@/types/dashboard';
import { fetchOrmasListWithFallback } from '@/data/offline-preview-ormas';
import { MIMIKA_DISTRICTS, MimikaDistrictInfo, resolveDistrictInfo } from '@/lib/menosidak';

type WilayahType = MimikaDistrictInfo['wilayah'];

const WILAYAH_OPTIONS: Array<{ value: 'all' | WilayahType; label: string; shortLabel: string }> = [
  { value: 'all', label: 'Semua Wilayah', shortLabel: 'Semua' },
  { value: 'Perkotaan & Sentral', label: 'Perkotaan & Sentral', shortLabel: 'Sentral' },
  { value: 'Pesisir & Timur', label: 'Pesisir & Timur', shortLabel: 'Timur' },
  { value: 'Pesisir & Barat', label: 'Pesisir & Barat', shortLabel: 'Barat' },
  { value: 'Pegunungan & Pedalaman', label: 'Pegunungan & Pedalaman', shortLabel: 'Pedalaman' },
];

export default function PetaSebaranPage() {
  const [ormasList, setOrmasList] = useState<RegisteredOrmas[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isOfflinePreview, setIsOfflinePreview] = useState(false);

  const [selectedDistrictName, setSelectedDistrictName] = useState<string>('Mimika Baru');
  const [focusRequestKey, setFocusRequestKey] = useState(0);
  const [highlightedOrmasId, setHighlightedOrmasId] = useState<string | null>(null);

  const [panelView, setPanelView] = useState<'district' | 'all'>('district');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Resmi' | 'Dalam Proses'>('all');
  const [bidangFilter, setBidangFilter] = useState<string>('all');
  const [wilayahFilter, setWilayahFilter] = useState<'all' | WilayahType>('all');

  useEffect(() => {
    let isMounted = true;

    fetchOrmasListWithFallback().then((res) => {
      if (isMounted) {
        setOrmasList(res.data);
        setIsOfflinePreview(res.isOfflinePreview);
        setIsLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSelectDistrict = (name: string, shouldFly = false) => {
    setSelectedDistrictName(name);
    setPanelView('district');
    if (shouldFly) {
      setFocusRequestKey((k) => k + 1);
    }
  };

  const bidangOptions = useMemo(() => {
    return Array.from(new Set(ormasList.map((o) => o.jenisOrmas).filter(Boolean))).sort();
  }, [ormasList]);

  const filteredOrmas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ormasList.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (bidangFilter !== 'all' && o.jenisOrmas !== bidangFilter) return false;
      if (wilayahFilter !== 'all') {
        const info = resolveDistrictInfo(o.distrik);
        if (info.wilayah !== wilayahFilter) return false;
      }
      if (!q) return true;
      return (
        o.namaOrmas.toLowerCase().includes(q) ||
        (o.singkatan && o.singkatan.toLowerCase().includes(q)) ||
        (o.distrik && o.distrik.toLowerCase().includes(q)) ||
        (o.jenisOrmas && o.jenisOrmas.toLowerCase().includes(q)) ||
        (o.ketuaUmum && o.ketuaUmum.toLowerCase().includes(q))
      );
    });
  }, [ormasList, statusFilter, bidangFilter, wilayahFilter, searchTerm]);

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

  const stats = useMemo(() => {
    const activeDistricts = districtClusters.filter((c) => c.total > 0);
    const topDistrict = [...activeDistricts].sort((a, b) => b.total - a.total)[0] || null;
    const resmiTotal = filteredOrmas.filter((o) => o.status === 'Resmi').length;
    const prosesTotal = filteredOrmas.length - resmiTotal;
    const resmiPercent =
      filteredOrmas.length > 0 ? Math.round((resmiTotal / filteredOrmas.length) * 100) : 0;

    const wilayahMap = new Map<WilayahType, { districtCount: number; ormasCount: number }>();
    for (const w of WILAYAH_OPTIONS) {
      if (w.value !== 'all') {
        wilayahMap.set(w.value, { districtCount: 0, ormasCount: 0 });
      }
    }
    for (const cluster of districtClusters) {
      const current = wilayahMap.get(cluster.info.wilayah);
      if (current) {
        current.districtCount += 1;
        current.ormasCount += cluster.total;
      }
    }

    const bidangMap = new Map<string, number>();
    for (const item of filteredOrmas) {
      const key = item.jenisOrmas || 'Lainnya';
      bidangMap.set(key, (bidangMap.get(key) || 0) + 1);
    }
    const bidangBreakdown = Array.from(bidangMap.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      activeDistrictCount: activeDistricts.length,
      topDistrict,
      resmiTotal,
      prosesTotal,
      resmiPercent,
      wilayahBreakdown: Array.from(wilayahMap.entries()).map(([wilayah, val]) => ({
        wilayah,
        ...val,
      })),
      bidangBreakdown,
    };
  }, [districtClusters, filteredOrmas]);

  const visibleGridClusters = useMemo(() => {
    const base =
      wilayahFilter === 'all'
        ? districtClusters
        : districtClusters.filter((c) => c.info.wilayah === wilayahFilter);
    return [...base].sort((a, b) => b.total - a.total || a.info.name.localeCompare(b.info.name));
  }, [districtClusters, wilayahFilter]);

  const panelItems = panelView === 'district' ? selectedCluster.items : filteredOrmas;
  const hasActiveFilters =
    statusFilter !== 'all' || bidangFilter !== 'all' || wilayahFilter !== 'all' || searchTerm.trim() !== '';

  const resetAllFilters = () => {
    setStatusFilter('all');
    setBidangFilter('all');
    setWilayahFilter('all');
    setSearchTerm('');
  };

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Header + Bounded Toolbar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] sm:text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.02em] leading-tight">
                Peta Sebaran Ormas
              </h1>
              {isOfflinePreview && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#1C1C1E] px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF9F0A]" />
                  Mode Pratinjau Lokal
                </span>
              )}
            </div>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Klaster sebaran agregat per 18 titik distrik Kabupaten Mimika &middot;{' '}
              <span className="tabular-nums font-medium text-[#1D1D1F] dark:text-white">
                {filteredOrmas.length}
              </span>{' '}
              organisasi ditampilkan
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:justify-end min-w-0">
            <div className="relative w-full sm:w-48 min-w-0">
              <svg
                className="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-2.5 pointer-events-none"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Cari Ormas / distrik..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-8 pl-8 pr-3 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[12px] text-[#1D1D1F] dark:text-white placeholder-[#86868B] focus:border-[#0071E3] focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'Resmi' | 'Dalam Proses')}
              aria-label="Filter status Ormas"
              className="h-8 px-3 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[12px] text-[#1D1D1F] dark:text-white outline-none cursor-pointer max-w-full min-w-0 truncate"
            >
              <option value="all">Semua Status</option>
              <option value="Resmi">Resmi</option>
              <option value="Dalam Proses">Dalam Proses</option>
            </select>

            <select
              value={bidangFilter}
              onChange={(e) => setBidangFilter(e.target.value)}
              aria-label="Filter bidang Ormas"
              className="h-8 px-3 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[12px] text-[#1D1D1F] dark:text-white outline-none cursor-pointer max-w-full sm:max-w-[165px] min-w-0 truncate"
            >
              <option value="all">Semua Bidang</option>
              {bidangOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={wilayahFilter}
              onChange={(e) => setWilayahFilter(e.target.value as 'all' | WilayahType)}
              aria-label="Filter zona wilayah"
              className="h-8 px-3 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] text-[12px] text-[#1D1D1F] dark:text-white outline-none cursor-pointer max-w-full sm:max-w-[175px] min-w-0 truncate"
            >
              {WILAYAH_OPTIONS.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="h-8 px-3 rounded-full text-[12px] font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-white hover:bg-black/[0.1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reset
              </button>
            )}

            <Link
              href="/dashboard/cetak?template=rekap"
              className="inline-flex items-center justify-center h-8 px-3.5 rounded-full text-[12px] font-medium bg-[#0071E3] hover:bg-[#0077ED] text-white transition-colors whitespace-nowrap shrink-0"
            >
              Rekap Distrik
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Compact Geo KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-4">
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] truncate">
            Organisasi Terpetakan
          </p>
          <p className="mt-2 text-[26px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {isLoading ? '—' : filteredOrmas.length}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] tabular-nums truncate">
            Dari {ormasList.length} total terdata
          </p>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-4">
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] truncate">
            Distrik Terjangkau
          </p>
          <p className="mt-2 text-[26px] font-semibold text-[#0071E3] dark:text-[#0A84FF] tracking-[-0.03em] tabular-nums leading-none">
            {isLoading ? '—' : `${stats.activeDistrictCount}/18`}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] truncate">
            Distrik aktif di peta
          </p>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-4">
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] truncate">
            Status Legalitas Peta
          </p>
          <p className="mt-2 text-[26px] font-semibold text-[#1D8A38] dark:text-[#30D158] tracking-[-0.03em] tabular-nums leading-none">
            {isLoading ? '—' : `${stats.resmiPercent}%`}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] tabular-nums truncate">
            {stats.resmiTotal} resmi &middot; {stats.prosesTotal} proses
          </p>
        </div>

        <button
          type="button"
          onClick={() => stats.topDistrict && handleSelectDistrict(stats.topDistrict.info.name, true)}
          disabled={!stats.topDistrict}
          className="min-w-0 overflow-hidden text-left rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] hover:border-black/[0.14] dark:hover:border-white/[0.18] transition-colors p-4 cursor-pointer disabled:cursor-default"
        >
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] truncate">
            Konsentrasi Tertinggi
          </p>
          <p className="mt-2 text-[20px] sm:text-[22px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight truncate">
            {isLoading ? '—' : stats.topDistrict ? stats.topDistrict.info.name : 'Belum ada'}
          </p>
          <p className="mt-2 text-[11px] text-[#0071E3] dark:text-[#0A84FF] tabular-nums truncate">
            {stats.topDistrict ? `${stats.topDistrict.total} organisasi · Fokus peta` : 'Menunggu data'}
          </p>
        </button>
      </div>

      {/* Main Map + Side Directory Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 min-w-0">
          <MimikaLeafletMap
            clusters={districtClusters}
            selectedDistrictName={selectedDistrictName}
            onSelectDistrict={(name) => handleSelectDistrict(name, false)}
            onSelectOrmas={(ormas) => setHighlightedOrmasId(ormas.id)}
            focusRequestKey={focusRequestKey}
          />
        </div>

        <div className="lg:col-span-4 min-w-0 h-[420px] sm:h-[480px] lg:h-[500px] overflow-hidden bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 flex flex-col">
          {/* Panel Mode Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] shrink-0">
            <button
              type="button"
              onClick={() => setPanelView('district')}
              className={`min-w-0 py-1.5 px-2 rounded-lg text-[12px] font-medium transition-colors truncate cursor-pointer ${
                panelView === 'district'
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white'
                  : 'text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              Per Distrik ({selectedCluster.total})
            </button>
            <button
              type="button"
              onClick={() => setPanelView('all')}
              className={`min-w-0 py-1.5 px-2 rounded-lg text-[12px] font-medium transition-colors truncate cursor-pointer ${
                panelView === 'all'
                  ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white'
                  : 'text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              Semua Hasil ({filteredOrmas.length})
            </button>
          </div>

          {panelView === 'district' && (
            <div className="mt-3 pb-3 border-b border-black/[0.05] dark:border-white/[0.06] space-y-2 shrink-0 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <select
                  value={selectedDistrictName}
                  onChange={(e) => handleSelectDistrict(e.target.value, true)}
                  aria-label="Pilih distrik"
                  className="min-w-0 flex-1 h-9 px-3 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.07] text-[12.5px] font-medium text-[#1D1D1F] dark:text-white outline-none cursor-pointer truncate"
                >
                  {districtClusters.map((c) => (
                    <option key={c.info.name} value={c.info.name}>
                      Distrik {c.info.name} ({c.total} Ormas)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setFocusRequestKey((k) => k + 1)}
                  title="Arahkan peta ke distrik ini"
                  className="h-9 px-3 rounded-xl bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 text-[#0071E3] dark:text-[#0A84FF] text-[12px] font-medium hover:bg-[#0071E3]/15 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Zoom
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11.5px] min-w-0">
                <span className="text-[#86868B] truncate">{selectedCluster.info.wilayah}</span>
                <span className="font-medium text-[#1D1D1F] dark:text-white tabular-nums shrink-0">
                  {selectedCluster.resmiCount} resmi / {selectedCluster.total} total
                </span>
              </div>
            </div>
          )}

          {/* Scrollable List of Mapped Ormas */}
          <div className="mt-3 space-y-2 overflow-y-auto overflow-x-hidden pr-0.5 flex-1 min-w-0">
            {isLoading ? (
              <div className="space-y-2 pt-1">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-20 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.05]"
                  />
                ))}
              </div>
            ) : panelItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
                <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white">
                  {panelView === 'district'
                    ? `Belum ada Ormas di Distrik ${selectedCluster.info.name}`
                    : 'Tidak ada organisasi yang sesuai filter'}
                </p>
                <p className="text-[11.5px] text-[#86868B] mt-1">
                  {panelView === 'district'
                    ? 'Pilih distrik bertanda biru di peta atau lihat semua hasil terfilter.'
                    : 'Coba ubah filter status, bidang, atau kata kunci pencarian.'}
                </p>
              </div>
            ) : (
              panelItems.map((item) => {
                const isHighlighted = highlightedOrmasId === item.id;
                const districtName = resolveDistrictInfo(item.distrik).name;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setHighlightedOrmasId(item.id);
                      if (panelView === 'all') {
                        handleSelectDistrict(districtName, true);
                      }
                    }}
                    className={`min-w-0 p-3 rounded-xl border transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/[0.12] border-[#0071E3]/30'
                        : 'bg-[#F5F5F7]/75 dark:bg-white/[0.04] border-transparent hover:border-black/[0.08] dark:hover:border-white/[0.12]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white truncate">
                          {item.namaOrmas}
                        </p>
                        <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate mt-0.5">
                          {item.jenisOrmas} &middot; Distrik {districtName}
                        </p>
                      </div>
                      <Link
                        href={`/dashboard/cetak?template=profil&ormasId=${item.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[11.5px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline shrink-0 pt-0.5 whitespace-nowrap"
                      >
                        Cetak
                      </Link>
                    </div>

                    <p className="text-[11px] text-[#86868B] truncate mt-1">
                      {item.alamat}
                    </p>

                    <div className="flex items-center justify-between gap-2 mt-2 min-w-0">
                      <TableBadge status={item.statusSk} />
                      <span className="text-[11px] text-[#86868B] tabular-nums shrink-0">
                        Kelengkapan {item.kelengkapanPersen ?? 0}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Symmetrical Row: 18 District Explorer | Wilayah & Bidang Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Interactive 18-District Matrix */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 min-w-0">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-white truncate">
                Sebaran 18 Distrik Kabupaten Mimika
              </h2>
              <p className="text-[12px] text-[#86868B] mt-0.5 truncate">
                Klik distrik untuk menyorot dan mengarahkan kamera peta
              </p>
            </div>

            <div className="inline-flex flex-wrap items-center gap-0.5 p-1 rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] max-w-full self-start sm:self-auto">
              {WILAYAH_OPTIONS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => setWilayahFilter(w.value)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    wilayahFilter === w.value
                      ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white'
                      : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  {w.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {visibleGridClusters.map((cluster) => {
              const isSelected = cluster.info.name === selectedDistrictName;
              const isActive = cluster.total > 0;
              return (
                <button
                  key={cluster.info.name}
                  type="button"
                  onClick={() => handleSelectDistrict(cluster.info.name, true)}
                  className={`min-w-0 overflow-hidden rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'border-[#0071E3] bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/[0.14]'
                      : 'border-black/[0.06] dark:border-white/[0.08] bg-[#F5F5F7]/50 dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white truncate">
                      {cluster.info.name}
                    </p>
                    <p className="text-[10.5px] text-[#86868B] truncate">
                      {cluster.info.wilayah.split(' & ')[0]}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-[#0071E3] text-white'
                        : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#86868B]'
                    }`}
                  >
                    {cluster.total}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Wilayah & Bidang Distribution */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1E] p-5 flex flex-col justify-between gap-5">
          {/* Top Half: Distribusi 4 Zona Wilayah */}
          <div className="min-w-0">
            <div className="flex items-baseline justify-between gap-2 min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1D1D1F] dark:text-white truncate">
                Distribusi Zona Wilayah
              </h2>
              <span className="text-[12px] text-[#86868B] shrink-0">4 zona geografis</span>
            </div>

            <div className="mt-3 divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {stats.wilayahBreakdown.map((item) => {
                const maxWilayah = Math.max(1, filteredOrmas.length);
                const widthPct =
                  item.ormasCount > 0 ? Math.max(8, Math.round((item.ormasCount / maxWilayah) * 100)) : 0;
                const isSelectedZone = wilayahFilter === item.wilayah;
                return (
                  <button
                    key={item.wilayah}
                    type="button"
                    onClick={() =>
                      setWilayahFilter((prev) => (prev === item.wilayah ? 'all' : item.wilayah))
                    }
                    className="w-full min-w-0 py-2.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[12.5px] font-medium truncate transition-colors ${
                          isSelectedZone
                            ? 'text-[#0071E3] dark:text-[#0A84FF]'
                            : 'text-[#1D1D1F] dark:text-white group-hover:text-[#0071E3]'
                        }`}
                      >
                        {item.wilayah}
                      </p>
                      <p className="text-[11px] text-[#86868B] truncate">{item.districtCount} distrik</p>
                    </div>

                    <div className="hidden sm:flex flex-1 max-w-[140px] h-1.5 rounded-full bg-[#F5F5F7] dark:bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0071E3] dark:bg-[#0A84FF]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>

                    <span className="text-[13px] font-semibold text-[#1D1D1F] dark:text-white tabular-nums w-8 text-right shrink-0">
                      {item.ormasCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Half: Sebaran Bidang Organisasi */}
          <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.06] min-w-0">
            <div className="flex items-baseline justify-between gap-2 min-w-0">
              <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-white truncate">
                Sebaran Per Bidang Organisasi
              </h3>
              <span className="text-[11.5px] text-[#86868B] shrink-0">Klik untuk filter</span>
            </div>

            {stats.bidangBreakdown.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {stats.bidangBreakdown.map((bidang) => {
                  const isActive = bidangFilter === bidang.label;
                  return (
                    <button
                      key={bidang.label}
                      type="button"
                      onClick={() =>
                        setBidangFilter((prev) => (prev === bidang.label ? 'all' : bidang.label))
                      }
                      className={`inline-flex items-center gap-2 max-w-full rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#0071E3] bg-[#0071E3] text-white'
                          : 'border-black/[0.08] dark:border-white/[0.1] bg-[#F5F5F7]/70 dark:bg-white/[0.05] text-[#1D1D1F] dark:text-white hover:border-black/[0.16]'
                      }`}
                    >
                      <span className="truncate">{bidang.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums shrink-0 ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-white dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#AEAEB2]'
                        }`}
                      >
                        {bidang.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-[12px] text-[#86868B]">Belum ada kategori bidang tampil.</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
