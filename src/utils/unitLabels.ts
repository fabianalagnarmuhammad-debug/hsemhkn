/**
 * Label tampilan unit HSE.
 *
 * Nilai tersimpan lama memakai kode unit 'K3' (investigatingUnits,
 * unitFindings[].unit, branch 'K3', flowDetail 'K3 → ...'). Kode itu
 * TIDAK diubah agar data lama tetap terbaca; yang diubah hanya teks
 * yang ditampilkan ke pengguna menjadi 'HSE' / 'Unit HSE'.
 */

/** Nama unit investigasi untuk tampilan: kode lama 'K3' tampil 'HSE'. */
export function displayInvestigationUnit(unit: string): string {
  return unit === 'K3' ? 'HSE' : unit;
}

/**
 * Normalisasi label lama yang tersimpan (mis. flowDetail
 * 'K3 → Keselamatan Kerja', 'Unit K3', 'K3, PPI & QRM') menjadi
 * sebutan HSE saat ditampilkan. Kode formulir (MHKN/K3/...),
 * 'Komite K3', dan 'Kotak K3' tidak disentuh.
 */
export function normalizeLegacyUnitLabel(text: string): string {
  if (!text) return text;
  return text
    .replace(/^K3(?=\s*(?:→|·|\/))/, 'HSE')
    .replace(/\bUnit K3\b/g, 'Unit HSE')
    .replace(/\bTim K3\b/g, 'Tim HSE')
    .replace(/\bK3(?=\s*(?:,|·|\/)\s*(?:PPI|QRM)\b)/g, 'HSE')
    .replace(/\bPPI & K3\b/g, 'PPI & HSE')
    .replace(/\bPPI \/ K3\b/g, 'PPI / HSE');
}

/**
 * Alias pencarian P2K3 (Komite K3): teks lama yang hanya memuat
 * 'P2K3' tetap ditemukan saat pengguna mencari 'P2K3 (Komite K3)'
 * atau 'Komite K3', dan sebaliknya.
 */
export function p2k3SearchAliases(haystackLower: string): string {
  if (haystackLower.includes('p2k3') || haystackLower.includes('komite k3')) {
    return ' p2k3 p2k3 (komite k3) komite k3';
  }
  return '';
}
