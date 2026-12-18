import {
  DEFAULT_B3_SIGNATORY_NAME,
  DEFAULT_B3_SIGNATORY_ROLE,
  DEFAULT_B3_TRANSPORTER,
  addDaysIso,
  formatIsoToB3ShortDate,
  formatIsoToJakartaDate,
  formatTonId,
} from '../data/b3WasteLogbookSeed';
import type { B3WasteLogbookEntry } from '../types/hse';
import { buildB3SheetLayout, type B3MonthSlot } from '../utils/b3WasteExcelExport';
import {
  formatHseParafDate,
  hasHseParaf,
  hseParafSignerLabel,
} from '../utils/hseLogbookParaf';

interface B3WasteOfficialSheetProps {
  slot: B3MonthSlot;
  entries: B3WasteLogbookEntry[];
  transporter?: string;
  signDateIso?: string;
  signatoryName?: string;
  signatoryRole?: string;
}

/**
 * Exact HTML/Print mirror of the official MHKN Excel sheet:
 * "LOGBOOK NERACA LIMBAH BAHAN BERBAHAYA DAN BERACUN - MAYAPADA HOSPITAL KUNINGAN"
 * (matching Screenshots 127, 128, and 129).
 */
export function B3WasteOfficialSheet({
  slot,
  entries,
  transporter = DEFAULT_B3_TRANSPORTER,
  signDateIso = new Date().toISOString().slice(0, 10),
  signatoryName = DEFAULT_B3_SIGNATORY_NAME,
  signatoryRole = DEFAULT_B3_SIGNATORY_ROLE,
}: B3WasteOfficialSheetProps) {
  const layoutRows = buildB3SheetLayout(entries);

  return (
    <div
      className="bg-white text-black px-5 py-4"
      style={{
        fontFamily: 'Calibri, Arial, Helvetica, sans-serif',
        fontSize: '10.5px',
        lineHeight: 1.25,
        minWidth: '1400px',
      }}
    >
      {/* Title Block */}
      <div className="text-center font-bold text-[12px] leading-snug tracking-tight">
        <div>LOGBOOK NERACA LIMBAH BAHAN BERBAHAYA DAN BERACUN</div>
        <div>MAYAPADA HOSPITAL KUNINGAN</div>
      </div>

      {/* Metadata Block (Bulan / Tahun & Transporter) */}
      <div className="mt-3 mb-2.5 text-[10.5px] font-bold">
        <div className="flex">
          <div className="w-[140px]">Bulan / Tahun</div>
          <div>: {slot.headerPeriodText}</div>
        </div>
        <div className="flex mt-0.5">
          <div className="w-[140px]">Transporter</div>
          <div>: {transporter || DEFAULT_B3_TRANSPORTER}</div>
        </div>
      </div>

      {/* Official Table (with narrow blank white gap column I between Masuk & Keluar) */}
      <table
        className="w-full min-w-[1356px] print:min-w-0 border-collapse text-black"
        style={{ tableLayout: 'fixed', fontSize: '10px' }}
      >
        <colgroup>
          <col style={{ width: '36px' }} /> {/* B: No */}
          <col style={{ width: '108px' }} /> {/* C: Jenis Limbah */}
          <col style={{ width: '82px' }} /> {/* D: Tanggal Masuk */}
          <col style={{ width: '124px' }} /> {/* E: Sumber */}
          <col style={{ width: '86px' }} /> {/* F: Jumlah Masuk (Ton) */}
          <col style={{ width: '86px' }} /> {/* G: Total Masuk (Ton) */}
          <col style={{ width: '112px' }} /> {/* H: Maksimal Penyimpanan */}
          <col style={{ width: '12px' }} /> {/* I: Narrow white separator */}
          <col style={{ width: '82px' }} /> {/* J: Tanggal Keluar */}
          <col style={{ width: '86px' }} /> {/* K: Jumlah Keluar (Ton) */}
          <col style={{ width: '104px' }} /> {/* L: Tujuan Penyerahan */}
          <col style={{ width: '112px' }} /> {/* M: Nomor Manifest */}
          <col style={{ width: '74px' }} /> {/* N: Sisa */}
          <col style={{ width: '72px' }} /> {/* O: Keterangan */}
          <col style={{ width: '120px' }} /> {/* P: Paraf HSE (Nama — Jabatan) */}
          <col style={{ width: '60px' }} /> {/* Q: Tanggal Paraf HSE */}
        </colgroup>
        <thead>
          {/* Row 8: Group Headers */}
          <tr>
            <th
              colSpan={7}
              className="border border-black font-bold text-center py-1.5"
              style={{ backgroundColor: '#FFFF00', color: '#000000' }}
            >
              MASUKNYA LIMBAH B3 KE TPS
            </th>
            <th
              className="border-0 p-0"
              style={{ backgroundColor: '#FFFFFF' }}
              aria-hidden="true"
            />
            <th
              colSpan={4}
              className="border border-black font-bold text-center py-1.5"
              style={{ backgroundColor: '#C6E0B4', color: '#000000' }}
            >
              KELUARNYA LIMBAH B3 DARI TPS
            </th>
            <th
              className="border border-black font-bold text-center py-1.5"
              style={{ backgroundColor: '#C6E0B4', color: '#000000' }}
            >
              SISA
            </th>
            <th
              className="border border-black font-bold text-center py-1.5"
              style={{ backgroundColor: '#C6E0B4', color: '#000000' }}
            >
              KETERANGAN
            </th>
            <th
              colSpan={2}
              className="border border-black font-bold text-center py-1.5"
              style={{ backgroundColor: '#DDEBF7', color: '#000000' }}
            >
              PARAF HSE
            </th>
          </tr>

          {/* Row 9: Sub-Headers */}
          <tr>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              No
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Jenis Limbah B3 Masuk
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Tanggal Masuk Limbah B3
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Sumber Limbah B3
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Jumlah Limbah B3 Masuk (Ton)
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Total Limbah B3 Masuk (Ton)
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Maksimal Penyimpanan s/d tanggal :(t = 0 + 90 hari)
            </th>
            <th
              className="border-0 p-0"
              style={{ backgroundColor: '#FFFFFF' }}
              aria-hidden="true"
            />
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Tanggal Keluar Limbah
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Jumlah Limbah B3 Keluar (Ton)
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Tujuan Penyerahan
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Nomor Manifest
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Sisa Limbah B3 yang ada di TPS
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              &nbsp;
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Paraf HSE (Nama — Jabatan)
            </th>
            <th className="border border-black bg-white text-black font-bold text-center px-1 py-2">
              Tanggal Paraf HSE
            </th>
          </tr>
        </thead>
        <tbody>
          {layoutRows.length === 0 ? (
            Array.from({ length: 8 }).map((_, idx) => (
              <tr key={`empty-${idx}`}>
                <td className="border border-black h-5 text-center">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border-0 p-0 bg-white" />
                <td
                  className="border border-black h-5"
                  style={{ backgroundColor: '#E2EFDA' }}
                >
                  &nbsp;
                </td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
                <td className="border border-black h-5">&nbsp;</td>
              </tr>
            ))
          ) : (
            layoutRows.map((lr) => {
              const maxIso =
                lr.entry.maksSimpanTanggal ||
                addDaysIso(lr.entry.tanggalMasuk, lr.entry.maksSimpanHari || 2);
              return (
                <tr key={lr.entry.id}>
                  <td className="border border-black px-1 py-0.5 text-center align-middle">
                    {lr.seqNo}
                  </td>
                  <td className="border border-black px-1 py-0.5 text-center align-middle break-words">
                    {lr.entry.jenisLimbah}
                  </td>

                  {lr.dateStorageSpan > 0 && (
                    <td
                      rowSpan={lr.dateStorageSpan}
                      className="border border-black px-1 py-0.5 text-center align-middle whitespace-nowrap"
                    >
                      {formatIsoToB3ShortDate(lr.entry.tanggalMasuk)}
                    </td>
                  )}

                  <td className="border border-black px-1 py-0.5 text-center align-middle break-words">
                    {lr.entry.sumberLimbah}
                  </td>
                  <td className="border border-black px-1.5 py-0.5 text-right align-middle tabular-nums">
                    {formatTonId(lr.entry.jumlahTon, true)}
                  </td>

                  {lr.jenisGroupSpan > 0 && (
                    <td
                      rowSpan={lr.jenisGroupSpan}
                      className="border border-black px-1 py-0.5 text-center align-middle tabular-nums"
                    >
                      {formatTonId(lr.jenisGroupTotalTon, true)}
                    </td>
                  )}

                  {lr.dateStorageSpan > 0 && (
                    <td
                      rowSpan={lr.dateStorageSpan}
                      className="border border-black px-1 py-0.5 text-center align-middle whitespace-nowrap"
                    >
                      {formatIsoToB3ShortDate(maxIso)}
                    </td>
                  )}

                  {/* Narrow white spacer col I */}
                  <td className="border-0 p-0 bg-white" />

                  {lr.pickupSpan > 0 && (
                    <>
                      <td
                        rowSpan={lr.pickupSpan}
                        className="border border-black px-1 py-0.5 text-center align-middle whitespace-nowrap"
                        style={{ backgroundColor: '#E2EFDA' }}
                      >
                        {lr.pickupTanggalKeluar
                          ? formatIsoToB3ShortDate(lr.pickupTanggalKeluar)
                          : ''}
                      </td>
                      <td
                        rowSpan={lr.pickupSpan}
                        className="border border-black px-1 py-0.5 text-center align-middle tabular-nums"
                      >
                        {!lr.isPendingPickup ? formatTonId(lr.pickupTotalTon, true) : ''}
                      </td>
                      <td
                        rowSpan={lr.pickupSpan}
                        className="border border-black px-1 py-0.5 text-center align-middle break-words"
                      >
                        {lr.pickupTujuan}
                      </td>
                      <td
                        rowSpan={lr.pickupSpan}
                        className="border border-black px-1 py-0.5 text-center align-middle break-all"
                      >
                        {lr.pickupManifest}
                      </td>
                      <td
                        rowSpan={lr.pickupSpan}
                        className="border border-black px-1 py-0.5 text-center align-middle whitespace-nowrap"
                      >
                        {lr.pickupSisaLabel}
                      </td>
                      <td
                        rowSpan={lr.pickupSpan}
                        className="border border-black px-1 py-0.5 text-center align-middle break-words"
                      >
                        {lr.pickupKeterangan || (lr.isPendingPickup ? 'Di TPS B3' : '')}
                      </td>
                    </>
                  )}

                  <td className="border border-black px-1 py-0.5 text-center align-middle">
                    {hasHseParaf(lr.entry) ? (
                      <span className="inline-flex flex-col items-center gap-0.5">
                        {lr.entry.hseParaf &&
                          lr.entry.hseParaf.startsWith('data:image/') && (
                            <img
                              src={lr.entry.hseParaf}
                              alt={`Paraf HSE ${lr.entry.hseParafName || ''}`.trim()}
                              className="h-5 w-12 object-contain bg-white"
                            />
                          )}
                        <span className="break-words">{hseParafSignerLabel(lr.entry)}</span>
                      </span>
                    ) : (
                      'Belum diparaf HSE'
                    )}
                  </td>
                  <td className="border border-black px-1 py-0.5 text-center align-middle break-words">
                    {formatHseParafDate(lr.entry)}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      {/* Signature Footer matching Screenshot 129 */}
      <div className="mt-8 flex justify-end pr-24">
        <div className="text-center min-w-[230px]">
          <div>{formatIsoToJakartaDate(signDateIso)}</div>
          <div className="h-14" />
          <div className="underline">{signatoryName || DEFAULT_B3_SIGNATORY_NAME}</div>
          <div>{signatoryRole || DEFAULT_B3_SIGNATORY_ROLE}</div>
        </div>
      </div>
    </div>
  );
}
