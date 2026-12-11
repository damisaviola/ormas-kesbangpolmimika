# Spesifikasi Pengembangan Aplikasi MENOSIDAK KANDA
**Sistem Informasi Pengelolaan Data Organisasi Kemasyarakatan**  
**Instansi:** Badan Kesatuan Bangsa dan Politik (Kesbangpol) Kabupaten Mimika, Papua Tengah  
**Konteks Proyek:** Optimalisasi Pengelolaan Data Organisasi Kemasyarakatan yang Lengkap, Akurat, dan Mutakhir (Aksi Perubahan PKA)

---

## 1. Rekomendasi Fitur Tambahan Sistem

### 1.1 Dashboard Data Ormas
Menampilkan informasi statistik dan status secara otomatis:
- Jumlah seluruh Ormas.
- Ormas terdaftar dan belum terdaftar.
- Ormas aktif dan tidak aktif.
- Ormas berdasarkan bidang kegiatan.
- Ormas berdasarkan distrik.
- Data Ormas yang perlu diperbarui.

### 1.2 Pendaftaran Ormas Online
Pengurus Ormas dapat mengajukan pendaftaran melalui aplikasi dengan mengunggah dokumen:
- Akta pendirian.
- Anggaran Dasar dan Anggaran Rumah Tangga (AD/ART).
- Susunan pengurus.
- Alamat sekretariat.
- Surat Keputusan (SK) kepengurusan.
- Surat keterangan domisili (jika dipersyaratkan).

### 1.3 Verifikasi dan Validasi Data Ormas (Fitur Prioritas)
- Pemeriksaan kelengkapan dokumen.
- Status verifikasi.
- Catatan kekurangan dokumen.
- Persetujuan petugas.
- Riwayat perubahan data (*audit log*).

### 1.4 Database Profil Ormas
Setiap Ormas memiliki profil digital terpusat yang memuat:
- Identitas dan alamat sekretariat.
- Bidang kegiatan.
- Susunan pengurus dan jumlah anggota.
- Dokumen legalitas.
- Riwayat kegiatan.

### 1.5 Pengingat Pemutakhiran Data (Fitur Prioritas)
Sistem mengirimkan notifikasi otomatis kepada petugas apabila:
- Masa kepengurusan mendekati/melewati batas berlaku.
- Alamat sekretariat mengalami perubahan.
- Dokumen persyaratan belum lengkap.
- Data Ormas belum diperbarui dalam periode tertentu.

### 1.6 Monitoring dan Evaluasi Ormas
- Jadwal monitoring.
- Instrumen pemeriksaan lapangan.
- Hasil kunjungan lapangan dan foto dokumentasi.
- Berita acara monitoring.
- Rekomendasi pembinaan.

### 1.7 Laporan Otomatis
Menyediakan rekapitulasi laporan yang dapat diekspor ke format **Excel** dan **PDF**:
- Rekapitulasi Ormas per distrik.
- Ormas berdasarkan jenis dan bidang kegiatan.
- Ormas berdasarkan status legalitas.
- Hasil monitoring dan evaluasi.
- Data Ormas yang belum lengkap.

### 1.8 Peta Sebaran Ormas Kabupaten Mimika
Visualisasi geospasial lokasi sekretariat Ormas berdasarkan distrik dan wilayah untuk mempermudah pemantauan serta perencanaan pembinaan.

### 1.9 Pelayanan dan Pengaduan Ormas
- Permohonan konsultasi.
- Pengaduan permasalahan Ormas.
- Fasilitasi mediasi sengketa.
- Status tindak lanjut pengaduan.
- Riwayat pelayanan.

### 1.10 Keamanan dan Hak Akses Pengguna
Pembagian peran (*Role-Based Access Control*):
1. Admin Aplikasi.
2. Kepala Badan.
3. Kepala Bidang.
4. Operator / Petugas Ormas.
5. Pengurus Ormas.

*Dilengkapi dengan pencatatan riwayat aktivitas pengguna (user activity log) dan pencadangan data (backup).*

