import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  HeartPulse,
  Layers,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  GHS_PICTOGRAM_META,
  OFFICIAL_B3_UNIT_LIST,
  canonicalizeB3MaterialName,
  isB3InventoryRecord,
} from '../data/inventoryConfig';
import type { GhsPictogramKey, HseRecord } from '../types/hse';
import type { ThemeMode } from '../utils/theme';
import { YearMonthFilter, useYearMonthFilter } from './YearMonthFilter';

interface B3MaterialLocationExplorerProps {
  theme: ThemeMode;
  records: HseRecord[];
  onStartChecklistForItem: (inventoryRecord: HseRecord) => void;
}

type ExplorerViewMode = 'by_material' | 'by_location';

interface MaterialDistributionGroup {
  key: string;
  name: string;
  activeIngredient: string;
  usage: string;
  hazardClass: string;
  hazardProperties: string;
  physicalForm: string;
  ghsPictograms: GhsPictogramKey[];
  ppeRequirements: string;
  firstAidMeasures: string;
  locations: {
    record: HseRecord;
    unitName: string;
    stockQty: number;
    stockUnit: string;
    storageContainer: string;
    msdsStatus: string;
    labelStatus: string;
    assetCode: string;
  }[];
  uniqueUnits: string[];
  msdsOkCount: number;
}

interface LocationDistributionGroup {
  unitName: string;
  orderIndex: number;
  items: {
    record: HseRecord;
    materialName: string;
    activeIngredient: string;
    stockQty: number;
    stockUnit: string;
    hazardClass: string;
    ghsPictograms: GhsPictogramKey[];
    physicalForm: string;
    msdsStatus: string;
    labelStatus: string;
  }[];
  uniqueGhs: GhsPictogramKey[];
  msdsOkCount: number;
}

