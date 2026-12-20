/**
 * Sheet Export Semua Data khusus subbagian Ronde Fasilitas:
 * ringkasan per ronde, temuan per baris, ceklis per butir,
 * daftar hadir, dan notulen. Dipakai WorkSafetyWorkspace agar
 * Export Semua Data / Export Subbagian Ronde Fasilitas memuat
 * data ronde secara utuh, bukan hanya baris record umum.
 */
import {
  FACILITY_TOUR_TEMPLATE_ITEMS,
  computeFacilityTourCompliance,
  isFacilityTourAnswerCompliant,
  resolveFacilityTourData,
} from '../data/facilityTourConfig';
import {
  buildAutoNotulenText,
  checklistItemLabel,
  deriveFindingsFromLegacy,
  notulenUsesMfkTopics,
} from '../data/facilityRoundAuto';
import type { ExportSheetData } from './exportAllData';
import type { HseRecord } from '../types/hse';

export function buildFacilityRoundSheets(records: HseRecord[]): ExportSheetData[] {
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const prepared = sorted.map((rec) => {
    const data = resolveFacilityTourData(rec);
    return { rec, data, findings: deriveFindingsFromLegacy(data), comp: computeFacilityTourCompliance(data.items) };
  });

  const summarySheet: ExportSheetData = {
    name: 'Ronde Fasilitas',
    headers: [
      'Kode',
      'Tanggal Ronde',
      'Lantai / Area',
      'Pelaksana Inspeksi',
      'Perwakilan Unit',
      'Jumlah Temuan',
      'Kepatuhan Ceklis',
      'Butir Perlu Tindak Lanjut',
      'Peserta Hadir',
      'Status',
    ],
    rows: prepared.map(({ rec, data, findings, comp }) => [
      rec.code,
      data.gambaranUmum.tanggalInspeksi || rec.date,
      data.gambaranUmum.namaSatkerRuangan || rec.location,
      data.gambaranUmum.pelaksanaInspeksi || rec.pic,
      data.gambaranUmum.perwakilanUnit || '-',
      findings.length,
      `${comp.compliant}/${comp.applicable} (${comp.pct}%)`,
      comp.nonCompliant,
      data.daftarHadir?.attendees.filter((a) => a.namaLengkap.trim()).length ?? 0,
      rec.status,
    ]),
    columnWidths: [14, 14, 26, 22, 20, 12, 18, 16, 12, 18],
    note: 'Ringkasan ronde fasilitas mingguan per lantai. Ceklis dan notulen tersusun otomatis dari dokumentasi temuan staf.',
  };

  const findingsSheet: ExportSheetData = {
    name: 'Temuan Ronde Fasilitas',
    headers: [
      'Kode Ronde',
      'Tanggal',
      'Lantai / Area',
      'No Temuan',
      'Caption Temuan',
      'Lokasi Spesifik',
      'Butir Ceklis Terkait',
      'Foto',
      'Tindak Lanjut',
      'PIC',
      'Status Temuan',
    ],
    rows: prepared.flatMap(({ rec, data, findings }) =>
      findings.map((f, i) => [
        rec.code,
        data.gambaranUmum.tanggalInspeksi || rec.date,
        data.gambaranUmum.namaSatkerRuangan || rec.location,
        i + 1,
        f.caption,
        f.location || '-',
        checklistItemLabel(f.checklistItemId),
        f.photoId ? f.photoFileName || 'Foto terlampir' : '-',
        f.tindakLanjut || '-',
        f.pic || '-',
        f.status || 'On Progress Perbaikan',
      ])
    ),
    columnWidths: [14, 12, 24, 10, 42, 26, 34, 20, 36, 16, 18],
    note: 'Setiap baris adalah satu temuan ronde (foto + caption staf). Berkas foto tidak disertakan di Excel; foto tampil pada PDF gabungan ronde.',
  };

  const checklistSheet: ExportSheetData = {
    name: 'Ceklis Ronde Fasilitas',
    headers: ['Kode Ronde', 'Tanggal', 'Lantai / Area', 'Bagian', 'No', 'Kondisi / Uraian', 'Jawaban', 'Hasil', 'Lokasi / Area', 'Keterangan'],
    rows: prepared.flatMap(({ rec, data }) => {
      const entryMap = new Map(data.items.map((e) => [e.id, e]));
      return FACILITY_TOUR_TEMPLATE_ITEMS.map((tpl) => {
        const entry = entryMap.get(tpl.id);
        const ans = entry?.answer ?? tpl.safeAnswer;
        const compliant = isFacilityTourAnswerCompliant(tpl, ans);
        return [
          rec.code,
          data.gambaranUmum.tanggalInspeksi || rec.date,
          data.gambaranUmum.namaSatkerRuangan || rec.location,
          tpl.section,
          `${tpl.groupNo}${tpl.subCode ? ` ${tpl.subCode}` : ''}`,
          tpl.subCode ? `${tpl.groupTitle} — ${tpl.conditionLabel}` : tpl.conditionLabel,
          ans,
          ans === 'NA' ? 'NA' : compliant ? 'Sesuai' : 'Perlu Tindak Lanjut',
          entry?.lokasiArea || data.gambaranUmum.namaSatkerRuangan,
          entry?.keterangan || (ans === 'NA' ? 'Tidak diterapkan' : compliant ? 'Sesuai' : 'Temuan ketidaksesuaian'),
        ];
      });
    }),
    columnWidths: [14, 12, 24, 8, 8, 44, 10, 18, 24, 40],
    note: 'Ceklis inspeksi resmi MHKN/K3/032/2025-00 (55 butir A-D). Butir tanpa temuan dianggap sesuai; butir terkait temuan ditandai perlu tindak lanjut.',
  };

  const attendanceSheet: ExportSheetData = {
    name: 'Daftar Hadir Ronde',
    headers: ['Kode Ronde', 'Tanggal', 'Lantai / Area', 'No', 'NIK', 'Nama Lengkap', 'Posisi / Jabatan', 'Divisi / Departemen', 'Jam Hadir'],
    rows: prepared.flatMap(({ rec, data }) =>
      (data.daftarHadir?.attendees ?? [])
        .filter((a) => a.namaLengkap.trim())
        .map((a, i) => [
          rec.code,
          data.daftarHadir?.tanggal || data.gambaranUmum.tanggalInspeksi || rec.date,
          data.daftarHadir?.tempat || data.gambaranUmum.namaSatkerRuangan,
          i + 1,
          a.nik || '-',
          a.namaLengkap,
          a.posisiJabatan || '-',
          a.divisiDepartemen || '-',
          a.jamHadir || '-',
        ])
    ),
    columnWidths: [14, 12, 24, 8, 14, 28, 22, 22, 12],
    note: 'Daftar hadir peserta ronde fasilitas (FRM/MHG/HCT/021-00). Absensi dilakukan secara basah (hard copy) di akhir ronde; nama yang tercantum adalah nama yang diketik HSE pada langkah terakhir, tanda tangan basah pada halaman daftar hadir PDF gabungan.',
  };

  const minutesSheet: ExportSheetData = {
    name: 'Notulen Ronde Fasilitas',
    headers: ['Kode Ronde', 'Tanggal', 'Lantai / Area', 'No', 'Topik / Issue', 'Keterangan / Action Plan', 'PIC', 'Ket'],
    rows: prepared.flatMap(({ rec, data, findings }) => {
      const base = [
        rec.code,
        data.notulen?.hariTanggal || data.gambaranUmum.tanggalInspeksi || rec.date,
        data.notulen?.tempat || data.gambaranUmum.namaSatkerRuangan,
      ];
      const isiRow = [
        ...base,
        '-',
        'Isi Notulen Ronde',
        data.notulen?.isiNotulen?.trim() || buildAutoNotulenText(findings, data),
        data.notulen?.notulen || '-',
        '-',
      ];
      // Topik MFK 1–5 hanya masuk ekspor bila opsi topik dipakai HSE.
      const topicRows = notulenUsesMfkTopics(data.notulen)
        ? (data.notulen?.rows ?? []).map((row) => [
            ...base,
            row.no,
            row.topikIssue,
            row.keteranganActionPlan || '-',
            row.pic || '-',
            row.ket || '-',
          ])
        : [];
      return [isiRow, ...topicRows];
    }),
    columnWidths: [14, 12, 24, 8, 44, 72, 24, 20],
    note: 'Notulen ronde fasilitas (FRM/MHG/QRM/003-00): isi notulen bebas tersusun otomatis dari temuan dan dapat diedit HSE; topik MFK 1–5 hanya tampil bila opsi topik dipakai.',
  };

  return [summarySheet, findingsSheet, checklistSheet, attendanceSheet, minutesSheet];
}
