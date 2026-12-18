import { GoogleGenAI, Type } from '@google/genai';

export interface PdcaAiResult {
  status: number;
  payload: Record<string, unknown>;
}

function cleanText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function cleanStringList(val: unknown, maxItems = 8, maxLen = 120): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanText(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function resolveTypeLabel(incidentType: string): string {
  if (incidentType === 'tertusuk_jarum') return 'Insiden Tertusuk Jarum / Benda Tajam';
  if (incidentType === 'tumpahan_b3') {
    return 'Insiden Tumpahan / Paparan Bahan Berbahaya dan Beracun (B3)';
  }
  return 'Insiden Keselamatan dan Kesehatan Kerja (K3)';
}

export async function executeGeneratePdca(
  body: Record<string, unknown>
): Promise<PdcaAiResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      payload: {
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum terkonfigurasi di server.',
      },
    };
  }

  const incidentRaw = body?.incident;
  if (!incidentRaw || typeof incidentRaw !== 'object' || Array.isArray(incidentRaw)) {
    return {
      status: 400,
      payload: { error: 'Data insiden wajib disertakan untuk dianalisis oleh AI.' },
    };
  }
  const incident = incidentRaw as Record<string, unknown>;
  const incidentType = cleanText(incident.incidentType ?? incident.type, 80);
  const typeLabel = resolveTypeLabel(incidentType);
  const extraPromptNote = cleanText(body?.customInstruction, 500);

  const formData = asRecord(incident.formData);
  const b3FormData = asRecord(incident.b3FormData);
  const bloodCheck = asRecord(incident.bloodCheck);
  const investigationReport = asRecord(incident.investigationReport);
  const unitFindingsRaw = Array.isArray(investigationReport.unitFindings)
    ? investigationReport.unitFindings
    : [];

  const findingsSummary =
    unitFindingsRaw
      .map((item) => {
        const finding = asRecord(item);
        const unit = cleanText(finding.unit, 80);
        const investigator = cleanText(finding.investigatorName, 120);
        const findings = cleanText(finding.findings, 700);
        const recommendation = cleanText(finding.recommendation, 700);
        if (!findings && !recommendation) return '';
        return `- Unit ${unit || '-'} (${investigator || '-'}): Temuan="${findings}" | Rekomendasi="${recommendation}"`;
      })
      .filter(Boolean)
      .join('\n') || 'Belum ada catatan temuan unit tambahan.';

  type RawImgCandidate = {
    mimeType?: unknown;
    dataUrl?: unknown;
    caption?: unknown;
    fileName?: unknown;
  };
  const rawCandidates: RawImgCandidate[] = [];
  if (Array.isArray(body?.evidenceImages)) {
    for (const item of body.evidenceImages) {
      if (item && typeof item === 'object') rawCandidates.push(item as RawImgCandidate);
    }
  }

  const allowedImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  const seenDataPrefix = new Set<string>();
  const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
  const imageCaptions: string[] = [];

  for (const cand of rawCandidates) {
    if (imageParts.length >= 4) break;
    if (typeof cand.dataUrl !== 'string') continue;
    const match = cand.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
    if (!match) continue;
    const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
    if (!allowedImageMimes.has(mimeType)) continue;
    const b64 = match[2].replace(/\s+/g, '');
    if (b64.length < 40 || b64.length > 7_500_000) continue;
    const dedupKey = b64.slice(0, 96);
    if (seenDataPrefix.has(dedupKey)) continue;
    seenDataPrefix.add(dedupKey);
    imageParts.push({ inlineData: { mimeType, data: b64 } });
    const cap = cleanText(cand.caption || cand.fileName, 160);
    if (cap) imageCaptions.push(cap);
  }

  const affectedPerson = cleanText(incident.affectedPerson, 200) || cleanText(formData.nama, 200) || '-';
  const chronology =
    cleanText(formData.kronologis, 1500) ||
    cleanText(b3FormData.kronologis, 1500) ||
    cleanText(incident.description, 1500) ||
    '-';
  const firstResponse =
    cleanText(formData.pertolonganPertama, 1000) ||
    cleanText(b3FormData.penangananKejadian, 1000) ||
    cleanText(incident.immediateAction, 1000) ||
    '-';

  const detailLines: string[] = [
    `Kode Insiden: ${cleanText(incident.code, 80) || '-'}`,
    `Jenis Alur Insiden: ${typeLabel}`,
    `Judul Insiden: ${cleanText(incident.title, 300) || '-'}`,
    `Kategori: ${cleanText(incident.category, 120) || '-'} | Tingkat Keparahan: ${cleanText(incident.severity, 80) || '-'}`,
    `Tanggal dan Lokasi Kejadian: ${cleanText(incident.occurredAt, 80) || '-'} | ${cleanText(incident.location, 300) || '-'}`,
    `Unit Pelapor: ${cleanText(incident.unitPelapor, 160) || '-'} | Pelapor: ${cleanText(incident.reporterName, 160) || '-'}`,
    `Korban / Pihak Terdampak: ${affectedPerson}`,
    `Kronologis / Deskripsi Kejadian: ${chronology}`,
    `Tindakan Pertolongan Pertama / Penanganan Awal: ${firstResponse}`,
  ];

  const workType = cleanText(formData.jenisPekerjaanKecelakaan, 300);
  if (workType) detailLines.push(`Jenis Pekerjaan Saat Kejadian: ${workType}`);
  const exposure = cleanText(formData.bahanPaparan, 300);
  if (exposure) detailLines.push(`Bahan / Alat Paparan: ${exposure}`);
  const officerImpact = cleanText(formData.akibatPetugas, 300);
  if (officerImpact) detailLines.push(`Akibat Terhadap Petugas: ${officerImpact}`);

  const b3Name = cleanText(b3FormData.namaB3Limbah, 300);
  if (b3Name) detailLines.push(`Nama B3 / Limbah: ${b3Name}`);
  const b3Forms = cleanStringList(b3FormData.jenisB3);
  if (b3Forms.length > 0) detailLines.push(`Bentuk B3: ${b3Forms.join(', ')}`);
  const b3Kinds = cleanStringList(b3FormData.jenisKejadian);
  if (b3Kinds.length > 0) detailLines.push(`Jenis Kejadian B3: ${b3Kinds.join(', ')}`);

  if (incidentType === 'tertusuk_jarum' && Object.keys(bloodCheck).length > 0) {
    const done = bloodCheck.initialCheckDone === true;
    const result = cleanText(bloodCheck.initialCheckResult, 120) || '-';
    detailLines.push(`Status Cek Darah Awal: ${done ? `Selesai (${result})` : 'Belum selesai'}`);
  }

  const promptText = [
    'Susun draf analisis investigasi PDCA (Plan, Do, Check, Action) dalam Bahasa Indonesia formal standar K3 Rumah Sakit (K3RS / Akreditasi STARKES) untuk insiden berikut di Mayapada Hospital Kuningan:',
    '',
    ...detailLines,
    '',
    'Temuan Tim Investigasi (HSE / PPI / QRM):',
    findingsSummary,
    imageCaptions.length > 0
      ? `\nKeterangan Foto Bukti Terlampir (${imageParts.length} gambar): ${imageCaptions.join('; ')}`
      : '',
    extraPromptNote ? `\nCatatan Tambahan Petugas HSE: ${extraPromptNote}` : '',
    '',
    'Instruksi Khusus:',
    '- Jika terdapat foto terlampir, analisis kondisi visual pada foto tersebut (misalnya kondisi area, APD, rambu, alat kerja, kemasan B3, atau bukti perbaikan) dan integrasikan temuan visualnya secara spesifik ke dalam Plan, Do, Check, dan Action.',
    '- Setiap bagian (plan, doAction, checkEvaluation, actionFollowUp) harus konkret, operasional untuk lingkungan rumah sakit, terstruktur jelas (2–4 kalimat ringkas atau poin bernomor rapi), tidak mengarang nama pasien/pegawai di luar data di atas, dan siap ditinjau oleh Unit HSE, Unit PPI, Unit QRM, dan Human Capital.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const ai = new GoogleGenAI({
      apiKey,
      // v1beta: jalur v1 menolak kunci format baru AI Studio (auth key "AQ.")
      // dengan 401 ACCESS_TOKEN_TYPE_UNSUPPORTED; v1beta menerima auth key
      // maupun kunci standar "AIza" lewat header x-goog-api-key.
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
    const contents =
      imageParts.length > 0
        ? [{ role: 'user' as const, parts: [{ text: promptText }, ...imageParts] }]
        : promptText;

    const aiResponse = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction:
          'Anda adalah Spesialis Senior HSE & K3 Rumah Sakit (K3RS) Mayapada Hospital Kuningan yang berpengalaman menyusun laporan investigasi insiden berbasis metode PDCA sesuai regulasi K3RS (Permenkes No. 66 Tahun 2016), PPI, dan QRM. Jawab selalu dalam format JSON valid sesuai skema dalam Bahasa Indonesia yang formal, objektif, dan aplikatif.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            plan: {
              type: Type.STRING,
              description:
                '1. PLAN (Perencanaan & Identifikasi Masalah): akar masalah, faktor risiko langsung/tidak langsung, temuan visual dari foto bila ada, dan rencana perbaikan.',
            },
            doAction: {
              type: Type.STRING,
              description:
                '2. DO (Pelaksanaan Tindakan Perbaikan): langkah korektif konkret di unit/lapangan, koordinasi lintas unit (HSE/PPI/QRM/FMSGA), dan pengendalian risiko.',
            },
            checkEvaluation: {
              type: Type.STRING,
              description:
                '3. CHECK (Pemeriksaan & Evaluasi Efektivitas): indikator verifikasi efektivitas tindakan, audit kepatuhan APD/SOP, serta jadwal evaluasi tindak lanjut.',
            },
            actionFollowUp: {
              type: Type.STRING,
              description:
                '4. ACTION (Tindak Lanjut & Standardisasi): pembaruan/sosialisasi SOP, pelatihan ulang unit terkait, pelaporan P2K3/HC, dan pencegahan kejadian berulang.',
            },
          },
          required: ['plan', 'doAction', 'checkEvaluation', 'actionFollowUp'],
        },
      },
    });

    const rawText = aiResponse.text?.trim() || '';
    if (!rawText) {
      return {
        status: 502,
        payload: {
          error: 'Model AI tidak mengembalikan teks PDCA. Silakan coba beberapa saat lagi.',
        },
      };
    }

    const parsed = JSON.parse(rawText) as Partial<{
      plan: string;
      doAction: string;
      checkEvaluation: string;
      actionFollowUp: string;
    }>;

    const plan = cleanText(parsed.plan, 2000);
    const doAction = cleanText(parsed.doAction, 2000);
    const checkEvaluation = cleanText(parsed.checkEvaluation, 2000);
    const actionFollowUp = cleanText(parsed.actionFollowUp, 2000);

    if (!plan || !doAction || !checkEvaluation || !actionFollowUp) {
      return {
        status: 502,
        payload: {
          error:
            'Respons AI belum lengkap untuk seluruh kolom PDCA. Silakan klik ulang untuk mencoba lagi.',
        },
      };
    }

    return {
      status: 200,
      payload: {
        pdca: { plan, doAction, checkEvaluation, actionFollowUp },
        analyzedImagesCount: imageParts.length,
        source: 'gemini',
        model,
      },
    };
  } catch (err) {
    console.error('[AI PDCA] Gagal membuat PDCA dengan Gemini:', err);
    return {
      status: 502,
      payload: {
        error: 'Gagal menghubungi layanan AI untuk menyusun PDCA. Silakan coba lagi.',
      },
    };
  }
}
