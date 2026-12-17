import {
  readServerlessJsonBody,
  type ServerlessRequestLike,
  type ServerlessResponseLike,
} from '../../src/server/facilityRoundAiHandlers';
import { applyAiGuards } from '../../src/server/aiGuards';
import { executeGeneratePdca } from '../../src/server/pdcaAiHandler';

function sendJson(
  res: ServerlessResponseLike,
  status: number,
  payload: Record<string, unknown>
): void {
  res.status(status).json(payload);
}

export default async function handler(
  req: ServerlessRequestLike,
  res: ServerlessResponseLike
): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.status(204).end?.();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }

  if (!applyAiGuards(req, res, 'generate-pdca', 6)) return;

  try {
    const body = await readServerlessJsonBody(req);
    const result = await executeGeneratePdca(body);
    sendJson(res, result.status, result.payload);
  } catch {
    sendJson(res, 500, {
      error: 'Terjadi kendala pada layanan PDCA. Silakan coba lagi.',
    });
  }
}
