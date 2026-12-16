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

## Fremdeinschätzung vom 12.12.2026 (geprüft)

Eine andere KI hat Rechenkern und Oberfläche bewertet: 6 kritische Kernbefunde, 8 Plausibilitätslücken, 5 UX- und 5 Eingabebefunde,
dazu ein Zielbild mit sechs Arbeitsräumen. Jede Aussage ist gegen Code und Messung geprüft (Referenzfall A, Playwright bei
1.280–1.920 px). Die Originaldatei ist nicht eingecheckt; Befunde und Urteile stehen hier.

**Eigene Lücke:** Die Codeanalyse (Phase 3) und die Wertung des Rechenkerns (Phase 5) haben R1–R4 und U12 nicht gefunden. Die Tests
prüfen die OtO-Werte nur gegen V6.1 im Excel-Modus und keine schnelle Tastatureingabe.

### Urteile

| Neu | Quelle | Befund | Urteil | Beleg |
|---|---|---|---|---|
| R1 | K-01 | OtO-Werte der Summary aus Blocksummen statt Laufzeitumsatz und Überleitung | zutreffend | Fall A, Preis von Hand −10 % auf Baustein 1: OtO-Umsatz × Laufzeit 3.698.536 €, Laufzeitumsatz 3.529.488 €; EBITA 364.164 € gegen 195.116 €. Implementierung „keine Verrechnung“: EBITA 364.164 € gegen 94.453 €. Ohne Verteilung: OtO unverändert, Überleitung −3,06 Mio. €. Die Summary zeigt beide Werte auf derselben Karte. Gross Profit mit den Standardsätzen HV + BU (`otoWerte`, `src/kalk-kern.js:514`). |
| R2 | K-02 | FTE des Fremdpersonals im Teiljahr zu niedrig | zutreffend | `src/kalk-kern.js:1384` teilt Teiljahresstunden durch volle Jahresstunden; `src/varianten.js:118` rechnet richtig. Wirkt auf FTE gesamt, Umsatz je FTE und Vollkosten-Stundensatz. |
| R3 | K-06 | Kurze Schichttage ergeben 0 Schichten und 0 € Personal | zutreffend | Fall A, Modell des Staplers mit 3 h an fünf Tagen: Bruttofaktor −1, Brutto-FTE 0, Kosten 0 €, kein Fehler (`Math.round(s / az)`, `src/kalk-kern.js:159`). |
| R4 | K-05 | `0.500` wird als 500 gelesen | zutreffend | `liesZahl`, `src/app/01-grundlagen.js:40`. Im Prozentfeld wird aus 0,5 % so 500 %. |
| R5 | P-01 | Fehlende Abschreibungsjahre und negative Werte sperren nicht | zutreffend | Investition ohne `vonJahr`/`bisJahr`: 0 €, kein Hinweis. Negative Planmenge, FTE, Tarif und Positionsmenge: kein Fehler in Kern und Schema. |
| R6 | K-03 | Mehr Krankheit macht Personal mit Übergabe billiger | teilweise | Prämisse „billiger“ falsch: 10 → 20 Krankheitstage kosten mit Brutto-FTE aus der Übergabe +341 €, ohne Übergabe +62.543 €. Der Kern stimmt (das Prozesszeitentool ist führend), im Risikolauf ist der Parameter aber nahezu wirkungslos und unterschätzt das Risiko. |
| R7 | K-04 | Stufen im Mengen-Szenario | teilweise | Bei Menge 0 unterschreiten die Kosten die Mindestbesetzung (r0 = 5,02 FTE, Mindestbesetzung 2: Kosten wie 1,67 FTE). Der Sprung bei −1 % Menge (6 → 5 Personen, −16,7 %) ist gewollt. Der vorgeschlagene Delta-Ansatz verschlechtert Menge 0 auf 1,02 FTE und wird nicht übernommen. |
| R8 | P-03 | Abschreibung länger als der Vertrag ohne Hinweis | zutreffend | `bisJahr` 2034 bei Vertrag bis 2030: 30 Monate Abschreibung, 100 % im Vertrag, kein Hinweis. |
| R9 | P-04 | Wochenstunden im Implementierungsteam fest 40 h | zutreffend | `teamSatz`, `src/kalk-kern.js:464`, `:472`. Wirkung klein, je Teamzeile überschreibbar. |
| R10 | P-07 | Anlauf doppelt mit Übergabe möglich | teilweise | Der Anlauf skaliert Brutto-FTE aus der Übergabe. Doppelt nur, wenn die Planung im Prozesszeitentool den Anlauf schon enthält (dort über Szenarien möglich). |
| R11 | P-08 | Bandpreise mit fünf Stützstellen | teilweise | `src/kalk-kern.js:1079`. Mit Stufen kann das Maximum der Stückkosten zwischen zwei Stützstellen liegen; nicht gemessen. |
| R12 | P-06 | Obergrenze im Risikosatz-Vorschlag nur aus Standardsätzen | teilweise | `src/monte-carlo.js:245`. Nur bei Sätzen je Block oder Jahr mit Summe nahe 100 %; dann meldet der Vorschlag „Kalkulation gesperrt“, ohne Absturz. |
| R13 | P-02 | Wartung über das Abschreibungsende hinaus | teilweise | Der Kern folgt Nr. 17 („solange die Anlage im Einsatz ist, unabhängig von der Abschreibungsdauer“). Falsch ist der Schematext von `einsatzBisJahr` („sonst bis zum Ende der Abschreibung“). Der Kern bleibt, der Text wird berichtigt. |
| R14 | P-05 | Plan-EBITA und Risikobasis laufen auseinander | teilweise | Prämisse falsch: Am Planpunkt gleich, gemessen bei Preis von Hand ×1, ×0,9, ×0,7 (Differenz 0 €). Innerhalb der Szenarien rechnet das Risikomodul Umlagen umsatzproportional, die Überleitung als Betrag. Das ist eine Fachfrage. |
| U12 | E-01 | Schnelle Eingabe geht beim Neuzeichnen verloren | zutreffend, Ursache anders | Playwright ohne Pause zwischen Taste und Tab: Satzmatrix, 7. Eingabe landet wieder in „Gewinn“; Kalender, „12“ in 2030 wird zu „112“ in 2029. Mit 30 ms Abstand fehlerfrei. Der Fokus wird wiederhergestellt (`src/app/03-rahmen.js:52`, `:72`), aber ein noch nicht übernommener Wert im aktiven Feld wird überschrieben. |
| U13 | E-03 | Enter bleibt im Feld | zutreffend | `src/app/03-rahmen.js:358`. |
| U14 | U-02 | Schritt-Titel doppelt (Kopfzeile und Seitenkopf) | zutreffend | Seitenkopf 77 px, bei schmaler Breite 117 px. |
| U15 | E-05 | Restprozente in der Verteilung von Hand | teilweise | Prämisse überholt: „Offene verteilen“ (Schlüssel, gleich, wie Position), je Zeile „gleich“ und „lösen“ gibt es seit Task 32. Es fehlt „Rest auf 100 %“ je Zeile. |
| U16 | U-05 | Formulare zu hoch | teilweise | Projekt 1.138 px, Kalender 1.420 px (nach U9). Die versprochenen „~40 % weniger“ sind nicht belegt. |
| U17 | U-01 | Kennzahlenleiste nimmt Breite, Tabellen scrollen seitlich | teilweise | Prämisse „greift permanent ab 1.366–1.440 px“ falsch: Die enge Darstellung gilt bis Arbeitsbreite 780 px (bei 1.366 px sind es 818 px). Seitlich scrollen bei 1.366 px Tabellen in 6 Ansichten, bei 1.440 px in 4. Übersehen: Die Leiste lässt sich schon einklappen (›); dann scrollt bei 1.366 und 1.440 px nur noch eine Tabelle (Kalender). Eingeklappt sind die Kennzahlen aber nicht mehr sichtbar. |
| U18 | U-03 | 22 Schritte, Positionen auf vier Seiten | zutreffend | Deckt sich mit U5 (Block 6). Neu ist die Bündelung über die Kosten hinaus (Kalender, Lohn und Schicht; Personal und Overhead). |
| U19 | U-04 | Detail unter der Tabelle | teilweise | Zutreffend für alle Listen. Einzelne Felder sind schon in der Tabelle bearbeitbar (FTE je Jahr, Mengen). Das seitliche Detail steht bereits in U5. |
| U20 | E-02 | Werkzeugleiste der Jahreswerte erscheint bei jedem Fokus | zutreffend | `src/app/03b-jahreswerte.js:108`. Sie verdeckt die Zeile darunter. Abwägung: Ohne automatisches Erscheinen wird sie schwer auffindbar (U6). |
| U21 | E-04 | Statuszeile unter jedem Jahresfeld | zutreffend | 18 px je Verlaufszeile. „Geändert“ darf nicht nur farbig markiert werden (Barrierefreiheit). |
| – | Anhang | Stärken und Schwächen, Eignung je Einsatzfall | nicht prüfbar | Wertungen ohne Messung. Die Schwächen decken sich mit U5, U17 und U18. |
| – | Anhang | Zielbild sechs Arbeitsräume | Vorschlag | Geht über U5 hinaus; fließt als Entscheidungsvorlage in Block 6. Monte-Carlo „eingeklappt“ leistet Light (U11) teilweise schon. |

