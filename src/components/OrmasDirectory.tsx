"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { OrmasItem } from "@/types/ormas";
import OrmasDetailModal from "@/components/OrmasDetailModal";
import RevealOnScroll from "@/components/animations/RevealOnScroll";
import { exportToCsv, printReportPdf, exportFullOrmasToExcel } from "@/utils/exportUtils";
import { PUBLIC_CONTAINER_CLASS } from "@/lib/menosidak";

interface OrmasDirectoryProps {
  initialData?: OrmasItem[];
  onSelectOrmas?: (ormas: OrmasItem) => void;
}

interface OrmasApiRow {
  id: string;
  nama?: string;
  namaOrmas?: string;
  singkatan?: string;
  jenis?: string;
  jenisOrmas?: string;
  kategori?: string;
  status?: string;
  statusSk?: string;
  noSkt?: string;
  nomorSk?: string;
  ketua?: string;
  ketuaUmum?: string;
  alamatSekretariat?: string;
  alamat?: string;
  distrik?: string;
  tanggalDaftar?: string;
  tanggalBerlaku?: string;
  telepon?: string;
  email?: string;
  kodePos?: string;
  kelurahanDesa?: string;
  kabupaten?: string;
  provinsi?: string;
  nomorAktaNotaris?: string;
  namaNotaris?: string;
  npwpOrmas?: string;
  tanggalTerbitSkt?: string;
  masaBerlakuSkt?: string;
  statusSkt?: string;
  websiteSosmed?: string;
  visiMisi?: string;
  tujuanOrganisasi?: string;
  tanggalPendirian?: string;
}

type SortField = "nama" | "kategori" | "distrik" | "status" | "noSkt";
type SortDirection = "asc" | "desc";

