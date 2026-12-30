/**
 * Pintu server data modul ke Google Sheets + Drive — program
 * migrasi database bertahap per modul (keputusan pengguna
 * 2026-12-21, dipercepat 2026-12-22: semua modul berurutan,
 * saklar diganti satu per satu sesudah teruji).
 *
 * Endpoint ini satu-satunya jalur browser ke tab data modul:
 * kunci Apps Script hanya ada di server (environment variable
 * Vercel HSE_SHEETS_URL dan HSE_SHEETS_SECRET, sama dengan pintu
 * kiriman TPS), tidak pernah sampai ke browser, jadi tidak ada
 * lagi kunci per perangkat untuk modul yang sudah berpindah.
 *
 * Cakupan sengaja sekecil mungkin dan berdaftar putih dua lapis:
 * - Di sini: modul yang sudah berpindah beserta tab dan kolomnya
 *   (MODULE_WHITELIST). Modul berikutnya cukup menambah satu
 *   entri di daftar ini.
 * - Di Apps Script (docs/apps-script/Code.gs): aksi generik
 *   tab_list/tab_upsert/tab_delete/tab_upload/tab_download hanya
 *   melayani 35 tab dan 14 subfolder daftar putihnya, sehingga
 *   Apps Script tidak perlu di-Deploy ulang per modul selama
 *   tab/folder modul itu sudah ada di daftar putih tersebut.
 *
 * Aksi:
 * - GET  ?action=list&module=<modul>&tab=<tab>
 * - POST { module, action: "upsert", tab, rows: [{ id, ... }] }
 * - POST { module, action: "delete", tab, id }
 * - POST { module, action: "upload", file: { name, mimeType, base64 } }
 *        (folder Drive ditentukan modul, bukan pemanggil)
 * - GET  ?action=file&module=<modul>&id=<driveFileId>
 *        (unduh berkas Drive modul ini, mis. gambar paraf)
 *
 * Batas jujur: aplikasi masih mode lokal dan sesi Admin HSE
 * belum memakai login nyata, jadi endpoint ini mengikuti batas
 * yang sama — siapa pun yang membuka aplikasi dapat memanggilnya
 * untuk modul yang sudah berpindah. Yang dilindungi di sini
 * adalah kunci Apps Script dan cakupan tab/kolomnya, bukan
 * identitas pemanggil. Begitu login nyata aktif, endpoint ini
 * wajib ikut dijaga sesi Admin.
 */

interface SheetsDataRequestLike {
  method?: string;
  url?: string;
  body?: unknown;
  on?: (event: string, listener: (chunk?: unknown) => void) => void;
}

interface SheetsDataResponseLike {
  status: (code: number) => SheetsDataResponseLike;
  json: (payload: Record<string, unknown>) => void;
  setHeader?: (name: string, value: string) => void;
  end?: () => void;
}

interface ModuleWhitelist {
  /** Folder Drive modul ini di dalam folder utama "MHKN HSE". */
  driveFolder: string;
  /** Tab yang boleh diakses modul ini beserta kolomnya. */
  tabs: Record<string, readonly string[]>;
}

const LOGBOOK_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'tanggal',
  'sumber',
  'jumlah_kg',
  'petugas',
  'paraf_drive_id',
  'hse_paraf_drive_id',
  'data_json',
] as const;

/**
 * Modul yang sudah berpindah ke Sheets. Urutan program migrasi:
 * logbook (selesai) → insiden (selesai) → ceklis (selesai) →
 * tenant (selesai) → ronde (selesai) → penilaian (HSI/HVA/FSRA, selesai) → komiteK3 (selesai) →
 * antrean (selesai) → pengaturan (selesai) → modul lain yang
 * masih lokal (peminjaman, izinKerja, proteksiLain, kedaruratan,
 * arsip, recordLain; tahap ini). Tambahkan entri modul berikutnya di
 * sini sesudah modul itu teruji; saklarnya di Kontrol Pengguna
 * diganti sesudahnya.
 */
