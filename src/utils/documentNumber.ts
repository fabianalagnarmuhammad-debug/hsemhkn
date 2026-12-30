/**
 * Nomor dokumen otomatis Portal HSE MHKN (permintaan pengguna
 * 2026-12-29).
 *
 * Aturan:
 * - Nomor dibuat sekali saat dokumen pertama disimpan (jalur
 *   POST /api/records, /api/incidents, /api/fire-drill,
 *   /api/apd-usage, /api/tenants, /api/domestic-waste,
 *   /api/b3-waste, /api/archive/documents di localHseApi) dan tidak
 *   berubah sesudahnya: jalur PATCH tidak menerima field
 *   `code`/`nomorDokumen`/`docNumber`.
 * - Dokumen lama tidak dinomori ulang: nomor/kode yang sudah ada
 *   dipakai apa adanya, termasuk kode yang dikirim klien saat
 *   migrasi/impor selama belum dipakai record lain.
 * - Nomor urut per jenis dokumen per tahun. Format yang sudah ada
 *   diikuti persis (mis. IK-HOT-2026-001, PINJAM-APD-2026-001,
 *   INC-MHKN-2026-001); jenis yang belum punya pola khusus memakai
 *   format seragam `<KODE-JENIS>-<TAHUN>-<NNN>`.
 * - Alokasi memakai penghitung monoton per jenis+tahun
 *   (docSequenceCounters, ikut tersinkron lewat modul Pengaturan
 *   bila saklarnya Sheets) DAN nomor terbesar yang sudah ada pada
 *   data yang termuat di perangkat ini. Saat saklar modul = Sheets,
 *   pembungkus sinkronisasi menarik data Sheets lebih dulu sebelum
 *   mutasi, sehingga nomor dari perangkat lain ikut terlihat.
 *
 * Batas jujur tabrakan antar perangkat: tidak ada server penomoran
 * terpusat. Dua perangkat yang menyimpan dokumen sejenis pada saat
 * yang hampir bersamaan (atau saat saklar modulnya masih Lokal)
 * masih bisa mengalokasikan nomor yang sama; nomor itu tidak
 * diubah diam-diam sesudahnya. Pencegahannya sebatas tarikan
 * Sheets sebelum simpan + penghitung tersinkron di atas.
 */
import type { HseRecord } from '../types/hse';
import { allocateNextDocumentCode } from './docSequence';

export interface DocumentKindPattern {
  /** Kunci jenis stabil, mis. 'izin-kerja-panas'. */
  kind: string;
  /** Label terbaca jenis dokumen. */
  label: string;
  /** Awalan nomor termasuk tahun, mis. 'IK-HOT-2026-'. */
  prefix: string;
  /** Kunci penghitung urut per jenis per tahun. */
  counterKey: string;
}

function pattern(
  kind: string,
  label: string,
  codePrefix: string,
  year: number
): DocumentKindPattern {
  return {
    kind,
    label,
    prefix: `${codePrefix}-${year}-`,
    counterKey: `dokumen:${kind}:${year}`,
  };
}

/** Pola nomor insiden per jenis insiden (format lama dipertahankan). */
export function incidentDocumentPattern(
  incidentType: string | undefined,
  year: number
): DocumentKindPattern {
  if (incidentType === 'tertusuk_jarum') {
    return pattern('insiden-tertusuk-jarum', 'Insiden Tertusuk Jarum', 'NSI-MHKN', year);
  }
  if (incidentType === 'tumpahan_b3') {
    return pattern('insiden-tumpahan-b3', 'Insiden Tumpahan B3', 'B3-MHKN', year);
  }
  return pattern('insiden-umum', 'Laporan Insiden', 'INC-MHKN', year);
}

