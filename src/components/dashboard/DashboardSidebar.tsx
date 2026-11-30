'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useDashboard } from '@/context/DashboardContext';

export default function DashboardSidebar() {
  const pathname = usePathname();
  const { isCollapsed, mobileOpen, setMobileOpen } = useDashboard();
  const [isDatabaseOpen, setIsDatabaseOpen] = useState(true);

  const isActive = (path: string) => {
    if (path === '/dashboard') {
      return pathname === '/dashboard';
    }
    return pathname.startsWith(path);
  };

  const navItems = [
    {
      label: 'Beranda',
      href: '/dashboard',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.7}
            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
          />
        </svg>
      ),
    },
    {
      label: 'Pengajuan',
      href: '/dashboard/pengajuan',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.7}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
    },
    {
      label: 'Organisasi',
      href: '/dashboard/organisasi',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.7}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
          />
        </svg>
      ),
    },
    {
      label: 'Kalender SKT',
      href: '/dashboard/kalender',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.7}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      ),
    },
    {
      label: 'Profil',
      href: '/dashboard/profil',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.7}
            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
          />
        </svg>
      ),
    },
  ];

  const databaseSubItems = [
    {
      label: 'Pengguna',
      href: '/dashboard/database/pengguna',
      icon: (
        <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      label: 'Jenis Ormas',
      href: '/dashboard/database/jenis-ormas',
      icon: (
        <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M7 7h.01M7 11h.01M7 15h.01M11 7h8M11 11h8M11 15h8M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1z" />
        </svg>
      ),
    },
    {
      label: 'Jabatan',
      href: '/dashboard/database/jabatan',
      icon: (
        <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
    },
  ];

  const sidebarContent = (
    <div
      className={`flex flex-col h-full bg-[#FBFBFD] dark:bg-[#111113] text-[#1D1D1F] dark:text-[#F5F5F7] select-none border-r border-black/[0.06] dark:border-white/[0.08] transition-[width] duration-150 ease-out ${
        isCollapsed ? 'w-[72px]' : 'w-[248px]'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`h-14 px-4 flex items-center border-b border-black/[0.05] dark:border-white/[0.06] ${
          isCollapsed ? 'justify-center' : 'justify-start gap-2.5'
        }`}
      >
        <Image
          src="/assets/pic/logo_kabupatenmimika_removebg.png"
          alt="Logo Mimika"
          width={32}
          height={32}
          className="h-8 w-auto object-contain shrink-0"
        />
        {!isCollapsed && (
          <div className="flex flex-col min-w-0">
            <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#1D1D1F] dark:text-white leading-tight truncate">
              Kesbangpol
            </span>
            <span className="text-[11px] text-[#86868B] dark:text-[#8E8E93] font-normal leading-tight truncate">
              SI-ORMAS Admin
            </span>
          </div>
        )}
      </div>

      {/* Navigation List */}
      <div className="flex-1 px-2.5 py-4 overflow-y-auto space-y-0.5">
        {!isCollapsed && (
          <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[#86868B] dark:text-[#8E8E93] tracking-tight">
            Menu Utama
          </div>
        )}

        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={isCollapsed ? item.label : undefined}
              className={`flex items-center ${
                isCollapsed ? 'justify-center h-10 w-10 mx-auto' : 'gap-2.5 px-2.5 py-2'
              } rounded-[10px] text-[13px] transition-colors ${
                active
                  ? 'bg-[#0071E3]/[0.1] text-[#0071E3] dark:bg-[#0A84FF]/[0.18] dark:text-[#0A84FF] font-semibold'
                  : 'text-[#424245] dark:text-[#A1A1A6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-[#1D1D1F] dark:hover:text-white font-medium'
              }`}
            >
              <span className="flex items-center justify-center shrink-0">
                {item.icon}
              </span>
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}

        {/* Database Group */}
        <div className="pt-4">
          {!isCollapsed ? (
            <button
              type="button"
              onClick={() => setIsDatabaseOpen(!isDatabaseOpen)}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium text-[#86868B] dark:text-[#8E8E93] hover:text-[#1D1D1F] dark:hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <span>Master Data</span>
              <svg
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  isDatabaseOpen ? 'rotate-180' : ''
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          ) : (
            <div className="my-2 mx-3 border-t border-black/[0.06] dark:border-white/[0.08]" />
          )}

          {(isDatabaseOpen || isCollapsed) && (
            <div className={isCollapsed ? 'space-y-0.5 mt-1' : 'mt-0.5 space-y-0.5'}>
              {databaseSubItems.map((sub) => {
                const subActive = pathname === sub.href;
                return (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    onClick={() => setMobileOpen(false)}
                    title={isCollapsed ? sub.label : undefined}
                    className={`flex items-center ${
                      isCollapsed ? 'justify-center h-10 w-10 mx-auto' : 'gap-2.5 px-2.5 py-2'
                    } rounded-[10px] text-[13px] transition-colors ${
                      subActive
                        ? 'bg-[#0071E3]/[0.1] text-[#0071E3] dark:bg-[#0A84FF]/[0.18] dark:text-[#0A84FF] font-semibold'
                        : 'text-[#424245] dark:text-[#A1A1A6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-[#1D1D1F] dark:hover:text-white font-medium'
                    }`}
                  >
                    <span className="flex items-center justify-center shrink-0">{sub.icon}</span>
                    {!isCollapsed && <span className="truncate">{sub.label}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer Return */}
      <div className="p-2.5 border-t border-black/[0.05] dark:border-white/[0.06]">
        <Link
          href="/"
          title={isCollapsed ? 'Kembali ke Portal Web' : undefined}
          className={`flex items-center ${
            isCollapsed ? 'justify-center h-10 w-10 mx-auto' : 'gap-2.5 px-2.5 py-2'
          } text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white rounded-[10px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors`}
        >
          <svg className="w-[17px] h-[17px] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {!isCollapsed && <span>Portal Web</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex shrink-0 h-full z-30 relative">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop & Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