const INSIDEN_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'kode',
  'jenis_insiden',
  'judul',
  'kategori',
  'tingkat_keparahan',
  'tanggal_kejadian',
  'lokasi',
  'unit_pelapor',
  'pelapor',
  'status_keseluruhan',
  'lampiran_drive_json',
  'data_json',
] as const;

const CEKLIS_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'jenis',
  'nomor',
  'tahun',
  'lantai',
  'lokasi',
  'pic',
  'lampiran_drive_json',
  'data_json',
] as const;

const PENGUJIAN_HYDRANT_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'jenis',
  'kode',
  'tanggal',
  'titik_hydrant',
  'penguji',
  'tekanan_bar',
  'debit_lpm',
  'kesimpulan',
  'lampiran_drive_json',
  'data_json',
] as const;


const TENANT_HASIL_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'jenis',
  'kode',
  'nama_tenant',
  'periode',
  'lokasi',
  'pic',
  'tanggal',
  'jumlah_temuan',
  'lampiran_drive_json',
  'data_json',
] as const;

const TENANT_TEMUAN_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'hasil_id',
  'kode',
  'nama_tenant',
  'periode',
  'item_id',
  'bagian',
  'w1',
  'w2',
  'w3',
  'w4',
  'temuan',
  'rencana_tindak_lanjut',
  'lampiran_drive_json',
  'data_json',
] as const;

const RONDE_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'jenis',
  'kode',
  'judul',
  'lantai_area',
  'tanggal',
  'pelaksana',
  'pembuat_ceklis',
  'jumlah_temuan',
  'jumlah_foto',
  'lampiran_drive_json',
  'data_json',
] as const;

const RONDE_TEMUAN_COLUMNS = [
  'id',
  'dibuat_pada',
  'diubah_pada',
  'dibuat_oleh',
  'status',
  'ronde_id',
  'kode',
  'lantai_area',
  'tanggal',
  'temuan_id',
  'caption',
  'lokasi',
  'butir_ceklis',
  'tindak_lanjut',
  'pic',
  'status_temuan',
  'lampiran_drive_json',
  'data_json',
] as const;


const HSI_JAWABAN_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','jenis','tahun',
  'modul','sub_bagian','nomor','judul','bahaya','bobot','penilaian',
  'lampiran_drive_json','data_json',
] as const;

const HVA_PERISTIWA_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','jenis','tahun',
  'fms_id','kode_fms','peristiwa','probabilitas','dampak_manusia',
  'dampak_properti','dampak_bisnis','kesiapsiagaan','respons_internal',
  'respons_eksternal','catatan','lampiran_drive_json','data_json',
] as const;

const FSRA_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','jenis','tahun',
  'kategori','nomor','pertanyaan','penilaian','pic','catatan_pendukung',
  'status_temuan','deadline','lampiran_drive_json','data_json',
] as const;

const KOMITE_K3_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','jenis','kode',
  'judul','tanggal','tahap_alur','status_laporan','pj','diverifikasi_oleh',
  'lampiran_drive_json','data_json',
] as const;

const ANTREAN_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','judul','format',
  'penerima_id','penerima_nama','penerima_jabatan','penerima_email',
  'pengekspor_nama','status_email','catatan_verifikator',
  'lampiran_drive_json','data_json',
] as const;

const PENGATURAN_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','jenis','kunci',
  'nama','jabatan','email','tahun','nilai','lampiran_drive_json','data_json',
] as const;

const INVENTARIS_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','jenis','kode',
  'nama','lokasi','jumlah','satuan','kondisi','pic',
  'lampiran_drive_json','data_json',
] as const;

/**
 * Kolom ringkas terbaca bersama 13 tab modul lain (peminjaman,
 * izin kerja, proteksi lain, kedaruratan, arsip, record
 * lainnya); data lengkapnya di data_json, lampiran data URL /
 * berkas biner di Drive lewat lampiran_drive_json. Sama persis
 * dengan pemetaan baris di src/utils/modulLainSheets.ts.
 */
const MODUL_LAIN_COLUMNS = [
  'id','dibuat_pada','diubah_pada','dibuat_oleh','status','jenis','kode',
  'judul','sub_kategori','tanggal','lokasi','pic',
  'lampiran_drive_json','data_json',
] as const;

