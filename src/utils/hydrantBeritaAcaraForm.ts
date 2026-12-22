import type { HydrantBeritaAcaraPayload } from '../types/hse';

/**
 * Struktur Berita Acara Uji Fungsi Hydrant Indoor/Gedung mengikuti
 * persis dokumen unggahan pengguna
 * (BERITA_ACARA_TESCOMISIONING_HYDRANT_INDOOR__MHKN): logo Mayapada
 * kecil kiri atas tiap halaman, judul "BERITA ACARA" tengah, Perihal
 * dan Lampiran, paragraf pembuka, daftar hasil uji bernomor,
 * paragraf rekomendasi HSE bernomor dengan rincian rentang tekanan
 * pompa, penutup, blok penandatangan Pembuat Laporan / Pelaksana
 * Kegiatan / Mengetahui, lalu halaman DOKUMENTASI berisi tanggal dan
 * foto-foto dua kolom.
 *
 * Rentang tekanan pompa adalah teks isian mengikuti dokumen acuan
 * (dapat diubah petugas); aplikasi tidak memakainya sebagai ambang
 * lulus/gagal karena standar tekanan/debit resmi masih menunggu
 * keputusan pengguna.
 */

export const HYDRANT_BERITA_ACARA_SUBCATEGORY =
  'Berita Acara Uji Fungsi Hydrant Indoor/Gedung';

export function emptyHydrantBeritaAcara(): HydrantBeritaAcaraPayload {
  const today = new Date().toISOString().slice(0, 10);
  return {
    perihal: 'Uji Fungsi Hydrant Indoor/Gedung',
    lampiran: '1 Halaman',
    tanggalUji: today,
    waktuUji: '',
    bagianPelaksana: 'Security dan FMS (Facility Management & Safety)',
    areaLokasi: '',
    kondisiValve: '',
    kondisiNozzle: '',
    kondisiSelang: '',
    tekananAirBar: '',
    pompaDigunakan: 'Jocky Pump',
    hasilLainnya: '',
    rekomendasiStandar:
      'Melakukan pengecekan tekanan pompa air hydrant sesuai dengan standar National Fire Protection Association (NFPA) 20 tentang standar yang mengatur instalasi pompa dan perlengkapannya sebagai sistem pemadam kebakaran agar dapat bekerja maksimal saat keadaan darurat dan SNI 9038-2:2021 tentang Inspeksi, pengujian dan pemeliharaan sistem proteksi kebakaran - Bagian 2 : Sistem proteksi kebakaran berbasis air dan khusus',
    tekananPompaElektrik: '4-8 bar atau 4-10 bar',
    tekananPompaJockey: '6-8 bar atau 8-10 bar',
    tekananPompaDiesel: '3-8 bar atau 3-10 bar',
    rekomendasiTindakLanjut:
      'Sehubungan dengan (rekomendasi No. 1) pengecekan tekanan pompa air hydrant berkala dilakukan oleh Facility Management Service (FMS) MHKN dengan menggunakan alat Pitot gauge/Test Pressure Pump dan melakukan perbaikan karet seal valve dan nozzle hydrant',
    deadlineTindakLanjut: '',
    rekomendasiLainnya: '',
    kotaBeritaAcara: 'Jakarta',
    tanggalBeritaAcara: today,
    namaPembuatLaporan: 'Dedi Handoko',
    jabatanPembuatLaporan: 'Fire Safety Management',
    namaPelaksana1: 'Slamet Efendi',
    jabatanPelaksana1: 'Facility & Maintenance',
    namaPelaksana2: 'Muh Wildan Habibie',
    jabatanPelaksana2: 'Chief Security',
    namaMengetahui1: 'Suwari',
    jabatanMengetahui1: 'Kadept FMSGA',
    namaMengetahui2: 'dr. Deasy Sugesty, MARS',
    jabatanMengetahui2: 'Hospital Director',
    dokumentasiTanggal: today,
    dokumentasiFoto: [],
  };
}

const HARI_ID = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];

