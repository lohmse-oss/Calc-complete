# UX-Befund und Vorschläge (Phase 4)

Stand 11.12.2026. Grundlage: heuristische Prüfung nach Nielsen an allen 23 Ansichten (Bildschirmfotos bei 1.440 px, leere
Kalkulation und Beispielfall), axe-core in jeder Ansicht, Tastaturbedienung, E2E-Messungen aus Phase 1.
Leitbild: **schneller zum belastbaren Preis, weniger Formular, mehr Führung**, kein Nachbau der Excel-Mappe.

## 1. Barrierefreiheit (axe-core) – behoben

Vor der Korrektur meldete axe-core in mehreren Ansichten schwere oder kritische Verstöße (Liste unten). Alle sind behoben. Seitdem
prüft `npm run test:e2e` jede Ansicht, sofern axe-core installiert ist (Abschnitt 8c).

| Verstoß | Ort | Behebung |
|---|---|---|
| Tabellenrolle ohne Zeilen (`role="table"` mit direkten Zellen) | Wasserfall, Tornado | Zeilen in `div.zr role="row"` gefasst (`display: contents`, Aussehen unverändert) |
| `aria-label` an einem Element ohne Rolle | Fußzeile Ampel | `title` statt `aria-label` |
| Rasterzellen ohne Gruppe | Wochenraster | `role="group"` mit Beschriftung |
| Überschriftenfolge springt (h1 → h4) | Statusleiste | `h2`/`h3` mit gleichem Aussehen |
| leere Spaltenköpfe | 11 Tabellen (Aktion, Status, Kennzahl) | unsichtbarer Text für Vorleser |
| seitlich scrollende Tabelle nicht per Tastatur erreichbar | breite Tabellen ohne Eingabefelder | Tabelle wird fokussierbar (`role="region"` mit Namen), sobald sie überläuft |

Offen bleibt nur ein Messartefakt: Der Toast blendet aus, und in diesem Moment ist sein Kontrast zu gering. Der Test
nimmt ihn deshalb aus.

## 2. Heuristische Befunde

| Nr. | Befund | Heuristik | Gewicht |
|---|---|---|---|
| H1 | Die Gliederung spiegelt die Excel-Mappe: 22 Schritte, davon sechs fast gleiche Ressourcenseiten (Personal, Overhead, Capex, Opex, Miete, Fremd) mit Liste und Detail. Wer eine Kostenart sucht, muss vorher wissen, auf welchem Blatt sie liegt. | Übereinstimmung mit der realen Welt, Wiedererkennen | hoch |
| H2 | Die Startseite verdoppelt mit Kacheln die Navigation. Sie zeigt nicht, was bis zur Abgabe noch fehlt. Diese Information liegt verstreut in Prüfungen, Abgleich und Freigabestufe. | Sichtbarkeit des Systemstatus | hoch |
| H3 | Die Wirkung einer Eingabe auf Preis und Marge sieht man am Feld nur in den Zuschlägen. Sonst muss man die Kennzahlenleiste vor und nach der Änderung vergleichen. Die Leiste zeigt keine Abweichung zum gespeicherten Stand oder zur letzten Runde. | Sichtbarkeit, Kontrolle | hoch |
| H4 | Prüfungen erscheinen nur in einer eigenen Ansicht und in der Ampel. Am betroffenen Feld fehlt ein Hinweis; „Gehe zu“ springt in die Ansicht, aber nicht zum Feld. | Fehler erkennen und beheben | mittel |
| H5 | Jahreswerte werden Zelle für Zelle eingegeben (Kalender, Zuschläge, Verteilung: bis 56 Felder je Ansicht). Es fehlen „nach rechts ausfüllen“ und das Einfügen eines Excel-Bereichs. | Effizienz | mittel |
| H6 | Eine neue Kalkulation beginnt als leeres Formular. Die Übernahme aus Prozesszeitentool und Lagerplaner ist der eigentliche Weg zu Mengen und Ressourcen. Sie steht zwar als Schritt 2 in der Navigation, wird beim Anlegen aber nicht angeboten. Eine Grobkalkulation in wenigen Minuten, etwa für ein frühes Kundengespräch, ist nicht vorgesehen. | Flexibilität, Führung | hoch |
| H7 | Das Wochenraster der Schichten lässt sich nur mit der Maus bedienen: Ziehen über Zellen, ohne Pfeiltasten. | Barrierefreiheit | niedrig |
| H8 | Die Kopfzeile ist bei 1.280–1.440 px eng. In Phase 2 wurde sie entlastet; Suche, Datei, Verlauf und Kennzahlen konkurrieren aber weiter um den Platz. | Ästhetik, Minimalismus | niedrig |