const MODULE_WHITELIST: Record<string, ModuleWhitelist> = {
  peminjaman: {
    driveFolder: 'peminjaman',
    tabs: {
      peminjaman_apd: MODUL_LAIN_COLUMNS,
    },
  },
  izinKerja: {
    driveFolder: 'izin-kerja',
    tabs: {
      izin_kerja: MODUL_LAIN_COLUMNS,
    },
  },
  proteksiLain: {
    driveFolder: 'proteksi-lain',
    tabs: {
      tangga_darurat: MODUL_LAIN_COLUMNS,
      emergency_call_lift: MODUL_LAIN_COLUMNS,
      mcfa: MODUL_LAIN_COLUMNS,
      berita_acara_hydrant: MODUL_LAIN_COLUMNS,
      pengujian_siamese: MODUL_LAIN_COLUMNS,
      simulasi_kebakaran: MODUL_LAIN_COLUMNS,
      // Jadwal Pengujian MCFA/Hydrant/Siamese (2026-12-31): tab
      // tersendiri, kolom sama pola record lain, data lengkap di
      // data_json. Apps Script Code.gs juga memuat tab ini di
      // TAB_WHITELIST (perlu Deploy ulang versi baru agar
      // sinkronisasi jadwal pengujian benar-benar jalan).
      jadwal_pengujian: MODUL_LAIN_COLUMNS,
    },
  },
  kedaruratan: {
    driveFolder: 'kedaruratan',
    tabs: {
      pasca_bencana: MODUL_LAIN_COLUMNS,
      disaster_drill: MODUL_LAIN_COLUMNS,
    },
  },
  arsip: {
    driveFolder: 'arsip',
    tabs: {
      arsip_dokumen: MODUL_LAIN_COLUMNS,
    },
  },
  recordLain: {
    driveFolder: 'record-lainnya',
    tabs: {
      record_lainnya: MODUL_LAIN_COLUMNS,
      // Monitoring MCU (butir 10 batch 2026-12-29): tab tersendiri
      // agar hanya HSE/HC yang melihatnya di web app; kolom sama
      // pola record lain, data lengkap di data_json. Apps Script
      // Code.gs juga memuat tab ini di TAB_WHITELIST (perlu Deploy
      // ulang versi baru agar sinkronisasi MCU benar-benar jalan).
      monitoring_mcu: MODUL_LAIN_COLUMNS,
      // Jadwal Pelatihan Setahun (butir 4 batch 2026-12-30): tab
      // tersendiri agar hanya HSE/HC yang melihatnya di web app;
      // kolom sama pola record lain, data lengkap di data_json.
      // Apps Script Code.gs juga memuat tab ini di TAB_WHITELIST
      // (perlu Deploy ulang versi baru sesudah versi 6 agar
      // sinkronisasi jadwal benar-benar jalan).
      jadwal_pelatihan: MODUL_LAIN_COLUMNS,
    },
  },
  pengaturan: {
    // Folder pengaturan tidak ada di daftar putih Apps Script
    // Versi 4; lampiran pengaturan memakai folder dokumen-final.
    driveFolder: 'dokumen-final',
    tabs: {
      pengaturan: PENGATURAN_COLUMNS,
      inventaris: INVENTARIS_COLUMNS,
    },
  },
  antrean: {
    driveFolder: 'tanda-tangan',
    tabs: {
      antrean_verifikator: ANTREAN_COLUMNS,
    },
  },
  komiteK3: {
    driveFolder: 'komite-k3',
    tabs: {
      komite_k3: KOMITE_K3_COLUMNS,
    },
  },
  penilaian: {
    // Folder penilaian tidak ada di daftar putih Apps Script
    // Versi 4; lampiran penilaian memakai folder dokumen-final.
    driveFolder: 'dokumen-final',
    tabs: {
      hsi_jawaban: HSI_JAWABAN_COLUMNS,
      hva_peristiwa: HVA_PERISTIWA_COLUMNS,
      fsra: FSRA_COLUMNS,
    },
  },
  ronde: {
    driveFolder: 'ronde',
    tabs: {
      ronde: RONDE_COLUMNS,
      ronde_temuan: RONDE_TEMUAN_COLUMNS,
    },
  },
  tenant: {
    driveFolder: 'tenant',
    tabs: {
      tenant_hasil: TENANT_HASIL_COLUMNS,
      tenant_temuan: TENANT_TEMUAN_COLUMNS,
    },
  },
  ceklis: {
    driveFolder: 'ceklis',
    tabs: {
      ceklis_apar: CEKLIS_COLUMNS,
      ceklis_hydrant: CEKLIS_COLUMNS,
      pengujian_hydrant: PENGUJIAN_HYDRANT_COLUMNS,
      ceklis_p3k: CEKLIS_COLUMNS,
      ceklis_k3: CEKLIS_COLUMNS,
      ceklis_lainnya: CEKLIS_COLUMNS,
    },
  },
  insiden: {
    driveFolder: 'insiden',
    tabs: {
      insiden: INSIDEN_COLUMNS,
    },
  },
  logbook: {
    driveFolder: 'logbook',
    tabs: {
      logbook_b3: [...LOGBOOK_COLUMNS.slice(0, 6), 'jenis_limbah', ...LOGBOOK_COLUMNS.slice(6)],
      sampah_domestik: LOGBOOK_COLUMNS,
    },
  },
};

