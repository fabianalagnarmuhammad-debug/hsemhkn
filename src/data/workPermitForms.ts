import type { WorkPermitFormKind, WorkPermitFormPayload } from '../types/hse';

/**
 * Definisi tiga formulir izin kerja resmi unggahan pengguna
 * (2026-12-23): Hot Work Permit MHKN/K3/029/2024/00, Formulir Izin
 * Kerja (umum) MHKN/FMS-GA/015/2024/00, dan Working at Height Permit
 * MHKN/K3/027/2024/00. Urutan isian, pilihan centang, dan
 * penandatangan mengikuti dokumennya; ejaan formulir dipertahankan.
 */

export interface WorkPermitFieldDef {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'time' | 'textarea';
  required?: boolean;
}

export interface WorkPermitCheckGroupDef {
  id: string;
  title: string;
  /** 'ya-tidak' = kolom YA / TIDAK (N/A); 'centang' = kotak centang. */
  mode: 'ya-tidak' | 'centang';
  items: string[];
}

export interface WorkPermitMultiDef {
  key: string;
  label: string;
  options: string[];
  otherKey?: string;
}

export interface WorkPermitFormDef {
  kind: WorkPermitFormKind;
  /** Nilai documentRef / subtipe record. */
  subType: string;
  title: string;
  indonesianLabel: string;
  formCode: string;
  pages: number;
  intro?: string;
  instructions?: string[];
  fields: WorkPermitFieldDef[];
  multi: WorkPermitMultiDef[];
  checkGroups: WorkPermitCheckGroupDef[];
  /** Kolom teks bebas sesudah checklist (mis. ASPEK LAINNYA). */
  trailingFields: WorkPermitFieldDef[];
  signers: { key: string; role: string; extraKey?: string; extraLabel?: string }[];
  notes?: string[];
}

