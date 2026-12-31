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
Prozesszeitentool 3 ── pzt-uebergabe v2 (Köpfe, Personenstunden, Netto-FTE, Zeitstruktur, Anteile je Preisbaustein, Geräte; ohne Tarif) ──▶ Kalkulation
```

Die Kalkulation ist der Integrator; sie liest beide Übergaben in *Datei › Importieren › Übergabe übernehmen …*
(Schritt *2 Übernahme & Abgleich*).

## 4 Bestehende Formate (bereits umgesetzt und getestet)

| Format | Von → an | Inhalt | Stand |
|---|---|---|---|
| `calc-projekt` | Kalkulation (eigenes Speichern) | Projektakte mit Hülle, `formatVersion`, Migration in `SCH.lies()` | umgesetzt, `src/schema.js` |
| `pzt-uebergabe` v1 | Prozessplaner → Kalkulation | `jahre`, `pbs`, `zeilen` (Funktion, `fteBrutto`, `fteNetto`, Abdeckungsstunden, Schichtzuschlag + steuerfreier Anteil, `arbeitszeit` je Jahr, `anteile` je Preisbaustein), `schichtmodelle`, `hinweise` | umgesetzt (`src/uebernahme.js` `uebernimm`), Export im Prozessplaner (PR #96, gemergt; `arbeitszeit` seit 17.12.2026) |
| `pzt-uebergabe` v2 (ohne Tarif) | Prozesszeitentool 3 → Kalkulation | wie v1, aber ohne `fteBrutto`, `arbeitszeit` und Schichtzuschlag; dafür `zeilen[].einsatz` (Personenstunden je Betriebszeiten-Modell und Schichtblock), `zeilen[].stundenJeNettoFte`, `betrieb` (Betriebszeiten-Modelle, Land, Region, SOP, EOP), `schichtmodelle[].betriebstageJahr`, `geraete` (Anzahl und Einsatzstunden je Jahr, Anteile je Preisbaustein), `mengenVariante`, `pause` und `zeilen[].pausenStunden`, `anwesenheitsStunden` (ab Prozesszeitentool 2.18) | umgesetzt (`uebernimm`, ENTSCHEIDUNGEN Nr. 50 und 58), Export im Prozesszeitentool 3 (*Prüfen › Übergabe an die Kalkulation*) |
| `lp-uebergabe` v1 | Lagerplaner → Kalkulation | `flaechen`, `investitionen`, `ffz`, `summeInvestition`, `preisstand`, `hinweise`, optional `lager` (`stellplaetze`, `bestand` = Höchstbestand, `spitzenfaktorBestand`; Lagergeld nach Mittelbestand, Nr. 89) | umgesetzt (`uebernimmLager`) |

Erkennung: `UE.erkenne(datei)` → `'prozesszeitentool' | 'lagerplaner' | null`. Goldene Beispiele:
`test/daten/pzt-uebergabe-beispiel.json`, `test/daten/lp-uebergabe-beispiel.json` (erzeugt von
`tools/pzt-uebergabe/erzeuge.js` bzw. `tools/lp-uebergabe/erzeuge.js` aus den Beispielmodellen der Quell-Tools).
Tests: `test/uebernahme-test.js` (56 Prüfungen), `test/lager-test.js` (60 Prüfungen).
Formatversion 2: `test/daten/pzt-uebergabe-beispiel-v2.json` (dasselbe Beispielmodell, erzeugt vom selben Werkzeug),
`test/daten/pzt-uebergabe-beispiel-pause.json` (dieselbe Planung mit 30 Minuten gemeinsamer Pause je Schicht),
`test/uebernahme-ohne-tarif-test.js` (202 Prüfungen).

**Formatversion 2 „ohne Tarif“** (seit 17.12.2026, ENTSCHEIDUNGEN Nr. 50): Das Prozesszeitentool liefert Mengen an Zeit, keine
Tarifwerte. Die Kalkulation setzt für solche Funktionen `bedarf = 'stunden'` und rechnet Brutto-FTE = `abdeckungsStunden` ÷
produktive Stunden je Kopf ihres Kalenders. Den Schichtzuschlag rechnet sie aus `einsatz` und `betrieb.regime` mit ihrem
Zuschlagswerk (`ABD.zuschlagAusEinsatz` im gemeinsamen Rechenbaustein `src/pzt/abdeckung.js`); ohne Zuschlagswerk bleibt er leer.
`einsatz` je Jahr: Liste aus `{ regime, land, region, bloecke: { Schichtblock: Personenstunden } }`; die Summe ist
`abdeckungsStunden`. Formatversion 1 bleibt lesbar und unverändert; eine Datei ohne `fteBrutto` gilt als Formatversion 2.

**Pause** (seit 19.12.2026, Prozesszeitentool 2.18, Format bleibt v2, ENTSCHEIDUNGEN Nr. 58): `abdeckungsStunden` und `einsatz`
sind Arbeitsstunden ohne Pause. `pause` = `{ regel: 'gemeinsam' | 'versetzt', minutenJeSchicht, schichtzeit }` (Arbeitszeit je
Schicht ohne Pause), je Zeile `pausenStunden` und `anwesenheitsStunden` je Jahr (Arbeit + Pause = Anwesenheit). Die Übergabe
sagt nicht, ob die Pause bezahlt wird: Das regelt die Kalkulation (`lohn.pause`). Die Köpfe rechnen aus den Arbeitsstunden;
bei bezahlter Pause zahlt die Kalkulation Arbeit und Pause. Dateien ohne diese Felder bleiben lesbar.

**Stunden je Zeitart** (seit 23.12.2026, Prozesszeitentool 3.2, Format bleibt v2, ENTSCHEIDUNGEN Nr. 67): je Zeile `zeitarten` =
`{ Jahr: { werktag, werktagNacht, samstag, samstagNacht, sonntag, sonntagNacht, feiertag, feiertagNacht } }` in Personenstunden.
Jede Stunde steht in genau einer Zeitart (Feiertag vor Sonntag vor Samstag), die Summe ist `abdeckungsStunden`. Die Nachtzeit
nennt `betrieb.nacht` = `{ von: 22, bis: 6 }`. Keine Sätze, keine Beträge. Dateien ohne diese Felder bleiben lesbar.

**Mindestbesetzung** (seit 30.12.2026, Format bleibt v2, ENTSCHEIDUNGEN Nr. 93): `zeilen[].mindestbesetzungStunden` je Jahr nennt
den Teil von `abdeckungsStunden`, den Mindestbesetzung und feste Stellen binden, gleich ob die Menge ihn ausfüllt. Ohne
Mindestbesetzung fehlt das Feld. Ältere Dateien bleiben lesbar.

**Stunden je Bereich** (seit 30.12.2026, Format bleibt v2, ENTSCHEIDUNGEN Nr. 105): `zeilen[].bereichStunden` =
`{ Jahr: { Bereich: Stunden } }` teilt `abdeckungsStunden` auf die Bereiche. Das Feld steht nur bei Zeilen mit mehreren Bereichen;
sonst genügt der Name in `bereiche`. Passt die Summe nicht, wird das Jahr benannt und übergangen. Ältere Dateien bleiben lesbar.

**Block `geraete`** (seit 18.12.2026, Format bleibt v2, ENTSCHEIDUNGEN Nr. 51): je Gerät `id`, `name`, `verfuegbarkeit`, optional
`ffzTyp` (Fahrzeugtyp des Lagerplaners), `anzahl` und `einsatzstunden` je Jahr, `anteile` je Jahr und Preisbaustein. Keine
Geldwerte. Die Kalkulation legt je Gerät mit Bedarf eine Leasingposition im Betrieb an (auf Wunsch eine Investition mit dem
Höchstwert), verknüpft über `pzt`; führend ist die Anzahl. Die Anteile ergeben den Vorschlag für die Verteilung. Optionen der
Übernahme: `o.geraete = { Geräte-Id: 'leasing' | 'kauf' | '-' }`, `o.geraeteZuordnung = { Geräte-Id: Kennung eines bestehenden
Eintrags }`. Liefert der Lagerplaner denselben Fahrzeugtyp, bleibt es bei einem Eintrag: Der Lagerplaner liefert
den Typ, die Anzahl führt das Prozesszeitentool (`einsatzstunden` je Jahr stehen am Eintrag und tragen den Regiesatz, Nr. 104), eine abweichende Angabe des Lagerplaners wird gemeldet (ENTSCHEIDUNGEN Nr. 54). Der Block wird immer geschrieben (leer = keine Geräte im Einsatz); fehlt er, bleiben früher übernommene Geräte
unverändert. `mengenVariante` (Name der aktiven Variante des Mengengerüsts) steht im Vermerk der Quelle.
Test: `test/uebernahme-geraete-test.js` (69 Prüfungen), Beispiel `test/daten/pzt-uebergabe-beispiel-geraete.json`.

**Block `fahrten`** (seit 25.12.2026, Format bleibt v2, ENTSCHEIDUNGEN Nr. 90): je Verbindung des Fahrtenrechners `id`, `name`,
`preisbaustein`, `fahrten` und `kilometer` je Jahr (hin und zurück; ohne Strecke leer). Keine Geldwerte. Grundlage der Berechnungsart
`kilometer` für Diesel und Maut. Leer = keine Verbindungen; fehlt der Block, bleiben frühere unverändert.
Test: `test/kilometer-test.js`.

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

Die Kalkulation merkt sich `pause` und aus `betrieb` Land und Region unter `quellen.prozesszeitentool`. Weichen Feiertage oder
Stunden je Tag ab, zeigt sie das unter „Zu prüfen“ und bietet die Übernahme an (Nr. 68); von selbst ändert sie nichts.

## 5 `lp-layout` (Lagerplaner → Prozesszeitentool 3), umgesetzt am 18.12.2026

Zweck: Orte, Wege und Flurförderzeuge aus dem Layout, damit das Prozesszeitentool Fahrzeiten aus Wegestrecken rechnet. Die
Kalkulation liest dieses Format nicht.

| Feld | Inhalt |
|---|---|
| `format` / `formatVersion` | `'lp-layout'`, 1 |
| `projekt` / `erstellt` / `werkzeug` | Kennung, Zeitstempel, Fassung des Lagerplaners |
| `halle` | Länge und Breite |
| `orte` | je Ort: `id`, `name`, `art` (`tor`, `zone`, `lager`, `flaeche`), Lage, optional Rolle, Fläche, Tore |
| `wege` | je Ortspaar: `von`, `nach`, `meter`, optional `mittel` |
| `ffz` | je Fahrzeugtyp: `id`, `typ`, `name`, `anzahl`, Bereiche, Gangbreite |
| `lager` / `kennwerte` / `hinweise` | Stellplätze, Bestand, Tagesmengen; Kennwerte und Warnungen des Lagerplaners |

Export im Lagerplaner (Menü oder Karte *Wegestrecken*: *Layout für das Prozesszeitentool*), Import im Prozesszeitentool 3
(*Datei › Importieren › Layout aus dem Lagerplaner laden …*). Der Fahrzeugtyp wandert als `ffzTyp` über die Geräte des Prozesszeitentools in die `pzt-uebergabe`; daran erkennt
die Kalkulation, dass ein Gerät schon aus dem Lagerplaner kommt (Nr. 51).

## 5a Projektmappe: Ablage der Übergaben (seit 18.12.2026, ENTSCHEIDUNGEN Nr. 52)

Ein Ordner je Projekt, zum Beispiel der synchronisierte SharePoint-Ordner. Die Formate oben bleiben unverändert; neu ist nur der Ort
und das optionale Feld `freigabe`.

```
<Projektmappe>/
  freigaben/
    ls-vorgaben-2026-12-17-120000-ls.json      Leitstand → Prozesszeitentool und Kalkulation
    lp-layout-2026-12-18-091500-kt.json        Lagerplaner → Prozesszeitentool
    lp-uebergabe-2026-12-18-091600-kt.json     Lagerplaner → Kalkulation
    pzt-uebergabe-2026-12-18-161000-ml.json    Prozesszeitentool → Kalkulation (und Lagerplaner: Geräte)
    kalk-ergebnis-2026-12-18-170000-ab.json    Kalkulation → Leitstand
