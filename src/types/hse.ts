export type UserRole = 'ADMIN' | 'USER' | 'VERIFIKATOR';

/** Ruang lingkup akun login (lihat utils/authAccess). */
export type AccessRole =
  | 'fabian'
  | 'hse'
  | 'fmsga'
  | 'hc'
  | 'qr'
  | 'ppi'
  | 'security'
  | 'pestcontrol'
  | 'cleaning'
  | 'tamu';

export type VerifikatorUnit = 'Human Capital' | 'PPI' | 'QR' | 'FMSGA';

export type IncidentRecipientUnit = 'Human Capital' | 'PPI' | 'QR' | 'Admin';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  unit?: VerifikatorUnit;
  department: string;
  employeeCode: string;
  avatarUrl?: string;
  username?: string;
  accessRole?: AccessRole;
  guestTarget?: 'insiden' | 'peminjaman' | 'izin_kerja' | 'barcode';
  active: boolean;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface ReportAttachment {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  dataUrl?: string;
}

/** Foto dokumentasi pengisian checklist (terkompresi, bisa lebih dari satu). */
export interface ChecklistDocumentationPhoto {
  id: string;
  fileName: string;
  dataUrl: string;
  uploadedAt?: string;
}

export type FlowchartBranchId = 'TATA_KELOLA' | 'K3' | 'LINGKUNGAN';

export type ModuleId =
  // Tata Kelola HSE (under Admin)
  | 'sustainability_report'
  | 'pelatihan'
  // HSE Branch (exact order from flowchart)
  | 'k3_keselamatan_kerja'
  | 'k3_kesehatan_kerja'
  | 'k3_proteksi_kebakaran'
  | 'k3_kedaruratan_bencana'
  | 'k3_konstruksi_renovasi'
  | 'k3_pelaporan_insiden'
  | 'k3_laporan_p2k3'
  // Lingkungan Branch (exact order from flowchart)
  | 'ling_sla'
  | 'ling_inventaris'
  | 'ling_pest_control'
  | 'ling_air_limbah'
  | 'ling_pengukuran_kerja'
  | 'ling_kdm'
  | 'ling_limbah_b3'
  | 'ling_sampah_domestik'
  | 'ling_laporan_lingkungan';

export type WorkspaceView =
  | { kind: 'dashboard' }
  | { kind: 'documents' }
  | { kind: 'module'; moduleId: ModuleId }
  | { kind: 'verifikator' }
  | { kind: 'mobile_ops' }
  | { kind: 'admin_users' };

export type RecordStatus =
  | 'Sesuai'
  | 'Perlu Tindak Lanjut'
  | 'Dalam Proses'
  | 'Menunggu Verifikasi'
  | 'Terlambat'
  | 'Selesai';

/**
 * Tahap alur Laporan Komite K3: HSE membuat laporan → input ke Disnaker →
 * unggah ke web app → HC melihat & memverifikasi. Data lama tanpa field
 * ini dipetakan dari `status` saat dibaca (lihat utils/komiteK3Stage).
 */
export type KomiteK3Stage =
  | 'penyusunan'
  | 'disnaker'
  | 'terunggah'
  | 'perbaikan'
  | 'terverifikasi';

export type RiskLevel = 'Rendah' | 'Sedang' | 'Tinggi' | 'Kritis';

export type FacilityTourAnswer = 'Ya' | 'Tidak' | 'NA';

export interface FacilityTourGeneralInfo {
  namaSatkerRuangan: string;
  jenisPelayanan: string;
  jumlahPetugasMedis: string;
  jumlahPetugasNonMedis: string;
  kapasitasPasien: string;
  tanggalInspeksi: string;
  pelaksanaInspeksi: string;
  perwakilanUnit: string;
}

export interface FacilityTourCheckEntry {
  id: string;
  section: 'A' | 'B' | 'C' | 'D';
  answer: FacilityTourAnswer;
  lokasiArea: string;
  keterangan: string;
}

export interface FacilityTourPhoto {
  id: string;
  caption: string;
  dataUrl: string;
  fileName: string;
}

export interface FacilityTourAttendee {
  id: string;
  nik: string;
  namaLengkap: string;
  posisiJabatan: string;
  divisiDepartemen: string;
  jamHadir: string;
}

export interface FacilityTourAttendanceData {
  docCode: string; // FRM/MHG/HCT/021-00
  topik: string;
  deptUnit: string;
  pembicara: string;
  tanggal: string;
  tempat: string;
  attendees: FacilityTourAttendee[];
}

export interface FacilityTourMinutesRow {
  id: string;
  no: number;
  topikIssue: string;
  keteranganActionPlan: string;
  pic: string;
  ket: string;
}

export interface FacilityTourMinutesData {
  docCode: string; // FRM/MHG/QRM/003-00
  hariTanggal: string;
  jam: string;
  tempat: string;
  agenda: string;
  pimpinan: string;
  notulen: string;
  /**
   * Isi notulen bebas: ringkasan ronde + daftar temuan + tindak lanjut,
   * tersusun otomatis dari temuan dan dapat diedit bebas oleh HSE.
   * Inilah isi notulen bawaan; topik MFK 1–5 hanya opsi tambahan.
   */
  isiNotulen?: string;
  /**
   * True bila HSE memakai topik MFK 1–5 (rows) pada notulen.
   * Data lama tanpa field ini dianggap memakai topik bila rows terisi.
   */
  useMfkTopics?: boolean;
  rows: FacilityTourMinutesRow[];
}

/**
 * Satu temuan ronde fasilitas: foto + caption temuan + lokasi spesifik.
 * Ceklis inspeksi dan notulen disusun otomatis dari daftar temuan ini
 * (lihat data/facilityRoundAuto.ts). Foto disimpan sekali di
 * documentationPhotos dan dirujuk lewat photoId agar penyimpanan lokal
 * tidak menggandakan data gambar.
 */
export interface FacilityTourFinding {
  id: string;
  /** Caption / judul temuan, mis. "Dinding retak di dekat pintu lift bed". */
  caption: string;
  /** Lokasi spesifik temuan di dalam lantai/area ronde. */
  location: string;
  /** Butir ceklis terkait (id template), kosong = temuan umum di luar ceklis. */
  checklistItemId?: string;
  /** Rujukan ke FacilityTourPhoto.id pada documentationPhotos. */
  photoId?: string;
  photoFileName?: string;
  /** Rencana tindak lanjut perbaikan temuan ini. */
  tindakLanjut?: string;
  pic?: string;
  status?: string;
}

export interface FacilityTourFormData {
  docCode: string; // MHKN/K3/032/2025-00
  gambaranUmum: FacilityTourGeneralInfo;
  items: FacilityTourCheckEntry[];
  temuanLainnya: string[];
  documentationDate?: string;
  documentationPhotos?: FacilityTourPhoto[];
  daftarHadir?: FacilityTourAttendanceData;
  notulen?: FacilityTourMinutesData;
  /** Temuan terstruktur (alur baru: foto + caption). Data lama tanpa field ini diturunkan dari ceklis/foto. */
  findings?: FacilityTourFinding[];
  /** True bila teks notulen sudah diedit manual oleh HSE (tidak ditimpa susunan otomatis). */
  notulenEditedManually?: boolean;
  /** Nama Pembuat Ceklis (penandatangan pertama notulen), diinput saat hendak submit ronde. */
  pembuatCeklis?: string;
  /** Tanda tangan digital Pembuat Ceklis (data URL PNG) dari pad tanda tangan. */
  pembuatCeklisSignature?: string;
}

export type TenantAuditMark = 'S' | 'TS' | 'NA' | '';
export type TenantAuditWeekKey = 'w1' | 'w2' | 'w3' | 'w4';

export type TenantAuditSectionId =
  | 'fasilitas_gedung'
  | 'utilitas'
  | 'proteksi_kebakaran'
  | 'keamanan'
  | 'pengelolaan_b3'
  | 'kedaruratan_bencana'
  | 'pelatihan'
  | 'lain_lain';

export interface TenantAuditItemEntry {
  id: string;
  section: TenantAuditSectionId;
  w1: TenantAuditMark;
  w2: TenantAuditMark;
  w3: TenantAuditMark;
  w4: TenantAuditMark;
  temuan: string;
  dokumentasiTemuan?: string;
  dokumentasiTemuanName?: string;
  rencanaTindakLanjut: string;
}

export interface TenantAuditWeeklySignOff {
  w1: string;
  w2: string;
  w3: string;
  w4: string;
}

export interface TenantAuditFormData {
  namaTenant: string;
  periodeAudit: string;
  namaPicTenant: string;
  lokasiTenant: string;
  weekDates: TenantAuditWeeklySignOff;
  /** Tanggal (ISO) tiap minggu dinyatakan selesai diisi dan disimpan.
   *  Dokumen lama tanpa field ini: minggu dianggap selesai bila
   *  seluruh item minggu itu terisi. */
  weekCompletedAt?: Partial<Record<TenantAuditWeekKey, string>>;
  items: TenantAuditItemEntry[];
  parafPjTenant: TenantAuditWeeklySignOff;
  parafFms: TenantAuditWeeklySignOff;
  parafGa: TenantAuditWeeklySignOff;
  parafK3l: TenantAuditWeeklySignOff;
  catatanTambahan: string;
  pelaksanaFms: string;
  pelaksanaGa: string;
  pelaksanaK3l: string;
  menyetujuiKadept: string;
}

export type PcraParameterKey =
  | 'kualitas_udara'
  | 'ppi'
  | 'utilitas'
  | 'kebisingan'
  | 'getaran'
  | 'b3'
  | 'keselamatan_kebakaran'
  | 'prosedur_darurat';

export type PcraWorkType = 'Tipe A' | 'Tipe B' | 'Tipe C' | 'Tipe D';
export type PcraPatientRiskGroup = 'Rendah' | 'Sedang' | 'Tinggi' | 'Sangat Tinggi';
export type PcraRiskClass = 'Kelas I' | 'Kelas II' | 'Kelas III' | 'Kelas IV';
export type PcraChecklistAnswer = 'YA' | 'TIDAK' | 'NA';
export type ContractorAuditMark = 'S' | 'TS' | 'NA' | '';

export interface PcraParameterAssessment {
  key: PcraParameterKey;
  label: string;
  impactScore: 1 | 2 | 3; // 1 = Rendah, 2 = Sedang, 3 = Tinggi
  potentialHazard: string;
  mitigationPlan: string;
}

export interface PcraEvaluationItem {
  id: string;
  parameter: PcraParameterKey;
  label: string;
  answer: PcraChecklistAnswer;
  weight: number;
  note?: string;
}

export interface ContractorAuditItem {
  id: string;
  category: string;
  item: string;
  criteria: string;
  mark: ContractorAuditMark;
  finding?: string;
  actionPlan?: string;
}

export type PcraRiskMatrixStatus = 'Closed (Selesai)' | 'Open (Proses)';

/** Jawaban satu butir Checklist Harian PCRA. */
export type PcraDailyChecklistMark = 'S' | 'TS' | 'NA' | '';

export interface PcraDailyChecklistItem {
  id: string;
  parameter: PcraParameterKey;
  label: string;
  mark: PcraDailyChecklistMark;
  note?: string;
}

/** Kesimpulan satu catatan Monitoring PCRA. */
export type PcraMonitoringConclusion = 'Sesuai' | 'Melebihi Ambang' | 'Perlu Tindak Lanjut';

export interface PcraRiskMatrixRow {
  no: number;
  formPemeriksaan: string;
  identifikasiBahaya: string;
  konsekuensiDampak: string;
  initialD: 1 | 2 | 3 | 4;
  initialP: 1 | 2 | 3 | 4;
  initialR: number;
  jenisPengendali: string;
  langkahPerbaikan: string;
  residualD: 1 | 2 | 3 | 4;
  residualP: 1 | 2 | 3 | 4;
  residualR: number;
  pic: string;
  tanggalPenyelesaian: string;
  status: PcraRiskMatrixStatus;
}