const GHS_BADGE_COLORS: Record<GhsPictogramKey, string> = {
  flame: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
  corrosion: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  exclamation: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
  skull: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  health: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
  environment: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  gas_cylinder: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  oxidizer: 'bg-yellow-50 text-yellow-800 border-yellow-200 dark:bg-yellow-950/50 dark:text-yellow-300 dark:border-yellow-800',
  none: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

function normalizeMaterialKey(name: string): string {
  return canonicalizeB3MaterialName(name).trim().replace(/\s+/g, ' ').toLowerCase();
}

export function B3MaterialLocationExplorer({
  theme,
  records,
  onStartChecklistForItem,
}: B3MaterialLocationExplorerProps) {
  const isDark = theme === 'dark';
  const [viewMode, setViewMode] = useState<ExplorerViewMode>('by_material');
  const [searchQuery, setSearchQuery] = useState('');
  const [ghsFilter, setGhsFilter] = useState<string>('ALL');
  const [formFilter, setFormFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'count_desc' | 'name_asc'>('count_desc');
  const [selectedMaterialKey, setSelectedMaterialKey] = useState<string | null>(null);
  const [selectedUnitName, setSelectedUnitName] = useState<string | null>(null);

  const b3Records = useMemo(() => records.filter(isB3InventoryRecord), [records]);

  // Saringan Tahun+Bulan atas data inventaris B3 (tanggal pencatatan
  // data); katalog per bahan dan per lokasi dibangun dari hasilnya.
  const ym = useYearMonthFilter(b3Records, (rec) => rec.date || rec.createdAt);

  const unitOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    OFFICIAL_B3_UNIT_LIST.forEach((u, idx) => map.set(u, idx));
    return map;
  }, []);

  // Build Material -> Locations catalog
  const materialGroups = useMemo<MaterialDistributionGroup[]>(() => {
    const grouped = new Map<string, MaterialDistributionGroup>();

    for (const rec of ym.filtered) {
      const inv = rec.inventoryData;
      const rawName = canonicalizeB3MaterialName(
        (inv?.itemName || rec.title || 'Bahan B3').trim()
      );
      const key = normalizeMaterialKey(rawName);
      const unitName = (inv?.unitLocation || rec.location || 'Unit RS').trim();
      const ghsList: GhsPictogramKey[] =
        inv?.ghsPictograms && inv.ghsPictograms.length > 0 ? inv.ghsPictograms : ['none'];
      const msdsStatus = inv?.msdsStatus || 'Tersedia & Mutakhir';
      const labelStatus = inv?.labelStatus || 'Lengkap';

      const locEntry = {
        record: rec,
        unitName,
        stockQty: inv?.stockQty ?? rec.numericValue ?? 1,
        stockUnit: inv?.stockUnit || rec.numericUnit || 'Botol',
        storageContainer: inv?.storageContainer || 'Lemari / Rak B3 Unit',
        msdsStatus,
        labelStatus,
        assetCode: inv?.assetCode || rec.code,
      };

      const existing = grouped.get(key);
      if (!existing) {
        grouped.set(key, {
          key,
          name: rawName,
          activeIngredient: inv?.activeIngredient || '-',
          usage: inv?.usage || '-',
          hazardClass: inv?.hazardClass || 'Bahan B3',
          hazardProperties: inv?.hazardProperties || '-',
          physicalForm: inv?.physicalForm || 'Cair',
          ghsPictograms: [...ghsList],
          ppeRequirements: inv?.ppeRequirements || '-',
          firstAidMeasures: inv?.firstAidMeasures || '-',
          locations: [locEntry],
          uniqueUnits: [unitName],
          msdsOkCount: msdsStatus === 'Tersedia & Mutakhir' ? 1 : 0,
        });
      } else {
        existing.locations.push(locEntry);
        if (!existing.uniqueUnits.includes(unitName)) {
          existing.uniqueUnits.push(unitName);
        }
        if (msdsStatus === 'Tersedia & Mutakhir') {
          existing.msdsOkCount += 1;
        }
        ghsList.forEach((g) => {
          if (g !== 'none' && !existing.ghsPictograms.includes(g)) {
            existing.ghsPictograms = existing.ghsPictograms.filter((x) => x !== 'none');
            existing.ghsPictograms.push(g);
          }
        });
      }
    }

    // Sort locations inside each material by official hospital unit order
    const list = Array.from(grouped.values());
    list.forEach((m) => {
      m.locations.sort((a, b) => {
        const oa = unitOrderMap.get(a.unitName) ?? 999;
        const ob = unitOrderMap.get(b.unitName) ?? 999;
        if (oa !== ob) return oa - ob;
        return a.unitName.localeCompare(b.unitName, 'id-ID');
      });
    });

    return list;
  }, [ym.filtered, unitOrderMap]);

  // Build Location -> Materials catalog
  const locationGroups = useMemo<LocationDistributionGroup[]>(() => {
    const grouped = new Map<string, LocationDistributionGroup>();

    for (const rec of ym.filtered) {
      const inv = rec.inventoryData;
      const unitName = (inv?.unitLocation || rec.location || 'Unit RS').trim();
      const ghsList: GhsPictogramKey[] =
        inv?.ghsPictograms && inv.ghsPictograms.length > 0 ? inv.ghsPictograms : ['none'];
      const msdsStatus = inv?.msdsStatus || 'Tersedia & Mutakhir';

      const itemEntry = {
        record: rec,
        materialName: canonicalizeB3MaterialName(
          (inv?.itemName || rec.title || 'Bahan B3').trim()
        ),
        activeIngredient: inv?.activeIngredient || '-',
        stockQty: inv?.stockQty ?? rec.numericValue ?? 1,
        stockUnit: inv?.stockUnit || rec.numericUnit || 'Botol',
        hazardClass: inv?.hazardClass || 'Bahan B3',
        ghsPictograms: ghsList,
        physicalForm: inv?.physicalForm || 'Cair',
        msdsStatus,
        labelStatus: inv?.labelStatus || 'Lengkap',
      };

      const existing = grouped.get(unitName);
      if (!existing) {
        grouped.set(unitName, {
          unitName,
          orderIndex: unitOrderMap.get(unitName) ?? 999,
          items: [itemEntry],
          uniqueGhs: ghsList.filter((g) => g !== 'none'),
          msdsOkCount: msdsStatus === 'Tersedia & Mutakhir' ? 1 : 0,
        });
      } else {
        existing.items.push(itemEntry);
        if (msdsStatus === 'Tersedia & Mutakhir') existing.msdsOkCount += 1;
        ghsList.forEach((g) => {
          if (g !== 'none' && !existing.uniqueGhs.includes(g)) {
            existing.uniqueGhs.push(g);
          }
        });
      }
    }

    return Array.from(grouped.values()).sort((a, b) => {
      if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
      return a.unitName.localeCompare(b.unitName, 'id-ID');
    });
  }, [ym.filtered, unitOrderMap]);

  // Available GHS hazard filters from actual data
  const availableGhsKeys = useMemo(() => {
    const counts = new Map<GhsPictogramKey, number>();
    materialGroups.forEach((m) => {
      m.ghsPictograms.forEach((g) => {
        counts.set(g, (counts.get(g) ?? 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .filter(([k]) => k !== 'none')
      .sort((a, b) => b[1] - a[1]);
  }, [materialGroups]);

  // Filtered Materials
  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    const result = materialGroups.filter((m) => {
      if (ghsFilter !== 'ALL' && !m.ghsPictograms.includes(ghsFilter as GhsPictogramKey)) {
        return false;
      }
      if (formFilter !== 'ALL' && m.physicalForm !== formFilter) {
        return false;
      }
      if (tokens.length > 0) {
        const haystack = [
          m.name,
          m.activeIngredient,
          m.usage,
          m.hazardClass,
          m.hazardProperties,
          ...m.uniqueUnits,
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }
      return true;
    });

    return result.sort((a, b) => {
      if (sortBy === 'count_desc') {
        if (b.locations.length !== a.locations.length) {
          return b.locations.length - a.locations.length;
        }
      }
      return a.name.localeCompare(b.name, 'id-ID');
    });
  }, [materialGroups, searchQuery, ghsFilter, formFilter, sortBy]);

  // Filtered Locations
  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

    const result = locationGroups.filter((loc) => {
      const matchingItems = loc.items.filter((it) => {
        if (ghsFilter !== 'ALL' && !it.ghsPictograms.includes(ghsFilter as GhsPictogramKey)) {
          return false;
        }
        if (formFilter !== 'ALL' && it.physicalForm !== formFilter) {
          return false;
        }
        return true;
      });
      if (matchingItems.length === 0) return false;

      if (tokens.length > 0) {
        const haystack = [
          loc.unitName,
          ...matchingItems.map((it) => `${it.materialName} ${it.activeIngredient} ${it.hazardClass}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every((t) => haystack.includes(t))) return false;
      }
      return true;
    });

    return result.sort((a, b) => {
      if (sortBy === 'count_desc') {
        if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      }
      if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
      return a.unitName.localeCompare(b.unitName, 'id-ID');
    });
  }, [locationGroups, searchQuery, ghsFilter, formFilter, sortBy]);

  const activeMaterial = useMemo(() => {
    if (filteredMaterials.length === 0) return null;
    if (selectedMaterialKey) {
      const found = filteredMaterials.find((m) => m.key === selectedMaterialKey);
      if (found) return found;
    }
    return filteredMaterials[0];
  }, [filteredMaterials, selectedMaterialKey]);

  const activeLocation = useMemo(() => {
    if (filteredLocations.length === 0) return null;
    if (selectedUnitName) {
      const found = filteredLocations.find((l) => l.unitName === selectedUnitName);
      if (found) return found;
    }
    return filteredLocations[0];
  }, [filteredLocations, selectedUnitName]);

  const msdsCompliancePct = useMemo(() => {
    if (ym.filtered.length === 0) return 100;
    const ok = ym.filtered.filter(
      (r) => (r.inventoryData?.msdsStatus || 'Tersedia & Mutakhir') === 'Tersedia & Mutakhir'
    ).length;
    return Math.round((ok / ym.filtered.length) * 100);
  }, [ym.filtered]);

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    ghsFilter !== 'ALL' ||
    formFilter !== 'ALL' ||
    ym.year !== 'SEMUA' ||
    ym.month !== 'SEMUA';

  return (
    <div className="space-y-4">
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Jenis Bahan B3 Unik
            </span>
            <FlaskConical className="w-4 h-4 text-[#0054A6] dark:text-sky-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {materialGroups.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Bahan kimia terdata di MHKN
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Unit / Lokasi Penyimpanan
            </span>
            <Building2 className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {locationGroups.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Ruangan / lantai menyimpan B3
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Total Titik Sebaran
            </span>
            <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {ym.filtered.length}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Total item stok lintas unit
          </p>
        </div>

        <div className="bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Ketersediaan MSDS
            </span>
            <ShieldCheck className="w-4 h-4 text-[#00A651] dark:text-emerald-400" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#00A651] dark:text-emerald-400 mt-1 tabular-nums">
            {msdsCompliancePct}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            MSDS tersedia &amp; mutakhir
          </p>
        </div>
      </div>

      {/* Mode Switcher + Search & Filter Toolbar */}
      <div className="bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* 2 Flexible Modes */}
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('by_material')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'by_material'
                  ? 'bg-[#0054A6] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Per Bahan B3 (Ada di Mana Saja?)</span>
              <span className="font-mono text-[10px] opacity-90">({filteredMaterials.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('by_location')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'by_location'
                  ? 'bg-[#00A651] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Per Unit / Lokasi (Menyimpan Apa Saja?)</span>
              <span className="font-mono text-[10px] opacity-90">({filteredLocations.length})</span>
            </button>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-wrap items-center gap-2 flex-1 lg:max-w-xl justify-end">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  viewMode === 'by_material'
                    ? 'Cari nama bahan, kandungan aktif, atau lokasi...'
                    : 'Cari nama unit/ruangan atau bahan B3...'
                }
                className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0054A6]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={formFilter}
              onChange={(e) => setFormFilter(e.target.value)}
              aria-label="Filter wujud bahan"
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="ALL">Semua Wujud</option>
              <option value="Cair">Cair</option>
              <option value="Padat">Padat</option>
              <option value="Gas">Gas</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'count_desc' | 'name_asc')}
              aria-label="Urutkan daftar"
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="count_desc">
                {viewMode === 'by_material' ? 'Terbanyak Lokasinya' : 'Terbanyak Bahannya'}
              </option>
              <option value="name_asc">Urut A → Z</option>
            </select>
          </div>
        </div>

        {/* Saringan Tahun + Bulan */}
        <YearMonthFilter
          idPrefix="b3-material-lokasi"
          year={ym.year}
          month={ym.month}
          onYearChange={ym.setYear}
          onMonthChange={ym.setMonth}
          years={ym.years}
          yearCounts={ym.yearCounts}
          totalCount={ym.totalCount}
          shownCount={ym.shownCount}
          countNoun="data"
        />

        {/* GHS Hazard Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Sifat Bahaya GHS:
          </span>
          <button
            type="button"
            onClick={() => setGhsFilter('ALL')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
              ghsFilter === 'ALL'
                ? 'bg-[#0054A6] text-white border-[#0054A6]'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
            }`}
          >
            Semua ({materialGroups.length})
          </button>
          {availableGhsKeys.map(([key, count]) => {
            const meta = GHS_PICTOGRAM_META[key];
            const active = ghsFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setGhsFilter(active ? 'ALL' : key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0054A6] text-white border-[#0054A6]'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0054A6]/50'
                }`}
              >
                {meta?.shortLabel || key} ({count})
              </button>
            );
          })}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGhsFilter('ALL');
                setFormFilter('ALL');
                ym.setYear('SEMUA');
                ym.setMonth('SEMUA');
              }}
              className="ml-auto text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {/* VIEW 1: PER BAHAN B3 -> SEBARAN LOKASI DI RUMAH SAKIT */}
      {viewMode === 'by_material' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Master List: Unique Chemicals */}
          <div className="lg:col-span-5 bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-900/60">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Daftar Bahan B3 ({filteredMaterials.length})
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Klik bahan untuk melihat lokasi
              </span>
            </div>

            <div className="max-h-[580px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredMaterials.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Tidak ada bahan B3 yang cocok dengan filter saat ini.
                </div>
              ) : (
                filteredMaterials.map((mat) => {
                  const isSelected = activeMaterial?.key === mat.key;
                  return (
                    <button
                      key={mat.key}
                      type="button"
                      onClick={() => setSelectedMaterialKey(mat.key)}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EFF6FC] dark:bg-sky-950/50 border-l-4 border-l-[#0054A6]'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border-l-4 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                            {mat.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {mat.activeIngredient !== '-' ? mat.activeIngredient : mat.usage}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                            isSelected
                              ? 'bg-[#0054A6] text-white'
                              : 'bg-[#0054A6]/10 dark:bg-sky-500/20 text-[#0054A6] dark:text-sky-300'
                          }`}
                        >
                          {mat.uniqueUnits.length} lokasi
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {mat.physicalForm}
                        </span>
                        {mat.ghsPictograms.slice(0, 3).map((g) => (
                          <span
                            key={g}
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${GHS_BADGE_COLORS[g]}`}
                          >
                            {GHS_PICTOGRAM_META[g]?.shortLabel || g}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Detail Panel: Where This Chemical Is Located */}
          <div className="lg:col-span-7 bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
            {!activeMaterial ? (
              <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Pilih salah satu bahan B3 di sebelah kiri untuk melihat sebaran lokasinya di rumah sakit.
              </div>
            ) : (
              <div>
                {/* Material Profile Header */}
                <div className="px-5 py-4 bg-gradient-to-r from-[#00356B] via-[#0054A6] to-[#007A48] text-white">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                        Profil &amp; Sebaran Bahan B3 · MHKN
                      </p>
                      <h3 className="font-display font-bold text-lg text-white mt-0.5">
                        {activeMaterial.name}
                      </h3>
                      <p className="text-xs text-sky-100 mt-1">
                        Kandungan Aktif: <strong className="text-white">{activeMaterial.activeIngredient}</strong>
                      </p>
                    </div>
                    <div className="bg-white/15 backdrop-blur-xs border border-white/25 rounded-xl px-3 py-2 text-right shrink-0">
                      <p className="text-[10px] uppercase tracking-wider text-sky-100">Terdapat di</p>
                      <p className="font-mono text-xl font-bold leading-tight tabular-nums">
                        {activeMaterial.uniqueUnits.length} Unit
                      </p>
                    </div>
                  </div>
                </div>

                {/* Key Hazard & Safety Metadata */}
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div
                      className={`rounded-lg border p-3 ${
                        isDark
                          ? 'bg-slate-900/60 border-slate-800'
                          : 'bg-slate-50/80 border-slate-200/80'
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Kegunaan &amp; Wujud
                      </p>
                      <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1">
                        {activeMaterial.usage} ({activeMaterial.physicalForm})
                      </p>
                    </div>

                    <div
                      className={`rounded-lg border p-3 ${
                        isDark
                          ? 'bg-slate-900/60 border-slate-800'
                          : 'bg-slate-50/80 border-slate-200/80'
                      }`}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Sifat Bahaya &amp; Label GHS
                      </p>
                      <p className="font-semibold text-slate-800 dark:text-slate-100 mt-1">
                        {activeMaterial.hazardProperties}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {activeMaterial.ghsPictograms.map((g) => (
                          <span
                            key={g}
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${GHS_BADGE_COLORS[g]}`}
                          >
                            {GHS_PICTOGRAM_META[g]?.code} · {GHS_PICTOGRAM_META[g]?.shortLabel}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* PPE & First Aid Compact Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/25 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#0054A6] dark:text-sky-400 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        APD Wajib
                      </p>
                      <p className="text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">
                        {activeMaterial.ppeRequirements}
                      </p>
                    </div>
                    <div className="rounded-lg border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/25 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1">
                        <HeartPulse className="w-3.5 h-3.5" />
                        Ringkasan P3K
                      </p>
                      <p className="text-slate-700 dark:text-slate-200 mt-1 leading-relaxed line-clamp-3">
                        {activeMaterial.firstAidMeasures}
                      </p>
                    </div>
                  </div>

                  {/* Locations Where This Material Exists */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#00A651]" />
                        <span>
                          Lokasi Penyimpanan &ldquo;{activeMaterial.name}&rdquo; ({activeMaterial.locations.length} Titik)
                        </span>
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-0.5">
                      {activeMaterial.locations.map((loc) => {
                        const msdsOk = loc.msdsStatus === 'Tersedia & Mutakhir';
                        return (
                          <div
                            key={loc.record.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/60 p-3 flex flex-col justify-between gap-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#0054A6] dark:text-sky-300 truncate">
                                  {loc.unitName}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                  {loc.storageContainer}
                                </p>
                              </div>
                              <span className="font-mono text-xs font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                                {loc.stockQty} {loc.stockUnit}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800">
                              <span
                                className={`text-[10px] font-semibold inline-flex items-center gap-1 ${
                                  msdsOk
                                    ? 'text-[#007A3D] dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {msdsOk ? (
                                  <CheckCircle2 className="w-3 h-3" />
                                ) : (
                                  <AlertTriangle className="w-3 h-3" />
                                )}
                                <span>MSDS: {msdsOk ? 'Tersedia' : loc.msdsStatus}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => onStartChecklistForItem(loc.record)}
                                className="text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ClipboardCheck className="w-3 h-3" />
                                <span>Ceklis</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: PER UNIT / LOKASI -> DAFTAR BAHAN B3 YANG TERSIMPAN */}
      {viewMode === 'by_location' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Master List: Hospital Units */}
          <div className="lg:col-span-4 bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-900/60">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Unit / Ruangan RS ({filteredLocations.length})
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Pilih unit</span>
            </div>

            <div className="max-h-[580px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLocations.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Tidak ada lokasi yang cocok dengan filter saat ini.
                </div>
              ) : (
                filteredLocations.map((loc) => {
                  const isSelected = activeLocation?.unitName === loc.unitName;
                  return (
                    <button
                      key={loc.unitName}
                      type="button"
                      onClick={() => setSelectedUnitName(loc.unitName)}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/35 border-l-4 border-l-[#00A651]'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border-l-4 border-l-transparent'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {loc.unitName}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                            isSelected
                              ? 'bg-[#00A651] text-white'
                              : 'bg-emerald-100/80 dark:bg-emerald-900/40 text-[#007A3D] dark:text-emerald-300'
                          }`}
                        >
                          {loc.items.length} bahan
                        </span>
                      </div>
                      {loc.uniqueGhs.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {loc.uniqueGhs.slice(0, 4).map((g) => (
                            <span
                              key={g}
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${GHS_BADGE_COLORS[g]}`}
                            >
                              {GHS_PICTOGRAM_META[g]?.shortLabel || g}
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Detail Panel: Chemicals Stored in Selected Unit */}
          <div className="lg:col-span-8 bg-white dark:bg-[#111C2E] border border-[#DCE7F3] dark:border-slate-800 rounded-xl overflow-hidden">
            {!activeLocation ? (
              <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Pilih salah satu unit di sebelah kiri untuk melihat daftar bahan B3 di ruangan tersebut.
              </div>
            ) : (
              <div>
                <div className="px-5 py-4 bg-gradient-to-r from-[#006B38] via-[#008C45] to-[#0054A6] text-white flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100">
                      Inventaris B3 Berdasarkan Unit / Ruangan
                    </p>
                    <h3 className="font-display font-bold text-lg text-white mt-0.5">
                      {activeLocation.unitName}
                    </h3>
                  </div>
                  <div className="bg-white/15 border border-white/25 rounded-xl px-3 py-1.5 text-right">
                    <p className="text-[10px] text-emerald-100 uppercase">Total Bahan</p>
                    <p className="font-mono text-lg font-bold tabular-nums">
                      {activeLocation.items.length} Jenis
                    </p>
                  </div>
                </div>

                <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto">
                  {activeLocation.items.map((it) => {
                    const msdsOk = it.msdsStatus === 'Tersedia & Mutakhir';
                    return (
                      <div
                        key={it.record.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMaterialKey(normalizeMaterialKey(it.materialName));
                                setViewMode('by_material');
                              }}
                              className="text-left text-xs font-bold text-slate-900 dark:text-white hover:text-[#0054A6] dark:hover:text-sky-400 cursor-pointer leading-snug"
                              title="Klik untuk melihat semua lokasi lain yang menyimpan bahan ini"
                            >
                              {it.materialName}
                            </button>
                            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 shrink-0 tabular-nums">
                              {it.stockQty} {it.stockUnit}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                            {it.activeIngredient}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1">
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {it.physicalForm}
                            </span>
                            {it.ghsPictograms.map((g) => (
                              <span
                                key={g}
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${GHS_BADGE_COLORS[g]}`}
                              >
                                {GHS_PICTOGRAM_META[g]?.shortLabel || g}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
                          <span
                            className={`font-semibold inline-flex items-center gap-1 ${
                              msdsOk
                                ? 'text-[#007A3D] dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {msdsOk ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            )}
                            <span>{msdsOk ? 'MSDS Mutakhir' : it.msdsStatus}</span>
                          </span>
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMaterialKey(normalizeMaterialKey(it.materialName));
                                setViewMode('by_material');
                              }}
                              className="font-semibold text-[#00A651] dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              Lihat Sebaran →
                            </button>
                            <button
                              type="button"
                              onClick={() => onStartChecklistForItem(it.record)}
                              className="font-semibold text-[#0054A6] dark:text-sky-400 hover:underline cursor-pointer"
                            >
                              Ceklis
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
