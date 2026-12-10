# Kalkulations- und Angebotstool – Phase 0: Bedienkonzept

Stand: Dezember 2026 · Rahmen: [OBERFLAECHE.md](https://github.com/lohmse-oss/Prozessplaner/blob/main/docs/OBERFLAECHE.md) (gemeinsames Design der drei Werkzeuge) · Rechnung: [KONZEPT-RECHENKERN.md](KONZEPT-RECHENKERN.md)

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

Stufe 2 und Teile von 3 sind Fenster in die Planungswerkzeuge: Sie zeigen die übernommenen Ergebnisse und springen zur Pflege.
Ohne Planungsdatei lassen sich dieselben Werte direkt erfassen (Grobkalkulation), mit Hinweis „nicht geplant“.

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
des Prozesszeitentools. Die Ansicht zeigt dann Netto- und Brutto-FTE je Bereich als übernommene Werte; der Bruttofaktor wird nur
noch bei einer Grobkalkulation ohne Planung gerechnet.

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
farbig mit Begründung. Eine Änderung zeigt sofort ihre Wirkung im Wasserfall und in der Kennzahlenleiste.

### 3.4 Verteilung auf Preisbausteine (ersetzt das CBD)

Eine **Matrix** Kostenpositionen × Preisbausteine mit Anteilen und fix/variabel je Zeile. Statt 60 leerer Spalten:

- Vorschlag aus den **Stunden-Anteilen** des Prozesszeitentools (Personal) und aus Regeln (Fläche nach Bereich, Fixkosten auf
  die Fixpauschale), übernehmen mit einem Klick, danach anpassen.
- Zeilensumme ≠ 100 % und **nicht verteilte Positionen** sind rot; ein Balken zeigt, wie viel Umsatz noch nicht in Preisen liegt
  (Befund B2: Implementierung).
- Gruppiert nach Kostenblock, einklappbar; Filter „nur offen“.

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

### 3.8 Verhandlung

Regler für den Nachlass zwischen Angebot und Walkaway mit Anzeige von EBITA und Abstand zum **technischen Minimum**; jede
Abgabe wird als Bid gespeichert. Damit wird die Hilfstabelle aus den Lessons Learned Teil des Werkzeugs.

### 3.9 Abgabe

Management-Summary (DE/EN, wie MGMT-Kopf), OtO-Werte zum Kopieren bzw. als Datei, Preisblatt als Excel/PDF. Für den Übergang
zusätzlich ein Export in die V6.1, damit die bestehenden Abläufe (Freigabe, Ablage) weiterlaufen.

## 4 Was bewusst wegfällt

- Farblogik der Eingabezellen (ersetzt durch Felder, Herkunft und Ampel), ausgeblendete Hilfsblätter, „KEINE ÄNDERUNGEN
  VORNEHMEN“, manuelle Kopien zwischen Blättern (OtO „Werte in separate Datei kopieren“), feste Zeilenzahlen,
  Präsentationsansicht/Nachkommastellen-Schalter (Anzeige passt sich an), Textschlüssel wie `Σ (2028-2030)`.

## 5 Umsetzung in Stufen

| Stufe | Inhalt | Ergebnis |
|---|---|---|
| 1 | Kern vollständig (Bausteine aus dem Rechenkonzept), Projektakte als Schema, Referenzfälle B–D | Kern ersetzt die V6.1-Rechnung |
| 2 | Oberfläche: Rahmen, Kostenpositionen, Satzmatrix, Wasserfall, Verteilung, Preisblatt, Prüfungen | Kalkulation ohne Excel, Export in V6.1 |
| 3 | Übernahme aus Prozesszeitentool und Lagerplaner als Projektakte (statt Excel), Herkunft und Abgleich | durchgängige Kette Menge → Preis |
| 4 | Kipppunkte, Tornado, Szenarien, Monte-Carlo, Verhandlung, Bid-Historie | Bewertung und Angebotsstrategie |
| 5 | gemeinsame App-Hülle der drei Werkzeuge, zentrale Stammdaten und Ablage (falls Betrieb geklärt) | ein Werkzeug |

Stand Dezember 2026: Stufe 1 ist umgesetzt (Kern, Schema der Projektakte, Referenzfälle A–D, dazu Import aus der V6.1 und
Übernahme aus dem Prozesszeitentool). Offen sind nur noch Werte, siehe KONZEPT-RECHENKERN.md, Abschnitt 10.

Vor Stufe 2 empfiehlt sich ein klickbarer Entwurf der Ansichten 3.1, 3.3, 3.4 und 3.7 mit den Zahlen aus Referenzfall A, um ihn
mit zwei, drei Kalkulatoren zu prüfen.