export interface PcraRecordPayload {
  kind:
    | 'pcra_assessment'
    | 'pcra_evaluation'
    | 'pcra_followup'
    | 'contractor_audit'
    | 'construction_drill'
    | 'pcra_daily_checklist'
    | 'pcra_monitoring'
    | 'pcra_hasil_monitoring';
  projectName?: string;
  contractorName?: string;
  contractorPic?: string;
  workType?: PcraWorkType;
  patientRiskGroup?: PcraPatientRiskGroup;
  riskClass?: PcraRiskClass;
  startDate?: string;
  endDate?: string;
  executionPeriod?: string;
  assessmentYear?: number;
  signDateLabel?: string;
  preparedByName?: string;
  preparedByRole?: string;
  approvedByName?: string;
  approvedByRole?: string;
  impactedAreas?: string;
  parameters?: PcraParameterAssessment[];
  riskRows?: PcraRiskMatrixRow[];
  evaluationItems?: PcraEvaluationItem[];
  linkedPcraCode?: string;
  impactedParameters?: PcraParameterKey[];
  mitigationSummary?: string;
  followUpStage?: 'Belum Dimulai' | 'Dalam Proses' | 'Selesai' | 'Terverifikasi';
  progressPct?: number;
  workerCount?: number;
  auditItems?: ContractorAuditItem[];
  drillScenarioCategory?: string;
  /** Checklist Harian PCRA: butir pemeriksaan harian per parameter. */
  dailyChecklistItems?: PcraDailyChecklistItem[];
  /** Checklist Harian PCRA: temuan hari itu. */
  dailyFindings?: string;
  /** Monitoring PCRA: parameter yang dipantau (mis. Kebisingan). */
  monitoringParameter?: string;
  /** Monitoring PCRA: hasil pengukuran/amatan. */
  monitoringResult?: string;
  /** Monitoring PCRA: satuan hasil (mis. dBA, µg/m³, Pa). */
  monitoringUnit?: string;
  /** Monitoring PCRA: baku mutu/ambang pembanding. */
  monitoringThreshold?: string;
  /** Monitoring PCRA: kesimpulan terhadap ambang. */
  monitoringConclusion?: PcraMonitoringConclusion;
  /** Monitoring PCRA: tindak lanjut bila melebihi ambang. */
  monitoringFollowUp?: string;
  /** Formulir FRM/MHG/K3/021-00 (checklist/monitoring/hasil monitoring). */
  frm021?: PcraFrm021Payload;
}

/** Tiga bagian dokumen FRM/MHG/K3/021-00. */
export type PcraFrm021Kind =
  | 'pcra-penilaian'
  | 'pcra-checklist'
  | 'pcra-monitoring'
  | 'pcra-hasil-monitoring';

export interface PcraFrm021Payload {
  kind: PcraFrm021Kind;
  values: Record<string, string>;
}

export type InventoryCategoryKind = 'B3' | 'SPILL_KIT';
export type InventoryChecklistMark = 'S' | 'TS' | 'NA' | '';
export type GhsPictogramKey =
  | 'exclamation'
  | 'flame'
  | 'corrosion'
  | 'environment'
  | 'health'
  | 'skull'
  | 'gas_cylinder'
  | 'oxidizer'
  | 'none';

export interface InventoryChecklistItem {
  id: string;
  aspect: 'Kelengkapan' | 'Penyimpanan' | 'Label & MSDS' | 'Kesiapan Darurat';
  item: string;
  criteria: string;
  mark: InventoryChecklistMark;
  finding?: string;
  actionPlan?: string;
}

export interface SpillKitBoxContentItem {
  no: number;
  id: string;
  name: string;
  standardQty: string;
  actualQty?: string;
  available: boolean;
}

export type SpillKitWeekMark = 'ADA' | 'TIDAK' | '';

export interface SpillKitWeeklyCardRow {
  no: number;
  id: string;
  itemName: string;
  standardQty: number;
  week1: SpillKitWeekMark;
  week2: SpillKitWeekMark;
  week3: SpillKitWeekMark;
  week4: SpillKitWeekMark;
}

export interface SpillKitWeeklyCardData {
  documentCode: string; // 'FRM/MHG/FGA/014-00'
  unitArea: string;
  monthYear: string; // e.g., 'November 2026'
  rows: SpillKitWeeklyCardRow[];
  weekDates: { week1: string; week2: string; week3: string; week4: string };
  weekInspectors: { week1: string; week2: string; week3: string; week4: string };
  /** Jabatan pemeriksa per minggu; kosong = jabatan bawaan. */
  weekInspectorTitles?: { week1: string; week2: string; week3: string; week4: string };
  recommendation: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
}

export interface InventoryRecordPayload {
  kind: 'inventory_b3' | 'inventory_spill_kit' | 'inventory_checklist';
  category: InventoryCategoryKind;
  assetCode?: string;
  itemName?: string;
  unitLocation?: string;
  // B3-specific metadata (aligned with official MHKN Daftar B3 2026)
  b3Category?: string; // e.g., 'KIMIA (CHEMICAL)'
  activeIngredient?: string; // KANDUNGAN AKTIF
  usage?: string; // KEGUNAAN
  ghsPictograms?: GhsPictogramKey[]; // KLASIFIKASI BAHAYA / LABEL (GHS)
  hazardProperties?: string; // SIFAT BAHAYA (e.g. 'Iritasi, mudah terbakar')
  ppeRequirements?: string; // ALAT PELINDUNG DIRI
  firstAidMeasures?: string; // TINDAKAN P3K
  hazardClass?: string; // Primary classification for filtering/analytics
  physicalForm?: 'Cair' | 'Padat' | 'Gas';
  stockQty?: number;
  stockUnit?: string; // Deligen, Botol, Tabung, Pack, Pouch, Galon, Karton, Tube, Sachet, Kantong, Botol Spray
  storageContainer?: string;
  labelStatus?: 'Lengkap' | 'Perlu Penggantian' | 'Tidak Ada';
  msdsStatus?: 'Tersedia & Mutakhir' | 'Perlu Pembaruan' | 'Belum Ada';
  // Spill Kit-specific metadata (18-item box contents + Barcode system)
  spillKitType?: string; // B3 Kimia, Infeksius / Cairan Tubuh, Sitotoksik / Kemoterapi, Merkuri
  ownership?: 'MHKN' | 'VENDOR'; // Kepemilikan sesuai Inventaris Spill Kit MHKN Juni 2026
  floorGroup?: string; // Basement, Lantai 1..9, Binakarsa Lantai 15
  setCount?: number;
  sealStatus?: 'Tersegel Utuh' | 'Segel Terbuka / Terpakai' | 'Rusak';
  completenessStatus?: 'Lengkap' | 'Kurang Komponen';
  sopStatus?: 'Terpasang' | 'Tidak Ada';
  expiryDate?: string; // e.g. 'Feb 2027', 'Jan 2027', or YYYY-MM-DD
  boxContents?: SpillKitBoxContentItem[]; // 18-item PERALATAN ISI SPILL KIT B3 DAN INFEKSIUS
  // Checklist-specific metadata (linked to B3 or Spill Kit)
  linkedInventoryId?: string;
  linkedAssetCode?: string;
  linkedItemName?: string;
  inspectionPeriod?: string; // YYYY-MM
  checklistItems?: InventoryChecklistItem[];
  spillKitCard?: SpillKitWeeklyCardData; // Official FRM/MHG/FGA/014-00 4-week card
  followUpAction?: string;
}

export type PestType =
  | 'Semut'
  | 'Kecoa'
  | 'Tikus / Rodent'
  | 'Lalat'
  | 'Nyamuk'
  | 'Kucing Liar'
  | 'Rayap'
  | 'Lainnya';

export type PestInspectorSource = 'Petugas HSE / Lingkungan' | 'Vendor Pest Control';

export type PestRcaFactorCategory =
  | 'Lingkungan & Struktural'
  | 'Sanitasi & Housekeeping'
  | 'Perilaku & Kepatuhan Unit'
  | 'Material & Logistik Masuk'
  | 'Efektivitas Treatment / Vendor';

export interface PestRcaFactorEntry {
  category: PestRcaFactorCategory;
  detail: string;
}

export interface PestRcaCorrectiveAction {
  id: string;
  action: string;
  pic: string;
  targetDate: string; // YYYY-MM-DD
  status: 'Belum Dimulai' | 'Dalam Proses' | 'Selesai';
}

export interface PestControlRecordPayload {
  kind: 'pest_complaint' | 'pest_finding' | 'pest_rca';
  // Shared fields (Rekap Komplain Unit Harian & Temuan Petugas)
  pestType?: PestType;
  caseCount?: number; // Jumlah titik / kejadian pada laporan ini
  specificSpot?: string; // Lokasi spesifik di dalam unit (mis. Pantry, Drainase, Plafon)
  // Rekap Komplain Unit Harian fields
  reportTime?: string; // HH:mm
  reporterName?: string;
  responseWithin24h?: boolean;
  responseTimeHours?: number;
  initialAction?: string;
  // Temuan Petugas fields
  inspectorSource?: PestInspectorSource;
  vendorName?: string;
  findingIndicator?: string; // Kotoran, Sarang, Perangkap terisi, Celah akses, dll.
  treatmentMethod?: string; // Gel Baiting, Spraying, Bait Station, Fogging, Sealing, dll.
  deviceStatus?: 'Normal / Berfungsi' | 'Perlu Penggantian / Refill' | 'Tidak Tersedia';
  unitRecommendation?: string;
  // Analisis RCA fields
  evaluationPeriod?: string; // e.g., 'November 2026' or '2026-11'
  targetUnit?: string;
  dominantPest?: PestType;
  relatedCasesCount?: number;
  problemStatement?: string;
  contributingFactors?: PestRcaFactorEntry[];
  whyChain?: string[]; // 5-Why progression
  rootCauseConclusion?: string;
  correctiveActions?: PestRcaCorrectiveAction[];
  effectivenessNote?: string;
}

export type WaterSystemType =
  | 'Air Bersih PDAM / PAM Jaya'
  | 'Air Bersih Deep Well / GWT'
  | 'Instalasi RO Hemodialisa'
  | 'Instalasi RO CSSD & Laboratorium'
  | 'Instalasi RO Gizi / Kitchen & Umum';

export type WaterEquipmentCondition =
  | 'Normal / Optimal'
  | 'Perlu Perhatian / Backwash'
  | 'Gangguan / Perbaikan';

export type WaterMeasurementShift =
  | 'Pagi (08:00)'
  | 'Sore (16:00)'
  | 'Harian (24 Jam)'
  | 'Berkala / Mingguan';

export type WaterLabMeasurementCategory =
  | 'Air Limbah Outlet IPAL (PermenLHK P.68/2016)'
  | 'Air Bersih / Air Minum (Permenkes No. 2/2023)'
  | 'Air RO Hemodialisa / Medis (Standar AAMI)';

export interface WaterLabParameterResult {
  key: string;
  label: string;
  unit: string;
  standardLabel: string;
  minAllowed?: number;
  maxAllowed?: number;
  measuredValue: number | null;
  status: 'Memenuhi' | 'Melebihi Baku Mutu' | 'Belum Diuji';
  note?: string;
}

