/**
 * Checklist Facility Tour MHG (FMSGA) — enam bagian dari Excel unggahan
 * pengguna `2026.MHG. Checklist Facility Tour FMSGA.xlsx`
 * (sheet BIOMEDIS, KESLING, FMS - SIPIL, GA, K3, FMS).
 * Item: [Kategori Unit, Ruangan/Area Spesifik, Item Pemeriksaan,
 * Standar/Kriteria] — kolom standar kosong pada sheet GA/K3/FMS yang
 * memang tidak punya kolom standar. Skor mengikuti legenda sheet:
 * 10 = Sesuai standar (Baik), 0 = Tidak sesuai standar (Kurang),
 * NA = Tidak berlaku/tidak ditemukan. Persentase = total skor /
 * (10 x jumlah item diperiksa, NA tidak dihitung) x 100%.
 */
export type RondeMhgSectionId = 'biomedis' | 'kesling' | 'fms-sipil' | 'ga' | 'k3' | 'fms';

export interface RondeMhgSection {
  id: RondeMhgSectionId;
  label: string;
  sheet: string;
  title: string;
  subtitle: string;
  hasStandard: boolean;
  items: [string, string, string, string][];
}

export const RONDE_MHG_LEGENDA =
  'Legenda Skor:  10 = Sesuai standar (Baik)   |   0 = Tidak sesuai standar (Kurang)   |   NA = Tidak berlaku/tidak ditemukan pada ruangan ini. Isi berdasarkan pengamatan langsung di lapangan, bukan dokumen.';
export const RONDE_MHG_RUMUS =
  'Rumus Hitung Presentase Hasil Skor : Total skor / Total kategori yang diperiksa (NA tidak dihitung pembagi) x 100%';

