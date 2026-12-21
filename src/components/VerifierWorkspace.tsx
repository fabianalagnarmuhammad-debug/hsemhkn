import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock } from 'lucide-react';
import { MODULE_MAP } from '../data/flowchartCatalog';
import { ExportVerificationQueue } from './ExportVerificationQueue';
import { displayRecordReportTitle } from '../data/workSafetyConfig';
import type {
  HseRecord,
  IncidentRecipientUnit,
  IncidentReport,
  RecordStatus,
  SessionUser,
  VerifikatorUnit,
} from '../types/hse';

interface VerifierWorkspaceProps {
  user: SessionUser;
  incidents: IncidentReport[];
  records: HseRecord[];
  onVerifyIncident: (
    incidentId: string,
    unit: IncidentRecipientUnit,
    status: 'Terverifikasi' | 'Perlu Revisi',
    note: string
  ) => Promise<void>;
  onVerifyRecord: (recordId: string, status: RecordStatus, note: string) => Promise<void>;
}

const ALL_UNITS: VerifikatorUnit[] = ['Human Capital', 'PPI', 'QR', 'FMSGA'];

export function VerifierWorkspace({
  user,
  incidents,
  records,
  onVerifyIncident,
  onVerifyRecord,
}: VerifierWorkspaceProps) {
  const [selectedUnit, setSelectedUnit] = useState<VerifikatorUnit>(user.unit ?? 'PPI');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeUnit: VerifikatorUnit = user.role === 'VERIFIKATOR' && user.unit ? user.unit : selectedUnit;

  const pendingIncidents = incidents.filter((inc) => {
    if (activeUnit === 'FMSGA') {
      return inc.overallStatus !== 'Terverifikasi Lengkap';
    }
    const unitCheck = inc.verifications.find((v) => v.unit === activeUnit);
    return unitCheck && unitCheck.status !== 'Terverifikasi';
  });

  const pendingRecords = records.filter(
    (rec) =>
      rec.assigneeUnit === activeUnit &&
      (rec.status === 'Menunggu Verifikasi' ||
        rec.status === 'Perlu Tindak Lanjut' ||
        rec.status === 'Terlambat' ||
        rec.status === 'Dalam Proses')
  );

  const handleIncidentAction = async (incId: string, status: 'Terverifikasi' | 'Perlu Revisi') => {
    setBusyId(incId);
    try {
      const targetUnit: IncidentRecipientUnit =
        activeUnit === 'FMSGA' ? 'Admin' : (activeUnit as IncidentRecipientUnit);
      await onVerifyIncident(incId, targetUnit, status, notesById[incId] || '');
      setNotesById((prev) => ({ ...prev, [incId]: '' }));
    } finally {
      setBusyId(null);
    }
  };

  const handleRecordAction = async (recId: string, status: RecordStatus) => {
    setBusyId(recId);
    try {
      await onVerifyRecord(recId, status, notesById[recId] || '');
      setNotesById((prev) => ({ ...prev, [recId]: '' }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      <ExportVerificationQueue user={user} />
      <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Alur Flowchart Verifikator · HC · PPI · QR · FMSGA
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">
              Antrean Verifikasi Unit {activeUnit}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Tinjau laporan insiden KAK/PAK masuk secara real-time serta ijin kerja, PCRA, dan pemantauan lingkungan.
            </p>
          </div>

          {user.role === 'ADMIN' && (
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Pilih Unit Verifikator">
              {ALL_UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  role="tab"
                  aria-selected={activeUnit === u}
                  onClick={() => setSelectedUnit(u)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeUnit === u
                      ? 'bg-[#0054A6] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Section 1: Pending KAK/PAK Incidents */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
            <span>Insiden KAK/PAK Menunggu Verifikasi ({pendingIncidents.length})</span>
          </h3>
        </div>

        {pendingIncidents.length === 0 ? (
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center">
            <CheckCircle2 className="w-6 h-6 text-[#00A651] dark:text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white mt-2">
              Seluruh insiden telah diverifikasi
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Notifikasi otomatis akan muncul begitu laporan insiden baru dikirim dari lapangan.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingIncidents.map((inc) => (
              <div
                key={inc.id}
                className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{inc.code}</span>
                    <span
                      className={`font-semibold ${
                        inc.severity === 'Kritis' || inc.severity === 'Tinggi'
                          ? 'text-[#0054A6] dark:text-sky-400'
                          : 'text-[#0054A6] dark:text-sky-400'
                      }`}
                    >
                      Keparahan {inc.severity}
                    </span>
                  </div>
                  <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    {inc.reportTitle || inc.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {inc.location} · Pelapor: {inc.reporterName} ({inc.sourceChannel})
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1">{inc.description}</p>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    value={notesById[inc.id] ?? ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [inc.id]: e.target.value }))}
                    placeholder={`Catatan verifikasi ${activeUnit}...`}
                    aria-label={`Catatan verifikasi untuk ${inc.code}`}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === inc.id}
                      onClick={() => handleIncidentAction(inc.id, 'Terverifikasi')}
                      className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#00A651] hover:bg-[#008742] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Verifikasi ({activeUnit === 'FMSGA' ? 'Admin' : activeUnit})
                    </button>
                    <button
                      type="button"
                      disabled={busyId === inc.id}
                      onClick={() => handleIncidentAction(inc.id, 'Perlu Revisi')}
                      className="min-h-[38px] px-3 rounded-lg border border-[#8BBCE6] dark:border-sky-700 bg-[#EFF6FC] dark:bg-sky-950/40 hover:bg-[#E0EEF9] text-[#003B73] dark:text-sky-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Revisi
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Operational Records & Permits Assigned to Unit */}
      <div className="space-y-3">
        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
          <span>Checklist, Ijin Kerja &amp; Dokumen HSE Unit {activeUnit} ({pendingRecords.length})</span>
        </h3>

        {pendingRecords.length === 0 ? (
          <div className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Tidak ada dokumen operasional yang menunggu persetujuan unit {activeUnit}.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRecords.map((rec) => {
              const mod = MODULE_MAP[rec.moduleId];
              return (
                <div
                  key={rec.id}
                  className="bg-white dark:bg-[#111C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{rec.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{mod?.title}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#0054A6] dark:text-sky-400 font-semibold inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {rec.status}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {displayRecordReportTitle(rec)}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {rec.location} · PIC: {rec.pic} · Tanggal: {rec.date}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={notesById[rec.id] ?? ''}
                      onChange={(e) => setNotesById((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                      placeholder="Catatan persetujuan..."
                      aria-label={`Catatan verifikasi ${rec.code}`}
                      className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 sm:w-52 focus:outline-none focus:border-[#0054A6]"
                    />
                    <button
                      type="button"
                      disabled={busyId === rec.id}
                      onClick={() => handleRecordAction(rec.id, 'Sesuai')}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[#0054A6] hover:bg-[#003B73] text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      Setujui (Sesuai)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