export interface WaterOperationalRecordPayload {
  kind: 'wastewater_debit' | 'clean_water_ro' | 'water_lab_measurement';
  shiftLabel?: WaterMeasurementShift;
  meterCode?: string;
  // Rekap Debit Air Limbah (Inlet & Outlet IPAL)
  inletStandAwal?: number; // m3
  inletStandAkhir?: number; // m3
  inletDebitM3?: number; // m3/hari
  outletStandAwal?: number; // m3
  outletStandAkhir?: number; // m3
  outletDebitM3?: number; // m3/hari
  maxPermitDebitM3?: number; // default 180 m3/hari
  phInlet?: number;
  phOutlet?: number;
  tempOutletC?: number;
  chlorineMgL?: number;
  blowerCondition?: WaterEquipmentCondition;
  pumpCondition?: WaterEquipmentCondition;
  chlorinationCondition?: WaterEquipmentCondition;
  // Air Bersih & RO (Reverse Osmosis)
  waterSystemType?: WaterSystemType;
  meterStandAwal?: number; // m3
  meterStandAkhir?: number; // m3
  usageVolumeM3?: number; // m3
  roPermeateM3?: number; // m3 air produk RO
  roRejectM3?: number; // m3 air buangan RO
  roRecoveryPct?: number; // %
  tdsPpm?: number; // ppm
  conductivityUsCm?: number; // uS/cm
  cleanWaterPh?: number;
  freeChlorineMgL?: number;
  pressureBar?: number;
  systemCondition?: WaterEquipmentCondition;
  maintenanceNote?: string;
  // Pengukuran & Uji Laboratorium Kualitas Air
  measurementCategory?: WaterLabMeasurementCategory;
  labName?: string;
  certificateNumber?: string;
  samplingPoint?: string;
  regulationRef?: string;
  labParameters?: WaterLabParameterResult[];
  evaluationConclusion?: string;
  correctiveActionPlan?: string;
}

export type WorkEnvFactor = 'Fisik' | 'Kimia' | 'Biologi' | 'Ergonomi';

export type WorkEnvNabStatus =
  | 'Memenuhi NAB'
  | 'Sebagian Melebihi NAB'
  | 'Melebihi NAB';

export type WorkEnvErgonomicsMethod =
  | 'REBA'
  | 'RULA'
  | 'NIOSH Lifting'
  | 'ROSA (Komputer/VDU)'
  | 'Checklist Ergonomi RS';

export type WorkEnvErgonomicsRisk =
  | 'Rendah'
  | 'Sedang'
  | 'Tinggi'
  | 'Sangat Tinggi';

export interface WorkEnvMeasurementPayload {
  kind: 'work_env_plan' | 'work_env_realization' | 'work_env_ergonomics';
  factor: WorkEnvFactor;
  parameters: string[];
  targetYear: number;
  targetMonth: number; // 1..12
  targetDate?: string; // YYYY-MM-DD
  plannedPoints: number;
  executorLab: string; // Laboratorium penguji / pelaksana
  executorType?: 'Lab Terakreditasi KAN' | 'Internal HSE / Lingkungan' | 'Vendor Spesialis';
  // Realization-specific fields
  linkedPlanId?: string;
  linkedPlanCode?: string;
  actualDate?: string; // YYYY-MM-DD
  realizedPoints?: number;
  reportNumber?: string;
  nabStatus?: WorkEnvNabStatus;
  measuredSummary?: string;
  recommendation?: string;
  // Ergonomics-specific assessment fields (REBA / RULA / ROSA / NIOSH / Checklist RS)
  ergonomicsMethod?: WorkEnvErgonomicsMethod;
  ergonomicsScore?: number;
  ergonomicsRiskLevel?: WorkEnvErgonomicsRisk;
  workActivity?: string;
  evaluatedWorkers?: number;
  msdComplaints?: string[];
  postureFindings?: string;
  controlRecommendations?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  note?: string;
  answer?: FacilityTourAnswer;
  locationArea?: string;
}

export type KdmSignageCondition =
  | 'Terpasang & Baik'
  | 'Perlu Perbaikan / Pudar'
  | 'Tidak Ada / Hilang';

export type KdmFollowUpStatus =
  | 'Tidak Diperlukan'
  | 'Menunggu Tindak Lanjut'
  | 'Dalam Penanganan'
  | 'Selesai Ditindaklanjuti';

export interface KdmInspectionPayload {
  floorZone: string;
  signageStatus: KdmSignageCondition;
  signageCount?: number;
  violationCount: number;
  cigaretteButtCount: number;
  violationNotes?: string;
  followUpAction?: string;
  followUpPic?: string;
  followUpTargetDate?: string;
  followUpStatus: KdmFollowUpStatus;
}

export type LimbahB3WasteCategory =
  | 'Infeksius (A337-1)'
  | 'Benda Tajam / Safety Box (A337-1)'
  | 'Farmasi Kadaluarsa (A337-2)'
  | 'Bahan Kimia / Reagen Lab (A337-3)'
  | 'Sitotoksik (A337-1)'
  | 'Oli Bekas / Aki / Lampu TL (B105d / B107d)';

export type LimbahB3StorageCondition =
  | 'Cold Storage (≤ 0°C / 2–8°C)'
  | 'Ruang TPS Suhu Ruang (< 25°C)'
  | 'TPS B3 Non-Medis / Tertutup';

export type LimbahB3ActivityStage =
  | 'Tersimpan di TPS B3'
  | 'Siap Diangkut'
  | 'Sudah Diangkut Pihak Ketiga';

export interface LimbahB3RecordPayload {
  kind: 'lb3_monitoring' | 'lb3_checklist';
  sourceUnit?: string;
  wasteCategory?: LimbahB3WasteCategory;
  wasteCode?: string;
  generationKg?: number;
  storedInTpsKg?: number;
  storageDate?: string;
  maxStorageDays?: number;
  storageCondition?: LimbahB3StorageCondition;
  tpsTempC?: number;
  activityStage?: LimbahB3ActivityStage;
  transportedKg?: number;
  transportDate?: string;
  transporterName?: string;
  transporterPermitNo?: string;
  manifestNumber?: string;
  inspectionArea?: string;
  checklistShift?: string;
  followUpAction?: string;
  followUpPic?: string;
  followUpTargetDate?: string;
}

export type EnvReportPlatform = 'SKL' | 'SIMPEL';

export type EnvReportPeriodType =
  | 'Bulanan'
  | 'Triwulan (3 Bulanan)'
  | 'Semester (6 Bulanan)'
  | 'Tahunan'
  | 'Insidentil / Pembaruan Izin';

export type EnvReportDocumentType =
  | 'Dokumen SKL (Surat Kelayakan Lingkungan)'
  | 'Tanda Terima Pelaporan SKL'
  | 'Laporan Pemantauan & Rekomendasi SKL'
  | 'Laporan RKL-RPL (SIMPEL KLHK)'
  | 'Laporan UKL-UPL (SIMPEL KLHK)'
  | 'Laporan SIRAJA / Limbah B3 (SIMPEL KLHK)'
  | 'Swapantau Air Limbah / IPAL (SIMPEL KLHK)'
  | 'Swapantau Emisi / Udara Ambien (SIMPEL KLHK)';

export interface EnvReportRecordPayload {
  platform: EnvReportPlatform;
  documentType: EnvReportDocumentType;
  reportingPeriod: string;
  periodType: EnvReportPeriodType;
  reportingYear: number;
  agencyName: string;
  receiptNumber?: string;
  submittedDate?: string;
  dueDate?: string;
  portalAccountRef?: string;
  complianceNotes?: string;
  reminderEnabled: boolean;
  reminderDaysBefore?: number;
}

/** Kondisi komponen hydrant pada hasil pengujian berkala. */
export type HydrantTestCondition = 'Baik' | 'Perlu Perbaikan';

/** Kesimpulan hasil pengujian hydrant berkala. */
export type HydrantTestConclusion = 'Berfungsi Baik' | 'Perlu Perbaikan';

/** Hasil kebocoran pada pengujian hydrant. */
export type HydrantTestLeakage = 'Tidak Ada Kebocoran' | 'Ada Kebocoran';

/**
 * Muatan hasil Pengujian Hydrant berkala (sub-bagian Uji Coba &
 * Pemeliharaan pada modul Proteksi Kebakaran): satu record per titik
 * hydrant per pengujian, mencatat tekanan air, debit/aliran, kondisi
 * selang, nozzle, dan box hydrant, kebocoran, kesimpulan, serta
 * catatan tindak lanjut. Foto dokumentasi memakai field `attachment`
 * pada record.
 */
export interface HydrantTestPayload {
  /** Titik/lokasi hydrant yang diuji (nama titik, mis. "HYD-01 — Koridor Lt. 1"). */
  hydrantPoint: string;
  /** Id unit hydrant terdaftar bila titik dipilih dari inventaris hydrant. */
  hydrantUnitId?: string;
  /** Nama petugas penguji. */
  testerName: string;
  /** Tekanan air terukur (bar). */
  pressureBar?: number;
  /** Debit/aliran air terukur (liter per menit). */
  flowRateLpm?: number;
  /** Kondisi selang hydrant. */
  hoseCondition: HydrantTestCondition;
  /** Kondisi nozzle hydrant. */
  nozzleCondition: HydrantTestCondition;
  /** Kondisi box hydrant. */
  boxCondition: HydrantTestCondition;
  /** Ada/tidaknya kebocoran saat pengujian. */
  leakage: HydrantTestLeakage;
  /** Rincian kebocoran bila ada. */
  leakageNote?: string;
  /** Kesimpulan pengujian. */
  conclusion: HydrantTestConclusion;
  /** Catatan tindak lanjut perbaikan. */
  followUpNote?: string;
}


/**
 * Isi Formulir Berita Acara Kejadian Fire Alarm (MCFA),
 * kode formulir MHKN/K3/033/2025-00. Urutan field mengikuti
 * bagian A–D formulir resmi.
 */
export interface McfaBeritaAcaraPayload {
  /** A1. Nomor Berita Acara (BA). */
  nomorBeritaAcara: string;
  /** A2. Tanggal kejadian (YYYY-MM-DD). */
  tanggalKejadian: string;
  /** A3. Waktu alarm berbunyi (HH:MM). */
  waktuAlarm: string;
  /** A4. Lokasi spesifik alarm (gedung/lantai/ruangan). */
  lokasiAlarm: string;
  /** A5. Alat deteksi yang aktif. */
  alatDeteksi: string;
  alatDeteksiLainnya?: string;
  /** B6. Petugas penerima laporan. */
  petugasPenerima: string;
  /** B7. Waktu respon tim tiba di lokasi (HH:MM). */
  waktuRespon: string;
  /** B8. Pihak yang terlibat di lokasi (saksi/pelapor). */
  pihakTerlibat: string;
  /** B9. Deskripsi singkat kejadian. */
  deskripsiKejadian: string;
  /** B10. Tindakan awal yang dilakukan. */
  tindakanAwal: string;
  /** C11. Penyebab alarm. */
  penyebabAlarm: string;
  penyebabLainnya?: string;
  /** C12. Sumber/pemicu utama. */
  sumberPemicu: string;
  /** C13. Tindakan korektif/pemadaman. */
  tindakanKorektif: string;
  /** C14. Kerugian/dampak. */
  kerugian: string;
  kerugianLainnya?: string;
  /** C15. Keterangan tambahan. */
  keteranganTambahan: string;
  /** D16. Status akhir alarm: VALID (Bahaya Nyata) / FALSE ALARM. */
  statusAkhirAlarm: string;
  /** D17. Rekomendasi tindak lanjut. */
  rekomendasi: string;
  /** Nama penandatangan Dibuat Oleh (Security). */
  namaSecurity?: string;
  /** Nama penandatangan Diketahui Oleh (FMS Fire Safety Manager). */
  namaFireSafetyManager?: string;
  /** Nama penandatangan Disetujui Oleh (Kadept FMSGA). */
  namaKadeptFmsga?: string;
  /** Tanggal penandatanganan (YYYY-MM-DD). */
  tanggalTandaTangan?: string;
  /** Jam penandatanganan (HH:MM). */
  jamTandaTangan?: string;
}

