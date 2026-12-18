import {
  executeAnalyzeFacilityRoundPhoto,
  readServerlessJsonBody,
  type ServerlessRequestLike,
  type ServerlessResponseLike,
} from '../../src/server/facilityRoundAiHandlers.js';
import { applyAiGuards } from '../../src/server/aiGuards.js';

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
    res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }

  if (!applyAiGuards(req, res, 'analyze-facility-round-photo', 6)) return;

  const body = await readServerlessJsonBody(req);
  const result = await executeAnalyzeFacilityRoundPhoto(body);
  res.status(result.status).json(result.payload);
}
