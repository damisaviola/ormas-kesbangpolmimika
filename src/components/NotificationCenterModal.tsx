'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  AppleModal,
  AppleConfirmModal,
  APPLE_MODAL_BTN_SECONDARY,
} from '@/components/dashboard/AppleModal';
import {
  SystemNotification,
  NotificationRole,
  NotificationCategory,
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  clearAllNotifications,
  subscribeToNotifications,
  resolveNotificationLink,
} from '@/services/notificationService';

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  role: NotificationRole;
  namaOrmas?: string;
  title?: string;
}

export default function NotificationCenterModal({
  isOpen,
  onClose,
  role,
  namaOrmas,
  title = 'Notifikasi',
}: NotificationCenterModalProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | NotificationCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchNotifications(role, namaOrmas);
      setNotifications(data);
    } catch (err) {
      console.error('Gagal memuat notifikasi:', err);
    } finally {
      setLoading(false);
    }
  }, [role, namaOrmas]);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    const init = async () => {
      await Promise.resolve();
      if (active) {
        await loadData();
      }
    };
    void init();

    const unsubscribe = subscribeToNotifications(() => {
      void loadData();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [isOpen, loadData]);

  // Hitung jumlah belum dibaca
  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  // Hitung per kategori
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: notifications.length,
      unread: unreadCount,
      pengajuan: 0,
      dokumen: 0,
      anggota: 0,
      sistem: 0,
    };
    notifications.forEach((n) => {
      if (counts[n.category] !== undefined) {
        counts[n.category]++;
      } else {
        counts[n.category] = 1;
      }
    });
    return counts;
  }, [notifications, unreadCount]);

  // Filter notifikasi berdasarkan Tab & Pencarian
  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (activeTab === 'unread' && item.isRead) return false;
      if (
        activeTab !== 'all' &&
        activeTab !== 'unread' &&
        item.category !== activeTab
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title?.toLowerCase().includes(q) || false;
        const matchesMsg = item.message?.toLowerCase().includes(q) || false;
        const matchesSender = item.sender?.toLowerCase().includes(q) || false;
        return matchesTitle || matchesMsg || matchesSender;
      }

      return true;
    });
  }, [notifications, activeTab, searchQuery]);

  const handleMarkAllRead = async () => {
    await markAllNotificationsAsRead(role, namaOrmas);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleDelete = async (id: string) => {
    await deleteNotification(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleItemClick = async (notif: SystemNotification) => {
    if (!notif.isRead) {
      await markNotificationAsRead(notif.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
    }
    onClose();
    const targetRole = role === 'admin' ? 'admin' : 'ormas';
    const targetUrl = resolveNotificationLink(notif, targetRole);
    if (targetUrl) {
      router.push(targetUrl);
    }
  };

  const handleClearAll = async () => {
    await clearAllNotifications(role, namaOrmas);
    setNotifications([]);
    setShowClearConfirm(false);
  };

  const tabs: { key: 'all' | 'unread' | NotificationCategory; label: string; count: number; show: boolean }[] = [
    { key: 'all', label: 'Semua', count: notifications.length, show: true },
    { key: 'unread', label: 'Belum dibaca', count: unreadCount, show: true },
    { key: 'pengajuan', label: 'Pengajuan', count: categoryCounts.pengajuan, show: categoryCounts.pengajuan > 0 },
    { key: 'dokumen', label: 'Dokumen', count: categoryCounts.dokumen, show: categoryCounts.dokumen > 0 },
    { key: 'anggota', label: 'Keanggotaan', count: categoryCounts.anggota, show: categoryCounts.anggota > 0 },
    { key: 'sistem', label: 'Sistem', count: categoryCounts.sistem, show: categoryCounts.sistem > 0 },
  ];

  return (
    <>
      <AppleModal
        isOpen={isOpen}
        onClose={onClose}
        closeOnEscape={!showClearConfirm}
        title={
          <span className="flex items-center gap-2">
            <span>{title}</span>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]">
                {unreadCount} baru
              </span>
            )}
          </span>
        }
        subtitle="Pemberitahuan sistem dan aktivitas berkas"
        ariaLabel={title}
        maxWidth="xl"
        bodyClassName="flex-1 flex flex-col overflow-hidden p-0"
        footer={
          <div className="w-full flex items-center justify-between gap-3">
            <span className="text-[12px] text-[#86868B]">
              Menampilkan {filteredNotifications.length} notifikasi
            </span>
            <button type="button" onClick={onClose} className={APPLE_MODAL_BTN_SECONDARY}>
              Tutup
            </button>
          </div>
        }
      >
        {/* Toolbar: Search & Actions */}
        <div className="px-5 sm:px-6 py-3 border-b border-black/[0.05] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5 bg-[#FBFBFD] dark:bg-white/[0.02] shrink-0">
          <div className="relative flex-1 min-w-[180px]">
            <svg
              className="w-3.5 h-3.5 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Cari notifikasi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-1.5 bg-[#F5F5F7] dark:bg-white/[0.07] rounded-full text-[12px] text-[#1D1D1F] dark:text-white placeholder:text-[#86868B] outline-none border border-transparent focus:border-[#0071E3] dark:focus:border-[#0A84FF] focus:bg-white dark:focus:bg-[#2C2C2E] focus:ring-[3px] focus:ring-[#0071E3]/15 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 text-[12px] shrink-0">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
              >
                Tandai dibaca
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="font-medium text-[#FF3B30] dark:text-[#FF453A] hover:underline cursor-pointer"
              >
                Bersihkan
              </button>
            )}
          </div>
        </div>

        {/* Apple Pill Tabs */}
        <div className="px-5 sm:px-6 py-2.5 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
          {tabs
            .filter((t) => t.show)
            .map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D1D1F] text-white dark:bg-white dark:text-[#1D1D1F]'
                      : 'bg-[#F5F5F7] dark:bg-white/[0.07] text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
                  }`}
                >
                  {t.label} ({t.count})
                </button>
              );
            })}
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto divide-y divide-black/[0.04] dark:divide-white/[0.05]">
          {loading ? (
            <div className="py-12 text-center text-[#86868B] text-[12px]">
              Memuat notifikasi...
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="py-12 text-center space-y-1">
              <p className="font-medium text-[#1D1D1F] dark:text-white text-[13px]">
                Tidak ada notifikasi
              </p>
              <p className="text-[12px] text-[#86868B]">
                {searchQuery
                  ? 'Tidak ditemukan hasil pencarian yang cocok.'
                  : 'Semua pemberitahuan telah diperiksa.'}
              </p>
            </div>
          ) : (
            filteredNotifications.map((notif) => {
              const isUnread = !notif.isRead;

              return (
                <div
                  key={notif.id}
                  onClick={() => handleItemClick(notif)}
                  className={`px-5 sm:px-6 py-3.5 hover:bg-black/[0.025] dark:hover:bg-white/[0.04] transition-colors cursor-pointer flex items-start gap-3.5 group ${
                    isUnread ? 'bg-[#0071E3]/[0.03] dark:bg-[#0A84FF]/[0.05]' : ''
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      isUnread
                        ? 'bg-[#0071E3]/10 text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]'
                        : 'bg-[#F5F5F7] dark:bg-white/[0.08] text-[#86868B]'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.7}
                        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                      />
                    </svg>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 truncate">
                        <p
                          className={`text-[12.5px] truncate ${
                            isUnread
                              ? 'font-semibold text-[#1D1D1F] dark:text-white'
                              : 'font-normal text-[#424245] dark:text-[#D1D1D6]'
                          }`}
                        >
                          {notif.title}
                        </p>
                        {isUnread && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3] dark:bg-[#0A84FF] shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] text-[#86868B] shrink-0">
                        {notif.timeAgo || 'Baru saja'}
                      </span>
                    </div>

                    <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-relaxed">
                      {notif.message}
                    </p>

                    <div className="flex items-center justify-between mt-2 text-[11px] text-[#86868B]">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-[#F5F5F7] dark:bg-white/[0.08] text-[10px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                          {notif.category || 'Sistem'}
                        </span>
                        <span>Dari: {notif.sender}</span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] group-hover:underline">
                          Buka →
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(notif.id);
                          }}
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[#86868B] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 transition-colors cursor-pointer"
                          title="Hapus notifikasi"
                          aria-label="Hapus notifikasi"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </AppleModal>

      <AppleConfirmModal
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={handleClearAll}
        title="Kosongkan Riwayat Notifikasi?"
        description="Seluruh daftar pemberitahuan akan dihapus permanen untuk tampilan ini."
        confirmLabel="Kosongkan"
        cancelLabel="Batal"
        tone="danger"
        zIndexClass="z-[110]"
      />
    </>
  );
}
