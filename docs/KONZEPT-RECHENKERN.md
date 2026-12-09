# Kalkulations- und Angebotstool – Phase 0: Rechenkern

Stand: Dezember 2026 · Grundlage: Excel-Vorlage `LOG_KALKULATIONSTOOL V6.1`, Prozesszeitentool 2.03, Lagerplaner 1.3, PCF 2.8d

Ziel von Phase 0 ist ein **Rechenkern**, der die Kalkulation der V6.1 fachlich nachbildet und gegen sie geprüft ist, ohne ihre
Blatt- und Zellstruktur zu übernehmen. Auf ihm bauen die Oberfläche (siehe [KONZEPT-UX.md](KONZEPT-UX.md)), die Szenarien und
die Monte-Carlo-Simulation auf. Der Prototyp liegt in `src/kalk-kern.js`, der Abgleich mit der V6.1 in `test/kalk-kern-test.js`, die Erzeugung der Sollwerte in `tools/referenzfall/`.

## 1 Ergebnis von Phase 0 in Kürze

- Die V6.1 ist **ausgelesen**: 23 Blätter, rund 130.000 Formeln. Die Rechenlogik ist deutlich kleiner als die Mappe: Gut 95 % der
  Formeln sind dieselbe Regel, kopiert über Jahre (10 Spaltenblöcke), Zeilen (30 Funktionen, 50 Investitionen, 60 Preise …) und
  Preisstufen (ohne/mit Verhandlung). Fachlich sind es **zwölf Rechenbausteine** (Abschnitt 4).
- Der **Prototyp des Kerns** rechnet den Referenzfall A (zwei Funktionen in zwei Schichtmodellen, Overhead, zwei Investitionen mit
  Restwert und Zinsen, Leasing, Verbrauch mit Inflation, Fremdleistung, zwei Mietflächen, Projektierungsphase, drei Preisbausteine
  mit fix/variabel, Teiljahr am Ende, abweichende Sätze je Kostenblock) **in allen 86 Prüfungen wie die V6.1** (Abweichung unter 10⁻⁹ relativ, also centgenau).
