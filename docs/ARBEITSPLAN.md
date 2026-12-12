# Arbeitsplan: Absicherung, UX, Codeanalyse, Wertung des Rechenkerns

Stand 11.12.2026. Leitbild: ein **innovatives Kalkulationswerkzeug**, kein Nachbau der Excel-Mappe. Die V6.1 bleibt
Referenz für die Rechenrichtigkeit (Abnahme), nicht Vorbild für Aufbau und Bedienung.

## Ausgangslage

| Bereich | Stand |
|---|---|
| Code | rund 6.000 Zeilen: Kern 1.360, Schema 480, Übernahme 370, Risiko 320, Varianten 280, Monte-Carlo 230, Stammdaten 200, Oberfläche 2.800 in 15 Teilen |
| Tests | 12 Suites zum Kern (1.250 Prüfungen), Oberflächentest als ein Skript (224 Prüfungen, ein Ablauf von oben nach unten) |
| Rückgängig/Wiederholen | Schnappschuss des ganzen Projekts je Änderung, 200 Schritte; Strg+Z, Strg+Umschalt+Z, Strg+Y, Knöpfe. Ungeprüft: jedes Feld, jede Aktion, Dialoge, Übernahmen; „ungespeichert“ bleibt nach Rückgängig bis zum gespeicherten Stand |
| UX | 22 Schritte, je Schritt ein Formular; Prüfungen als Liste; keine systematische Prüfung von Barrierefreiheit, Tastatur, Ladezeit |

## Reihenfolge

Absichern vor Ändern: erst Tests, dann Codeanalyse mit Korrekturen unter Testschutz, dann UX-Umbau, zuletzt die Wertung
des Kerns (sie stützt sich auf die Befunde der Codeanalyse und führt zu Entscheidungsvorlagen, nicht zu stillen Änderungen).

### Phase 1 – End-to-End-Volltest mit Playwright

Ziel: Jede Ansicht, jedes Eingabefeld und jede Aktion ist mindestens einmal automatisch bedient; Fehler fallen auf, bevor ein
Kalkulator sie sieht.

1. Testaufbau: `test/e2e/` mit gemeinsamen Hilfen (Laden, Navigieren, Feld setzen, Zustand lesen, Kern vergleichen); bestehender
   Oberflächentest bleibt als Szenario „Referenzfall A“ erhalten.
2. **Feldabdeckung (generisch):** In jeder Ansicht alle Eingaben mit `data-p` finden, je Typ einen gültigen Wert setzen
   (Zahl, Prozent, Euro, Datum, Auswahl, Haken, Text), prüfen: Projektakte an genau diesem Pfad geändert, Ergebnis = Kern mit
   derselben Änderung, keine Konsolenfehler, kein „NaN“. Ungültige Werte (Buchstaben, negative Prozent, leer) → Meldung,
   Projekt unverändert.
3. **Aktionen:** alle `data-act`-Knöpfe je Ansicht (Anlegen, Löschen, Kopieren, Verteilen, Einfrieren, Freigeben …) mit
   Zustandsprüfung.
4. **Durchgängige Abläufe:** leere Kalkulation bis Angebotsunterlage ohne Beispiel; Übernahme Prozesszeitentool → Lagerplaner →
   Abgleich → Freigabe; Speichern/Öffnen/Entwurf; CSV-Exporte inhaltlich prüfen; Drucken (Druckansicht); fehlerhafte Dateien.
5. Darstellung: alle 22 Ansichten bei 1.440, 1.024 und 390 px ohne seitliches Scrollen und ohne abgeschnittene Knöpfe;
   Zeit bis zur Anzeige je Ansicht messen (Ziel unter 150 ms).
6. Ergebnis: Testbericht, gefundene Fehler behoben, Testlauf in `npm run test:ui`.

### Phase 2 – Rückgängig und Wiederholen

Ziel: Strg+Z / Strg+Y sind in jeder Lage verlässlich.

1. **Eigenschaftstest:** für jede Änderung aus Phase 1: nach Rückgängig ist die Projektakte byte-gleich mit vorher, nach
   Wiederholen byte-gleich mit nachher; Kennzahlen, Prüfungen und Ansicht folgen.