/**
 * Isi Formulir Laporan Drill Emergency Bencana,
 * kode formulir MHKN/K3/034/2025-00. Urutan field mengikuti
 * Informasi Latar Belakang, Evaluasi Simulasi (10 area inti),
 * SIMPULAN DAN PERENCANAAN AKSI, dan penandatangan formulir resmi.
 * Kunci `evaluasi` adalah id butir dan kunci `rencanaAksi` adalah id
 * area simpulan dari src/utils/disasterDrillReportForm.ts.
 */
export type DisasterDrillEvaluationValue = 'Ya, Lengkap' | 'Sebagian' | 'Tidak' | 'N/A' | '';

export interface DisasterDrillEvaluationEntry {
  value: DisasterDrillEvaluationValue;
  keterangan: string;
}

export interface DisasterDrillActionPlan {
  isu: string;
  rencana: string;
  pic: string;
  deadline: string;
  keterangan: string;
}

export interface DisasterDrillReportPayload {
  tanggalSimulasi: string;
  koordinatorSimulasi: string;
  tipeSimulasi: 'Aktual' | 'Simulasi' | '';
  deskripsiSimulasi: string;
  melibatkanKomunitas: 'Ya' | 'Tidak' | '';
  melibatkanPimpinan: 'Ya' | 'Tidak' | '';
  lokasi: string;
  unitKerjaTerlibat: string;
  estimasiMulai: string;
  pukulMulai: string;
  estimasiSelesai: string;
  pukulSelesai: string;
  tujuanUmum: string;
  namaPetugasPencatat: string;
  catatanPenting: string;
  evaluasi: Record<string, DisasterDrillEvaluationEntry>;
  simpulanSingkat: string;
  rencanaAksi: Record<string, DisasterDrillActionPlan>;
  namaK3l?: string;
  namaKadeptFmsga?: string;
  namaHospitalDirector?: string;
}

/**
 * Isian Formulir Pemantauan Tangga Darurat (MHKN/K3/031/2025-00):
 * Lokasi, Tanggal Inspeksi, 13 butir Uraian Inspeksi/Objek Penilaian
 * dengan Penilaian Ya/Tidak dan Keterangan, Pelaksana Inspeksi.
 * Unit inventaris gedung MHKN: Timur dan Barat.
 */
export interface TanggaDaruratItemAnswer {
  id: string;
  label: string;
  penilaian: 'Ya' | 'Tidak' | '';
  keterangan: string;
}

export interface TanggaDaruratPayload {
  /** Unit inventaris: 'timur' | 'barat'. */
  unitId: string;
  lokasi: string;
  /** Tanggal Inspeksi (YYYY-MM-DD). */
  tanggalInspeksi: string;
  /** Nama Pelaksana Inspeksi (penandatangan formulir). */
  pelaksanaInspeksi: string;
  items: TanggaDaruratItemAnswer[];
  documentationPhotos?: ChecklistDocumentationPhoto[];
}

/**
 * Isian Audit Manajemen Keselamatan Kebakaran Gedung (MKKG)
 * dokumen 1–11 berurutan (skema di src/data/mkkgAuditDocuments.ts).
 */
export interface MkkgAuditPayload {
  /** Tanggal audit (YYYY-MM-DD). */
  tanggalAudit: string;
  /** Kota dan tanggal penandatanganan, mis. "Jakarta, 15 Agustus 2025". */
  kotaTanggal: string;
  /** Nama Fire Safety Manager penandatangan tiap dokumen 1–11. */
  namaFireSafetyManager: string;
  /** Nilai field per id skema (d<dokumen>f<nomor>). */
  values: Record<string, string>;
  /** Nilai tabel grid per id skema (d<dokumen>g<nomor>). */
  grids: Record<string, string[][]>;
}

/**
 * Isi Berita Acara Uji Fungsi Hydrant Indoor/Gedung mengikuti dokumen
 * unggahan pengguna: Perihal/Lampiran, paragraf pembuka, hasil uji
 * bernomor, rekomendasi HSE, blok penandatangan, dan dokumentasi foto.
 * Rentang tekanan pompa adalah teks isian dari dokumen acuan, bukan
 * ambang lulus/gagal aplikasi.
 */
export interface HydrantBeritaAcaraPayload {
  perihal: string;
  lampiran: string;
  tanggalUji: string;
  waktuUji: string;
  bagianPelaksana: string;
  areaLokasi: string;
  /** Id unit hydrant inventaris yang diuji (dipilih dari dropdown). */
  hydrantUnitId?: string;
  kondisiValve: string;
  kondisiNozzle: string;
  kondisiSelang: string;
  tekananAirBar: string;
  pompaDigunakan: string;
  hasilLainnya?: string;
  rekomendasiStandar: string;
  tekananPompaElektrik: string;
  tekananPompaJockey: string;
  tekananPompaDiesel: string;
  rekomendasiTindakLanjut: string;
  deadlineTindakLanjut: string;
  rekomendasiLainnya?: string;
  kotaBeritaAcara: string;
  tanggalBeritaAcara: string;
  namaPembuatLaporan: string;
  jabatanPembuatLaporan: string;
  namaPelaksana1: string;
  jabatanPelaksana1: string;
  namaPelaksana2: string;
  jabatanPelaksana2: string;
  namaMengetahui1: string;
  jabatanMengetahui1: string;
  namaMengetahui2: string;
  jabatanMengetahui2: string;
  dokumentasiTanggal: string;
  dokumentasiFoto?: string[];
}

/** Tahap alur Peminjaman APD/TOA (Keselamatan Kerja). */
export type PeminjamanApdStage =
  | 'diajukan'
  | 'disetujui'
  | 'diambil'
  | 'dikembalikan'
  | 'ditolak';

/**
 * Isian Peminjaman APD / TOA mengikuti formulir foto pengguna
 * "DATA PEMAKAIAN APD MHKN" (TEKNISI, PEMINJAM, JENIS APD, JAM PAKAI,
 * JAM SELESAI, TANGGAL, TANDA TANGAN, PEKERJAAN) dan "DATA PEMAKAIAN
 * TOA MHKN" (UNIT, PEMINJAM, JAM PAKAI, JAM SELESAI, TANGGAL, TANDA
 * TANGAN, KETERANGAN), ditambah tanggal + jam pengembalian.
 */
export interface PeminjamanApdPayload {
  kind: 'APD' | 'TOA';
  teknisi?: string;
  unit?: string;
  peminjam: string;
  jenisApd?: string;
  /** Id item Data Inventaris APD bila jenis dipilih dari dropdown inventaris. */
  apdInventoryId?: string;
  /**
   * True bila jenis APD diketik manual karena belum tercatat di Data
   * Inventaris APD (permintaan pengguna 2026-12-29). Peminjaman seperti
   * ini ditandai "di luar inventaris" dan tidak mengubah stok/status
   * inventaris. Data lama tanpa field ini dianggap dari inventaris
   * bila namanya cocok dengan item inventaris.
   */
  jenisApdDiLuarInventaris?: boolean;
  jamPakai: string;
  jamSelesai: string;
  tanggal: string;
  tanggalPengembalian: string;
  jamPengembalian: string;
  pekerjaan?: string;
  keterangan?: string;
  tandaTanganDataUrl?: string;
  stage: PeminjamanApdStage;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  takenAt?: string;
  returnedAt?: string;
  /** Kapan email keterlambatan terakhir dicoba/dikirim (ISO). */
  emailNotifiedAt?: string;
  emailStatus?: string;
}

/** Tiga formulir izin kerja resmi unggahan pengguna (2026-12-23). */
export type WorkPermitFormKind = 'hot' | 'umum' | 'height';

export interface WorkPermitFormPayload {
  kind: WorkPermitFormKind;
  /** Isian teks/tanggal/jam + nama penandatangan, kunci dari definisi formulir. */
  values: Record<string, string>;
  /** Jawaban checklist YA/TIDAK (N/A), kunci `<grup>-<indeks>`. */
  checks: Record<string, string>;
  /** Pilihan kotak centang per grup. */
  selected: Record<string, string[]>;
  /**
   * Alur izin kerja: kontraktor mengajukan → Security menyetujui
   * (tanda tangan) → Unit HSE menyetujui → FMS menyetujui →
   * pekerjaan berlangsung maks 3 hari → selesai, atau perpanjangan
   * beralur persetujuan yang sama (permintaan pengguna 2026-12-29;
   * sebelumnya hanya Unit HSE). Data lama tanpa field ini dipetakan
   * dari `status` record saat dibaca, dan tahap lama 'diajukan'
   * dibaca sebagai menunggu Unit HSE agar izin yang sedang berjalan
   * tidak mundur tahapnya.
   */
  flow?: WorkPermitFlow;
}

/**
 * Tahap alur izin kerja; "berlangsung" diturunkan dari tanggal masa
 * berlaku. 'diajukan' adalah tahap lama (sebelum alur berurutan
 * Security → Unit HSE → FMS) dan tetap terbaca: izin lama yang
 * berstatus 'diajukan' dianggap sedang menunggu Unit HSE.
 */
export type WorkPermitStage =
  | 'diajukan'
  | 'menunggu-security'
  | 'menunggu-hse'
  | 'menunggu-fms'
  | 'disetujui'
  | 'selesai'
  | 'ditolak';

/** Satu persetujuan bertanda tangan pada rantai izin kerja. */
export interface WorkPermitApproval {
  oleh: string;
  /** Username akun penyetuju (security/hse/fabian/fmsga) bila tercatat. */
  username?: string;
  pada: string;
  tandaTanganDataUrl?: string;
  catatan?: string;
  /**
   * True bila tahap FMS disetujui Fabian/Unit HSE sebagai pelaksana
   * sementara karena akun FMS belum dibuat (keputusan sementara
   * 2026-12-29, menunggu penilaian pengguna).
   */
  sebagaiPelaksanaSementara?: boolean;
}

export interface WorkPermitExtension {
  mulaiTanggal: string;
  mulaiJam: string;
  selesaiTanggal: string;
  selesaiJam: string;
  /** Keterangan perpanjangan, terisi dari izin lama dan dapat diubah kontraktor. */
  keterangan?: string;
  diajukanOleh?: string;
  diajukanPada?: string;
  /**
   * Tahap persetujuan perpanjangan, sama seperti izin awal:
   * Security → Unit HSE → FMS. Perpanjangan lama tanpa field ini
   * dibaca sebagai menunggu Unit HSE.
   */
  stage?: 'menunggu-security' | 'menunggu-hse' | 'menunggu-fms' | 'disetujui' | 'ditolak';
  persetujuanSecurity?: WorkPermitApproval;
  persetujuanHse?: WorkPermitApproval;
  persetujuanFms?: WorkPermitApproval;
  hospitalDirectorDiperlukan?: boolean;
  ditolakOleh?: string;
  ditolakPada?: string;
  catatanPenolakan?: string;
  disetujuiOleh?: string;
  disetujuiPada?: string;
}

export interface WorkPermitFlow {
  stage: WorkPermitStage;
  /** Nama kontraktor/vendor pelaksana (kolom export DATA IJIN KERJA). */
  namaKontraktorVendor?: string;
  /** Masa berlaku izin yang disetujui (maks 3 hari per izin/perpanjangan). */
  mulaiTanggal?: string;
  mulaiJam?: string;
  selesaiTanggal?: string;
  selesaiJam?: string;
  /** Kelengkapan dokumen ADA/TIDAK (kolom export DATA IJIN KERJA). */
  kelengkapan?: {
    suratTugas?: string;
    jsa?: string;
    suratIzinKerja?: string;
    formInOutBarang?: string;
    msdsB3?: string;
  };
  keterangan?: string;
  diajukanOleh?: string;
  diajukanPada?: string;
  /** Persetujuan berurutan Security → Unit HSE → FMS (2026-12-29). */
  persetujuanSecurity?: WorkPermitApproval;
  persetujuanHse?: WorkPermitApproval;
  persetujuanFms?: WorkPermitApproval;
  /**
   * Penandatanganan Hospital Director bila diperlukan, ditentukan
   * Unit HSE saat menyetujui (pilihan centang pada tahap HSE).
   */
  hospitalDirectorDiperlukan?: boolean;
  hospitalDirectorOleh?: string;
  hospitalDirectorPada?: string;
  hospitalDirectorTandaTanganDataUrl?: string;
  disetujuiOleh?: string;
  disetujuiPada?: string;
  ditolakOleh?: string;
  ditolakPada?: string;
  catatanPenolakan?: string;
  selesaiOleh?: string;
  selesaiPada?: string;
  /** Perpanjangan yang menunggu persetujuan Unit HSE. */
  perpanjanganMenunggu?: WorkPermitExtension;
  /** Riwayat perpanjangan yang sudah disetujui. */
  riwayatPerpanjangan?: WorkPermitExtension[];
  /** Penanda email notifikasi terakhir per kejadian (ISO + status). */
  emailNotifiedAt?: string;
  emailStatus?: string;
}