Was gut funktioniert und bleiben soll:
- Kennzahlenleiste mit Ampel
- Verlauf mit Sprung an den Ort
- Satzmatrix mit Schnellwahl und Wirkung
- Abgleich mit Übersteuerung
- Risiko mit Kipppunkten
- Stände und Vergleich
- Druckansicht
- Arbeit ohne Server

## 3. Messwerte

| Messung | Wert | Ziel |
|---|---|---|
| Zeichnen je Ansicht (Beispielfall) | ≤ 25 ms, Risiko 73–118 ms | < 150 ms ✓ |
| Monte-Carlo 2.000 Läufe | 1,1–5,3 s im Hintergrund, Oberfläche bleibt bedienbar (längste Pause 17 ms) | bedienbar ✓ |
| Seitliches Scrollen bei 1.024/1.440 px | keines | keines ✓ |
| Seitliches Scrollen bei 390 px | Satzmatrix, Verteilung, Kipppunkte | bewusst |
| Eingabefelder gesamt | 510, davon über 100 Jahreswerte | – |
| Weg „Satz ändern, Wirkung sehen“ | 1 Ansicht, Wirkung am Feld | ✓ |
| Weg „neue Kalkulation bis erster Preis“ ohne Übernahme | mindestens 6 Ansichten (Projekt, Kalender, Schicht, Leistungen & Preise, eine Ressource, Verteilung) | kürzer, siehe U1/U7 |
| Weg „Angebot freigeben“ | Prüfung → Stände → Freigabe, 3 Ansichten | ✓ |

Aufgabenzeiten mit echten Kalkulatoren stehen noch aus. Die Wege oben sind gezählt, nicht gestoppt.

## 4. Vorschläge zur Entscheidung

Aufwand: S bis 1 Tag, M 2–4 Tage, L 1–2 Wochen. Alle Vorschläge ändern nur die Oberfläche. Der Kern bleibt unberührt,
außer bei U7.

| Nr. | Vorschlag | löst | Nutzen | Aufwand | Empfehlung |
|---|---|---|---|---|---|
| **U1** | **Startseite als Arbeitsliste bis zur Abgabe:** Statt Kacheln eine Liste „was fehlt noch“, gebildet aus Prüfungen, Abgleich, offenen Annahmen, Risiko-Urteil und Freigabestufe. Jeder Punkt springt an das Feld. Fortschritt je Gruppe auch in der Navigation (Punkte statt Haken). | H2, H4 | hoch | M | **ja** |
| **U2** | **Abweichung an den Kennzahlen:** Die Kennzahlenleiste zeigt neben Preis, Marge und EBITA die Veränderung zum gespeicherten Stand, wahlweise zum letzten eingefrorenen Stand oder zur letzten Angebotsrunde, mit Pfeil und Betrag. Ein Klick öffnet den Vergleich. | H3 | hoch | S | **ja** |
| **U3** | **Wirkung am Feld für jede Zahl:** Beim Fokus auf ein Zahlenfeld erscheint eine Vorschau „+1 % → Preis +x €, Marge −y Pp“. Die Elastizität ergibt sich aus einer Durchrechnung je Feld (1–2 ms). Bei der Eingabe gibt es eine Live-Vorschau vor dem Bestätigen. | H3 | hoch | M | **ja** |
| **U4** | **Prüfungen am Ort:** Feld mit rotem oder gelbem Rand und Hinweistext. „Gehe zu“ setzt den Fokus auf das Feld. Wo möglich, gibt es „beheben“ (z. B. Verteilung auf 100 % ergänzen). | H4 | mittel | M | ja, mit U1 |
| **U5** | **Eine Kostenansicht statt sechs Ressourcenseiten:** eine Tabelle aller Kostenpositionen. Sie lässt sich nach Art, Kostenblock und Leistung filtern und gruppieren, zeigt Summen je Gruppe und öffnet das Detail seitlich. Die bisherigen Seiten bleiben als gefilterte Sicht erhalten, und die Navigation schrumpft von 22 auf etwa 15 Schritte. | H1 | hoch | L | ja, nach U1–U3 |
| **U6** | **Jahreswerte schneller:** „→ ausfüllen“ je Zeile; Einfügen eines Excel-Bereichs (Tabulator/Zeilen) ab der Fokuszelle; Wert mit Steigerung %/Jahr fortschreiben. Das Einfügen zählt als ein Rückgängig-Schritt. | H5 | mittel | S | **ja** |
| **U7** | **Schnellstart:** Ein Assistent führt zu drei Wegen: (a) Übernahme der Übergabedateien (empfohlen), (b) Grobkalkulation aus Fläche, Mengen und Richtwerten, (c) leere Kalkulation. Für (b) braucht es Richtwerte; sie kommen als mitgelieferte Richtwerttabelle (Nr. 40). | H6 | hoch | M | (a) und (c) Block 4, (b) Block 7 |
| **U8** | **Wochenraster per Tastatur:** Pfeiltasten bewegen, Leertaste schaltet um, Umschalt+Pfeil markiert einen Bereich. | H7 | niedrig | S | ja |

