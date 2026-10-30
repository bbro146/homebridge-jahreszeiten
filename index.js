'use strict';

const {
  SEASONS, MONTHS, NAMES,
  isValidTimeZone, astronomicalEvent, currentSeason, currentMonthIndex,
} = require('./lib/calendar');
const pkg = require('./package.json');

const PLUGIN_NAME = 'homebridge-jahreszeiten';
const PLATFORM_NAME = 'Jahreszeiten';
const DISPLAY_TYPES = ['switch', 'contact', 'occupancy', 'motion'];
const CHECK_INTERVAL_MS = 30 * 1000;

module.exports = (api) => {
  api.registerPlatform(PLUGIN_NAME, PLATFORM_NAME, JahreszeitenPlatform);
};

class JahreszeitenPlatform {
  constructor(log, config, api) {
    this.log = log;
    this.api = api;
    this.Service = api.hap.Service;
    this.Characteristic = api.hap.Characteristic;
    this.cached = new Map(); // UUID -> PlatformAccessory
    this.tiles = [];         // { accessory, service, type, isActive() }
    this.timer = null;

    const c = config || {};
    const lang = c.language === 'en' ? 'en' : 'de';
    const pick = (v, allowed, def) => (allowed.includes(v) ? v : def);
    const defaultType = pick(c.displayType, DISPLAY_TYPES, 'switch');

    this.cfg = {
      language: lang,
      names: NAMES[lang],
      showSeasons: c.showSeasons !== false,
      showMonths: c.showMonths !== false,
      seasonsType: pick(c.seasonsDisplayType, DISPLAY_TYPES, defaultType),
      monthsType: pick(c.monthsDisplayType, DISPLAY_TYPES, defaultType),
      seasonMode: pick(c.seasonMode, ['meteorological', 'astronomical'], 'meteorological'),
      hemisphere: pick(c.hemisphere, ['north', 'south'], 'north'),
      timeZone: (c.timezone || '').trim() || undefined,
      contactActiveOpen: c.contactActiveState !== 'closed',
    };

    if (!isValidTimeZone(this.cfg.timeZone)) {
      this.log.warn(`Ungültige Zeitzone "${this.cfg.timeZone}" – verwende Systemzeit.`);
      this.cfg.timeZone = undefined;
    }

    api.on('didFinishLaunching', () => this.setup());
    api.on('shutdown', () => this.timer && clearInterval(this.timer));
  }

  /** Von Homebridge für jedes gecachte Accessory aufgerufen. */
  configureAccessory(accessory) {
    this.cached.set(accessory.UUID, accessory);
  }

  setup() {
    const { names } = this.cfg;
    const wanted = [];

    if (this.cfg.showSeasons) {
      for (const key of SEASONS) {
        wanted.push({
          id: `season:${key}`,
          name: names[key],
          type: this.cfg.seasonsType,
          model: 'Jahreszeit',
          isActive: (now) => currentSeason(now, this.cfg) === key,
        });
      }
    }
    if (this.cfg.showMonths) {
      MONTHS.forEach((key, i) => {
        wanted.push({
          id: `month:${key}`,
          name: names.months[i],
          type: this.cfg.monthsType,
          model: 'Monat',
          isActive: (now) => currentMonthIndex(now, this.cfg.timeZone) === i,
        });
      });
    }

    const wantedUUIDs = new Set();
    const toRegister = [];

    for (const def of wanted) {
      const uuid = this.api.hap.uuid.generate(`${PLUGIN_NAME}:${def.id}`);
      wantedUUIDs.add(uuid);
      let accessory = this.cached.get(uuid);
      if (!accessory) {
        accessory = new this.api.platformAccessory(def.name, uuid);
        toRegister.push(accessory);
      }
      accessory.context.id = def.id;
      this.tiles.push(this.prepareTile(accessory, def));
    }

    if (toRegister.length) {
      this.api.registerPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, toRegister);
    }

    // Nicht mehr gewünschte Kacheln entfernen (z. B. Monate abgeschaltet)
    const stale = [...this.cached.values()].filter((a) => !wantedUUIDs.has(a.UUID));
    if (stale.length) {
      this.api.unregisterPlatformAccessories(PLUGIN_NAME, PLATFORM_NAME, stale);
      this.log.info(`${stale.length} nicht mehr benötigte Kachel(n) entfernt.`);
    }

