# UX-Optimierungspotenziale: Eingabeaufwand, Visualisierung, Menüführung, Effizienz

Stand 13.12.2026. Grundlage: [UX-BEFUND.md](UX-BEFUND.md) (heuristische Prüfung, Messwerte, U1–U8), [KONZEPT-UX.md](KONZEPT-UX.md)
(Bedienkonzept), [ARBEITSPLAN.md](ARBEITSPLAN.md) Phase 4, Code: `src/app/03-rahmen.js` (22 Schritte in 6 Gruppen, Suche,
Kennzahlenleiste), `src/app/01-grundlagen.js` (Undo, Entwurf), `src/kalk-kern.js` (Rechenzeit ~0,2 ms).

Leitfrage: **Wie kommt der Kalkulator mit weniger Klicks, weniger Scrollen und klarerer Führung zum belastbaren Preis?**

## 0 Bereits umgesetzt (nicht erneut vorschlagen)

Aus UX-BEFUND Block 1/3/4 und Arbeitsplan: U1 Arbeitsliste „Bis zur Abgabe“ mit Meilensteinen, U2 Abweichung in der
Kennzahlenleiste, U3 Wirkung am Feld (Vorschau vor dem Übernehmen), U4 Prüfungen am Ort mit „Gehe zu“ und „Beheben“,
U6 Jahreswerte („→ ausfüllen“, „↗ fortschreiben“, Excel-Bereich einfügen), U7 Schnellstart (Wege a/c), U8 Wochenraster
per Tastatur, U9 Erklärungen als Tooltip, U11 Light-Modus.

**Noch offen aus dem Befund:** U5 (eine Kostenansicht statt sechs Ressourcenseiten) und U7(b) (Grobkalkulation —
wartet auf Stammdaten, [OFFENE-PUNKTE.md](OFFENE-PUNKTE.md) Abschnitt 1).

## 1 Eingabeaufwand reduzieren (Klicks, Scrollen)

Messwerte heute (UX-BEFUND Abschnitt 3): 510 Eingabefelder, davon über 100 Jahreswerte; Weg „neue Kalkulation bis
erster Preis“ ohne Übernahme mindestens 6 Ansichten; Weg „Angebot freigeben“ 3 Ansichten.

| Nr. | Potenzial | Adressiert | Nutzen | Aufwand | Voraussetzung |
|---|---|---|---|---|---|
| X1 | **U5 umsetzen:** eine Kostenansicht (alle Positionen, filter-/gruppierbar nach Art/Block/Leistung, Summen je Gruppe, Detail seitlich). Navigation schrumpft von 22 auf ~15 Schritte. | H1 (Excel-Gliederung in der Navigation) | hoch | L | Entscheidung aus Phase 4 steht |
| X2 | **Pflicht zuerst / progressive Disclosure:** nur ungelöste Pflichtfelder und Befunde sind ausgeklappt, alles andere eingeklappt; „alle ausklappen“ pro Ansicht. Wirkt gegen die 510-Felder-Wahrnehmung. | H2, H4 | hoch | M | – |
| X3 | **Globale Tastaturwege:** `g` + Nummer springt in Schritt n (Navigation zeigt Nummern schon), nächster Fehler/Befund (`F6`-ähnlich, baut auf U4 auf), `Strg+S` speichern ist da, ergänzt um „nächster offener Meilenstein“ (U1) per Taste. | H4, Effizienz | mittel | S | – |
| X4 | **Vorbelegung aus Stammdaten:** Standardsätze, Zielmarge, Tarif, SV, Kalender, Inflation je Gesellschaft automatisch vorbefüllen; pro Projekt nur Abweichungen. Spart die meisten Eingaben auf den Ressourcenseiten. | H6, OFFENE-PUNKTE 1 | hoch | M (UI) | Stammdaten-Werte von Controlling/Lohnbuchhaltung |
| X5 | **Vorlagen aus früheren Angeboten:** Projektakte als Vorlage speichern/wiederverwenden (Kundentyp, Standort, Schichtmodell, Sätze); „als Vorlage“ in Datei-Menü. | H6 | mittel | M | Ablage der Akten geklärt (OFFENE-PUNKTE 6) |
| X6 | **Massenaktionen in Listen:** Position duplizieren, mehrere Zeilen markieren und löschen/ausblenden/Block zuweisen; Sammelbearbeitung gleicher Felder über alle markierten Zeilen als ein Undo-Schritt. | H5 | mittel | M | – |
| X7 | **Scrollen reduzieren:** sticky Tabellenköpfe und -summen bei langen Listen, Auf-/ Zuklappen langer Listen (Personal, Preisbausteine), Sprunganker in „Gehe zu“ (U4) mit Feld im sichtbaren Bereich, Paginierung oder Virtualisierung ab ~100 Zeilen. | Effizienz, H5 | mittel | M | – |
| X8 | **Grobkalkulation (U7b):** drei-Wege-Dialog um Weg (b) „Grobkalkulation aus Fläche, Mengen, Richtwerten“ ergänzen — erster belastbarer Preis in < 5 Minuten. | H6 | hoch | M | Stammdaten (X4) |

