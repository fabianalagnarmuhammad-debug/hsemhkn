import {
  executeAssistFacilityRound,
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

  if (!applyAiGuards(req, res, 'assist-facility-round', 10)) return;

  const body = await readServerlessJsonBody(req);
  const result = await executeAssistFacilityRound(body);
  res.status(result.status).json(result.payload);
}
