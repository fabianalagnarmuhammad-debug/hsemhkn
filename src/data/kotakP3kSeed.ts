import type { KotakP3kCheckMark, KotakP3kUnit } from '../types/hse';
import { KOTAK_P3K_TYPE_A_ITEMS } from '../utils/kotakP3kBarcode';

function buildAllOkChecks(issueKey?: string): Record<string, KotakP3kCheckMark> {
  const out: Record<string, KotakP3kCheckMark> = {};
  for (const item of KOTAK_P3K_TYPE_A_ITEMS) {
    out[item.key] = issueKey && item.key === issueKey ? 'X' : 'V';
  }
  return out;
}

export function createInitialKotakP3kSeed(): KotakP3kUnit[] {
  return [
    {
      id: 'p3k-01',
      no: 1,
      nomor: 'P3K-A-01',
      tipeKotak: 'Tipe A',
      lantai: 'LANTAI 1',
      lokasi: 'Pos Security & Lobby Utama',
      unitRuangan: 'Security & Umum',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Okt: {
          tanggalDiperiksa: '2026-10-08',
          itemChecks: buildAllOkChecks(),
          kotakTertutup: 'Ya',
          pemeriksaName: 'Dedi Handoko',
          catatan: 'Semua isi lengkap dan belum kedaluwarsa.',
          updatedAt: '2026-10-08T09:00:00.000Z',
        },
        Nov: {
          tanggalDiperiksa: '2026-11-09',
          itemChecks: buildAllOkChecks(),
          kotakTertutup: 'Ya',
          pemeriksaName: 'Dedi Handoko',
          catatan: 'Kondisi lengkap dan tersegel rapi.',
          updatedAt: '2026-11-09T09:15:00.000Z',
        },
      },
      updatedAt: '2026-11-09T09:15:00.000Z',
    },
    {
      id: 'p3k-02',
      no: 2,
      nomor: 'P3K-A-02',
      tipeKotak: 'Tipe A',
      lantai: 'LANTAI 1',
      lokasi: 'Ruang Perawat IGD & Triage',
      unitRuangan: 'IGD',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          tanggalDiperiksa: '2026-11-10',
          itemChecks: buildAllOkChecks(),
          kotakTertutup: 'Ya',
          pemeriksaName: 'Dedi Handoko',
          catatan: 'Isi lengkap sesuai standar Tipe A.',
          updatedAt: '2026-11-10T08:30:00.000Z',
        },
      },
      updatedAt: '2026-11-10T08:30:00.000Z',
    },
    {
      id: 'p3k-03',
      no: 3,
      nomor: 'P3K-A-03',
      tipeKotak: 'Tipe A',
      lantai: 'LANTAI 2',
      lokasi: 'Koridor Laboratorium Patologi Klinik',
      unitRuangan: 'Laboratorium',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          tanggalDiperiksa: '2026-11-11',
          itemChecks: buildAllOkChecks('plesterCepat'),
          itemNotes: { plesterCepat: 'Sisa 4 pcs, perlu isi ulang 6 pcs' },
          kotakTertutup: 'Ya',
          pemeriksaName: 'Dedi Handoko',
          catatan: 'Plester cepat berkurang, permintaan isi ulang diajukan ke Farmasi.',
          updatedAt: '2026-11-11T10:00:00.000Z',
        },
      },
      updatedAt: '2026-11-11T10:00:00.000Z',
    },
    {
      id: 'p3k-04',
      no: 4,
      nomor: 'P3K-A-04',
      tipeKotak: 'Tipe A',
      lantai: 'LANTAI 2',
      lokasi: 'Area Depo Farmasi Rawat Jalan',
      unitRuangan: 'Farmasi',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          tanggalDiperiksa: '2026-11-11',
          itemChecks: buildAllOkChecks(),
          kotakTertutup: 'Ya',
          pemeriksaName: 'Dedi Handoko',
          updatedAt: '2026-11-11T10:30:00.000Z',
        },
      },
      updatedAt: '2026-11-11T10:30:00.000Z',
    },
    {
      id: 'p3k-05',
      no: 5,
      nomor: 'P3K-A-05',
      tipeKotak: 'Tipe A',
      lantai: 'BASEMENT',
      lokasi: 'Ruang Workshop FMSGA & Teknisi',
      unitRuangan: 'FMSGA / Engineering',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          tanggalDiperiksa: '2026-11-12',
          itemChecks: buildAllOkChecks(),
          kotakTertutup: 'Ya',
          pemeriksaName: 'Dedi Handoko',
          updatedAt: '2026-11-12T08:45:00.000Z',
        },
      },
      updatedAt: '2026-11-12T08:45:00.000Z',
    },
    {
      id: 'p3k-06',
      no: 6,
      nomor: 'P3K-A-06',
      tipeKotak: 'Tipe A',
      lantai: 'LANTAI 3',
      lokasi: 'Ruang CSSD & Laundry Bersih',
      unitRuangan: 'CSSD',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {
        Nov: {
          tanggalDiperiksa: '2026-11-12',
          itemChecks: buildAllOkChecks(),
          kotakTertutup: 'Ya',
          pemeriksaName: 'Dedi Handoko',
          updatedAt: '2026-11-12T09:30:00.000Z',
        },
      },
      updatedAt: '2026-11-12T09:30:00.000Z',
    },
    {
      id: 'p3k-07',
      no: 7,
      nomor: 'P3K-A-07',
      tipeKotak: 'Tipe A',
      lantai: 'BINAKARSA LT 6',
      lokasi: 'Manajemen Office Binakarsa Lt. 6',
      unitRuangan: 'Office Manajemen',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {},
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
    {
      id: 'p3k-08',
      no: 8,
      nomor: 'P3K-A-08',
      tipeKotak: 'Tipe A',
      lantai: 'BASEMENT',
      lokasi: 'Area Dapur Gizi & Area Bongkar Muat',
      unitRuangan: 'Gizi & Logistik',
      pic: 'Dedi Handoko',
      year: 2026,
      inspections: {},
      updatedAt: '2026-11-01T08:00:00.000Z',
    },
  ];
}
