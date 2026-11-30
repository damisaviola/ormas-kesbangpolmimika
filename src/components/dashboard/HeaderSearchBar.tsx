'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { OrmasSubmission } from '@/types/dashboard';
import { getSubmissions, syncSubmissionsFromApi } from '@/services/submissionStorage';
import { INITIAL_ORMAS_DATA } from '@/data/ormas-data';

interface HeaderSearchBarProps {
  mode?: 'admin' | 'ormas';
}

interface DropdownItem {
  id: string;
  category: 'Pengajuan' | 'Ormas' | 'Pengguna' | 'Menu';
  title: string;
  subtitle: string;
  badge?: string;
  badgeStyle?: string;
  url: string;
}

interface SearchOrmasItem {
  id: string | number;
  namaOrmas?: string;
  nama?: string;
  singkatan?: string;
  ketuaUmum?: string;
  distrik?: string;
  nomorSk?: string;
  statusSk?: string;
}

interface SearchUserItem {
  id: string | number;
  nama: string;
  email: string;
  role?: string;
  rawRole?: string;
  instansi?: string;
  ormasNama?: string;
  nip?: string;
  nomorTiket?: string;
}

export default function HeaderSearchBar({ mode = 'admin' }: HeaderSearchBarProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const hasLoadedRef = useRef(false);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Lazy-loaded data states to keep initial dashboard boot lightweight
  const [submissions, setSubmissions] = useState<OrmasSubmission[]>(() =>
    typeof window !== 'undefined' ? getSubmissions() : []
  );
  const [ormasList, setOrmasList] = useState<SearchOrmasItem[]>([]);
  const [userList, setUserList] = useState<SearchUserItem[]>([]);

  const ensureSearchDataLoaded = useCallback(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    syncSubmissionsFromApi().then((fresh) => {
      if (fresh && fresh.length > 0) setSubmissions(fresh);
    });

    fetch('/api/ormas', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setOrmasList(json.data);
        } else {
          setOrmasList(
            INITIAL_ORMAS_DATA.map((o) => ({
              id: String(o.id),
              namaOrmas: o.nama,
              singkatan: o.singkatan || '',
              ketuaUmum: o.ketua,
              distrik: o.distrik,
              nomorSk: o.noSkt,
              statusSk: o.status === 'Resmi' ? 'Aktif' : 'Proses',
            }))
          );
        }
      })
      .catch(() => {
        setOrmasList(
          INITIAL_ORMAS_DATA.map((o) => ({
            id: String(o.id),
            namaOrmas: o.nama,
            singkatan: o.singkatan || '',
            ketuaUmum: o.ketua,
            distrik: o.distrik,
            nomorSk: o.noSkt,
            statusSk: o.status === 'Resmi' ? 'Aktif' : 'Proses',
          }))
        );
      });

    if (mode === 'admin') {
      fetch('/api/pengguna?type=semua', { cache: 'no-store' })
        .then((res) => res.json())
        .then((json) => {
          if (json.success && Array.isArray(json.data)) {
            setUserList(json.data);
          }
        })
        .catch(() => {});
    }
  }, [mode]);

  // Global keyboard shortcut: ⌘K or Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ensureSearchDataLoaded();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ensureSearchDataLoaded]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsMobileSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const menuLinks: DropdownItem[] = useMemo(() => {
    if (mode === 'ormas') {
      return [
        {
          id: 'm-beranda',
          category: 'Menu',
          title: 'Beranda Dashboard Ormas',
          subtitle: 'Ringkasan status pengajuan dan legalitas',
          url: '/dashboard-ormas',
        },
        {
          id: 'm-org',
          category: 'Menu',
          title: 'Profil Organisasi & Kepengurusan',
          subtitle: 'Kelola identitas dan susunan pengurus',
          url: '/dashboard-ormas/organisasi',
        },
        {
          id: 'm-panduan',
          category: 'Menu',
          title: 'Panduan & Persyaratan SKT',
          subtitle: 'SOP dan format berkas pendaftaran',
          url: '/dashboard-ormas/panduan',
        },
      ];
    }
    return [
      {
        id: 'm-beranda',
        category: 'Menu',
        title: 'Beranda Dashboard Admin',
        subtitle: 'Ringkasan pengajuan terbaru & metrik',
        url: '/dashboard',
      },
      {
        id: 'm-pengajuan',
        category: 'Menu',
        title: 'Verifikasi Pengajuan Ormas',
        subtitle: 'Pemeriksaan berkas pendaftaran SKT',
        url: '/dashboard/pengajuan',
      },
      {
        id: 'm-organisasi',
        category: 'Menu',
        title: 'Direktori Ormas Terdaftar',
        subtitle: 'Basis data organisasi resmi ber-SKT',
        url: '/dashboard/organisasi',
      },
      {
        id: 'm-pengguna',
        category: 'Menu',
        title: 'Basis Data Pengguna',
        subtitle: 'Manajemen akun admin & ormas',
        url: '/dashboard/database/pengguna',
      },
      {
        id: 'm-kalender',
        category: 'Menu',
        title: 'Kalender & Agenda SKT',
        subtitle: 'Pemantauan masa berlaku SKT Ormas',
        url: '/dashboard/kalender',
      },
    ];
  }, [mode]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) {
      const recentSubs: DropdownItem[] = submissions.slice(0, 2).map((s) => ({
        id: `recent-${s.id}`,
        category: 'Pengajuan',
        title: s.namaOrmas || 'Pengajuan Baru',
        subtitle: `${s.id} • Ketua: ${s.ketuaUmum || '-'}`,
        badge: (s.status || 'menunggu').toUpperCase(),
        badgeStyle:
          s.status === 'disetujui' || s.status === 'resmi'
            ? 'bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]'
            : s.status === 'ditolak'
            ? 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
            : 'bg-[#FF9F0A]/12 text-[#B26A00] dark:text-[#FFB340]',
        url: mode === 'admin' ? `/dashboard/pengajuan/${s.id}` : `/dashboard-ormas/organisasi`,
      }));

      return {
        groups: [
          { title: 'Navigasi Cepat', items: menuLinks.slice(0, 3) },
          ...(recentSubs.length > 0 ? [{ title: 'Pengajuan Terbaru', items: recentSubs }] : []),
        ],
        totalCount: menuLinks.slice(0, 3).length + recentSubs.length,
      };
    }

    const matchedPengajuan: DropdownItem[] = submissions
      .filter((s) => {
        return (
          (s.namaOrmas && s.namaOrmas.toLowerCase().includes(q)) ||
          (s.singkatan && s.singkatan.toLowerCase().includes(q)) ||
          (s.id && s.id.toLowerCase().includes(q)) ||
          (s.nomorRegistrasi && s.nomorRegistrasi.toLowerCase().includes(q)) ||
          (s.ketuaUmum && s.ketuaUmum.toLowerCase().includes(q)) ||
          (s.jenisOrmas && s.jenisOrmas.toLowerCase().includes(q))
        );
      })
      .slice(0, 3)
      .map((s) => ({
        id: `sub-${s.id}`,
        category: 'Pengajuan',
        title: s.namaOrmas,
        subtitle: `${s.id} • Ketua: ${s.ketuaUmum || '-'} • ${s.jenisOrmas || 'Ormas'}`,
        badge: (s.status || 'menunggu').toUpperCase(),
        badgeStyle:
          s.status === 'disetujui' || s.status === 'resmi'
            ? 'bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]'
            : s.status === 'ditolak'
            ? 'bg-[#FF3B30]/10 text-[#D70015] dark:text-[#FF6961]'
            : 'bg-[#0071E3]/10 text-[#0071E3] dark:text-[#0A84FF]',
        url: mode === 'admin' ? `/dashboard/pengajuan/${s.id}` : `/dashboard-ormas/organisasi`,
      }));

    const matchedOrmas: DropdownItem[] = ormasList
      .filter((o) => {
        return (
          (o.namaOrmas && o.namaOrmas.toLowerCase().includes(q)) ||
          (o.singkatan && o.singkatan.toLowerCase().includes(q)) ||
          (o.ketuaUmum && o.ketuaUmum.toLowerCase().includes(q)) ||
          (o.nomorSk && o.nomorSk.toLowerCase().includes(q)) ||
          (o.distrik && o.distrik.toLowerCase().includes(q))
        );
      })
      .slice(0, 3)
      .map((o, idx) => {
        const ormasName = o.namaOrmas || o.nama || 'Organisasi';
        return {
          id: `ormas-${o.id || idx}`,
          category: 'Ormas' as const,
          title: ormasName,
          subtitle: `${o.singkatan ? `(${o.singkatan}) ` : ''}SKT: ${o.nomorSk || '-'} • Distrik ${o.distrik || 'Mimika Baru'}`,
          badge: o.statusSk === 'Aktif' ? 'SKT AKTIF' : 'TERDAFTAR',
          badgeStyle:
            o.statusSk === 'Aktif'
              ? 'bg-[#34C759]/12 text-[#1D8A38] dark:text-[#30D158]'
              : 'bg-black/[0.05] text-[#6E6E73] dark:bg-white/[0.08] dark:text-[#98989D]',
          url: mode === 'admin' ? `/dashboard/organisasi?search=${encodeURIComponent(ormasName)}` : `/dashboard-ormas/organisasi`,
        };
      });

    const matchedUsers: DropdownItem[] =
      mode === 'admin'
        ? userList
            .filter((u) => {
              return (
                (u.nama && u.nama.toLowerCase().includes(q)) ||
                (u.email && u.email.toLowerCase().includes(q)) ||
                (u.nip && u.nip.toLowerCase().includes(q)) ||
                (u.ormasNama && u.ormasNama.toLowerCase().includes(q))
              );
            })
            .slice(0, 2)
            .map((u, idx) => ({
              id: `usr-${u.id || idx}`,
              category: 'Pengguna',
              title: u.nama || u.email,
              subtitle: `${u.email} • ${u.ormasNama ? `Ormas: ${u.ormasNama}` : u.instansi || 'Kesbangpol'}`,
              badge: u.role === 'admin' ? 'ADMIN' : 'ORMAS',
              badgeStyle: 'bg-black/[0.05] text-[#6E6E73] dark:bg-white/[0.08] dark:text-[#98989D]',
              url: `/dashboard/database/pengguna?search=${encodeURIComponent(u.nama || u.email)}`,
            }))
        : [];

    const matchedMenu: DropdownItem[] = menuLinks
      .filter((m) => m.title.toLowerCase().includes(q) || m.subtitle.toLowerCase().includes(q))
      .slice(0, 2);

    const groups: { title: string; items: DropdownItem[] }[] = [];
    if (matchedPengajuan.length > 0) groups.push({ title: 'Pengajuan Pendaftaran', items: matchedPengajuan });
    if (matchedOrmas.length > 0) groups.push({ title: 'Direktori Ormas', items: matchedOrmas });
    if (matchedUsers.length > 0) groups.push({ title: 'Akun Pengguna', items: matchedUsers });
    if (matchedMenu.length > 0) groups.push({ title: 'Halaman Menu', items: matchedMenu });

    const totalCount =
      matchedPengajuan.length + matchedOrmas.length + matchedUsers.length + matchedMenu.length;

    return { groups, totalCount };
  }, [query, submissions, ormasList, userList, menuLinks, mode]);

  const allFlattenedItems = useMemo(() => {
    return results.groups.flatMap((g) => g.items);
  }, [results]);

  const handleSelect = (item: DropdownItem) => {
    setIsOpen(false);
    setIsMobileSearchOpen(false);
    router.push(item.url);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      setIsMobileSearchOpen(false);
      inputRef.current?.blur();
      mobileInputRef.current?.blur();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < allFlattenedItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : allFlattenedItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (allFlattenedItems[selectedIndex]) {
        handleSelect(allFlattenedItems[selectedIndex]);
      } else if (query.trim()) {
        setIsOpen(false);
        setIsMobileSearchOpen(false);
        router.push(
          mode === 'admin'
            ? `/dashboard/pengajuan?search=${encodeURIComponent(query.trim())}`
            : `/dashboard-ormas/organisasi`
        );
      }
    }
  };

  let globalItemIndex = -1;

  return (
    <div className="relative" ref={containerRef}>
      {/* Mobile Search Toggle */}
      <button
        type="button"
        onClick={() => {
          ensureSearchDataLoaded();
          setIsMobileSearchOpen(!isMobileSearchOpen);
          setTimeout(() => mobileInputRef.current?.focus(), 60);
        }}
        className="sm:hidden w-8 h-8 rounded-full text-[#6E6E73] dark:text-[#98989D] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
        title="Pencarian"
        aria-label="Buka Pencarian"
      >
        <svg className="w-[17px] h-[17px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </button>

      {/* Desktop Spotlight-style Search Bar */}
      <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-[#6E6E73] dark:text-[#98989D] text-xs border border-transparent focus-within:bg-white dark:focus-within:bg-[#1C1C1E] focus-within:border-[#0071E3]/50 focus-within:ring-2 focus-within:ring-[#0071E3]/15 transition-colors w-48 lg:w-64">
        <svg className="w-3.5 h-3.5 text-[#86868B] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          placeholder={mode === 'admin' ? 'Cari Ormas, Pengguna...' : 'Cari pengajuan, berkas...'}
          value={query}
          onChange={(e) => {
            ensureSearchDataLoaded();
            setQuery(e.target.value);
            setSelectedIndex(0);
            setIsOpen(true);
          }}
          onFocus={() => {
            ensureSearchDataLoaded();
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="bg-transparent border-none outline-none w-full text-[#1D1D1F] dark:text-white placeholder-[#86868B] text-[12px] font-normal"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedIndex(0);
              inputRef.current?.focus();
            }}
            className="text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white text-sm leading-none p-0.5 cursor-pointer"
            title="Hapus pencarian"
          >
            &times;
          </button>
        ) : (
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-medium text-[#86868B] bg-white/80 dark:bg-white/[0.08] rounded-md border border-black/[0.06] dark:border-white/[0.08]">
            ⌘K
          </kbd>
        )}
      </div>

      {/* Mobile Search Overlay */}
      {isMobileSearchOpen && (
        <div className="sm:hidden fixed inset-x-0 top-14 bg-white dark:bg-[#1C1C1E] border-b border-black/[0.06] dark:border-white/[0.08] p-3 shadow-lg z-50">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.07]">
            <svg className="w-4 h-4 text-[#86868B] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={mobileInputRef}
              type="text"
              placeholder="Cari pengajuan, ormas, tiket..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
                setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              className="bg-transparent border-none outline-none w-full text-[#1D1D1F] dark:text-white text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedIndex(0);
                }}
                className="text-[#86868B] text-sm leading-none p-1"
              >
                &times;
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsMobileSearchOpen(false)}
              className="text-xs text-[#0071E3] dark:text-[#0A84FF] font-medium ml-1 shrink-0"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Results Dropdown */}
      {(isOpen || (isMobileSearchOpen && query.trim())) && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[90vw] bg-white dark:bg-[#1C1C1E] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] border border-black/[0.08] dark:border-white/[0.1] z-50 overflow-hidden text-xs">
          <div className="px-4 py-2.5 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
            <span className="font-semibold text-[#1D1D1F] dark:text-white text-[12px]">
              {query ? 'Hasil Pencarian' : 'Pencarian Cepat'}
            </span>
            <span className="text-[11px] text-[#86868B]">
              {results.totalCount} item
            </span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-black/[0.04] dark:divide-white/[0.05]">
            {results.groups.length === 0 ? (
              <div className="py-8 px-4 text-center">
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                  Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;
                </p>
                {mode === 'admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setIsMobileSearchOpen(false);
                      router.push(`/dashboard/pengajuan?search=${encodeURIComponent(query)}`);
                    }}
                    className="mt-2 text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
                  >
                    Cari di Semua Data Pengajuan →
                  </button>
                )}
              </div>
            ) : (
              results.groups.map((group) => (
                <div key={group.title} className="py-1.5">
                  <div className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#86868B]">
                    {group.title}
                  </div>
                  {group.items.map((item) => {
                    globalItemIndex++;
                    const isSelected = selectedIndex === globalItemIndex;

                    return (
                      <div
                        key={item.id}
                        onClick={() => handleSelect(item)}
                        className={`px-4 py-2 cursor-pointer flex items-center justify-between gap-2.5 transition-colors ${
                          isSelected
                            ? 'bg-[#0071E3]/[0.08] dark:bg-[#0A84FF]/[0.15]'
                            : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-medium text-[#1D1D1F] dark:text-white truncate">
                              {item.title}
                            </span>
                            {item.badge && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold shrink-0 ${
                                  item.badgeStyle || 'bg-black/[0.05] text-[#6E6E73] dark:bg-white/[0.08] dark:text-[#98989D]'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#86868B] truncate mt-0.5">
                            {item.subtitle}
                          </p>
                        </div>
                        <svg className="w-3.5 h-3.5 text-[#C7C7CC] dark:text-[#48484A] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          {query.trim() && mode === 'admin' && (
            <div className="p-2.5 border-t border-black/[0.05] dark:border-white/[0.06] text-center">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsMobileSearchOpen(false);
                  router.push(`/dashboard/pengajuan?search=${encodeURIComponent(query)}`);
                }}
                className="text-[11px] font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline cursor-pointer"
              >
                Lihat Semua Hasil di Pengajuan →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
