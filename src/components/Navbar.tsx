"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { isKesbangpolStaffRole, PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("beranda");
  const [currentUser, setCurrentUser] = useState<{ role?: string } | null>(null);

  useEffect(() => {
    // Periksa status sesi login pengguna yang tersimpan di localStorage
    const checkUser = () => {
      try {
        const stored = typeof window !== "undefined" ? localStorage.getItem("kesbangpol_user") : null;
        if (stored) {
          const parsed = JSON.parse(stored);
          setCurrentUser(parsed);
        } else {
          setCurrentUser(null);
        }
      } catch (e) {
        console.error("Gagal membaca sesi pengguna di Navbar:", e);
        setCurrentUser(null);
      }
    };

    checkUser();

    // Deteksi perubahan storage secara real-time (saat user login / logout)
    window.addEventListener("storage", checkUser);
    return () => window.removeEventListener("storage", checkUser);
  }, []);

  const isUserLoggedIn = Boolean(currentUser);
  const dashboardHref = isKesbangpolStaffRole(currentUser?.role)
    ? "/dashboard"
    : "/dashboard-ormas";

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 30) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }

      // Active section detection
      const sections = ["beranda", "layanan", "statistik", "daftar-ormas", "kontak"];
      const scrollPos = window.scrollY + 180;

      for (const section of sections) {
        const el = document.getElementById(section);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(section);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 w-full transition-colors duration-200 ${isScrolled
        ? "bg-white text-slate-900 border-b border-slate-200 shadow-xs h-20"
        : "bg-transparent text-white border-b border-transparent h-24"
        }`}
    >
      <div className={`${PUBLIC_CONTAINER_CLASS} h-full flex items-center justify-between gap-4`}>
        {/* Logo Pemda & Kesbangpol + Title */}
        <a href="#beranda" className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <Image
              src="/assets/pic/logo_kabupatenmimika_removebg.png"
              alt="Lambang Pemerintah Kabupaten Mimika"
              width={48}
              height={48}
              priority
              className="h-9 sm:h-11 w-auto object-contain shrink-0"
            />
            <span
              aria-hidden="true"
              className={`h-7 sm:h-8 w-px transition-colors shrink-0 ${
                isScrolled ? "bg-slate-200" : "bg-white/25"
              }`}
            />
            <Image
              src="/assets/pic/meno_adapted.png"
              alt="Logo Kesbangpol Mimika"
              width={48}
              height={48}
              priority
              className="h-9 sm:h-11 w-auto object-contain shrink-0"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.04em] px-2 py-0.5 rounded-md shrink-0 ${isScrolled ? "bg-blue-50 text-blue-900" : "bg-white/10 text-amber-300 border border-white/10"}`}>
                MENOSIDAK KANDA
              </span>
            </div>
            <h1 className={`text-xs sm:text-sm font-semibold tracking-[-0.015em] leading-tight transition-colors font-heading truncate mt-0.5 ${isScrolled ? "text-[#1D1D1F]" : "text-white"}`}>
              Bakesbangpol Kab. Mimika
            </h1>
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6 xl:gap-8">
          {[
            { id: "beranda", label: "Beranda" },
            { id: "layanan", label: "Layanan" },
            { id: "statistik", label: "Statistik" },
            { id: "daftar-ormas", label: "Daftar Ormas" },
            { id: "kontak", label: "Kontak" },
          ].map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`relative whitespace-nowrap text-[13px] tracking-[-0.008em] transition-colors py-1.5 ${activeSection === link.id
                ? isScrolled
                  ? "text-[#1D1D1F] font-semibold"
                  : "text-amber-300 font-semibold"
                : isScrolled
                  ? "text-[#6E6E73] hover:text-[#1D1D1F] font-medium"
                  : "text-slate-200 hover:text-white font-medium"
                }`}
            >
              {link.label}
              {activeSection === link.id && (
                <span
                  className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full ${isScrolled ? "bg-[#0071E3]" : "bg-amber-300"
                    }`}
                />
              )}
            </a>
          ))}
        </nav>

        {/* Action CTAs - Matte solid buttons */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {!isUserLoggedIn && (
            <Link
              href="/register"
              className={`whitespace-nowrap text-[13px] font-medium tracking-[-0.008em] px-3.5 py-2 rounded-full transition-colors ${isScrolled
                ? "text-[#1D1D1F] hover:bg-black/[0.04]"
                : "text-white/90 hover:bg-white/10"
                }`}
            >
              Buat Akun
            </Link>
          )}
          {isUserLoggedIn ? (
            <Link
              href={dashboardHref}
              title={`Masuk ke Dashboard (${isKesbangpolStaffRole(currentUser?.role) ? 'Kesbangpol' : 'Ormas'})`}
              className={`whitespace-nowrap inline-flex items-center gap-2 text-[13px] font-medium tracking-[-0.008em] text-white px-5 py-2 rounded-full transition-colors active:scale-98 ${
                isScrolled
                  ? "bg-[#0071E3] hover:bg-[#0077ED]"
                  : "bg-blue-600 hover:bg-blue-500"
              }`}
            >
              <svg className="w-4 h-4 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              <span>Dashboard</span>
            </Link>
          ) : (
            <Link
              href="/login"
              className={`whitespace-nowrap inline-flex items-center gap-2 text-[13px] font-medium tracking-[-0.008em] text-white px-5 py-2 rounded-full transition-colors active:scale-98 ${
                isScrolled
                  ? "bg-[#0071E3] hover:bg-[#0077ED]"
                  : "bg-blue-600 hover:bg-blue-500"
              }`}
            >
              <svg className="w-4 h-4 text-white/90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
              </svg>
              <span>Masuk Aplikasi</span>
            </Link>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className={`lg:hidden p-2 rounded-lg transition-colors shrink-0 ${isScrolled ? "text-slate-700 hover:bg-slate-100" : "text-white hover:bg-white/10"
            }`}
          aria-label="Toggle menu"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {isMobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {isMobileMenuOpen && (
        <div
          className={`lg:hidden border-b px-5 pt-4 pb-6 space-y-4 transition-colors ${isScrolled
            ? "bg-white text-slate-900 border-slate-200"
            : "bg-slate-950/95 text-white border-slate-800"
            }`}
        >
          {["beranda", "layanan", "statistik", "daftar-ormas", "kontak"].map((id) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`block text-base font-semibold capitalize py-2 transition-colors ${activeSection === id
                ? isScrolled
                  ? "text-blue-900 font-bold"
                  : "text-amber-300 font-bold"
                : isScrolled
                  ? "text-slate-700 hover:text-slate-950"
                  : "text-slate-200 hover:text-white"
                }`}
            >
              {id.replace("-", " ")}
            </a>
          ))}
          <div className="pt-3 flex flex-col gap-2.5 border-t border-slate-200/40">
            {isUserLoggedIn ? (
              <Link
                href={dashboardHref}
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full text-center text-sm font-bold text-white bg-blue-900 hover:bg-blue-800 py-3 rounded-xl shadow-md flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4 text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
                <span>Dashboard ({isKesbangpolStaffRole(currentUser?.role) ? 'Admin' : 'Ormas'})</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full text-center text-sm font-bold text-white bg-blue-900 hover:bg-blue-800 py-3 rounded-xl shadow-md flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4 text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                  </svg>
                  <span>Masuk Aplikasi</span>
                </Link>
                <Link
                  href="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full text-center text-sm font-semibold py-2.5 rounded-xl border border-slate-200/30 hover:bg-white/10 transition-colors"
                >
                  Buat Akun
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
