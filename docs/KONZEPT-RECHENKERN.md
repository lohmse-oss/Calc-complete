# Kalkulations- und Angebotstool – Phase 0: Rechenkern

Stand: Dezember 2026 · Grundlage: Excel-Vorlage `LOG_KALKULATIONSTOOL V6.1`, Prozesszeitentool 2.03, Lagerplaner 1.3, PCF 2.8d

Ziel von Phase 0 ist ein **Rechenkern**, der die Kalkulation der V6.1 fachlich nachbildet und gegen sie geprüft ist, ohne ihre
Blatt- und Zellstruktur zu übernehmen. Auf ihm bauen die Oberfläche (siehe [KONZEPT-UX.md](KONZEPT-UX.md)), die Szenarien und
die Risikorechnung auf. Der Kern liegt in `src/kalk-kern.js`, Varianten, Stände und Richtwerte in `src/varianten.js`, Kipppunkte,
Tornado und die Bewertung bei festem Angebot in `src/risiko.js`, die Monte-Carlo-Simulation in `src/monte-carlo.js`, die Übernahme aus dem Prozesszeitentool in `src/uebernahme.js` (Prüfungen in `test/uebernahme-test.js`). Der Abgleich mit der V6.1 steht in `test/kalk-kern-test.js`, die Prüfungen der Kostenträgerrechnung in
`test/kostentraeger-test.js`, die der Erweiterungen in `test/erweiterungen-test.js`, Referenzfall A in `test/fall-a.js` und die
Erzeugung der Sollwerte in `tools/referenzfall/`.

## 1 Ergebnis von Phase 0 in Kürze

- Die V6.1 ist **ausgelesen**: 23 Blätter, rund 130.000 Formeln. Die Rechenlogik ist deutlich kleiner als die Mappe: Gut 95 % der
  Formeln sind dieselbe Regel, kopiert über Jahre (10 Spaltenblöcke), Zeilen (30 Funktionen, 50 Investitionen, 60 Preise …) und
  Preisstufen (ohne/mit Verhandlung). Fachlich sind es **zwölf Rechenbausteine** (Abschnitt 4).
- Der **Prototyp des Kerns** rechnet den Referenzfall A (zwei Funktionen in zwei Schichtmodellen, Overhead, zwei Investitionen mit
  Restwert und Zinsen, Leasing, Verbrauch mit Inflation, Fremdleistung, zwei Mietflächen, Projektierungsphase, drei Preisbausteine
  mit fix/variabel, Teiljahr am Ende, abweichende Sätze je Kostenblock) **in allen 86 Prüfungen wie die V6.1** (Abweichung unter 10⁻⁹ relativ, also centgenau).
- Seit Dezember 2026 rechnet der Kern standardmäßig als **Kostenträger-Stückkostenrechnung** nach den Entscheidungen vom 09.12.2026
  (Abschnitt 5). Der Excel-Modus bildet die V6.1 weiter nach und dient der Abnahme. Auch über den neuen Weg (Kosten statt Umsatz
  verteilen) ergeben sich im Excel-Modus die Preise der V6.1 centgenau.
- Ein Lauf dauert rund **0,2 ms**, mit fünf Bandpreisen rund 1 ms. 10.000 Monte-Carlo-Läufe brauchen in Node je nach Rechner 3 bis 6 s, im Browser in einem Web Worker.
- Beim Nachbauen sind **zwölf Befunde** in der V6.1 aufgefallen (Abschnitt 6). Zwei davon verändern den Angebotspreis:
  Im Referenzfall fehlen im Preisblatt **281.604 €** (7,7 % des Angebotswerts), die die Management-Summary als Umsatz ausweist.

## 2 Aufbau der V6.1 (Ist)

```
COCKPIT (Projekt, Zeitraum, Sätze je Kostenblock) ─┐          DB (Tarife, Steigerungen, SV, Feiertage, Wechselkurse, Gesellschaften)
SZ (5 Schichtmodelle: Belegung 7×24, Zuschlagszonen)─┤                         │
                                                     ▼                         ▼
 I  FTE_PROD (30 Funktionen) · FTE_OH (10 Gehälter)   ──┐
 II CAPEX (50 Investitionen)                            │   je Position und Jahr: Kosten → Gewinn, Risiko, Umlagen → Verhandlung
 III OPEX (20 Leasing + 70 Verbräuche)                  ├─► MGMT (GuV je Jahr, Management-Summary, Bid-Historie) ─► OtO, ES
 IV FREMD (20) · V MIETE (13 Flächen + 13 NK)           │
 VI SOPRO (20, Monatsbasis) · VII IMP_FTE/OPEX/MIETE    │
                                                        └─► CBD (Umsatz je Position × Anteil fix × Anteil je Preis) ─► PREISE (60)
CU+LL (Checkliste, Lessons Learned) · V6.1 (Änderungsprotokoll) · GUIDE · LARS/DD/VII_IMP_GES (Hilfsblätter, teils ausgeblendet)
```

Feste Grenzen der Mappe: 10 Projektjahre, 5 Schichtmodelle, 30 direkte und 10 indirekte Funktionen, 50 Investitionen,
20 Leasing- und 70 Verbrauchspositionen, 20 Fremdleistungen, 60 Preisbausteine. Im Kern sind das Listen ohne Obergrenze.

## 3 Datenmodell: die Projektakte der Kalkulation

Der Kern rechnet aus **einem** JSON-Objekt. Jeder Wert hat eine Herkunft. Was ein Planungswerkzeug liefert, wird dort gepflegt
und in der Kalkulation nur übernommen (ggf. mit sichtbarer Übersteuerung, siehe UX-Konzept).