/** Lima dokumen pasca bencana unggahan pengguna (2026-12-23), pilar 5 Kedaruratan dan Bencana. */
export type PascaBencanaFormKind =
  | 'gempa-dampak'
  | 'gempa-rekap'
  | 'rha'
  | 'heoc'
  | 'triase';

export interface PascaBencanaFormPayload {
  kind: PascaBencanaFormKind;
  /** Isian teks/tanggal + sel tabel (`<tabel>:<baris>:<kolom>`) + nama penandatangan. */
  values: Record<string, string>;
  checks: Record<string, string>;
  selected: Record<string, string[]>;
}

/** Ceklis Pemeriksaan Emergency Call Lift bulanan berbarcode (unggahan pengguna 2026-12-23). */
export interface EmergencyCallLiftItemAnswer {
  id: string;
  label: string;
  kriteria: string;
  penilaian: 'Sesuai' | 'Tidak' | '';
  keterangan: string;
}

export interface EmergencyCallLiftPayload {
  unitId: string;
  kodeUnit: string;
  gedungLokasi: string;
  jenisLift: string;
  /** Tanggal/Waktu pemeriksaan (YYYY-MM-DD). */
  tanggalWaktu: string;
  /** Periode bulanan ceklis (YYYY-MM). */
  periode: string;
  petugasPemeriksa: string;
  petugasFcc: string;
  catatanTemuan: string;
  items: EmergencyCallLiftItemAnswer[];
  /** Jejak koreksi Admin HSE bila diisi di luar tanggal 1. */
  correctionReason?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
}

/**
 * Ronde Fasilitas MHG (Checklist Facility Tour FMSGA unggahan pengguna
 * 2026-12-23): enam bagian Biomedis, Kesling, FMS-Sipil, GA, K3, FMS.
 * Skor per item mengikuti legenda sheet: '10' Sesuai, '0' Tidak
 * sesuai, 'NA' tidak berlaku. Kunci jawaban = indeks item pada
 * definisi bagian di data/rondeMhgConfig.ts.
 */
export interface RondeMhgPhoto {
  id: string;
  dataUrl: string;
  caption: string;
}

export interface RondeMhgPayload {
  sectionId: string;
  sectionLabel: string;
  tanggalPelaksanaan: string;
  petugasPengisi: string;
  /** Skor per indeks item: '10' | '0' | 'NA'. */
  scores: Record<string, string>;
  /** Temuan / Catatan Lapangan per indeks item. */
  findings: Record<string, string>;
  /** Foto dokumentasi temuan + caption (pola ronde MHKN). */
  photos: RondeMhgPhoto[];
  /** Daftar hadir peserta ronde (tanda tangan basah di export). */
  attendees: { nama: string; unit: string }[];
  /** Notulen otomatis dari item berskor 0, dapat diedit petugas. */
  notulen: string;
}

/** Hasil MCU satu karyawan (Monitoring MCU, Kesehatan Kerja no. 5). */
export type MonitoringMcuHasil =
  | 'Fit'
  | 'Fit dengan Catatan'
  | 'Tidak Fit'
  | 'Menunggu Hasil'
  | 'Belum MCU';

export interface MonitoringMcuPayload {
  namaKaryawan: string;
  unit: string;
  /** Tanggal MCU (YYYY-MM-DD); kosong bila belum MCU. */
  tanggalMcu: string;
  hasilStatus: MonitoringMcuHasil;
  keterangan: string;
}

/** Peserta Pelatihan Penanggulangan Kebakaran, satu per satu. */
export interface PelatihanPesertaPayload {
  namaKaryawan: string;
  unit: string;
  /** Tanggal mengikuti pelatihan (YYYY-MM-DD). */
  tanggalPelatihan: string;
  jenisPelatihan: string;
  status: 'Sudah Mengikuti' | 'Belum Mengikuti';
  keterangan: string;
}

/** Satu jadwal pelatihan dalam Jadwal Pelatihan Setahun. */
export interface JadwalPelatihanPayload {
  /** Agenda/judul pelatihan. */
  agenda: string;
  /** Tanggal pelatihan (YYYY-MM-DD). */
  tanggal: string;
  /** Jam mulai (HH:MM, WIB). */
  jamMulai: string;
  /** Jam selesai (HH:MM, WIB); boleh kosong. */
  jamSelesai?: string;
  tempat: string;
  /** Tahun jadwal (dropdown tahun pada tabel LIST TRAINING). */
  tahun: number;
  /** Keterangan pada tabel contoh: chip "Selesai" / "Belum Selesai". */
  keterangan?: string;
  /** Nomor baris pada tabel LIST TRAINING tahun tersebut. */
  no?: number;
  /** Kolom Hari/Tanggal tabel contoh, teks bebas persis contoh. */
  hariTanggal?: string;
  /** Kolom Waktu tabel contoh, teks bebas, bisa dua sesi dua baris. */
  waktu?: string;
  /** Kolom Total Jam Pelatihan tabel contoh. */
  totalJamPelatihan?: string;
  /** Kolom Total Peserta tabel contoh, mis. "40 Orang". */
  totalPeserta?: string;
  /** Kolom Pemateri tabel contoh. */
  pemateri?: string;
  /** Kunci baris data awal 2026 dari tabel contoh pengguna. */
  seedKey?: string;
  /** Penanda baris data awal yang dihapus Unit HSE. */
  seedDeleted?: boolean;
  /**
   * Penanda email pengingat H-7 s.d. H-1 per hari-H, kunci
   * "YYYY-MM-DD:H-<n>", agar email hari yang sama tidak terkirim
   * berulang antarperangkat.
   */
  emailPengingat?: Record<string, { status: string; attemptedAt: string }>;
}

/**
 * Pengaturan jumlah keseluruhan karyawan. Satu pengaturan yang
 * sama dipakai diagram Monitoring MCU dan diagram Pelatihan.
 */
/** Jenis tabel jadwal pengujian (MCFA, Hydrant, Siamese). */
export type JadwalPengujianJenis = 'mcfa' | 'hydrant' | 'siamese';

/**
 * Satu baris tabel jadwal pengujian seperti LIST TRAINING
 * (permintaan pengguna 2026-12-31) di bagian Pengujian MCFA,
 * Pengujian Hydrant, dan Pengujian Siamese.
 */
export interface JadwalPengujianPayload {
  jenis: JadwalPengujianJenis;
  /** Kolom Nama Pengujian. */
  nama: string;
  /** Tanggal pengujian (YYYY-MM-DD) dari teks Hari/Tanggal. */
  tanggal: string;
  /** Jam mulai (HH:MM, WIB) dari teks Waktu. */
  jamMulai: string;
  /** Tahun jadwal (dropdown tahun pada tabel). */
  tahun: number;
  /** Keterangan chip "Selesai" / "Belum Selesai". */
  keterangan?: string;
  /** Nomor baris pada tabel tahun tersebut. */
  no?: number;
  /** Kolom Hari/Tanggal, teks bebas seperti tabel training. */
  hariTanggal?: string;
  /** Kolom Waktu, teks bebas, bisa dua sesi dua baris. */
  waktu?: string;
  /** Kolom Total Jam Pengujian. */
  totalJamPengujian?: string;
  /** Kolom Total Peserta, mis. "40 Orang". */
  totalPeserta?: string;
  /** Kolom Pemateri/Petugas. */
  petugas?: string;
}

export interface EmployeeCoverageSettingPayload {
  totalKaryawan: number;
  updatedAt: string;
  updatedBy: string;
}

/** Satu baris item Pengujian MCFA (form Pemeriksaan dan Pengujian MCFA). */
export interface McfaPengujianItem {
  id: string;
  kelompok: string;
  no: number;
  item: string;
  yaTidak: 'Ya' | 'Tidak' | '';
  keterangan: string;
  metodePengujian: string;
  tindakLanjut: string;
  dokumentasi: string;
  /** Foto dokumentasi per item (terkompresi, maks 3 per item). */
  dokumentasiPhotos?: ChecklistDocumentationPhoto[];
  /** Due Date (YYYY-MM-DD). */
  dueDate: string;
  pic: string;
}

/** Satu dokumen Pengujian MCFA (bukan checklist, bukan Berita Acara). */
export interface McfaPengujianPayload {
  periode: string;
  tanggalPengujian: string;
  gedung: string;
  items: McfaPengujianItem[];
  catatanUmum?: string;
  /** Penanda data pertama (seed) agar hanya dimasukkan sekali. */
  seedKey?: string;
}

/**
 * Penandatangan pengisi form/dokumen (permintaan pengguna 2026-12-30):
 * nama, unit, dan tanda tangan pengisi. Nama+unit otomatis dari akun
 * yang masuk; tamu mengetik sendiri. Unit HSE boleh menyimpan dulu
 * tanpa tanda tangan (menyusul lewat edit); akun lain/tamu wajib
 * tanda tangan sebelum simpan/kirim. Lihat utils/pengisiSigner.
 * Data lama tanpa field ini tetap terbaca apa adanya.
 */
export interface PengisiSigner {
  name: string;
  unit: string;
  signatureDataUrl?: string;
  signedAt?: string;
  /** Username akun pengisi ('tamu' untuk pengajuan tanpa login). */
  username?: string;
}

export interface HseRecord {
  id: string;
  code: string;
  /**
   * Nomor dokumen otomatis, dialokasikan sekali saat dokumen pertama
   * disimpan dan tidak berubah sesudahnya (permintaan pengguna
   * 2026-12-29). Nilainya sama dengan `code` untuk record baru;
   * record lama yang belum punya field ini memakai `code` lamanya
   * apa adanya (tidak dinomori ulang). Lihat utils/documentNumber.
   */
  nomorDokumen?: string;
  moduleId: ModuleId;
  branch: FlowchartBranchId;
  subCategory: string;
  flowDetail?: string;
  title: string;
  reportTitle?: string;
  location: string;
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  status: RecordStatus;
  /** Tahap alur Laporan Komite K3 (khusus modul k3_laporan_p2k3). */
  komiteK3Stage?: KomiteK3Stage;
  riskLevel?: RiskLevel;
  pic: string;
  assigneeUnit?: VerifikatorUnit;
  verifiedBy?: string;
  verifiedAt?: string;
  verificationNote?: string;
  numericValue?: number;
  numericTarget?: number;
  numericUnit?: string;
  secondaryValue?: number;
  secondaryLabel?: string;
  rcaSummary?: string;
  documentRef?: string;
  checklist?: ChecklistItem[];
  facilityTourData?: FacilityTourFormData;
  tenantAuditData?: TenantAuditFormData;
  pcraData?: PcraRecordPayload;
  inventoryData?: InventoryRecordPayload;
  pestData?: PestControlRecordPayload;
  waterData?: WaterOperationalRecordPayload;
  workEnvData?: WorkEnvMeasurementPayload;
  kdmData?: KdmInspectionPayload;
  b3WasteData?: LimbahB3RecordPayload;
  envReportData?: EnvReportRecordPayload;
  hydrantTestData?: HydrantTestPayload;
  mcfaBeritaAcaraData?: McfaBeritaAcaraPayload;
  disasterDrillReportData?: DisasterDrillReportPayload;
  tanggaDaruratData?: TanggaDaruratPayload;
  mkkgAuditData?: MkkgAuditPayload;
  hydrantBeritaAcaraData?: HydrantBeritaAcaraPayload;
  peminjamanApdData?: PeminjamanApdPayload;
  workPermitFormData?: WorkPermitFormPayload;
  pascaBencanaFormData?: PascaBencanaFormPayload;
  emergencyCallLiftData?: EmergencyCallLiftPayload;
  rondeMhgData?: RondeMhgPayload;
  monitoringMcuData?: MonitoringMcuPayload;
  pelatihanPesertaData?: PelatihanPesertaPayload;
  jadwalPelatihanData?: JadwalPelatihanPayload;
  jadwalPengujianData?: JadwalPengujianPayload;
  employeeCoverageData?: EmployeeCoverageSettingPayload;
  mcfaPengujianData?: McfaPengujianPayload;
  notes?: string;
  attachment?: ReportAttachment;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  createdAt: string;
  createdBy: string;
  /** Username akun pembuat (untuk edit-input-sendiri, mis. Cleaning). */
  createdByUsername?: string;
  /** Penandatangan pengisi form/dokumen (nama, unit, tanda tangan). */
  pengisi?: PengisiSigner;
}