### Folgen für Etappe 1

- **Block 5a – Rechenfehler** (vor allen weiteren Oberflächenänderungen, keine Grundsatzentscheidung nötig):
  - R1 OtO im Standard aus Laufzeitumsatz und Überleitung (Angebot und Walkaway); Gross Profit aus den Umlagen HV und BU der
    Blöcke. Excel-Modus unverändert (Abnahme gegen V6.1).
  - R2 FTE des Fremdpersonals mit den Stunden des Teiljahrs (wie `varianten.js`).
  - R3 Belegter Tag mindestens eine Schicht; Wochenarbeitszeit aus den belegten Stunden. Fehler, wenn eine Funktion mit Bedarf 0
    Leistungsstunden hat. Excel-Modus prüfen und, wenn V6.1 genauso rundet, dort unverändert.
  - R4 Tausenderpunkt nur mit führender Ziffer 1–9.
  - U12 Ein noch nicht übernommener Wert im aktiven Feld bleibt beim Neuzeichnen erhalten (Wert und Auswahl übertragen).
  - R5 Abschreibungsjahre Pflicht; negative Mengen, FTE, Stunden, Tarife und Preise sind Fehler (Kern und Schema `min: 0`).
  - R6 Risikolauf: Krankheit skaliert Brutto-FTE aus der Übergabe mit Anwesenheit Plan ÷ Anwesenheit Szenario.
  - R7 Mindestbesetzung im Mengen-Szenario einhalten: Faktor mindestens Mindestbesetzung ÷ r0.
  - **Prüfung:** Regressionstests je Punkt, wie in der Fremdeinschätzung vorgeschlagen: Fall A mit Preis von Hand und
    „keine Verrechnung“ gegen die Überleitung, Teiljahr mit Fremdpersonal gegen `varianten.js`, Krankheit mit Übergabe teurer,
    Stufen bei Menge 0 und um eine Stufe, `liesZahl` (`0.500` → 0,5, `1.500` → 1.500, `1.500,50` → 1.500,5), Schichtmodell
    mit 3 h/Tag > 0 €. Dazu ein E2E-Test für schnelle Eingabe ohne Pause. Golden-Tests gegen V6.1 bleiben grün.
  - **Umsetzung (erledigt):**
    - R1: Fall A mit Preis von Hand −10 % ergab OtO-EBITA 364.164 € gegen 195.116 € in der Überleitung; jetzt gleich, ebenso
      mit Implementierung „keine“ und mit Verteilungslücke. Gross Profit = EBITA + HV + BU der Blöcke.
    - R2: Teiljahr mit 2 FTE Fremdpersonal ergab 1,19 FTE; jetzt 2,00 wie die Kennzahlen.
    - R3: Stapler mit 3 h/Tag kostete 0 €; jetzt 0,90 Brutto-FTE und 48.739 €. Die Wochenarbeitszeit kommt weiter aus Stunden
      je Schicht × Schichten; die Mindestschicht reicht, damit belegte Tage Leistungsstunden haben. Der Excel-Modus rundet wie
      V6.1 und meldet einen Hinweis; `pruefe` meldet ein Schichtmodell ohne belegte Stunden bei Funktionen ohne Brutto-FTE.
    - R4: `0.500` → 0,5, `0.125` → 0,125; `1.500` → 1.500, `1.500,50` → 1.500,5, `12.345.678` und `-1.000` unverändert.
    - R5: Kern meldet negative Werte als Fehler; Schema mit `min: 0`; Abschreibungsjahre Pflicht.
    - R6: Krankheit 10 → 20 Tage mit Brutto-FTE aus der Übergabe: +341 € vorher, jetzt +57.668 € (Grobrechnung +62.543 €).
    - R7: Mindestbesetzung bleibt Untergrenze des Kostenfaktors, auch bei Menge 0.
    - U12: Schnelles Tippen ohne Pause in Zuschlagsmatrix und Kalender landet im richtigen Feld; kein Rücksprung des Fokus.
    - R13 vorgezogen: Schema-Text zu `einsatzBisJahr` nennt den Einsatz über die Abschreibung hinaus.
    - Tests: `block5a-test.js` (18 Prüfungen, 14 davon scheitern mit dem alten Kern), OtO-Block im Kostenträgertest (247),
      Teiljahr mit Fremdpersonal (83), E2E Abschnitt 19 (1.565 Prüfungen), Fuzz 1.500 Läufe. Golden-Tests gegen V6.1 grün.
