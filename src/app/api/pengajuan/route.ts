import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getServerSession } from '@/lib/session';
import { calculateUnifiedOrganisasiProgress } from '@/lib/menosidak';
import {
  readJsonBody,
  validateCreatePengajuanInput,
  validateUpdatePengajuanStatusInput,
  validationErrorResponse,
} from '@/lib/validation';

// GET: Mengambil data pengajuan dari database MySQL (difilter ketat sesuai akun pemohon bila bukan petugas)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const session = await getServerSession();
    const emailParam = searchParams.get('email');
    const userIdParam = searchParams.get('userId');

    const effectiveUserId =
      session?.userType === 'ormas' ? session.id : userIdParam || null;
    const effectiveEmail =
      session?.userType === 'ormas'
        ? session.email.toLowerCase().trim()
        : emailParam
        ? emailParam.toLowerCase().trim()
        : null;

    let whereClause: Prisma.PengajuanWhereInput = {};
    if (effectiveUserId && effectiveEmail) {
      whereClause = {
        OR: [
          { ormas: { userId: effectiveUserId } },
          { ormas: { emailResmi: effectiveEmail } },
          { ormas: { user: { email: effectiveEmail } } },
          { ormas: { user: { id: effectiveUserId } } },
        ],
      };
    } else if (effectiveEmail) {
      whereClause = {
        OR: [
          { ormas: { emailResmi: effectiveEmail } },
          { ormas: { user: { email: effectiveEmail } } },
        ],
      };
    } else if (effectiveUserId) {
      whereClause = {
        OR: [
          { ormas: { userId: effectiveUserId } },
          { ormas: { user: { id: effectiveUserId } } },
        ],
      };
    }

    const pengajuanList = await prisma.pengajuan.findMany({
      where: whereClause,
      include: {
        ormas: {
          include: {
            pengurus: true,
            dokumen: true,
            user: {
              select: {
                id: true,
                nama: true,
                email: true,
                role: true,
              },
            },
          },
        },
        riwayatVerifikasi: {
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = pengajuanList.map((item) => {
      const ketuaPengurus =
        item.ormas.pengurus.find((p) => p.jabatan === 'Ketua Umum' || p.jabatan === 'Ketua') ||
        item.ormas.pengurus[0];
      const ketua = ketuaPengurus?.nama || '-';

      const cleanDistrik = item.ormas.distrik || 'Mimika Baru';
      const rawAlamat = (item.ormas.alamatSekretariat || '').trim();
      const fullAddress = rawAlamat
        ? rawAlamat.toLowerCase().includes('distrik')
          ? rawAlamat
          : `${rawAlamat}, Distrik ${cleanDistrik}`
        : `Distrik ${cleanDistrik}`;

      const pemohonEmail = item.ormas.emailResmi || item.ormas.user?.email || undefined;
      const uploadedDocsOnly = (item.ormas.dokumen || []).filter(
        (d) => d.statusUnggah && d.statusUnggah !== 'belum_unggah'
      );
      const progress = calculateUnifiedOrganisasiProgress({
        namaOrmas: item.ormas.namaOrmas,
        singkatan: item.ormas.singkatan,
        jenisOrmas: item.ormas.jenisOrmas,
        alamatSekretariat: item.ormas.alamatSekretariat,
        kodePos: item.ormas.kodePos,
        telepon: item.ormas.teleponKantor,
        dokumen: item.ormas.dokumen,
        pengurus: item.ormas.pengurus,
        totalPengurus: item.ormas.pengurus ? item.ormas.pengurus.length : 0,
      });

      return {
        id: item.id,
        nomorRegistrasi: item.nomorRegistrasi || item.nomorTiket,
        nomorTiket: item.nomorTiket,
        ormasId: item.ormas.id,
        namaOrmas: item.ormas.namaOrmas,
        singkatan: item.ormas.singkatan || undefined,
        jenisOrmas: item.ormas.jenisOrmas,
        ketuaUmum: ketua,
        pendaftar: item.ormas.user?.nama || (ketua !== '-' ? ketua : item.ormas.namaOrmas),
        pendaftarEmail: pemohonEmail,
        alamat: fullAddress,
        alamatSekretariat: rawAlamat,
        distrik: cleanDistrik,
        kodePos: item.ormas.kodePos || '',
        telepon: item.ormas.teleponKantor || '',
        email: pemohonEmail,
        userId: item.ormas.userId || item.ormas.user?.id || undefined,
        kategori: item.ormas.kategori || undefined,
        tanggalPengajuan: new Date(item.tanggalPengajuan).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        tanggalPengajuanRaw: item.tanggalPengajuan,
        tahapanAktif: item.tahapanAktif,
        totalDokumen: progress.dokumenUploaded,
        totalSurat: progress.suratUploaded,
        totalAnggota: item.ormas.pengurus ? item.ormas.pengurus.length : 0,
        kelengkapanPersen: progress.percentage,
        kelengkapanCompleted: progress.completed,
        kelengkapanTotal: progress.total,
        dokumenList: uploadedDocsOnly.map((d) => ({
          id: d.id,
          namaDokumen: d.namaDokumen,
          statusUnggah: d.statusUnggah,
          namaFile: d.namaFile,
          fileUrl: d.fileUrl,
          format: d.format,
          deskripsi: d.deskripsi,
          catatanVerifikator: d.catatanVerifikator,
          tanggalUnggah: d.tanggalUnggah ? d.tanggalUnggah.toISOString() : null,
        })),
        status: item.status,
        catatan: item.catatanVerifikator || item.riwayatVerifikasi?.[0]?.catatan || undefined,
        petugasVerifikator: item.petugasVerifikator || undefined,
        isCustomSubmission: true,
      };
    });

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error fetching pengajuan from DB:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data pengajuan dari database', error: message },
      { status: 500 }
    );
  }
}

// POST: Menyimpan pengajuan Ormas baru ke database MySQL & mengaitkannya langsung dengan akun pemohon
export async function POST(req: NextRequest) {
  try {
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateCreatePengajuanInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const session = await getServerSession();
    const {
      namaOrganisasi,
      namaSingkat,
      jenisOrganisasi,
      kategori,
      ketuaUmum: namaKetuaInput,
      ketuaNik,
      distrik: cleanDistrik,
      alamatKantor,
      kodePos,
      noTelepon,
      email: bodyEmailInput,
      userId: bodyUserId,
      nomorTiket: nomorTiketInput,
      jenisPengajuan,
      catatan,
    } = validated.data;

    const bodyEmail = bodyEmailInput || '';

    if (!session && !bodyEmail && !bodyUserId) {
      return NextResponse.json(
        {
          success: false,
          message: 'Sesi akun tidak ditemukan. Silakan masuk terlebih dahulu sebelum mengajukan organisasi.',
        },
        { status: 401 }
      );
    }

    const yearNow = new Date().getFullYear();
    const uniqueSuffix = `${Math.floor(100 + Math.random() * 900)}${Date.now().toString().slice(-3)}`;
    const tiket = nomorTiketInput || `TIKET/ORMAS/${yearNow}/${uniqueSuffix}`;

    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Resolusi akun pendaftar (`user_pengajuan`) dari sesi server terlebih dahulu, lalu payload
      let targetUser = null;
      if (session?.userType === 'ormas') {
        targetUser = await tx.userPengajuan.findUnique({ where: { id: session.id } });
      }
      if (!targetUser && bodyUserId) {
        targetUser = await tx.userPengajuan.findUnique({ where: { id: bodyUserId } });
      }
      const lookupEmail =
        session?.userType === 'ormas' ? session.email.toLowerCase().trim() : bodyEmail;
      if (!targetUser && lookupEmail) {
        targetUser = await tx.userPengajuan.findUnique({ where: { email: lookupEmail } });
      }

      const resolvedUserId: string | null = targetUser?.id ?? null;
      const resolvedEmail: string | null =
        targetUser?.email || lookupEmail || session?.email?.toLowerCase().trim() || null;

      // Aturan ketat: 1 akun pengurus Ormas hanya dapat mewakili 1 organisasi saja
      if (resolvedUserId) {
        const existingOwned = await tx.ormas.findFirst({
          where: { userId: resolvedUserId },
          select: { id: true, namaOrmas: true },
        });
        if (existingOwned) {
          return { conflict: true as const, existingNama: existingOwned.namaOrmas };
        }
        const linkedRows = await tx.$queryRaw<Array<{ ormas_id: string | null }>>`
          SELECT ormas_id FROM user_pengajuan WHERE id = ${resolvedUserId} LIMIT 1
        `;
        if (linkedRows[0]?.ormas_id) {
          const linkedOrmas = await tx.ormas.findUnique({
            where: { id: linkedRows[0].ormas_id },
            select: { id: true, namaOrmas: true },
          });
          if (linkedOrmas) {
            return { conflict: true as const, existingNama: linkedOrmas.namaOrmas };
          }
        }
      }

      // Pastikan nomor tiket tidak bentrok
      const ticketExists = await tx.pengajuan.findUnique({ where: { nomorTiket: tiket } });
      const finalTicket = ticketExists
        ? `TIKET/ORMAS/${yearNow}/${Date.now().toString().slice(-6)}`
        : tiket;

      // 2. Buat data Ormas yang terhubung dengan akun pendaftar
      const ormas = await tx.ormas.create({
        data: {
          userId: resolvedUserId,
          namaOrmas: namaOrganisasi,
          singkatan: namaSingkat,
          jenisOrmas: jenisOrganisasi,
          kategori: kategori || jenisOrganisasi,
          alamatSekretariat: alamatKantor,
          distrik: cleanDistrik,
          kabupaten: 'Kabupaten Mimika',
          provinsi: 'Papua Tengah',
          kodePos,
          teleponKantor: noTelepon || targetUser?.telepon || null,
          emailResmi: resolvedEmail,
          statusSkt: 'Menunggu Verifikasi',
          visiMisi: catatan,
          tujuanOrganisasi: jenisPengajuan,
        },
      });

      // 3. Buat Pengurus (Ketua Umum) HANYA bila diisi secara nyata oleh pemohon
      const namaKetua = namaKetuaInput || '';
      if (namaKetua) {
        await tx.pengurus.create({
          data: {
            ormasId: ormas.id,
            nama: namaKetua,
            nik: ketuaNik || '',
            jabatan: 'Ketua Umum',
            telepon: noTelepon || targetUser?.telepon || '-',
            alamat: alamatKantor || `Distrik ${cleanDistrik}`,
          },
        });
      }

      // 4. Buat Pengajuan SKT di database
      const pengajuan = await tx.pengajuan.create({
        data: {
          nomorTiket: finalTicket,
          ormasId: ormas.id,
          jenisPengajuan,
          status: 'menunggu',
          tahapanAktif: 1,
          catatanVerifikator: catatan,
          nomorRegistrasi: finalTicket,
          tanggalPengajuan: new Date(),
        },
      });

      // 5. Audit verifikasi awal
      await tx.riwayatVerifikasi.create({
        data: {
          pengajuanId: pengajuan.id,
          tahap: 'Pemeriksaan Berkas',
          status: 'menunggu',
          catatan: `Pengajuan ${jenisPengajuan} didaftarkan oleh ${targetUser?.nama || namaOrganisasi}.`,
        },
      });

      // 6. Tautkan akun user_pengajuan ke organisasi baru
      if (resolvedUserId) {
        await tx.$executeRaw`
          UPDATE user_pengajuan
          SET ormas_id = ${ormas.id},
              nama_ormas = ${ormas.namaOrmas}
          WHERE id = ${resolvedUserId}
        `;
      }

      // 7. Catat ke log_aktivitas
      try {
        await tx.logAktivitas.create({
          data: {
            namaOrmas: ormas.namaOrmas,
            ormasId: ormas.id,
            pengajuanId: pengajuan.id,
            userEmail: resolvedEmail,
            aktivitas: `Pendaftaran ${jenisPengajuan}`,
            pesan: `No. Tiket: ${finalTicket} diajukan secara daring ke Bakesbangpol Kab. Mimika`,
            oleh: targetUser?.nama || ormas.namaOrmas,
          },
        });
      } catch (logErr) {
        console.error('Error logging new submission activity:', logErr);
      }

      // 8. Notifikasi sistem untuk Admin Kesbangpol
      try {
        await tx.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS notifikasi_sistem (
            id VARCHAR(64) PRIMARY KEY,
            judul VARCHAR(255) NOT NULL,
            pesan TEXT NOT NULL,
            tipe VARCHAR(20) DEFAULT 'info',
            kategori VARCHAR(30) DEFAULT 'sistem',
            pengirim VARCHAR(100) NOT NULL,
            peran_target VARCHAR(20) DEFAULT 'all',
            target_ormas VARCHAR(255) NULL,
            target_email VARCHAR(255) NULL,
            tautan VARCHAR(255) NULL,
            dibaca BOOLEAN DEFAULT FALSE,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          );
        `);
        const notifId = `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await tx.$executeRawUnsafe(
          `INSERT INTO notifikasi_sistem (id, judul, pesan, tipe, kategori, pengirim, peran_target, target_ormas, target_email, tautan, dibaca, created_at)
           VALUES (?, ?, ?, 'info', 'pengajuan', ?, 'admin', ?, ?, ?, FALSE, UTC_TIMESTAMP())`,
          notifId,
          `Pengajuan Ormas Baru: ${ormas.namaOrmas}`,
          `Akun ${targetUser?.nama || resolvedEmail || ormas.namaOrmas} mengajukan pendaftaran organisasi (${finalTicket}).`,
          targetUser?.nama || ormas.namaOrmas,
          ormas.namaOrmas,
          resolvedEmail,
          `/dashboard/pengajuan/${pengajuan.id}`
        );
      } catch (notifErr) {
        console.warn('Error creating admin notification on submission:', notifErr);
      }

      return { conflict: false as const, ormas, pengajuan, targetUser, namaKetua };
    });

    if (result.conflict) {
      return NextResponse.json(
        {
          success: false,
          message: `Satu akun pengguna Ormas hanya dapat mewakili satu organisasi saja. Akun ini sudah terdaftar untuk "${result.existingNama}".`,
        },
        { status: 409 }
      );
    }

    const cleanDistrikOut = result.ormas.distrik || cleanDistrik;
    const alamatRaw = result.ormas.alamatSekretariat || '';
    const formattedAlamat = alamatRaw ? `${alamatRaw}, Distrik ${cleanDistrikOut}` : `Distrik ${cleanDistrikOut}`;

    return NextResponse.json(
      {
        success: true,
        message: 'Pengajuan Ormas berhasil disimpan ke database MySQL',
        data: {
          ormas: result.ormas,
          pengajuan: result.pengajuan,
          formatted: {
            id: result.pengajuan.id,
            nomorRegistrasi: result.pengajuan.nomorTiket,
            nomorTiket: result.pengajuan.nomorTiket,
            ormasId: result.ormas.id,
            namaOrmas: result.ormas.namaOrmas,
            singkatan: result.ormas.singkatan || undefined,
            jenisOrmas: result.ormas.jenisOrmas,
            ketuaUmum: result.namaKetua || '-',
            pendaftar: result.targetUser?.nama || result.ormas.namaOrmas,
            pendaftarEmail: result.ormas.emailResmi || undefined,
            alamat: formattedAlamat,
            alamatSekretariat: alamatRaw,
            distrik: cleanDistrikOut,
            kodePos: result.ormas.kodePos || '',
            telepon: result.ormas.teleponKantor || '',
            email: result.ormas.emailResmi || undefined,
            userId: result.ormas.userId || undefined,
            tanggalPengajuan: new Date(result.pengajuan.tanggalPengajuan).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            }),
            tanggalPengajuanRaw: result.pengajuan.tanggalPengajuan,
            status: result.pengajuan.status,
            totalDokumen: 0,
            totalAnggota: result.namaKetua ? 1 : 0,
          },
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error creating pengajuan in DB:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan pengajuan ke database', error: message },
      { status: 500 }
    );
  }
}

