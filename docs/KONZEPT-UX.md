# Kalkulations- und Angebotstool – Phase 0: Bedienkonzept

Stand: Dezember 2026 · Rahmen: [OBERFLAECHE.md](OBERFLAECHE.md) (gemeinsames Design der drei Werkzeuge) · Rechnung: [KONZEPT-RECHENKERN.md](KONZEPT-RECHENKERN.md)

Die Oberfläche bildet **nicht** die Blätter der Excel-Mappe nach. Sie folgt den Fragen, die ein Kalkulator in der Angebotsphase
beantwortet, und nutzt, was eine HTML-Anwendung kann und Excel nicht: Herkunft und Prüfung jedes Werts, Rechnung im
Hintergrund, Szenarien, Simulation und Kopplung mit den Planungswerkzeugen. Vorbild sind die Muster, die sich im
Prozesszeitentool bewährt haben (Assistent, Ampel, Kennzahlenleiste, Szenarien als Änderungen, Sensitivität, Rückgängig).

## 1 Leitlinien

1. **Fachobjekte statt Blätter.** Man pflegt eine *Funktion*, eine *Investition*, eine *Fläche*, einen *Preisbaustein*, nicht
   „Zeile 37 in CAPEX“. Jede Kostenart ist eine Liste mit Detailbereich. Die Jahre stehen nicht als zehn Spaltenblöcke da,
   sondern als **Verlaufszeile**: Startwert, „wie Vorjahr“ als Standard, Abweichungen je Jahr markiert.
2. **Jeder Wert zeigt seine Herkunft.** Ein Chip am Feld: *Prozesszeitentool*, *Lagerplaner*, *PCF*, *Stammdaten*, *manuell*.
   Ein Klick springt zur Quelle. Übernommene Werte lassen sich übersteuern; die Übersteuerung bleibt sichtbar (mit Begründung)
   und wird beim nächsten Abgleich gemeldet, statt still überschrieben zu werden.
3. **Rechnen ist unsichtbar, Ergebnisse sind sofort da.** Keine Hilfsblätter, keine ausgeblendeten Spalten, kein „nicht ändern“.
   Die Kennzahlenleiste rechts (Angebot p. a., EBITA %, Walkaway, Brutto-FTE, Vollkosten-Stundensatz, Lücke Preise ↔ Summary)
   aktualisiert sich bei jeder Eingabe.
4. **Die Preisbildung wird erklärt, nicht versteckt.** Jede Zahl lässt sich aufklappen bis zur Rechenregel: „36,23 €/h =
   29,04 €/h ÷ (1 − 16,5 %) ÷ (1 − 4 %)“. Das ersetzt die Formel-Prüfung per Zellklick.
5. **Prüfungen statt Checkliste.** Die Check-up-Liste (Blatt CU+LL) wird zu automatischen Prüfungen mit Ampel
   (Bundesland fehlt, Verteilung ≠ 100 %, Umsatz nicht verteilt, Wochen < 48, Lücke Summary ↔ Preise, Übersteuerung ohne
   Begründung …) und wenigen bewusst manuellen Bestätigungen (4-Augen, Abstimmung RFD). Lessons Learned erscheinen dort, wo sie
   greifen (z. B. Hinweis „Mietkaution = Avalkosten“ bei Mietflächen).
6. **Eine Primäraktion.** Wie im gemeinsamen Rahmen: Speichern in Orange; Prüfen, Szenario, Export im Menü.

## 2 Navigation: Arbeitsablauf statt Register

```
Start ─ Projekt (Hero: Name, Stand, Ampel) · Assistent starten · Planungsdateien übernehmen
1 Rahmen        Projekt & Zeitraum · Gesellschaft & Sätze · Kalender & Tarif
2 Leistung      Preisbausteine & Mengen (PCF, Mengengerüst) · Prozesse & Zeiten → Prozesszeitentool
3 Ressourcen    Personal direkt · Schichtmodelle · Overhead · Flächen → Lagerplaner · Investitionen · Betrieb & Leasing
                · Fremdleistungen · Sonderprozesse · Implementierung
4 Preisbildung  Zuschläge · Verteilung auf Preisbausteine · Preisblatt
5 Bewertung     Risiko (Kipppunkte, Tornado, Szenarien, Monte-Carlo) · Verhandlung
6 Abgabe        Management-Summary (DE/EN) · OtO · Prüfungen & Freigabe · Export
```

**Stand nach Block 6** (ENTSCHEIDUNGEN Nr. 39): 16 Schritte in sechs Gruppen; seit Nr. 44 fünf Gruppen („Preisbausteine & Mengen“ steht am Ende von „Rahmen“), seit Nr. 124 vier („Bewertung & Abgabe“). Gebündelt sind Kalender, Lohn & Schicht (Reiter
Kalender & Lohn, Schichtmodelle), Personal & Overhead (Reiter Personal direkt, Overhead) sowie Sachkosten & Investitionen (Reiter
Übersicht, Investitionen, Betrieb & Leasing, Flächen & Miete, Fremdleistungen, Sonderprozesse). Die Reiter sind eine Tab-Liste mit
Pfeiltasten; jeder Reiter hat seine Adresse und Ampel, die Navigation zeigt die Ampel des ganzen Schritts und öffnet den zuletzt
gewählten Reiter. Die Übersicht der Sachkosten zeigt alle Positionen mit Block und Kosten; Preis und Stückzahl sind dort bearbeitbar,
ein Klick auf die Zeile öffnet die Position in ihrem Reiter (U19).

