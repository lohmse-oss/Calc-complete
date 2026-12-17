# Schnittstellen der drei Werkzeuge: Kalkulation, Prozessplaner, Lagerplaner

Stand 13.12.2026. Entscheidung und Umsetzungsplan für die Verbindung der Werkzeuge. Umbau durch Claude.

## 1 Ziel

- **Prozessplaner** liefert an die Kalkulation: FTE / Arbeitskraftbedarf (Brutto-FTE, Abdeckungsstunden) und den
  **Verteilungsschlüssel für die Preisbestimmung** (Stundenanteile je Preisbaustein).
- **Lagerplaner** liefert an die Kalkulation: **Equip-Bedarf** (Flurförderzeuge), **CapEx-Bedarf** (Investitionen,
  Stückliste) und Flächen/Miete.
- **Querverbindung Lagerplaner → Prozessplaner:** Fahrwege / Layout, damit der Prozessplaner Prozesszeiten
  inkl. Fahrzeit rechnen kann. Die Kalkulation braucht keine Fahrwege, nur das Ergebnis (FTE, Anteile).

## 2 Entscheidung: getrennte Werkzeuge, versionierte Übergabeformate

**Keine vereinheitlichte HTML.** Die drei Werkzeuge bleiben eigenständige, offline lauffähige Einzel-Dateien und
tauschen ausschließlich versionierte JSON-Dateien aus. Begründung:

1. Klare Vertragsgrenze: `format` + `formatVersion` pro Übergabe; unbekannte höhere Versionen werden als Hinweis
   gemeldet, nicht als Fehler. Jedes Werkzeug kann unabhängig weiterentwickelt und releaset werden.
2. Provenienz und Kontrolle: Der Abgleich (`src/uebernahme.js`, `abgleich.werte`) hält je Eintrag fest, was das
   Werkzeug zuletzt geliefert hat. Manuell abweichende Werte (**übersteuert**, mit Begründung) bleiben bei einer
   neuen Übernahme erhalten und werden als **Konflikt** gemeldet, wenn das Werkzeug inzwischen etwas anderes
   liefert — je Jahr abgeglichen. Diese Kontrolle ginge bei Live-Kopplung in einer App verloren.
3. Die Kalkulation muss ohne Planungswerkzeuge funktionieren (Grobkalkulation, Schnellstart U7). Die Übergabe
   ist optionaler Input, keine Abhängigkeit.
4. Die Kalkulation ist gegen die Excel-Referenzfälle V6.1/V6.0 verifiziert (653 Prüfungen, Fälle A–D) — dieser
   Kern wird nicht mit Fremddomänen vermischt.

## 3 Datenfluss

```
Lagerplaner ── lp-layout (Layout, Fahrwege, Entfernungen) ──▶ Prozessplaner
Lagerplaner ── lp-uebergabe (Flächen/Miete, Investitionen, FFZ) ──▶ Kalkulation
Prozessplaner ── pzt-uebergabe (FTE, Abdeckungsstunden, Arbeitszeit je Kopf, Anteile je Preisbaustein) ──▶ Kalkulation
Prozesszeitentool 3 ── pzt-uebergabe v2 (Köpfe, Personenstunden, Netto-FTE, Zeitstruktur, Anteile je Preisbaustein; ohne Tarif) ──▶ Kalkulation
```

Die Kalkulation ist der Integrator; sie liest beide Übergaben in *Datei › Übergabe übernehmen …*
(Schritt *2 Übernahme & Abgleich*).

## 4 Bestehende Formate (bereits umgesetzt und getestet)

