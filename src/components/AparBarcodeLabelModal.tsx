import { Flame } from 'lucide-react';
import type { AparUnit } from '../types/hse';
import { getAparBarcodeValue } from '../utils/aparBarcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';

interface AparBarcodeLabelModalProps {
  unit: AparUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: AparUnit) => void;
}

export function AparBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: AparBarcodeLabelModalProps) {
  if (!unit) return null;

  const barcodeValue = getAparBarcodeValue(unit);
  const slug = unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <A6HangingBarcodeCardModal
      themeKey="apar"
      equipmentCategoryTitle="KARTU GANTUNG APAR"
      headerBadge={`${unit.jenis} ${unit.kapasitasKg} kg`}
      unitCode={unit.nomor}
      unitPrimaryLocation={unit.posisi}
      unitSubLocation={unit.lantai}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Area / Lantai', value: unit.lantai },
        { label: 'Media & Kapasitas', value: `${unit.jenis} (${unit.kapasitasKg} kg)` },
        { label: 'Tanggal Refill', value: unit.refillDate || '-' },
        { label: 'Exp Date', value: unit.expDate || '-' },
      ]}
      hangingInstructionTarget="tabung APAR"
      inspectionCardTitle={`Kartu Pemeriksaan APAR ${unit.nomor}`}
      openInspectionLabel="Buka Kartu Pemeriksaan"
      downloadFileSlug={`apar-${slug}`}
      icon={<Flame className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={onOpenInspectionCard ? () => onOpenInspectionCard(unit) : undefined}
    />
  );
}
