import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Calendar, FileText, Layers, Search, X } from 'lucide-react';
import { MODULE_MAP } from '../data/flowchartCatalog';
import { displayRecordReportTitle } from '../data/workSafetyConfig';
import type { HseRecord, IncidentReport, ModuleId } from '../types/hse';
import { runGlobalSearch } from '../utils/globalSearch';

interface GlobalSearchBarProps {
  records: HseRecord[];
  incidents: IncidentReport[];
  onSelectModule: (moduleId: ModuleId) => void;
  onSelectIncident: (incidentId: string) => void;
  onSelectRecord: (moduleId: ModuleId, recordId: string) => void;
}

const STATUS_OPTIONS = [
  'SEMUA',
  'Menunggu Verifikasi',
  'Perlu Tindak Lanjut',
  'Terlambat',
  'Dalam Proses',
  'Sesuai',
  'Selesai',
];

export function GlobalSearchBar({
  records,
  incidents,
  onSelectModule,
  onSelectIncident,
  onSelectRecord,
}: GlobalSearchBarProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('SEMUA');
  const [dateFilter, setDateFilter] = useState('');
  const [open, setOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const hasActiveFilters = query.trim() !== '' || statusFilter !== 'SEMUA' || dateFilter !== '';

  const results = useMemo(
    () => runGlobalSearch(records, incidents, { query, statusFilter, dateFilter }),
    [records, incidents, query, statusFilter, dateFilter]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const clearAll = () => {
    setQuery('');
    setStatusFilter('SEMUA');
    setDateFilter('');
  };

  const renderPanelContent = (embedded = false) => (
    <div
      className={
        embedded
          ? 'bg-transparent overflow-hidden'
          : 'ios-glass-modal overflow-hidden'
      }
    >
      {/* Filter Controls Row: Status & Date */}
      <div className="p-2.5 bg-white/45 dark:bg-slate-900/45 border-b border-white/50 dark:border-white/10 flex flex-wrap sm:flex-nowrap items-center gap-2">
        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
          <span>Status:</span>
          <select
            aria-label="Filter status pencarian global"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-normal text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
          >
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st === 'SEMUA' ? 'Semua Status' : st}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
          <Calendar className="w-3 h-3 text-slate-500 dark:text-slate-400" />
          <span>Tanggal:</span>
          <input
            aria-label="Filter tanggal pencarian global"
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-normal font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0054A6]"
          />
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="ml-auto text-xs font-medium text-[#0054A6] dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {/* Results Body */}
      <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {!hasActiveFilters ? (
          <div className="p-4 text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <p className="font-medium text-slate-700 dark:text-slate-200">
              Pencarian Cepat HSE MHKN (Mayapada Hospital Kuningan)
            </p>
            <p>
              Cari berdasarkan kata kunci modul (
              <span className="font-mono text-slate-700 dark:text-slate-200">PCRA</span>,{' '}
              <span className="font-mono text-slate-700 dark:text-slate-200">APAR</span>,{' '}
              <span className="font-mono text-slate-700 dark:text-slate-200">IPAL</span>), nama staf/PIC (
              <span className="font-mono text-slate-700 dark:text-slate-200">Rina</span>,{' '}
              <span className="font-mono text-slate-700 dark:text-slate-200">Agus</span>), kode laporan, tanggal, atau
              status.
            </p>
          </div>
        ) : results.totalCount === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Tidak ditemukan hasil untuk pencarian saat ini. Coba kata kunci lain atau ubah filter tanggal/status.
          </div>
        ) : (
          <>
            {results.modules.length > 0 && (
              <div className="p-2">
                <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Modul HSE ({results.modules.length})</span>
                </p>
                <div className="space-y-0.5">
                  {results.modules.map((mod) => (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        onSelectModule(mod.id);
                        setOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{mod.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {mod.flowchartChain.join(' → ')}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.incidents.length > 0 && (
              <div className="p-2">
                <p className="px-2.5 py-1 text-[11px] font-semibold text-[#0054A6] dark:text-sky-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Laporan Insiden KAK &amp; PAK ({results.incidents.length})</span>
                </p>
                <div className="space-y-0.5">
                  {results.incidents.map((inc) => (
                    <button
                      key={inc.id}
                      type="button"
                      onClick={() => {
                        onSelectIncident(inc.id);
                        setOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{inc.code}</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {inc.occurredAt.slice(0, 10)}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {inc.reportTitle || inc.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Pelapor: {inc.reporterName} · {inc.location} · {inc.overallStatus}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {results.records.length > 0 && (
              <div className="p-2">
                <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>Data HSE &amp; Catatan Staf/PIC ({results.records.length})</span>
                </p>
                <div className="space-y-0.5">
                  {results.records.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        onSelectRecord(rec.moduleId, rec.id);
                        setOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {rec.code} · {MODULE_MAP[rec.moduleId]?.title}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">{rec.date}</span>
                      </div>
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate mt-0.5">
                        {displayRecordReportTitle(rec)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        PIC: {rec.pic} · {rec.location} · {rec.status}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative shrink-0 md:flex-1 md:max-w-md flex justify-end md:justify-start">
      {/* Desktop Inline Search Input */}
      <div className="hidden md:flex items-center relative w-full">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          role="searchbox"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Cari insiden, staf/PIC, modul, tanggal..."
          aria-label="Pencarian global portal HSE"
          className="w-full h-10 pl-9 pr-14 ios-glass-input text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
        />
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={clearAll}
            aria-label="Bersihkan pencarian global"
            className="absolute right-2 p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="absolute right-2.5 font-mono text-[10px] text-slate-400 pointer-events-none">Ctrl K</span>
        )}
      </div>

      {/* Mobile Compact Search Trigger */}
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setTimeout(() => inputRef.current?.focus(), 20);
        }}
        aria-label="Buka pencarian global HSE"
        className="md:hidden min-h-[40px] min-w-[40px] rounded-[12px] border border-white/60 dark:border-white/15 bg-white/70 dark:bg-white/[0.08] hover:bg-white/95 dark:hover:bg-white/[0.14] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer ios-spring"
      >
        <Search className="w-4 h-4" />
      </button>

      {/* Desktop Popover */}
      {open && (
        <div className="hidden md:block absolute top-12 left-0 z-50 w-[500px] max-w-[calc(100vw-2rem)]">
          {renderPanelContent()}
        </div>
      )}

      {/* Mobile Search Overlay */}
      {open && (
        <div className="md:hidden fixed inset-x-0 top-15 z-50 px-3 pt-2 pb-4 bg-slate-950/35 backdrop-blur-md">
          <div className="ios-glass-modal overflow-hidden">
            <div className="p-2.5 border-b border-white/50 dark:border-white/10 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0 ml-1" />
              <input
                type="text"
                role="searchbox"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari insiden, staf/PIC, modul..."
                aria-label="Pencarian global mobile"
                className="flex-1 h-9 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup pencarian"
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderPanelContent(true)}
          </div>
        </div>
      )}
    </div>
  );
}