export type IncidentCategory =
  | 'Kecelakaan Kerja (KAK)'
  | 'Penyakit Akibat Kerja (PAK)'
  | 'Near Miss'
  | 'Kondisi Tidak Aman';

export interface UnitVerificationStatus {
  unit: IncidentRecipientUnit;
  status: 'Menunggu' | 'Terverifikasi' | 'Perlu Revisi';
  verifiedBy?: string;
  verifiedAt?: string;
  note?: string;
}

export type VictimStatusGroup = 'karyawan_tetap' | 'karyawan_tidak_tetap';

export type IncidentOfficerImpact =
  | 'Tidak ada cedera'
  | 'Cedera ringan'
  | 'Cedera sedang'
  | 'Cedera berat'
  | 'Kematian';

export type IncidentWorkScope =
  | 'Di dalam (Lingkungan kerja & Waktu kerja)'
  | 'Di Luar (Tugas Luar / Lalu Lintas)';

export type IncidentFirstReporterType =
  | 'Karyawan : Dokter/Perawat/Petugas lainnya'
  | 'Pasien/Keluarga/pendamping pasien/Pengunjung'
  | 'Lain-lain';

export interface WorkAccidentFormData {
  docCode: string;
  // I. DATA UMUM
  nama: string;
  tempatTanggalLahir: string;
  jenisKelamin: 'Laki-Laki' | 'Perempuan' | '';
  umur: string;
  lamaKerja: string;
  unitKerjaBagian: string;
  statusKorbanGroup: VictimStatusGroup | '';
  statusKorbanDetail: string;
  statusKorbanLainnya?: string;
  pembiayaan: 'Asuransi' | 'Umum' | '';

  // RINCIAN KEJADIAN KECELAKAAN (Halaman 1)
  tanggalLapor: string;
  jamLapor: string;
  tanggalKejadian: string;
  jamKejadian: string;
  lokasiKejadian: string;
  jenisInsidenLingkup: IncidentWorkScope | '';
  jenisPekerjaanKecelakaan: string;
  bahanPaparan: string;
  sumberPaparanInfeksi: string;

  // HALAMAN 2
  kronologis: string;
  pelaporPertamaKategori: IncidentFirstReporterType | '';
  pelaporPertamaKeterangan?: string;
  akibatPetugas: IncidentOfficerImpact | '';
  kerusakanAsset: string;
  kerusakanLingkungan: string;
  pertolonganPertama: string;
  tindakanOleh: string;
  hasilTindakan: string;
  seringTerjadiDiUnitLain: 'Ya' | 'Tidak' | '';
  nextFollowUp: string;

  // TANDA TANGAN & PENGESAHAN
  pembuatLaporanNama: string;
  pembuatLaporanTtd: string;
  pembuatLaporanTanggal: string;
  penerimaLaporanNama: string;
  penerimaLaporanTtd: string;
  penerimaLaporanTanggal: string;
  kotaPengesahan: string;
  tanggalPengesahan: string;
  diketahuiOlehJabatan: string;
  diketahuiOlehNama?: string;
  diketahuiOlehTtd?: string;
  ppiNama?: string;
  ppiTtd?: string;
  qrmNama?: string;
  qrmTtd?: string;
}

export type IncidentReportType = 'umum' | 'tertusuk_jarum' | 'tumpahan_b3';

export type IncidentWorkflowStage =
  | 'belum_investigasi'
  | 'sedang_investigasi'
  | 'laporan_investigasi_dibuat'
  | 'selesai_verifikasi_hc';

export type B3MaterialForm = 'Padat' | 'Cair';

export type B3EventKind =
  | 'Tumpahan'
  | 'Semburan'
  | 'Paparan'
  | 'Ceceran'
  | 'Cipratan'
  | 'Lain-Lain';

export interface B3SpillFormData {
  docCode: string; // 'MH/2470/05/2021-00'
  nomorInsidenUmum: string;
  // DATA PELAPOR
  namaPelapor: string;
  departemenUnit: string;
  // RINCIAN KEJADIAN
  tanggal: string;
  jam: string;
  lokasi: string;
  namaB3Limbah: string;
  jenisB3: B3MaterialForm[];
  jenisKejadian: B3EventKind[];
  jenisKejadianLainnya?: string;
  mengenaiSeseorang: 'Ya' | 'Tidak' | '';
  pernahTerjadiSebelumnya: 'Ya' | 'Tidak' | '';
  // KRONOLOGIS & PENANGANAN
  kronologis: string;
  penangananKejadian: string;
  // TANDA TANGAN (3 KOLOM)
  pembuatTanggal: string;
  pembuatNama: string;
  pembuatTtd: string;
  atasanTanggal: string;
  atasanNama: string;
  atasanTtd: string;
  penerimaTanggal: string;
  penerimaNama: string;
  penerimaTtd: string;
  // Mengetahui laporan tumpahan/paparan B3: Kepala Unit HSE &
  // Kepala Unit QRM (bukan PPI). Field ppi* lama dipertahankan
  // hanya agar data tersimpan lama tetap terbaca; tidak lagi
  // ditampilkan/diisi. qrm* lama dibaca sebagai Kepala Unit QRM.
  kepalaUnitHseNama?: string;
  kepalaUnitHseTtd?: string;
  kepalaUnitQrmNama?: string;
  kepalaUnitQrmTtd?: string;
  ppiNama?: string;
  ppiTtd?: string;
  qrmNama?: string;
  qrmTtd?: string;
}

export type NeedlestickBloodCheckResultStatus =
  | 'Belum'
  | 'Negatif'
  | 'Positif'
  | 'Reaktif'
  | 'Tidak Diperlukan';

export interface NeedlestickBloodCheckRound {
  round: 1 | 2 | 3;
  label: string;
  monthsAfter: 3 | 6 | 9;
  dueDate: string; // YYYY-MM-DD
  done: boolean;
  checkDate: string; // YYYY-MM-DD
  resultStatus: NeedlestickBloodCheckResultStatus;
  resultNote: string;
  labAttachment?: ReportAttachment;
}

export interface NeedlestickBloodCheckData {
  initialCheckDone: boolean;
  initialCheckDate: string;
  initialCheckResult: string;
  initialLabAttachment?: ReportAttachment;
  followUpDueDate: string; // +3 months from incident/initial check
  followUpCheckDone: boolean;
  followUpCheckDate: string;
  followUpCheckResult: string;
  followUpNotifiedAt?: string;
  /** 3x periodic blood check protocol (every 3 months: Month 3, 6, 9) */
  rounds?: NeedlestickBloodCheckRound[];
  stoppedEarly?: boolean;
  stoppedEarlyAtRound?: 1 | 2 | 3;
  k3NegativeVerified?: boolean;
  k3NegativeVerifiedBy?: string;
  k3NegativeVerifiedAt?: string;
  k3EvaluationNote?: string;
}

export type InvestigationUnitName = 'K3' | 'PPI' | 'QRM';

export interface InvestigationUnitFinding {
  unit: InvestigationUnitName;
  investigatorName: string;
  submittedAt: string;
  findings: string;
  recommendation: string;
}

export interface InvestigationEvidenceAttachment extends ReportAttachment {
  id: string;
  caption?: string;
}

export interface IncidentInvestigationReport {
  reportNumber: string;
  createdAt: string;
  createdBy: string;
  investigatingUnits: InvestigationUnitName[];
  unitFindings: InvestigationUnitFinding[];
  /** Legacy fields kept synchronized with PDCA for backward compatibility */
  rootCause: string;
  correctiveAction: string;
  conclusion: string;
  /** Plan-Do-Check-Action (PDCA) investigation framework */
  plan?: string;
  doAction?: string;
  checkEvaluation?: string;
  actionFollowUp?: string;
  /** Photo / document evidence uploaded directly to the investigation report */
  evidenceAttachments?: InvestigationEvidenceAttachment[];
  /** Transparent PNG digital signatures */
  k3SignatureDataUrl?: string;
  ppiSignatureDataUrl?: string;
  ppiSignedBy?: string;
  ppiSignedAt?: string;
  qrmSignatureDataUrl?: string;
  qrmSignedBy?: string;
  qrmSignedAt?: string;
  hcSignatureDataUrl?: string;
  hcVerificationStatus: 'Menunggu' | 'Terverifikasi' | 'Perlu Revisi';
  hcVerifiedBy?: string;
  hcVerifiedAt?: string;
  hcNote?: string;
}

export type WorkAccidentSeverityCode = 'LR' | 'LB' | 'M';

export interface IncidentReport {
  id: string;
  code: string;
  incidentType?: IncidentReportType;
  workflowStage?: IncidentWorkflowStage;
  k3VerifiedAt?: string;
  k3VerifiedBy?: string;
  investigationDeadline?: string; // YYYY-MM-DD set by Unit HSE
  investigationDeadlineSetBy?: string;
  investigationDeadlineSetAt?: string;
  title: string;
  reportTitle?: string;
  category: IncidentCategory;
  severity: RiskLevel;
  accidentSeverityCode?: WorkAccidentSeverityCode;
  workerAge?: number | null;
  injuredBodyPart?: string;
  treatmentFacility?: string;
  lostTimeLabel?: string;
  lostTimeHours?: number;
  eventCategoryLabel?: string;
  location: string;
  unitPelapor: string;
  reporterName: string;
  reporterRole: string;
  occurredAt: string; // ISO string
  description: string;
  immediateAction: string;
  affectedPerson?: string;
  formData?: WorkAccidentFormData;
  b3FormData?: B3SpillFormData;
  bloodCheck?: NeedlestickBloodCheckData;
  investigationReport?: IncidentInvestigationReport;
  checklist: ChecklistItem[];
  verifications: UnitVerificationStatus[];
  overallStatus: 'Baru Masuk' | 'Dalam Investigasi' | 'Terverifikasi Lengkap';
  sourceChannel: 'Web Portal' | 'Mobile Lapangan';
  attachment?: ReportAttachment;
  createdAt: string;
}

export type AparExpiryNotificationStage =
  | 'TWO_MONTHS_BEFORE'
  | 'EXPIRY_MONTH_WEEKLY'
  | 'EXPIRY_WEEK_DAILY'
  | 'EXPIRED_DAILY';

