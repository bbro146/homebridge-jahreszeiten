'use strict';

/**
 * Kalenderlogik: aktueller Monat und aktuelle Jahreszeit.
 * Keine Abhängigkeiten, rein rechnerisch (Astronomie nach Jean Meeus,
 * "Astronomical Algorithms", Kap. 27 – Genauigkeit ca. 1 Minute).
 */

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

const NAMES = {
  de: {
    spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter',
    months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
      'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  },
  en: {
    spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter',
    months: ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'],
  },
};

/** Datumsteile (Jahr, Monat 1–12, Tag) in der gewünschten Zeitzone. */
function getDateParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone || undefined,
    year: 'numeric', month: 'numeric', day: 'numeric',
  });
  const parts = {};
  for (const p of fmt.formatToParts(date)) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  return { year: parts.year, month: parts.month, day: parts.day };
}

/** Prüft, ob eine Zeitzonen-Angabe gültig ist. */
function isValidTimeZone(tz) {
  if (!tz) return true;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

// --- Astronomische Jahreszeiten (Tagundnachtgleichen / Sonnenwenden) -------

const PERIODIC = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186],
  [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
  [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513],
  [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417],
  [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
  [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756],
  [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
];

const MEAN = [
  // März-Tagundnachtgleiche, Juni-Sonnenwende, Sept.-Tagundnachtgleiche, Dez.-Sonnenwende
  [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.00030],
  [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
];

const rad = (d) => (d * Math.PI) / 180;

/**
 * Zeitpunkt (Date, UTC) eines Jahreszeitenbeginns.
 * index: 0 = März-Äquinoktium, 1 = Juni-Solstitium, 2 = Sept.-Äquinoktium, 3 = Dez.-Solstitium
 */
function astronomicalEvent(year, index) {
  const Y = (year - 2000) / 1000;
  const c = MEAN[index];
  const jde0 = c[0] + c[1] * Y + c[2] * Y ** 2 + c[3] * Y ** 3 + c[4] * Y ** 4;
  const T = (jde0 - 2451545.0) / 36525;
  const W = rad(35999.373 * T - 2.47);
  const dL = 1 + 0.0334 * Math.cos(W) + 0.0007 * Math.cos(2 * W);
  let S = 0;
  for (const [A, B, C] of PERIODIC) S += A * Math.cos(rad(B + C * T));
  const jde = jde0 + (0.00001 * S) / dL;
  // JDE (Terrestrische Zeit) -> Unix-Zeit; ΔT (~70 s) wird abgezogen
  return new Date((jde - 2440587.5) * 86400000 - 70000);
}

/** Jahreszeit für die Nordhalbkugel (vor Halbkugel-Umrechnung). */
function northernSeason(date, mode, timeZone) {
  if (mode === 'astronomical') {
    const y = date.getUTCFullYear();
    const t = date.getTime();
    // Grenzen um den Jahreswechsel sauber abdecken
    if (t < astronomicalEvent(y, 0).getTime()) return 'winter';
    if (t < astronomicalEvent(y, 1).getTime()) return 'spring';
    if (t < astronomicalEvent(y, 2).getTime()) return 'summer';
    if (t < astronomicalEvent(y, 3).getTime()) return 'autumn';
    return 'winter';
  }
  // meteorologisch: ganze Monate
  const { month } = getDateParts(date, timeZone);
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

const OPPOSITE = { spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' };

/** Aktuelle Jahreszeit ('spring' | 'summer' | 'autumn' | 'winter'). */
function currentSeason(date, { mode = 'meteorological', hemisphere = 'north', timeZone } = {}) {
  const s = northernSeason(date, mode, timeZone);
  return hemisphere === 'south' ? OPPOSITE[s] : s;
}

/** Aktueller Monat als Index 0–11. */
function currentMonthIndex(date, timeZone) {
  return getDateParts(date, timeZone).month - 1;
}

module.exports = {
  SEASONS, MONTHS, NAMES,
  getDateParts, isValidTimeZone, astronomicalEvent, currentSeason, currentMonthIndex,
};
