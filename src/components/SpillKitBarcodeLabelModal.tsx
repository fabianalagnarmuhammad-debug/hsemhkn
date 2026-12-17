import { Package } from 'lucide-react';
import { SPILL_KIT_CARD_DOC_CODE, createSpillKitBoxContents } from '../data/inventoryConfig';
import type { HseRecord } from '../types/hse';
import { getSpillKitBarcodeValue } from '../utils/spillKitBarcode';
import { A6HangingBarcodeCardModal } from './A6HangingBarcodeCardModal';

interface SpillKitBarcodeLabelModalProps {
  record: HseRecord | null;
  onClose: () => void;
  onOpenInspectionCard?: (record: HseRecord) => void;
}

export function SpillKitBarcodeLabelModal({
  record,
  onClose,
  onOpenInspectionCard,
}: SpillKitBarcodeLabelModalProps) {
  if (!record) return null;

  const barcodeValue = getSpillKitBarcodeValue(record);
  const inv = record.inventoryData;
  const boxContents =
    inv?.boxContents && inv.boxContents.length > 0 ? inv.boxContents : createSpillKitBoxContents();
  const availableCount = boxContents.filter((c) => c.available).length;
  const totalCount = boxContents.length;
  const itemName = inv?.itemName || record.title;
  const spillKitType = inv?.spillKitType || 'Kit Penanganan Tumpahan B3 & Infeksius';
  const assetCode = inv?.assetCode || record.code;
  const slug = assetCode.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <A6HangingBarcodeCardModal
      themeKey="spill_kit"
      equipmentCategoryTitle="KIT PENANGANAN TUMPAHAN B3"
      headerBadge={SPILL_KIT_CARD_DOC_CODE}
      unitCode={assetCode}
      unitPrimaryLocation={record.location}
      unitSubLocation={itemName}
      barcodeValue={barcodeValue}
      metadataItems={[
        { label: 'Unit / Area', value: record.location },
        { label: 'Jenis Kit', value: spillKitType },
        { label: 'Isi Standar', value: `${availableCount}/${totalCount} Komponen` },
        { label: 'Kode Dokumen', value: SPILL_KIT_CARD_DOC_CODE },
      ]}
      hangingInstructionTarget="kotak Kit Penanganan Tumpahan B3"
      inspectionCardTitle={`Kartu Pemeriksaan Kit Penanganan Tumpahan B3 (${SPILL_KIT_CARD_DOC_CODE})`}
      openInspectionLabel="Buka Kartu Pemeriksaan"
      downloadFileSlug={`spillkit-${slug}`}
      icon={<Package className="w-4 h-4" />}
      onClose={onClose}
      onOpenInspectionCard={onOpenInspectionCard ? () => onOpenInspectionCard(record) : undefined}
    />
  );
}
