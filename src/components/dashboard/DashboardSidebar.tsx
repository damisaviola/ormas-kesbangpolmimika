'use client';

import React, { useState } from 'react';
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
  SIDEBAR_DIVIDER_CLASS,
  SIDEBAR_GROUP_TOGGLE_CLASS,
} from '@/components/dashboard/SidebarPrimitives';

export default function DashboardSidebar() {
  const pathname = usePathname();
  const { isCollapsed, mobileOpen, setMobileOpen } = useDashboard();
  const isDatabaseRoute = pathname.startsWith('/dashboard/database');
  const isLayananRoute =
    pathname.startsWith('/dashboard/pemutakhiran') ||
    pathname.startsWith('/dashboard/monitoring') ||
    pathname.startsWith('/dashboard/pembinaan') ||
    pathname.startsWith('/dashboard/kalender');

  const [isDatabaseOpen, setIsDatabaseOpen] = useState(isDatabaseRoute);
  const [isLayananOpen, setIsLayananOpen] = useState(isLayananRoute);
  const { drawerRef, closeButtonRef } = useSidebarDrawer(pathname, mobileOpen, setMobileOpen);

  const isActive = (path: string) => {
    if (path === '/dashboard') {
      return pathname === '/dashboard';
    }
    return pathname.startsWith(path);
  };

  const navItems: SidebarItem[] = [
    {
      label: 'Beranda',
      href: '/dashboard',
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
      label: 'Pengajuan',
      href: '/dashboard/pengajuan',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
      ),
    },
    {
      label: 'Organisasi',
      href: '/dashboard/organisasi',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
          />
        </svg>
      ),
    },
    {
      label: 'Peta Sebaran',
      href: '/dashboard/peta',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      label: 'Cetak',
      href: '/dashboard/cetak',
      icon: (
        <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
          />
        </svg>
      ),
    },
  ];

  const layananSubItems: SidebarItem[] = [
    {
      label: 'Pemutakhiran',
      href: '/dashboard/pemutakhiran',
      icon: (
        <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
      ),
    },
    {
      label: 'Monitoring',
      href: '/dashboard/monitoring',
      icon: (
        <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
          />
        </svg>
      ),
    },
    {
      label: 'Pembinaan',
      href: '/dashboard/pembinaan',
      icon: (
        <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
      label: 'Jadwal Masa Berlaku',
      href: '/dashboard/kalender',
      icon: (
        <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      ),
    },
  ];

  const databaseSubItems: SidebarItem[] = [
    {
      label: 'Pengguna',
      href: '/dashboard/database/pengguna',
      icon: (
        <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
          />
        </svg>
      ),
    },
    {
      label: 'Jenis Ormas',
      href: '/dashboard/database/jenis-ormas',
      icon: (
        <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M7 7h.01M7 11h.01M7 15h.01M11 7h8M11 11h8M11 15h8M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1z"
          />
        </svg>
      ),
    },
    {
      label: 'Jabatan',
      href: '/dashboard/database/jabatan',
      icon: (
        <svg className="h-[17px] w-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>
      ),
    },
  ];

  const settingsItem: SidebarItem = {
    label: 'Pengaturan',
    href: '/dashboard/pengaturan',
    icon: (
      <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.6}
          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  };

  const profileItem: SidebarItem = {
    label: 'Profil',
    href: '/dashboard/profil',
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
        title="Kesbangpol"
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

        {collapsed ? (
          <>
            <div className={SIDEBAR_DIVIDER_CLASS} />
            <div className="space-y-0.5">
              {layananSubItems.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={pathname === item.href}
                  collapsed
                  onNavigate={closeMobile}
                />
              ))}
            </div>
            <div className={SIDEBAR_DIVIDER_CLASS} />
            <div className="space-y-0.5">
              {databaseSubItems.map((item) => (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={pathname === item.href}
                  collapsed
                  onNavigate={closeMobile}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            {/* Collapsible Layanan & Pemantauan */}
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setIsLayananOpen((open) => !open)}
                aria-expanded={isLayananOpen}
                aria-controls="layanan-menu"
                className={[
                  SIDEBAR_GROUP_TOGGLE_CLASS,
                  mobile ? 'px-3 py-2.5' : 'px-2.5 py-1.5',
                ].join(' ')}
              >
                <span>Pemantauan &amp; Layanan</span>
                <svg
                  className={[
                    'h-3.5 w-3.5 transition-transform duration-200',
                    isLayananOpen ? '' : '-rotate-90',
                  ].join(' ')}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              <div
                id="layanan-menu"
                aria-hidden={!isLayananOpen}
                inert={!isLayananOpen}
                className={[
                  'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                  isLayananOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'pointer-events-none grid-rows-[0fr] opacity-0',
                ].join(' ')}
              >
                <div className="overflow-hidden">
                  <div className="space-y-0.5 pt-0.5">
                    {layananSubItems.map((item) => (
                      <SidebarLink
                        key={item.href}
                        item={item}
                        active={isActive(item.href)}
                        collapsed={false}
                        mobile={mobile}
                        onNavigate={closeMobile}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Collapsible Master data */}
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setIsDatabaseOpen((open) => !open)}
                aria-expanded={isDatabaseOpen}
                aria-controls="master-data-menu"
                className={[
                  SIDEBAR_GROUP_TOGGLE_CLASS,
                  mobile ? 'px-3 py-2.5' : 'px-2.5 py-1.5',
                ].join(' ')}
              >
                <span>Master data</span>
                <svg
                  className={[
                    'h-3.5 w-3.5 transition-transform duration-200',
                    isDatabaseOpen ? '' : '-rotate-90',
                  ].join(' ')}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              <div
                id="master-data-menu"
                aria-hidden={!isDatabaseOpen}
                inert={!isDatabaseOpen}
                className={[
                  'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                  isDatabaseOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'pointer-events-none grid-rows-[0fr] opacity-0',
                ].join(' ')}
              >
                <div className="overflow-hidden">
                  <div className="space-y-0.5 pt-0.5">
                    {databaseSubItems.map((item) => (
                      <SidebarLink
                        key={item.href}
                        item={item}
                        active={pathname === item.href}
                        collapsed={false}
                        mobile={mobile}
                        onNavigate={closeMobile}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </nav>

      {/* Footer */}
      <div
        style={mobile ? { paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' } : undefined}
        className={[SIDEBAR_FOOTER_BORDER, mobile ? 'pt-3' : 'py-3'].join(' ')}
      >
        <div className="space-y-0.5">
          <SidebarLink
            item={settingsItem}
            active={pathname === settingsItem.href}
            collapsed={collapsed}
            mobile={mobile}
            onNavigate={closeMobile}
          />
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