/** "19 Desember 2026" dari tanggal ISO; kosong bila tidak valid. */
export function formatTanggalPanjangId(isoDate?: string): string {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Nama hari huruf kecil mengikuti dokumen acuan ("hari sabtu"). */
export function namaHariId(isoDate?: string): string {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return '';
  return HARI_ID[parsed.getDay()] ?? '';
}

/** "09.00" dari "09:00"; apa adanya bila format lain. */
export function formatWaktuTitik(waktu?: string): string {
  if (!waktu) return '';
  return waktu.replace(':', '.');
}

function barisLainnya(teks?: string): string[] {
  return (teks ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Daftar hasil uji bernomor persis urutan dokumen acuan:
 * 1 valve, 2 nozzle, 3 selang, 4 tekanan air + pompa, lalu baris
 * tambahan bebas bila diisi.
 */
export function buildHydrantHasilUji(d: HydrantBeritaAcaraPayload): string[] {
  const lines: string[] = [];
  if (d.kondisiValve?.trim()) lines.push(d.kondisiValve.trim());
  if (d.kondisiNozzle?.trim()) lines.push(d.kondisiNozzle.trim());
  if (d.kondisiSelang?.trim()) lines.push(d.kondisiSelang.trim());
  const tekanan = d.tekananAirBar?.trim();
  const pompa = d.pompaDigunakan?.trim();
  if (tekanan || pompa) {
    lines.push(
      `Tekanan Air ${tekanan ? `${tekanan} bar` : ''}${pompa ? ` Menggunakan ${pompa}` : ''}`
        .replace(/\s+/g, ' ')
        .trim()
    );
  }
  lines.push(...barisLainnya(d.hasilLainnya));
  return lines;
}

/** Rincian rentang tekanan pompa (tanda hubung) mengikuti acuan. */
export function buildHydrantTekananPompa(
  d: HydrantBeritaAcaraPayload
): Array<{ label: string; nilai: string }> {
  return [
    { label: 'Pompa Elektrik', nilai: d.tekananPompaElektrik?.trim() ?? '' },
    { label: 'Pompa Jockey', nilai: d.tekananPompaJockey?.trim() ?? '' },
    { label: 'Pompa Diesel', nilai: d.tekananPompaDiesel?.trim() ?? '' },
  ].filter((row) => row.nilai);
}

/**
 * Rekomendasi tindak lanjut lengkap dengan deadline mengikuti acuan:
 * "... dengan deadline 31 desember 2026."
 */
export function buildHydrantRekomendasiTindakLanjut(
  d: HydrantBeritaAcaraPayload
): string {
  const base = d.rekomendasiTindakLanjut?.trim() ?? '';
  const deadline = formatTanggalPanjangId(d.deadlineTindakLanjut);
  if (!base && !deadline) return '';
  if (!deadline) return base;
  const deadlineLower = deadline.replace(
    /([A-Za-z]+)/,
    (m) => m.charAt(0).toLowerCase() + m.slice(1)
  );
  return `${base} dengan deadline ${deadlineLower}.`.replace(/\s+/g, ' ');
}

export function buildHydrantRekomendasiLainnya(
  d: HydrantBeritaAcaraPayload
): string[] {
  return barisLainnya(d.rekomendasiLainnya);
}

/** Paragraf pembuka persis pola kalimat dokumen acuan. */
export function buildHydrantParagrafPembuka(
  d: HydrantBeritaAcaraPayload
): string {
  const hari = namaHariId(d.tanggalUji);
  const tanggal = formatTanggalPanjangId(d.tanggalUji);
  const waktu = formatWaktuTitik(d.waktuUji);
  const bagian = d.bagianPelaksana?.trim();
  const area = d.areaLokasi?.trim();
  return (
    `Pada hari ${hari}, tanggal ${tanggal}` +
    `${waktu ? ` pukul ${waktu} WIB` : ''} telah dilakukan uji fungsi ` +
    `terhadap hydrant Indoor/Gedung yang dilakukan oleh bagian ${bagian || '-'}` +
    `${area ? ` di area ${area}` : ''} Mayapada Hospital Kuningan.`
  );
}
