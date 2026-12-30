import assert from 'node:assert/strict';
import test from 'node:test';
import type { SessionUser } from '../types/hse';
import {
  initialPengisiSigner,
  isHseAccount,
  unitLabelForUser,
  validatePengisiSigner,
} from './pengisiSigner';

function user(partial: Partial<SessionUser>): SessionUser {
  return {
    id: 'x',
    name: 'X',
    email: 'x@mhkn.local',
    role: 'USER',
    department: 'Dept',
    employeeCode: 'X',
    active: true,
    createdAt: '2026-12-30T00:00:00.000Z',
    ...partial,
  } as SessionUser;
}

const hse = user({ name: 'Unit HSE', username: 'hse', accessRole: 'hse', role: 'ADMIN' });
const fabian = user({ name: 'Fabian', username: 'fabian', accessRole: 'fabian', role: 'ADMIN' });
const security = user({ name: 'Security', username: 'security', accessRole: 'security' });
const cleaning = user({ name: 'Cleaning', username: 'cleaning', accessRole: 'cleaning' });
const tamu = user({ name: 'Tamu', username: 'tamu', accessRole: 'tamu' });

test('nama+unit otomatis dari akun masuk', () => {
  assert.deepEqual(initialPengisiSigner(security), {
    name: 'Security',
    unit: 'Security',
    username: 'security',
  });
  assert.equal(unitLabelForUser(hse), 'Unit HSE');
  assert.equal(unitLabelForUser(cleaning), 'Cleaning');
});

test('tamu mengisi nama+unit sendiri (awal kosong)', () => {
  assert.deepEqual(initialPengisiSigner(tamu), {
    name: '',
    unit: '',
    username: 'tamu',
  });
});

test('data pengisi tersimpan tidak ditimpa akun pengedit', () => {
  const existing = { name: 'Budi', unit: 'PT Contoh', signatureDataUrl: 'data:image/png;base64,x' };
  assert.deepEqual(initialPengisiSigner(hse, existing), existing);
});

test('Unit HSE boleh simpan dulu tanpa tanda tangan', () => {
  assert.equal(isHseAccount(hse), true);
  assert.equal(isHseAccount(fabian), true);
  assert.equal(validatePengisiSigner(initialPengisiSigner(hse), hse), null);
  assert.equal(validatePengisiSigner(initialPengisiSigner(fabian), fabian), null);
});

test('akun lain dan tamu wajib tanda tangan sebelum simpan/kirim', () => {
  assert.match(
    validatePengisiSigner(initialPengisiSigner(security), security) ?? '',
    /Tanda tangan pengisi wajib/
  );
  assert.match(
    validatePengisiSigner({ name: 'Budi', unit: 'PT Contoh' }, tamu) ?? '',
    /Tanda tangan pengisi wajib/
  );
  assert.equal(
    validatePengisiSigner(
      { name: 'Budi', unit: 'PT Contoh', signatureDataUrl: 'data:image/png;base64,x' },
      tamu
    ),
    null
  );
});

test('nama dan unit selalu wajib', () => {
  assert.match(validatePengisiSigner({ name: '', unit: '' }, tamu) ?? '', /Nama pengisi wajib/);
  assert.match(
    validatePengisiSigner({ name: 'Budi', unit: '' }, tamu) ?? '',
    /Unit pengisi wajib/
  );
});