export default function OrmasDirectory({ initialData = [], onSelectOrmas }: OrmasDirectoryProps) {
  const [internalSelectedOrmas, setInternalSelectedOrmas] = useState<OrmasItem | null>(null);
  const [fetchedOrmas, setFetchedOrmas] = useState<OrmasItem[] | null>(null);
  const ormasData = fetchedOrmas ?? initialData;
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("semua");
  const [selectedCategory, setSelectedCategory] = useState<string>("semua");
  const [sortField, setSortField] = useState<SortField>("nama");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage] = useState<number>(10);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showExportMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowExportMenu(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showExportMenu]);

  useEffect(() => {
    let isMounted = true;
    async function loadOrmasFromDatabase() {
      try {
        const res = await fetch("/api/ormas", { cache: "no-store" });
        const json = await res.json();
        if (isMounted && json.success && Array.isArray(json.data) && json.data.length > 0) {
          const rows = json.data as OrmasApiRow[];
          const mapped: OrmasItem[] = rows.map((item) => ({
            id: item.id,
            nama: item.nama || item.namaOrmas || "-",
            singkatan: item.singkatan || "",
            jenis: item.jenis || item.jenisOrmas || "ORMAS",
            kategori: item.kategori || "Sosial & Kemasyarakatan",
            status: item.status === "Resmi" || item.statusSk === "Aktif" ? "Resmi" : "Dalam Proses",
            noSkt: item.noSkt || item.nomorSk || "Dalam Proses",
            ketua: item.ketua || item.ketuaUmum || "-",
            alamat: item.alamatSekretariat || item.alamat || "-",
            distrik: item.distrik || "Mimika Baru",
            tanggalDaftar: item.tanggalDaftar || item.tanggalBerlaku || "-",
            telepon: item.telepon || "-",
            email: item.email || "-",
            kodePos: item.kodePos || "99910",
            alamatSekretariat: item.alamatSekretariat,
            kelurahanDesa: item.kelurahanDesa || "-",
            kabupaten: item.kabupaten || "Kabupaten Mimika",
            provinsi: item.provinsi || "Papua Tengah",
            nomorAktaNotaris: item.nomorAktaNotaris || "-",
            namaNotaris: item.namaNotaris || "-",
            npwpOrmas: item.npwpOrmas || "-",
            tanggalTerbitSkt: item.tanggalTerbitSkt || "-",
            masaBerlakuSkt: item.masaBerlakuSkt || "-",
            statusSkt: item.statusSkt,
            websiteSosmed: item.websiteSosmed || "-",
            visiMisi: item.visiMisi || "-",
            tujuanOrganisasi: item.tujuanOrganisasi || "-",
            tanggalPendirian: item.tanggalPendirian || item.tanggalDaftar || "-",
          }));
          setFetchedOrmas(mapped);
        }
      } catch (err) {
        console.error("Gagal memuat ormas dari database:", err);
      }
    }

    loadOrmasFromDatabase();
    return () => {
      isMounted = false;
    };
  }, []);

  const availableCategories = useMemo(() => {
    const defaultCategories = [
      "Adat & Kesukuan",
      "Kepemudaan",
      "Keagamaan",
      "Sosial & Kemasyarakatan",
      "Seni & Budaya",
    ];
    const fromData = Array.from(new Set(ormasData.map((item) => item.kategori).filter(Boolean)));
    const merged = Array.from(new Set([...defaultCategories, ...fromData]));
    return merged.sort();
  }, [ormasData]);

  const filteredAndSortedOrmas = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    const filtered = ormasData.filter((item) => {
      const matchSearch =
        !query ||
        item.nama.toLowerCase().includes(query) ||
        (item.singkatan && item.singkatan.toLowerCase().includes(query)) ||
        item.noSkt.toLowerCase().includes(query) ||
        item.ketua.toLowerCase().includes(query) ||
        item.distrik.toLowerCase().includes(query);

      const matchStatus =
        selectedStatus === "semua"
          ? true
          : selectedStatus === "resmi"
          ? item.status === "Resmi"
          : item.status === "Dalam Proses";

      const matchCategory =
        selectedCategory === "semua" ? true : item.kategori === selectedCategory;

      return matchSearch && matchStatus && matchCategory;
    });

    return filtered.sort((a, b) => {
      let comparison = 0;
      if (sortField === "nama") comparison = a.nama.localeCompare(b.nama, "id");
      else if (sortField === "kategori") comparison = a.kategori.localeCompare(b.kategori, "id");
      else if (sortField === "distrik") comparison = a.distrik.localeCompare(b.distrik, "id");
      else if (sortField === "status") comparison = a.status.localeCompare(b.status, "id");
      else if (sortField === "noSkt") comparison = a.noSkt.localeCompare(b.noSkt, "id");
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [ormasData, searchQuery, selectedStatus, selectedCategory, sortField, sortDirection]);

  const totalItems = filteredAndSortedOrmas.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedOrmas = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * itemsPerPage;
    return filteredAndSortedOrmas.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredAndSortedOrmas, safeCurrentPage, itemsPerPage]);

  const handleSelectOrmas = (item: OrmasItem) => {
    if (onSelectOrmas) {
      onSelectOrmas(item);
    } else {
      setInternalSelectedOrmas(item);
    }
  };

  const handleSort = (field: SortField) => {
    setCurrentPage(1);
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const handleExportExcel = (type: "all-categories" | "resmi-only" | "proses-only" = "all-categories") => {
    setShowExportMenu(false);
    const timestamp = new Date().toISOString().slice(0, 10);

    if (type === "resmi-only") {
      const resmiList = ormasData.filter((i) => i.status === "Resmi");
      exportFullOrmasToExcel(resmiList, `Data_Full_Ormas_Resmi_Mimika_${timestamp}`);
    } else if (type === "proses-only") {
      const prosesList = ormasData.filter((i) => i.status !== "Resmi");
      exportFullOrmasToExcel(prosesList, `Data_Full_Ormas_Dalam_Proses_Mimika_${timestamp}`);
    } else {
      exportFullOrmasToExcel(ormasData, `Data_Full_Organisasi_Mimika_2_Kategori_${timestamp}`);
    }
  };

  const handleExportCsv = () => {
    setShowExportMenu(false);
    const headers = [
      "No",
      "Nama Organisasi",
      "Singkatan",
      "Kategori Legalitas",
      "Jenis Organisasi",
      "Bidang / Kategori",
      "Nomor Terdaftar",
      "Ketua Umum",
      "Telepon",
      "Email",
      "Distrik",
      "Alamat",
    ];

    const rows = filteredAndSortedOrmas.map((item, idx) => [
      idx + 1,
      item.nama,
      item.singkatan || "-",
      item.status,
      item.jenis,
      item.kategori,
      item.noSkt,
      item.ketua,
      item.telepon || "-",
      item.email || "-",
      item.distrik,
      item.alamat,
    ]);

    const dateStr = new Date().toISOString().slice(0, 10);
    exportToCsv(`Data_Ormas_Mimika_${dateStr}`, headers, rows);
  };

  const handlePrintPdf = () => {
    setShowExportMenu(false);
    const headers = ["No", "Nama Organisasi", "Kategori", "No. Terdaftar", "Distrik", "Status"];
    const rows = filteredAndSortedOrmas.map((item, idx) => [
      idx + 1,
      item.singkatan ? `${item.nama} (${item.singkatan})` : item.nama,
      item.kategori,
      item.noSkt,
      item.distrik,
      item.status,
    ]);

    printReportPdf({
      title: "DIREKTORI ORGANISASI KEMASYARAKATAN RESMI KABUPATEN MIMIKA",
      subtitle: "Basis Data Pelayanan Surat Tanda Terdaftar Bakesbangpol",
      keteranganFilter: `Filter: [${selectedStatus.toUpperCase()}] | Kategori: [${selectedCategory.toUpperCase()}] | Data: Database Terverifikasi`,
      headers,
      rows,
      orientation: "landscape",
    });
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedStatus("semua");
    setSelectedCategory("semua");
    setSortField("nama");
    setSortDirection("asc");
    setCurrentPage(1);
  };

  const hasActiveFilter = Boolean(
    searchQuery || selectedStatus !== "semua" || selectedCategory !== "semua"
  );

  return (
    <section id="daftar-ormas" className="py-16 sm:py-24 bg-[#F5F5F7] flex-1">
      <div className={`${PUBLIC_CONTAINER_CLASS} space-y-6`}>
        {/* Section Header + Single Lightweight Export Trigger */}
        <RevealOnScroll animation="fade-up" duration={450} className="relative z-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[12px] font-medium text-[#0071E3] tracking-[0.01em] mb-1.5">
                Basis Data Publik
              </p>
              <h2 className="text-[28px] sm:text-[34px] font-semibold text-[#1D1D1F] tracking-[-0.032em] leading-[1.12] font-heading">
                Direktori Ormas.
              </h2>
            </div>

            <div ref={exportMenuRef} className="relative self-start sm:self-auto">
              <button
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#FAFAFC] text-[#1D1D1F] text-[13px] font-medium border border-black/[0.08] cursor-pointer"
              >
                <span>Unduh Data</span>
                <svg className="w-3.5 h-3.5 text-[#6E6E73]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-[16px] shadow-lg border border-black/[0.08] py-1.5 z-50 text-[13px] text-[#1D1D1F]">
                  <button
                    onClick={() => handleExportExcel("all-categories")}
                    className="w-full text-left px-4 py-2 hover:bg-[#F5F5F7] flex items-center justify-between cursor-pointer"
                  >
                    <span>Excel Lengkap (2 Kategori)</span>
                    <span className="text-[11px] text-[#0071E3] font-mono">XLS</span>
                  </button>
                  <button
                    onClick={() => handleExportExcel("resmi-only")}
                    className="w-full text-left px-4 py-2 hover:bg-[#F5F5F7] flex items-center justify-between cursor-pointer"
                  >
                    <span>Excel Resmi Saja</span>
                    <span className="text-[11px] text-[#86868B] font-mono">XLS</span>
                  </button>
                  <button
                    onClick={() => handleExportExcel("proses-only")}
                    className="w-full text-left px-4 py-2 hover:bg-[#F5F5F7] flex items-center justify-between cursor-pointer"
                  >
                    <span>Excel Dalam Proses</span>
                    <span className="text-[11px] text-[#86868B] font-mono">XLS</span>
                  </button>
                  <div className="border-t border-black/[0.06] my-1" />
                  <button
                    onClick={handlePrintPdf}
                    className="w-full text-left px-4 py-2 hover:bg-[#F5F5F7] flex items-center justify-between cursor-pointer"
                  >
                    <span>Cetak Laporan</span>
                    <span className="text-[11px] text-[#86868B] font-mono">PDF</span>
                  </button>
                  <button
                    onClick={handleExportCsv}
                    className="w-full text-left px-4 py-2 hover:bg-[#F5F5F7] flex items-center justify-between cursor-pointer"
                  >
                    <span>Unduh Tabel</span>
                    <span className="text-[11px] text-[#86868B] font-mono">CSV</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </RevealOnScroll>

        {/* Unified Apple Table Surface (Toolbar + Table together, zero extra box stack) */}
        <RevealOnScroll animation="fade-up" delay={80} duration={500} threshold={0.05} className="relative z-10">
          <div className="bg-white rounded-[22px] border border-black/[0.06] overflow-hidden">
          {/* Integrated Filter Toolbar */}
          <div className="p-3.5 sm:p-4 border-b border-black/[0.06] grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
            <div className="lg:col-span-6 relative">
              <svg
                className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nama organisasi, singkatan, atau nomor terdaftar..."
                className="w-full pl-9 pr-8 py-2 bg-[#F5F5F7] border border-transparent focus:bg-white focus:border-[#0071E3] rounded-xl text-[13px] text-[#1D1D1F] placeholder-[#86868B] focus:outline-none"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] cursor-pointer"
                  aria-label="Hapus pencarian"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            <div className="lg:col-span-3 flex items-center bg-[#F5F5F7] p-1 rounded-xl">
              {[
                { key: "semua", label: "Semua" },
                { key: "resmi", label: "Resmi" },
                { key: "proses", label: "Proses" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => {
                    setSelectedStatus(tab.key);
                    setCurrentPage(1);
                  }}
                  className={`flex-1 py-1.5 text-center text-[12px] rounded-lg cursor-pointer ${
                    selectedStatus === tab.key
                      ? "bg-white text-[#1D1D1F] font-medium shadow-2xs"
                      : "text-[#6E6E73] hover:text-[#1D1D1F]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="lg:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full py-2 px-3 bg-[#F5F5F7] border border-transparent rounded-xl text-[13px] text-[#1D1D1F] focus:bg-white focus:border-[#0071E3] focus:outline-none cursor-pointer"
              >
                <option value="semua">Semua Kategori</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lightweight Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAFAFC] text-[#86868B] text-[12px] font-medium select-none border-b border-black/[0.06]">
                  <th
                    onClick={() => handleSort("nama")}
                    className="py-3 px-5 sm:px-6 cursor-pointer hover:text-[#1D1D1F]"
                  >
                    Organisasi
                  </th>
                  <th
                    onClick={() => handleSort("kategori")}
                    className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F]"
                  >
                    Kategori
                  </th>
                  <th className="py-3 px-4">Nomor Terdaftar</th>
                  <th
                    onClick={() => handleSort("status")}
                    className="py-3 px-4 cursor-pointer hover:text-[#1D1D1F]"
                  >
                    Status
                  </th>
                  <th className="py-3 px-5 sm:px-6 text-right w-12" aria-label="Detail" />
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] text-[13px] sm:text-[14px]">
                {paginatedOrmas.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-14 text-center text-[#86868B]">
                      <p className="text-[14px] text-[#1D1D1F]">
                        Tidak ada organisasi yang terdaftar atau sesuai filter.
                      </p>
                      {hasActiveFilter && (
                        <button
                          onClick={handleResetFilters}
                          className="mt-2 text-[13px] text-[#0071E3] hover:underline cursor-pointer"
                        >
                          Reset filter
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedOrmas.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => handleSelectOrmas(item)}
                      className="hover:bg-[#F5F5F7] cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 sm:px-6">
                        <div className="font-medium text-[#1D1D1F] group-hover:text-[#0071E3]">
                          {item.nama}
                          {item.singkatan && (
                            <span className="text-[12px] font-normal text-[#86868B] ml-2">
                              {item.singkatan}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-[13px] text-[#6E6E73] whitespace-nowrap">
                        {item.kategori}
                      </td>

                      <td className="py-3.5 px-4 text-[12px] font-mono text-[#6E6E73] whitespace-nowrap">
                        {item.noSkt}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.status === "Resmi" ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-medium text-[#1B7A34] bg-[#34C759]/12">
                            Resmi
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[12px] font-medium text-[#9A5B00] bg-[#FF9F0A]/14">
                            Proses
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">
                        <svg
                          className="w-4 h-4 text-[#C7C7CC] group-hover:text-[#0071E3] inline-block"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                        </svg>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalItems > itemsPerPage && (
            <div className="bg-[#FAFAFC] px-5 sm:px-6 py-3 border-t border-black/[0.06] flex items-center justify-between text-[12px] text-[#6E6E73]">
              <span>
                Halaman {safeCurrentPage} dari {totalPages} ({totalItems} organisasi)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage <= 1}
                  className="px-3 py-1 rounded-full border border-black/[0.08] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage >= totalPages}
                  className="px-3 py-1 rounded-full border border-black/[0.08] bg-white text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
          </div>
        </RevealOnScroll>

        {!onSelectOrmas && (
          <OrmasDetailModal
            ormas={internalSelectedOrmas}
            onClose={() => setInternalSelectedOrmas(null)}
          />
        )}
      </div>
    </section>
  );
}
