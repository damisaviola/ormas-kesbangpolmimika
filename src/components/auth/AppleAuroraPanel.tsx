"use client";

import React, { useEffect, useRef } from "react";

interface AppleAuroraPanelProps {
  children?: React.ReactNode;
  className?: string;
}

/**
 * Lightweight, zero-blur GPU-composited Apple-style aurora panel.
 * Uses pre-feathered elliptical radial gradients instead of CSS filter: blur()
 * or continuous 60fps canvas redraws to keep RAM and CPU/GPU usage minimal.
 */
export default function AppleAuroraPanel({
  children,
  className = "",
}: AppleAuroraPanelProps) {
  const containerRef = useRef<HTMLElement>(null);
  const layerPrimaryRef = useRef<HTMLDivElement>(null);
  const layerSecondaryRef = useRef<HTMLDivElement>(null);
  const cursorGlowRef = useRef<HTMLDivElement>(null);

  const rafIdRef = useRef<number>(0);
  const pointerPosRef = useRef<{ clientX: number; clientY: number }>({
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
    pointerPosRef.current.clientX = clientX;
    pointerPosRef.current.clientY = clientY;

    if (rafIdRef.current) return;

    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = 0;

      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const localX = pointerPosRef.current.clientX - rect.left;
      const localY = pointerPosRef.current.clientY - rect.top;

      // Normalized offset in -0.5 .. 0.5 for subtle parallax sway
      const nx = Math.min(0.5, Math.max(-0.5, localX / rect.width - 0.5));
      const ny = Math.min(0.5, Math.max(-0.5, localY / rect.height - 0.5));

      if (cursorGlowRef.current) {
        cursorGlowRef.current.style.transform = `translate3d(${(localX - 190).toFixed(1)}px, ${(localY - 190).toFixed(1)}px, 0)`;
        cursorGlowRef.current.style.opacity = "1";
      }

      if (layerPrimaryRef.current) {
        layerPrimaryRef.current.style.transform = `translate3d(${(nx * 24).toFixed(1)}px, ${(ny * 16).toFixed(1)}px, 0) rotate(-24deg)`;
      }

      if (layerSecondaryRef.current) {
        layerSecondaryRef.current.style.transform = `translate3d(${(-nx * 20).toFixed(1)}px, ${(-ny * 14).toFixed(1)}px, 0) rotate(16deg)`;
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

    if (cursorGlowRef.current) {
      cursorGlowRef.current.style.opacity = "0";
    }

    if (layerPrimaryRef.current) {
      layerPrimaryRef.current.style.transform = "translate3d(0px, 0px, 0) rotate(-24deg)";
    }

    if (layerSecondaryRef.current) {
      layerSecondaryRef.current.style.transform = "translate3d(0px, 0px, 0) rotate(16deg)";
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
      {/* Deep nocturnal sky gradient */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(155deg, #050814 0%, #091228 52%, #040712 100%)",
        }}
      />

      {/* Primary Apple Sapphire & Cyan Silk Aurora Ribbon (pre-feathered, 0px blur) */}
      <div
        ref={layerPrimaryRef}
        aria-hidden="true"
        className="absolute -inset-6 pointer-events-none transition-transform duration-500 ease-out motion-reduce:transition-none"
        style={{
          transform: "translate3d(0px, 0px, 0) rotate(-24deg)",
          background:
            "radial-gradient(ellipse 44% 22% at 48% 48%, rgba(10, 132, 255, 0.5) 0%, rgba(0, 113, 227, 0.24) 48%, rgba(0, 113, 227, 0.06) 78%, rgba(0, 113, 227, 0) 100%), radial-gradient(ellipse 38% 18% at 58% 54%, rgba(56, 189, 248, 0.38) 0%, rgba(45, 212, 191, 0.14) 50%, rgba(45, 212, 191, 0) 100%)",
        }}
      />

      {/* Secondary Indigo & Mint Counter-Veil (pre-feathered, 0px blur) */}
      <div
        ref={layerSecondaryRef}
        aria-hidden="true"
        className="absolute -inset-6 pointer-events-none transition-transform duration-500 ease-out motion-reduce:transition-none"
        style={{
          transform: "translate3d(0px, 0px, 0) rotate(16deg)",
          background:
            "radial-gradient(ellipse 44% 22% at 52% 42%, rgba(94, 92, 230, 0.42) 0%, rgba(129, 140, 248, 0.18) 48%, rgba(129, 140, 248, 0.04) 78%, rgba(129, 140, 248, 0) 100%), radial-gradient(ellipse 40% 18% at 44% 62%, rgba(45, 212, 191, 0.28) 0%, rgba(56, 189, 248, 0.12) 50%, rgba(56, 189, 248, 0) 100%)",
        }}
      />

      {/* Interactive Cursor Prism Shimmer (moves only while hovering) */}
      <div
        ref={cursorGlowRef}
        aria-hidden="true"
        className="absolute top-0 left-0 w-[380px] h-[380px] pointer-events-none opacity-0 mix-blend-screen transition-opacity duration-300 ease-out motion-reduce:hidden"
        style={{
          transform: "translate3d(0px, 0px, 0)",
          background:
            "radial-gradient(closest-side at center, rgba(125, 211, 252, 0.34) 0%, rgba(10, 132, 255, 0.2) 38%, rgba(94, 92, 230, 0.08) 68%, rgba(0, 0, 0, 0) 100%)",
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
