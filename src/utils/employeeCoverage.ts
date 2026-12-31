/**
 * Cakupan karyawan per tahun untuk dua diagram yang memakai
 * pengaturan jumlah karyawan yang sama:
 * - Monitoring MCU (Kesehatan Kerja no. 5, hanya HSE & HC), dan
 * - Pelatihan Penanggulangan Kebakaran (modul Pelatihan).
 *
 * Data tersimpan sebagai record HseRecord biasa supaya ikut pola
 * sinkronisasi spreadsheet modul utama (modulLainSheets):
 * - Monitoring MCU  -> tab monitoring_mcu (kelompok recordLain)
 * - Peserta pelatihan + pengaturan jumlah karyawan
 *                   -> tab record_lainnya (kelompok recordLain)
 * Pengaturan jumlah karyawan adalah satu record khusus
 * (employeeCoverageData); yang dipakai adalah yang paling baru.
 */
import type { HseRecord } from '../types/hse';

export const MONITORING_MCU_SUBCATEGORY = 'Monitoring MCU';
export const PELATIHAN_PESERTA_SUBCATEGORY =
  'Peserta Pelatihan Penanggulangan Kebakaran';
export const EMPLOYEE_COVERAGE_SETTING_SUBCATEGORY =
  'Pengaturan Jumlah Karyawan';
export const FIRE_TRAINING_COVERAGE_LABEL =
  'Pelatihan Penanggulangan Kebakaran';

export function isMonitoringMcuRecord(rec: Partial<HseRecord>): boolean {
  return (
    rec.monitoringMcuData != null ||
    rec.subCategory === MONITORING_MCU_SUBCATEGORY
  );
}

export function isPelatihanPesertaRecord(rec: Partial<HseRecord>): boolean {
  return (
    rec.pelatihanPesertaData != null ||
    rec.subCategory === PELATIHAN_PESERTA_SUBCATEGORY
  );
}

export function isEmployeeCoverageSettingRecord(
  rec: Partial<HseRecord>
): boolean {
  return (
    rec.employeeCoverageData != null ||
    rec.subCategory === EMPLOYEE_COVERAGE_SETTING_SUBCATEGORY
  );
}

/** Record pengaturan jumlah karyawan yang paling baru, bila ada. */
export function latestEmployeeCoverageSetting(
  records: HseRecord[]
): HseRecord | null {
  const settings = records
    .filter(isEmployeeCoverageSettingRecord)
    .sort((a, b) =>
      String(b.employeeCoverageData?.updatedAt || b.createdAt || '').localeCompare(
        String(a.employeeCoverageData?.updatedAt || a.createdAt || '')
      )
    );
  return settings[0] ?? null;
}

/** Jumlah keseluruhan karyawan yang diatur; 0 bila belum diatur. */
export function totalKaryawanOf(records: HseRecord[]): number {
  const setting = latestEmployeeCoverageSetting(records);
  const total = setting?.employeeCoverageData?.totalKaryawan;
  return typeof total === 'number' && total > 0 ? Math.round(total) : 0;
}

function employeeKey(nama: string, unit: string): string {
  return `${nama.trim().toLowerCase()}|${unit.trim().toLowerCase()}`;
}

export interface CoverageYearRow {
  tahun: string;
  sudah: number;
  belum: number;
  total: number;
  persenSudah: number;
}

/**
 * Diagram per tahun: sudah vs belum. "Sudah" dihitung per
 * karyawan unik (nama + unit) pada tahun itu, supaya input ganda
 * orang yang sama tidak menggandakan capaian. "Belum" adalah
 * sisa dari jumlah keseluruhan karyawan yang diatur.
 */
export function coverageByYear(
  entries: { nama: string; unit: string; tanggal: string; sudah: boolean }[],
  totalKaryawan: number
): CoverageYearRow[] {
  const byYear = new Map<string, Set<string>>();
  for (const entry of entries) {
    const tahun = (entry.tanggal || '').slice(0, 4);
    if (!/^\d{4}$/.test(tahun)) continue;
    if (!byYear.has(tahun)) byYear.set(tahun, new Set());
    if (entry.sudah) byYear.get(tahun)!.add(employeeKey(entry.nama, entry.unit));
  }
  // Tahun berjalan selalu tampil walau belum ada data.
  const currentYear = String(new Date().getFullYear());
  if (!byYear.has(currentYear)) byYear.set(currentYear, new Set());
  return Array.from(byYear.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tahun, people]) => {
      const sudah = people.size;
      const total = totalKaryawan > 0 ? totalKaryawan : sudah;
      const belum = Math.max(total - sudah, 0);
      return {
        tahun,
        sudah,
        belum,
        total,
        persenSudah: total > 0 ? Math.round((sudah / total) * 100) : 0,
      };
    });
}

export function mcuCoverageByYear(
  records: HseRecord[],
  totalKaryawan: number
): CoverageYearRow[] {
  return coverageByYear(
    records.filter(isMonitoringMcuRecord).map((rec) => ({
      nama: rec.monitoringMcuData?.namaKaryawan ?? rec.title,
      unit: rec.monitoringMcuData?.unit ?? rec.location,
      tanggal: rec.monitoringMcuData?.tanggalMcu || rec.date,
      sudah:
        Boolean(rec.monitoringMcuData?.tanggalMcu) &&
        rec.monitoringMcuData?.hasilStatus !== 'Belum MCU',
    })),
    totalKaryawan
  );
}

export function pelatihanJenisOf(rec: Partial<HseRecord>): string {
  return (
    rec.pelatihanPesertaData?.jenisPelatihan?.trim() ||
    FIRE_TRAINING_COVERAGE_LABEL
  );
}

export function pelatihanCoverageByYear(
  records: HseRecord[],
  totalKaryawan: number,
  jenisPelatihan: string = FIRE_TRAINING_COVERAGE_LABEL
): CoverageYearRow[] {
  const jenis = jenisPelatihan.trim().toLowerCase();
  return coverageByYear(
    records
      .filter(
        (rec) =>
          isPelatihanPesertaRecord(rec) &&
          pelatihanJenisOf(rec).toLowerCase() === jenis
      )
      .map((rec) => ({
      nama: rec.pelatihanPesertaData?.namaKaryawan ?? rec.title,
      unit: rec.pelatihanPesertaData?.unit ?? rec.location,
      tanggal: rec.pelatihanPesertaData?.tanggalPelatihan || rec.date,
        sudah: rec.pelatihanPesertaData?.status === 'Sudah Mengikuti',
      })),
    totalKaryawan
  );
}

/* ------------------------------------------------------------------ */
/* Draf otomatis formulir (autosave) per formulir                      */
/* ------------------------------------------------------------------ */

export function loadFormDraft<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveFormDraft(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Penyimpanan penuh: draf hanya berlaku sesi ini.
  }
}

export function clearFormDraftKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // abaikan
  }
}

/** Unduh CSV sederhana (export mengikuti kolom form). */
export function downloadCsv(filename: string, rows: string[][]): void {
  const escape = (value: string) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = rows.map((row) => row.map(escape).join(';')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