- Ein Lauf dauert **0,13 ms**. 10.000 Monte-Carlo-Läufe brauchen also gut eine Sekunde, im Browser in einem Web Worker.
- Beim Nachbauen sind **zwölf Befunde** in der V6.1 aufgefallen (Abschnitt 5). Zwei davon verändern den Angebotspreis:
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
| `kalender` | Feiertage je Jahr (aus Land/Bundesland), Urlaub, Freistellung, Krankheit, Stunden je Tag, Kunden-AT, AZ je Schicht, Inflation je Jahr | Stammdaten ([`src/feiertage.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/feiertage.js) (Prozessplaner)), manuell |
| `saetze` | `standard` und je Kostenblock (`personal`, `capex`, `opex`, `fremd`, `miete`, `sopro`, `implementierung`): Gewinn, Risiko, HV, BU, NL, Verhandlung | Gesellschaft (Stammdaten), manuell |
| `lohn` | Tarif je Lohngruppe und Jahr, Steigerung je Lohngruppe und Jahr, Prämien, SV-AG, Lohnnebengemeinkosten | Stammdaten |
| `schichtzonen`, `schichtmodelle` | Zuschlagszonen (MO–FR/SA/SO × Früh/Spät/Nacht), Belegung 7 × 24 je Modell, Wochen-Korrektur | **Prozesszeitentool** (Abdeckung/Betriebsregime) |
| `personal` | Funktion, Lohngruppe, Zulage, Schichtmodell, FTE netto je Tag und Jahr | **Prozesszeitentool** (`uebergabe.js`) |
| `overhead` | Funktion, Jahresgehalt, Zuschlag, FTE | manuell / Standortteam-Vorlagen |
| `capex`, `kapital` | Investitionen (Preis, Menge, Jahre, Restwert, Zinsen ja/nein, Kategorie); Zins, ROCE, Wartung | **Lagerplaner** (Regale, FFZ, Ausstattung: BOM), manuell |
| `positionen` | Monatspositionen mit Block `opex`, `fremd`, `miete`, `sopro`: Preis je Monat, Menge je Jahr, Inflation ja/nein | **Lagerplaner** (Flächen), Prozesszeitentool (Geräte), manuell |
| `implementierung` | Projektierungsmonate, Umlage (`jahr1`/`laufzeit`), Implementierungsteams | manuell |
| `preise` | Preisbausteine mit Menge je Jahr | **PCF** (Katalog), Prozesszeitentool (Mengengerüst) |
| `verteilung` | je Kostenposition: Anteil fix, Anteile je Preisbaustein | Vorschlag aus den **Stunden-Anteilen** des Prozesszeitentools, manuell |

Der vollständige Referenzfall steht als Beispiel in `test/kalk-kern-test.js`.

## 4 Rechenregeln

Alle Werte je Projektjahr; Teiljahre anteilig nach Monaten. Der Kern rundet nicht.

**R1 Zeitachse.** Jahre von SOP bis EOP. Monate im ersten Jahr = (Tage bis 31.12.) / Tage des Jahres × 12, auf eine Stelle
abgerundet; im letzten Jahr entsprechend aufgerundet; dazwischen 12.

**R2 Kalender.** Anwesenheitstage = Kalendertage − Wochenendtage − Feiertage − Urlaub − Freistellung − Krankheit.
Produktive Stunden = Anwesenheitstage × Stunden je Tag. Quote bezahlte Abwesenheit = (Feiertage + Urlaub + Freistellung + Krankheit)
/ Anwesenheitstage. Wochenendtage rechnet der Kern selbst (statt Tabelle).

**R3 Schichtmodell.** Aus der Belegung (7 Tage × 24 h): Stunden je Tag, Schichten je Tag = runde(Stunden / AZ je Schicht),
Schichten je Woche, Schichten je Betriebstag = aufrunden(Schichten je Woche / Betriebstage), Stunden je Schicht,
Kunden-AZ je Woche = Stunden je Schicht × Schichten je Woche / Schichten je Betriebstag, Arbeitswochen = Kunden-AT / Betriebstage
(oder Korrektur), **Leistungsstunden** = Arbeitswochen × Kunden-AZ je Woche.
**Bruttofaktor** = Leistungsstunden / produktive Stunden eines MA − 1.
**Gewichteter Schichtzuschlag** = Σ Zonen (Zuschlag × Anteil der belegten Stunden in der Zone).

**R4 Direktes Personal** je Funktion und Jahr:
Grundlohn₁ = Tarif(Lohngruppe, Startjahr) + Zulage; Grundlohnₙ = Grundlohnₙ₋₁ × (1 + Steigerung(Lohngruppe, Jahr)).
Produktivlohn = Grundlohn × (1 + Quote bezahlte Abwesenheit + Prämien + Schichtzuschlag).
AG-Lohn je Stunde = Produktivlohn × (1 + SV-AG) + Grundlohn × Lohnnebengemeinkosten.
FTE brutto = FTE netto × (1 + Bruttofaktor). **Kosten** = AG-Lohn × produktive Stunden × FTE brutto × Monate / 12.

**R5 Indirektes Personal:** Kosten = Jahresgehalt × (1 + Steigerung)ⁿ × (1 + Zuschlag) × (1 + SV-AG) × FTE × Monate / 12.

**R6 Investitionen:** Umlage je Monat = Wert / Monate im Abschreibungszeitraum. AfA = Umlage × Monate im Jahr.
Wartung = AfA × Wartungssatz; ROCE = AfA × ROCE-Satz (nur mit Schalter); kalkulatorische Zinsen = Annuität(Zins/12, Monate, Wert)
× Monate − AfA (nur mit Schalter). Restwertanteil = Restwert / Monate × Monate im Jahr.
**Preisrelevante Kosten** = AfA + Wartung + ROCE − Restwertanteil.

**R7 Monatspositionen** (Leasing, Verbräuche, Fremdleistung, Miete, Sonderprozesse): Preis je Monat × Menge × Monate;
mit Inflation steigt der Preis ab dem zweiten Jahr um den Index des Jahres.

**R8 Implementierung:** Miete und OPEX der Projektierungsphase (Monatskosten × Projektierungsmonate) plus Teams
(Mann-Wochen × Wochenstunden × Stundensatz); Umlage ins erste Jahr oder anteilig über die Laufzeit.

**R9 Preisbildung im Hundert** je Position mit den Sätzen ihres Kostenblocks:
Umsatz ohne Verhandlung = Kosten / (1 − Gewinn − Risiko − HV − BU − NL); Gewinn, Risiko und Umlagen sind die Anteile daran.
Umsatz mit Verhandlung = Umsatz ohne Verhandlung / (1 − Verhandlung).

**R10 GuV (Management-Summary):** je Kostenblock Kosten, Gewinn, Risiko, Umlagen, Verhandlung; Summen; EBITA = Gewinn
(Walkaway) bzw. Gewinn + Verhandlung (Angebot); Gross Profit = EBITA + HV + BU.

**R11 Verteilung (CBD):** je Position Umsatz mit Verhandlung über den Zeitraum × Anteil fix bzw. (1 − Anteil fix) × Anteil je
Preisbaustein. Die Anteile einer Position müssen 100 % ergeben; nicht verteilte Positionen werden gemeldet.

**R12 Preise:** je Preisbaustein Ø-Preis = verteilter Umsatz / Menge über die Laufzeit, getrennt nach fixem und variablem Anteil.

Noch nicht im Prototyp, aber in der Mappe: Sonderprozesse (Monatsbasis), Mietnebenkosten-Sätze, GWG-Grenze und
Kategorien-Auswertung, FFZ-Regiestundensatz, Implementierungsteams mit Selbstkosten aus FTE_PROD/FTE_OH,
Wechselkurse/Angebotswährung, OtO-Werte (gewichtetes Mittel), Vollkosten-Stundensatz und FTE-Kennzahlen, Bid-Historie.
Alle folgen denselben Mustern und kommen in Phase 1 dazu.

## 5 Befunde aus der V6.1

Die Werte stammen aus Referenzfall A. „Excel-Modus“ heißt: Der Kern bildet das Verhalten mit `rechne(P, { excel: true })`
nach, damit der Abgleich gelingt. Ohne Schalter rechnet er den Vorschlag.

| # | Befund | Wirkung | Vorschlag | Entscheidung |
|---|---|---|---|---|
| B1 | MGMT zählt kalkulatorische Zinsen als Kosten und zieht den Restwert **nicht** ab; CBD/Preise nehmen Zinsen nicht auf und ziehen den Restwert ab | Umsatz der Summary 12.143 € über der Summe der Preise | eine Definition für beide; der Kern meldet die Lücke | Controlling |
| B2 | Implementierungskosten werden nicht automatisch auf Preisbausteine verteilt | 269.461 € Umsatz fehlen im Preisblatt, wenn niemand sie im CBD zuordnet | Pflichtzuordnung mit Vorschlag (z. B. anteilig auf Fixpauschale); Ampel rot | Kalkulation |
| B3 | SZ: Die Arbeitswochen der Schichtmodelle 2–5 nutzen die Betriebstage von Modell 1 (Kopierfehler `X37/COUNTIF(L31:R31…)`) | Modelle mit 6–7 Betriebstagen rechnen zu viele Wochen; die Warnung „Korrektur!“ greift nicht | Wochen je Modell aus den eigenen Betriebstagen | – (Fehler) |
| B4 | Bruttofaktor gegen die produktiven Stunden des **stärksten** Jahres statt des jeweiligen Jahres | in Jahren mit mehr Feiertagen zu wenig Brutto-FTE (Fall A: 0,2019 statt 0,1962 in 2028) | Bruttofaktor je Jahr | Kalkulation |
| B5 | Fehlt Land/Bundesland, sind die Feiertage stillschweigend 0 (so auch in der leeren Vorlage) | Anwesenheit zu hoch, Personalkosten zu niedrig (Bayern: 12 Tage) | Pflichtfeld; Kern meldet es | – |
| B6 | FTE_PROD bildet den Personalpreis mit den **Standardsätzen** (COCKPIT Spalte M), MGMT mit den Sätzen des Blocks **Personal** (Spalte N) | Weicht ein Personal-Satz ab, passen Preisblatt und Summary nicht zusammen | Sätze je Block überall | – (Fehler) |
| B7 | OPEX: Anteil Jahr 4 mit Verhandlung teilt durch die Summe von Jahr 2 (`DX7 … /$CC$27`) | nur die Anteilsspalte (Anzeige) | entfällt im Kern | – (Fehler) |
| B8 | FTE_PROD/FTE_OH: Freistellung und Krankheit der Folgejahre hängen an der falschen Zeile (`IF(L8=0…)`, `IF(L9=0…)`) | heute wirkungslos, bricht bei Umbau | entfällt im Kern | – |
| B9 | Indirektes Personal ohne Prämien, Lohnnebengemeinkosten und Bruttofaktor; direktes Personal mit | fachlich gewollt? | klären | Kalkulation |
| B10 | ROCE und kalkulatorische Zinsen hängen am selben Schalter „Berechnung Zinsen“ | ROCE ohne Zinsen nicht möglich | zwei Schalter | Controlling |
| B11 | 20 alte Namen mit `#REF!` (DM-/FRF-Wechselkurse, Szenario-Manager `scen_*`, SAP-BEx) | Ballast, keine Rechenwirkung | nicht übernehmen | – |
| B12 | Feste Kapazitäten (Abschnitt 2), CBD-Zeitraum als Textschlüssel `Σ (2028-2030)` | Grenzen, Bruchstellen bei Umbenennung | Listen ohne Grenze; Zeitraum als Daten | – |

Im Referenzfall fehlen damit im Preisblatt der V6.1 zusammen **281.604 €** (B1 + B2), die die Summary als Umsatz ausweist.

## 6 Schnittstellen zu den Planungswerkzeugen

- **Prozesszeitentool → Kalkulation** (führend für Personal und Schicht): Funktionen mit FTE netto je Tag und Jahr, Schichtmodelle
  (Regime mit Belegung, Bezeichnung `MO-FR 2`, `24/7` …), Stunden-Anteile je Preisbaustein als **Vorschlag für die Verteilung**,
  Gerätebedarf als Leasing-/Investitionsposition. Grundlage ist [`src/uebergabe.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/uebergabe.js) (Prozessplaner); statt Excel-Tabellen liefert sie künftig
  Teile der Projektakte.
- **Lagerplaner → Kalkulation:** Flächen je Bereich (Miete), Regale, Fördertechnik und Ausstattung als Investitionen (BOM mit
  Preis, Menge, Jahr), Flurförderzeuge (Investition oder Leasing).
- **PCF → Kalkulation:** Katalog der Preisbausteine und Bezugsmengen (Einheitenstamm nach VDA). Ein Preisbaustein trägt die
  PCF-Kennung, damit Preise je Prozess über Projekte vergleichbar werden.
- **Stammdaten:** Tarife, Steigerungen, SV-Sätze, Feiertage, Zuschlagssätze je Gesellschaft, Wechselkurse. Sie liegen versioniert
  außerhalb des Projekts; das Projekt speichert den verwendeten Stand (wie heute die Kopie in der Mappe).

Die Kopplung ist der eigentliche Mehrwert gegenüber drei Einzeltools: Eine geänderte Menge rechnet über Prozesszeiten, FTE,
Schicht und Fläche bis in den Preis durch, statt als Excel-Export von Hand übertragen zu werden.

## 7 Szenarien und Monte-Carlo

- **Szenarien** sind Änderungen ([`src/delta.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/delta.js) (Prozessplaner)) gegenüber der Basis, wie im Prozesszeitentool. Vergleich nebeneinander.
- **Monte-Carlo** nutzt [`src/sensitivitaet.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/sensitivitaet.js) (Prozessplaner) (Latin-Hypercube-Stichprobe, Perzentile, Einfluss je Parameter nach Spearman,
  Tornado, Szenariomatrix). Neu ist nur die Auswertungsfunktion `lauf(werte) → Kennzahlen` für die Kalkulation.
- **Parameter** mit Verteilung (Dreieck oder PERT aus min/wahrscheinlich/max): Mengen je Preisbaustein, Leistungsgrad,
  Krankenquote, Tarifsteigerung, Inflation, Mietpreis, Energiepreis, Investitionspreise, Anlaufdauer. Abhängigkeiten zwischen
  Parametern (Menge treibt FTE und Fläche) entstehen über die Kopplung mit den Planungswerkzeugen, nicht über Korrelationsannahmen.
- **Kennzahlen:** EBITA (€, %), Angebotswert, Preis je Preisbaustein, Wahrscheinlichkeit, das Margenziel zu verfehlen,
  **Preisuntergrenze** (Walkaway bei gewählter Sicherheit) und der Verhandlungsspielraum bis zum technischen Minimum
  (Lessons Learned LGM).
- Eine Frage für die Mengenstreuung: Preise bleiben fest, Mengen schwanken. Das Ergebnis ist die Verteilung des EBITA bei
  festem Angebot, nicht eine Verteilung von Preisen. Beide Sichten sind sinnvoll und werden getrennt angeboten.

## 8 Absicherung

- **Referenzfälle** aus der echten V6.1: Eingaben füllen, mit LibreOffice neu rechnen (von 114.909 Zahlenzellen der Vorlage
  weichen nur 190 von Excel ab: Kalenderwochen-Köpfe in IMP_FTE und leere Array-Zellen), Sollwerte nach Zellbezug in
  `test/daten/*.json` (Ablauf: `tools/referenzfall/LIESMICH.md`). Fall A ist angelegt.
- Nächste Fälle: B (Sonderprozesse, Implementierungsteam, Umlage über die Laufzeit, 5 Schichtmodelle, Wechselkurs),
  C (ein reales, anonymisiertes Angebot), D (Teiljahre am Anfang und Ende, Projekt unter 12 Monaten).
- Bewusste Abweichungen (Befunde) sind im Test benannt: Excel-Modus für den Abgleich, Vorschlag als Standard.

## 9 Offene Entscheidungen und nächste Schritte

1. Befunde B1, B2, B4, B9, B10 fachlich entscheiden.
2. Gibt es das in [`docs/OBERFLAECHE.md`](https://github.com/lohmse-oss/Prozessplaner/blob/main/docs/OBERFLAECHE.md) des Prozessplaners erwähnte HTML-Kalkulationstool schon als Repository? Dann wird es Ausgangspunkt der
   Oberfläche, der Kern ersetzt seine Rechnung.
3. Referenzfälle B–D anlegen; Kern um die Bausteine aus Abschnitt 4 (Ende) ergänzen.
4. Projektakte als Schema (Muster: [`src/schema.js`](https://github.com/lohmse-oss/Prozessplaner/blob/main/src/schema.js) im Prozessplaner) festschreiben; Übergaben aus Prozesszeitentool und Lagerplaner darauf umstellen.
5. Betrieb klären: weiter eine Datei offline oder zentral (Stammdaten, Freigabe, Versionen).