- **Block 5b – Hinweise und kleine Eingabehilfen:**
  - R8 gelber Hinweis bei Abschreibung über das Vertragsende ohne Restwert.
  - R9 Wochenstunden im Implementierungsteam aus dem Kalender (Overhead: eigener Kalender).
  - R10 gelber Hinweis bei aktivem Anlauf und Brutto-FTE aus der Übergabe.
  - R11 Sprungstellen der Treiber als zusätzliche Stützstellen der Bandpreise.
  - R12 Obergrenze aus den höchsten Sätzen über Jahre und Blöcke.
  - R13 Schematext von `einsatzBisJahr` nach Nr. 17.
  - U13 Enter springt in Tabellen eine Zeile tiefer, Umschalt+Enter eine höher; außerhalb von Tabellen wie Tab.
  - U14 Seitenkopf ohne doppelten Titel: Kopfzeile trägt den Titel, darunter eine Zeile mit Satz und Aktionen.
  - U15 „Rest auf 100 %“ je Zeile der Verteilung.
  - **Umsetzung (erledigt):**
    - R8: Hinweis „Abschreibung bis …, der Vertrag endet …; ohne Restwert trägt der Vertrag den ganzen Anschaffungswert“.
    - R9: Overhead im Implementierungsteam mit Stunden je Tag seines Kalenders × 5, Fremdpersonal mit Stunden je Tag × 5; Excel-Modus
      40 h wie V6.1; Anlaufteam ohne Funktion bleibt bei 40 h, je Zeile überschreibbar.
    - R10: Hinweis mit den Funktionen, deren Brutto-FTE oder Stunden aus der Übergabe der Anlauf zusätzlich hebt.
    - R11: Sprungstellen der Stufen als zusätzliche Stützstellen (höchstens 60). Fall A, Lager mit Treiber, Band 80–125 %:
      fünf Stützstellen 4,0384 €, jetzt 4,2278 €; ein Raster aus 91 Punkten findet höchstens 4,2223 €.
    - R12: Obergrenze aus den höchsten Sätzen über Jahre, Blöcke und Positionen mit eigenen Sätzen. Fall A mit Gewinn 60 % im
      Personalblock: vorher „Kalkulation gesperrt“, jetzt Vorschlag 2,92 %.
    - R13: in Block 5a vorgezogen.
    - U13: Enter übernimmt und springt in Tabellen in dieselbe Spalte der nächsten Zeile, Umschalt+Enter zurück; außerhalb von
      Tabellen wie Tab; in der letzten Zeile bleibt der Fokus.
    - U14: Seitenkopf ohne Gruppe und Titel (Überschrift bleibt für Vorleser), Satz und Aktionen in einer Zeile. Damit der Titel in
      der Kopfzeile ganz bleibt, schrumpfen dort zuerst Suche und Projektname; unter 1.366 px zeigt „Speichern“ nur das Symbol.
      Gemessen in allen 23 Ansichten bei 1.280 und 1.366 px, auch mit Rückgängig-Knöpfen: Titel ganz, kein Überlauf.
    - U15: Knopf „Rest“ je Zeile mit festen Anteilen unter 100 %: der Rest geht gleich verteilt an die leeren Plan-Preisbausteine
      mit Menge, ohne leere an den größten Anteil.
    - Tests: `block5b-test.js` (16 Prüfungen, 7 davon scheitern mit dem alten Kern), E2E Abschnitt 20 (1.573 Prüfungen).
