import React from 'react';
import { StatusPengajuan } from '@/types/dashboard';

interface TableBadgeProps {
  status: StatusPengajuan | 'Aktif' | 'Perpanjangan' | 'Kadaluarsa' | 'aktif' | 'nonaktif' | string;
  label?: string;
}

export default function TableBadge({ status, label }: TableBadgeProps) {
  const s = (status || '').toLowerCase();

  const getBadgeColors = () => {
    switch (s) {
      case 'disetujui':
      case 'resmi':
      case 'aktif':
      case 'diterima':
        return {
          pill: 'bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158]',
          dot: 'bg-[#34C759] dark:bg-[#30D158]',
        };
      case 'proses':
      case 'diajukan':
      case 'perpanjangan':
      case 'revisi':
      case 'perlu_revisi':
      case 'perlu_perbaikan':
      case 'ditangguhkan':
        return {
          pill: 'bg-[#FF9F0A]/12 text-[#B26A00] dark:bg-[#FF9F0A]/15 dark:text-[#FFB340]',
          dot: 'bg-[#FF9F0A]',
        };
      case 'menunggu':
      case 'disiapkan':
      case 'dilaporkan':
        return {
          pill: 'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]',
          dot: 'bg-[#0071E3] dark:bg-[#0A84FF]',
        };
      case 'ditolak':
      case 'kadaluarsa':
      case 'nonaktif':
      case 'bubar':
        return {
          pill: 'bg-[#FF3B30]/10 text-[#D70015] dark:bg-[#FF453A]/15 dark:text-[#FF6961]',
          dot: 'bg-[#FF3B30] dark:bg-[#FF453A]',
        };
      default:
        return {
          pill: 'bg-black/[0.05] text-[#6E6E73] dark:bg-white/[0.08] dark:text-[#98989D]',
          dot: 'bg-[#8E8E93]',
        };
    }
  };

  const { pill, dot } = getBadgeColors();
  const displayLabel = label || (status ? status.charAt(0).toUpperCase() + status.slice(1) : '-');

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium rounded-full ${pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />
      <span>{displayLabel}</span>
    </span>
  );
}
