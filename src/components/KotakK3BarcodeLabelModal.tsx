import { BriefcaseMedical } from 'lucide-react';
import type { KotakK3Unit } from '../types/hse';
import {
  KOTAK_K3_CHECKLIST_DOC_CODE,
  getKotakK3BarcodeValue,
  getKotakK3LatestMonth,
} from '../utils/kotakK3Barcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';

interface KotakK3BarcodeLabelModalProps {
  unit: KotakK3Unit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: KotakK3Unit) => void;
}

export function KotakK3BarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: KotakK3BarcodeLabelModalProps) {
  if (!unit) return null;

  const barcodeValue = getKotakK3BarcodeValue(unit);
  const latest = getKotakK3LatestMonth(unit);
  const totalQty = unit.items.reduce((sum, i) => sum + i.jumlah, 0);
  const slug = unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <A6HangingBarcodeCardModal
      themeKey="kotak_emergency"
      equipmentCategoryTitle="KARTU GANTUNG KOTAK EMERGENCY"
      headerBadge={KOTAK_K3_CHECKLIST_DOC_CODE}
      unitCode={unit.nomor}
      unitPrimaryLocation={unit.posisi}
      unitSubLocation={unit.lantai}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Klasifikasi Box', value: unit.jenisBox },
        { label: 'PIC / PJ', value: unit.pic || 'Dedi Handoko' },
        { label: 'Total Isi', value: `${totalQty} pcs (${unit.items.length} alat)` },
        {
          label: 'Inspeksi Terakhir',
          value: latest.month ? `${latest.month} ${unit.year || 2026}` : 'Belum dicek',
        },
      ]}
      hangingInstructionTarget="Kotak Emergency (Emergency Box)"
      inspectionCardTitle={`Kartu Pemeriksaan Emergency Box (${KOTAK_K3_CHECKLIST_DOC_CODE})`}
      openInspectionLabel="Buka Kartu Pemeriksaan"
      downloadFileSlug={`kotak-emergency-${slug}`}
      icon={<BriefcaseMedical className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={onOpenInspectionCard ? () => onOpenInspectionCard(unit) : undefined}
    />
  );
}
