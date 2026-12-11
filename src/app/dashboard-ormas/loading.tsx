import React from 'react';

export default function OrmasDashboardLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-24 bg-[#E5E5EA] dark:bg-[#1C1C1E] rounded-2xl w-full" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-[#E5E5EA] dark:bg-[#1C1C1E] rounded-2xl" />
        ))}
      </div>

      <div className="h-56 bg-[#E5E5EA] dark:bg-[#1C1C1E] rounded-2xl w-full" />
    </div>
  );
}
