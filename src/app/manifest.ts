import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MENOSIDAK KANDA — Bakesbangpol Kabupaten Mimika",
    short_name: "MENOSIDAK KANDA",
    description:
      "Sistem Informasi Pengelolaan Data Organisasi Kemasyarakatan Badan Kesatuan Bangsa dan Politik Kabupaten Mimika, Papua Tengah.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#C8102E",
    lang: "id",
    icons: [
      {
        src: "/assets/pic/meno_adapted.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