const MODULE_FALLBACK: Record<string, { kind: string; label: string; code: string }> = {
  sustainability_report: { kind: 'laporan-keberlanjutan', label: 'Laporan Keberlanjutan', code: 'SUST-MHKN' },
  pelatihan: { kind: 'pelatihan', label: 'Pelatihan', code: 'LATIH-MHKN' },
  k3_keselamatan_kerja: { kind: 'keselamatan-kerja', label: 'Keselamatan Kerja', code: 'K3KK-MHKN' },
  k3_kesehatan_kerja: { kind: 'kesehatan-kerja', label: 'Kesehatan Kerja', code: 'K3KES-MHKN' },
  k3_proteksi_kebakaran: { kind: 'proteksi-kebakaran', label: 'Proteksi Kebakaran', code: 'K3PK-MHKN' },
  k3_kedaruratan_bencana: { kind: 'kedaruratan-bencana', label: 'Kedaruratan dan Bencana', code: 'K3KB-MHKN' },
  k3_konstruksi_renovasi: { kind: 'konstruksi-renovasi', label: 'Konstruksi dan Renovasi', code: 'K3KR-MHKN' },
  k3_pelaporan_insiden: { kind: 'pelaporan-insiden', label: 'Pelaporan Insiden', code: 'K3PI-MHKN' },
  k3_laporan_p2k3: { kind: 'laporan-komite-k3', label: 'Laporan Komite K3', code: 'KOMITE-K3-MHKN' },
  ling_sla: { kind: 'sla-lingkungan', label: 'SLA Lingkungan', code: 'SLA-MHKN' },
  ling_inventaris: { kind: 'inventaris-lingkungan', label: 'Inventaris Lingkungan', code: 'INV-MHKN' },
  ling_pest_control: { kind: 'pest-control', label: 'Pest Control', code: 'PEST-MHKN' },
  ling_air_limbah: { kind: 'air-limbah', label: 'Air dan Limbah Cair', code: 'AIR-MHKN' },
  ling_pengukuran_kerja: { kind: 'pengukuran-lingkungan-kerja', label: 'Pengukuran Lingkungan Kerja', code: 'UKUR-MHKN' },
  ling_kdm: { kind: 'kdm', label: 'KDM', code: 'KDM-MHKN' },
  ling_limbah_b3: { kind: 'limbah-b3', label: 'Limbah B3', code: 'LB3-MHKN' },
  ling_sampah_domestik: { kind: 'sampah-domestik', label: 'Sampah Domestik', code: 'SDOK-MHKN' },
  ling_laporan_lingkungan: { kind: 'laporan-lingkungan', label: 'Laporan Lingkungan', code: 'LAPLING-MHKN' },
};

/**
 * Tentukan jenis + pola nomor satu record HSE dari muatan/subKategori/
 * modulnya. Urutan pemeriksaan: muatan khusus dulu (paling tegas),
 * lalu kata kunci subKategori, terakhir pola seragam per modul.
 */
