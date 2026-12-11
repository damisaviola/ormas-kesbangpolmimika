import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MENOSIDAK KANDA | Badan Kesatuan Bangsa dan Politik Kabupaten Mimika",
  description:
    "Mengoptimalkan pengelolaan data organisasi kemasyarakatan yang lengkap, akurat, mutakhir, aman, dan akuntabel di wilayah Mimika, Papua Tengah.",
  keywords: ["Kesbangpol", "Mimika", "ORMAS", "Registrasi Ormas", "Papua Tengah", "Kesbangpol Mimika"],
  formatDetection: {
    telephone: false,
    date: false,
    address: false,
    email: false,
  },
  icons: {
    icon: "/assets/pic/meno_adapted.png",
    shortcut: "/assets/pic/meno_adapted.png",
    apple: "/assets/pic/meno_adapted.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${inter.variable} font-sans h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">{children}</body>
    </html>
  );
}
