import { useEffect, useState } from 'react';
import { Database, Eye, EyeOff, PlugZap, ShieldAlert } from 'lucide-react';
import {
  DATA_MODULE_GROUPS,
  DATA_SOURCE_CHANGED_EVENT,
  loadDataSources,
  saveDataSources,
  type DataModuleGroup,
  type DataSourceKind,
  type DataSourceMap,
} from '../utils/dataSource';
import {
  SHEETS_COMPRESSION,
  isSheetsConfigured,
  loadSheetsSettings,
  saveSheetsSettings,
  sheetsPing,
} from '../utils/sheetsClient';
import { checkTpsServerDoor } from '../utils/tpsSubmissions';
import { getLocalStoreSnapshot } from '../utils/localHseApi';
import {
  LOGBOOK_BACKUP_STORAGE_KEY,
  buildLogbookBackup,
  migrateLocalLogbookToSheets,
  type LogbookMigrationResult,
} from '../utils/logbookSheets';
import {
  INSIDEN_BACKUP_STORAGE_KEY,
  buildIncidentBackup,
  migrateLocalIncidentsToSheets,
  type IncidentMigrationResult,
} from '../utils/incidentSheets';
import {
  CEKLIS_BACKUP_STORAGE_KEY,
  buildCeklisBackup,
  extractCeklisSnapshot,
  migrateLocalCeklisToSheets,
  type CeklisMigrationResult,
} from '../utils/checklistSheets';
import {
  TENANT_BACKUP_STORAGE_KEY,
  buildTenantBackup,
  extractTenantSnapshot,
  migrateLocalTenantToSheets,
  type TenantMigrationResult,
} from '../utils/tenantSheets';
import {
  RONDE_BACKUP_STORAGE_KEY,
  buildRondeBackup,
  extractRondeSnapshot,
  migrateLocalRondeToSheets,
  type RondeMigrationResult,
} from '../utils/rondeSheets';
import {
  PENILAIAN_BACKUP_STORAGE_KEY,
  buildPenilaianBackup,
  migrateLocalPenilaianToSheets,
  type PenilaianMigrationResult,
  type PenilaianSnapshot,
} from '../utils/penilaianSheets';
import {
  KOMITE_K3_BACKUP_STORAGE_KEY,
  buildKomiteK3Backup,
  extractKomiteK3Snapshot,
  migrateLocalKomiteK3ToSheets,
  type KomiteK3MigrationResult,
} from '../utils/komiteK3Sheets';
import {
  ANTREAN_BACKUP_STORAGE_KEY,
  buildAntreanBackup,
  migrateLocalAntreanToSheets,
  type AntreanMigrationResult,
} from '../utils/antreanSheets';
import {
  loadExportQueue,
  loadExportRecipients,
} from '../utils/exportSignature';
import {
  PENGATURAN_BACKUP_STORAGE_KEY,
  buildPengaturanBackup,
  extractPengaturanSnapshot,
  migrateLocalPengaturanToSheets,
  type PengaturanMigrationResult,
} from '../utils/pengaturanSheets';
import { loadExportSignatoryOptions } from '../utils/exportSignatories';
import {
  MODUL_LAIN_KIND_LABELS,
  extractModulLainSnapshot,
  migrateLocalModulLainToSheets,
  type ModulLainGroup,
} from '../utils/modulLainSheets';
import { loadHsiWorkbooks } from '../data/hsiOfficial2026Data';
import {
  loadHvaCustomFms,
  loadHvaWorkbooks,
} from '../data/hvaOfficial2026Data';
import { loadFsraWorkbooks } from '../data/fsraOfficial2026Data';
import type { SessionUser } from '../types/hse';

interface DataSourceSettingsProps {
  user: SessionUser;
}

/**
 * Kelompok saklar baru yang data lamanya dipindahkan lewat
 * modulLainSheets. Label saklar yang tampil mengikuti
 * DATA_MODULE_GROUPS (dataSource.ts); label di sini hanya
 * cadangan bila kelompoknya belum terdaftar di sana, dan `isi`
 * menjelaskan cakupan kelompoknya pada teks tombol pemindahan.
 */
interface ModulLainMigrationSection {
  id: ModulLainGroup;
  label: string;
  isi: string;
  backupSlug: string;
}

const MODUL_LAIN_MIGRATION_SECTIONS: ModulLainMigrationSection[] = [
  {
    id: 'peminjaman',
    label: 'Peminjaman APD/TOA',
    isi: 'pengajuan peminjaman APD/TOA beserta alur Diajukan, Disetujui Unit HSE, Diambil, dan Dikembalikan',
    backupSlug: 'peminjaman',
  },
  {
    id: 'izinKerja',
    label: 'Izin Kerja',
    isi: 'izin kerja panas, izin kerja umum, serta izin kerja di ketinggian dan ruang terbatas beserta persetujuan Unit HSE',
    backupSlug: 'izin-kerja',
  },
  {
    id: 'proteksiLain',
    label: 'Proteksi Kebakaran Lainnya',
    isi: 'Tangga Darurat, Emergency Call Lift, MCFA, Hydrant, Siamese, dan Simulasi Kebakaran',
    backupSlug: 'proteksi-lain',
  },
  {
    id: 'kedaruratan',
    label: 'Kedaruratan & Bencana',
    isi: 'Dokumen Pasca Bencana dan Disaster Drill',
    backupSlug: 'kedaruratan',
  },
  {
    id: 'arsip',
    label: 'Arsip Dokumen',
    isi: 'dokumen arsip beserta folder dan penugasannya',
    backupSlug: 'arsip',
  },
  {
    id: 'recordLain',
    label: 'Modul Record Lainnya',
    isi: 'record modul lain yang belum tercakup kelompok saklar sebelumnya',
    backupSlug: 'record-lain',
  },
];

/** Hasil pemindahan per tab, dinormalkan untuk ditampilkan. */
interface ModulLainMigrationResultView {
  tab: string;
  label: string;
  local: number;
  masuk: number;
  dilewati: number;
  total: number;
}

function angkaHasilPemindahan(value: unknown): number {
  const angka = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(angka) ? angka : 0;
}

/**
 * Baca hasil migrateLocalModulLainToSheets secara defensif:
 * bentuk utamanya daftar {tab, label, local, masuk, dilewati,
 * total} per tab, tetapi nama kolom modul migrasi sebelumnya
 * (localCount, uploadedCount, skippedCount, sheetCountAfter)
 * juga diterima agar pencocokan jumlah tidak salah baca.
 */