export function recordDocumentPattern(
  rec: Partial<HseRecord>,
  year: number
): DocumentKindPattern {
  const sub = (rec.subCategory || '').trim();
  const subLower = sub.toLowerCase();

  if (rec.workPermitFormData) {
    const kind = rec.workPermitFormData.kind;
    if (kind === 'hot') return pattern('izin-kerja-panas', 'Izin Kerja Panas', 'IK-HOT', year);
    if (kind === 'height') {
      return pattern('izin-kerja-ketinggian-ruang-terbatas', 'Izin Kerja di Ketinggian dan Ruang Terbatas', 'IK-HEIGHT', year);
    }
    return pattern('izin-kerja-umum', 'Formulir Izin Kerja (Umum)', 'IK-UMUM', year);
  }
  if (rec.peminjamanApdData || sub === 'Peminjaman APD' || sub === 'Peminjaman TOA') {
    const kind = rec.peminjamanApdData?.kind ?? (sub === 'Peminjaman TOA' ? 'TOA' : 'APD');
    return kind === 'TOA'
      ? pattern('peminjaman-toa', 'Peminjaman TOA', 'PINJAM-TOA', year)
      : pattern('peminjaman-apd', 'Peminjaman APD', 'PINJAM-APD', year);
  }
  if (rec.pascaBencanaFormData) {
    switch (rec.pascaBencanaFormData.kind) {
      case 'gempa-dampak': return pattern('pasca-bencana-gempa-dampak', 'Dokumen Pasca Bencana — Dampak Gempa', 'GEMPA-DAMPAK', year);
      case 'gempa-rekap': return pattern('pasca-bencana-gempa-rekap', 'Dokumen Pasca Bencana — Rekap Gempa', 'GEMPA-REKAP', year);
      case 'rha': return pattern('pasca-bencana-rha', 'Dokumen Pasca Bencana — RHA', 'RHA', year);
      case 'heoc': return pattern('pasca-bencana-heoc', 'Dokumen Pasca Bencana — HEOC', 'HEOC', year);
      case 'triase': return pattern('pasca-bencana-triase', 'Dokumen Pasca Bencana — Triase', 'TRIASE', year);
    }
  }
  if (rec.pcraData) {
    switch (rec.pcraData.kind) {
      case 'pcra_daily_checklist': return pattern('pcra-penilaian-harian', 'Penilaian Harian PCRA', 'PCRA-CHECKLIST', year);
      case 'pcra_monitoring': return pattern('pcra-monitoring', 'Monitoring PCRA', 'PCRA-MONITORING', year);
      case 'pcra_hasil_monitoring': return pattern('pcra-hasil-monitoring', 'Tindak Lanjut dan Hasil Monitoring PCRA', 'PCRA-HASIL', year);
      case 'pcra_assessment': return pattern('pcra-penilaian', 'Penilaian PCRA', 'PCRA-NILAI', year);
      case 'pcra_evaluation': return pattern('pcra-evaluasi', 'Evaluasi PCRA', 'PCRA-EVAL', year);
      case 'pcra_followup': return pattern('pcra-tindak-lanjut', 'Tindak Lanjut PCRA', 'PCRA-TL', year);
      case 'contractor_audit': return pattern('audit-kepatuhan-kontraktor', 'Audit Kepatuhan Kontraktor', 'AUDIT-KONTRAKTOR', year);
      case 'construction_drill': return pattern('simulasi-konstruksi', 'Simulasi Konstruksi', 'SIM-KONSTRUKSI', year);
    }
  }
  if (rec.rondeMhgData) return pattern('ronde-fasilitas-mhg', 'Ronde Fasilitas MHG', 'RONDE-MHG', year);
  if (rec.facilityTourData) return pattern('ronde-fasilitas-mhkn', 'Ronde Fasilitas MHKN', 'RONDE-MHKN', year);
  if (rec.tenantAuditData) return pattern('inspeksi-tenant', 'Inspeksi Tenant', 'TENANT-AUDIT', year);
  if (rec.emergencyCallLiftData) return pattern('emergency-call-lift', 'Ceklis Emergency Call Lift', 'ECL', year);
  if (rec.tanggaDaruratData) return pattern('tangga-darurat', 'Ceklis Tangga Darurat', 'TANGGA-DARURAT', year);
  if (rec.mcfaPengujianData || subLower === 'pengujian mcfa') {
    return pattern('pengujian-mcfa', 'Pengujian MCFA', 'UJI-MCFA', year);
  }
  if (rec.monitoringMcuData || subLower === 'monitoring mcu') {
    return pattern('monitoring-mcu', 'Monitoring MCU', 'MCU-MHKN', year);
  }
  if (rec.jadwalPelatihanData || subLower === 'jadwal pelatihan setahun') {
    return pattern('jadwal-pelatihan', 'Jadwal Pelatihan Setahun', 'JADWAL-LATIH-MHKN', year);
  }
  if (rec.pelatihanPesertaData) {
    return pattern('peserta-pelatihan-kebakaran', 'Peserta Pelatihan Penanggulangan Kebakaran', 'LATIH-KEBAKARAN', year);
  }
  if (rec.employeeCoverageData) {
    return pattern('pengaturan-jumlah-karyawan', 'Pengaturan Jumlah Karyawan', 'ATUR-KARYAWAN', year);
  }
  if (rec.mcfaBeritaAcaraData) return pattern('berita-acara-mcfa', 'Berita Acara MCFA', 'BA-MCFA', year);
  if (rec.hydrantBeritaAcaraData) return pattern('berita-acara-hydrant', 'Berita Acara Uji Fungsi Hydrant', 'BA-HYDRANT', year);
  if (rec.hydrantTestData || subLower === 'pengujian hydrant') {
    return pattern('pengujian-hydrant', 'Pengujian Hydrant', 'UJI-HYDRANT', year);
  }
  if (rec.mkkgAuditData) return pattern('audit-mkkg', 'Audit MKKG', 'MKKG', year);
  if (rec.disasterDrillReportData) {
    return subLower.includes('simulasi kebakaran')
      ? pattern('simulasi-kebakaran', 'Laporan Simulasi Kebakaran', 'SIM-KEBAKARAN', year)
      : pattern('disaster-drill', 'Disaster Drill', 'DISASTER-DRILL', year);
  }
  if (rec.moduleId === 'k3_laporan_p2k3' || subLower.includes('komite k3') || subLower.includes('p2k3')) {
    return pattern('laporan-komite-k3', 'Laporan Komite K3', 'KOMITE-K3-MHKN', year);
  }
  if (subLower === 'pengujian siamese') return pattern('pengujian-siamese', 'Pengujian Siamese', 'SIAMESE', year);
  if (subLower.includes('simulasi kebakaran')) {
    return pattern('simulasi-kebakaran', 'Laporan Simulasi Kebakaran', 'SIM-KEBAKARAN', year);
  }
  if (subLower.includes('simulasi') || subLower.includes('disaster drill')) {
    return pattern('disaster-drill', 'Disaster Drill', 'DISASTER-DRILL', year);
  }
  if (rec.pestData) {
    switch (rec.pestData.kind) {
      case 'pest_complaint': return pattern('pest-komplain', 'Komplain Pest Control', 'PEST-KOMPLAIN', year);
      case 'pest_finding': return pattern('pest-temuan', 'Temuan Pest Control', 'PEST-TEMUAN', year);
      case 'pest_rca': return pattern('pest-rca', 'RCA Pest Control', 'PEST-RCA', year);
    }
  }
  if (rec.waterData) {
    switch (rec.waterData.kind) {
      case 'wastewater_debit': return pattern('debit-air-limbah', 'Debit Air Limbah', 'AIR-LIMBAH', year);
      case 'clean_water_ro': return pattern('air-bersih-ro', 'Air Bersih RO', 'AIR-RO', year);
      case 'water_lab_measurement': return pattern('uji-lab-air', 'Pengukuran Lab Air', 'LAB-AIR', year);
    }
  }
  if (rec.workEnvData) {
    switch (rec.workEnvData.kind) {
      case 'work_env_plan': return pattern('rencana-pengukuran-kerja', 'Rencana Pengukuran Lingkungan Kerja', 'UKUR-RENCANA', year);
      case 'work_env_realization': return pattern('realisasi-pengukuran-kerja', 'Realisasi Pengukuran Lingkungan Kerja', 'UKUR-REALISASI', year);
      case 'work_env_ergonomics': return pattern('ergonomi-kerja', 'Ergonomi Kerja', 'ERGONOMI', year);
    }
  }
  if (rec.b3WasteData) {
    return rec.b3WasteData.kind === 'lb3_checklist'
      ? pattern('ceklis-limbah-b3', 'Ceklis Limbah B3', 'LB3-CEKLIS', year)
      : pattern('monitoring-limbah-b3', 'Monitoring Limbah B3', 'LB3-MONITORING', year);
  }
  if (rec.envReportData) return pattern('laporan-lingkungan', 'Laporan Lingkungan', 'LAPLING-MHKN', year);
  if (rec.kdmData) return pattern('kdm', 'Monitoring KDM', 'KDM-MHKN', year);
  if (rec.inventoryData) {
    switch (rec.inventoryData.kind) {
      case 'inventory_b3': return pattern('inventaris-b3', 'Inventaris B3', 'INV-B3', year);
      case 'inventory_spill_kit': return pattern('inventaris-spill-kit', 'Inventaris Spill Kit', 'INV-SPILLKIT', year);
      case 'inventory_checklist': return pattern('ceklis-inventaris', 'Ceklis Inventaris', 'INV-CEKLIS', year);
    }
  }
  // Kata kunci subKategori untuk ceklis/formulir tanpa muatan khusus.
  if (subLower.includes('ronde')) return pattern('ronde-fasilitas-mhkn', 'Ronde Fasilitas MHKN', 'RONDE-MHKN', year);
  if (subLower.includes('tenant')) return pattern('inspeksi-tenant', 'Inspeksi Tenant', 'TENANT-AUDIT', year);
  if (subLower.includes('tangga darurat')) return pattern('tangga-darurat', 'Ceklis Tangga Darurat', 'TANGGA-DARURAT', year);
  if (subLower.includes('emergency call')) return pattern('emergency-call-lift', 'Ceklis Emergency Call Lift', 'ECL', year);
  if (subLower.includes('mcfa')) return pattern('berita-acara-mcfa', 'Berita Acara MCFA', 'BA-MCFA', year);
  if (subLower.includes('berita acara')) return pattern('berita-acara', 'Berita Acara', 'BA-MHKN', year);
  if (subLower.includes('checklist') || subLower.includes('ceklis') || subLower.includes('inspeksi')) {
    const slug = subLower.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'umum';
    return pattern(`ceklis-${slug}`, `Ceklis ${sub}`, 'CEKLIS-MHKN', year);
  }
  const fallback = MODULE_FALLBACK[rec.moduleId || ''];
  if (fallback) return pattern(fallback.kind, fallback.label, fallback.code, year);
  return pattern('dokumen-hse', 'Dokumen HSE', 'HSE-MHKN', year);
}

/**
 * Alokasikan nomor berikutnya untuk satu pola. `existingNumbers`
 * adalah semua nomor sejenis yang sudah ada pada data termuat;
 * penghitung monoton menjaga nomor tidak dipakai ulang sesudah
 * dokumen dihapus.
 */
export function allocateDocumentNumber(
  counters: Record<string, number>,
  pat: DocumentKindPattern,
  existingNumbers: string[]
): string {
  return allocateNextDocumentCode(counters, pat.counterKey, pat.prefix, existingNumbers, 3);
}

/** Nomor dokumen yang ditampilkan: field baru bila ada, selain itu kode lama. */
export function displayDocumentNumber(
  rec: Pick<HseRecord, 'code'> & Partial<Pick<HseRecord, 'nomorDokumen'>>
): string {
  return rec.nomorDokumen?.trim() || rec.code;
}
