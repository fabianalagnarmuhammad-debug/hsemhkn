import { GoogleGenAI, Type } from '@google/genai';
import {
  FACILITY_TOUR_TEMPLATE_ITEMS,
  FACILITY_TOUR_TEMPLATE_MAP,
  MFK_MINUTES_DEFAULT_TOPICS,
  formatFacilityTourItemFullLabel,
} from '../data/facilityTourConfig.js';

export interface AiHandlerResult {
  status: number;
  payload: Record<string, unknown>;
}

export interface ServerlessRequestLike {
  method?: string;
  body?: unknown;
  on?: (event: string, listener: (chunk: unknown) => void) => void;
}

export interface ServerlessResponseLike {
  status: (code: number) => ServerlessResponseLike;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
  end?: (chunk?: string) => void;
}

function cleanText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function resolveGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
}

export async function readServerlessJsonBody(
  req: ServerlessRequestLike
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(req.body)) {
    try {
      const parsed = JSON.parse(req.body.toString('utf8'));
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof req.on === 'function') {
    const raw = await new Promise<string>((resolve) => {
      const chunks: Buffer[] = [];
      req.on?.('data', (chunk: unknown) => {
        if (Buffer.isBuffer(chunk)) chunks.push(chunk);
        else if (typeof chunk === 'string') chunks.push(Buffer.from(chunk));
      });
      req.on?.('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on?.('error', () => resolve(''));
    });
    if (raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
      } catch {
        return {};
      }
    }
  }
  return {};
}

/**
 * Photo-driven Ronde Fasilitas (Facility Tour) analyzer — automatically maps field finding photos
 * into official 55-item Ceklis Inspeksi (MHKN/K3/032/2025-00) & Formulir Notulen MFK (FRM/MHG/QRM/003-00)
 */
