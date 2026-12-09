import assert from 'node:assert/strict';
import test from 'node:test';
import type { AparUnit } from '../types/hse';
import {
  buildExpiryHorizonSummary,
  evaluateAparExpiry,
  evaluateAparExpiryNotification,
  formatTodayRefillDates,
  parseAparExpDate,
  syncAparExpiryNotificationList,
} from './aparExpiry';

function makeUnit(overrides: Partial<AparUnit>): AparUnit {
  return {
    id: overrides.id ?? 'apar-test-1',
    no: overrides.no ?? 1,
    nomor: overrides.nomor ?? 'AB-01',
    lantai: overrides.lantai ?? 'BASEMENT',
    posisi: overrides.posisi ?? 'LVMDP 1',
    jenis: overrides.jenis ?? 'CO2',
    kapasitasKg: overrides.kapasitasKg ?? 5,
    refillDate: overrides.refillDate ?? '27/02/2026',
    expDate: overrides.expDate ?? '27-Feb-28',
    pic: overrides.pic ?? 'Dedi Handoko',
    keterangan: overrides.keterangan ?? '',
    year: 2026,
    inspections: {},
    updatedAt: '2026-11-28T00:00:00.000Z',
  };
}

test('parseAparExpDate handles hospital PDF, Indonesian, slash, and ISO formats', () => {
  const d1 = parseAparExpDate('27-Feb-28');
  assert.ok(d1);
  assert.equal(d1.getFullYear(), 2028);
  assert.equal(d1.getMonth(), 1);
  assert.equal(d1.getDate(), 27);

  const d2 = parseAparExpDate('02/06/2027');
  assert.ok(d2);
  assert.equal(d2.getFullYear(), 2027);
  assert.equal(d2.getMonth(), 5);
  assert.equal(d2.getDate(), 2);

  const d3 = parseAparExpDate('15-Agu-26');
  assert.ok(d3);
  assert.equal(d3.getFullYear(), 2026);
  assert.equal(d3.getMonth(), 7);
  assert.equal(d3.getDate(), 15);

  const d4 = parseAparExpDate('2026-12-20');
  assert.ok(d4);
  assert.equal(d4.getFullYear(), 2026);
  assert.equal(d4.getMonth(), 11);
  assert.equal(d4.getDate(), 20);

  assert.equal(parseAparExpDate('tidak-valid'), null);
});

test('evaluateAparExpiry classifies expired, <=30d, 31-90d, 3-12m, and safe units accurately', () => {
  const ref = new Date(2026, 10, 28); // 28 Nov 2026

  const expired = evaluateAparExpiry(makeUnit({ expDate: '15-Nov-26' }), ref);
  assert.equal(expired.tier, 'EXPIRED');
  assert.equal(expired.isWithin3Months, true);
  assert.equal(expired.daysRemaining, -13);

  const critical = evaluateAparExpiry(makeUnit({ expDate: '20-Dec-26' }), ref);
  assert.equal(critical.tier, 'CRITICAL_30');
  assert.equal(critical.isWithin3Months, true);
  assert.equal(critical.daysRemaining, 22);

  const warning = evaluateAparExpiry(makeUnit({ expDate: '15-Feb-27' }), ref);
  assert.equal(warning.tier, 'WARNING_90');
  assert.equal(warning.isWithin3Months, true);
  assert.equal(warning.daysRemaining, 79);

  const upcoming = evaluateAparExpiry(makeUnit({ expDate: '02/06/2027' }), ref);
  assert.equal(upcoming.tier, 'UPCOMING_12M');
  assert.equal(upcoming.isWithin3Months, false);
  assert.equal(upcoming.isWithin12Months, true);

  const safe = evaluateAparExpiry(makeUnit({ expDate: '27-Feb-28' }), ref);
  assert.equal(safe.tier, 'SAFE');
  assert.equal(safe.isWithin3Months, false);
});