export const WORK_PERMIT_FORMS: WorkPermitFormDef[] = [
  {
    kind: 'hot',
    subType: 'Hot Work Permit',
    title: 'HOT WORK PERMIT',
    indonesianLabel: 'Izin Kerja Panas',
    formCode: 'MHKN/K3/029/2024/00',
    pages: 2,
    intro:
      'Semua Pekerjaan Temporer (sementara) yang menggunakan api atau bahan yang memicu terjadinya api yang dapat/akan menghasilkan panas dan/atau pemicu api HARUS menggunakan form PERMIT TO HOT WORKS ini. Termasuk dalam hal ini juga pekerjaan-pekerjaan Pengelasan Braze, Pemotongan Logam menggunakan gas (nyala api), Menggerinda, Pelunakan Baja dengan Apia tau Pengelasan titik, All Temporary Operations involving open flames or producing heat and/or Sparks require a HOT WORK PERMIT. This includes, but is not limited too Brazing, Cutting, Grinding, Soldering, Thawing and Spot Welding (Welding).',
    instructions: [
      'INSTRUKSI UNTUK PENGAWAS PEKERJAAN',
      '1. Lakukan Pengecekkan (menggunakan Checksheet disamping) atau JANGAN Melakukan pekerjaan sama sekali.',
      '2. Lengkapilah Sheet ini dengan benar. ASLI harus ada dilokasi. (dimana Pekerjaan HOT WORK dilaksanakan)',
      '3. Gantungkan Lembar Asli ini di tempat pelaksanaan Pekerjaan sebagai Peringatan untuk semua orang/aktivitas',
      'Perhatikan dengan benar Anda harus memeriksa hal-hal yang dimaksud TANYA lah kepada Hospital Safety Officer atau Facility Maintenance yang bersangkutan. Jika anda tidak mengerti dengan yangdimaksud dalam Checksheet ini!',
    ],
    fields: [
      { key: 'tanggal', label: 'TANGGAL', type: 'date', required: true },
      { key: 'woPoNo', label: 'W/O. PO No' },
      { key: 'lokasi', label: 'LOKASI/TEMPAT PELAKSANAAN PEKERJAAN (Lampirkan Gambar, Jika Ada)', type: 'textarea', required: true },
      { key: 'namaPekerjaan', label: 'NAMA PEKERJAAN', required: true },
      { key: 'melakukanPekerjaan', label: 'MELAKUKAN PEKERJAAN HOT WORKS' },
      { key: 'mulaiTanggal', label: 'PEKERJAAN DIMULAI — TGL', type: 'date' },
      { key: 'mulaiWaktu', label: 'PEKERJAAN DIMULAI — WAKTU', type: 'time' },
      { key: 'selesaiTanggal', label: 'TGL (baris kedua)', type: 'date' },
      { key: 'selesaiWaktu', label: 'WAKTU (baris kedua)', type: 'time' },
    ],
    multi: [
      {
        key: 'jenisPekerjaan',
        label: 'JENIS PEKERJAAN HOT WORKS',
        options: ['Pengelasan/Brazing/Welding', 'Pemotongan/Cutting Works', 'Grinding', 'Soldering', 'Thawing'],
      },
    ],
    checkGroups: [
      {
        id: 'hot-checklist',
        title: 'HOT WORKS CHECKLIST',
        mode: 'ya-tidak',
        items: [
          'Sprinkler/Hydrant dalam keadaan Baik atau rusak?',
          'Apakah Peralatan Hot works dalam keadaan baik (Power System, Welding leads, torches, dll)',
          'Apakah APAR ada dilapangan dan dalam kondisi baik (tabung berisi dengan benar)',
        ],
      },
      {
        id: 'hot-area-12m',
        title: 'AREA BEBAS 12 METER DARI LOKASI',
        mode: 'ya-tidak',
        items: [
          'Apakah Material yang akan dikerjakan sudah bebas dari debu, debris, flammable liquids atau deposit yang mengandung minyak (termasuk lantai) sudah disingkirkan?',
          'Apakah kondisi lapangan bebas dari bahanyang bisa meledak dikarenakan panas?',
          'Apakah lantai kerja (dari kayu, karpet atau keramik) sudah dilapisi dengan karung basah berisi pasir atau menggunakan Fire Blanket?',
          'Apakah semua dinding dan bukaan lantai (opening) sudah dilindungi dari percikan api?',
          'Apakah jalur orang/material dibawah tempat Pengelasan sudah ditutup dan tidak boleh diakses selama pekerjaan?',
        ],
      },
      {
        id: 'hot-dinding',
        title: 'HOT WORK DINDING/CEILING/PLAFON',
        mode: 'ya-tidak',
        items: [
          'Apakah Material dinding atau Ceiling dapat terbakar (Combustible) dan terbuat dari PU, EPS atau sejenisnya?',
          'Blanket atau menutup dinding/Ceiling dengan fasilitas Penampungan percikan (dengan air)',
        ],
      },
      {
        id: 'hot-confined',
        title: 'HOT WORK CONFINED SPACE',
        mode: 'ya-tidak',
        items: [
          'Apakah Confined Space sudah dibersihkan dari semua bahan yang bisa terbakar (grease, oil atau uap minyak)?',
          'Apakah Container sudah dikosongkan sebelumnya? GUNAKAN PERMIT TO WORK untuk Confined Space!',
        ],
      },
      {
        id: 'hot-monitoring',
        title: 'HOT WORK AREA MONITORING',
        mode: 'ya-tidak',
        items: [
          'Apakah Pengecekan Api (FIRE WATCH) dilakukan sekurang-kurangnya selama 30 menit setelah Pekerjaan Hot Work dilakukan, termasuk jika ada istirahat (break time) dan waktu makan?',
          'Apakah HSO mempunyai satu unit APK sendiri yang harus selalu dia bawa saat melakukan insspeksi lapangan di lokasi dimana Pekerjaan sedang/selesai dilakukan?',
          'Apakah HSO sudah terlatih dalam penggunaan APAR ini dan tahu dimana letak Hydrant point dan bagaimana melakukannya?',
          'Apakah HSO diperlukan juga pada bagian khusus pekerjaan, mkisalnta saat bekerja dengan Dinding atau Ceiling (diatas atau dibawah Lantai kerja)',
        ],
      },
    ],
    trailingFields: [
      { key: 'aspekLainnya', label: 'ASPEK LAINNYA (tuliskan)', type: 'textarea' },
      { key: 'inspeksiUlangJam', label: 'INSPEKSI ULANG (AKHIR PEKERJAAN) — Area Pekerjaan diperiksa … jam setelah Pekerjaan Selesai' },
    ],
    signers: [
      { key: 'ttdSiteManager', role: 'Site Manager/Supervisor (Contractor)' },
      { key: 'ttdFacilityMaintenance', role: 'Facility Maintenance (FM)' },
      { key: 'ttdHso', role: 'Hospital Safety Officer (HSO*)' },
      { key: 'ttdSecurity', role: 'Security' },
      { key: 'ttdKadeptFms', role: 'Kadept Facility Management Safety (bila diperlukan)' },
      { key: 'ttdSupervisorPelaksana', role: 'Supervisor Pelaksana (Contractor) — HOSPITAL SAFETY OFFICER SIGN OFF' },
      { key: 'ttdFmInspeksi', role: 'Facility Maintenace* — Inspeksi Ulang' },
      { key: 'ttdSecurityInspeksi', role: 'Security* — Inspeksi Ulang' },
    ],
    notes: ['*) HSO : Hospital Safety Officer (K3RS)'],
  },
  {
    kind: 'umum',
    subType: 'Izin Kerja Umum',
    title: 'FORMULIR IZIN KERJA',
    indonesianLabel: 'Izin Kerja Umum',
    formCode: 'MHKN/FMS-GA/015/2024/00',
    pages: 1,
    fields: [
      { key: 'tanggal', label: 'Tanggal', type: 'date', required: true },
      { key: 'pemohon', label: 'Pemohon', required: true },
      { key: 'deskripsiPekerjaan', label: 'Deskripsi pekerjaan', type: 'textarea', required: true },
      { key: 'berlakuDariTanggal', label: 'Izin kerja berlaku Dari — Tgl', type: 'date' },
      { key: 'berlakuDariJam', label: 'Izin kerja berlaku Dari — Jam', type: 'time' },
      { key: 'berlakuSampaiTanggal', label: 'Izin kerja berlaku Sampai — Tgl', type: 'date' },
      { key: 'berlakuSampaiJam', label: 'Izin kerja berlaku Sampai — Jam', type: 'time' },
    ],
    multi: [
      {
        key: 'jenisPekerjaan',
        label: 'Jenis Pekerjaan',
        options: ['Bekerja di Ketinggian', 'Ruang terbatas', 'Pekerjaan Elektrik', 'Pekerjaan Panas'],
        otherKey: 'jenisPekerjaanLainnya',
      },
      {
        key: 'bahaya',
        label: 'Bahaya yang mungkin terjadi',
        options: [
          'Lantai licin',
          'Kegagalan peralatan',
          'Bahaya cedera tulang blkng',
          'Salah komunikasi',
          'Bahaya kebakaran',
          'Kegagalan struktur/alat bantu',
          'Kejatuhan benda / material',
          'Percikan api',
          'Polusi',
          'Terjepit',
          'Ketinggian',
          'Bising',
          'Debu',
          'Tersandung',
          'Ergonomic',
          'Getaran',
        ],
        otherKey: 'bahayaLainnya',
      },
      {
        key: 'apd',
        label: 'Alat pelindung diri',
        options: [
          'Helm keselamatan',
          'Sepatu keseamatan',
          'Kacamata keselamatan',
          'Pelindung muka / las',
          'Kacamata debu',
          'Sarung tangan',
          'Rompi',
          'Full body harness',
          'Ear plug/muff',
          'Fire blancked',
          'APAR',
        ],
      },
    ],
    checkGroups: [],
    trailingFields: [],
    signers: [
      { key: 'ttdPic', role: 'PIC (Pemohon)', extraKey: 'noHpPic', extraLabel: 'No. HP' },
      { key: 'ttdPelaksana', role: 'Pelaksana (Pemohon)', extraKey: 'noHpPelaksana', extraLabel: 'No. HP' },
      { key: 'ttdSecurity', role: 'Security (Mengetahui)' },
      { key: 'ttdUser', role: 'User (Persetujuan)' },
      { key: 'ttdK3', role: 'K3 (Persetujuan)' },
      { key: 'ttdFms', role: 'FMS (Persetujuan)' },
      { key: 'ttdHospitalDirector', role: 'Hospital Director (jika diperlukan) (Persetujuan)' },
    ],
    notes: [
      '- Jika melakukan pekerjaan pengelasan wajib mengisi surat izin kerja pekerjaan pengelasan (terlampir)',
      '- Jika melakukan pekerjaan diketinggian wajib mengisi surat pernyataan sehat (terlampir)',
    ],
  },
  {
    kind: 'height',
    subType: 'High Work Permit',
    title: 'WORKING AT HEIGHT PERMIT',
    indonesianLabel: 'Izin Kerja di Ketinggian',
    formCode: 'MHKN/K3/027/2024/00',
    pages: 2,
    intro:
      'Semua Aktifitas Pekerjaan, Pengawasan, Aksess. Baik secara temporer maupun permanen yang berlangsungdiatas ketinggian >2 meter dari permukaan tanah dengan atau tanpa alat bantu',
    fields: [
      { key: 'lokasi', label: 'Lokasi/Area Pekerjaan di ketinggian', type: 'textarea', required: true },
      { key: 'pekerja1', label: 'Nama Pekerja yang ditugaskan 1 (harus sudah ditraining bekerja di ketinggian)' },
      { key: 'pekerja2', label: 'Nama Pekerja yang ditugaskan 2' },
      { key: 'pekerja3', label: 'Nama Pekerja yang ditugaskan 3' },
      { key: 'pekerja4', label: 'Nama Pekerja yang ditugaskan 4' },
      { key: 'pekerja5', label: 'Nama Pekerja yang ditugaskan 5' },
      { key: 'pekerja6', label: 'Nama Pekerja yang ditugaskan 6' },
      { key: 'namaKontraktor', label: 'Nama Kontraktor' },
      { key: 'teleponPos', label: 'Telepon/Pos' },
      { key: 'alamatPerusahaan', label: 'Alamat Perusahaan', type: 'textarea' },
      { key: 'siteManager', label: 'Site Manager' },
      { key: 'mobileHp', label: 'Mobile/HP' },
      { key: 'deskripsiPekerjaan', label: 'Deskripsi Pekerjaan yang akan dilaksanakan', type: 'textarea', required: true },
      { key: 'ppeLainnya', label: 'PENGECEKAN ALAT PELINDUNG DIRI (PPE) — Lainnya (Tuliskan)' },
      { key: 'peringatanKhususA', label: 'Peringatan Khusus A)' },
      { key: 'peringatanKhususB', label: 'Peringatan Khusus B)' },
      { key: 'peringatanKhususC', label: 'Peringatan Khusus C)' },
      { key: 'peringatanKhususD', label: 'Peringatan Khusus D)' },
      { key: 'berlakuDariTanggal', label: 'Izin ini berlaku dari Tanggal', type: 'date' },
      { key: 'berlakuSampaiTanggal', label: 's/d tanggal', type: 'date' },
      { key: 'berlakuPukul', label: 'Pukul (WIB)', type: 'time' },
      { key: 'penutupanKontraktorTanggalJam', label: 'PENUTUPAN IZIN KERJA — Kontraktor Tanggal/Jam' },
      { key: 'penutupanFmTanggalJam', label: 'PENUTUPAN IZIN KERJA — Facility Maintenance Tanggal/Jam' },
    ],
    multi: [
      {
        key: 'trainingPekerja',
        label: 'Sudah ditraining? (centang nomor pekerja yang Sudah)',
        options: ['Pekerja 1 Sudah', 'Pekerja 2 Sudah', 'Pekerja 3 Sudah', 'Pekerja 4 Sudah', 'Pekerja 5 Sudah', 'Pekerja 6 Sudah'],
      },
    ],
    checkGroups: [
      {
        id: 'height-listrik',
        title: 'PENGECEKAN INSTALASI LISTRIK/POWER SUPPLY',
        mode: 'centang',
        items: [
          'Area tempat bekerja harus bebas dari Jalur suplai Listrik, sekurang-kurangnya 4 m dan arus dalam keadaan mati',
        ],
      },
      {
        id: 'height-tangga',
        title: 'PENGECEKAN ALAT BANTU TANGGAL/LADDERS',
        mode: 'centang',
        items: [
          'Alat Bantu Tangga (Ladder) dalam keadaan baik dan sesuai dengan standart Unilever (lihat Guideliness si balik gambar ini)',
          'Area kerja aman untuk pergerakan orang (dalam posisi berdiri)',
          'Tangga yang terbuat dari Aluminium/metal TIDAK boleh digunakan pada area Kabel listrik atau sirkuit listrik yang ada',
          'Semua Peralatan yang akan dipergunakan pada pekerjaan ketinggian HARUS terpasang dengan belt penumpu atau menggunakan dudukan yang tepat (lampirkan gambar)',
          'Setiap Tangga (Ladder) kerja yang akan dipasang pada jalur orang berjalan harus dipasang dengan posisi yg tepat dan baik dan tanda bagi orang yang melintas sudah dibuatkan',
          'Pengunci Tangga juga dalam kondisi terpasang dengan benar untuk mencegah terlepasnya anak tangga',
          'Panjang ekstensi Tangga hanya diperbolehkan 1 meter, diukur dari posisi paling atas tangga',
        ],
      },
      {
        id: 'height-ppe',
        title: 'PENGECEKAN ALAT PELINDUNG DIRI (PPE)',
        mode: 'centang',
        items: [
          'Safety Belt/Safety Harness/Safety Line/ atau Life line',
          'Kacamata Pelindung (Googles)',
          'Sarung Tangan (Gloves)',
          'Sepatu Safety (Safety Boots)',
          'Pakaian Kerja/Pelindung (Protective Clothing)',
          'Pelindung Kepala (Safety Helmet)',
          'Lainnya (Tuliskan)',
        ],
      },
      {
        id: 'height-alat-lain',
        title: 'ALAT BANTU LAINNYA (FORKLIFT DAN PLATFORM SEMENTARA/TEMPORER)',
        mode: 'centang',
        items: [
          'Semua Peralatan Bantu yang menggunakan Platform bergerak harus sudah memiliki izin penggunaan',
          'Area tempat bekerja harus bebas dari kabel listrik (termasuk yang sedang menyala)',
          'Fall Safety Harness adalah satu-satunya PPE yang dipakai saat bekerja diketinggian yang dimaksud',
          'Penggunaan single personal mobile platform dan metode kerja harus sesuai dengan OSHA 1926.502 (Fall Protection System for Construction)',
          'Scaffolding harus comply dengan OSHA 1910.28 (Safety requirement for Scaffolding)',
          'Scaffolding dilengkapi dengan pemegang samping (toehold) dan guard rails',
          'Mobile Scaffolding harus dikunci saat digunakan, Mobile Scaffolding tidak boleh digeser jika sedang digunakan. Outrigger Harus dipasang untuk stabilitas dari alat',
          'Area tempat bekerja harus bebas dari kabel listrik (termasuk yang sedang menyala)',
        ],
      },
      {
        id: 'height-precaution',
        title: 'PEMBERITAHUAN (PRECAUTION)',
        mode: 'centang',
        items: ['Papan Peringatan/Garis Lintasan (barricade)', 'Peringatan Khusus'],
      },
    ],
    trailingFields: [],
    signers: [
      { key: 'ttdSupervisor', role: 'Supervisor/Site Engineer (Kontraktor) — PERSETUJUAN (AUTHORISTION)' },
      { key: 'ttdHso', role: 'Hospital Safety Officer (HSO) — PERSETUJUAN (AUTHORISTION)' },
      { key: 'ttdFacilityMaintenance', role: 'Facility Maintenance' },
      { key: 'ttdSecurity', role: 'Security' },
      { key: 'penutupanKontraktorNama', role: 'PENUTUPAN IZIN KERJA — Kontraktor Nama' },
      { key: 'penutupanFmNama', role: 'PENUTUPAN IZIN KERJA — Facility Maintenance Nama' },
    ],
    notes: [
      'PERSETUJUAN (AUTHORISTION): Pekerjaan di ketinggian (seperti yang dimaksud diatas) dalam pendapat kami yang akan melakukan Pekerjaan dan Sebagai Otoritas Pemberi Kerja (Kabag) menyatakan pekerjaan tersebut Aman untuk dilaksanakan dengan syarat persyaratan diatas sudah dipenuhi untuk dilaksanakan.',
      'Pemberitahuan Lapangan (Precaution) berikut adalah yang telah dilakukan di lapangan:',
    ],
  },
];