## 2 Visualisierung

| Nr. | Potenzial | Adressiert | Nutzen | Aufwand |
|---|---|---|---|---|
| Y1 | **Wasserfall als Grafik:** GuV/Preisbestandteile (Kostenblöcke → Zuschläge → Preis) je Preisbaustein als Balken-/Wasserfall-Diagramm statt Tabelle; Klick auf Balken springt zur Position. | H3 | mittel | M |
| Y2 | **Preis-Mengen-Kurve interaktiv:** Achsen zoomen, Bandpreise und Mindestmenge als Markierungen, Szenario-Menge als draggable Linie mit Preis/EBITA-Anzeige. | M7 (Wertung) | mittel | M |
| Y3 | **Geänderte Eingaben überall markiert:** Felder und Zellen mit Abweichung gegen gewählte Basis (gespeichert/letzter Stand/Runde, wie U2) farblich in allen Ansichten, nicht nur in der Kennzahlenleiste; Legende in der Fußzeile. | H3 | hoch | M |
| Y4 | **Fortschritt in der Kopfzeile:** die sechs Meilensteine aus U1 als kompakte Ampel/Progress in der Kopfzeile jeder Ansicht, Klick öffnet die Arbeitsliste. Status überall sichtbar, nicht nur auf der Startseite. | H2 | mittel | S |
| Y5 | **Runden im Zeitverlauf:** Kennzahlen (Preis, Marge, EBITA) über eingefrorene Stände/Runden als Liniengrafik im Stände-Vergleich; Klick auf Punkt öffnet den Stand. | U2, Varianten | mittel | M |
| Y6 | **Verteilung als Heatmap:** 100-%-Balken je Kostenposition farblich (rot = nicht verteilt), statt nur Zahlen; Klick auf Zelle öffnet die Zuordnung. | H4, M12 | mittel | S |
| Y7 | **Druckansicht/Angebotsunterlage:** Druck-CSS schärfen (heute vorhanden), Seitenumbrüche an Kartengrenzen, Kopf-/Fußzeile mit Stand und Vermerk. | Abgabe | niedrig | S |

## 3 Menüführung

| Nr. | Potenzial | Adressiert | Nutzen | Aufwand |
|---|---|---|---|---|
| Z1 | **Navigation nach X1:** ~15 Schritte, Gruppen einklappbar, Fortschrittspunkt je Schritt in der Gruppe (in U1 begonnen), aktiver Schritt hervorgehoben. | H1 | hoch | L (mit X1) |
| Z2 | **Kontextnavigation innerhalb einer Liste:** in der Detailansicht einer Position „nächste/vorherige Position“ ohne Rückweg zur Liste; breadcrumb „Gruppe · Schritt · Detail“ in der Kopfzeile. | Effizienz | mittel | S |
| Z3 | **Suche auf Felder ausdehnen:** `/` durchsucht nicht nur Ansichten, sondern Felder und Listeneinträge (Name, Kennung, Pfad) und springt mit Fokus („Gehe zu“, U4). Zuletzt verwendete Ziele oben. | H4 | mittel | M |
| Z4 | **Favoriten/Pins:** häufig genutzte Schritte (z. B. Preisblatt, Prüfungen) oben in der Navigation anpinnen; Reihenfolge im Browser gespeichert. | Effizienz | niedrig | S |
| Z5 | **Arbeitsliste als dauerhafter Anker:** Meilenstein-Badge in der Navigation (Anzahl offener Rot/Gelb je Gruppe) — technisch in U1 vorbereitet, als kompakte Anzeige in der Seitenleiste. | H2 | niedrig | S |

