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
| Rechenkern (Prototyp, reine Funktionen, Browser und Node) | `src/kalk-kern.js` |
| Abgleich mit der V6.1: Referenzfall A, 86 Prüfungen, alle bestanden | `test/kalk-kern-test.js`, `test/daten/kalk-v61-fallA.json` |
| Erzeugung der Sollwerte aus der Excel-Mappe (LibreOffice) | `tools/referenzfall/` |
| Konzept Rechenkern: Datenmodell, Rechenregeln, Preisbaustein-Modell, Befunde der V6.1, Schnittstellen, Szenarien | `docs/KONZEPT-RECHENKERN.md` |
| Bedienkonzept | `docs/KONZEPT-UX.md` |
| Entscheidungen für den Umbau des Kerns (Stand 09.12.2026) | `docs/ENTSCHEIDUNGEN.md` |

```bash
npm test
```

```js
const K = require('./src/kalk-kern.js');
const R = K.rechne(projekt);              // Vorschlag (korrigierte Regeln)
const E = K.rechne(projekt, { excel: true }); // rechnet wie die V6.1, für den Abgleich
// R.gv[jahr], R.bloecke, R.preise, R.hinweise
```

Ein Lauf dauert rund 0,13 ms; 10.000 Monte-Carlo-Läufe brauchen damit gut eine Sekunde.

## Nächste Schritte

Siehe `docs/ENTSCHEIDUNGEN.md`, `docs/KONZEPT-RECHENKERN.md`, Abschnitt 10, und `docs/KONZEPT-UX.md`, Abschnitt 5.