export async function executeAnalyzeFacilityRoundPhoto(
  body: Record<string, unknown>
): Promise<AiHandlerResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      payload: {
        error:
          'Layanan analisis foto belum aktif karena GEMINI_API_KEY belum terkonfigurasi di server (tambahkan GEMINI_API_KEY pada Environment Variables Vercel lalu redeploy).',
      },
    };
  }

  const rawImageUrl = typeof body?.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';
  const match = rawImageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (!match) {
    return {
      status: 400,
      payload: { error: 'Format foto tidak valid. Gunakan gambar JPG, PNG, atau WEBP.' },
    };
  }

  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowedMimes.has(mimeType)) {
    return {
      status: 400,
      payload: { error: 'Tipe gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.' },
    };
  }

  const base64Data = match[2].replace(/\s+/g, '');
  if (base64Data.length < 40 || base64Data.length > 14_000_000) {
    return {
      status: 400,
      payload: { error: 'Ukuran foto tidak sesuai batas (maks. 10 MB).' },
    };
  }

  const areaName = cleanText(body?.areaName, 160) || 'Area Rumah Sakit';
  const specificLocation = cleanText(body?.specificLocation, 160);
  const officerCaption =
    cleanText(body?.photoCaption, 400) || cleanText(body?.officerNote, 400);

  if (!officerCaption) {
    return {
      status: 400,
      payload: {
        error:
          'Caption foto dokumentasi wajib diisi agar AI tetap dapat membaca temuan apabila kondisi pada foto kurang jelas.',
      },
    };
  }

  const checklistCatalogText = FACILITY_TOUR_TEMPLATE_ITEMS.map(
    (tpl) =>
      `- ${tpl.id} | ${formatFacilityTourItemFullLabel(tpl)} | Standar aman="${tpl.safeAnswer}"`
  ).join('\n');

  const notulenTopicsText = MFK_MINUTES_DEFAULT_TOPICS.map(
    (t) => `- Baris ${t.no}: ${t.topikIssue}`
  ).join('\n');

  const promptText = [
    'Analisis dokumentasi lapangan (FOTO + CAPTION PETUGAS) dari kegiatan Ronde Fasilitas (Facility Tour) di Mayapada Hospital Kuningan (MHKN).',
    `Area / Satker Ronde: ${areaName}`,
    specificLocation ? `Titik / Ruangan Spesifik dari Petugas: ${specificLocation}` : '',
    `Caption Dokumentasi dari Petugas (WAJIB DIPERHATIKAN): ${officerCaption}`,
    '',
    'DAFTAR 55 INDIKATOR RESMI CEKLIS INSPEKSI (MHKN/K3/032/2025-00):',
    checklistCatalogText,
    '',
    'DAFTAR 5 BUTIR RESMI FORMULIR NOTULEN MFK (FRM/MHG/QRM/003-00):',
    notulenTopicsText,
    '',
    'ATURAN ANALISIS:',
    '1. Gunakan FOTO dan CAPTION PETUGAS secara bersamaan untuk memahami temuan lapangan (misalnya kondisi lantai, dinding retak/berjamur/bocor, plafon bolong/bocor, kabel/saklar/stop kontak, AC, kebersihan/5R, APAR, hydrant, sprinkler, rambu evakuasi, pintu darurat, tabung oksigen, toilet, APD, tempat sampah, lemari B3/label/MSDS/spill kit/eye wash, dll).',
    '2. PENTING (FALLBACK CAPTION): Apabila gambar buram, gelap, terlalu jauh, sudut kurang jelas, atau temuannya bersifat non-visual/tidak terbaca dari foto saja, WAJIB jadikan CAPTION PETUGAS sebagai acuan utama temuan tanpa mengabaikan caption tersebut.',
    '3. Pilih 1 sampai 5 itemId yang PALING RELEVAN dari daftar 55 indikator di atas berdasarkan bukti pada foto dan/atau caption petugas.',
    '4. Untuk setiap itemId di checklistUpdates, tetapkan isCompliant=false apabila foto atau caption menunjukkan ketidaksesuaian/kerusakan/bahaya/kekurangan, atau isCompliant=true apabila jelas menunjukkan kondisi baik/sesuai standar.',
    '5. Susun notulenUpdates untuk baris Notulen MFK (1 sampai 5) yang relevan (minimal baris 1 untuk rekomendasi perbaikan ruangan/sarana/fasilitas atau baris 2 untuk pengawasan konsistensi program; tambahkan baris 3 jika terkait edukasi staf/APD/kode darurat, baris 4 jika terkait pengujian/kalibrasi/pemantauan alat proteksi, atau baris 5 jika terkait evaluasi risiko berkala).',
    '6. Gunakan Bahasa Indonesia formal, ringkas, dan operasional khas K3RS / MFK rumah sakit.',
  ]
    .filter(Boolean)
    .join('\n');

  const modelName = resolveGeminiModel();

  try {
    const ai = new GoogleGenAI({
      apiKey,
      // v1beta: jalur v1 menolak kunci format baru AI Studio (auth key "AQ.")
      // dengan 401 ACCESS_TOKEN_TYPE_UNSUPPORTED; v1beta menerima auth key
      // maupun kunci standar "AIza" lewat header x-goog-api-key.
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const aiResponse = await ai.models.generateContent({
      model: modelName,
      contents: [
        {
          role: 'user',
          parts: [{ text: promptText }, { inlineData: { mimeType, data: base64Data } }],
        },
      ],
      config: {
        systemInstruction:
          'Anda adalah Auditor Senior K3RS & MFK (Manajemen Fasilitas dan Keselamatan) di Mayapada Hospital Kuningan. Analisis foto dokumentasi bersama caption petugas secara akurat — dan jadikan caption petugas sebagai rujukan utama apabila foto kurang jelas atau tidak terbaca secara visual — lalu petakan ke item Ceklis Inspeksi (MHKN/K3/032/2025-00) dan butir Formulir Notulen MFK (FRM/MHG/QRM/003-00) dalam format JSON valid.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            photoCaption: {
              type: Type.STRING,
              description: 'Judul singkat deskriptif kondisi pada foto (maks. 120 karakter).',
            },
            detectedArea: {
              type: Type.STRING,
              description: 'Lokasi/area spesifik yang teramati atau sesuai informasi petugas.',
            },
            hasFinding: {
              type: Type.BOOLEAN,
              description:
                'True jika ditemukan ketidaksesuaian/bahaya/kerusakan, False jika kondisi aman dan sesuai standar.',
            },
            severity: {
              type: Type.STRING,
              description: 'Tingkat prioritas temuan: Rendah, Sedang, atau Tinggi.',
            },
            findingSummary: {
              type: Type.STRING,
              description:
                'Ringkasan 1 kalimat jelas temuan lapangan untuk dicatat di daftar Hasil Temuan.',
            },
            recommendedAction: {
              type: Type.STRING,
              description: 'Rekomendasi tindakan perbaikan konkret untuk unit terkait.',
            },
            suggestedPic: {
              type: Type.STRING,
              description:
                'Unit/PIC penanggung jawab perbaikan (mis. FMSGA / Engineering, Housekeeping, HSE / K3, Unit Ruangan, Sanitarian).',
            },
            checklistUpdates: {
              type: Type.ARRAY,
              description:
                'Daftar indikator ceklis (1-5 item paling relevan) yang langsung disesuaikan berdasarkan foto.',
              items: {
                type: Type.OBJECT,
                properties: {
                  itemId: {
                    type: Type.STRING,
                    description:
                      'ID tepat dari daftar 55 indikator (contoh: ft-a-3a, ft-a-5a, ft-b-1b3).',
                  },
                  isCompliant: {
                    type: Type.BOOLEAN,
                    description:
                      'False bila terjadi ketidaksesuaian/temuan pada foto, True bila sesuai standar.',
                  },
                  lokasiArea: {
                    type: Type.STRING,
                    description: 'Lokasi/ruangan observasi.',
                  },
                  keterangan: {
                    type: Type.STRING,
                    description: 'Penjelasan singkat kondisi aktual yang terlihat pada foto.',
                  },
                },
                required: ['itemId', 'isCompliant', 'lokasiArea', 'keterangan'],
              },
            },
            notulenUpdates: {
              type: Type.ARRAY,
              description:
                'Pembaruan otomatis untuk baris Formulir Notulen MFK (rowNo 1 sampai 5).',
              items: {
                type: Type.OBJECT,
                properties: {
                  rowNo: {
                    type: Type.INTEGER,
                    description: 'Nomor baris Notulen MFK (1, 2, 3, 4, atau 5).',
                  },
                  actionPlanText: {
                    type: Type.STRING,
                    description:
                      'Uraian temuan dan rencana tindak lanjut (action plan) yang siap masuk ke kolom Keterangan/Action Plan Notulen MFK.',
                  },
                  pic: {
                    type: Type.STRING,
                    description: 'Unit atau PIC pelaksana tindak lanjut.',
                  },
                  statusKet: {
                    type: Type.STRING,
                    description:
                      'Status singkat (mis. Perlu Perbaikan Segera, On Progress Perbaikan, Pemantauan Rutin, Sesuai Standar).',
                  },
                },
                required: ['rowNo', 'actionPlanText', 'pic', 'statusKet'],
              },
            },
          },
          required: [
            'photoCaption',
            'detectedArea',
            'hasFinding',
            'severity',
            'findingSummary',
            'recommendedAction',
            'suggestedPic',
            'checklistUpdates',
            'notulenUpdates',
          ],
        },
      },
    });

    const rawText = aiResponse.text?.trim() || '';
    if (!rawText) {
      return {
        status: 502,
        payload: {
          error: 'Analisis foto tidak mengembalikan hasil. Silakan coba unggah ulang foto.',
        },
      };
    }

    const parsed = JSON.parse(rawText) as Partial<{
      photoCaption: string;
      detectedArea: string;
      hasFinding: boolean;
      severity: string;
      findingSummary: string;
      recommendedAction: string;
      suggestedPic: string;
      checklistUpdates: Array<{
        itemId?: string;
        isCompliant?: boolean;
        lokasiArea?: string;
        keterangan?: string;
      }>;
      notulenUpdates: Array<{
        rowNo?: number;
        actionPlanText?: string;
        pic?: string;
        statusKet?: string;
      }>;
    }>;

    const resolvedArea = cleanText(parsed.detectedArea, 160) || specificLocation || areaName;
    const photoCaption =
      officerCaption ||
      cleanText(parsed.photoCaption, 160) ||
      `Dokumentasi Ronde Fasilitas — ${resolvedArea}`;
    const hasFinding = Boolean(parsed.hasFinding);
    const rawSeverity = cleanText(parsed.severity, 20);
    const severity: 'Rendah' | 'Sedang' | 'Tinggi' =
      rawSeverity === 'Tinggi' || rawSeverity === 'Sedang' || rawSeverity === 'Rendah'
        ? rawSeverity
        : hasFinding
          ? 'Sedang'
          : 'Rendah';
    const findingSummary = cleanText(parsed.findingSummary, 320) || photoCaption;
    const recommendedAction =
      cleanText(parsed.recommendedAction, 360) ||
      (hasFinding
        ? 'Lakukan koordinasi perbaikan segera bersama unit FMSGA / terkait dan verifikasi ulang oleh HSE.'
        : 'Pertahankan kondisi standar keselamatan pada area ini.');
    const suggestedPic = cleanText(parsed.suggestedPic, 120) || 'FMSGA / HSE';

    const seenChecklistIds = new Set<string>();
    const checklistUpdates: Array<{
      itemId: string;
      section: 'A' | 'B' | 'C' | 'D';
      itemLabel: string;
      isCompliant: boolean;
      answer: 'Ya' | 'Tidak';
      lokasiArea: string;
      keterangan: string;
    }> = [];

    for (const rawUpd of Array.isArray(parsed.checklistUpdates) ? parsed.checklistUpdates : []) {
      if (!rawUpd || typeof rawUpd !== 'object') continue;
      const itemId = cleanText(rawUpd.itemId, 32);
      const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
      if (!tpl || seenChecklistIds.has(itemId)) continue;
      seenChecklistIds.add(itemId);
      const isCompliant = Boolean(rawUpd.isCompliant);
      const answer: 'Ya' | 'Tidak' = isCompliant
        ? tpl.safeAnswer
        : tpl.safeAnswer === 'Ya'
          ? 'Tidak'
          : 'Ya';
      checklistUpdates.push({
        itemId,
        section: tpl.section,
        itemLabel: formatFacilityTourItemFullLabel(tpl),
        isCompliant,
        answer,
        lokasiArea: cleanText(rawUpd.lokasiArea, 140) || resolvedArea,
        keterangan: cleanText(rawUpd.keterangan, 280) || findingSummary,
      });
    }

    const seenRows = new Set<number>();
    const notulenUpdates: Array<{
      rowNo: number;
      actionPlanText: string;
      pic: string;
      statusKet: string;
    }> = [];

    for (const rawNot of Array.isArray(parsed.notulenUpdates) ? parsed.notulenUpdates : []) {
      if (!rawNot || typeof rawNot !== 'object') continue;
      const rowNo = Math.round(Number(rawNot.rowNo));
      if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5 || seenRows.has(rowNo)) continue;
      const actionPlanText = cleanText(rawNot.actionPlanText, 600);
      if (!actionPlanText) continue;
      seenRows.add(rowNo);
      notulenUpdates.push({
        rowNo,
        actionPlanText,
        pic: cleanText(rawNot.pic, 140) || suggestedPic,
        statusKet:
          cleanText(rawNot.statusKet, 80) ||
          (hasFinding ? 'On Progress Perbaikan' : 'Sesuai Standar'),
      });
    }

    if (notulenUpdates.length === 0) {
      notulenUpdates.push({
        rowNo: 1,
        actionPlanText: `[${resolvedArea}] ${findingSummary} — Tindak lanjut: ${recommendedAction}`,
        pic: suggestedPic,
        statusKet: hasFinding ? 'On Progress Perbaikan' : 'Sesuai Standar',
      });
    }

    return {
      status: 200,
      payload: {
        analysis: {
          photoCaption,
          detectedArea: resolvedArea,
          hasFinding,
          severity,
          findingSummary,
          recommendedAction,
          suggestedPic,
          checklistUpdates,
          notulenUpdates,
        },
        model: modelName,
      },
    };
  } catch (err) {
    console.error('[Facility Round Photo AI] Gemini analysis failed:', err);
    return {
      status: 502,
      payload: {
        error:
          err instanceof Error && err.message
            ? `Gagal menganalisis foto temuan lapangan: ${err.message}`
            : 'Gagal menghubungi layanan analisis foto. Silakan coba lagi.',
      },
    };
  }
}