| Format | Von → an | Inhalt | Stand |
|---|---|---|---|
| `calc-projekt` | Kalkulation (eigenes Speichern) | Projektakte mit Hülle, `formatVersion`, Migration in `SCH.lies()` | umgesetzt, `src/schema.js` |
| `pzt-uebergabe` v1 | Prozessplaner → Kalkulation | `jahre`, `pbs`, `zeilen` (Funktion, `fteBrutto`, `fteNetto`, Abdeckungsstunden, Schichtzuschlag + steuerfreier Anteil, `arbeitszeit` je Jahr, `anteile` je Preisbaustein), `schichtmodelle`, `hinweise` | umgesetzt (`src/uebernahme.js` `uebernimm`), Export im Prozessplaner (PR #96, gemergt; `arbeitszeit` seit 17.12.2026) |
| `pzt-uebergabe` v2 (ohne Tarif) | Prozesszeitentool 3 → Kalkulation | wie v1, aber ohne `fteBrutto`, `arbeitszeit` und Schichtzuschlag; dafür `zeilen[].einsatz` (Personenstunden je Betriebszeiten-Modell und Schichtblock), `zeilen[].stundenJeNettoFte`, `betrieb` (Betriebszeiten-Modelle, Land, Region, SOP, EOP), `schichtmodelle[].betriebstageJahr` | umgesetzt (`uebernimm`, ENTSCHEIDUNGEN Nr. 50), Export im Prozesszeitentool 3 (*Prüfen › Übergabe an die Kalkulation*) |
| `lp-uebergabe` v1 | Lagerplaner → Kalkulation | `flaechen`, `investitionen`, `ffz`, `summeInvestition`, `preisstand`, `hinweise` | umgesetzt (`uebernimmLager`) |

Erkennung: `UE.erkenne(datei)` → `'prozesszeitentool' | 'lagerplaner' | null`. Goldene Beispiele:
`test/daten/pzt-uebergabe-beispiel.json`, `test/daten/lp-uebergabe-beispiel.json` (erzeugt von
`tools/pzt-uebergabe/erzeuge.js` bzw. `tools/lp-uebergabe/erzeuge.js` aus den Beispielmodellen der Quell-Tools).
Tests: `test/uebernahme-test.js` (56 Prüfungen), `test/lager-test.js` (60 Prüfungen).
Formatversion 2: `test/daten/pzt-uebergabe-beispiel-v2.json` (dasselbe Beispielmodell, erzeugt vom selben Werkzeug),
`test/uebernahme-ohne-tarif-test.js` (72 Prüfungen).

**Formatversion 2 „ohne Tarif“** (seit 17.12.2026, ENTSCHEIDUNGEN Nr. 50): Das Prozesszeitentool liefert Mengen an Zeit, keine
Tarifwerte. Die Kalkulation setzt für solche Funktionen `bedarf = 'stunden'` und rechnet Brutto-FTE = `abdeckungsStunden` ÷
produktive Stunden je Kopf ihres Kalenders. Den Schichtzuschlag rechnet sie aus `einsatz` und `betrieb.regime` mit ihrem
Zuschlagswerk (`ABD.zuschlagAusEinsatz` im gemeinsamen Rechenbaustein `src/pzt/abdeckung.js`); ohne Zuschlagswerk bleibt er leer.
`einsatz` je Jahr: Liste aus `{ regime, land, region, bloecke: { Schichtblock: Personenstunden } }`; die Summe ist
`abdeckungsStunden`. Formatversion 1 bleibt lesbar und unverändert; eine Datei ohne `fteBrutto` gilt als Formatversion 2.

**`arbeitszeit` je Zeile und Jahr** (seit 17.12.2026, Format bleibt v1, ENTSCHEIDUNGEN Nr. 45): `soll`, `anwesenheit`
(Stunden je Kopf und Jahr, ganzes Jahr), `stundenTag`, `werktage`, `tageWoche`, `urlaub`, `krank`, `schulung`, `freistellung`,
`feiertage` (Tage), `pauschal` (Quote), `sollZeitraum`, `anwesenheitZeitraum` (Stunden je Kopf im Zeitraum des Jahres, bei
Teiljahren kleiner). Mehrere Bereiche einer Funktion: gewichtet nach Brutto-FTE. Es gilt Brutto-FTE × `anwesenheitZeitraum` =
Abdeckungsstunden. Die Kalkulation setzt für solche Funktionen `bedarf = 'pzt'` und rechnet produktive Stunden und Quote der
bezahlten Abwesenheit daraus; ohne das Feld (ältere Datei) gilt ihr Kalender mit Hinweis. Ungültige Jahre (Anwesenheit ≤ 0 oder
größer als Soll) werden verworfen.

**Mehrere Standorte im Lagerplaner** (seit 17.12.2026, Format bleibt v1): Je Standort eine Planungsdatei; der Lagerplaner gibt
den *Leistungs-Standort* der Anfragedaten als `projekt.standort` = `{ id, name }` mit. Die Kalkulation führt die Kennungen dann je
Standort (`lp` = `Standort/Kennung`, `lpStandort`), benennt neue Einträge „Standort · Name“ und ersetzt bei einer erneuten Übergabe
nur die Einträge dieses Standorts. Die Lagerbasis (Stellplätze, Bestand) ist die Summe über die Standorte
(`quellen.lagerplaner.standorte`). Einträge einer früheren Übergabe ohne Standort gehören zum ersten übergebenen Standort.

Abgleich-Semantik (gilt für beide Übergaben, siehe Header `src/uebernahme.js`): übereinstimmende Werte folgen dem
Werkzeug, abweichende bleiben übersteuert; Jahreswerte gleichen sich je Jahr ab; Optionen
`o.uebersteuerung = 'uebernehmen'` bzw. `o.uebernehmen = ['Kennung.Feld', …]`.

## 5 Neu zu definieren: `lp-layout` (Lagerplaner → Prozessplaner)

Zweck: Fahrwege und Layout, damit der Prozessplaner Prozesszeiten inkl. Fahrzeit ableiten kann.

| Feld | Inhalt |
|---|---|
| `format` / `formatVersion` | `'lp-layout'`, Start 1 |
| `projekt` / `erstellt` | Kennung, Zeitstempel |
| `flaechen` | je Halle: id, Name, Maße, Bereiche |
| `fahrwege` | je Bereichspaar: Entfernung/Fahrzeit (z. B. Quelle → Senke, Lagerplatz → Kommissionierplatz → Versand) |
| `hinweise` | Warnungen des Lagerplaners |

Konventionen analog `lp-uebergabe`: Goldenes Beispiel unter `test/daten/`, Generator unter `tools/`, Erkennung und
Versionierung wie bei den bestehenden Formaten. Der Prozessplaner liest `lp-layout` und rechnet daraus
Fahrzeitanteile in die Prozesszeiten ein; erst das Ergebnis (FTE, Abdeckungsstunden, Anteile) geht als
`pzt-uebergabe` an die Kalkulation.

## 6 Umsetzungs-Schritte

1. ~~PR #96 im Prozessplaner mergen~~ (erledigt; Export `…-uebergabe.json` mit `"format": "pzt-uebergabe"`, `"formatVersion": 1`).
2. **`lp-layout` definieren und in beiden Tools umsetzen** (Export im Lagerplaner, Import im Prozessplaner), inkl.
   Golden-Beispiel und Tests.
3. **PCF-Preisbaustein-Katalog** als Vorlage für Preisbausteine der Kalkulation anbinden
   ([OFFENE-PUNKTE.md](OFFENE-PUNKTE.md) Abschnitt 5, noch nicht begonnen).
4. **Optional:** dünne Launcher-HTML, die die drei lokalen Dateien verlinkt — nur Navigation, kein gemeinsamer Code.

## 7 Teststrategie

- Goldene Beispiele je Format unter `test/daten/`, erzeugt aus den Beispielmodellen der Quell-Tools
  (`tools/*/erzeuge.js`), damit die Schnittstelle gegen echte Ausgaben geprüft bleibt.
- Pro Format: Erkennung, Versionierung (höhere Version → Hinweis), Abgleich/Übersteuerung/Konflikte, je Jahr.
- Bestehende Suiten dürfen nicht brechen: `npm test` (uebernahme, lager, kalk-kern, fuzz).