export interface RealtimeNotification {
  id: string;
  type:
    | 'incident:created'
    | 'incident:verified'
    | 'incident:blood_followup'
    | 'record:created'
    | 'p2k3:reminder'
    | 'apar:expiry';
  title: string;
  message: string;
  severity: RiskLevel;
  incidentId?: string;
  moduleId?: ModuleId;
  aparUnitId?: string;
  aparNomor?: string;
  aparExpDate?: string;
  aparStage?: AparExpiryNotificationStage;
  aparScheduleKey?: string;
  aparFrequencyLabel?: string;
  recipients: string[];
  createdAt: string;
  readBy: string[];
}

export interface SubFlowDefinition {
  id: string;
  label: string;
  flowPath: string;
  defaultChecklist: string[];
  metricLabel?: string;
  metricUnit?: string;
  secondaryMetricLabel?: string;
}

export interface ModuleDefinition {
  id: ModuleId;
  branch: FlowchartBranchId;
  order: number;
  title: string;
  shortTitle: string;
  description: string;
  flowchartChain: string[];
  subFlows: SubFlowDefinition[];
  defaultVerifierUnit: VerifikatorUnit;
  hasRca?: boolean;
  hasDocumentRef?: boolean;
  hasScheduleComparison?: boolean;
  isIncidentModule?: boolean;
  isP2K3Reminder?: boolean;
}

export type AparMediaType = 'POWDER' | 'CO2' | 'WATER SPRAY';

export type AparFloorGroup =
  | 'BASEMENT'
  | 'LANTAI 1'
  | 'LANTAI 2'
  | 'LANTAI 3'
  | 'LANTAI 5'
  | 'LANTAI 6'
  | 'LANTAI 7'
  | 'LANTAI 8'
  | 'LANTAI 9'
  | 'ROOFTOP'
  | 'BINAKARSA LT 6'
  | 'AMBULANCE DAN SHUTTLE'
  | 'BINAKARSA LT 15';

export type AparCheckStatus = 'B' | 'R' | 'T/A' | '';

export type AparMonthKey =
  | 'Jan'
  | 'Feb'
  | 'Mar'
  | 'Apr'
  | 'Mei'
  | 'Jun'
  | 'Jul'
  | 'Agu'
  | 'Sep'
  | 'Okt'
  | 'Nov'
  | 'Des';

export interface AparMonthlyInspection {
  tanggalInspeksi: string;
  pinPengaman: AparCheckStatus;
  valve: AparCheckStatus;
  handle: AparCheckStatus;
  pressure: AparCheckStatus;
  tabung: AparCheckStatus;
  hose: AparCheckStatus;
  nozzle: AparCheckStatus;
  roda: AparCheckStatus;
  paraf: string;
  inspectorName?: string;
  /** Jabatan petugas pemeriksa/penandatangan; kosong = jabatan bawaan. */
  inspectorTitle?: string;
  signatureDataUrl?: string;
  evidencePhotoUrl?: string;
  evidencePhotoName?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  catatan?: string;
  updatedAt?: string;
}

export interface AparUnit {
  id: string;
  no: number;
  nomor: string;
  lantai: AparFloorGroup;
  posisi: string;
  jenis: AparMediaType;
  kapasitasKg: number;
  refillDate: string;
  expDate: string;
  pic: string;
  keterangan?: string;
  year: number;
  inspections: Partial<Record<AparMonthKey, AparMonthlyInspection>>;
  updatedAt?: string;
}

export type AparSpareCondition = 'ISI' | 'RUSAK';

export interface AparSpareEntry {
  id: string;
  no: number;
  posisi: string;
  jenis: AparMediaType;
  kapasitasKg: number;
  expDate: string;
  jumlah: number;
  keterangan: AparSpareCondition;
  updatedAt?: string;
}

export type HydrantBoxType = 'HYDRANT INDOOR' | 'HYDRANT OUTDOOR';

export type HydrantFloorGroup =
  | 'BASEMENT'
  | 'LANTAI 1'
  | 'LANTAI 2'
  | 'LANTAI 3'
  | 'LANTAI 5'
  | 'LANTAI 6'
  | 'LANTAI 7'
  | 'LANTAI 8'
  | 'LANTAI 9'
  | 'ROOFTOP';

export interface HydrantMonthlyInspection {
  tanggalInspeksi: string;
  itemNormal: AparCheckStatus;
  lampuIndikator: AparCheckStatus;
  pullPushButton: AparCheckStatus;
  phoneJack: AparCheckStatus;
  hornSirene: AparCheckStatus;
  hoseSelang: AparCheckStatus;
  nozzle: AparCheckStatus;
  valve: AparCheckStatus;
  paraf: string;
  inspectorName?: string;
  /** Jabatan petugas pemeriksa/penandatangan; kosong = jabatan bawaan. */
  inspectorTitle?: string;
  signatureDataUrl?: string;
  evidencePhotoUrl?: string;
  evidencePhotoName?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  catatan?: string;
  updatedAt?: string;
}

export interface HydrantUnit {
  id: string;
  no: number;
  nomor: string;
  lantai: HydrantFloorGroup;
  lokasi: string;
  departemen: string;
  tipeBox: HydrantBoxType;
  pic: string;
  documentCode?: string;
  keterangan?: string;
  year: number;
  inspections: Partial<Record<AparMonthKey, HydrantMonthlyInspection>>;
  updatedAt?: string;
}

/**
 * Paraf HSE pada entri logbook: setelah petugas selesai menginput entri,
 * HSE memberi paraf (gambar goresan) beserta nama + jabatan penandatangan
 * yang dapat diedit dan tanggal paraf. Entri lama tanpa field ini tampil
 * sebagai "Belum diparaf HSE".
 */
export interface LogbookHseParaf {
  /** Gambar paraf HSE (data URL PNG hasil goresan). */
  hseParaf?: string;
  /** Nama penandatangan HSE (dapat diedit saat memaraf). */
  hseParafName?: string;
  /** Jabatan penandatangan HSE (dapat diedit; bawaan Unit Head HSE). */
  hseParafTitle?: string;
  /** Waktu paraf disimpan, format ISO 8601. */
  hseParafAt?: string;
  /** Id berkas gambar paraf HSE di Google Drive (sumber data Sheets). */
  hseParafDriveId?: string;
}

export interface DomesticWasteEntry extends LogbookHseParaf {
  /** Nomor dokumen otomatis (data lama mungkin belum punya). */
  code?: string;
  id: string;
  no: number;
  periodLabel: string; // e.g. 'NOVEMBER 2026', 'OKTOBER 2026', 'SEPTEMBER 2026'
  date: string; // ISO YYYY-MM-DD for sorting/filtering
  dateLabel: string; // Display format matching Excel e.g. '01-Nov-26'
  sumberSampah: string; // e.g. 'Basement', 'Lantai 1'..'Lantai 9', 'All Area'
  // Sampah Masuk / di-angkut ke TPS
  kardusKg: number | null; // (D)
  botolKg: number | null; // (E)
  kertasKg: number | null; // (F)
  daurUlangLainnyaKg: number | null; // (G)
  residuKg: number | null; // (H)
  mudahTeruraiKg: number | null; // (I)
  petugas: string; // (J) Nama & Paraf Petugas Pencatat Sampah
  petugasParaf?: string; // Digital paraf data URL drawn by petugas before submitting
  petugasParafDriveId?: string; // Id berkas paraf petugas di Google Drive (sumber data Sheets)
  // Pengolahan Sampah
  olahDaurUlangKg: number | null; // (K)
  olahResiduKg: number | null; // (L)
  olahMudahTeruraiKg: number | null; // (M)
  namaPerusahaan?: string;
  penanggungJawabTps?: string;
  /** Akun penginput (mis. cleaning) untuk hak edit input sendiri. */
  createdByUsername?: string;
  updatedAt?: string;
}

export interface B3WasteLogbookEntry extends LogbookHseParaf {
  /** Nomor dokumen otomatis (data lama mungkin belum punya). */
  code?: string;
  id: string;
  no: number;
  periodLabel: string; // e.g. 'AGUSTUS 2026', 'SEPTEMBER 2026', 'OKTOBER 2026', 'DESEMBER 2026'
  jenisLimbah: string; // e.g. 'Medis Padat', 'Medis Tajam', 'Sitotoksik', 'Limbah Lab (B3)', 'Drygen'
  tanggalMasuk: string; // ISO YYYY-MM-DD
  sumberLimbah: string; // e.g. 'OT 1', 'OT 2', 'IGD', 'Lantai 6 (Kemoterapi)', 'LAB'
  jumlahKg: number; // Weight in Kg entered by field officer at TPS
  jumlahTon: number; // Exact Ton (jumlahKg / 1000) for official Excel logbook
  maksSimpanHari: number; // 2 (infeksius/tajam/sitotoksik), 90 (lab/kimia/kemasan/elektronik), 180
  maksSimpanTanggal: string; // ISO YYYY-MM-DD (tanggalMasuk + maksSimpanHari)
  // Keluarnya Limbah B3 dari TPS (populated upon transporter pickup)
  pickupBatchId?: string;
  tanggalKeluar?: string; // ISO YYYY-MM-DD
  jumlahKeluarTon?: number | null; // Batch total Ton hauled by transporter
  tujuanPenyerahan?: string; // e.g. 'PT Wastec International'
  nomorManifest?: string; // e.g. 'HLO20260803-1288'
  sisaTpsKg?: number; // Sisa di TPS (e.g. 0 Kg when fully hauled)
  keterangan?: string;
  // Petugas TPS (Nama & Paraf digital wajib sebelum submit)
  petugas: string;
  petugasParaf?: string;
  petugasParafDriveId?: string; // Id berkas paraf petugas di Google Drive (sumber data Sheets)
  /** Akun penginput (mis. cleaning) untuk hak edit input sendiri. */
  createdByUsername?: string;
  updatedAt?: string;
}

export type SumatoFloorGroup =
  | 'BASEMENT'
  | 'LANTAI 10'
  | 'LANTAI 1'
  | 'LANTAI 2'
  | 'LANTAI 3'
  | 'LANTAI 5'
  | 'LANTAI 6'
  | 'LANTAI 7'
  | 'LANTAI 8'
  | 'LANTAI 9'
  | 'ROOFTOP';

export interface SumatoUnit {
  id: string;
  no: number;
  nomor: string;
  lantai: SumatoFloorGroup;
  posisi: string;
  namaApar?: string; // e.g. 'SM-05'
  jenis: string; // e.g. 'POWDER'
  kapasitasKg: number; // e.g. 0.5
  expDate: string; // e.g. '2/12/2029'
  pic?: string;
  keterangan?: string;
  updatedAt?: string;
}

export type KotakK3FloorGroup =
  | 'BASEMENT'
  | 'LANTAI 1'
  | 'LANTAI 2'
  | 'LANTAI 3'
  | 'LANTAI 5'
  | 'LANTAI 6'
  | 'LANTAI 7'
  | 'LANTAI 8'
  | 'LANTAI 9'
  | 'LANTAI 10'
  | 'BINAKARSA LT 6'
  | 'BINAKARSA LT 15';

export type KotakK3BoxType = 'BOX K3' | 'BOX K3 CENTRAL';

export type KotakK3ItemCondition = 'BAIK' | 'RUSAK' | 'KOSONG';

export interface KotakK3EquipmentItem {
  id: string;
  jenisAlat: string;
  keterangan: KotakK3ItemCondition;
  jumlah: number;
}

export type KotakK3CheckMark = 'B' | 'R' | 'T/A' | '';

export interface KotakK3MonthlyInspection {
  tanggalInspeksi: string;
  itemChecks: Record<string, KotakK3CheckMark>; // keyed by item key: helmMerah, helmOrange, etc.
  paraf: string;
  inspectorName?: string;
  /** Jabatan petugas pemeriksa/penandatangan; kosong = jabatan bawaan. */
  inspectorTitle?: string;
  signatureDataUrl?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  catatan?: string;
  updatedAt?: string;
}