---

## 2. Fitur Unggulan & Inovasi Pembeda (Aksi Perubahan PKA)

### 2.1 Lima Fitur Prioritas Utama
| No. | Fitur Unggulan | Manfaat Utama |
| :--- | :--- | :--- |
| 1 | Dashboard Data Ormas | Mengetahui kondisi data secara cepat dan *real-time* |
| 2 | Verifikasi dan Validasi | Menjamin keakuratan dan validitas data |
| 3 | Pemutakhiran Berkala | Menjaga data tetap mutakhir (terbaru) |
| 4 | Monitoring dan Evaluasi | Memudahkan pengawasan aktivitas Ormas |
| 5 | Laporan Otomatis | Mempercepat penyusunan laporan untuk pimpinan |

### 2.2 Tiga Fitur Inovasi Khusus (Pembeda)
1. **Skor Kelengkapan Data Ormas (Rekomendasi Utama):** Kalkulasi otomatis persentase kelengkapan dokumen setiap Ormas sebagai indikator terukur keberhasilan aksi perubahan.
2. **QR Code Profil Ormas:** Pembuatan kode QR unik untuk setiap Ormas terverifikasi guna mengakses profil digital sesuai hak akses.
3. **Riwayat Pembinaan Ormas:** Pencatatan kronologis kegiatan pembinaan, konsultasi, mediasi, monitoring, dan tindak lanjut per Ormas.

---

## 3. Arsitektur Antarmuka & Struktur Menu

### 3.1 Konsep Widget Dashboard Utama
- **Header:** BADAN KESATUAN BANGSA DAN POLITIK KABUPATEN MIMIKA — *MENOSIDAK KANDA (Sistem Informasi Data Organisasi Kemasyarakatan)*
- **Kartu Statistik (KPI Cards):**
  - Total Ormas
  - Data Terverifikasi
  - Data Belum Lengkap
  - Perlu Pemutakhiran

### 3.2 Struktur Menu Utama Aplikasi
- Dashboard
- Data Organisasi Kemasyarakatan
- Pendaftaran Ormas
- Verifikasi dan Validasi
- Pemutakhiran Data
- Peta Sebaran Ormas
- Monitoring dan Evaluasi
- Pembinaan Ormas
- **CETAK DOKUMEN DAN LAPORAN (Modul Baru)**
  - Cetak Profil Ormas
  - Cetak Rekapitulasi Ormas
  - Cetak Kartu Identitas Ormas
  - Cetak Verifikasi dan Validasi
  - Cetak Laporan Monitoring
  - Cetak Surat Keterangan
  - Cetak Laporan Statistik
  - Cetak Riwayat Pembinaan
- Pengaturan dan Hak Akses

---

## 4. Spesifikasi Teknis Modul Baru: Cetak dan Ekspor Dokumen Otomatis

### 4.1 Rincian 8 Jenis Dokumen Cetak
1. **Cetak Profil Ormas (Prioritas 1)**
   - **Data:** Nama organisasi, nomor & tanggal pendirian, alamat sekretariat, distrik & kampung/kelurahan, nama ketua & sekretaris, kontak (telepon/email), bidang kegiatan, status pendaftaran, dokumen legalitas, tanggal pemutakhiran terakhir.
   - **Output:** PDF.
2. **Cetak Rekapitulasi Data Ormas**
   - **Data:** Nomor urut, nama Ormas, alamat, distrik, nama ketua, bidang organisasi, status pendaftaran, status kelengkapan dokumen.
   - **Filter:** Seluruh Kabupaten Mimika, per distrik, per bidang, per status pendaftaran, per tahun/periode pendaftaran.
   - **Output:** PDF dan Excel.
3. **Cetak Kartu Identitas Ormas**
   - **Data:** Logo instansi, nama Ormas, nomor identitas internal, alamat sekretariat, status verifikasi, QR Code profil digital.
   - **Catatan Sistem:** Merupakan kartu identitas internal sistem, bukan pengganti Surat Keterangan Terdaftar (SKT) atau dokumen legalitas resmi negara.