| Bereich | Inhalt (Auszug) | Herkunft |
|---|---|---|
| `zeitraum` | SOP, EOP; Vergabe, Projektierungsphase | manuell |
| `kalender` | Feiertage je Jahr (aus Land/Bundesland), Urlaub, Freistellung, Krankheit, Stunden je Tag, Kunden-AT (ein Wert je Projekt; künftig aus Prozesszeitentool und Abdeckungsplaner), AZ je Schicht, Inflation je Jahr | Stammdaten ([`src/feiertage.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/feiertage.js) (Prozessplaner)), manuell |
| `saetze` | `standard` und je Kostenblock (`personal`, `fremdpersonal`, `capex`, `opex`, `fremd`, `miete`, `sopro`, `implementierung`): Gewinn, Risiko, HV, BU, NL, Verhandlung, je Satz eine Zahl oder je Jahr; je Kostenblock dazu `handling` und `begruendung`. Eigene `saetze` auch an Personal, Overhead, Investition und Position (Nr. 26) | Gesellschaft (Stammdaten), manuell |
| `lohn` | Tarif je Lohngruppe und Jahr, Steigerung je Lohngruppe und Jahr, Prämien, SV-AG, Lohnnebengemeinkosten | Stammdaten |
| `schichtzonen`, `schichtmodelle` | Zuschlagszonen (MO–FR/SA/SO × Früh/Spät/Nacht), Belegung 7 × 24 je Modell, Wochen-Korrektur | **Prozesszeitentool** (Abdeckung/Betriebsregime) |
| `personal` | Funktion, `herkunft` (`eigen` Standard, `fremd`). Eigenpersonal: Lohngruppe, Zulage, Schichtmodell, `fteBrutto` je Jahr aus der Abdeckungsrechnung (sonst `fteNetto` und Bruttofaktor, siehe R4), `schichtzuschlag` je Jahr (gewichteter Satz; sonst aus dem Schichtmodell). Aus dem Prozesszeitentool dazu `pzt` (Zeilen-Kennung), `bereiche`, `schichtmodellName`. Fremdpersonal: `stundensatz` des Dienstleisters (Zahl oder je Jahr), `steigerung`, `zuschlag`, Einsatzstunden `stunden` je Jahr (Abdeckungsstunden; sonst aus FTE geschätzt), `dienstleister` | **Prozesszeitentool** (`uebergabe.js`), Einkauf |
| `overhead` | Funktion, Jahresgehalt, Zuschlag, FTE; Kalender des Overheads `kalender.overhead` (Urlaub, Freistellung, Krankheit, Stunden je Tag; ohne Angabe wie beim direkten Personal) | manuell / Standortteam-Vorlagen |
| `capex`, `kapital` | Investitionen (Preis, Menge, Abschreibung `vonJahr`–`bisJahr`, Einsatz bis `einsatzBisJahr`, Restwert, Zinsen ja/nein, Kategorie); Zins, Wartungssatz vom Anschaffungswert je Jahr (ROCE entfällt), `gwgGrenze` (Stückpreis bis dahin GWG, Standard 1.000 €) | **Lagerplaner** (Regale, FFZ, Ausstattung: BOM), manuell |
| `positionen` | Monatspositionen mit Block `opex`, `fremd`, `miete`, `sopro`: Preis je Monat, Menge je Jahr, Inflation ja/nein, Vorlauf vor SOP (`vorlaufMonate`; in der Mappe die Laufzeit je Zeile in IMP_OPEX bzw. IMP_MIETE), bei OPEX `art` (`leasing`, `verbrauch`) | **Lagerplaner** (Flächen), Prozesszeitentool (Geräte), manuell |
| `implementierung` | Projektierungsmonate, Monate je Block `monateBlock` (`opex`, `miete`; in der Mappe IMP_OPEX!J4 und IMP_MIETE!I4, ohne Angabe die Projektierungsmonate), Umlage der Kosten (`jahr1`/`laufzeit`), Implementierungsteams (`team`: Mann-Wochen, Wochenstunden, `funktion` für die Selbstkosten je Stunde oder `stundensatz`), Verrechnung (`einmalpreis` Standard, `umlage`, `keine` mit Begründung) | manuell |
| `preise` | Preisbausteine: Abrechnungsart `art`, `einheit`, Menge je Jahr (`mengen`, `mindestmengen`), `status` (`plan`, `abruf`, `unverbindlich`), Alternativ`gruppe` mit `aktiv`, `option`, `los`, `preisregel`, `preisVonHand` mit `begruendung`, `bezug` (Prozent oder Aufschlag auf einen anderen Baustein), `funktion` (Stundensatz für Abruf), `baender` (Anteile der Planmenge) | **PCF** (Katalog), Prozesszeitentool (Mengengerüst) |
| `verteilung` | je Kostenposition: feste `anteile`, `treiber` (Gewicht je Preisbaustein, z. B. Stunden je Einheit) mit `mindest` und `stufe`, ein `schluessel` für Gemeinkosten (`personal`, `kosten`) oder `wie` (Anteile einer anderen Kostenposition); `korrektur` von Hand; `fix` nur als gesetzte Übersteuerung | Vorschlag aus den **Stunden-Anteilen** des Prozesszeitentools, manuell |
| `preisregel`, `preisformel`, `zielmarge`, `nachkommastellen` | Standard-Preisregel des Angebots (`festpreis`); Personalanteil, Festanteil, Lohnsteigerung, Inflation, Abschlag für Gleitklausel und Kundenformel; Zielmarge (EBITA) der Gesellschaft; Nachkommastellen der Preise | Vertrieb, Stammdaten |
| `kundenformat` | `kategorien` des Kunden je Kostenposition, Typ (z. B. `overhead`) oder Kostenart; Regel des Kostenausweises `ausweis` (`selbstkosten`, `kundensaetze`) mit `saetze` je Kategorie; `begruendungen` der Differenz je Kategorie | Vertrieb; Regel von Controlling und Recht (Nr. 10) |
| `angebot` | Angebotswährung `waehrung` und Wechselkurs `kurs` (x je €) für die OtO-Werte | Stammdaten (Wechselkurse), Vertrieb |
| `risikoschwelle` | höchste Wahrscheinlichkeit, die Zielmarge zu verfehlen, ohne den Risikosatz anzupassen (Monte-Carlo, Nr. 6) | Gesellschaft (Wert offen) |
| `risiko` | Spannen (`parameter` mit Quelle `nachkalkulation` oder `projekt`), Ereignisse mit Wahrscheinlichkeit und Wirkung, Korrelationen (Abschnitt 8) | Nachkalkulation (Controlling), Projektteam |
| `lose` | Lose oder Bereiche (`id`, `name`) als Dimension: `los` an Preisbausteinen und Kostenpositionen. Ohne Liste bleibt `los` eine freie Bezeichnung. Der Kern wertet heute den Laufzeitumsatz je Los aus | manuell, Bereiche aus dem Prozesszeitentool |
| `varianten`, `staende` | Varianten als Änderung gegenüber der Basis (`{ name, patch }`); eingefrorene Stände mit Eingaben, Kennzahlen, Prüfsumme, Datum, Bearbeiter und Stammdatenstand | `src/varianten.js` |

Der vollständige Referenzfall steht als Beispiel in `test/fall-a.js`, Abwandlungen mit den neuen Feldern in `test/kostentraeger-test.js`,
Sonderprozesse, Implementierungsteam, fünf Schichtmodelle und Angebotswährung in `test/fall-b.js`, Teiljahre in `test/fall-d.js`.
Ein Kundenprojekt (P2, anonymisiert, einmalig aus der Mappe übernommen) steht in `test/daten/fall-c-projekt.json`.

**Schema:** `src/schema.js` schreibt die Projektakte fest: alle 283 Felder mit Typ, Pflicht, Wertebereich, Auswahlwerten,
Verweisen und Erklärung. Die Feldreferenz [PROJEKTAKTE.md](PROJEKTAKTE.md) entsteht daraus (`node tools/schema-doku.js`); ein
Test prüft, dass sie aktuell ist.
- `pruefe(P)` meldet Fehler: falscher Typ, fehlende Pflichtfelder, unbekannte Auswahlwerte, doppelte Kennungen und Verweise ins
  Leere.
- Personal, Overhead, Investitionen und Monatspositionen teilen sich einen Namensraum der Kennungen, weil die Verteilung sie
  anspricht.
- Als Hinweis meldet `pruefe(P)` unbekannte Felder (mit Vorschlag bei Tippfehlern wie `vorlaufMonat`) und Felder, die bei
  dieser Herkunft nicht wirken.
- Die fachlichen Prüfungen bleiben im Kern (`pruefe` vor jeder Rechnung).
- Gespeichert wird mit Hülle `{ format: 'calc-projekt', formatVersion: 1, … projekt }`. `lies` erkennt fremde Formate und
  lehnt neuere Versionen ab. Ältere Versionen hebt es schrittweise an; eine Akte ohne Hülle gilt als Version 0.
- Alle Referenzprojekte und Übernahmen bestehen ohne Befund. In allen Tests meldet das Schema nur Projekte, die auch
  der Kern sperrt.

## 4 Rechenregeln

Alle Werte je Projektjahr; Teiljahre anteilig nach Monaten. Der Kern rundet nicht.

**R1 Zeitachse.** Jahre von SOP bis EOP. Monate im ersten Jahr = (Tage bis 31.12.) / Tage des Jahres × 12, auf eine Stelle
abgerundet; im letzten Jahr entsprechend aufgerundet; dazwischen 12.

**R2 Kalender.** Anwesenheitstage = Kalendertage − Wochenendtage − Feiertage − Urlaub − Freistellung − Krankheit.
Produktive Stunden = Anwesenheitstage × Stunden je Tag. Quote bezahlte Abwesenheit = (Feiertage + Urlaub + Freistellung + Krankheit)
/ Anwesenheitstage. Wochenendtage rechnet der Kern selbst (statt Tabelle).

**R3 Schichtmodell.** Aus der Belegung (7 Tage × 24 h): Stunden je Tag, Schichten je Tag = runde(Stunden / AZ je Schicht), im
Standard mindestens 1 an einem belegten Tag (Block 5a: 3 h am Tag ergaben sonst 0 Leistungsstunden und 0 €; der Excel-Modus rundet
wie die Vorlage und meldet einen Hinweis; `pruefe` meldet ein Schichtmodell ohne belegte Stunden),
Schichten je Woche, Schichten je Betriebstag = aufrunden(Schichten je Woche / Betriebstage), Stunden je Schicht,
Kunden-AZ je Woche = Stunden je Schicht × Schichten je Woche / Schichten je Betriebstag, Arbeitswochen = Kunden-AT / Betriebstage
(oder Korrektur), **Leistungsstunden** = Arbeitswochen × Kunden-AZ je Woche.
**Bruttofaktor** = Leistungsstunden / produktive Stunden eines MA − 1.
**Gewichteter Schichtzuschlag** = Σ Zonen (Zuschlag × Anteil der belegten Stunden in der Zone).
**Steuerfreier Teil** (Standard, ENTSCHEIDUNGEN Nr. 23) = Σ belegte Stunden × min(Zuschlag der Zone, Höchstsatz nach § 3b EStG) ÷
belegte Stunden. Höchstsätze vom Grundlohn: Nacht 20–6 Uhr 25 %, 0–4 Uhr 40 %, wenn Stunde 23 des Vortags belegt ist; Sonntag 50 %,
auch 0–4 Uhr am Montag nach Sonntagsarbeit; Nacht und Sonntag addieren sich; Samstag 0. Die Regelwoche kennt keine Feiertage; mit
Planung liefert das Prozesszeitentool den Teil je Jahr aus dem Kalender (mit Feiertagen, 24.12., 31.12.). `schichtzonen.steuerfrei`
übersteuert je Zone.

**R4 Direktes Personal** je Funktion und Jahr:
Grundlohn₁ = Tarif(Lohngruppe, Startjahr) + Zulage; Grundlohnₙ = Grundlohnₙ₋₁ × (1 + Steigerung(Lohngruppe, Jahr)). Steht für ein
späteres Jahr ein Tarif in der Tabelle (abgeschlossener Tarifvertrag), gilt er in diesem Jahr; die Zulage steigt weiter mit der
Steigerung. Der Excel-Modus liest wie die V6.1 nur den Tarif des Startjahres.
Produktivlohn = Grundlohn + Soziallöhne + Prämien + Schichtzuschlag; Prämien und Schichtzuschlag als Satz vom Grundlohn.
Soziallöhne (bezahlte Abwesenheit: Urlaub, Feiertage, Krankheit, Freistellung) = (Grundlohn + Schichtzuschlag + Prämien) × Quote
bezahlte Abwesenheit, nach dem Lohnausfallprinzip (§ 11 BUrlG, §§ 2, 4 EFZG; Nr. 23). `lohn.abwesenheitBasis: 'grundlohn'` und der
Excel-Modus rechnen wie die V6.1 nur auf den Grundlohn.
AG-Lohn je Stunde = Produktivlohn × (1 + SV-AG) − beitragsfrei × (SV-AG − UV-AG) + Grundlohn × Lohnnebengemeinkosten, mit
beitragsfrei = steuerfreier Teil × min(Grundlohn, 25 €): Steuerfreie Zuschläge für geleistete Arbeit sind beitragsfrei, soweit der
Grundlohn 25 € je Stunde nicht übersteigt, außer in der Unfallversicherung (§ 1 Abs. 1 Nr. 1 SvEV). In der Abwesenheit fortgezahlte
Zuschläge bleiben beitragspflichtig. Der steuerfreie Teil kommt mit Planung je Jahr aus dem Prozesszeitentool
(`schichtzuschlagSteuerfrei`), sonst aus dem Schichtmodell; kommt nur der Zuschlag aus dem Prozesszeitentool, gilt das Verhältnis des
Schichtmodells, ohne beides keine Beitragsfreiheit (mit Hinweis). Fall A, Lager 2028: steuerfrei 9,5 % vom Grundlohn, beitragsfrei
1,89 €/h, AG-Lohn 34,78 €/h statt 34,34 €/h (+1,3 %).
FTE brutto = FTE netto × (1 + Bruttofaktor). **Kosten** = AG-Lohn × produktive Stunden × FTE brutto × Monate / 12.
*Pause* ([ENTSCHEIDUNGEN](ENTSCHEIDUNGEN.md) Nr. 58): Funktionen aus der Übergabe ohne Tarif tragen Arbeitsstunden ohne Pause und
daneben Pausenstunden. Die Köpfe rechnen aus den Arbeitsstunden. Ist die Pause bezahlt (`lohn.pause`), kommen die Kosten mal
(1 + Pausenstunden ÷ Arbeitsstunden); ohne Schichtzuschlag in der Pause sinkt der Satz des Zuschlags je bezahlter Stunde auf den
Anteil der Arbeit. Steuer- und beitragsfrei bleibt der Zuschlag nur für die Arbeitsstunden.
*Standard* ([ENTSCHEIDUNGEN](ENTSCHEIDUNGEN.md) Nr. 16): Die Brutto-FTE kommen aus der Abdeckungsrechnung des Prozesszeitentools
(Leistung → Abdeckung → Netto-FTE → Ausfall → Brutto-FTE, je Funktion, Bereich und Jahr). Der Kern rechnet daraus nur die Kosten je
Kopf, mit Arbeitszeit und Ausfall je Kopf aus der Übergabe (produktive Stunden = Anwesenheit, Quote bezahlter Abwesenheit =
(Soll − Anwesenheit) ÷ Anwesenheit; Nr. 45). Ohne Übergabe wählt jede Funktion ihren Bedarf (Nr. 46): Brutto-FTE von Hand, FTE netto
mit Bruttofaktor und R3, oder Einsatzstunden (Brutto-FTE = Stunden ÷ (produktive Stunden × Monate / 12)); dort gilt der Kalender
der Kalkulation.

**R5 Indirektes Personal:** Kosten = Jahresgehalt × (1 + Steigerung)ⁿ × (1 + Zuschlag) × (1 + SV-AG) × FTE × Monate / 12.

**R6 Investitionen** (ENTSCHEIDUNGEN Nr. 60): Nutzungsdauer in Monaten und Verwertung nach dem Einsatz.
Weiterverwendung: Wertverzehr = Anschaffungswert ÷ Nutzungsdauer × Monate im Einsatz. Verkauf oder Rücknahme: (Anschaffungswert −
Nettoerlös) über den Einsatz. Keine Weiterverwendung: ganzer Anschaffungswert im Vertrag. Ohne Nutzungsdauer (ältere Dateien) gelten die
Jahre der Abschreibung im Vertrag. Zinsen (nur mit Schalter) = je Monat Mittelwert des gebundenen Kapitals × Zins ÷ 12.
Wartung = Anschaffungswert × Satz × Monate im Einsatz ÷ 12 (Nr. 17). **Preisrelevante Kosten** = Wertverzehr + Wartung + Zinsen.
Excel-Modus wie V6.1: AfA = Wert ÷ Monate der Abschreibung × Monate im Jahr, Wartung = AfA × Satz, ROCE = AfA × ROCE-Satz, Annuität auf den
vollen Wert, Tilgung = AfA, Restwertanteil = Restwert ÷ Monate × Monate im Jahr; preisrelevant: AfA + Wartung + ROCE − Restwertanteil.

**R7 Laufende Positionen** (Leasing, Verbräuche, Fremdleistung, Miete, Sonderprozesse): Bezug je Monat (Preis × Menge × Monate),
je Jahr (Preis × Jahresmenge × Monate ÷ 12) oder einmalig (Preis × Menge im genannten Jahr), Nr. 61;
mit Inflation steigt der Preis ab dem zweiten Jahr um den Index des Jahres.

**R8 Implementierung:** Miete und OPEX der Projektierungsphase (Monatskosten × Projektierungsmonate) plus Teams
(Mann-Wochen × Wochenstunden × Stundensatz); Umlage ins erste Jahr oder anteilig über die Laufzeit. Je Position ein Vorlauf
in Monaten vor SOP (`vorlaufMonate`, Nr. 19), höchstens die Monate ihres Blocks; ohne Angabe die Monate des Blocks
(`monateBlock`), sonst die ganze Projektierungsphase. Beides gilt auch im Excel-Modus: In der Mappe sind die Monate je Block
(IMP_OPEX!J4, IMP_MIETE!I4) und die Laufzeit je Zeile (IMP_OPEX Spalte G, IMP_MIETE Spalte F) überschreibbar.
Auch bei Umlage auf die laufenden Preise rechnet der Kern keine Vorfinanzierungszinsen (Nr. 20, Fassung vom 23.12.2026).

**R9 Preisbildung im Hundert** je Position mit den Sätzen ihres Kostenblocks:
Umsatz ohne Verhandlung = Kosten / (1 − Gewinn − Risiko − HV − BU − NL); Gewinn, Risiko und Umlagen sind die Anteile daran.
Umsatz mit Verhandlung = Umsatz ohne Verhandlung / (1 − Verhandlung). Die V6.1 setzt die Sätze je Kostenblock (COCKPIT M7:T13)
und für OPEX, FREMD und MIETE je Jahr in den Kopfzeilen; der Kern liest sie je Satz und Jahr in der Reihenfolge Kostenposition →
Kostenblock → Standard (Nr. 26, Abschnitt 5.1).

**R10 GuV (Management-Summary):** je Kostenblock Kosten, Gewinn, Risiko, Umlagen, Verhandlung; Summen; EBITA = Gewinn
(Walkaway) bzw. Gewinn + Verhandlung (Angebot); Gross Profit = EBITA + HV + BU. Standard: dazu die kalkulatorischen Zinsen, das
EBITA steht vor Zinsen (Nr. 25); der Excel-Modus rechnet wie MGMT nach Zinsen.

**R11 Verteilung (CBD):** je Position Umsatz mit Verhandlung über den Zeitraum × Anteil fix bzw. (1 − Anteil fix) × Anteil je
Preisbaustein. Die Anteile einer Position müssen 100 % ergeben; nicht verteilte Positionen werden gemeldet.

**R12 Preise:** je Preisbaustein Ø-Preis = verteilter Umsatz / Menge über die Laufzeit, getrennt nach fixem und variablem Anteil.

**R13 Sonderprozesse:** Monatsposition im Block `sopro` mit eigenen Sätzen; Kosten je Jahr = Preis je Monat × Menge × Monate
des Jahres, ohne Inflation (wie SOPRO/MGMT Zeile 78).

**R14 Implementierungsteam:** Kosten = Mann-Wochen × Wochenstunden × Selbstkosten je Stunde. Mit `funktion` kommen die
Selbstkosten aus der Funktion im ersten Projektjahr: direktes Personal AG-Lohn je Stunde und Wochenstunden = Stunden je Tag × 5
(FTE_PROD!DE, COCKPIT!D21 × 5), Overhead Jahreskosten je FTE ÷ produktive Stunden nach dem Kalender des Overheads
(FTE_OH!J51 / G16), Fremdpersonal Stundensatz mit Zuschlag. Ohne `funktion` gilt `stundensatz` (Anlaufteam, 40 h). Wochenstunden im
Standard (Block 5b, R9): Overhead Stunden je Tag seines Kalenders × 5, Fremdpersonal Stunden je Tag × 5; der Excel-Modus rechnet dort
wie V6.1 mit 40 h. Je Teamzeile überschreibt `wochenstunden`.

**R15 OtO-Werte:** Angebots-TO, EBITA (Gewinn + Verhandlung, Standard dazu kalkulatorische Zinsen) und Walkaway (ohne
Verhandlung, EBITA = Gewinn) als Mittel je Jahr
über die Laufzeit (gewichtet mit den Monaten, MGMT Zeilen 105–111). Standard (Block 5a, R1): Angebots-TO und Walkaway-TO sind der
Laufzeitumsatz der Überleitung ÷ Jahre, das EBITA ist das EBITA der Überleitung ÷ Jahre; damit gelten Preis von Hand, Implementierung
„keine“ und Verteilungslücken auch in den OtO-Werten. Gross Profit = EBITA + Σ (HV + BU) der Kostenblöcke ÷ Jahre. Der Excel-Modus
rechnet wie MGMT: Gross Profit = Umsatz × (EBITA-Marge + HV + BU) mit den Standardsätzen. FTE fremd = Ressource ÷ (produktive
Stunden × Monate ÷ 12), in Teiljahren also bezogen auf die Monate des Jahres (R2). Investitionen ohne GWG (Stückpreis über `gwgGrenze`), Leasing p. a. = OPEX `art: 'leasing'` + Miete über die
Laufzeit ÷ Jahre. In der Angebotswährung: Beträge × `angebot.kurs` (Excel-Modus nur der Angebots-TO, Befund B14). Ergebnis `R.oto`.

Noch nicht im Kern, aber in der Mappe: Mietnebenkosten-Sätze, FFZ-Regiestundensatz, Vollkosten-Stundensatz und
FTE-Kennzahlen (MGMT Zeilen 8–24 rechnen mit einer eigenen Zusammenfassung, die im Fall B 5.830 € unter Zeile 101 liegt;
die Ursache ist noch offen) und die Auswertung je GWG-Kategorie. Die Bid-Historie lösen eingefrorene Stände ab (Abschnitt 5.7).

## 5 Preisbaustein-Modell

Die Kalkulation arbeitet als **Kostenträger-Stückkostenrechnung von unten nach oben** (bottom-up). Target Costing entfällt, weil
Zielpreise der Kunden nie vorliegen; ROCE entfällt ebenfalls. Grundlage sind die Entscheidungen vom 09.12.2026 in
[ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md). Der Kern rechnet seit Dezember 2026 so; R9–R12 gelten nur noch im Excel-Modus. Was davon
umgesetzt ist, steht in 5.9. Das Kapitel beruht auf
Referenzfall A, drei echten Kalkulationen (P1–P3, anonymisiert) und zehn Kundenpreisblättern.

### 5.1 Kostenträger und Stückkosten

Der Kostenträger ist der **Preisbaustein**, eins zu eins mit einer PCF-Leistung und ihrer Einheit. Die Kette:

```
Kostenposition ─ Verteilschlüssel ─► Kostenträger × Kostenart × Jahr (CBD) ─ Zuschläge im Hundert ─► Preis je Abrechnungsmenge
```

- **Verteilschlüssel** aus Treibern: Zeit je Einheit × Menge, Menge, FTE oder Fläche; sonst ein fester Anteil. Korrekturen von Hand
  bleiben als sichtbare Übersteuerung mit Begründung stehen (P3 korrigiert heute Anteile mit Ausdrücken wie „0,46 − 0,2“).
- **Jede Kostenposition** kommt auf einen Kostenträger, ohne Rest. Die Implementierung ist ein eigener Kostenträger mit Einmalpreis;
  kalkulatorische Zinsen gehören in die Selbstkosten, der Restwert wird abgezogen (erledigt B1 und B2).
- **Je Kostenträger** stehen Selbstkosten je Einheit, davon fix und variabel, Personalanteil und Ressourcen (FTE, Geräte).
  Diese Werte fallen nebenbei ab, weil die CBD Kosten mit ihrer Kostenart verteilt statt Umsatz.
- **Selbstkosten** sind hier die Selbstkosten des Projekts: die Kosten der Kostenpositionen, ohne Umlagen für Hauptverwaltung,
  Geschäftsbereich (Business Unit) und Niederlassung. Das Lehrbuch zählt Verwaltung und Vertrieb zu den Selbstkosten
  (Schönsleben, Integrales Logistikmanagement, 2011, S. 782–786); die Kalkulation führt sie als Umlagen bei den Zuschlägen.
- **Zuschläge** im Hundert am Kostenträger, mit den Sätzen der Kostenart seiner Kosten (Mischsatz). EBITA = Gewinn + Verhandlung
  + kalkulatorische Zinsen (Nr. 25: die Zinsen stecken in den Selbstkosten und Preisen, sind aber keine Aufwendungen);
  Risiko zählt als Kosten. Der Risikosatz ist pauschal, die Simulation prüft, wie wahrscheinlich die Zielmarge verfehlt wird (Nr. 6).
- **Sätze einzeln setzen (Nr. 26):** `saetze(P, block, jahr, eigen)` liest jeden der sechs Sätze für ein Jahr aus den Sätzen der
  Kostenposition, sonst des Kostenblocks, sonst des Standards; ein Jahr ohne Wert fällt auf die nächste Ebene (im Standard 0).
  Die Schnellwahl kennt „ohne Marge“ (Gewinn, Risiko, Verhandlung 0; Durchlaufposten), „ohne Zuschläge“ (auch Umlagen 0) und
  **Kosten + Handling h**: Preis = Kosten × (1 + h), Risiko und Verhandlung 0, Gewinn = h ÷ (1 + h) − HV − BU − NL, auch negativ.
  Handling gibt es je Kostenblock und je Kostenposition, nicht im Standard und nicht zugleich mit einer eigenen Marge im selben
  Satz; eine Position mit eigener Marge übernimmt das Handling ihres Blocks nicht. `R.saetzeAbweichungen` meldet jede Abweichung
  (Ebene, Art, Begründung, Umlagen 0, Unterdeckung = Summe der negativen Gewinne); `wirkungSaetze(P, ziel)` rechnet mit und
  ohne die Übersteuerung (EBITA, Marge, Laufzeitumsatz). Die Zielmarge misst das gesamte Angebot.
- **Stückkosten** werden auf die Planmenge gerechnet; die garantierte Mindestmenge läuft als zweiter Wert für die Risikosicht mit (Nr. 1).

Im Referenzfall A ändert die Umstellung keinen Preis. Neu sind die Stückkosten:

| Kostenträger | Selbstkosten je Einheit | davon fix | variabel | Preis |
|---|---|---|---|---|
| Wareneingang Palette | 13,02 € | 8,26 € | 4,77 € | 16,22 € |
| Kommission Position | 1,29 € | 0,73 € | 0,56 € | 1,61 € |
| Fixpauschale | 12.817 €/Monat | alles | – | 15.994 €/Monat |
| Implementierung | 216.000 € | | | 269.461 € einmalig |

### 5.2 Merkmale eines Preisbausteins

Preisblätter sind immer individuell; ein Ausgabemuster je Kunde gibt es nicht. Die Schnittstelle ist die CBD-Tabelle. Damit sie jedes
Kundenblatt befüllen kann, trägt ein Preisbaustein diese Merkmale. Sie decken alle zehn ausgewerteten Preisblätter ab.

| Merkmal | Ausprägungen in der Praxis | Im Modell |
|---|---|---|
| Abrechnungsart und Bezugsgröße | Stück oder Vorgang (Bauteil, Ladungsträger, Lkw, Blatt); je Tag, Schicht, Woche, Monat; m² und Monat; Tonne; Stunde; einmalig; nach Aufwand | `art`, `einheit`; die Abrechnungsmenge kommt aus Mengengerüst, Planung oder Kalender oder wird gesetzt (Tabelle unten) |
| Mengenstatus | Planmenge; Abruf ohne Menge (Regiestunden, Sonderleistungen); unverbindliche Menge | `mengenstatus`: `plan`, `abruf`, `unverbindlich` |
| Alternativgruppe | Mengenbänder, Schichtmodelle A–D, Stundenbänder, verlängerter Betrieb | `gruppe`; je Gruppe ist genau eine Position aktiv |
| Bezug auf eine andere Position | Aufschlag je Einheit auf eine Grundposition; Zuschläge in % für Nacht, Sonntag, Feiertag | `bezug`: Position und Aufschlag absolut oder in % |
| Preisregel über die Jahre | Festpreis; Preis je Jahr; nur der Personalanteil gleitet, mit Produktivitätsabschlag; Formel des Kunden | `preisregel` je Angebot; Standard ist der Festpreis über die Laufzeit (ENTSCHEIDUNGEN Nr. 5) |
| Zeitachse | Start mitten im Jahr, Teiljahre in Monaten, Optionsjahr nach Kundenentscheid | monatsgenau; Optionsjahr als eigene Zeile |
| Kostenausweis | fix/variabel, Personalanteil (Basis einer Gleitformel), Ressourcen je Preis, Kostenaufriss in %, Open Book | aus der CBD je Kostenträger × Kostenart (5.6) |
| Struktur | Lose und Bereiche, mehrere Preisblätter je Ausschreibung mit Summe, Bonus/Malus | `los`; Preisblatt als Sicht; Bonus/Malus als eigene Zeile |

Die Abrechnungsart legt fest, was die Abrechnungsmenge ist. Preis = Kosten mit Zuschlägen ÷ Abrechnungsmenge; Laufzeitumsatz =
Preis × Abrechnungsmenge. Beispiele aus Fall A:

| Abrechnungsart | Abrechnungsmenge | Woher die Menge kommt | Beispiel Fall A |
|---|---|---|---|
| Stück | Einheiten je Jahr | Mengengerüst | 16,22 €/Palette × 103.000 |
| Stunde | abrechenbare Stunden | Planung (FTE × Stunden) | Lager 988.252 € ÷ 22.667 h = 43,60 €/h |
| Pauschale je Monat, Woche, Quartal | Anzahl Perioden | Laufzeit, Teilperioden anteilig | 15.993,87 €/Monat × 30 |
| Jahreswert | Jahre | Laufzeit, Teiljahr anteilig | 191.926,44 €/Jahr × 2,5 |
| Laufzeitwert oder Einmalpreis | 1 | – | 479.816 € einmal; Implementierung 269.461 € |
| nach Aufwand | geplanter Betrag | Kalkulation | Durchlaufposten |

Die Fixpauschale ergibt als Monatspreis, Jahreswert oder Laufzeitwert dieselben 479.816 €.

**Abruf- und Stundenpositionen** bekommen ihren Preis aus dem Stundensatz je Funktion mit vollen Zuschlägen, nicht aus der
CBD-Verteilung (ENTSCHEIDUNGEN Nr. 8). Abgerechnet wird bei Regie- und Abrufstunden die geleistete, vom Kunden abgezeichnete
Stunde, bei Stundenpositionen im Planbetrieb die besetzte Stunde laut Schichtplan (wie die 43,60 €/h oben).

### 5.3 Laufzeitumsatz

Der **Laufzeitumsatz** ist der Umsatz, der nach dem Preisblatt fakturiert wird:

- Summe über die aktiven Preisbausteine mit Mengenstatus `plan`: Preis nach Preisregel × Abrechnungsmenge, **monatsgenau von SOP bis EOP**;
- **nominal**, mit Steigerungen auf derselben Basis wie die Kosten (keine Steigerung doppelt: nicht Gleitklausel und eingerechnete Steigerung zugleich).
  Standard ist der Festpreis über die Laufzeit mit eingerechneter Steigerung;
- **netto** ohne Umsatzsteuer, aus den **gerundeten** Preisen: automatisch Preise unter 10 € auf vier Nachkommastellen, sonst auf
  zwei; je Projekt (`nachkommastellen`) und je Preisbaustein übersteuerbar (ENTSCHEIDUNGEN Nr. 22). Excel-Modus auf Cent;
- Positionen nach Aufwand zählen mit dem geplanten Betrag und stehen in einer eigenen Zeile.

**Nicht** im Laufzeitumsatz, aber in eigenen Zeilen daneben: Abrufpositionen, nicht aktive Alternativen, das Optionsjahr, Bonus/Malus.

Er wird in drei Ständen geführt:

| Stand | Bedeutung |
|---|---|
| Angebot | Preise mit Verhandlungsaufschlag, wie abgegeben |
| Walkaway | Preise ohne Verhandlungsaufschlag; die Untergrenze für die Verhandlung |
| Vertrag | Preise nach Abschluss; Basis der Nachkalkulation |

### 5.4 Überleitung mit Ampel

Kalkulation und Preisblatt dürfen voneinander abweichen, aber jede Abweichung muss erklärt sein. Die Überleitung führt vom
kalkulierten Umsatz (alle Kosten mit Zuschlägen) zum Laufzeitumsatz. Jede Zeile hat Betrag, Wirkung auf das EBITA und eine Ampel:

- **grün:** automatisch und ohne Entscheidung, etwa die Rundung der Preise;
- **gelb:** bewusst und begründet: Preis von Hand (strategischer oder glatter Preis, gleiche Preise für verschiedene
  Positionen), bewusst nicht verrechnet (etwa die Implementierung als Investition in den Kunden), anderswo abgerechnet (separater Vertrag);
- **rot:** ohne Begründung. Rot sperrt die Freigabe.

Preise unter der Kalkulation gibt die Vertriebsleitung frei, solange das ganze Angebot die Zielmarge der Gesellschaft hält;
sonst die Geschäftsführung (Nr. 11).

So sähe Fall A mit dem Preisblatt der V6.1 aus:

| | Betrag | Ampel |
|---|---|---|
| Kalkuliert (alle Kosten + Zuschläge) | 3.667.229 € | |
| Implementierung keinem Preisbaustein zugeordnet | −269.461 € | rot |
| Zinsen nicht verteilt | −9.019 € | rot |
| Cent-Rundung | +1.428 € | grün |
| **Laufzeitumsatz Preisblatt** | **3.390.176 €** | |

Die Überleitung prüft auch die **Preisregel über die Jahre**: Sie zeigt die Marge je Jahr unter der gewählten Regel. Ein Beispiel mit
angenommenen Werten: Gleitet nur der Personalanteil (70 %, Lohn +2,5 %) bei übrigen Kosten +2 % und 1 % Produktivitätsabschlag,
fällt die Marge von 10,6 % im ersten auf 4,7 % im fünften Jahr.

### 5.5 Staffel- und Bandpreise

Kunden verlangen oft Preise für Mengenbänder (in P1 von 10 bis 200 % der Planmenge). Die Formel „variabel + fix ÷ Menge“ taugt dafür
nicht, weil der Fixanteil heute gesetzt ist und nicht dem Kostenverhalten folgt (P1 und P2: 62–67 % des produktiven Personals, P3: 0 %):

- Unten wird die Kurve sehr steil: Im untersten Band kostet in P1 das Entladen rund das 16-Fache des Preises bei Planmenge.
- Oben fallen die Preise unter die eigenen Kosten: Die Stunde mit Flurförderzeug liegt im obersten Band 43 % unter dem Kostensatz.
- Bei halber Stundenzahl braucht man etwa halb so viel Personal; die Kurve rechnet aber mit unveränderten Fixkosten.

**Entschieden** (ENTSCHEIDUNGEN Nr. 3 und 4): Je Band rechnet der Kern die Treiber neu (Menge × Zeit je Einheit → FTE in ganzen Stufen →
Kosten → Preis). Der Fixanteil wird daraus abgeleitet; fix ist, was innerhalb der Vertragslaufzeit nicht von der Menge abhängt. Kein
Bandpreis liegt unter den Selbstkosten seines Bandes. Ein Lauf dauert unter einer Millisekunde, der Aufwand für die Neuberechnung ist also gering.
Alternative Schichtmodelle brauchen ohnehin einen eigenen Lauf, weil sich Personal und Equipment ändern.

### 5.6 CBD-Tabelle, Kundenformat und Open Book

Die CBD-Tabelle ist die Schnittstelle zu jedem Preisblatt: je Kostenträger × Kostenart × Jahr die Selbstkosten, die Zuschläge, der
Preis und die Abrechnungsmenge, dazu Los/Bereich, Personalanteil und Ressourcen.

- **Zuordnung zum Kundenformat:** Jede CBD-Zeile trägt die Kategorie des Kunden. Eine Abgleichzeile prüft, ob jeder Block auf null aufgeht.
- **Open Book:** Das Werkzeug führt Selbstkosten und **ausgewiesene Kosten** nebeneinander und zeigt die Differenz intern. Heute rechnet
  P2 die ausgewiesenen Kosten mit den Sätzen des Kunden aus dem Umsatz zurück; sie sind dann nicht die Selbstkosten. Die Regel legen
  Controlling und Recht fest (ENTSCHEIDUNGEN Nr. 10). Der Kern kann beide Regeln rechnen (5.9); welche gilt, ist noch offen.

### 5.7 Lose, Varianten, Angebotsrunden, Richtwerte

Diese Objekte bauen die Praxisfälle heute von Hand um die Vorlage herum. Im Modell sind sie eigene Objekte:

- **Los/Bereich** als Dimension jeder Position und jedes Preisbausteins (P2: zwei Lose mit eigenem Kunden-CBD; P3: drei Bereiche).
- **Varianten** als Szenarien gegenüber der Basis (Abschnitt 8), statt paralleler Eingabespalten.
- **Stände:** Eine Angebotsrunde wird eingefroren, mit Datum, Bearbeiter und Stammdatenstand. Ein Preisblatt soll aus einem
  eingefrorenen Stand kommen; aus dem Arbeitsstand trägt es den Vermerk „Entwurf“ (Nr. 13). Stände lassen sich ohne Kopieren vergleichen (P1 führt vier Bid-Runden im Log, P3 friert Ergebnisse als Werte ein).
- **Richtwerte:** Min/Median/Max aus früheren Angeboten für Marge, Umlagen, Personalanteil und Umsatz je FTE; Abweichungen erscheinen als Hinweis.

### 5.8 Was die Praxisfälle sonst zeigen

- **Platzhalter statt Modell:** Abrufpositionen bekommen Menge 1; Preise ohne Umsatz werden von Hand eingetippt; eine Alternativposition
  trägt Kosten, aber keinen Umsatz. Mengenstatus und Alternativgruppe (5.2) machen das überflüssig.
- **Durchschnittspreis gegen Jahrespreis:** Mit Durchschnittspreis stimmt die Summe, aber die Jahre weichen um +8,8 % bzw. −7,3 % ab (P3).
  Mit Jahrespreisen aus Jahreskosten und hohem Fixanteil steigt der Stückpreis für den Kunden um 47 %, während die Menge um 31 % sinkt (P2).
- **Preisblatt und Kalkulation laufen auseinander:** Keines der beiden befüllten Preisblätter passt zur vorliegenden Kalkulationsdatei
  (P2: 27 % darunter, P1: rund 9 %). Das spricht für eingefrorene Stände (5.7) und die Überleitung (5.4).
- **Eigen- und Fremdpersonal:** In P1 ist ein großer Teil des Personals Fremdpersonal. Es braucht eine eigene Kostenart mit dem Stundensatz des Dienstleisters statt der Lohnkette.

### 5.9 Umsetzung im Kern

`rechne(P)` liefert neben der Kostenrechnung (Abschnitt 4) die Kostenträger, den Laufzeitumsatz und die Überleitung:

| Ergebnis | Inhalt |
|---|---|
| `kostentraeger` | je Preisbaustein: Abrechnungsart und -mengen, Selbstkosten gesamt/fix/variabel und je Einheit (auch bei Mindestmenge), Personalanteil, Kosten je Kostenart, kalkulierter Umsatz, Preis je Jahr nach Preisregel (Angebot und Walkaway, gerundet auf `stellen` Nachkommastellen), Festanteil und Index der Gleitklausel, Quelle des Preises (`kalkulation`, `stundensatz`, `bezug`, `hand`), Bandpreise |
| `laufzeitumsatz` | Angebot und Walkaway, je Jahr und je Los; getrennte Zeilen für Abruf, unverbindliche Mengen, nicht aktive Alternativen und Optionen |
| `ueberleitung` | kalkulierter Umsatz, Zeilen mit Betrag, Ampel und Begründung, EBITA vor kalkulatorischen Zinsen und Marge gesamt und je Jahr, Selbstkosten ohne und kalkulatorische Zinsen, Gemeinkostenzuschlag der Abrufstunden, Freigabestufe (`regulaer`, `vertriebsleitung`, `geschaeftsfuehrung`, `gesperrt`) |
| `cbd` | CBD-Tabelle je Kostenträger × Kostenposition × Jahr: Kategorie des Kunden, Kostenart, Menge, Selbstkosten, fix, Gewinn, Risiko, HV, BU, NL, Verhandlung, kalkulierter Anteil, Anteil am Umsatz aus Preis × Menge, Preisanteil je Einheit, Ressource mit Einheit, ausgewiesene Kosten und Differenz; Open Book je Kategorie mit Status (`gleich`, `begruendet`, `offen`); Abgleich je Kategorie |
| `szenario` | nur mit `rechne(P, { mengen })`: Mengen je Preisbaustein und Jahr, Selbstkosten, Risiko und Umlagen je Jahr sowie je Kostenträger bei diesen Mengen; Preise und Angebot bleiben |
| `fehler`, `gesperrt` | Eingabefehler; mit Fehlern liefert `rechne` keine Zahlen. `pruefe(P)` prüft allein |

Rechenregeln der Umsetzung:

- **Anlauf** (ENTSCHEIDUNGEN Nr. 33): Mit `anlauf: { leistungsgrad, monate }` steigt der Leistungsgrad ab SOP linear auf 100 %.
  - FTE des eigenen Personals und Einsatzstunden des Fremdpersonals wachsen je Jahr um den Faktor 1 + ∫ (1/L − 1) dt ÷ Monate.
  - `R.anlauf` zeigt Faktor, Mehrbedarf in Monaten und Mehrkosten je Jahr.
  - Ohne Angabe und im Excel-Modus gibt es keinen Anlauf.
  - Der Anlauf wirkt auch auf Brutto-FTE und Stunden aus der Übergabe; enthält die Planung im Prozesszeitentool ihn schon, zählt er
    doppelt. Der Kern nennt die betroffenen Funktionen als Hinweis (Block 5b, R10).

- **Saison und Spitzen** (ENTSCHEIDUNGEN Nr. 32): Mit `preise[].saison` (12 Monatsfaktoren) hat jede Funktion des eigenen Personals einen
  Bedarf je Monat (Profile ihrer Preisbausteine nach Anteilen der Verteilung, mit Anlauf je Monat).
  - Die Besetzung bleibt der Jahreswert; der Bedarf darüber ist die Spitze und wird nach `spitze` (Fremdpersonal, Überstunden,
    befristete Einstellung, je Lohngruppe wählbar) bezahlt.
  - Die Kosten der Spitze stehen in den Kosten der Funktion (`jahre[j].spitze`).
  - `R.spitze` zeigt je Funktion Regel, Spitzen-FTE im stärksten Monat, Abstand zur Besetzung, Stunden und Kosten je Jahr.
  - Ohne Profil und im Excel-Modus gibt es keine Spitze.

- **Treiber:** Die Ressource einer Kostenposition (Brutto-FTE, FTE im Overhead, Stück bei Investitionen, Menge bei Monatspositionen)
  folgt dem Treibervolumen Σ Gewicht × Menge. Sie wird in ganzen Stufen gerundet (Standard: 1 bei Personal und Investitionen, stetig
  bei Monatspositionen) und fällt nie unter die Mindestbesetzung. Kostenfaktor = gestufte Ressource bei neuer Menge ÷ gestufte
  Ressource bei Planmenge. Der Fixanteil ist der Kostenfaktor bei Menge 0, also die Mindestbesetzung. Die Mindestbesetzung gilt
  als Untergrenze des Kostenfaktors, max(Faktor, min(1, Mindestbesetzung ÷ Planressource)), auch wenn die Planressource selbst unter
  ihr liegt (Block 5a, R7).
- **Gesetzter Fixanteil ohne Treiber:** Bei anderer Menge (Band, Mindestmenge, Szenario, Monte-Carlo) folgt der variable Teil linear
  der Menge der zugeordneten Preisbausteine, gewichtet nach Anteil. Eine Position ohne Treiber und ohne gesetzten Fixanteil gilt als fix.
- **Schlüssel für Gemeinkosten** (Sammelverteilung, Dezember 2026): Kosten ohne eigenen Treiber, etwa Halle, Regale oder
  Projektnebenkosten aus dem Lagerplaner, verteilen sich über eine Bezugsgröße statt über feste Anteile.
  `schluessel: 'personal'` verteilt im Verhältnis der direkten Personalkosten je Preisbaustein (Personal direkt und
  Fremdpersonal, ohne Overhead; wie ein Lohnzuschlag), `'kosten'` im Verhältnis aller direkt verteilten Kosten (Einzelkosten).
  `wie: Kennung` übernimmt die Anteile einer anderen Kostenposition, z. B. Stapler wie Staplerfahrer (auch über eine Kette).
  Die Anteile rechnet der Kern je Jahr aus der Planverteilung der nicht geschlüsselten Positionen; Basis sind nur Preisbausteine
  im Laufzeitumsatz ohne automatischen Einmalpreis. Ändern sich Personal oder Mengen in der Planung, folgen die Anteile. Bei
  anderen Mengen (Band, Szenario) bleibt die Basis die Planung: Geschlüsselte Fixkosten wandern nicht mit der Menge
  (keine Proportionalisierung fixer Kosten); einen variablen Teil steuert wie sonst der gesetzte Fixanteil. Ohne Basis, also
  ohne verteiltes Personal, bleibt die Position unverteilt und rot. `R.verteilungSchluessel` nennt je geschlüsselter Position
  die Anteile über die Laufzeit. Kreise in `wie`, unbekannte Schlüssel und Schlüssel zusammen mit festen Anteilen sperren die Rechnung.
- **Bandpreise:** Je Band rechnet der Kern an fünf Stützstellen zwischen Unter- und Obergrenze neu, im Standard zusätzlich direkt
  hinter jeder Sprungstelle einer gestuften Position mit Treiber auf diesen Preisbaustein (höchstens 60, Block 5b, R11); maßgeblich ist
  der höchste Stückpreis im Band. Damit deckt der Bandpreis die Selbstkosten an jeder Stelle des Bandes, auch nach einer Personalstufe.
  Fall A mit Treiber auf das Lager, Band 80–125 %: fünf Stützstellen 4,0384 €, mit Sprungstellen 4,2278 € (Raster aus 91 Punkten
  höchstens 4,2223 €).
- **Preisregeln:** Festpreis = kalkulierter Umsatz ÷ Abrechnungsmenge über die Laufzeit. Gleitklausel und Kundenformel setzen einen
  Basispreis so, dass die Summe über die Laufzeit dem kalkulierten Umsatz entspricht; die Jahre folgen dem Index.
- **Index der Gleitklausel** (ENTSCHEIDUNGEN Nr. 21) als Kostenelementeklausel: Index = Festanteil + Personalanteil × Lohnindex
  + (1 − Festanteil − Personalanteil) × Inflationsindex. Festanteil = Anteil der Kosten, die über die Laufzeit nicht steigen:
  Investitionen (AfA, Zinsen, Wartung), Positionen ohne Inflation (z. B. feste Leasingraten) und die Implementierung. Personal- und
  Festanteil kommen je Preisbaustein aus der Kalkulation; `preisformel.personalanteil` und `.festanteil` übersteuern (der Festanteil
  höchstens 1 − Personalanteil). Fall A: Festanteil 12 % (Wareneingang), 5 % (Kommission), 21 % (Monatspauschale).
- **Abruf:** Preis = Stundensatz der Funktion × (1 + Gemeinkostenzuschlag) mit den Zuschlägen ihres Kostenblocks, als Festpreis
  gewichtet nach Monaten (Vollkosten, ENTSCHEIDUNGEN Nr. 24). Beim Eigenpersonal ist der Stundensatz der AG-Lohn je Stunde, beim
  Fremdpersonal der Satz des Dienstleisters. Gemeinkostenzuschlag = Overhead ÷ direkte Personalkosten (eigen und fremd) über die
  Laufzeit, Fall A 20,9 %; `abruf.gemeinkosten` übersteuert je Angebot. Ein kleinerer Satz (Teilkosten) steht als Zeile ohne Betrag
  in der Überleitung: rot ohne, gelb mit `abruf.begruendung`. Excel-Modus ohne Zuschlag. Mit Gleitklausel folgt der Abruf dem
  Lohnindex (Personalanteil 100 %).
- **Fremdpersonal:** eigene Kostenart `fremdpersonal` mit eigenen Sätzen (sonst Standard). Kosten = Stundensatz × (1 + Zuschlag) ×
  Einsatzstunden. Die Einsatzstunden sind die Abdeckungsstunden aus dem Prozesszeitentool. Fehlen sie, schätzt der Kern sie aus den
  FTE × produktive Stunden und meldet das. Fremdpersonal zählt zum Personalanteil; mit Treibern folgt es der Menge stetig.
- **CBD-Tabelle und Open Book:** Der Umsatz eines Kostenträgers im Jahr (Preis × Menge) wird nach dem kalkulierten Anteil auf seine
  Kostenpositionen verteilt; die Summe der Zeilen ist damit genau der Umsatz. Regel `selbstkosten`: ausgewiesen werden die
  Selbstkosten. Regel `kundensaetze`: ausgewiesene Kosten = Umsatzanteil ÷ (1 + Satz des Kunden für die Kategorie), wie heute in P2.
  Eine Differenz ohne Begründung meldet der Kern als Hinweis. Fehlt die Regel im Kundenformat, weist er die Selbstkosten aus und
  meldet das.
- **Kosten bei anderen Mengen:** `rechne(P, { mengen: { pb1: 0.8 } })` (Faktor oder Menge je Jahr) rechnet die Kosten über Treiber und
  gesetzte Fixanteile neu. Brutto-FTE und andere Eingaben bleiben; eine Mengenvariante mit neuer Planung kommt aus dem
  Prozesszeitentool.

Module neben dem Kern:

| Modul | Inhalt |
|---|---|
| `src/varianten.js` | Variante als Änderung gegenüber der Basis (Format wie `src/delta.js` im Prozessplaner); Vergleich der Kennzahlen mit den geänderten Eingaben (Pfad, alt, neu). Eingefrorener Stand: Kopie der Eingaben, Kennzahlen, Datum, Bearbeiter, Stammdatenstand und Prüfsumme. `pruefeStand` erkennt spätere Änderungen und ob der heutige Kern noch dieselben Zahlen rechnet. Export aus einem Stand mit Vermerk, aus dem Arbeitsstand als „Entwurf“; aus einem veränderten Stand gibt es keinen Export. Richtwerte ab drei früheren Angeboten: Min, Median, Max für Marge, Umlagen, Personalanteil und Umsatz je FTE |
| `src/risiko.js` | Bewertung bei festem Angebot mit Vertragsmechanik, Spannen und Ereignisse, Kipppunkte und Tornado (Abschnitt 8) |
| `src/monte-carlo.js` | Simulation nach Abschnitt 8 auf derselben Bewertung |

Noch nicht im Kern: die Regel für den Kostenausweis (technisch umschaltbar, fachlich offen), ein Optionszeitraum über EOP hinaus,
die Kunden-Arbeitstage aus dem Prozesszeitentool und die übrigen Bausteine vom Ende des Abschnitts 4.
Ein längerer Anlauf wird als Ereignis abgebildet (Abschnitt 8).

## 6 Befunde aus der V6.1

Die Werte stammen aus Referenzfall A. „Excel-Modus“ heißt: Der Kern bildet das Verhalten mit `rechne(P, { excel: true })`
nach, damit der Abgleich gelingt. Ohne Schalter rechnet er den Vorschlag.

| # | Befund | Wirkung | Vorschlag | Entscheidung |
|---|---|---|---|---|
| B1 | MGMT zählt kalkulatorische Zinsen als Kosten und zieht den Restwert **nicht** ab; CBD/Preise nehmen Zinsen nicht auf und ziehen den Restwert ab | Umsatz der Summary 12.143 € über der Summe der Preise | eine Definition für beide; der Kern meldet die Lücke | entschieden: Zinsen in die Selbstkosten, Restwert abziehen ([ENTSCHEIDUNGEN](ENTSCHEIDUNGEN.md) Nr. 2) |
| B2 | Implementierungskosten werden nicht automatisch auf Preisbausteine verteilt | 269.461 € Umsatz fehlen im Preisblatt, wenn niemand sie im CBD zuordnet | Pflichtzuordnung; Ampel rot | entschieden: eigener Kostenträger mit Einmalpreis, Umlage wählbar ([ENTSCHEIDUNGEN](ENTSCHEIDUNGEN.md) Nr. 2) |
| B3 | SZ: Die Arbeitswochen der Schichtmodelle 2–5 nutzen die Betriebstage von Modell 1 (Kopierfehler `X37/COUNTIF(L31:R31…)`) | Modelle mit 6–7 Betriebstagen rechnen zu viele Wochen; die Warnung „Korrektur!“ greift nicht | Wochen je Modell aus den eigenen Betriebstagen | – (Fehler) |
| B4 | Bruttofaktor gegen die produktiven Stunden des **stärksten** Jahres statt des jeweiligen Jahres | in Jahren mit mehr Feiertagen zu wenig Brutto-FTE (Fall A: 0,2019 statt 0,1962 in 2028) | Bruttofaktor je Jahr | entschieden: Brutto-FTE aus dem Prozesszeitentool, kein eigener Bruttofaktor ([ENTSCHEIDUNGEN](ENTSCHEIDUNGEN.md) Nr. 16) |
| B5 | Fehlt Land/Bundesland, sind die Feiertage stillschweigend 0 (so auch in der leeren Vorlage) | Anwesenheit zu hoch, Personalkosten zu niedrig (Bayern: 12 Tage) | Pflichtfeld; Kern meldet es | – |
| B6 | FTE_PROD bildet den Personalpreis mit den **Standardsätzen** (COCKPIT Spalte M), MGMT mit den Sätzen des Blocks **Personal** (Spalte N) | Weicht ein Personal-Satz ab, passen Preisblatt und Summary nicht zusammen | Sätze je Block überall | – (Fehler) |
| B7 | OPEX: Anteil Jahr 4 mit Verhandlung teilt durch die Summe von Jahr 2 (`DX7 … /$CC$27`) | nur die Anteilsspalte (Anzeige) | entfällt im Kern | – (Fehler) |
| B8 | FTE_PROD/FTE_OH: Freistellung und Krankheit der Folgejahre hängen an der falschen Zeile (`IF(L8=0…)`, `IF(L9=0…)`) | heute wirkungslos, bricht bei Umbau | entfällt im Kern | – |
| B9 | Indirektes Personal ohne Prämien, Lohnnebengemeinkosten und Bruttofaktor; direktes Personal mit | fachlich gewollt | bleibt wie in der V6.1 | entschieden: Lohnkette validiert (12/2026) |
| B10 | ROCE und kalkulatorische Zinsen hängen am selben Schalter „Berechnung Zinsen“ | ROCE ohne Zinsen nicht möglich | entfällt | entschieden: ROCE entfällt (12/2026) |
| B11 | 20 alte Namen mit `#REF!` (DM-/FRF-Wechselkurse, Szenario-Manager `scen_*`, SAP-BEx) | Ballast, keine Rechenwirkung | nicht übernehmen | – |
| B12 | Feste Kapazitäten (Abschnitt 2), CBD-Zeitraum als Textschlüssel `Σ (2028-2030)` | Grenzen, Bruchstellen bei Umbenennung | Listen ohne Grenze; Zeitraum als Daten | – |
| B13 | MGMT!E42 zählt die Monate des ersten Jahres immer bis zum 31.12., auch wenn das Projekt im selben Jahr endet | Projekt 01.03.–31.10.2028 rechnet 10 statt 8 Monate: alle Monatskosten 25 % zu hoch (Fall D2) | Monate bis zum Ende des Projekts | – (Fehler; Kern rechnet richtig, Excel-Modus wie V6.1) |
| B14 | OtO rechnet nur den Angebots-TO in die Angebotswährung um; Gross Profit, EBITA, Walkaway, Investitionen und Leasing bleiben in €, stehen aber unter der Angebotswährung | Margen im OtO-Blatt passen bei Fremdwährung nicht zum TO (Fall B: USD, Kurs 1,08275) | alle Beträge umrechnen | – (Fehler; Kern rechnet alle um, Excel-Modus wie V6.1) |
| B15 | FTE_OH hat eigene Abwesenheiten (Vorlage: 11 Krankheitstage gegen 10 beim direkten Personal), sichtbar nur im Stundensatz des Implementierungsteams | Selbstkosten je Stunde des Overheads 0,5 % höher als mit dem Kalender des direkten Personals (Fall B) | ein Kalender mit bewusster Abweichung je Personalart | offen: gewollt oder Altlast? |
| B16 | IMP_OPEX und IMP_MIETE spiegeln OPEX und MIETE Zeile für Zeile über Verweise. Gelöschte Zeilen dort nehmen Positionen still aus der Projektierungsphase; in der V6.0 sind die Monate für OPEX ein fester Wert (IMP_OPEX!J4), unabhängig von den Projektierungsmonaten | P2: 8 Verbrauchspositionen ohne Vorlauf, OPEX mit 1 statt 8 Monaten; ohne beides läge die Implementierung bei 237.574 € statt 177.227 € | Vorlauf je Position sichtbar in der Projektakte | – (Kern bildet es mit `vorlaufMonate` und `monateBlock` ab) |
| B17 | Preise im Preisblatt von Hand überschrieben (PREISE!S12, S13 in P2 verweisen auf andere Zellen); die Bausteine haben keine Kosten | Preise ohne Kostenbasis, für die Überleitung unsichtbar | als Preis von Hand mit Begründung führen (gelbe Ampel) | – (Fall C führt sie so) |

Im Referenzfall fehlen damit im Preisblatt der V6.1 zusammen **281.604 €** (B1 + B2), die die Summary als Umsatz ausweist.
B13 stammt aus Fall D, B14 und B15 aus Fall B, B16 und B17 aus Fall C. B3 gibt es erst in der V6.1: Die V6.0 rechnet die
Wochen jedes Schichtmodells mit seinen eigenen Betriebstagen. `rechne(P, { excel: true, excelVersion: '6.0' })` bildet das nach
(Fall C); ohne Angabe gilt `'6.1'`.

## 7 Schnittstellen zu den Planungswerkzeugen

- **Prozesszeitentool → Kalkulation** (führend für Personal und Schicht): Funktionen mit Brutto-FTE je Bereich und Jahr aus der Abdeckungsrechnung (bisher FTE netto je Tag), künftig auch die Kunden-Arbeitstage, Schichtmodelle
  (Regime mit Belegung, Bezeichnung `MO-FR 2`, `24/7` …), Stunden-Anteile je Preisbaustein als **Vorschlag für die Verteilung**,
  Gerätebedarf als Leasing-/Investitionsposition. Grundlage ist [`src/uebergabe.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/uebergabe.js) (Prozessplaner); statt Excel-Tabellen liefert sie künftig
  Teile der Projektakte.

  **Umgesetzt** (`src/uebernahme.js`, Dezember 2026): `uebernimm(P, U, o)` liest das Ergebnis von `uebergabe(M, R)` als JSON.
  - Je Zeile (Funktion × Schichtmodell, bei mehreren Ländern je Land) entsteht oder aktualisiert sich ein Personaleintrag.
  - Aus dem Prozesszeitentool kommen Brutto- und Netto-FTE, Abdeckungsstunden, gewichteter Schichtzuschlag je Jahr und Bereiche;
    die Abdeckungsstunden sind beim Fremdpersonal die Einsatzstunden.
  - Lohngruppe, Zulage, Herkunft, Stundensatz und Name aus der Kalkulation bleiben bei jeder neuen Übernahme erhalten.
  - Nicht mehr gelieferte Funktionen werden entfernt, Einträge ohne Verknüpfung nicht angetastet.
  - Aus den Stunden je Preisbaustein entsteht ein Treiber (Stunden je Einheit über die Laufzeit). Er ersetzt nur einen früheren
    Vorschlag, nie eine Verteilung von Hand. Ohne Mengen entstehen feste Anteile nach Stunden.
  - Die Preisbausteine des Prozesszeitentools finden ihr Gegenstück über die gleiche Kennung, sonst über den gleichen Namen.
    `o.preisbausteine = { Kennung im Prozesszeitentool: Preisbaustein der Kalkulation | 'neu' | '-' }` ordnet von Hand zu,
    legt ihn an (Kennung und Name aus dem Prozesszeitentool, Mengen pflegt die Kalkulation) oder lässt ihn weg. Ohne
    Gegenstück bleiben seine Stunden unverteilt; ein Hinweis je Baustein nennt die betroffenen Funktionen. Das Ergebnis
    listet unter `preisbausteine` je Baustein, wie er zugeordnet wurde.
  - Das Ergebnis nennt jede geänderte Eingabe mit altem und neuem Wert.
  - Die Beispielübergabe in `test/daten/` erzeugt `tools/pzt-uebergabe/erzeuge.js` aus dem Beispielmodell des Abdeckungsplaners.
  - Im Prozessplaner speichert der Knopf „JSON für die Kalkulation“ (Register *9 Abdeckung › Übergabe*) die Übergabe als Datei
    `…-uebergabe.json` (`PZUEB.json`, Pull Request #96 im Prozessplaner, noch nicht gemergt). Vorn stehen `"format": "pzt-uebergabe"`
    und `"formatVersion": 1`, danach die Übergabe unverändert; `uebernimm` liest die Datei so, wie sie ist. `erkenne(x)` erkennt
    sie an der Kennung (ältere Dateien ohne Kennung am Aufbau).
- **Lagerplaner → Kalkulation:** Flächen je Bereich (Miete), Regale, Fördertechnik und Ausstattung als Investitionen (BOM mit
  Preis, Menge, Jahr), Flurförderzeuge (Investition oder Leasing).

  **Umgesetzt** (Dezember 2026): Im Lagerplaner speichert „JSON für die Kalkulation“ (Register *6 Stückliste & CAPEX*, auch im Menü Export)
  die Datei `…-lp-uebergabe.json` mit `"format": "lp-uebergabe"`, `"formatVersion": 1` (`src/js/10b-kalk-uebergabe.js` im
  Lagerplaner, Branch `claude/unified-costing-pricing-tool-iic5yg`). `uebernimmLager(P, U, o)` liest sie:
  - Halle → Monatsposition Miete: Menge = m², Preis je Monat = Miete je m² und Monat. Nennt der Lagerplaner keine Miete, pflegt
    die Kalkulation den Preis.
  - Stückliste → je Zeile eine Investition mit Menge und Stückpreis; Montage, Rückbau, Preissteigerung bis zur Realisierung und
    Projektnebenkosten als eigene Investitionen (pauschal). Die Summe ist der CAPEX des Lagerplaners. Neue Investitionen schreiben
    über die ganze Laufzeit ab, mit Zinsen.
  - Flurförderzeuge mit Anzahl: Kauf → Investition (Kategorie „FFZ & Fahrzeuge“), Miete oder Leasing → Leasingposition unter
    Betrieb. Führend ist die Anzahl; Kaufpreis und Leasingrate pflegt die Kalkulation (der Lagerplaner kennt sie nicht).
  - Name, Kategorie, Abschreibung, Restwert, Zinsen, Inflation und Vorlauf gehören der Kalkulation und bleiben.
  - Hinweise: fehlende Preise, eine kürzere Leasinglaufzeit als das Angebot, eine andere Laufzeit im Lagerplaner, neue Kosten
    ohne Verteilung. Wechselt die Beschaffung (Kauf ↔ Leasing), zieht der Eintrag in die andere Liste.
  - Die Beispielübergabe `test/daten/lp-uebergabe-beispiel.json` erzeugt `tools/lp-uebergabe/erzeuge.js` aus dem mittelgroßen
    Testprojekt des Lagerplaners; `test/lager-test.js` prüft Übernahme und Abgleich (69 Prüfungen).
  - Optional `projekt.nutzung = { id, name, abweichungen }`: das Nutzungsszenario der Lagerplanung (Warehouse, Cross-Dock,
    Produktionsversorgung, Ersatzteile, E-Commerce) mit den Eingaben, die von seinen Prämissen abweichen. Vermerkt unter
    `quellen.lagerplaner.nutzung`, angezeigt und gemeldet, nicht gerechnet (ENTSCHEIDUNGEN Nr. 44).

  **Abgleich (beide Werkzeuge).** Je übernommenem Eintrag hält `abgleich.werte` fest, was das Werkzeug für seine führenden
  Felder zuletzt geliefert hat (Prozesszeitentool: Brutto- und Netto-FTE, Einsatzstunden, Schichtzuschlag; Lagerplaner: Menge,
  Stückpreis, Preis je Monat). Weicht der Wert in der Kalkulation davon ab, ist er **übersteuert**; die Begründung steht in
  `uebersteuert[Feld]`. Eine neue Übernahme überschreibt ihn nicht: Er bleibt, und liefert das Werkzeug inzwischen etwas
  anderes, meldet sie einen **Konflikt** (Wert der Kalkulation, zuletzt und jetzt geliefert, Begründung). Einzelne Werte nimmt
  `o.uebernehmen = ['Kennung.Feld']`, alle `o.uebersteuerung = 'uebernehmen'`. `uebersteuerungen(P)` listet alle übersteuerten
  Werte. Wann aus welcher Datei übernommen wurde, steht unter `quellen`. Bestehende Einträge verknüpft `o.zuordnung`.
  Jahreswerte gleichen sich **je Jahr** ab: Jahre, die noch dem zuletzt Gelieferten entsprechen, folgen dem Werkzeug; nur die
  abweichenden Jahre bleiben, und nur dort entsteht ein Konflikt, wenn sich die Lieferung ändert (eine Zahl des Werkzeugs gilt
  dabei für alle Jahre). Liefert das Werkzeug inzwischen den Wert der Kalkulation, ist die Übersteuerung erledigt.
  Eine höhere `formatVersion` als die bekannte (1) wird gelesen, soweit bekannt, und als Hinweis gemeldet. `leer(U)` erkennt
  eine Übergabe ohne übernehmbaren Inhalt; die Oberfläche übernimmt sie nicht, weil sie alle Verknüpfungen entfernen würde.
- **PCF → Kalkulation:** Katalog der Preisbausteine und Bezugsmengen (Einheitenstamm nach VDA). Ein Preisbaustein trägt die
  PCF-Kennung, damit Preise je Prozess über Projekte vergleichbar werden.
- **Excel-Mappen → Kalkulation:** kein Import (Nr. 15, geändert am 10.12.2026). Kalkulationen aus V5.01, V5.02, V6.0 und V6.1
  werden im Werkzeug neu angelegt. Der Excel-Modus des Kerns dient nur der Abnahme gegen die Mappen (V6.1, für Fall C die V6.0).
  Der zuvor gebaute Import der V6.1 ist entfernt (im Repository bis Commit 2bf1c79).
- **Stammdaten:** Tarife, Steigerungen, SV-Sätze, Feiertage, Zuschlagssätze je Gesellschaft, Wechselkurse. Sie liegen versioniert
  außerhalb des Projekts; das Projekt speichert den verwendeten Stand (wie heute die Kopie in der Mappe).

Die Kopplung ist der eigentliche Mehrwert gegenüber drei Einzeltools: Eine geänderte Menge rechnet über Prozesszeiten, FTE,
Schicht und Fläche bis in den Preis durch, statt als Excel-Export von Hand übertragen zu werden.

## 8 Szenarien und Risiko

Die Risikoansicht beantwortet vier Fragen, in dieser Reihenfolge (Dezember 2026 nach der Prüfung der Simulation umgestellt):

1. **Kipppunkte:** Ab welcher Menge, welchem Personalbedarf, welcher Tarifsteigerung … wird die Zielmarge verfehlt, ab wann
   entsteht Verlust? Exakt aus dem Kern, ohne Annahmen über Verteilungen.
2. **Tornado:** Wie stark wirkt jede Einflussgröße an den Enden ihrer Spanne, und was kostet jedes Ereignis bei Eintritt?
3. **Szenarien:** benannte Änderungen gegenüber der Basis ([`src/delta.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/delta.js)
   (Prozessplaner), `src/varianten.js`), z. B. „Anlauf 3 Monate länger“, „Menge −20 % ab Jahr 2“; Vergleich nebeneinander.
4. **Monte-Carlo:** Reicht der pauschale Risikosatz (Nr. 6)? Alle Unsicherheiten und Ereignisse zusammen.

**Warum diese Reihenfolge:** Die Prüfung mit Referenzfall A (10.000 Läufe, Zielmarge 8 %) hat gezeigt, dass die Wahrscheinlichkeit
der Simulation vor allem die Annahmen misst. Mit den früheren, nach oben schiefen Spannen („Kosten eher höher“) verfehlte die
Simulation die Zielmarge in 37 % der Läufe, mit gleich breiten, symmetrischen Spannen in 17 %. Diese Annahme war nicht belegt.
Die Menge dominiert (±10 % ergeben 5,1 bis 15,1 % Marge). Schon bei 95 % der Planmenge fällt die Marge unter 8 %. Diese Zahl ist
in einer Angebotsrunde verständlicher und belastbarer als eine Wahrscheinlichkeit.

**Umsetzung** (`src/risiko.js`, `src/monte-carlo.js`, Dezember 2026):

- **Eine Bewertung für alle vier** (`risiko.lauf`), bei festem Angebot:
  - Umsatz = Preise des Angebots × abgerechnete Menge, mit der Vertragsmechanik:
    - **Gleitklausel und Kundenformel:** Preis × Index bei der simulierten Lohnsteigerung und Inflation ÷ Index des Plans. Die Werte
      der Preisformel folgen Tarif und Inflation mit.
    - **Mengenbänder:** Liegt die Jahresmenge in einem anderen Band als die Planmenge, ändert sich der Preis im Verhältnis der
      Bandpreise. Außerhalb aller Bänder bleibt der Angebotspreis; die Simulation zählt diese Jahre, weil dann neu verhandelt würde.
    - **Mindestmengen:** abgerechnet wird mindestens die garantierte Menge.
  - Selbstkosten aus dem Kern bei den simulierten Mengen (Treiber, gesetzte Fixanteile) ohne kalkulatorische Zinsen wie das EBITA
    (Nr. 25), dazu Kosten aus Ereignissen.
  - Umlagen gehen als Anteil am Umsatz wie im Plan ab. Das Risiko wird nicht als Kosten abgezogen, weil die Rechnung es selbst
    abbildet. Ohne Schwankung ist das Ergebnis also EBITA + Risiko des Plans.
- **Spannen:** Der Vorschlag (`parameterVorschlag`, Quelle `vorschlag`) ist symmetrisch um den Planwert:

  | Parameter | Spanne |
  |---|---|
  | alle Leistungsmengen (Stück, Stunde), auf Wunsch je Preisbaustein | ±10 % |
  | Tarifsteigerung | ±1 Prozentpunkt je Jahr |
  | Personalbedarf (Leistungsgrad) | ±7,5 % |
  | Krankheitstage (Funktionen mit Brutto-FTE aus der Übergabe skaliert der Lauf mit der Anwesenheit, Block 5a, R6) | ±3 Tage |
  | Inflation | ±1,5 Prozentpunkte |
  | Miete | ±7,5 % |
  | Betriebskosten (Leasing, Energie) | ±15 % |
  | Investitionspreise | ±10 % |
  | Stundensatz Fremdpersonal | ±5 % |
  | weitere Kostenblöcke (`block.fremd`, `block.sopro`), nur im Projekt | frei |

  Die Projektakte ersetzt oder ergänzt sie unter `risiko.parameter` mit Quelle `nachkalkulation` (laufende Projekte, Plan gegen Ist)
  oder `projekt`. Eine schiefe Spanne aus dem Projekt braucht eine Begründung, sonst ist die Rechnung gesperrt.
- **Ereignisse** (`risiko.ereignisse`): Eintrittswahrscheinlichkeit über die Laufzeit, betroffene Jahre und eine Wirkung:
  - `menge`: Faktor auf die Mengen (alle oder einzelne Preisbausteine), z. B. Mengeneinbruch nach einem Modellwechsel.
  - `personal`: Faktor auf den Personalbedarf, z. B. längerer Anlauf mit geringerem Leistungsgrad.
  - `kosten`: Betrag je Jahr, z. B. Anlaufverlust oder bei vorzeitiger Kündigung der nicht erstattete Restbuchwert.

  Ohne Begründung gibt es einen Hinweis.
- **Beides in einem Zug** (`kippUndTornado`): dieselben Zahlen; Planrechnung und Enden der Spannen werden nur einmal gerechnet. Die Risikoansicht nutzt das.
- **Kipppunkte** (`kipppunkte`): je Parameter, alle anderen auf dem Planwert, der Wert, an dem die Marge die Zielmarge bzw. null
  erreicht. Gesucht wird in der schädlichen Richtung bis zu einer weiten Grenze (Faktor 0,01 bis 3, ±10 Prozentpunkte,
  Krankheit bis +60 Tage). Zu jedem Punkt steht, ob er in der Spanne liegt. Sortiert nach Nähe zum Plan, gemessen an der halben
  Spanne.
- **Tornado** (`tornado`): Ergebnis und Marge je Parameter an unterer und oberer Grenze, je Ereignis bei Eintritt (mit
  Erwartungswert), sortiert nach Wirkung.
- **Monte-Carlo** (`simuliere`):
  - Stichprobe: Latin Hypercube mit festem Startwert (Vorgabe 4711), Dreieck, PERT oder Gleichverteilung je Parameter. Stichprobe
    und Einfluss nach Spearman wie im Prozessplaner, damit beide Werkzeuge gleich rechnen.
  - Ereignisse treten je Lauf mit ihrer Wahrscheinlichkeit ein (eigene Spalte der Stichprobe). Die Auswertung zeigt die
    Eintrittsquote und die mittlere Wirkung; der Einfluss zählt Ereignisse mit.
  - Korrelationen als Rangkorrelation über eine Gauß-Copula. Vorschlag: Tarif und Inflation mit 0,5; die Projektakte setzt eigene
    unter `risiko.korrelationen`, eine leere Liste schaltet sie ab. Widersprüchliche Korrelationen werden mit Hinweis nicht verwendet.
  - Kennzahlen: Verteilung von Umsatz, Selbstkosten, Ergebnis und Marge; Wahrscheinlichkeit, die Zielmarge zu verfehlen;
    Verlustwahrscheinlichkeit; Wahrscheinlichkeit, dass der Risikozuschlag nicht reicht; Ergebnis bei gewählter Sicherheit (Vorgabe
    90 %) und der Puffer, den es dafür bräuchte, auch als Risikosatz.
  - **Risikosatz-Vorschlag** (Nr. 31): `kalibriereRisikosatz(P, o)` sucht den Standard-Risikosatz, bei dem der Risikozuschlag
    den Puffer deckt. Es rechnet iterativ, weil der Satz über die Preise auf die Streuung zurückwirkt. Der Kalkulator übernimmt
    per Klick; der Vorschlag steht unter `risiko.vorschlag`, eine Abweichung braucht eine Begründung. Die Suche läuft bis zur
    Obergrenze 1 − höchste Summe aus Gewinn, HV, BU und NL über Jahre, Kostenblöcke und Positionen mit eigenen Sätzen, die dem
    Standard-Risikosatz folgen, minus 5 Prozentpunkte (Block 5b, R12; vorher nur aus den Standardsätzen, dann sperrte ein höherer
    Satz je Block die Kalkulation an der Obergrenze und der Vorschlag entfiel).
  - **Risikoprüfung** (Nr. 6): Ein Urteil („ausreichend“ oder „anpassen“) gibt es nur, wenn Zielmarge und Schwelle
    (`risikoschwelle`) gesetzt sind **und** jede verwendete Spanne aus der Nachkalkulation stammt. Sonst lautet die Grundlage
    „annahmen“: Das Ergebnis gilt „bei diesen Annahmen“, mit der Zahl der Vorschläge und Projektwerte als Begründung.
  - Preissicht: Je Lauf rechnet der Kern die Stückpreise bei den simulierten Mengen und Kosten neu. Preisuntergrenze = Preis,
    der in der gewählten Sicherheit Selbstkosten, Umlagen und Gewinn deckt, ohne Risikozuschlag (Nr. 95). Dazu der Spielraum vom Angebotspreis bis zur
    Preisuntergrenze und bis zu den Selbstkosten.
- **Laufzeit** für Fall A: Tornado rund 30 ms, Kipppunkte rund 0,3 s, 500 Läufe der Simulation rund 0,35 s, 10.000 je nach Rechner
  3 bis 6 s. Die Umstellung auf die gemeinsame Bewertung ist nicht langsamer als die frühere Simulation (gleicher Rechner).

## 9 Absicherung

- **Referenzfälle** aus der echten V6.1: Eingaben füllen, mit LibreOffice neu rechnen (von 114.909 Zahlenzellen der Vorlage
  weichen nur 190 von Excel ab: Kalenderwochen-Köpfe in IMP_FTE und leere Array-Zellen), Sollwerte nach Zellbezug in
  `test/daten/*.json` (Ablauf: `tools/referenzfall/LIESMICH.md`). Angelegt: A (86 Prüfungen), B (74), D (80) und C (305).
  - B: Sonderprozesse, Implementierungsteam mit Selbstkosten, Umlage über die Laufzeit, fünf Schichtmodelle, OtO-Werte mit
    Angebotswährung USD, Investitionen ohne GWG (`test/fall-b-test.js`).
  - D: Teiljahre am Anfang und Ende unter 12 Monaten (D1) und ein Projekt innerhalb eines Jahres (D2, `test/teiljahre-test.js`).
  - C: ein Kundenprojekt (P2, Mappe V6.0, Freigabe E8) als zweiter Golden-Test (`test/fall-c-test.js`).
    - Die Projektakte ist einmalig aus der Mappe übernommen, mit neutralen Bezeichnungen (`test/daten/fall-c-projekt.json`).
    - Die Sollwerte sind die von Excel gespeicherten Ergebnisse, nur Zahlen (`test/daten/kalk-v60-fallC.json`,
      `tools/referenzfall/fall-c.py`): Übersicht je Jahr und Block, Implementierung, OtO-Werte und alle Preise.
    - Der Kern rechnet alle vier Jahre auf den Cent wie die Mappe (Jahr 1: 1.967.064,91 €). Dazu gehören die V6.0 ohne B3,
      die gelöschten IMP_OPEX-Zeilen (B16) und zwei von Hand gesetzte Preise (B17).
- Später: ein Referenztest Kalkulation ↔ befülltes Preisblatt, sobald zusammengehörige Paare vorliegen.
- Bewusste Abweichungen (Befunde) sind im Test benannt: Excel-Modus für den Abgleich, Vorschlag als Standard.

## 10 Entscheidungen und nächste Schritte

Alle Grundsatzfragen sind am 09.12.2026 entschieden, Einzelheiten in [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md). Offen sind nur noch
Werte: Zielmarge und Risikosatz je Gesellschaft, die Schwelle für die Risikoprüfung, die Spannen aus der Nachkalkulation und
die Regel für den Kostenausweis im Kundenformat.

1. Erledigt (Dezember 2026): Kern auf das Preisbaustein-Modell umgebaut. Dazu kamen Eigen- und Fremdpersonal, die CBD-Tabelle mit
   Kundenformat und Open Book, Varianten, eingefrorene Stände, Richtwerte und Monte-Carlo mit Risikoprüfung (Abschnitte 5.9 und 8).
   Offen sind die Werte: Regel des Kostenausweises, Schwelle der Risikoprüfung, Zielmarge und Spannen der Simulation. Nach der
   Prüfung der Simulation (Abschnitt 8) kamen Kipppunkte, Tornado, Vertragsmechanik, Ereignisse und Korrelation dazu; ein Urteil
   zum Risikosatz gibt es erst mit Spannen aus der Nachkalkulation.
2. Erledigt in Calc-complete (Dezember 2026): Übernahme der Brutto-FTE, Abdeckungsstunden und Schichtzuschläge je Funktion, Bereich
   und Jahr aus dem Prozesszeitentool (Abschnitt 7); Übernahme aus dem Lagerplaner (Halle, Stückliste, Flurförderzeuge) und
   Abgleich mit Übersteuerung für beide Werkzeuge, in der Oberfläche als Schritt *2 Übernahme & Abgleich* (Stufe 3). Den Knopf zum Speichern der Übergabe als JSON
   bringt Pull Request #96 im Prozessplaner, dort auch die Kunden-Arbeitstage je Jahr; die Kalkulation übernimmt ihr Mittel mit
   Abgleich (Nr. 30). Mit Brutto-FTE aus dem Prozesszeitentool braucht die Kostenrechnung die Kunden-Arbeitstage nur noch
   in der Grobkalkulation.
3. Erledigt (Dezember 2026): Referenzfälle B und D; Kern um Sonderprozesse, Implementierungsteam mit Selbstkosten, OtO-Werte,
   Angebotswährung und GWG ergänzt (R13–R15), Befunde B13–B15. FFZ-Regiesatz und Vollkosten-Stundensatz sind umgesetzt (Nr. 30),
   die Mietnebenkosten-Sätze kommen mit den Stammdaten. Der Referenztest Kalkulation ↔ Preisblatt folgt später.
4. Erledigt (Dezember 2026): Fall C aus P2 (Abschnitt 9), Befunde B16 und B17, Excel-Modus für die V6.0 (`excelVersion`). Einen
   Import aus Excel gibt es nach Nr. 15 nicht; der zuvor gebaute Import der V6.1 ist entfernt. Die Projektakte ist als Schema festgeschrieben (Abschnitt 3, `src/schema.js`, Muster:
   [`src/schema.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/schema.js) im Prozessplaner), mit Los/Bereich,
   Varianten, Ständen, Eigen-/Fremdpersonal und Dateihülle mit Formatversion.
5. Betrieb klären: weiter eine Datei offline oder zentral (Stammdaten, Freigabe, Versionen); OFFENE-PUNKTE.md, Abschnitt 6.
6. Erledigt (11.12.2026): Lohnkette mit Zuschlägen in der Abwesenheit, Abrufstunden zu Vollkosten, EBITA vor kalkulatorischen
   Zinsen (Nr. 23–25); Zuschläge wie im COCKPIT einzeln setzbar: Schnellwahl je Kostenblock, Sätze je Kostenposition und je Jahr,
   Kosten + Handling (Nr. 26, Abschnitt 5.1).
7. Erledigt (11.12.2026): Angebot abgeben (Nr. 27–30): Optionszeitraum über das Vertragsende (`R.option`), Freigabe eines
   eingefrorenen Stands nach vier Augen mit Rolle (`PZKALKV.freigeben`, `freigabeGueltig`), Ausgang des Angebots (`ergebnis`),
   FTE und Vollkosten-Stundensatz (`R.oto.fte`, `nettoStunden`, `vollkostenStundensatz`, `umsatzJeFte`), Regiesatz der
   Flurförderzeuge (`R.regiesaetze`, Quelle „Regiesatz“ für Abrufbausteine mit Gerät). Stammdaten je Gesellschaft sind als
   Modul vorgesehen (`src/stammdaten.js`) und in der Oberfläche abgeschaltet; was fehlt, steht in
   [OFFENE-PUNKTE.md](OFFENE-PUNKTE.md).
