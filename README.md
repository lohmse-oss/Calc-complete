# Calc-complete – Kalkulations- und Angebotstool

Vereinheitlichtes Kalkulations- und Angebotstool für die Kontraktlogistik. Es löst die Excel-Mappe
`LOG_KALKULATIONSTOOL V6.1` ab und führt die Ergebnisse der Planungswerkzeuge zusammen:

- [Prozessplaner](https://github.com/lohmse-oss/Prozessplaner) (Prozesszeiten, FTE, Schicht- und Betriebsplanung)
- [Lagerplaner](https://github.com/lohmse-oss/Lagerplaner) (Flächen, Lagertechnik, Investitionen)
- [PCF](https://github.com/lohmse-oss/PCF) (Prozess- und Preisbaustein-Katalog)

Ziel: Preisbestimmung aus einer durchgängigen Kette Menge → Prozesse → Ressourcen → Kosten → Preis, mit Szenarien und
Monte-Carlo-Simulation.

## Stand: Stufe 4 (Bewerten und Abgeben)

| Ergebnis | Datei |
|---|---|
| Rechenkern (reine Funktionen, Browser und Node): Kostenträger-Stückkostenrechnung, Excel-Modus für die Abnahme | `src/kalk-kern.js` |
| Abgleich mit der V6.1: Referenzfall A, dazu Tarif je Jahr und Zinsen mit Restwert ohne Excel-Modus; 94 Prüfungen, alle bestanden | `test/kalk-kern-test.js`, `test/fall-a.js`, `test/daten/kalk-v61-fallA.json` |
| Referenzfall B: Sonderprozesse, Implementierungsteam, Umlage über die Laufzeit, fünf Schichtmodelle, OtO-Werte mit Angebotswährung, GWG; 74 Prüfungen | `test/fall-b-test.js`, `test/fall-b.js`, `test/daten/kalk-v61-fallB.json` |
| Referenzfall D: Teiljahre unter 12 Monaten und Projekt innerhalb eines Jahres; 80 Prüfungen | `test/teiljahre-test.js`, `test/fall-d.js`, `test/daten/kalk-v61-fallD1.json`, `…D2.json` |
| Referenzfall C: Kundenprojekt P2 (Mappe V6.0, anonymisiert), gegen deren gespeicherte Ergebnisse; 305 Prüfungen | `test/fall-c-test.js`, `test/daten/fall-c-projekt.json`, `test/daten/kalk-v60-fallC.json` |
| Kostenträgerrechnung: Preise wie V6.1 über den Kostenweg, Laufzeitumsatz, Überleitung, Preisregeln, Treiber, Schlüssel für Gemeinkosten, Bänder, Abruf, Eingabeprüfung, Festanteil der Gleitklausel, Nachkommastellen, Lohnkette mit Zuschlägen in der Abwesenheit und beitragsfreien Zuschlägen (§ 3b EStG), Abrufstunden zu Vollkosten, EBITA vor kalkulatorischen Zinsen, Zuschläge je Kostenblock, Kostenposition und Jahr mit Kosten + Handling; 244 Prüfungen | `test/kostentraeger-test.js` |
| Ergebnisrechnung (23.12.2026): Nutzungsdauer und Verwertung, Zinsen auf gebundenes Kapital, Bezug je Monat, Jahr oder einmalig, Umlagen vom angebotenen Umsatz, Gross Profit und Mindest-GP-Marge, Saison auf Werten aus dem Prozesszeitentool | `test/ergebnisrechnung-test.js` |
| Meldungen (23.12.2026): Hinweise des Lagerplaners auf Miete und Gerätezahl entfallen, sobald die Kalkulation den Wert führt; Dialog der Übernahme ohne technische Feldnamen | `test/zahl-test.js` |
| Varianten, eingefrorene Stände mit Prüfsumme, Export mit Vermerk „Entwurf“, Richtwerte | `src/varianten.js` |
| Risiko bei festem Angebot mit Gleitklausel, Mengenbändern und Mindestmengen; Kipppunkte, Tornado, Ereignisrisiken, Malus je Vorfall oder vom Monatsumsatz (Nr. 117), symmetrische Spannen; 91 Prüfungen | `src/risiko.js`, `test/risiko-test.js` |
| Monte-Carlo auf derselben Bewertung: Ereignisse, Korrelation, Preissicht, Preisuntergrenze, Einfluss je Parameter; Urteil zum Risikosatz nur mit Spannen aus der Nachkalkulation | `src/monte-carlo.js` |
| Übernahme aus dem Prozesszeitentool: Brutto-FTE, Abdeckungsstunden, Schichtzuschlag mit steuerfreiem Teil, Vorschlag für die Verteilung, Zuordnung der Preisbausteine, Arbeitstage des Kunden, Lohngruppe je Qualifikation, Einheit und Jahresmengen der Preisbausteine; 88 Prüfungen | `src/uebernahme.js`, `test/uebernahme-test.js`, `tools/pzt-uebergabe/` |
| Übernahme ohne Tarif aus dem Prozesszeitentool 3 (`pzt-uebergabe` Formatversion 2): Bedarf aus Personenstunden mit dem Kalender der Kalkulation, Schichtzuschlag aus der Zeitstruktur mit dem Zuschlagswerk der Kalkulation, Netto-FTE als Auskunft, Wechsel von Formatversion 1 (Nr. 50); 202 Prüfungen | `src/uebernahme.js`, `src/pzt/abdeckung.js`, `test/uebernahme-ohne-tarif-test.js`, `test/daten/pzt-uebergabe-beispiel-v2.json` |
| Pause aus dem Prozesszeitentool (ab 2.18): Die Übergabe ohne Tarif nennt Arbeitsstunden ohne Pause, Pausenstunden und die Pausenregelung der Planung. Ob die Pause bezahlt wird, regelt die Kalkulation unter *Kalender, Lohn & Schicht* (unbezahlt, bezahlt mit oder ohne Schichtzuschlag); die Köpfe folgen den Arbeitsstunden, bezahlt werden Arbeit und Pause (Nr. 58) | `src/uebernahme.js`, `src/kalk-kern.js` (`bezahltePause`), `test/uebernahme-ohne-tarif-test.js`, `test/daten/pzt-uebergabe-beispiel-pause.json` |
| Geräte aus dem Prozesszeitentool 3 (Block `geraete` der `pzt-uebergabe`): Anzahl je Jahr als Leasingposition oder Investition, Verteilung aus den Einsatzstunden je Preisbaustein, Preis aus der Kalkulation, Vorrang des Lagerplaners bei gleichem Fahrzeugtyp, Variante des Mengengerüsts im Vermerk (Nr. 51); 60 Prüfungen | `src/uebernahme.js`, `src/app/09b-uebernahme.js`, `test/uebernahme-geraete-test.js`, `test/daten/pzt-uebergabe-beispiel-geraete.json` |
| Projektmappe: gemeinsamer Ordner mit den Kalkulationen (Unterordner `kalkulation`) und den freigegebenen Ständen der Planungswerkzeuge (zum Beispiel synchronisierter SharePoint-Ordner, Edge oder Chrome). Karte in *2 Übernahme & Abgleich* mit dem neuesten Stand je Übergabe und dem Stand gegenüber der letzten Übernahme; ein neuerer Stand ist eine gelbe Prüfung; Übernahme über den bekannten Dialog (Nr. 52) | `src/pzt/mappe.js`, `src/app/09g-mappe.js`, `src/uebernahme.js` (`standZu`), `test/mappe-test.js`, `test/mappe-ui-test.js` |
| Ergebnis der Kalkulation in die Projektmappe freigeben (Format `kalk-ergebnis`) für den Leitstand: Management-Summary, OtO-Werte, GuV je Jahr, Preise; Abweichung vom Arbeitsstand als Prüfung (Nr. 56); Rückfrage bei einem fremden Ergebnis (Nr. 115); Abgabe eines freigegebenen Stands mit Preisanlage (Nr. 116) | `src/ergebnis.js`, `src/app/09g-mappe.js`, `src/app/09q-abgeben.js`, `test/ergebnis-test.js`, `test/mappe-ui-test.js` |
| Prüfungen abhaken mit Grund und Kürzel; geführter Ablauf: neue Stände beim Zurückkehren erkennen, alles Neue nacheinander übernehmen (Nr. 65) | `src/pzt/pruefvermerke.js`, `src/app/09h-abhaken.js`, `src/app/09i-ablauf.js`, `test/mappe-ui-test.js` |
| Vorgaben des Leitstands übernehmen (Format `ls-vorgaben`): Preisbausteine mit Einheit und Mengen je Jahr; Eingaben der Kalkulation bleiben führend (übersteuert, Konflikt im Dialog); das Prozesszeitentool liefert für verknüpfte Preisbausteine keine Mengen mehr (Nr. 57) | `src/uebernahme.js` (`uebernimmLeitstand`), `src/app/09b-uebernahme.js`, `src/app/09g-mappe.js`, `test/uebernahme-leitstand-test.js` |
| Beschaffung der Geräte führt die Kalkulation: Knopf „Kauf statt Leasing“ bzw. „Leasing statt Kauf“ im Detail; der Lagerplaner gibt sie nur beim Anlegen vor (Nr. 55) | `src/uebernahme.js` (`wechsleBeschaffung`), `src/app/07-ressourcen.js` |
| Übernahme aus dem Lagerplaner (Halle mit Miete, Stückliste, Flurförderzeuge) und Abgleich für beide Werkzeuge: übersteuerte Werte bleiben (Jahreswerte je Jahr), Konflikte werden gemeldet; Nutzungsszenario der Lagerplanung (optional), Nebenkosten der Halle, Stellplätze und Bestand für einen Lagerbaustein, Richtwerte für Kauf oder Leasing der Fahrzeuge; 80 Prüfungen | `src/uebernahme.js`, `test/lager-test.js`, `tools/lp-uebergabe/`, Beispiel `test/daten/lp-uebergabe-beispiel.json` |
| Auswahl je Position mit Grund, Verzicht auf einen Stand, Regalanlage als ein Anlagegut, Regiesätze je Rolle und Tagesart in der Angebotsunterlage (30.12.2026, Nr. 107–109) | `src/lager-auswahl.js`, `src/regiesaetze.js`, `test/lager-test.js`, `test/regiesaetze-test.js`, `test/auswahl-ui-test.js` |
| Zahlenfelder lesen Tausenderpunkte eindeutig und rechnen (`12*250`, `12:4`, `+10 %`), gleich in allen Werkzeugen; geprüft Taste für Taste | `src/pzt/zahl.js`, `test/zahl-test.js` |
| Eine genutzte Lohngruppe ohne Stundenlohn (0 €/h) ist ein Fehler und sperrt die Freigabe; übernommene Geräte, Regale und Flächen ohne Preis sind zu prüfen; „nicht machbar“ und Hinweise des Lagerplaners stehen in *Übernahme & Abgleich* und in den Prüfungen | `src/kalk-kern.js` (`lohnFehlt`), `src/app/09b-uebernahme.js` |
| Import von Preisbausteinen und Mengen aus Excel oder CSV: Spaltenerkennung, Jahresspalten, Zahlenformate, Fehlerzeilen, Ergänzen und Ersetzen (Nr. 44); 24 Prüfungen | `src/tabellen-import.js`, `test/import-test.js` |
| Fremdpersonal, CBD-Tabelle mit Kundenformat und Open Book, Kosten bei anderen Mengen, Varianten, Stände, Richtwerte, Monte-Carlo; 100 Prüfungen | `test/erweiterungen-test.js` |
| Hilfsrechnung Schichtplan je Funktion: Schichten mit Beginn, Ende, Wochentagen und Köpfen ergeben Einsatzstunden, Brutto-FTE und Schichtzuschlag je Jahr mit Feiertagen nach Land und Region und einem gewählten Zuschlagswerk; rechnet mit dem Rechenbaustein des Prozesszeitentools (Kopien in `src/pzt/`, `node tools/pzt-sync.js`); 30 Prüfungen (ENTSCHEIDUNGEN Abschnitt O) | `src/schichthilfe.js`, `src/app/07a-schichthilfe.js`, `test/schichthilfe-test.js` |
| Schema der Projektakte: 308 Felder mit Typ, Verweisen und Erklärung, Prüfung beim Laden, Dateihülle mit Formatversion; 80 Prüfungen | `src/schema.js`, `test/schema-test.js`, Feldreferenz `docs/PROJEKTAKTE.md` (`node tools/schema-doku.js`) |
| Angebotsabgabe: FTE und Umsatz je Stunde (OtO), Regiesatz der Flurförderzeuge, Optionszeitraum über das Vertragsende, Freigabe nach vier Augen mit Rolle, Ausgang des Angebots; 64 Prüfungen | `src/kalk-kern.js`, `src/varianten.js`, `test/abgabe-test.js` |
| Stammdaten je Gesellschaft (Sätze, Lohn, Kalender, Mietnebenkosten, Spannen, Historie): Format, Prüfung, Anwenden mit Abweichungen, Vorlage, Richtwerte; **technisch vorgesehen, in der Oberfläche abgeschaltet**; 37 Prüfungen | `src/stammdaten.js`, `src/app/09e-stammdaten.js`, `test/stammdaten-test.js` |
| Oberfläche: eine HTML-Datei, offline im Browser; 22 Schritte von Projekt bis Angebotsunterlage, Übernahme mit Dialog, Herkunft und Abgleich, Satzmatrix mit Schnellwahl und Sätzen je Jahr, eigene Zuschläge je Kostenposition, Wasserfall, Verteilung, Preisblatt mit Preis-Mengen-Kurve, Prüfungen mit Ampel, Speichern als `.calc.json`, CSV-Export, Sammelverteilung, Risiko mit Tornado und Simulation, Varianten mit Hebeln, Management-Summary, Stände mit Vier-Augen-Freigabe und Rundenvergleich, Preisanlage mit Vermerk und Kostenausweis; Import von Preisbausteinen mit Dialog; Oberflächentest mit 238 Prüfungen | `dist/kalkulationstool.html` (gebaut aus `src/index.html`, `src/style.css`, `src/app/`, `build.js`), `test/ui-test.js` |
| Gestaltung: Kopf und Leisten blau, Arbeitsfläche weiß, ohne Marke (ein Farbschema, Arial, Orange sparsam), Zustände als Form und Wort „Fehler / Zu prüfen / In Ordnung“, Hinweise im weißen Kasten, Druck auf Weiß (Nr. 59, 64) | `src/style.css`, `src/app/02c-titeltipp.js`, `test/gestaltung-test.js` |
| Grobkalkulation aus Fläche, Mengen und Richtwerten (Nr. 40): Richtwerttabelle mit Quelle je Wert (Leistungswerte aus dem PCF-Katalog, übrige Werte aus Fall C), Kennzeichen „Richtwert“, Vermerk des Kostenanteils; 64 Prüfungen | `src/grobkalkulation.js`, `src/app/09f-grob.js`, `test/grob-test.js`, Abgleich mit dem Katalog `tools/pcf-abgleich.js` |
| Erzeugung der Sollwerte aus der Excel-Mappe (LibreOffice) | `tools/referenzfall/` |
| Konzept Rechenkern: Datenmodell, Rechenregeln, Preisbaustein-Modell, Befunde der V6.1, Schnittstellen, Szenarien | `docs/KONZEPT-RECHENKERN.md` |
| Bedienkonzept | `docs/KONZEPT-UX.md` |
| Entscheidungen für den Umbau des Kerns, Nr. 1–30 (Stand 11.12.2026) | `docs/ENTSCHEIDUNGEN.md` |
| Offene Punkte mit Zuständigkeit (Stammdaten, Werte, Pilot, Betrieb) | `docs/OFFENE-PUNKTE.md` |
| Literaturabgleich an den Originalen (29.12.2026): neun Fachquellen im Volltext gegen Code und Dokumentation gelesen, alle Fundstellen gegengelesen; keine Änderung an Code oder Werten | `docs/LITERATURABGLEICH-ORIGINALE.md`, Anhang `docs/LITERATURABGLEICH-ORIGINALE-ANHANG.md` |
| Freigabe: Verlust durch gerundete Preise geht an die Geschäftsführung (Nr. 118); wahrscheinlich vertippte Mengen brauchen eine Begründung, Einfrieren braucht einen Bearbeiter (Nr. 119) | `src/kalk-kern.js`, `src/app/09k-freigabe.js`, `src/app/09d-abgabe.js` |
| Schichtzuschlag folgt dem Zuschlagswerk auch nach der Übernahme (Nr. 122); mehrfach angelegte gleiche Kosten brauchen eine Begründung (Nr. 123) | `src/uebernahme.js`, `src/app/09-pruefung.js`, `src/app/09k-freigabe.js` |

**Oberfläche:** `dist/kalkulationstool.html` im Browser öffnen (Doppelklick genügt), dann „Beispiel öffnen“ oder „Neue
Kalkulation“. Gespeichert wird als Datei; bis dahin hält der Browser einen Entwurf. Übergaben der Planungswerkzeuge lädt
*Datei › Importieren › Übergabe übernehmen …* (zum Ausprobieren: `test/daten/lp-uebergabe-beispiel.json`, `test/daten/pzt-uebergabe-beispiel.json`).

```bash
npm test           # Rechenkern, Schema, Referenzfälle
npm run build      # dist/kalkulationstool.html aus den Quellen bauen (nach jeder Änderung an src/); bricht ab, wenn zwei Teile
                   # von src/app/ denselben Namen auf oberster Ebene vergeben (alle teilen einen Gültigkeitsbereich)
npm run verify     # prüfen, ob dist/ zu den Quellen passt
npm run slop       # Zusatzprüfung des Quellcodes (AI-SLOP Detector): meldet nur Verschlechterungen gegenüber test/slop-basis.json;
                   # braucht slop-detector oder uvx (Python), sonst übersprungen; nicht Teil von npm test
npm run test:ui    # Oberflächentest im Browser (braucht Playwright mit Chromium), danach Gestaltungs- und Datumstest
npm run test:gestaltung  # nur Gestaltung: Grundfarbe, keine Marke, Schrift, Tooltip, Statuswörter, Druck
npm run test:datum # Datumsfelder Taste für Taste (TT.MM.JJJJ): Jahr tippen ohne Rücksprung in den Tag, Übernahme beim Verlassen/Enter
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
const f = V.freigeben(stand, { durch: 'Zweite Person', rolle: 'kalkulation' });   // vier Augen; f.ok, f.fehler, f.stand
V.exportDaten(f.stand);                                   // Preisblatt-Daten mit Vermerk; V.exportDaten(projekt) → „Entwurf“
// R.option (projekt.zeitraum.optionBis), R.oto.fte / vollkostenStundensatz, R.regiesaetze: Nr. 27–30 in docs/ENTSCHEIDUNGEN.md

const RI = require('./src/risiko.js');                    // Spannen, Ereignisse, Korrelationen: projekt.risiko
RI.kipppunkte(projekt);                                   // je Parameter: ab welchem Wert Ziel-EBITA-Marge verfehlt, ab wann Verlust
RI.tornado(projekt);                                      // Ergebnis an den Enden jeder Spanne und je Ereignis, nach Wirkung sortiert

const MC = require('./src/monte-carlo.js');
const sim = MC.simuliere(projekt, null, { n: 1000, sicherheit: 0.9 });   // null: Vorschlag + Spannen der Projektakte
// sim.wahrscheinlichkeit.zielVerfehlt, sim.risikopruefung (urteil nur mit grundlage 'nachkalkulation'), sim.ereignisse, sim.einfluss

const UE = require('./src/uebernahme.js');                // U = Datei „JSON für die Kalkulation“ aus dem Prozesszeitentool
const { projekt: neu, aenderungen, hinweise } = UE.uebernimm(projekt, U, { lohngruppen: { f1: 7 } });
const L = UE.uebernimmLager(projekt, LP, { zuordnung: { halle: 'mi-halle' } });   // LP = „JSON für die Kalkulation“ aus dem Lagerplaner
// L.konflikte: übersteuerte Werte, die das Werkzeug jetzt anders liefert; UE.uebersteuerungen(projekt) listet alle
UE.erkenne(datei);                                        // 'prozesszeitentool' | 'lagerplaner' | null

const SCH = require('./src/schema.js');
const text = JSON.stringify(SCH.datei(projekt, { titel: 'Angebot' }));   // speichern mit Hülle und Formatversion
const { projekt: geladen, fehler, hinweise } = SCH.lies(text);          // lesen, ältere Versionen heben, prüfen
```

Ein Lauf dauert rund 0,2 ms, mit fünf Bandpreisen rund 1 ms; 10.000 Monte-Carlo-Läufe für Referenzfall A brauchen in Node je nach Rechner
3 bis 6 s.

## Nächste Schritte

Siehe `docs/ENTSCHEIDUNGEN.md`, `docs/KONZEPT-RECHENKERN.md`, Abschnitt 10, und `docs/KONZEPT-UX.md`, Abschnitt 5.