4. **Cetak Hasil Verifikasi dan Validasi**
   - **Data:** Identitas Ormas, checklist dokumen persyaratan, status (lengkap/belum lengkap), catatan pemeriksa, tanggal verifikasi, nama petugas, persetujuan pejabat berwenang.
   - **Output:** Lembar checklist dan Berita Acara Verifikasi (PDF).
5. **Cetak Laporan Monitoring Ormas**
   - **Data:** Nama Ormas, tanggal & lokasi monitoring, tim monitoring, kondisi organisasi & kepengurusan, aktivitas, temuan masalah, foto dokumentasi, rekomendasi tindak lanjut.
   - **Output:** PDF.
6. **Cetak Surat Keterangan Terdaftar (SKT / Pencatatan)**
   - **Data:** Kop surat resmi instansi, nomor surat otomatis, identitas Ormas, nomor registrasi, dasar penerbitan, tanggal terbit, pejabat penandatangan.
   - **Aturan Bisnis (Validasi Ketat):** Sistem hanya boleh mengizinkan pencetakan jika kewenangan dan syarat legalitas terpenuhi sesuai regulasi. Status pendaftaran biasa tidak boleh otomatis menghasilkan SKT.
7. **Cetak Laporan Statistik Ormas**
   - **Data:** Total Ormas, distribusi per distrik, distribusi per bidang, rasio aktif/tidak aktif, rasio kelengkapan dokumen, grafik tren tahunan.
   - **Output:** PDF dan Excel.
8. **Cetak Riwayat Pembinaan Ormas**
   - **Data:** Nama organisasi, jenis kegiatan, tanggal & tempat, materi pembinaan, petugas/narasumber, hasil kegiatan, rekomendasi tindak lanjut.
   - **Output:** Laporan per Ormas dan rekapitulasi keseluruhan (PDF/Excel).

### 4.2 Alur Kerja (*Workflow*) Modul Cetak
```text
[Pengguna Login (Admin/Kabid/Operator)] 
       │
       ▼
[Pilih Menu: Cetak Dokumen dan Laporan]
       │
       ▼
[Pilih Jenis Dokumen (1 dari 8 Template)]
       │
       ▼
[Terapkan Filter Data (Distrik / Nama / Status / Periode)]
       │
       ▼
[Pratinjau Dokumen (Preview Layout & Data)]
       │
       ▼
[Pilih Format Keluaran: PDF / Excel (XLSX) / Cetak Langsung (Browser Print)]
       │
       ▼
[Dokumen Dihasilkan & Tercatat di Log Audit (log_cetak)]
```

### 4.3 Kebutuhan Teknis & Infrastruktur
| Komponen | Spesifikasi Teknis |
| :--- | :--- |
| **Sumber Data** | Database MENOSIDAK KANDA eksisting (tanpa migrasi ulang/pendataan ulang) |
| **Arsitektur** | *Enhancement* / penambahan modul pada sistem *existing* (menyesuaikan stack teknologi saat ini) |
| **Format PDF** | Ukuran A4 (dokumen resmi) dan ukuran kartu standar (ID Card) |
| **Format Excel** | `.xlsx` dengan header kolom terstruktur, auto-filter, dan baris rekapitulasi |
| **Cetak Langsung** | CSS Print Media Query / *Browser native print dialog* |
| **Kop Surat** | Header resmi Pemerintah Kabupaten Mimika & Badan Kesbangpol |
| **Penomoran** | *Auto-numbering* sesuai format tata naskah dinas per jenis dokumen |
| **Keamanan & Audit** | Validasi RBAC, watermark "BELUM DIVERIFIKASI" jika status belum valid, pembatasan eksposur NIK/data sensitif pada QR publik, dan pencatatan di tabel `log_cetak` |