/**
 * On-demand AI Assistant for Ronde Fasilitas:
 * Supports mode='checklist' | 'refine_checklist_notes' | 'findings' | 'notulen' | 'full_assist'
 */
export async function executeAssistFacilityRound(
  body: Record<string, unknown>
): Promise<AiHandlerResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      payload: {
        error:
          'Layanan AI belum aktif karena GEMINI_API_KEY belum terkonfigurasi di server (tambahkan GEMINI_API_KEY pada Environment Variables Vercel lalu redeploy).',
      },
    };
  }

  const mode = cleanText(body?.mode, 32);
  const validModes = new Set([
    'checklist',
    'refine_checklist_notes',
    'findings',
    'notulen',
    'full_assist',
  ]);
  if (!validModes.has(mode)) {
    return {
      status: 400,
      payload: {
        error:
          'Mode bantuan AI tidak valid (harus checklist, refine_checklist_notes, findings, notulen, atau full_assist).',
      },
    };
  }

  const areaName = cleanText(body?.areaName, 160) || 'Area Rumah Sakit';
  const inspectionDate =
    cleanText(body?.inspectionDate, 30) || new Date().toISOString().slice(0, 10);
  const inspectorName = cleanText(body?.inspectorName, 120) || 'Tim K3 / HSE';
  const notesText = cleanText(body?.notesText, 3000);
  const customInstruction = cleanText(body?.customInstruction, 700);
  const complianceSummaryText = cleanText(body?.complianceSummary, 300);

  const allowedImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
  const imageCaptions: string[] = [];
  const rawImages = Array.isArray(body?.images) ? body.images : [];
  for (let idx = 0; idx < rawImages.length && idx < 12; idx += 1) {
    const item = rawImages[idx];
    if (!item || typeof item !== 'object') continue;
    const obj = item as { dataUrl?: unknown; caption?: unknown; location?: unknown };
    const cap = cleanText(obj.caption, 320);
    const loc = cleanText(obj.location, 120);
    if (cap) {
      imageCaptions.push(`Foto #${idx + 1}${loc ? ` [${loc}]` : ''}: ${cap}`);
    }
    if (imageParts.length >= 6 || typeof obj.dataUrl !== 'string') continue;
    const m = obj.dataUrl
      .trim()
      .match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!m) continue;
    const mimeType = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
    if (!allowedImageMimes.has(mimeType)) continue;
    const b64 = m[2].replace(/\s+/g, '');
    if (b64.length < 40 || b64.length > 10_000_000) continue;
    imageParts.push({ inlineData: { mimeType, data: b64 } });
  }

  const photoCaptionsContextBlock =
    imageCaptions.length > 0
      ? `\nDokumentasi Foto & Caption Petugas (${imageCaptions.length} caption, ${imageParts.length} gambar terlampir — PENTING: apabila gambar buram/gelap/tidak terbaca secara visual, WAJIB gunakan caption petugas di bawah sebagai acuan utama):\n${imageCaptions
          .map((c: string) => `- ${c}`)
          .join('\n')}`
      : '';

  const findingsList: string[] = (Array.isArray(body?.findings) ? body.findings : [])
    .map((f: unknown) => cleanText(f, 360))
    .filter(Boolean)
    .slice(0, 40);

  interface ExistingChecklistItemInput {
    itemId: string;
    label: string;
    answer: string;
    isCompliant: boolean;
    lokasiArea: string;
    keterangan: string;
  }

  const existingChecklistItems: ExistingChecklistItemInput[] = (
    Array.isArray(body?.checklistItems) ? body.checklistItems : []
  )
    .map((raw: unknown): ExistingChecklistItemInput | null => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as {
        itemId?: unknown;
        answer?: unknown;
        isCompliant?: unknown;
        lokasiArea?: unknown;
        keterangan?: unknown;
      };
      const itemId = cleanText(obj.itemId, 32);
      const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
      if (!tpl) return null;
      return {
        itemId,
        label: formatFacilityTourItemFullLabel(tpl),
        answer: cleanText(obj.answer, 12) || tpl.safeAnswer,
        isCompliant: Boolean(obj.isCompliant),
        lokasiArea: cleanText(obj.lokasiArea, 140) || areaName,
        keterangan: cleanText(obj.keterangan, 360),
      };
    })
    .filter((x: ExistingChecklistItemInput | null): x is ExistingChecklistItemInput => x !== null)
    .slice(0, 55);

  const nonCompliantList: string[] = (
    Array.isArray(body?.nonCompliantItems) ? body.nonCompliantItems : []
  )
    .map((item: unknown) => {
      if (!item || typeof item !== 'object') return '';
      const obj = item as { label?: unknown; lokasiArea?: unknown; keterangan?: unknown };
      const label = cleanText(obj.label, 180);
      if (!label) return '';
      const loc = cleanText(obj.lokasiArea, 100);
      const ket = cleanText(obj.keterangan, 260);
      return `${label}${loc ? ` [${loc}]` : ''}${ket ? `: ${ket}` : ''}`;
    })
    .filter(Boolean)
    .slice(0, 55);

  interface ExistingNotulenRowInput {
    rowNo: number;
    topikIssue: string;
    keteranganActionPlan: string;
    pic: string;
    ket: string;
  }

  const existingNotulenRows: ExistingNotulenRowInput[] = (
    Array.isArray(body?.existingRows) ? body.existingRows : []
  )
    .map((raw: unknown): ExistingNotulenRowInput | null => {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as {
        rowNo?: unknown;
        topikIssue?: unknown;
        keteranganActionPlan?: unknown;
        pic?: unknown;
        ket?: unknown;
      };
      const rowNo = Math.round(Number(obj.rowNo));
      if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5) return null;
      const defaultTopic =
        MFK_MINUTES_DEFAULT_TOPICS.find((t) => t.no === rowNo)?.topikIssue || `Butir ${rowNo}`;
      return {
        rowNo,
        topikIssue: cleanText(obj.topikIssue, 200) || defaultTopic,
        keteranganActionPlan: cleanText(obj.keteranganActionPlan, 1500),
        pic: cleanText(obj.pic, 180),
        ket: cleanText(obj.ket, 80),
      };
    })
    .filter((x: ExistingNotulenRowInput | null): x is ExistingNotulenRowInput => x !== null)
    .slice(0, 5);

  const rawTargetRowNo = Number(body?.targetRowNo);
  const targetRowNo =
    Number.isFinite(rawTargetRowNo) && rawTargetRowNo >= 1 && rawTargetRowNo <= 5
      ? Math.round(rawTargetRowNo)
      : null;

  const modelName = resolveGeminiModel();
  const ai = new GoogleGenAI({
    apiKey,
    // v1beta: jalur v1 menolak kunci format baru AI Studio (auth key "AQ.")
    // dengan 401 ACCESS_TOKEN_TYPE_UNSUPPORTED; v1beta menerima auth key
    // maupun kunci standar "AIza" lewat header x-goog-api-key.
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const checklistCatalogText = FACILITY_TOUR_TEMPLATE_ITEMS.map(
    (tpl) =>
      `- ${tpl.id} | ${formatFacilityTourItemFullLabel(tpl)} | Standar aman="${tpl.safeAnswer}"`
  ).join('\n');

  const notulenTopicsText = MFK_MINUTES_DEFAULT_TOPICS.map(
    (t) => `- Baris ${t.no}: ${t.topikIssue}`
  ).join('\n');

  try {
    // 1) MODE: refine_checklist_notes
    if (mode === 'refine_checklist_notes') {
      if (existingChecklistItems.length === 0) {
        return {
          status: 400,
          payload: {
            error:
              'Belum ada item ceklis bertanda temuan atau memiliki keterangan yang perlu disempurnakan.',
          },
        };
      }

      const itemsBlock = existingChecklistItems
        .map(
          (item: ExistingChecklistItemInput, idx: number) =>
            `${idx + 1}. itemId="${item.itemId}" | ${item.label} | Jawaban="${item.answer}" (${
              item.isCompliant ? 'Sesuai' : 'Temuan'
            }) | Lokasi="${item.lokasiArea}" | Catatan saat ini="${
              item.keterangan || '(kosong — lengkapi catatan temuan yang objektif)'
            }"`
        )
        .join('\n');

      const promptText = [
        'Anda membantu petugas HSE menyempurnakan dan melengkapi kolom KETERANGAN pada Ceklis Inspeksi Keselamatan Ronde Fasilitas (MHKN/K3/032/2025-00) di Mayapada Hospital Kuningan.',
        `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate}`,
        notesText ? `\nKonteks / Catatan Tambahan Petugas:\n${notesText}` : '',
        findingsList.length > 0
          ? `\nDaftar Temuan Lapangan Terkait:\n${findingsList
              .map((f: string, i: number) => `${i + 1}. ${f}`)
              .join('\n')}`
          : '',
        photoCaptionsContextBlock,
        '',
        'ITEM CEKLIS YANG PERLU DISEMPURNAKAN KETERANGANNYA:',
        itemsBlock,
        '',
        'INSTRUKSI:',
        '1. Kembalikan entri untuk SETIAP itemId di atas dengan keterangan Bahasa Indonesia yang baku, objektif, ringkas (1 kalimat jelas), sesuai standar audit K3RS / STARKES.',
        '2. Pertahankan fakta asli dari catatan petugas atau foto tanpa mengarang data/angka/nama pegawai baru. Jika catatan masih singkat/kasar (misal "bocor", "kabel berantakan"), ubah menjadi uraian temuan yang rapi + saran tindak lanjut singkat.',
        '3. Jika lokasiArea sudah spesifik, pertahankan atau rapikan penulisannya.',
      ]
        .filter(Boolean)
        .join('\n');

      const contents =
        imageParts.length > 0
          ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
          : promptText;

      const aiResponse = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction:
            'Anda adalah Auditor Senior K3RS Mayapada Hospital Kuningan. Tugas Anda menyempurnakan redaksi kolom Keterangan temuan ceklis inspeksi menjadi Bahasa Indonesia formal, jelas, dan siap audit akreditasi STARKES dalam format JSON valid.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryNote: {
                type: Type.STRING,
                description: 'Ringkasan 1 kalimat hasil penyempurnaan catatan ceklis.',
              },
              refinedNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    lokasiArea: { type: Type.STRING },
                    keterangan: { type: Type.STRING },
                  },
                  required: ['itemId', 'lokasiArea', 'keterangan'],
                },
              },
            },
            required: ['summaryNote', 'refinedNotes'],
          },
        },
      });

      const rawText = aiResponse.text?.trim() || '';
      if (!rawText) {
        return {
          status: 502,
          payload: { error: 'AI tidak mengembalikan hasil penyempurnaan catatan ceklis.' },
        };
      }

      const parsed = JSON.parse(rawText) as Partial<{
        summaryNote: string;
        refinedNotes: Array<{
          itemId?: string;
          lokasiArea?: string;
          keterangan?: string;
        }>;
      }>;

      const allowedIds = new Set(
        existingChecklistItems.map((x: ExistingChecklistItemInput) => x.itemId)
      );
      const seenIds = new Set<string>();
      const refinedNotes: Array<{
        itemId: string;
        itemLabel: string;
        lokasiArea: string;
        keterangan: string;
      }> = [];

      for (const rawNote of Array.isArray(parsed.refinedNotes) ? parsed.refinedNotes : []) {
        if (!rawNote || typeof rawNote !== 'object') continue;
        const itemId = cleanText(rawNote.itemId, 32);
        const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
        if (!tpl || !allowedIds.has(itemId) || seenIds.has(itemId)) continue;
        const keterangan = cleanText(rawNote.keterangan, 320);
        if (!keterangan) continue;
        seenIds.add(itemId);
        refinedNotes.push({
          itemId,
          itemLabel: formatFacilityTourItemFullLabel(tpl),
          lokasiArea: cleanText(rawNote.lokasiArea, 140) || areaName,
          keterangan,
        });
      }

      if (refinedNotes.length === 0) {
        return {
          status: 502,
          payload: {
            error: 'AI belum menghasilkan catatan yang dapat diterapkan. Silakan coba lagi.',
          },
        };
      }

      return {
        status: 200,
        payload: {
          mode: 'refine_checklist_notes',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `${refinedNotes.length} catatan temuan ceklis inspeksi berhasil disempurnakan.`,
          refinedNotes,
          model: modelName,
        },
      };
    }

    // 2) MODE: findings
    if (mode === 'findings') {
      if (
        imageParts.length === 0 &&
        imageCaptions.length === 0 &&
        !notesText &&
        findingsList.length === 0 &&
        nonCompliantList.length === 0
      ) {
        return {
          status: 400,
          payload: {
            error:
              'Masukkan catatan temuan singkat, tandai temuan di ceklis, atau unggah foto lapangan beserta caption agar AI dapat membantu menyusun & menyempurnakan Hasil Temuan.',
          },
        };
      }

      const promptText = [
        'Anda membantu petugas HSE mengisi dan menyempurnakan daftar "Hasil Temuan / Kondisi Lainnya" pada laporan Ronde Fasilitas di Mayapada Hospital Kuningan (MHKN).',
        `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate}`,
        notesText ? `\nCatatan Kasar / Tambahan Petugas:\n${notesText}` : '',
        nonCompliantList.length > 0
          ? `\nIndikator Ceklis Tidak Sesuai (${nonCompliantList.length} item):\n${nonCompliantList
              .map((x: string, i: number) => `${i + 1}. ${x}`)
              .join('\n')}`
          : '',
        findingsList.length > 0
          ? `\nDaftar Hasil Temuan Saat Ini (untuk dirapikan, disempurnakan & digabung agar tidak duplikat):\n${findingsList
              .map((f: string, i: number) => `${i + 1}. ${f}`)
              .join('\n')}`
          : '',
        photoCaptionsContextBlock,
        '',
        'INSTRUKSI:',
        '1. Gabungkan dan sempurnakan seluruh temuan dari foto, catatan kasar petugas, indikator ceklis tidak sesuai, serta daftar temuan saat ini menjadi poin-poin temuan lapangan yang rapi, formal, objektif, dan tidak duplikat.',
        '2. Format setiap poin singkat dan jelas (misal: "[Lokasi Spesifik] Uraian kondisi temuan — rekomendasi tindak lanjut singkat").',
        '3. Jangan mengarang temuan yang tidak ada bukti di foto/catatan/ceklis.',
      ]
        .filter(Boolean)
        .join('\n');

      const contents =
        imageParts.length > 0
          ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
          : promptText;

      const aiResponse = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction:
            'Anda adalah Auditor Senior K3RS & MFK Mayapada Hospital Kuningan. Susun dan sempurnakan daftar Hasil Temuan Ronde Fasilitas dalam Bahasa Indonesia baku standar akreditasi STARKES dalam format JSON valid.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryNote: {
                type: Type.STRING,
                description: 'Ringkasan 1 kalimat hasil penyempurnaan daftar temuan.',
              },
              refinedFindings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Daftar poin Hasil Temuan yang telah disempurnakan dan tidak duplikat.',
              },
            },
            required: ['summaryNote', 'refinedFindings'],
          },
        },
      });

      const rawText = aiResponse.text?.trim() || '';
      if (!rawText) {
        return {
          status: 502,
          payload: { error: 'AI tidak mengembalikan hasil penyempurnaan temuan.' },
        };
      }

      const parsed = JSON.parse(rawText) as Partial<{
        summaryNote: string;
        refinedFindings: string[];
      }>;

      const refinedFindings = (Array.isArray(parsed.refinedFindings) ? parsed.refinedFindings : [])
        .map((s: unknown) => cleanText(s, 360))
        .filter(Boolean)
        .slice(0, 30);

      return {
        status: 200,
        payload: {
          mode: 'findings',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `${refinedFindings.length} poin Hasil Temuan berhasil disusun & disempurnakan oleh AI.`,
          refinedFindings,
          model: modelName,
        },
      };
    }

    // 3) MODE: checklist
    if (mode === 'checklist') {
      if (
        imageParts.length === 0 &&
        imageCaptions.length === 0 &&
        !notesText &&
        findingsList.length === 0 &&
        existingChecklistItems.length === 0
      ) {
        return {
          status: 400,
          payload: {
            error:
              'Unggah minimal 1 foto lapangan beserta caption, tuliskan catatan temuan singkat, atau isi keterangan ceklis agar AI dapat membantu mengisi & menyempurnakan Ceklis Inspeksi.',
          },
        };
      }

      const existingNotesBlock = existingChecklistItems
        .map(
          (item: ExistingChecklistItemInput, idx: number) =>
            `${idx + 1}. ${item.itemId} (${item.label}) | Jawaban="${item.answer}" (${
              item.isCompliant ? 'Sesuai' : 'Temuan'
            }) | Lokasi="${item.lokasiArea}" | Keterangan="${item.keterangan || '-'}"`
        )
        .join('\n');

      const promptText = [
        'Anda membantu petugas HSE mengisi dan menyempurnakan Formulir Ceklis Inspeksi Keselamatan Ronde Fasilitas (55 indikator A–D) di Mayapada Hospital Kuningan (MHKN).',
        `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate}`,
        notesText ? `\nCatatan / Deskripsi Temuan dari Petugas:\n${notesText}` : '',
        existingNotesBlock
          ? `\nItem Ceklis yang Sudah Ditandai / Memiliki Keterangan (pertahankan atau sempurnakan redaksinya):\n${existingNotesBlock}`
          : '',
        findingsList.length > 0
          ? `\nDaftar Temuan Lapangan yang Sudah Tercatat:\n${findingsList
              .map((f: string, i: number) => `${i + 1}. ${f}`)
              .join('\n')}`
          : '',
        photoCaptionsContextBlock,
        '',
        'DAFTAR 55 INDIKATOR RESMI CEKLIS INSPEKSI (MHKN/K3/032/2025-00):',
        checklistCatalogText,
        '',
        'INSTRUKSI:',
        '1. Petakan setiap temuan/kondisi dari foto terlampir, catatan petugas, dan daftar temuan ke itemId yang tepat pada daftar 55 indikator di atas.',
        '2. Sekaligus sempurnakan redaksi kolom keterangan pada item ceklis yang sudah ditandai petugas agar formal, objektif, dan siap audit K3RS/STARKES.',
        '3. Hanya sertakan indikator yang memang memiliki bukti nyata pada foto, catatan, atau sudah ditandai petugas (maks. 20 indikator).',
        '4. Tetapkan isCompliant=false untuk kondisi tidak sesuai/rusak/berbahaya/kurang, dan isCompliant=true bila terbukti aman/sesuai standar.',
        '5. Isi keterangan singkat, baku, dan jelas untuk setiap item ceklis, serta ringkas temuan tambahan (suggestedFindings) jika ada.',
      ]
        .filter(Boolean)
        .join('\n');

      const contents =
        imageParts.length > 0
          ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
          : promptText;

      const aiResponse = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction:
            'Anda adalah Auditor Senior K3RS & MFK Mayapada Hospital Kuningan. Analisis foto dan catatan lapangan secara objektif lalu petakan serta sempurnakan item Ceklis Inspeksi Keselamatan (MHKN/K3/032/2025-00) dalam format JSON valid Bahasa Indonesia.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryNote: {
                type: Type.STRING,
                description:
                  'Ringkasan singkat (1-2 kalimat) hasil penyesuaian & penyempurnaan ceklis oleh AI.',
              },
              checklistUpdates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    isCompliant: { type: Type.BOOLEAN },
                    lokasiArea: { type: Type.STRING },
                    keterangan: { type: Type.STRING },
                  },
                  required: ['itemId', 'isCompliant', 'lokasiArea', 'keterangan'],
                },
              },
              suggestedFindings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Daftar ringkas temuan lapangan (opsional) untuk ditambahkan ke Hasil Temuan.',
              },
            },
            required: ['summaryNote', 'checklistUpdates', 'suggestedFindings'],
          },
        },
      });

      const rawText = aiResponse.text?.trim() || '';
      if (!rawText) {
        return {
          status: 502,
          payload: { error: 'AI tidak mengembalikan hasil penyesuaian ceklis. Silakan coba lagi.' },
        };
      }

      const parsed = JSON.parse(rawText) as Partial<{
        summaryNote: string;
        checklistUpdates: Array<{
          itemId?: string;
          isCompliant?: boolean;
          lokasiArea?: string;
          keterangan?: string;
        }>;
        suggestedFindings: string[];
      }>;

      const seenIds = new Set<string>();
      const checklistUpdates: Array<{
        itemId: string;
        section: 'A' | 'B' | 'C' | 'D';
        itemLabel: string;
        isCompliant: boolean;
        answer: 'Ya' | 'Tidak';
        lokasiArea: string;
        keterangan: string;
      }> = [];

      for (const rawUpd of Array.isArray(parsed.checklistUpdates) ? parsed.checklistUpdates : []) {
        if (!rawUpd || typeof rawUpd !== 'object') continue;
        const itemId = cleanText(rawUpd.itemId, 32);
        const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
        if (!tpl || seenIds.has(itemId)) continue;
        seenIds.add(itemId);
        const isCompliant = Boolean(rawUpd.isCompliant);
        const answer: 'Ya' | 'Tidak' = isCompliant
          ? tpl.safeAnswer
          : tpl.safeAnswer === 'Ya'
            ? 'Tidak'
            : 'Ya';
        checklistUpdates.push({
          itemId,
          section: tpl.section,
          itemLabel: formatFacilityTourItemFullLabel(tpl),
          isCompliant,
          answer,
          lokasiArea: cleanText(rawUpd.lokasiArea, 140) || areaName,
          keterangan: cleanText(rawUpd.keterangan, 320),
        });
      }

      const suggestedFindings = (
        Array.isArray(parsed.suggestedFindings) ? parsed.suggestedFindings : []
      )
        .map((s: unknown) => cleanText(s, 320))
        .filter(Boolean)
        .slice(0, 15);

      return {
        status: 200,
        payload: {
          mode: 'checklist',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `${checklistUpdates.length} indikator ceklis berhasil disesuaikan & disempurnakan oleh AI.`,
          checklistUpdates,
          suggestedFindings,
          analyzedImagesCount: imageParts.length,
          model: modelName,
        },
      };
    }

    // 4) MODE: full_assist
    if (mode === 'full_assist') {
      if (
        imageParts.length === 0 &&
        imageCaptions.length === 0 &&
        !notesText &&
        findingsList.length === 0 &&
        existingChecklistItems.length === 0 &&
        nonCompliantList.length === 0
      ) {
        return {
          status: 400,
          payload: {
            error:
              'Masukkan catatan temuan singkat, unggah foto lapangan beserta caption, atau tandai temuan ceklis terlebih dahulu agar Asisten AI dapat mengisi & menyempurnakan formulir.',
          },
        };
      }

      const existingNotesBlock = existingChecklistItems
        .map(
          (item: ExistingChecklistItemInput, idx: number) =>
            `${idx + 1}. ${item.itemId} (${item.label}) | Jawaban="${item.answer}" (${
              item.isCompliant ? 'Sesuai' : 'Temuan'
            }) | Lokasi="${item.lokasiArea}" | Keterangan="${item.keterangan || '-'}"`
        )
        .join('\n');

      const existingNotulenBlock = existingNotulenRows
        .filter((r: ExistingNotulenRowInput) => r.keteranganActionPlan)
        .map(
          (r: ExistingNotulenRowInput) =>
            `- Baris ${r.rowNo} (${r.topikIssue}): "${r.keteranganActionPlan}" | PIC="${r.pic}" | Status="${r.ket}"`
        )
        .join('\n');

      const promptText = [
        'Anda adalah Asisten AI Senior K3RS & MFK Mayapada Hospital Kuningan (MHKN). Tugas Anda membantu mengisi dan menyempurnakan seluruh formulir Ronde Fasilitas secara terpadu:',
        '(1) Ceklis Inspeksi Keselamatan (MHKN/K3/032/2025-00),',
        '(2) Daftar Hasil Temuan Lapangan, dan',
        '(3) 5 Butir Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00).',
        '',
        `Area / Ruangan Ronde: ${areaName} | Tanggal: ${inspectionDate} | Pelaksana: ${inspectorName}`,
        complianceSummaryText ? `Ringkasan Skor Ceklis Saat Ini: ${complianceSummaryText}` : '',
        notesText ? `\nCatatan / Instruksi / Temuan Lapangan dari Petugas:\n${notesText}` : '',
        existingNotesBlock
          ? `\nItem Ceklis yang Sudah Ditandai / Memiliki Keterangan:\n${existingNotesBlock}`
          : '',
        findingsList.length > 0
          ? `\nDaftar Hasil Temuan Saat Ini:\n${findingsList
              .map((f: string, i: number) => `${i + 1}. ${f}`)
              .join('\n')}`
          : '',
        existingNotulenBlock
          ? `\nDraf Notulen MFK Saat Ini (sempurnakan & lengkapi):\n${existingNotulenBlock}`
          : '',
        photoCaptionsContextBlock,
        '',
        'DAFTAR 55 INDIKATOR RESMI CEKLIS INSPEKSI:',
        checklistCatalogText,
        '',
        '5 BUTIR RESMI FORMULIR NOTULEN MFK (rowNo 1 sampai 5):',
        notulenTopicsText,
        '',
        'INSTRUKSI TERPADU:',
        '1. checklistUpdates: Petakan temuan dari foto/catatan ke itemId yang relevan sekaligus sempurnakan redaksi keterangan item ceklis yang sudah ditandai petugas (maks. 20 indikator, gunakan Bahasa Indonesia formal K3RS/STARKES).',
        '2. refinedFindings: Susun daftar poin Hasil Temuan yang bersih, terstruktur, dan tidak duplikat berdasarkan seluruh bukti foto, catatan, dan temuan ceklis.',
        '3. notulenRows: Isi dan sempurnakan SEMUA 5 butir Notulen MFK (rowNo 1..5) dengan Action Plan operasional yang selaras dengan temuan ceklis & lapangan, PIC unit rumah sakit yang tepat, dan status singkat.',
        '4. Jangan mengarang fakta/nama pegawai di luar data yang diberikan.',
      ]
        .filter(Boolean)
        .join('\n');

      const contents =
        imageParts.length > 0
          ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
          : promptText;

      const aiResponse = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction:
            'Anda adalah Asisten AI Senior K3RS & Komite MFK Mayapada Hospital Kuningan. Isi dan sempurnakan Ceklis Inspeksi, Hasil Temuan, dan 5 Butir Formulir Notulen MFK secara konsisten, objektif, dan formal sesuai standar akreditasi STARKES dalam format JSON valid Bahasa Indonesia.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summaryNote: {
                type: Type.STRING,
                description: 'Ringkasan 1-2 kalimat perubahan yang dilakukan Asisten AI.',
              },
              checklistUpdates: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    itemId: { type: Type.STRING },
                    isCompliant: { type: Type.BOOLEAN },
                    lokasiArea: { type: Type.STRING },
                    keterangan: { type: Type.STRING },
                  },
                  required: ['itemId', 'isCompliant', 'lokasiArea', 'keterangan'],
                },
              },
              refinedFindings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              notulenRows: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rowNo: { type: Type.INTEGER },
                    keteranganActionPlan: { type: Type.STRING },
                    pic: { type: Type.STRING },
                    ket: { type: Type.STRING },
                  },
                  required: ['rowNo', 'keteranganActionPlan', 'pic', 'ket'],
                },
              },
            },
            required: ['summaryNote', 'checklistUpdates', 'refinedFindings', 'notulenRows'],
          },
        },
      });

      const rawText = aiResponse.text?.trim() || '';
      if (!rawText) {
        return {
          status: 502,
          payload: { error: 'Asisten AI tidak mengembalikan hasil. Silakan coba lagi.' },
        };
      }

      const parsed = JSON.parse(rawText) as Partial<{
        summaryNote: string;
        checklistUpdates: Array<{
          itemId?: string;
          isCompliant?: boolean;
          lokasiArea?: string;
          keterangan?: string;
        }>;
        refinedFindings: string[];
        notulenRows: Array<{
          rowNo?: number;
          keteranganActionPlan?: string;
          pic?: string;
          ket?: string;
        }>;
      }>;

      const seenIds = new Set<string>();
      const checklistUpdates: Array<{
        itemId: string;
        section: 'A' | 'B' | 'C' | 'D';
        itemLabel: string;
        isCompliant: boolean;
        answer: 'Ya' | 'Tidak';
        lokasiArea: string;
        keterangan: string;
      }> = [];

      for (const rawUpd of Array.isArray(parsed.checklistUpdates) ? parsed.checklistUpdates : []) {
        if (!rawUpd || typeof rawUpd !== 'object') continue;
        const itemId = cleanText(rawUpd.itemId, 32);
        const tpl = FACILITY_TOUR_TEMPLATE_MAP[itemId];
        if (!tpl || seenIds.has(itemId)) continue;
        seenIds.add(itemId);
        const isCompliant = Boolean(rawUpd.isCompliant);
        const answer: 'Ya' | 'Tidak' = isCompliant
          ? tpl.safeAnswer
          : tpl.safeAnswer === 'Ya'
            ? 'Tidak'
            : 'Ya';
        checklistUpdates.push({
          itemId,
          section: tpl.section,
          itemLabel: formatFacilityTourItemFullLabel(tpl),
          isCompliant,
          answer,
          lokasiArea: cleanText(rawUpd.lokasiArea, 140) || areaName,
          keterangan: cleanText(rawUpd.keterangan, 320),
        });
      }

      const refinedFindings = (Array.isArray(parsed.refinedFindings) ? parsed.refinedFindings : [])
        .map((s: unknown) => cleanText(s, 360))
        .filter(Boolean)
        .slice(0, 30);

      const seenRows = new Set<number>();
      const notulenRows: Array<{
        rowNo: number;
        keteranganActionPlan: string;
        pic: string;
        ket: string;
      }> = [];

      for (const item of Array.isArray(parsed.notulenRows) ? parsed.notulenRows : []) {
        if (!item || typeof item !== 'object') continue;
        const rowNo = Math.round(Number(item.rowNo));
        if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5 || seenRows.has(rowNo)) continue;
        const keteranganActionPlan = cleanText(item.keteranganActionPlan, 1500);
        if (!keteranganActionPlan) continue;
        seenRows.add(rowNo);
        notulenRows.push({
          rowNo,
          keteranganActionPlan,
          pic: cleanText(item.pic, 180) || 'FMSGA / HSE',
          ket: cleanText(item.ket, 80) || 'On Progress Perbaikan',
        });
      }

      return {
        status: 200,
        payload: {
          mode: 'full_assist',
          summaryNote:
            cleanText(parsed.summaryNote, 360) ||
            `Asisten AI menyelesaikan ${checklistUpdates.length} indikator ceklis, ${refinedFindings.length} catatan temuan, dan ${notulenRows.length} butir Notulen MFK.`,
          checklistUpdates,
          refinedFindings,
          notulenRows,
          analyzedImagesCount: imageParts.length,
          model: modelName,
        },
      };
    }

    // 5) MODE: notulen
    const existingNotulenBlock = existingNotulenRows
      .filter((r: ExistingNotulenRowInput) =>
        targetRowNo ? r.rowNo === targetRowNo : Boolean(r.keteranganActionPlan || r.pic)
      )
      .map(
        (r: ExistingNotulenRowInput) =>
          `- Baris ${r.rowNo} (${r.topikIssue}): Draf saat ini="${
            r.keteranganActionPlan || '(kosong)'
          }" | PIC="${r.pic || '-'}" | Status="${r.ket || '-'}"`
      )
      .join('\n');

    const targetTopicObj = targetRowNo
      ? MFK_MINUTES_DEFAULT_TOPICS.find((t) => t.no === targetRowNo)
      : null;

    const promptText = [
      targetTopicObj
        ? `Susun dan sempurnakan khusus Baris ${targetTopicObj.no} ("${targetTopicObj.topikIssue}") pada Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00) untuk Mayapada Hospital Kuningan (MHKN) dalam Bahasa Indonesia formal standar akreditasi STARKES / K3RS.`
        : 'Susun dan sempurnakan lengkap 5 butir Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00) untuk laporan Ronde Fasilitas di Mayapada Hospital Kuningan (MHKN) dalam Bahasa Indonesia formal standar akreditasi STARKES / K3RS.',
      `Area / Ruangan: ${areaName}`,
      `Tanggal Inspeksi: ${inspectionDate} | Pelaksana: ${inspectorName}`,
      complianceSummaryText ? `Ringkasan Skor Ceklis A–D: ${complianceSummaryText}` : '',
      nonCompliantList.length > 0
        ? `\nIndikator Ceklis Tidak Sesuai (${nonCompliantList.length} item):\n${nonCompliantList
            .map((x: string, i: number) => `${i + 1}. ${x}`)
            .join('\n')}`
        : '\nIndikator Ceklis Tidak Sesuai: Nihil (seluruh indikator ceklis saat ini sesuai).',
      findingsList.length > 0
        ? `\nDaftar Hasil Temuan Lapangan (${findingsList.length} poin):\n${findingsList
            .map((f: string, i: number) => `${i + 1}. ${f}`)
            .join('\n')}`
        : '',
      existingNotulenBlock
        ? `\nDraf Notulen Petugas Saat Ini (pertahankan fakta penting lalu sempurnakan bahasa, struktur, dan kelengkapan Action Plan-nya):\n${existingNotulenBlock}`
        : '',
      photoCaptionsContextBlock,
      customInstruction ? `\nArahan / Catatan Tambahan Petugas: ${customInstruction}` : '',
      '',
      targetTopicObj
        ? `BUTIR TARGET: Baris ${targetTopicObj.no} — ${targetTopicObj.topikIssue}`
        : `5 BUTIR RESMI FORMULIR NOTULEN MFK YANG WAJIB DIISI / DISEMPURNAKAN (rowNo 1 sampai 5):\n${notulenTopicsText}`,
      '',
      'INSTRUKSI:',
      targetTopicObj
        ? `- Kembalikan 1 baris dengan rowNo=${targetTopicObj.no} yang memiliki Keterangan / Action Plan formal, konkret, terhubung dengan temuan & menyempurnakan draf petugas, beserta PIC unit dan status singkat.`
        : '- Isi dan sempurnakan SEMUA 5 baris (rowNo 1, 2, 3, 4, 5) dengan uraian Keterangan / Action Plan yang konkret, operasional, terhubung langsung dengan temuan foto/ceklis serta menyempurnakan draf yang sudah ditulis petugas, tanpa mengarang nama pegawai di luar data.',
      '- Tentukan PIC unit rumah sakit yang relevan (misal FMSGA / Engineering, HSE / K3, Housekeeping, Sanitarian, Unit Ruangan, QRM / PPI) dan status singkat (misal On Progress Perbaikan, Perlu Perbaikan Segera, Dijadwalkan, atau Sesuai Standar).',
    ]
      .filter(Boolean)
      .join('\n');

    const contents =
      imageParts.length > 0
        ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
        : promptText;

    const aiResponse = await ai.models.generateContent({
      model: modelName,
      contents,
      config: {
        systemInstruction:
          'Anda adalah Sekretaris & Auditor Senior Komite MFK / K3RS Mayapada Hospital Kuningan yang berpengalaman menyusun dan menyempurnakan Formulir Notulen Pengawasan Program MFK (FRM/MHG/QRM/003-00) sesuai standar K3RS dan STARKES. Jawab selalu dalam format JSON valid Bahasa Indonesia.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rows: {
              type: Type.ARRAY,
              description: targetTopicObj
                ? `Tepat 1 baris Notulen MFK (rowNo ${targetTopicObj.no}).`
                : 'Tepat 5 baris Notulen MFK (rowNo 1 sampai 5).',
              items: {
                type: Type.OBJECT,
                properties: {
                  rowNo: { type: Type.INTEGER },
                  keteranganActionPlan: { type: Type.STRING },
                  pic: { type: Type.STRING },
                  ket: { type: Type.STRING },
                },
                required: ['rowNo', 'keteranganActionPlan', 'pic', 'ket'],
              },
            },
          },
          required: ['rows'],
        },
      },
    });

    const rawText = aiResponse.text?.trim() || '';
    if (!rawText) {
      return {
        status: 502,
        payload: { error: 'AI tidak mengembalikan draf Notulen MFK. Silakan coba lagi.' },
      };
    }

    const parsed = JSON.parse(rawText) as Partial<{
      rows: Array<{
        rowNo?: number;
        keteranganActionPlan?: string;
        pic?: string;
        ket?: string;
      }>;
    }>;

    const seenRows = new Set<number>();
    const rows: Array<{
      rowNo: number;
      keteranganActionPlan: string;
      pic: string;
      ket: string;
    }> = [];

    for (const item of Array.isArray(parsed.rows) ? parsed.rows : []) {
      if (!item || typeof item !== 'object') continue;
      const rowNo = Math.round(Number(item.rowNo));
      if (!Number.isFinite(rowNo) || rowNo < 1 || rowNo > 5 || seenRows.has(rowNo)) continue;
      if (targetRowNo && rowNo !== targetRowNo) continue;
      const keteranganActionPlan = cleanText(item.keteranganActionPlan, 1500);
      if (!keteranganActionPlan) continue;
      seenRows.add(rowNo);
      rows.push({
        rowNo,
        keteranganActionPlan,
        pic: cleanText(item.pic, 180) || 'FMSGA / HSE',
        ket: cleanText(item.ket, 80) || 'On Progress Perbaikan',
      });
    }

    if (rows.length === 0) {
      return {
        status: 502,
        payload: { error: 'Draf Notulen MFK dari AI belum lengkap. Silakan coba ulang.' },
      };
    }

    return {
      status: 200,
      payload: {
        mode: 'notulen',
        rows,
        targetRowNo,
        analyzedImagesCount: imageParts.length,
        model: modelName,
      },
    };
  } catch (err) {
    console.error('[Facility Round AI Assist] Gemini generation failed:', err);
    return {
      status: 502,
      payload: {
        error:
          err instanceof Error && err.message
            ? `Gagal menjalankan bantuan AI: ${err.message}`
            : 'Gagal menghubungi layanan AI. Silakan coba lagi.',
      },
    };
  }
}
