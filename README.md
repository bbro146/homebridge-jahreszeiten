# homebridge-jahreszeiten

[![npm](https://img.shields.io/npm/v/homebridge-jahreszeiten)](https://www.npmjs.com/package/homebridge-jahreszeiten)
[![GitHub](https://img.shields.io/github/license/bbro146/homebridge-jahreszeiten)](https://github.com/bbro146/homebridge-jahreszeiten/blob/main/LICENSE)

Homebridge-Plugin (Homebridge 2.x und 1.8+), das die **aktuelle Jahreszeit** und den **aktuellen Monat** als einzelne Kacheln in Apple Home zeigt:

- 4 Kacheln: Frühling, Sommer, Herbst, Winter
- 12 Kacheln: Januar bis Dezember

Genau eine Jahreszeit und genau ein Monat ist jeweils aktiv. Die Umschaltung passiert automatisch nach Datum und Uhrzeit (Prüfung alle 30 Sekunden, Monatswechsel um 00:00 Uhr in der eingestellten Zeitzone).

## Darstellung

Frei wählbar – global oder getrennt für Jahreszeiten und Monate:

| Typ | Aktive Kachel | Hinweis |
|---|---|---|
| Schalter | Ein | Nur Anzeige: manuelles Umschalten wird nach 0,5 s zurückgesetzt |
| Kontaktsensor | Offen (einstellbar) | Erscheint hervorgehoben in Apple Home |
| Anwesenheitssensor | Anwesenheit erkannt | |
| Bewegungssensor | Bewegung erkannt | Kann Benachrichtigungen auslösen – ggf. in Home abschalten |

Alle Typen eignen sich als Auslöser für Automationen in Apple Home („Wenn Frühling eingeschaltet wird …“).

## Jahreszeiten

- **Meteorologisch** (Standard): 1. März, 1. Juni, 1. September, 1. Dezember
- **Astronomisch**: exakte Tagundnachtgleichen und Sonnenwenden, minutengenau berechnet (Meeus), ohne Internet
- Nord- oder Südhalbkugel wählbar

## Konfiguration

Am einfachsten über die Homebridge-Oberfläche. Manuell:

```json
{
  "platform": "Jahreszeiten",
  "name": "Jahreszeiten",
  "showSeasons": true,
  "showMonths": true,
  "displayType": "switch",
  "seasonsDisplayType": "contact",
  "monthsDisplayType": "switch",
  "seasonMode": "meteorological",
  "hemisphere": "north",
  "timezone": "Europe/Berlin",
  "contactActiveState": "open",
  "language": "de"
}
```

| Option | Werte | Standard |
|---|---|---|
| `showSeasons` / `showMonths` | `true` / `false` | `true` |
| `displayType` | `switch`, `contact`, `occupancy`, `motion` | `switch` |
| `seasonsDisplayType` / `monthsDisplayType` | wie oben, überschreibt `displayType` | – |
| `seasonMode` | `meteorological`, `astronomical` | `meteorological` |
| `hemisphere` | `north`, `south` | `north` |
| `timezone` | IANA-Zeitzone, z. B. `Europe/Berlin` | Systemzeit |
| `contactActiveState` | `open`, `closed` | `open` |
| `language` | `de`, `en` | `de` |

**Docker-Hinweis:** Container laufen oft in UTC. Setze `timezone` auf `Europe/Berlin` (oder `TZ=Europe/Berlin` im Container), sonst springt der Monat erst um 01:00/02:00 Uhr um.

Wird die Darstellungsart geändert, bleiben die Kacheln (und damit Raum-Zuordnung) erhalten; nur der Dienst-Typ wechselt. Automationen, die eine Kachel nutzen, müssen nach einem Typwechsel neu angelegt werden.

## Installation

### Aus der Paketdatei (z. B. Docker auf Synology)

1. `homebridge-jahreszeiten-1.0.0.tgz` in den Homebridge-Datenordner kopieren (das Volume, das im Container als `/homebridge` eingebunden ist).
2. In der Homebridge-Oberfläche das Terminal öffnen (oben rechts ⋮ → Terminal) und ausführen:
   ```sh
   cd /homebridge && npm install ./homebridge-jahreszeiten-1.0.0.tgz
   ```
3. Homebridge neu starten, Plugin unter „Plugins“ konfigurieren, erneut neu starten.

### Über npm (nach Veröffentlichung)

In der Homebridge-Oberfläche unter „Plugins“ nach `homebridge-jahreszeiten` suchen, oder:

```sh
npm install -g homebridge-jahreszeiten
```

### Direkt von GitHub

```sh
cd /homebridge && npm install github:bbro146/homebridge-jahreszeiten
```

## Fehler & Wünsche

Bitte als Issue melden: https://github.com/bbro146/homebridge-jahreszeiten/issues

## Test

```sh
npm test
```

## Lizenz

MIT
