'use strict';

const assert = require('node:assert/strict');
const { astronomicalEvent, currentSeason, currentMonthIndex } = require('../lib/calendar');

// Bekannte Termine (UTC) – Toleranz 3 Minuten
const known = [
  [2024, 0, '2024-03-20T03:06Z'],
  [2024, 1, '2024-06-20T20:51Z'],
  [2024, 2, '2024-09-22T12:44Z'],
  [2024, 3, '2024-12-21T09:20Z'],
  [2026, 0, '2026-03-20T14:46Z'],
  [2026, 3, '2026-12-21T20:50Z'],
];
for (const [y, i, iso] of known) {
  const diff = Math.abs(astronomicalEvent(y, i) - new Date(iso)) / 60000;
  assert.ok(diff < 3, `Termin ${y}/${i}: ${astronomicalEvent(y, i).toISOString()} vs ${iso} (${diff.toFixed(1)} min)`);
}

const tz = 'Europe/Berlin';
const met = { mode: 'meteorological', hemisphere: 'north', timeZone: tz };
const ast = { mode: 'astronomical', hemisphere: 'north', timeZone: tz };

// Meteorologisch, Monatswechsel in Berliner Zeit
assert.equal(currentSeason(new Date('2026-11-30T22:59:00Z'), met), 'autumn'); // 23:59 Berlin
assert.equal(currentSeason(new Date('2026-11-30T23:00:00Z'), met), 'winter'); // 00:00 Berlin 1.12.
assert.equal(currentSeason(new Date('2026-02-28T22:59:00Z'), met), 'winter');
assert.equal(currentSeason(new Date('2026-02-28T23:00:00Z'), met), 'spring');
assert.equal(currentSeason(new Date('2026-07-01T10:00:00Z'), { ...met, hemisphere: 'south' }), 'winter');

// Astronomisch
assert.equal(currentSeason(new Date('2026-12-21T20:40:00Z'), ast), 'autumn');
assert.equal(currentSeason(new Date('2026-12-21T21:00:00Z'), ast), 'winter');
assert.equal(currentSeason(new Date('2026-01-10T00:00:00Z'), ast), 'winter');
assert.equal(currentSeason(new Date('2026-03-20T15:00:00Z'), ast), 'spring');
assert.equal(currentSeason(new Date('2026-10-30T12:00:00Z'), ast), 'autumn');

// Monate in Berliner Zeit
assert.equal(currentMonthIndex(new Date('2026-10-31T22:59:00Z'), tz), 9);  // Oktober
assert.equal(currentMonthIndex(new Date('2026-10-31T23:00:00Z'), tz), 10); // November
assert.equal(currentMonthIndex(new Date('2026-12-31T23:30:00Z'), tz), 0);  // Januar

console.log('Alle Kalendertests bestanden.');