2. Ketten: 50 zufällige Änderungen über mehrere Ansichten, dann alles zurück und wieder vor (Startwert fest, wiederholbar).
3. Sonderfälle: Rückgängig nach Übernahme (ein Schritt), nach Variante übernehmen, nach Stammdaten, nach Freigabe; Fokus im
   Eingabefeld (eigenes Rückgängig des Browsers vs. Projekt); Grenze von 200 Schritten; Neu/Öffnen leert den Verlauf;
   Entwurf nach Neuladen.
4. Verbesserungen: „ungespeichert“ verschwindet, wenn Rückgängig zum gespeicherten Stand zurückführt; Verlauf als
   Liste (welche Änderung, wo) mit Sprung dorthin; Meldung nennt Feld und alten/neuen Wert.

### Phase 3 – Tiefe Codeanalyse

Ziel: Fehlerquellen, Sicherheitslücken und Wartungsrisiken kennen und die wesentlichen beheben.

1. **Kern:** Rechenregeln gegen die Konzepte; Rundung und Gleitkomma (Summen von Teilen = Ganzes); Teiljahre, Null- und
   Grenzwerte; Fuzz-Test mit zufälligen gültigen Projekten aus dem Schema (Kern darf nie werfen, nie `NaN` liefern,
   Invarianten: Umsatz = Σ Bausteine, EBITA = Umsatz − Kosten − Risiko − Umlagen, Walkaway ≤ Angebot).
2. **Sicherheit:** Daten aus Dateien (Projektakte, Übergaben, Stammdaten) landen in HTML: jede Ausgabe ohne `esc` finden;
   Test mit Namen wie `<img onerror=…>`; Prototype-Pollution bei Pfaden (`__proto__`); sehr große Dateien.
3. **Struktur:** gemeinsamer Gültigkeitsbereich der 15 Oberflächenteile, doppelte Hilfsfunktionen, tote Pfade, Kopplung
   Oberfläche ↔ Kern, Komplexität je Funktion (statische Analyse mit ESLint), Kommentare und Namen.
4. **Leistung:** Rechenzeit Kern, Simulation, Zeichnen; unnötige Neuberechnungen (z. B. Kipppunkte, Vergleich der Stände) und
   Speicher des Verlaufs (Schnappschüsse).
5. Ergebnis: `docs/CODEANALYSE.md` mit Befunden nach Schwere; Fehler und Sicherheitslücken behoben; Umbauten mit größerer
   Wirkung als Vorschlag.

### Phase 4 – UX-Optimierung

Ziel: schneller zum belastbaren Preis, weniger Formular, mehr Führung. Leitfragen: Wie viele Schritte bis zum ersten Preis?
Wo sucht der Kalkulator? Was versteht er nicht?

1. **Befund:** Heuristische Prüfung (Nielsen) aller Ansichten mit Bildschirmfotos; Aufgabenzeiten im Test (neue Kalkulation bis
   Preis, Satz ändern und Wirkung sehen, Angebot freigeben); Barrierefreiheit mit axe-core; Tastaturbedienung; Druck.
2. **Kandidaten** (Auswahl nach Befund):
   - Startseite als Arbeitsliste: was fehlt noch bis zur Abgabe (aus Prüfungen und Freigabestufe), statt statischem Text.
   - „Was wäre wenn“ überall: Wirkung einer Eingabe auf Preis und Marge direkt am Feld (Vorschau vor dem Bestätigen).
   - Prüfungen am Ort: Hinweis am Feld statt nur in der Liste, mit „beheben“.
   - Navigation: Schritte, die noch nicht nötig sind, ruhiger; Fortschritt je Gruppe.
   - Vergleich überall: Arbeitsstand gegen letzten Stand / letzte Runde als Delta an den Kennzahlen.
   - Eingabe in Tabellen: Werte je Jahr mit Ausfüllen nach rechts, Einfügen aus der Zwischenablage (Excel-Bereiche).
