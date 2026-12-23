import { Siren } from 'lucide-react';
import type { EmergencyCallLiftUnit } from '../data/emergencyCallLiftConfig';
import { getEmergencyCallLiftBarcodeValue } from '../utils/emergencyCallLiftBarcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';

interface EmergencyCallLiftBarcodeLabelModalProps {
  unit: EmergencyCallLiftUnit | null;
  onClose: () => void;
  onOpenInspectionCard?: (unit: EmergencyCallLiftUnit) => void;
}

export function EmergencyCallLiftBarcodeLabelModal({
  unit,
  onClose,
  onOpenInspectionCard,
}: EmergencyCallLiftBarcodeLabelModalProps) {
  if (!unit) return null;
  const barcodeValue = getEmergencyCallLiftBarcodeValue(unit);
  return (
    <A6HangingBarcodeCardModal
      themeKey="emergency_call_lift"
      equipmentCategoryTitle="EMERGENCY CALL LIFT"
      headerBadge={unit.jenisLift}
      unitCode={barcodeValue}
      unitPrimaryLocation={unit.nama}
      unitSubLocation={unit.lokasi}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Unit Lift', value: unit.nama },
        { label: 'Jenis Lift', value: unit.jenisLift },
        { label: 'Lokasi', value: unit.lokasi },
        { label: 'Pemeriksaan', value: 'Ceklis bulanan Emergency Call Lift' },
      ]}
      hangingInstructionTarget="Panel Emergency Call Lift"
      inspectionCardTitle={`Ceklis ${unit.nama}`}
      openInspectionLabel="Buka Ceklis Emergency Call Lift"
      downloadFileSlug={`emergency-call-lift-${unit.id}`}
      icon={<Siren className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={
        onOpenInspectionCard ? () => onOpenInspectionCard(unit) : undefined
      }
    />
  );
}
