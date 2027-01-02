# Entscheidungen Kalkulationstool

Stand: 12.12.2026 (Nr. 37 Zielbild in zwei Etappen; Nr. 6 ergänzt, Nr. 15 geändert, Nr. 20–22 neu, Nr. 23–25 aus den Vorlagen V1–V3 entschieden, Nr. 31–36 aus Wertung und UX-Befund, Nr. 31 und 33 umgesetzt) · gehört zu [KONZEPT-RECHENKERN.md](KONZEPT-RECHENKERN.md), Abschnitt 5 „Preisbaustein-Modell“

Diese Datei hält fest, was vor dem Umbau des Rechenkerns entschieden wurde. Jeder Punkt nennt die Entscheidung, die verworfenen
Optionen, den Beleg und die Folge für den Kern. Teil A legt den Aufbau des Kerns fest, Teil B das Preisblatt, Teil C Umfang und
Betrieb, Teil D einzelne Rechenregeln. Alle Punkte sind am 09.12.2026 entschieden; am 10.12.2026 wurde Nr. 6 nach der Prüfung
der Simulation ergänzt und Nr. 15 geändert. Teil E hält fest, was nach der Prüfung des Rechenkerns auf Plausibilität und
Literaturkonformität am 10.12.2026 entschieden wurde; Teil F die drei Punkte dieser Prüfung, die am 11.12.2026 als Fragen
vorgelegt und entschieden wurden.

## Übersicht

| Nr. | Thema | Entscheidung |
|---|---|---|
| E1 | ROCE | entfällt |
| E2 | Methode | Kostenträger-Stückkostenrechnung von unten nach oben (bottom-up); Zielvorgaben des Kunden werden nur zurückgerechnet (Nr. 70) |
| E3 | Laufzeitumsatz | wird geführt; Abweichungen zur Kalkulation sind erlaubt, wenn sie in der Überleitung begründet sind |
| E4 | Ausgabe | kein Muster je Kunde; die Schnittstelle ist die CBD-Tabelle |
| E5 | Lohnkette | die Lohnkette der V6.1 ist validiert und wird übernommen, B9 eingeschlossen; ergänzt durch Nr. 23 |
| E6 | Ablage | das Werkzeug entsteht in diesem Repository (Calc-complete) |
| E7 | Referenztest | Kalkulation ↔ befülltes Preisblatt folgt später |
| E8 | Golden-Test | P2 darf anonymisiert als zweiter Golden-Test ins Repository |
| 1 | Kostenträger | Preisbaustein, Stückkosten auf die Planmenge |
| 2 | Vollverteilung | jede Kostenposition auf einen Kostenträger; Implementierung als Einmalpreis, Umlage je Angebot wählbar |
| 3 | Fixanteil | aus Treibern abgeleitet |
| 4 | Staffelpreise | je Band neu gerechnet |
| 5 | Preis über die Jahre | Standard ist der Festpreis über die Laufzeit |
| 6 | Zuschläge, EBITA, Risiko | im Hundert je Kostenträger; EBITA = Gewinn + Verhandlung, vor kalkulatorischen Zinsen (Nr. 25); Risikosatz pauschal, die Simulation prüft ihn, mit Urteil erst bei Spannen aus der Nachkalkulation |
| 7 | Target Costing | entfiel im Dezember 2026; seit 23.12.2026 ersetzt durch Nr. 70 (Rückrechnung von Zielvorgaben). Gerechnet wird weiter von unten nach oben |
| 8 | Abruf- und Stundenpositionen | Stundensatz mit Gemeinkosten des Standorts (Nr. 24) und vollen Zuschlägen; Abruf je geleisteter Stunde, Planbetrieb je Stunde laut Schichtplan |
| 9 | Alternativen, Optionsjahr | eigene Zeilen, je Gruppe eine Position aktiv |
| 10 | Open Book | Selbstkosten und ausgewiesene Kosten nebeneinander, Differenz intern |
| 11 | Preise von Hand, Freigabe | erlaubt und gelb in der Überleitung; Freigabe nach der Zielmarge des Angebots |
| 12 | Umfang erste Version | Datenmodell komplett, Oberfläche gestuft |
| 13 | Rückverfolgbarkeit | eingefrorener Stand empfohlen, nicht Pflicht; Export aus dem Arbeitsstand als „Entwurf“ |
| 14 | Eingabeprüfung | Fehler sperren das Ergebnis; Lücken gelten „wie Vorjahr“ |
| 15 | Alte Versionen | kein Import aus Excel; Kalkulationen werden im Werkzeug neu angelegt |
| 16 | Bruttofaktor (B4) | Brutto-FTE kommt aus dem Prozesszeitentool; der Kern rechnet keinen eigenen Bruttofaktor mehr |
| 17 | Wartung | Prozentsatz vom Anschaffungswert je Jahr |
| 18 | Kunden-Arbeitstage | künftig aus Prozesszeitentool und Abdeckungsplaner; bis dahin ein Wert je Projekt |
| 19 | Projektierungsphase | Startmonat je Position |
| 20 | Vorfinanzierung der Implementierung | entfällt seit 23.12.2026: keine Zinsen auf Projektierung und Anlauf |
| 21 | Gleitklausel | Kostenelementeklausel mit Festanteil aus der Kostenstruktur; Abrufstunden gleiten mit dem Lohn |
| 22 | Nachkommastellen | Preise unter 10 € mit vier Stellen, sonst zwei; je Angebot und Preisbaustein übersteuerbar |
| 23 | Schichtzuschläge (V1) | Zuschläge und Prämien in der bezahlten Abwesenheit; keine Sozialversicherung auf den steuerfreien Teil, Sätze nach § 3b EStG |
| 24 | Abrufstunden (V2) | zu Vollkosten mit Gemeinkostenzuschlag; ein kleinerer Satz braucht eine Begründung |
| 25 | EBITA (V3) | nur EBITA vor kalkulatorischen Zinsen; die Zielmarge gilt dafür |

## Stand der Umsetzung im Kern

Stand Dezember 2026; Dateien `src/kalk-kern.js`, `src/varianten.js`, `src/risiko.js`, `src/monte-carlo.js`, `src/uebernahme.js`
und `src/schema.js`.

- **Umgesetzt:** E1, E2, E3, E8 sowie Nr. 1–9, 11, 13–17 und 19–25.
- **Prüfung des Rechenkerns (10.12.2026):** zwei Fehler behoben, ohne Entscheidung, weil die Regel eindeutig ist: Ein Tarif je
  Jahr aus der Projektakte gilt in seinem Jahr (bisher las der Kern nur das Startjahr), und die kalkulatorischen Zinsen verzinsen
  den Restwert mit, der bis zum Ende gebunden bleibt (seit 23.12.2026 als Zinsen auf das gebundene Kapital, Nr. 60). Der Excel-Modus
  rechnet beides wie die V6.1.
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
  `test/teiljahre-test.js`). Fall C ist P2 anonymisiert (E8), einmalig aus der Mappe übernommen; der Kern rechnet ihn wie die V6.0
  (`test/fall-c-test.js`).
- **Nr. 15:** Kein Import aus Excel. Der zuvor gebaute Import der V6.1 ist entfernt (im Repository bis Commit 2bf1c79); Fall C
  bleibt als fertige Projektakte.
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

- **Geändert am 23.12.2026 (E5, K15):** Der Risikozuschlag ist Preisbestandteil und kein Aufwand; das EBITA zieht ihn nicht mehr ab.
  Die Zielmarge der Gesellschaft gilt unverändert nach Risikozuschlag. Verglichen wird das EBITA deshalb mit Zielmarge +
  Risikoanteil am Umsatz („wirksame Zielmarge“). So ändert die neue Darstellung die Freigabe nicht. Wird der Wert der Gesellschaft
  später ohne Risikozuschlag vorgegeben, ist diese Addition zu streichen, sonst zählt der Risikosatz doppelt.
  Die Simulation rechnet das eingetretene Risiko als Kosten und misst weiter an der Zielmarge der Gesellschaft.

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

- **Ergänzt am 23.12.2026 (K12-E03):** Gross Profit = EBITA + HV + BU; GP-Marge = GP ÷ angebotener Umsatz, im Kopf, je Jahr und in
  den OtO-Werten. Liegt die GP-Marge im Walkaway unter dem Mindestwert der Gesellschaft (`gpMindest`), gibt die Geschäftsführung
  frei, auch ohne Preise unter der Kalkulation. Der Wert steht in den Stammdaten und nicht im Code; ohne Wert meldet die Prüfung es.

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

- **Entscheidung (geändert am 10.12.2026):** Es gibt keinen Import aus Excel-Mappen. Kalkulationen aus V5.01, V5.02, V6.0 und
  V6.1 werden im Werkzeug neu angelegt. Der Excel-Modus des Kerns dient nur der Abnahme gegen die Mappen; einen Export in die
  V6.1 gibt es nicht.
- **Verworfen:** Import aus der V6.1 (am 09.12.2026 entschieden, gebaut und wieder entfernt); Import aller Versionen.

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
- **Nachtrag (17.12.2026, Abschnitt N):** Die Trennung ist geschärft. Das Prozesszeitentool bestimmt, *wie viele* Köpfe und
  Stunden ein Projekt braucht, einschließlich Arbeitszeit und Ausfall je Kopf. Die Kalkulation bestimmt, *was* ein Kopf und eine
  Stunde kosten. Funktionen aus der Übergabe rechnen deshalb mit Arbeitszeit und Ausfall je Kopf aus dem Prozesszeitentool, nicht
  mit dem Kalender der Kalkulation. Ohne Prozesszeitentool rechnet die Kalkulation vollwertig mit eigenem Bedarf je Funktion;
  der Begriff „Grobkalkulation“ für diesen Weg entfällt.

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

## E. Nach der Prüfung des Rechenkerns

Am 10.12.2026 wurde der Kern auf Plausibilität und Konformität mit Literatur und Recht geprüft. Konform sind unter anderem die
Lohnkette mit der bezahlten Abwesenheit, die Abschreibung auf Anschaffungswert − Restwert, die Zuschläge im Hundert, die
sprungfixen Kosten, die Bandpreise und der Schlüssel Personalkosten auf den direkten Lohn. Die folgenden drei Punkte wurden
entschieden und umgesetzt.

### 20 Vorfinanzierung der Implementierung

- **Entscheidung (23.12.2026, mit dem Controlling abgestimmt):** Auf Projektierungs- und Anlaufkosten werden keine
  Vorfinanzierungszinsen gerechnet oder ausgewiesen, auch nicht bei Umlage auf die laufenden Preise. Zinsen auf Investitionen bleiben (Nr. 60).
- **Ersetzt:** die Fassung vom Dezember 2026 (Zinsen als Annuität über die Laufzeit, je Angebot abschaltbar).
- **Beleg:** Fall A mit Umlage: Laufzeitumsatz 3.698.274 € statt 3.719.508 €; die Umlage kostet jetzt so viel wie der Einmalpreis.
- **Folge:** Das Feld `implementierung.zinsen` aus älteren Dateien hat keine Wirkung. Der Hinweis auf die vorzeitige Kündigung bleibt.

### 21 Gleitklausel mit Festanteil

- **Entscheidung:** Die Gleitklausel ist eine Kostenelementeklausel (§ 1 Abs. 2 Nr. 3 Preisklauselgesetz): Sie führt nur Kosten
  nach, die sich tatsächlich ändern. Index = Festanteil + Personalanteil × Lohnindex + Rest × Inflationsindex, also
  P = P₀ × (a + b·L/L₀ + c·V/V₀). Der Festanteil sind die Kosten, die über die Laufzeit nicht steigen: Investitionen (AfA, Zinsen,
  Wartung), Positionen ohne Inflation (z. B. feste Leasingraten) und die Implementierung. Personal- und Festanteil kommen je
  Preisbaustein aus der Kalkulation und sind je Angebot übersteuerbar. Abrufstunden gleiten mit dem Lohn.
- **Verworfen:** alle Sachkosten mit der Inflation (bisher). Das hob den Preis auch für Abschreibung, Zinsen und feste
  Leasingraten und machte die Klausel als Kostenelementeklausel angreifbar.
- **Beleg:** Fall A: Festanteil 12 % (Wareneingang), 5 % (Kommission), 21 % (Monatspauschale). Abrufstunden liefen bisher mit der
  Inflation, obwohl sie reine Personalkosten sind.
- **Folge:** Der Kern liefert je Preisbaustein Festanteil und Index; die Risikorechnung rechnet mit demselben Index.

### 22 Nachkommastellen der Preise

- **Entscheidung:** Preise unter 10 € auf vier Nachkommastellen, sonst auf zwei. Maßgeblich ist der höchste ungerundete Preis des
  Bausteins über die Jahre. Je Angebot und je Preisbaustein übersteuerbar (0–4), etwa wenn der Kunde Cent verlangt.
- **Verworfen:** immer auf Cent wie die V6.1; immer aufrunden (ein systematischer Aufschlag zulasten des Kunden).
- **Beleg:** Fall A: Kommission kalkuliert 1,62372 €, auf Cent 1,62 €. Bei 770.000 Positionen fehlten 2.865 €; mit vier Stellen
  (1,6237 €) bleibt eine Rundung von +310 €.
- **Folge:** Preisblatt, Bandpreise, Preisuntergrenze der Simulation und CSV zeigen die Stellen des Bausteins. Excel-Modus auf Cent.

## F. Entschieden am 11.12.2026 (Vorlagen V1–V3)

Drei Befunde der Prüfung verlangten eine Festlegung des Geschäfts. Sie wurden als Vorlagen V1–V3 ausgearbeitet und am 11.12.2026
als vier Fragen vorgelegt; die Antworten stehen hier mit der Frage, wie sie gestellt war. Alle drei gelten im Standardmodus; der
Excel-Modus rechnet weiter wie die V6.1.

### 23 Schichtzuschläge in der bezahlten Abwesenheit und beitragsfreie Zuschläge (V1)

- **Frage 1:** Sollen regelmäßige Schichtzuschläge und Prämien auch für bezahlte Ausfallzeiten (Urlaub, Feiertage, Krankheit,
  Freistellung) kalkuliert werden? Bisher rechnete die Lohnkette diese Soziallöhne nur auf den Grundlohn.
  **Antwort:** ja, Zuschläge und Prämien (empfohlene Option).
- **Frage 2:** Sollen auf steuerfreie Nacht-, Sonntags- und Feiertagszuschläge keine Arbeitgeberbeiträge zur Sozialversicherung
  kalkuliert werden? **Antwort:** ja, mit den gesetzlichen Sätzen je Zuschlagszone (empfohlene Option).
- **Entscheidung:**
  - Soziallöhne = (Grundlohn + Schichtzuschlag + Prämien) × Quote bezahlte Abwesenheit (Lohnausfallprinzip). Regelt ein
    Tarifvertrag die Bemessung anders, gilt je Angebot „nur Grundlohn“ (`lohn.abwesenheitBasis`).
  - Auf den steuerfreien Teil der Zuschläge für geleistete Arbeit rechnet der Kern keine Sozialversicherung, bis zu einem
    Grundlohn von 25 €/h; die Unfallversicherung zählt weiter (`lohn.uvAG`). In der Abwesenheit fortgezahlte Zuschläge bleiben
    beitragspflichtig.
  - Steuerfreier Teil je Stunde = kleinerer Wert aus Zuschlag und Höchstsatz nach § 3b EStG. Das Prozesszeitentool liefert ihn je
    Jahr aus dem Kalender (mit Feiertagen, 24.12. und 31.12.); ohne Planung rechnet ihn der Kern aus der Regelwoche des
    Schichtmodells. Je Zone übersteuerbar (`schichtzonen.steuerfrei`), etwa wenn der Tarifvertrag die Nachtzeit anders legt.
- **Verworfen:** wie bisher (Lohnkette der V6.1: Kosten in der Abwesenheit zu niedrig, Sozialversicherung auf die Zuschläge zu
  hoch); nur Schichtzuschläge ohne Prämien; ein Satz je Gesellschaft ohne Zonen; eine pauschale Korrektur aus der Lohnbuchhaltung.
- **Grundlage:** § 11 BUrlG (Urlaubsentgelt nach dem Durchschnittsverdienst, regelmäßige Zuschläge zählen mit), §§ 2, 4 EFZG
  (Lohnausfallprinzip an Feiertagen und bei Krankheit), § 3b EStG (Höchstsätze: Nacht 20–6 Uhr 25 %, 0–4 Uhr 40 % bei Beginn vor
  0 Uhr, Sonntag 50 %, Feiertag und 31.12. ab 14 Uhr 125 %, 24.12. ab 14 Uhr, 25./26.12. und 1.5. 150 %; Samstag nicht), § 1 Abs. 1
  Nr. 1 SvEV (beitragsfrei bis 25 € Grundlohn je Stunde, nicht in der Unfallversicherung); § 13 BUrlG und § 4 Abs. 4 EFZG lassen
  abweichende Tarifverträge zu.
- **Beleg (Fall A, Lager 2028):** steuerfreier Teil 9,5 % vom Grundlohn (Zuschlag 11,7 %), beitragsfrei 1,89 €/h, Ersparnis
  0,45 €/h; Soziallöhne 5,67 €/h statt 4,96 €/h; AG-Lohn 34,78 €/h statt 34,34 €/h (+1,3 %). Stapler (ohne Zuschläge) +0,17 €/h
  aus den Prämien. Selbstkosten +12.216 €, Laufzeitumsatz 3.698.286 € statt 3.683.607 €. Die Vorlage hatte mit 8,5 % steuerfrei
  geschätzt; die Rechnung je Stunde zählt die Stunden 0–4 Uhr nach Arbeitsbeginn vor Mitternacht mit 40 %.
- **Folge:** Neue Felder `lohn.uvAG`, `lohn.abwesenheitBasis`, `schichtzonen.steuerfrei`, `personal[].schichtzuschlagSteuerfrei`;
  die Übergabe des Prozesszeitentools enthält je Zeile und Jahr `zuschlagSteuerfreiAnteil`. Fehlt der steuerfreie Teil bei einem
  Zuschlag aus dem Prozesszeitentool ohne Schichtmodell, rechnet der Kern die volle Sozialversicherung und meldet das. Die
  Oberfläche zeigt den beitragsfreien Teil in der Lohnkette.

### 24 Abrufstunden zu Vollkosten (V2)

- **Frage:** Sollen Abrufstunden (Zusatzstunden auf Anforderung des Kunden) zu Vollkosten bepreist werden, also mit den
  Gemeinkosten des Standorts (Teamleitung, Disposition, Arbeitsmittel)? Bisher war der Satz AG-Lohn plus Zuschläge im Hundert,
  also ein Teilkostenpreis. **Antwort:** ja, Vollkosten mit Gemeinkostenzuschlag (empfohlene Option).
- **Entscheidung:** Abrufsatz = Stundensatz der Funktion × (1 + Gemeinkostenzuschlag), darauf die Zuschläge im Hundert.
  Gemeinkostenzuschlag = Overhead ÷ direkte Personalkosten (eigen und fremd) über die Laufzeit. Je Angebot übersteuerbar
  (`abruf.gemeinkosten`); ein kleinerer Satz steht in der Überleitung, rot ohne und gelb mit Begründung (`abruf.begruendung`).
  Derselbe Satz dient als Grundlage für Nachträge.
- **Verworfen:** wie bisher (Teilkosten); Zuschlag nur für den mengenabhängigen Teil der Gemeinkosten über Treiber (genauer, aber
  mehr Pflege).
- **Beleg (Fall A):** Gemeinkostenzuschlag 20,9 % (nach Nr. 23; in der Vorlage 21,1 %). Abrufstunde Lager 2028 zu Vollkosten
  rund 52 € statt 43 €.
- **Folge:** Die Zeile in der Überleitung hat keinen Betrag, weil Abrufstunden nicht im Laufzeitumsatz stehen; sie wirkt nur auf
  die Ampel und die Freigabe. Excel-Modus ohne Zuschlag.

### 25 EBITA vor kalkulatorischen Zinsen (V3)

- **Frage:** An welcher Kennzahl wird die Zielmarge bei der Freigabe gemessen? Die kalkulatorischen Zinsen (Investitionen,
  Vorfinanzierung der Implementierung) bleiben in allen Varianten in den Preisen. Bisher hieß das Ergebnis nach diesen Zinsen
  „EBITA“; nach der Definition ist EBITA vor Zinsen. **Antwort:** nur EBITA vor Zinsen (die Vorlage hatte empfohlen, das Ergebnis
  nach Kapitalkosten daneben zu zeigen).
- **Entscheidung:** EBITA = Laufzeitumsatz − (Selbstkosten − kalkulatorische Zinsen) − Risiko − Umlagen. Die Zielmarge und die
  Freigabe messen daran; ein Ergebnis nach Kapitalkosten wird nicht ausgewiesen. Die Zinsen bleiben in den Selbstkosten und
  damit in den Preisen (Nr. 2, Nr. 20). Der Risikozuschlag zählt weiter als Kosten (Nr. 6).
- **Verworfen:** Rechnung wie bisher unter dem Namen „Ergebnis nach Kapitalkosten“; beide Kennzahlen mit Freigabe am EBITA oder
  am Ergebnis nach Kapitalkosten.
- **Grundlage:** EBITA ist das Ergebnis vor Zinsen, Steuern und Abschreibungen auf immaterielle Werte. Kalkulatorische Zinsen
  sind Opportunitätskosten des gebundenen Kapitals und keine Aufwendungen der GuV; die Zielmarge der Gesellschaft ist eine
  GuV-Kennzahl.
- **Beleg (Fall A, nach Nr. 23):** kalkulatorische Zinsen 7.496 €; EBITA 363.914 € (9,84 %), nach Zinsen wären es 356.418 €
  (9,64 %).
- **Folge:** Überleitung, EBITA je Jahr, Wasserfall, OtO-Werte und Risikorechnung (Ergebnis, Kipppunkte, Simulation) rechnen
  vor kalkulatorischen Zinsen. Die Oberfläche nennt den Betrag der Zinsen als Hinweis. Der Excel-Modus rechnet wie MGMT nach Zinsen.

- **Geändert am 23.12.2026 (E7, K11-E01, K15):** EBITA = Laufzeitumsatz − (Selbstkosten − kalkulatorische Zinsen) − Umlagen. HV, BU und
  NL sind Sätze vom tatsächlich angebotenen Umsatz: Ein Nachlass senkt sie mit, der Verhandlungsaufschlag erhöht sie. Je Preisbaustein
  gilt der Mischsatz seiner Kosten, ohne zugeordnete Kosten der Standardsatz.