3. Umsetzung der beschlossenen Punkte mit Tests aus Phase 1.
4. **Entscheidung durch dich:** Liste der UX-Vorschläge mit Bild und Aufwand, bevor größere Abläufe geändert werden.

### Phase 5 – Wertung des Rechenkerns (innovativ statt Excel-Nachbau)

Ziel: ehrliche Einordnung, wo der Kern über die V6.1 hinausgeht und wo er noch Excel-Denken trägt; daraus ein Fahrplan.

1. Maßstab: treiberbasierte Kalkulation (Menge → Prozess → Ressource → Kosten → Preis), zeitgetriebene Prozesskostenrechnung,
   sprungfixe Kosten und Kapazitätsstufen, Saison und Monatsprofile, Lernkurve im Anlauf, Wahrscheinlichkeit statt Punktwert,
   Preis-Mengen-Wirkung und Gewinnwahrscheinlichkeit, Nachkalkulation als Rückkopplung, Open Book, CO₂ je Leistung.
2. Prüfung je Merkmal: vorhanden / teilweise / fehlt; wo Struktur der V6.1 bremst (Jahresspalten, Zuschlagssätze auf
   Kostenblöcke, Excel-Modus im Kern, Abschreibung, Umlagen).
3. Ergebnis: `docs/WERTUNG-RECHENKERN.md` mit Stärken, Schwächen, Vorschlägen nach Nutzen/Aufwand und Entscheidungsvorlagen
   (wie V1–V3) für die nächsten Schritte.

## Abnahme je Phase

| Phase | fertig, wenn |
|---|---|
| 1 | jede Ansicht, jedes Feld, jede Aktion automatisch bedient; alle Tests grün; Fehlerliste abgearbeitet |
| 2 | Eigenschaftstest über alle Änderungen grün; Verlauf sichtbar |
| 3 | CODEANALYSE.md; keine offene Sicherheitslücke; Fuzz-Test ohne Absturz |
| 4 | Vorschläge entschieden; umgesetzte Punkte getestet; Aufgabenzeiten vorher/nachher |
| 5 | WERTUNG-RECHENKERN.md mit Entscheidungsvorlagen |

Nach jeder Phase: Commit und Push nach Freigabe, kurzer Bericht.

## Stand der Umsetzung

### Phase 1 – erledigt

`npm run test:e2e` (`test/e2e-test.js`, rund 90 s): **1.320 Prüfungen**, davon 510 Eingabefelder in 19 Ansichten und
Jahresansichten, jedes mit Kernvergleich, NaN-Prüfung, Rückgängig und zweifachem Wiederholen. Dazu ungültige Eingaben,
Anlegen/Löschen je Liste, Kette aus 60 Zufallsänderungen, Verlaufsgrenze, leere Kalkulation, Darstellung bei 1.440/1.024/390 px
mit Zeitmessung, Speichern → Öffnen, fünf fehlerhafte Dateien, Schemafehler, eingeschleustes HTML in 20 Texten, Prototyp-
Verschmutzung, Druck als PDF. Übernahme, CSV und Entwurf deckt weiterhin `npm run test:ui` ab.

Gefunden und behoben:

| Befund | Wirkung | Behebung |
|---|---|---|
| Negativer Gewinnsatz (−5 %) wurde angenommen | Kalkulation gesperrt, ohne dass der Nutzer den Grund am Feld sah | Eingaben prüfen den Wertebereich aus dem Schema (`feldAn`) und melden ihn am Feld |
| Rückgängig nach Wechsel des Kostenblocks einer Position | Nutzer blieb in der neuen Ansicht, die Position „verschwand“ | Rückgängig/Wiederholen springen an den Ort der Änderung (Ansicht und Auswahl) |
| „ungespeichert“ nach Rückgängig bis zum gespeicherten Stand | falscher Hinweis, unnötige Rückfrage beim Schließen | Vergleich mit dem gespeicherten Stand |
| Verteilung bei 1.440 px: Summe und „gleich“ abgeschnitten | Aktion nur nach seitlichem Scrollen | Spaltenköpfe brechen um; Aktionsspalte bleibt rechts stehen |
| 1.024 px mit offener Kennzahlenleiste: Kalender, Zuschläge, Verteilung abgeschnitten | Felder nicht erreichbar | Layout richtet sich nach der Breite des Inhalts (Container Query), nicht des Fensters |
| Risiko-Ansicht 296 ms beim ersten Zeichnen | spürbare Verzögerung | Kipppunkte per eingeschlossener Sekante statt Halbierung: 404 → 121 Durchrechnungen, Ergebnis gleich (≤ 4·10⁻¹⁰); jetzt 73 ms |