## 4 Effizienz (technisch)

Messwerte heute: Zeichnen je Ansicht ≤ 25 ms (Risiko 73–118 ms), Ziel < 150 ms; Monte-Carlo 2.000 Läufe 1,1–5,3 s im
Hintergrund, längste Pause 17 ms; Rechenkern ~0,2 ms; UI bleibt durch `requestAnimationFrame`-Batching bedienbar
(`src/app/03-rahmen.js:46`).

| Nr. | Potenzial | Stand heute | Nutzen | Aufwand |
|---|---|---|---|---|
| E1 | **Inkrementelles Rendering:** heute wird die ganze Ansicht als HTML neu gebaut (Voll-Render, Fokus/Scroll werden manuell gehalten, U12). Nur geänderte Bereiche aktualisieren. | rAF-Batching vorhanden | mittel (ab ~200 Feldern spürbar) | L |
| E2 | **Entwurf debouncen:** `localStorage`-Schreibzugriff pro Änderung (`01-grundlagen.js:160`) auf ~300 ms verzögern. | synchron pro Commit | niedrig | S |
| E3 | **Undo-Snapshots komprimieren:** jede Undo-Stufe speichert eine komplette JSON-Kopie (max. 200). Differenzielle Speicherung oder JSON-Patch (Format existiert in `varianten.js` `diff`). | Voll-Kopie × 200 | niedrig | M |
| E4 | **Monte-Carlo in Web Worker:** Simulation (1,1–5,3 s) in Worker auslagern, Fortschritt in der Statusleiste, Abbruch ohne UI-Block. | Hintergrund-Timer, UI bedienbar | mittel | M |
| E5 | **Wirkung am Feld cachen:** U3 rechnet pro Fokus eine Volldurchrechnung (~1 ms) — Zwischenergebnisse je Feld cachen, nur bei Änderung neu rechnen. | Volldurchrechnung je Fokus | niedrig | S |
| E6 | **Lange Listen virtualisieren:** Render nur sichtbarer Zeilen (ab ~100 Einträgen). | alle Zeilen gerendert | niedrig | M |

## 5 Vorgeschlagene Reihenfolge

1. **Schnellgewinne (S):** X3, Y4, Z2, Z4, Z5, E2, E5 — wenig Risiko, sofort weniger Klicks.
2. **Mittlere Schritte (M):** X2, X6, X7, Y1–Y3, Y6, Z3, E3 — spürbarer Komfortgewinn.
3. **Große Schritte (L):** X1/Z1 (U5, Navigation 22 → ~15), E1 (inkrementelles Rendering).
4. **Abhängig von Stammdaten:** X4, X8 (U7b) — größter Eingabe-Hebel, sobald die Werte vorliegen
   ([OFFENE-PUNKTE.md](OFFENE-PUNKTE.md) Abschnitt 1).

## 6 Messplan (vorher/nachher)

Jeder umgesetzte Punkt bekommt Messungen wie in UX-BEFUND Abschnitt 3:

| Kennzahl | heute | Ziel |
|---|---|---|
| Klicks „neue Kalkulation bis erster Preis“ (mit Übernahme) | ≥ 6 Ansichten | ≤ 3 |
| Klicks „Satz ändern, Wirkung sehen“ | Wirkung am Feld (U3) | bleibt 1, Vorschau < 50 ms |
| Klicks „Prüfung beheben“ | 1 Klick „Gehe zu“ (U4) | bleibt 1 |
| Scrollen je Ansicht bei 1.440 px | keines | keines |
| Zeichnen je Ansicht | ≤ 25 ms (Risiko 73–118 ms) | < 150 ms, Risiko < 50 ms |
| Monte-Carlo 2.000 Läufe | 1,1–5,3 s, längste Pause 17 ms | Worker, Pause < 50 ms, Abbruch < 100 ms |
| Aufgabenzeiten mit echten Kalkulatoren | stehen aus | messen im Pilot (OFFENE-PUNKTE 4) |

Tests: jeder Punkt im E2E-Test (`test/e2e-test.js`), axe-core in jeder betroffenen Ansicht, Wege vorher/nachher
zählen und stoppen.