Empfohlene Reihenfolge: zuerst U2, U6 und U8 (schnell, wenig Risiko), dann U1 mit U4, danach U3 und U7 (a/c), zuletzt
U5. U5 ist der größte Schritt weg von der Excel-Gliederung.

Jeder umgesetzte Punkt bekommt Prüfungen im E2E-Test und eine Messung „vorher/nachher“ der Wege aus Abschnitt 3.

## 5. Umsetzung

### Block 1 (11.12.2026): U2, U6, U8

| Nr. | Umgesetzt | vorher → nachher |
|---|---|---|
| U2 | Kennzahlenleiste zeigt die Abweichung zur gewählten Basis (▲/▼ mit Betrag bzw. Prozentpunkten): zuletzt gespeichert/geöffnet, letzter eingefrorener Stand, letzte gültig freigegebene Runde oder aus. Die Wahl bleibt im Browser gespeichert. Ein Klick auf „n Kennzahlen geändert“ öffnet Kennzahlen und geänderte Eingaben gegenüber der Basis. | Wirkung einer Änderung: Werte vorher merken und vergleichen → steht an jeder Kennzahl |
| U6 | Werkzeugleiste unter jedem Zahlenfeld einer Reihe: **→ ausfüllen** (auch Strg+R), **↗ fortschreiben** mit Steigerung %/Jahr (Jahreswerte), **Einfügen eines Excel-Bereichs** (Strg+V, Spalten nach rechts, Zeilen in die folgenden Reihen). Jede Hilfe ist ein Rückgängig-Schritt; ein fehlerhafter Wert im Bereich bricht das Einfügen ganz ab. In Verlaufszeilen („leer = wie Vorjahr“) leert Ausfüllen die späteren Jahre, in den Sätzen je Jahr setzt es sie. | Satz für 5 Jahre: 5 Eingaben → 1 Eingabe + Strg+R; Block 5 Jahre × 4 Sätze aus Excel: 20 Eingaben → 1 × Strg+V |
| U8 | Wochenraster: eine Zelle in der Tab-Folge, Pfeile, Pos1/Ende, Leertaste schaltet um, Umschalt+Pfeil markiert ein Rechteck, das die Leertaste als Ganzes belegt oder freigibt. Zellen melden ihren Zustand (`role="checkbox"`, `aria-checked`). | nur Maus → vollständig per Tastatur |

Tests: E2E Abschnitt 10 (Abweichung in Richtung und Betrag gegen den Kern, Dialog, Basen ohne Stand und „aus“; Ausfüllen,
Fortschreiben, Einfügen über zwei Reihen, fehlerhafter Bereich, je ein Rückgängig-Schritt; Raster per Tastatur mit Bereich und
Rückgängig).

### Block 3 (11.12.2026): U1 mit U4

