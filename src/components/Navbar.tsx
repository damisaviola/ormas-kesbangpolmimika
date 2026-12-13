"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { isKesbangpolStaffRole, PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("beranda");
  const [currentUser, setCurrentUser] = useState<{ role?: string } | null>(null);

  useEffect(() => {
    const checkUser = () => {
      try {
        const stored =
          typeof window !== "undefined" ? localStorage.getItem("kesbangpol_user") : null;
        if (stored) {
          setCurrentUser(JSON.parse(stored));
        } else {
          setCurrentUser(null);
        }
      } catch (e) {
        console.error("Gagal membaca sesi pengguna di Navbar:", e);
        setCurrentUser(null);
      }
    };

    checkUser();
    window.addEventListener("storage", checkUser);
    return () => window.removeEventListener("storage", checkUser);
  }, []);

  const isUserLoggedIn = Boolean(currentUser);
  const dashboardHref = isKesbangpolStaffRole(currentUser?.role)
    ? "/dashboard"
    : "/dashboard-ormas";

  useEffect(() => {
    const handleScroll = () => {
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24) {
        setActiveSection("kontak");
        return;
      }

      const sections = ["beranda", "layanan", "statistik", "daftar-ormas", "kontak"];
      const scrollPos = window.scrollY + 140;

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

    const rafId = window.requestAnimationFrame(handleScroll);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full h-[68px] bg-white/95 backdrop-blur-xl text-[#1D1D1F] border-t-2 border-t-[#C8102E] border-b border-black/[0.08]">
      <div className={`${PUBLIC_CONTAINER_CLASS} h-full flex items-center justify-between gap-4`}>
        {/* Brand Lockup */}
        <a href="#beranda" className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <Image
              src="/assets/pic/logo_kabupatenmimika_removebg.png"
              alt="Lambang Pemerintah Kabupaten Mimika"
              width={36}
              height={36}
              priority
              className="h-8 w-8 object-contain shrink-0"
            />
            <span aria-hidden="true" className="h-5 w-px bg-black/[0.10] shrink-0" />
            <Image
              src="/assets/pic/logo_kesbangpol.jpeg"
              alt="Logo Kesbangpol Kabupaten Mimika"
              width={36}
              height={36}
              priority
              className="h-8 w-8 rounded-lg object-contain bg-black shrink-0 ring-1 ring-black/[0.08]"
            />
            <span aria-hidden="true" className="h-5 w-px bg-black/[0.10] shrink-0" />
            <Image
              src="/assets/pic/meno_adapted.png"
              alt="Logo MENOSIDAK KANDA"
              width={36}
              height={36}
              priority
              className="h-8 w-8 object-contain shrink-0"
            />
          </div>
          <div className="min-w-0 pl-0.5">
            <p className="text-[13px] font-semibold tracking-[-0.02em] leading-tight text-[#1D1D1F] font-heading truncate">
              MENOSIDAK KANDA
            </p>
            <p className="text-[11px] font-normal tracking-[-0.005em] leading-tight text-[#6E6E73] truncate mt-0.5">
              Bakesbangpol Kab. Mimika
            </p>
          </div>
        </a>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-7">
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
              className={`relative whitespace-nowrap text-[12.5px] tracking-[-0.01em] py-1 ${
                activeSection === link.id
                  ? "text-[#C8102E] font-medium"
                  : "text-[#424245] hover:text-[#1D1D1F] font-normal"
              }`}
            >
              {link.label}
              {activeSection === link.id && (
                <span className="absolute -bottom-0.5 left-0 right-0 h-[1.5px] rounded-full bg-[#C8102E]" />
              )}
            </a>
          ))}
        </nav>

        {/* Action Pills */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {!isUserLoggedIn && (
            <Link
              href="/register"
              className="whitespace-nowrap text-[12.5px] font-medium tracking-[-0.01em] px-4 py-1.5 rounded-full bg-white text-[#1D1D1F] border border-black/[0.14] hover:bg-[#F5F5F7]"
            >
              Daftar
            </Link>
          )}
          {isUserLoggedIn ? (
            <Link
              href={dashboardHref}
              title={`Masuk ke Dashboard (${
                isKesbangpolStaffRole(currentUser?.role) ? "Kesbangpol" : "Ormas"
              })`}
              className="whitespace-nowrap inline-flex items-center text-[12.5px] font-medium tracking-[-0.01em] text-white px-4 py-1.5 rounded-full bg-[#C8102E] hover:bg-[#B00E28]"
            >
              Dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="whitespace-nowrap inline-flex items-center text-[12.5px] font-medium tracking-[-0.01em] text-white px-4 py-1.5 rounded-full bg-[#C8102E] hover:bg-[#B00E28]"
            >
              Login
            </Link>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="lg:hidden p-2 rounded-lg text-[#1D1D1F] hover:bg-black/[0.04] shrink-0"
          aria-label="Toggle menu"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {isMobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Menu Dropdown */}
      {isMobileMenuOpen && (
        <div className="lg:hidden bg-white text-[#1D1D1F] border-b border-black/[0.08] px-5 pt-4 pb-6 space-y-2.5 shadow-lg">
          {[
            { id: "beranda", label: "Beranda" },
            { id: "layanan", label: "Layanan" },
            { id: "statistik", label: "Statistik" },
            { id: "daftar-ormas", label: "Daftar Ormas" },
            { id: "kontak", label: "Kontak" },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`block text-[15px] py-1.5 ${
                activeSection === item.id
                  ? "text-[#C8102E] font-semibold"
                  : "text-[#424245] hover:text-[#1D1D1F] font-normal"
              }`}
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3 flex flex-col gap-2 border-t border-black/[0.08]">
            {isUserLoggedIn ? (
              <Link
                href={dashboardHref}
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-full text-center text-[14px] font-medium text-white bg-[#C8102E] hover:bg-[#B00E28] py-2.5 rounded-full"
              >
                Dashboard ({isKesbangpolStaffRole(currentUser?.role) ? "Admin" : "Ormas"})
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full text-center text-[14px] font-medium text-white bg-[#C8102E] hover:bg-[#B00E28] py-2.5 rounded-full"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full text-center text-[14px] font-medium text-[#1D1D1F] py-2.5 rounded-full border border-black/[0.14] hover:bg-[#F5F5F7]"
                >
                  Daftar
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