test('buildExpiryHorizonSummary aggregates waves and highlights 3-month window cleanly', () => {
  const ref = new Date(2026, 10, 28); // 28 Nov 2026
  const units: AparUnit[] = [
    makeUnit({ id: 'u1', no: 1, nomor: 'AB-01', expDate: '10-Dec-26', jenis: 'CO2' }),
    makeUnit({ id: 'u2', no: 2, nomor: 'AB-02', expDate: '25-Jan-27', jenis: 'POWDER' }),
    makeUnit({ id: 'u3', no: 3, nomor: 'A.BK-120', lantai: 'BINAKARSA LT 15', expDate: '02/06/2027', jenis: 'POWDER' }),
    makeUnit({ id: 'u4', no: 4, nomor: 'A.L1-23', expDate: '27-Feb-28', jenis: 'POWDER' }),
  ];

  const summary = buildExpiryHorizonSummary(units, ref);
  assert.equal(summary.total, 4);
  assert.equal(summary.critical30Count, 1);
  assert.equal(summary.warning90Count, 1);
  assert.equal(summary.within3MonthsCount, 2);
  assert.equal(summary.upcoming12mCount, 1);
  assert.equal(summary.safeCount, 1);
  assert.equal(summary.waveChartData.length, 4);
  assert.equal(summary.within3MonthsItems[0].unit.nomor, 'AB-01');
  assert.equal(summary.within3MonthsItems[1].unit.nomor, 'AB-02');

  const todayFmt = formatTodayRefillDates(ref);
  assert.equal(todayFmt.refillDate, '28/11/2026');
  assert.equal(todayFmt.expDate, '28-Nov-28');
});

test('evaluateAparExpiryNotification triggers at 2 months, 1 month & weekly in expiry month, and daily in expiry week', () => {
  const unit = makeUnit({ id: 'u-exp', nomor: 'A.L1-99', expDate: '31-Dec-26' });

  // > 60 days before -> no notification
  assert.equal(evaluateAparExpiryNotification(unit, new Date(2026, 9, 25)), null); // 67 days

  // 2 months before (31..60 days) -> TWO_MONTHS_BEFORE
  const at60 = evaluateAparExpiryNotification(unit, new Date(2026, 10, 1)); // 60 days
  assert.ok(at60);
  assert.equal(at60.stage, 'TWO_MONTHS_BEFORE');

  // 1 month before & weekly in expiry month (8..30 days) -> distinct weekly keys
  const at30 = evaluateAparExpiryNotification(unit, new Date(2026, 11, 1)); // 30 days
  const at23 = evaluateAparExpiryNotification(unit, new Date(2026, 11, 8)); // 23 days
  const at16 = evaluateAparExpiryNotification(unit, new Date(2026, 11, 15)); // 16 days
  const at9 = evaluateAparExpiryNotification(unit, new Date(2026, 11, 22)); // 9 days
  assert.ok(at30 && at23 && at16 && at9);
  assert.equal(at30.stage, 'EXPIRY_MONTH_WEEKLY');
  assert.equal(at23.stage, 'EXPIRY_MONTH_WEEKLY');
  assert.equal(at16.stage, 'EXPIRY_MONTH_WEEKLY');
  assert.equal(at9.stage, 'EXPIRY_MONTH_WEEKLY');
  assert.equal(new Set([at30.scheduleKey, at23.scheduleKey, at16.scheduleKey, at9.scheduleKey]).size, 4);

  // Expiry week (0..7 days) -> distinct daily keys every single day
  const dailyKeys = new Set<string>();
  for (let day = 24; day <= 31; day++) {
    const ev = evaluateAparExpiryNotification(unit, new Date(2026, 11, day));
    assert.ok(ev);
    assert.equal(ev.stage, 'EXPIRY_WEEK_DAILY');
    dailyKeys.add(ev.scheduleKey);
  }
  assert.equal(dailyKeys.size, 8);

  // After expiry (< 0 days) -> EXPIRED_DAILY
  const expired = evaluateAparExpiryNotification(unit, new Date(2027, 0, 2));
  assert.ok(expired);
  assert.equal(expired.stage, 'EXPIRED_DAILY');
});

test('syncAparExpiryNotificationList clears notifications once Admin updates APAR expiry date', () => {
  const ref = new Date(2026, 11, 26); // 5 days before 31-Dec-26
  const expiringUnit = makeUnit({ id: 'u-stop', nomor: 'A.L2-11', expDate: '31-Dec-26' });

  const first = syncAparExpiryNotificationList([expiringUnit], [], ref);
  assert.equal(first.added.length, 1);
  assert.equal(first.notifications.length, 1);
  assert.equal(first.notifications[0].type, 'apar:expiry');
  assert.deepEqual(first.notifications[0].recipients, ['ADMIN']);

  // Admin updates expDate to +2 years -> notifications for this APAR stop immediately
  const updatedUnit: AparUnit = { ...expiringUnit, refillDate: '26/12/2026', expDate: '26-Dec-28' };
  const afterUpdate = syncAparExpiryNotificationList([updatedUnit], first.notifications, ref);
  assert.equal(afterUpdate.added.length, 0);
  assert.equal(afterUpdate.removedCount, 1);
  assert.equal(afterUpdate.notifications.length, 0);
});

