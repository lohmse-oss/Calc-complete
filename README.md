# Calc-complete – Kalkulations- und Angebotstool

Vereinheitlichtes Kalkulations- und Angebotstool für die Kontraktlogistik. Es löst die Excel-Mappe
`LOG_KALKULATIONSTOOL V6.1` ab und führt die Ergebnisse der Planungswerkzeuge zusammen:

- [Prozessplaner](https://github.com/lohmse-oss/Prozessplaner) (Prozesszeiten, FTE, Schicht- und Betriebsplanung)
- [Lagerplaner](https://github.com/lohmse-oss/Lagerplaner) (Flächen, Lagertechnik, Investitionen)
- [PCF](https://github.com/lohmse-oss/PCF) (Prozess- und Preisbaustein-Katalog)

Ziel: Preisbestimmung aus einer durchgängigen Kette Menge → Prozesse → Ressourcen → Kosten → Preis, mit Szenarien und
Monte-Carlo-Simulation.

## Stand: Phase 0

| Ergebnis | Datei |
|---|---|
| Rechenkern (reine Funktionen, Browser und Node): Kostenträger-Stückkostenrechnung, Excel-Modus für die Abnahme | `src/kalk-kern.js` |
| Abgleich mit der V6.1: Referenzfall A, 86 Prüfungen, alle bestanden | `test/kalk-kern-test.js`, `test/fall-a.js`, `test/daten/kalk-v61-fallA.json` |
| Kostenträgerrechnung: Preise wie V6.1 über den Kostenweg, Laufzeitumsatz, Überleitung, Preisregeln, Treiber, Bänder, Abruf, Eingabeprüfung; 86 Prüfungen | `test/kostentraeger-test.js` |
| Erzeugung der Sollwerte aus der Excel-Mappe (LibreOffice) | `tools/referenzfall/` |
| Konzept Rechenkern: Datenmodell, Rechenregeln, Preisbaustein-Modell, Befunde der V6.1, Schnittstellen, Szenarien | `docs/KONZEPT-RECHENKERN.md` |
| Bedienkonzept | `docs/KONZEPT-UX.md` |
| Entscheidungen für den Umbau des Kerns (Stand 09.12.2026) | `docs/ENTSCHEIDUNGEN.md` |

```bash
npm test
```

```js
const K = require('./src/kalk-kern.js');
const R = K.rechne(projekt);                  // Kostenträgerrechnung nach docs/ENTSCHEIDUNGEN.md
const E = K.rechne(projekt, { excel: true }); // rechnet wie die V6.1, für die Abnahme
// R.kostentraeger, R.laufzeitumsatz, R.ueberleitung (Ampel, EBITA, Freigabe), R.gv[jahr], R.hinweise
// Bei Eingabefehlern: R.gesperrt === true, R.fehler; K.pruefe(projekt) prüft allein
```

Ein Lauf dauert rund 0,2 ms, mit fünf Bandpreisen rund 1 ms.

## Nächste Schritte

Siehe `docs/ENTSCHEIDUNGEN.md`, `docs/KONZEPT-RECHENKERN.md`, Abschnitt 10, und `docs/KONZEPT-UX.md`, Abschnitt 5.