```

| Regel | Inhalt |
|---|---|
| Dateiname | `<format>-<JJJJ-MM-TT>-<hhmmss>[-<Kürzel>].json`; bei gleichem Namen `-2`, `-3` |
| nie überschreiben | jede Freigabe ist eine neue Datei |
| Erkennung | am Feld `format`; gelesen werden JSON-Dateien der Mappe und aus `freigaben/` |
| `freigabe` | `{ zeit (ISO), von (Kürzel, höchstens 8 Zeichen), werkzeug }`, optional |
| neuester Stand | späteste Zeit: `freigabe.zeit`, sonst `erstellt`, sonst Zeit im Dateinamen, sonst Änderungszeit der Datei |

Die Kalkulation vermerkt die übernommene Freigabe (`quellen.<werkzeug>.freigabe`) und zeigt je Übergabe, ob in der Mappe ein neuerer
Stand liegt (`UE.standZu(P, U)`). Baustein: `src/pzt/mappe.js` (`PZMAPPE`), in allen vier Repositorys dieselbe Datei.

**`ls-vorgaben` Version 1** (Leitstand → Prozesszeitentool und Kalkulation, seit 18.12.2026, ENTSCHEIDUNGEN Nr. 57): `projekt`
(`name`, `kunde`, `sop`, `eop`), `jahre[]`, `preisbausteine[]` (`id`, `name`, `einheit`, `mengen` je Jahr, optional `option`).
Nur Jahresmengen; Monats- und Schichtprofile bleiben im Prozesszeitentool. Seit 31.12.2026 optional: `standorte[]` (`id`, `name`) und
`preisbausteine[].mengenStandort` (Menge je Standort und Jahr). `mengen` ist dann ihre Summe; die Kalkulation rechnet nur mit `mengen`. Übernahme: `UE.uebernimmLeitstand(P, U, o)`, Verknüpfung
über `preise[].ls`, Abgleich der Mengen wie bei den Planungswerkzeugen. Beispiel: `test/daten/ls-vorgaben-beispiel.json`.

**`kalk-ergebnis` Version 1** (Kalkulation → Leitstand, seit 18.12.2026, ENTSCHEIDUNGEN Nr. 56): `projekt` (`name`, `kunde`,
`standort`, `nummer`, `bearbeiter`, `sop`, `eop`, `laufzeitMonate`, `preisregel`, `waehrung`, `kurs`, `zielmarge`), `stufe`
(`stufe`, `grund` der Überleitung), `oto` (`angebot` und `walkaway` je `umsatz`, `grossProfit`, `ebita`, `ebitaMarge`, `gpMarge`; `invest`,
`gwg`, `leasing`, `fte` {`direkt`, `indirekt`, `gesamt`}, `nettoStunden`, `umsatzJeFte`, `vollkostenStundensatz`), `laufzeit`
(`umsatz`, `umsatzWalkaway`, `selbstkosten`, `risiko`, `umlagen`, `ebita`, `marge`), `jahre[]` (`jahr`, `monate`, `umsatz`,
`selbstkosten`, `risiko`, `umlagen`, `ebita`, `marge`), `preise[]` (`id`, `name`, `einheit`, `preise` und `mengen` je Jahr,
`umsatz`, optional `option`, `imLaufzeitumsatz`), `planung` (seit 24.12.2026, optional: `flaecheM2` und `investitionLager` aus dem Lagerplaner
mit den Mengen und Preisen der Kalkulation, `fahrzeuge[]` mit `typ`, `name`, höchster `anzahl`), `quellen` wie in der Projektakte. Beträge in Euro, Margen als Anteil. Der
Leitstand zeigt an und rechnet nicht nach. Beispiel: `test/daten/kalk-ergebnis-beispiel.json` (`node test/ergebnis-test.js
--schreiben`).

## 6 Umsetzungs-Schritte

1. ~~PR #96 im Prozessplaner mergen~~ (erledigt; Export `…-uebergabe.json` mit `"format": "pzt-uebergabe"`, `"formatVersion": 1`).
2. ~~`lp-layout` definieren und in beiden Tools umsetzen~~ (erledigt am 18.12.2026, Abschnitt 5).
3. **PCF-Preisbaustein-Katalog** als Vorlage für Preisbausteine der Kalkulation anbinden
   ([OFFENE-PUNKTE.md](OFFENE-PUNKTE.md) Abschnitt 5, noch nicht begonnen).
4. **Leitstand für das Angebot** (ENTSCHEIDUNGEN Nr. 53): eigenes Werkzeug über den Freigaben der Projektmappe, das die Stände zusammenführt, harmonisiert und Änderungen abgleicht. Umfang und Zuständigkeit je Angabe sind noch festzulegen.

## 7 Teststrategie

- Goldene Beispiele je Format unter `test/daten/`, erzeugt aus den Beispielmodellen der Quell-Tools
  (`tools/*/erzeuge.js`), damit die Schnittstelle gegen echte Ausgaben geprüft bleibt.
- Pro Format: Erkennung, Versionierung (höhere Version → Hinweis), Abgleich/Übersteuerung/Konflikte, je Jahr.
- Bestehende Suiten dürfen nicht brechen: `npm test` (uebernahme, lager, kalk-kern, fuzz).
