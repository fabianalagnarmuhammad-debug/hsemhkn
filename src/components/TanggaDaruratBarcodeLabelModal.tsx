import { DoorOpen } from 'lucide-react';
import {
  TANGGA_DARURAT_FORM_CODE,
  type TanggaDaruratUnit,
} from '../data/tanggaDaruratConfig';
import { getTanggaDaruratBarcodeValue } from '../utils/tanggaDaruratBarcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';

interface TanggaDaruratBarcodeLabelModalProps {
  unit: TanggaDaruratUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: TanggaDaruratUnit) => void;
}

export function TanggaDaruratBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: TanggaDaruratBarcodeLabelModalProps) {
  if (!unit) return null;

  const barcodeValue = getTanggaDaruratBarcodeValue(unit);

  return (
    <A6HangingBarcodeCardModal
      themeKey="tangga_darurat"
      equipmentCategoryTitle="TANGGA DARURAT"
      headerBadge={unit.sisi}
      unitCode={barcodeValue}
      unitPrimaryLocation={unit.nama}
      unitSubLocation={unit.lokasi}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Unit Tangga Darurat', value: unit.nama },
        { label: 'Sisi Gedung', value: unit.sisi },
        { label: 'Lokasi', value: unit.lokasi },
        { label: 'Kode Formulir', value: TANGGA_DARURAT_FORM_CODE },
      ]}
      hangingInstructionTarget="Pintu Tangga Darurat"
      inspectionCardTitle={`Pemantauan ${unit.nama}`}
      openInspectionLabel="Buka Pemantauan Tangga Darurat"
      downloadFileSlug={`tangga-darurat-${unit.id}`}
      icon={<DoorOpen className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={
        onOpenInspectionCard ? () => onOpenInspectionCard(unit) : undefined
      }
    />
  );
}
