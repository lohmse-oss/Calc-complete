# Codeanalyse

Stand 11.12.2026, Phase 3 des Arbeitsplans. Umfang: Rechenkern, Schema, Risiko, Monte-Carlo, Varianten, Übernahme,
Stammdaten (rund 3.300 Zeilen) und die Oberfläche (15 Teile, rund 2.800 Zeilen), dazu der Build.

## Vorgehen

| Prüfung | Werkzeug | Umfang |
|---|---|---|
| Kern-Invarianten | `test/fuzz-test.js` (neu, in `npm test`) | Referenzfälle A–D zufällig verändert: Zahlen im Wertebereich des Schemas (0, Grenzen, ×10, sehr groß/klein), Listeneinträge entfernt, Haken umgelegt, optionale Felder gelöscht. 10.000 Läufe mit fünf Startwerten, in `npm test` 600 |
| Oberfläche | `test/e2e-test.js` (Phase 1) | 1.348 Prüfungen, darunter eingeschleustes HTML, Prototyp-Verschmutzung, fehlerhafte und übergroße Dateien, CSV-Formeln |
| Ausgaben ohne `esc` | Skript über alle Verkettungen in HTML-Zeichenketten | 243 Stellen mit 165 verschiedenen Ausdrücken eingeordnet |
| Statische Analyse | ESLint 9 (`no-undef`, `no-unused-vars`, `no-redeclare`, `complexity` > 40 …) | gebündeltes Oberflächenskript und alle Kernmodule |
| Leistung | Zeitmessung in Node und im Browser | Kern, Kipppunkte, Tornado, Monte-Carlo, Zeichnen je Ansicht, Speicher des Verlaufs |

Invarianten des Fuzz-Tests: Der Kern wirft nie; ein gesperrtes Ergebnis nennt Fehler; ohne Sperre gibt es keine Zahl NaN
oder unendlich im ganzen Ergebnis. Laufzeitumsatz = Σ Jahre; EBITA = Umsatz − Selbstkosten − Risiko − Umlagen;
Marge = EBITA ÷ Umsatz; Walkaway ≤ Angebot; die Überleitung nennt denselben Umsatz. `rechne` verändert die Akte nicht und
ist wiederholbar. Was das Schema als Fehler meldet, sperrt auch den Kern. Kipppunkte treffen ihre Schwelle.

## Befunde und Behebung

| Nr. | Schwere | Befund | Wirkung | Behebung |
|---|---|---|---|---|
| 1 | hoch | Mehr Abwesenheit als Arbeitstage (z. B. Urlaub 300) wurde gerechnet | negative produktive Stunden, negative Kosten und Preise, Walkaway über Angebot | Kern sperrt: „Urlaub, Freistellung, Krankheit und Feiertage übersteigen die Arbeitstage (Jahre)“ |
| 2 | hoch | Arbeitszeit je Schicht, Stunden je Tag oder Kundenarbeitstage = 0 | unendliche Schichten und Stundensätze im Ergebnis | Schema `> 0` (die Eingabe lehnt 0 am Feld ab), Kern sperrt |
| 3 | hoch | CSV-Export ohne Schutz vor Formeln: ein Name `=HYPERLINK(…)` aus einer fremden Übergabe wird in Excel ausgeführt | Formel-Injektion beim Öffnen des Preisblatts oder Kostenausweises | Text, der mit `= + - @` oder Tabulator beginnt, bekommt ein Hochkomma (OWASP) |
| 4 | mittel | Kennungen `__proto__`, `constructor`, `prototype` wurden nur zufällig abgewiesen („gibt es schon ([object Object])“); Pfade der Oberfläche und Prüfungen mit `in` sahen Prototyp-Schlüssel als vorhanden an | Möglicher Weg zur Prototyp-Verschmutzung über eine präparierte Datei; eine Zone `constructor` galt als „mit Zuschlag“ | Kennungen reserviert (Schema und Kern), Pfade mit diesen Schlüsseln verweigert, Prüfungen auf eigene Schlüssel (`hasOwnProperty`) umgestellt, auch im Vergleich der Varianten |
| 5 | mittel | Zone ohne Zuschlag: Schema meldete Fehler, Kern rechnete mit 0 % | „Rechnen ist gesperrt“ beim Öffnen stimmte nicht; Schichtzuschlag fehlte still | Kern prüft dieselbe Regel und sperrt |
| 6 | mittel | Jahreszahl mit Nachkommastellen (Investition von/bis) | Schema meldete Fehler, Kern rechnete | Kern sperrt |
| 7 | mittel | Monte-Carlo lief im Hauptfaden | Oberfläche stand 1 s (Fall A) bis über 5 s (Fall C) | Simulation im Web Worker aus den eingebetteten Skripten; Ergebnis bitgleich mit dem Hauptfaden, Rückfall ohne Worker |
| 8 | mittel | Kipppunkte per Halbierung | 296 ms beim ersten Öffnen der Risiko-Ansicht | eingeschlossene Sekante (Phase 1): 121 statt 404 Durchrechnungen |
| 9 | niedrig | Entwurf im Browser scheiterte still bei vollem Speicher | trügerische Sicherheit | einmaliger Hinweis „bitte als Datei speichern“ |
| 10 | niedrig | Keine Größengrenze beim Öffnen | sehr große Dateien legen den Browser lahm | Grenze 25 MB mit Meldung (Kalkulation und Übergabe) |
| 11 | niedrig | ESLint: zwei doppelte `var` in einer Funktion, fünf ungenutzte Variablen in der Oberfläche | Falle für spätere Änderungen | umbenannt bzw. entfernt |

