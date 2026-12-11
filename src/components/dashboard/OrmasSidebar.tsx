'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useDashboard } from '@/context/DashboardContext';

type SidebarItem = {
  label: string;
  href: string;
  icon: React.ReactNode;
};

function SidebarLink({
  item,
  active,
  collapsed,
  mobile = false,
  onNavigate,
}: {
  item: SidebarItem;
  active: boolean;
  collapsed: boolean;
  mobile?: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={[
        'group flex items-center rounded-[10px] transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/35 dark:focus-visible:ring-[#0A84FF]/40',
        collapsed
          ? 'mx-auto h-9 w-9 justify-center text-[13px]'
          : mobile
            ? 'h-11 gap-3 px-3 text-[14px]'
            : 'h-9 gap-2.5 px-2.5 text-[13px]',
        active
          ? 'bg-[#EFEFF2] font-medium text-[#1D1D1F] dark:bg-white/[0.09] dark:text-white'
          : 'font-normal text-[#4B4B4F] hover:bg-[#F1F1F4] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.05] dark:hover:text-white',
      ].join(' ')}
    >
      <span
        className={[
          'flex shrink-0 items-center justify-center transition-colors',
          mobile ? '[&_svg]:h-5 [&_svg]:w-5' : '',
          active
            ? 'text-[#0071E3] dark:text-[#0A84FF]'
            : 'text-[#86868B] group-hover:text-[#6E6E73] dark:text-[#8E8E93] dark:group-hover:text-[#C7C7CC]',
        ].join(' ')}
      >
        {item.icon}
      </span>
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

export default function OrmasSidebar() {
  const pathname = usePathname();
  const { isCollapsed, mobileOpen, setMobileOpen } = useDashboard();
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        return;
      }

      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => !element.closest('[inert]'));

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const desktopQuery = window.matchMedia('(min-width: 1024px)');
    const handleDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    desktopQuery.addEventListener('change', handleDesktop);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      desktopQuery.removeEventListener('change', handleDesktop);
      window.clearTimeout(focusTimer);
      previouslyFocused?.focus?.();
    };
  }, [mobileOpen, setMobileOpen]);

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
      label: 'Kalender SKT',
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
      label: 'Layanan',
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
        'flex select-none flex-col border-r border-black/[0.06] bg-[#FBFBFD] text-[#1D1D1F]',
        'dark:border-white/[0.08] dark:bg-[#111113] dark:text-[#F5F5F7]',
        mobile
          ? 'h-[100dvh] w-[86vw] max-w-[320px] overflow-hidden rounded-r-[20px]'
          : 'h-full transition-[width] duration-200 ease-out',
        collapsed ? 'w-[72px]' : mobile ? '' : 'w-[248px]',
      ].join(' ')}
    >
      {/* Brand */}
      <div
        className={[
          'flex shrink-0 items-center',
          mobile ? 'h-16 gap-3 px-4' : 'h-14',
          collapsed ? 'justify-center px-2' : mobile ? '' : 'gap-2.5 px-4',
        ].join(' ')}
      >
        <Image
          src="/assets/pic/logo_kabupatenmimika_removebg.png"
          alt="Logo Kabupaten Mimika"
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 object-contain"
        />
        {!collapsed && (
          <div className="flex min-w-0 flex-col">
            <span
              className={[
                'truncate font-semibold leading-tight tracking-[-0.01em]',
                mobile ? 'text-[14px]' : 'text-[13px]',
              ].join(' ')}
            >
              Portal Ormas
            </span>
            <span
              className={[
                'truncate font-normal leading-tight text-[#86868B] dark:text-[#8E8E93]',
                mobile ? 'text-[12px]' : 'text-[11px]',
              ].join(' ')}
            >
              MENOSIDAK KANDA
            </span>
          </div>
        )}
        {mobile && (
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeMobile}
            aria-label="Tutup menu navigasi"
            className="ml-auto flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6E6E73] transition-colors hover:bg-black/[0.05] hover:text-[#1D1D1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3]/35 dark:text-[#98989D] dark:hover:bg-white/[0.07] dark:hover:text-white dark:focus-visible:ring-[#0A84FF]/40"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        className={[
          'flex-1 overflow-y-auto px-3 pb-4 pt-3',
          mobile ? 'overscroll-contain' : '',
        ].join(' ')}
      >
        {!collapsed && (
          <div className="px-2.5 pb-1.5 text-[11px] font-medium tracking-[-0.005em] text-[#86868B] dark:text-[#8E8E93]">
            Menu utama
          </div>
        )}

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
        className={[
          'border-t border-black/[0.06] px-3 dark:border-white/[0.08]',
          mobile ? 'pt-3' : 'py-3',
        ].join(' ')}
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
    <>
      <aside className="relative z-30 hidden h-full shrink-0 lg:flex">
        {renderSidebar(isCollapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="drawer-backdrop absolute inset-0 touch-none bg-[#1D1D1F]/30"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-sidebar"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="drawer-enter relative z-10 h-full w-[86vw] max-w-[320px] shadow-[0_0_40px_rgba(0,0,0,0.16)]"
          >
            {renderSidebar(false, true)}
          </div>
        </div>
      )}
    </>
  );
}