- **Vorher und nachher** (gleiche Eingaben; Umsatz ändert sich nur durch die Zinsen nach Nr. 60):

  | Fall | EBITA vorher | nachher | Umlagen vorher | nachher | GP-Marge Angebot | Walkaway |
  |---|---|---|---|---|---|---|
  | A | 363.914 € (9,84 %) | 386.606 € (10,45 %) | 337.307 € | 351.315 € | 17,95 % | 14,61 % |
  | B | 549.395 € (9,82 %) | 583.072 € (10,42 %) | 510.395 € | 531.639 € | 17,92 % | 14,58 % |
  | C | 2.015.938 € (23,75 %) | 1.956.543 € (23,05 %) | 550.700 € | 678.933 € | 30,55 % | 25,32 % |

  Ohne Risikoabzug allein stiege Fall A auf 10,84 %; die Umlagen auf den Verhandlungsaufschlag nehmen davon 0,38 Prozentpunkte zurück.
  Der Excel-Modus rechnet unverändert wie die V6.1.

## G. Zuschläge individualisierbar wie im COCKPIT (11.12.2026)

### 26 Zuschläge je Kostenblock, je Kostenposition und je Jahr

- **Frage:** Wie lassen sich Zuschlagssätze und Margen wie in der Excel einzeln setzen, etwa wenn Fremdleistungen nicht
  beaufschlagt werden sollen? Vorgeschlagen waren A (Schnellwahl je Kostenblock mit Wirkung auf EBITA und Marge),
  B (Sätze je Kostenposition, auch „Kosten + Handling“) und C (Sätze je Jahr). **Antwort:** alle drei umsetzen; die Zielmarge
  misst das gesamte Angebot.
- **Befund V6.1:** Das COCKPIT (M7:T13) hat sechs Sätze (Gewinn, Risiko, Verhandlung, HV, BU, NL) je Kostenblock; jede Zelle
  ist mit `=$M` vorbelegt und überschreibbar. OPEX, FREMD und MIETE tragen die Sätze je Jahr in ihren Kopfzeilen (zehn
  Jahresblöcke, „einzeln änderbar“), SOPRO, CAPEX und IMP je einen Kopf; einzelne Zeilen haben keine eigenen Sätze. In den
  drei ausgewerteten Kundenmappen stehen alle Kostenblöcke auf dem Standard; eine bucht Fremdleistungen unter OPEX.
- **Entscheidung:**
  1. *Schnellwahl je Kostenblock:* wie Standard; **ohne Marge** (Gewinn, Risiko und Verhandlung 0, die Umlagen bleiben:
     Durchlaufposten); **ohne Zuschläge** (auch HV, BU, NL 0); **Kosten + Handling**; **individuell** (jeder Satz einzeln).
  2. *Sätze je Kostenposition* (Personal, Overhead, Investition, Position) als Erweiterung gegenüber der Mappe. Jeder Satz
     gilt in der Reihenfolge Kostenposition → Kostenblock → Standard.
  3. *Sätze je Jahr:* Jeder Satz ist eine Zahl oder ein Wert je Jahr. Ein Jahr ohne Wert gilt wie die nächste Ebene, nicht wie
     das Vorjahr (anders als Mengen und FTE); im Standard gilt ein leeres Jahr als 0.
  4. *Kosten + Handling h:* Preis = Kosten × (1 + h); Risiko und Verhandlung 0; aus dem Handling werden die Umlagen gedeckt,
     der Rest ist Gewinn = h ÷ (1 + h) − Umlagen. Der Gewinn kann negativ werden; die Unterdeckung steht gelb in den Prüfungen.
     Vorbelegt ist das kleinste Handling, das die Umlagen deckt (bei 9,5 % Umlagen 10,5 %). Handling gibt es je Kostenblock
     und je Kostenposition, nicht im Standard, und nicht zugleich mit Gewinn, Risiko oder Verhandlung im selben Satz.
     Setzt eine Position eine eigene Marge, gilt das Handling ihres Kostenblocks für sie nicht.
  5. Jede Abweichung braucht eine Begründung (sonst gelb). Die Oberfläche zeigt die Wirkung auf EBITA, Marge und
     Laufzeitumsatz: die Rechnung mit und ohne die Übersteuerung.
  6. *Zielmarge:* Sie misst weiter das gesamte Angebot (Nr. 25). Durchlaufposten ohne Marge senken die Marge des Ganzen und
     werden für die Freigabe nicht herausgerechnet.
- **Umlagen:** „ohne Zuschläge“ ist nur richtig, wenn die Gesellschaft auf diesen Umsatz keine Umlage erhebt. Die Prüfung
  nennt deshalb „Umlagen 0“; für Durchlaufposten ist „ohne Marge“ der Regelfall.
- **Verworfen:** Zielmarge nur auf die beaufschlagten Kosten; Umlagen bei „ohne Marge“ automatisch 0; „wie Vorjahr“ für Sätze
  je Jahr (ein leeres Jahr hätte dann still den Satz des Vorjahres statt des Standards).
- **Beleg (Fall B, Reinigung 1.500 € je Monat unter FREMD):** ohne Marge EBITA −5.567 € (549.395 → 543.828 €), Marge
  9,82 → 9,73 %; ohne Zuschläge dasselbe EBITA, Marge 9,74 % (V6.1 mit FREMD ohne Zuschläge: ebenso −5.567 € und 9,74 %).
  Handling 5 % deckt die Umlagen nicht (Beitrag −2.275 €, EBITA 541.553 €), Handling 15 % ergibt 545.691 €.
- **Folge:** Schema: `saetze.<block>.handling`, Sätze je Jahr (Zahl ≥ 0), `saetze` an Personal, Overhead, Investition und
  Position (KONZEPT-RECHENKERN.md, Abschnitt 5.1). Der Kern meldet die Abweichungen in `saetzeAbweichungen`; die Oberfläche
  zeigt sie in der Satzmatrix, im Detail der Kostenposition und in den Prüfungen. Excel-Modus: Standardsätze wie V6.1,
  Sätze je Position wirken auch dort.

## H. Angebot abgeben (11.12.2026)

Umsetzung der Liste „vollständiges Kalkulationstool für Angebote“. Werte je Gesellschaft (Stammdaten) sind technisch
vorgesehen, aber noch abgeschaltet; was dafür fehlt, steht in `docs/OFFENE-PUNKTE.md`.

### 27 Optionszeitraum über das Vertragsende

- **Frage:** Kunden ziehen Verlängerungsoptionen. Wie bewertet die Kalkulation die Zeit nach EOP, ohne Laufzeitumsatz und
  Freigabe zu verfälschen?
- **Entscheidung:** `zeitraum.optionBis` (Datum nach EOP). Der Kern rechnet das Projekt bis dahin verlängert (Implementierung
  im ersten Jahr, ohne Zinsen) und weist die Option getrennt aus (`R.option`):
  - Preise: Preis des letzten Vertragsjahres, fortgeschrieben mit dem Index der Gleitklausel (bei Kundenformel mit deren Index),
    gerundet auf die Nachkommastellen des Bausteins. Einmalpreise entfallen.
  - Mengen: Jahreswerte aus dem Projekt, wenn angegeben; sonst die Monatsmenge des letzten Vertragsjahres.
  - Kosten: Selbstkosten, Risiko und Umlagen der verlängerten Rechnung ohne Implementierung, anteilig je Optionsmonat.
- **Folge:** Laufzeitumsatz, EBITA und Freigabe bleiben unverändert; die Option steht in Management-Summary und Preisanlage.
  Die Prüfungen melden gelb, wenn die Marge der Option unter der Zielmarge liegt. Annahme für die Preise: Bestätigung
  durch den Vertrieb (OFFENE-PUNKTE.md).

### 28 Freigabe nach dem Vier-Augen-Prinzip

- **Frage:** Wer gibt einen Angebotsstand frei, und wie wird das festgehalten?
- **Entscheidung:** Freigegeben wird nur ein eingefrorener Stand (Prüfsumme), nie der Arbeitsstand. Die freigebende Person
  ist nicht der Bearbeiter (Vergleich ohne Groß-/Kleinschreibung und Leerzeichen). Mindestrolle nach der Stufe der
  Überleitung: regulär → Kalkulation, Vertriebsleitung → Vertriebsleitung, Geschäftsführung → Geschäftsführung;
  „gesperrt“ gibt niemand frei. Die Freigabe speichert Person, Rolle, Datum, Stufe, Prüfsumme und Kommentar
  (`staende[].freigabe`). Sie wird ungültig, sobald die eingefrorenen Eingaben verändert werden; freigeben lässt sich nur ein
  Stand, den der Kern mit denselben Kennzahlen nachrechnet. Weicht der Arbeitsstand später vom freigegebenen Stand ab,
  melden die Prüfungen das als Hinweis.
- **Folge:** Die Preisanlage nennt im Vermerk Freigabe, Person und Rolle; ohne gültige Freigabe heißt sie „Entwurf“. Die
  Rolle wird eingetragen, nicht geprüft (keine Anmeldung, die Datei liegt lokal); die Prüfung ist eine Sicherung gegen
  Versehen, kein Zugriffsschutz (OFFENE-PUNKTE.md, Betrieb).

### 29 Ausgang des Angebots

- **Entscheidung:** `ergebnis` hält Ausgang (offen, gewonnen, verloren, zurückgezogen), Datum, abgegebenen Stand,
  Preisniveau und Namen des Wettbewerbs und die Gründe des Kunden. Der Ausgang ist keine Eingabe der Rechnung (nicht in der
  Prüfsumme, wie Varianten und Stände).
- **Folge:** Grundlage für Richtwerte früherer Angebote (`stammdaten.historie`, aus `PZKALKSTAMM.historieEintrag`) und
  die Nachkalkulation.

### 30 FTE, Vollkosten-Stundensatz, Regiesatz der Geräte, Kunden-Arbeitstage

- **FTE und Stundensatz (OtO):** `R.oto.fte` (direkt, indirekt, gesamt, Mittel der Laufzeit), `nettoStunden` (produktive
  Stunden je FTE und Jahr), `vollkostenStundensatz` = Umsatz p. a. ÷ (FTE × Netto-Stunden), `umsatzJeFte`; geprüft gegen
  MGMT und FTE_PROD der V6.1.
- **Regiesatz der Flurförderzeuge** wie OPEX AI7/AJ7 der V6.1: Jahreskosten des Geräts ÷ Anzahl ÷ (Arbeitstage ×
  Schichten × Stunden je Schicht × Auslastung), Vollkosten mit Betriebskostenzuschlag (`abruf.ffzAuslastung`,
  `ffzBetriebskosten`, `ffzSchichten`). Ein Abrufbaustein kann ein Gerät nennen (`preise[].geraet`) und nimmt dann den
  Regiesatz als Kosten je Stunde (Quelle „Regiesatz“).
- **Arbeitstage des Kunden** kommen aus dem Prozesszeitentool (Mittel der Kalkulationsjahre), mit Abgleich und Übersteuerung
  wie die übrigen übernommenen Werte; schwanken sie um mehr als einen halben Tag, folgt ein Hinweis.

## I. Wertung des Rechenkerns und UX (11.12.2026)

Vorgelegt in [WERTUNG-RECHENKERN.md](WERTUNG-RECHENKERN.md) (W1–W4, K1–K9) und [UX-BEFUND.md](UX-BEFUND.md) (U1–U8).
Alle Punkte wurden einzeln vorgelegt und entschieden.

### 31 Risikosatz aus der Simulation (W1, K1)

- **Entscheidung:** Die Simulation schlägt den Risikosatz vor, bei dem die Zielmarge mit der gewählten Sicherheit erreicht
  wird. Der Kalkulator übernimmt den Vorschlag per Klick. Eine Abweichung begründet er im Stand.
- **Verworfen:**
  - pauschaler Satz ohne Vorschlag (bisher)
  - Satz automatisch aus der Simulation, weil die Spannen bis zur Nachkalkulation Annahmen sind
- **Folge:** Das Urteil „ausreichend/anpassen“ bleibt an Spannen aus der Nachkalkulation gebunden (Nr. 6).
- **Umsetzung:**
  - `kalibriereRisikosatz` in `src/monte-carlo.js` rechnet in bis zu fünf Runden, mit festem Startwert.
    Jede Runde simuliert, sucht per Bisektion den Standard-Risikosatz und setzt ihn. Der Grund: Ein höherer Satz hebt die
    Preise und damit die Streuung, ein Schritt allein reicht nicht.
  - Der Satz wird auf 0,01 % aufgerundet. Fall A: 1,00 % → 3,19 → 3,30 → 3,31 %, danach reicht der Puffer.
  - „Übernehmen“ setzt den Standard-Risikosatz und vermerkt den Vorschlag unter `risiko.vorschlag` (Satz, Sicherheit,
    Läufe, Startwert, Grundlage, Datum), in einem Rückgängig-Schritt.
  - Weicht der Satz später vom Vorschlag ab und fehlt eine Begründung, meldet die Prüfung Gelb.
  - Der Vermerk selbst macht eine Simulation nicht ungültig.

### 32 Monatsprofile auf den Jahreswerten (W2, K2)

- **Entscheidung:** Je Preisbaustein gibt es ein Saisonprofil aus 12 Monatsfaktoren. Der Kern rechnet daraus die
  Spitzen-FTE und deren Mehrkosten. Rechnung und Ausweis bleiben je Jahr, und die Excel-Abnahme bleibt unberührt.
- **Spitzenregel:** Wie die Spitze abgedeckt wird, ist je Lohngruppe wählbar:
  - Fremdpersonal zum Stundensatz (Vorgabe)
  - Überstunden mit Zuschlag
  - befristete Einstellung
- **Verworfen:**
  - nur Jahre (bisher)
  - vollständige Monatsrechnung, weil der Umbau zu groß wäre
- **Umsetzung (Dezember 2026):**
  - `preise[].saison`: 12 relative Monatsfaktoren (Januar bis Dezember). Der Kern normiert sie je Projektjahr auf den Mittelwert der
    Monate im Vertrag, gewichtet mit den Tagen; ein Teiljahr zählt nur seine Monate.
  - Das Profil einer Funktion des eigenen Personals ist das Mittel der Profile ihrer Preisbausteine, gewichtet mit den Anteilen der
    Verteilung. Ein Preisbaustein ohne Profil zählt flach; geschlüsselte Verteilungen zählen flach.
  - Die Besetzung bleibt der Jahreswert. Der Bedarf über der Besetzung ist die Spitze: FTE-Monate = Brutto-FTE × Σ max(0, Bedarf − 1),
    Stunden = FTE-Monate × produktive Stunden ÷ 12. Unter der Besetzung bleibt das eigene Personal bezahlt; das ist schon in der
    Jahresrechnung enthalten.
  - `spitze`: Regel als Vorgabe (`art`, `stundensatz`, `zuschlag`) und je Lohngruppe (`spitze.lohngruppen`).
    - **Fremdpersonal** (Vorgabe): Stunden × Stundensatz; der Satz steigt wie der Tarif der Lohngruppe. Ohne Stundensatz rechnet der Kern
      mit dem eigenen AG-Lohn als Platzhalter, und die Prüfung meldet **rot**, weil die Spitze sonst zu billig wäre.
    - **Überstunden:** Stunden × (AG-Lohn + Zuschlag × Grundlohn × (1 + SV-AG)); Vorgabe 25 %. Liegt der stärkste Monat mehr als 20 % über
      der Besetzung, meldet die Prüfung gelb, weil das mit Überstunden kaum zu leisten ist.
    - **Befristete Einstellung:** Stunden × AG-Lohn.
  - Die Kosten der Spitze stehen bei der Funktion und laufen mit ihr durch Zuschläge und Verteilung. Fremdpersonal folgt mit seinen
    Stunden der Menge und hat keine Spitze.
  - **Anlauf je Monat** (Nr. 33): Mit Profil zählt der Mehrbedarf des Anlaufs je Monat (Mittel von 1/L über den Monat) in den Bedarf.
    Ein flaches Profil lässt die Besetzung wie die Jahresnäherung; der Bedarf der ersten Monate über dem Jahresmittel wird Spitze.
    Ohne Profil bleibt die Jahresnäherung.
  - Ältere Akten ohne Profil und der Excel-Modus rechnen wie bisher.
  - Risikoparameter „Ausprägung der Saisonspitze“ (Faktor ±50 % auf den Abstand jedes Monats vom Mittel) erscheint nur mit Profil. Der
    Parameter „Stundensatz Fremdpersonal“ wirkt auch auf den Satz der Spitze.
  - **Fall A** mit dem Profil 0,8 / 0,8 / 0,9 / 1 … 1 / 1,1 / 1,2 / 1,4 auf „Kommission Palette“: Lager +15,1 % im stärksten Monat
    (0,82 Spitzen-FTE), Stapler +37,7 % (1,35). Mehrkosten über die Laufzeit: 44.153 € mit Fremdpersonal zu 38 €/h, 46.070 € mit
    Überstunden, 38.821 € mit befristeter Einstellung; der Laufzeitumsatz steigt um 55.859 €. Flaches Profil mit Anlauf 80 % → 100 % in
    3 Monaten: 10.773 € Spitze im Anlauf.

### 33 Anlaufkurve (K3)

- **Entscheidung:** Der Leistungsgrad steigt ab Start linear. Die Vorgabe ist **80 % → 100 % in 3 Monaten**; sie ist je
  Projekt änderbar. Ein geringerer Leistungsgrad erhöht die FTE im Anlauf. Die Kurve wird Parameter im Risikomodul.
- Zuerst kommt eine Jahresnäherung; mit Nr. 32 rechnet die Kurve je Monat, sobald ein Saisonprofil gesetzt ist.
- **Umsetzung:**
  - `anlauf: { leistungsgrad, monate }` in der Projektakte. Im Jahr mit Anlauf rechnet der Kern einen Faktor
    1 + Mehrbedarf ÷ Monate des Jahres. Der Mehrbedarf in Monaten voller Besetzung ist ∫ (1/L(t) − 1) dt
    = d/(1−g) · ln(L/g) − t.
  - Bei 80 % in 3 Monaten sind das 0,35 Monate. Fall A: +2,9 % im ersten Jahr, 12.881 € Mehrkosten,
    Laufzeitumsatz +16.123 €.
  - Der Faktor wirkt auf die FTE des eigenen Personals (brutto und netto) und auf die Einsatzstunden des Fremdpersonals.
    Ein Anlauf über das erste Jahr hinaus verteilt sich anteilig auf die Jahre.
  - **Ältere Akten ohne `anlauf` rechnen ohne Anlauf**, damit sich gespeicherte Stände und Fälle nicht ändern. Die
    Prüfung weist als Info darauf hin. Ein Klick in „Projekt“ setzt die Vorgabe an. Neue Kalkulationen beginnen mit
    der Vorgabe.
  - Im Excel-Modus gibt es keinen Anlauf.
  - Der Risikoparameter „Dauer des Anlaufs“ (Faktor ±50 %) erscheint nur bei aktivem Anlauf.

### 34 Prozesszeiten in der Übergabe (W3, K4)

- **Entscheidung:** Die Übergabe des Prozesszeitentools enthält zusätzlich die Minuten je Einheit und den Leistungsgrad je
  Lohngruppe. Bei anderen Mengen (Szenario, Simulation, Kipppunkte) leitet der Kern die FTE daraus neu ab. Der Planwert
  bleibt der des Prozesszeitentools. Die Produktivität wird Risikoparameter.
- **Verworfen:**
  - FTE nur als Eingabe (bisher)
  - eigene Prozessrechnung in der Kalkulation, weil sie das Prozesszeitentool doppeln würde
- **Zeitpunkt:** nach der Zusammenführung von PR #96 im Prozessplaner

### 35 Excel-Modus auslagern (W4, K9)

- **Entscheidung:** Nach der Pilotabnahme wird der Excel-Modus ein eigenes Abnahmemodul. Die Golden-Tests laufen weiter.
- **Verworfen:**
  - Excel-Modus im Kern belassen
  - Excel-Modus entfernen

### 36 Oberfläche (U1–U8)

| Nr. | Entscheidung |
|---|---|
| U1 | Startseite als Arbeitsliste „was fehlt bis zur Abgabe“; Fortschritt je Gruppe in der Navigation |
| U2 | Abweichung an den Kennzahlen; Basis wählbar: gespeichert, letzter Stand, letzte Angebotsrunde |
| U3 | Wirkung auf Preis und Marge an jedem Zahlenfeld, mit Vorschau vor dem Bestätigen |
| U4 | Prüfhinweise am Feld; „Gehe zu“ setzt den Fokus; „beheben“, wo eindeutig |
| U5 | Eine Kostenansicht statt sechs Ressourcenseiten, nach U1–U3 |
| U6 | Jahreswerte: nach rechts ausfüllen, Excel-Bereich einfügen, mit Steigerung fortschreiben |
| U7 | Schnellstart mit Übernahme und leerer Kalkulation; Grobkalkulation erst mit aktiven Stammdaten |
| U8 | Wochenraster per Tastatur |

**Reihenfolge:**
1. U2, U6, U8
2. K1, K3
3. U1 mit U4
4. U3, U7, K2
5. U5

Nr. 34 wartet auf PR #96, Nr. 35 auf den Pilot.

## J. Zielbild (12.12.2026)

### 37 Zwei Etappen: vollwertiges eigenständiges Kalkulationstool, danach ein eigener Arbeitspfad für das vereinte Werkzeug

- **Entscheidung:**
  - **Etappe 1:** calc-complete wird ein **vollwertiges eigenständiges Kalkulationstool**. Es bleibt als Produkt bestehen.
    Prozesszeitentool und Lagerplaner bleiben eigene Werkzeuge und liefern optional Übergaben.
  - **Etappe 2:** Das vereinte Werkzeug für Prozessplanung, Lagerplanung und Kalkulation ist ein **eigener Arbeitspfad**. Es wird
    neu aufgebaut, mit eigenem Repository, eigenem Arbeitsplan und eigener Entscheidungsvorlage zur Architektur. Start nach der
    Abnahme von Etappe 1.
- **Abnahme Etappe 1:**
  - Ein reales Angebot wird vollständig in der Kalkulation gerechnet und abgegeben, ohne Excel als Grundlage.
  - Die Befunde des Pilots sind behoben.
  - Danach wird der Excel-Modus ausgelagert (Nr. 35).
- **Umfang Etappe 1** (geklärt am 12.12.2026):
  - K2 Monatsprofile (Nr. 32); Rechenkern, Schema und Risikomodul gehen später in Etappe 2 über.
  - U9 und U11 (schlanke Texte, Light-Modus), danach **U5** (eine Kostenansicht).
  - **Grobkalkulation** (U7 b) mit Richtwerten ohne Stammdaten. Woher die Richtwerte kommen, wird vor dem Bau vorgelegt:
    änderbare Vorgaben oder frühere Kalkulationen.
  - **Nr. 34** (Prozesszeiten in der Übergabe) nach PR #96; die Übergaben bleiben ein Merkmal des eigenständigen Werkzeugs.
  - **U10:** Das Wochenraster der Schichtmodelle bleibt vollwertig. Mit Übergabe bleibt das Prozesszeitentool führend.