Bleibt als Hinweis: Bei 390 px scrollen Satzmatrix, Verteilung und Kipppunkte seitlich (bewusst; Tabellen mit vielen Spalten).

### Phase 2 – erledigt

| Punkt | Ergebnis |
|---|---|
| Eigenschaftstest | jede der 510 Feldänderungen: Rückgängig byte-gleich, Strg+Umschalt+Z und Strg+Y byte-gleich (Phase 1, Abschnitt 1) |
| Ketten | 60 Zufallsänderungen über alle Ansichten, ganz zurück und wieder vor (Abschnitt 4) |
| Sonderfälle | Übernahme als ein Schritt (`test:ui`); Variante sichern und übernehmen, Stand einfrieren, Fokus im Feld mit offener Eingabe, Entwurf nach Neuladen, Grenze 200, Neu/Öffnen leert (Abschnitte 5, 8, 9) |
| Verlauf als Liste | Knopf neben Rückgängig/Wiederholen: Schritte mit Feld, altem → neuem Wert, Ansicht, Uhrzeit; Klick springt über mehrere Schritte (eine Meldung, ein Neuzeichnen) |
| Meldung | „Rückgängig: Urlaub: 30 → 28“; leere Felder zeigen den geltenden Vorgabewert |
| Ort | Rückgängig springt zum Beginn der Änderung, Wiederholen zu ihrem Ergebnis (z. B. die neu angelegte Zeile) |
| ungespeichert | folgt dem gespeicherten Stand; Punkt am Speichern-Knopf, auch wenn der Vermerk in schmalen Fenstern entfällt |

Nebenbei: Kopfzeile bei 1.280–1.440 px entlastet (Titel kürzt sich zuletzt, Suchfeld schmaler, Vermerk kürzer); E2E jetzt
1.343 Prüfungen. Bewusst nicht umgesetzt: Verlauf über das Neuladen hinaus (der Entwurf hält die Akte, nicht den Verlauf).

### Phase 3 – erledigt

Ergebnis in [`CODEANALYSE.md`](CODEANALYSE.md): elf Befunde, alle behoben. Darunter drei schwere:
- negative Anwesenheit wurde gerechnet,
- Division durch null bei der Schichtlänge,
- Formel-Injektion im CSV-Export.

Dazu Prototyp-Schlüssel als Kennung, zwei Abweichungen zwischen Schema und Kern sowie die Monte-Carlo-Simulation im Hintergrund.

Neuer Fuzz-Test in `npm test`; 10.000 Läufe ohne Verletzung einer Invariante. Vier Umbauvorschläge zur Struktur stehen dort
zur Entscheidung.


### Phase 4 – Befund erledigt, Vorschläge entschieden (ENTSCHEIDUNGEN Nr. 36)

Ergebnis in [`UX-BEFUND.md`](UX-BEFUND.md). Alle schweren und kritischen Verstöße aus axe-core sind behoben und werden im
E2E-Test geprüft: Tabellenrollen, Überschriftenfolge, leere Spaltenköpfe, Tastaturzugang zu breiten Tabellen.

Acht heuristische Befunde (H1–H8) und acht Vorschläge (U1–U8) mit Nutzen und Aufwand stehen zur Entscheidung. Empfohlen:
U2, U6 und U8 sofort, dann U1/U4, U3, U7, zuletzt U5 (eine Kostenansicht statt sechs Ressourcenseiten).

### Phase 5 – erledigt

