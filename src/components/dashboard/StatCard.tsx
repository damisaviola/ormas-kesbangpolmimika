import React from 'react';
import { DashboardMetric } from '@/types/dashboard';

export default function StatCard({ metric }: { metric: DashboardMetric }) {
  const isUp = metric.trend === 'up';
  const isDown = metric.trend === 'down';
  const showChange = (isUp || isDown) && metric.change && metric.change !== '0%';

  return (
    <div className="p-5 bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
          {metric.title}
        </span>
        {showChange && (
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full ${
              isUp
                ? 'bg-[#34C759]/12 text-[#1D8A38] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                : 'bg-[#FF3B30]/10 text-[#D70015] dark:bg-[#FF453A]/15 dark:text-[#FF6961]'
            }`}
          >
            {metric.change}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="text-[28px] font-semibold text-[#1D1D1F] dark:text-white tracking-[-0.03em] tabular-nums leading-none">
          {metric.value}
        </span>
      </div>

      <p className="mt-2 text-[11px] text-[#86868B] dark:text-[#8E8E93]">
        {metric.description}
      </p>
    </div>
  );
}
