import React from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/session';
import { isKesbangpolStaffRole } from '@/lib/menosidak';
import { DashboardProvider } from '@/context/DashboardContext';
import OrmasSidebar from '@/components/dashboard/OrmasSidebar';
import OrmasHeader from '@/components/dashboard/OrmasHeader';
import DashboardPageTransition from '@/components/dashboard/DashboardPageTransition';

export default async function OrmasDashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }
  if (session.userType !== 'ormas' || isKesbangpolStaffRole(session.role)) {
    redirect('/dashboard');
  }

  return (
    <DashboardProvider>
      <div className="h-screen w-full bg-[#F5F5F7] dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7] flex font-sans antialiased overflow-hidden">
        <OrmasSidebar />

        <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
          <OrmasHeader />

          <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6 lg:px-8 w-full">
            <div className="w-full">
              <DashboardPageTransition>{children}</DashboardPageTransition>
            </div>
          </main>
        </div>
      </div>
    </DashboardProvider>
  );
}
