'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useDashboard } from '@/context/DashboardContext';
import {
  SidebarItem,
  SidebarLink,
  SidebarSectionLabel,
  SidebarBrandHeader,
  SidebarShell,
  useSidebarDrawer,
  SIDEBAR_CONTAINER_BASE,
  SIDEBAR_FOOTER_BORDER,
} from '@/components/dashboard/SidebarPrimitives';

export default function OrmasSidebar() {
  const pathname = usePathname();
  const { isCollapsed, mobileOpen, setMobileOpen } = useDashboard();
  const { drawerRef, closeButtonRef } = useSidebarDrawer(pathname, mobileOpen, setMobileOpen);

  const isActive = (path: string) => {
    if (path === '/dashboard-ormas') {
      return pathname === '/dashboard-ormas';
    }
    return pathname.startsWith(path);
  };

  const navItems: SidebarItem[] = [
    {
      label: 'Beranda',
      href: '/dashboard-ormas',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
          />
        </svg>
      ),
    },
    {
      label: 'Organisasi',
      href: '/dashboard-ormas/organisasi',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
          />
        </svg>
      ),
    },
    {
      label: 'Laporan Kegiatan',
      href: '/dashboard-ormas/kegiatan',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
          />
        </svg>
      ),
    },
    {
      label: 'Masa Berlaku',
      href: '/dashboard-ormas/kalender',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      ),
    },
    {
      label: 'Konsultasi & Aduan',
      href: '/dashboard-ormas/layanan',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
          />
        </svg>
      ),
    },
    {
      label: 'Panduan',
      href: '/dashboard-ormas/panduan',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
      ),
    },
  ];

  const profileItem: SidebarItem = {
    label: 'Profil',
    href: '/dashboard-ormas/profil',
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.6}
          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
        />
      </svg>
    ),
  };

  const portalItem: SidebarItem = {
    label: 'Portal web',
    href: '/',
    icon: (
      <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.6}
          d="M10 19l-7-7m0 0l7-7m-7 7h18"
        />
      </svg>
    ),
  };

  const closeMobile = () => setMobileOpen(false);

  const renderSidebar = (collapsed: boolean, mobile = false) => (
    <div
      style={mobile ? { paddingTop: 'env(safe-area-inset-top)' } : undefined}
      className={[
        SIDEBAR_CONTAINER_BASE,
        mobile
          ? 'h-[100dvh] w-[86vw] max-w-[320px] overflow-hidden rounded-r-[20px]'
          : 'h-full transition-[width] duration-200 ease-out',
        collapsed ? 'w-[72px]' : mobile ? '' : 'w-[248px]',
      ].join(' ')}
    >
      {/* Brand */}
      <SidebarBrandHeader
        title="Portal Ormas"
        collapsed={collapsed}
        mobile={mobile}
        closeButtonRef={closeButtonRef}
        onCloseMobile={closeMobile}
      />

      {/* Navigation */}
      <nav
        className={[
          'flex-1 overflow-y-auto px-3 pb-4 pt-3',
          mobile ? 'overscroll-contain' : '',
        ].join(' ')}
      >
        {!collapsed && <SidebarSectionLabel>Menu utama</SidebarSectionLabel>}

        <div className="space-y-0.5">
          {navItems.map((item) => (
            <SidebarLink
              key={item.href}
              item={item}
              active={isActive(item.href)}
              collapsed={collapsed}
              mobile={mobile}
              onNavigate={closeMobile}
            />
          ))}
        </div>
      </nav>

      {/* Footer */}
      <div
        style={mobile ? { paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' } : undefined}
        className={[SIDEBAR_FOOTER_BORDER, mobile ? 'pt-3' : 'py-3'].join(' ')}
      >
        <div className="space-y-0.5">
          <SidebarLink
            item={profileItem}
            active={pathname === profileItem.href}
            collapsed={collapsed}
            mobile={mobile}
            onNavigate={closeMobile}
          />
          <SidebarLink
            item={portalItem}
            active={false}
            collapsed={collapsed}
            mobile={mobile}
            onNavigate={closeMobile}
          />
        </div>
      </div>
    </div>
  );

  return (
    <SidebarShell
      isCollapsed={isCollapsed}
      mobileOpen={mobileOpen}
      setMobileOpen={setMobileOpen}
      drawerRef={drawerRef}
      renderContent={renderSidebar}
    />
  );
}