function normalizeModulLainMigrationResults(
  raw: unknown
): ModulLainMigrationResultView[] {
  if (!Array.isArray(raw)) return [];
  const labelPerJenis = MODUL_LAIN_KIND_LABELS as unknown as Record<
    string,
    unknown
  >;
  return raw.map((item, index) => {
    const r =
      item && typeof item === 'object'
        ? (item as Record<string, unknown>)
        : {};
    const tab =
      typeof r.tab === 'string' && r.tab
        ? r.tab
        : typeof r.kind === 'string' && r.kind
          ? r.kind
          : `tab-${index + 1}`;
    const labelDariPeta = labelPerJenis[tab];
    const label =
      typeof r.label === 'string' && r.label
        ? r.label
        : typeof labelDariPeta === 'string' && labelDariPeta
          ? labelDariPeta
          : tab;
    return {
      tab,
      label,
      local: angkaHasilPemindahan(r.local ?? r.localCount),
      masuk: angkaHasilPemindahan(r.masuk ?? r.uploadedCount),
      dilewati: angkaHasilPemindahan(r.dilewati ?? r.skippedCount),
      total: angkaHasilPemindahan(r.total ?? r.sheetCountAfter),
    };
  });
}

/**
 * Pengaturan sumber data Google Sheets + Drive (Tahap 0 persiapan
 * pindah penyimpanan). Khusus Admin HSE, berada di Kontrol
 * Pengguna. Alamat Apps Script dan kuncinya diisi Admin dan
 * tersimpan lokal di perangkat ini — tidak ada kunci yang ditanam
 * di kode aplikasi. Saklar per modul bawaan "Lokal" sehingga
 * perilaku aplikasi tidak berubah sampai modul dialihkan satu per
 * satu pada tahap berikutnya.
 */
