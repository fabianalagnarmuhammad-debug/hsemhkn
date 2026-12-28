import { CalendarClock, ClipboardCheck, Droplets, ShieldCheck } from 'lucide-react';
import type { NeedlestickBloodCheckData } from '../types/hse';
import {
  evaluateBloodFollowUpStatus,
  normalizeBloodCheckRounds,
} from '../utils/incidentWorkflow';
import { FlowStageCards, type FlowStageStep } from './FlowStageCards';

/**
 * CONTOH alur khusus Insiden Tertusuk Jarum dengan tahap
 * pengecekan darah (permintaan pengguna 2026-12-28 malam, butir 9).
 * Mudah di-undo: hapus berkas ini dan dua pemakaiannya di
 * IncidentPortal.tsx; alur insiden umum tidak diubah.
 *
 * Tahap monitoring: cek darah tiap 3 bulan, maksimal 3 kali
 * (bulan ke-3, ke-6, dan ke-9 sesudah kejadian/pemeriksaan awal).
 */
export function NeedlestickBloodFlow({
  bloodCheck,
  compact,
}: {
  bloodCheck?: NeedlestickBloodCheckData | null;
  compact?: boolean;
}) {
  const rounds = bloodCheck ? normalizeBloodCheckRounds(bloodCheck) : [];
  const doneRounds = rounds.filter((r) => r.done).length;
  const evaluation = bloodCheck ? evaluateBloodFollowUpStatus(bloodCheck) : null;
  const initialDone = Boolean(bloodCheck?.initialCheckDone);
  const monitoringDone = doneRounds >= 3 || evaluation?.status === 'completed';

  const steps: FlowStageStep[] = [
    {
      label: 'Laporan Tertusuk Jarum',
      desc: 'Kejadian dilaporkan dan dicatat sebagai Insiden Tertusuk Jarum.',
      icon: ClipboardCheck,
      state: bloodCheck ? 'done' : 'active',
    },
    {
      label: 'Pemeriksaan Awal',
      desc: initialDone
        ? `Pemeriksaan darah awal sudah dilakukan${bloodCheck?.initialCheckDate ? ` (${bloodCheck.initialCheckDate})` : ''}.`
        : 'Pemeriksaan darah awal korban segera sesudah kejadian.',
      icon: Droplets,
      state: initialDone ? 'done' : bloodCheck ? 'active' : 'pending',
    },
    {
      label: 'Monitoring Cek Darah',
      desc: `Cek darah berkala tiap 3 bulan, maksimal 3 kali (bulan ke-3, ke-6, ke-9).${
        bloodCheck ? ` Selesai ${doneRounds} dari 3 kali.` : ''
      }${evaluation ? ` ${evaluation.label}.` : ''}`,
      icon: CalendarClock,
      badge: `${doneRounds}/3`,
      state: monitoringDone ? 'done' : initialDone ? 'active' : 'pending',
    },
    {
      label: 'Selesai & Verifikasi',
      desc: 'Monitoring tuntas (atau dihentikan sesuai evaluasi) lalu diverifikasi Unit HSE/QR/PPI.',
      icon: ShieldCheck,
      state: monitoringDone ? 'active' : 'pending',
    },
  ];

  return (
    <div data-keep-for-role="true">
      <FlowStageCards
        title="Alur Khusus Tertusuk Jarum — Pengecekan Darah"
        subtitle="Pemeriksaan awal → monitoring cek darah tiap 3 bulan, maksimal 3 kali (bulan ke-3, ke-6, ke-9) → selesai & verifikasi"
        steps={steps}
        compact={compact}
        ariaLabel="Alur khusus insiden tertusuk jarum dengan pengecekan darah"
      />
    </div>
  );
}
