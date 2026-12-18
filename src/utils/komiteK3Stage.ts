import type { KomiteK3Stage, RecordStatus } from '../types/hse';

/**
 * Tahap alur Laporan Komite K3:
 * HSE Membuat Laporan → Input ke Disnaker → Unggah ke Web App →
 * HC Melihat & Memverifikasi.
 *
 * Tahap disimpan pada `HseRecord.komiteK3Stage`. Status generik
 * (`RecordStatus`) tetap diselaraskan mengikuti tahap agar filter tabel,
 * ekspor, dan data lama tetap kompatibel.
 */

export const KOMITE_K3_STAGES: KomiteK3Stage[] = [
  'penyusunan',
  'disnaker',
  'terunggah',
  'perbaikan',
  'terverifikasi',
];

export function isKomiteK3Stage(value: unknown): value is KomiteK3Stage {
  return typeof value === 'string' && (KOMITE_K3_STAGES as string[]).includes(value);
}

/** Petakan status lama (data sebelum ada field tahap) ke tahap Komite K3. */
export function komiteK3StageFromStatus(status: RecordStatus): KomiteK3Stage {
  switch (status) {
    case 'Sesuai':
    case 'Selesai':
      return 'terverifikasi';
    case 'Menunggu Verifikasi':
      return 'terunggah';
    case 'Perlu Tindak Lanjut':
      return 'perbaikan';
    case 'Dalam Proses':
    case 'Terlambat':
    default:
      return 'penyusunan';
  }
}

/** Tahap laporan: pakai field tahap bila ada, selain itu petakan dari status lama. */
export function komiteK3StageOf(record: {
  komiteK3Stage?: KomiteK3Stage;
  status: RecordStatus;
}): KomiteK3Stage {
  return isKomiteK3Stage(record.komiteK3Stage)
    ? record.komiteK3Stage
    : komiteK3StageFromStatus(record.status);
}

/** Status generik yang selaras dengan tahap (untuk filter & ekspor lama). */
export function komiteK3StatusForStage(stage: KomiteK3Stage): RecordStatus {
  switch (stage) {
    case 'terverifikasi':
      return 'Selesai';
    case 'terunggah':
      return 'Menunggu Verifikasi';
    case 'perbaikan':
      return 'Perlu Tindak Lanjut';
    case 'penyusunan':
    case 'disnaker':
    default:
      return 'Dalam Proses';
  }
}

/** Label tahap yang ditampilkan sebagai status laporan Komite K3. */
export function komiteK3StageLabel(stage: KomiteK3Stage): string {
  switch (stage) {
    case 'penyusunan':
      return 'HSE Membuat Laporan';
    case 'disnaker':
      return 'Terinput ke Disnaker';
    case 'terunggah':
      return 'Terunggah — Menunggu Verifikasi HC';
    case 'perbaikan':
      return 'Perlu Perbaikan';
    case 'terverifikasi':
      return 'Terverifikasi HC';
  }
}

/** Penanggung jawab (PJ) tahap alur Komite K3. */
export function komiteK3StageResponsible(
  stage: KomiteK3Stage,
  status?: RecordStatus
): string {
  switch (stage) {
    case 'terunggah':
      return 'HC — menunggu verifikasi';
    case 'terverifikasi':
      return 'HC — terverifikasi';
    case 'perbaikan':
      return 'HSE — perbaikan laporan';
    case 'disnaker':
      return 'HSE — unggah ke web app';
    case 'penyusunan':
    default:
      return status === 'Terlambat'
        ? 'HSE — penyusunan & input Disnaker (terlambat)'
        : 'HSE — penyusunan & input Disnaker';
  }
}

/**
 * Indeks langkah alur 4 tahap yang sedang berjalan (0–3), atau 4 bila
 * seluruh tahap selesai (terverifikasi). Tahap perbaikan kembali ke
 * langkah verifikasi HC (3) dengan penanda perlu perbaikan.
 */
export function komiteK3StageStepIndex(stage: KomiteK3Stage): number {
  switch (stage) {
    case 'penyusunan':
      return 0;
    case 'disnaker':
      return 2;
    case 'terunggah':
    case 'perbaikan':
      return 3;
    case 'terverifikasi':
      return 4;
  }
}