- **Nicht in Etappe 1:** Stammdaten je Gesellschaft (Sätze, Tarife, Mieten). Sie sind technisch vorgesehen und abgeschaltet und
  kommen erst in Etappe 2.
- **Anforderungen an Etappe 2:**
  - ein Schichtmodell für alle Module (Auflösung der Doppelung U10)
  - Stammdaten über alle Module
  - eine Kostenansicht, Light-Modus, Arbeitsliste und Wirkung am Feld wie in Etappe 1
- **Verworfen:**
  - drei Werkzeuge dauerhaft nur über Übergaben verbinden
  - die bestehenden Werkzeuge zusammenlegen statt neu aufbauen
  - Etappe 1 nur als Vorstufe des vereinten Werkzeugs

### 38 Schlanke Texte und Light-Modus (U9, U11)

- **U9 Erklärtexte:**
  - **Entscheidung:** Erläuterungen unter Feldern werden ein ⓘ neben der Beschriftung. Der Text erscheint beim Zeigen und bei
    Tastaturfokus und ist über `aria-describedby` angebunden. Kopftexte werden auf einen Satz gekürzt, der Rest kommt in die Hilfe des
    Schritts. Sichtbar bleiben Regeln, die Geld oder Freigabe betreffen, und die Prüfhinweise am Feld (U4).
  - **Verworfen:** ein Schalter, der alle Texte ein- und ausblendet; nur redaktionell kürzen.
  - **Umsetzung:** `tipp()` in `src/app/02-felder.js`. Das ⓘ ist ein Knopf („Erläuterung zu …“), der Text ein `role="tooltip"`,
    den Knopf und Eingaben über `aria-describedby` nennen. Sichtbar beim Zeigen und bei Tastaturfokus; ein Klick hält ihn offen
    (Touch), Esc oder ein Klick daneben schließt ihn. Erläuterungen unter Anzeigewerten bleiben sichtbar, weil sie Werte tragen.
    Messung und Einzelheiten: ARBEITSPLAN.md, U9.
- **U11 Light-Modus:**
  - **Entscheidung:** zwei Stufen, „Light“ und „Voll“. Umgeschaltet wird im Kopf, die Wahl wird je Browser gemerkt, und neue Nutzer
    starten in „Light“.
  - Light blendet Sonderfunktionen aus (Liste in ARBEITSPLAN.md, U11). Ausgeblendet heißt nicht gelöscht: Eine Funktion mit Werten
    bleibt sichtbar und ist markiert. Rechnung, Prüfungen und Arbeitsliste sind in beiden Stufen gleich.
  - Der Anlauf (K3) bleibt in Light sichtbar. Saisonprofil und Spitzen (K2) blendet Light aus, außer die Kalkulation nutzt sie schon.
  - **Verworfen:** drei Stufen; vier Stufen wie im Prozesszeitentool; Start in „Voll“.
- **U10** ist mit Nr. 37 entschieden.

### 39 Vorlagen aus der Fremdeinschätzung vor Block 6 (R14, U16–U21)

- **R14 Umlagen im Risikolauf** (15.12.2026):
  - **Entscheidung:** Umlagen (HV, BU, NL) gehen im Risikolauf im Verhältnis zum Umsatz mit: Plan-Quote × simulierter Umsatz, wie bisher.
    Das bildet die Projekt-GuV ab, wenn der Konzern HV und BU im Ist als Prozent vom Umsatz belastet. Am Planpunkt gleich der Überleitung.
  - **Verworfen:** fester Planbetrag (Konzernsicht, vorsichtiger); Umlagen mit den Selbstkosten.
  - **Wirkung** in Fall A (Ergebnis vor Risiko, Menge −20 % / +20 %): Umsatzanteil −35 / 837 T€, fester Betrag −98 / 900 T€,
    mit den Kosten −77 / 878 T€.
- **U17 Kennzahlen** (15.12.2026):
  - **Entscheidung:** Unter 1.500 px Fensterbreite startet die rechte Kennzahlenspalte eingeklappt; ›  klappt sie auf, die Wahl wird
    gemerkt. Oben im Arbeitsbereich steht immer ein schmaler Streifen mit Angebot, EBITA-Marge, Freigabe und Abweichung. Ab 1.500 px
    bleibt die Spalte offen wie bisher.
  - **Grund:** Arbeitsbreite bei 1.366 px 818 → 1.074 px; seitlich scrollen dann statt 6 Ansichten nur noch der Kalender (eigener
    Mangel, auch bei 1.920 px, Block 6). Die Kopfzeile ist seit U14 bei 1.280 px voll.
  - **Verworfen:** waagerechte Leiste bei jeder Breite statt der Spalte; Spalte offen wie heute.
- **U18 Navigation** (15.12.2026):
  - **Entscheidung:** gebündelt wird, wo es dieselben Daten sind; die sechs Gruppen bleiben als Überschriften, aus 22 werden 16 Schritte:
    Kalender, Lohn & Schicht (ein Schritt); Personal & Overhead (ein Schritt); Sachkosten & Investitionen als eine Kostenansicht mit
    Block-Filter für Investitionen, Betrieb & Leasing, Flächen & Miete, Fremdleistungen und Sonderprozesse (U5). Implementierung,
    Preisbildung, Bewertung und Abgabe bleiben einzelne Schritte. Arbeitsliste, „Gehe zu“ und Suche zeigen weiter auf einen Schritt.
  - **Verworfen:** sechs Arbeitsräume mit Tabs (Zielbild der Fremdeinschätzung); nur U5 (18 Schritte).
- **U20 Werkzeugleiste der Jahreswerte** (15.12.2026):
  - **Entscheidung:** Beim Fokus auf ein Jahresfeld erscheint nur ein Zeichen ⋯ am rechten Rand des Feldes (Tooltip nennt Strg+R,
    Strg+V, Alt+↓). Klick darauf oder Alt+↓ öffnet die Leiste. Strg+R und Strg+V wirken weiter direkt. Nichts verdeckt die Zeile
    darunter.
  - **Verworfen:** Leiste beim Fokus über dem Feld nach kurzem Verweilen; Leiste bei jedem Fokus wie bisher.
- **U21 Statuszeile unter Jahresfeldern** (15.12.2026):
  - **Entscheidung:** Die Zeile entfällt (18 px je Jahreszeile). Grau bleibt der übernommene Wert (Vorjahr oder Standard). Ein
    gegenüber dem Vorjahr geänderter Wert trägt ein Zeichen Δ in der Feldecke, dazu die Farbe; Tooltip und Vorlesetext nennen
    „geändert gegenüber Vorjahr“. Startwert und Standard stehen im Tooltip des ersten Feldes.
  - **Verworfen:** Zeile nur bei „geändert“; Zeile behalten.
- **U16 Dichte** (15.12.2026):
  - **Entscheidung:** keine allgemeine Verdichtung. Platz entsteht durch U17, U18 mit U5 und U21. Nach Block 6 wird neu gemessen;
    verdichtet wird dann nur eine Ansicht, die nachweislich zu hoch ist.
  - **Messung** (1.366 × 768, Kennzahlenspalte eingeklappt, Seitenhöhe über 8 Ansichten): heute 8.506 px; mit U21 −0,4 %; dazu engere
    Karten- und Feldabstände −3,6 % (Kalender −10 %); dazu waagerechte Feldzeilen nur −1,5 %, Kalender +8 %. Die „~40 % weniger“ der
    Fremdeinschätzung trägt die Messung nicht.
  - **Verworfen:** engere Abstände überall; zusätzlich waagerechte Feldzeilen.
- **Umsetzung (Block 6, 15.12.2026):**
  - **U18 mit U5:** `REG` in `src/app/03-rahmen.js` kennt Teilschritte (`teil`). Die Navigation zeigt 16 Schritte; ein Schritt mit
    Teilen hat Reiter (`role="tab"`, Pfeiltasten, Pos1/Ende), die Navigation öffnet den zuletzt gewählten Reiter. Sachkosten &
    Investitionen beginnt mit einer Übersicht aller Positionen mit Block, Summen je Block und „+ Position“ je Block; der Block-Filter
    sind die Reiter. Adressen, „Gehe zu“, Suche und Arbeitsliste zeigen weiter auf die Teilansicht.
  - **U19:** In der Übersicht stehen Preis (und bei Investitionen die Stückzahl) bearbeitbar in der Tabelle; ein Klick auf die Zeile
    öffnet die Position im Reiter ihres Blocks, ein Klick ins Feld nicht. Das Detail bleibt unter der Tabelle: Bei 1.074 px
    Arbeitsbreite ließe ein seitliches Detail der Investitionstabelle (920 px) zu wenig Platz.
  - **U17:** Spalte unter 1.500 px beim ersten Start zu (`src/app/10-datei.js`), Streifen oben im Arbeitsbereich, klebt beim Scrollen.
    „Alle Kennzahlen ›“ klappt die Spalte auf; der Fokus geht auf ihren Schalter.
  - **U20:** abweichend von der Entscheidung steht ⋯ am **linken** Rand des Feldes: Die Zahlen stehen rechtsbündig, rechts würde das
    Zeichen die letzte Ziffer verdecken.
  - **U21:** Δ steht hinter der Jahreszahl über dem Feld; das Feld behält die Farbe für „geändert“. Tooltip jedes Feldes: Startwert
    oder Standardwert (erstes Jahr), „leer: wie Vorjahr“, „geändert gegenüber Vorjahr“ oder „gleich wie Vorjahr“.
  - **Seitliches Scrollen:** Tabellenköpfe brechen bis 1.000 px Arbeitsbreite und in schmalen Karten um; die Kalendertabelle hat
    Trennstellen in den Köpfen und steht neben den Feldern nur, wenn beide Karten 430 px haben. Ergebnis über 23 Ansichten mit
    geschlossener Spalte: 1.280, 1.366, 1.440 und 1.920 px ohne seitliches Scrollen (vorher 1.366 px: Kalender). Mit offener Spalte
    scrollen bei 1.366 px noch Preisblatt, Risiko und Investitionen (vorher 6 Ansichten).
  - **Messung U16 danach** (gleiche 8 Ansichten): 8.767 px (+3,1 %). Ohne Streifen und Reiter 8.471 px (−0,4 %, U21); der Streifen
    kostet 214 px (+2,5 %), die Reiterzeilen 82 px (+1,0 %). Keine Ansicht ist so viel höher, dass eine eigene Verdichtung nötig wäre.

### 40 Richtwerte der Grobkalkulation (U7 b, Block 7)

- **Ausgangslage** (Prüfung 15.12.2026): Aus früheren Kalkulationen lässt sich nichts ableiten. Fall A und B sind gebaute
  Testfälle; Fall C ist der einzige echte Fall und hat weder Flächen in m² noch Leistungswerte. Der Prozessplaner führt im PCF-Katalog
  Zeiten je Prozessschritt (MTM-Bausteine, dort „Richtwerte“), der Lagerplaner eine Miete in €/m² und Monat.
- **Herkunft** (15.12.2026):
  - **Entscheidung:** Das Werkzeug liefert eine Richtwerttabelle mit Quelle und Stand je Wert. Jeder Wert ist im Projekt
    änderbar. Jede Position, die die Grobkalkulation erzeugt, trägt die Herkunft „Richtwert“. Richtwerte aus früheren Kalkulationen
    kommen dazu, wenn genug vergleichbare Akten vorliegen.
  - **Verworfen:** Ableitung aus früheren Kalkulationen sofort; beides sofort.
- **Startwerte** (15.12.2026):
  - **Entscheidung:** Minuten je Einheit für die üblichen Prozessarten kommen aus den Katalogzeiten des PCF-Katalogs im
    Prozessplaner. Miete, Overhead-Quote, Stapler und Sachkosten kommen aus den Vorgaben des Lagerplaners und aus Fall C. Jeder Wert
    nennt seine Quelle und ist als „vorläufig, vom Fachbereich zu bestätigen“ markiert.
  - **Verworfen:** leere Tabelle, die der Fachbereich füllt; alle Werte nur aus Fall C.
- **Freigabe und Abgabe** (15.12.2026):
  - **Entscheidung:** Es gibt nur einen Vermerk. Angebotsunterlage und Summary nennen den Anteil der Kosten aus Richtwerten. Die
    Freigabestufe ändert sich nicht.
  - **Verworfen:** mindestens Vertriebsleitung bei Richtwerten in den Preisen; keine Abgabe mit Richtwerten.
- **Korrektur zur Vorlage** (15.12.2026): Die Vorlage nannte die Miete aus den Vorgaben des Lagerplaners. Dort steht als Vorgabe 0 €
  je m², und Fall C hat keine Miete. Für die Miete gibt es also keine Quelle. **Fläche, Miete und Nebenkosten sind deshalb Eingaben**
  und tragen kein Kennzeichen „Richtwert“.
- **Umsetzung (Block 7, 15.12.2026):**
  - **Modul** `src/grobkalkulation.js` (`PZKALKGROB`): Richtwerttabelle mit Wert, Einheit und Quelle je Zeile, Stand 15.12.2026,
    „vorläufig, vom Fachbereich zu bestätigen“; `erzeuge(e)` legt die Projektakte an, `anteil(P, R)` liefert den Vermerk.
  - **Leistungswerte:** Summe der Katalogzeiten eines Standardablaufs je Prozessart aus dem PCF-Katalog (Fassung 2.8a, Stand
    03.12.2026), nur Regelfälle ohne Alternativen und ohne Sonderfälle. Minuten je Einheit: Wareneingang 4,75 je Ladeeinheit,
    Einlagerung 2,82, Kommissionierung 1,00 je Pickposition (mit Nachschub), Auftragsbereitstellung 5,15, Verladung 2,83 je
    Ladeeinheit, Versandverpackung 3,57 je Packstück. Schritte je LKW, je Auftrag oder je Nachschub sind über drei Annahmen auf die
    Einheit umgelegt: 33 Ladeeinheiten je LKW (Sattelauflieger), 10 Positionen je Auftrag, 20 Picks je Nachschub. Die beiden letzten
    sind reine Annahmen. Alle 87 Schritte stimmen in Kennung und Sekunden mit dem Katalog überein (`tools/pcf-abgleich.js`).
    Stunden = Menge × Minuten ÷ 60 ÷ (1 − Verteilzeit 7 %), wie im Prozesszeitentool.
  - **Personal:** Lager (Lohngruppe 4, Tarif 17,59 €) und Staplerfahrer (Lohngruppe 6, 19,43 €) aus Fall C; FTE netto je Jahr aus
    den Stunden und den Leistungsstunden des Schichtmodells (Montag bis Freitag, 1 bis 3 Schichten zu 8 Stunden), Zuschlagszonen wie
    Fall A. Overhead 1 FTE je 22,4 Brutto-FTE (Teamleitung, 65.000 €), Verbräuche 271 € je Brutto-FTE und Monat, beides Fall C.
  - **Stapler:** ein Gerät je gleichzeitig eingesetzter Fahrkraft zu 1.500 € Leasing im Monat. Die Quelle ist schwach: Es ist die
    größte Leasingposition in Fall C, das Gerät ist dort nicht benannt.
  - **Feiertage:** 10 je Jahr (Fall C, Werktage). Ohne sie wäre die Anwesenheit zu hoch und das Personal um etwa 4 % zu niedrig.
    Die Prüfung nennt sie zur Kenntnis mit „Bestätigen“.
  - **Kennzeichen:** Personal, Overhead, Stapler und Verbräuche tragen `richtwert` mit der Kennung des Werts. Listen zeigen den Chip
    „Richtwert“, das Detail „Richtwert bestätigen“ (ein Schritt, rückgängig zu machen). Die Karte „Grobkalkulation“ in
    *Projekt & Zeitraum* zeigt Anteil, Einträge und die Richtwerttabelle mit Quellen.
  - **Vermerk:** Summary und Angebotsunterlage nennen „Grobkalkulation: X % der Kosten aus Richtwerten“. Die Prüfung führt die
    Einträge zur Kenntnis; die Freigabestufe ändert sich nicht. Beispiel (5.000 m² zu 6,50 €, 2 Schichten, 40.000 Ladeeinheiten
    Wareneingang und Einlagerung, 300.000 Pickpositionen, je 30.000 Bereitstellung und Verladung): 54 % der Kosten aus Richtwerten.
  - **Schnellstart:** Weg (b) übernimmt Projekt, Kunde, Zielmarge und Laufzeit aus dem ersten Dialog; „Zurück“ behält sie.
    Gewinn-, Risiko- und Umlagesätze bleiben wie bei „leer“ offen, bis Stammdaten vorliegen.
  - Tests: `test/grob-test.js` (64 Prüfungen, Werte gegen Fall C nachgerechnet), E2E Abschnitt 22.

### 41 Jahresraster für lange Laufzeiten (15.12.2026)

- **Anlass:** Bei Projekten mit bis zu 10 Jahren Laufzeit sind jahresweise Werte (FTE, Mietmengen, Planmengen) nur einzeln im
  Detail je Eintrag einzugeben; eine Funktion hat bis zu 40 Felder, die Liste zeigt nur ein Jahr.
- **Entscheidung:** Umschalter „Liste | Jahre“ in Personal, Overhead, Flächen/Miete, Betrieb, Fremdleistung, Sonderposten und
  Preisbausteinen. „Jahre“ zeigt alle Einträge × alle Jahre in einem Raster:
  - ein Wert je Raster (Personal: FTE netto oder brutto; Preisbausteine: Plan- oder Mindestmenge), Auswahl oben rechts;
  - leer = wie Vorjahr, der geltende Wert steht grau in der Zelle; abweichende Jahre sind hervorgehoben;
  - Pfeiltasten wandern durch Zeilen und Jahre, Strg+V fügt einen Excel-Bereich über Zeilen und Jahre ein, Strg+R füllt nach
    rechts aus (wie Excel), Strg+D übernimmt den Wert darüber; jede Aktion ist ein Schritt Rückgängig;
  - Summenzeile aus den geltenden Werten, Teiljahre mit Monatszahl im Kopf;
  - der Name öffnet das Detail in der Liste; die übrigen Felder bleiben im Detail.
- Die Wahl gilt je Ansicht und bleibt im Browser gespeichert. 10 Jahre passen bei 1.366 px mit geschlossener Kennzahlenspalte
  ohne seitliches Scrollen; bei offener Spalte scrollt das Raster mit fester Namensspalte.
- **Zurückgestellt:** Kurzschreibweise (z. B. „3×2; 4“) bis zum Pilot.
- Tests: E2E Abschnitt 24.

### 42 Erklärtexte am Begriff (15.12.2026)

- **Anlass:** Nach Nr. 38 standen noch 83 Erklärtexte sichtbar in den Ansichten (rund 10.400 Zeichen, 2.260 px Höhe in 24 Ansichten
  bei 1.366 px; dazu 18 in offenen Details): Einleitungssätze, Formeln und Begriffe, Bedienhinweise. Ziel: weniger Scrollen und
  kürzere Mauswege, keine zusätzlichen Klicks.
- **Entscheidung:** Alle Erklärtexte außer Pflicht werden zum Tooltip am Begriff. Der Begriff selbst (Spaltenkopf, Beschriftung,
  Kartenüberschrift) ist gepunktet unterstrichen und zeigt den Text beim Zeigen und bei Tastaturfokus; Klick hält ihn offen (Touch),
  Esc schließt. Der Einleitungssatz einer Ansicht hängt am Titel in der Kopfzeile.
- **Sichtbar bleiben:** Texte mit Ergebnissen, nach denen gehandelt wird (z. B. Kipppunkte „Ergebnis im Plan …“, Laufzeitumsatz der
  Preisanlage, „Gilt 2028: Gewinn …“, Freigabestufe heute), Regeln zu Geld und Freigabe (Nr. 38: Freigabestufen, vier Augen, Walkaway,
  Einmalpreis/Umlage der Implementierung), Leer-Zustände mit Handlungsanweisung, Status- und Fehlermeldungen, die Hilfe.
- **Verworfen:** einheitlich ⓘ neben jedem Begriff (ein zusätzliches Ziel je Text).
- **Umsetzung:** Ein Hinweis mit Klasse `tt` wird nach dem Zeichnen zum Tooltip (`begriffeMachen()` in `src/app/02-felder.js`);
  `data-an` nennt den Begriff, ohne Angabe gilt die letzte Überschrift davor, ohne Überschrift der Titel der Ansicht. Mehrere Texte
  am selben Begriff stehen untereinander im Tooltip. Ergebnis: 32 statt 83 sichtbare Texte, 762 statt 2.261 px (−66 %).
- Tests: E2E Abschnitt 25.

### 43 Drei Werkzeuge parallel, Übergaben bleiben stabil (16.12.2026)

- **Entscheidung:** Es entsteht kein vereinheitlichtes Werkzeug. Prozesszeitentool, Lagerplaner und Kalkulationstool werden
  parallel weiterentwickelt; die Konnektivität zwischen ihnen bleibt in jedem Stand erhalten.
- **Regeln für die Übergaben:**
  - Jede Übergabedatei trägt Formatnamen und Version (z. B. `lp-uebergabe` Version 1). Eine inkompatible Änderung erhöht die
    Version; der Empfänger liest mindestens die Vorgängerversion weiter.
  - Jedes Repository hält eine Beispieldatei der Gegenseite und einen Vertragstest, der sie einliest. So fällt ein Bruch im
    eigenen Testlauf auf, nicht erst beim Anwender.
  - Neue Felder sind optional; der Empfänger ignoriert unbekannte Felder.
- **Bestehende Übergaben:** Prozesszeitentool → Kalkulation, Lagerplaner → Kalkulation („JSON für die Kalkulation“).
  **Geplant:** Lagerplaner ↔ Prozesszeitentool (Wegstrecken, FFZ und Lagerplätze aus dem Lagerplaner; Mengen aus dem
  Prozesszeitentool).
- **Verworfen:** ein gemeinsames Werkzeug mit einem Rechenkern für alle drei Fragestellungen.

### 44 Gestaltungsrichtlinie aus dem Lagerplaner gilt auch hier (16.12.2026)

- **Festlegung:** Die Gestaltungsrichtlinie, die im Lagerplaner beim Umbau von Menü, Import und Nutzungsszenarien entstanden ist,
  gilt für alle drei Werkzeuge. Sie ist eine Richtlinie, kein starres Gesetz: Abweichungen sind erlaubt, wenn sie begründet sind.
