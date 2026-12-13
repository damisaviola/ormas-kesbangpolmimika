'use client';

import React, { useEffect, useState } from 'react';

interface ContactState {
  alamatKantor: string;
  teleponKontak: string;
  emailLayanan: string;
  jamLayanan: string;
}

export default function DynamicFooterContact() {
  const [contact, setContact] = useState<ContactState>({
    alamatKantor: 'Kantor Bakesbangpol Kabupaten Mimika, Papua Tengah',
    teleponKontak: '',
    emailLayanan: 'kesbangpol@mimikakab.go.id',
    jamLayanan: 'Senin–Jumat, 08.00–16.00 WIT',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/pengaturan', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success && json.data) {
          setContact({
            alamatKantor:
              json.data.alamatKantor || 'Kantor Bakesbangpol Kabupaten Mimika, Papua Tengah',
            teleponKontak: json.data.teleponKontak || '',
            emailLayanan: json.data.emailLayanan || 'kesbangpol@mimikakab.go.id',
            jamLayanan: json.data.jamLayanan || 'Senin–Jumat, 08.00–16.00 WIT',
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-1 text-[12.5px] md:text-right">
      <p className="text-[12px] font-semibold text-[#1D1D1F] tracking-[-0.01em]">
        Kontak resmi &amp; Layanan
      </p>
      <p className="text-[#424245]">{contact.alamatKantor}</p>
      <p className="text-[#86868B]">
        {contact.teleponKontak
          ? `Telepon: ${contact.teleponKontak}`
          : 'Nomor telepon dapat dikonfigurasi melalui pengaturan aplikasi.'}
      </p>
      <p className="flex flex-wrap md:justify-end items-center gap-x-2.5 gap-y-0.5">
        <span>
          Email:{' '}
          <a
            href={`mailto:${contact.emailLayanan}`}
            className="text-[#0071E3] hover:underline font-medium"
          >
            {contact.emailLayanan}
          </a>
        </span>
        <span className="text-black/20" aria-hidden="true">
          &middot;
        </span>
        <span className="text-[#86868B]">{contact.jamLayanan}</span>
      </p>
    </div>
  );
}