export function getWorkPermitFormDef(kind: WorkPermitFormKind): WorkPermitFormDef {
  return WORK_PERMIT_FORMS.find((f) => f.kind === kind) ?? WORK_PERMIT_FORMS[0];
}

export function emptyWorkPermitForm(kind: WorkPermitFormKind): WorkPermitFormPayload {
  const today = new Date().toISOString().slice(0, 10);
  const values: Record<string, string> = {};
  for (const f of getWorkPermitFormDef(kind).fields) {
    values[f.key] = f.type === 'date' && (f.key === 'tanggal' || f.key === 'mulaiTanggal') ? today : '';
  }
  return { kind, values, checks: {}, selected: {} };
}

/** Baris datar untuk export Excel/Word generik dan pencarian. */
export function flattenWorkPermitForm(
  payload: WorkPermitFormPayload
): { label: string; value: string }[] {
  const def = getWorkPermitFormDef(payload.kind);
  const rows: { label: string; value: string }[] = [
    { label: 'Formulir', value: `${def.title} (${def.formCode})` },
  ];
  for (const m of def.multi) {
    const sel = payload.selected[m.key] ?? [];
    const other = m.otherKey ? payload.values[m.otherKey] : '';
    rows.push({
      label: m.label,
      value: [...sel, other ? `Lainnya: ${other}` : ''].filter(Boolean).join(', '),
    });
  }
  for (const f of [...def.fields, ...def.trailingFields]) {
    rows.push({ label: f.label, value: payload.values[f.key] ?? '' });
  }
  for (const g of def.checkGroups) {
    g.items.forEach((item, idx) => {
      const key = `${g.id}-${idx}`;
      rows.push({
        label: `${g.title} — ${item}`,
        value:
          g.mode === 'ya-tidak'
            ? payload.checks[key] ?? ''
            : payload.selected[g.id]?.includes(item)
              ? '☑'
              : '☐',
      });
    });
  }
  for (const s of def.signers) {
    rows.push({ label: `Tanda Tangan — ${s.role}`, value: payload.values[s.key] ?? '' });
    if (s.extraKey) {
      rows.push({ label: `${s.role} — ${s.extraLabel}`, value: payload.values[s.extraKey] ?? '' });
    }
  }
  return rows;
}
