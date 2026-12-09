/**
 * Monotonic sequential document number allocator for Portal HSE MHKN.
 * Guarantees that every new document number strictly increases even if earlier
 * documents were deleted, and never collides with seeded records.
 */

export function extractTrailingSequenceNumber(code: string, prefix?: string): number {
  const trimmed = (code || '').trim().toUpperCase();
  if (!trimmed) return 0;
  if (prefix) {
    const cleanPrefix = prefix.trim().toUpperCase();
    if (!trimmed.startsWith(cleanPrefix)) return 0;
    const remainder = trimmed.slice(cleanPrefix.length);
    const match = remainder.match(/^(\d+)$/);
    if (match) return Number.parseInt(match[1], 10);
  }
  const trailing = trimmed.match(/(\d+)$/);
  return trailing ? Number.parseInt(trailing[1], 10) : 0;
}

export function allocateNextDocumentCode(
  counters: Record<string, number>,
  counterKey: string,
  prefix: string,
  existingCodes: string[],
  padDigits = 3
): string {
  let maxExisting = 0;
  for (const code of existingCodes) {
    const seq = extractTrailingSequenceNumber(code, prefix);
    if (Number.isFinite(seq) && seq > maxExisting) {
      maxExisting = seq;
    }
  }
  const stored = Number(counters[counterKey] || 0);
  const base = Math.max(Number.isFinite(stored) ? stored : 0, maxExisting);
  const next = base + 1;
  counters[counterKey] = next;
  return `${prefix}${String(next).padStart(padDigits, '0')}`;
}
