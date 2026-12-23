/**
 * Notifikasi email antrean verifikator dokumen ekspor.
 *
 * Saat dokumen ekspor masuk antrean verifikator, aplikasi memanggil
 * endpoint ini agar penerima tujuan menerima email pemberitahuan
 * bahwa ada dokumen yang menunggu tanda tangannya.
 *
 * Konfigurasi (environment variable Vercel, dipasang pengguna):
 * - RESEND_API_KEY    : kunci API layanan email Resend
 * - NOTIFY_FROM_EMAIL : alamat pengirim terverifikasi di Resend,
 *                       mis. "MHKN HSE <noreply@hsemhkn.my.id>"
 *
 * Bila kunci belum terpasang, endpoint membalas status
 * "belum-terkonfigurasi" dan tidak mengirim apa pun; dokumen tetap
 * masuk antrean di aplikasi seperti biasa.
 */

interface NotifyRequestLike {
  method?: string;
  body?: unknown;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface NotifyResponseLike {
  status: (code: number) => NotifyResponseLike;
  json: (payload: Record<string, unknown>) => void;
  setHeader?: (name: string, value: string) => void;
  end?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const APP_URL = 'https://hsemhkn.my.id';

function sendJson(res: NotifyResponseLike, status: number, payload: Record<string, unknown>): void {
  res.status(status).json(payload);
}

function isConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.NOTIFY_FROM_EMAIL);
}

async function readJsonBody(req: NotifyRequestLike): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  if (!req.on) return {};
  const chunks: string[] = [];
  await new Promise<void>((resolve) => {
    req.on?.('data', (chunk) => chunks.push(String(chunk ?? '')));
    req.on?.('end', () => resolve());
    req.on?.('error', () => resolve());
  });
  try {
    return JSON.parse(chunks.join('')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateTimeId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });
}

export default async function handler(req: NotifyRequestLike, res: NotifyResponseLike): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.status(204).end?.();
    return;
  }

  if (req.method === 'GET') {
    sendJson(res, 200, { configured: isConfigured() });
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'GET, POST, OPTIONS');
    sendJson(res, 405, { status: 'gagal', message: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }

  const body = await readJsonBody(req);
  const to = cleanText(body.to, 200);
  const recipientName = cleanText(body.recipientName, 120) || 'Bapak/Ibu';
  const title = cleanText(body.title, 200) || 'Dokumen export HSE';
  const exporterName = cleanText(body.exporterName, 120) || 'Tim HSE';
  const exportedAt = cleanText(body.exportedAt, 64);
  const kind = cleanText(body.kind, 60);
  const message = cleanText(body.message, 1200);

  if (!EMAIL_PATTERN.test(to)) {
    sendJson(res, 400, { status: 'gagal', message: 'Alamat email penerima tidak valid.' });
    return;
  }

  if (!isConfigured()) {
    sendJson(res, 200, {
      status: 'belum-terkonfigurasi',
      configured: false,
      message: 'Notifikasi email belum aktif: kunci layanan email belum terpasang di server.',
    });
    return;
  }

  const dateLabel = exportedAt ? `${formatDateTimeId(exportedAt)} WIB` : '-';
  // Notifikasi alur kerja (peminjaman terlambat, izin kerja) membawa
  // judul + pesan sendiri; tanpa kind/message, format antrean
  // verifikator seperti semula.
  if (kind && message) {
    const subject = `Peringatan HSE: ${title}`;
    const text = [
      `Yth. ${recipientName},`,
      '',
      message,
      '',
      `Silakan buka ${APP_URL} untuk menindaklanjutinya.`,
      '',
      'Terima kasih.',
      'Unit HSE Mayapada Hospital Kuningan (MHKN)',
    ].join('\n');
    const html = [
      `<p>Yth. ${escapeHtml(recipientName)},</p>`,
      `<p>${escapeHtml(message)}</p>`,
      `<p>Silakan buka <a href="${APP_URL}">${APP_URL}</a> untuk menindaklanjutinya.</p>`,
      '<p>Terima kasih.<br/>Unit HSE Mayapada Hospital Kuningan (MHKN)</p>',
    ].join('\n');
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.NOTIFY_FROM_EMAIL,
          to: [to],
          subject,
          text,
          html,
        }),
      });
      if (!response.ok) {
        sendJson(res, 502, {
          status: 'gagal',
          message: 'Layanan email menolak pengiriman. Periksa kunci API dan alamat pengirim terverifikasi.',
        });
        return;
      }
      sendJson(res, 200, { status: 'terkirim', configured: true });
    } catch {
      sendJson(res, 502, { status: 'gagal', message: 'Tidak dapat menghubungi layanan email.' });
    }
    return;
  }
  const subject = `Dokumen menunggu tanda tangan Anda: ${title}`;
  const text = [
    `Yth. ${recipientName},`,
    '',
    'Ada dokumen export HSE yang masuk antrean verifikator dan menunggu tanda tangan Anda:',
    '',
    `Dokumen   : ${title}`,
    `Di-export : ${exporterName}`,
    `Tanggal   : ${dateLabel}`,
    '',
    `Silakan buka ${APP_URL} lalu masuk ke menu Antrean Verifikator untuk melihat dokumen dan menandatanganinya.`,
    '',
    'Terima kasih.',
    'Unit HSE Mayapada Hospital Kuningan (MHKN)',
  ].join('\n');
  const html = [
    `<p>Yth. ${escapeHtml(recipientName)},</p>`,
    '<p>Ada dokumen export HSE yang masuk antrean verifikator dan menunggu tanda tangan Anda:</p>',
    '<ul>',
    `<li><strong>Dokumen:</strong> ${escapeHtml(title)}</li>`,
    `<li><strong>Di-export:</strong> ${escapeHtml(exporterName)}</li>`,
    `<li><strong>Tanggal:</strong> ${escapeHtml(dateLabel)}</li>`,
    '</ul>',
    `<p>Silakan buka <a href="${APP_URL}">${APP_URL}</a> lalu masuk ke menu <strong>Antrean Verifikator</strong> untuk melihat dokumen dan menandatanganinya.</p>`,
    '<p>Terima kasih.<br/>Unit HSE Mayapada Hospital Kuningan (MHKN)</p>',
  ].join('\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM_EMAIL,
        to: [to],
        subject,
        text,
        html,
      }),
    });
    if (!response.ok) {
      sendJson(res, 502, {
        status: 'gagal',
        message: 'Layanan email menolak pengiriman. Periksa kunci API dan alamat pengirim terverifikasi.',
      });
      return;
    }
    sendJson(res, 200, { status: 'terkirim', configured: true });
  } catch {
    sendJson(res, 502, { status: 'gagal', message: 'Tidak dapat menghubungi layanan email.' });
  }
}
