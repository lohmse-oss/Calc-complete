# Entscheidungen Kalkulationstool

Stand: 10.12.2026 (Nr. 6 ergänzt) · gehört zu [KONZEPT-RECHENKERN.md](KONZEPT-RECHENKERN.md), Abschnitt 5 „Preisbaustein-Modell“

Diese Datei hält fest, was vor dem Umbau des Rechenkerns entschieden wurde. Jeder Punkt nennt die Entscheidung, die verworfenen
Optionen, den Beleg und die Folge für den Kern. Teil A legt den Aufbau des Kerns fest, Teil B das Preisblatt, Teil C Umfang und
Betrieb, Teil D einzelne Rechenregeln. Alle Punkte sind am 09.12.2026 entschieden; Nr. 6 wurde am 10.12.2026 nach der Prüfung
der Simulation ergänzt.

## Übersicht

| Nr. | Thema | Entscheidung |
|---|---|---|
| E1 | ROCE | entfällt |
| E2 | Methode | Kostenträger-Stückkostenrechnung von unten nach oben (bottom-up); Target Costing entfällt (Nr. 7) |
| E3 | Laufzeitumsatz | wird geführt; Abweichungen zur Kalkulation sind erlaubt, wenn sie in der Überleitung begründet sind |
| E4 | Ausgabe | kein Muster je Kunde; die Schnittstelle ist die CBD-Tabelle |
| E5 | Lohnkette | die Lohnkette der V6.1 ist validiert und wird übernommen, B9 eingeschlossen |
| E6 | Ablage | das Werkzeug entsteht in diesem Repository (Calc-complete) |
| E7 | Referenztest | Kalkulation ↔ befülltes Preisblatt folgt später |
| E8 | Golden-Test | P2 darf anonymisiert als zweiter Golden-Test ins Repository |
| 1 | Kostenträger | Preisbaustein, Stückkosten auf die Planmenge |
| 2 | Vollverteilung | jede Kostenposition auf einen Kostenträger; Implementierung als Einmalpreis, Umlage je Angebot wählbar |
| 3 | Fixanteil | aus Treibern abgeleitet |
| 4 | Staffelpreise | je Band neu gerechnet |
| 5 | Preis über die Jahre | Standard ist der Festpreis über die Laufzeit |
| 6 | Zuschläge, EBITA, Risiko | im Hundert je Kostenträger; EBITA = Gewinn + Verhandlung; Risikosatz pauschal, die Simulation prüft ihn, mit Urteil erst bei Spannen aus der Nachkalkulation |
| 7 | Target Costing | entfällt, weil Zielpreise der Kunden nie vorliegen |
| 8 | Abruf- und Stundenpositionen | Stundensatz mit vollen Zuschlägen; Abruf je geleisteter Stunde, Planbetrieb je Stunde laut Schichtplan |
| 9 | Alternativen, Optionsjahr | eigene Zeilen, je Gruppe eine Position aktiv |
| 10 | Open Book | Selbstkosten und ausgewiesene Kosten nebeneinander, Differenz intern |
| 11 | Preise von Hand, Freigabe | erlaubt und gelb in der Überleitung; Freigabe nach der Zielmarge des Angebots |
| 12 | Umfang erste Version | Datenmodell komplett, Oberfläche gestuft |
| 13 | Rückverfolgbarkeit | eingefrorener Stand empfohlen, nicht Pflicht; Export aus dem Arbeitsstand als „Entwurf“ |
| 14 | Eingabeprüfung | Fehler sperren das Ergebnis; Lücken gelten „wie Vorjahr“ |
| 15 | Alte Versionen | Import nur aus der V6.1 |
| 16 | Bruttofaktor (B4) | Brutto-FTE kommt aus dem Prozesszeitentool; der Kern rechnet keinen eigenen Bruttofaktor mehr |
| 17 | Wartung | Prozentsatz vom Anschaffungswert je Jahr |
| 18 | Kunden-Arbeitstage | künftig aus Prozesszeitentool und Abdeckungsplaner; bis dahin ein Wert je Projekt |
| 19 | Projektierungsphase | Startmonat je Position |

