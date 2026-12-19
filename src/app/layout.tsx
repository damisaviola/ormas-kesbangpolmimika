import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const SITE_URL = "https://menosidak-kesbangpolmimika.id";
const SITE_TITLE = "MENOSIDAK KANDA | Badan Kesatuan Bangsa dan Politik Kabupaten Mimika";
const SITE_DESCRIPTION =
  "Sistem Informasi Pengelolaan Data Organisasi Kemasyarakatan (Ormas) resmi Badan Kesatuan Bangsa dan Politik Kabupaten Mimika, Papua Tengah — pendaftaran, verifikasi SKT, direktori, dan pelaporan kegiatan Ormas.";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#C8102E",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: "%s | MENOSIDAK KANDA",
  },
  description: SITE_DESCRIPTION,
  applicationName: "MENOSIDAK KANDA",
  authors: [
    {
      name: "Badan Kesatuan Bangsa dan Politik Kabupaten Mimika",
      url: SITE_URL,
    },
  ],
  creator: "Badan Kesatuan Bangsa dan Politik Kabupaten Mimika",
  publisher: "Pemerintah Kabupaten Mimika",
  category: "government",
  keywords: [
    "MENOSIDAK KANDA",
    "Kesbangpol Mimika",
    "Bakesbangpol Kabupaten Mimika",
    "ORMAS Mimika",
    "Daftar Ormas Mimika",
    "Pendaftaran Ormas Mimika",
    "SKT Ormas Mimika",
    "Organisasi Kemasyarakatan Papua Tengah",
    "Timika",
    "Kabupaten Mimika",
    "Papua Tengah",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: SITE_URL,
    siteName: "MENOSIDAK KANDA — Bakesbangpol Kabupaten Mimika",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/assets/pic/pemda.jpeg",
        width: 1200,
        height: 630,
        alt: "Kantor Pusat Pemerintahan Kabupaten Mimika — MENOSIDAK KANDA",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/assets/pic/pemda.jpeg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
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
  const rawGaId = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "G-JTDNT4KMZW").trim();
  const gaMeasurementId = /^G-[A-Z0-9]+$/i.test(rawGaId) ? rawGaId : "";

  return (
    <html
      lang="id"
      className={`${inter.variable} font-sans h-full antialiased scroll-smooth`}
    >
      <head>
        {gaMeasurementId ? (
          <>
            <script
              async
              src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${gaMeasurementId}');`,
              }}
            />
          </>
        ) : null}
      </head>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">
        {gaMeasurementId ? <GoogleAnalytics measurementId={gaMeasurementId} /> : null}
        {children}
      </body>
    </html>
  );
}
