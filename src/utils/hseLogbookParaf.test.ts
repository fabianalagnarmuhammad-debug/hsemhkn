import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildHseParafPayload,
  formatHseParafDate,
  hasHseParaf,
  hseParafExportValues,
  hseParafOfficialCellText,
  hseParafSignerLabel,
  hseParafStatusLabel,
} from './hseLogbookParaf';

const SIGNED = {
  hseParaf: 'data:image/png;base64,iVBORw0KGgo=',
  hseParafName: 'Fabian',
  hseParafTitle: 'Unit Head HSE',
  hseParafAt: '2026-12-18T08:16:02.000Z',
};

test('entri lama tanpa paraf tampil sebagai Belum diparaf HSE', () => {
  assert.equal(hasHseParaf({}), false);
  assert.equal(hasHseParaf(null), false);
  assert.equal(hasHseParaf(undefined), false);
  assert.equal(hseParafStatusLabel({}), 'Belum diparaf HSE');
  assert.equal(hseParafSignerLabel({}), '-');
  assert.equal(formatHseParafDate({}), '');
  assert.equal(hseParafOfficialCellText({}), '');
  assert.deepEqual(hseParafExportValues({}), {
    statusTandaTanganHse: 'Belum diparaf HSE',
    penandatanganHse: '',
    jabatanPenandatanganHse: '',
    tanggalTandaTanganHse: '',
  });
});

test('entri terparaf menghasilkan label nama-jabatan, status, dan tanggal', () => {
  assert.equal(hasHseParaf(SIGNED), true);
  assert.equal(hseParafStatusLabel(SIGNED), 'Terparaf HSE');
  assert.equal(hseParafSignerLabel(SIGNED), 'Fabian — Unit Head HSE');
  assert.match(formatHseParafDate(SIGNED), /2026/);
  assert.match(hseParafOfficialCellText(SIGNED), /Fabian — Unit Head HSE/);
  const values = hseParafExportValues(SIGNED);
  assert.equal(values.statusTandaTanganHse, 'Terparaf HSE');
  assert.equal(values.penandatanganHse, 'Fabian');
  assert.equal(values.jabatanPenandatanganHse, 'Unit Head HSE');
  assert.match(values.tanggalTandaTanganHse, /2026/);
});

test('jabatan kosong memakai jabatan bawaan Unit Head HSE', () => {
  const entry = { ...SIGNED, hseParafTitle: '  ' };
  assert.equal(hseParafSignerLabel(entry), 'Fabian — Unit Head HSE');
  assert.equal(hseParafExportValues(entry).jabatanPenandatanganHse, 'Unit Head HSE');
});

test('buildHseParafPayload memvalidasi nama dan goresan paraf', () => {
  const noName = buildHseParafPayload({
    name: ' ',
    title: 'Unit Head HSE',
    signatureDataUrl: SIGNED.hseParaf,
  });
  assert.ok('error' in noName);

  const noSignature = buildHseParafPayload({
    name: 'Fabian',
    title: '',
    signatureDataUrl: '',
  });
  assert.ok('error' in noSignature);

  const ok = buildHseParafPayload({
    name: ' Fabian ',
    title: '',
    signatureDataUrl: SIGNED.hseParaf,
    signedAt: SIGNED.hseParafAt,
  });
  assert.ok('payload' in ok);
  if ('payload' in ok) {
    assert.equal(ok.payload.hseParafName, 'Fabian');
    assert.equal(ok.payload.hseParafTitle, 'Unit Head HSE');
    assert.equal(ok.payload.hseParafAt, SIGNED.hseParafAt);
  }
});