## Stand der Umsetzung im Kern

Stand Dezember 2026; Dateien `src/kalk-kern.js`, `src/varianten.js`, `src/risiko.js`, `src/monte-carlo.js`, `src/uebernahme.js`,
`src/import-v61.js` und `src/schema.js`.

- **Umgesetzt:** E1, E2, E3, E8 sowie Nr. 1–9, 11, 13–17 und 19.
- **Nr. 6:** Kipppunkte und Tornado stehen vor der Simulation. Die Simulation prüft den Risikosatz, urteilt aber erst mit Spannen
  aus der Nachkalkulation. Die Schwelle und die Spannen sind offene Werte.
- **Nr. 12:** Das Datenmodell ist vollständig: Los/Bereich, Varianten, Stände mit Vergleich, Richtwerte, Treiber, Eigen- und
  Fremdpersonal, Monte-Carlo. Es ist als Schema festgeschrieben (`src/schema.js`, Feldreferenz `docs/PROJEKTAKTE.md`). Die
  Oberfläche folgt.
- **Nr. 10:** Technisch umgesetzt; der Kern rechnet beide Regeln (Selbstkosten oder Sätze des Kunden) und zeigt die Differenz.
  Welche Regel gilt, legen Controlling und Recht fest.
- **Nr. 16:** Die Übernahme der Brutto-FTE aus dem Prozesszeitentool steht in `src/uebernahme.js`. Der Prozessplaner speichert
  die Übergabe als JSON-Datei (Knopf „JSON für die Kalkulation“, Pull Request #96, noch nicht gemergt).
- **Referenzfälle:** A, B und D rechnet der Kern wie die V6.1 (`test/kalk-kern-test.js`, `test/fall-b-test.js`,
  `test/teiljahre-test.js`). Fall C ist P2 anonymisiert (E8), als Import der Mappe; der Kern rechnet ihn wie die V6.0
  (`test/fall-c-test.js`).
- **Nr. 15:** Der Import steht in `src/import-v61.js` mit `tools/v61-import/zellen.py`. Eine V6.0 hat dieselben Eingabebereiche;
  der Import erkennt sie und meldet es. Für Fall C wird sie gebraucht. Ob V6.0-Mappen auch im Betrieb importiert werden dürfen
  oder wie entschieden neu angelegt werden, ist offen.
- **Offen:** Nr. 18 (Kunden-Arbeitstage aus dem Prozesszeitentool). Für die Kosten zählen die
  Kunden-Arbeitstage nur noch in der Grobkalkulation.
- **Ergänzende Regel zu Nr. 3:** Ein von Hand gesetzter Fixanteil wirkt bei anderer Menge. Der variable Teil folgt dann linear der
  Menge, sonst könnten Bänder, Mindestmenge und Simulation ohne Treiber nicht auf die Menge reagieren.

Einzelheiten in KONZEPT-RECHENKERN.md, Abschnitte 5.9 und 8.

## Belege: drei Praxisfälle (anonymisiert)

Die Belege stammen aus drei echten Kalkulationen, zwei befüllten Kundenpreisblättern und acht weiteren Preisblättern aus
Ausschreibungen. Die Kundendateien liegen **nicht** im Repository. Hier stehen nur anonymisierte Kennzahlen, meist als Verhältnis.

| Fall | Leistung | Vorlage | Laufzeit | Besonderheit |
|---|---|---|---|---|
| P1 | Lagerbetrieb | V5.02 | 36 Monate | fast nur Personal, großer Anteil Fremdpersonal; Preismatrix mit Mengenbändern |
| P2 | Behälterwäsche | V6.0 | 48 Monate | zwei Lose; Kostenausweis im Format des Kunden |
| P3 | Leergutsteuerung | V5.01 | 72 Monate | drei Varianten, drei Bereiche |

Fall A ist der Referenzfall aus der V6.1, gegen den der Kern geprüft ist (`test/kalk-kern-test.js`).

## A. Rechenregeln

### 1 Kostenträger = Preisbaustein

- **Entscheidung:** Der Kostenträger ist der Preisbaustein, eins zu eins mit einer PCF-Leistung und ihrer Einheit. Die Stückkosten
  werden auf die Planmenge gerechnet; die garantierte Mindestmenge läuft als zweiter Wert für die Risikosicht mit.
- **Verworfen:** Stückkosten auf die Mindestmenge (sicherer, aber zu teuer im Wettbewerb); PCF-Prozess als Kostenträger (zusätzlicher Zuordnungsschritt je Angebot).
- **Beleg:** Fall A: Werden die Kosten statt des Umsatzes verteilt und die Zuschläge erst am Kostenträger gesetzt, sind alle Preise
  centgleich. Neu sichtbar sind die Stückkosten (Wareneingang: 13,02 € Selbstkosten, davon 8,26 € fix, Preis 16,22 €).

### 2 Jede Kostenposition kommt auf einen Kostenträger

- **Entscheidung:** ja, ohne Rest. Die Implementierung ist ein eigener Kostenträger mit Einmalpreis. Je Angebot kann sie in die
  laufenden Preise umgelegt werden, dann mit Warnhinweis auf das Risiko bei vorzeitiger Kündigung. Kalkulatorische Zinsen gehören
  in die Selbstkosten, der Restwert wird abgezogen.
- **Verworfen:** immer Einmalpreis; immer Umlage.
- **Beleg:** Fall A: 281.604 € (7,7 % des Angebotswerts) fehlen im Preisblatt der V6.1. Alle drei Praxisfälle führen den Anlauf als Einmalposition.
- **Folge:** B1 und B2 sind erledigt; Management-Summary und Preisblatt rechnen auf derselben Basis.

### 3 Fixanteil

- **Entscheidung:** Der Fixanteil wird aus den Treibern abgeleitet: Menge × Zeit je Einheit → FTE in ganzen Stufen. Fix ist nur, was
  innerhalb der Vertragslaufzeit nicht von der Menge abhängt (Leitung, Miete, Investitionen). Ein gesetzter Wert bleibt als begründete Übersteuerung möglich.
- **Verworfen:** fester Satz je Kostenart; weiter von Hand setzen.
- **Beleg:** P1 und P2 setzen 62–67 % des produktiven Personals als fix, P3 überall 0 %. In P2 steigt dadurch der Jahrespreis im
  Wareneingang um 50 %, weil die Menge um 31 % sinkt.

### 4 Staffel- und Bandpreise

- **Entscheidung:** Der Kern rechnet je Band die Treiber neu: Menge → FTE in ganzen Stufen → Kosten → Preis. Damit liegt kein
  berechneter Bandpreis unter den Selbstkosten seines Bandes; ein Bandpreis von Hand darunter wird in der Überleitung gemeldet.
- **Verworfen:** die Kurve „variabel + fix ÷ Menge“ über alle Bänder (wie heute); die Kurve nur unterhalb der Planmenge.
- **Beleg:** befülltes Preisblatt zu P1, Bänder von 10–200 % der Planmenge (Stückpositionen) und 50–150 % (Stundenpositionen):
  - Die Bandpreise folgen heute der Kurve. Im untersten Band kostet das Entladen rund das 16-Fache des Preises bei Planmenge.
  - Oben fallen die Preise unter die eigenen Kostensätze: Die Stunde mit Flurförderzeug liegt im obersten Band 43 % unter dem Kostensatz derselben Datei.
  - Bei halber Stundenzahl braucht man etwa halb so viel Personal; die Kurve rechnet mit unveränderten Fixkosten.

### 5 Preis über die Jahre

- **Entscheidung:** Standard ist der **Festpreis über die Laufzeit**: ein Durchschnittspreis je Preisbaustein mit eingerechneter
  Steigerung. Je Angebot bleiben die anderen Regeln wählbar, auch die Formel des Kunden. Die Steigerung wird nie doppelt verrechnet.
- **Verworfen als Standard:** Basisjahr plus Gleitklausel; Jahrespreise aus Jahreskosten.
- **Folge:**
  - Das Steigerungsrisiko (Tarif, Inflation) liegt beim Festpreis bei uns. Die Überleitung zeigt deshalb die Marge je Jahr, und die
    Simulation (Nr. 6) streut Tarifsteigerung und Inflation.
  - Der Jahresumsatz weicht vom Jahreskostenverlauf ab: In P3 liegt er im ersten Jahr 8,8 % zu hoch und im letzten 7,3 % zu niedrig.
    Die Summe stimmt. Bei vorzeitiger Kündigung ist das ein Vorteil, bei steigenden Kosten in späten Jahren ein Margenrisiko.

### 6 Zuschläge, EBITA und Risiko

- **Entscheidung:**
  - Zuschläge „im Hundert“ auf die Selbstkosten je Kostenträger. Gelten je Kostenart verschiedene Sätze, rechnet der Kostenträger mit seinem Mischsatz.
  - EBITA = Gewinn + Verhandlung; Risiko zählt als Kosten. Die Zielmarge (Mindest-EBITA) kommt von der Gesellschaft.
  - Der Risikosatz bleibt pauschal (Stammdaten der Gesellschaft). Die Monte-Carlo-Simulation zeigt dazu, wie wahrscheinlich die
    Zielmarge verfehlt wird. Ist das zu wahrscheinlich, muss der Satz begründet angepasst werden.
  - Ergänzt am 10.12.2026 nach der Prüfung der Simulation mit Referenzfall A:
    - Die Risikoansicht zeigt zuerst Kipppunkte und Tornado, dann Szenarien, zuletzt die Simulation.
    - Die vorgeschlagenen Spannen sind symmetrisch um den Planwert. Eine schiefe Spanne aus dem Projekt braucht eine Begründung.
    - Die Simulation rechnet mit der Vertragsmechanik (Gleitklausel, Mengenbänder, Mindestmengen), mit Ereignisrisiken und mit
      Korrelationen.
    - Ein Urteil zum Risikosatz gibt es erst, wenn alle Spannen aus der Nachkalkulation stammen. Bis dahin gilt das Ergebnis „bei
      diesen Annahmen“.
- **Verworfen:** Risikozuschlag direkt aus der Simulation ableiten; Pauschalsatz ohne Prüfung; Urteil auf Grundlage
  unbelegter Spannen.

### 7 Target Costing

- **Entscheidung:** entfällt. Zielpreise der Kunden liegen nie vor. Das Werkzeug rechnet nur von unten nach oben.
- **Folge:** Keine Rückwärtsrechnung und keine Vergleichspreis-Felder je Preisbaustein. Ein Preis unter der Kalkulation ist ein
  Preis von Hand und läuft über Überleitung und Freigabe (Nr. 11). Der Vergleich mit früheren Angebotsrunden bleibt (Nr. 12, Stände).

## B. Preisblatt und Kundenformat

### 8 Abruf- und Stundenpositionen

- **Entscheidung:** Der Preis kommt aus dem Stundensatz je Funktion im Werkzeug, mit vollen Zuschlägen, und steht in einer eigenen
  Zeile außerhalb des Laufzeitumsatzes. Abgerechnet wird:
  - bei Regie- und Abrufstunden die geleistete, vom Kunden abgezeichnete Stunde vor Ort;
  - bei Stundenpositionen im Planbetrieb die besetzte Stunde laut Schichtplan (so rechnet Fall A: 43,60 €/h).

  Urlaub, Krankheit und Feiertage stecken in beiden Fällen im Satz.
- **Verworfen:** immer die geleistete Stunde; die produktive Stunde.
- **Beleg:** P2 und P3 setzen Menge 1 als Platzhalter für Abrufpositionen. Im Preisblatt zu P2 stehen Stundensätze für
  Sonderleistungen und Antrittsprämien, die in der Kalkulation fehlen.

### 9 Alternativen und Optionsjahr

- **Entscheidung:** Je Alternativgruppe (Mengenbänder, Schichtmodelle, verlängerter Betrieb) ist genau eine Position aktiv und zählt
  im Laufzeitumsatz. Die übrigen und das Optionsjahr stehen mit eigenem Umsatz und Ergebnis in getrennten Zeilen daneben.
- **Verworfen:** Optionsjahr im Laufzeitumsatz; Alternativen nur als Preis ohne Ergebnis.
- **Beleg:** P3 teilt einer Alternativposition 301 T€ Kosten zu, die in keinem Umsatz stehen. In einem Kundenblatt hat jedes
  Mengenband die volle Jahresmenge; wer die Bänder addiert, zählt den Umsatz achtfach.

### 10 Kostenausweis im Kundenformat (Open Book)

- **Entscheidung:** Das Werkzeug führt Selbstkosten und ausgewiesene Kosten nebeneinander. Die Differenz je Kostenart ist intern
  sichtbar und braucht eine Begründung. Was ausgewiesen werden darf, legen Controlling und Recht fest.
- **Verworfen:** nur echte Selbstkosten ausweisen; weiter aus dem Umsatz zurückrechnen.
- **Beleg:** P2 rechnet die ausgewiesenen Kosten mit den Sätzen des Kunden (12,5 % auf die Kosten, beim Personal 14,5 %) aus dem
  Umsatz zurück. Die eigenen Zuschläge liegen deutlich höher; die Differenz steckt in den ausgewiesenen „Kosten“.

### 11 Preise von Hand und Freigabe

- **Entscheidung:**
  - Preise von Hand sind erlaubt: strategische oder glatte Preise und gleiche Preise für verschiedene Positionen. Sie erscheinen
    gelb in der Überleitung, mit Begründung und Wirkung auf das EBITA.
  - Freigabe von Preisen unter der Kalkulation: Solange das ganze Angebot die Zielmarge der Gesellschaft hält, gibt die
    Vertriebsleitung frei. Wird die Zielmarge unterschritten, gibt die Geschäftsführung frei. Gemessen wird am EBITA des ganzen
    Angebots, nicht je Position.
  - Der Laufzeitumsatz wird aus den auf Cent gerundeten Preisen gerechnet (Fall A: +1.428 €).
- **Verworfen:** immer die Geschäftsführung; Grenze nach Preisabweichung je Position.
- **Beleg:** Im Preisblatt zu P2 haben Wareneingang und Warenausgang denselben Preis, obwohl die Kalkulation sie verschieden rechnet.

## C. Umfang und Betrieb

### 12 Umfang der ersten Version

- **Entscheidung:** Das Datenmodell der ersten Version sieht alle sieben Erweiterungen vor, die die Praxisfälle heute von Hand um die
  Vorlage bauen:
  - Los/Bereich;
  - Varianten;
  - eingefrorene Angebotsrunden mit Vergleich;
  - Richtwertprüfung;
  - Verteilschlüssel aus Treibern;
  - Eigen- und Fremdpersonal getrennt;
  - Monte-Carlo mit der Menge als Treiber.

  Die Oberfläche beginnt mit Los/Bereich, Treiber-Schlüsseln, eingefrorenen Ständen und Eigen-/Fremdpersonal, weil Fixanteil,
  Staffelpreise und Rückverfolgbarkeit darauf aufbauen. Varianten, Richtwerte und Monte-Carlo folgen.
- **Verworfen:** alles sofort auch in der Oberfläche; nur das Nötigste, auch im Datenmodell.

### 13 Rückverfolgbarkeit

- **Entscheidung:** Ein Preisblatt aus einem eingefrorenen Stand (mit Datum, Bearbeiter und Stand der Stammdaten) ist empfohlen,
  aber nicht Pflicht. Ein Export aus dem Arbeitsstand ist möglich und trägt dann den Vermerk „Entwurf“.
- **Verworfen:** Pflicht; kein Einfrieren.
- **Beleg:** Keines der beiden befüllten Preisblätter passt zur vorliegenden Kalkulationsdatei: P2 liegt 27 % unter der Kalkulation,
  P1 rund 9 % (die Matrix passt eher zu einer früheren Bid-Runde).

### 14 Eingabeprüfung

- **Entscheidung:** Fehler sperren das Ergebnis, statt still weiterzurechnen: Zuschlagssätze zusammen ab 100 %, Ende vor Start,
  Restwert größer als Wert, fehlender Tarif, Text statt Zahl. Fehlende Jahreswerte gelten „wie Vorjahr“ und erscheinen als Hinweis.
- **Verworfen:** nur warnen; Lücken als Fehler.
- **Beleg:** Prüfung des Prototyps: Sätze über 100 % ergeben still ein Ergebnis von −150 Mio. €, ein fehlender Tarif rechnet mit 0 €.

### 15 Alte Versionen der Vorlage

- **Entscheidung:** Eingaben einer V6.1-Mappe können importiert werden; die Zellbezüge sind aus dem Referenzfall bekannt.
  Kalkulationen aus V5.01, V5.02 und V6.0 werden im Werkzeug neu angelegt. Der Excel-Modus des Kerns dient nur der Abnahme gegen
  die V6.1; einen Export in die V6.1 gibt es nicht.
- **Verworfen:** kein Import; Import aller Versionen.

## D. Einzelne Rechenregeln

### 16 Bruttofaktor (Befund B4)

- **Entscheidung:** Die Bruttofaktor-Rechnung der V6.1 passt nicht mehr. Das Prozesszeitentool rechnet die Brutto-FTE schon selbst,
  in der Kaskade Leistung → Abdeckung → Netto-FTE → Ausfall (Urlaub, Krankheit, Feiertage je Region, Schulung) → Brutto-FTE, je
  Funktion, Bereich und Jahr. Die Kalkulation übernimmt diese Brutto-FTE und rechnet keinen eigenen Bruttofaktor mehr.
- **Folge:**
  - Die Übergabe aus dem Prozesszeitentool (`uebergabe.js`) liefert Brutto-FTE je Funktion, Bereich und Jahr statt Netto-FTE je Tag.
  - Der Kern rechnet daraus nur noch die Kosten je Kopf (Lohnkette, E5).
  - Die eigene Rechnung bleibt nur im Excel-Modus für die Abnahme und als Rückfall für eine Grobkalkulation ohne Planung, dort
    gegen die Stunden des jeweiligen Jahres.

### 17 Wartung von Investitionen

- **Entscheidung:** Wartung = Anschaffungswert × Satz je Jahr, solange die Anlage im Einsatz ist, unabhängig von der Abschreibungsdauer.
- **Verworfen:** je Investition wählbar; wie V6.1 als Prozentsatz der AfA.

### 18 Kunden-Arbeitstage

- **Entscheidung:** Die Kunden-Arbeitstage kommen künftig aus der Verbindung mit dem Prozesszeitentool und dem Abdeckungsplaner (dort
  je Jahr aus Betriebstagen und Feiertagskalender des Standorts). Bis dahin bleibt ein Wert je Projekt wie heute.
- **Verworfen:** je Schichtmodell eigenständig im Kalkulationstool aus dem Kalender rechnen.

### 19 Kosten der Projektierungsphase

- **Entscheidung:** Jede Position der Projektierungsphase bekommt einen Startmonat; nur die Monate ab dann zählen.
- **Verworfen:** wie V6.1 alle Projektierungsmonate für jede Position.

## Noch offen (Werte, keine Grundsatzfragen)

- Zielmarge (Mindest-EBITA) und Risikosatz je Gesellschaft: Stammdaten von Controlling.
- Ab welcher Wahrscheinlichkeit, die Zielmarge zu verfehlen, der Risikosatz angepasst werden muss (Nr. 6), und mit welcher
  Sicherheit die Preisuntergrenze gilt (Vorschlag im Kern: 90 %).
- Regel für den Kostenausweis im Kundenformat: Controlling und Recht (Nr. 10).
- Spannen der Risikoparameter aus der Nachkalkulation laufender Projekte (Plan gegen Ist) je Gesellschaft: Controlling. Bis dahin
  schlägt der Kern symmetrische Spannen vor, und die Simulation gibt kein Urteil (KONZEPT-RECHENKERN.md, Abschnitt 8). Ebenso die
  Korrelation von Tarif und Inflation (Vorschlag 0,5).
  Umgesetzt sind der feste Startwert, der Laufzeitumsatz als Umsatzbasis und die Menge als Treiber.