### 4.4 Rancangan Konseptual Skema Database Pendukung
*Catatan: Gunakan tabel eksisting jika sudah tersedia, atau tambahkan relasi berikut jika belum ada.*
- `ormas`: Data master identitas dan profil Ormas.
- `pengurus_ormas`: Data struktur kepengurusan organisasi.
- `dokumen_ormas`: Metadata dan file dokumen persyaratan/legalitas.
- `verifikasi_ormas`: Log pemeriksaan kelengkapan dan status validasi.
- `monitoring_ormas`: Data hasil kunjungan lapangan dan dokumentasi.
- `pembinaan_ormas`: Catatan riwayat pembinaan, konsultasi, dan mediasi.
- `users`: Manajemen akun dan peran (*role*).
- `log_cetak`: *Audit trail* pencetakan dokumen (user_id, jenis_dokumen, ormas_id, timestamp, format).

---

## 5. Rencana Implementasi & Indikator Keberhasilan

### 5.1 Pemetaan Tahapan Aksi Perubahan PKA
| Tahapan | Kegiatan Utama | Output |
| :--- | :--- | :--- |
| **Jangka Pendek** | Pembentukan tim efektif | SK Tim Efektif |
| **Jangka Pendek** | Penyusunan format database | Format standar data Ormas |
| **Jangka Pendek** | Penginputan dan verifikasi data | Database Ormas tervalidasi |
| **Jangka Pendek** | Pengembangan dashboard & modul cetak | Dashboard & Modul Cetak MENOSIDAK KANDA |
| **Jangka Menengah** | Pemutakhiran data berkala | Data Ormas mutakhir |
| **Jangka Menengah** | Monitoring dan evaluasi | Laporan monitoring berkala |
| **Jangka Panjang** | Integrasi sistem informasi | Ekosistem data Ormas berkelanjutan |

### 5.2 Tahapan Teknis Pengembangan Modul Cetak
1. Identifikasi arsitektur aplikasi dan skema database eksisting.
2. Desain UI menu dan *layout* 8 template dokumen cetak.
3. Pengembangan *engine* generator PDF & fitur pratinjau.
4. Pengembangan *engine* ekspor Excel (`.xlsx`) dan filter dinamis.
5. Pengembangan generator Kartu Identitas dan endpoint verifikasi QR Code.
6. Pengujian fungsional dan keamanan (*User Acceptance Testing* / UAT).
7. Sosialisasi penggunaan kepada operator dan pejabat struktural.
8. Implementasi penuh (*go-live*) dan evaluasi berkala.

### 5.3 Indikator Keberhasilan (Target)
1. Tersedia 8 jenis template dokumen cetak otomatis.
2. Fitur ekspor PDF berfungsi 100%.
3. Fitur ekspor Excel (`.xlsx`) berfungsi 100%.
4. Fitur pratinjau (*print preview*) tersedia sebelum unduh/cetak.
5. Filter multi-kriteria (distrik, status, bidang, tahun) berfungsi akurat.
6. Sistem mencatat seluruh riwayat pencetakan (*audit trail*).
7. 100% fitur lolos pengujian teknis.
8. Terlaksananya sosialisasi kepada seluruh admin/operator.

---

## 6. Kebutuhan Klarifikasi Sistem Eksisting (Konteks untuk Agentic AI / Developer)
Sebelum mengeksekusi penulisan kode modul tambahan, sistem atau pengembang perlu mengonfirmasi parameter lingkungan berikut dari pengguna:
1. **Platform Eksisting:** Web-based, Desktop, Android, atau Hybrid (Web + Android)?
2. **Tech Stack:** Framework/bahasa yang digunakan (misal: Laravel/PHP, CodeIgniter/PHP, Python/Django, Node.js, dll.) dan jenis DBMS (MySQL, PostgreSQL, dll.)?
3. **Status Fitur Cetak Saat Ini:** Belum ada sama sekali, sebagian sudah ada, atau hanya mendukung ekspor Excel?
4. **Tingkat Akses:** Akses penuh ke *source code* dan database melalui tim programmer internal/eksternal.