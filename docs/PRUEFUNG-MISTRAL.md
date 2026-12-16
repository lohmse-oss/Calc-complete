# Prüfung der Mistral-Vorschläge vom 13.12.2026

Stand 16.12.2026. Geprüft: `docs/UX-OPTIMIERUNG.md` und `docs/SCHNITTSTELLEN.md` auf dem Branch
`vibe/ux-optimierung-10aaaa` (Entwurf PR #1), gegen den Code auf `main` (335e390) und die Testläufe
`test/uebernahme-test.js` (56) und `test/lager-test.js` (60). Die beiden Dateien werden nicht übernommen; was sinnvoll
ist, steht im [ARBEITSPLAN.md](ARBEITSPLAN.md) (Etappe 1, Zeilen „UX-Schnellgewinne“, „Vorlagen“, „lp-layout“).

**Prämisse:** Beide Dokumente beschreiben den Stand vom 13.12.2026. Block 6 und 7 (15.12.) sowie Nr. 41 und 42 fehlen.
Mehrere Vorschläge sind deshalb bereits umgesetzt.

## UX-OPTIMIERUNG.md

| Nr. | Aussage (gekürzt) | Urteil | Begründung, Fundstelle |
|---|---|---|---|
| 0 | 22 Schritte; U5 offen; U7 (b) wartet auf Stammdaten | unzutreffend | 16 Schritte, U5 mit U18 umgesetzt (ENTSCHEIDUNGEN „U18 Navigation“, `REG` mit `teil` in `src/app/03-rahmen.js`); Grobkalkulation in Block 7 (`src/grobkalkulation.js`, `src/app/09f-grob.js`) |
| X1, Z1 | Eine Kostenansicht, Navigation 22 → ~15 | erledigt | Übersicht Sachkosten & Investitionen mit Block-Reitern (U18, U19) |
| X2 | Pflicht zuerst, Rest eingeklappt | teilweise | Light-Modus U11; „alles ausklappen“ je Ansicht fehlt |
| X3 | Sprung per Nummer, nächster Befund per Taste | teilweise | `/`, Alt+N, Strg+S vorhanden (`03-rahmen.js` ab Z. 424); Nummer und nächster Befund fehlten → **umgesetzt** (Suche mit Schrittnummer, F8) |
| X4 | Vorbelegung aus Stammdaten | zutreffend, nicht neu | technisch vorgesehen, abgeschaltet, Etappe 2 (OFFENE-PUNKTE 1) |
| X5 | Projektakte als Vorlage | zutreffend | fehlt → **übernommen** |
| X6 | Massenaktionen in Listen | teilweise | Sammelaktion in der Verteilung (`08-preisbildung.js`), markierte Zeilen (`05-rahmen-ansichten.js`) |
| X7 | Kopfzeilen und Summen fixiert, Virtualisierung | weitgehend erledigt | `table.tb th` sticky, Kennzahlenstreifen sticky, Namensspalte im Jahresraster fixiert (`style.css`) |
| X8 | Grobkalkulation | erledigt | Block 7 |
| Y1 | Wasserfall als Grafik | teilweise | Balken-Wasserfall über die Laufzeit vorhanden (`08-preisbildung.js`, `.wf`); je Preisbaustein und klickbar fehlt |
| Y2 | Preis-Mengen-Kurve interaktiv | teilweise | Kurve mit Zwischenspeicher vorhanden; ziehbare Menge fehlt |
| Y3 | Geänderte Eingaben überall markieren | zutreffend | heute Δ gegen Vorjahr (U21) und Abweichung in den Kennzahlen (U2) → **umgesetzt** (Balken am Feld gegen den gespeicherten Stand) |
| Y4 | Meilensteine in der Kopfzeile | teilweise | Kennzahlenstreifen (U17) mit Angebot, EBITA, Freigabe, Abweichung |
| Y5–Y7 | Runden als Linie, Verteilung als Heatmap, Druck | zutreffend | offen, kleiner Nutzen; zurückgestellt |
| Z2 | Nächste/vorige Position im Detail | zutreffend | fehlte → **umgesetzt** (Alt+↑/↓, ‹ ›) |
| Z3 | Suche über Felder und Listeneinträge | teilweise | Listeneinträge findet die Suche (`03-rahmen.js` Suche); Felder nicht |
| Z4 | Favoriten | zutreffend | geringer Nutzen bei 16 Schritten; zurückgestellt |
| Z5 | Ampel je Gruppe in der Navigation | erledigt | U1 |
| E1, E6 | Inkrementelles Rendering, Virtualisierung | unnötig | gemessen ≤ 25 ms je Ansicht |
| E2 | Entwurf je Änderung synchron gesichert | zutreffend | `nachAenderung()` → `entwurfSichern()` (`01-grundlagen.js`) → **umgesetzt** (verzögert sichern, beim Verlassen sofort) |
| E3 | Rückgängig speichert 200 volle Kopien | zutreffend | `01-grundlagen.js`; im Betrieb unkritisch, zurückgestellt |
| E4 | Monte-Carlo in einen Web Worker | unzutreffend | läuft bereits im Worker (`09c-bewertung.js`, `mcWorker`) |
| E5 | Wirkung am Feld zwischenspeichern | unnötig | Durchrechnung ~1 ms |
| – | Fundstellen `03-rahmen.js:46` (rAF), `:324` (change-Handler) | unzutreffend | tatsächlich Z. 54 und Z. 358 |
| 7.1 | Slider für Prozentwerte | großteils verworfen | Ziel ist schnelle Eingabe mit wenig Klicks; Tippen ist schneller und genauer. Die Satzmatrix hat Sätze je Jahr und Position, Slider sprengen dort die Breite 1.366 px. Live-Wirkung gibt es mit U3. |
| 7.1 | Chips „Wert übernehmen“ | teilweise | Risikosatz-Vorschlag aus der Simulation (K1) vorhanden; Stammdaten-Quelle erst mit Etappe 2 |
| 7.2 | Verteilung per Ziehen mit Normalisierung auf 100 % | verworfen | Normalisierung verschiebt die übrigen Anteile unbemerkt; Sammelaktion deckt den Bedarf |

## SCHNITTSTELLEN.md

| Aussage | Urteil | Begründung |
|---|---|---|
| Getrennte Werkzeuge, versionierte JSON-Übergaben | teilweise | für Etappe 1 der Bestand (`src/uebernahme.js`); als Grundsatz „keine vereinheitlichte HTML“ widerspricht es Nr. 37 (Etappe 2: vereintes Werkzeug) und wird nicht übernommen |
| 56 bzw. 60 Prüfungen, `erkenne()`, goldene Beispiele, Generatoren | zutreffend | Läufe bestanden; `tools/pzt-uebergabe`, `tools/lp-uebergabe`, `test/daten/*-beispiel.json` |
| „653 Prüfungen, Fälle A–D“ | unzutreffend | README: 94 + 74 + 80 + 305 = 553 |
| Neues Format `lp-layout` (Fahrwege Lagerplaner → Prozesszeitentool) | zutreffend, neu | Der Lagerplaner rechnet Strecken als Grundlage für MTM (`#ways-note`), exportiert sie nicht; das Prozesszeitentool pflegt Wege von Hand (Cockpit ▸ Wege & Bewegung) → **übernommen**, nach PR #96 |
| PR #96 zuerst mergen | zutreffend | steht im Plan (Nr. 34) |
| Launcher-HTML | zurückgestellt | Frage für Etappe 2 |
