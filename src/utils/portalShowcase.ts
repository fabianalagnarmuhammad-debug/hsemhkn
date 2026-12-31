import type {
  BootstrapPayload,
  FlowchartBranchId,
  ModuleDefinition,
  ModuleId,
} from '../types/hse';
import type { FlowchartBranchMeta } from '../data/flowchartCatalog';

export interface LoginPillarSummary {
  id: 'k3' | 'lingkungan';
  branchId: FlowchartBranchId;
  title: string;
  description: string;
  logoSrc: string;
  logoAlt: string;
  moduleCount: number;
}

export interface PortalShowcasePayload {
  eyebrow: string;
  headline: string;
  pillars: LoginPillarSummary[];
}

function stripLeadingNumber(label: string): string {
  return label.replace(/^\s*\d+\.\s*/, '').trim();
}

function formatIndonesianList(items: string[]): string {
  const cleaned = items.map((item) => item.trim()).filter(Boolean);
  if (cleaned.length === 0) return '';
  if (cleaned.length === 1) return `${cleaned[0]}.`;
  if (cleaned.length === 2) return `${cleaned[0]} serta ${cleaned[1]}.`;
  return `${cleaned.slice(0, -1).join(', ')}, serta ${cleaned[cleaned.length - 1]}.`;
}

/**
 * Extracts non-sensitive module activity counts from the portal store so the
 * login showcase automatically reflects active data shape changes without
 * exposing any operational record details or PII.
 */
export function extractPortalActivityMap(
  store?: Partial<BootstrapPayload> | null
): Partial<Record<ModuleId, number>> {
  if (!store) return {};
  const counts: Partial<Record<ModuleId, number>> = {};
  const bump = (moduleId: ModuleId, amount: number) => {
    if (amount <= 0) return;
    counts[moduleId] = (counts[moduleId] ?? 0) + amount;
  };

  for (const record of store.records ?? []) {
    if (record?.moduleId) {
      bump(record.moduleId, 1);
    }
  }

  bump('k3_pelaporan_insiden', store.incidents?.length ?? 0);
  bump(
    'k3_proteksi_kebakaran',
    (store.aparUnits?.length ?? 0) +
      (store.aparSpareUnits?.length ?? 0) +
      (store.hydrantUnits?.length ?? 0) +
      (store.sumatoUnits?.length ?? 0) +
      (store.fireDrillReports?.length ?? 0)
  );
  bump(
    'k3_kedaruratan_bencana',
    (store.kotakK3Units?.length ?? 0) + (store.evacuationEquipment?.length ?? 0)
  );
  bump(
    'k3_keselamatan_kerja',
    (store.kotakP3kUnits?.length ?? 0) +
      (store.apdInventory?.length ?? 0) +
      (store.tenants?.length ?? 0)
  );
  bump('k3_kesehatan_kerja', store.eyeWashUnits?.length ?? 0);
  bump('ling_sampah_domestik', store.domesticWaste?.length ?? 0);

  return counts;
}

function buildBranchLabels(
  modules: ModuleDefinition[],
  activityByModule?: Partial<Record<ModuleId, number>>
): string[] {
  const ordered = [...modules].sort((a, b) => a.order - b.order);
  if (!activityByModule || Object.keys(activityByModule).length === 0) {
    return ordered.map((mod) => stripLeadingNumber(mod.shortTitle || mod.title));
  }

  // Keep catalog order so changes to module names/structure reflect immediately,
  // while ensuring modules that actively hold data are always included cleanly.
  const labels = ordered.map((mod) => stripLeadingNumber(mod.shortTitle || mod.title));
  return Array.from(new Set(labels));
}

export function buildDynamicPortalShowcase(
  catalog: ModuleDefinition[],
  branches: FlowchartBranchMeta[],
  store?: Partial<BootstrapPayload> | null
): PortalShowcasePayload {
  const activityByModule = extractPortalActivityMap(store);

  const k3Branch = branches.find((b) => b.id === 'K3');
  const envBranch = branches.find((b) => b.id === 'LINGKUNGAN');

  const k3Modules = catalog.filter((m) => m.branch === 'K3');
  const envModules = catalog.filter((m) => m.branch === 'LINGKUNGAN');

  const k3Labels = buildBranchLabels(k3Modules, activityByModule);
  const envLabels = buildBranchLabels(envModules, activityByModule);

  const k3Title = k3Branch?.sidebarLabel || k3Branch?.label || 'Keselamatan & Kesehatan Kerja';
  const envTitle = envBranch?.sidebarLabel || envBranch?.label || 'Lingkungan';

  return {
    eyebrow: 'Health Safety Environment · Mayapada Hospital Kuningan',
    headline: `Pengelolaan ${k3Title.replace(' & ', ' ')} dan ${envTitle}`,
    pillars: [
      {
        id: 'k3',
        branchId: 'K3',
        title: k3Title,
        description:
          formatIndonesianList(k3Labels) ||
          'Modul operasional keselamatan dan kesehatan kerja rumah sakit.',
        logoSrc: '/assets/logo-k3-transparent.png',
        logoAlt: `Logo ${k3Title}`,
        moduleCount: k3Modules.length,
      },
      {
        id: 'lingkungan',
        branchId: 'LINGKUNGAN',
        title: envTitle,
        description:
          formatIndonesianList(envLabels) ||
          'Modul pemantauan dan pengelolaan lingkungan rumah sakit.',
        logoSrc: '/assets/logo-kesling.png?v=2',
        logoAlt: `Logo ${envTitle}`,
        moduleCount: envModules.length,
      },
    ],
  };
}