**Kennzahlenstreifen** (U17). Unter 1.500 px startet die Kennzahlenspalte eingeklappt. Dann steht oben im Arbeitsbereich ein Streifen,
der beim Scrollen stehen bleibt: Angebot, EBITA-Marge, Freigabe, „Nicht in Preisen“ (nur wenn etwas fehlt), Abweichung und „Alle
Kennzahlen ›“. Jede Zahl führt zu ihrem Schritt. Die Wahl offen/zu bleibt im Browser gespeichert.

**Jahresfelder** (U20, U21). Beim Fokus erscheint links im Feld das Zeichen ⋯; Klick oder Alt+↓ öffnet die Werkzeugleiste
(Ausfüllen, Fortschreiben, Einfügen), Esc führt ins Feld zurück. Unter den Feldern steht keine Statuszeile mehr: Ein gegenüber dem
Vorjahr geänderter Wert trägt Δ an der Jahreszahl und ist fett mit Eckmarke; der Tooltip nennt Startwert, Standard, „wie Vorjahr“ oder „geändert“.

Stufe 2 und Teile von 3 sind Fenster in die Planungswerkzeuge: Sie zeigen die übernommenen Ergebnisse und springen zur Pflege.
Ohne Planungsdatei lassen sich dieselben Werte direkt erfassen. Die Grobkalkulation im Schnellstart legt sie aus Fläche, Mengen und
Richtwerten an; jeder erzeugte Eintrag trägt das Kennzeichen „Richtwert“, bis er bestätigt ist (ENTSCHEIDUNGEN Nr. 40).

## 3 Zentrale Ansichten

### 3.1 Kostenposition (Beispiel Personal direkt, Zahlen aus Referenzfall A, Jahr 2028)