- **Die Richtlinie und der Abgleich mit der Kalkulation:**

  | Regel | Befund in der Kalkulation | Maßnahme |
  |---|---|---|
  | Kein Register ohne eigene Entscheidung; Doppelungen zusammenführen | 16 Schritte, keine Doppelung gefunden | keine |
  | Gruppen folgen dem Arbeitsfluss; keine Gruppe mit nur einem Eintrag | Gruppe „Leistung“ hatte nur „Preisbausteine & Mengen“ | **umgesetzt:** Schritt 4 steht am Ende von „Rahmen“ |
  | Konfigurator-Muster: Ergebnis neben der Eingabe, Kennzahlen rechts, Sprung zur Eingabe | Kennzahlenspalte, Wirkung am Feld (Nr. 37), Sprünge aus den Prüfungen | erfüllt |
  | Vorgaben: Vorschau „aktuell → neu“, Rückgängig, laufende Prüfung als Hinweis mit Sprungziel | Schnellwahl der Zuschläge mit Wirkung, Übernahme-Dialog mit allen Änderungen, Prüfungen mit Ampel | erfüllt |
  | Massenimport: Einfügen oder CSV, Spaltenerkennung, Zuordnung im Dialog, Vorschau, benannte Fehlerzeilen, Ergänzen oder Ersetzen, ein Rückgängig | Preisbausteine nur einzeln oder per Strg+V in vorhandene Zeilen | **umgesetzt:** „Import …“ in *4 Preisbausteine & Mengen* |
  | Übergaben: Formatname und Version; neue Felder optional | erfüllt (Nr. 43) | Nutzungsszenario als optionales Feld ergänzt |

- **Import Preisbausteine & Mengen** (`src/tabellen-import.js`, `src/app/06b-import.js`, `test/import-test.js`): Bereich aus
  Excel einfügen oder CSV-Datei (UTF-8 oder Windows-1252; Tabulator, Semikolon, Komma). Die Spalten werden an der Überschrift
  erkannt: Bezeichnung, Kennung, PCF-Kennung, Abrechnungsart, Einheit, Status, Mengen mit Jahreszahl („2028“, „Menge 2028“) oder
  „Jahr 1“ … „Jahr n“ ab Projektbeginn. Zahlen in deutschem und englischem Format. Ergänzen aktualisiert Bausteine gleicher
  Kennung oder Bezeichnung (übrige Felder und Jahre bleiben) und hängt neue an; Ersetzen nennt vorher die entfallenden Bausteine
  und nimmt ihre Anteile aus der Verteilung. Zeilen mit Fehlern werden mit Zeilennummer und Grund genannt und ausgelassen.
- **Nutzungsszenario des Lagerplaners:** `lp-uebergabe` darf `projekt.nutzung = { id, name, abweichungen: [Text] }` tragen
  (optional, Formatversion bleibt 1). Die Kalkulation vermerkt es unter `quellen.lagerplaner.nutzung`, zeigt es in
  *2 Übernahme & Abgleich* und meldet einen Wechsel des Szenarios und Abweichungen von seinen Prämissen. Sie rechnet nicht damit:
  Das Szenario erklärt die Annahmen der Lagerplanung, die das Angebot trägt.
- **Prozesszeitentool angeglichen** (Zweig `claude/design-angleichung`): Import „Preisbausteine & Mengengerüst“ im Cockpit nach
  demselben Muster (Preisbaustein, BME, Zuschlag, Jahresmengen); die Gruppe „Prüfung“ mit nur einem Eintrag entfällt, *14 Prüfung*
  steht am Ende der Analyse. Die Richtlinie steht dort in `docs/OBERFLAECHE.md`.
- **Gruppe „Leistung“ aufgelöst** (Freigabe 16.12.2026): *4 Preisbausteine & Mengen* steht als letzter Schritt in „Rahmen“
  (Projekt → Übernahme → Kalender → Leistung); die Nummern bleiben. Damit fünf Gruppen statt sechs.

## K. Europaweit kalkulieren, Klickwege verkürzen (16.12.2026)

Anlass: Messung der Klicks bis zum Ergebnis (Kalkulation 41, Prozesszeitentool 52, Lagerplaner 28) und Prüfung der
Referenzkosten. Festlegung des Auftraggebers: Kalkuliert wird europaweit. Deutsche Richtwerte dienen zur Orientierung, werden
aber nicht vorbelegt.

- **Sozialversicherung des Arbeitgebers ohne Vorbelegung:** Fehlt der SV-Satz bei einer Lohngruppe mit Stunden, meldet
  *15 Prüfung* gelb. Der Hinweis nennt Deutschland 2026 mit rund 21 % zuzüglich Berufsgenossenschaft und Umlagen U1/U2 als
  Orientierung. Die Kalkulation setzt keinen Wert ein, weil die Sätze je Land stark abweichen.
- **Krankheitstage: Vorgabe 15 statt 10** (`KRANK_VORGABE` im Kern). Die Vorgabe greift nur, wenn das Feld leer ist. Sie
  liegt unter den Fehltagen der Kassen (18,5 bis 23,3 Kalendertage), weil diese Kalendertage zählen und ab der 7. Woche die Kasse
  zahlt. Referenzfälle mit eigenem Wert sind unverändert.
- **Nebenkosten der Halle:** Liefert der Lagerplaner `nebenkostenM2Monat`, legt die Übernahme je Fläche eine eigene Position
  `<Fläche>-nk` an. Fehlen sie, gibt es einen Hinweis.
- **Lagerung als eigener Preisbaustein:** Die Verteilung bietet „Lagerplatz/Lagergeld als eigener Preisbaustein“ an
  (Baustein `lp-lagerung`; Menge seit Nr. 89 der Mittelbestand). Dafür liefert der Lagerplaner `lager { stellplaetze, bestand }`. Außerdem lässt sich eine Position
  über die Optionsgruppe „ganz auf einen Preisbaustein“ vollständig einem Baustein zuweisen.
- **Lohngruppe aus der Übergabe:** Das Prozesszeitentool liefert je Qualifikation `lohngruppe`. Die Übernahme ordnet die
  Lohngruppe zu und legt einen fehlenden Tarifeintrag ohne Stundensatz an (Hinweis „Stundensatz fehlt“). Die Lohngruppe lässt sich
  im Dialog (Texteingabe mit Vorschlagsliste) und in der Personaltabelle direkt in der Zeile wählen.
- **Einheit und Mengen der Preisbausteine aus dem Prozesszeitentool:** `pbs[].einheit` (aus der BME) und `pbs[].mengen`
  (je Jahr) werden übernommen. Selbst eingetragene Mengen bleiben wie bei allen übersteuerten Werten; der Abgleich meldet Konflikte.
- **Richtwerte für Flurförderzeuge:** Der Lagerplaner liefert je Fahrzeugtyp einen Kaufpreis (`preis`) oder eine Monatsrate
  (`preisMonat`). Die Kalkulation setzt den Wert nur ein, wenn sie selbst keinen hat. Er ist als Richtwert markiert
  (`richtwert: 'lagerplaner'`) und erzeugt den Hinweis „Angebot einholen“.

Prozesszeitentool und Lagerplaner: siehe dort `README.md` bzw. `docs/REFERENZEN.md` (Zweig `claude/unified-costing-pricing-tool-iic5yg`).

## L. Schwebende Felder als Pilot (16.12.2026)

Anlass: Frage, ob Eingaben, die nur bei Bedarf schwebend aufgehen, die Oberfläche verschlanken. Pilot an je einer Stelle, mit
Messung vorher/nachher; Regel gemeinsam mit dem Prozesszeitentool in dessen `docs/OBERFLAECHE.md` (Abschnitt *Schwebendes Feld*).

- **Abgleich an der Zeile:** In *5 Personal*, *6 Sachkosten & Investitionen* und den Positionslisten ist die Herkunftsmarke
  eines übernommenen Eintrags ein Knopf (`herkunftKnopf`, `09b-uebernahme.js`). Er öffnet den Abgleich mit dem Werkzeug schwebend
  an der Zeile: Feld, Kalkulation, Geliefert, Begründung, „Wert des Werkzeugs“. Der Fokus steht sofort in der ersten
  Begründung. Enter oder „Fertig“ übernimmt, **Esc nimmt alle Änderungen seit dem Öffnen zurück** (über den Verlauf),
  Klick daneben schließt. Das Detail mit demselben Abgleich bleibt.
- **Technik:** Das Feld ist Teil des Zeichnens (Zustand `S.uePop`); es steht am Ende der Ansicht, fest positioniert an der
  Marke, und wandert beim Scrollen mit. Der Fokus bleibt nach jedem Neuzeichnen im Feld.
- **Messung** (Beispiel mit Lagerplaner-Übergabe, Rahmen übersteuert, Begründung eintragen; 1.366 px): vorher Zeile wählen
  und zur Begründung im Detail: 2 Klicks, 820 px Scrollen, 590 px Mausweg; nachher 1 Klick, kein Scrollen, kein weiterer
  Mausweg. Breite der Tabelle unverändert (Überlauf 1 px wie vorher).
- **Bewertung:** Schwebend lohnt sich, wo es seitliches Scrollen oder den Weg ins Detail ersetzt. Für Werte der Hauptaufgabe
  nicht: dort kostet das Öffnen einen Klick mehr (im Prozesszeitentool 1 → 2 Klicks für den Leistungsfaktor eines Jahres,
  dafür 212 px weniger seitliches Scrollen).

## M. Bündige Eingabefelder (16.12.2026)

Anlass: Im Formular *Kapital* stand das Feld „Wartung vom Anschaffungswert je Jahr“ 17 px tiefer als seine Nachbarn, weil die
Beschriftung umbrach. Messung über alle Ansichten bei 1.366, 1.440 und 1.920 px: 11 Stellen mit 17–18 px Versatz (Kalender,
Preisbausteine, Kapital, Projekt, Varianten, Stände). Prozesszeitentool und Lagerplaner: je 1–4 Stellen mit 2 px (Auswahl neben
Eingabefeld), sichtbar unauffällig.

- **Regel:** Die Felder einer Zeile teilen sich drei Spuren (CSS-Subgrid): Beschriftung, Eingabe, Hinweis. Bricht eine
  Beschriftung um, stehen die übrigen Beschriftungen unten in ihrer Spur, direkt über ihrem Feld; alle Eingaben beginnen auf einer
  Höhe, Prüfhinweise darunter ebenfalls. Keine Kürzung der Beschriftungen, keine reservierte Leerzeile.
- **Wirkung:** 11 → 0 Stellen mit Versatz; die Karten werden in Summe 15 px höher (25 Karten). Browser ohne Subgrid zeigen den
  bisherigen Stand.
- **Absicherung:** Der E2E-Test prüft bei 1.366 und 1.440 px in allen Ansichten, dass die Eingaben jeder Rasterzeile bündig sind.

## N. Bedarf je Funktion und Arbeitszeit aus dem Prozesszeitentool (17.12.2026)

Anlass: Prozesszeitentool und Kalkulation rechneten beide eine Bruttoplanung, mit getrennten Annahmen zu Urlaub, Krankheit und
Arbeitstagen. Die Kalkulation bewertete die Brutto-FTE aus der Übergabe mit ihrem eigenen Kalender; wich der vom Tarif im
Prozesszeitentool ab, passten Köpfe und Stunden nicht zusammen. Zugleich muss die Kalkulation Personalkosten auch ohne
Prozesszeitentool ermitteln können.

### 45 Arbeitszeit und Ausfall je Kopf kommen mit der Übergabe

- **Entscheidung:** Das Prozesszeitentool gibt je Funktion und Jahr die Arbeitszeit je Kopf mit (`arbeitszeit`: Soll- und
  Anwesenheitsstunden, Stunden je Tag, Werktage, Urlaub, Krankheit, Schulung, Freistellung, Feiertage, Ausfallpauschale, dazu Soll
  und Anwesenheit im Zeitraum des Jahres bei Teiljahren). Die Kalkulation rechnet Funktionen aus der Übergabe damit: produktive
  Stunden = Anwesenheit, Quote bezahlter Abwesenheit = (Soll − Anwesenheit) ÷ Anwesenheit. Die Werte sind fest und nur lesbar,
  mit Herkunft „aus dem Prozesszeitentool“; geändert wird im Prozesszeitentool.
- **Folge:**
  - Der Kalender der Kalkulation gilt nur noch für Overhead, Excel-Modus und Funktionen ohne Übergabe; die Ansicht *Kalender*
    sagt das, sobald alle Funktionen aus dem Prozesszeitentool kommen.
  - Die Prüfung R15 (Abdeckungsstunden gegen Brutto-FTE × Anwesenheit) ist exakt (Toleranz 0,5 %), auch im Teiljahr.
  - Anlauf und Saison der Kalkulation wirken auf Funktionen aus der Übergabe nur, wenn unter *Anlauf* „auch auf FTE und Stunden
    aus dem Prozesszeitentool“ eingeschaltet ist; sonst stehen sie schon in den Mengen des Prozesszeitentools.
  - Das Format bleibt `pzt-uebergabe` v1 (Feld ergänzt). Ältere Dateien ohne `arbeitszeit` rechnen weiter mit dem Kalender der
    Kalkulation; ein Hinweis nennt die betroffenen Funktionen.
- **Wirkung auf die Kosten:** Die Kosten je Kopf hängen fast nur an den bezahlten Stunden (Soll), kaum an den Ausfalltagen
  (5 Urlaubstage weniger: unter 0,5 %). Die Abweichung zeigte sich vor allem in der Zahl der Köpfe je Stunde.
- **Verworfen:** Krankheit und Urlaub in der Kalkulation übersteuerbar (zwei Wahrheiten für dieselbe Zahl); eigener Bruttofaktor
  der Kalkulation auf die Übergabe.

### 46 Bedarf je Funktion: vier Wege, keine Mischung in einer Funktion

- **Entscheidung:** Jede Funktion des eigenen Personals hat ein Feld „Bedarf aus“:
  - `pzt` – Übernahme aus dem Prozesszeitentool (nur für Funktionen aus der Übergabe),
  - `brutto` – Brutto-FTE (Köpfe) von Hand, Standard für neue Funktionen,
  - `netto` – FTE netto je Tag mit Bruttofaktor aus Schichtmodell und Kalender (wie V6.1),
  - `stunden` – Einsatzstunden je Jahr; Köpfe = Stunden ÷ produktive Stunden je Kopf.
  Ohne Angabe gilt der Weg, den die Werte zeigen. Projekte dürfen Wege mischen, eine Funktion nicht.
- **Gegenprobe:** Bei `brutto` und `pzt` mit FTE netto zeigt die Kalkulation den Bruttofaktor, der sich aus Köpfen und Plätzen
  ergibt, gegen den aus Schichtmodell und Kalender. Weicht er um mehr als 10 Prozentpunkte ab, erscheint ein Hinweis (kein Fehler).
- **Folge:** Der Hinweis „Grobkalkulation“ entfällt; der Kalender bleibt vollwertiger Teil der Kalkulation für alle Wege ohne
  Übergabe.
- **Absicherung:** `test/bedarf-test.js` (41 Prüfungen), Abschnitt N in `test/uebernahme-test.js`, Block in `test/ui-test.js`;
  im Prozesszeitentool `test/uebergabe-test.js` (Identität Soll − Ausfall = Anwesenheit, Brutto × Anwesenheit = Abdeckung je Jahr).

## O. Schichtzuschlag ohne Prozesszeitentool (17.12.2026)

Anlass: Ohne Prozesszeitentool kam der Schichtzuschlag nur von Hand oder aus dem Schichtmodell (Wochenraster 7 × 24 mit Zonen,
ganze Stunden, Zuschlag je Zone von Hand). Feiertage, Sonntagsanteil einer Nachtschicht und unterschiedliche Köpfe je Schicht
ließen sich damit nicht sauber abbilden; die Kalkulation war allein nur eingeschränkt nutzbar.

### 47 Wochenraster gehört ins Prozesszeitentool, die Kalkulation hat eine Hilfsrechnung

- **Entscheidung:** Das Wochenraster mit halben Stunden (z. B. 06:00 bis 15:30) liegt im Prozesszeitentool. Die Kalkulation hat je
  Funktion eine **Hilfsrechnung Schichtplan**: wenige Schichten mit Beginn, Ende, Wochentagen und Köpfen, dazu Ruhe oder Betrieb an
  Feiertagen. Ergebnis je Jahr: Einsatzstunden (daraus Brutto-FTE = Stunden ÷ produktive Stunden je Kopf), gewichteter
  Schichtzuschlag und sein steuerfreier Teil nach § 3b EStG (nur Deutschland).
- **Eine Rechnung für beide Werkzeuge:** Die Hilfsrechnung rechnet mit dem Rechenbaustein des Prozesszeitentools (`src/pzt/abdeckung.js`,
  `src/pzt/feiertage.js`, unveränderte Kopien, `node tools/pzt-sync.js`). Gleiche Besetzung ergibt in beiden Werkzeugen denselben
  Zuschlag; `test/schichthilfe-test.js` prüft die Gleichheit der Kopien, wenn das Prozesszeitentool daneben liegt.
- **Übernahme:** „In die Funktion übernehmen“ setzt in einem Schritt Bedarf aus Einsatzstunden, die Stunden, den Schichtzuschlag und
  den steuerfreien Teil je Jahr. Bei Funktionen aus dem Prozesszeitentool gelten die Felder dann als übersteuert (Begründung
  „Hilfsrechnung Schichtplan“). Laufen Schichtplan und Felder später auseinander, meldet die Prüfung das (gelb).
- **Rahmen:** Land und Region stehen unter Kalender, Lohn & Schicht; die Feiertage auf Werktagen lassen sich daraus je Jahr übernehmen
  (hinterlegt für DE, AT, FR; andere Länder von Hand).
- **Schichtmodell:** Das Wochenraster mit Zonen bleibt für den Excel-Abgleich mit der V6.1 und für bestehende Projekte. Für neue
  Projekte ist die Hilfsrechnung der vorgesehene Weg.

### 48 Kein Zuschlagswerk gilt von selbst

- **Entscheidung:** Ein Zuschlagswerk (Nachtzeit, Sätze für Nacht, Samstag, Sonntag, Feiertag, Sondertage) wird bewusst gewählt: als
  Vorlage übernommen (derzeit IG BAU Gebäudereinigung, Sätze vor dem Einsatz prüfen) oder selbst angelegt. Ohne Wahl rechnet die
  Hilfsrechnung keinen Zuschlag und sagt das. Dasselbe gilt im Prozesszeitentool (2.13): Dort wird ohne gewähltes Zuschlagswerk
  kein Schichtzuschlag mehr übergeben.
- **Grund:** Europaweite Kalkulation; ein deutscher Tarif als stille Vorgabe würde in anderen Ländern und Branchen falsche Zuschläge
  liefern, ohne dass es auffällt.
- **Absicherung:** `test/schichthilfe-test.js` (30 Prüfungen), Block „Hilfsrechnung Schichtplan“ in `test/ui-test.js`.

### 49 Jahreseingabe: Pfeiltasten und bei langen Laufzeiten nur Änderungen

- **Anlass:** Jahreswerte (FTE, Mengen, Feiertage, Inflation) stehen nebeneinander; der Wechsel zwischen den Feldern ging nur mit Tab.
- **Stufe 1:** In Verlaufszeilen wechseln ←/→ am Anfang bzw. Ende der Eingabe das Jahr, ↑/↓ springen ins selbe Jahr der Zeile darüber
  bzw. darunter, Enter geht zum Folgejahr. Jede Eingabe wird beim Verlassen übernommen (ein Rückgängig-Schritt).
- **Stufe 2:** Ab sechs Projektjahren zeigt eine Verlaufszeile nur das Startjahr und die Jahre mit eigenem Wert; „⋯ alle Jahre (n wie
  Vorjahr)“ klappt sie für die Sitzung auf, „nur Änderungen“ wieder zu. Bis fünf Jahre bleiben alle Jahre sichtbar, weil sie in die
  Breite passen. Für viele Zeilen × Jahre bleibt das Jahresraster je Liste (Nr. 41).
- **Absicherung:** Block „Jahreseingabe“ in `test/ui-test.js`.

## P. Übergabe ohne Tarif: Brutto-FTE und Schichtzuschlag entstehen in der Kalkulation (17.12.2026)

Anlass: Das Prozesszeitentool bekommt eine neue Oberfläche (Prozesszeitentool 3). Festlegung dafür: Das Prozesszeitentool führt
keine Tarif- und Geldwerte mehr, also weder Urlaub, Krankheit und Feiertage je Kopf noch ein Zuschlagswerk. Der Bedarf einer
Kalkulation kommt außerdem nicht immer aus dem Prozesszeitentool (Bestandsaufträge, andere Quellen); die Bruttorechnung soll
deshalb an einer Stelle liegen, die für alle Quellen gilt.

### 50 `pzt-uebergabe` Formatversion 2: Personenstunden und Zeitstruktur statt Brutto-FTE

- **Entscheidung:** Neben der Formatversion 1 (Nr. 45, bisheriges Prozesszeitentool) liest die Kalkulation die Formatversion 2
  „ohne Tarif“. Sie enthält je Funktion und Schichtmodell Köpfe je Schichtblock, Prozessstunden, Personenstunden
  (`abdeckungsStunden` = Köpfe × Betriebsstunden ihrer Schicht), Netto-FTE, Stunden-Anteile je Preisbaustein und die
  Zeitstruktur (`zeilen[].einsatz`, `betrieb`). Sie enthält keine Brutto-FTE, keine Arbeitszeit je Kopf und keinen
  Schichtzuschlag.
- **Brutto-FTE:** Funktionen aus einer solchen Übergabe bekommen den Bedarf `stunden` (Nr. 46): Brutto-FTE = Personenstunden ÷
  produktive Stunden je Kopf nach dem Kalender der Kalkulation. Das gilt für jedes Schichtmodell, weil die Personenstunden die
  Besetzung über alle Betriebsstunden schon enthalten; ein Bruttofaktor je Schichtmodell ist dafür nicht nötig. Die Netto-FTE
  des Prozesszeitentools bleiben als Auskunft; Brutto ÷ Netto − 1 zeigt den Aufschlag.
- **Schichtzuschlag:** Die Kalkulation rechnet ihn aus der Zeitstruktur mit ihrem Zuschlagswerk (Rahmen), mit demselben
  Rechenbaustein wie das Prozesszeitentool (`src/pzt/abdeckung.js`, `zuschlagAusEinsatz`). Ohne Zuschlagswerk gibt es keinen
  Zuschlag (Nr. 48); ein Hinweis nennt die Funktionen mit Stunden in Nacht, am Wochenende oder an Feiertagen. Nach der Wahl eines
  Zuschlagswerks die Übergabe erneut einlesen.
- **Verhältnis zu Nr. 45:** Dort wurde ein eigener Bruttofaktor der Kalkulation auf die Übergabe verworfen, weil dann zwei
  Ausfallrechnungen nebeneinander standen. In der Formatversion 2 gibt es wieder nur eine: die der Kalkulation. Nr. 45 gilt
  unverändert für Dateien der Formatversion 1.