Ergebnis in [`WERTUNG-RECHENKERN.md`](WERTUNG-RECHENKERN.md). Geprüft wurden 13 Merkmale: 5 vorhanden, 4 teilweise,
4 fehlen.

- **Stärken:** Kostenträger, Risiko, Vertragsmechanik, Nachvollziehbarkeit.
- **Excel-Erbe:** Jahr als Zeiteinheit, Ressourcen als Eingabe, Risiko als Pauschalsatz, Excel-Modus im Kern.
- **Zur Entscheidung:**
  - neun Vorschläge (K1–K9)
  - vier Vorlagen (W1 Risikosatz, W2 Zeitauflösung, W3 Herkunft der Ressourcen, W4 Excel-Modus)
  - ein Fahrplan in fünf Schritten

Alle Vorlagen wurden am 11.12.2026 entschieden: ENTSCHEIDUNGEN Nr. 31–36. Abweichend vom Vorschlag gilt im Anlauf 80 % → 100 % in 3 Monaten.

Umsetzung Block 1 (U2 Abweichung an den Kennzahlen, U6 Jahreswerte ausfüllen/einfügen/fortschreiben, U8 Wochenraster per Tastatur): erledigt, siehe UX-BEFUND.md Abschnitt 5.

Umsetzung Block 2 (K1 Risikosatz aus der Simulation, K3 Anlaufkurve): erledigt, siehe ENTSCHEIDUNGEN.md Nr. 31 und 33.

Umsetzung Block 3 (U1 Arbeitsliste bis zur Abgabe, U4 Prüfhinweise am Feld mit Gehe zu und Beheben): erledigt, siehe UX-BEFUND.md Abschnitt 5.

Umsetzung Block 4, Teil 1 (U3 Wirkung am Zahlenfeld, U7 Schnellstart a und c): erledigt, siehe UX-BEFUND.md Abschnitt 5.
Umsetzung Block 4, Teil 2 (K2 Saisonprofile mit Spitzenregel je Lohngruppe, Anlauf je Monat): erledigt, siehe ENTSCHEIDUNGEN.md Nr. 32.

## Weitere Punkte aus der Durchsicht (12.12.2026)

Anmerkungen des Auftraggebers, aufgenommen als U9–U11. Befund und Vorschlag stehen hier; die Vorschläge werden vor der Umsetzung
einzeln zur Entscheidung vorgelegt. Entschieden am 12.12.2026: ENTSCHEIDUNGEN.md Nr. 38 (U9, U11 wie vorgeschlagen; in Light ist
der Anlauf sichtbar, Saisonprofil und Spitzen nur, wenn genutzt) und Nr. 37 (U10).

### U9 – Erklärtexte schlanker, als Tooltip

- **Befund:** Viel Erklärtext steht dauerhaft in den Ansichten:
  - 19 Kopftexte unter den Überschriften
  - 79 Hinweisabsätze
  - 61 Erläuterungen unter Feldern
  - dazu je Schritt der Hilfetext in der Seitenleiste rechts
- **Vorschlag:**
  - Erläuterungen unter Feldern werden zu einem ⓘ neben der Beschriftung. Der Text erscheint bei Zeigen und bei Tastaturfokus
    und ist über `aria-describedby` angebunden, damit er auch per Tastatur, Touch und Screenreader erreichbar bleibt.
  - Kopftexte werden auf einen Satz gekürzt; der Rest kommt in den Hilfetext des Schritts.
  - Hinweisabsätze werden sortiert:
    - Regeln, die Geld oder Freigabe betreffen, bleiben sichtbar.
    - Bedienhinweise kommen ins ⓘ oder in die Hilfe (Taste ?).
  - Die Prüfhinweise am Feld aus U4 bleiben sichtbar, weil sie Handlungsbedarf zeigen.
- **Vorbild:** Prozesszeitentool, Ansicht „Fokus“: Kennzahlen in einer kompakten Reihe, die Erläuterung als Tooltip.
- **Messung:** Höhe der Ansichten bei 1.280 px vorher und nachher. Ziel: Projekt, Kalender, Zuschläge und Risiko ohne Scrollen bis
  zum ersten Eingabeblock.