export const RONDE_MHG_SECTIONS: RondeMhgSection[] = [
 {
  "id": "biomedis",
  "label": "Biomedis",
  "sheet": "BIOMEDIS",
  "title": "CHECKLIST FACILITY TOUR FMGA – BAGIAN BIOMEDIS",
  "subtitle": "Observasi kondisi, pemeliharaan, kalibrasi, dan ketertelusuran alat medis — hanya pada unit yang memiliki/menggunakan alat medis",
  "hasStandard": true,
  "items": [
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Stiker Preventive Maintenance (PM) pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum melewati jadwal PM)"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Stiker kalibrasi pada alat medis",
    "Tertempel, jelas terbaca, dan masih berlaku (belum expired)"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kesesuaian nomor seri (SN) alat dengan sertifikat kalibrasi / label",
    "SN pada alat sama dengan SN pada sertifikat/label"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Fungsi alat medis saat dicoba/dioperasikan",
    "Alat berfungsi normal, tidak ada gangguan/kerusakan"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kepatuhan jadwal kalibrasi",
    "Tidak ditemukan alat yang kalibrasinya sudah lewat jadwal/expired"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Label aset/inventaris pada alat medis",
    "Jelas, terbaca, dan kode sesuai dengan data ASPAK/inventaris"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Ketertelusuran alat",
    "Alat mudah ditelusuri sesuai catatan lokasi; tidak ada alat berpindah unit tanpa berita acara"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Checklist pemeliharaan harian/berkala di unit",
    "Terisi rapi, lengkap, dan logis (tidak ada kejanggalan tanggal/paraf)"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Penandaan alat rusak/dalam perbaikan",
    "Alat kondisi rusak diberi label “Rusak / Dalam Perbaikan” dan tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Status alat dalam daftar recall (jika ada)",
    "Alat yang masuk daftar recall pabrikan/FDA tidak digunakan"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Pemahaman petugas/PJ unit terhadap prioritas & pelaporan alat",
    "Petugas memahami klasifikasi risiko alat dan alur pelaporan kerusakan"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Pencatatan alat pinjaman antar unit (jika ada)",
    "Waktu pinjam/kembali serta kondisi laik fungsi tercatat lengkap"
   ]
  ]
 },
 {
  "id": "kesling",
  "label": "Kesling",
  "sheet": "KESLING",
  "title": "CHECKLIST FACILITY TOUR FMGA – BAGIAN KESLING",
  "subtitle": "Observasi pengelolaan limbah, B3, dan kebersihan lingkungan",
  "hasStandard": true,
  "items": [
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "TPS B3 sentral",
    "Terkunci, berlabel, tertata rapi sesuai kategori limbah"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Signage keselamatan area TPS B3",
    "Lengkap (dilarang masuk selain petugas, wajib APD, area berbahaya, dsb.) dan area terpantau CCTV"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Debit air limbah masuk (inlet)",
    "Sesuai kapasitas desain, tidak melebihi kapasitas terpasang, tidak ada limpahan/overflow di bak inlet"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Screen bar / saringan kasar inlet",
    "Bersih dari sampah padat, tidak tersumbat, rutin dibersihkan oleh petugas"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Bak ekualisasi",
    "Berfungsi normal, tidak meluap, pengadukan/pencampuran merata"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Proses biologis (aerasi / lumpur aktif)",
    "Blower/aerator berfungsi baik, gelembung udara merata di seluruh permukaan bak, warna lumpur aktif coklat kekuningan normal (tidak hitam/berbau busuk)"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Bak sedimentasi / klarifier",
    "Lumpur mengendap dengan baik, air di permukaan terlihat jernih, tidak ada carry-over lumpur ke bak berikutnya"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Sistem disinfeksi (klorinasi / UV)",
    "Berfungsi baik; kadar klorin sisa pada outlet sesuai baku mutu (jika tersedia alat ukur/test kit di lapangan)"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Kualitas visual air limbah olahan (outlet)",
    "Jernih, tidak berbau menyengat, tidak berbusa berlebihan"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Panel kontrol & kelistrikan STP",
    "Panel tertutup rapi, indikator/lampu status menyala normal, tidak ada tanda korsleting atau panas berlebih"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Pompa & blower STP",
    "Beroperasi normal, tidak ada suara/getaran yang tidak wajar, tidak ada kebocoran"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Genset / pompa cadangan (jika ada)",
    "Tersedia dan siap pakai untuk kondisi darurat/pemadaman listrik agar proses IPAL tidak terhenti"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Pengelolaan lumpur (sludge)",
    "Sludge tidak menumpuk berlebihan di bak; tersedia jadwal & catatan pengurasan/pembuangan lumpur berkala"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Bau di area STP dan sekitarnya",
    "Tidak tercium bau menyengat/busuk baik di area STP maupun area terdekat di sekitarnya"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Penyimpanan bahan kimia proses (klorin/kaporit, dsb.)",
    "Tersimpan sesuai standar B3: tertutup, berlabel, area kering, dan tidak terkena sinar matahari langsung"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Kepatuhan baku mutu limbah cair",
    "Tersedia hasil uji laboratorium berkala (bulanan/sesuai regulasi) dan hasilnya memenuhi baku mutu yang berlaku"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Kelengkapan dokumen operasional di lapangan",
    "SOP pengoperasian STP dan logbook harian (pH, debit, dsb.) terisi rutin dan tersedia di lokasi"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Pemahaman petugas operator STP",
    "Memahami alur proses, prosedur kondisi darurat/trouble, dan memiliki kontak vendor/teknisi bila terjadi gangguan"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Pengendalian vektor/hama di area STP",
    "Tidak ada indikasi hama (nyamuk, tikus, dsb.); tidak ada genangan air yang berpotensi menjadi sarang nyamuk"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Tempat sampah area publik",
    "Tidak overflow dan diangkut secara rutin"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Toilet umum",
    "Bersih, tidak berbau, ventilasi dan pencahayaan baik"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Pemilahan wadah sampah medis & non-medis",
    "Wadah sesuai warna standar (kuning=infeksius, hitam=domestik, dst.) dan tidak tercampur"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kondisi limbah di unit / TPS sementara",
    "Tidak menumpuk/overload, diangkut sesuai jadwal"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Wadah limbah B3 di unit (jika ada)",
    "Tertutup, berlabel simbol B3 sesuai jenis, label tidak pudar/rusak"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Ketersediaan Spill Kit di area berisiko",
    "Tersedia, mudah diakses, berlabel, isi lengkap (absorban, sarung tangan, masker, apron) dan tidak kedaluwarsa"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Penyimpanan bahan B3 di unit (jika ada)",
    "Sesuai daftar inventaris, berlabel, MSDS tersedia, disimpan sesuai klasifikasi bahaya, area terkunci & rapi"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kualitas lingkungan kerja (pencahayaan & kebisingan)",
    "Pencahayaan cukup untuk aktivitas kerja, tidak bising berlebihan, tidak berbau"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kualitas udara ruangan",
    "Sirkulasi udara baik (AC/exhaust berfungsi normal), tidak ada bau apek/lembab/tidak sedap"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Indikasi hama (pest)",
    "Tidak ditemukan hama aktif (kecoa, tikus, nyamuk, dsb.); trap pest control terpasang sesuai layout dan masih berfungsi"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Ketersediaan sarana cuci tangan",
    "Wastafel/hand sanitizer tersedia di titik wajib (nurse station, depan kamar, pintu masuk/keluar), berfungsi baik, dan terisi sabun/cairan"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kualitas air bersih / air minum (jika ada outlet di unit)",
    "Air jernih, tidak berbau, tidak berwarna; kran/outlet tidak bocor atau berkarat"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kebersihan umum area",
    "Lantai, permukaan kerja, dan furniture bersih, tidak berdebu, tidak ada tumpahan cairan/noda membandel"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kepatuhan label/simbol B3 sesuai standar (GHS)",
    "Simbol bahaya pada wadah/kemasan B3 sesuai jenisnya, tidak pudar, dan tidak tertukar dengan simbol lain"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kerapian & 5R area penyimpanan bahan/limbah",
    "Area tertata rapi, bebas barang tidak terpakai, sesuai prinsip 5R (Ringkas, Rapi, Resik, Rawat, Rajin)"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Tekanan udara ruangan khusus (bila berlaku: OK, Ruang Isolasi, Farmasi steril)",
    "Sesuai standar (tekanan positif untuk OK/ruang steril, tekanan negatif untuk ruang isolasi infeksius); terpantau melalui indikator/alat ukur tekanan"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Pemahaman petugas/PJ unit",
    "Memahami alur pemilahan limbah, prosedur tumpahan B3, dan lokasi Spill Kit"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Area pengomposan (jika ada)",
    "Bersih, tidak berbau, tidak mengundang vektor/hama"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Wadah sampah organik",
    "Tersedia terpisah dan tidak tercampur sampah plastik/anorganik"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Proses komposting",
    "Berjalan aktif secara fisik (bukan hanya dokumen)"
   ]
  ]
 },
 {
  "id": "fms-sipil",
  "label": "FMS-Sipil",
  "sheet": "FMS - SIPIL",
  "title": "CHECKLIST FACILITY TOUR FMGA – BAGIAN SIPIL",
  "subtitle": "Observasi kondisi fisik bangunan, struktur, dan prasarana",
  "hasStandard": true,
  "items": [
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "ICU (Intensive Care Unit)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "ICCU / CVCU (Intensive Cardiac Care Unit)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "NICU (Neonatal Intensive Care Unit)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "PICU (Pediatric Intensive Care Unit)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "HCU (High Care Unit)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "IGD / UGD (Instalasi Gawat Darurat)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "Kamar Operasi / IBS (Instalasi Bedah Sentral)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "Ruang Bersalin / VK (Delivery Room)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Critical",
    "Ruang Isolasi (Tekanan Negatif / Infeksius)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "IPD Non-Critical",
    "Ruang Rawat Inap Reguler (VIP / Kelas I / II / III)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "OPD",
    "Poliklinik Rawat Jalan (OPD)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Laboratorium (Patologi Klinik)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Radiologi (X-Ray / CT Scan / MRI / USG)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Farmasi (Instalasi Farmasi / Depo Obat)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "CSSD (Central Sterile Supply Department)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Hemodialisa",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Fisioterapi / Rehabilitasi Medik",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Bank Darah / UTD (Unit Transfusi Darah)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Endoskopi",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Medis",
    "Kamar Jenazah (Instalasi Pemulasaraan Jenazah)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Penunjang Umum",
    "Penunjang Umum (Kantor, Gudang, Genset, Workshop, dll.)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Struktur bangunan rumah STP (atap & dinding)",
    "Tidak bocor, tidak retak; atap dan talang berfungsi baik melindungi peralatan dari hujan"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Kondisi bak-bak beton (inlet, ekualisasi, aerasi, sedimentasi, klorinasi)",
    "Tidak ada retak struktural, tidak bocor/rembes, permukaan beton tidak keropos/terkelupas"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Penutup / cover bak",
    "Kuat menahan beban, terpasang rapat dan aman (tidak ada celah jatuh), mudah dibuka untuk keperluan perawatan"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Tangga akses & railing pengaman ke bak",
    "Tersedia, kokoh, tidak berkarat, aman digunakan petugas saat perawatan/pemeriksaan"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Pondasi mesin / pompa / blower",
    "Tidak retak/bergeser; dudukan mesin kokoh, tidak ada getaran berlebih yang berpotensi merusak struktur"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Ventilasi ruang STP",
    "Memadai untuk mencegah akumulasi gas berbahaya (H2S/metana); tersedia bukaan/exhaust yang berfungsi baik"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Jalur akses menuju STP",
    "Tidak becek/tergenang, permukaan tidak licin, aman dilalui petugas termasuk saat membawa peralatan"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Sistem drainase sekitar bangunan STP",
    "Tidak ada genangan/luapan air hujan di sekitar bangunan yang berpotensi masuk ke dalam sistem"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Pagar / pembatas keamanan area STP",
    "Terpasang mengelilingi area berbahaya (bak terbuka), kondisi kokoh dan dapat dikunci"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Pencahayaan area STP",
    "Cukup untuk aktivitas pemeriksaan dan perawatan siang/malam, termasuk penerangan darurat bila diperlukan"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Struktur bangunan (dinding, kolom, balok, pondasi)",
    "Tidak ada retak/deformasi; cat & plesteran tidak mengelupas/belang/berjamur; dinding tidak menggembung/melengkung; tidak ada rembesan air/kelembaban"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kondisi plafon",
    "Tidak ada noda akibat bocor; plafon utuh, tidak retak/longgar, tidak melengkung/lapuk"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kondisi dak/atap",
    "Tidak ada tetesan air; plafon tidak bernoda; talang berfungsi baik"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kondisi lantai & keramik",
    "Tidak ada genangan/rembesan/bau lembab; permukaan rata tidak bergelombang; tidak ada keramik pecah/lepas; tidak ada celah/lubang berbahaya; nat tidak terkikis"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kebocoran dinding",
    "Tidak ada bercak air, tidak ada jamur, cat tidak mengelupas"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Kondisi pintu & jendela",
    "Tidak ada retak/goresan pada HPL; material kuat, tidak lapuk/berkarat; mudah dibuka-tutup; engsel/rel/kunci/gagang pintu berfungsi baik (cek random floor hinge bila digunakan)"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Pintu darurat & jalur evakuasi",
    "Pintu darurat tidak terkunci/tidak terhalang barang dan membuka searah evakuasi; rambu jalur evakuasi & titik kumpul jelas terbaca dan menyala"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Instalasi listrik (stop kontak, saklar, panel)",
    "Stop kontak & saklar tidak rusak/retak; kabel tidak terkelupas/menjuntai; panel listrik tertutup rapi dan tidak ada indikasi terbakar/panas berlebih"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Sistem penerangan umum & darurat",
    "Lampu ruangan menyala normal; lampu darurat (emergency lamp) menyala saat diuji/saat listrik padam"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Sistem tata udara (AC)",
    "Unit AC tidak bocor/menetes air, tidak berjamur/berdebu berlebih pada kisi-kisi, aliran udara dingin normal"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Toilet / kamar mandi (jika ada di area)",
    "Closet, wastafel, dan kran berfungsi baik tanpa kebocoran; lantai tidak licin; exhaust fan berfungsi dan tidak berbau"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Aksesibilitas difabel (khusus area yang dilalui pasien/publik)",
    "Ramp landai sesuai standar, handrail kokoh dan terpasang aman, guiding block tersedia dan tidak terhalang"
   ],
   [
    "Publik Area",
    "Publik Area (Lobby, Koridor, Lift, Tangga, Area Parkir, dll.)",
    "Furniture & fixed asset ruangan",
    "Kursi, meja, lemari, nurse station, dan perabot tertanam kokoh, tidak rusak/patah, aman digunakan"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Kontur & permukaan tanah",
    "Tidak ambles, tidak longsor, permukaan stabil dan aman dilalui"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Drainase & saluran air",
    "Bersih, tidak tersumbat; air mengalir lancar saat hujan; tidak ada genangan"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Paving / jalur pejalan kaki",
    "Permukaan rata, tidak licin; tidak ada paving pecah/lepas; aman untuk pasien, pengunjung, dan staf"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Keamanan area landscape",
    "Tidak ada lubang terbuka; penutup saluran kuat & aman; pagar/handrail berfungsi baik"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Jalanan mobil/motor",
    "Aspal tidak berlubang; paving tidak bergelombang/terangkat; batu alam tidak bergelombang/terangkat"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Gutter / saluran pembuangan air",
    "Gutter di area parkir dan area jalan tidak tersumbat"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Penerangan area luar (taman/jalan/parkir)",
    "Lampu luar berfungsi baik, menyala saat malam hari, tidak ada titik gelap yang berisiko terhadap keamanan"
   ],
   [
    "Landscape",
    "Landscape (Taman, Jalan Lingkungan, Drainase Luar Gedung)",
    "Signage & rambu luar ruangan",
    "Papan nama, rambu arah, dan rambu parkir jelas terbaca dan dalam kondisi baik (tidak pudar/rusak)"
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "CCTV STP",
    "Terpasang CCTV untuk Monitoring operasional, pengamanan aset, pengawasan akses, dan investigasi apabila terjadi insiden di area IPAL."
   ],
   [
    "STP / IPAL",
    "STP / IPAL (Sewage Treatment Plant)",
    "Stiker K3 ( APD, Bahaya Listrik, Bahaya Bahan Kimia, Biohazard, Dilarang Masuk, Dilarang Merokok, Jalur Evakuasi, APAR, Hydrant, P3K, Titik Kumpul, nomor Darurat",
    "Terpasang sesuai area, kondisi baik, jelas terlihat, mudah dibaca, dan sesuai dengan potensi bahaya di lokasi."
   ]
  ]
 },
 {
  "id": "ga",
  "label": "GA",
  "sheet": "GA",
  "title": "CHECKLIST FACILITY TOUR FMGA – BAGIAN GA",
  "subtitle": "Observasi terkait kebersihan keamanan dan kerapihan",
  "hasStandard": false,
  "items": [
   [
    "Area Luar/ Landscape",
    "Gardener",
    "Tidak ada tanaman yang mati",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Gardener",
    "Tidak ada ranting/sampah berserakan",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Gardener",
    "Kunjungan HO pihak ke 3",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Gardener",
    "Tidak ada peralatan yang rusak",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Parkir",
    "Boom gate parkir dalam keadaan baik, tidak rusak, tidak eror, tidak patah",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Parkir",
    "Terdapat signage alur parkir",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Parkir",
    "Seluruh tombol berfungsi (termasuk tombol bantuan jika ada)",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Parkir",
    "Memberikan laporan bukti pajak tiap bulan",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Parkir",
    "Ketersediaan HT dan berfungsi dengan baik",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Parkir",
    "Memberikan laporan kendaraan harian",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Parkir",
    "Personil memiliki grooming yang baik (sesuai SLA yang berlaku)",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Kebersihan",
    "Tong sampah 3 jenis",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Kebersihan",
    "Tidak ada sampah berserakan di area luar (area parkir)",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Kebersihan",
    "Hydrant Outdoor dalam keadaan bersih",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Kebersihan",
    "ACP  dalam keadaan bersih / ada jadwal pembersihan",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Kebersihan",
    "Kaca luar  dalam keadaan bersih / ada jadwal pembersihan",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah B3",
    "Ada pintu yang tertutup dan bisa terkunci",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah B3",
    "Tersedia handsoap",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah B3",
    "Tersedia hand towel",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah B3",
    "Watafel dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah B3",
    "Sampah tidak berserakan",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah B3",
    "Exhaust tidak kotor",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah Domestik",
    "Ada pintu yang tertutup dan bisa dikunci",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah Domestik",
    "Tersedia handsoap",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah Domestik",
    "Tersedia hand towel",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah Domestik",
    "Watafel dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah Domestik",
    "Tersedia timbangan",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah Domestik",
    "Sampah tidak berserakan",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Sampah Domestik",
    "Exhaust tidak kotor",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Area Luar/ Landscape",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Parkir",
    "Terdapat kaca cembung pemantau parkir",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Parkir",
    "Terdapat signage alur parkir",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Parkir",
    "Tidak ada area yang tertabrak/srempet",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Parkir",
    "Terdapat penamaan lantai parkir",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Kebersihan",
    "Tong sampah 3 jenis",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Kebersihan",
    "Tidak ada sampah berserakan di area luar (area parkir)",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Gedung Parkir / Area Parkir",
    "Security",
    "Mengisi checklist apar & Hydrant",
    ""
   ],
   [
    "Lobby",
    "Tenant",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Lobby",
    "Tenant",
    "Wastafel berfungsi",
    ""
   ],
   [
    "Lobby",
    "Tenant",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Lobby",
    "Tenant",
    "Tersedia pembayaran QRis",
    ""
   ],
   [
    "Lobby",
    "Tenant",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Lobby",
    "Tenant",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Tersedia tempat payung",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Tersedia pengharum ruangan",
    ""
   ],
   [
    "Lobby",
    "Kebersihan",
    "Piano dalam keadaan bersih (jika ada)",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Toilet dalam keadaan bersih (closet tidak kuning/ada lingkaran kerak air)",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tersedia handsoap",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tersedia pengharum ruangan",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Tersedia lady bin (pada toilet wanita)",
    ""
   ],
   [
    "Lobby",
    "Public Toilet",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Lobby",
    "ATM area",
    "Tersedia CCTV dari masing-masing tenant",
    ""
   ],
   [
    "Lobby",
    "ATM area",
    "Area bersih (termasuk ATM tidak berdebu)",
    ""
   ],
   [
    "Lobby",
    "ATM area",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Lobby",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Service Lift",
    "Signage",
    "Penamaan lantai / direction",
    ""
   ],
   [
    "Service Lift",
    "Signage",
    "Sticker Tombol darurat / informasi terkait",
    ""
   ],
   [
    "Service Lift",
    "Signage",
    "Penamaan lift (signage)",
    ""
   ],
   [
    "Service Lift",
    "Kebersihan",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Service Lift",
    "Kebersihan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Service Lift",
    "Kebersihan",
    "Dinding dan kaca dalam keadaan bersih",
    ""
   ],
   [
    "Service Lift",
    "Security",
    "Speaker berfungsi dan security sigap tanggap menjawab / responsif",
    ""
   ],
   [
    "Service Lift",
    "Security",
    "Melakukan pemeriksaan berkala tombol emergency",
    ""
   ],
   [
    "Fire Lift",
    "Signage",
    "Penamaan lantai / direction",
    ""
   ],
   [
    "Fire Lift",
    "Signage",
    "Sticker Tombol darurat / informasi terkait",
    ""
   ],
   [
    "Fire Lift",
    "Signage",
    "Penamaan Lift (signage)",
    ""
   ],
   [
    "Fire Lift",
    "Kebersihan",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Fire Lift",
    "Kebersihan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Fire Lift",
    "Kebersihan",
    "Dinding dan kaca dalam keadaan bersih",
    ""
   ],
   [
    "Fire Lift",
    "Security",
    "Speaker berfungsi dan security sigap tanggap menjawab / responsif",
    ""
   ],
   [
    "Fire Lift",
    "Security",
    "Melakukan pemeriksaan berkala tombol emergency",
    ""
   ],
   [
    "Passenger Lift",
    "Signage",
    "Penamaan lantai / direction",
    ""
   ],
   [
    "Passenger Lift",
    "Signage",
    "Sticker Tombol darurat / informasi terkait",
    ""
   ],
   [
    "Passenger Lift",
    "Signage",
    "Penamaan lift (signage)",
    ""
   ],
   [
    "Passenger Lift",
    "Kebersihan",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Passenger Lift",
    "Kebersihan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Passenger Lift",
    "Kebersihan",
    "Dinding dan kaca dalam keadaan bersih",
    ""
   ],
   [
    "Passenger Lift",
    "Security",
    "Speaker berfungsi dan security sigap tanggap menjawab / responsif",
    ""
   ],
   [
    "Passenger Lift",
    "Security",
    "Melakukan pemeriksaan berkala tombol emergency",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "TV bagian belakang ter dusting (jika ada)",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "Meja Administrasi dalam keadaan bersih",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "Lukisan/artificial dalam keadaan tidak rusak dan tidak kotor",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Registrasi /Administrasi",
    "Kebersihan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Area tangga darurat dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Tersedia handsoap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Tersedia handtowel",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan koridor",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Curtain dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Linen dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kamar Paien",
    "Pembersihan terminal cleaning 30 menit tercapai",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Curtain dalam keadaan bersih (tidak berjamur)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tidak ada karat di alat mandi (shower dan kran)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tidak ada sisa sampah / kotor di floordrain",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Pasien",
    "Tersedia tong sampah dan tutup berfungsi baik dengan tutup yang berfungsi baik",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Meja/furniture dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Janitor dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Sampah tertutup rapat",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Linen kotor tidak berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Dirty Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Lemari linen dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Linen tidak ada yang bernoda di dalam lemari (termasuk ada helai rambut rontok)",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Linen dilakukan pencatatan pada kartu stock",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Clean Utility",
    "Pencatatan suhu kelembaban dilakukan pencatatan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah dan tutup berfungsi baik terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kepala Ruang",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kepala Ruang",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kepala Ruang",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kepala Ruang",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kepala Ruang",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kepala Ruang",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Kepala Ruang",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Depo Farmasi",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Depo Farmasi",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Depo Farmasi",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Depo Farmasi",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Depo Farmasi",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Kebersihan Depo Farmasi",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Ruang Rawat Inap",
    "Security",
    "Melakukan pendataan pasien dan penunggu pasien",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Tersedia tong sampah",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Area tangga darurat dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Tersedia handsoap",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Tersedia handtowel",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan koridor",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Curtain dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Linen dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handsoap",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handtowel",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tersedia handsoap",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tersedia pengharum ruangan",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Tersedia lady bin",
    ""
   ],
   [
    "IGD",
    "Public Toilet",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "IGD",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "IGD",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Meja/furniture dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Janitor dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Sampah tertutup rapat",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Linen kotor tidak berserakan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Dirty Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Lemari linen dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Linen tidak ada yang bernoda di dalam lemari (termasuk ada helai rambut rontok)",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Linen dilakukan pencatatan pada kartu stock",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Clean Utility",
    "Pencatatan suhu kelembaban dilakukan pencatatan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "IGD",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "IGD",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "IGD",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Farmasi IGD",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "IGD",
    "Farmasi IGD",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "IGD",
    "Farmasi IGD",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Farmasi IGD",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "IGD",
    "Farmasi IGD",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Farmasi IGD",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "IGD",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "IGD",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "IGD",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "IGD",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "IGD",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "IGD",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "IGD",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "IGD",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "IGD",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Area Poli",
    "Tenant",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Tenant",
    "Wastafel berfungsi",
    ""
   ],
   [
    "Area Poli",
    "Tenant",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Tenant",
    "Tersedia pembayaran QRis",
    ""
   ],
   [
    "Area Poli",
    "Tenant",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area Poli",
    "Tenant",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Area tangga darurat dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Tersedia handsoap",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Tersedia handtowel",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan koridor",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Curtain dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Linen dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handtowel",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tersedia handsoap",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tersedia pengharum ruangan",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Tersedia lady bin",
    ""
   ],
   [
    "Area Poli",
    "Public Toilet",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Meja/furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Janitor dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Sampah tertutup rapat",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Linen kotor tidak berserakan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Dirty Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Lemari linen dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Linen tidak ada yang bernoda di dalam lemari (termasuk ada helai rambut rontok)",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Linen dilakukan pencatatan pada kartu stock",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Clean Utility",
    "Pencatatan suhu kelembaban dilakukan pencatatan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Nurse Station",
    "1. Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Nurse Station",
    "2. Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Nurse Station",
    "3. Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Nurse Station",
    "4. Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Nurse Station",
    "5. Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Kebersihan Nurse Station",
    "6. Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Farmasi Poli",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area Poli",
    "Farmasi Poli",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area Poli",
    "Farmasi Poli",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Farmasi Poli",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area Poli",
    "Farmasi Poli",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Farmasi Poli",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Area Poli",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "MCU",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "MCU",
    "Ruang Tunggu",
    "Microwave dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Ruang Ganti",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Ruang Ganti",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Ruang Ganti",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "MCU",
    "Ruang Ganti",
    "Linen kotor tidak berserakan",
    ""
   ],
   [
    "MCU",
    "Ruang Ganti",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Tersedia handsoap",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Tersedia handtowel",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan koridor",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Curtain dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Linen dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handsoap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handtowel",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "MCU",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Meja/furniture dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Janitor dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Sampah tertutup rapat",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Linen kotor tidak berserakan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Dirty Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Lemari linen dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Linen tidak ada yang bernoda di dalam lemari (termasuk ada helai rambut rontok)",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Linen dilakukan pencatatan pada kartu stock",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Clean Utility",
    "Pencatatan suhu kelembaban dilakukan pencatatan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "MCU",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "MCU",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "MCU",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "MCU",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "MCU",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "MCU",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "MCU",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "MCU",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "MCU",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Dental",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Dental",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Tersedia handtowel",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Ruang Pemeriksaan Paien",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Dental",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Dental",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Dental",
    "Kebersihan Registrasi/admission",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Dental",
    "Kebersihan Registrasi/admission",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Dental",
    "Kebersihan Registrasi/admission",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Registrasi/admission",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Dental",
    "Kebersihan Registrasi/admission",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Kebersihan Registrasi/admission",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Dental",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Dental",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "Dental",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Dental",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Dental",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Dental",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Kamar Operasi",
    "Ruang Tunggu Dokter",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Ruang Tunggu Dokter",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Ruang Tunggu Dokter",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Kamar Operasi",
    "Ruang Tunggu Dokter",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Ruang Tunggu Dokter",
    "Ada pengharum ruangan",
    ""
   ],
   [
    "Kamar Operasi",
    "Ruang Tunggu Dokter",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Ruang Operasi",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Ruang Operasi",
    "Alat di area operasi dalam keadaan bersih (yang dibersihkan cs dan ajun)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Ruang Operasi",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Ruang Operasi",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Ruang Operasi",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Ruang Operasi",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Meja/furniture dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Janitor dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Sampah tertutup rapat",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Linen kotor tidak berserakan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Dirty Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Lemari linen dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Linen tidak ada yang bernoda di dalam lemari (termasuk ada helai rambut rontok)",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Linen dilakukan pencatatan pada kartu stock",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Operasi",
    "Kebersihan Clean Utility",
    "Pencatatan suhu kelembaban dilakukan pencatatan",
    ""
   ],
   [
    "Kamar Operasi",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Kamar Operasi",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "Kamar Operasi",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Kamar Operasi",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Kamar Operasi",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Kamar Operasi",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Ruang ICU",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Ruang ICU",
    "Tersedia tong sampah",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Ruang ICU",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Ruang ICU",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Ruang ICU",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Ruang ICU",
    "Alat di area kamar pasien dalam keadaan bersih (yang dibersihkan cs dan ajun)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Ruang ICU",
    "Linen dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Meja/furniture dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Janitor dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Sampah tertutup rapat",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Linen kotor tidak berserakan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Dirty Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Lemari linen dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Linen tidak ada yang bernoda di dalam lemari (termasuk ada helai rambut rontok)",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Linen dilakukan pencatatan pada kartu stock",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Kebersihan Clean Utility",
    "Pencatatan suhu kelembaban dilakukan pencatatan",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "ICU/HCU/ICCU",
    "Security",
    "Melakukan pendataan pasien dan penunggu pasien",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Tersedia tong sampah",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Tersedia handsoap",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Tersedia handtowel",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Ruang NICU",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "NICU",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "NICU",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "NICU",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "NICU",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "NICU",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "NICU",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "NICU",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "NICU",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "NICU",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "NICU",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "NICU",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "NICU",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "NICU",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "NICU",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "NICU",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Tersedia handsoap",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Tersedia handtowel",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Kamar Bayi",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Mengetahui posisi lokasi gatur",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Mengetahui posisi lokasi cctv terdekat",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Mengetahui jalur evakuasi",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Dapat mempraktekkan penggunaan APAR dan menjelaskan penggunaan hydran",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Mengisi checklist hydrant & APAR",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Dapat menjelaskan 8 kode darurat",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Kamar Bayi",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Endoskopi",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Endoskopi",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handsoap",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handtowel",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Ruang Tindakan",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Registrasi/admission",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Registrasi/admission",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Registrasi/admission",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Registrasi/admission",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Registrasi/admission",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Kebersihan Registrasi/admission",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Endoskopi",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Endoskopi",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "Endoskopi",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Endoskopi",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Endoskopi",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Endoskopi",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Endoskopi",
    "Security",
    "Memiliki pencatatan penunggu pasien",
    ""
   ],
   [
    "Kemoterapi",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Kemoterapi",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handsoap",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handtowel",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Ruang Tindakan",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Registrasi/admission",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Registrasi/admission",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Registrasi/admission",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Registrasi/admission",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Registrasi/admission",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Kebersihan Registrasi/admission",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Kemoterapi",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Kemoterapi",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "Kemoterapi",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Kemoterapi",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Kemoterapi",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Kemoterapi",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "HD",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "HD",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Tersedia tong sampah",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Tersedia handsoap",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Tersedia handtowel",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Ruang HD",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "HD",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Furniture bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "HD",
    "Kebersihan Nurse Station",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "HD",
    "Kebersihan Nurse Station",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "HD",
    "Kebersihan Nurse Station",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Nurse Station",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "HD",
    "Kebersihan Nurse Station",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Kebersihan Nurse Station",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "HD",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "HD",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "HD",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "HD",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "HD",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "HD",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Tersedia handsoap",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Tersedia handtowel",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Ruang CSSD",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "CSSD",
    "Kebersihan Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "CSSD",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "CSSD",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "CSSD",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Cath Lab",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Cath Lab",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Tersedia handsoap",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Tersedia handtowel",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Ruang Tindakan",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Registrasi/admission",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Registrasi/admission",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Registrasi/admission",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Registrasi/admission",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Registrasi/admission",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Kebersihan Registrasi/admission",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Cath Lab",
    "Security",
    "Tersedia Gatur",
    ""
   ],
   [
    "Cath Lab",
    "Security",
    "Memiliki list lokasi gatur",
    ""
   ],
   [
    "Cath Lab",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Cath Lab",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Cath Lab",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Cath Lab",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Tersedia handsoap",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Tersedia handtowel",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Eye washer dalam keadaan bersih",
    ""
   ],
   [
    "Farmasi",
    "Kebersihan Ruang Farmasi",
    "Body washer dalam keadaan bersih",
    ""
   ],
   [
    "Farmasi",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Farmasi",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Farmasi",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Farmasi",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Tersedia handsoap",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Tersedia handtowel",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Rekam Medis",
    "Kebersihan Rekam Medis",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Rekam Medis",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Rekam Medis",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Rekam Medis",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Rekam Medis",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Laboratorium",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Laboratorium",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Tersedia handsoap",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Tersedia handtowel",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Eyewasher dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Ruang Lab",
    "Body washer dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Registrasi/admission",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Registrasi/admission",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Registrasi/admission",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Registrasi/admission",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Registrasi/admission",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Kebersihan Registrasi/admission",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Laboratorium",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Laboratorium",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Laboratorium",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Laboratorium",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Fisioterapi",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Fisioterapi",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handsoap",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handtowel",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Ruang Tindakan",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Registrasi/admission",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Registrasi/admission",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Registrasi/admission",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Registrasi/admission",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Registrasi/admission",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Kebersihan Registrasi/admission",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Fisioterapi",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Fisioterapi",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Fisioterapi",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Fisioterapi",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Radiologi",
    "Ruang Tunggu",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Ruang Tunggu",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Ruang Tunggu",
    "Furnitur dalam keadaan bersih dan tidak rusak",
    ""
   ],
   [
    "Radiologi",
    "Ruang Tunggu",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Grab bar dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Apar dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Hydran dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Tersedia handsoap",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Tersedia handtowel",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan koridor",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Adanya pengharum ruangan",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handsoap",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Tersedia handtowel",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Ruang Tindakan",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Tersedia handsoap",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Pasien",
    "Lantai dalam keadaan bersih (tidak licin dan tidak rusak)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Toilet Staff",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Registrasi/admission",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Registrasi/admission",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Registrasi/admission",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Registrasi/admission",
    "Tersedia tong sampah terpisah infeksius dan non infeksius",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Registrasi/admission",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Kebersihan Registrasi/admission",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Radiologi",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Radiologi",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Radiologi",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Radiologi",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Grill AC dalam keadaan bersih / AC split",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Tersedia handsoap",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Tersedia handtowel",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Tidak ada api standby",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Gutter dalam keadaan bersih",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Panci/teflon/katel tidak hitam",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Tersedia Ansul",
    ""
   ],
   [
    "Gizi dan dapur",
    "Kebersihan Gizi dan dapur",
    "Ada monitoring kebersihan yang diketahui oleh kanit/kadep gizi",
    ""
   ],
   [
    "Gizi dan dapur",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Gizi dan dapur",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Gizi dan dapur",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Gizi dan dapur",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tersedia tong sampah",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tersedia handsoap",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Kaca - kaca lemari linen dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tersedia pencatatan suhu",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tersedia pencatatan pending",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tersedia pencatatan keluar masuk linen bersih",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Tersedia handsoap",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Watafel dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Keran air dalam keadaan bersih dan berfungsi",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Tersedia pencatatan linen kotor",
    ""
   ],
   [
    "Basement",
    "Linen kotor",
    "Tersedia timbangan",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Loker",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Loker",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Loker",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Loker",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Loker",
    "Ada pencatatan jadwal pembersihan area loker",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Toilet Karyawan",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Furniture dalam keadaan tidak rusak",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Furniture dalam keadaan tidak rusak",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tersedia tempat kunci loker",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tersedia tempat kunci master",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tersedia logbook medrep",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tersedia logbook laporan kehilangan",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tersedia logbook laporan kejadian",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tersedia logbook pekerjaan fms / vendor masuk",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Seluruh HT berfungsi",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Tidak ada peralatan security yang rusak",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tersedia logbook pemantauan cctv",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tersedia logbook serah terima pekerjaan",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Tidak ada sampah berserakan (termasuk pest yang mati)",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Alat kerja tidak berserakan",
    ""
   ],
   [
    "Basement",
    "Security",
    "Tidak ada puntung rokok",
    ""
   ],
   [
    "Basement",
    "Security",
    "Tidak ada yang merokok",
    ""
   ],
   [
    "Basement",
    "Security",
    "Mengisi checklist apar",
    ""
   ],
   [
    "Basement",
    "Security",
    "Mengisi checklist hydrant indoor",
    ""
   ],
   [
    "Area office",
    "Ruang Direktur",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Direktur",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Direktur",
    "Tidak ada furniture yang rusak",
    ""
   ],
   [
    "Area office",
    "Ruang Direktur",
    "Lukisan/artificial dalam keadaan tidak rusak dan tidak kotor",
    ""
   ],
   [
    "Area office",
    "Ruang Direktur",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Direktur",
    "Grill ac dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Direktur",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area office",
    "Ruang Kadiv",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Kadiv",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Kadiv",
    "Tidak ada furniture yang rusak",
    ""
   ],
   [
    "Area office",
    "Ruang Kadiv",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Kadiv",
    "Grill ac dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang Kadiv",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area office",
    "RuangKadep",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area office",
    "RuangKadep",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "RuangKadep",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "RuangKadep",
    "Tidak ada furniture yang rusak",
    ""
   ],
   [
    "Area office",
    "RuangKadep",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "RuangKadep",
    "Grill ac dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "RuangKadep",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area office",
    "Ruang karyawan",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area office",
    "Ruang karyawan",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang karyawan",
    "Furniture dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang karyawan",
    "Tidak ada furniture yang rusak",
    ""
   ],
   [
    "Area office",
    "Ruang karyawan",
    "Kaca dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang karyawan",
    "Grill ac dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Ruang karyawan",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Tidak ada sampa berserakan",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Ketepatan pengisian monitoring pembersihan",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Wastafel dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Keran dalam keadaan bersih tidak rusak",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Toilet dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Tersedia Hand dryer/Tissue hand towel",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Tersedia tissue jumbo roll",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Tersedia sticker hemat air, hemat tissue, tidak membuang sampah ke toilet",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Lantai dalam keadaan bersih (tidak rusak dan tidak licin)",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ],
   [
    "Area office",
    "Toilet",
    "Tersedia lady bin",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Tidak ada sampah berserakan",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Tidak ada bau tidak sedap",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Grill AC dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Wastafel / sink dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Kaca dalam keadaan bersih (termasuk tidak berjamur)",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Furniture tidak rusak",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Lantai tidak licin",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Lantai dalam keadaan bersih",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Tidak ada jamur/ karat pada keran",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Furniture tidak ada yang rusak",
    ""
   ],
   [
    "Area office",
    "Pantry",
    "Tersedia tong sampah dan tutup berfungsi baik",
    ""
   ]
  ]
 },
 {
  "id": "k3",
  "label": "HSE",
  "sheet": "K3",
  "title": "CHECKLIST FACILITY TOUR FMGA – BAGIAN HSE",
  "subtitle": "Observasi keamanan dan keselamatan",
  "hasStandard": false,
  "items": [
   [
    "Public Area",
    "Area Parkir Luar",
    "Tersedia Hydrant yang di lakukan checklist pemeriksaan",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Tersedia sticker/ signage cara pemakaian hydrant",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Tersedia area titik kumpul",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Tersedia penanda tempat titik kumpul",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Tersedia informasi larangan merokok dengan peraturan daerah yang berlaku",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Tidak ditemukan puntung rokok",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Tida ada yang menutupi akses hydrant",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Karyawan parkir mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Karyawan parkir mengetahui 8 kode darurat",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Security menegetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Luar",
    "Security mengetahui tugas dan tupoksinya terhadap 8 kode darurat",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Tersedia informasi larangan merokok dengan peraturan daerah yang berlaku",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Tidak ditemukan puntung rokok",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Kaca cembung area tikungan gedung parkir",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Penanda jalur evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Smoke detector tidak dalam keadaan tersegel",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area Parkir Gedung/ Basement",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Sign area apar",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Penanda jalur evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tersedia safety box",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tersedia papan petugas k3 harian yang selalu di update",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tidak ada lantai yang licin",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tidak ada jarum suntik bekas yang tercecer",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tidak ada cairan B3 yang disimpan sembarangan",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Public Area",
    "Area IGD",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Sign area apar",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Penanda jalur evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tersedia safety box",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tersedia papan petugas k3 harian yang selalu di update",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tidak ada lantai yang licin",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tidak ada jarum suntik bekas yang tercecer",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tidak ada cairan B3 yang disimpan sembarangan",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Karyawan parkir mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Karyawan parkir mengetahui 8 kode darurat",
    ""
   ],
   [
    "Public Area",
    "Area IPD",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Sign area apar",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Penanda jalur evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tersedia safety box",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tersedia papan petugas k3 harian yang selalu di update",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tidak ada lantai yang licin",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tidak ada jarum suntik bekas yang tercecer",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tidak ada cairan B3 yang disimpan sembarangan",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Public Area",
    "Area OPD",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Sign area apar",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Karyawan tenant mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Karyawan tenant mengetahui jalur evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Tidak ada kondisi api/kompor yang standby",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Public Area",
    "Area Tenant",
    "Karyawan menggunakan identitas / id card",
    ""
   ],
   [
    "Public Area",
    "Lift",
    "Tersedia cctv yang aktif",
    ""
   ],
   [
    "Public Area",
    "Lift",
    "Emergency call aktif dan ada respon dari security",
    ""
   ],
   [
    "Public Area",
    "Lift",
    "Tersedia cara penggunaan emergency call",
    ""
   ],
   [
    "Public Area",
    "Lift",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Sign area apar",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Karyawan area gizi mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Karyawan area gizi mengetahui jalur evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tidak ada kondisi api/kompor yang standby",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tidak ada bau gas (gudang penyimpanan gas LPG)",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Public Area",
    "Area Gizi dan Kitchen",
    "Karyawan menggunakan APD selama di area kitchen",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Sign area apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Karyawan area farmasi mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Karyawan area farmasi mengetahui jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tersedia eyewash",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "karyawan farmasi dapat menggunakan eyewash",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Barang tidak ada yg menumpuk sampai menyentuh plafon",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Farmasi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Sign area apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Karyawan rekam medis mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Karyawan rekam medis mengetahui jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Rekam Medis",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Sign area apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Karyawan fisioterapi mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Karyawan fisioterapi mengetahui jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Fisioterapi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Sign area apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Karyawan area Laboratorium mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Karyawan area Laboratorium  mengetahui jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tersedia shower emergency",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "karyawan laboratorium dapat menggunakan shower",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Laboratorium",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Sign area apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Karyawan area Radiologi mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Karyawan area Laboratorium  mengetahui jalur evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Penunjang Medis",
    "Radiologi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Karyawan area Dental mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Karyawan area Dental mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "Dental",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Karyawan area MCU mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Karyawan area MCU mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "MCU",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Karyawan area kamar operasi mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Karyawan area kamar operasi mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "Kamar Operasi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Karyawan area ICU / HCU / ICCU  mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Karyawan area ICU / HCU / ICCU mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Smoke detector tidak dalam keadaan tersegel",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "ICU / HCU / ICCU",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Karyawan area NICU mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Karyawan area NICU mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "NICU",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Karyawan area Kamar Bersalin dan Kamar Bayi  mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Karyawan area Kamar Bersalin dan Kamar Bayi  mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Smoke detector tidak dalam keadaan tersegel",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "Kamar Bersalin dan Kamar Bayi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Karyawan area Endoskopi  mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Karyawan area Endoskopi mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "Endoskopi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Karyawan area Kemoterapi   mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Karyawan area Kemoterapi  mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Smoke detector tidak dalam keadaan tersegel",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "Kemoterapi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Karyawan area Cathlab mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Karyawan area Cathlab mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "Cathlab",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "HD",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "HD",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "HD",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "HD",
    "Karyawan area HD mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "HD",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "HD",
    "Karyawan area HD mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "HD",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "HD",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "HD",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "HD",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "HD",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "HD",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "HD",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "HD",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Sign area apar",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Karyawan area CSSD mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Karyawan area CSSD mengetahui jalur evakuasi",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Medis",
    "CSSD",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Sign area apar",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Karyawan area Loading Dock  mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Karyawan area Loading Dock  mengetahui jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Basement",
    "Loading Dock",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Karyawan area Linen bersih mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Karyawan area Linen bersih mengetahui jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Basement",
    "Linen bersih",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Karyawan area Linen kotor mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Karyawan area Linen kotor mengetahui jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Basement",
    "Linen Kotor",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Karyawan area Gudang Umum mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Karyawan area Gudang Umum mengetahui jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Smoke detector tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Basement",
    "Gudang Umum",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Karyawan area Gudang Farmasi mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Karyawan area Gudang Farmasi mengetahui jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Smoke detector tidak dalam keadaan tersegel",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Karyawan area Gudang Farmasi mampu menggunakan eyewash",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Karyawan area Gudang Farmasi mampu menggunakan bodywash",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Basement",
    "Gudang Farmasi",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Safety Box K3 Lengkap Baju anti api dan perlengkapannya",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Chief security mengetahui tugasnya saat terjadi kebakaran",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Anggota security mengetahui cara menggunakan hydran",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Chief security mengetahui cara menggunakan hydran",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Anggota security mengetahui cara menggunakan APAR",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Chief security mengetahui cara menggunakan APAR",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Security mendapat pelatihan tanggap darurat bencana",
    ""
   ],
   [
    "Basement",
    "Ruang Security",
    "Security mengetahui kode-kode di Rumah Sakit",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Sign area APAR",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Karyawan area Ruang Control mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tersedia sign jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Karyawan area Ruang Control mengetahui jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Security mengetahui cara mengoperasionalkan cctv",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Security dapat menjawab emergency call",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Security mengetahui kode-kode di Rumah Sakit",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Smoke detector tidak dalam keadaan tersegel",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tersedia layout ruangan area beresiko",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tidak ada hazard (seperti lilitan kabel yang tidak rapih / keramik yang pecah/ elevasi yang tidak terlihat tanpa penanda/ area yang licin/ dan lainnya)",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tidak ada barang elektronik pribadi yang di bawa dari rumah (sambungan roll kabel pribadi/rice cooker/ lainnya)",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Tida ada yang menutupi akses hydrant / hydrant",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Karyawan mengetahui titik kumpul evakuasi",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Karyawan mengetahui 8 kode darurat",
    ""
   ],
   [
    "Basement",
    "Ruang Control",
    "Karyawan mengetahui no ext darurat",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Karyawan Outsourching mendapat edukasi cara penggunaan apar",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Karyawan Outsourching mengetahui jalur evakuasi",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Springkle dalam keadaan siap pakai tidak tersegel",
    ""
   ],
   [
    "Basement",
    "Ruang Outsourching",
    "Tidak ada area yang licin / tumpahan cairan",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tersedia APAR yang dilakukan checklist pemeriksaan",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tersedia cara penggunaan APAR",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Sign area APAR",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tersedia sticker hazard",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tersedia eyeshower",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tersedia Box APD",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tersedia kotak P3K",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tersedia sirkulasi udara",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Tidak ada tumpahan sampah B3",
    ""
   ],
   [
    "Area Luar",
    "Sampah Domestik dan B3",
    "Smoke detector tidak dalam keadaan tersegel",
    ""
   ]
  ]
 },
 {
  "id": "fms",
  "label": "FMS",
  "sheet": "FMS",
  "title": "CHECKLIST FACILITY TOUR FMGA – BAGIAN FMS",
  "subtitle": "Observasi terkait …..",
  "hasStandard": false,
  "items": [
   [
    "KELISTRIKAN (VISUAL)",
    "Panel",
    "Panel listrik (LVMDP/SDP): pintu terkunci, tidak ada kabel semrawut, tidak ada tanda panas/gosong, label jelas",
    ""
   ],
   [
    "KELISTRIKAN (VISUAL)",
    "Panel",
    "Ruang panel listrik (LVMDP/SDP/Panel Distribusi): akses tidak terhalang, pintu panel tertutup rapat, tidak dijadikan gudang",
    ""
   ],
   [
    "KELISTRIKAN (VISUAL)",
    "Panel",
    "Stop kontak/saklar tidak rusak, tidak pecah, kabel tidak terbuka (exposed wiring)",
    ""
   ],
   [
    "KELISTRIKAN (VISUAL)",
    "Panel",
    "Kabel menjuntai/tidak rapi di ceiling void atau lorong",
    ""
   ],
   [
    "KELISTRIKAN (VISUAL)",
    "Panel",
    "Grounding terminal/kabel grounding kendor atau putus (jika terlihat)",
    ""
   ],
   [
    "KELISTRIKAN (VISUAL)",
    "Panel",
    "Panel MDP/LVMDP/SDP/Sub Panel: fisik panel tidak berkarat/rusak, tidak ada suara berdengung/panas berlebih",
    ""
   ],
   [
    "GENSET (VISUAL)",
    "Genset",
    "Genset: kondisi fisik unit, tidak ada kebocoran BBM/oli, indikator panel kontrol tidak alarm/warning",
    ""
   ],
   [
    "GENSET (VISUAL)",
    "Genset",
    "Panel ATS/AMF: indikator posisi normal, tidak ada alarm menyala",
    ""
   ],
   [
    "GENSET (VISUAL)",
    "Genset",
    "Ruang genset: kebersihan, ventilasi tidak terhalang, tidak ada penyimpanan barang non-fungsi",
    ""
   ],
   [
    "GENSET (VISUAL)",
    "Tangki solar",
    "Tangki bahan bakar genset (tangki solar): kondisi fisik, tidak ada kebocoran, indikator level normal",
    ""
   ],
   [
    "PENCAHAYAAN (VISUAL)",
    "Tangki solar",
    "Lampu ruangan/koridor mati atau berkedip",
    ""
   ],
   [
    "PENCAHAYAAN (VISUAL)",
    "Tangga darurat",
    "Emergency lamp berfungsi (uji tekan jika memungkinkan)",
    ""
   ],
   [
    "PENCAHAYAAN (VISUAL)",
    "Semua ruang utility",
    "Tingkat pencahayaan area kerja di area utility terasa kurang terang.",
    ""
   ],
   [
    "TRAFO (VISUAL)",
    "Trafo",
    "Kondisi fisik trafo, tidak ada kebocoran oli/minyak isolasi",
    ""
   ],
   [
    "TRAFO (VISUAL)",
    "Trafo",
    "Suhu/kebisingan trafo tidak berlebih",
    ""
   ],
   [
    "TRAFO (VISUAL)",
    "Trafo",
    "Area sekitar trafo bersih, akses tidak terhalang",
    ""
   ],
   [
    "KAPASITOR BANK & THD (VISUAL)",
    "Kapasitor bank",
    "Panel kapasitor bank: tidak ada kapasitor bengkak/bocor, tidak ada suara berdengung berlebih",
    ""
   ],
   [
    "KAPASITOR BANK & THD (VISUAL)",
    "Kapasitor bank",
    "Indikator THD pada panel/power quality meter (jika tersedia): tidak menunjukkan alarm/nilai abnormal",
    ""
   ],
   [
    "UPS & BATERAI (VISUAL)",
    "UPS",
    "Fisik unit UPS, tidak ada indikator alarm/fault menyala",
    ""
   ],
   [
    "UPS & BATERAI (VISUAL)",
    "Batere",
    "Kondisi baterai: tidak ada bau menyengat (indikasi kebocoran), tidak ada korosi pada terminal",
    ""
   ],
   [
    "UPS & BATERAI (VISUAL)",
    "Batere",
    "Batere masih sesuai masa (tidak expired)",
    ""
   ],
   [
    "UPS & BATERAI (VISUAL)",
    "Batere",
    "Ruang UPS/baterai: ventilasi baik, tidak ada bau menyengat (indikasi kebocoran baterai), kebersihan",
    ""
   ],
   [
    "AHU (VISUAL)",
    "AHU",
    "Grill AC/diffuser tidak kotor, tidak berjamur, tidak ada tetesan air/bocor",
    ""
   ],
   [
    "AHU (VISUAL)",
    "AHU",
    "Suhu ruangan tidak nyaman (indikasi keluhan user)",
    ""
   ],
   [
    "AHU (VISUAL)",
    "AHU",
    "Kondisi fisik unit AHU/FAHU, tidak ada kebocoran kondensasi berlebih, filter terlihat kotor berlebih",
    ""
   ],
   [
    "FCU (VISUAL)",
    "FCU",
    "Kondisi fisik unit FCU, tidak ada kebocoran kondensasi",
    ""
   ],
   [
    "FCU (VISUAL)",
    "FCU",
    "Suara/getaran fan FCU tidak abnormal",
    ""
   ],
   [
    "FCU (VISUAL)",
    "FCU",
    "Filter FCU terlihat kotor berlebih (jika terlihat dari grill)",
    ""
   ],
   [
    "AC SPLIT (VISUAL)",
    "IPD/OPD",
    "Unit indoor: tidak ada kebocoran air/kondensasi, kondisi fisik baik",
    ""
   ],
   [
    "AC SPLIT (VISUAL)",
    "IPD/OPD",
    "Unit outdoor: kondisi fisik, tidak ada kebocoran refrigerant, area sekitar bersih",
    ""
   ],
   [
    "AC SPLIT (VISUAL)",
    "IPD/OPD",
    "Suara operasional tidak abnormal",
    ""
   ],
   [
    "CHILLER (VISUAL)",
    "Chiller",
    "Kondisi fisik unit chiller, tidak ada kebocoran, tidak ada korosi berlebih pada pipa/casing",
    ""
   ],
   [
    "CHILLER (VISUAL)",
    "Chiller",
    "Kebisingan/getaran operasional tidak wajar",
    ""
   ],
   [
    "CHILLER (VISUAL)",
    "Chiller",
    "Ruang chiller/plant room: kebocoran refrigerant/air, kebisingan tidak wajar, akses maintenance tidak terhalang",
    ""
   ],
   [
    "COOLING TOWER (VISUAL)",
    "Cooling tower",
    "Cooling tower: kebocoran air, kondisi fisik casing, area sekitar becek",
    ""
   ],
   [
    "BOILER (VISUAL)",
    "Boiler",
    "Kondisi fisik unit boiler, tidak ada kebocoran",
    ""
   ],
   [
    "BOILER (VISUAL)",
    "Boiler",
    "Indikator tekanan/suhu pada panel kontrol normal, tidak ada alarm",
    ""
   ],
   [
    "BOILER (VISUAL)",
    "Boiler",
    "Area sekitar boiler: ventilasi baik, akses tidak terhalang",
    ""
   ],
   [
    "LIFT (VISUAL)",
    "Lift pasien/pengunjung/bed/service",
    "Kondisi pintu lift (membuka/menutup normal, tidak ada suara aneh)",
    ""
   ],
   [
    "LIFT (VISUAL)",
    "Lift pasien/pengunjung/bed/service",
    "Kebersihan kereta lift, lantai rata dengan lobby",
    ""
   ],
   [
    "LIFT (VISUAL)",
    "Lift pasien/pengunjung/bed/service",
    "Tombol emergency & interphone berfungsi",
    ""
   ],
   [
    "LIFT (VISUAL)",
    "Lift pasien/pengunjung/bed/service",
    "Ruang mesin lift (motor room): kebersihan, ventilasi, tidak ada barang non-fungsi disimpan",
    ""
   ],
   [
    "GONDOLA (VISUAL)",
    "Roof",
    "Area gondola/mesin: akses aman, tidak ada barang menghalangi",
    ""
   ],
   [
    "GONDOLA (VISUAL)",
    "Roof",
    "Kondisi fisik rangka & wire rope gondola",
    ""
   ],
   [
    "SISTEM AIR BERSIH (VISUAL)",
    "GWT",
    "Pipa distribusi air bersih: tidak ada kebocoran terlihat",
    ""
   ],
   [
    "SISTEM AIR BERSIH (VISUAL)",
    "GWT",
    "Tekanan air di outlet terasa normal (indikasi keluhan user)",
    ""
   ],
   [
    "SISTEM AIR BERSIH (VISUAL)",
    "GWT",
    "Tandon/ground tank air bersih: kondisi fisik baik, tidak ada rembesan",
    ""
   ],
   [
    "SISTEM AIR BERSIH (VISUAL)",
    "GWT",
    "Ruang tandon/roof tank/ground tank: akses tangga & tutup tandon aman, tidak ada rembesan di sekitar area",
    ""
   ],
   [
    "SISTEM AIR PANAS (VISUAL)",
    "Kamar IPD",
    "Water heater: kondisi fisik unit, tidak ada kebocoran",
    ""
   ],
   [
    "SISTEM AIR PANAS (VISUAL)",
    "Kamar IPD",
    "Suhu air panas di outlet sesuai standar (indikasi keluhan user)",
    ""
   ],
   [
    "SISTEM AIR PANAS (VISUAL)",
    "Kamar IPD",
    "Pipa air panas & isolasi: tidak ada kebocoran, isolasi tidak rusak",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Pompa transfer/pompa air bersih: kondisi fisik, tidak bocor, tidak ada suara/getaran abnormal",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Pompa air kotor/submersible: kondisi fisik, tidak bocor, tidak ada suara abnormal",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Jockey pump: kondisi fisik, tekanan indikator normal, tidak ada kebocoran",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Pompa hydrant (electric pump): kondisi fisik, tidak ada kebocoran, indikator panel normal",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Pompa hydrant (diesel pump): kondisi fisik, tidak ada kebocoran BBM/oli, indikator panel normal",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Pompa booster: kondisi fisik, tidak bocor, tidak ada suara/getaran abnormal",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Pompa sirkulasi chiller (chilled water pump/condenser water pump): kondisi fisik, tidak bocor",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Ruang pompa (pompa air bersih/transfer/jockey pump/fire pump): kebocoran, suara/getaran tidak wajar, akses tidak terhalang",
    ""
   ],
   [
    "POMPA (VISUAL)",
    "Pompa",
    "Pompa sirkulasi air panas (hot water circulation pump): kondisi fisik, tidak bocor",
    ""
   ],
   [
    "TANGKI AIR (VISUAL)",
    "Roof",
    "Ground tank air bersih: kondisi fisik, tidak ada rembesan, tutup tangki aman",
    ""
   ],
   [
    "TANGKI AIR (VISUAL)",
    "Roof",
    "Roof tank/tangki atap: kondisi fisik, tidak ada rembesan, akses tangga aman",
    ""
   ],
   [
    "TANGKI AIR (VISUAL)",
    "Roof",
    "Tangki air panas (water heater tank): kondisi fisik, tidak ada kebocoran",
    ""
   ],
   [
    "TANGKI AIR (VISUAL)",
    "Roof",
    "Tangki tekan (pressure tank/hydrophore): kondisi fisik, tidak ada kebocoran, indikator tekanan normal",
    ""
   ],
   [
    "PLUMBING (VISUAL)",
    "Pipa-pipa",
    "Kebocoran pipa air bersih/air kotor",
    ""
   ],
   [
    "PLUMBING (VISUAL)",
    "Pipa-pipa",
    "Sumbatan/mampet pada saluran pembuangan",
    ""
   ],
   [
    "PLUMBING (VISUAL)",
    "Pipa-pipa",
    "Floor drain berfungsi normal, tidak ada genangan",
    ""
   ],
   [
    "NURSE CALL (VISUAL)",
    "NS IPD dan IPD dan area yg ada",
    "Tombol nurse call di bed/ruangan berfungsi (uji tekan jika memungkinkan)",
    ""
   ],
   [
    "NURSE CALL (VISUAL)",
    "NS IPD dan IPD dan area yg ada",
    "Indikator lampu nurse call di koridor/pos perawat menyala normal",
    ""
   ],
   [
    "NURSE CALL (VISUAL)",
    "NS IPD dan IPD dan area yg ada",
    "Kabel/instalasi nurse call tidak ada yang rusak/terbuka",
    ""
   ],
   [
    "Paging SYSTEM (VISUAL)",
    "NS IPD dan IPD dan area yg ada",
    "Speaker paging system terpasang baik, tidak rusak fisik",
    ""
   ],
   [
    "Paging SYSTEM (VISUAL)",
    "NS IPD dan IPD dan area yg ada",
    "Suara paging system terdengar jelas saat uji/pengumuman (jika memungkinkan)",
    ""
   ],
   [
    "BMS (VISUAL)",
    "NS IPD dan IPD dan area yg ada",
    "Layar monitor BMS menampilkan data normal, tidak ada alarm/trouble aktif",
    ""
   ],
   [
    "BMS (VISUAL)",
    "NS IPD dan IPD dan area yg ada",
    "Sensor lapangan (suhu/tekanan) terhubung baik, tidak ada kerusakan fisik terlihat",
    ""
   ],
   [
    "INSTALASI GAS MEDIS (VISUAL)",
    "Gas sentral",
    "Ruang sentral gas medis (O2/vacuum/compressed air): akses terbatas & aman, tabung tersusun rapi dan terikat",
    ""
   ],
   [
    "INSTALASI GAS MEDIS (VISUAL)",
    "Gas sentral",
    "Tidak ada kebocoran pada instalasi (indikasi bau/suara desis)",
    ""
   ],
   [
    "INSTALASI GAS MEDIS (VISUAL)",
    "Gas sentral",
    "Outlet gas medis di ruangan: kondisi fisik baik, tidak rusak/longgar",
    ""
   ],
   [
    "INSTALASI GAS MEDIS (VISUAL)",
    "Gas sentral",
    "Indikator tekanan pada panel alarm gas medis (jika terlihat) dalam rentang normal",
    ""
   ],
   [
    "DUMBWAITER (VISUAL)",
    "Gas sentral",
    "Pintu dumbwaiter : membuka/menutup normal, terkunci baik saat tidak digunakan",
    ""
   ],
   [
    "DUMBWAITER (VISUAL)",
    "Gas sentral",
    "Kereta/car dumbwaiter: kondisi fisik baik, tidak ada kerusakan",
    ""
   ],
   [
    "DUMBWAITER (VISUAL)",
    "Gas sentral",
    "Kabel sling/rantai: kondisi fisik terlihat baik, tidak ada kerusakan (jika terlihat)",
    ""
   ],
   [
    "DUMBWAITER (VISUAL)",
    "Gas sentral",
    "Panel kontrol/tombol operasional berfungsi normal",
    ""
   ],
   [
    "DUMBWAITER (VISUAL)",
    "Gas sentral",
    "Sertifikat/stiker uji berkala terpasang",
    ""
   ],
   [
    "ESCALATOR (VISUAL)",
    "Gas sentral",
    "Kondisi anak tangga (step): tidak ada yang patah/retak, permukaan tidak licin",
    ""
   ],
   [
    "ESCALATOR (VISUAL)",
    "Gas sentral",
    "Handrail: bergerak normal, tidak ada sobek/rusak",
    ""
   ],
   [
    "ESCALATOR (VISUAL)",
    "Gas sentral",
    "Suara/getaran operasional tidak abnormal",
    ""
   ],
   [
    "ESCALATOR (VISUAL)",
    "Gas sentral",
    "Tombol emergency stop berfungsi dan mudah diakses",
    ""
   ],
   [
    "ESCALATOR (VISUAL)",
    "Gas sentral",
    "Celah antara step dan skirt panel aman (tidak ada celah berlebih)",
    ""
   ],
   [
    "HEAT PUMP (VISUAL)",
    "Gas sentral",
    "Kondisi fisik unit heat pump, tidak ada kebocoran refrigerant/air",
    ""
   ],
   [
    "HEAT PUMP (VISUAL)",
    "Gas sentral",
    "Suara/getaran operasional tidak abnormal",
    ""
   ],
   [
    "HEAT PUMP (VISUAL)",
    "Gas sentral",
    "Panel kontrol: indikator suhu/tekanan normal, tidak ada alarm",
    ""
   ],
   [
    "HEAT PUMP (VISUAL)",
    "Gas sentral",
    "Area sekitar unit: ventilasi baik, akses maintenance tidak terhalang",
    ""
   ]
  ]
 }
];

export function getRondeMhgSection(id: string): RondeMhgSection {
  return RONDE_MHG_SECTIONS.find((s) => s.id === id) ?? RONDE_MHG_SECTIONS[0];
}