const MAX_ROWS_PER_UPSERT = 500;
const MAX_CELL_CHARS = 45000;
const MAX_UPLOAD_BASE64_CHARS = 4_000_000;

function sendJson(
  res: SheetsDataResponseLike,
  status: number,
  payload: Record<string, unknown>
): void {
  res.status(status).json(payload);
}

function isConfigured(): boolean {
  return Boolean(process.env.HSE_SHEETS_URL && process.env.HSE_SHEETS_SECRET);
}

async function readJsonBody(
  req: SheetsDataRequestLike
): Promise<Record<string, unknown>> {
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

async function callAppsScript(payload: Record<string, unknown>): Promise<{
  ok: boolean;
  error?: string;
  data?: unknown;
}> {
  const response = await fetch(String(process.env.HSE_SHEETS_URL), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      key: String(process.env.HSE_SHEETS_SECRET),
      ...payload,
    }),
  });
  const result = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    data?: unknown;
  };
  if (!response.ok || !result.ok) {
    return { ok: false, error: result.error || 'Apps Script menolak permintaan data modul.' };
  }
  return { ok: true, data: result.data };
}

function resolveModuleTab(
  moduleName: string,
  tab: string
): { module: ModuleWhitelist; columns: readonly string[] } | null {
  const module = MODULE_WHITELIST[moduleName];
  if (!module) return null;
  const columns = module.tabs[tab];
  if (!columns) return null;
  return { module, columns };
}

function cleanRows(
  value: unknown,
  columns: readonly string[]
): Record<string, string>[] {
  if (!Array.isArray(value)) return [];
  const rows: Record<string, string>[] = [];
  for (const item of value.slice(0, 2000)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const row: Record<string, string> = {};
    for (const column of columns) {
      const cell = raw[column];
      row[column] =
        cell === undefined || cell === null ? '' : String(cell).slice(0, MAX_CELL_CHARS);
    }
    if (row.id) rows.push(row);
  }
  return rows;
}