export interface KotakK3Unit {
  id: string;
  no: number;
  nomor: string;
  lantai: KotakK3FloorGroup;
  posisi: string;
  jenisBox: KotakK3BoxType;
  items: KotakK3EquipmentItem[];
  pic?: string;
  keterangan?: string;
  year?: number;
  inspections?: Partial<Record<AparMonthKey, KotakK3MonthlyInspection>>;
  updatedAt?: string;
}

export type KotakP3kCheckMark = 'V' | 'X' | '';

export interface KotakP3kMonthlyInspection {
  tanggalDiperiksa: string; // YYYY-MM-DD
  itemChecks: Record<string, KotakP3kCheckMark>; // keyed by P3K item id ('kasaSteril', etc.)
  itemNotes?: Record<string, string>;
  kotakTertutup: 'Ya' | 'Tidak' | '';
  pemeriksaName: string;
  /** Jabatan pemeriksa/penandatangan; kosong = jabatan bawaan. */
  pemeriksaTitle?: string;
  signatureDataUrl?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  catatan?: string;
  updatedAt?: string;
}

export interface KotakP3kUnit {
  id: string;
  no: number;
  nomor: string; // e.g. P3K-A-01
  tipeKotak: 'TYPE A';
  lantai: string;
  lokasi: string;
  unitRuangan: string;
  pic: string;
  year: number;
  inspections: Partial<Record<AparMonthKey, KotakP3kMonthlyInspection>>;
  keterangan?: string;
  updatedAt?: string;
}

export type EyeWashEquipmentType = 'Eye Wash' | 'Body Washer' | 'Set Eye & Shower Emergency';
export type EyeWashWeekKey = 'M1' | 'M2' | 'M3' | 'M4';
export type EyeWashWeekMark = 'V' | 'X' | '';

export interface EyeWashWeekEntry {
  tanggal: string; // YYYY-MM-DD
  checks: Record<string, EyeWashWeekMark>; // keyed by 6 standard item keys
  inspectorName?: string;
  updatedAt?: string;
}

export interface EyeWashMonthlyInspection {
  weeks: Partial<Record<EyeWashWeekKey, EyeWashWeekEntry>>;
  saranRekomendasi?: string;
  kepalaUnitRuanganName?: string;
  /** Jabatan penandatangan Kepala Unit Ruangan; kosong = jabatan bawaan. */
  kepalaUnitRuanganTitle?: string;
  kepalaUnitRuanganSignatureDataUrl?: string;
  unitHeadHseName?: string;
  /** Jabatan penandatangan Unit Head HSE; kosong = jabatan bawaan. */
  unitHeadHseTitle?: string;
  unitHeadHseSignatureDataUrl?: string;
  documentationPhotos?: ChecklistDocumentationPhoto[];
  updatedAt?: string;
}

export interface EyeWashUnit {
  id: string;
  no: number;
  nomor: string; // e.g. EW-B-01 or BW-B-01
  equipmentType: EyeWashEquipmentType;
  lantai: string;
  unitArea: string; // e.g. 'Netralisir', 'Laboratorium Patologi'
  lokasiDetail: string;
  pic: string;
  year: number;
  inspections: Partial<Record<AparMonthKey, EyeWashMonthlyInspection>>;
  keterangan?: string;
  updatedAt?: string;
}

export type EvacuationEquipmentCategory = 'TANDU' | 'BABEVAC' | 'SKI_SHEET';

export type EvacuationEquipmentFloor =
  | 'BASEMENT'
  | 'LANTAI 1'
  | 'LANTAI 2'
  | 'LANTAI 3'
  | 'LANTAI 5'
  | 'LANTAI 6'
  | 'LANTAI 7'
  | 'LANTAI 8'
  | 'LANTAI 9'
  | 'BINAKARSA';

export type EvacuationEquipmentCondition =
  | 'LAYAK PAKAI'
  | 'PERLU PERBAIKAN'
  | 'TIDAK LAYAK';

export interface EvacuationEquipmentItem {
  id: string;
  no: number;
  category: EvacuationEquipmentCategory;
  lantai: EvacuationEquipmentFloor;
  posisi: string;
  jenis: string;
  jumlah: number;
  keterangan: EvacuationEquipmentCondition;
  pic?: string;
  catatan?: string;
  updatedAt?: string;
}

export type FireDrillScenario =
  | 'Laporan Fire Drill'
  | 'Simulasi Code Red'
  | 'Simulasi Code Purple'
  | 'Simulasi Evakuasi Kebakaran'
  | 'Praktik Penggunaan APAR'
  | 'Uji Hydrant Indoor & Tim Damkar Internal'
  | 'Uji Hydrant Outdoor & Tim Damkar Internal'
  | 'Simulasi Gabungan (Joint Drill Damkar)';

export type FireDrillStatus =
  | 'Menunggu Verifikasi'
  | 'Terverifikasi'
  | 'Perlu Tindak Lanjut';

export interface FireDrillDocumentMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  storedFileName: string;
}

export interface FireDrillReport {
  id: string;
  code: string; // e.g. FD-MHKN-2026-001
  judulKegiatan: string;
  tanggal: string; // YYYY-MM-DD
  waktu?: string; // e.g. '09.00 - 11.00 WIB'
  lokasi: string;
  skenario: FireDrillScenario;
  jumlahPeserta: number;
  unitPeserta: string;
  waktuEvakuasi?: string; // e.g. '4 menit 15 detik'
  koordinator: string;
  ringkasan: string;
  evaluasi?: string;
  rekomendasi?: string;
  status: FireDrillStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  document?: FireDrillDocumentMeta;
  photoDataUrl?: string;
  photoName?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ApdCondition = 'LAYAK PAKAI' | 'PERLU PERBAIKAN' | 'TIDAK LAYAK';
export type ApdUnitType = 'PCS' | 'PCK' | 'PASANG' | 'SET' | 'BOX';

export interface ApdInventoryItem {
  id: string;
  no: number;
  displayNo: string; // e.g. '1'..'12'
  posisi: string;
  jenis: string;
  jumlah: number;
  satuan: ApdUnitType;
  /** Teks jumlah apa adanya untuk tampilan/ekspor, mis. '5 PCK ISI 60 PASANG'. */
  jumlahText?: string;
  kondisi: ApdCondition;
  keterangan: string; // e.g. 'LAYAK PAKAI'; boleh kosong bila tidak ada keterangan
  pic?: string;
  updatedAt?: string;
}

export type ApdUsageType = 'Dipinjam / Pakai Ulang' | 'Habis Pakai';
export type ApdUsageStatus = 'Sedang Dipakai' | 'Dikembalikan' | 'Habis Pakai';

export interface ApdUsageRecord {
  id: string;
  code: string; // e.g. APD-USE-2026-001
  apdItemId: string;
  apdJenis: string;
  apdPosisi: string;
  jumlah: number;
  satuan: ApdUnitType;
  usageType: ApdUsageType;
  pemakaiNama: string;
  pemakaiUnit: string;
  tanggalPakai: string; // YYYY-MM-DD
  waktuPakai?: string; // HH:mm
  lokasiPekerjaan: string;
  keperluan: string;
  kondisiAwal: 'Baik & Layak Pakai' | 'Perlu Perhatian';
  status: ApdUsageStatus;
  tanggalKembali?: string;
  kondisiKembali?: 'Baik' | 'Rusak / Perlu Perbaikan';
  catatan?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TenantProfile {
  id: string;
  /** Nomor dokumen otomatis (data lama mungkin belum punya). */
  code?: string;
  name: string;
  location: string;
  picName: string;
  category: string;
  status: 'Aktif' | 'Nonaktif';
  createdAt: string;
  createdBy: string;
}

export type ArchiveFolderColor = 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';

export interface ArchiveFolder {
  id: string;
  name: string;
  description?: string;
  color: ArchiveFolderColor;
  parentId?: string | null;
  createdBy: string;
  createdById?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ArchiveDocument {
  id: string;
  docNumber?: string;
  folderId: string | null;
  title: string;
  description?: string;
  category?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storedFileName: string;
  uploadedBy: string;
  uploadedById?: string;
  uploadedAt: string;
  updatedAt: string;
}

export interface BootstrapPayload {
  records: HseRecord[];
  incidents: IncidentReport[];
  notifications: RealtimeNotification[];
  aparUnits?: AparUnit[];
  aparSpareUnits?: AparSpareEntry[];
  hydrantUnits?: HydrantUnit[];
  sumatoUnits?: SumatoUnit[];
  kotakK3Units?: KotakK3Unit[];
  kotakP3kUnits?: KotakP3kUnit[];
  eyeWashUnits?: EyeWashUnit[];
  fireDrillReports?: FireDrillReport[];
  evacuationEquipment?: EvacuationEquipmentItem[];
  apdInventory?: ApdInventoryItem[];
  apdUsages?: ApdUsageRecord[];
  domesticWaste?: DomesticWasteEntry[];
  b3WasteLogbook?: B3WasteLogbookEntry[];
  tenants?: TenantProfile[];
  archiveFolders?: ArchiveFolder[];
  archiveDocuments?: ArchiveDocument[];
  archiveFolderAssignments?: Record<string, string | null>;
  customLogoUrl?: string | null;
  /** Jumlah pekerja per bulan untuk statistik kecelakaan kerja: kunci tahun -> 12 nilai (Jan..Des). */
  workAccidentWorkersByYear?: Record<string, number[]>;
  /**
   * Jejak koreksi Admin HSE untuk ceklis bulanan terkunci.
   * Kunci: `${formId}:${year}-${month}` (month 1-12), nilai: daftar entri koreksi.
   */
  monthlyChecklistCorrections?: Record<string, MonthlyCorrectionEntry[]>;
  checklistVerifications?: Record<string, ChecklistVerificationEntry>;
  /**
   * Verifikasi Unit Head HSE generik per data.
   * Kunci: `${dataKind}:${dataId}` (mis. "incident:inc-1", "record:rec-1").
   * Data lama tanpa field ini tetap terbaca sebagai peta kosong.
   */
  dataVerifications?: Record<string, DataVerificationEntry>;
}

/** Formulir ceklis bulanan yang memiliki jalur koreksi Admin HSE. */
export type MonthlyCorrectionFormId =
  | 'apar'
  | 'hydrant'
  | 'kotak-p3k'
  | 'kotak-k3'
  | 'emergency-call-lift';

/** Satu entri jejak koreksi Admin HSE pada periode ceklis bulanan terkunci. */
export interface ChecklistSignStageEntry {
  name: string;
  title: string;
  signatureDataUrl?: string;
  signedAt: string;
}

export interface ChecklistVerificationEntry {
  verifiedBy: string;
  verifiedAt: string;
  note?: string;
  photoDataUrl?: string;
  photoName?: string;
  /**
   * Alur penandatanganan ceklis (berbeda dari dokumen lain yang tanda
   * tangan saat export): ceklis selesai -> Unit Head tanda tangan ->
   * Kadept tanda tangan -> tuntas. Data lama tanpa field ini tetap
   * terbaca; verifikasi lama dianggap tahap Unit Head.
   */
  unitHead?: ChecklistSignStageEntry;
  kadept?: ChecklistSignStageEntry;
}

export interface MonthlyCorrectionEntry {
  /** Alasan koreksi tertulis (wajib, tidak kosong). */
  reason: string;
  /** Waktu koreksi disimpan, format ISO 8601. */
  correctedAt: string;
  /** Nama Admin HSE yang melakukan koreksi (bila diketahui). */
  correctedBy?: string;
}


/** Satu stempel verifikasi Unit Head HSE pada satu data portal. */
export interface DataVerificationEntry {
  /** Jenis data, mis. "incident", "record", "b3-logbook". */
  dataKind: string;
  /** ID data yang diverifikasi. */
  dataId: string;
  verifiedBy: string;
  verifiedAt: string;
  note?: string;
}

/** Sheet ekspor sederhana (nama, judul, header, baris). */
export interface ExportSheet {
  name: string;
  title?: string;
  headers: string[];
  rows: string[][];
  note?: string;
}