## 7 Moderne Eingabemethoden: Sliders, Wertübernahmen, Drag & Drop (Umsetzung für Claude)

Ziel: Loslösen von der Excel-Eingabemethode (Einzelfelder, manuelle Zahlenwerte). Nur `src/app/` ändern, der
Rechenkern (`src/kalk-kern.js` & Co.) bleibt unberührt. Grundlage: zentraler Eingabebaukasten `eingabe()`/`feld()`
in `src/app/02-felder.js` (alle Felder tragen `data-p`/`data-t`, ein delegierter `change`-Handler in
`03-rahmen.js:324`), U3-Wirkungsrechnung (~1 ms, `03c-wirkung.js`), U4 „Beheben".

### 7.1 Neue Feldtypen in `02-felder.js`

| Typ | Verhalten | Guardrail |
|---|---|---|
| `slider` | `<input type="range">` + synchronisiertes Textfeld, beide mit bestehendem `data-p` (gleicher `change`-Handler). Pfeiltasten ändern in `step`, `aria-valuenow`/Label gepflegt, Textfeld bleibt fokussierbar (wie U8). Live-Wirkung: U3-Durchrechnung zusätzlich auf `input`, per rAF gedebounced, Ergebnis in Kennzahlenleiste + am Feld. `change` bleibt ein Undo-Schritt (ein Schieben = eine Änderung). | **Nur für Prozent-/Spannenwerte** (Gewinn, Risiko, Umlagen HV/BU/NL, Verhandlung, Zielmarge), nie für Euro-Beträge — Präzision und Rundung (4 Stellen unter 10 €) brauchen das Zahlfeld. Slider = Grob-Hebel, Feld = Feineingabe. |
| `uebernahme` | Chip „⤓ Wert übernehmen" am Feld öffnet Popover mit Quellen: Stammdaten (`stammdaten.js`, nur wenn `FUNKTIONEN.stammdaten` an), letzter eingefrorener Stand / letzte Runde (`varianten.js`), Simulationsvorschlag Risikosatz (`monte-carlo.js` `risikopruefung`, nur mit Grundlage Nachkalkulation), „Beheben" (U4). Jede Quelle zeigt Wert + Herkunft + Zeitstempel. Klick = ein `aendere()`-Schritt mit Verlaufseintrag. | Quelle immer sichtbar — Herkunft ist das Audit-Feature, nicht das Anhängsel. |

### 7.2 Drag & Drop und interaktive Grafik

- **Verteilung per Drag** (`08-preisbildung.js`): Anteile zwischen Preisbausteinen ziehbar; Zeilensumme wird live auf
  100 % normalisiert; ein Drag = ein Undo-Schritt; „Beheben" (U4) bleibt als Fallback.
- **Preis-Mengen-Kurve interaktiv** (Y2): Bandpreise und Mindestmenge als Markierungen, Szenario-Menge als ziehbare
  Linie mit Live-Anzeige Preis/EBITA.
- **Wasserfall klickbar** (Y1): Klick auf Balken springt zur Kostenposition.

### 7.3 Pilot-Reihenfolge

1. **Satzmatrix mit Slidern** (`08-preisbildung.js` Zuschläge) — Prozente sind dort nativ, geringstes Risiko (S).
2. Zielmarge/Risiko als Schieber in Kopf-/Kennzahlenbereich (S–M).
3. Wertübernahme-Chips an Stammdaten-gepflegten Feldern (M, abhängig von X4).
4. Mengen-Slider je Preisbaustein auf Log-Skala (`06-leistung.js`, M).
5. Verteilungs-Drag & Drop (M).
6. Interaktive Preis-Mengen-Kurve (M).

### 7.4 Tests und Messung

- Jede Komponente im E2E (`test/e2e-test.js`): Slider per Maus und Tastatur, aria-Werte, Live-Wirkung gegen den Kern,
  ein Schieben = ein Undo-Schritt; Übernahme-Chip mit jeder Quelle, Verlaufseintrag; Drag mit Normalisierung und Undo.
- axe-core in jeder betroffenen Ansicht; Messplan aus Abschnitt 6 (Klicks „bis erster Preis" ≤ 3, Render < 150 ms).
- Aufwand: Slider-Komponente S, Live-Wirkung S–M, Übernahme-Chips M, Drag-Verteilung M, Kurve M — jeweils mit Tests.