- **Folge:**
  - Anlauf und Saison wirken auf Funktionen der Formatversion 2 wie auf die der Formatversion 1 (nur mit „auch auf FTE und
    Stunden aus dem Prozesszeitentool“).
  - Wechselt ein Projekt von Formatversion 1 auf 2, bleiben die Funktionen verknüpft; der Bedarf wechselt von `pzt` auf
    `stunden` und wird gemeldet. Übersteuerte Werte bleiben wie bisher.
  - Die Köpfe der Formatversion 2 enthalten die Leitung (Führungsspanne); in Formatversion 1 fehlten sie in den Köpfen und in
    der Gewichtung des Zuschlags.
- **Offen:** Im Prozesszeitentool rechnen Prozessstunden und Abdeckung noch mit zwei Kalendern (Arbeitstage des Kunden und
  Betriebstage des Schichtmodells). Der Weg `netto` mit Kunden-Arbeitstagen ergibt deshalb weniger Brutto-FTE als der Weg
  `stunden` (im Beispiel etwa 4 %). Führend ist `stunden`; das Prozesszeitentool 3 führt die Kalender zusammen.
- **Absicherung:** `test/uebernahme-ohne-tarif-test.js` (72 Prüfungen, mit Gegenprobe gegen die Hilfsrechnung Schichtplan),
  `test/uebergabe-fuzz-test.js` (jede zweite Übergabe des Prozesszeitentools in Formatversion 2); im Prozesszeitentool
  `test/uebergabe-ohne-tarif-test.js`.

## Q. Geräte aus dem Prozesszeitentool 3 (18.12.2026)

Anlass: Das Prozesszeitentool 3 ermittelt aus den Prozessen, wie viele Geräte (Flurförderzeuge, Scanner, Routenzug …) gleichzeitig
gebraucht werden, und schreibt sie als Block `geraete` in die Übergabe. Bisher blieb der Block in der Kalkulation ungelesen.

### 51 Anzahl und Verteilung aus dem Prozesszeitentool, Beschaffung und Preis aus der Kalkulation

- **Entscheidung:** Je Gerät mit Bedarf legt die Übernahme einen Eintrag an: als Vorgabe eine Leasing- oder Mietposition im
  Betrieb (`positionen`, `block: 'opex'`, `art: 'leasing'`, Anzahl je Jahr), auf Wunsch eine Investition (`capex`, Kategorie
  „FFZ & Fahrzeuge“, Anzahl = Höchstwert der Laufzeit, weil gekaufte Geräte nicht je Jahr zurückgehen). Der Eintrag trägt `pzt`
  (Kennung des Geräts) und, wenn bekannt, `ffzTyp`. Im Dialog wählt der Planer je Gerät: Leasing oder Miete, Kauf, nicht
  übernehmen oder einen bestehenden Eintrag ohne Verknüpfung (gleicher Name wird vorgeschlagen).
- **Kein Geldwert aus dem Prozesszeitentool:** Leasingrate, Miete oder Kaufpreis pflegt die Kalkulation. Fehlt der Preis, meldet
  die Übernahme das je Gerät.
- **Verteilung:** Die Einsatzstunden je Preisbaustein ergeben den Vorschlag für die Verteilung des Eintrags, mit denselben Regeln
  wie beim Personal (nicht zugeordnete Bausteine bleiben unverteilt und werden gemeldet; eine Verteilung von Hand bleibt).
- **Flurförderzeuge aus beiden Werkzeugen (geändert durch Nr. 54):** Liefert der Lagerplaner denselben Fahrzeugtyp (`lp` =
  `ffz-<Typ>`, sonst gleicher Name), entsteht kein zweiter Eintrag. Bis 18.12.2026 führte dabei der Lagerplaner die Anzahl;
  seit Nr. 54 führt sie das Prozesszeitentool.
- **Abgleich:** Führend ist nur die Anzahl (`menge`). Eine von Hand geänderte Anzahl bleibt übersteuert wie bei jedem anderen
  Wert. Wechselt die Beschaffung, zieht der Eintrag in die andere Liste um und behält Kennung und Verteilung; der Preis ist zu
  prüfen.
- **Entfallene Geräte:** Der Block `geraete` wird vom Prozesszeitentool 3 immer geschrieben, auch leer. Ein Gerät, das die neue
  Übergabe nicht mehr enthält oder das keinen Bedarf mehr hat, wird entfernt und gemeldet. Fehlt der Block ganz (ältere Fassung
  des Prozesszeitentools), bleiben die Geräte einer früheren Übernahme unverändert; ein Hinweis nennt sie.
- **Variante des Mengengerüsts:** `mengenVariante` aus der Übergabe steht im Vermerk der Quelle
  (`quellen.prozesszeitentool.mengenVariante`); ein Wechsel der Variante wird gemeldet.
- **Verworfen:** Den Regiesatz (Nr. 30) aus den Einsatzstunden des Prozesszeitentools zu rechnen. Er bleibt bei Arbeitstagen ×
  Schichten × Stunden × Auslastung, weil er für Abrufleistungen neben dem Mengengerüst gilt und die Mappe V6.1 so rechnet. Die
  Einsatzstunden dienen nur als Gewichte der Verteilung.
- **Absicherung:** `test/uebernahme-geraete-test.js` (60 Prüfungen, in `npm test`), `test/uebergabe-fuzz-test.js` (jede vierte
  Übergabe des Prozesszeitentools mit Geräten), Abschnitt „Geräte“ in `test/ui-test.js`; Beispiel
  `test/daten/pzt-uebergabe-beispiel-geraete.json` (von der Rechenschicht des Prozesszeitentools 3 geschrieben).

## R. Projektmappe und Leitstand (18.12.2026)

Anlass: Lagerplanung, Prozessplanung und Kalkulation machen verschiedene Personen im Arbeitsverbund. Die Ablage ist ein freigegebener
SharePoint-Ordner (Microsoft 365), der Browser Edge; einen Server gibt es nicht.

### 52 Projektmappe: gemeinsamer Ordner mit Freigaben statt Dateien von Hand

- **Entscheidung:** Die drei Werkzeuge bleiben getrennt (Nr. 43) und tauschen ihre Stände über einen gemeinsamen Ordner je Projekt,
  die Projektmappe. Lagerplaner und Prozesszeitentool legen ihre Übergaben dort unter `freigaben/` ab; die Kalkulation liest sie.
  Vorbild ist der Modellnavigator des Betriebsmodells (Repository BMLOG): Ordner wählen, lesen, im Browser merken.
- **Regeln der Mappe:**
  - Eine Freigabe ist immer eine neue Datei `<format>-<Datum>-<Uhrzeit>-<Kürzel>.json`; überschrieben wird nichts. So entstehen im
    synchronisierten Ordner keine Schreibkonflikte, und es braucht keine Sperre.
  - Erkannt wird am Feld `format`, nicht am Namen. Auch von Hand abgelegte Übergaben zählen.
  - Der Stand trägt das Feld `freigabe` = `{ zeit, von, werkzeug }`. Die Formate selbst bleiben unverändert (neues Feld optional).
- **In der Kalkulation:** Karte „Projektmappe“ in *2 Übernahme & Abgleich*: je Übergabe der neueste Stand (Lagerplaner je Standort),
  mit dem Stand gegenüber der letzten Übernahme: neu, übernommen, älter, ohne Freigabe abgelegt. *Übernehmen …* öffnet den bekannten
  Dialog; Abgleich, Übersteuerung und Konflikte gelten unverändert. Ein neuerer Stand in der Mappe ist eine gelbe Prüfung. Die
  Quelle vermerkt die Freigabe (`quellen.<werkzeug>.freigabe`).
- **Ohne Ordnerzugriff des Browsers:** Der Ordner wird über die Dateiauswahl gelesen. Ohne Mappe bleibt alles wie bisher
  („Übergabe laden …“).
- **Baustein:** `src/pzt/mappe.js`, unveränderte Kopie aus dem Prozesszeitentool (`tools/pzt-sync.js`); der Lagerplaner führt dieselbe
  Datei.
- **Verworfen:** eine gemeinsame Datei für alle (Schreibkonflikte), Sperrdateien im synchronisierten Ordner (nicht verlässlich),
  ein Server (nicht verfügbar).
- **Absicherung:** `test/mappe-test.js` (in `npm test`), `test/mappe-ui-test.js` (Browser, 19 Prüfungen) mit dem Ersatzordner
  `test/hilfe-mappe-ordner.js`.

### 53 Leitstand für das Angebot

- **Entscheidung (Festlegung vom 18.12.2026):** Es entsteht ein Leitstand als eigenes Werkzeug. Er bringt die Stände aller
  Werkzeuge eines Angebots zusammen, harmonisiert sie und gleicht Änderungen zwischen den Dateien ab. Grundlage sind die Freigaben
  der Projektmappe (Nr. 52).
- **Verhältnis zu Nr. 37 und Nr. 43:** Die drei Werkzeuge bleiben eigenständig (Nr. 43). Der Leitstand tritt an die Stelle des
  vereinten Werkzeugs aus Nr. 37, Etappe 2: zusammengeführt werden die Daten, nicht die Oberflächen.
- **Offen:** eigenes Repository; Umfang der ersten Fassung. Was der Leitstand führt, regelt Nr. 54.

### 54 Aufgabenteilung der Werkzeuge

- **Entscheidung (Festlegung vom 18.12.2026):**

  | Werkzeug | führt |
  |---|---|
  | Leitstand | Preisbausteine (Name, Einheit) und Mengengerüst; Management-Summary, OtO-Werte und das Reporting allgemein |
  | Lagerplaner | Basis der Betriebsumgebung (Layout, Flächen, Wege, Stellplätze), Investitionen für Lagerequipment (Regale, Lagertechnik), Auswahl der Geräte: **Typ** der Flurförderzeuge |
  | Prozesszeitentool | operatives Personal netto zur Abdeckung der Kundenbedarfe (Blue Collar aus den Prozessen, Grey Collar als feste Stellen), **Anzahl** der Flurförderzeuge und Geräte, Verteilerschlüssel auf die Preisbausteine |
  | Kalkulation | Angebotswerte und Preisbildung: Tarife, Brutto-FTE, Zuschläge, White Collar, Beschaffung und Preis der Flurförderzeuge und Geräte, Preise |

- **Reporting:** Management-Summary und OtO-Werte rechnet weiter der Kern der Kalkulation; der Leitstand zeigt sie an und rechnet
  sie nicht nach. Dafür gibt die Kalkulation ihr Ergebnis in die Projektmappe frei (neues Übergabeformat, noch nicht gebaut).
- **Flurförderzeuge in der Übernahme (umgesetzt):** Liefert das Prozesszeitentool ein Gerät und der Lagerplaner denselben
  Fahrzeugtyp, bleibt es bei einem Eintrag. Er trägt `lp` und `pzt`. Die Anzahl (`menge`) führt das Prozesszeitentool, in
  beiden Reihenfolgen der Übernahme; der Lagerplaner ändert sie nicht mehr und meldet nur eine abweichende Angabe („Der
  Lagerplaner nennt 2, die Anzahl führt das Prozesszeitentool (8)“). Ohne Gerät aus dem Prozesszeitentool gilt die Anzahl des
  Lagerplaners als Startwert. Eine von Hand geänderte Anzahl bleibt übersteuert wie jeder andere Wert.
  - Entfällt das Gerät im Prozesszeitentool, bleibt der Eintrag und folgt wieder dem Lagerplaner; entfällt der Typ im
    Lagerplaner, bleibt der Eintrag als Gerät des Prozesszeitentools.
  - Die Beschaffung führt die Kalkulation (Nr. 55); ein Wechsel im Lagerplaner verschiebt den Eintrag nicht mehr.
  - Mehrere Standorte des Lagerplaners mit demselben Typ: Eine Prozessplanung lässt sich nicht auf Standorte aufteilen. Die
    Anzahl je Standort bleibt beim Lagerplaner, die Abweichung der Summe wird gemeldet.
- **Umgesetzt danach:** Beschaffung in der Kalkulation (Nr. 55), Freigabe des Ergebnisses in die Projektmappe (Nr. 56), Übernahme der Vorgaben des Leitstands (Nr. 57).
- **Noch nicht umgesetzt:** Preisbausteine und Mengengerüst definiert bis zum Leitstand weiter das Prozesszeitentool; die
  Kalkulation ordnet zu. Der Leitstand selbst ist nicht gebaut.
- **Absicherung:** `test/uebernahme-geraete-test.js` (73 Prüfungen): beide Reihenfolgen, erneutes Einlesen, Übersteuerung von
  Hand, Wegfall in einem der Werkzeuge, Wechsel der Beschaffung, zwei Standorte.

### 55 Beschaffung der Geräte führt die Kalkulation

- **Entscheidung (Festlegung vom 18.12.2026, Aufgabenteilung Nr. 54):** Ob ein Flurförderzeug gekauft, geleast oder gemietet wird,
  entscheidet die Kalkulation. Die Angabe `beschaffung` in der Übergabe des Lagerplaners gilt nur, wenn der Eintrag neu angelegt
  wird. Ein bestehender Eintrag bleibt in seiner Liste (Investitionen oder Monatspositionen); nennt der Lagerplaner etwas anderes,
  meldet die Übernahme das („Der Lagerplaner nennt Kauf, die Beschaffung führt die Kalkulation (Leasing oder Miete)“).
- **Wechsel in der Kalkulation:** Im Detail einer Investition oder Leasingposition, die ein Gerät ist (Verknüpfung mit dem
  Prozesszeitentool, Fahrzeugtyp, Kennung `ffz-…` des Lagerplaners oder Kategorie „FFZ & Fahrzeuge“), wechselt der Knopf „Leasing
  statt Kauf“ bzw. „Kauf statt Leasing“ die Liste (`UE.wechsleBeschaffung(P, id)`). Kennung, Verknüpfungen, Verteilung und
  Übersteuerungen bleiben; die Anzahl wird umgerechnet (Kauf: Höchstwert der Laufzeit, gerundet), der Stand des Abgleichs mit.
  Der Preis entfällt, weil er eine andere Größe ist (Stückpreis gegen Monatsrate); die Prüfung meldet ihn als fehlend. Rückgängig
  wie jede Änderung.
- **Absicherung:** `test/lager-test.js`, `test/uebernahme-geraete-test.js` (Wechsel, danach beide Übernahmen ohne Konflikt),
  `test/ui-test.js` (Knopf, Ansicht, Rückgängig).

### 56 Ergebnis der Kalkulation in die Projektmappe (Format `kalk-ergebnis`)

- **Entscheidung (Festlegung vom 18.12.2026, Aufgabenteilung Nr. 54):** Management-Summary, OtO-Werte und Reporting zeigt der
  Leitstand; gerechnet werden sie weiter in der Kalkulation. Die Kalkulation gibt dafür ihr Ergebnis als eigene Datei in die
  Projektmappe frei (`freigaben/kalk-ergebnis-<Zeit>-<Kürzel>.json`, nie überschrieben).
- **Inhalt (Version 1, `src/ergebnis.js`):** Kopf (Name, Kunde, Standort, Laufzeit, Preisregel, Währung, Zielmarge), Freigabestufe
  der Überleitung, OtO-Werte p. a. (Angebot und Walkaway, Investitionen, GWG, Leasing, FTE, Netto-Stunden, Umsatz je FTE,
  Vollkosten-Stundensatz), Laufzeitwerte, Gewinn und Verlust je Jahr, Preise und Mengen je Preisbaustein und Jahr, Stand der
  übernommenen Planungen (`quellen`). Beträge in Euro. Keine Projektakte: Tarife, Sätze, Personal und Kostenpositionen bleiben in
  der Kalkulation.
- **Bedienung:** Zeile „Ergebnis der Kalkulation“ in der Karte Projektmappe (letzte Freigabe, ob sie dem Arbeitsstand entspricht,
  Knopf „Ergebnis freigeben“, Kürzel im Kopf der Karte) und Knopf „In die Projektmappe freigeben“ in der Management-Summary.
  Weicht die letzte Freigabe vom Arbeitsstand ab, steht das als Auskunft in den Prüfungen. Ohne Ordner mit Schreibzugriff wird
  die Datei heruntergeladen. Eine gesperrte Kalkulation lässt sich nicht freigeben.
- **Abgrenzung:** Die Freigabe nach vier Augen (Stände) bleibt davon unberührt; die Datei trägt die Freigabestufe nur als Angabe.
- **Absicherung:** `test/ergebnis-test.js` (Werte gegenüber dem Rechenkern, Beispieldatei `test/daten/kalk-ergebnis-beispiel.json`
  für den Leitstand), `test/mappe-ui-test.js` (Freigabe, Abweichung, Download ohne Ordner).

### 57 Vorgaben des Leitstands übernehmen (Format `ls-vorgaben`)

- **Entscheidung (18.12.2026, Aufgabenteilung Nr. 54):** Der Leitstand führt Preisbausteine (Name, Einheit) und Mengen je Jahr und
  gibt sie als `ls-vorgaben` in die Projektmappe frei. Die Kalkulation übernimmt sie wie eine Übergabe: Dialog mit allen Änderungen,
  Zuordnung je Preisbaustein, Abgleich der Mengen.
- **Eingaben der Kalkulation bleiben führend:** Eine Menge, die in der Kalkulation vom zuletzt Gelieferten abweicht, bleibt bei der
  nächsten Übernahme (Jahr für Jahr) und steht als übersteuert in der Liste; liefert der Leitstand dort inzwischen etwas anderes,
  zeigt der Dialog den Konflikt. Name, Einheit, Abrechnungsart, Preise, Status und Option pflegt die Kalkulation; eine andere
  Einheit im Leitstand ergibt einen Hinweis. Den Projektkopf gibt der Leitstand vor (seit Nr. 63), die Laufzeit nicht (Hinweis bei Abweichung).
- **Zuordnung:** über `preise[].ls` (Kennung im Leitstand), beim ersten Mal über gleiche Kennung oder gleichen Namen, sonst neu
  angelegt (Name, Einheit, Mengen, Option). Preisbausteine, die der Leitstand nicht mehr nennt, bleiben (Hinweis).
- **Prozesszeitentool:** Ist ein Preisbaustein mit dem Leitstand verknüpft, übernimmt die Kalkulation dafür keine Mengen mehr aus
  der `pzt-uebergabe`; rechnet das Prozesszeitentool mit anderen Mengen, steht das als Hinweis im Dialog. Ohne Vorgaben gilt Nr. 16
  unverändert.
- **Vermerk:** `quellen.leitstand` (`uebernommen`, `datei`, `erstellt`, `freigabe`); er geht mit in `kalk-ergebnis`, damit der
  Leitstand sieht, mit welchen Vorgaben die Kalkulation rechnet.
- **Absicherung:** `test/uebernahme-leitstand-test.js` (Beispielfreigabe `test/daten/ls-vorgaben-beispiel.json` aus dem Repository
  Leitstand), `test/mappe-ui-test.js` (Zeile in der Projektmappe, Dialog, Herkunft am Preisbaustein).

## S. Pause: Zeit im Prozesszeitentool, Bezahlung in der Kalkulation (19.12.2026)

Anlass: Das Prozesszeitentool trennt ab Version 2.18 Betriebszeit, Arbeitszeit und Pause. Die Pause liegt außerhalb der
Arbeitszeit; ob sie bezahlt wird, ist eine Tarifangabe und steht deshalb nicht mehr im Prozesszeitentool (Planung
länderunabhängig, Nr. 50). Die Übergabe ohne Tarif nennt die Pause als Zeit.

### 58 Pausenstunden aus der Übergabe, Bezahlung der Pause als Einstellung der Kalkulation

- **Übergabe:** `abdeckungsStunden` und `zeilen[].einsatz` sind Arbeitsstunden ohne Pause. Neu sind `pause` (`regel`: gemeinsam
  oder versetzt, `minutenJeSchicht`, `schichtzeit` = Arbeitszeit je Schicht ohne Pause) und je Zeile `pausenStunden` und
  `anwesenheitsStunden` je Jahr (Arbeit + Pause = Anwesenheit). Dateien ohne diese Felder bleiben lesbar.
- **Übernahme:** Die Pausenstunden stehen fest aus der Übergabe an der Funktion (`personal[].pausenStunden`, wie die
  Arbeitszeit je Kopf der Formatversion 1, ohne Übersteuerung). Die Pausenregelung der Planung ist am Stand der Übernahme
  vermerkt (`quellen.prozesszeitentool.pause`). Ein Hinweis nennt die Pause der Planung, die Pausenstunden und ihre Behandlung.
- **Entscheidung:** Unter *Kalender, Lohn & Schicht* steht die Auswahl „Pause“ (`lohn.pause`): unbezahlt (ohne Angabe),
  bezahlt mit Schichtzuschlag, bezahlt ohne Schichtzuschlag. Sie gilt für alle Funktionen, deren Bedarf aus den
  Personenstunden des Prozesszeitentools rechnet (Bedarf `stunden` aus der Übergabe ohne Tarif) und die Pausenstunden tragen.
- **Köpfe:** Brutto-FTE = Arbeitsstunden ÷ produktive Stunden je Kopf, unabhängig von der Bezahlung der Pause. Ob die Pause
  bezahlt wird, ändert nicht, wie viele Menschen die Arbeit brauchen. „Stunden je Tag“ im Kalender ist deshalb die Arbeitszeit
  ohne Pause, wie die Arbeitszeit je Schicht im Prozesszeitentool; weichen beide ab, meldet die Übernahme das.
- **Kosten bei bezahlter Pause:** Kosten = AG-Lohn × produktive Stunden × Brutto-FTE × Monate/12 × (1 + Pausenstunden ÷
  Arbeitsstunden), also AG-Lohn × (Arbeit + Pause). Die Lohnkette gilt je bezahlter Stunde; der Stundensatz der Funktion je
  Arbeitsstunde (Preis nach Stundensatz, Spitze über befristete Einstellung und Überstunden) trägt denselben Faktor.
- **Schichtzuschlag:** Der Satz aus der Zeitstruktur gilt für die Arbeitsstunden. Mit Schichtzuschlag in der Pause bleibt der
  Satz je bezahlter Stunde; ohne ihn sinkt er auf den Anteil der Arbeit an der bezahlten Zeit, die Summe des Zuschlags bleibt
  wie bei unbezahlter Pause. Der steuer- und beitragsfreie Teil (§ 3b EStG, Nr. 23) gilt in beiden Fällen nur für die
  Arbeitsstunden: Begünstigt ist der Zuschlag für tatsächlich geleistete Arbeit. Das ist die vorsichtige Annahme; sie ist je
  Tarif mit der Lohnabrechnung zu klären.
