const STORAGE_KEY = 'mhkn_tps_custom_officers_v1';

export const DEFAULT_TPS_QUICK_OFFICERS: readonly string[] = [
  'Haikal',
  'Arif',
  'Firdaus',
  'Iqbal',
];

function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function loadCustomTpsOfficers(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set(DEFAULT_TPS_QUICK_OFFICERS.map((n) => n.toLowerCase()));
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const clean = normalizeName(item);
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
    return result;
  } catch {
    return [];
  }
}

export function saveCustomTpsOfficers(list: string[]): string[] {
  const seen = new Set(DEFAULT_TPS_QUICK_OFFICERS.map((n) => n.toLowerCase()));
  const cleaned: string[] = [];
  for (const item of list) {
    const clean = normalizeName(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(clean);
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota errors
  }
  return cleaned;
}

export function addCustomTpsOfficer(name: string): {
  customOfficers: string[];
  addedName: string | null;
} {
  const clean = normalizeName(name);
  if (!clean) {
    return { customOfficers: loadCustomTpsOfficers(), addedName: null };
  }
  const existing = loadCustomTpsOfficers();
  const isDefault = DEFAULT_TPS_QUICK_OFFICERS.some(
    (n) => n.toLowerCase() === clean.toLowerCase()
  );
  if (isDefault) {
    const canonical =
      DEFAULT_TPS_QUICK_OFFICERS.find((n) => n.toLowerCase() === clean.toLowerCase()) || clean;
    return { customOfficers: existing, addedName: canonical };
  }
  const alreadyCustom = existing.find((n) => n.toLowerCase() === clean.toLowerCase());
  if (alreadyCustom) {
    return { customOfficers: existing, addedName: alreadyCustom };
  }
  const next = saveCustomTpsOfficers([...existing, clean]);
  return { customOfficers: next, addedName: clean };
}

export function removeCustomTpsOfficer(name: string): string[] {
  const target = normalizeName(name).toLowerCase();
  const existing = loadCustomTpsOfficers();
  return saveCustomTpsOfficers(existing.filter((n) => n.toLowerCase() !== target));
}

export function getCombinedTpsQuickOfficers(customOfficers: string[]): Array<{
  name: string;
  isCustom: boolean;
}> {
  const result: Array<{ name: string; isCustom: boolean }> = DEFAULT_TPS_QUICK_OFFICERS.map(
    (name) => ({ name, isCustom: false })
  );
  const seen = new Set(DEFAULT_TPS_QUICK_OFFICERS.map((n) => n.toLowerCase()));
  for (const raw of customOfficers) {
    const clean = normalizeName(raw);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ name: clean, isCustom: true });
  }
  return result;
}

export function getTpsQrInputUrl(): string {
  if (typeof window === 'undefined') return '?mode=tps-input';
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?mode=tps-input`;
}
