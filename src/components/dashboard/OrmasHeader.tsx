'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useDashboard } from '@/context/DashboardContext';
import {
  SystemNotification,
  LoginNoticePayload,
  consumeLoginNotice,
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  subscribeToNotifications,
  resolveNotificationLink,
} from '@/services/notificationService';
import NotificationCenterModal from '@/components/NotificationCenterModal';
import HeaderSearchBar from '@/components/dashboard/HeaderSearchBar';
import { isKesbangpolStaffRole } from '@/lib/menosidak';
import { logoutUserAction } from '@/actions/auth';

export default function OrmasHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { isDarkMode, setIsDarkMode, isCollapsed, setIsCollapsed, mobileOpen, setMobileOpen } =
    useDashboard();
  const [openMenu, setOpenMenu] = useState<{ type: 'notifications' | 'profile'; path: string } | null>(null);
  const [notifModalPath, setNotifModalPath] = useState<string | null>(null);
  const [notifTab, setNotifTab] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [loginToast, setLoginToast] = useState<LoginNoticePayload | null>(null);

  const [currentUser, setCurrentUser] = useState<{
    nama: string;
    email: string;
    role: string;
    ormasNama?: string;
    instansi?: string;
  } | null>(null);

  const showNotifications = openMenu?.type === 'notifications' && openMenu.path === pathname;
  const showProfileMenu = openMenu?.type === 'profile' && openMenu.path === pathname;
  const isNotifModalOpen = notifModalPath === pathname;

  useEffect(() => {
    const loadUser = () => {
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('kesbangpol_user') : null;
        if (stored) {
          setCurrentUser(JSON.parse(stored));
        }
      } catch (e) {
        console.error('Failed to parse kesbangpol_user:', e);
      }
    };

    loadUser();
    window.addEventListener('storage', loadUser);
    return () => window.removeEventListener('storage', loadUser);
  }, []);

  useEffect(() => {
    let dismissTimer: ReturnType<typeof setTimeout> | null = null;
    const rafId = window.requestAnimationFrame(() => {
      const notice = consumeLoginNotice();
      if (notice) {
        setLoginToast(notice);
        dismissTimer = setTimeout(() => setLoginToast(null), 5000);
      }
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (dismissTimer) clearTimeout(dismissTimer);
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const ormasName = currentUser?.ormasNama || currentUser?.instansi || '';

    if (!ormasName && !currentUser?.email) {
      return;
    }

    const loadNotifs = async () => {
      try {
        const data = await fetchNotifications('ormas', ormasName, currentUser?.email);
        if (isMounted) setNotifications(data);
      } catch (err) {
        console.error('Error loading ormas notifications:', err);
      }
    };

    loadNotifs();
    const unsubscribe = subscribeToNotifications(() => {
      loadNotifs();
    });
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [currentUser?.ormasNama, currentUser?.instansi, currentUser?.email]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const ormasName = currentUser?.ormasNama || 'Ormas';
    await markAllNotificationsAsRead('ormas', ormasName);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleItemClick = async (notif: SystemNotification) => {
    if (!notif.isRead) {
      await markNotificationAsRead(notif.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
    }
    setOpenMenu(null);
    setNotifModalPath(null);
    const targetUrl = resolveNotificationLink(notif, 'ormas');
    if (targetUrl) {
      router.push(targetUrl);
    }
  };

  const displayedNotifications = (
    notifTab === 'unread' ? notifications.filter((n) => !n.isRead) : notifications
  ).slice(0, 5);

  const displayName = currentUser?.nama || 'Pemohon Ormas';
  const displayEmail = currentUser?.email || '-';
  const displayRole = currentUser?.ormasNama || 'Akun Pemohon';
  const displayInitials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'PO';

  const getBreadcrumbs = () => {
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length <= 1) return [{ label: 'Beranda', href: '/dashboard-ormas' }];

    const crumbs = [{ label: 'Beranda', href: '/dashboard-ormas' }];
    let currentPath = '/dashboard-ormas';

    for (let i = 1; i < segments.length; i++) {
      const seg = segments[i];
      currentPath += `/${seg}`;

      let label = seg;
      if (seg === 'organisasi') label = 'Organisasi';
      if (seg === 'kegiatan') label = 'Laporan Kegiatan';
      if (seg === 'kalender') label = 'Jadwal Masa Berlaku';
      if (seg === 'layanan') label = 'Layanan';
      if (seg === 'panduan') label = 'Panduan';
      if (seg === 'profil') label = 'Profil';

      crumbs.push({
        label: label.charAt(0).toUpperCase() + label.slice(1),
        href: currentPath,
      });
    }

    return crumbs;
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <header className="sticky top-0 z-20 h-14 bg-white dark:bg-[#111113] border-b border-black/[0.06] dark:border-white/[0.08] px-4 sm:px-6 flex items-center justify-between">
      {/* Left: Sidebar Toggle & Breadcrumbs */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <button
          onClick={() => setMobileOpen(true)}
          className="lg:hidden w-10 h-10 -ml-1 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Buka menu navigasi"
          aria-expanded={mobileOpen}
          aria-controls="mobile-sidebar"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden lg:flex w-8 h-8 rounded-lg text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.08] items-center justify-center transition-colors cursor-pointer"
          title={isCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          aria-label="Toggle Sidebar"
        >
          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth={1.7} />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M9 4v16" />
          </svg>
        </button>

        <nav className="flex items-center gap-1.5 text-[13px] text-[#86868B] dark:text-[#8E8E93] min-w-0">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.href}>
              {idx > 0 && (
                <svg className="w-3.5 h-3.5 text-[#C7C7CC] dark:text-[#48484A] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                </svg>
              )}
              {idx === breadcrumbs.length - 1 ? (
                <span className="text-[#1D1D1F] dark:text-white font-semibold truncate">{crumb.label}</span>
              ) : (
                <Link href={crumb.href} className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors truncate">
                  {crumb.label}
                </Link>
              )}
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Right: Search, Theme Toggle, Notifications & Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <HeaderSearchBar mode="ormas" />

        <button
          onClick={() => setIsDarkMode(!isDarkMode)}
          className="w-8 h-8 rounded-full text-[#6E6E73] dark:text-[#FFD60A] hover:text-[#1D1D1F] dark:hover:text-[#FFD60A] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
          title={isDarkMode ? 'Beralih ke Light Mode' : 'Beralih ke Dark Mode'}
          aria-label="Toggle Theme"
        >
          {isDarkMode ? (
            <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ) : (
            <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          )}
        </button>

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setOpenMenu(showNotifications ? null : { type: 'notifications', path: pathname });
            }}
            className="w-8 h-8 rounded-full hover:bg-black/[0.04] dark:hover:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white transition-colors flex items-center justify-center relative cursor-pointer"
            aria-label="Notifications"
            title="Notifikasi"
          >
            <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#FF3B30] text-white text-[9px] font-semibold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] border border-black/[0.08] dark:border-white/[0.1] z-50 overflow-hidden text-xs">
              <div className="px-4 py-3 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#1D1D1F] dark:text-white text-[13px]">Notifikasi</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[#FF3B30]/10 text-[#FF3B30]">
                      {unreadCount} baru
                    </span>
                  )}
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
                  >
                    Tandai dibaca
                  </button>
                )}
              </div>

              <div className="px-3 pt-2.5 pb-2 border-b border-black/[0.05] dark:border-white/[0.06]">
                <div className="grid grid-cols-2 p-0.5 rounded-lg bg-[#F5F5F7] dark:bg-white/[0.07] text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setNotifTab('all')}
                    className={`py-1 rounded-md text-center transition-colors cursor-pointer ${
                      notifTab === 'all'
                        ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                        : 'text-[#6E6E73] dark:text-[#98989D]'
                    }`}
                  >
                    Semua ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifTab('unread')}
                    className={`py-1 rounded-md text-center transition-colors cursor-pointer ${
                      notifTab === 'unread'
                        ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                        : 'text-[#6E6E73] dark:text-[#98989D]'
                    }`}
                  >
                    Belum dibaca ({unreadCount})
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-black/[0.04] dark:divide-white/[0.05]">
                {displayedNotifications.length === 0 ? (
                  <div className="py-8 text-center text-[#86868B] space-y-1">
                    <p className="font-medium text-[#1D1D1F] dark:text-white text-xs">Tidak ada notifikasi</p>
                    <p className="text-[11px]">Semua pemberitahuan telah diperiksa.</p>
                  </div>
                ) : (
                  displayedNotifications.map((n) => {
                    const isUnread = !n.isRead;
                    return (
                      <div
                        key={n.id}
                        onClick={() => handleItemClick(n)}
                        className={`px-4 py-3 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors cursor-pointer flex items-start gap-3 ${
                          isUnread ? 'bg-[#0071E3]/[0.03] dark:bg-[#0A84FF]/[0.05]' : ''
                        }`}
                      >
                        <div className="w-7 h-7 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] flex items-center justify-center shrink-0 mt-0.5">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                          </svg>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className={`truncate text-xs ${isUnread ? 'font-semibold text-[#1D1D1F] dark:text-white' : 'font-normal text-[#6E6E73] dark:text-[#98989D]'}`}>
                              {n.title}
                            </p>
                            {isUnread && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3] dark:bg-[#0A84FF] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] line-clamp-2 mt-0.5 leading-relaxed">
                            {n.message}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] text-[#86868B] mt-1">
                            <span>{n.sender}</span>
                            <span>&bull;</span>
                            <span>{n.timeAgo || 'Baru saja'}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="p-2.5 border-t border-black/[0.05] dark:border-white/[0.06] text-center">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    setNotifModalPath(pathname);
                  }}
                  className="w-full py-1.5 text-center text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
                >
                  Lihat Semua Notifikasi
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div className="relative">
          <button
            onClick={() => {
              setOpenMenu(showProfileMenu ? null : { type: 'profile', path: pathname });
            }}
            className="flex items-center gap-2 py-1 pl-2 pr-1 rounded-full hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <div className="text-right hidden sm:block leading-tight">
              <p className="text-[12px] font-medium text-[#1D1D1F] dark:text-white capitalize truncate max-w-[140px]">
                {displayName}
              </p>
              <p className="text-[10px] text-[#86868B] dark:text-[#8E8E93] truncate max-w-[140px]">
                {displayRole}
              </p>
            </div>
            <div className="w-7 h-7 rounded-full bg-[#0071E3] dark:bg-[#0A84FF] text-white flex items-center justify-center font-semibold text-[11px] shrink-0">
              {displayInitials}
            </div>
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] border border-black/[0.08] dark:border-white/[0.1] p-1.5 z-50 text-xs">
              <div className="px-3 py-2 border-b border-black/[0.05] dark:border-white/[0.06] mb-1">
                <p className="font-semibold text-[#1D1D1F] dark:text-white capitalize truncate">{displayName}</p>
                <p className="text-[11px] text-[#86868B] truncate">{displayEmail}</p>
              </div>
              <Link
                href="/dashboard-ormas/profil"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors"
              >
                <svg className="w-4 h-4 text-[#86868B]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span>Pengaturan Profil</span>
              </Link>
              {isKesbangpolStaffRole(currentUser?.role) && (
                <Link
                  href="/dashboard"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#0071E3] dark:text-[#0A84FF] hover:bg-[#0071E3]/[0.08] transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                  <span>Dashboard Admin</span>
                </Link>
              )}
              <div className="my-1 border-t border-black/[0.05] dark:border-white/[0.06]" />
              <Link
                href="/login"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    localStorage.removeItem('kesbangpol_user');
                    localStorage.removeItem('siormas_submissions_list');
                    localStorage.removeItem('siormas_notifications_cache_v1');
                    window.dispatchEvent(new Event('storage'));
                  }
                  void logoutUserAction();
                  setOpenMenu(null);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-[#FF3B30] hover:bg-[#FF3B30]/[0.08] transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>Keluar</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      <NotificationCenterModal
        isOpen={isNotifModalOpen}
        onClose={() => setNotifModalPath(null)}
        role="ormas"
        namaOrmas={currentUser?.ormasNama}
        title={`Notifikasi - ${currentUser?.ormasNama || 'Ormas'}`}
      />

      {/* Toast Notifikasi Login Berhasil */}
      {loginToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[120] max-w-sm rounded-2xl bg-[#1D1D1F]/95 dark:bg-[#2C2C2E]/95 backdrop-blur-md text-white px-4 py-3 shadow-[0_12px_32px_rgba(0,0,0,0.24)] border border-white/10 flex items-start gap-3"
        >
          <span className="mt-0.5 w-6 h-6 rounded-full bg-[#34C759]/20 text-[#30D158] flex items-center justify-center shrink-0">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold leading-tight">
              Login Berhasil · {loginToast.roleLabel}
            </p>
            <p className="text-[11.5px] text-white/80 mt-0.5 leading-snug">
              Selamat datang kembali, {loginToast.nama}
              {loginToast.ormasNama ? ` (${loginToast.ormasNama})` : ''} ({loginToast.waktu} WIT).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLoginToast(null)}
            aria-label="Tutup notifikasi login"
            className="text-white/60 hover:text-white text-sm leading-none p-0.5 cursor-pointer"
          >
            &times;
          </button>
        </div>
      )}
    </header>
  );
}