- **Entscheidungsvorlagen vor Block 6** (einzeln vorzulegen):
  - R14 Umlagen im Risikolauf: umsatzproportional (heute) oder als Betrag wie in der Überleitung. **Entschieden:** umsatzproportional
    bleibt (ENTSCHEIDUNGEN Nr. 39).
  - U17 Kennzahlen: waagerechte Leiste unter dem Kopf statt rechter Spalte, oder rechte Spalte unter 1.500 px eingeklappt mit
    den drei wichtigsten Kennzahlen im Kopf. **Entschieden:** unter 1.500 px eingeklappt, Streifen oben im Arbeitsbereich (Nr. 39).
  - U18 Navigation: Arbeitsräume (Vorschlag: sechs) statt 22 Schritte, mit U5 als Kern. **Entschieden:** 16 Schritte in den
    sechs Gruppen (Nr. 39).
  - U20 Werkzeugleiste der Jahreswerte: nur über Symbol am Feld und Tastenkürzel, oder weiter beim Fokus, aber neben dem Feld. **Entschieden:**
    Zeichen ⋯ am Feld, Leiste per Klick oder Alt+↓ (Nr. 39).
  - U21 Statuszeile unter Jahresfeldern: ersetzen durch Zeichen am Feld mit Tooltip, oder behalten. **Entschieden:** Δ am Feld,
    Zeile entfällt (Nr. 39).
  - U16 Dichte: Karten- und Feldabstände enger, Messung vorher und nachher; waagerechte Feldzeilen nur, wenn die Messung es trägt.
    **Entschieden:** keine allgemeine Verdichtung, neue Messung nach Block 6 (Nr. 39).
