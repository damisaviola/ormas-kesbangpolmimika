'use client';

import React, { useEffect, useState } from 'react';
import { generateQrDataUrl } from '@/lib/qrHelper';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  alt?: string;
  className?: string;
}

/**
 * Komponen pratinjau QR Code bersih untuk profil Ormas dan kartu identitas.
 */
export default function QrCodeSvg({
  value,
  size = 136,
  alt = 'QR Code Verifikasi Ormas',
  className = '',
}: QrCodeSvgProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    generateQrDataUrl(value, size * 2).then((url) => {
      if (active) setDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-xl bg-[#F5F5F7] dark:bg-white/[0.06] animate-pulse ${className}`}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      width={size}
      height={size}
      alt={alt}
      className={`rounded-xl bg-white p-1.5 border border-black/[0.06] ${className}`}
    />
  );
}
