import { MODULE_CATALOG } from '../data/flowchartCatalog';
import { p2k3SearchAliases } from './unitLabels';
import type { HseRecord, IncidentReport, ModuleDefinition } from '../types/hse';

export interface GlobalSearchOptions {
  query: string;
  statusFilter?: string;
  dateFilter?: string; // YYYY-MM-DD or YYYY-MM
}

export interface GlobalSearchResults {
  modules: ModuleDefinition[];
  incidents: IncidentReport[];
  records: HseRecord[];
  totalCount: number;
}

export function runGlobalSearch(
  records: HseRecord[],
  incidents: IncidentReport[],
  options: GlobalSearchOptions
): GlobalSearchResults {
  const q = options.query.trim().toLowerCase();
  const statusFilter = (options.statusFilter ?? 'SEMUA').trim();
  const dateFilter = (options.dateFilter ?? '').trim();

  const hasStatusFilter = statusFilter !== '' && statusFilter !== 'SEMUA';
  const hasDateFilter = dateFilter !== '';

  if (!q && !hasStatusFilter && !hasDateFilter) {
    return {
      modules: [],
      incidents: [],
      records: [],
      totalCount: 0,
    };
  }

  // Modules only match when user enters a text query and no restrictive date/status filter is narrowing purely to records
  const modules: ModuleDefinition[] =
    q && !hasDateFilter && !hasStatusFilter
      ? MODULE_CATALOG.filter((mod) => {
          const text = [
            mod.title,
            mod.shortTitle,
            mod.description,
            ...mod.flowchartChain,
            ...mod.subFlows.map((sf) => `${sf.label} ${sf.flowPath}`),
          ]
            .join(' ')
            .toLowerCase();
          return (text + p2k3SearchAliases(text)).includes(q);
        }).slice(0, 6)
      : [];

  const matchedIncidents = incidents.filter((inc) => {
    if (hasDateFilter) {
      const occurredDate = inc.occurredAt.slice(0, 10);
      if (!occurredDate.startsWith(dateFilter)) return false;
    }
    if (hasStatusFilter) {
      const statusLower = statusFilter.toLowerCase();
      const matchesOverall = inc.overallStatus.toLowerCase() === statusLower;
      const matchesSeverity = inc.severity.toLowerCase() === statusLower;
      const matchesPending =
        statusLower === 'menunggu verifikasi' &&
        (inc.overallStatus !== 'Terverifikasi Lengkap' ||
          inc.verifications.some((v) => v.status === 'Menunggu'));
      const matchesDone = statusLower === 'selesai' && inc.overallStatus === 'Terverifikasi Lengkap';
      if (!matchesOverall && !matchesSeverity && !matchesPending && !matchesDone) return false;
    }
    if (q) {
      const haystack = [
        inc.code,
        inc.title,
        inc.category,
        inc.severity,
        inc.location,
        inc.unitPelapor,
        inc.reporterName,
        inc.reporterRole,
        inc.affectedPerson ?? '',
        inc.overallStatus,
        inc.occurredAt.slice(0, 10),
        inc.description,
        ...inc.verifications.map((v) => `${v.unit} ${v.status} ${v.verifiedBy ?? ''}`),
      ]
        .join(' ')
        .toLowerCase();
      if (!(haystack + p2k3SearchAliases(haystack)).includes(q)) return false;
    }
    return true;
  });

  const matchedRecords = records.filter((rec) => {
    if (hasDateFilter) {
      const matchesDate = rec.date.startsWith(dateFilter) || (rec.dueDate?.startsWith(dateFilter) ?? false);
      if (!matchesDate) return false;
    }
    if (hasStatusFilter) {
      if (rec.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
    }
    if (q) {
      const haystack = [
        rec.code,
        rec.title,
        rec.subCategory,
        rec.flowDetail ?? '',
        rec.location,
        rec.date,
        rec.dueDate ?? '',
        rec.status,
        rec.riskLevel ?? '',
        rec.pic,
        rec.createdBy,
        rec.verifiedBy ?? '',
        rec.assigneeUnit ?? '',
        rec.documentRef ?? '',
        rec.rcaSummary ?? '',
        rec.notes ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!(haystack + p2k3SearchAliases(haystack)).includes(q)) return false;
    }
    return true;
  });

  const sortedIncidents = [...matchedIncidents].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const sortedRecords = [...matchedRecords].sort((a, b) => b.date.localeCompare(a.date));

  return {
    modules,
    incidents: sortedIncidents.slice(0, 8),
    records: sortedRecords.slice(0, 10),
    totalCount: modules.length + sortedIncidents.length + sortedRecords.length,
  };
}