- **Block 6** wird U5 mit den Entscheidungen zu U17–U21 und U19 (Detail seitlich, häufige Felder in der Tabelle). Umfang nach
  Nr. 39: Navigation mit 16 Schritten (Kalender, Lohn & Schicht; Personal & Overhead; Sachkosten & Investitionen mit Block-Filter),
  Kennzahlenstreifen und eingeklappte Spalte unter 1.500 px, Zeichen ⋯ für die Werkzeugleiste, Δ statt Statuszeile, Kalendertabelle
  ohne seitliches Scrollen, danach Messung der Seitenhöhen (U16).
  **Umgesetzt** (Umsetzung unter Nr. 39): 16 Schritte mit Reitern, Sachkosten-Übersicht mit Preis und Stückzahl in der Tabelle (U19),
  Streifen und eingeklappte Spalte, ⋯ links im Feld, Δ an der Jahreszahl. Mit geschlossener Spalte scrollt bei 1.280–1.920 px keine
  der 23 Ansichten seitlich. Seitenhöhe 8.506 → 8.767 px (+3,1 %: Streifen +2,5 %, Reiter +1,0 %, U21 −0,4 %). E2E Abschnitt 21.
- **Abnahme vor dem Pilot** (ergänzt): 1.366 × 768 und 1.440 × 900 ohne seitliches Scrollen in den Standardtabellen;
  Tastaturdurchlauf ohne Maus (5 Positionen anlegen, verteilen, Excel-Bereich einfügen).
  - **Ergebnis (15.12.2026):**
    - **Breite:** 24 Ansichten bei 1.366 und 1.440 px, Light und Voll, Detail der ersten Zeile und alle Abschnitte offen. Mit
      geschlossener Kennzahlenspalte kein Befund. Mit offener Spalte scrollten bei 1.366 px Investitionen (+138 px), Preisblatt (+65)
      und Risiko (+32), bei 1.440 px Investitionen (+64). Behoben: unter 860 px Arbeitsbreite engere Zellen, die Spalte „Herkunft“
      wandert als Chip an den Namen, Trennstellen in „Abschreibung“ und „Kosten/Einheit“. Danach kein Befund.
    - **Tastatur:** neu → leer, fünf Preisbausteine mit Namen, Mengen 5 × 3 Jahre aus Excel, eine Kostenposition, gleichmäßig
      verteilen, Strg+Z. Vorher nicht machbar: Die Mengen standen in der Tabelle nur zur Ansicht, ein Mengengerüst aus Excel ging
      nur je Baustein ins Detail; nach „+ Preisbaustein“ blieb der Fokus auf dem Knopf (80 Tasten bis zum Namen). Behoben:
      Mengen je Jahr als Felder in der Tabelle (leer = wie Vorjahr, Strg+V füllt Bausteine × Jahre in einem Schritt), Alt+N legt
      in jeder Liste einen Eintrag an und setzt den Fokus in seinen Namen (12 statt 80 Tasten je Baustein), die Suche nimmt mit
      Enter den Treffer, dessen Titel mit der Eingabe beginnt. Ganzer Durchlauf: 177 Tasten einschließlich aller Eingaben,
      bei 1.366 und 1.440 px. E2E Abschnitt 23.