- **Umgesetzt (12.12.2026):**
  - Alle Erläuterungen an Eingabefeldern und Verlaufszeilen sind ein ⓘ (29 im Referenzfall, mit Detailansichten), auch die
    Hebel der Varianten. Erläuterungen unter reinen Anzeigewerten bleiben sichtbar, weil sie Werte tragen („EBITA 9,8 %“).
  - 14 Kopftexte auf einen Satz gekürzt; Treiber, Schnellwahl, fix/variabel, Prüfsumme und „pflegt, was nur sie kennt“ stehen jetzt in
    der Hilfe des Schritts.
  - Hinweisabsätze: geprüft, unverändert. Die meisten sind Rechenwege oder Regeln zu Geld und Freigabe. Die vier Bedienhinweise unter
    Tabellen („Zeile wählen für …“) sind je eine Zeile und bleiben als Lesehilfe.
  - Messung bei 1.280 × 900 px im Referenzfall (Voll, Detail offen): Summe der Ansichtshöhen 25.355 → 24.608 px (−2,9 %), Projekt
    −175 px, Preisbausteine −116 px, Zuschläge −92 px. Das erste Eingabefeld lag in Projekt, Kalender und Zuschläge schon vorher ohne
    Scrollen im Bild; Risiko beginnt mit Auswertungen. Der erste Eingabeblock endet bei Kalender 551 → 511 px, Zuschläge 908 → 889 px.

### U10 – Schichtplanung und Abdeckungsplanung des Prozesszeitentools

- **Befund:**
  - Das Wochenraster der Schichtmodelle (Schritt 4) liefert Leistungsstunden, Bruttofaktor und gewichteten Schichtzuschlag.
  - Seit Nr. 16 liefert die Übergabe des Prozesszeitentools Brutto-FTE, Abdeckungsstunden, Zuschlagsanteil und steuerfreien Anteil
    aus seiner Abdeckungsplanung (`src/uebernahme.js`, führende Felder).
  - Mit Übergabe gilt das Schichtmodell der Kalkulation nur noch im Excel-Modus oder für Funktionen ohne Übergabe.
  - Die Schichtplanung ist damit perspektivisch doppelt.
- **Vorschlag:**
  - Das Prozesszeitentool ist führend für Schichtmodell und Abdeckung.
  - Das Schichtmodell wird mit der Übergabe geliefert (Name, Zonen, Zuschlagsstunden). Die Kalkulation zeigt es nur an und
    übersteuert es höchstens mit Begründung, wie die übrigen führenden Felder.
  - Das eigene Wochenraster bleibt nur für Kalkulationen ohne Prozesszeitentool (Grobkalkulation, Nachträge) und für die
    Excel-Abnahme.
  - Im Light-Modus (U11) ist es ausgeblendet. Schritt 4 entfällt in der Navigation, solange alle Funktionen aus der Übergabe kommen.
- **Entschieden (Nr. 37):** Das Wochenraster bleibt in Etappe 1 vollwertig, damit die Kalkulation als eigenständiges Werkzeug vollwertig ist. Mit Übergabe
  gilt das Prozesszeitentool wie bisher. Die Doppelung löst Etappe 2 mit einem Schichtmodell für alle Module; der Vorschlag oben ist
  damit Anforderung an Etappe 2.
- **Abhängigkeit:**
  - Nr. 34 (Prozesszeiten in der Übergabe) wartet auf PR #96 im Prozesszeitentool.
  - Die Erweiterung der Übergabe um die Schichtmodelle gehört in denselben Schritt.
  - Nr. 35 (Excel-Modus nach dem Pilot auslagern) nimmt dem Raster den letzten Pflichtgrund.

### U11 – Light-Modus

- **Befund:** Alle 22 Schritte und alle Funktionen sind immer sichtbar. Prozesszeitentool (Ansichten Fokus, Einfach, Standard,
  Alles; Wahl je Browser gemerkt) und Lagerplaner (Fokus-Ansicht der Artikeltabelle mit Kernspalten) blenden Funktionen nach Stufe aus.