    this.logSchedule();
    this.update(true);
    this.timer = setInterval(() => this.update(false), CHECK_INTERVAL_MS);
  }

  serviceFor(type) {
    const S = this.Service;
    return { switch: S.Switch, contact: S.ContactSensor, occupancy: S.OccupancySensor, motion: S.MotionSensor }[type];
  }

  prepareTile(accessory, def) {
    const C = this.Characteristic;
    const wantedService = this.serviceFor(def.type);

    // Dienste anderer Darstellungsarten entfernen (Wechsel in der Konfiguration)
    for (const t of DISPLAY_TYPES) {
      const S = this.serviceFor(t);
      if (S === wantedService) continue;
      const old = accessory.getService(S);
      if (old) accessory.removeService(old);
    }

    accessory.getService(this.Service.AccessoryInformation)
      .setCharacteristic(C.Manufacturer, 'homebridge-jahreszeiten')
      .setCharacteristic(C.Model, def.model)
      .setCharacteristic(C.SerialNumber, def.id)
      .setCharacteristic(C.FirmwareRevision, pkg.version);

    const service = accessory.getService(wantedService) || accessory.addService(wantedService, def.name);
    service.setCharacteristic(C.Name, def.name);
    if (!service.testCharacteristic(C.ConfiguredName)) service.addOptionalCharacteristic(C.ConfiguredName);
    service.setCharacteristic(C.ConfiguredName, def.name);

    const tile = { accessory, service, def, active: null };
    const char = this.mainCharacteristic(def.type);

    service.getCharacteristic(char).onGet(() => this.hapValue(def.type, def.isActive(new Date())));

    if (def.type === 'switch') {
      // Schalter sind nur Anzeige: manuelles Umschalten wird zurückgesetzt
      service.getCharacteristic(char).onSet((value) => {
        const actual = def.isActive(new Date());
        if (Boolean(value) !== actual) {
          this.log.info(`"${def.name}" wird automatisch gesteuert – manuelle Änderung zurückgesetzt.`);
          setTimeout(() => service.updateCharacteristic(char, actual), 500);
        }
      });
    }
    return tile;
  }

  mainCharacteristic(type) {
    const C = this.Characteristic;
    return { switch: C.On, contact: C.ContactSensorState, occupancy: C.OccupancyDetected, motion: C.MotionDetected }[type];
  }

  hapValue(type, active) {
    const C = this.Characteristic;
    switch (type) {
      case 'contact': {
        const open = this.cfg.contactActiveOpen ? active : !active;
        return open ? C.ContactSensorState.CONTACT_NOT_DETECTED : C.ContactSensorState.CONTACT_DETECTED;
      }
      case 'occupancy':
        return active ? C.OccupancyDetected.OCCUPANCY_DETECTED : C.OccupancyDetected.OCCUPANCY_NOT_DETECTED;
      default:
        return active; // Switch.On / MotionDetected
    }
  }

  update(initial) {
    const now = new Date();
    for (const tile of this.tiles) {
      const active = tile.def.isActive(now);
      if (active === tile.active) continue;
      tile.active = active;
      tile.service.updateCharacteristic(this.mainCharacteristic(tile.def.type), this.hapValue(tile.def.type, active));
      if (active) this.log.info(`${initial ? 'Aktiv' : 'Gewechselt auf'}: ${tile.def.name}`);
    }
  }

  logSchedule() {
    const { seasonMode, hemisphere, timeZone } = this.cfg;
    this.log.info(
      `Jahreszeiten: ${seasonMode === 'astronomical' ? 'astronomisch' : 'meteorologisch'}, ` +
      `${hemisphere === 'south' ? 'Südhalbkugel' : 'Nordhalbkugel'}, ` +
      `Zeitzone: ${timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone}`,
    );
    if (this.cfg.showSeasons && seasonMode === 'astronomical') {
      const y = new Date().getUTCFullYear();
      const fmt = (d) => d.toLocaleString('de-DE', { timeZone, dateStyle: 'medium', timeStyle: 'short' });
      this.log.debug(`Astronomische Termine ${y}: ${[0, 1, 2, 3].map((i) => fmt(astronomicalEvent(y, i))).join(' | ')}`);
    }
  }
}