export default async function handler(
  req: SheetsDataRequestLike,
  res: SheetsDataResponseLike
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  const url = new URL(req.url || '/', 'http://localhost');

  if (method === 'GET' && !url.searchParams.get('action')) {
    sendJson(res, 200, {
      ok: true,
      configured: isConfigured(),
      modules: Object.keys(MODULE_WHITELIST),
      message: isConfigured()
        ? 'Pintu data modul di server terpasang.'
        : 'Pintu data modul di server belum terpasang (HSE_SHEETS_URL/HSE_SHEETS_SECRET).',
    });
    return;
  }

  if (!isConfigured()) {
    sendJson(res, 200, {
      ok: false,
      configured: false,
      error: 'Pintu data modul di server belum terpasang.',
    });
    return;
  }

  try {
    if (method === 'GET') {
      const action = url.searchParams.get('action') || '';
      const moduleName = cleanText(url.searchParams.get('module'), 40);
      if (action === 'list') {
        const tab = cleanText(url.searchParams.get('tab'), 60);
        const resolved = resolveModuleTab(moduleName, tab);
        if (!resolved) {
          sendJson(res, 400, { ok: false, error: 'Modul/tab tidak ada dalam daftar putih.' });
          return;
        }
        const result = await callAppsScript({ action: 'tab_list', tab });
        if (!result.ok) {
          sendJson(res, 502, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          configured: true,
          data: cleanRows(result.data, resolved.columns),
        });
        return;
      }
      if (action === 'file') {
        if (!MODULE_WHITELIST[moduleName]) {
          sendJson(res, 400, { ok: false, error: 'Modul tidak ada dalam daftar putih.' });
          return;
        }
        const id = cleanText(url.searchParams.get('id'), 120);
        if (!id) {
          sendJson(res, 400, { ok: false, error: 'Id berkas wajib diisi.' });
          return;
        }
        const result = await callAppsScript({ action: 'tab_download', fileId: id });
        if (!result.ok) {
          sendJson(res, 502, { ok: false, error: result.error });
          return;
        }
        sendJson(res, 200, { ok: true, configured: true, data: result.data ?? {} });
        return;
      }
      sendJson(res, 400, { ok: false, error: 'Aksi data modul tidak dikenal.' });
      return;
    }

    if (method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Metode tidak didukung.' });
      return;
    }

    const body = await readJsonBody(req);
    const moduleName = cleanText(body.module, 40);
    const action = cleanText(body.action, 20);
    const module = MODULE_WHITELIST[moduleName];
    if (!module) {
      sendJson(res, 400, { ok: false, error: 'Modul tidak ada dalam daftar putih.' });
      return;
    }

    if (action === 'upload') {
      const file = (body.file ?? {}) as Record<string, unknown>;
      const name = cleanText(file.name, 160);
      const mimeType = cleanText(file.mimeType, 80) || 'application/octet-stream';
      const base64 = typeof file.base64 === 'string' ? file.base64 : '';
      if (!name || !base64 || base64.length > MAX_UPLOAD_BASE64_CHARS) {
        sendJson(res, 400, { ok: false, error: 'Berkas unggahan tidak valid atau terlalu besar.' });
        return;
      }
      const result = await callAppsScript({
        action: 'tab_upload',
        file: { name, mimeType, base64, folder: module.driveFolder },
      });
      if (!result.ok) {
        sendJson(res, 502, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, configured: true, data: result.data ?? {} });
      return;
    }

    const tab = cleanText(body.tab, 60);
    const resolved = resolveModuleTab(moduleName, tab);
    if (!resolved) {
      sendJson(res, 400, { ok: false, error: 'Modul/tab tidak ada dalam daftar putih.' });
      return;
    }

    if (action === 'upsert') {
      const rows = cleanRows(body.rows, resolved.columns);
      if (rows.length === 0 || rows.length > MAX_ROWS_PER_UPSERT) {
        sendJson(res, 400, {
          ok: false,
          error: `Baris upsert wajib 1–${MAX_ROWS_PER_UPSERT} dan setiap baris punya id.`,
        });
        return;
      }
      const result = await callAppsScript({ action: 'tab_upsert', tab, rows });
      if (!result.ok) {
        sendJson(res, 502, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, configured: true, data: result.data ?? {} });
      return;
    }

    if (action === 'delete') {
      const id = cleanText(body.id, 120);
      if (!id) {
        sendJson(res, 400, { ok: false, error: 'Id wajib diisi untuk menghapus baris.' });
        return;
      }
      const result = await callAppsScript({ action: 'tab_delete', tab, id });
      if (!result.ok) {
        sendJson(res, 502, { ok: false, error: result.error });
        return;
      }
      sendJson(res, 200, { ok: true, configured: true, data: result.data ?? {} });
      return;
    }

    sendJson(res, 400, { ok: false, error: 'Aksi data modul tidak dikenal.' });
  } catch {
    sendJson(res, 502, { ok: false, error: 'Gagal menghubungi Apps Script.' });
  }
}