- **Nicht betroffen:** Funktionen mit Bedarf von Hand (Brutto, Netto, eigene Einsatzstunden), Funktionen der Formatversion 1
  (Brutto-FTE und Arbeitszeit kommen dort fertig aus dem Prozesszeitentool), Fremdpersonal (der Stundensatz des Dienstleisters
  regelt die Pause) und der Excel-Modus.
- **Verworfen:** Die bezahlte Pause in die Einsatzstunden zu rechnen (Brutto-FTE = Anwesenheit ÷ produktive Stunden). Dann
  hinge die Zahl der Köpfe an der Bezahlung, und „Stunden je Tag“ müsste je nach Einstellung mit oder ohne Pause gepflegt
  werden.
- **Folge:** Neue Felder `lohn.pause`, `personal[].pausenStunden`, `quellen.prozesszeitentool.pause`; Ergebnis je Funktion und
  Jahr `pausenQuote`. Der Rechenbaustein `src/pzt/abdeckung.js` ist auf dem Stand des Prozesszeitentools 2.18.
- **Absicherung:** `test/uebernahme-ohne-tarif-test.js` (Beispiel `test/daten/pzt-uebergabe-beispiel-pause.json`: dieselbe
  Planung mit 30 Minuten gemeinsamer Pause; unbezahlt, bezahlt mit und ohne Zuschlag, beschädigte Angaben),
  `test/ui-test.js` (Dialog der Übernahme, Auswahl, Rechenweg der Funktion).

## T. Blaue Gestaltung (20.12.2026)

Anlass: Die Werkzeuge der Kontraktlogistik bekommen eine gemeinsame Gestaltung. Das Kalkulationstool folgt ihr; Rechnung,
Dateiformate und Übergaben bleiben unverändert.

### 59 Gemeinsame blaue Gestaltung der Werkzeuge, ohne Marke

- **Fläche und Schrift:** blaue Grundfläche `#27348A`, weiße Schrift, Karten etwas heller. Ein Farbschema, auch bei dunklem
  Systemschema; kein Hell/Dunkel-Umschalter. Schriftfolge `Arial, Helvetica, sans-serif`. Kein Logo, kein Firmenname.
- **Orange sparsam:** der Speichern-Knopf (höchstens ein oranger Knopf je Bildschirm; im Dialog die Bestätigung), aktive
  Navigation und Reiter (Strich), Tastaturfokus (2 px), die Warnform „Zu prüfen“ (Raute, Pille) und im Diagramm die
  Bezugslinie. Abweichungen vom Standard oder Vorjahr sind fett mit Eckmarke, nicht mehr orange.
- **Zustände ohne Farbwort:** Angezeigt wird „Fehler“, „Zu prüfen“ und „In Ordnung“ statt „Rot“, „Gelb“, „Grün“. Jeder Zustand
  hat eine eigene Form (Fehler gefüllt mit ×, Zu prüfen Raute mit !, Hinweis Umriss, In Ordnung ✓, offen gestrichelt), nicht nur
  eine Farbe. Intern bleiben die Werte `rot`, `gelb`, `gruen` in Dateien, Übergaben und Klassen.
- **Hinweise:** Tooltips im weißen Kasten mit schwarzer Schrift (`src/app/02c-titeltipp.js`); die Texte stehen weiter als
  `title` im Markup und werden zu `data-tip`.
- **Diagramme:** Reihenfarben (Cyan, Gelb, Rosa, Grün, Violett) nur in Diagrammen; Zuschlagszonen im Schichtraster als Muster.
- **Tabellen:** Zellen brechen nicht um. Lange Namen und Texte werden mit … gekürzt (in schmaler Ansicht ab 130 px), der volle
  Text steht im Hinweis. Spaltenköpfe höchstens zweizeilig an Wortgrenzen, ohne Silbentrennung, sonst ein Kürzel mit Tooltip
  (z. B. „AfA“, „WE-Tage“).
- **Druck:** auf weißem Papier mit dunkler Schrift; Kopf, Seitenleiste und Bedienelemente entfallen.
- **Absicherung:** `test/gestaltung-test.js` (Grundfläche bei hellem und dunklem Systemschema, kein Logo und kein Firmenname,
  Schriftfolge, Tooltip, Statuswörter, gekürzte Zellen, Druck), Teil von `npm run test:ui`. Kontrast der Schrift mindestens 4,5:1.

### 60 Investitionen: Nutzungsdauer, Verwertung und Zinsen auf gebundenes Kapital

- **Entscheidung (23.12.2026, E8, CAP-E01 bis E06):** Die Nutzungsdauer in Monaten ist ein eigenes Feld. Drei Fälle nach dem Einsatz:
  - **Weiterverwendung:** Der Vertrag trägt Anschaffungswert ÷ Nutzungsdauer × Monate im Einsatz.
  - **Verkauf oder Rücknahme:** Anschaffungswert − Nettoerlös, verteilt über den Einsatz. Der Erlös bleibt bis dahin gebunden.
  - **Keine Weiterverwendung:** Der Vertrag trägt den ganzen Wert.
- **Zinsen:** gebundenes Kapital × Jahreszins ÷ 12, je Monat auf den Mittelwert aus Anfangs- und Endbestand; angebrochene Monate anteilig.
  Der Zins ist ein nominaler Jahreszins. Die Annuität gilt nur noch im Excel-Modus.
- **Ältere Dateien:** ohne Nutzungsdauer verteilt sich der Wert wie bisher auf die Jahre im Vertrag; mit Restwert gilt „Verkauf“.
- **Beleg:** 60.000 €, 48 Monate Vertrag, 72 Monate Nutzung, 6 %: 49.600 € bei Weiterverwendung (40.000 € Wertverzehr, 9.600 €
  Zinsen); über den Vertrag verteilt mit Annuität waren es 67.637 €. Alle Sollwerte in `test/ergebnisrechnung-test.js`.

### 61 Bezug laufender Kosten: je Monat, je Jahr oder einmalig

- **Entscheidung (23.12.2026, OPEX-E01):** Jede Position nennt ihren Bezug am Feld. Je Monat: Preis × Menge × Monate (Standard, wie bisher).
  Je Jahr: Preis × Jahresmenge, angebrochene Jahre anteilig. Einmalig: Preis × Menge im genannten Jahr, ohne Vorlauf vor SOP.
- **Grund:** Eine Jahresmenge ergab bisher das Zwölffache.
- **Nicht umgesetzt:** eine einheitliche Kostenposition ohne Trennung von Investition und Betrieb (OPEX-E02) ist zurückgestellt (E9).

### 62 Saisonprofil und Werte aus dem Prozesszeitentool

- **Entscheidung (23.12.2026):** Ein Saisonprofil am Preisbaustein wirkt nicht auf Funktionen, deren FTE oder Stunden aus dem Prozesszeitentool kommen;
  die Planung dort gilt als vollständig, wie beim Anlauf. Wer dort ohne Monatsmengen plant, schaltet es unter „Saisonspitzen“ ein.
  Beide Fälle meldet die Kalkulation.

### 63 Projektkopf vom Leitstand, gemeinsame Dateinamen, maßgeblicher Stand

- **Entscheidung (23.12.2026, ALLE-6, ALLE-7, LS-7):** Projekt, Kunde, Standort und Nummer kommen mit den Vorgaben des Leitstands und sind dann
  gesperrt. „Lösen“ gibt sie frei (`kopf.frei`), „Wieder vom Leitstand“ setzt sie zurück. Die Laufzeit bleibt eine Eingabe der Kalkulation.
- **Projektkennung:** `kopf.kennung` kommt vom Leitstand und geht mit in `kalk-ergebnis`. Gehört eine Übergabe zu einer anderen Kennung, steht das
  als erster Hinweis im Dialog.
- **Dateinamen:** `Kunde_Standort_Projekt_Kalkulation_Inhalt_JJJJ-MM-TT-hhmm`. Alte Namen bleiben lesbar, erkannt wird am Inhalt.
- **Maßgeblicher Stand:** Die Projektmappe bietet den Stand an, den der Leitstand festlegt, sonst den neuesten.

### 64 Weiße Arbeitsfläche

Aus dem Live-Test: Die Oberfläche war fast ganz blau. Ersetzt in Nr. 59 den Punkt *Fläche und Schrift* und die Rolle von Orange.

- **Fläche:** Kopf, Seitenleiste und Fußzeile bleiben blau `#27348A` mit weißer Schrift. Arbeitsfläche, Karten, Kennzahlen, Dialoge und Menüs
  sind weiß mit dunkler Schrift `#1B1F24`. Technik: Die Leisten setzen dieselben Farbnamen auf ihre Werte für blauen Grund.
- **Blau trägt die Bedienung:** Überschriften, Tabellenkopf, gedrückte und betonte Knöpfe, Fokus. Orange bleibt für aktive Navigation und
  Reiter, die gewählte Zeile, Speichern im Kopf und „Zu prüfen“. Als Schrift und Linie auf Weiß gilt Dunkelorange `#8A5200`.
- **Zustände:** Fehler rot gefüllt mit ×, in den blauen Leisten weiß gefüllt. Die übrigen Formen bleiben.
- **Absicherung:** `test/gestaltung-test.js`; Schriftkontrast mindestens 4,5:1 in allen Ansichten.

### 65 Prüfungen abhaken und geführter Ablauf

Aus dem Live-Test: Prüfungen ließen sich nicht als geklärt vermerken, und der Weg zwischen den Werkzeugen war nicht geführt.

- **Abhaken:** „Zu prüfen“ und „Zur Kenntnis“ mit Grund und Kürzel, einzeln oder als Gruppe (ab drei gleichen). Der Vermerk gilt für genau
  diesen Text am selben Eintrag; ändern sich Werte, ist die Prüfung wieder offen. Ablage: `pruefvermerke` in der Projektakte.
- **Nicht abhakbar:** Fehler, die Freigabestufe (sie braucht eine zweite Person) und fehlende Begründungen (sie gehören ans Feld).
- **Ohne Wirkung auf die Rechnung:** Die Vermerke gehören nicht zu den Eingaben; Prüfsumme und Freigabe eines Stands bleiben gültig.
- **Ablauf:** Beim Zurückkehren in das Fenster wird die Projektmappe nachgelesen. *Alles Neue übernehmen* zeigt die Übernahmen nacheinander,
  jede mit ihren Änderungen. Die Startseite nennt neue Stände zuerst; letzter Meilenstein ist das Ergebnis im Leitstand.
- **Technik:** `src/pzt/pruefvermerke.js` (Kopie), `src/app/09h-abhaken.js`, `src/app/09i-ablauf.js`, `test/mappe-ui-test.js`.

### 66 Gleiche Bedienung wie im Prozesszeitentool

Aus dem Live-Test: Löschen ging nur im Detail, Duplizieren gar nicht, und Menüs und Knöpfe waren je Werkzeug anders.

- **Zeilenknöpfe ↑ ↓ ⧉ ✕** in Preisbausteinen, Personal, Overhead, Investitionen und Monatspositionen. Auf der Zeile: Alt+↑/↓
  verschiebt, Strg+D dupliziert, Entf entfernt. In einem Feld gelten die Tasten des Felds; im Detail blättert Alt+↑/↓ wie bisher.
- **Kopie:** direkt unter dem Original, mit seiner Verteilung, aber ohne Verknüpfung zu den Planungswerkzeugen. Eine Übernahme gleicht
  weiter nur das Original ab. Ein kopierter Preisbaustein trägt noch keine Kosten, sonst würden sie doppelt verteilt.
- **Entfernen** fragt nur bei Preisbausteinen nach (sie nehmen Anteile der Verteilung mit); sonst genügt Rückgängig.
- **Datei-Menü** mit zweiter Ebene: *Importieren* und *Exportieren*. Der eigene Knopf „Export“ entfällt.
- **Technik:** `src/app/07b-zeilen.js`, `src/app/03g-menue.js`, `test/bedienung-test.js`; `tools/pzt-sync.js` gleicht auch das Datumsfeld ab.

### 67 Stunden je Zeitart aus der Übergabe

Aus der Mängelliste: Die Übergabe nannte die Stunden nur je Schichtblock; Nacht, Sonntag und Feiertag waren in der Datei nicht zu sehen.

- **Übergabe:** je Zeile und Jahr `zeitarten` mit acht Zeitarten (Werktag, Samstag, Sonntag, Feiertag, jeweils Tag und Nacht).
- **Übernahme:** fest an der Funktion (`personal[].zeitarten`), im Rechenweg des Jahres lesbar. Trifft die Summe die Personenstunden
  nicht, übergeht die Übernahme das Jahr und benennt es.
- **Schichtzuschlag** rechnet unverändert aus `einsatz` mit der Nachtzeit und den Sätzen des Zuschlagswerks der Kalkulation. Weicht
  dessen Nachtzeit von 22 bis 6 Uhr ab, zeigt der Rechenweg andere Nachtstunden als die Rechnung.
- **Absicherung:** `test/uebernahme-ohne-tarif-test.js`.

### 68 Angaben der Planung und gleich verteilte Kosten

- **Land und Region:** Die Übernahme merkt sich `quellen.prozesszeitentool.betrieb`. Weicht der Kalender ab, steht das unter
  „Zu prüfen“; ein Klick setzt Land, Region und die Feiertage je Jahr. Ohne Klick ändert sich nichts.
- **Stunden je Tag:** Weicht `kalender.stundenTag` von der Arbeitszeit je Schicht der Planung ab und rechnet eine Funktion ihre
  Köpfe aus den übernommenen Stunden, steht auch das unter „Zu prüfen“.
- **Gleiche Verteilung:** gemeldet ab 5 % der Selbstkosten, wenn eine Position von Hand zu gleichen Teilen auf mindestens zwei
  Preisbausteine geht. Der Vorschlag „Preisbaustein Lagerung“ steht zusätzlich als Prüfung.

### 69 Vorläufige Planungsannahmen und Feldarten

- **Annahme** ist ein Startwert des Werkzeugs, den niemand bestätigt hat (`src/annahmen.js`): Krankheit, Urlaub, Inflation, Anlauf,
  Überstundenzuschlag und -grenze, Auslastung und Betriebskosten im Regiesatz. Nur wirksame Werte zählen.
- **Bestätigung** in `annahmen` mit Wert, Person, Herkunft und Datum; sie gilt nur für diesen Wert. Ein abweichender Wert ist eine
  Eingabe und braucht keine Bestätigung. Rechentoleranzen und Konstanten sind keine Annahmen.
- **Freigabe:** Offene Annahmen sperren nicht, verlangen aber eine Entscheidung als Text (`freigabe.annahmen`).
- **Feldarten:** Pflicht (Kante links, orange solange leer), Kann, „nur Information“ (gestrichelt, eingeklappt). Die Zuordnung steht
  in `src/app/02b-feldart.js` und ändert keine Prüfung.

### 70 Zielvorgaben des Kunden (ersetzt Nr. 7)

- Budget, Preisobergrenze oder Einzelpreis mit Herkunft (`zielvorgaben`). Die Rückrechnung hält Mengen und Kosten fest und lässt die
  Umlagen dem Umsatz folgen; sie zeigt die Lücke in Umsatz, Gross Profit und EBITA, Zielpreise und Kostenziel.
- Mehrere Vorgaben: zuerst Einzelpreise und Obergrenzen, das engste Budget senkt die übrigen Preise anteilig.
- Der Angebotspreis bleibt getrennt. Wer den Zielpreis anbietet, trägt ihn als Preis von Hand mit Begründung ein; die Freigabestufe folgt.

### 71 Einmalige Kosten: Aufteilung und Vertragsende

- `verrechnung: 'kombination'` teilt in Einmalpreis (`einmalAnteil`) und Umlage; beide ergeben immer 100 %.
- Kosten am Vertragsende (`implementierung.abschluss`) fallen im letzten Projektjahr an und haben dieselben Verrechnungen.
- Die Unterdeckung bei 90, 80 und 70 % der Menge und bei der Mindestmenge steht unter *Implementierung*. Sie zählt nur den
  umgelegten Betrag. Seit Nr. 103 zeigt das Preisblatt die Unterdeckung für alle fixen Kosten.

### 72 Vorschlag der NL-Umlage

(Managementkosten der Niederlassung − direkt kalkulierter Overhead) ÷ geplanter Umsatz der Niederlassung, mindestens 0. Vorgabe für
den Abzug ist der ganze Overhead dieser Kalkulation im Jahresmittel. Der Satz gilt erst nach einem Klick.

### 73 Kapitalbindung aus Zahlungszielen

- Je Monat: offene Forderungen minus offene Verbindlichkeiten (Material, Miete, Fremdleistung), mal Zins ÷ 12. Beträge ohne Umsatzsteuer,
  Rechnung am Monatsende, Löhne sofort. Projektierung und Anlauf werden nicht zusätzlich vorfinanziert (E6).
- Zinsen stehen nur auf Wunsch im Preis (`imPreis`), ohne Gewinn und Risiko darauf; sonst meldet die Prüfung den Betrag.
- **Annahme:** Die Einzelregeln aus K03-E02 liegen nicht vor; die Rechnung ist danach abzugleichen (OFFENE-PUNKTE.md).

### 74 Lohnkostenmonitor

Eigene Ansicht unter *Direktes Personal*: Kette vom Tariflohn bis zum Verkaufssatz, alle Funktionen nebeneinander oder eine Funktion
über die Jahre, in €/h, €/Monat, €/Jahr und %. Alle Werte sind Summen des Kerns, geteilt durch Einsatzstunden, FTE und Monate; das
Laufzeitmittel ist damit gewichtet. Mehrkosten der Saisonspitze stehen als eigene Zeile. `src/plan-guv.js`.

### 75 Plan-GuV je Vertragsjahr

Umsatz, Kosten nach Kostenart, Gross Profit nach der NL-Umlage, EBITA nach HV und BU, je Jahr und Laufzeit. Zinsen und Risikozuschlag
sind nachrichtlich. Dazu die Überleitung vom kalkulierten Gewinn und vier Kontrollen; eine Abweichung ist ein Fehler.

### 76 Bezeichnungen: indirekte Personalkosten, Ziel-EBITA-Marge, Walkaway

In Ansichten, Hilfen, Meldungen und Ausgaben heißt es „Indirekte Personalkosten“ (die Menschen: „indirektes Personal“) statt „Overhead“,
„Ziel-EBITA-Marge“ statt „Zielmarge“ und „Walkaway (Preis ohne Verhandlungsaufschlag)“; in schmalen Spalten und Kacheln steht nur
„Walkaway“, die Erklärung als Hinweis. Technische Namen (`overhead`, `zielmarge`, `walkaway`) bleiben, Projektdateien laden unverändert.
Abgehakte Prüfungen hängen am Wortlaut: Meldungen mit den alten Wörtern erscheinen einmal erneut. Erklärungen am Begriff und in
Diagrammen erscheinen beim Zeigen nach 500 ms, mit Tastatur oder Klick sofort.

### 77 Staffelpreise

Ein Preisbaustein kann statt eines Preises eine Staffel tragen (`preise[].staffel`, `src/staffel.js`): **Gesamtmenge** (die erreichte Stufe gilt für die ganze Menge), **Intervall** (jede Teilmenge kostet den Preis ihrer Stufe) oder **Grundpreis und Staffel** (fester Betrag je Bezugsperiode, dazu die ganze Menge zum Preis der erreichten Stufe). Bezugsperiode ist Jahr, Monat oder Laufzeit.

- Eine Stufe gilt ab ihrer Menge einschließlich und endet, wo die nächste beginnt; die erste beginnt bei 0. Lücken und Überschneidungen kann es damit nicht geben.
- Grenzen und Grundpreis gelten je voller Periode, angebrochene Jahre und Monate zählen anteilig. Monatsmengen folgen dem Saisonprofil, ohne Profil gleichmäßig.
- Über die Laufzeit gilt bei Gesamtmenge und Grundpreis die am Ende erreichte Stufe für alle Jahre; beim Intervall zählt die Menge fortlaufend.
- Der Preis je Jahr ist der ungerundete Durchschnitt, damit Preis × Menge genau die Rechnung an den Kunden ergibt. Gleitklausel und Kundenformel schreiben Stufenpreise und Grundpreis fort. Ein Grundpreis in einem Jahr ganz ohne Menge zählt nicht zum Umsatz; „Zu prüfen“ weist darauf hin.
- Eine Staffel schließt Preis von Hand und Bezug aus, steht mit eigener Zeile in der Überleitung und verlangt eine Begründung. Risiko und Szenarien rechnen andere Mengen mit derselben Staffel. Der Excel-Modus kennt keine Staffel.
- Die bisherigen Mengenbänder bleiben: Sie zeigen den kostendeckenden Preis je Mengenbereich und sind keine Preisvereinbarung.

Geprüft knapp unter, auf und über jeder Grenze mit von Hand gerechneten Sollwerten (`test/preis-test.js`). Unabhängige Referenzfälle stehen aus.

### 78 Rundung

`preise[].rundung` rundet immer auf oder immer ab, ohne Angabe kaufmännisch. *Preisvorschläge* zeigt je Preisbaustein die zulässigen Rundungen mit Wirkung auf Umsatz und Gross Profit; zulässig sind höchstens die Nachkommastellen des Kunden und nur Preise bis zu seiner Obergrenze. Preise von Hand und Staffelpreise werden nicht still gerundet: Haben sie mehr Stellen als vorgegeben, bietet „Zu prüfen“ das Runden an.

### 79 Preisvorschläge

Vorschläge ändern nichts, bis der Anwender einen übernimmt (`src/preisvorschlag.js`). Alle Vorschläge nutzen dieselbe Umsatzrechnung.

- **Preisstruktur:** Ziel ist der kalkulierte Umsatz, höchstens das Budget des Kunden. Einzelpreise des Kunden, Preise von Hand und Staffeln bleiben, Obergrenzen gelten; was fehlt, tragen die übrigen Preise im Verhältnis ihres Umsatzes. Ein nicht erreichbares Ziel und eine verletzte Mindest-GP-Marge werden benannt.
- **Jahrespreise:** dieselbe Kalkulation mit jeder Preisregel und der GP-Marge je Jahr.
- **Staffeln:** je Art eine Staffel, die ab der genannten Menge die Kosten mit Zuschlägen deckt, auch direkt hinter einer Sprungstelle. Ausnahme „je Intervall“: Dort lässt sich ein Kostensprung in einer höheren Stufe nicht immer decken, weil ihr Preis nur für die Menge dieser Stufe gilt. Preise steigen mit der Menge nie; dafür trägt die Stufe davor den höheren Preis. Gezeigt wird die Wirkung bei 80 bis 120 % der Planmenge.

### 80 Berechnungsart der Positionen

