/**
 * Panel "Sumber Data Google Sheets + Drive" dihapus dari
 * tampilan Admin/Kontrol Pengguna atas keputusan pengguna
 * 2026-12-29: semua modul otomatis memakai Sheets lewat pintu
 * server, tanpa saklar per perangkat, tanpa kolom alamat/kunci,
 * dan tanpa panduan/keterangan di tampilan. Alamat + kunci yang
 * sudah terpasang di perangkat tidak dihapus dan tetap bekerja
 * sebagai jalur cadangan kiriman TPS. Komponen ini sengaja
 * kosong dan tidak lagi dipasang di mana pun.
 */
export function DataSourceSettings(): null {
  return null;
}
