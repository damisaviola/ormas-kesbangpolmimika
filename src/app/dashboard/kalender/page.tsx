'use client';

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ORMAS_CALENDAR_DATA,
  OrmasCalendarItem,
  calculateExpiryStatus,
  ExpiryStatus,
} from '@/data/ormas-calendar-data';
import { createNotification } from '@/services/notificationService';

export default function KalenderPage() {
  // Current view date (Default: September 2026 as per local system context)
  const [currentDate, setCurrentDate] = useState<Date>(new Date(2026, 8, 1)); // September 2026
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | ExpiryStatus>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<'all' | 'mulai' | 'kadaluarsa'>('all');
  const [selectedOrmas, setSelectedOrmas] = useState<OrmasCalendarItem | null>(null);
  const [notificationSentOrmas, setNotificationSentOrmas] = useState<string | null>(null);

  // Month & Year calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  const daysOfWeek = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  // Days in month calculation
  const firstDayOfMonth = new Date(year, month, 1).getDay(); // 0 = Sunday
  // Adjust so Monday is 0, Sunday is 6
  const startingDayIndex = (firstDayOfMonth + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Navigation handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(null);
  };

  const handleToday = () => {
    setCurrentDate(new Date(2026, 8, 1));
    setSelectedDay(9); // 9 September 2026
  };

  // Find all events mapped by day in current month
  const eventsInCurrentMonth = useMemo(() => {
    const map: { [day: number]: { mulai: OrmasCalendarItem[]; kadaluarsa: OrmasCalendarItem[] } } = {};

    ORMAS_CALENDAR_DATA.forEach((item) => {
      // Check start date
      const start = new Date(item.tanggalMulai);
      if (start.getFullYear() === year && start.getMonth() === month) {
        const day = start.getDate();
        if (!map[day]) map[day] = { mulai: [], kadaluarsa: [] };
        map[day].mulai.push(item);
      }

      // Check expiry date
      const expiry = new Date(item.tanggalKadaluarsa);
      if (expiry.getFullYear() === year && expiry.getMonth() === month) {
        const day = expiry.getDate();
        if (!map[day]) map[day] = { mulai: [], kadaluarsa: [] };
        map[day].kadaluarsa.push(item);
      }
    });

    return map;
  }, [year, month]);

  // Summary Metrics calculations
  const metrics = useMemo(() => {
    let aktif = 0;
    let segeraBerakhir = 0;
    let kadaluarsa = 0;

    ORMAS_CALENDAR_DATA.forEach((item) => {
      const calc = calculateExpiryStatus(item.tanggalKadaluarsa);
      if (calc.status === 'aktif') aktif++;
      else if (calc.status === 'segera_berakhir') segeraBerakhir++;
      else if (calc.status === 'kadaluarsa') kadaluarsa++;
    });

    return {
      total: ORMAS_CALENDAR_DATA.length,
      aktif,
      segeraBerakhir,
      kadaluarsa,
    };
  }, []);

  // Filtered list for the detection table
  const filteredOrmas = useMemo(() => {
    return ORMAS_CALENDAR_DATA.filter((item) => {
      const calc = calculateExpiryStatus(item.tanggalKadaluarsa);

      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.namaOrmas.toLowerCase().includes(q) ||
        (item.singkatan && item.singkatan.toLowerCase().includes(q)) ||
        item.nomorSk.toLowerCase().includes(q) ||
        item.ketuaUmum.toLowerCase().includes(q) ||
        item.distrik.toLowerCase().includes(q);

      // Status match
      const matchStatus = statusFilter === 'all' || calc.status === statusFilter;

      // Event type match
      let matchEventType = true;
      if (eventTypeFilter === 'mulai') {
        const start = new Date(item.tanggalMulai);
        matchEventType = start.getFullYear() === year && start.getMonth() === month;
      } else if (eventTypeFilter === 'kadaluarsa') {
        const expiry = new Date(item.tanggalKadaluarsa);
        matchEventType = expiry.getFullYear() === year && expiry.getMonth() === month;
      }

      // Selected day filter
      let matchDay = true;
      if (selectedDay !== null) {
        const start = new Date(item.tanggalMulai);
        const expiry = new Date(item.tanggalKadaluarsa);
        const isStartDay = start.getFullYear() === year && start.getMonth() === month && start.getDate() === selectedDay;
        const isExpiryDay = expiry.getFullYear() === year && expiry.getMonth() === month && expiry.getDate() === selectedDay;
        matchDay = isStartDay || isExpiryDay;
      }

      return matchSearch && matchStatus && matchEventType && matchDay;
    });
  }, [searchQuery, statusFilter, eventTypeFilter, selectedDay, year, month]);

  const handleSendReminder = (ormas: OrmasCalendarItem) => {
    setNotificationSentOrmas(ormas.namaOrmas);

    // Buat notifikasi sistem resmi ke pihak Ormas terkait
    createNotification({
      title: `Pemberitahuan Jatuh Tempo SKT: ${ormas.namaOrmas}`,
      message: `Masa berlaku Surat Keterangan Terdaftar (SKT) organisasi Anda berakhir pada ${ormas.tanggalKadaluarsa}. Mohon segera mengajukan perpanjangan berkas ke Badan Kesbangpol Mimika.`,
      type: 'warning',
      category: 'skt',
      sender: 'Bakesbangpol Kabupaten Mimika',
      recipientRole: 'ormas',
      targetOrmas: ormas.namaOrmas,
      link: '/dashboard-ormas/pengajuan',
    });

    setTimeout(() => {
      setNotificationSentOrmas(null);
    }, 4000);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.025em] leading-tight">
            Kalender SKT Ormas
          </h1>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1">
            Deteksi tanggal terbit SKT dan pemantauan jatuh tempo perpanjangan Ormas di Kabupaten Mimika.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/[0.03] transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <span>Cetak Jadwal</span>
          </button>
        </div>
      </div>

      {/* Alert Notifikasi Berhasil */}
      {notificationSentOrmas && (
        <div className="p-4 rounded-2xl bg-[#34C759]/10 text-[#1D8A38] dark:text-[#30D158] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <div>
              <p className="text-[12px] font-semibold">Surat Peringatan Perpanjangan Terkirim</p>
              <p className="text-[11px] opacity-90">
                Pemberitahuan jatuh tempo SKT telah dikirim ke <strong>{notificationSentOrmas}</strong>.
              </p>
            </div>
          </div>
          <button
            onClick={() => setNotificationSentOrmas(null)}
            aria-label="Tutup"
            className="w-6 h-6 rounded-full hover:bg-[#34C759]/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      {/* Ringkasan Masa Berlaku SKT Bento Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'all' ? 'border-[#0071E3]/60 ring-1 ring-[#0071E3]/25' : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12]'
          }`}
        >
          <p className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">Total Terpantau</p>
          <p className="mt-2 text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">{metrics.total}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Organisasi dalam basis data</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'aktif' ? 'all' : 'aktif')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'aktif' ? 'border-[#34C759]/60 ring-1 ring-[#34C759]/25' : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12]'
          }`}
        >
          <p className="text-[12px] font-medium text-[#1D8A38] dark:text-[#30D158]">Masih Aktif</p>
          <p className="mt-2 text-[28px] font-semibold text-[#1D8A38] dark:text-[#30D158] tracking-[-0.03em] tabular-nums leading-none">{metrics.aktif}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Masa berlaku &gt; 90 hari</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'segera_berakhir' ? 'all' : 'segera_berakhir')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'segera_berakhir' ? 'border-[#FF9F0A]/60 ring-1 ring-[#FF9F0A]/25' : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12]'
          }`}
        >
          <p className="text-[12px] font-medium text-[#B26A00] dark:text-[#FFB340]">Segera Berakhir</p>
          <p className="mt-2 text-[28px] font-semibold text-[#B26A00] dark:text-[#FFB340] tracking-[-0.03em] tabular-nums leading-none">{metrics.segeraBerakhir}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Jatuh tempo dlm &le; 90 hari</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'kadaluarsa' ? 'all' : 'kadaluarsa')}
          className={`p-4 sm:p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border text-left transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] cursor-pointer ${
            statusFilter === 'kadaluarsa' ? 'border-[#FF3B30]/60 ring-1 ring-[#FF3B30]/25' : 'border-black/[0.05] dark:border-white/[0.08] hover:border-black/[0.12]'
          }`}
        >
          <p className="text-[12px] font-medium text-[#D70015] dark:text-[#FF6961]">Sudah Kadaluarsa</p>
          <p className="mt-2 text-[28px] font-semibold text-[#D70015] dark:text-[#FF6961] tracking-[-0.03em] tabular-nums leading-none">{metrics.kadaluarsa}</p>
          <p className="mt-2 text-[11px] text-[#86868B]">Wajib perpanjangan SKT</p>
        </button>
      </div>

      {/* Main Calendar View Section */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-4 sm:p-6 space-y-5">
        {/* Calendar Header Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/[0.05] dark:border-white/[0.06]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-[18px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.01em]">
              {monthNames[month]} {year}
            </h2>
            <button
              onClick={handleToday}
              className="px-3 py-1 text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] bg-[#0071E3]/10 dark:bg-[#0A84FF]/15 hover:bg-[#0071E3]/15 rounded-full transition-colors cursor-pointer"
            >
              Bulan Sekarang
            </button>
            {selectedDay !== null && (
              <button
                onClick={() => setSelectedDay(null)}
                className="px-3 py-1 text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] bg-[#F5F5F7] dark:bg-white/[0.08] hover:bg-black/[0.06] rounded-full transition-colors cursor-pointer"
              >
                Hapus Filter ({selectedDay} {monthNames[month]}) ✕
              </button>
            )}
          </div>

          {/* Month Stepper Buttons & Legend */}
          <div className="flex items-center gap-3">
            <div className="hidden lg:flex items-center gap-3 text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[#6E6E73] dark:text-[#98989D]">
                <span className="w-2 h-2 rounded-full bg-[#0071E3]"></span> Tanggal Mulai
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#6E6E73] dark:text-[#98989D]">
                <span className="w-2 h-2 rounded-full bg-[#FF3B30]"></span> Tanggal Kadaluarsa
              </span>
            </div>

            <div className="flex items-center gap-1 bg-[#F5F5F7] dark:bg-white/[0.07] p-0.5 rounded-full">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white transition-colors cursor-pointer"
                title="Bulan Sebelumnya"
                aria-label="Previous Month"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={handleNextMonth}
                className="p-1.5 rounded-full hover:bg-white dark:hover:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white transition-colors cursor-pointer"
                title="Bulan Berikutnya"
                aria-label="Next Month"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Days of Week Header */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          {daysOfWeek.map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Days Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {/* Empty spacer cells before month starts */}
          {Array.from({ length: startingDayIndex }).map((_, index) => (
            <div key={`empty-${index}`} className="min-h-[70px] sm:min-h-[90px] rounded-lg bg-slate-50/40 dark:bg-slate-800/20 border border-transparent"></div>
          ))}

          {/* Days in Month */}
          {Array.from({ length: daysInMonth }).map((_, index) => {
            const dayNum = index + 1;
            const dayEvents = eventsInCurrentMonth[dayNum];
            const hasMulai = dayEvents && dayEvents.mulai.length > 0;
            const hasKadaluarsa = dayEvents && dayEvents.kadaluarsa.length > 0;
            const isToday = year === 2026 && month === 8 && dayNum === 9;
            const isSelected = selectedDay === dayNum;

            return (
              <div
                key={dayNum}
                onClick={() => setSelectedDay(selectedDay === dayNum ? null : dayNum)}
                className={`min-h-[70px] sm:min-h-[90px] p-2 rounded-lg border transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'ring-2 ring-blue-600 bg-blue-50/50 dark:bg-blue-950/40 border-blue-400 dark:border-blue-600'
                    : isToday
                    ? 'bg-amber-50/50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-semibold rounded-md w-6 h-6 flex items-center justify-center ${
                      isToday
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : isSelected
                        ? 'bg-blue-600 text-white font-bold'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {dayNum}
                  </span>
                  {isToday && (
                    <span className="hidden sm:inline-block text-[9px] font-bold uppercase text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/80 px-1 py-0.2 rounded">
                      Hari Ini
                    </span>
                  )}
                </div>

                {/* Event Tags inside Day Cell */}
                <div className="space-y-1 mt-1">
                  {hasMulai && (
                    <div
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/80 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800 truncate flex items-center gap-1"
                      title={`${dayEvents.mulai.length} Ormas Terbit SKT`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0"></span>
                      <span className="truncate">
                        {dayEvents.mulai[0].singkatan || dayEvents.mulai[0].namaOrmas}
                      </span>
                    </div>
                  )}

                  {hasKadaluarsa && (
                    <div
                      className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/80 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800 truncate flex items-center gap-1"
                      title={`${dayEvents.kadaluarsa.length} Ormas Jatuh Tempo/Kadaluarsa`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-600 shrink-0"></span>
                      <span className="truncate">
                        {dayEvents.kadaluarsa[0].singkatan || dayEvents.kadaluarsa[0].namaOrmas}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter and Detection Table Section */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.01em]">
              Tabel Deteksi Tanggal Mulai &amp; Kadaluarsa
            </h2>
            <p className="text-[12px] text-[#86868B] mt-0.5">
              {selectedDay !== null
                ? `Menampilkan agenda khusus pada tanggal ${selectedDay} ${monthNames[month]} ${year}`
                : `Daftar seluruh ormas dengan status masa berlaku terhitung`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[12px] text-[#86868B] tabular-nums">
              Total <strong className="text-[#1D1D1F] dark:text-white font-medium">{filteredOrmas.length}</strong> ormas
            </span>
          </div>
        </div>

        {/* Filter Controls Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-black/[0.05] dark:border-white/[0.06]">
          <div className="sm:col-span-5 relative">
            <svg
              className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-2.5 pointer-events-none"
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
              placeholder="Cari nama ormas, nomor SKT, atau ketua..."
              className="w-full pl-9 pr-4 py-2 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[12px] text-[#1D1D1F] dark:text-white placeholder-[#86868B] focus:bg-white dark:focus:bg-[#2C2C2E] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15"
            />
          </div>

          <div className="sm:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full py-2 px-3 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[12px] text-[#1D1D1F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 font-medium cursor-pointer"
            >
              <option value="all">Semua Status Masa Berlaku</option>
              <option value="aktif">Masih Aktif (&gt; 90 Hari)</option>
              <option value="segera_berakhir">Segera Berakhir (≤ 90 Hari)</option>
              <option value="kadaluarsa">Sudah Kadaluarsa</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value as any)}
              className="w-full py-2 px-3 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-xl text-[12px] text-[#1D1D1F] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/15 font-medium cursor-pointer"
            >
              <option value="all">Semua Tanggal</option>
              <option value="mulai">Tanggal Mulai Bulan Ini</option>
              <option value="kadaluarsa">Tanggal Kadaluarsa Bulan Ini</option>
            </select>
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto border border-black/[0.05] dark:border-white/[0.08] rounded-2xl bg-white dark:bg-[#1C1C1E]">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="text-[#86868B] dark:text-[#8E8E93] font-medium uppercase tracking-wider text-[11px] border-b border-black/[0.05] dark:border-white/[0.06] select-none">
                <th className="py-3 px-4 text-center w-12 font-medium">No</th>
                <th className="py-3 px-4 font-medium">Nama Organisasi & SKT</th>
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
                  <td colSpan={7} className="py-10 text-center text-[#86868B]">
                    <p className="font-medium text-[#1D1D1F] dark:text-white">Tidak ada ormas yang sesuai dengan filter.</p>
                    <p className="text-[12px] mt-1">Coba ubah tanggal atau bersihkan kata kunci pencarian.</p>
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
                      <td className="py-3.5 px-4 text-center font-mono text-slate-400 dark:text-slate-500">{idx + 1}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 leading-snug">
                          {item.namaOrmas}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {item.singkatan && (
                            <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded border border-slate-200/60 dark:border-slate-700">
                              {item.singkatan}
                            </span>
                          )}
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {item.nomorSk}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {new Date(item.tanggalMulai).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {new Date(item.tanggalKadaluarsa).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-medium text-xs ${
                            calc.status === 'kadaluarsa'
                              ? 'text-rose-600 dark:text-rose-400'
                              : calc.status === 'segera_berakhir'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {calc.message}
                        </span>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Masa berlaku {item.masaBerlakuTahun} tahun
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {calc.status === 'aktif' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200/50 dark:border-emerald-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            Aktif
                          </span>
                        ) : calc.status === 'segera_berakhir' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full border border-amber-200/50 dark:border-amber-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                            Segera Berakhir
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-2.5 py-0.5 rounded-full border border-rose-200/50 dark:border-rose-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                            Kadaluarsa
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrmas(item);
                            }}
                            className="px-3 py-1 rounded-full text-[12px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/[0.08] transition-colors cursor-pointer"
                          >
                            Detail
                          </button>
                          {(calc.status === 'segera_berakhir' || calc.status === 'kadaluarsa') && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSendReminder(item);
                              }}
                              className="px-3 py-1 rounded-full text-[12px] font-medium text-[#B26A00] dark:text-[#FFB340] bg-[#FF9F0A]/12 hover:bg-[#FF9F0A]/20 transition-colors cursor-pointer"
                              title="Kirim surat pengingat perpanjangan ke pengurus"
                            >
                              Kirim Peringatan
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
      {selectedOrmas && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4 overflow-y-auto modal-backdrop"
          onClick={() => setSelectedOrmas(null)}
        >
          <div
            className="bg-white dark:bg-[#1C1C1E] rounded-2xl max-w-xl w-full shadow-[0_20px_50px_rgba(0,0,0,0.2)] border border-black/[0.08] dark:border-white/[0.1] relative my-auto max-h-[90vh] flex flex-col overflow-hidden modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="px-5 py-4 border-b border-black/[0.05] dark:border-white/[0.06] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-medium bg-[#F5F5F7] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] px-2.5 py-0.5 rounded-full">
                    {selectedOrmas.jenisOrmas}
                  </span>
                  <span className="text-[11px] text-[#86868B] font-mono">{selectedOrmas.id}</span>
                </div>
                <h3 className="text-[16px] font-semibold text-[#1D1D1F] dark:text-white leading-snug">
                  {selectedOrmas.namaOrmas}
                </h3>
                {selectedOrmas.singkatan && (
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    Singkatan: {selectedOrmas.singkatan}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrmas(null)}
                aria-label="Tutup"
                className="w-7 h-7 rounded-full text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {(() => {
                const calc = calculateExpiryStatus(selectedOrmas.tanggalKadaluarsa);
                return (
                  <div
                    className={`p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      calc.status === 'kadaluarsa'
                        ? 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
                        : calc.status === 'segera_berakhir'
                        ? 'bg-[#FF9F0A]/12 text-[#B26A00] dark:text-[#FFB340]'
                        : 'bg-[#34C759]/10 text-[#1D8A38] dark:text-[#30D158]'
                    }`}
                  >
                    <div>
                      <span className="text-[11px] font-medium opacity-80 block">Status Masa Berlaku</span>
                      <p className="text-[13px] font-semibold mt-0.5">{calc.statusLabel}</p>
                      <p className="text-[11px] mt-0.5 opacity-90">{calc.message}</p>
                    </div>
                    <div className="sm:text-right border-t sm:border-t-0 pt-1.5 sm:pt-0 border-current/10 shrink-0">
                      <span className="text-[11px] font-medium opacity-80 block">Durasi</span>
                      <span className="text-[12px] font-mono font-semibold">{selectedOrmas.masaBerlakuTahun} Tahun</span>
                    </div>
                  </div>
                );
              })()}

              <dl className="divide-y divide-black/[0.05] dark:divide-white/[0.06] border-t border-b border-black/[0.05] dark:border-white/[0.06] text-[12px]">
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Nomor SKT</dt>
                  <dd className="font-mono font-medium text-[#1D1D1F] dark:text-white break-all sm:text-right">{selectedOrmas.nomorSk}</dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Tanggal Mulai Terbit</dt>
                  <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                    {new Date(selectedOrmas.tanggalMulai).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Tanggal Kadaluarsa</dt>
                  <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">
                    {new Date(selectedOrmas.tanggalKadaluarsa).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Ketua Umum</dt>
                  <dd className="font-medium text-[#1D1D1F] dark:text-white sm:text-right">{selectedOrmas.ketuaUmum}</dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Wilayah Distrik</dt>
                  <dd className="text-[#1D1D1F] dark:text-white sm:text-right">Distrik {selectedOrmas.distrik}</dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1">
                  <dt className="text-[#86868B] shrink-0">Alamat Sekretariat</dt>
                  <dd className="text-[#1D1D1F] dark:text-white leading-relaxed sm:text-right">{selectedOrmas.alamat}</dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                  <dt className="text-[#86868B]">Kontak Resmi</dt>
                  <dd className="text-[#1D1D1F] dark:text-white break-words sm:text-right">{selectedOrmas.telepon} &bull; {selectedOrmas.email}</dd>
                </div>
              </dl>
            </div>

            {/* Modal Actions */}
            <div className="px-5 py-3.5 bg-[#FBFBFD] dark:bg-white/[0.02] border-t border-black/[0.05] dark:border-white/[0.06] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedOrmas(null)}
                className="px-4 py-2 text-[12px] font-medium text-[#1D1D1F] dark:text-white bg-white dark:bg-[#2C2C2E] hover:bg-black/[0.03] border border-black/[0.08] dark:border-white/[0.1] rounded-full transition-colors text-center cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSendReminder(selectedOrmas);
                  setSelectedOrmas(null);
                }}
                className="px-5 py-2 text-[12px] font-medium text-white bg-[#0071E3] hover:bg-[#0077ED] dark:bg-[#0A84FF] rounded-full transition-colors text-center cursor-pointer"
              >
                Kirim Notifikasi Perpanjangan
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