```
┌ Personal direkt ──────────────────────────────── [+ Funktion] [Aus Prozesszeitentool übernehmen] ┐
│ Funktion        LG  Schicht   FTE netto/Tag       Brutto  €/h AG   Kosten p.a.   Herkunft         │
│ Lager            6  SO-SA 3   4 ─────────────→    5,42    34,34    309.878 €     ● PZT 2.03       │
│ Stapler          7  MO-FR 1   2 → 3 ──────────→   2,39    32,32    128.671 €     ● PZT ✎ übersteuert│
├ Detail: Stapler ─────────────────────────────────────────────────────────────────────────────────┤
│ Verlauf  2028 ■2  2029 ■3 (✎ „Zusatzlinie ab Q1“)  2030 ═3                                        │
│ Lohnkette Tarif 20,37 → Produktivlohn 26,01 → AG-Lohn 32,32 €/h   [Rechenweg ▾]                   │
│ Bruttofaktor 0,196 (Schichtmodell MO-FR 1: 2.000 h Leistung ÷ 1.672 h je MA)                      │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Nach der Entscheidung vom 09.12.2026 ([ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) Nr. 16) kommen die Brutto-FTE aus der Abdeckungsrechnung
des Prozesszeitentools. Die Ansicht zeigt dann Netto- und Brutto-FTE je Bereich als übernommene Werte, dazu Arbeitszeit und Ausfall
je Kopf nur lesbar (Nr. 45). Ohne Übergabe wählt jede Funktion unter „Bedarf aus“ Brutto-FTE, FTE netto mit Bruttofaktor oder
Einsatzstunden (Nr. 46).

Gleiches Muster für Investitionen (mit Zeitstrahl Anschaffung → Abschreibung → Restwert), Flächen und Betriebskosten.
Kategorien, GWG-Grenze und Inflation sind Felder der Position, keine Dropdown-Spalten.

### 3.2 Schichtmodell

Die Belegung (7 × 24) wird als **Wochenraster** gezeichnet und mit der Maus belegt, die Zuschlagszonen liegen farbig darunter.
Daneben stehen live: Schichten je Woche, Leistungsstunden, Bruttofaktor, gewichteter Zuschlag. Modelle kommen in der Regel aus der
Betriebsplanung des Prozesszeitentools; die Ansicht zeigt dann nur und springt zur Pflege.

### 3.3 Preisbildung (Wasserfall)

```
Kosten 2.947.662 ▏████████████████████████████▏
+ Umlagen HV/BU/NL ▏███▏ 333.629
+ Risiko ▏▌▏ 36.329
+ Gewinn ▏██▏ 206.404          = Walkaway 3.524.024  (EBITA 5,9 %)
+ Verhandlung ▏█▏ 146.328      = Angebot  3.670.353  (EBITA inkl. Verh. 9,6 %)
```

Darunter die **Satzmatrix** (Kostenblöcke × Gewinn/Risiko/HV/BU/NL/Verhandlung): Standard aus der Gesellschaft, Abweichungen
farbig mit Begründung. Eine Änderung zeigt sofort ihre Wirkung im Wasserfall und in der Kennzahlenleiste. Je Kostenblock setzt
eine **Schnellwahl** die ganze Zeile: wie Standard, ohne Marge, ohne Zuschläge, Kosten + Handling (Feld darunter, Gewinn, Risiko
und Verhandlung kursiv abgeleitet) oder individuell. ⋯ öffnet die **Sätze je Jahr** des Blocks; ein Satz mit Jahreswerten trägt
das Kennzeichen „je Jahr“. Weicht eine Zeile ab, zeigt eine Unterzeile die Wirkung auf EBITA, Marge und Laufzeitumsatz, deckt ein
Handling die Umlagen nicht, steht es dort, daneben das Feld für die Begründung. Bei schmalem Fenster scrollt die Matrix in ihrer
Karte, die Spalte Kostenblock bleibt stehen. Eigene Sätze einer **Kostenposition** setzt deren Detail (Abschnitt Zuschläge, mit
geltenden Sätzen und Wirkung gegenüber dem Kostenblock); die Liste trägt ein Kennzeichen, und die Karte „Eigene Sätze je
Kostenposition“ unter der Matrix führt alle auf (Nr. 26).

### 3.4 Verteilung auf Preisbausteine (ersetzt das CBD)

Eine **Matrix** Kostenpositionen × Preisbausteine mit Anteilen und fix/variabel je Zeile. Statt 60 leerer Spalten:

- Vorschlag aus den **Stunden-Anteilen** des Prozesszeitentools (Personal) und aus Regeln (Fläche nach Bereich, Fixkosten auf
  die Fixpauschale), übernehmen mit einem Klick, danach anpassen.
- Zeilensumme ≠ 100 % und **nicht verteilte Positionen** sind rot; ein Balken zeigt, wie viel Umsatz noch nicht in Preisen liegt
  (Befund B2: Implementierung).
- Gruppiert nach Kostenblock, einklappbar; Filter „nur offen“.
- **Sammelaktion** „Offene verteilen“ über der Tabelle, solange etwas offen ist: alle offenen Positionen oder die einer Gruppe
  auf einmal nach Personalkosten oder Einzelkosten (Schlüssel), gleichmäßig oder „wie“ eine verteilte Position. Geschlüsselte
  Zeilen zeigen ihre Anteile nur an, mit Chip; „lösen“ macht daraus feste Anteile zum Bearbeiten. Eine Änderung, Strg+Z nimmt
  sie zurück. Typischer Fall: nach der Übernahme aus dem Lagerplaner die Flurförderzeuge wie die Staplerfahrer, den Rest nach
  Personalkosten.

### 3.5 Preisblatt

Je Preisbaustein: Menge je Jahr, Ø-Preis, davon fix/variabel, Anteil am Umsatz; dazu die **Preis-Mengen-Kurve**: Wie verändert
sich der Preis, wenn die Menge um ±20 % abweicht (fixer Anteil wird umgelegt)? Daraus lassen sich Staffeln ableiten. Abgleich
gegen Preise vergleichbarer Projekte über die PCF-Kennung des Bausteins (sobald eine Projektablage existiert).

### 3.6 Szenarien

Basis plus benannte Szenarien als Änderungen („Menge −15 %“, „3-Schicht statt 2“, „Kauf statt Leasing“). Vergleichstabelle
nebeneinander (Angebot, EBITA, FTE, Preise je Baustein) und Differenz zur Basis. Ein Szenario kann zur Basis gemacht werden;
die Bid-Historie (Bid 01 … 05) ist eine Folge gespeicherter Szenarien mit Datum.

### 3.7 Risiko

Vier Blöcke von oben nach unten (KONZEPT-RECHENKERN.md, Abschnitt 8):

1. **Kipppunkte** als Satz je Einflussgröße: „Zielmarge verfehlt ab 95 % der Planmenge (Spanne ±10 %), Verlust ab 82 %“. Punkte in
   der Spanne sind markiert. Das ist die Zahl für die Angebotsrunde.
2. **Tornado:** je Einflussgröße ein Balken von unterer zu oberer Grenze, je Ereignis ein Balken bei Eintritt mit
   Wahrscheinlichkeit, nach Wirkung sortiert; Ziel-Linie bei der Zielmarge.
3. **Szenarien** mit Ereignissen („Anlauf 3 Monate länger“, „Menge −20 % ab Jahr 2“) als Sprung zur Szenarienansicht (3.6).
4. **Monte-Carlo:**
   - Spannen je Parameter mit Quelle (Vorschlag, Nachkalkulation, Projekt). Eine schiefe Spanne aus dem Projekt verlangt eine Begründung.
   - Ereignisse mit Wahrscheinlichkeit, Wirkung, Jahren und Begründung.
   - Simulation im Hintergrund (Web Worker, 10.000 Läufe ≈ 3–6 s), Fortschritt sichtbar, abbrechbar.
   - Ergebnis: Verteilung des EBITA bei festem Angebot (Histogramm mit Ziel-Linie), Perzentile P10/P50/P90, Preisuntergrenze
     bei gewählter Sicherheit. Die Wahrscheinlichkeit, die Zielmarge zu verfehlen, steht dabei, solange Vorschläge im Spiel sind,
     mit dem Zusatz „bei diesen Annahmen“ und ohne Ampel.
   - Mit Spannen aus der Nachkalkulation: Urteil zum Risikosatz und Übernahme als Begründung („Risiko 1 % deckt P70; für P90
     wären 2,4 % nötig.“).
   - **Risikosatz vorschlagen** (Nr. 31): Ein Knopf rechnet den Satz, bei dem der Puffer reicht, im Hintergrund. Gezeigt werden
     Runden, Grundlage und Wirkung. „Übernehmen“ setzt ihn in einem Schritt, „Beibehalten“ lässt den alten Satz. Weicht der Satz
     vom vermerkten Vorschlag ab, verlangt das Begründungsfeld darunter einen Satz, sonst meldet die Prüfung Gelb.

### 3.8 Verhandlung

Regler für den Nachlass zwischen Angebot und Walkaway mit Anzeige von EBITA und Abstand zum **technischen Minimum**; jede
Abgabe wird als Bid gespeichert. Damit wird die Hilfstabelle aus den Lessons Learned Teil des Werkzeugs.

### 3.9 Abgabe

Management-Summary (DE/EN, wie MGMT-Kopf), OtO-Werte zum Kopieren bzw. als Datei, Preisblatt als Excel/PDF. Einen Export in
die V6.1 gibt es nicht (ENTSCHEIDUNGEN.md, Nr. 15); Freigabe und Ablage laufen über die Projektakte als Datei.

## 4 Was bewusst wegfällt

- Farblogik der Eingabezellen (ersetzt durch Felder, Herkunft und Ampel), ausgeblendete Hilfsblätter, „KEINE ÄNDERUNGEN
  VORNEHMEN“, manuelle Kopien zwischen Blättern (OtO „Werte in separate Datei kopieren“), feste Zeilenzahlen,
  Präsentationsansicht/Nachkommastellen-Schalter (Anzeige passt sich an), Textschlüssel wie `Σ (2028-2030)`.

## 5 Umsetzung in Stufen

| Stufe | Inhalt | Ergebnis |
|---|---|---|
| 1 | Kern vollständig (Bausteine aus dem Rechenkonzept), Projektakte als Schema, Referenzfälle B–D | Kern ersetzt die V6.1-Rechnung |
| 2 | Oberfläche: Rahmen, Kostenpositionen, Satzmatrix, Wasserfall, Verteilung, Preisblatt, Prüfungen | Kalkulation ohne Excel |
| 3 | Übernahme aus Prozesszeitentool und Lagerplaner als Projektakte (statt Excel), Herkunft und Abgleich | durchgängige Kette Menge → Preis |
| 4 | Kipppunkte, Tornado, Szenarien, Monte-Carlo, Verhandlung, Bid-Historie | Bewertung und Angebotsstrategie |
| 5 | gemeinsame App-Hülle der drei Werkzeuge, zentrale Stammdaten und Ablage (falls Betrieb geklärt) | ein Werkzeug |

Stand Dezember 2026: Stufe 1 ist umgesetzt (Kern, Schema der Projektakte, Referenzfälle A–D, Risikorechnung und Übernahme
aus dem Prozesszeitentool). Offen sind nur noch Werte, siehe KONZEPT-RECHENKERN.md, Abschnitt 10.

Stufe 2 ist umgesetzt als eine HTML-Datei, die offline im Browser läuft (`dist/kalkulationstool.html`, Abschnitt 6). Stufe 3
ist umgesetzt: Übergaben aus Prozesszeitentool und Lagerplaner als Datei, Dialog mit allen Änderungen, Herkunft und Abgleich
(Abschnitt 7). Stufe 4 ist umgesetzt bis auf die Bid-Historie, die an den Stammdaten hängt (Abschnitt 8). Der nächste
Schritt ist die Prüfung mit zwei, drei Kalkulatoren an einem eigenen Projekt mit echten Übergaben beider Werkzeuge
(OFFENE-PUNKTE.md).

## 6 Umsetzung Stufe 2

**Aufbau.** Eine Datei, alles eingebettet, ohne Server und ohne Anmeldung: Rechenkern (`src/kalk-kern.js`), Schema
(`src/schema.js`), Oberfläche (`src/index.html`, `src/style.css`, `src/app/01–10-*.js`) und Referenzfall A als Beispiel.
`npm run build` baut sie, `npm run verify` prüft, dass die eingecheckte Datei zu den Quellen passt. Der Rahmen folgt dem
gemeinsamen Rahmen der Werkzeuge (`docs/OBERFLAECHE.md`): Kopfzeile mit Speichern als einziger Primäraktion,
Navigation links, Kennzahlenleiste rechts (einklappbar), Fußzeile mit Qualitätsstatus. Ein Farbschema: Kopf und Leisten blau, Arbeitsfläche weiß (ENTSCHEIDUNGEN Nr. 59, 64).

**Arbeitsablauf in 17 Schritten** (seit Stufe 3 mit *2 Übernahme & Abgleich*), links nummeriert und in fünf Gruppen:

| Gruppe | Schritte | Ansicht |
|---|---|---|
| Rahmen | 1 Projekt & Zeitraum · 2 Übernahme & Abgleich · 3 Kalender & Lohn · 4 Schichtmodelle | Kopfdaten, Laufzeit, Preisregel, Zielmarge; Übergaben der Planungswerkzeuge (Abschnitt 7); Feiertage und Inflation je Jahr, Tarif je Lohngruppe; Schichtraster 7 × 24 zum Malen |
| Leistung | 5 Preisbausteine & Mengen | Mengen je Jahr, Status, Bezug, Bänder, Mindestmengen; automatischer Einmalpreis der Implementierung |
| Ressourcen | 6 Personal · 7 Overhead · 8 Investitionen · 9 Betrieb & Leasing · 10 Flächen & Miete · 11 Fremdleistungen · 12 Sonderprozesse · 13 Implementierung | Liste mit Kosten je Jahr, Detail mit Lohnkette, Zeitstrahl und Rechenweg; Herkunft (PZT, Lagerplaner oder manuell) und „übersteuert“ als Merkmal |
| Preisbildung | 14 Zuschläge · 15 Verteilung · 16 Preisblatt | Satzmatrix mit Standard, Schnellwahl, Sätzen je Jahr und Abweichung samt Wirkung und Begründung, eigene Sätze je Kostenposition, Wasserfall der Preisbildung; Verteilung je Kostenposition mit Lücke; Preisblatt mit Rechenweg, Kostenarten und Preis-Mengen-Kurve |
| Abgabe | 17 Prüfungen & Freigabe | Ampel aus Schema, Kern, Überleitung und Regeln der Checkliste; Freigabestufe; Überleitung und EBITA je Jahr |

Verweise auf Schritte im Text („siehe Schritt 15“) folgen der Reihenfolge der Register (`schritt(id)` in `src/app/03-rahmen.js`),
damit ein neuer Schritt keine Nummern im Text verschiebt.

**Bedienung.** Jede Eingabe schreibt sofort in die Projektakte, der Kern rechnet neu (unter 1 ms), Kennzahlen und Prüfungen
folgen. Leere Jahre gelten wie das Vorjahr (Platzhalter zeigt den geltenden Wert), Abweichungen sind fett mit Eckmarke markiert.
Rückgängig und Wiederholen (Strg+Z, Strg+Umschalt+Z oder Strg+Y) über alle Änderungen; beide springen an den Ort der
Änderung (Rückgängig dorthin, wo sie begann, Wiederholen dorthin, wo ihr Ergebnis zu sehen war). Der Verlauf in der Kopfzeile
listet die letzten Schritte mit Feld, altem und neuem Wert („Gewinn Personal: 6 % (Vorgabe) → 7 %“), Ansicht und Uhrzeit;
ein Klick stellt den Stand nach diesem Schritt her, auch über mehrere Schritte. Steht der Cursor in einem Feld mit noch nicht
übernommener Eingabe, gehört Strg+Z dem Feld. „Nicht gespeichert“ verschwindet, wenn Rückgängig zum gespeicherten Stand
zurückführt. Suche (Taste /) über Schritte und Zeilen; Jahresauswahl in der Kopfzeile für Kosten- und FTE-Spalten.

**Reihen schneller füllen.** Unter einem Zahlenfeld einer Reihe (Jahreswerte, Sätze je Jahr, Verteilung) erscheint eine kleine
Werkzeugleiste: „→ ausfüllen“ (Strg+R) übernimmt den Wert nach rechts, „↗ fortschreiben“ schreibt Jahreswerte mit einer Steigerung
%/Jahr fort, Strg+V mit einem Excel-Bereich füllt ab dem Feld nach rechts und in die folgenden Reihen. Alt+↓ führt in die Leiste.
Jede Hilfe ist ein Schritt im Verlauf. Das Wochenraster der Schichtmodelle lässt sich ganz mit der Tastatur bedienen (Pfeile,
Leertaste, Umschalt+Pfeil für einen Bereich). Enter übernimmt eine Eingabe wie in Excel: in Tabellen weiter in dieselbe Spalte der
nächsten Zeile, Umschalt+Enter eine Zeile höher, außerhalb von Tabellen zum nächsten Feld (Block 5b, U13). Der Seitenkopf trägt
keinen zweiten Titel mehr; der Titel steht in der Kopfzeile, darunter Satz und Aktionen in einer Zeile (U14). In der Verteilung
füllt „Rest“ eine Zeile mit festen Anteilen auf 100 % auf (U15).

**Abweichung an den Kennzahlen.** Die Kennzahlenleiste zeigt zu jeder Kennzahl die Abweichung zu einer wählbaren Basis
(zuletzt gespeichert, letzter Stand, letzte freigegebene Runde). Ein Klick zeigt die geänderten Eingaben.

**Datei.** Gespeichert wird die Projektakte mit Hülle und Formatversion als `.calc.json` (Strg+S). Öffnen per Menü oder
Ziehen auf das Fenster; ungültige Dateien melden den Grund. Bis zum Speichern hält der Browser einen Entwurf, der das
Neuladen übersteht. Export: Preisblatt und Kostenausweis (CBD) als CSV für Excel, Drucken der aktuellen Ansicht.

**Prüfungen statt Checkliste.** Angezeigt als „Fehler“, „Zu prüfen“ und „In Ordnung“ (Nr. 59; intern rot, gelb, grün). Rot sperrt (Schemafehler, Kernfehler, rote Zeilen der Überleitung, Verteilung über 100 %),
Gelb ist zu prüfen (Hinweise des Schemas und Kerns, Satzabweichung ohne Begründung, fehlende Zielmarge oder Standardsätze,
Freigabe durch Vertriebsleitung oder Geschäftsführung), „Zur Kenntnis“ sammelt Hinweise ohne Handlungsbedarf. Jede Prüfung
springt zum Schritt, in dem sie behoben wird.

**Noch nicht umgesetzt:** Risiko, Szenarien und Verhandlung (Kern vorhanden, Stufe 4), Varianten und Stände,
Management-Summary und OtO, Kundenformat, Vier-Augen-Bestätigung der Freigabe.

**Test.** `npm run test:ui` öffnet die gebaute Datei in Chromium (Playwright) und prüft unter anderem: keine Fehler in der
Konsole, alle Ansichten zeichnen, Laufzeitumsatz gleich dem Kern (auch nach einer Änderung), Rückgängig und Wiederholen,
Prüfungen reagieren auf Begründung und Verteilung, Speichern und Öffnen ergeben dieselbe Projektakte, Entwurf nach dem
Neuladen, CSV-Export, kein seitliches Scrollen bei 1280, 1024 und 390 px.

## 7 Umsetzung Stufe 3: Übernahme und Abgleich

**Weg der Daten.** Prozesszeitentool und Lagerplaner speichern je eine Übergabe als Datei („JSON für die Kalkulation“). Die
Kalkulation lädt sie über *Datei › Importieren › Übergabe übernehmen …*, den Knopf in Schritt 2 oder durch Ziehen auf das Fenster. Sie
erkennt die Datei an der Kennung (`pzt-uebergabe`, `lp-uebergabe`); auch *Öffnen* ersetzt dann nicht die Kalkulation, sondern
übernimmt. Ohne offene Kalkulation legt sie eine neue an, mit der Laufzeit aus der Übergabe. Rechenregeln der Übernahme:
KONZEPT-RECHENKERN.md, Abschnitt 7.

**Dialog vor dem Übernehmen.** Nichts ändert sich still. Der Dialog zeigt:
- Kopf: Datei, Erstellungszeit, Preisstand und Projekt der Übergabe; Zähler für neue, geänderte und entfernte Einträge, Verknüpfungen
  und Konflikte.
- *Neue Einträge zuordnen:* je neuem Eintrag „neu anlegen“ oder ein bestehender Eintrag ohne Verknüpfung derselben Art (bei
  Positionen desselben Kostenblocks). Gleiche oder ähnliche Namen sind vorgeschlagen und markiert. Beim Prozesszeitentool
  die Lohngruppe je neuer Funktion; ist im Tarif noch keine angelegt, sagt der Dialog, wo das geschieht (Schritte 3 und 6),
  statt eine leere Auswahl zu zeigen. Beim Lagerplaner stehen nur Einträge mit möglichem Gegenstück in der Tabelle, die
  übrigen als Zahl darunter.
- *Preisbausteine* (Prozesszeitentool): je Baustein des Prozesszeitentools „nicht zuordnen“, „neu anlegen“ oder ein
  Preisbaustein der Kalkulation. Hat die Kalkulation noch keine, ist „neu anlegen“ vorgeschlagen. Sind bei einer erneuten
  Übernahme alle über ihre Kennung zugeordnet, steht nur eine Zeile da; die Tabelle klappt auf.
- *Konflikte:* übersteuerte Werte, die das Werkzeug inzwischen anders liefert, mit Wert der Kalkulation, zuletzt und jetzt
  geliefertem Wert und Begründung. Ohne Haken bleibt der Wert der Kalkulation; der Haken (einzeln oder für alle) nimmt den des
  Werkzeugs.
- *Änderungen an der Kalkulation:* jede geänderte Eingabe lesbar („Halle · Menge: 1 → 4.320“), ohne die Verwaltungsfelder des
  Abgleichs; *Hinweise* der Übernahme (fehlende Preise, andere Laufzeit, neue Kosten ohne Verteilung). Der gleiche Hinweis
  zu mehreren Einträgen steht in einer Zeile mit allen Namen.

Jede Auswahl rechnet die Vorschau neu. *Übernehmen* schreibt das Ergebnis als eine Änderung (Strg+Z nimmt die ganze Übernahme
zurück); ist nichts zu ändern, vermerkt der Knopf nur den Stand. Eine leere Übergabe (keine Funktion bzw. keine Fläche,
Investition oder Fahrzeuganzahl) öffnet keinen Übernahmedialog, sondern eine Meldung: Sie würde alle Verknüpfungen entfernen.

**Schritt 2 Übernahme & Abgleich.** Je Werkzeug: was es liefert, wann aus welcher Datei übernommen wurde (beim Lagerplaner
auch Erstellung und Preisstand), wie viele Einträge verknüpft und wie viele übersteuert sind, was die Kalkulation selbst
pflegt. Darunter alle Übersteuerungen mit Begründung zum Eintragen und „Wert des Werkzeugs“, dann alle verknüpften Einträge mit
führenden Werten und Sprung zum Eintrag.

**Herkunft am Eintrag.** In Personal, Investitionen und den Monatspositionen trägt jede Zeile einen Chip *PZT*, *Lagerplaner*
oder *manuell*, dazu *übersteuert*. Das Detail eines verknüpften Eintrags zeigt den Abgleich: je führendem Feld Wert der
Kalkulation, geliefert, Stand, Begründung und „Wert des Werkzeugs“.

**Prüfungen.** Gelb: übersteuert ohne Begründung (im Schritt des Eintrags), Investition oder Position aus dem Lagerplaner ohne
Preis. Zur Kenntnis: Stand jeder Übernahme mit Datei und Preisstand. Neue Kosten ohne Verteilung sind wie bisher rot.

**Test.** `npm run test:ui` lädt die Beispielübergaben: Vorschlag der Zuordnung, Ergebnis gleich `uebernimmLager` im Kern,
Rückgängig, Übersteuern mit Chip und gelber Prüfung, Begründung, Konflikt bei neuer Lieferung, „Wert des Werkzeugs“, gleiche
Übergabe ohne Änderung, Übergabe des Prozesszeitentools über *Öffnen* mit Lohngruppen, neue Kalkulation aus dem
Prozesszeitentool ohne Tarif mit angelegten Preisbausteinen, leere Übergabe, keine Ansicht mit „NaN“, Sammelverteilung mit „lösen“ und Strg+Z, Tarif je Jahr aus der Projektakte, Nachkommastellen im Projekt mit Strg+Z, Zinsen der Vorfinanzierung an und aus, Lohnkette mit Unfallversicherung, Basis der Abwesenheit und steuerfreiem Satz je Zone, Abrufstunden mit Gemeinkostenzuschlag (rot ohne, gelb mit Begründung), EBITA vor kalkulatorischen Zinsen, Zuschläge mit Schnellwahl (ohne Marge, ohne Zuschläge, Handling mit Unterdeckung), Sätze je Jahr, Sätze je Kostenposition mit Kennzeichen und Prüfung, Strg+Z über alle Zuschlagsänderungen (171 Prüfungen insgesamt).

## 8 Umsetzung Stufe 4: Bewerten und Abgeben

Zwei neue Gruppen in der Navigation, insgesamt 22 Schritte. Grundsatz bleibt: Der Arbeitsstand ändert sich nur durch
Eingaben; Varianten, Stände und der Ausgang liegen daneben in der Projektakte und zählen nicht zur Prüfsumme.

**Bewertung**
- *17 Risiko & Szenarien:* Kipppunkte je Parameter (ab welchem Wert die Zielmarge verfehlt wird, ab wann Verlust; fett, wenn
  innerhalb der Spanne), Tornado mit Legende und Tooltip, Spannen mit Herkunft (Vorschlag, Projekt, Nachkalkulation) und
  Begründung, Ereignisse mit Wahrscheinlichkeit und Wirkung, Simulation auf Knopfdruck (2.000 Läufe, fester Startwert):
  Verteilung des Ergebnisses, Wahrscheinlichkeiten, nötiger Risikobetrag, Preisuntergrenze je Preisbaustein, Einfluss je
  Parameter. Ein Urteil zum Risikosatz gibt es erst mit Spannen aus der Nachkalkulation.
- *18 Varianten & Verhandlung:* Verhandlungsspielraum (Angebot, Walkaway, Abstand zur Zielmarge, Freigabe heute), Hebel
  (Mengen, Personalbedarf, Tarif, Miete in ± %, Inflation in Pp., Gewinnsatz und Verhandlungsaufschlag) mit sofortigem
  Vergleich, Sichern als Variante, Vergleichstabelle, Übernehmen einer Variante in den Arbeitsstand (Rückgängig geht).

**Abgabe**
- *20 Management-Summary:* Kopf, OtO-Werte p. a. (Angebot und Walkaway), Investitionen, Leasing, FTE, Netto-Stunden,
  Vollkosten-Stundensatz, Regiesätze der Geräte, GuV je Jahr, Optionszeitraum. Druckbar.
- *21 Stände & Freigabe:* Einfrieren mit Titel und Bearbeiter; Tabelle der Stände mit Freigabe, Stufe und Prüfung der
  Prüfsumme; Freigabe im Dialog mit Person, Rolle (vorbelegt mit der nötigen) und Kommentar, abgelehnt mit Gründen (vier Augen,
  Rolle zu niedrig, Stand verändert); Vergleich zweier Angebotsrunden (Kennzahlen und geänderte Eingaben); Ausgang des
  Angebots.
- *22 Angebotsunterlage:* Preisanlage aus dem zuletzt freigegebenen Stand (wählbar, sonst Entwurf aus dem Arbeitsstand) mit
  Vermerk (Stand, Bearbeiter, Freigabe, Prüfsumme), Leistungen mit Planmenge, Leistungen auf Abruf und Optionen,
  Optionspreise; als CSV und zum Drucken. Darunter (nicht im Druck) der Kostenausweis im Format des Kunden.

**Prüfungen.** Neu: rot bei ungültiger Freigabe, Hinweis, wenn der Arbeitsstand vom freigegebenen Stand abweicht, gelb, wenn die
Option die Zielmarge verfehlt.

**Stammdaten.** Menü, Dialog zum Anwenden (leere Felder füllen oder alle überschreiben, mit Liste der Abweichungen),
Mietnebenkosten aus dem Referenzsatz und Richtwerte sind gebaut, aber abgeschaltet (OFFENE-PUNKTE.md, Abschnitt 1).

**Test.** `npm run test:ui` zusätzlich: alle neuen Ansichten ohne Fehler und ohne „NaN“, Simulation, Variante mit Hebel ohne
Änderung des Arbeitsstands, Optionszeitraum ohne Wirkung auf den Laufzeitumsatz, Einfrieren, Freigabe durch den Bearbeiter
abgelehnt und durch eine zweite Person angenommen, Preisanlage mit Vermerk und CSV, Hinweis nach Änderung, Ausgang,
Stammdaten mit eingeschaltetem Schalter (Menü, Dialog, Überschreiben, Mietnebenkosten), kein seitliches Scrollen bei 1.280,
1.024 und 390 px in den neuen Ansichten (224 Prüfungen insgesamt).

**Anlauf** (ENTSCHEIDUNGEN Nr. 33). Die Karte „Anlauf“ in „Projekt“ hat zwei Felder: Leistungsgrad zum Start und Dauer bis
100 %. Darunter steht die Wirkung: Mehrkosten über die Laufzeit, Mehrbedarf im ersten Jahr in Prozent und in Monaten voller
Besetzung sowie die FTE des ersten Jahres mit dem Anteil des Anlaufs. Eine ältere Akte ohne Anlauf zeigt stattdessen einen
Hinweis und einen Knopf, der die Vorgabe in einem Schritt ansetzt. Die E2E-Prüfung (Abschnitt 12) deckt Vorgabe, Wirkung,
Feldprüfung und Rückgängig ab.

**Saisonprofil und Spitzen** (K2, ENTSCHEIDUNGEN Nr. 32). Im Detail eines Preisbausteins legt „+ Saisonprofil“ zwölf Monatsfelder an
(flach mit 1). Unter den Feldern zeigen Balken jeden Monat relativ zum Mittel; Monate über dem Mittel sind kräftiger. Darunter steht,
auf welche Funktionen das Profil mit welchem Anteil wirkt. Ein geleerter Monat gilt als 1, damit die zwölf Werte bleiben. In „Personal
direkt“ zeigt die Karte „Saisonspitzen“ die Vorgabe (Abdeckung, Stundensatz Fremdpersonal, Überstundenzuschlag) und je Lohngruppe
Regel, Satz, Spitzen-FTE im stärksten Monat, Abstand zur Besetzung und Mehrkosten über die Laufzeit. Ohne Profil steht dort ein Hinweis
mit Sprung zu den Preisbausteinen. Fehlt der Stundensatz, trägt das Feld den roten Prüfhinweis. Der Rechenweg einer Funktion nennt die
Spitze des Jahres. Die E2E-Prüfung (Abschnitt 16) deckt Anlegen, Wirkung, geleerten Monat, Prüfhinweis, Regel je Lohngruppe,
Felddurchlauf mit Rückgängig, Barrierefreiheit und Entfernen ab.

**Einfach und Alles** (U11, ENTSCHEIDUNGEN Nr. 38; bis 01.01.2027 hießen die Stufen Light und Voll, Nr. 120). Ein Umschalter im Kopf wählt den Umfang; die Wahl gilt je Browser, neue Nutzer
starten in Light. Light blendet aus: die Schritte Sonderprozesse und Varianten & Verhandlung, die Schichtmodelle, wenn alle Funktionen
des eigenen Personals mit Brutto-FTE und Schichtzuschlag aus der Übergabe kommen, Ereignisse der Simulation, den Kostenausweis im
Format des Kunden (Open Book), Sätze je Jahr und je Kostenposition (die Satzmatrix bleibt mit Schnellwahl), den Optionszeitraum,
Mengenbänder, Lose sowie Saisonprofil und Spitzen. Nutzt die Kalkulation eine dieser Funktionen, bleibt sie sichtbar und trägt die
Marke „in Light ausgeblendet, hier genutzt“; ein Schritt mit Fehlern oder Hinweisen bleibt in der Navigation. Über Suche oder Adresse
ist ein ausgeblendeter Schritt erreichbar und zeigt oben „Voll anzeigen“. Umschalten ändert die Akte nicht und ist kein Schritt im
Verlauf; Rechnung, Prüfungen und Arbeitsliste sind gleich. Die E2E-Prüfung (Abschnitt 17) deckt Umschalten, ausgeblendete und genutzte
Funktionen, Aufruf über die Adresse, Barrierefreiheit und den Start in Light ab; die übrigen Abschnitte laufen in Voll.

**Erläuterungen als ⓘ** (U9, ENTSCHEIDUNGEN Nr. 38). Eine Erläuterung zu einem Eingabefeld steht nicht mehr darunter, sondern als
ⓘ neben der Beschriftung. Der Text erscheint beim Zeigen auf das ⓘ und bei Tastaturfokus darauf; ein Klick hält ihn offen, Esc oder ein
Klick daneben schließt ihn. Liegt das Feld am rechten Rand, richtet sich der Text nach links aus. Screenreader lesen ihn mit der
Eingabe (`aria-describedby`). Erläuterungen unter Anzeigewerten bleiben sichtbar, Prüfhinweise am Feld (U4) ebenso. Kopftexte haben
einen Satz; der Rest steht in der Hilfe des Schritts. Die E2E-Prüfung (Abschnitt 18) deckt Anbindung, Zeigen, Fokus, Esc, Klick,
Kopftexte und Barrierefreiheit mit offenem Tooltip ab.

**Arbeitsliste und Prüfungen am Ort** (U1, U4; ENTSCHEIDUNGEN Nr. 36). Die Startseite einer geöffneten Kalkulation ist eine
Arbeitsliste bis zur Abgabe: Meilensteine mit nächstem Schritt, darunter Fehler und Hinweise in der Reihenfolge der Schritte.
Jede Prüfung trägt Feld und Eintrag (`feld`, `sel`). „Gehe zu“ setzt den Fokus auf das Feld, das Feld zeigt Rand und Hinweis,
„Beheben“ gibt es nur für eindeutige Korrekturen. Die Prüfungsseite nutzt dieselben Zeilen.