- **Vorschlag:**
  - Zwei Stufen, „Light“ und „Voll“, umschaltbar im Kopf und je Browser gemerkt. Neue Nutzer starten in „Light“.
  - Light blendet aus:
    - Schichtmodelle nur, wenn alle Funktionen aus einer Übergabe kommen (Nr. 37); Sonderprozesse, Varianten und Verhandlung
    - Kundenformat und Open Book im Kostenausweis
    - Korrelationen und Ereignisse der Simulation
    - Sätze je Jahr und je Kostenposition (nur Schnellwahl)
    - Optionszeitraum, Bandpreise und Lose
  - Light zeigt: Übernahme, Kalender und Lohn, Preisbausteine, Ressourcen, Zuschläge (Standard und Schnellwahl), Verteilung,
    Preisblatt, Risikosatz-Vorschlag, Prüfungen, Summary, Stände und Angebot.
  - Ausgeblendet heißt nicht gelöscht:
    - Hat eine Kalkulation Werte in einer ausgeblendeten Funktion, bleibt diese sichtbar und ist markiert („in Light ausgeblendet,
      hier genutzt“).
    - Rechnung, Prüfungen und Arbeitsliste gelten unverändert.
  - Die Erklärtexte aus U9 sind in beiden Stufen gleich schlank. „Voll“ blendet keine Texte wieder ein, nur Funktionen.
- **Prüfung:** E2E je Stufe:
  - alle sichtbaren Ansichten ohne Fehler
  - eine Kalkulation mit Werten in ausgeblendeten Funktionen rechnet in beiden Stufen gleich
  - Umschalten ist kein Rückgängig-Schritt

### Einordnung in die Reihenfolge

Ersetzt durch die Etappen unten (ENTSCHEIDUNGEN Nr. 37).

## Etappen (ENTSCHEIDUNGEN Nr. 37)

### Etappe 1 – vollwertiges eigenständiges Kalkulationstool

| Schritt | Inhalt | Stand |
|---|---|---|
| Block 1–3 | U2, U6, U8 · K1, K3 · U1, U4 | erledigt |
| Block 4 | U3 Wirkung am Feld, U7 Schnellstart (a, c) | erledigt |
| Block 4 | K2 Monatsprofile mit Spitzenregel je Lohngruppe; Anlauf je Monat | erledigt |
| Block 5 | U11 Light-Modus, U9 Erklärtexte als Tooltip (entschieden: Nr. 38) | erledigt |
| Block 6 | U5 eine Kostenansicht statt sechs Ressourcenseiten | offen |
| Block 7 | U7 (b) Grobkalkulation; Vorlage zur Herkunft der Richtwerte vorher | offen |
| Schnittstelle | Nr. 34 Prozesszeiten in der Übergabe | nach PR #96 |
| Pilot | ein reales Angebot vollständig in der Kalkulation, Kurzanleitung, Befunde beheben | offen |
| Abschluss | Excel-Modus auslagern (Nr. 35) | nach dem Pilot |

- **Nicht in Etappe 1:** Stammdaten je Gesellschaft. Sie sind technisch vorgesehen und abgeschaltet und kommen mit Etappe 2.
- **U10:** Das Wochenraster bleibt vollwertig. Die Auflösung der Doppelung ist eine Anforderung an Etappe 2.

### Etappe 2 – vereintes Werkzeug (eigener Arbeitspfad)

- Eigenes Repository, eigener Arbeitsplan. Start nach der Abnahme von Etappe 1. calc-complete bleibt das eigenständige Werkzeug.
- Zuerst eine Entscheidungsvorlage zu:
  - Architektur
  - gemeinsamer Projektdatei
  - Modulen Prozess, Lager und Kalkulation
  - Übernahme der Rechenkerne aus den drei Werkzeugen
  - Verhältnis zu den Einzelwerkzeugen
- Anforderungen:
  - ein Schichtmodell für alle Module (U10)
  - Stammdaten über alle Module
  - eine Kostenansicht (U5), Light-Modus (U11), Arbeitsliste (U1), Wirkung am Feld (U3)