| Nr. | Umgesetzt | vorher → nachher |
|---|---|---|
| U1 | Die Startseite ist eine **Arbeitsliste „Bis zur Abgabe“**. Oben stehen sechs Meilensteine: Preise kalkuliert, keine Fehler, Risiko bewertet, Stand eingefroren, Freigabe nach vier Augen, Angebot aus aktuellem Stand. Der nächste offene Meilenstein ist markiert und hat einen Sprungknopf. Darunter folgen, was die Freigabe sperrt (Rot) und was zu prüfen ist (Gelb), jeweils in der Reihenfolge der Arbeitsschritte. Infos sind eingeklappt. Kacheln, Rechenschema und Verfahrensanweisung sind aufklappbar; bei einer neuen Kalkulation ist der Arbeitsablauf offen. Die Navigation zeigt je Gruppe einen Punkt je Schritt (rot, gelb, ohne Befund) mit Text für Screenreader. | Was fehlt noch? Kacheln und Prüfungsseite absuchen → eine Liste mit nächstem Schritt |
| U4 | Jede Prüfung kennt ihren **Ort**: Feld und Eintrag der Liste. Quellen sind der Pfad der Schemaprüfung, Art und Name in Fehlern des Kerns oder die Regel selbst. **„Gehe zu“** öffnet die Ansicht und das Detail und setzt den Fokus auf das Feld. Das Feld trägt den Rand in der Ampelfarbe, den Hinweis darunter (`aria-describedby`, bei Rot `aria-invalid`), in Tabellen als Tooltip. **„Beheben“** gibt es, wo die Korrektur eindeutig ist, je als ein Rückgängig-Schritt: Verteilung anteilig auf 100 % (über oder unter 100 %), Vorschlag der Simulation als Risikosatz ansetzen, Anlauf-Vorgabe ansetzen. Schemafehler sind lesbar („Lager · Zulage je Stunde in €/h: -1 liegt unter 0“ statt `personal[0] (Lager).zulage`). | Prüfung → „Zu Schritt 6“ → Eintrag suchen → Feld suchen: 3–4 Schritte → 1 Klick, Fokus im Feld |

Tests: E2E Abschnitt 13:
- Meilensteine und nächster Schritt; Reihenfolge der Fehler; Punkte in der Navigation; lesbarer Schemafehler.
- Gehe zu in ein Listendetail mit Fokus, Rand, Hinweis und `aria-invalid`.
- Gelb ohne `aria-invalid`; Hinweis verschwindet nach der Eingabe.
- Beheben in einem Schritt mit Rückgängig.
- Prüfungsseite mit Gehe zu; ohne Befunde ist „Risiko bewertet“ der nächste Schritt.

### Block 4, Teil 1 (12.12.2026): U3, U7 (a, c)

| Nr. | Umgesetzt | vorher → nachher |
|---|---|---|
| U3 | Beim Fokus auf ein Zahlenfeld steht über dem Feld die Wirkung eines Schritts auf Angebot, EBITA und Marge. Ein Schritt ist +1 % des Werts, bei Prozentfeldern +1 Prozentpunkt, bei ganzen Zahlen +1. Leere Jahresfelder rechnen vom geltenden Wert aus, den der Platzhalter zeigt. Beim Tippen zeigt die Vorschau die Wirkung des eingegebenen Werts, mit Wechsel der Freigabestufe, bevor er übernommen wird. Enter übernimmt, Esc verwirft. Jede Wirkung ist eine vollständige Durchrechnung auf einer Kopie (rund 1 ms). | Wirkung erst nach dem Übernehmen an den Kennzahlen → vorher am Feld |
| U7 | „Neu“ öffnet den Schnellstart. **Aus Übergaben** (empfohlen): Die Kalkulation entsteht erst mit der gelesenen Übergabe und übernimmt deren Laufzeit und Projekt; eine abgebrochene Dateiauswahl legt nichts an. **Leer**: mit Projekt, Kunde, Laufzeit und Zielmarge, danach führt die Arbeitsliste. **Grobkalkulation** ist als Weg sichtbar und kommt mit den Stammdaten (umgesetzt in Block 7, siehe unten). | Neu → leere Projektseite, Übergabe als eigener Weg → ein Dialog mit drei Wegen |

