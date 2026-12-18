import { forwardRef, useMemo } from 'react';
import { roundKg } from '../data/domesticWasteSeed';
import type { DomesticWasteEntry } from '../types/hse';
import {
  formatIsoToScreenshotDate,
  formatScreenshotNumber,
} from '../utils/domesticWasteExcelExport';
import { OFFICIAL_MAYAPADA_LOGO_URL } from './MayapadaLogo';
import {
  formatHseParafDate,
  hasHseParaf,
  hseParafSignerLabel,
} from '../utils/hseLogbookParaf';

interface DomesticWasteOfficialSheetProps {
  entries: DomesticWasteEntry[];
  namaPerusahaan: string;
  penanggungJawabTps: string;
  periodLabel: string; // e.g. "DESEMBER 2026" or "TRIWULAN 4 (OKTOBER - DESEMBER) 2026"
  logoUrl?: string | null;
  minBlankTrailingRows?: number;
  minTotalRows?: number;
}

/**
 * Exact white-paper HTML replica of "Formulir Pencatatan Harian Pengelolaan Sampah di TPS"
 * matching Screenshot (126).png & Screenshot (125).png verbatim for both live preview and PDF export.
 */
export const DomesticWasteOfficialSheet = forwardRef<
  HTMLDivElement,
  DomesticWasteOfficialSheetProps
