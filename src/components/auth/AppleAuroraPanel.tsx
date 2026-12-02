"use client";

import React, { useEffect, useRef } from "react";

interface AppleAuroraPanelProps {
  children?: React.ReactNode;
  className?: string;
}

/**
 * Ultra-lightweight Apple-style Aurora panel with continuous compositor-only
 * wave animations and responsive cursor parallax + kinetic prism refraction.
 * Avoids <canvas> bitmap churn and CSS filter: blur() to keep RAM/CPU low.
 */
export default function AppleAuroraPanel({
  children,
  className = "",
}: AppleAuroraPanelProps) {
  const containerRef = useRef<HTMLElement>(null);
  const parallaxPrimaryRef = useRef<HTMLDivElement>(null);
  const parallaxSecondaryRef = useRef<HTMLDivElement>(null);
  const parallaxWaveRef = useRef<HTMLDivElement>(null);
  const cursorPrismRef = useRef<HTMLDivElement>(null);

  const rafIdRef = useRef<number>(0);
  const lastPointerRef = useRef<{ clientX: number; clientY: number }>({
    clientX: 0,
    clientY: 0,
  });

  useEffect(() => {
    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const schedulePointerUpdate = (clientX: number, clientY: number) => {
    lastPointerRef.current.clientX = clientX;
    lastPointerRef.current.clientY = clientY;

    if (rafIdRef.current) return;

    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = 0;

      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const localX = lastPointerRef.current.clientX - rect.left;
      const localY = lastPointerRef.current.clientY - rect.top;

      // Normalized offset in -0.5 .. 0.5 for multi-depth parallax
      const nx = Math.min(0.5, Math.max(-0.5, localX / rect.width - 0.5));
      const ny = Math.min(0.5, Math.max(-0.5, localY / rect.height - 0.5));

      if (cursorPrismRef.current) {
        const angle = (-24 + nx * 18 + ny * 8).toFixed(1);
        const swell = (1.08 - Math.hypot(nx, ny) * 0.16).toFixed(3);
        cursorPrismRef.current.style.transform = `translate3d(${(localX - 220).toFixed(1)}px, ${(localY - 150).toFixed(1)}px, 0) rotate(${angle}deg) scale(${swell})`;
        cursorPrismRef.current.style.opacity = "1";
      }

      if (parallaxPrimaryRef.current) {
        parallaxPrimaryRef.current.style.transform = `translate3d(${(nx * 24).toFixed(1)}px, ${(ny * 18).toFixed(1)}px, 0)`;
      }

      if (parallaxSecondaryRef.current) {
        parallaxSecondaryRef.current.style.transform = `translate3d(${(-nx * 20).toFixed(1)}px, ${(-ny * 14).toFixed(1)}px, 0)`;
      }

      if (parallaxWaveRef.current) {
        parallaxWaveRef.current.style.transform = `translate3d(${(nx * 32).toFixed(1)}px, ${(ny * 22).toFixed(1)}px, 0) skewY(${(nx * -2.2).toFixed(2)}deg)`;
      }
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    schedulePointerUpdate(e.clientX, e.clientY);
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLElement>) => {
    schedulePointerUpdate(e.clientX, e.clientY);
  };

  const handlePointerLeave = () => {
    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = 0;
    }

    if (cursorPrismRef.current) {
      cursorPrismRef.current.style.opacity = "0";
    }
    if (parallaxPrimaryRef.current) {
      parallaxPrimaryRef.current.style.transform = "translate3d(0px, 0px, 0)";
    }
    if (parallaxSecondaryRef.current) {
      parallaxSecondaryRef.current.style.transform = "translate3d(0px, 0px, 0)";
    }
    if (parallaxWaveRef.current) {
      parallaxWaveRef.current.style.transform = "translate3d(0px, 0px, 0) skewY(0deg)";
    }
  };

  return (
    <aside
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className={`relative isolate flex-col overflow-hidden bg-[#050814] ${className}`}
    >
      {/* Deep nocturnal Apple sky gradient */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(155deg, #050814 0%, #091228 52%, #040712 100%)",
        }}
      />

      {/* Depth Layer 1: Flowing Sapphire & Cerulean Aurora Wave (compositor-only) */}
      <div
        ref={parallaxPrimaryRef}
        aria-hidden="true"
        className="absolute -inset-8 pointer-events-none transition-transform duration-500 ease-out motion-reduce:transition-none"
      >
        <div
          className="w-full h-full aurora-wave-a"
          style={{
            background:
              "radial-gradient(ellipse 42% 20% at 48% 48%, rgba(10, 132, 255, 0.5) 0%, rgba(0, 113, 227, 0.24) 48%, rgba(0, 113, 227, 0.05) 78%, rgba(0, 113, 227, 0) 100%), radial-gradient(ellipse 36% 17% at 58% 55%, rgba(56, 189, 248, 0.38) 0%, rgba(45, 212, 191, 0.14) 50%, rgba(45, 212, 191, 0) 100%)",
          }}
        />
      </div>

      {/* Depth Layer 2: Flowing Indigo & Teal Counter Aurora Wave */}
      <div
        ref={parallaxSecondaryRef}
        aria-hidden="true"
        className="absolute -inset-8 pointer-events-none transition-transform duration-500 ease-out motion-reduce:transition-none"
      >
        <div
          className="w-full h-full aurora-wave-b"
          style={{
            background:
              "radial-gradient(ellipse 42% 20% at 52% 42%, rgba(94, 92, 230, 0.42) 0%, rgba(129, 140, 248, 0.18) 48%, rgba(129, 140, 248, 0.04) 78%, rgba(129, 140, 248, 0) 100%), radial-gradient(ellipse 38% 17% at 44% 62%, rgba(45, 212, 191, 0.28) 0%, rgba(56, 189, 248, 0.12) 50%, rgba(56, 189, 248, 0) 100%)",
          }}
        />
      </div>

      {/* Depth Layer 3: Crisp Vector Silk Wave Curves with Dynamic Skew & Drift */}
      <div
        ref={parallaxWaveRef}
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-transform duration-500 ease-out motion-reduce:transition-none"
      >
        <svg
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          className="w-[116%] h-full -ml-[8%] opacity-45 aurora-sine-slide"
        >
          <defs>
            <linearGradient id="appleWaveGradA" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="rgba(56, 189, 248, 0)" />
              <stop offset="30%" stopColor="rgba(125, 211, 252, 0.55)" />
              <stop offset="68%" stopColor="rgba(165, 180, 252, 0.45)" />
              <stop offset="100%" stopColor="rgba(45, 212, 191, 0)" />
            </linearGradient>
            <linearGradient id="appleWaveGradB" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="rgba(10, 132, 255, 0)" />
              <stop offset="40%" stopColor="rgba(56, 189, 248, 0.45)" />
              <stop offset="75%" stopColor="rgba(45, 212, 191, 0.35)" />
              <stop offset="100%" stopColor="rgba(94, 92, 230, 0)" />
            </linearGradient>
          </defs>
          <path
            d="M -60 470 C 220 340, 480 560, 760 410 C 980 290, 1140 360, 1260 280"
            fill="none"
            stroke="url(#appleWaveGradA)"
            strokeWidth="1.5"
          />
          <path
            d="M -60 520 C 260 390, 520 600, 820 445 C 1020 340, 1150 405, 1260 330"
            fill="none"
            stroke="url(#appleWaveGradB)"
            strokeWidth="1.25"
          />
          <path
            d="M -60 420 C 200 300, 450 510, 720 375 C 940 265, 1120 325, 1260 245"
            fill="none"
            stroke="url(#appleWaveGradB)"
            strokeWidth="1"
            strokeOpacity="0.7"
          />
        </svg>
      </div>

      {/* Interactive Kinetic Aurora Prism (angled light refraction following cursor) */}
      <div
        ref={cursorPrismRef}
        aria-hidden="true"
        className="absolute top-0 left-0 w-[440px] h-[300px] pointer-events-none opacity-0 mix-blend-screen transition-opacity duration-300 ease-out motion-reduce:hidden"
        style={{
          transform: "translate3d(0px, 0px, 0) rotate(-24deg)",
          background:
            "radial-gradient(closest-side at center, rgba(186, 230, 253, 0.32) 0%, rgba(56, 189, 248, 0.22) 32%, rgba(10, 132, 255, 0.14) 56%, rgba(94, 92, 230, 0.06) 78%, rgba(0, 0, 0, 0) 100%)",
        }}
      />

      {/* Subtle atmospheric contrast vignette so white typography remains crisp */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#050814]/50 via-[#050814]/10 to-[#050814]/60"
      />

      {/* Foreground Content */}
      <div className="relative z-10 w-full flex-1 flex flex-col justify-between">
        {children}
      </div>
    </aside>
  );
}
