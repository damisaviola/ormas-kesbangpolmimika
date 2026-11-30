'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

export default function DashboardPageTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="dashboard-page-enter w-full space-y-6">
      {children}
    </div>
  );
}