Ohne Befund:
- **Ausgaben ins HTML:** Alle Texte aus Dateien laufen über `esc`. Der E2E-Test streut `<img onerror>` und `<svg onload>` in 20 Texte; sie erscheinen 49-mal als Text, ausgeführt wird nichts.
- **Unverändert gelassene Ausdrücke:** Sie stammen aus festen Katalogen (Hebel, Zonenfarben, Registerkarten) oder sind Zahlen.
- **Entwurf beim Neuladen:** läuft durch dieselbe Prüfung wie eine Datei.

## Leistung

| Messung | Fall A (4 KB Akte) | Fall C (18 KB Akte) | Einordnung |
|---|---|---|---|
| `rechne` | 0,9 ms | 2,3 ms | jede Eingabe rechnet voll neu, unkritisch |
| Kipppunkte | 43 ms | 139 ms | nur in der Risiko-Ansicht, zwischengespeichert je Stand |
| Tornado | 12 ms | 56 ms | dito |
| Monte-Carlo 2.000 Läufe | 1,1 s | 5,3 s | jetzt im Hintergrund |
| Verlauf, 200 Schritte | 0,8 MB | 3,6 MB | Schnappschüsse als Text, unkritisch |
| Zeichnen je Ansicht | 5–25 ms, Risiko 73–118 ms | – | Ziel unter 150 ms erreicht |

## Struktur und Wartbarkeit (Vorschläge, nicht umgesetzt)

1. **Kern `pruefe` (Komplexität 83) und `regStand` der Oberfläche (57):** lange, lineare Regellisten. Sie sind lesbar, aber
   besser als Tabelle von Regeln (Pfad, Bedingung, Text) zu führen, die Schema und Kern gemeinsam nutzen. Dann wären
   Befunde wie Nr. 5 und 6 von vornherein ausgeschlossen. Aufwand mittel, Nutzen hoch.
2. **Gemeinsamer Gültigkeitsbereich der Oberfläche:** Der Build bricht bei doppelten Namen ab; das hält. Mit wachsender
   Oberfläche lohnt ein Namensraum je Teil (`UI.preise.…`), mittelfristig ES-Module mit einem Bündler. Aufwand mittel.
3. **Monte-Carlo schneller:** 2.000 volle Durchrechnungen. Eine schlanke Bewertung nur der betroffenen Blöcke (wie
   `RS.lauf`) würde Faktor 3–5 bringen und auch Kipppunkte und Tornado beschleunigen. Aufwand mittel.
4. **Kernmodule:** drei ungenutzte Hilfen (`num`, `sum`, `jahre` in Monte-Carlo/Varianten) und `globalThis` als Rückfall
   im Schema (ES2020, in allen Zielbrowsern vorhanden). Kosmetik.

## Codeanalyse und Volltest der Kette (16.12.2026)

Umfang: Übernahme aus beiden Werkzeugen, Tabellen-Import, Rechenkern; dazu ein Volltest über alle drei Werkzeuge mit einem frei
erfundenen Projekt (Ersatzteillager, SOP 01.08.2027, EOP 31.07.2030): Preisbausteine und PCF 2.8 im Prozesszeitentool,
Artikelliste und Nutzungsszenario im Lagerplaner, beide Übergaben in eine neue Kalkulation bis zum Preisblatt.

| Nr. | Schwere | Befund | Wirkung | Behebung |
|---|---|---|---|---|
| 12 | hoch | Brutto-FTE aus dem Prozesszeitentool ohne Abwesenheit (Brutto = Netto) | Personalkosten im Volltest rund 17 % zu niedrig, ohne Hinweis | Prüfung R15: Brutto-FTE × produktive Stunden gegen die gelieferten Abdeckungsstunden, gelber Hinweis mit Fehlbetrag; das Prozesszeitentool meldet Brutto = Netto zusätzlich in seiner Übergabe |
| 13 | hoch | Beschädigte Übergabe (Liste ohne Liste, Eintrag `null`, Text statt Zahl) | Skriptfehler in der Oberfläche, Übernahme brach ab | `bereinige()`: Unlesbares wird übergangen und als „Übergabe teilweise unlesbar“ genannt |
| 14 | mittel | Rumpfjahre gingen ins Mittel der Kundenarbeitstage ein | 190 statt 251 Arbeitstage im Beispiel | Mittel nur über volle Jahre; SOP und EOP aus der Übergabe |
| 15 | mittel | Import: gleiche Kennung oder Bezeichnung wurde still zusammengelegt, `__proto__` sperrte das Rechnen | Mengen gingen verloren | Fehlerzeile „doppelt (wie Zeile n)“ bzw. „reserviert“ |
| 16 | niedrig | Rechenreste der Werkzeuge (1,9999999999999964 statt 2) | Verlauf „2 → 2 ab 2028 → 2 ab 2030“, erneute Übernahme meldete geänderte Brutto-FTE | Übernahme glättet auf 12 gültige Stellen; der Verlauf vergleicht die Anzeige |

Ergebnis des Volltests nach den Korrekturen: Zeitraum, Name und Kunde aus der Übergabe, Kundenarbeitstage 240 (Rumpfjahre 2027
und 2030 nicht im Mittel), 13 Positionen aus dem Lagerplaner, Mengen über den Import, offene Positionen per Sammelaktion verteilt,
Preisblatt ohne Sperre. Tests: `test/uebernahme-test.js` (Rechenreste, R15 mit Gegenprobe), `test/lager-test.js`.