>(function DomesticWasteOfficialSheet(
  {
    entries,
    namaPerusahaan,
    penanggungJawabTps,
    periodLabel,
    logoUrl,
    minBlankTrailingRows = 4,
    minTotalRows = 10,
  },
  ref
) {
  const sorted = useMemo(
    () =>
      [...entries].sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.no - b.no;
      }),
    [entries]
  );

  const totals = useMemo(() => {
    let kardus = 0;
    let botol = 0;
    let kertas = 0;
    let lainnya = 0;
    let residu = 0;
    let mudah = 0;
    let olahDU = 0;
    let olahRes = 0;
    let olahMT = 0;

    for (const e of sorted) {
      kardus += e.kardusKg ?? 0;
      botol += e.botolKg ?? 0;
      kertas += e.kertasKg ?? 0;
      lainnya += e.daurUlangLainnyaKg ?? 0;
      residu += e.residuKg ?? 0;
      mudah += e.mudahTeruraiKg ?? 0;
      olahDU += e.olahDaurUlangKg ?? 0;
      olahRes += e.olahResiduKg ?? 0;
      olahMT += e.olahMudahTeruraiKg ?? 0;
    }

    return {
      kardus: roundKg(kardus),
      botol: roundKg(botol),
      kertas: roundKg(kertas),
      lainnya: roundKg(lainnya),
      residu: roundKg(residu),
      mudah: roundKg(mudah),
      olahDU: roundKg(olahDU),
      olahRes: roundKg(olahRes),
      olahMT: roundKg(olahMT),
    };
  }, [sorted]);

  const totalGridRows = Math.max(minTotalRows, sorted.length + minBlankTrailingRows);
  const blankRowCount = Math.max(0, totalGridRows - sorted.length);
  const resolvedLogo = logoUrl || OFFICIAL_MAYAPADA_LOGO_URL;

  return (
    <div
      ref={ref}
      className="bg-white text-black p-4 sm:p-6 min-w-[1320px] print:min-w-0 font-[Calibri,'Segoe_UI',Arial,sans-serif]"
    >
      {/* Rows 1-2: Mayapada Hospital Logo (top-left) */}
      <div data-pdf-block="logo" className="mb-1">
        <img
          src={resolvedLogo}
          alt="Mayapada Hospital"
          referrerPolicy="no-referrer"
          className="h-11 w-auto max-w-[170px] object-contain"
        />
      </div>

      {/* Row 3: Official Centered Bold Title */}
      <div data-pdf-block="title" className="text-center mb-3">
        <h2 className="text-[16px] sm:text-[17px] font-bold text-black tracking-normal">
          Formulir Pencatatan Harian Pengelolaan Sampah di TPS
        </h2>
      </div>

      {/* Rows 5-7: Metadata Table matching Screenshot 126 verbatim */}
      <div data-pdf-block="meta" className="mb-3 text-[12px] text-black leading-snug">
        <table className="border-collapse">
          <tbody>
            <tr>
              <td className="pr-4 py-0.5 align-top whitespace-nowrap w-[165px]">
                Nama Perusahaan
              </td>
              <td className="py-0.5 align-top">
                :{namaPerusahaan.trim() ? ` ${namaPerusahaan.trim()}` : ''}
              </td>
            </tr>
            <tr>
              <td className="pr-4 py-0.5 align-top whitespace-nowrap">
                Penanggung Jawab TPS
              </td>
              <td className="py-0.5 align-top">
                :{penanggungJawabTps.trim() ? ` ${penanggungJawabTps.trim()}` : ''}
              </td>
            </tr>
            <tr>
              <td className="pr-4 py-0.5 align-top whitespace-nowrap">Bulan dan Tahun</td>
              <td className="py-0.5 align-top">: {periodLabel}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Rows 9-end: Exact Multi-Tier Black-Bordered Table matching Screenshots (126) & (125) */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[1280px] print:min-w-0 text-[11.5px] text-black bg-white">
          <colgroup>
            <col className="w-[34px]" />
            <col className="w-[106px]" />
            <col className="w-[126px]" />
            <col className="w-[68px]" />
            <col className="w-[68px]" />
            <col className="w-[68px]" />
            <col className="w-[82px]" />
            <col className="w-[74px]" />
            <col className="w-[80px]" />
            <col className="w-[96px]" />
            <col className="w-[16px]" />
            <col className="w-[98px]" />
            <col className="w-[74px]" />
            <col className="w-[80px]" />
            <col className="w-[110px]" />
            <col className="w-[70px]" />
          </colgroup>
          <thead>
            {/* Row 9 */}
            <tr>
              <th
                rowSpan={3}
                className="border border-black px-1 py-1.5 font-normal text-center align-top"
              >
                No
              </th>
              <th
                rowSpan={3}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Hari dan Tanggal
                <br />
                Masuk Sampah ke
                <br />
                TPS
              </th>
              <th
                rowSpan={3}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top"
              >
                Sumber Sampah
              </th>
              <th
                colSpan={7}
                className="border border-black px-2 py-1 font-bold text-center align-middle"
              >
                Sampah Masuk / di-angkut ke TPS
              </th>
              <th
                rowSpan={3}
                className="border-x border-black border-y-0 px-0.5 py-1 font-bold text-[10px] text-center align-top"
              >
                S
              </th>
              <th
                colSpan={3}
                className="border border-black px-2 py-1 font-bold text-center align-middle"
              >
                Pengolahan Sampah
              </th>
              <th
                colSpan={2}
                className="border border-black px-2 py-1 font-bold text-center align-middle"
              >
                Paraf HSE
              </th>
            </tr>

            {/* Row 10 */}
            <tr>
              <th
                colSpan={4}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-middle leading-tight"
              >
                Sampah Daur Ulang / Dapat digunakan Kembali
                <br />
                (Kg)
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Residu
                <br />
                (Kg)
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Mudah
                <br />
                Terurai (Kg)
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Nama &amp;
                <br />
                Paraf
                <br />
                Petugas
                <br />
                Pencatat
                <br />
                Sampah
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Sampah Daur
                <br />
                Ulang / Dapat
                <br />
                digunakan
                <br />
                Kembali (Kg)
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Residu (Kg)
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Mudah
                <br />
                Terurai (Kg)
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Nama — Jabatan
                <br />
                Penandatangan HSE
              </th>
              <th
                rowSpan={2}
                className="border border-black px-1.5 py-1.5 font-normal text-center align-top leading-tight"
              >
                Tanggal
                <br />
                Paraf HSE
              </th>
            </tr>

            {/* Row 11 */}
            <tr>
              <th className="border border-black px-1 py-2 font-normal text-center align-middle">
                Kardus
              </th>
              <th className="border border-black px-1 py-2 font-normal text-center align-middle">
                Botol
              </th>
              <th className="border border-black px-1 py-2 font-normal text-center align-middle">
                Kertas
              </th>
              <th className="border border-black px-1 py-2 font-normal text-center align-middle leading-tight">
                Daur Ulang
                <br />
                Lainnya
              </th>
            </tr>

            {/* Row 12: Column Markers (A) .. (M) */}
            <tr className="text-[9.5px]">
              <th className="border border-black py-0.5 font-normal text-center">(A)</th>
              <th className="border border-black py-0.5 font-normal text-center">(B)</th>
              <th className="border border-black py-0.5 font-normal text-center">(C)</th>
              <th className="border border-black py-0.5 font-normal text-center">(D)</th>
              <th className="border border-black py-0.5 font-normal text-center">( E )</th>
              <th className="border border-black py-0.5 font-normal text-center">(F)</th>
              <th className="border border-black py-0.5 font-normal text-center">(G)</th>
              <th className="border border-black py-0.5 font-normal text-center">(H)</th>
              <th className="border border-black py-0.5 font-normal text-center">(I)</th>
              <th className="border border-black py-0.5 font-normal text-center">(J)</th>
              <th className="border-x border-black border-y-0 py-0.5" />
              <th className="border border-black py-0.5 font-normal text-center">(K)</th>
              <th className="border border-black py-0.5 font-normal text-center">(L)</th>
              <th className="border border-black py-0.5 font-normal text-center">(M)</th>
              <th className="border border-black py-0.5 font-normal text-center">(N)</th>
              <th className="border border-black py-0.5 font-normal text-center">(O)</th>
            </tr>
          </thead>

          <tbody>
            {sorted.map((entry, idx) => (
              <tr key={entry.id} className="h-[22px]">
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {idx + 1}
                </td>
                <td className="border border-black px-1.5 py-0.5 text-center whitespace-nowrap tabular-nums">
                  {formatIsoToScreenshotDate(entry.date)}
                </td>
                <td className="border border-black px-1.5 py-0.5 text-center whitespace-nowrap">
                  {entry.sumberSampah}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.kardusKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.botolKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.kertasKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.daurUlangLainnyaKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.residuKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.mudahTeruraiKg)}
                </td>
                <td className="border border-black px-1.5 py-0.5 text-center font-bold whitespace-nowrap">
                  {entry.petugas}
                </td>
                <td className="border-x border-black border-y-0" />
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.olahDaurUlangKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.olahResiduKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center tabular-nums">
                  {formatScreenshotNumber(entry.olahMudahTeruraiKg)}
                </td>
                <td className="border border-black px-1 py-0.5 text-center">
                  {hasHseParaf(entry) ? (
                    <span className="inline-flex flex-col items-center gap-0.5">
                      {entry.hseParaf && entry.hseParaf.startsWith('data:image/') && (
                        <img
                          src={entry.hseParaf}
                          alt={`Paraf HSE ${entry.hseParafName || ''}`.trim()}
                          className="h-4 w-10 object-contain bg-white"
                        />
                      )}
                      <span>{hseParafSignerLabel(entry)}</span>
                    </span>
                  ) : (
                    'Belum diparaf HSE'
                  )}
                </td>
                <td className="border border-black px-1 py-0.5 text-center">
                  {formatHseParafDate(entry)}
                </td>
              </tr>
            ))}

            {/* Blank trailing bordered rows matching Screenshot 125 */}
            {Array.from({ length: blankRowCount }).map((_, idx) => (
              <tr key={`blank-${idx}`} className="h-[21px]">
                <td className="border border-black">&nbsp;</td>
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border-x border-black border-y-0" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
                <td className="border border-black" />
              </tr>
            ))}

            {/* Total Sampah Footer Row matching Screenshot 125 Row 527 */}
            <tr className="h-[24px]">
              <td
                colSpan={3}
                className="border border-black px-2 py-1 text-right font-bold"
              >
                Total Sampah
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.kardus, true)}
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.botol, true)}
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.kertas, true)}
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.lainnya, true)}
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.residu, true)}
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.mudah, true)}
              </td>
              <td className="border border-black px-1 py-1" />
              <td className="border-x border-black border-y-0" />
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.olahDU, false)}
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.olahRes, false)}
              </td>
              <td className="border border-black px-1 py-1 text-center tabular-nums">
                {formatScreenshotNumber(totals.olahMT, false)}
              </td>
              <td className="border border-black px-1 py-1" />
              <td className="border border-black px-1 py-1" />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Signature Block matching Screenshot 125 Rows 529-532 (aligned under Cols L..N) */}
      <div
        data-pdf-block="signature"
        className="mt-5 flex justify-end text-[12px] text-black"
      >
        <div className="w-[252px] text-left">
          <p>Mengetahui,</p>
          <div className="h-12" />
          <p>Penanggung Jawab TPS</p>
        </div>
      </div>
    </div>
  );
});