## Etappen (ENTSCHEIDUNGEN Nr. 37)

### Etappe 1 – vollwertiges eigenständiges Kalkulationstool

| Schritt | Inhalt | Stand |
|---|---|---|
| Block 1–3 | U2, U6, U8 · K1, K3 · U1, U4 | erledigt |
| Block 4 | U3 Wirkung am Feld, U7 Schnellstart (a, c) | erledigt |
| Block 4 | K2 Monatsprofile mit Spitzenregel je Lohngruppe; Anlauf je Monat | erledigt |
| Block 5 | U11 Light-Modus, U9 Erklärtexte als Tooltip (entschieden: Nr. 38) | erledigt |
| Block 5a | Rechenfehler aus der Fremdeinschätzung: R1–R7, U12 | erledigt |
| Block 5b | Hinweise und Eingabehilfen: R8–R13, U13–U15 | erledigt |
| Vorlagen | R14, U16, U17, U18, U20, U21 einzeln zur Entscheidung | erledigt (Nr. 39) |
| Block 6 | U5 eine Kostenansicht statt sechs Ressourcenseiten, mit den Entscheidungen zu U16–U21 | erledigt |
| Block 7 | U7 (b) Grobkalkulation mit Richtwerttabelle (Nr. 40): Startwerte aus dem PCF-Katalog und Fall C, Kennzeichen „Richtwert“ mit Bestätigen, Vermerk in Summary und Angebot; Fläche und Miete sind Eingaben | erledigt |
| Schnittstelle | Nr. 34 Prozesszeiten in der Übergabe | nach PR #96 |
| Abnahme | Breite 1.366/1.440 px (auch mit offener Kennzahlenspalte) und Tastaturdurchlauf, Befunde behoben | erledigt |
| Jahresraster | Nr. 41: „Liste | Jahre“ in den Listen mit Jahreswerten, Einfügen, Pfeiltasten, Strg+D/R | erledigt |
| Erklärtexte | Nr. 42: Erklärtexte als Tooltip am Begriff, Einleitungssatz am Titel; Pflichttexte bleiben sichtbar | erledigt |
| UX-Schnellgewinne | aus der Prüfung der Mistral-Vorschläge ([PRUEFUNG-MISTRAL.md](PRUEFUNG-MISTRAL.md)): Entwurf verzögert sichern (E2), nächste/vorige Position im Detail (Z2), Sprung per Schrittnummer und zum nächsten Befund (X3), geänderte Eingaben gegen gespeicherten Stand markieren (Y3). Umgesetzt: Entwurf 0,8 s nach der letzten Eingabe, beim Verlassen der Seite sofort; Alt+↑/↓ und ‹ › im Detail, Fokus bleibt im selben Feld; „/ 9 Enter“ springt zu Schritt 9, F8/Umschalt+F8 zum nächsten Befund (rot zuerst) mit Fokus im Feld; blauer Balken am Feld mit altem Wert im Tooltip, Listeneinträge über die Kennung verglichen. E2E Abschnitt 26 | erledigt |
| lp-layout | neues Übergabeformat Fahrwege Lagerplaner → Prozesszeitentool (Cockpit ▸ Wege & Bewegung), mit Golden-Beispiel und Tests; betrifft Lagerplaner und Prozesszeitentool | nach PR #96 |
| Pilot | ein reales Angebot vollständig in der Kalkulation, Kurzanleitung, Befunde beheben | offen |
| Abschluss | Excel-Modus auslagern (Nr. 35) | nach dem Pilot |
| Vorlagen | Projektakte als Vorlage für neue Angebote (X5); Ablage klären (OFFENE-PUNKTE 6) | nach dem Pilot |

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