Tests: E2E Abschnitte 5 (Schnellstart leer, Enter wählt „leer“), 14 (Wirkung wie der Kern, Vorschau ohne Änderung, ungültige
Eingabe, Esc, Enter als ein Schritt, leeres Jahresfeld, Ausblenden) und 15 (Übergabe gewählt, Abbruch der Dateiauswahl).

### Block 7 (15.12.2026): U7 (b) Grobkalkulation

| Nr. | Umgesetzt | vorher → nachher |
|---|---|---|
| U7 b | Schnellstart „Grobkalkulation …“: Fläche, Miete, Nebenkosten, Schichten und Mengen je Jahr für sechs Prozessarten; Projekt, Kunde, Zielmarge und Laufzeit kommen aus dem ersten Dialog. Leistungswerte, Tarife, Overhead, Stapler und Sachkosten aus der Richtwerttabelle (ENTSCHEIDUNGEN Nr. 40). Erzeugte Einträge tragen den Chip „Richtwert“ und „Richtwert bestätigen“; Karte in *Projekt & Zeitraum* mit Anteil, Einträgen und Richtwerttabelle; Vermerk in Summary und Angebotsunterlage. | Weg gesperrt („kommt mit den Stammdaten“) → erster Preis aus wenigen Angaben in einem Dialog |

Tests: E2E Abschnitt 22 (Dialog, Zurück, Enter legt an, ungültige Eingabe, Kennzeichen, Öffnen, Bestätigen mit Rückgängig, Vermerk
in Summary und Angebot, Freigabestufe unabhängig, Prüfung, 1.366 px ohne seitliches Scrollen).

### Abnahme vor dem Pilot (15.12.2026)

| Befund | Behoben | vorher → nachher |
|---|---|---|
| Mengen der Preisbausteine nur im Detail je Baustein; ein Mengengerüst aus Excel ließ sich nicht einfügen | Mengen je Jahr als Felder in der Tabelle der Preisbausteine; Strg+V füllt Bausteine × Jahre, ein Schritt | 5 Details öffnen → ein Einfügen |
| Nach „+ …“ bleibt der Fokus auf dem Knopf | Fokus im Namensfeld des neuen Eintrags; Alt+N legt in der Ansicht einen Eintrag an | 80 → 12 Tasten je Baustein |
| Suche: Enter nahm einen Treffer aus der Beschreibung („Betrieb“ → Sachkosten) | Titel, die mit der Eingabe beginnen, zuerst | – |
| Mit offener Kennzahlenspalte scrollen bei 1.366 px Investitionen, Preisblatt, Risiko | unter 860 px Arbeitsbreite engere Zellen, Herkunft als Chip am Namen, Trennstellen in zwei Köpfen | 4 Ansichten → keine |

Tests: E2E Abschnitt 23 (Durchlauf nur mit der Tastatur, höchstens 250 Tasten; alle Ansichten bei 1.366 px mit offener Spalte).

### Jahresraster (15.12.2026, Nr. 41)

| Befund | Behoben | vorher → nachher |
|---|---|---|
| 10 Jahre FTE je Funktion: 4 Zeilen × 10 Felder im Detail, die Liste zeigt ein Jahr | Umschalter „Liste \| Jahre“: alle Einträge × alle Jahre in einem Raster, Pfeiltasten, Strg+V/R/D | 3 Funktionen: 3 Details öffnen und 30 Felder → ein Einfügen |
| Preisbausteine zeigten Mengen in der Tabelle nur bis 6 Jahre | Raster zeigt alle Jahre | – |

Tests: E2E Abschnitt 24.

### Erklärtexte am Begriff (15.12.2026, Nr. 42)

| Befund | Behoben | vorher → nachher |
|---|---|---|
| Viele sichtbare Erklärtexte (Einleitung, Formeln, Bedienung) kosten Höhe und Mauswege | Tooltip am Begriff selbst, Einleitungssatz am Titel der Ansicht; Pflichttexte bleiben | 83 → 32 Texte, 2.261 → 762 px in 24 Ansichten |

Tests: E2E Abschnitt 25.
