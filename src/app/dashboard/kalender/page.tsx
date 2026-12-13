'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  AppleModal,
  APPLE_MODAL_BTN_PRIMARY,
  APPLE_MODAL_BTN_SECONDARY,
  APPLE_MODAL_GROUP,
} from '@/components/dashboard/AppleModal';
import {
  OrmasCalendarItem,
  calculateExpiryStatus,
  ExpiryStatus,
  mapRegisteredOrmasToCalendarItem,
} from '@/data/ormas-calendar-data';
import { RegisteredOrmas } from '@/types/dashboard';
import { createNotification } from '@/services/notificationService';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const DAYS_OF_WEEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

const emptySubscribe = () => () => {};

function getTodayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
}

interface CalendarCell {
  key: string;
  dayNum: number;
  inCurrentMonth: boolean;
  isWeekend: boolean;
}

export default function KalenderPage() {
  const todayKey = useSyncExternalStore(emptySubscribe, getTodayKey, () => '2026-11-2');

  const [calendarItems, setCalendarItems] = useState<OrmasCalendarItem[]>([]);
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpiryStatus>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<'all' | 'mulai' | 'kadaluarsa'>('all');
  const [selectedOrmas, setSelectedOrmas] = useState<OrmasCalendarItem | null>(null);
  const [notificationSentOrmas, setNotificationSentOrmas] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/ormas', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json.success || !Array.isArray(json.data)) return;
        const mapped = (json.data as RegisteredOrmas[]).map(mapRegisteredOrmasToCalendarItem);
        setCalendarItems(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(null);
  };

  const handleToday = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDay(now.getDate());
  };

  // Map start & expiry events by day number for the currently viewed month
  const eventsInCurrentMonth = useMemo(() => {
    const targetYear = currentDate.getFullYear();
    const targetMonth = currentDate.getMonth();
    const map: Record<number, { mulai: OrmasCalendarItem[]; kadaluarsa: OrmasCalendarItem[] }> = {};

    for (const item of calendarItems) {
      const start = new Date(item.tanggalMulai);
      if (start.getFullYear() === targetYear && start.getMonth() === targetMonth) {
        const day = start.getDate();
        if (!map[day]) map[day] = { mulai: [], kadaluarsa: [] };
        map[day].mulai.push(item);
      }

      const expiry = new Date(item.tanggalKadaluarsa);
      if (expiry.getFullYear() === targetYear && expiry.getMonth() === targetMonth) {
        const day = expiry.getDate();
        if (!map[day]) map[day] = { mulai: [], kadaluarsa: [] };
        map[day].kadaluarsa.push(item);
      }
    }

    return map;
  }, [calendarItems, currentDate]);

  // Build complete 7-column calendar cells (including subtle prev/next month days)
  const calendarCells = useMemo<CalendarCell[]>(() => {
    const targetYear = currentDate.getFullYear();
    const targetMonth = currentDate.getMonth();
    const firstDayOfMonth = new Date(targetYear, targetMonth, 1).getDay();
    const startingDayIndex = (firstDayOfMonth + 6) % 7; // Monday = 0, Sunday = 6
    const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(targetYear, targetMonth, 0).getDate();

    const totalGridCells = Math.ceil((startingDayIndex + daysInMonth) / 7) * 7;
    const cells: CalendarCell[] = [];

    for (let i = 0; i < totalGridCells; i++) {
      const col = i % 7;
      const isWeekend = col >= 5;

      if (i < startingDayIndex) {
        const prevDay = daysInPrevMonth - (startingDayIndex - 1 - i);
        cells.push({
          key: `prev-${prevDay}`,
          dayNum: prevDay,
          inCurrentMonth: false,
          isWeekend,
        });
      } else if (i < startingDayIndex + daysInMonth) {
        const dayNum = i - startingDayIndex + 1;
        cells.push({
          key: `cur-${dayNum}`,
          dayNum,
          inCurrentMonth: true,
          isWeekend,
        });
      } else {
        const nextDay = i - (startingDayIndex + daysInMonth) + 1;
        cells.push({
          key: `next-${nextDay}`,
          dayNum: nextDay,
          inCurrentMonth: false,
          isWeekend,
        });
      }
    }

    return cells;
  }, [currentDate]);

  // Summary metrics
  const metrics = useMemo(() => {
    let aktif = 0;
    let segeraBerakhir = 0;
    let kadaluarsa = 0;

    for (const item of calendarItems) {
      const calc = calculateExpiryStatus(item.tanggalKadaluarsa);
      if (calc.status === 'aktif') aktif++;
      else if (calc.status === 'segera_berakhir') segeraBerakhir++;
      else if (calc.status === 'kadaluarsa') kadaluarsa++;
    }

    return {
      total: calendarItems.length,
      aktif,
      segeraBerakhir,
      kadaluarsa,
    };
  }, [calendarItems]);

  // Filtered list for detection table
  const filteredOrmas = useMemo(() => {
    const targetYear = currentDate.getFullYear();
    const targetMonth = currentDate.getMonth();
    const q = searchQuery.toLowerCase().trim();

    return calendarItems.filter((item) => {
      const calc = calculateExpiryStatus(item.tanggalKadaluarsa);

      const matchSearch =
        !q ||
        item.namaOrmas.toLowerCase().includes(q) ||
        (item.singkatan && item.singkatan.toLowerCase().includes(q)) ||
        item.nomorSk.toLowerCase().includes(q) ||
        item.ketuaUmum.toLowerCase().includes(q) ||
        item.distrik.toLowerCase().includes(q);

      const matchStatus = statusFilter === 'all' || calc.status === statusFilter;

      let matchEventType = true;
      if (eventTypeFilter === 'mulai') {
        const start = new Date(item.tanggalMulai);
        matchEventType = start.getFullYear() === targetYear && start.getMonth() === targetMonth;
      } else if (eventTypeFilter === 'kadaluarsa') {
        const expiry = new Date(item.tanggalKadaluarsa);
        matchEventType = expiry.getFullYear() === targetYear && expiry.getMonth() === targetMonth;
      }

      let matchDay = true;
      if (selectedDay !== null) {
        const start = new Date(item.tanggalMulai);
        const expiry = new Date(item.tanggalKadaluarsa);
        const isStartDay =
          start.getFullYear() === targetYear &&
          start.getMonth() === targetMonth &&
          start.getDate() === selectedDay;
        const isExpiryDay =
          expiry.getFullYear() === targetYear &&
          expiry.getMonth() === targetMonth &&
          expiry.getDate() === selectedDay;
        matchDay = isStartDay || isExpiryDay;
      }

      return matchSearch && matchStatus && matchEventType && matchDay;
    });
  }, [calendarItems, searchQuery, statusFilter, eventTypeFilter, selectedDay, currentDate]);

  const selectedDayEvents = selectedDay !== null ? eventsInCurrentMonth[selectedDay] : undefined;
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    eventTypeFilter !== 'all' ||
    selectedDay !== null;

  const handleResetAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setEventTypeFilter('all');
    setSelectedDay(null);
  };

  const handleSendReminder = (ormas: OrmasCalendarItem) => {
    setNotificationSentOrmas(ormas.namaOrmas);

    createNotification({
      title: `Pemberitahuan Batas Akhir Masa Berlaku: ${ormas.namaOrmas}`,
      message: `Masa berlaku tanda terdaftar organisasi Anda berakhir pada ${ormas.tanggalKadaluarsa}. Mohon segera mengajukan perpanjangan berkas ke Badan Kesbangpol Mimika.`,
      type: 'warning',
      category: 'skt',
      sender: 'Bakesbangpol Kabupaten Mimika',
      recipientRole: 'ormas',
      targetOrmas: ormas.namaOrmas,
      link: '/dashboard-ormas/organisasi',
    });

    setTimeout(() => {
      setNotificationSentOrmas(null);
    }, 4000);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Editorial Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Jadwal Masa Berlaku Ormas
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Pemantauan tanggal terbit dan batas akhir perpanjangan masa berlaku organisasi di Kabupaten Mimika.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.8}
                d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
              />
            </svg>
            <span>Cetak Jadwal</span>
          </button>
        </div>
      </div>

      {/* Confirmation Banner */}
      {notificationSentOrmas && (
        <div className="p-4 rounded-2xl bg-[#34C759]/10 border border-[#34C759]/20 text-[#1D8A38] dark:text-[#30D158] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-[#34C759]/15 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <div>
              <p className="text-[12.5px] font-semibold">Surat Peringatan Perpanjangan Terkirim</p>
              <p className="text-[11.5px] opacity-90">
                Pemberitahuan perpanjangan masa berlaku telah dikirim ke <strong>{notificationSentOrmas}</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setNotificationSentOrmas(null)}
            aria-label="Tutup pemberitahuan"
            className="w-7 h-7 rounded-full hover:bg-[#34C759]/15 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Minimalist Bento Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'all'
              ? 'border-[#0071E3]/55 dark:border-[#0A84FF]/60 ring-1 ring-[#0071E3]/25 dark:ring-[#0A84FF]/30'
              : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">Total Terpantau</p>
            <span className="w-2 h-2 rounded-full bg-[#0071E3] dark:bg-[#0A84FF]" />
          </div>
          <p className="mt-2.5 text-[28px] sm:text-[30px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
            {metrics.total}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">Organisasi dalam basis data</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'aktif' ? 'all' : 'aktif')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'aktif'
              ? 'border-[#34C759]/60 ring-1 ring-[#34C759]/25'
              : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158]">Masih Aktif</p>
            <span className="w-2 h-2 rounded-full bg-[#34C759] dark:bg-[#30D158]" />
          </div>
          <p className="mt-2.5 text-[28px] sm:text-[30px] font-semibold text-[#1D8A38] dark:text-[#30D158] tracking-[-0.03em] tabular-nums leading-none">
            {metrics.aktif}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">Masa berlaku &gt; 90 hari</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'segera_berakhir' ? 'all' : 'segera_berakhir')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'segera_berakhir'
              ? 'border-[#FF9F0A]/60 ring-1 ring-[#FF9F0A]/25'
              : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[#B26A00] dark:text-[#FFB340]">Segera Berakhir</p>
            <span className="w-2 h-2 rounded-full bg-[#FF9F0A]" />
          </div>
          <p className="mt-2.5 text-[28px] sm:text-[30px] font-semibold text-[#B26A00] dark:text-[#FFB340] tracking-[-0.03em] tabular-nums leading-none">
            {metrics.segeraBerakhir}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">Jatuh tempo dlm &le; 90 hari</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'kadaluarsa' ? 'all' : 'kadaluarsa')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-all shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'kadaluarsa'
              ? 'border-[#FF3B30]/60 ring-1 ring-[#FF3B30]/25'
              : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12] dark:hover:border-white/[0.16]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[#D70015] dark:text-[#FF6961]">Sudah Kadaluarsa</p>
            <span className="w-2 h-2 rounded-full bg-[#FF3B30] dark:bg-[#FF453A]" />
          </div>
          <p className="mt-2.5 text-[28px] sm:text-[30px] font-semibold text-[#D70015] dark:text-[#FF6961] tracking-[-0.03em] tabular-nums leading-none">
            {metrics.kadaluarsa}
          </p>
          <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">Wajib perpanjang masa berlaku</p>
        </button>
      </div>

      {/* Apple Calendar Surface */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden">
        {/* Calendar Toolbar */}
        <div className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.05] dark:border-white/[0.06]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-[20px] sm:text-[22px] tracking-[-0.025em] leading-none font-heading">
              <span className="font-semibold text-[#1D1D1F] dark:text-white">{MONTH_NAMES[month]}</span>{' '}
              <span className="font-normal text-[#86868B] dark:text-[#8E8E93]">{year}</span>
            </h2>

            {selectedDay !== null && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 hover:bg-[#0071E3]/15 rounded-full transition-colors cursor-pointer"
              >
                <span>
                  {selectedDay} {MONTH_NAMES[month]}
                </span>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4">
            {/* Minimal Legend */}
            <div className="hidden md:flex items-center gap-3.5 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0071E3] dark:bg-[#0A84FF]" />
                Terbit Surat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#FF3B30] dark:bg-[#FF453A]" />
                Kadaluarsa
              </span>
            </div>

            {/* Apple Segmented Calendar Navigation */}
            <div className="inline-flex items-center bg-[#F5F5F7] dark:bg-white/[0.08] p-0.5 rounded-full border border-black/[0.04] dark:border-white/[0.06]">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Bulan Sebelumnya"
                aria-label="Bulan Sebelumnya"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              <button
                type="button"
                onClick={handleToday}
                className="px-3 py-1 rounded-full text-[11.5px] font-medium text-[#1D1D1F] dark:text-white hover:bg-white dark:hover:bg-[#2C2C2E] transition-colors cursor-pointer"
              >
                Hari Ini
              </button>

              <button
                type="button"
                onClick={handleNextMonth}
                className="w-7 h-7 rounded-full hover:bg-white dark:hover:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white flex items-center justify-center transition-colors cursor-pointer"
                title="Bulan Berikutnya"
                aria-label="Bulan Berikutnya"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Days of Week Strip */}
        <div className="grid grid-cols-7 border-b border-black/[0.05] dark:border-white/[0.06] bg-[#FBFBFD] dark:bg-white/[0.02]">
          {DAYS_OF_WEEK.map((day, idx) => (
            <div
              key={day}
              className={`py-2.5 px-2 sm:px-3 text-center sm:text-right text-[11px] font-medium tracking-[0.02em] select-none ${
                idx >= 5
                  ? 'text-[#AEAEB2] dark:text-[#636366]'
                  : 'text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              {day}
            </div>
          ))}
        </div>

        {/* Hairline 7-Column Month Grid */}
        <div className="grid grid-cols-7 gap-px bg-black/[0.05] dark:bg-white/[0.07]">
          {calendarCells.map((cell) => {
            if (!cell.inCurrentMonth) {
              return (
                <div
                  key={cell.key}
                  className="min-h-[74px] sm:min-h-[98px] p-2 sm:p-2.5 bg-[#FAFAFC] dark:bg-[#161618] flex flex-col justify-between select-none"
                >
                  <div className="flex justify-center sm:justify-end">
                    <span className="w-7 h-7 flex items-center justify-center text-[12px] font-normal text-[#C7C7CC] dark:text-[#48484A] tabular-nums">
                      {cell.dayNum}
                    </span>
                  </div>
                </div>
              );
            }

            const dayEvents = eventsInCurrentMonth[cell.dayNum];
            const hasMulai = Boolean(dayEvents && dayEvents.mulai.length > 0);
            const hasKadaluarsa = Boolean(dayEvents && dayEvents.kadaluarsa.length > 0);
            const isToday = `${year}-${month}-${cell.dayNum}` === todayKey;
            const isSelected = selectedDay === cell.dayNum;

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDay(isSelected ? null : cell.dayNum)}
                className={`min-h-[74px] sm:min-h-[98px] p-1.5 sm:p-2.5 text-left flex flex-col justify-between transition-colors cursor-pointer relative ${
                  isSelected
                    ? 'bg-[#0071E3]/[0.05] dark:bg-[#0A84FF]/[0.12] ring-1 ring-inset ring-[#0071E3]/45 dark:ring-[#0A84FF]/50'
                    : cell.isWeekend
                    ? 'bg-[#FAFAFC] dark:bg-[#18181A] hover:bg-[#F5F5F7] dark:hover:bg-white/[0.04]'
                    : 'bg-white dark:bg-[#1C1C1E] hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                {/* Date Number (Apple Calendar Top-Right on Desktop, Centered on Mobile) */}
                <div className="flex items-center justify-center sm:justify-end w-full">
                  <span
                    className={`w-7 h-7 rounded-full text-[12px] tabular-nums flex items-center justify-center transition-colors ${
                      isToday
                        ? 'bg-[#FF3B30] dark:bg-[#FF453A] text-white font-semibold'
                        : isSelected
                        ? 'bg-[#0071E3] dark:bg-[#0A84FF] text-white font-semibold'
                        : cell.isWeekend
                        ? 'text-[#6E6E73] dark:text-[#98989D] font-medium'
                        : 'text-[#1D1D1F] dark:text-[#F5F5F7] font-medium'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                </div>

                {/* Minimalist Event Pills */}
                <div className="space-y-1 mt-1.5 w-full">
                  {hasMulai && dayEvents && (
                    <div
                      className="text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-[#0071E3]/10 dark:bg-[#0A84FF]/18 text-[#0071E3] dark:text-[#64B5FF] truncate flex items-center gap-1"
                      title={`${dayEvents.mulai.length} Ormas Terbit Surat Resmi`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3] dark:bg-[#0A84FF] shrink-0" />
                      <span className="truncate hidden sm:inline">
                        {dayEvents.mulai[0].singkatan || dayEvents.mulai[0].namaOrmas}
                        {dayEvents.mulai.length > 1 ? ` +${dayEvents.mulai.length - 1}` : ''}
                      </span>
                      <span className="sm:hidden text-[9.5px] font-semibold tabular-nums">
                        {dayEvents.mulai.length}
                      </span>
                    </div>
                  )}

                  {hasKadaluarsa && dayEvents && (
                    <div
                      className="text-[10.5px] font-medium px-1.5 py-0.5 rounded-md bg-[#FF3B30]/10 dark:bg-[#FF453A]/18 text-[#D70015] dark:text-[#FF6961] truncate flex items-center gap-1"
                      title={`${dayEvents.kadaluarsa.length} Ormas Jatuh Tempo/Kadaluarsa`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF3B30] dark:bg-[#FF453A] shrink-0" />
                      <span className="truncate hidden sm:inline">
                        {dayEvents.kadaluarsa[0].singkatan || dayEvents.kadaluarsa[0].namaOrmas}
                        {dayEvents.kadaluarsa.length > 1 ? ` +${dayEvents.kadaluarsa.length - 1}` : ''}
                      </span>
                      <span className="sm:hidden text-[9.5px] font-semibold tabular-nums">
                        {dayEvents.kadaluarsa.length}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected-Day Minimalist Agenda Strip */}
        {selectedDay !== null && (
          <div className="px-5 sm:px-6 py-3 bg-[#FBFBFD] dark:bg-white/[0.02] border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-2 text-[#6E6E73] dark:text-[#98989D]">
              <span className="w-2 h-2 rounded-full bg-[#0071E3] dark:bg-[#0A84FF] shrink-0" />
              <span>
                Agenda{' '}
                <strong className="font-medium text-[#1D1D1F] dark:text-white">
                  {selectedDay} {MONTH_NAMES[month]} {year}
                </strong>
                :{' '}
                {selectedDayEvents
                  ? `${selectedDayEvents.mulai.length} terbit surat resmi, ${selectedDayEvents.kadaluarsa.length} kadaluarsa`
                  : 'Tidak ada jadwal terbit atau batas akhir masa berlaku.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-[#0071E3] dark:text-[#0A84FF] font-medium hover:underline self-start sm:self-auto cursor-pointer"
            >
              Tampilkan Semua Tanggal
            </button>
          </div>
        )}
      </div>

      {/* Filter and Detection Table Card */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-[22px] border border-black/[0.06] dark:border-white/[0.08] shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.015em]">
                Daftar Masa Berlaku Organisasi
              </h2>
              <p className="text-[12px] text-[#86868B] mt-0.5">
                {selectedDay !== null
                  ? `Menampilkan agenda pada ${selectedDay} ${MONTH_NAMES[month]} ${year}`
                  : 'Deteksi otomatis tanggal terbit, sisa masa berlaku, dan batas akhir'}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
                >
                  Reset Filter
                </button>
              )}
              <span className="px-3 py-1 rounded-full bg-[#F5F5F7] dark:bg-white/[0.07] text-[12px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                <strong className="text-[#1D1D1F] dark:text-white font-medium">{filteredOrmas.length}</strong> ormas
              </span>
            </div>
          </div>

          {/* Minimalist Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
            <div className="sm:col-span-5 relative">
              <svg
                className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama ormas, nomor terdaftar, atau ketua..."
                className="w-full pl-9 pr-8 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[12px] text-[#1D1D1F] dark:text-white placeholder-[#86868B] border border-transparent focus:border-[#0071E3] dark:focus:border-[#0A84FF] focus:bg-white dark:focus:bg-[#2C2C2E] focus:outline-none focus:ring-[3px] focus:ring-[#0071E3]/15 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            <div className="sm:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | ExpiryStatus)}
                className="w-full py-2 px-3.5 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[12px] text-[#1D1D1F] dark:text-white border border-transparent focus:border-[#0071E3] dark:focus:border-[#0A84FF] focus:bg-white dark:focus:bg-[#2C2C2E] focus:outline-none focus:ring-[3px] focus:ring-[#0071E3]/15 font-medium cursor-pointer dark:[color-scheme:dark] transition-all"
              >
                <option value="all">Semua Status Masa Berlaku</option>
                <option value="aktif">Masih Aktif (&gt; 90 Hari)</option>
                <option value="segera_berakhir">Segera Berakhir (&le; 90 Hari)</option>
                <option value="kadaluarsa">Sudah Kadaluarsa</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <select
                value={eventTypeFilter}
                onChange={(e) => setEventTypeFilter(e.target.value as 'all' | 'mulai' | 'kadaluarsa')}
                className="w-full py-2 px-3.5 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[12px] text-[#1D1D1F] dark:text-white border border-transparent focus:border-[#0071E3] dark:focus:border-[#0A84FF] focus:bg-white dark:focus:bg-[#2C2C2E] focus:outline-none focus:ring-[3px] focus:ring-[#0071E3]/15 font-medium cursor-pointer dark:[color-scheme:dark] transition-all"
              >
                <option value="all">Semua Tanggal</option>
                <option value="mulai">Tanggal Mulai Bulan Ini</option>
                <option value="kadaluarsa">Tanggal Kadaluarsa Bulan Ini</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto border-t border-black/[0.05] dark:border-white/[0.06]">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] bg-[#FBFBFD] dark:bg-white/[0.02] select-none">
                <th className="py-3 px-4 text-center w-12 font-medium">No</th>
                <th className="py-3 px-4 font-medium">Nama Organisasi &amp; No. Terdaftar</th>
                <th className="py-3 px-4 font-medium">Tanggal Mulai</th>
                <th className="py-3 px-4 font-medium">Tanggal Kadaluarsa</th>
                <th className="py-3 px-4 font-medium">Masa Berlaku</th>
                <th className="py-3 px-4 text-center font-medium">Status</th>
                <th className="py-3 px-4 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.05]">
              {filteredOrmas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 px-4 text-center">
                    <div className="max-w-xs mx-auto space-y-2">
                      <div className="w-10 h-10 rounded-full bg-[#F5F5F7] dark:bg-white/[0.07] text-[#86868B] flex items-center justify-center mx-auto">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.6}
                            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                          />
                        </svg>
                      </div>
                      <p className="text-[13px] font-medium text-[#1D1D1F] dark:text-white">
                        {calendarItems.length === 0
                          ? 'Belum ada jadwal masa berlaku organisasi'
                          : 'Tidak ada ormas yang sesuai filter'}
                      </p>
                      <p className="text-[12px] text-[#86868B]">
                        {calendarItems.length === 0
                          ? 'Data tanggal terbit dan batas akhir masa berlaku organisasi akan muncul di sini.'
                          : 'Coba ubah tanggal terpilih atau bersihkan kata kunci pencarian.'}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={handleResetAllFilters}
                          className="mt-1 inline-flex items-center px-3.5 py-1.5 rounded-full text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 hover:bg-[#0071E3]/15 transition-colors cursor-pointer"
                        >
                          Bersihkan Filter
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrmas.map((item, idx) => {
                  const calc = calculateExpiryStatus(item.tanggalKadaluarsa);

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F5F5F7]/70 dark:hover:bg-white/[0.03] transition-colors group cursor-pointer"
                      onClick={() => setSelectedOrmas(item)}
                    >
                      <td className="py-3.5 px-4 text-center font-mono text-[12px] text-[#86868B] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#1D1D1F] dark:text-white group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors leading-snug">
                          {item.namaOrmas}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          {item.singkatan && (
                            <span className="text-[10.5px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] px-2 py-0.5 rounded-full">
                              {item.singkatan}
                            </span>
                          )}
                          <span className="text-[11.5px] text-[#86868B] font-mono">{item.nomorSk}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[12.5px] text-[#6E6E73] dark:text-[#D1D1D6]">
                        {new Date(item.tanggalMulai).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-[12.5px] text-[#6E6E73] dark:text-[#D1D1D6]">
                        {new Date(item.tanggalKadaluarsa).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-medium text-[12px] ${
                            calc.status === 'kadaluarsa'
                              ? 'text-[#D70015] dark:text-[#FF6961]'
                              : calc.status === 'segera_berakhir'
                              ? 'text-[#B26A00] dark:text-[#FFB340]'
                              : 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                          }`}
                        >
                          {calc.message}
                        </span>
                        <div className="text-[11px] text-[#86868B] mt-0.5">
                          Masa berlaku {item.masaBerlakuTahun} tahun
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {calc.status === 'aktif' ? (
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#1D8A38] dark:text-[#30D158] bg-[#34C759]/12 dark:bg-[#30D158]/15 px-2.5 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#34C759] dark:bg-[#30D158]" />
                            Aktif
                          </span>
                        ) : calc.status === 'segera_berakhir' ? (
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#B26A00] dark:text-[#FFB340] bg-[#FF9F0A]/14 dark:bg-[#FF9F0A]/18 px-2.5 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#FF9F0A]" />
                            Segera Berakhir
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#D70015] dark:text-[#FF6961] bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 px-2.5 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#FF3B30] dark:bg-[#FF453A]" />
                            Kadaluarsa
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrmas(item);
                            }}
                            title={`Lihat detail ${item.namaOrmas}`}
                            aria-label={`Lihat detail ${item.namaOrmas}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#86868B] hover:text-[#0071E3] hover:bg-[#0071E3]/10 dark:hover:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 transition-colors cursor-pointer"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          </button>
                          {(calc.status === 'segera_berakhir' || calc.status === 'kadaluarsa') && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSendReminder(item);
                              }}
                              className="w-8 h-8 inline-flex items-center justify-center rounded-full text-[#B26A00] dark:text-[#FFB340] bg-[#FF9F0A]/12 hover:bg-[#FF9F0A]/20 transition-colors cursor-pointer"
                              title="Kirim surat pengingat perpanjangan ke pengurus"
                              aria-label={`Kirim pengingat perpanjangan ${item.namaOrmas}`}
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal Dialog */}
      <AppleModal
        isOpen={Boolean(selectedOrmas)}
        onClose={() => setSelectedOrmas(null)}
        maxWidth="xl"
        ariaLabel={selectedOrmas?.namaOrmas || 'Detail Masa Berlaku Organisasi'}
        headerMeta={
          selectedOrmas ? (
            <>
              <span className="text-[11px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] px-2.5 py-0.5 rounded-full">
                {selectedOrmas.jenisOrmas}
              </span>
              <span className="text-[11px] text-[#86868B] font-mono">{selectedOrmas.id}</span>
            </>
          ) : undefined
        }
        title={selectedOrmas?.namaOrmas}
        subtitle={selectedOrmas?.singkatan ? `Singkatan: ${selectedOrmas.singkatan}` : undefined}
        footer={
          selectedOrmas ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedOrmas(null)}
                className={APPLE_MODAL_BTN_SECONDARY}
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSendReminder(selectedOrmas);
                  setSelectedOrmas(null);
                }}
                className={APPLE_MODAL_BTN_PRIMARY}
              >
                Kirim Notifikasi Perpanjangan
              </button>
            </>
          ) : undefined
        }
      >
        {selectedOrmas && (
          <>
            {(() => {
              const calc = calculateExpiryStatus(selectedOrmas.tanggalKadaluarsa);
              return (
                <div
                  className={`p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    calc.status === 'kadaluarsa'
                      ? 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
                      : calc.status === 'segera_berakhir'
                      ? 'bg-[#FF9F0A]/12 text-[#B26A00] dark:text-[#FFB340]'
                      : 'bg-[#34C759]/10 text-[#1D8A38] dark:text-[#30D158]'
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-medium opacity-80 block">Status Masa Berlaku</span>
                    <p className="text-[13.5px] font-semibold mt-0.5">{calc.statusLabel}</p>
                    <p className="text-[11.5px] mt-0.5 opacity-90">{calc.message}</p>
                  </div>
                  <div className="sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-current/10 shrink-0">
                    <span className="text-[11px] font-medium opacity-80 block">Durasi</span>
                    <span className="text-[12.5px] font-mono font-semibold">
                      {selectedOrmas.masaBerlakuTahun} Tahun
                    </span>
                  </div>
                </div>
              );
            })()}

            <dl className={APPLE_MODAL_GROUP}>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Nomor Terdaftar</dt>
                <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white break-all sm:text-right">
                  {selectedOrmas.nomorSk}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Tanggal Mulai Terbit</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {new Date(selectedOrmas.tanggalMulai).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Tanggal Kadaluarsa</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {new Date(selectedOrmas.tanggalKadaluarsa).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Ketua Umum</dt>
                <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                  {selectedOrmas.ketuaUmum}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Wilayah Distrik</dt>
                <dd className="text-[#1D1D1F] dark:text-white sm:text-right">
                  Distrik {selectedOrmas.distrik}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1">
                <dt className="text-[#86868B] shrink-0">Alamat Sekretariat</dt>
                <dd className="text-[#1D1D1F] dark:text-white leading-relaxed sm:text-right">
                  {selectedOrmas.alamat}
                </dd>
              </div>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <dt className="text-[#86868B]">Kontak Resmi</dt>
                <dd className="text-[#1D1D1F] dark:text-white break-words sm:text-right">
                  {selectedOrmas.telepon} &bull; {selectedOrmas.email}
                </dd>
              </div>
            </dl>
          </>
        )}
      </AppleModal>
    </div>
  );
}