Zu „je Monat“, „je Jahr“ und „einmalig“ (Nr. 61) kommen vier Berechnungsarten (`positionen[].bezug`): **je Leistungseinheit** (Verbrauch × Planmenge eines Preisbausteins), **je Einsatzstunde** (Verbrauch × Einsatzstunden einer Funktion), **je Ereignis** (Anzahl im Projektjahr, nicht gekürzt) und **pauschal** (ein Betrag über den Vertrag, nach Monaten verteilt). Bei den ersten beiden ist die Bezugsgröße Pflicht; ohne sie rechnet das Werkzeug nicht. Unter den Kosten steht je Jahr Bezugsmenge × Verbrauch.

Verbrauch je Leistungseinheit folgt in Risiko und Szenarien der Menge seines Preisbausteins und gilt als variabel; ohne Verteilung geht er ganz auf diesen Preisbaustein. Vor SOP laufen nur Positionen je Monat und je Jahr an.

### 81 Abrechnung des Fremdpersonals

Das Prozesszeitentool liefert geplante Einsatzstunden. Eine Vereinbarung (`personal[].abrechnung`) macht daraus abrechenbare Stunden: Dauer und vergütete Pause je Einsatz, aufgerundet auf die Abrechnungseinheit, mindestens die Mindestbuchung; über das Jahr mindestens die Mindestabnahme, in angebrochenen Jahren anteilig. Beide Stunden stehen nebeneinander. Zeitzuschläge gelten auf die Stunden je Zeitart; treffen mehrere zusammen, gilt der höhere. Fehlen die Zeitarten, meldet das „Zu prüfen“. Die Mindestabnahme bleibt auch bei kleinerer Menge zu zahlen. Ohne Vereinbarung wie bisher Einsatzstunden × Satz.

### 82 Indirektes Personal

- Zulagen ohne Beitrag (`overhead[].zulageFrei`) kommen ohne Sozialversicherung dazu.
- Abwesenheit kostet nur zusätzlich, wenn die Funktion vertreten wird (`overhead[].vertreten`): Aufschlag = Arbeitstage ÷ Anwesenheitstage − 1. Vorgabe: nicht vertreten, also wie bisher.
- Ganz auf einen Preisbaustein ist direkt zugeordnet. Auf mehrere verteilt braucht der Schlüssel eine Begründung (`verteilung[].begruendung`). Neuer Schlüssel: betreute Stunden des direkten Personals.
- Steht dieselbe Funktion im direkten und im indirekten Personal, weist „Zu prüfen“ auf mögliche Doppelzählung hin.

### 83 Maßnahmen

Eine Maßnahme (`massnahmen[]`) hat Funktion, Ausgangswert, Beginn, Minderung, Einmalkosten und Beleg. Die Minderungen an einer Funktion zählen zusammen. **Angesetzt** wird nur, was Kosten senkt: beim eigenen Personal ganze Stufen (Vorgabe eine Stelle), beim Fremdpersonal Stunden, nie unter die Mindestbesetzung. Der rechnerische Wert steht daneben.

Steckt die Wirkung schon in der Planung des Prozesszeitentools, wird sie gezeigt und nicht noch einmal abgezogen. Weicht der Bedarf ohne Maßnahme später vom festgehaltenen Ausgangswert ab, fragt „Zu prüfen“, ob die neue Planung sie bereits enthält. Einmalkosten fallen im Jahr des Beginns an und werden nach Einzelkosten verteilt. Ohne Beleg ist die Wirkung eine vorläufige Annahme.

### 84 Preisindizes je Kostenart

Ein Index (`indizes[]`) nennt Quelle, Bezugsjahr, Veränderung je Jahr und Freigabe. `indexZuordnung` ordnet ihn Kostenarten zu, `positionen[].index` einer einzelnen Position. Er ersetzt dort Lohn- und Gehaltssteigerung oder Inflation. Vorrang haben eigene Steigerungen einer Lohngruppe und eigene Sätze des Dienstleisters. Fehlende Jahre gelten wie das Jahr davor. Die Preisanpassung gegenüber dem Kunden folgt weiter der Preisregel. Ein verwendeter Index ohne Freigabe ist „Zu prüfen“. Die Risikoparameter für Tarif und Inflation verschieben auch die Indizes.

### 85 Beitragsregelwerk der Sozialversicherung

`lohn.beitraege` gilt für ein Land und eine Gesellschaft: Bestandteile mit Arbeitgebersatz, Beitragsbemessungsgrenze je Jahr und Geltung für steuerfreie Zuschläge, dazu Quelle und Gültigkeit. Mit Bestandteilen ersetzt ihre Summe `svAG` und `uvAG`; ohne sie gilt der Pauschalsatz und heißt „Grobannahme“.

Umfang: Die Grenzen wirken auf Jahresgehälter des indirekten Personals; Stundenlöhne rechnen mit der Summe der Sätze. Nicht enthalten sind Zusatzbeiträge einzelner Kassen, der Übergangsbereich und Umlagen mit Erstattung. Das Werkzeug liefert keine Sätze mit, die Werte trägt die Gesellschaft ein.

### 86 Werteregister

Zentrale Werte (die Felder der Stammdaten) tragen einen Nachweis mit Quelle, Prüfer, Datum und Gültigkeit (`werteregister`, `src/werteregister.js`). Nach einem Jahr, nach Ablauf und nach jeder Änderung des Werts ist er neu zu prüfen.

Die KI-Vorlage fragt nur öffentlich belegbare Werte ab und enthält keine Daten von Projekt, Kunde oder Gesellschaft; Zuschläge und Umlagen fragt sie nicht ab. Das Werkzeug ruft selbst keinen Dienst auf: Der Text wird kopiert, die Antwort eingefügt und geprüft. Vorschläge ohne Quelle oder mit unplausiblem Wert werden verworfen. Ein Vorschlag wirkt erst nach Freigabe mit Namen; der alte Wert bleibt gespeichert.

### 87 Schnelle Eingabe und fehlende Angaben

Was die Eingabe schneller macht, ohne Genauigkeit zu kosten, wird gebaut (Regeln: `docs/OBERFLAECHE.md`, *Eingabefelder*). Einheiten sind nie nötig; eine passende Einheit wird überlesen, eine andere abgelehnt und nie umgerechnet. Datum in Kurzform („1.4.28“); ein unmögliches Datum lässt den alten Wert stehen. Tab überspringt Erklärungen, `F1` zeigt sie.

Fehlt eine Angabe in der Übergabe des Lagerplaners (`investitionenFehlen`, `ffz[].anzahlFehlt`), ist das nicht 0: Bestehende Einträge bleiben mit ihrem Wert, der Stand vermerkt die Lücke (`quellen.lagerplaner.fehlt`), und die Prüfungen nennen sie als „Zu prüfen“. Eine 0 ohne Kennzeichen gilt weiter als Angabe.

### 88 Übernommene Planung im Ergebnis (`kalk-ergebnis.planung`)

Lagerplaner, Prozesszeitentool und Kalkulation müssen zusammenpassen; der Leitstand zeigt das in einer Übersicht je Datei und Angabe. Dafür nennt das freigegebene Ergebnis, womit die Kalkulation rechnet: Fläche und Investition der Einträge aus dem Lagerplaner (Menge und Preis der Kalkulation, ohne Flurförderzeuge und Nebenkosten) und die höchste Anzahl je Fahrzeugtyp. Bisher verglich der Leitstand die Investition mit Kauf, geringwertigen Gütern und Leasing zusammen; ein großer Leasingbetrag verdeckte fehlende Regale. Das Feld ist optional, die Formatversion bleibt 1. Eine eigene Eingabe der Kalkulation bleibt führend; der Leitstand meldet nur den Unterschied.

Absicherung: `test/ergebnis-test.js`.

### 89 Lagergeld nach Mittelbestand

Der Preisbaustein Lagerung (`lp-lagerung`, Abschnitt K) rechnet mit dem Mittelbestand × Monate, nicht mehr mit den Stellplätzen (Festlegung des Auftraggebers, 24.12.2026). Bezahlt wird, was im Mittel belegt ist; die Kosten der freien Plätze stecken im Preis. Fläche und Regale bleiben auf den Höchstbestand ausgelegt.

Mittelbestand = `lager.bestand ÷ lager.spitzenfaktorBestand` des Lagerplaners, vermerkt als `quellen.lagerplaner.lager.bestandMittel`. Ohne Spitzenfaktor zählt der Bestand, die Oberfläche sagt das dazu. Bestehende Bausteine mit den Stellplätzen als Menge ändern sich nicht von selbst; die Verteilung bietet die Umstellung an. Zahlt der Kunde eine feste Kapazität, wird die Menge von Hand gesetzt.

Absicherung: `test/lager-test.js`, `test/lagergeld-ui-test.js`.

### 90 Je Kilometer für Diesel und Maut

- **Entscheidung (25.12.2026):** Neue Berechnungsart `kilometer`: Preis × Verbrauch je Kilometer × Kilometer im Jahr. Diesel: Preis je Liter, Menge 0,3 (30 l auf 100 km). Maut: Satz je Kilometer, Menge 1 oder der mautpflichtige Anteil.
- **Quelle:** Block `fahrten` der Übergabe des Prozesszeitentools (Fahrten und Kilometer je Verbindung und Jahr), gespeichert unter `fahrten`. Jede Übernahme mit dem Block ersetzt die Verbindungen; eine ältere Übergabe ohne ihn lässt sie stehen. Die Kilometer gelten für das Jahr, wie sie geliefert sind; angebrochene Jahre sind dort schon anteilig.
- **Auswahl:** Die Liste der Berechnungsarten ist lang genug. „je Kilometer“ steht deshalb nur bei Positionen, die nach ihrer Bezeichnung zum Fahren gehören (Diesel, Maut, AdBlue, Lkw, Shuttle …), und nur, wenn es Kilometer gibt; dann oben. Die Verbindung ist erst ab zweien zu wählen, ohne Wahl zählen alle.
- **Verteilung:** Vorschlag nach dem Preisbaustein der Verbindung, bei mehreren nach Kilometern je Einheit. Er zieht bei erneuter Übernahme nach, eine Verteilung von Hand bleibt.
- **Nicht umgesetzt:** Kosten je Fahrt (etwa Fähre). Die Fahrten je Jahr liegen in der Projektakte, eine eigene Berechnungsart würde die Auswahl verlängern.

Gerechnet in `src/kilometer.js`. Absicherung: `test/kilometer-test.js`, `test/kosten-ui-test.js`.

### 91 Fixanteil neben Treibern

- **Entscheidung (30.12.2026):** Hat eine Kostenposition Treiber und einen gesetzten Fixanteil, bleibt der fixe Teil bei anderer Menge stehen; nur der Rest folgt dem Treibervolumen. Vorher blieb der Fixanteil neben Treibern ohne Wirkung.
- **Folge:** Kipppunkte, Tornado, Simulation, Bandpreise, Staffeln und Selbstkosten bei Mindestmenge ändern sich. Preise und EBITA bei Planmenge bleiben gleich.
- **Mindestbesetzung:** siehe Nr. 93.

Gerechnet in `treiberFaktor`. Absicherung: `test/optionen-test.js`.

### 92 Optionen getrennt vom Angebot

- **Entscheidung (30.12.2026):** Kosten, die Optionen zugeordnet sind, zählen wie ihr Umsatz nicht zum Angebot. Umsatz, Selbstkosten, Umlagen und EBITA je Option stehen getrennt daneben (`ueberleitung.optionen`), auch das Risiko rechnet ohne sie.
- **Verworfen:** nur den Umsatz auszunehmen. Die Marge des Angebots trug dann Kosten ohne Erlös.
- **Folge:** Selbstkosten, EBITA, GP und Marge von Angeboten mit Optionen ändern sich, in Überleitung, Plan-GuV, Varianten und Kipppunkten gleich. Kostenansichten je Position und die FTE nennen weiter alles Geplante.
- **Kosten ohne Abruf:** Teilt sich eine Position auf Angebot und Option auf, bleibt ein Teil der Optionskosten auch ohne Abruf (ganze Stufen, fixe Teile). Der Betrag steht als Hinweis; er ist nicht im EBITA des Angebots.
- **Unverändert:** Optionszeitraum über das Vertragsende (Nr. 27), Abrufpositionen, unverbindliche Mengen, Excel-Modus.

Gerechnet in `optionsKosten` und `optionsErgebnis`. Absicherung: `test/optionen-test.js`.

### 93 Mindestbesetzung aus dem Prozesszeitentool

- **Entscheidung (30.12.2026):** Die Übergabe nennt je Zeile und Jahr die Stunden der Mindestbesetzung (`mindestbesetzungStunden`). Bei weniger Menge fallen die Personalkosten nicht unter diesen Anteil. Ein Mindestwert in der Verteilung (`verteilung.mindest`) geht vor.
- **Wirkung:** Kipppunkte, Tornado, Simulation, Bandpreise, Staffeln und die Aufteilung in fixe und variable Kosten. Preise und EBITA bei Planmenge bleiben gleich.
- **Altbestand:** Ohne neue Übernahme aus dem Prozesszeitentool rechnet ein Projekt wie bisher.
- **Grenze:** Die Leitung über die Spanne zählt nicht als Mindestbesetzung.

Gerechnet in `mindestJeJahr` und `volumenFaktor`. Absicherung: `test/optionen-test.js`, `test/uebernahme-ohne-tarif-test.js`.

### 94 Pauschalen nur auf Jahre mit Menge

- **Entscheidung (30.12.2026):** Die Berechnungsart „pauschal“ verteilt den Betrag nach Monaten nur auf Jahre mit Menge über 0. Vorher zählten auch Jahre ohne Menge mit, ihr Anteil entfiel ohne Meldung.
- **Folge:** Kosten steigen in Projekten, deren Pauschale nicht in jedem Jahr eine Menge hat. Mit Menge in allen Jahren bleibt alles gleich.

Gerechnet in `pauschalFaktor`. Absicherung: `test/kosten-test.js`.

### 95 Preisuntergrenze ohne Risikozuschlag

- **Entscheidung (30.12.2026):** Die Preisuntergrenze der Simulation deckt Selbstkosten, Umlagen und Gewinn. Der Risikozuschlag zählt nicht mit, denn eingetretenes Risiko steckt schon in den Kosten des Laufs (Nr. 6); vorher zählte es doppelt.
- **Umfang:** kalkulierte und von Hand gesetzte Preise. Ändert sich ein Preis je Jahr, zählt das Mittel über die Laufzeit.
- **Folge:** Die Untergrenze sinkt um den Risikozuschlag, der Spielraum steigt.

Gerechnet in `src/monte-carlo.js`. Absicherung: `test/erweiterungen-test.js`.

### 96 Zielmarge und Rundung der Preise

- **Entscheidung (30.12.2026):** Die Zielmarge gilt als gehalten, wenn höchstens 0,05 Prozentpunkte fehlen. So viel macht die Rundung der Preise auf Cent aus; vorher hieß ein rein kalkuliertes Angebot „unterschritten“. Der Excel-Modus vergleicht genau.
- **Anzeige:** Ziel der Gesellschaft und Risikozuschlag stehen getrennt („6,0 % + 2,0 % Risiko“), verglichen wird mit der Summe.

Gerechnet in `haeltZiel`. Absicherung: `test/abgabe-test.js`.

### 97 Freigabestufe „Zu prüfen“

- **Entscheidung (30.12.2026):** Liegt ein Preis unter der Preisuntergrenze der letzten Simulation oder ein Stand in der Projektmappe ist noch nicht übernommen, heißt die Stufe „Zu prüfen“ statt „regulär“. Die Freigabe verlangt eine Begründung, gesperrt wird nichts. Die Stufen Vertriebsleitung und Geschäftsführung bleiben und nennen den Punkt mit.
- **Begründung:** Abhaken der Prüfung mit Grund und Kürzel, beim Freigeben des Ergebnisses im selben Dialog, bei einem eingefrorenen Stand im Feld „Begründung“.
- **Speicher:** Die Preisuntergrenze steht unter `preisuntergrenze` in der Projektakte und zählt nicht zu den Eingaben. Verglichen wird mit den aktuellen Preisen; nach geänderten Kosten gilt sie bis zur nächsten Simulation weiter.
- **Grenze:** Ohne Simulation und ohne verbundene Projektmappe gibt es keinen Befund. Die Schwelle für den Preis hat Nr. 101 geändert.

Umgesetzt in `src/app/09k-freigabe.js`, `src/varianten.js`. Absicherung: `test/abgabe-test.js`, `test/ui-test.js`, `test/mappe-ui-test.js`.

### 98 Lesbare Änderungen und gemeinsame Begründung

- **Entscheidung (30.12.2026):** Der Vergleich der Angebotsrunden und mit dem Basisstand zeigt nur fachliche Änderungen: ohne Verwaltungsfelder und Rechenreste, mit den Bezeichnungen der Oberfläche, Jahre eines Felds in einer Zeile. Rechenreste sind Abweichungen unter einem Hunderttausendstel, wenn einer der Werte mehr als sechs Nachkommastellen hat.
- **Übersteuerungen:** Dasselbe Feld an drei oder mehr Einträgen ist eine Prüfung und lässt sich mit einem Grund für alle begründen.

Gerechnet in `V.fachlich`. Absicherung: `test/abgabe-test.js`, `test/e2e-test.js`, `test/mappe-ui-test.js`.

### 99 Verbindung zur Projektmappe und Projektvergleich

- **Entscheidung (30.12.2026):** Ohne verbundene Projektmappe steht an einer übernommenen Quelle „nicht verbunden“, denn ob es einen neueren Stand gibt, ist dann unbekannt.
- **Anderes Projekt:** Fehlt auf einer Seite die Projektkennung, entscheidet die Projektnummer, ohne Nummer der Kunde. Der Hinweis steht oben im Dialog vor dem Übernehmen; er sperrt nicht.
- **Neue Kalkulation:** „Übergabe wählen“ bietet zuerst die Stände der verbundenen Mappe an, die Datei bleibt als zweiter Weg.

Absicherung: `test/uebernahme-leitstand-test.js`, `test/mappe-ui-test.js`.

### 100 Funktion mit neuem Schichtmodell

- **Entscheidung (30.12.2026):** Bekommt eine Funktion im Prozesszeitentool ein anderes Schichtmodell, bleibt ihr Eintrag in der Kalkulation bestehen: Lohngruppe, Zulagen und Kennung bleiben, der Hinweis nennt das neue Schichtmodell. Bisher entfernte die Übernahme den Eintrag und legte ihn ohne Lohngruppe neu an; der Lohn dieser Köpfe fehlte dann.
- **Nur eindeutig:** Das gilt bei genau einer entfallenen und einer neuen Zeile derselben Funktion. Teilt sich eine Funktion auf mehrere Schichtmodelle, ordnet der Nutzer im Dialog zu.
- **Jahre ohne Stunden:** Hat eine Funktion in einem Jahr keine Personenstunden, ist ihr Schichtzuschlag dort 0. Die Meldung „wie Vorjahr übernommen“ entfällt.

Absicherung: `test/uebernahme-ohne-tarif-test.js`.

### 101 „Zu prüfen“ erst unter den Selbstkosten

- **Entscheidung (30.12.2026):** Ein Preis löst „Zu prüfen“ aus, wenn er unter den Selbstkosten liegt, die die Simulation mit der gewählten Sicherheit (Vorgabe 90 %) einhält. Bisher galt die Preisuntergrenze mit Umlagen und Gewinn; sie traf in neun Kalkulationen 182 von 194 Preisen und sagte damit nichts mehr aus. Unter den Selbstkosten liegen 3.
- **Risikosatz:** Reicht er für die Sicherheit nicht, steht das einmal je Projekt unter „Zu prüfen“ und nennt den nötigen Satz. Die Freigabestufe ändert sich dadurch nicht. Liegt ein Vorschlag der Simulation vor, gilt die Meldung nach Nr. 31.
- **Alte Dateien:** Ohne gespeicherte Selbstkosten gibt es bis zur nächsten Simulation keinen Befund zum Preis.

Umgesetzt in `src/app/09k-freigabe.js`. Absicherung: `test/ui-test.js`.

### 102 Abrechnung nach Ist-Kosten

- **Entscheidung (30.12.2026):** Kosten mit „Kosten + Handling“ tragen im Risikoteil weiter Kostenrisiko. Nur wenn der Haken „Abrechnung nach Ist-Kosten“ gesetzt ist, zahlt der Kunde die Kosten des Laufs mit Handling. Der Haken gilt je Kostenblock oder Kostenposition, dort, wo das Handling steht.
- **Rechnung:** Ausgleich je Preisbaustein = Ist-Umsatz dieser Kosten im Lauf − geplanter Ist-Umsatz × Umsatz im Lauf ÷ Umsatz im Plan. Bei Planwerten ist er null, auch bei einem Preis von Hand. Angebotspreis und Überleitung ändern sich nicht.
- **Grenze:** Beträge aus Ereignissen gelten nicht als erstattet.

Umgesetzt in `src/kalk-kern.js` (`umsatzIst`), `src/risiko.js`. Absicherung: `test/block4-test.js`.

### 103 Deckung je Preisbaustein

- **Entscheidung (30.12.2026):** Das Preisblatt zeigt je Preisbaustein variable Kosten, volle Kosten, Walkaway, Preis, Deckungsbeitrag, Fixanteil und den Betrag, der bei 90, 80 und 70 % der Menge fehlt. Damit zählt die Unterdeckung alle fixen Kosten und nicht nur umgelegte einmalige (ändert Nr. 71). Nur Anzeige.
- **Rechnung:** Alle Preisbausteine mit Preis je Stück oder Stunde fallen gemeinsam auf die Stufe. Es fehlt: Kosten bei dieser Menge − Kosten im Plan × abgerechneter Anteil. Eine Mindestmenge zählt als abgerechnet. Preise je Monat, Jahr oder pauschal hängen nicht an der Menge.
- **Hinweise zur Kenntnis:** Fixanteil über 50 % ohne Mindestmenge, Staffel oder Mengenband; Laufzeit unter 36 Monaten mit Investitionen ohne Weiterverwendung oder umgelegten einmaligen Kosten. Beide Schwellen sind Annahmen dieser Kalkulation.

Umgesetzt in `src/plan-guv.js` (`deckungBausteine`), `src/app/09l-deckung.js`. Absicherung: `test/block4-test.js`, `test/block4-ui-test.js`.

### 104 Gerätekosten je Einsatzstunde

- **Entscheidung (30.12.2026):** Kommt ein Gerät mit Einsatzstunden aus dem Prozesszeitentool, rechnet der Regiesatz mit diesen Stunden statt mit pauschaler Auslastung. Ohne Einsatzstunden bleibt die Pauschale (40 %).
- **Strom und Wartung:** Eine Position „je Einsatzstunde“ kann sich auf ein Gerät beziehen, etwa 5 kWh je Stunde × Strompreis. Solche Positionen ersetzen im Regiesatz den pauschalen Zuschlag der Betriebskosten.
- **Wirkung:** Gerätekosten ändern sich erst mit der nächsten Übernahme. Bei mehreren Standorten des Lagerplaners mit demselben Fahrzeugtyp bleibt die Pauschale, weil sich die Stunden nicht aufteilen lassen.

