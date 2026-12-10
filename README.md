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
| Referenzfall B: Sonderprozesse, Implementierungsteam, Umlage über die Laufzeit, fünf Schichtmodelle, OtO-Werte mit Angebotswährung, GWG; 74 Prüfungen | `test/fall-b-test.js`, `test/fall-b.js`, `test/daten/kalk-v61-fallB.json` |
| Referenzfall D: Teiljahre unter 12 Monaten und Projekt innerhalb eines Jahres; 80 Prüfungen | `test/teiljahre-test.js`, `test/fall-d.js`, `test/daten/kalk-v61-fallD1.json`, `…D2.json` |
| Referenzfall C: Kundenprojekt P2 (Mappe V6.0, anonymisiert) als Import der Mappe, gegen deren gespeicherte Ergebnisse; 305 Prüfungen | `test/fall-c-test.js`, `test/daten/fall-c-projekt.json`, `test/daten/kalk-v60-fallC.json` |
| Import aus der Mappe V6.1 (Nr. 15): Projektakte mit Herkunft je Wert und Hinweisen; Fälle A, B, D1, D2 wie Mappe und Projekt von Hand; 277 Prüfungen | `src/import-v61.js`, `tools/v61-import/zellen.py`, `test/import-test.js`, `test/daten/zellen-v61-fall*.json` |
| Kostenträgerrechnung: Preise wie V6.1 über den Kostenweg, Laufzeitumsatz, Überleitung, Preisregeln, Treiber, Bänder, Abruf, Eingabeprüfung; 88 Prüfungen | `test/kostentraeger-test.js` |
| Varianten, eingefrorene Stände mit Prüfsumme, Export mit Vermerk „Entwurf“, Richtwerte | `src/varianten.js` |
| Risiko bei festem Angebot mit Gleitklausel, Mengenbändern und Mindestmengen; Kipppunkte, Tornado, Ereignisrisiken, symmetrische Spannen; 70 Prüfungen | `src/risiko.js`, `test/risiko-test.js` |
| Monte-Carlo auf derselben Bewertung: Ereignisse, Korrelation, Preissicht, Preisuntergrenze, Einfluss je Parameter; Urteil zum Risikosatz nur mit Spannen aus der Nachkalkulation | `src/monte-carlo.js` |
| Übernahme aus dem Prozesszeitentool: Brutto-FTE, Abdeckungsstunden, Schichtzuschlag, Vorschlag für die Verteilung; 38 Prüfungen | `src/uebernahme.js`, `test/uebernahme-test.js`, `tools/pzt-uebergabe/` |
| Fremdpersonal, CBD-Tabelle mit Kundenformat und Open Book, Kosten bei anderen Mengen, Varianten, Stände, Richtwerte, Monte-Carlo; 99 Prüfungen | `test/erweiterungen-test.js` |
| Schema der Projektakte: 204 Felder mit Typ, Verweisen und Erklärung, Prüfung beim Laden, Dateihülle mit Formatversion; 79 Prüfungen | `src/schema.js`, `test/schema-test.js`, Feldreferenz `docs/PROJEKTAKTE.md` (`node tools/schema-doku.js`) |
| Erzeugung der Sollwerte aus der Excel-Mappe (LibreOffice) | `tools/referenzfall/` |
| Konzept Rechenkern: Datenmodell, Rechenregeln, Preisbaustein-Modell, Befunde der V6.1, Schnittstellen, Szenarien | `docs/KONZEPT-RECHENKERN.md` |
| Bedienkonzept | `docs/KONZEPT-UX.md` |
| Entscheidungen für den Umbau des Kerns (Stand 10.12.2026) | `docs/ENTSCHEIDUNGEN.md` |

```bash
npm test
```

```js
const K = require('./src/kalk-kern.js');
const R = K.rechne(projekt);                  // Kostenträgerrechnung nach docs/ENTSCHEIDUNGEN.md
const E = K.rechne(projekt, { excel: true }); // rechnet wie die V6.1, für die Abnahme
// R.kostentraeger, R.laufzeitumsatz, R.ueberleitung (Ampel, EBITA, Freigabe), R.cbd (CBD-Tabelle, Open Book), R.gv[jahr], R.hinweise
// Bei Eingabefehlern: R.gesperrt === true, R.fehler; K.pruefe(projekt) prüft allein
const RS = K.rechne(projekt, { mengen: { pb1: 0.8 } }); // RS.szenario: Kosten bei 80 % der Menge, Preise bleiben

const V = require('./src/varianten.js');
const v = V.variante(projekt, 'Zweischicht', (P) => { /* Projekt ändern */ });
V.vergleiche(projekt, [v]);                               // Kennzahlen nebeneinander, geänderte Eingaben
const stand = V.friere(projekt, { titel: 'Runde 1', bearbeiter: 'Vertrieb', stammdaten: '2026-11' });
V.exportDaten(stand);                                     // Preisblatt-Daten mit Vermerk; V.exportDaten(projekt) → „Entwurf“

const RI = require('./src/risiko.js');                    // Spannen, Ereignisse, Korrelationen: projekt.risiko
RI.kipppunkte(projekt);                                   // je Parameter: ab welchem Wert Zielmarge verfehlt, ab wann Verlust
RI.tornado(projekt);                                      // Ergebnis an den Enden jeder Spanne und je Ereignis, nach Wirkung sortiert

const MC = require('./src/monte-carlo.js');
const sim = MC.simuliere(projekt, null, { n: 1000, sicherheit: 0.9 });   // null: Vorschlag + Spannen der Projektakte
// sim.wahrscheinlichkeit.zielVerfehlt, sim.risikopruefung (urteil nur mit grundlage 'nachkalkulation'), sim.ereignisse, sim.einfluss

const UE = require('./src/uebernahme.js');                // U = Datei „JSON für die Kalkulation“ aus dem Prozesszeitentool
const { projekt: neu, aenderungen, hinweise } = UE.uebernimm(projekt, U, { lohngruppen: { f1: 7 } });

// Import aus der Mappe: python3 -I tools/v61-import/zellen.py mappe.xlsx zellen.json
const IM = require('./src/import-v61.js');
const imp = IM.importiere(zellen);                        // { projekt, hinweise, herkunft, version }
K.rechne(imp.projekt, { excel: true, excelVersion: imp.version }); // rechnet wie die Mappe

const SCH = require('./src/schema.js');
const text = JSON.stringify(SCH.datei(projekt, { titel: 'Angebot' }));   // speichern mit Hülle und Formatversion
const { projekt: geladen, fehler, hinweise } = SCH.lies(text);          // lesen, ältere Versionen heben, prüfen
```

Ein Lauf dauert rund 0,2 ms, mit fünf Bandpreisen rund 1 ms; 10.000 Monte-Carlo-Läufe für Referenzfall A brauchen in Node je nach Rechner
3 bis 6 s.

## Nächste Schritte

Siehe `docs/ENTSCHEIDUNGEN.md`, `docs/KONZEPT-RECHENKERN.md`, Abschnitt 10, und `docs/KONZEPT-UX.md`, Abschnitt 5.
