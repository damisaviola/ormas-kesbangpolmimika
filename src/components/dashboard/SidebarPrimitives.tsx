'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';

export interface SidebarItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

export const SIDEBAR_CONTAINER_BASE =
  'flex select-none flex-col border-r border-[#1B3A69] bg-[#112B50] text-white dark:border-[#142B4F] dark:bg-[#0B1C36] dark:text-[#F5F5F7]';

export const SIDEBAR_HEADER_BORDER =
  'border-b border-white/[0.10] dark:border-white/[0.08]';

export const SIDEBAR_FOOTER_BORDER =
  'border-t border-white/[0.10] px-3 dark:border-white/[0.08]';

export const SIDEBAR_DIVIDER_CLASS =
  'mx-2.5 my-3 border-t border-white/[0.10] dark:border-white/[0.08]';

export const SIDEBAR_GROUP_TOGGLE_CLASS =
  'flex w-full cursor-pointer items-center justify-between rounded-lg text-[11px] font-medium tracking-[-0.005em] text-[#93B4DF] transition-colors hover:bg-white/[0.08] hover:text-white dark:text-[#86A7D4] dark:hover:bg-white/[0.07] dark:hover:text-white';

/** Navigasi tautan sidebar dengan palet biru navy-cobalt matte yang selaras dengan halaman dashboard. */
export function SidebarLink({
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
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66B2FF]/70',
        collapsed
          ? 'mx-auto h-9 w-9 justify-center text-[13px]'
          : mobile
            ? 'h-11 gap-3 px-3 text-[14px]'
            : 'h-9 gap-2.5 px-2.5 text-[13px]',
        active
          ? 'bg-[#0071E3] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.22)] ring-1 ring-inset ring-white/[0.16] dark:bg-[#0A84FF] dark:text-white dark:ring-white/[0.14]'
          : 'font-normal text-[#DCE8FA] hover:bg-[#193B6B] hover:text-white dark:text-[#C5D6EE] dark:hover:bg-[#142D54] dark:hover:text-white',
      ].join(' ')}
    >
      <span
        className={[
          'flex shrink-0 items-center justify-center transition-colors',
          mobile ? '[&_svg]:h-5 [&_svg]:w-5' : '',
          active
            ? 'text-white'
            : 'text-[#8DB2E3] group-hover:text-white dark:text-[#7DA3D6] dark:group-hover:text-white',
        ].join(' ')}
      >
        {item.icon}
      </span>
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

/** Label seksi pada sidebar. */
export function SidebarSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-2.5 pb-1.5 text-[11px] font-medium tracking-[-0.005em] text-[#93B4DF] dark:text-[#86A7D4]">
      {children}
    </div>
  );
}

/** Kepala brand pada sisi atas sidebar agar sejajar dengan header dashboard. */
export function SidebarBrandHeader({
  title,
  subtitle = 'MENOSIDAK KANDA',
  collapsed,
  mobile = false,
  closeButtonRef,
  onCloseMobile,
}: {
  title: string;
  subtitle?: string;
  collapsed: boolean;
  mobile?: boolean;
  closeButtonRef: React.RefObject<HTMLButtonElement | null>;
  onCloseMobile: () => void;
}) {
  return (
    <div
      className={[
        'flex shrink-0 items-center',
        SIDEBAR_HEADER_BORDER,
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
              'truncate font-semibold leading-tight tracking-[-0.01em] text-white dark:text-[#F5F5F7]',
              mobile ? 'text-[14px]' : 'text-[13px]',
            ].join(' ')}
          >
            {title}
          </span>
          <span
            className={[
              'truncate font-medium leading-tight text-[#8EC5FF] dark:text-[#6EB2FF]',
              mobile ? 'text-[12px]' : 'text-[11px]',
            ].join(' ')}
          >
            {subtitle}
          </span>
        </div>
      )}
      {mobile && (
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="ml-auto flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/[0.10] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#66B2FF]/70"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}

/** Mengelola penutupan drawer mobile, fokus trap, tombol Escape, dan responsif desktop. */
export function useSidebarDrawer(
  pathname: string,
  mobileOpen: boolean,
  setMobileOpen: (open: boolean) => void
) {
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

  return { drawerRef, closeButtonRef };
}

/** Pembungkus desktop aside dan mobile drawer yang identik untuk seluruh role. */
export function SidebarShell({
  isCollapsed,
  mobileOpen,
  setMobileOpen,
  drawerRef,
  renderContent,
}: {
  isCollapsed: boolean;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  drawerRef: React.RefObject<HTMLDivElement | null>;
  renderContent: (collapsed: boolean, mobile?: boolean) => React.ReactNode;
}) {
  return (
    <>
      <aside className="relative z-30 hidden h-full shrink-0 lg:flex">
        {renderContent(isCollapsed, false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="drawer-backdrop absolute inset-0 touch-none bg-[#162338]/35"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div
            id="mobile-sidebar"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu navigasi"
            className="drawer-enter relative z-10 h-full w-[86vw] max-w-[320px] shadow-[0_0_40px_rgba(0,0,0,0.18)]"
          >
            {renderContent(false, true)}
          </div>
        </div>
      )}
    </>
  );
}
