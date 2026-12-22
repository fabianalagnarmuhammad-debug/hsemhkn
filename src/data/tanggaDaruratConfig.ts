import type { HseRecord, TanggaDaruratPayload } from '../types/hse';

/**
 * Formulir Pemantauan Tangga Darurat K3 (MHKN/K3/031/2025-00),
 * mengikuti form unggahan pengguna "Maret 2025 Formulir Pemantauan
 * Tangga Darurat K3": Lokasi, Tanggal Inspeksi, tabel 13 butir
 * Uraian Inspeksi/Objek Penilaian dengan Penilaian Ya/Tidak dan
 * Keterangan, ditutup Pelaksana Inspeksi.
 */
export const TANGGA_DARURAT_FORM_CODE = 'MHKN/K3/031/2025-00';
export const TANGGA_DARURAT_SUBCATEGORY = 'Proteksi Pasif — Tangga Darurat';

export type TanggaDaruratUnitId = 'timur' | 'barat';

export interface TanggaDaruratUnit {
  id: TanggaDaruratUnitId;
  /** Nama inventaris tangga darurat. */
  nama: string;
  /** Sisi gedung. */
  sisi: string;
  /** Lokasi bawaan pada formulir pemantauan. */
  lokasi: string;
  /** Nilai barcode/QR label unit. */
  barcodeValue: string;
}

/**
 * Data inventaris tangga darurat gedung MHKN: dua unit, Timur dan
 * Barat (keputusan pengguna 2026-12-22). Keduanya data bawaan dan
 * masing-masing mempunyai label barcode/QR sendiri.
 */
export const TANGGA_DARURAT_UNITS: TanggaDaruratUnit[] = [
  {
    id: 'timur',
    nama: 'Tangga Darurat Timur',
    sisi: 'Timur',
    lokasi: 'Tangga Darurat Timur — Gedung MHKN',
    barcodeValue: 'MHKN-TD-TIMUR',
  },
  {
    id: 'barat',
    nama: 'Tangga Darurat Barat',
    sisi: 'Barat',
    lokasi: 'Tangga Darurat Barat — Gedung MHKN',
    barcodeValue: 'MHKN-TD-BARAT',
  },
];

export function getTanggaDaruratUnit(id: string): TanggaDaruratUnit {
  return TANGGA_DARURAT_UNITS.find((u) => u.id === id) ?? TANGGA_DARURAT_UNITS[0];
}

/** 13 butir Uraian Inspeksi/Objek Penilaian persis formulir. */
export const TANGGA_DARURAT_ITEMS: { id: string; label: string }[] = [
  { id: 'td-1', label: 'Ada tulisan pintu darurat' },
  { id: 'td-2', label: 'Ada arah evakuasi' },
  { id: 'td-3', label: 'Konstruksi pintu tahan api' },
  { id: 'td-4', label: 'Pintu darurat kondisi baik (meliputi konstruksi dan fungsi)' },
  { id: 'td-5', label: 'Lampu penerangan nyala' },
  { id: 'td-6', label: 'Lampu emergency ada' },
  { id: 'td-7', label: 'Kondisi lantai baik (tidak retak, tidak rusak)' },
  { id: 'td-8', label: 'Bebas dari hambatan' },
  {
    id: 'td-9',
    label: 'Tidak dikunci (kecuali area terbatas dan kunci jelas keberadaannya)',
  },
  { id: 'td-10', label: 'Pintu hanya bisa dibuka dari dalam' },
  { id: 'td-11', label: 'Pegangan tangga ada (handraill)' },
  { id: 'td-12', label: 'Kondisi tangga darurat bersih' },
  { id: 'td-13', label: 'Tekanan Positif berfungsi' },
];

export function createEmptyTanggaDaruratPayload(
  unitId: TanggaDaruratUnitId,
  pelaksanaInspeksi: string
): TanggaDaruratPayload {
  const unit = getTanggaDaruratUnit(unitId);
  return {
    unitId: unit.id,
    lokasi: unit.lokasi,
    tanggalInspeksi: new Date().toISOString().slice(0, 10),
    pelaksanaInspeksi,
    items: TANGGA_DARURAT_ITEMS.map((item) => ({
      id: item.id,
      label: item.label,
      penilaian: '',
      keterangan: '',
    })),
  };
}

export function computeTanggaDaruratCompliance(payload: TanggaDaruratPayload): {
  ya: number;
  tidak: number;
  belum: number;
  total: number;
  percent: number;
} {
  const total = payload.items.length;
  const ya = payload.items.filter((i) => i.penilaian === 'Ya').length;
  const tidak = payload.items.filter((i) => i.penilaian === 'Tidak').length;
  return {
    ya,
    tidak,
    belum: total - ya - tidak,
    total,
    percent: total > 0 ? Math.round((ya / total) * 100) : 0,
  };
}

/**
 * Payload pemantauan dari record tersimpan. Record lama (checklist
 * Tangga Darurat sebelum formulir ini) dipetakan dari checklist-nya
 * agar data lama tetap tampil dan dapat diekspor mengikuti formulir:
 * checked = Ya, tidak checked = Tidak, note = Keterangan.
 */
export function tanggaDaruratPayloadFromRecord(rec: HseRecord): TanggaDaruratPayload {
  if (rec.tanggaDaruratData) {
    const base = createEmptyTanggaDaruratPayload(
      (rec.tanggaDaruratData.unitId as TanggaDaruratUnitId) || 'timur',
      rec.tanggaDaruratData.pelaksanaInspeksi || rec.pic || ''
    );
    return {
      ...base,
      ...rec.tanggaDaruratData,
      items: TANGGA_DARURAT_ITEMS.map((item) => {
        const saved = rec.tanggaDaruratData?.items?.find((i) => i.id === item.id);
        return {
          id: item.id,
          label: item.label,
          penilaian: saved?.penilaian ?? '',
          keterangan: saved?.keterangan ?? '',
        };
      }),
    };
  }
  const unit =
    TANGGA_DARURAT_UNITS.find((u) =>
      `${rec.location} ${rec.title} ${rec.documentRef ?? ''}`
        .toLowerCase()
        .includes(u.sisi.toLowerCase())
    ) ?? TANGGA_DARURAT_UNITS[0];
  return {
    unitId: unit.id,
    lokasi: rec.location || unit.lokasi,
    tanggalInspeksi: rec.date,
    pelaksanaInspeksi: rec.pic || '',
    items: TANGGA_DARURAT_ITEMS.map((item, idx) => {
      const saved =
        rec.checklist?.find((c) => c.id === item.id) ?? rec.checklist?.[idx];
      return {
        id: item.id,
        label: item.label,
        penilaian: saved ? (saved.checked ? 'Ya' : 'Tidak') : '',
        keterangan: saved?.note ?? '',
      };
    }),
  };
}

export function isTanggaDaruratRecord(rec: HseRecord): boolean {
  return (
    rec.moduleId === 'k3_proteksi_kebakaran' &&
    (Boolean(rec.tanggaDaruratData) ||
      rec.subCategory === TANGGA_DARURAT_SUBCATEGORY ||
      /tangga darurat/i.test(rec.subCategory || ''))
  );
}