// PATCH: Memperbarui status verifikasi pengajuan & menyinkronkan status Ormas di database MySQL
export async function PATCH(req: NextRequest) {
  try {
    const parsed = await readJsonBody(req);
    if (!parsed.ok) return parsed.response;

    const validated = validateUpdatePengajuanStatusInput(parsed.data);
    if (!validated.ok) {
      return validationErrorResponse(validated.errors);
    }

    const {
      id: targetId,
      status: nextStatus,
      catatan: nextCatatan,
      petugasVerifikator: nextPetugas,
      nomorRegistrasi: nextNoReg,
    } = validated.data;

    const existing = await prisma.pengajuan.findFirst({
      where: {
        OR: [{ id: targetId }, { nomorTiket: targetId }],
      },
      include: { ormas: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: 'Pengajuan tidak ditemukan di database' },
        { status: 404 }
      );
    }

    const statusLower = nextStatus.toLowerCase();
    const isApproved = statusLower === 'disetujui' || statusLower === 'resmi' || statusLower === 'aktif';
    const tahapan = isApproved ? 4 : statusLower === 'proses' ? 2 : 1;

    const ticketSuffix = existing.nomorTiket.split('/').pop() || String(Math.floor(100 + Math.random() * 899));
    const yearNow = new Date().getFullYear();
    const noRegistrasiFinal =
      nextNoReg ||
      (isApproved && (!existing.nomorRegistrasi || existing.nomorRegistrasi.startsWith('TIKET/'))
        ? `220/${ticketSuffix}/KESBANGPOL/${yearNow}`
        : existing.nomorRegistrasi);

    const nextOrmasStatus = isApproved
      ? 'Aktif'
      : statusLower === 'ditolak'
      ? 'Ditolak'
      : statusLower === 'bubar'
      ? 'Bubar'
      : statusLower === 'revisi' || statusLower === 'ditangguhkan'
      ? 'Perlu Perbaikan'
      : 'Menunggu Verifikasi';

    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updatedPengajuan = await tx.pengajuan.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          catatanVerifikator: nextCatatan !== undefined ? nextCatatan : existing.catatanVerifikator,
          petugasVerifikator:
            nextPetugas !== undefined ? nextPetugas : existing.petugasVerifikator,
          tahapanAktif: tahapan,
          tanggalDisetujui: isApproved ? new Date() : existing.tanggalDisetujui,
          nomorRegistrasi: noRegistrasiFinal,
        },
      });

      await tx.ormas.update({
        where: { id: existing.ormasId },
        data: {
          statusSkt: nextOrmasStatus,
          ...(isApproved && noRegistrasiFinal ? { nomorSkt: noRegistrasiFinal } : {}),
          ...(isApproved && !existing.ormas.tanggalTerbitSkt
            ? {
                tanggalTerbitSkt: new Date().toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }),
              }
            : {}),
        },
      });

      await tx.riwayatVerifikasi.create({
        data: {
          pengajuanId: existing.id,
          tahap: tahapan === 4 ? 'Penerbitan Surat Terdaftar' : tahapan === 2 ? 'Verifikasi Lapangan' : 'Pemeriksaan Berkas',
          status: nextStatus,
          catatan: nextCatatan || `Status pengajuan diubah menjadi ${nextStatus}`,
        },
      });

      return updatedPengajuan;
    });

    try {
      const statusLabel = isApproved
        ? 'Disetujui'
        : statusLower === 'proses'
        ? 'Diproses'
        : statusLower === 'ditolak'
        ? 'Ditolak'
        : statusLower === 'bubar'
        ? 'Bubar'
        : nextStatus;
      await prisma.logAktivitas.create({
        data: {
          namaOrmas: existing.ormas?.namaOrmas || existing.nomorTiket,
          ormasId: existing.ormasId,
          pengajuanId: existing.id,
          userEmail: existing.ormas?.emailResmi || null,
          aktivitas: `Status Pengajuan: ${statusLabel}`,
          pesan: nextCatatan || `Status pengajuan diubah menjadi ${statusLabel} oleh Bakesbangpol Mimika`,
          oleh: nextPetugas || 'Bakesbangpol Mimika',
        },
      });
    } catch (logErr) {
      console.error('Error recording log_aktivitas in pengajuan PATCH:', logErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Status pengajuan berhasil diperbarui di database',
      data: updated,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Error updating pengajuan in DB:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui status pengajuan di database', error: message },
      { status: 500 }
    );
  }
}
