import React from 'react';
import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/session';
import { isKesbangpolStaffRole } from '@/lib/menosidak';
import { DashboardProvider } from '@/context/DashboardContext';
import DashboardSidebar from '@/components/dashboard/DashboardSidebar';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import DashboardPageTransition from '@/components/dashboard/DashboardPageTransition';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }
  if (session.userType !== 'admin' || !isKesbangpolStaffRole(session.role)) {
    redirect('/dashboard-ormas');
  }

  return (
    <DashboardProvider>
      <div className="h-screen w-full bg-[#F5F5F7] dark:bg-[#000000] text-[#1D1D1F] dark:text-[#F5F5F7] flex font-sans antialiased overflow-hidden">
        {/* Sidebar */}
        <DashboardSidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
          {/* Header Bar */}
          <DashboardHeader />

          {/* Scrollable Page Content Area */}
          <main className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-7 sm:py-6 lg:px-8 w-full min-w-0">
            <div className="w-full min-w-0">
              <DashboardPageTransition>{children}</DashboardPageTransition>
            </div>
          </main>
        </div>
      </div>
    </DashboardProvider>
  );
}
