import { Droplets } from 'lucide-react';
import { HYDRANT_DEFAULT_DEPARTMENT, HYDRANT_DOCUMENT_CODE } from '../data/hydrantConfig';
import type { HydrantUnit } from '../types/hse';
import { getHydrantBarcodeValue } from '../utils/hydrantBarcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';

interface HydrantBarcodeLabelModalProps {
  unit: HydrantUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: HydrantUnit) => void;
}

export function HydrantBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: HydrantBarcodeLabelModalProps) {
  if (!unit) return null;

  const barcodeValue = getHydrantBarcodeValue(unit);
  const slug = unit.nomor.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <A6HangingBarcodeCardModal
      themeKey="hydrant"
      equipmentCategoryTitle="KARTU GANTUNG HYDRANT"
      headerBadge={unit.tipeBox}
      unitCode={unit.nomor}
      unitPrimaryLocation={unit.lokasi}
      unitSubLocation={unit.lantai}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Area / Lantai', value: unit.lantai },
        { label: 'Tipe Hydrant', value: unit.tipeBox },
        { label: 'Departemen', value: unit.departemen || HYDRANT_DEFAULT_DEPARTMENT },
        { label: 'Kode Dokumen', value: unit.documentCode || HYDRANT_DOCUMENT_CODE },
      ]}
      hangingInstructionTarget="Hydrant Box"
      inspectionCardTitle={`Checklist Hydrant ${unit.nomor}`}
      openInspectionLabel="Buka Checklist Hydrant"
      downloadFileSlug={`hydrant-${slug}`}
      icon={<Droplets className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={onOpenInspectionCard ? () => onOpenInspectionCard(unit) : undefined}
    />
  );
}