Umgesetzt in `src/uebernahme.js`, `src/kalk-kern.js` (`regieDaten`). Absicherung: `test/block4-test.js`.

### 105 Personal und Kosten je Bereich

- **Entscheidung (30.12.2026):** Unter *Personal* stehen Brutto-FTE und Selbstkosten je Bereich und Jahr. Ein „Los oder Bereich“ an der Kostenposition geht vor. Sonst teilen die Personenstunden je Bereich aus der Übergabe (`bereichStunden`). Der Rest steht unter „ohne Bereich“. Nur Anzeige.
- **Grenze:** Mengen je Standort im Leitstand folgen später. Übergaben ohne `bereichStunden` zeigen Funktionen mit mehreren Bereichen unter „ohne Bereich“.

Umgesetzt in `src/plan-guv.js` (`bereiche`), `src/app/09l-deckung.js`. Absicherung: `test/block4-test.js`.

### 106 Kennzahlen, Vorlagen und Gültigkeit der Preise

- **Kennzahlen je Jahr** in der Management-Summary: Brutto-FTE, Fremdanteil (Fremdpersonal und Fremdleistungen ÷ Selbstkosten), „Umlagen + Risiko + Gewinn“ (Umsatz − Selbstkosten), Einheiten je FTE und Jahr.
- **Vorlagen:** Ereignisse und Abrufpositionen legen Name und Rechenart an, keine Beträge. Die Wahrscheinlichkeit steht wie bei jedem neuen Ereignis auf 10 %. Ein Ereignis ohne Betrag oder Faktor steht unter „Zu prüfen“. Abrufpositionen rechnen mit dem Stundensatz der ersten eigenen Funktion, bis eine andere gewählt ist.
- **Fremdleistungen** stehen von selbst mit ±10 % in den Spannen der Risikobewertung.
- **Preise gelten bis:** Datum unter *Projekt & Zeitraum*, steht in der Preisanlage; nach Ablauf „Zu prüfen“.

Umgesetzt in `src/plan-guv.js`, `src/risiko.js`, `src/app/06-leistung.js`, `src/app/09c-bewertung.js`, `src/app/09d-abgabe.js`. Absicherung: `test/block4-test.js`, `test/block4-ui-test.js`.

### 107 Auswahl bei der Übernahme, Verzicht auf einen Stand

- **Entscheidung (30.12.2026):** Aus der Übergabe des Lagerplaners lässt sich jede Position (Halle, Investition, Fahrzeugtyp) mit Grund auslassen, zum Beispiel „vom Kunden gestellt“. Die Auswahl bleibt je Standort für die nächste Übernahme gemerkt und lässt sich dort zurücknehmen. Wird eine schon übernommene Position ausgelassen, entfällt ihr Eintrag.
- **Ganzer Stand:** „Nicht übernehmen …“ vermerkt eine Freigabe mit Grund. Sie gilt dann nicht mehr als neu; eine spätere Freigabe meldet sich wieder.
- **„Alles Neue übernehmen“:** „Überspringen“ geht zum nächsten Stand, „Folge abbrechen“ beendet. Danach nennt eine Meldung die offenen Stände.
- **Leitstand:** Ausgelassenes und Verzichtetes steht im Ergebnis (`quellen`) und gilt dort nicht als Abweichung. Preisbausteine ohne Personalkosten tragen `ohnePersonal`.

Umgesetzt in `src/lager-auswahl.js`, `src/uebernahme.js`, `src/ergebnis.js`, `src/app/09m-auswahl.js`. Absicherung: `test/lager-test.js`, `test/auswahl-ui-test.js`.

### 108 Regalanlage als ein Anlagegut

- **Entscheidung (30.12.2026):** Rahmen, Balken, Roste, Schutz, Abnahme, Montage und Projektnebenkosten des Lagerplaners werden bei der Übernahme eine Position „Regalanlage“. Die Grenze für geringwertige Wirtschaftsgüter gilt für die ganze Anlage. Bodenmarkierung und Rückbau bleiben eigene Positionen. Die Teile stehen im Detail.
- **Wirkung:** Kosten, Abschreibung und Zinsen bleiben gleich; es ändert sich nur die Aufteilung in Investition und GWG.
- **Vorhandene Kalkulationen:** Einzeln übernommene Teile legt die nächste Übernahme zusammen. Eigene Preise, Begründungen, Verteilung und Restwerte bleiben; weichen Einstellungen der Teile ab, nennt ein Hinweis die geltende.
- **Offen:** Bestätigung durch das Rechnungswesen.

Umgesetzt in `src/lager-auswahl.js`, `src/uebernahme.js`. Absicherung: `test/lager-test.js`.

### 109 Regiesätze je Rolle und Tagesart

- **Entscheidung (30.12.2026):** Die Angebotsunterlage zeigt auf Wunsch je Rolle den Stundensatz für Mo–Fr, Nacht, Samstag, Sonntag und Feiertag, jeweils normal und als Überstunde, für ein Jahr oder im Mittel der Laufzeit; auch in der CSV-Datei. Voreinstellung: nicht zeigen, weil die Sätze den Stundenpreis offenlegen.
- **Rechnung:** Kosten je Stunde ohne Schichtzuschlag + Grundlohn × Zuschlag der Tagesart mit Arbeitgeberanteil; in Deutschland der steuerfreie Teil nach § 3b EStG beitragsfrei (Nacht 25 %, Sonntag 50 %, Feiertag 125 %, Grundlohn bis 25 € je Stunde). Darauf Gemeinkosten und Zuschläge wie bei Abrufstunden (Nr. 24). Fremdpersonal rechnet mit Stundensatz und Zuschlägen des Dienstleisters, indirektes Personal ohne Gemeinkostenzuschlag.
- **Überstunden:** eigener Zuschlag, ohne Angabe 25 %, zusätzlich zur Tagesart.
- **Fehlt ein Zuschlagssatz**, steht „fehlt“ statt eines Betrags.

Umgesetzt in `src/regiesaetze.js`, `src/app/09n-regiesaetze.js`, `src/app/09d-abgabe.js`. Absicherung: `test/regiesaetze-test.js`, `test/auswahl-ui-test.js`.

### 110 Nachrechnung von Kern und Übernahme

- **Menge „wie Vorjahr“** gilt überall gleich: auch als Bezugsgröße für Verbrauch, bei Geräten, Regiesätzen und Mindestmengen.
- **Option:** Nach einem angebrochenen letzten Jahr rechnet das volle Optionsjahr mit der vollen Menge, bei Erlös und Kosten.
- **Grundpreisstaffel:** kein Grundpreis in einem Jahr ohne Menge, auch in Risiko und Mengenwirkung (Nr. 77).
- **Mengenwirkung:** Kosten ohne kalkulatorische Zinsen und ohne Optionen, wie der Gross Profit.
- **Übernahme:** Eine Jahresmenge, die das Prozesszeitentool oder der Leitstand neben gefüllten Jahren nicht nennt, wird 0, mit Hinweis. Leitung und feste Stellen behalten ihre Zuordnung. Stunden ohne passenden Preisbaustein bleiben unverteilt. Eine Zuordnung von Hand gilt auch bei der nächsten Übernahme (`quellen.prozesszeitentool.zuordnung`). Kommt ein Gerätetyp aus zwei Standorten, gilt die Anzahl je Standort aus dem Lagerplaner.

Umgesetzt in `src/kalk-kern.js`, `src/risiko.js`, `src/plan-guv.js`, `src/regiesaetze.js`, `src/preisvorschlag.js`, `src/kosten-zusatz.js`, `src/uebernahme.js`. Absicherung: `test/nachrechnung-test.js`.

### 111 Option, späte Investition und Grobkalkulation

- **Entscheidung (31.12.2026):**
  - **Option nach angebrochenem letzten Jahr (Nr. 27):** Abschreibung, Restwert und einmalige Kosten, die der Vertrag in diesem Jahr schon trägt, zählen in der Option nicht noch einmal. Nutzt der Kunde das Gerät weiter (Nr. 60), trägt die Option den Wertverzehr ihrer Monate. Pauschalen laufen in der Option weiter.
  - **Investition nach Vertragsende:** Sie kostet weiterhin 0 €, jetzt mit Hinweis.
  - **Grobkalkulation mit drei Schichten:** Der Samstagmorgen gehört zur Nachtschicht vom Freitag. Es gelten 50 Arbeitswochen statt 41,7.
- **Folge:** Kosten der Option sinken in Projekten mit Investition oder einmaligen Kosten im letzten Jahr. Die Grobkalkulation setzt bei drei Schichten weniger Stapler an; die Personalkosten bleiben gleich.

Umgesetzt in `nurRest` und `capexHinweise` (`src/kalk-kern.js`) und `src/grobkalkulation.js`. Absicherung: `test/nachrechnung-test.js`.

### 112 Kalkulation in der Projektmappe

- **Entscheidung (31.12.2026):** Bei offener Mappe legt *Speichern* die Kalkulation in `<Mappe>/kalkulation/`, ebenso jede Freigabe. Überschrieben wird nie. Die Karte Projektmappe bietet die jüngsten Kalkulationen zum Öffnen an; ohne offene Kalkulation wird die jüngste zuerst angeboten.
- **Folge:** Zweite Person und Vertretung brauchen keine Datei mehr per E-Mail. Wer Zugriff auf die Mappe hat, sieht auch Löhne und Margen; die Rechte regelt der Ordner.
- **Grenze:** Gehört die Mappe zu einem anderen Projekt oder fehlt das Schreibrecht, bleibt es beim Download.

Umgesetzt in `src/app/09p-arbeitsdatei.js`, `src/pzt/mappe.js`. Absicherung: `test/mappe-ui-test.js`.

### 113 Nur geänderte Stände gelten als neu

- **Entscheidung (31.12.2026):** Eine jüngere Fassung mit gleichem Inhalt gilt als übernommen. Zeit, Herkunft und Festlegungen zählen nicht. Liegt die übernommene Fassung nicht mehr in der Mappe, gilt die jüngere wie bisher als neu.

Umgesetzt in `ohneAenderung` (`src/pzt/mappe.js`) und `mappeStandZu` (`src/app/09p-arbeitsdatei.js`). Absicherung: `test/mappe-test.js`, `test/mappe-ui-test.js`.

### 114 Übergabe auf älteren Vorgaben

- **Entscheidung (31.12.2026):** Beruht die Übergabe des Prozesszeitentools oder des Lagerplaners auf älteren Vorgaben als denen der Mappe, steht das unter *Zu prüfen*. Vor der Freigabe des Ergebnisses ist eine Begründung nötig. Es zählt der Inhalt der Vorgaben, nicht die Zeit (Nr. 113).

Umgesetzt in `vorgabenPruefungen` (`src/app/09p-arbeitsdatei.js`). Absicherung: `test/mappe-ui-test.js`.

### 115 Anderes Ergebnis in der Projektmappe

- **Entscheidung (31.12.2026):** Vor jeder Freigabe des Ergebnisses liest die Kalkulation die Mappe neu. Stammt das neueste Ergebnis nicht aus der offenen Datei und nennt es andere Werte, fragt sie nach und zeigt beide Ergebnisse. Gesperrt wird nichts.
- **Woran sie es erkennt:** Das Ergebnis nennt die Arbeitsdatei, aus der es stammt (`datei`, optional). Die Arbeitsdatei merkt sich die zuletzt bekannte Freigabe (`ergebnis` in der Dateihülle, optional). Dafür liegt die Arbeitsdatei jetzt vor dem Ergebnis in der Mappe.
- **Grenze:** Bei einem Ergebnis aus der Zeit vor dieser Regel fragt sie einmal nach.

Umgesetzt in `src/app/09q-abgeben.js`, `src/app/09g-mappe.js`. Absicherung: `test/mappe-ui-test.js`.

### 116 Angebot abgeben

- **Entscheidung (31.12.2026):** *Stände & Freigabe › Abgeben …* legt einen freigegebenen Stand in die Mappe: sein Ergebnis mit dem Vermerk `abgabe` nach `freigaben/` und die Preisanlage als CSV nach `angebot/`. Der Arbeitsstand zählt dabei nicht. Die Akte trägt ihn als „Abgegebener Stand“ ein.
- **Folge:** Der Leitstand zeigt „abgegeben“, nach einem jüngeren Ergebnis mit anderen Werten „nach Abgabe geändert“. Eine neue Runde wird erneut abgegeben; überschrieben wird nie.
- **Grenze:** Nur mit gültiger Freigabe nach vier Augen (Nr. 28) und unveränderter Rechnung.

Umgesetzt in `src/app/09q-abgeben.js`, `src/ergebnis.js`. Absicherung: `test/mappe-ui-test.js`.

### 117 Malus im Risikoaufschlag

- **Entscheidung (01.01.2027):** Malus dient nur zur Bestimmung des Risikoaufschlags. Er steht unter *Risiko › Ereignisse* in zwei Formen: Betrag je Vorfall × Vorfälle je Jahr oder Anteil am Monatsumsatz × betroffene Monate je Jahr.
- **Folge:** Die Simulation rechnet ihn mit seiner Wahrscheinlichkeit ein und schlägt daraus den Risikosatz vor. Kosten, Preise und Umsatz des Angebots ändert er nicht von selbst. Ohne Jahresangabe gilt er über die ganze Laufzeit, angebrochene Jahre zählen anteilig. Gestaffelte Beträge je Monat: erwartete Stufe als Betrag, betroffene Monate als Anzahl.
- **Grenze:** Basis des Anteils ist der geplante Umsatz der Preisbausteine. Ein Bonus wird nicht geführt, eine vertragliche Obergrenze ist im Betrag zu berücksichtigen.

Umgesetzt in `src/risiko.js`, `src/schema.js`, `src/app/09c-bewertung.js`. Absicherung: `test/risiko-test.js`, `test/block4-ui-test.js`.

### 118 Verlust durch gerundete Preise

- **Entscheidung (01.01.2027):** Kostet die Rundung der Preise mehr als 0,05 % der Selbstkosten und ist die Zielmarge dadurch oder ohnehin verfehlt, gibt die Geschäftsführung frei. Bisher hieß ein solches Angebot „regulär“, weil kein Preis von Hand gesetzt war.
- **Woran es auffiel:** Bei sehr kleinen Stückpreisen fällt ein Preis durch die Rundung auf 0,0000 €. Meist steckt eine falsche Menge dahinter; der Grund nennt deshalb Mengen und Nachkommastellen.
- **Grenze:** Ohne Zielmarge gilt dasselbe, sobald die EBITA-Marge negativ ist. Der Excel-Modus rechnet unverändert.

Umgesetzt in `rundungsVerlust` (`src/kalk-kern.js`). Absicherung: `test/kostentraeger-test.js`.

### 119 Vertippte Mengen und Stand ohne Bearbeiter

- **Entscheidung (01.01.2027):** Liegt eine Menge beim Zehnfachen oder bei einem Zehntel der übernommenen Menge oder weiter weg, steht das unter *Zu prüfen* und die Freigabe braucht eine Begründung. Ohne übernommene Menge gilt das ab dem Hundertfachen zwischen zwei Jahren. Die Eingabe der Kalkulation bleibt führend; gesperrt wird nichts.
- **Stand einfrieren:** Der Bearbeiter ist Pflicht. Ohne ihn war der Stand nie freizugeben (Nr. 28), die Meldung kam aber erst bei der Freigabe.

Umgesetzt in `mengenPruefung` (`src/app/09k-freigabe.js`) und `st-frieren` (`src/app/09d-abgabe.js`). Absicherung: `test/ui-test.js`.

## Noch offen (Werte, keine Grundsatzfragen)

Vollständige Liste mit Zuständigkeiten: `docs/OFFENE-PUNKTE.md`.

- Mindest-GP-Marge im Walkaway (`gpMindest`, Nr. 11), Zielmarge (Mindest-EBITA, vor kalkulatorischen Zinsen, nach Risikozuschlag) und Risikosatz je Gesellschaft: Stammdaten von Controlling.
- Anteil der Unfallversicherung am SV-Satz (`lohn.uvAG`, Nr. 23) je Gesellschaft: Lohnbuchhaltung. Ohne Angabe gilt 0; dann
  rechnet der Kern auch die Unfallversicherung auf den steuerfreien Teil als beitragsfrei (Kosten um wenige Cent je Stunde zu niedrig).
- Krankheitstage und Sozialversicherung des Overheads je Gesellschaft (Prüfung vom 10.12.2026): Der Standard ist seit 16.12.2026 15 Krankheitstage
  (vorher 10); die Kassen melden für 2025 je Beschäftigten 18,5 (TK) bis 23,3 (AOK) Fehltage (Kalendertage, ab der 7. Woche zahlt die
  Kasse), Lager deutlich darüber. Der pauschale SV-Satz kennt keine Beitragsbemessungsgrenze, das Beitragsregelwerk (Nr. 85) schon (Kranken- und Pflegeversicherung 2027:
  76.500 € im Jahr); bei Gehältern darüber sind die Kosten zu hoch. Werte aus der Lohnbuchhaltung.
- Ab welcher Wahrscheinlichkeit, die Zielmarge zu verfehlen, der Risikosatz angepasst werden muss (Nr. 6), und mit welcher
  Sicherheit die Preisuntergrenze gilt (Vorschlag im Kern: 90 %).
- Regel für den Kostenausweis im Kundenformat: Controlling und Recht (Nr. 10).
- Toleranz der Gegenprobe beim Bedarf (Nr. 46): Vorschlag 10 Prozentpunkte Abstand zwischen Bruttofaktor aus Köpfen und aus
  Schichtmodell und Kalender (`GEGENPROBE_TOLERANZ` im Kern): Kalkulation.
- Spannen der Risikoparameter aus der Nachkalkulation laufender Projekte (Plan gegen Ist) je Gesellschaft: Controlling. Bis dahin
  schlägt der Kern symmetrische Spannen vor, und die Simulation gibt kein Urteil (KONZEPT-RECHENKERN.md, Abschnitt 8). Ebenso die
  Korrelation von Tarif und Inflation (Vorschlag 0,5).
  Umgesetzt sind der feste Startwert, der Laufzeitumsatz als Umsatzbasis und die Menge als Treiber.

### 120 Menüs und Wörter wie in den anderen Werkzeugen

- **Ansicht:** Die Stufen heißen *Einfach* und *Alles* statt *Light* und *Voll*. Die gemerkte Wahl je Browser bleibt gültig.
- **Nummern:** Ein in *Einfach* ausgeblendeter Schritt zählt nicht mit, die Nummerierung hat keine Lücke. Die Nummern können sich deshalb zwischen
  beiden Ansichten unterscheiden; Verweise im Text folgen der gezeigten Nummer.
- **Zustände:** Gruppen auf der Startseite heißen *Fehler*, *Zu prüfen*, *In Ordnung* und *Offen*.
- **Menü und Tasten:** *Neu*, *Preisblatt als CSV*, *Kostenausweis CBD als CSV*. Strg+K öffnet die Suche wie die Taste /.

### 121 Werkzeugleiste der Logistik-Suite

- Ganz oben steht wie in den anderen Werkzeugen eine schmale Leiste: links Projekt · Kunde · Standort, rechts die Werkzeuge. Der Projektname im Kopf entfällt; ein Klick links führt zu *Projekt & Zeitraum*.
- Ein Klick auf ein Werkzeug holt dessen Tab nach vorn oder öffnet die Datei aus demselben Ordner. Ein offenes Werkzeug wird nicht neu geladen.
- Nach der Freigabe des Ergebnisses führt ein Knopf in den Leitstand.
- Baustein `src/pzt/suite.js`, unveränderte Kopie aus dem Prozesszeitentool.

### 122 Zuschlagswerk nach der Übernahme

- **Entscheidung (02.01.2027):** Ein Zuschlagswerk gilt auch für Funktionen, die vorher aus dem Prozesszeitentool übernommen wurden. Ändert es sich, rechnet die Kalkulation den Schichtzuschlag sofort neu und meldet die Zahl der Funktionen. Werte von Hand bleiben.
- **Bisher:** Der Zuschlag entstand nur bei der Übernahme. Lag er vor 22 Uhr, fehlte er ohne Hinweis.
- **Ältere Kalkulationen:** Die nötige Zeitstruktur ist dort nicht gespeichert. Fehlt der Zuschlag, steht das unter *Zu prüfen*, und die Freigabe braucht eine Begründung oder eine erneute Übernahme. Eine spätere Änderung des Zuschlagswerks bemerkt das Werkzeug dort nicht.
- **Ohne Sätze:** Ein Zuschlagswerk mit lauter Nullen zählt wie keines.

Umgesetzt in `zuschlagNachziehen` (`src/uebernahme.js`) und `zuschlagPruefung` (`src/app/09-pruefung.js`). Absicherung: `test/uebernahme-ohne-tarif-test.js`, `test/ui-test.js`.

### 123 Gleiche Kosten mehrfach

- **Entscheidung (02.01.2027):** Stehen Investitionen, Monatspositionen oder indirekte Stellen mit gleichem Namen, Preis, gleicher Menge und gleichem Zeitraum mehrfach da, steht das unter *Zu prüfen* und die Freigabe braucht eine Begründung. Gelöscht wird nichts von selbst.
- **Grenze:** Ein anderer Name genügt, damit zwei Zeilen als verschieden gelten.

Umgesetzt in `doppeltPruefung` (`src/app/09k-freigabe.js`). Absicherung: `test/ui-test.js`.

### 124 Startseite ohne doppeltes Menü, Bewertung und Abgabe in einer Gruppe

- **Entscheidung (02.01.2027):** Ohne Kalkulation zeigt die Startseite die Arbeitsschritte nicht mehr als Kacheln; sie wiederholten nur das Menü. Offen steht
  dort die Verfahrensanweisung.
- **Mit Kalkulation** heißt der Block *Stand je Arbeitsschritt* und zeigt, was je Schritt erfasst ist. Er startet zugeklappt und enthält nur Schritte, die auch
  im Menü stehen. Bisher trug ein in *Einfach* ausgeblendeter Schritt dort die Nummer 0.
- **Gruppe *Bewertung & Abgabe*:** In *Einfach* hatte die Gruppe *Bewertung* nur einen Eintrag (vgl. Nr. 44). Reihenfolge und Nummern bleiben gleich.

Umgesetzt in `standZeile` (`src/app/04-start.js`) und `GRUPPEN` (`src/app/03-rahmen.js`). Absicherung: `test/bedienung-test.js`.