export function DataSourceSettings({ user }: DataSourceSettingsProps) {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [sources, setSources] = useState<DataSourceMap>(() => loadDataSources());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [tpsDoor, setTpsDoor] = useState<string | null>(null);
  const [migratingLogbook, setMigratingLogbook] = useState(false);
  const [migrationResults, setMigrationResults] = useState<LogbookMigrationResult[] | null>(null);
  const [migratingIncident, setMigratingIncident] = useState(false);
  const [incidentMigrationResult, setIncidentMigrationResult] =
    useState<IncidentMigrationResult | null>(null);
  const [migratingCeklis, setMigratingCeklis] = useState(false);
  const [ceklisMigrationResults, setCeklisMigrationResults] = useState<
    CeklisMigrationResult[] | null
  >(null);
  const [migratingTenant, setMigratingTenant] = useState(false);
  const [tenantMigrationResults, setTenantMigrationResults] = useState<
    TenantMigrationResult[] | null
  >(null);
  const [migratingRonde, setMigratingRonde] = useState(false);
  const [rondeMigrationResults, setRondeMigrationResults] = useState<
    RondeMigrationResult[] | null
  >(null);
  const [migratingPenilaian, setMigratingPenilaian] = useState(false);
  const [penilaianMigrationResults, setPenilaianMigrationResults] = useState<
    PenilaianMigrationResult[] | null
  >(null);
  const [migratingKomiteK3, setMigratingKomiteK3] = useState(false);
  const [komiteK3MigrationResults, setKomiteK3MigrationResults] = useState<
    KomiteK3MigrationResult[] | null
  >(null);
  const [migratingAntrean, setMigratingAntrean] = useState(false);
  const [antreanMigrationResults, setAntreanMigrationResults] = useState<
    AntreanMigrationResult[] | null
  >(null);
  const [migratingPengaturan, setMigratingPengaturan] = useState(false);
  const [pengaturanMigrationResults, setPengaturanMigrationResults] =
    useState<PengaturanMigrationResult[] | null>(null);
  const [migratingModulLain, setMigratingModulLain] = useState<
    Partial<Record<ModulLainGroup, boolean>>
  >({});
  const [modulLainMigrationResults, setModulLainMigrationResults] = useState<
    Partial<Record<ModulLainGroup, ModulLainMigrationResultView[]>>
  >({});

  useEffect(() => {
    const settings = loadSheetsSettings();
    setUrl(settings.appsScriptUrl);
    setKey(settings.secretKey);
    const refreshSources = () => setSources(loadDataSources());
    void checkTpsServerDoor().then((door) => setTpsDoor(door.message));
    window.addEventListener(DATA_SOURCE_CHANGED_EVENT, refreshSources);
    return () => window.removeEventListener(DATA_SOURCE_CHANGED_EVENT, refreshSources);
  }, []);

  if (user.role !== 'ADMIN') {
    return (
      <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-600 shrink-0" />
          Sumber Data Google Sheets + Drive
        </h3>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
          Bagian ini khusus Admin HSE. Pengaturan sambungan Google Sheets dan saklar sumber data
          per modul hanya dapat diubah oleh Admin.
        </p>
      </section>
    );
  }

  const configured = isSheetsConfigured({ appsScriptUrl: url, secretKey: key });

  const saveConnection = () => {
    const trimmedUrl = url.trim();
    if (trimmedUrl && !/^https:\/\/script\.google\.com\//.test(trimmedUrl)) {
      setError('Alamat Apps Script harus diawali https://script.google.com/ dan berakhiran /exec.');
      setFeedback(null);
      return;
    }
    saveSheetsSettings({ appsScriptUrl: trimmedUrl, secretKey: key });
    setError(null);
    setFeedback(
      trimmedUrl
        ? 'Sambungan Google Sheets tersimpan di perangkat ini.'
        : 'Sambungan Google Sheets dikosongkan; semua modul tetap memakai data lokal.'
    );
  };

  const testConnection = async () => {
    setTesting(true);
    setError(null);
    setFeedback(null);
    try {
      saveSheetsSettings({ appsScriptUrl: url, secretKey: key });
      const result = await sheetsPing();
      setFeedback(
        result.spreadsheetName
          ? `Sambungan berhasil. Terhubung ke spreadsheet "${result.spreadsheetName}".`
          : 'Sambungan berhasil. Apps Script menjawab dengan benar.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Uji sambungan gagal.');
    } finally {
      setTesting(false);
    }
  };

  const changeSource = (group: DataModuleGroup, kind: DataSourceKind) => {
    const next = { ...sources, [group]: kind };
    saveDataSources(next);
    setSources(next);
    setFeedback(
      kind === 'sheets'
        ? group === 'pengaturan'
          ? 'Saklar Pengaturan & Data Induk dialihkan ke Sheets: jumlah pekerja statistik per tahun, pilihan penandatangan export, daftar penerima verifikator, penghitung kode record, folder arsip dokumen, dan data inventaris APD/evakuasi/pemakaian APD/spill kit membaca/menulis tab pengaturan dan inventaris lewat pintu server (lampiran ke Drive folder dokumen-final). Tarikan berjalan saat aplikasi dimuat; dorongan setiap pengaturan/inventaris disimpan dan setiap daftar penandatangan/penerima diubah Admin. Pada peralihan pertama, pengaturan lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; data lokal yang tidak ada di Sheets dicadangkan di perangkat ini. Kelola Penerima dan Kelola Pilihan Penandatangan Export tetap khusus Admin.'
          : group === 'antrean'
          ? 'Saklar Antrean Verifikator dialihkan ke Sheets: dokumen menunggu, ditandatangani, dan ditolak beserta payload dokumen final, tanda tangan pengekspor dan penerima, serta status notifikasi email membaca/menulis tab antrean_verifikator lewat pintu server (tanda tangan ke Drive folder tanda-tangan). Tarikan berjalan saat aplikasi dimuat dan dorongan setiap antrean disimpan. Pada peralihan pertama, antrean lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; entri lokal yang tidak ada di Sheets dicadangkan di perangkat ini. Daftar penerima Kelola Penerima tetap khusus Admin dan tidak berubah.'
          : group === 'komiteK3'
          ? 'Saklar Laporan Komite K3 dialihkan ke Sheets: laporan Komite K3 beserta tahap alur HSE Membuat Laporan, Terinput ke Disnaker, Terunggah, dan HC Verifikasi membaca/menulis tab komite_k3 lewat pintu server (lampiran PDF ke Drive folder komite-k3). Pada peralihan pertama, laporan lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; data lokal yang tidak ada di Sheets dicadangkan di perangkat ini.'
          : group === 'penilaian'
          ? 'Saklar HSI, HVA & FSRA dialihkan ke Sheets: workbook penilaian per tahun membaca/menulis tab hsi_jawaban, hva_peristiwa, dan fsra lewat pintu server (jawaban instrumen HSI Bahasa Indonesia, peristiwa HVA termasuk Pemetaan JCI dan FMS buatan sendiri, butir dan temuan FSRA). Tarikan berjalan saat aplikasi dimuat dan dorongan setiap workbook disimpan. Pada peralihan pertama, workbook lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; data lokal yang tidak ada di Sheets dicadangkan di perangkat ini. FMS bawaan 5-12 tetap tidak dapat dihapus dan susunan penandatangan export tidak berubah.'
          : group === 'ronde'
          ? 'Saklar Ronde Fasilitas dialihkan ke Sheets: ronde tersimpan, temuan, dan verifikasi Unit Head HSE membaca/menulis tab ronde dan ronde_temuan lewat pintu server (foto temuan/dokumentasi dan tanda tangan digital Pembuat Ceklis ke Drive folder ronde). Pada peralihan pertama, data ronde lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; data lokal yang tidak ada di Sheets dicadangkan di perangkat ini. Format ekspor ronde persis contoh Agustus 2026 tidak berubah, Edit Ronde tetap berkode tetap, dan draf ronde tetap lokal per perangkat.'
          : group === 'tenant'
          ? 'Saklar Inspeksi Tenant dialihkan ke Sheets: hasil inspeksi tenant, temuan, profil tenant, dan verifikasi Unit Head HSE membaca/menulis tab tenant_hasil dan tenant_temuan lewat pintu server (foto dokumentasi temuan ke Drive folder tenant). Pada peralihan pertama, data tenant lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; data lokal yang tidak ada di Sheets dicadangkan di perangkat ini. Edit Hasil Inspeksi Tenant tetap berkode tetap dan draf otomatis tenant tetap lokal per perangkat.'
          : group === 'ceklis'
          ? 'Saklar Ceklis Berkala dialihkan ke Sheets: unit APAR, Hydrant, Pengujian Hydrant, Kotak P3K, Kotak K3, Eye Wash, APAR Sumato, APAR cadangan, jejak koreksi Admin, dan verifikasi ceklis membaca/menulis tab ceklis_apar, ceklis_hydrant, pengujian_hydrant, ceklis_p3k, ceklis_k3, dan ceklis_lainnya lewat pintu server (foto dan tanda tangan ke Drive folder ceklis). Pada peralihan pertama, data ceklis lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; data lokal yang tidak ada di Sheets dicadangkan di perangkat ini. Kunci ceklis bulanan tanggal 1 dan koreksi Admin beralasan tertulis tetap berlaku.'
          : group === 'insiden'
          ? 'Saklar Pelaporan Insiden dialihkan ke Sheets: laporan insiden membaca/menulis tab insiden lewat pintu server (lampiran dan tanda tangan ke Drive folder insiden). Pada peralihan pertama, insiden lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; insiden lokal yang tidak ada di Sheets dicadangkan di perangkat ini. Jumlah pekerja statistik mengikuti saklar Pengaturan & Data Induk.'
          : group === 'logbook'
            ? 'Saklar Logbook/TPS dialihkan ke Sheets: Log Book Limbah B3 dan Sampah Domestik membaca/menulis tab logbook_b3 dan sampah_domestik lewat pintu server (paraf ke Drive folder logbook), dan kiriman formulir publik TPS masuk ke tab kiriman_tps untuk ditinjau Admin. Pada peralihan pertama, data logbook lokal perangkat ini diunggah sebagai migrasi awal bila tab Sheets masih kosong; entri lokal yang tidak ada di Sheets dicadangkan di perangkat ini.'
          : group === 'peminjaman'
            ? 'Saklar Peminjaman APD/TOA dialihkan ke Sheets: pengajuan peminjaman beserta alur Diajukan, Disetujui Unit HSE, Diambil, dan Dikembalikan membaca/menulis lewat pintu server. Data lokal perangkat ini tidak dihapus; gunakan tombol Pindahkan Data Lama Peminjaman APD/TOA di bawah untuk mengunggah data lama yang belum ada di spreadsheet dan mencocokkan jumlahnya.'
          : group === 'izinKerja'
            ? 'Saklar Izin Kerja dialihkan ke Sheets: izin kerja panas, izin kerja umum, serta izin kerja di ketinggian dan ruang terbatas beserta persetujuan Unit HSE membaca/menulis lewat pintu server. Data lokal perangkat ini tidak dihapus; gunakan tombol Pindahkan Data Lama Izin Kerja di bawah untuk mengunggah data lama yang belum ada di spreadsheet dan mencocokkan jumlahnya.'
          : group === 'proteksiLain'
            ? 'Saklar Proteksi Kebakaran Lainnya dialihkan ke Sheets: Tangga Darurat, Emergency Call Lift, MCFA, Hydrant, Siamese, dan Simulasi Kebakaran membaca/menulis lewat pintu server. Data lokal perangkat ini tidak dihapus; gunakan tombol Pindahkan Data Lama kelompok ini di bawah untuk mengunggah data lama yang belum ada di spreadsheet dan mencocokkan jumlahnya.'
          : group === 'kedaruratan'
            ? 'Saklar Kedaruratan & Bencana dialihkan ke Sheets: Dokumen Pasca Bencana dan Disaster Drill membaca/menulis lewat pintu server. Data lokal perangkat ini tidak dihapus; gunakan tombol Pindahkan Data Lama kelompok ini di bawah untuk mengunggah data lama yang belum ada di spreadsheet dan mencocokkan jumlahnya.'
          : group === 'arsip'
            ? 'Saklar Arsip Dokumen dialihkan ke Sheets: dokumen arsip beserta folder dan penugasannya membaca/menulis lewat pintu server. Data lokal perangkat ini tidak dihapus; gunakan tombol Pindahkan Data Lama Arsip Dokumen di bawah untuk mengunggah data lama yang belum ada di spreadsheet dan mencocokkan jumlahnya.'
          : group === 'recordLain'
            ? 'Saklar Modul Record Lainnya dialihkan ke Sheets: record modul lain yang belum tercakup kelompok saklar sebelumnya membaca/menulis lewat pintu server. Data lokal perangkat ini tidak dihapus; gunakan tombol Pindahkan Data Lama Modul Record Lainnya di bawah untuk mengunggah data lama yang belum ada di spreadsheet dan mencocokkan jumlahnya.'
          : 'Saklar modul dialihkan ke Sheets. Modul baru benar-benar berpindah sesudah tahap pengalihan modul itu dikerjakan dan teruji.'
        : 'Saklar modul kembali ke Lokal. Data Sheets yang sudah ada tidak dihapus; modul berhenti memakai Sheets.'
    );
    setError(null);
  };


  /**
   * Satu ketukan pemindahan data lama logbook (keputusan pengguna
   * 2026-12-22: data lama ikut dipindahkan, cadangkan dulu dan
   * cocokkan jumlahnya): cadangan berkas diunduh + salinan
   * localStorage disimpan, baris lokal diunggah lewat pintu
   * server, jumlah dicocokkan, lalu saklar logbook diganti ke
   * Sheets. Data lokal tidak dihapus.
   */
  const migrateLogbook = async () => {
    setMigratingLogbook(true);
    setError(null);
    setFeedback(null);
    setMigrationResults(null);
    try {
      const snapshot = getLocalStoreSnapshot();
      const domesticWaste = snapshot.domesticWaste ?? [];
      const b3WasteLogbook = snapshot.b3WasteLogbook ?? [];
      const backup = buildLogbookBackup(domesticWaste, b3WasteLogbook);
      try {
        window.localStorage.setItem(LOGBOOK_BACKUP_STORAGE_KEY, JSON.stringify(backup));
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-logbook-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results: LogbookMigrationResult[] = [];
      results.push(
        await migrateLocalLogbookToSheets('domestik', domesticWaste, user.name)
      );
      results.push(
        await migrateLocalLogbookToSheets('b3', b3WasteLogbook, user.name)
      );
      setMigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, logbook: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama logbook selesai dipindahkan dan jumlahnya cocok. Saklar Logbook/TPS kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar logbook belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama logbook belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama logbook belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingLogbook(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama insiden, pola persis
   * logbook: cadangan berkas diunduh + salinan localStorage
   * disimpan, insiden lokal diunggah lewat pintu server, jumlah
   * dicocokkan, lalu saklar insiden diganti ke Sheets. Data
   * lokal tidak dihapus.
   */
  const migrateIncident = async () => {
    setMigratingIncident(true);
    setError(null);
    setFeedback(null);
    setIncidentMigrationResult(null);
    try {
      const snapshot = getLocalStoreSnapshot();
      const incidents = snapshot.incidents ?? [];
      const backup = buildIncidentBackup(incidents);
      try {
        window.localStorage.setItem(INSIDEN_BACKUP_STORAGE_KEY, JSON.stringify(backup));
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-insiden-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const result = await migrateLocalIncidentsToSheets(incidents, user.name);
      setIncidentMigrationResult(result);

      if (result.uploadedCount + result.skippedCount === result.localCount) {
        const next = { ...sources, insiden: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama insiden selesai dipindahkan dan jumlahnya cocok. Saklar Pelaporan Insiden kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar insiden belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama insiden belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama insiden belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingIncident(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama ceklis, pola persis
   * logbook dan insiden: cadangan berkas diunduh + salinan
   * localStorage disimpan, data ceklis lokal diunggah lewat
   * pintu server, jumlah dicocokkan per jenis ceklis, lalu
   * saklar ceklis diganti ke Sheets. Data lokal tidak dihapus.
   */
  const migrateCeklis = async () => {
    setMigratingCeklis(true);
    setError(null);
    setFeedback(null);
    setCeklisMigrationResults(null);
    try {
      const snapshot = extractCeklisSnapshot(getLocalStoreSnapshot());
      const backup = buildCeklisBackup(snapshot);
      try {
        window.localStorage.setItem(
          CEKLIS_BACKUP_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-ceklis-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = await migrateLocalCeklisToSheets(snapshot, user.name);
      setCeklisMigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, ceklis: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama ceklis selesai dipindahkan dan jumlahnya cocok. Saklar Ceklis Berkala kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar ceklis belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama ceklis belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama ceklis belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingCeklis(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama tenant, pola persis
   * logbook, insiden, dan ceklis: cadangan berkas diunduh +
   * salinan localStorage disimpan, data tenant lokal diunggah
   * lewat pintu server, jumlah dicocokkan per jenis data
   * tenant, lalu saklar tenant diganti ke Sheets. Data lokal
   * tidak dihapus.
   */
  const migrateTenant = async () => {
    setMigratingTenant(true);
    setError(null);
    setFeedback(null);
    setTenantMigrationResults(null);
    try {
      const snapshot = extractTenantSnapshot(getLocalStoreSnapshot());
      const backup = buildTenantBackup(snapshot);
      try {
        window.localStorage.setItem(
          TENANT_BACKUP_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-tenant-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = await migrateLocalTenantToSheets(snapshot, user.name);
      setTenantMigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, tenant: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama tenant selesai dipindahkan dan jumlahnya cocok. Saklar Inspeksi Tenant kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar tenant belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama tenant belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama tenant belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingTenant(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama ronde, pola persis
   * modul sebelumnya: cadangan berkas diunduh + salinan
   * localStorage disimpan, data ronde lokal diunggah lewat
   * pintu server, jumlah dicocokkan per jenis data ronde,
   * lalu saklar ronde diganti ke Sheets. Data lokal tidak
   * dihapus.
   */
  const migrateRonde = async () => {
    setMigratingRonde(true);
    setError(null);
    setFeedback(null);
    setRondeMigrationResults(null);
    try {
      const snapshot = extractRondeSnapshot(getLocalStoreSnapshot());
      const backup = buildRondeBackup(snapshot);
      try {
        window.localStorage.setItem(
          RONDE_BACKUP_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-ronde-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = await migrateLocalRondeToSheets(snapshot, user.name);
      setRondeMigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, ronde: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama ronde selesai dipindahkan dan jumlahnya cocok. Saklar Ronde Fasilitas kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar ronde belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama ronde belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama ronde belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingRonde(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama penilaian HSI/HVA/FSRA,
   * pola persis modul sebelumnya: cadangan berkas diunduh +
   * salinan localStorage disimpan, workbook lokal (termasuk
   * seed resmi yang sedang tampil) diunggah lewat pintu server,
   * jumlah dicocokkan per jenis data penilaian, lalu saklar
   * penilaian diganti ke Sheets. Data lokal tidak dihapus.
   */
  const migratePenilaian = async () => {
    setMigratingPenilaian(true);
    setError(null);
    setFeedback(null);
    setPenilaianMigrationResults(null);
    try {
      const snapshot: PenilaianSnapshot = {
        hsi: loadHsiWorkbooks(),
        hva: loadHvaWorkbooks(),
        fsra: loadFsraWorkbooks(),
        customFms: loadHvaCustomFms(),
      };
      const backup = buildPenilaianBackup(snapshot);
      try {
        window.localStorage.setItem(
          PENILAIAN_BACKUP_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-penilaian-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = await migrateLocalPenilaianToSheets(snapshot, user.name);
      setPenilaianMigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, penilaian: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama penilaian HSI/HVA/FSRA selesai dipindahkan dan jumlahnya cocok. Saklar HSI, HVA & FSRA kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar penilaian belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama penilaian belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama penilaian belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingPenilaian(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama Komite K3, pola persis
   * modul sebelumnya: cadangan berkas diunduh + salinan
   * localStorage disimpan, laporan lokal diunggah lewat pintu
   * server, jumlah dicocokkan per jenis data Komite K3, lalu
   * saklar komiteK3 diganti ke Sheets. Data lokal tidak
   * dihapus.
   */
  const migrateKomiteK3 = async () => {
    setMigratingKomiteK3(true);
    setError(null);
    setFeedback(null);
    setKomiteK3MigrationResults(null);
    try {
      const snapshot = extractKomiteK3Snapshot(getLocalStoreSnapshot());
      const backup = buildKomiteK3Backup(snapshot);
      try {
        window.localStorage.setItem(
          KOMITE_K3_BACKUP_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-komite-k3-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = await migrateLocalKomiteK3ToSheets(snapshot, user.name);
      setKomiteK3MigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, komiteK3: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama Komite K3 selesai dipindahkan dan jumlahnya cocok. Saklar Laporan Komite K3 kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar Komite K3 belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama Komite K3 belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama Komite K3 belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingKomiteK3(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama Antrean Verifikator, pola
   * persis modul sebelumnya: cadangan berkas diunduh + salinan
   * localStorage disimpan, entri antrean lokal diunggah lewat
   * pintu server, jumlah dicocokkan per status antrean, lalu
   * saklar antrean diganti ke Sheets. Data lokal tidak dihapus.
   */
  const migrateAntrean = async () => {
    setMigratingAntrean(true);
    setError(null);
    setFeedback(null);
    setAntreanMigrationResults(null);
    try {
      const queue = loadExportQueue();
      const backup = buildAntreanBackup(queue);
      try {
        window.localStorage.setItem(
          ANTREAN_BACKUP_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-antrean-verifikator-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = await migrateLocalAntreanToSheets(queue, user.name);
      setAntreanMigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, antrean: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama Antrean Verifikator selesai dipindahkan dan jumlahnya cocok. Saklar Antrean Verifikator kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar Antrean Verifikator belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama Antrean Verifikator belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama Antrean Verifikator belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingAntrean(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama Pengaturan & Data Induk,
   * pola persis modul sebelumnya: cadangan berkas diunduh +
   * salinan localStorage disimpan, pengaturan lokal diunggah
   * lewat pintu server, jumlah dicocokkan per jenis, lalu
   * saklar pengaturan diganti ke Sheets. Data lokal tidak
   * dihapus.
   */
  const migratePengaturan = async () => {
    setMigratingPengaturan(true);
    setError(null);
    setFeedback(null);
    setPengaturanMigrationResults(null);
    try {
      let counters: Record<string, number> = {};
      try {
        const raw = window.localStorage.getItem('mhkn_hse_portal_store_v1');
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.docSequenceCounters && typeof parsed.docSequenceCounters === 'object') {
          counters = parsed.docSequenceCounters;
        }
      } catch {
        counters = {};
      }
      const snapshot = extractPengaturanSnapshot(
        { ...getLocalStoreSnapshot(), docSequenceCounters: counters },
        {
          signatoryOptions: loadExportSignatoryOptions(),
          recipients: loadExportRecipients(),
        }
      );
      const backup = buildPengaturanBackup(snapshot);
      try {
        window.localStorage.setItem(
          PENGATURAN_BACKUP_STORAGE_KEY,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-pengaturan-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = await migrateLocalPengaturanToSheets(snapshot, user.name);
      setPengaturanMigrationResults(results);

      const cocok = results.every(
        (r) => r.uploadedCount + r.skippedCount === r.localCount
      );
      if (cocok) {
        const next = { ...sources, pengaturan: 'sheets' as DataSourceKind };
        saveDataSources(next);
        setSources(next);
        setFeedback(
          'Data lama Pengaturan & Data Induk selesai dipindahkan dan jumlahnya cocok. Saklar Pengaturan & Data Induk kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.'
        );
      } else {
        setError(
          'Jumlah hasil pemindahan belum cocok, saklar Pengaturan & Data Induk belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama Pengaturan belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : 'Pemindahan data lama Pengaturan belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.'
      );
    } finally {
      setMigratingPengaturan(false);
    }
  };

  /**
   * Satu ketukan pemindahan data lama kelompok modul lain
   * (peminjaman, izinKerja, proteksiLain, kedaruratan, arsip,
   * recordLain), pola persis modul sebelumnya: snapshot diambil
   * dari store lokal yang sama (getLocalStoreSnapshot), cadangan
   * berkas diunduh + salinan localStorage disimpan, data lokal
   * yang belum ada di spreadsheet diunggah lewat pintu server,
   * jumlah dicocokkan per tab, lalu saklar kelompoknya diganti
   * ke Sheets. Data lokal tidak dihapus.
   */
  const migrateModulLain = async (section: ModulLainMigrationSection) => {
    const group = section.id;
    const labelSaklar =
      DATA_MODULE_GROUPS.find((g) => g.id === group)?.label ?? section.label;
    setMigratingModulLain((prev) => ({ ...prev, [group]: true }));
    setError(null);
    setFeedback(null);
    setModulLainMigrationResults((prev) => {
      const next = { ...prev };
      delete next[group];
      return next;
    });
    try {
      const snapshot = extractModulLainSnapshot(getLocalStoreSnapshot(), group);
      const backup = {
        dibuatPada: new Date().toISOString(),
        keterangan: `Cadangan data ${section.label} lokal sebelum dipindahkan ke Google Sheets. Data lokal di perangkat tidak dihapus sesudah pemindahan.`,
        kelompok: group,
        label: labelSaklar,
        snapshot,
      };
      try {
        window.localStorage.setItem(
          `mhkn_hse_modul_lain_${group}_backup_sebelum_sheets_v1`,
          JSON.stringify(backup)
        );
      } catch {
        // Cadangan berkas unduhan di bawah tetap dibuat.
      }
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cadangan-${section.backupSlug}-lokal-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      const results = normalizeModulLainMigrationResults(
        await migrateLocalModulLainToSheets(group, snapshot, user.name)
      );
      setModulLainMigrationResults((prev) => ({ ...prev, [group]: results }));

      const cocok = results.every((r) => r.masuk + r.dilewati === r.local);
      if (cocok) {
        const next = {
          ...sources,
          [group]: 'sheets' as DataSourceKind,
        } as DataSourceMap;
        saveDataSources(next);
        setSources(next);
        setFeedback(
          `Data lama ${section.label} selesai dipindahkan dan jumlahnya cocok. Saklar ${labelSaklar} kini Sheets; data lokal di perangkat ini tetap tersimpan sebagai cadangan.`
        );
      } else {
        setError(
          `Jumlah hasil pemindahan belum cocok, saklar ${labelSaklar} belum diganti ke Sheets. Data lokal tidak dihapus; coba lagi atau laporkan hasil pencocokannya.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `Pemindahan data lama ${section.label} belum berhasil: ${err.message} Data lokal tidak dihapus dan saklar belum diganti.`
          : `Pemindahan data lama ${section.label} belum berhasil. Data lokal tidak dihapus dan saklar belum diganti.`
      );
    } finally {
      setMigratingModulLain((prev) => ({ ...prev, [group]: false }));
    }
  };

  return (
    <section className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-600 shrink-0" />
          Sumber Data Google Sheets + Drive
          <span className="inline-flex items-center rounded-full border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
            Khusus Admin
          </span>
        </h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Persiapan pindah penyimpanan ke Google Sheets + Drive. Isi alamat Web App Apps Script
          dan kuncinya (panduan pemasangan ada di berkas docs/apps-script pada repo). Pengaturan
          ini tersimpan lokal di perangkat ini. Selama saklar modul masih "Lokal", data tetap
          tersimpan di browser seperti sekarang.
        </p>
      </div>

      {feedback && (
        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{feedback}</p>
      )}
      {error && <p className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}

      <div className="space-y-2">
        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Alamat Web App Apps Script
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            aria-label="Alamat Web App Apps Script"
            className="mt-1 w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs font-normal"
          />
        </label>
        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Kunci rahasia Apps Script
          <span className="mt-1 flex gap-1">
            <input
              type={showKey ? 'text' : 'password'}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Kunci yang sama dengan Script Properties HSE_SECRET"
              aria-label="Kunci rahasia Apps Script"
              className="flex-1 min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 text-xs font-normal"
            />
            <button
              type="button"
              aria-label={showKey ? 'Sembunyikan kunci' : 'Tampilkan kunci'}
              onClick={() => setShowKey((v) => !v)}
              className="px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={saveConnection}
            className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            Simpan Sambungan
          </button>
          <button
            type="button"
            onClick={testConnection}
            disabled={!configured || testing}
            className="min-h-[38px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PlugZap className="w-3.5 h-3.5" />
            {testing ? 'Menguji...' : 'Uji Sambungan'}
          </button>
          <span className="self-center text-[11px] text-slate-500 dark:text-slate-400">
            {configured ? 'Sambungan terisi.' : 'Belum terhubung — isi alamat dan kuncinya dulu.'}
          </span>
        </div>
      </div>

      <div>
        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Saklar sumber data per modul
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          Bawaan semua modul "Lokal". Alihkan ke "Sheets" hanya sesudah Apps Script terpasang
          dan modulnya teruji pada tahap pengalihan.
        </p>
        <ul className="mt-2 space-y-1.5">
          {DATA_MODULE_GROUPS.map((group) => (
            <li
              key={group.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2"
            >
              <span className="min-w-0 text-xs text-slate-800 dark:text-slate-100">
                <span className="font-semibold">{group.label}</span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Tab Sheets: {group.sheetsTabs.join(', ')}
                </span>
              </span>
              <select
                value={sources[group.id] ?? 'lokal'}
                onChange={(e) => changeSource(group.id, e.target.value as DataSourceKind)}
                aria-label={`Sumber data ${group.label}`}
                className="shrink-0 min-h-[34px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 text-xs"
              >
                <option value="lokal">Lokal</option>
                <option value="sheets">Sheets</option>
              </select>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-1">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Kiriman TPS publik (Tahap 1)
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {tpsDoor ?? 'Memeriksa pintu kiriman TPS di server...'} Pengirim publik tidak memegang
          kunci Apps Script: kiriman diteruskan server aplikasi (environment variable Vercel
          HSE_SHEETS_URL dan HSE_SHEETS_SECRET, dipasang Admin di Vercel) atau, pada perangkat
          yang sudah mengisi sambungan di panel ini, langsung dari perangkat. Tanpa keduanya,
          kiriman antre aman di perangkat pengirim. Saklar "Logbook B3, Sampah Domestik & TPS" ke
          Sheets mengaktifkan kiriman publik ke tab kiriman_tps; Admin menerimanya ke Log Book
          dari halaman Sampah Domestik. Apps Script perlu diperbarui ke kode terbaru
          (docs/apps-script) dan ditayangkan sebagai versi baru agar aksi kiriman TPS dikenal.
        </p>
      </div>


      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Logbook ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan data logbook lokal perangkat ini diunduh dulu,
          baris Log Book Sampah Domestik dan Limbah B3 yang belum ada di
          spreadsheet diunggah lewat pintu server, jumlahnya dicocokkan, lalu
          saklar Logbook/TPS diganti ke Sheets. Data lokal tidak dihapus.
        </p>
        <button
          type="button"
          onClick={() => void migrateLogbook()}
          disabled={migratingLogbook}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingLogbook ? 'Memindahkan data lama...' : 'Pindahkan Data Lama Logbook'}
        </button>
        {migrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {migrationResults.map((r) => (
              <li key={r.kind}>
                {r.kind === 'domestik' ? 'Sampah Domestik' : 'Limbah B3'}: lokal{' '}
                {r.localCount} baris, masuk spreadsheet {r.uploadedCount}, dilewati
                karena sudah ada {r.skippedCount}, total di spreadsheet sekarang{' '}
                {r.sheetCountAfter} baris.
              </li>
            ))}
          </ul>
        )}
      </div>


      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Insiden ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan insiden lokal perangkat ini diunduh dulu,
          laporan insiden yang belum ada di spreadsheet diunggah lewat pintu
          server (lampiran dan tanda tangan ke Drive folder insiden),
          jumlahnya dicocokkan, lalu saklar Pelaporan Insiden diganti ke
          Sheets. Data lokal tidak dihapus. Jumlah pekerja statistik
          mengikuti saklar Pengaturan & Data Induk.
        </p>
        <button
          type="button"
          onClick={() => void migrateIncident()}
          disabled={migratingIncident}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingIncident ? 'Memindahkan data lama...' : 'Pindahkan Data Lama Insiden'}
        </button>
        {incidentMigrationResult && (
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Pelaporan Insiden: lokal {incidentMigrationResult.localCount}{' '}
            laporan, masuk spreadsheet {incidentMigrationResult.uploadedCount},
            dilewati karena sudah ada {incidentMigrationResult.skippedCount},
            total di spreadsheet sekarang{' '}
            {incidentMigrationResult.sheetCountAfter} laporan.
          </p>
        )}
      </div>

      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Ceklis ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan data ceklis lokal perangkat ini diunduh dulu,
          unit APAR, Hydrant, Pengujian Hydrant, Kotak P3K, Kotak K3, Eye
          Wash, APAR Sumato, APAR cadangan, jejak koreksi Admin, dan
          verifikasi ceklis yang belum ada di spreadsheet diunggah lewat
          pintu server (foto dan tanda tangan ke Drive folder ceklis),
          jumlahnya dicocokkan per jenis ceklis, lalu saklar Ceklis Berkala
          diganti ke Sheets. Data lokal tidak dihapus. Kunci ceklis bulanan
          tanggal 1 dan koreksi Admin beralasan tertulis tetap berlaku.
        </p>
        <button
          type="button"
          onClick={() => void migrateCeklis()}
          disabled={migratingCeklis}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingCeklis ? 'Memindahkan data lama...' : 'Pindahkan Data Lama Ceklis'}
        </button>
        {ceklisMigrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {ceklisMigrationResults.map((r) => (
              <li key={r.kind}>
                {r.label}: lokal {r.localCount} data, masuk spreadsheet{' '}
                {r.uploadedCount}, dilewati karena sudah ada {r.skippedCount},
                total di spreadsheet sekarang {r.sheetCountAfter} data.
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Tenant ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan data tenant lokal perangkat ini diunduh dulu,
          hasil inspeksi tenant, temuan, profil tenant, dan verifikasi Unit
          Head HSE yang belum ada di spreadsheet diunggah lewat pintu server
          (foto dokumentasi temuan ke Drive folder tenant), jumlahnya
          dicocokkan per jenis data tenant, lalu saklar Inspeksi Tenant
          diganti ke Sheets. Data lokal tidak dihapus. Edit Hasil Inspeksi
          Tenant tetap berkode tetap dan draf otomatis tenant tetap lokal.
        </p>
        <button
          type="button"
          onClick={() => void migrateTenant()}
          disabled={migratingTenant}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingTenant ? 'Memindahkan data lama...' : 'Pindahkan Data Lama Tenant'}
        </button>
        {tenantMigrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {tenantMigrationResults.map((r) => (
              <li key={r.kind}>
                {r.label}: lokal {r.localCount} data, masuk spreadsheet{' '}
                {r.uploadedCount}, dilewati karena sudah ada {r.skippedCount},
                total di spreadsheet sekarang {r.sheetCountAfter} data.
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Ronde ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan data ronde lokal perangkat ini diunduh dulu,
          ronde tersimpan, temuan, dan verifikasi Unit Head HSE yang belum
          ada di spreadsheet diunggah lewat pintu server (foto
          temuan/dokumentasi dan tanda tangan digital Pembuat Ceklis ke
          Drive folder ronde), jumlahnya dicocokkan per jenis data ronde,
          lalu saklar Ronde Fasilitas diganti ke Sheets. Data lokal tidak
          dihapus. Format ekspor ronde persis contoh Agustus 2026 tidak
          berubah, Edit Ronde tetap berkode tetap, dan draf ronde tetap
          lokal per perangkat.
        </p>
        <button
          type="button"
          onClick={() => void migrateRonde()}
          disabled={migratingRonde}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingRonde ? 'Memindahkan data lama...' : 'Pindahkan Data Lama Ronde'}
        </button>
        {rondeMigrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {rondeMigrationResults.map((r) => (
              <li key={r.kind}>
                {r.label}: lokal {r.localCount} data, masuk spreadsheet{' '}
                {r.uploadedCount}, dilewati karena sudah ada {r.skippedCount},
                total di spreadsheet sekarang {r.sheetCountAfter} data.
              </li>
            ))}
          </ul>
        )}
      </div>


      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Penilaian ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan workbook HSI/HVA/FSRA lokal perangkat ini
          diunduh dulu, jawaban instrumen HSI, peristiwa HVA termasuk
          Pemetaan JCI dan FMS buatan sendiri, serta butir dan temuan FSRA
          yang belum ada di spreadsheet diunggah lewat pintu server,
          jumlahnya dicocokkan per jenis data penilaian, lalu saklar HSI,
          HVA &amp; FSRA diganti ke Sheets. Data lokal tidak dihapus. FMS
          bawaan 5-12 tetap tidak dapat dihapus dan susunan penandatangan
          export tidak berubah.
        </p>
        <button
          type="button"
          onClick={() => void migratePenilaian()}
          disabled={migratingPenilaian}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingPenilaian ? 'Memindahkan data lama...' : 'Pindahkan Data Lama Penilaian'}
        </button>
        {penilaianMigrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {penilaianMigrationResults.map((r) => (
              <li key={r.kind}>
                {r.label}: lokal {r.localCount} data, masuk spreadsheet{' '}
                {r.uploadedCount}, dilewati karena sudah ada {r.skippedCount},
                total di spreadsheet sekarang {r.sheetCountAfter} data.
              </li>
            ))}
          </ul>
        )}
      </div>


      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Komite K3 ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan data Laporan Komite K3 lokal perangkat ini
          diunduh dulu, laporan beserta tahap alur HSE Membuat Laporan,
          Terinput ke Disnaker, Terunggah, dan HC Verifikasi yang belum ada
          di spreadsheet diunggah lewat pintu server (lampiran PDF ke Drive
          folder komite-k3), jumlahnya dicocokkan per jenis data Komite K3,
          lalu saklar Laporan Komite K3 diganti ke Sheets. Data lokal tidak
          dihapus.
        </p>
        <button
          type="button"
          onClick={() => void migrateKomiteK3()}
          disabled={migratingKomiteK3}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingKomiteK3 ? 'Memindahkan data lama...' : 'Pindahkan Data Lama Komite K3'}
        </button>
        {komiteK3MigrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {komiteK3MigrationResults.map((r) => (
              <li key={r.kind}>
                {r.label}: lokal {r.localCount} data, masuk spreadsheet{' '}
                {r.uploadedCount}, dilewati karena sudah ada {r.skippedCount},
                total di spreadsheet sekarang {r.sheetCountAfter} data.
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Antrean Verifikator ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan antrean verifikator lokal perangkat ini
          diunduh dulu, dokumen menunggu, ditandatangani, dan ditolak yang
          belum ada di spreadsheet diunggah lewat pintu server (tanda tangan
          pengekspor dan penerima ke Drive folder tanda-tangan, status
          notifikasi email ikut berpindah), jumlahnya dicocokkan per status
          antrean, lalu saklar Antrean Verifikator diganti ke Sheets. Data
          lokal tidak dihapus. Daftar penerima Kelola Penerima tetap khusus
          Admin dan tidak berubah.
        </p>
        <button
          type="button"
          onClick={() => void migrateAntrean()}
          disabled={migratingAntrean}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingAntrean
            ? 'Memindahkan data lama...'
            : 'Pindahkan Data Lama Antrean Verifikator'}
        </button>
        {antreanMigrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {antreanMigrationResults.map((r) => (
              <li key={r.status}>
                {r.label}: lokal {r.localCount} dokumen, masuk spreadsheet{' '}
                {r.uploadedCount}, dilewati karena sudah ada {r.skippedCount},
                total di spreadsheet sekarang {r.sheetCountAfter} dokumen.
              </li>
            ))}
          </ul>
        )}
      </div>


      <div className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2">
        <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          Pindahkan Data Lama Pengaturan ke Sheets
        </p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Satu ketukan: cadangan pengaturan lokal perangkat ini diunduh dulu,
          jumlah pekerja statistik, pilihan penandatangan export, daftar
          penerima verifikator, penghitung kode record, folder arsip, dan
          data inventaris APD/evakuasi/pemakaian APD/spill kit yang belum
          ada di spreadsheet diunggah lewat pintu server, jumlahnya
          dicocokkan per jenis, lalu saklar Pengaturan & Data Induk diganti
          ke Sheets. Data lokal tidak dihapus. Kelola Penerima dan Kelola
          Pilihan Penandatangan Export tetap khusus Admin.
        </p>
        <button
          type="button"
          onClick={() => void migratePengaturan()}
          disabled={migratingPengaturan}
          className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {migratingPengaturan
            ? 'Memindahkan data lama...'
            : 'Pindahkan Data Lama Pengaturan'}
        </button>
        {pengaturanMigrationResults && (
          <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {pengaturanMigrationResults.map((r) => (
              <li key={r.kind}>
                {r.label}: lokal {r.localCount} data, masuk spreadsheet{' '}
                {r.uploadedCount}, dilewati karena sudah ada {r.skippedCount},
                total di spreadsheet sekarang {r.sheetCountAfter} data.
              </li>
            ))}
          </ul>
        )}
      </div>

      {MODUL_LAIN_MIGRATION_SECTIONS.map((section) => {
        const labelSaklar =
          DATA_MODULE_GROUPS.find((group) => group.id === section.id)?.label ??
          section.label;
        const hasil = modulLainMigrationResults[section.id];
        const sedangMemindahkan = Boolean(migratingModulLain[section.id]);
        return (
          <div
            key={section.id}
            className="rounded-lg bg-slate-50 dark:bg-slate-800 px-3 py-2.5 space-y-2"
          >
            <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              Pindahkan Data Lama {labelSaklar} ke Sheets
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Satu ketukan: cadangan data {section.label} lokal perangkat ini
              diunduh dulu, {section.isi} yang belum ada di spreadsheet
              diunggah lewat pintu server, jumlahnya dicocokkan per tab, lalu
              saklar {labelSaklar} diganti ke Sheets. Data lokal tidak
              dihapus.
            </p>
            <button
              type="button"
              onClick={() => void migrateModulLain(section)}
              disabled={sedangMemindahkan}
              className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sedangMemindahkan
                ? 'Memindahkan data lama...'
                : `Pindahkan Data Lama ${labelSaklar}`}
            </button>
            {hasil && (
              <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                {hasil.map((r) => (
                  <li key={r.tab}>
                    {r.label}: lokal {r.local} data, masuk spreadsheet{' '}
                    {r.masuk}, dilewati karena sudah ada {r.dilewati}, total
                    di spreadsheet sekarang {r.total} data.
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Kompresi foto sebelum unggah ke Drive: {SHEETS_COMPRESSION.foto.label};{' '}
        {SHEETS_COMPRESSION.dokumen.label}; {SHEETS_COMPRESSION.tandaTangan.label}.
      </p>
    </section>
  );
}

