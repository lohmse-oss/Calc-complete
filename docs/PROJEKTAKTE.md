# Projektakte der Kalkulation: Feldreferenz

Erzeugt aus `src/schema.js` mit `node tools/schema-doku.js`; nicht von Hand ändern. Fachliche Bedeutung und Herkunft der
Bereiche: [KONZEPT-RECHENKERN.md](KONZEPT-RECHENKERN.md), Abschnitt 3.

## Datei

Eine gespeicherte Kalkulation ist eine JSON-Datei mit Hülle:

```json
{ "format": "calc-projekt", "formatVersion": 1, "werkzeug": "calc-complete", "gespeichert": "2026-12-10T09:00:00.000Z", "titel": "…", "projekt": { … } }
```

- `datei(P, meta)` baut die Hülle, `lies(text oder objekt)` liest sie: Es erkennt das Format, hebt ältere Versionen schrittweise
  an und prüft die Projektakte. Eine Projektakte ohne Hülle gilt als Version 0 (Testdaten, frühe Dateien).
- Eine Datei mit neuerer Formatversion als das Werkzeug wird abgelehnt, ebenso fremde Formate (z. B. `pzt-uebergabe`, die
  Übergabe aus dem Prozesszeitentool, die `uebernimm` liest).
- `pruefe(P)` meldet **Fehler** (falscher Typ, fehlende Pflichtfelder, unbekannte Auswahlwerte, doppelte Kennungen, Verweise ins
  Leere) und **Hinweise** (unbekannte Felder mit Vorschlag bei Tippfehlern, Felder, die bei dieser Herkunft nicht wirken).
  Fachliche Prüfungen (Tarif im Startjahr, Sätze unter 100 %, Ende nach Start …) macht der Kern vor jeder Rechnung.
- Kennungen von direktem und indirektem Personal, Investitionen und Monatspositionen teilen sich einen Namensraum, weil die Verteilung sie
  über die Kennung anspricht. Preisbausteine, Schichtmodelle, Lose, Stände, Risikoparameter und Ereignisse haben je einen eigenen.
- Zahlen je Jahr sind Objekte mit dem Jahr als Schlüssel, z. B. `{ "2028": 4, "2029": 5 }`. „Zahl oder Zahl je Jahr“ erlaubt
  auch einen Wert für alle Jahre. Anteile und Sätze sind Dezimalzahlen (0,06 = 6 %).

## Felder

### `kopf`

Kopfdaten des Angebots (Anzeige, Dateiname, Summary).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `kopf` | Objekt |  |  | Kopfdaten des Angebots (Anzeige, Dateiname, Summary) |
| `kopf.name` | Text |  |  | Bezeichnung des Projekts |
| `kopf.kunde` | Text |  |  | Kunde |
| `kopf.standort` | Text |  |  | Standort |
| `kopf.nummer` | Text |  |  | Angebots- oder Projektnummer |
| `kopf.bearbeiter` | Text |  |  | Bearbeiter der Kalkulation |
| `kopf.kennung` | Text |  |  | Projektkennung des Leitstands, bleibt bei Umbenennung gleich |
| `kopf.preiseBis` | Datum JJJJ-MM-TT |  |  | Die angebotenen Preise gelten bis zu diesem Tag (Nr. 106); steht in der Preisanlage |
| `kopf.frei` | ja/nein |  |  | Projektkopf vom Leitstand gelöst: Projekt, Kunde, Standort und Nummer pflegt die Kalkulation |

### `quellen`

Stand der Übernahmen aus den Planungswerkzeugen.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `quellen` | Objekt |  |  | Stand der Übernahmen aus den Planungswerkzeugen |
| `quellen.verzicht` | Liste |  |  | Stände, die bewusst nicht übernommen sind (Nr. 107); je Werkzeug und Standort der letzte |
| `quellen.verzicht[].quelle` | Auswahl: leitstand, prozesszeitentool, lagerplaner |  |  | Werkzeug |
| `quellen.verzicht[].zeit` | Text |  |  | Zeitpunkt der Freigabe, ohne Freigabe der Erstellung |
| `quellen.verzicht[].standort` | Text |  |  | Kennung des Standorts (Lagerplaner) |
| `quellen.verzicht[].grund` | Text |  |  | Grund |
| `quellen.leitstand` | Objekt |  |  | Letzte Übernahme aus dem Leitstand |
| `quellen.leitstand.uebernommen` | Text |  |  | Zeitpunkt der Übernahme |
| `quellen.leitstand.datei` | Text |  |  | Dateiname |
| `quellen.leitstand.erstellt` | Text |  |  | Zeitpunkt, zu dem das Werkzeug die Datei erstellt hat |
| `quellen.leitstand.preisstand` | Text |  |  | Preisstand der Stückliste |
| `quellen.leitstand.freigabe` | Objekt |  |  | Freigabe in der Projektmappe, aus der die Übernahme stammt |
| `quellen.leitstand.freigabe.zeit` | Text |  |  | Zeitpunkt der Freigabe |
| `quellen.leitstand.freigabe.von` | Text |  |  | Kürzel der Person, die freigegeben hat |
| `quellen.leitstand.kopf` | Objekt |  |  | Projektkopf laut Vorgaben des Leitstands |
| `quellen.leitstand.kopf.name` | Text |  |  | Projekt |
| `quellen.leitstand.kopf.kunde` | Text |  |  | Kunde |
| `quellen.leitstand.kopf.standort` | Text |  |  | Standort |
| `quellen.leitstand.kopf.nummer` | Text |  |  | Nummer |
| `quellen.leitstand.laufzeit` | Objekt |  |  | Laufzeit laut Vorgaben des Leitstands, zum Vergleich mit der Laufzeit der Kalkulation |
| `quellen.leitstand.laufzeit.sop` | Text |  |  | Start (SOP) |
| `quellen.leitstand.laufzeit.eop` | Text |  |  | Ende (EOP) |
| `quellen.prozesszeitentool` | Objekt |  |  | Letzte Übernahme aus dem Prozesszeitentool |
| `quellen.prozesszeitentool.uebernommen` | Text |  |  | Zeitpunkt der Übernahme |
| `quellen.prozesszeitentool.datei` | Text |  |  | Dateiname |
| `quellen.prozesszeitentool.erstellt` | Text |  |  | Zeitpunkt, zu dem das Werkzeug die Datei erstellt hat |
| `quellen.prozesszeitentool.preisstand` | Text |  |  | Preisstand der Stückliste |
| `quellen.prozesszeitentool.freigabe` | Objekt |  |  | Freigabe in der Projektmappe, aus der die Übernahme stammt |
| `quellen.prozesszeitentool.freigabe.zeit` | Text |  |  | Zeitpunkt der Freigabe |
| `quellen.prozesszeitentool.freigabe.von` | Text |  |  | Kürzel der Person, die freigegeben hat |
| `quellen.prozesszeitentool.mengenVariante` | Text |  |  | Variante des Mengengerüsts im Prozesszeitentool, aus der die Übergabe stammt |
| `quellen.prozesszeitentool.zuordnung` | Liste |  |  | Zuordnung der Preisbausteine bei der letzten Übernahme, soweit die Kennungen abweichen |
| `quellen.prozesszeitentool.zuordnung[].pzt` | Text |  |  | Kennung im Prozesszeitentool |
| `quellen.prozesszeitentool.zuordnung[].preis` | Text |  |  | Kennung in der Kalkulation |
| `quellen.prozesszeitentool.pause` | Objekt |  |  | Pausenregelung der Planung im Prozesszeitentool (Übergabe ohne Tarif) |
| `quellen.prozesszeitentool.pause.regel` | Auswahl: gemeinsam, versetzt |  |  | gemeinsam: alle pausieren zugleich, die Arbeit ruht; versetzt: die Pause wird abgelöst |
| `quellen.prozesszeitentool.pause.minutenJeSchicht` | Zahl ≥ 0 |  |  | Pause je Schicht in Minuten |
| `quellen.prozesszeitentool.pause.schichtzeit` | Zahl ≥ 0 |  |  | Arbeitszeit je Schicht ohne Pause in Stunden |
| `quellen.prozesszeitentool.betrieb` | Objekt |  |  | Land und Region der Feiertage in der Planung, Vorschlag für den Kalender (Nr. 68) |
| `quellen.prozesszeitentool.betrieb.land` | Text |  |  | Land (Kürzel) |
| `quellen.prozesszeitentool.betrieb.region` | Text |  |  | Region bzw. Bundesland (Kürzel) |
| `quellen.prozesszeitentool.zeitstruktur` | Objekt |  |  | Zeitstruktur der letzten Übernahme (Nr. 122): Daraus rechnet der Schichtzuschlag neu, wenn sich das Zuschlagswerk ändert |
| `quellen.prozesszeitentool.zeitstruktur.betrieb` | Objekt (frei) |  |  | Betriebszeiten aus dem Prozesszeitentool |
| `quellen.prozesszeitentool.zeitstruktur.einsatz` | Objekt (frei) |  |  | Personenstunden je Funktion, Jahr und Schicht |
| `quellen.prozesszeitentool.zeitstruktur.werk` | Text |  |  | Zuschlagswerk, mit dem zuletzt gerechnet wurde |
| `quellen.lagerplaner` | Objekt |  |  | Letzte Übernahme aus dem Lagerplaner |
| `quellen.lagerplaner.uebernommen` | Text |  |  | Zeitpunkt der Übernahme |
| `quellen.lagerplaner.datei` | Text |  |  | Dateiname |
| `quellen.lagerplaner.erstellt` | Text |  |  | Zeitpunkt, zu dem das Werkzeug die Datei erstellt hat |
| `quellen.lagerplaner.preisstand` | Text |  |  | Preisstand der Stückliste |
| `quellen.lagerplaner.freigabe` | Objekt |  |  | Freigabe in der Projektmappe, aus der die Übernahme stammt |
| `quellen.lagerplaner.freigabe.zeit` | Text |  |  | Zeitpunkt der Freigabe |
| `quellen.lagerplaner.freigabe.von` | Text |  |  | Kürzel der Person, die freigegeben hat |
| `quellen.lagerplaner.nutzung` | Objekt |  |  | Nutzungsszenario der Lagerplanung |
| `quellen.lagerplaner.nutzung.id` | Text |  |  | Kennung des Szenarios (warehouse, crossdock, production, spares, ecom, sorting) |
| `quellen.lagerplaner.nutzung.name` | Text |  |  | Bezeichnung |
| `quellen.lagerplaner.nutzung.abweichungen` | Liste |  |  | Eingaben, die von den Prämissen des Szenarios abweichen |
| `quellen.lagerplaner.lager` | Objekt |  |  | Lagerbasis der Lagerplanung |
| `quellen.lagerplaner.lager.stellplaetze` | Zahl ≥ 0 |  |  | Palettenplätze (Kapazität) |
| `quellen.lagerplaner.lager.bestand` | Zahl ≥ 0 |  |  | Bestand in Paletten, für den das Lager ausgelegt ist (Höchstbestand) |
| `quellen.lagerplaner.lager.bestandMittel` | Zahl ≥ 0 |  |  | Mittelbestand in Paletten; fehlt, wenn der Lagerplaner keinen Spitzenfaktor nennt |
| `quellen.lagerplaner.machbarkeit` | Objekt |  |  | Ergebnis der Machbarkeitsprüfung im Lagerplaner |
| `quellen.lagerplaner.machbarkeit.machbar` | ja/nein |  |  | Planung im Modell machbar |
| `quellen.lagerplaner.machbarkeit.gruende` | Liste |  |  | harte Konflikte |
| `quellen.lagerplaner.machbarkeit.plaetze` | Objekt |  |  | Plätze je Lagerart |
| `quellen.lagerplaner.machbarkeit.plaetze.regal` | Objekt |  |  | Regal |
| `quellen.lagerplaner.machbarkeit.plaetze.regal.benoetigt` | Zahl |  |  | benötigte Plätze |
| `quellen.lagerplaner.machbarkeit.plaetze.regal.vorhanden` | Zahl |  |  | vorhandene Plätze |
| `quellen.lagerplaner.machbarkeit.plaetze.regal.fehlend` | Zahl |  |  | fehlende Plätze |
| `quellen.lagerplaner.machbarkeit.plaetze.block` | Objekt |  |  | Block |
| `quellen.lagerplaner.machbarkeit.plaetze.block.benoetigt` | Zahl |  |  | benötigte Plätze |
| `quellen.lagerplaner.machbarkeit.plaetze.block.vorhanden` | Zahl |  |  | vorhandene Plätze |
| `quellen.lagerplaner.machbarkeit.plaetze.block.fehlend` | Zahl |  |  | fehlende Plätze |
| `quellen.lagerplaner.hinweise` | Liste |  |  | Hinweise des Lagerplaners aus der Übergabe |
| `quellen.lagerplaner.fehlt` | Objekt |  |  | Angaben, die im Lagerplaner fehlen (nicht 0) |
| `quellen.lagerplaner.fehlt.investitionen` | ja/nein |  |  | Investitionen fehlen, weil es kein machbares Layout gibt |
| `quellen.lagerplaner.fehlt.ffz` | Liste |  |  | Flurförderzeuge ohne eingetragene Anzahl |
| `quellen.lagerplaner.ausgelassen` | Liste |  |  | Positionen des Lagerplaners, die bewusst nicht übernommen sind |
| `quellen.lagerplaner.ausgelassen[].lp` | Text |  |  | Kennung im Lagerplaner |
| `quellen.lagerplaner.ausgelassen[].name` | Text |  |  | Bezeichnung |
| `quellen.lagerplaner.ausgelassen[].art` | Auswahl: flaeche, investition, fahrzeug |  |  | Art der Position |
| `quellen.lagerplaner.ausgelassen[].m2` | Zahl ≥ 0 |  |  | Fläche in m² |
| `quellen.lagerplaner.ausgelassen[].wert` | Zahl ≥ 0 |  |  | Investition in € |
| `quellen.lagerplaner.ausgelassen[].typ` | Text |  |  | Fahrzeugtyp |
| `quellen.lagerplaner.ausgelassen[].anzahl` | Zahl ≥ 0 |  |  | Anzahl |
| `quellen.lagerplaner.ausgelassen[].grund` | Text |  |  | Grund, z. B. vom Kunden gestellt |
| `quellen.lagerplaner.standorte` | je Standort |  |  | Übernahmen je Standort (je Standort eine Planungsdatei); lager ist dann die Summe über die Standorte |
| `quellen.lagerplaner.standorte.*.uebernommen` | Text |  |  | Zeitpunkt der Übernahme |
| `quellen.lagerplaner.standorte.*.datei` | Text |  |  | Dateiname |
| `quellen.lagerplaner.standorte.*.erstellt` | Text |  |  | Zeitpunkt, zu dem das Werkzeug die Datei erstellt hat |
| `quellen.lagerplaner.standorte.*.preisstand` | Text |  |  | Preisstand der Stückliste |
| `quellen.lagerplaner.standorte.*.freigabe` | Objekt |  |  | Freigabe in der Projektmappe, aus der die Übernahme stammt |
| `quellen.lagerplaner.standorte.*.freigabe.zeit` | Text |  |  | Zeitpunkt der Freigabe |
| `quellen.lagerplaner.standorte.*.freigabe.von` | Text |  |  | Kürzel der Person, die freigegeben hat |
| `quellen.lagerplaner.standorte.*.name` | Text |  |  | Name des Standorts |
| `quellen.lagerplaner.standorte.*.nutzung` | Objekt |  |  | Nutzungsszenario der Lagerplanung |
| `quellen.lagerplaner.standorte.*.nutzung.id` | Text |  |  | Kennung des Szenarios (warehouse, crossdock, production, spares, ecom, sorting) |
| `quellen.lagerplaner.standorte.*.nutzung.name` | Text |  |  | Bezeichnung |
| `quellen.lagerplaner.standorte.*.nutzung.abweichungen` | Liste |  |  | Eingaben, die von den Prämissen des Szenarios abweichen |
| `quellen.lagerplaner.standorte.*.lager` | Objekt |  |  | Lagerbasis der Lagerplanung |
| `quellen.lagerplaner.standorte.*.lager.stellplaetze` | Zahl ≥ 0 |  |  | Palettenplätze (Kapazität) |
| `quellen.lagerplaner.standorte.*.lager.bestand` | Zahl ≥ 0 |  |  | Bestand in Paletten, für den das Lager ausgelegt ist (Höchstbestand) |
| `quellen.lagerplaner.standorte.*.lager.bestandMittel` | Zahl ≥ 0 |  |  | Mittelbestand in Paletten; fehlt, wenn der Lagerplaner keinen Spitzenfaktor nennt |
| `quellen.lagerplaner.standorte.*.machbarkeit` | Objekt |  |  | Ergebnis der Machbarkeitsprüfung im Lagerplaner |
| `quellen.lagerplaner.standorte.*.machbarkeit.machbar` | ja/nein |  |  | Planung im Modell machbar |
| `quellen.lagerplaner.standorte.*.machbarkeit.gruende` | Liste |  |  | harte Konflikte |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze` | Objekt |  |  | Plätze je Lagerart |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.regal` | Objekt |  |  | Regal |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.regal.benoetigt` | Zahl |  |  | benötigte Plätze |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.regal.vorhanden` | Zahl |  |  | vorhandene Plätze |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.regal.fehlend` | Zahl |  |  | fehlende Plätze |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.block` | Objekt |  |  | Block |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.block.benoetigt` | Zahl |  |  | benötigte Plätze |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.block.vorhanden` | Zahl |  |  | vorhandene Plätze |
| `quellen.lagerplaner.standorte.*.machbarkeit.plaetze.block.fehlend` | Zahl |  |  | fehlende Plätze |
| `quellen.lagerplaner.standorte.*.hinweise` | Liste |  |  | Hinweise des Lagerplaners aus der Übergabe |
| `quellen.lagerplaner.standorte.*.fehlt` | Objekt |  |  | Angaben, die im Lagerplaner fehlen (nicht 0) |
| `quellen.lagerplaner.standorte.*.fehlt.investitionen` | ja/nein |  |  | Investitionen fehlen, weil es kein machbares Layout gibt |
| `quellen.lagerplaner.standorte.*.fehlt.ffz` | Liste |  |  | Flurförderzeuge ohne eingetragene Anzahl |
| `quellen.lagerplaner.standorte.*.ausgelassen` | Liste |  |  | Positionen des Lagerplaners, die bewusst nicht übernommen sind |
| `quellen.lagerplaner.standorte.*.ausgelassen[].lp` | Text |  |  | Kennung im Lagerplaner |
| `quellen.lagerplaner.standorte.*.ausgelassen[].name` | Text |  |  | Bezeichnung |
| `quellen.lagerplaner.standorte.*.ausgelassen[].art` | Auswahl: flaeche, investition, fahrzeug |  |  | Art der Position |
| `quellen.lagerplaner.standorte.*.ausgelassen[].m2` | Zahl ≥ 0 |  |  | Fläche in m² |
| `quellen.lagerplaner.standorte.*.ausgelassen[].wert` | Zahl ≥ 0 |  |  | Investition in € |
| `quellen.lagerplaner.standorte.*.ausgelassen[].typ` | Text |  |  | Fahrzeugtyp |
| `quellen.lagerplaner.standorte.*.ausgelassen[].anzahl` | Zahl ≥ 0 |  |  | Anzahl |
| `quellen.lagerplaner.standorte.*.ausgelassen[].grund` | Text |  |  | Grund, z. B. vom Kunden gestellt |

### `zeitraum`

Laufzeit des Angebots.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `zeitraum` | Objekt | ja |  | Laufzeit des Angebots |
| `zeitraum.sop` | Datum JJJJ-MM-TT | ja |  | Start der Produktion (Start of Production) |
| `zeitraum.eop` | Datum JJJJ-MM-TT | ja |  | Ende der Laufzeit (End of Production) |
| `zeitraum.vergabe` | Datum JJJJ-MM-TT |  |  | geplante Vergabe, nur Information |
| `zeitraum.optionBis` | Datum JJJJ-MM-TT |  |  | Ende des Optionszeitraums über EOP: getrennt bewertet, nicht im Laufzeitumsatz (Nr. 27) |

### `kalender`

Kalender und Inflation.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `kalender` | Objekt |  |  | Kalender und Inflation |
| `kalender.land` | Text |  |  | Land (Kürzel, z. B. DE, AT, FR) für Feiertage und die Hilfsrechnung Schichtplan |
| `kalender.region` | Text |  |  | Region bzw. Bundesland (Kürzel, z. B. NW) für die Feiertage |
| `kalender.feiertage` | Zahl oder Zahl je Jahr |  |  | Feiertage auf Werktagen, ein Wert oder je Jahr (aus Land/Bundesland) |
| `kalender.urlaub` | Zahl ≥ 0 |  |  | Urlaubstage je Jahr |
| `kalender.freistellung` | Zahl ≥ 0 |  |  | Freistellungstage je Jahr |
| `kalender.krankheit` | Zahl ≥ 0 |  |  | Krankheitstage je Jahr |
| `kalender.stundenTag` | Zahl > 0 |  |  | Arbeitsstunden je Tag |
| `kalender.kundenAT` | Zahl > 0 |  |  | Arbeitstage des Kunden je Jahr: Mittel aus dem Prozesszeitentool, sonst von Hand |
| `kalender.azSchicht` | Zahl > 0 |  |  | Arbeitszeit je Schicht in Stunden |
| `kalender.inflation` | Zahl oder Zahl je Jahr |  |  | Inflation, ein Satz oder je Jahr |
| `kalender.overhead` | Objekt |  |  | eigene Abwesenheiten des indirekten Personals (FTE_OH); ohne Angabe wie beim direkten Personal |
| `kalender.overhead.urlaub` | Zahl ≥ 0 |  |  | Urlaubstage |
| `kalender.overhead.freistellung` | Zahl ≥ 0 |  |  | Freistellungstage |
| `kalender.overhead.krankheit` | Zahl ≥ 0 |  |  | Krankheitstage |
| `kalender.overhead.stundenTag` | Zahl > 0 |  |  | Stunden je Tag |
| `kalender.abgleich` | Objekt |  |  | Abgleich mit dem Werkzeug: Werte der führenden Felder bei der letzten Übernahme |
| `kalender.abgleich.werte` | je Feld |  |  | gelieferte Werte; weicht die Kalkulation ab, ist der Wert übersteuert |
| `kalender.uebersteuert` | je Feld |  |  | Begründung je übersteuertem Feld |

### `saetze`

Zuschlagssätze: `standard` und je Kostenblock; ein fehlender Satz gilt wie der Standard.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `saetze` | je standard, personal, fremdpersonal, capex, opex, fremd, miete, sopro, implementierung |  |  | Zuschlagssätze: `standard` und je Kostenblock; ein fehlender Satz gilt wie der Standard |
| `saetze.*.gewinn` | Zahl ≥ 0 oder je Jahr |  |  | Gewinn, Anteil im Hundert, eine Zahl oder je Jahr |
| `saetze.*.risiko` | Zahl ≥ 0 oder je Jahr |  |  | Risiko, Anteil im Hundert, eine Zahl oder je Jahr |
| `saetze.*.hv` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Hauptverwaltung, Anteil im Hundert, eine Zahl oder je Jahr |
| `saetze.*.bu` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Business Unit, Anteil im Hundert, eine Zahl oder je Jahr |
| `saetze.*.nl` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Niederlassung, Anteil im Hundert, eine Zahl oder je Jahr |
| `saetze.*.verhandlung` | Zahl ≥ 0 oder je Jahr |  |  | Verhandlungsaufschlag, Anteil im Hundert, eine Zahl oder je Jahr |
| `saetze.*.handling` | Zahl ≥ 0 oder je Jahr |  |  | Handling: Aufschlag auf die Kosten (Preis = Kosten × (1 + Satz)); Umlagen bleiben, Risiko und Verhandlung 0, Gewinn ist der Rest |
| `saetze.*.istkosten` | ja/nein |  |  | Abrechnung nach Ist-Kosten (Nr. 102), nur mit Handling: Der Kunde erstattet die tatsächlichen Kosten; in der Risikobewertung folgt der Preis dann den Kosten |
| `saetze.*.begruendung` | Text |  |  | Begründung der Abweichung vom Standard (Satzmatrix) |

### `zielmarge`

Ziel-EBITA-Marge (EBITA vor kalkulatorischen Zinsen und nach Risikozuschlag, vom Umsatz) der Gesellschaft für die Freigabe; verglichen wird mit Ziel-EBITA-Marge + Risikoanteil am Umsatz (Nr. 6).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `zielmarge` | Zahl ≥ 0 |  |  | Ziel-EBITA-Marge (EBITA vor kalkulatorischen Zinsen und nach Risikozuschlag, vom Umsatz) der Gesellschaft für die Freigabe; verglichen wird mit Ziel-EBITA-Marge + Risikoanteil am Umsatz (Nr. 6) |

### `gpMindest`

Mindest-GP-Marge im Walkaway (Preis ohne Verhandlungsaufschlag) (GP = EBITA + HV + BU, vom Umsatz) der Gesellschaft; darunter Freigabe der Geschäftsführung (Nr. 11).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `gpMindest` | Zahl ≥ 0 |  |  | Mindest-GP-Marge im Walkaway (Preis ohne Verhandlungsaufschlag) (GP = EBITA + HV + BU, vom Umsatz) der Gesellschaft; darunter Freigabe der Geschäftsführung (Nr. 11) |

### `abruf`

Abrufstunden (Nr. 24).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `abruf` | Objekt |  |  | Abrufstunden (Nr. 24) |
| `abruf.gemeinkosten` | Zahl 0–1 |  |  | Gemeinkostenzuschlag auf den Stundensatz; ohne Angabe indirekte ÷ direkte Personalkosten (Vollkosten) |
| `abruf.begruendung` | Text |  |  | Begründung, wenn der Satz unter dem kalkulierten liegt |
| `abruf.ueberstunden` | Zahl ≥ 0 |  |  | Überstundenzuschlag der Regiesätze je Rolle, ohne Angabe 25 % (Nr. 109) |
| `abruf.ffzAuslastung` | Zahl 0–1 |  |  | Auslastung der Geräte für den Regiesatz: geplante Belastung (Einsatzstunden ÷ verfügbare Stunden), nicht die technische Verfügbarkeit; ohne Angabe 40 % (V6.1 OPEX AI5) |
| `abruf.ffzBetriebskosten` | Zahl ≥ 0 |  |  | Betriebskostenzuschlag auf den Regiesatz, ohne Angabe 20 % (V6.1 OPEX AJ5) |
| `abruf.ffzSchichten` | Zahl ≥ 0 |  |  | Schichten je Tag für den Regiesatz, ohne Angabe 1 (V6.1 COCKPIT D22) |

### `nachkommastellen`

Nachkommastellen der Preise (0–4); ohne Angabe automatisch: unter 10 € vier, sonst zwei.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `nachkommastellen` | Zahl 0–4 |  |  | Nachkommastellen der Preise (0–4); ohne Angabe automatisch: unter 10 € vier, sonst zwei |

### `risikoschwelle`

höchste Wahrscheinlichkeit, die Ziel-EBITA-Marge zu verfehlen (Monte-Carlo); ein Urteil gibt es nur mit Spannen aus der Nachkalkulation.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `risikoschwelle` | Zahl 0–1 |  |  | höchste Wahrscheinlichkeit, die Ziel-EBITA-Marge zu verfehlen (Monte-Carlo); ein Urteil gibt es nur mit Spannen aus der Nachkalkulation |

### `lohn`

Lohnkette des direkten Personals.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `lohn` | Objekt |  |  | Lohnkette des direkten Personals |
| `lohn.tarif` | je Lohngruppe |  |  | Stundenlohn je Lohngruppe |
| `lohn.steigerung` | je Lohngruppe |  |  | Lohnsteigerung je Lohngruppe |
| `lohn.steigerungStandard` | Zahl ≥ 0 |  |  | Lohnsteigerung, wenn für die Lohngruppe keine angegeben ist |
| `lohn.steigerungOverhead` | Zahl ≥ 0 |  |  | Gehaltssteigerung des indirekten Personals |
| `lohn.praemien` | Zahl ≥ 0 |  |  | Prämien vom Lohn |
| `lohn.svAG` | Zahl ≥ 0 |  |  | Sozialversicherung Arbeitgeber |
| `lohn.lohnnebengemeinkosten` | Zahl ≥ 0 |  |  | Lohnnebengemeinkosten |
| `lohn.uvAG` | Zahl ≥ 0 |  |  | davon Unfallversicherung: zählt auch auf steuerfreie Zuschläge |
| `lohn.beitraege` | Objekt |  |  | Beitragsregelwerk der Sozialversicherung für Land und Gesellschaft (Nr. 85); ersetzt svAG und uvAG. Ohne Bestandteile gilt svAG als Grobannahme |
| `lohn.beitraege.land` | Text |  |  | Land |
| `lohn.beitraege.gesellschaft` | Text |  |  | Gesellschaft |
| `lohn.beitraege.quelle` | Text |  |  | Quelle |
| `lohn.beitraege.stand` | Datum JJJJ-MM-TT |  |  | Stand der Quelle |
| `lohn.beitraege.gueltigAb` | Datum JJJJ-MM-TT |  |  | gültig ab |
| `lohn.beitraege.gueltigBis` | Datum JJJJ-MM-TT |  |  | gültig bis |
| `lohn.beitraege.bestandteile` | Liste |  |  | Bestandteile des Arbeitgeberbeitrags |
| `lohn.beitraege.bestandteile[].name` | Text |  |  | Bezeichnung, z. B. Rentenversicherung |
| `lohn.beitraege.bestandteile[].satz` | Zahl ≥ 0 |  |  | Beitragssatz des Arbeitgebers |
| `lohn.beitraege.bestandteile[].grenzeJahr` | Zahl ≥ 0 oder je Jahr |  |  | Beitragsbemessungsgrenze je Jahr in €; wirkt auf Jahresgehälter des indirekten Personals |
| `lohn.beitraege.bestandteile[].aufSteuerfrei` | ja/nein |  |  | auch auf steuerfreie Zuschläge (Unfallversicherung) |
| `lohn.abwesenheitBasis` | Auswahl: voll, grundlohn |  |  | Basis der bezahlten Abwesenheit: ohne Angabe Grundlohn, Schichtzuschlag und Prämien (Lohnausfallprinzip); grundlohn wie V6.1 |
| `lohn.pause` | Auswahl: unbezahlt, bezahlt, bezahltOhneZuschlag |  |  | Bezahlung der Pause für Funktionen, deren Bedarf aus den Personenstunden des Prozesszeitentools rechnet (Nr. 58): ohne Angabe unbezahlt; bezahlt: die Pausenstunden zählen zur bezahlten Zeit, mit Schichtzuschlag; bezahltOhneZuschlag: ebenso, der Schichtzuschlag gilt nur für die Arbeitsstunden |

### `zuschlagswerk`

Zuschlagswerk für die Hilfsrechnung Schichtplan (Aufbau wie im Prozesszeitentool); ohne Angabe rechnet die Hilfsrechnung keinen Schichtzuschlag.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `zuschlagswerk` | Objekt |  |  | Zuschlagswerk für die Hilfsrechnung Schichtplan (Aufbau wie im Prozesszeitentool); ohne Angabe rechnet die Hilfsrechnung keinen Schichtzuschlag |
| `zuschlagswerk.id` | Text |  |  | Kennung |
| `zuschlagswerk.name` | Text |  |  | Bezeichnung, z. B. Tarifvertrag |
| `zuschlagswerk.land` | Text |  |  | Land des Tarifwerks (Kürzel); der steuerfreie Teil nach § 3b EStG nur für DE |
| `zuschlagswerk.nachtVon` | Zahl 0–24 |  |  | Beginn der Nachtzeit in Stunden |
| `zuschlagswerk.nachtBis` | Zahl 0–24 |  |  | Ende der Nachtzeit in Stunden (über Mitternacht möglich) |
| `zuschlagswerk.saetze` | Objekt |  |  | Zuschlagssätze vom Grundlohn |
| `zuschlagswerk.saetze.nacht` | Zahl ≥ 0 |  |  | Nacht |
| `zuschlagswerk.saetze.samstag` | Zahl ≥ 0 |  |  | Samstag |
| `zuschlagswerk.saetze.sonntag` | Zahl ≥ 0 |  |  | Sonntag |
| `zuschlagswerk.saetze.feiertag` | Zahl ≥ 0 |  |  | Feiertag |
| `zuschlagswerk.sonder` | Liste |  |  | Sondertage mit eigenem Satz (z. B. Weihnachten) |
| `zuschlagswerk.sonder[].name` | Text |  |  | Bezeichnung |
| `zuschlagswerk.sonder[].f` | Liste |  |  | Monat und Tag, z. B. [12, 25] |
| `zuschlagswerk.sonder[].satz` | Zahl ≥ 0 |  |  | Satz |
| `zuschlagswerk.kumulieren` | Auswahl: hoechster, summe |  |  | Nacht und Tagesart: höchster Satz oder Summe |
| `zuschlagswerk.quelle` | Text |  |  | Quelle und Stand der Sätze |

### `schichtzonen`

Zuschlagszonen der Schichtzuschläge.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `schichtzonen` | Objekt |  |  | Zuschlagszonen der Schichtzuschläge |
| `schichtzonen.zonen` | Texte 7 × 24 |  |  | Zone je Wochentag (Montag bis Sonntag) und Stunde |
| `schichtzonen.zuschlaege` | je Zone |  |  | Zuschlagssatz je Zone |
| `schichtzonen.steuerfrei` | je Zone |  |  | steuerfreier Satz je Zone (§ 3b EStG); ohne Angabe je Stunde der kleinere Wert aus Zuschlag und Höchstsatz |

### `schichtmodelle`

Schichtmodelle (Betriebsregime).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `schichtmodelle` | Liste |  |  | Schichtmodelle (Betriebsregime) |
| `schichtmodelle[].id` | Text | ja |  | Kennung |
| `schichtmodelle[].name` | Text |  |  | Bezeichnung, z. B. MO-FR 2 |
| `schichtmodelle[].belegung` | Zahlen 7 × 24 | ja |  | Besetzte Stunden je Wochentag (Montag bis Sonntag) und Stunde |
| `schichtmodelle[].wochenKorrektur` | Zahl ≥ 0 |  |  | Arbeitswochen je Jahr von Hand (sonst Kunden-Arbeitstage ÷ Betriebstage) |

### `personal`

Direktes Personal: Eigenpersonal mit Lohnkette oder Fremdpersonal mit Stundensatz des Dienstleisters.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `personal` | Liste |  |  | Direktes Personal: Eigenpersonal mit Lohnkette oder Fremdpersonal mit Stundensatz des Dienstleisters |
| `personal[].id` | Text | ja |  | Kennung (Namensraum der Kostenpositionen) |
| `personal[].name` | Text |  |  | Bezeichnung der Funktion |
| `personal[].herkunft` | Auswahl: eigen, fremd |  |  | Eigen- oder Fremdpersonal, ohne Angabe eigen |
| `personal[].lg` | Text oder Zahl |  |  | Lohngruppe (Schlüssel in `lohn.tarif`) (nur bei herkunft eigen) |
| `personal[].zulage` | Zahl ≥ 0 |  |  | Zulage je Stunde in €/h (nur bei herkunft eigen) |
| `personal[].schichtmodell` | Text |  | `schichtmodelle` | Schichtmodell (Kennung) |
| `personal[].bedarf` | Auswahl: pzt, brutto, netto, stunden |  |  | Bedarf (ENTSCHEIDUNGEN Abschnitt N): `pzt` Übernahme aus dem Prozesszeitentool, `brutto` Brutto-FTE von Hand, `netto` FTE netto je Tag mit Bruttofaktor, `stunden` Einsatzstunden je Jahr; ohne Angabe aus den vorhandenen Werten (nur bei herkunft eigen) |
| `personal[].fteNetto` | Zahl ≥ 0 oder je Jahr |  |  | FTE netto je Tag (Bedarf netto; bei Brutto-FTE von Hand zur Gegenprobe) |
| `personal[].fteBrutto` | Zahl ≥ 0 oder je Jahr |  |  | Brutto-FTE je Jahr (Übernahme aus der Abdeckungsrechnung oder von Hand) |
| `personal[].arbeitszeit` | je Jahr |  |  | Arbeitszeit und Ausfall je Kopf aus dem Prozesszeitentool je Jahr (Übernahme, Abschnitt N): produktive Stunden und bezahlte Abwesenheit der Funktion (nur bei herkunft eigen) |
| `personal[].arbeitszeit.*.soll` | Zahl ≥ 0 |  |  | Sollstunden je Kopf im ganzen Jahr |
| `personal[].arbeitszeit.*.anwesenheit` | Zahl ≥ 0 |  |  | Anwesenheit je Kopf im ganzen Jahr (produktive Stunden) |
| `personal[].arbeitszeit.*.stundenTag` | Zahl ≥ 0 |  |  | Stunden je Arbeitstag |
| `personal[].arbeitszeit.*.werktage` | Zahl ≥ 0 |  |  | Werktage im Jahr |
| `personal[].arbeitszeit.*.tageWoche` | Zahl ≥ 0 |  |  | Arbeitstage je Woche |
| `personal[].arbeitszeit.*.urlaub` | Zahl ≥ 0 |  |  | Urlaubstage |
| `personal[].arbeitszeit.*.krank` | Zahl ≥ 0 |  |  | Krankheitstage |
| `personal[].arbeitszeit.*.schulung` | Zahl ≥ 0 |  |  | Schulungstage |
| `personal[].arbeitszeit.*.freistellung` | Zahl ≥ 0 |  |  | Freistellungstage |
| `personal[].arbeitszeit.*.feiertage` | Zahl ≥ 0 |  |  | Feiertage auf Werktagen |
| `personal[].arbeitszeit.*.pauschal` | Zahl ≥ 0 |  |  | pauschale Ausfallquote vom Soll |
| `personal[].arbeitszeit.*.sollZeitraum` | Zahl ≥ 0 |  |  | Sollstunden je Kopf zwischen SOP und EOP |
| `personal[].arbeitszeit.*.anwesenheitZeitraum` | Zahl ≥ 0 |  |  | Anwesenheit je Kopf zwischen SOP und EOP |
| `personal[].hilfsrechnung` | Objekt |  |  | Hilfsrechnung Schichtplan: Schichten mit Köpfen ergeben Einsatzstunden und Schichtzuschlag je Jahr (Land, Feiertage und Zuschlagswerk aus dem Rahmen) (nur bei herkunft eigen) |
| `personal[].hilfsrechnung.schichten` | Liste |  |  | Schichten |
| `personal[].hilfsrechnung.schichten[].name` | Text |  |  | Bezeichnung, z. B. Früh |
| `personal[].hilfsrechnung.schichten[].von` | Text |  |  | Beginn, z. B. 06:00 |
| `personal[].hilfsrechnung.schichten[].bis` | Text |  |  | Ende, z. B. 15:30; bis vor Beginn heißt über Mitternacht |
| `personal[].hilfsrechnung.schichten[].tage` | Text |  |  | Wochentage, an denen die Schicht beginnt, z. B. Mo–Fr, So–Do, Mo, Mi, Fr |
| `personal[].hilfsrechnung.schichten[].koepfe` | Zahl ≥ 0 |  |  | Köpfe je Schicht |
| `personal[].hilfsrechnung.feiertage` | Auswahl: ruhe, betrieb |  |  | An Feiertagen: ruhe (ohne Angabe) oder betrieb |
| `personal[].hilfsrechnung.uebernommen` | ja/nein |  |  | Ergebnis in die Funktion übernommen; die Prüfung meldet, wenn Schichtplan und Felder auseinanderlaufen |
| `personal[].schichtzuschlag` | Zahl oder Zahl je Jahr |  |  | gewichteter Schichtzuschlag je Jahr (sonst aus dem Schichtmodell) |
| `personal[].schichtzuschlagSteuerfrei` | Zahl oder Zahl je Jahr |  |  | steuerfreier Teil des Schichtzuschlags je Jahr nach § 3b EStG (sonst aus dem Schichtmodell) (nur bei herkunft eigen) |
| `personal[].stunden` | Zahl ≥ 0 oder je Jahr |  |  | Einsatz- bzw. Abdeckungsstunden je Jahr |
| `personal[].pausenStunden` | Zahl ≥ 0 oder je Jahr |  |  | Pausenstunden je Jahr aus dem Prozesszeitentool (Übergabe ohne Tarif); sie liegen außerhalb der Einsatzstunden und zählen nur bei bezahlter Pause (`lohn.pause`) zur bezahlten Zeit (nur bei herkunft eigen) |
| `personal[].mindestbesetzungStunden` | Zahl ≥ 0 oder je Jahr |  |  | davon Stunden der Mindestbesetzung je Jahr aus dem Prozesszeitentool (Nr. 93); sie bleiben bei weniger Menge |
| `personal[].zeitarten` | je Jahr |  |  | Einsatzstunden je Jahr und Zeitart aus dem Prozesszeitentool (Übergabe ohne Tarif, Nr. 67); Summe = Einsatzstunden; beim Fremdpersonal Grundlage der vereinbarten Zuschläge (Nr. 81), sonst nur zur Anzeige |
| `personal[].zeitarten.*.werktag` | Zahl ≥ 0 |  |  | Werktag, Tag |
| `personal[].zeitarten.*.werktagNacht` | Zahl ≥ 0 |  |  | Werktag, Nacht |
| `personal[].zeitarten.*.samstag` | Zahl ≥ 0 |  |  | Samstag, Tag |
| `personal[].zeitarten.*.samstagNacht` | Zahl ≥ 0 |  |  | Samstag, Nacht |
| `personal[].zeitarten.*.sonntag` | Zahl ≥ 0 |  |  | Sonntag, Tag |
| `personal[].zeitarten.*.sonntagNacht` | Zahl ≥ 0 |  |  | Sonntag, Nacht |
| `personal[].zeitarten.*.feiertag` | Zahl ≥ 0 |  |  | Feiertag, Tag |
| `personal[].zeitarten.*.feiertagNacht` | Zahl ≥ 0 |  |  | Feiertag, Nacht |
| `personal[].stundensatz` | Zahl ≥ 0 oder je Jahr |  |  | Stundensatz des Dienstleisters (nur bei herkunft fremd) |
| `personal[].steigerung` | Zahl oder Zahl je Jahr |  |  | Steigerung des Stundensatzes (nur bei herkunft fremd) |
| `personal[].zuschlag` | Zahl ≥ 0 |  |  | Zuschlag auf den Stundensatz (Steuerung, indirektes Personal des Dienstleisters) (nur bei herkunft fremd) |
| `personal[].abrechnung` | Objekt |  |  | Vereinbarung zur Abrechnung mit dem Dienstleister (Nr. 81); ohne Angabe werden die geplanten Einsatzstunden abgerechnet (nur bei herkunft fremd) |
| `personal[].abrechnung.einsatzdauer` | Zahl ≥ 0 |  |  | geplante Dauer eines Einsatzes in Stunden |
| `personal[].abrechnung.mindestdauer` | Zahl ≥ 0 |  |  | Mindestbuchung je Einsatz in Stunden |
| `personal[].abrechnung.pause` | Zahl ≥ 0 |  |  | vergütete Pause je Einsatz in Stunden |
| `personal[].abrechnung.rundung` | Zahl ≥ 0 |  |  | Abrechnungseinheit in Stunden; angefangene Einheiten zählen voll |
| `personal[].abrechnung.mindestJahr` | Zahl ≥ 0 |  |  | Mindestabnahme in Stunden je vollem Jahr |
| `personal[].abrechnung.zuschlaege` | Objekt |  |  | Zuschläge auf den Stundensatz nach Zeitart; treffen mehrere zusammen, gilt der höhere |
| `personal[].abrechnung.zuschlaege.nacht` | Zahl ≥ 0 |  |  | Nacht |
| `personal[].abrechnung.zuschlaege.samstag` | Zahl ≥ 0 |  |  | Samstag |
| `personal[].abrechnung.zuschlaege.sonntag` | Zahl ≥ 0 |  |  | Sonntag |
| `personal[].abrechnung.zuschlaege.feiertag` | Zahl ≥ 0 |  |  | Feiertag |
| `personal[].dienstleister` | Text |  |  | Dienstleister (nur bei herkunft fremd) |
| `personal[].los` | Text |  | `lose` | Los oder Bereich (Kennung aus `lose`) |
| `personal[].bereiche` | Liste |  |  | Bereiche aus dem Prozesszeitentool |
| `personal[].bereichStunden` | je undefined |  |  | Einsatzstunden je Jahr und Bereich aus dem Prozesszeitentool (Nr. 105), nur zur Aufteilung je Bereich |
| `personal[].pzt` | Text |  |  | Zeilen-Kennung im Prozesszeitentool (Übernahme) |
| `personal[].quelleFte` | Text |  |  | Herkunft der FTE (Übernahme) |
| `personal[].funktionPzt` | Text |  |  | Bezeichnung im Prozesszeitentool |
| `personal[].schichtmodellName` | Text |  |  | Schichtmodell im Prozesszeitentool |
| `personal[].land` | Text |  |  | Land der Zeile im Prozesszeitentool |
| `personal[].saetze` | Objekt |  |  | Zuschlagssätze dieser Kostenposition; ein fehlender Satz gilt wie der Kostenblock (Nr. 26) |
| `personal[].saetze.gewinn` | Zahl ≥ 0 oder je Jahr |  |  | Gewinn, Anteil im Hundert, eine Zahl oder je Jahr |
| `personal[].saetze.risiko` | Zahl ≥ 0 oder je Jahr |  |  | Risiko, Anteil im Hundert, eine Zahl oder je Jahr |
| `personal[].saetze.hv` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Hauptverwaltung, Anteil im Hundert, eine Zahl oder je Jahr |
| `personal[].saetze.bu` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Business Unit, Anteil im Hundert, eine Zahl oder je Jahr |
| `personal[].saetze.nl` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Niederlassung, Anteil im Hundert, eine Zahl oder je Jahr |
| `personal[].saetze.verhandlung` | Zahl ≥ 0 oder je Jahr |  |  | Verhandlungsaufschlag, Anteil im Hundert, eine Zahl oder je Jahr |
| `personal[].saetze.handling` | Zahl ≥ 0 oder je Jahr |  |  | Handling: Aufschlag auf die Kosten (Preis = Kosten × (1 + Satz)); Umlagen bleiben, Risiko und Verhandlung 0, Gewinn ist der Rest |
| `personal[].saetze.istkosten` | ja/nein |  |  | Abrechnung nach Ist-Kosten (Nr. 102), nur mit Handling: Der Kunde erstattet die tatsächlichen Kosten; in der Risikobewertung folgt der Preis dann den Kosten |
| `personal[].saetze.begruendung` | Text |  |  | Begründung der Abweichung vom Kostenblock |
| `personal[].abgleich` | Objekt |  |  | Abgleich mit dem Werkzeug: Werte der führenden Felder bei der letzten Übernahme |
| `personal[].abgleich.werte` | je Feld |  |  | gelieferte Werte; weicht die Kalkulation ab, ist der Wert übersteuert |
| `personal[].uebersteuert` | je Feld |  |  | Begründung je übersteuertem Feld |
| `personal[].richtwert` | Text |  |  | Kennung des Richtwerts, aus dem die Grobkalkulation den Eintrag erzeugt hat (Nr. 40), oder lagerplaner (Richtwert für Kaufpreis bzw. Leasingrate aus dem Lagerplaner); entfällt, wenn der Wert bestätigt ist |

### `overhead`

Indirekte Personalkosten (Standortteam).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `overhead` | Liste |  |  | Indirekte Personalkosten (Standortteam) |
| `overhead[].id` | Text | ja |  | Kennung (Namensraum der Kostenpositionen) |
| `overhead[].name` | Text |  |  | Bezeichnung |
| `overhead[].jahresgehalt` | Zahl ≥ 0 |  |  | Jahresgehalt |
| `overhead[].zuschlag` | Zahl ≥ 0 |  |  | Zuschlag auf das Gehalt |
| `overhead[].fte` | Zahl ≥ 0 oder je Jahr |  |  | FTE, ein Wert oder je Jahr |
| `overhead[].zulageFrei` | Zahl ≥ 0 |  |  | Zulagen ohne Beitrag zur Sozialversicherung je Stelle und Jahr in € |
| `overhead[].vertreten` | ja/nein |  |  | Funktion wird bei Abwesenheit vertreten (Nr. 82); nur dann kostet die Abwesenheit zusätzlich |
| `overhead[].los` | Text |  | `lose` | Los oder Bereich (Kennung aus `lose`) |
| `overhead[].saetze` | Objekt |  |  | Zuschlagssätze dieser Kostenposition; ein fehlender Satz gilt wie der Kostenblock (Nr. 26) |
| `overhead[].saetze.gewinn` | Zahl ≥ 0 oder je Jahr |  |  | Gewinn, Anteil im Hundert, eine Zahl oder je Jahr |
| `overhead[].saetze.risiko` | Zahl ≥ 0 oder je Jahr |  |  | Risiko, Anteil im Hundert, eine Zahl oder je Jahr |
| `overhead[].saetze.hv` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Hauptverwaltung, Anteil im Hundert, eine Zahl oder je Jahr |
| `overhead[].saetze.bu` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Business Unit, Anteil im Hundert, eine Zahl oder je Jahr |
| `overhead[].saetze.nl` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Niederlassung, Anteil im Hundert, eine Zahl oder je Jahr |
| `overhead[].saetze.verhandlung` | Zahl ≥ 0 oder je Jahr |  |  | Verhandlungsaufschlag, Anteil im Hundert, eine Zahl oder je Jahr |
| `overhead[].saetze.handling` | Zahl ≥ 0 oder je Jahr |  |  | Handling: Aufschlag auf die Kosten (Preis = Kosten × (1 + Satz)); Umlagen bleiben, Risiko und Verhandlung 0, Gewinn ist der Rest |
| `overhead[].saetze.istkosten` | ja/nein |  |  | Abrechnung nach Ist-Kosten (Nr. 102), nur mit Handling: Der Kunde erstattet die tatsächlichen Kosten; in der Risikobewertung folgt der Preis dann den Kosten |
| `overhead[].saetze.begruendung` | Text |  |  | Begründung der Abweichung vom Kostenblock |
| `overhead[].richtwert` | Text |  |  | Kennung des Richtwerts, aus dem die Grobkalkulation den Eintrag erzeugt hat (Nr. 40), oder lagerplaner (Richtwert für Kaufpreis bzw. Leasingrate aus dem Lagerplaner); entfällt, wenn der Wert bestätigt ist |

### `kapital`

Kapitalkosten.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `kapital` | Objekt |  |  | Kapitalkosten |
| `kapital.zins` | Zahl ≥ 0 |  |  | kalkulatorischer Zins |
| `kapital.wartung` | Zahl ≥ 0 |  |  | Wartung vom Anschaffungswert je Jahr |
| `kapital.roce` | Zahl ≥ 0 |  |  | ROCE (nur Excel-Modus; entfällt nach Befund B10) |
| `kapital.gwgGrenze` | Zahl ≥ 0 |  |  | Stückpreis bis zu dem eine Investition GWG ist, Standard 1.000 € |
| `kapital.umlauf` | Objekt |  |  | Kapitalbindung des Umlaufvermögens aus Zahlungszielen, monatlich gerechnet (Nr. 73); ohne Angabe keine |
| `kapital.umlauf.zahlungsziel` | Zahl ≥ 0 |  |  | Zahlungsziel des Kunden in Tagen ab Rechnung am Monatsende |
| `kapital.umlauf.lieferantenziel` | Zahl ≥ 0 |  |  | Zahlungsziel der Lieferanten in Tagen; Löhne ohne Ziel |
| `kapital.umlauf.imPreis` | ja/nein |  |  | Zinsen in die Preise rechnen; ohne Angabe nur zeigen |

### `capex`

Investitionen.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `capex` | Liste |  |  | Investitionen |
| `capex[].id` | Text | ja |  | Kennung (Namensraum der Kostenpositionen) |
| `capex[].name` | Text |  |  | Bezeichnung |
| `capex[].kategorie` | Text |  |  | Kategorie |
| `capex[].preis` | Zahl ≥ 0 |  |  | Stückpreis |
| `capex[].menge` | Zahl ≥ 0 |  |  | Menge |
| `capex[].vonJahr` | ganze Zahl | ja |  | erstes Jahr der Abschreibung |
| `capex[].bisJahr` | ganze Zahl |  |  | letztes Jahr der Abschreibung; entfällt mit Nutzungsdauer |
| `capex[].nutzungsdauer` | Zahl ≥ 0 |  |  | wirtschaftliche Nutzungsdauer in Monaten (Nr. 60); ohne Angabe Abschreibung über vonJahr bis bisJahr im Vertrag |
| `capex[].verwertung` | Auswahl: weiter, verkauf, keine |  |  | Was nach dem Einsatz geschieht: weiter (Weiterverwendung, nur Wertverzehr im Vertrag; nur wenn das Gerät ohne Umbau bei einem anderen Kunden einsetzbar ist), verkauf (Verkauf oder Rücknahme zum Restwert), keine (Vertrag trägt alles); ohne Angabe aus Restwert und Nutzungsdauer |
| `capex[].einsatzBisJahr` | ganze Zahl |  |  | Einsatz bis zu diesem Jahr; ohne Angabe bis zum Ende des Projekts, auch über die Abschreibung hinaus (Nr. 17) |
| `capex[].restwert` | Zahl ≥ 0 |  |  | Nettoerlös bei Verkauf oder Rücknahme am Ende des Einsatzes, nach Kosten der Verwertung |
| `capex[].zinsen` | ja/nein |  |  | kalkulatorische Zinsen rechnen |
| `capex[].los` | Text |  | `lose` | Los oder Bereich (Kennung aus `lose`) |
| `capex[].saetze` | Objekt |  |  | Zuschlagssätze dieser Kostenposition; ein fehlender Satz gilt wie der Kostenblock (Nr. 26) |
| `capex[].saetze.gewinn` | Zahl ≥ 0 oder je Jahr |  |  | Gewinn, Anteil im Hundert, eine Zahl oder je Jahr |
| `capex[].saetze.risiko` | Zahl ≥ 0 oder je Jahr |  |  | Risiko, Anteil im Hundert, eine Zahl oder je Jahr |
| `capex[].saetze.hv` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Hauptverwaltung, Anteil im Hundert, eine Zahl oder je Jahr |
| `capex[].saetze.bu` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Business Unit, Anteil im Hundert, eine Zahl oder je Jahr |
| `capex[].saetze.nl` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Niederlassung, Anteil im Hundert, eine Zahl oder je Jahr |
| `capex[].saetze.verhandlung` | Zahl ≥ 0 oder je Jahr |  |  | Verhandlungsaufschlag, Anteil im Hundert, eine Zahl oder je Jahr |
| `capex[].saetze.handling` | Zahl ≥ 0 oder je Jahr |  |  | Handling: Aufschlag auf die Kosten (Preis = Kosten × (1 + Satz)); Umlagen bleiben, Risiko und Verhandlung 0, Gewinn ist der Rest |
| `capex[].saetze.istkosten` | ja/nein |  |  | Abrechnung nach Ist-Kosten (Nr. 102), nur mit Handling: Der Kunde erstattet die tatsächlichen Kosten; in der Risikobewertung folgt der Preis dann den Kosten |
| `capex[].saetze.begruendung` | Text |  |  | Begründung der Abweichung vom Kostenblock |
| `capex[].lp` | Text |  |  | Kennung im Lagerplaner (Übernahme), bei Standorten Standort/Kennung |
| `capex[].lpStandort` | Text |  |  | Standort im Lagerplaner (Übernahme mehrerer Standorte) |
| `capex[].pzt` | Text |  |  | Kennung des Geräts im Prozesszeitentool (Übernahme) |
| `capex[].einsatzstunden` | Zahl ≥ 0 oder je Jahr |  |  | Einsatzstunden aller Geräte je Jahr aus dem Prozesszeitentool (Nr. 104); Grundlage des Regiesatzes und der Positionen je Einsatzstunde |
| `capex[].lpMenge` | Zahl ≥ 0 |  |  | Anzahl laut Lagerplaner, solange das Prozesszeitentool die Anzahl führt |
| `capex[].ffzTyp` | Text |  |  | Typ des Flurförderzeugs wie im Lagerplaner (aus dem Prozesszeitentool) |
| `capex[].abgleich` | Objekt |  |  | Abgleich mit dem Werkzeug: Werte der führenden Felder bei der letzten Übernahme |
| `capex[].abgleich.werte` | je Feld |  |  | gelieferte Werte; weicht die Kalkulation ab, ist der Wert übersteuert |
| `capex[].uebersteuert` | je Feld |  |  | Begründung je übersteuertem Feld |
| `capex[].teile` | Liste |  |  | Teile des Anlageguts laut Lagerplaner, z. B. Rahmen und Traversen der Regalanlage (Nr. 108) |
| `capex[].richtwert` | Text |  |  | lagerplaner: Kaufpreis ist ein Richtwert des Lagerplaners je Fahrzeugtyp; entfällt, wenn der Wert bestätigt ist |

### `positionen`

Monatspositionen: Leasing, Verbräuche, Fremdleistungen, Miete, Sonderprozesse.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `positionen` | Liste |  |  | Monatspositionen: Leasing, Verbräuche, Fremdleistungen, Miete, Sonderprozesse |
| `positionen[].id` | Text | ja |  | Kennung (Namensraum der Kostenpositionen) |
| `positionen[].name` | Text |  |  | Bezeichnung |
| `positionen[].block` | Auswahl: opex, fremd, miete, sopro | ja |  | Kostenblock |
| `positionen[].art` | Auswahl: leasing, verbrauch |  |  | Art bei OPEX (Leasing zählt in den OtO-Wert „Leasing p. a.“) (nur bei block opex) |
| `positionen[].preisMonat` | Zahl ≥ 0 |  |  | Preis je Einheit und Bezug (Standard je Monat) |
| `positionen[].menge` | Zahl ≥ 0 oder je Jahr |  |  | Menge im Bezug, ein Wert oder je Jahr; bei Bezug jahr die Menge eines vollen Jahres |
| `positionen[].bezug` | Auswahl: monat, jahr, einmalig, leistung, nutzung, ereignis, pauschal, kilometer |  |  | Berechnungsart (Nr. 61, 80): monat (Standard), jahr, einmalig, leistung (Verbrauch je Einheit eines Preisbausteins), nutzung (je Einsatzstunde einer Funktion oder eines Geräts), ereignis (Anzahl im Projektjahr), pauschal (Betrag über den Vertrag), kilometer (je gefahrenen Kilometer, Nr. 90) |
| `positionen[].bezugsgroesse` | Text |  |  | Kennung des Preisbausteins (leistung), der Funktion (nutzung) oder der Verbindung (kilometer, ohne Angabe alle) |
| `positionen[].index` | Text |  | `indizes` | Preisindex dieser Position (Nr. 84); ohne Angabe der Index des Kostenblocks |
| `positionen[].jahr` | ganze Zahl |  |  | Jahr der einmaligen Kosten; ohne Angabe das erste |
| `positionen[].inflation` | ja/nein |  |  | Preis steigt mit der Inflation |
| `positionen[].vorlaufMonate` | Zahl ≥ 0 |  |  | Monate vor SOP in der Projektierungsphase (höchstens die Monate des Blocks) |
| `positionen[].los` | Text |  | `lose` | Los oder Bereich (Kennung aus `lose`) |
| `positionen[].saetze` | Objekt |  |  | Zuschlagssätze dieser Kostenposition; ein fehlender Satz gilt wie der Kostenblock (Nr. 26) |
| `positionen[].saetze.gewinn` | Zahl ≥ 0 oder je Jahr |  |  | Gewinn, Anteil im Hundert, eine Zahl oder je Jahr |
| `positionen[].saetze.risiko` | Zahl ≥ 0 oder je Jahr |  |  | Risiko, Anteil im Hundert, eine Zahl oder je Jahr |
| `positionen[].saetze.hv` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Hauptverwaltung, Anteil im Hundert, eine Zahl oder je Jahr |
| `positionen[].saetze.bu` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Business Unit, Anteil im Hundert, eine Zahl oder je Jahr |
| `positionen[].saetze.nl` | Zahl ≥ 0 oder je Jahr |  |  | Umlage Niederlassung, Anteil im Hundert, eine Zahl oder je Jahr |
| `positionen[].saetze.verhandlung` | Zahl ≥ 0 oder je Jahr |  |  | Verhandlungsaufschlag, Anteil im Hundert, eine Zahl oder je Jahr |
| `positionen[].saetze.handling` | Zahl ≥ 0 oder je Jahr |  |  | Handling: Aufschlag auf die Kosten (Preis = Kosten × (1 + Satz)); Umlagen bleiben, Risiko und Verhandlung 0, Gewinn ist der Rest |
| `positionen[].saetze.istkosten` | ja/nein |  |  | Abrechnung nach Ist-Kosten (Nr. 102), nur mit Handling: Der Kunde erstattet die tatsächlichen Kosten; in der Risikobewertung folgt der Preis dann den Kosten |
| `positionen[].saetze.begruendung` | Text |  |  | Begründung der Abweichung vom Kostenblock |
| `positionen[].lp` | Text |  |  | Kennung im Lagerplaner (Übernahme), bei Standorten Standort/Kennung |
| `positionen[].lpStandort` | Text |  |  | Standort im Lagerplaner (Übernahme mehrerer Standorte) |
| `positionen[].pzt` | Text |  |  | Kennung des Geräts im Prozesszeitentool (Übernahme) |
| `positionen[].einsatzstunden` | Zahl ≥ 0 oder je Jahr |  |  | Einsatzstunden aller Geräte je Jahr aus dem Prozesszeitentool (Nr. 104); Grundlage des Regiesatzes und der Positionen je Einsatzstunde |
| `positionen[].lpMenge` | Zahl ≥ 0 |  |  | Anzahl laut Lagerplaner, solange das Prozesszeitentool die Anzahl führt |
| `positionen[].ffzTyp` | Text |  |  | Typ des Flurförderzeugs wie im Lagerplaner (aus dem Prozesszeitentool) |
| `positionen[].abgleich` | Objekt |  |  | Abgleich mit dem Werkzeug: Werte der führenden Felder bei der letzten Übernahme |
| `positionen[].abgleich.werte` | je Feld |  |  | gelieferte Werte; weicht die Kalkulation ab, ist der Wert übersteuert |
| `positionen[].uebersteuert` | je Feld |  |  | Begründung je übersteuertem Feld |
| `positionen[].richtwert` | Text |  |  | Kennung des Richtwerts, aus dem die Grobkalkulation den Eintrag erzeugt hat (Nr. 40), oder lagerplaner (Richtwert für Kaufpreis bzw. Leasingrate aus dem Lagerplaner); entfällt, wenn der Wert bestätigt ist |

### `fahrten`

Verbindungen aus dem Fahrtenrechner des Prozesszeitentools (Nr. 90); jede Übernahme mit diesem Block ersetzt sie.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `fahrten` | Liste |  |  | Verbindungen aus dem Fahrtenrechner des Prozesszeitentools (Nr. 90); jede Übernahme mit diesem Block ersetzt sie |
| `fahrten[].id` | Text | ja |  | Kennung im Prozesszeitentool |
| `fahrten[].name` | Text |  |  | Bezeichnung |
| `fahrten[].preisbaustein` | Text |  | `preise` | Preisbaustein, dessen Menge gefahren wird |
| `fahrten[].fahrten` | Zahl ≥ 0 oder je Jahr |  |  | Fahrten je Jahr |
| `fahrten[].kilometer` | Zahl ≥ 0 oder je Jahr |  |  | Kilometer je Jahr, hin und zurück |

### `grob`

Grobkalkulation aus Richtwerten (U7 b, Nr. 40): Eingaben und Stand der Richtwerttabelle.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `grob` | Objekt |  |  | Grobkalkulation aus Richtwerten (U7 b, Nr. 40): Eingaben und Stand der Richtwerttabelle |
| `grob.stand` | Text |  |  | Stand der Richtwerttabelle |
| `grob.flaeche` | Zahl ≥ 0 |  |  | Fläche in m² |
| `grob.miete` | Zahl ≥ 0 |  |  | Miete in € je m² und Monat |
| `grob.nebenkosten` | Zahl ≥ 0 |  |  | Nebenkosten in € je m² und Monat |
| `grob.schichten` | ganze Zahl |  |  | Schichten je Tag, Montag bis Freitag |
| `grob.feiertage` | Zahl ≥ 0 |  |  | Feiertage je Jahr aus der Richtwerttabelle; entfällt, wenn der Kalender bestätigt ist |

### `implementierung`

Projektierungsphase und Implementierung.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `implementierung` | Objekt |  |  | Projektierungsphase und Implementierung |
| `implementierung.monate` | Zahl ≥ 0 |  |  | Projektierungsmonate vor SOP |
| `implementierung.monateBlock` | Objekt |  |  | Monate je Block, ohne Angabe die Projektierungsmonate |
| `implementierung.monateBlock.opex` | Zahl ≥ 0 |  |  | Monate für OPEX |
| `implementierung.monateBlock.miete` | Zahl ≥ 0 |  |  | Monate für Miete |
| `implementierung.umlage` | Auswahl: jahr1, laufzeit |  |  | Umlage der Kosten: erstes Jahr oder anteilig über die Laufzeit |
| `implementierung.verrechnung` | Auswahl: einmalpreis, umlage, kombination, keine |  |  | Verrechnung: Einmalpreis, Umlage auf die Preise, Kombination aus beidem oder keine (mit Begründung) |
| `implementierung.einmalAnteil` | Zahl 0–1 |  |  | Anteil als Einmalpreis bei Verrechnung `kombination` (Nr. 71); der Rest wird auf die laufenden Preise umgelegt, zusammen 100 % |
| `implementierung.begruendung` | Text |  |  | Begründung, wenn nicht verrechnet wird |
| `implementierung.abschluss` | Objekt |  |  | Einmalige Kosten am Vertragsende (Nr. 71), fallen im letzten Projektjahr an |
| `implementierung.abschluss.posten` | Liste |  |  | Kosten am Vertragsende |
| `implementierung.abschluss.posten[].name` | Text |  |  | Bezeichnung, z. B. Rückbau |
| `implementierung.abschluss.posten[].kosten` | Zahl ≥ 0 |  |  | Kosten in € |
| `implementierung.abschluss.verrechnung` | Auswahl: einmalpreis, umlage, kombination, keine |  |  | Verrechnung wie bei der Implementierung, ohne Angabe Einmalpreis im letzten Jahr |
| `implementierung.abschluss.einmalAnteil` | Zahl 0–1 |  |  | Anteil als Einmalpreis bei Verrechnung `kombination` |
| `implementierung.abschluss.begruendung` | Text |  |  | Begründung, wenn nicht verrechnet wird |
| `implementierung.zinsen` | ja/nein |  |  | entfallen seit 23.12.2026 (keine Vorfinanzierungszinsen, Nr. 20); ältere Dateien, ohne Wirkung |
| `implementierung.team` | Liste |  |  | Implementierungsteams |
| `implementierung.team[].name` | Text |  |  | Bezeichnung |
| `implementierung.team[].team` | Auswahl: standort, anlauf |  |  | Standortteam oder Anlaufteam |
| `implementierung.team[].funktion` | Text |  | `funktion` | Funktion aus direktem oder indirektem Personal für die Selbstkosten je Stunde |
| `implementierung.team[].mannwochen` | Zahl ≥ 0 |  |  | Mann-Wochen |
| `implementierung.team[].wochenstunden` | Zahl ≥ 0 |  |  | Wochenstunden (beim direkten Personal aus dem Kalender) |
| `implementierung.team[].stundensatz` | Zahl ≥ 0 |  |  | Stundensatz, wenn keine Funktion angegeben ist |

### `lose`

Lose oder Bereiche als Dimension der Positionen und Preisbausteine; ohne Liste bleibt `los` eine freie Bezeichnung.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `lose` | Liste |  |  | Lose oder Bereiche als Dimension der Positionen und Preisbausteine; ohne Liste bleibt `los` eine freie Bezeichnung |
| `lose[].id` | Text | ja |  | Kennung |
| `lose[].name` | Text |  |  | Bezeichnung |

### `preise`

Preisbausteine (Kostenträger).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `preise` | Liste |  |  | Preisbausteine (Kostenträger) |
| `preise[].id` | Text | ja |  | Kennung |
| `preise[].name` | Text |  |  | Bezeichnung |
| `preise[].pcf` | Text |  |  | Kennung im PCF-Katalog |
| `preise[].ls` | Text |  |  | Kennung in den Vorgaben des Leitstands (Übernahme) |
| `preise[].abgleich` | Objekt |  |  | Abgleich mit dem Werkzeug: Werte der führenden Felder bei der letzten Übernahme |
| `preise[].abgleich.werte` | je Feld |  |  | gelieferte Werte; weicht die Kalkulation ab, ist der Wert übersteuert |
| `preise[].uebersteuert` | je Feld |  |  | Begründung je übersteuertem Feld |
| `preise[].art` | Auswahl: stueck, stunde, monat, jahr, einmal, aufwand |  |  | Abrechnungsart |
| `preise[].einheit` | Text |  |  | Einheit |
| `preise[].mengen` | Zahl je Jahr |  |  | Planmenge je Jahr |
| `preise[].mindestmengen` | Zahl je Jahr |  |  | Mindestmenge je Jahr |
| `preise[].status` | Auswahl: plan, abruf, unverbindlich |  |  | Mengenstatus: Plan, Abruf, unverbindlich |
| `preise[].gruppe` | Text |  |  | Alternativgruppe |
| `preise[].aktiv` | ja/nein |  |  | aktive Position der Alternativgruppe |
| `preise[].option` | ja/nein |  |  | Option, nicht im Laufzeitumsatz |
| `preise[].los` | Text |  | `lose` | Los oder Bereich (Kennung aus `lose`) |
| `preise[].preisregel` | Auswahl: festpreis, jahr, gleitklausel, kunde |  |  | Preisregel (sonst die des Angebots) |
| `preise[].nachkommastellen` | Zahl 0–4 |  |  | Nachkommastellen des Preises (0–4), übersteuert die Angabe des Projekts |
| `preise[].rundung` | Auswahl: auf, ab |  |  | Rundung des Preises (Nr. 78): ohne Angabe kaufmännisch, sonst immer auf oder immer ab |
| `preise[].staffel` | Objekt |  |  | Staffelpreis (Nr. 77) statt eines Preises je Einheit; die Prüfung verlangt eindeutige Grenzen ab 0 |
| `preise[].staffel.art` | Auswahl: gesamt, intervall, grundpreis | ja |  | gesamt: erreichte Stufe gilt für die ganze Menge; intervall: jede Teilmenge zum Preis ihrer Stufe; grundpreis: fester Betrag je Bezugsperiode und Preis der erreichten Stufe |
| `preise[].staffel.periode` | Auswahl: jahr, monat, laufzeit |  |  | Bezugsperiode der Grenzen und des Grundpreises, ohne Angabe jahr |
| `preise[].staffel.grundpreis` | Zahl ≥ 0 |  |  | Grundpreis je Bezugsperiode in € |
| `preise[].staffel.stufen` | Liste |  |  | Stufen, aufsteigend |
| `preise[].staffel.stufen[].ab` | Zahl ≥ 0 | ja |  | Menge, ab der die Stufe gilt (einschließlich) |
| `preise[].staffel.stufen[].preis` | Zahl ≥ 0 |  |  | Preis je Einheit in der Stufe |
| `preise[].preisVonHand` | Zahl ≥ 0 oder je Jahr |  |  | Preis von Hand, ein Wert oder je Jahr |
| `preise[].begruendung` | Text |  |  | Begründung des Preises von Hand |
| `preise[].bezug` | Objekt |  |  | Preis als Bezug auf einen anderen Preisbaustein |
| `preise[].bezug.id` | Text | ja | `preise` | Preisbaustein (Kennung) |
| `preise[].bezug.prozent` | Zahl |  |  | Anteil am Preis des Bezugs |
| `preise[].bezug.aufschlag` | Zahl |  |  | Aufschlag je Einheit |
| `preise[].funktion` | Text |  | `personal` | Funktion für den Stundensatz bei Abruf |
| `preise[].geraet` | Text |  | `kostenposition` | Gerät (Monatsposition oder Investition) für den Regiesatz bei Abruf |
| `preise[].saison` | Liste |  |  | Saisonprofil: 12 Monatsfaktoren Januar bis Dezember, relativ (ENTSCHEIDUNGEN Nr. 32); ohne Angabe gleichmäßig |
| `preise[].baender` | Liste |  |  | Mengenbänder als Anteil der Planmenge |
| `preise[].baender[].von` | Zahl ≥ 0 | ja |  | Untergrenze |
| `preise[].baender[].bis` | Zahl ≥ 0 | ja |  | Obergrenze |

### `verteilung`

Verteilung je Kostenposition (Kennung) auf die Preisbausteine; `implementierung` für die Implementierung, `abschluss` für die Kosten am Vertragsende.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `verteilung` | je Kostenposition |  | `kostenposition` | Verteilung je Kostenposition (Kennung) auf die Preisbausteine; `implementierung` für die Implementierung, `abschluss` für die Kosten am Vertragsende |
| `verteilung.*.anteile` | je Preisbaustein |  | `preise` | feste Anteile je Preisbaustein |
| `verteilung.*.treiber` | je Preisbaustein |  | `preise` | Gewicht je Preisbaustein (z. B. Stunden je Einheit) |
| `verteilung.*.korrektur` | je Preisbaustein |  | `preise` | Korrektur von Hand je Preisbaustein |
| `verteilung.*.schluessel` | Auswahl: personal, kosten, stunden |  |  | Schlüssel für Gemeinkosten statt fester Anteile: `personal` im Verhältnis der Personalkosten, `stunden` der betreuten Einsatzstunden, `kosten` der direkt verteilten Kosten je Preisbaustein (je Jahr, aus der Planverteilung) |
| `verteilung.*.wie` | Text |  | `kostenposition` | Verteilt wie die genannte Kostenposition (Kennung), z. B. Stapler wie Staplerfahrer |
| `verteilung.*.fix` | Zahl 0–1 |  |  | Fixanteil als gesetzte Übersteuerung |
| `verteilung.*.mindest` | Zahl ≥ 0 |  |  | Mindestbesetzung der Ressource |
| `verteilung.*.stufe` | Zahl ≥ 0 |  |  | Stufe der Ressource (Rundung) |
| `verteilung.*.begruendung` | Text |  |  | Begründung des Schlüssels, bei indirektem Personal auf mehrere Preisbausteine erwartet (Nr. 82) |
| `verteilung.*.quelle` | Text |  |  | Herkunft: `prozesszeitentool` für den Vorschlag der Übernahme (eine neue Übernahme ersetzt ihn), ohne Angabe von Hand |

### `preisregel`

Preisregel des Angebots.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `preisregel` | Auswahl: festpreis, jahr, gleitklausel, kunde |  |  | Preisregel des Angebots |

### `preisformel`

Gleitklausel und Kundenformel.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `preisformel` | Objekt |  |  | Gleitklausel und Kundenformel |
| `preisformel.personalanteil` | Zahl 0–1 |  |  | Personalanteil der Formel, ohne Angabe je Preisbaustein aus der Kalkulation |
| `preisformel.festanteil` | Zahl 0–1 |  |  | Festanteil der Gleitklausel (gleitet nicht), ohne Angabe je Preisbaustein aus der Kalkulation: Investitionen, Positionen ohne Inflation, Implementierung |
| `preisformel.abschlag` | Zahl |  |  | Abschlag |
| `preisformel.lohnsteigerung` | Zahl oder Zahl je Jahr |  |  | Lohnsteigerung der Formel |
| `preisformel.inflation` | Zahl oder Zahl je Jahr |  |  | Inflation der Formel |

### `kundenformat`

Kostenausweis im Format des Kunden (CBD, Open Book).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `kundenformat` | Objekt |  |  | Kostenausweis im Format des Kunden (CBD, Open Book) |
| `kundenformat.kategorien` | je Kostenposition, Typ oder Kostenart |  |  | Kategorie des Kunden je Kostenposition, Typ oder Kostenart |
| `kundenformat.ausweis` | Auswahl: selbstkosten, kundensaetze |  |  | Regel des Kostenausweises |
| `kundenformat.saetze` | je Kategorie |  |  | Sätze des Kunden je Kategorie |
| `kundenformat.begruendungen` | je Kategorie |  |  | Begründung der Differenz je Kategorie |
| `kundenformat.ohneZuordnung` | Text |  |  | Kategorie für Kosten ohne Zuordnung |

### `massnahmen`

Maßnahmen zur Produktivität (Nr. 83); Kosten sinken nur in ganzen Stufen.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `massnahmen` | Liste |  |  | Maßnahmen zur Produktivität (Nr. 83); Kosten sinken nur in ganzen Stufen |
| `massnahmen[].id` | Text | ja |  | Kennung |
| `massnahmen[].name` | Text |  |  | Bezeichnung |
| `massnahmen[].ziel` | Text |  | `kostenposition` | Funktion, deren Bedarf sinkt |
| `massnahmen[].ausgangswert` | Zahl ≥ 0 |  |  | Bedarf ohne Maßnahme bei der Bewertung: Brutto-FTE, beim Fremdpersonal Stunden je Jahr |
| `massnahmen[].beginn` | Datum JJJJ-MM-TT |  |  | Beginn der Wirkung; ohne Angabe ab SOP |
| `massnahmen[].wirkung` | Zahl ≥ 0 |  |  | Minderung des Bedarfs: Brutto-FTE, beim Fremdpersonal Stunden je Jahr |
| `massnahmen[].stufe` | Zahl ≥ 0 |  |  | Stufe, in der Kosten sinken; ohne Angabe eine ganze Stelle, beim Fremdpersonal jede Stunde |
| `massnahmen[].imPzt` | ja/nein |  |  | Wirkung steckt schon in der Planung des Prozesszeitentools; sie wird gezeigt, aber nicht noch einmal abgezogen |
| `massnahmen[].einmalkosten` | Zahl ≥ 0 |  |  | Einmalkosten in € |
| `massnahmen[].quelle` | Text |  |  | Beleg der Wirkung; ohne Angabe eine vorläufige Annahme |

### `indizes`

Preisindizes (Nr. 84).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `indizes` | Liste |  |  | Preisindizes (Nr. 84) |
| `indizes[].id` | Text | ja |  | Kennung |
| `indizes[].name` | Text |  |  | Bezeichnung |
| `indizes[].quelle` | Text |  |  | Quelle |
| `indizes[].bezugsjahr` | ganze Zahl |  |  | Bezugsjahr der Quelle |
| `indizes[].werte` | Zahl oder Zahl je Jahr |  |  | Veränderung zum Vorjahr, ein Satz oder je Jahr; fehlende Jahre wie das Jahr davor |
| `indizes[].freigabe` | Objekt |  |  | Freigabe |
| `indizes[].freigabe.von` | Text |  |  | freigegeben durch |
| `indizes[].freigabe.datum` | Datum JJJJ-MM-TT |  |  | Datum |

### `indexZuordnung`

Index je Kostenart: lohn, overhead, fremdpersonal, opex, miete, fremd, sopro.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `indexZuordnung` | je Kostenart |  |  | Index je Kostenart: lohn, overhead, fremdpersonal, opex, miete, fremd, sopro |

### `werteregister`

Nachweis zentraler Werte (Nr. 86).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `werteregister` | je Pfad |  |  | Nachweis zentraler Werte (Nr. 86) |
| `werteregister.*.wert` | Liste (frei) |  |  | nachgewiesener Wert; ändert er sich, gilt der Nachweis nicht mehr |
| `werteregister.*.quelle` | Text |  |  | Quelle |
| `werteregister.*.stand` | Text |  |  | Stand der Quelle |
| `werteregister.*.gueltigBis` | Text |  |  | gültig bis |
| `werteregister.*.von` | Text |  |  | geprüft durch |
| `werteregister.*.datum` | Text |  |  | geprüft am |

### `wertVorschlaege`

Vorschläge für zentrale Werte (Nr. 86); wirksam erst nach Freigabe.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `wertVorschlaege` | Liste |  |  | Vorschläge für zentrale Werte (Nr. 86); wirksam erst nach Freigabe |
| `wertVorschlaege[].id` | Text | ja |  | Kennung |
| `wertVorschlaege[].pfad` | Text |  |  | Pfad des Werts in der Projektakte |
| `wertVorschlaege[].wert` | Zahl |  |  | vorgeschlagener Wert |
| `wertVorschlaege[].quelle` | Text |  |  | Quelle |
| `wertVorschlaege[].stand` | Text |  |  | Stand der Quelle |
| `wertVorschlaege[].gueltigBis` | Text |  |  | gültig bis |
| `wertVorschlaege[].begruendung` | Text |  |  | Begründung |
| `wertVorschlaege[].herkunft` | Auswahl: ki, hand |  |  | Herkunft |
| `wertVorschlaege[].status` | Auswahl: offen, freigegeben, abgelehnt |  |  | Status |
| `wertVorschlaege[].von` | Text |  |  | entschieden durch |
| `wertVorschlaege[].datum` | Text |  |  | entschieden am |
| `wertVorschlaege[].vorher` | Liste (frei) |  |  | Wert vor der Freigabe |

### `zielvorgaben`

Zielvorgaben des Kunden für die Rückrechnung (Target Pricing, Nr. 70); sie ändern keinen Preis.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `zielvorgaben` | Liste |  |  | Zielvorgaben des Kunden für die Rückrechnung (Target Pricing, Nr. 70); sie ändern keinen Preis |
| `zielvorgaben[].id` | Text | ja |  | Kennung |
| `zielvorgaben[].art` | Auswahl: budget, obergrenze, einzelpreis | ja |  | Gesamtbudget, Preisobergrenze oder vorgegebener Einzelpreis |
| `zielvorgaben[].preisbaustein` | Text |  | `preise` | Preisbaustein bei Obergrenze und Einzelpreis |
| `zielvorgaben[].wert` | Zahl ≥ 0 |  |  | Budget bzw. Preis je Einheit in € |
| `zielvorgaben[].zeitraum` | Auswahl: laufzeit, jahr |  |  | Bezug des Budgets, ohne Angabe Laufzeit |
| `zielvorgaben[].herkunft` | Auswahl: ausschreibung, kunde, annahme |  |  | Herkunft: Ausschreibung, Aussage des Kunden oder Annahme |
| `zielvorgaben[].quelle` | Text |  |  | Fundstelle, Gesprächspartner oder Begründung der Annahme |

### `nlVorschlag`

Umlage der Niederlassung als Vorschlag (Nr. 72): (lokale Managementkosten − direkt kalkulierte indirekte Personalkosten) ÷ geplanter Umsatz.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `nlVorschlag` | Objekt |  |  | Umlage der Niederlassung als Vorschlag (Nr. 72): (lokale Managementkosten − direkt kalkulierte indirekte Personalkosten) ÷ geplanter Umsatz |
| `nlVorschlag.managementkosten` | Zahl ≥ 0 |  |  | lokale Managementkosten der Niederlassung je Jahr |
| `nlVorschlag.umsatz` | Zahl ≥ 0 |  |  | geplanter Umsatz der Niederlassung je Jahr |
| `nlVorschlag.overhead` | Zahl ≥ 0 |  |  | davon in dieser Kalkulation direkt kalkulierte indirekte Personalkosten je Jahr; ohne Angabe die ganzen indirekten Personalkosten der Kalkulation |
| `nlVorschlag.quelle` | Text |  |  | Quelle und Stand der Zahlen |

### `annahmen`

Bestätigte Startwerte (Nr. 69); ein Startwert ohne Bestätigung ist eine vorläufige Planungsannahme.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `annahmen` | je Startwert |  |  | Bestätigte Startwerte (Nr. 69); ein Startwert ohne Bestätigung ist eine vorläufige Planungsannahme |
| `annahmen.*.wert` | Zahl |  |  | bestätigter Wert |
| `annahmen.*.von` | Text | ja |  | bestätigende Stelle oder Person |
| `annahmen.*.herkunft` | Text |  |  | Herkunft des Werts |
| `annahmen.*.datum` | Datum JJJJ-MM-TT |  |  | Datum der Bestätigung |

### `angebot`

Angebotswährung für die OtO-Werte.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `angebot` | Objekt |  |  | Angebotswährung für die OtO-Werte |
| `angebot.waehrung` | Text |  |  | Währung (ISO-Code, z. B. USD) |
| `angebot.kurs` | Zahl > 0 |  |  | Wechselkurs, Einheiten der Währung je € |

### `spitze`

Abdeckung der Saisonspitze des eigenen Personals (ENTSCHEIDUNGEN Nr. 32); Vorgabe Fremdpersonal.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `spitze` | Objekt |  |  | Abdeckung der Saisonspitze des eigenen Personals (ENTSCHEIDUNGEN Nr. 32); Vorgabe Fremdpersonal |
| `spitze.art` | Auswahl: fremd, ueberstunden, befristet |  |  | Abdeckung der Spitze: Fremdpersonal zum Stundensatz, Überstunden mit Zuschlag, befristete Einstellung |
| `spitze.stundensatz` | Zahl ≥ 0 |  |  | Stundensatz des Fremdpersonals für die Spitze (steigt wie der Tarif der Lohngruppe) |
| `spitze.zuschlag` | Zahl ≥ 0 |  |  | Überstundenzuschlag vom Grundlohn, ohne Angabe 25 % |
| `spitze.auchPzt` | ja/nein |  |  | Saisonprofil auch auf FTE und Stunden aus dem Prozesszeitentool (Nr. 62); ohne Angabe nicht, die Planung gilt dort als vollständig |
| `spitze.lohngruppen` | je Lohngruppe |  |  | Regel je Lohngruppe, übersteuert die Vorgabe |
| `spitze.lohngruppen.*.art` | Auswahl: fremd, ueberstunden, befristet |  |  | Abdeckung der Spitze: Fremdpersonal zum Stundensatz, Überstunden mit Zuschlag, befristete Einstellung |
| `spitze.lohngruppen.*.stundensatz` | Zahl ≥ 0 |  |  | Stundensatz des Fremdpersonals für die Spitze (steigt wie der Tarif der Lohngruppe) |
| `spitze.lohngruppen.*.zuschlag` | Zahl ≥ 0 |  |  | Überstundenzuschlag vom Grundlohn, ohne Angabe 25 % |

### `anlauf`

Anlaufkurve des direkten Personals (ENTSCHEIDUNGEN Nr. 33): Leistungsgrad steigt ab SOP linear auf 100 %; ohne Angabe kein Anlauf, neue Kalkulationen setzen 80 % in 3 Monaten.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `anlauf` | Objekt |  |  | Anlaufkurve des direkten Personals (ENTSCHEIDUNGEN Nr. 33): Leistungsgrad steigt ab SOP linear auf 100 %; ohne Angabe kein Anlauf, neue Kalkulationen setzen 80 % in 3 Monaten |
| `anlauf.leistungsgrad` | Zahl 0–1 |  |  | Leistungsgrad zu Beginn, z. B. 0,8 |
| `anlauf.monate` | Zahl 0–60 |  |  | Monate bis 100 %; 0 = kein Anlauf |
| `anlauf.auchPzt` | ja/nein |  |  | Anlauf auch auf FTE und Stunden aus dem Prozesszeitentool (Abschnitt N); ohne Angabe nicht, die Abdeckungsplanung gilt dort als vollständig |

### `risiko`

Risiko: Spannen, Ereignisse und Korrelationen für Kipppunkte, Tornado und Monte-Carlo (src/risiko.js).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `risiko` | Objekt |  |  | Risiko: Spannen, Ereignisse und Korrelationen für Kipppunkte, Tornado und Monte-Carlo (src/risiko.js) |
| `risiko.parameter` | Liste |  |  | Spannen, die den Vorschlag ersetzen (gleiche Kennung) oder ergänzen |
| `risiko.parameter[].id` | Text | ja |  | Parameter: `menge.alle`, `menge.pb.<Preisbaustein>`, `tarif`, `personal`, `krankheit`, `inflation`, `block.<Kostenblock>`, `capex`, `fremdsatz`, `anlauf`, `saison` |
| `risiko.parameter[].lo` | Zahl | ja |  | untere Grenze: Faktor (1 = Plan), Prozentpunkte als Anteil (Tarif, Inflation) oder Tage (Krankheit) |
| `risiko.parameter[].hi` | Zahl | ja |  | obere Grenze, gleiche Einheit |
| `risiko.parameter[].modus` | Zahl |  |  | häufigster Wert, ohne Angabe der Planwert |
| `risiko.parameter[].verteilung` | Auswahl: dreieck, pert, gleich |  |  | Verteilung, ohne Angabe Dreieck |
| `risiko.parameter[].an` | ja/nein |  |  | in der Rechnung, ohne Angabe ja |
| `risiko.parameter[].quelle` | Auswahl: nachkalkulation, projekt |  |  | Herkunft: Nachkalkulation laufender Projekte (Voraussetzung für ein Urteil zum Risikosatz) oder im Projekt gesetzt; ohne Angabe Projekt |
| `risiko.parameter[].stand` | Text |  |  | Stand der Nachkalkulation |
| `risiko.parameter[].begruendung` | Text |  |  | Begründung; Pflicht bei schiefer Spanne aus dem Projekt |
| `risiko.ereignisse` | Liste |  |  | Ereignisrisiken mit Eintrittswahrscheinlichkeit (z. B. längerer Anlauf, Mengeneinbruch, vorzeitige Kündigung) |
| `risiko.ereignisse[].id` | Text | ja |  | Kennung |
| `risiko.ereignisse[].name` | Text |  |  | Bezeichnung |
| `risiko.ereignisse[].wahrscheinlichkeit` | Zahl 0–1 | ja |  | Wahrscheinlichkeit, dass das Ereignis in der Laufzeit eintritt |
| `risiko.ereignisse[].wirkung` | Auswahl: menge, personal, kosten, malus, malusAnteil | ja |  | Wirkung auf Mengen, Personalbedarf oder Kosten; malus = Betrag je Vorfall, malusAnteil = Anteil am Monatsumsatz (Nr. 117) |
| `risiko.ereignisse[].faktor` | Zahl ≥ 0 |  |  | Faktor auf Mengen oder Personalbedarf in den betroffenen Jahren, z. B. 0,8 (nur bei wirkung menge/personal) |
| `risiko.ereignisse[].betrag` | Zahl |  |  | Kosten je betroffenem Jahr in €, z. B. Anlaufverlust oder nicht erstatteter Restbuchwert; bei Malus je Vorfall (nur bei wirkung kosten/malus) |
| `risiko.ereignisse[].satz` | Zahl 0–1 |  |  | Malus als Anteil am Monatsumsatz, z. B. 2 % (nur bei wirkung malusAnteil) |
| `risiko.ereignisse[].anzahl` | Zahl |  |  | Malus: erwartete Vorfälle oder betroffene Monate je vollem Jahr (nur bei wirkung malus/malusAnteil) |
| `risiko.ereignisse[].abJahr` | ganze Zahl |  |  | erstes betroffenes Jahr, ohne Angabe das erste der Laufzeit |
| `risiko.ereignisse[].bisJahr` | ganze Zahl |  |  | letztes betroffenes Jahr; ohne Angabe das Ende der Laufzeit, bei Kosten das erste betroffene Jahr |
| `risiko.ereignisse[].preise` | Liste |  |  | betroffene Preisbausteine, ohne Angabe alle mit Planmenge (nur bei wirkung menge) |
| `risiko.ereignisse[].begruendung` | Text |  |  | Begründung und Quelle der Schätzung |
| `risiko.vorschlag` | Objekt |  |  | Risikosatz-Vorschlag der Simulation (ENTSCHEIDUNGEN Nr. 31): übernommen oder mit Begründung abgewichen |
| `risiko.vorschlag.satz` | Zahl ≥ 0 | ja |  | vorgeschlagener Standard-Risikosatz (Anteil im Hundert) |
| `risiko.vorschlag.bisher` | Zahl ≥ 0 |  |  | Standard-Risikosatz, mit dem die Simulation begann |
| `risiko.vorschlag.betrag` | Zahl |  |  | nötiger Risikobetrag bei der Sicherheit in € |
| `risiko.vorschlag.sicherheit` | Zahl 0–1 |  |  | Sicherheit, mit der das geplante EBITA gehalten wird |
| `risiko.vorschlag.laeufe` | ganze Zahl |  |  | Läufe je Simulation |
| `risiko.vorschlag.seed` | ganze Zahl |  |  | Startwert |
| `risiko.vorschlag.grundlage` | Auswahl: annahmen, nachkalkulation |  |  | Herkunft der Spannen |
| `risiko.vorschlag.datum` | Datum JJJJ-MM-TT |  |  | Datum des Vorschlags |
| `risiko.vorschlag.uebernommen` | ja/nein |  |  | Satz übernommen |
| `risiko.vorschlag.begruendung` | Text |  |  | Begründung, wenn der Standard-Risikosatz vom Vorschlag abweicht |
| `risiko.korrelationen` | Liste |  |  | Rangkorrelationen zwischen Parametern; ohne Angabe Tarif und Inflation mit 0,5 |
| `risiko.korrelationen[].a` | Text | ja |  | Parameter (Kennung wie in `parameter`) |
| `risiko.korrelationen[].b` | Text | ja |  | Parameter |
| `risiko.korrelationen[].rho` | Zahl −1 bis 1 | ja |  | Rangkorrelation |

### `stammdatenStand`

Stand der Stammdaten, mit dem gerechnet wird.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `stammdatenStand` | Text |  |  | Stand der Stammdaten, mit dem gerechnet wird |

### `preisuntergrenze`

Preisuntergrenze je Preisbaustein aus der letzten Simulation (Nr. 95, 97, 101); zählt nicht zu den Eingaben.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `preisuntergrenze` | Objekt |  |  | Preisuntergrenze je Preisbaustein aus der letzten Simulation (Nr. 95, 97, 101); zählt nicht zu den Eingaben |
| `preisuntergrenze.datum` | Datum JJJJ-MM-TT |  |  | Datum der Simulation |
| `preisuntergrenze.sicherheit` | Zahl 0–1 |  |  | Sicherheit |
| `preisuntergrenze.laeufe` | Zahl ≥ 0 |  |  | Läufe |
| `preisuntergrenze.preise` | je Preisbaustein |  |  | Preisuntergrenze je Preisbaustein |
| `preisuntergrenze.selbstkosten` | je Preisbaustein |  |  | Selbstkosten je Preisbaustein bei dieser Sicherheit (Nr. 101) |
| `preisuntergrenze.risikosatzNoetig` | Zahl |  |  | Nötiger Risikosatz bei dieser Sicherheit (Nr. 101) |

### `pruefvermerke`

Abgehakte Prüfungen (src/pzt/pruefvermerke.js): gelten, solange die Prüfung denselben Text hat.

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `pruefvermerke` | Liste |  |  | Abgehakte Prüfungen (src/pzt/pruefvermerke.js): gelten, solange die Prüfung denselben Text hat |
| `pruefvermerke[].stufe` | Text |  |  | Stufe der Prüfung (gelb, info) |
| `pruefvermerke[].text` | Text | ja |  | Text der Prüfung |
| `pruefvermerke[].ort` | Text |  |  | Arbeitsschritt und Kennung des Eintrags |
| `pruefvermerke[].grund` | Text | ja |  | Grund |
| `pruefvermerke[].von` | Text |  |  | Kürzel der Person |
| `pruefvermerke[].zeit` | Text | ja |  | Zeitpunkt (ISO) |

### `varianten`

Varianten als Änderung gegenüber der Basis (src/varianten.js).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `varianten` | Liste |  |  | Varianten als Änderung gegenüber der Basis (src/varianten.js) |
| `varianten[].name` | Text | ja |  | Bezeichnung |
| `varianten[].patch` | Objekt (frei) |  |  | Änderung gegenüber der Basis (Format wie src/delta.js im Prozessplaner) |
| `varianten[].hebel` | Objekt (frei) |  |  | Hebel, aus denen die Variante entstand (Oberfläche: Mengen, Tarif, Inflation, Gewinn, Verhandlung, Personal, Miete) |

### `staende`

Eingefrorene Stände (src/varianten.js).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `staende` | Liste |  |  | Eingefrorene Stände (src/varianten.js) |
| `staende[].id` | Text | ja |  | Kennung |
| `staende[].titel` | Text |  |  | Titel, z. B. Angebotsrunde |
| `staende[].datum` | Datum JJJJ-MM-TT |  |  | Datum des Einfrierens |
| `staende[].bearbeiter` | Text |  |  | Bearbeiter |
| `staende[].stammdaten` | Text |  |  | Stand der Stammdaten |
| `staende[].excel` | ja/nein |  |  | im Excel-Modus gerechnet |
| `staende[].eingaben` | Objekt (frei) | ja |  | Kopie der Eingaben |
| `staende[].pruefsumme` | Text | ja |  | Prüfsumme der Eingaben |
| `staende[].kennzahlen` | Objekt (frei) |  |  | Kennzahlen beim Einfrieren |
| `staende[].stufe` | Auswahl: gesperrt, regulaer, pruefen, vertriebsleitung, geschaeftsfuehrung |  |  | Freigabestufe der Überleitung beim Einfrieren |
| `staende[].grund` | Text |  |  | Grund der Freigabestufe |
| `staende[].freigabepunkte` | Objekt |  |  | Punkte, die beim Einfrieren zu prüfen waren (Nr. 97) |
| `staende[].freigabepunkte.offen` | Liste |  |  | ohne Begründung |
| `staende[].freigabepunkte.begruendet` | Liste |  |  | mit Begründung |
| `staende[].freigabepunkte.begruendet[].text` | Text |  |  | Text der Prüfung |
| `staende[].freigabepunkte.begruendet[].grund` | Text |  |  | Begründung |
| `staende[].freigabepunkte.begruendet[].von` | Text |  |  | Kürzel der Person |
| `staende[].freigabe` | Objekt |  |  | Freigabe nach vier Augen (Nr. 28) |
| `staende[].freigabe.durch` | Text | ja |  | freigebende Person (nicht der Bearbeiter) |
| `staende[].freigabe.rolle` | Auswahl: kalkulation, vertriebsleitung, geschaeftsfuehrung | ja |  | Rolle der freigebenden Person |
| `staende[].freigabe.datum` | Datum JJJJ-MM-TT |  |  | Datum der Freigabe |
| `staende[].freigabe.stufe` | Text |  |  | Stufe zum Zeitpunkt der Freigabe |
| `staende[].freigabe.pruefsumme` | Text | ja |  | Prüfsumme des freigegebenen Stands |
| `staende[].freigabe.kommentar` | Text |  |  | Kommentar |
| `staende[].freigabe.annahmen` | Text |  |  | Entscheidung zu den Startwerten, die bei der Freigabe nicht bestätigt waren (Nr. 69) |
| `staende[].freigabe.begruendung` | Text |  |  | Begründung zu den offenen Punkten der Freigabe (Nr. 97) |

### `ergebnis`

Ausgang des Angebots für Richtwerte und Nachkalkulation (Nr. 29).

| Feld | Typ | Pflicht | Verweis | Erklärung |
|---|---|---|---|---|
| `ergebnis` | Objekt |  |  | Ausgang des Angebots für Richtwerte und Nachkalkulation (Nr. 29) |
| `ergebnis.status` | Auswahl: offen, gewonnen, verloren, zurueckgezogen |  |  | Ausgang |
| `ergebnis.datum` | Datum JJJJ-MM-TT |  |  | Datum der Entscheidung des Kunden |
| `ergebnis.stand` | Text |  | `staende` | abgegebener Stand (Kennung) |
| `ergebnis.wettbewerbspreis` | Zahl |  |  | Laufzeitumsatz oder Preisniveau des Wettbewerbs, soweit bekannt (€) |
| `ergebnis.wettbewerber` | Text |  |  | Wettbewerber, soweit bekannt |
| `ergebnis.begruendung` | Text |  |  | Gründe des Kunden |

Verweise: `kostenposition` = Kennung aus direktem und indirektem Personal, Investitionen oder Monatspositionen (dazu `implementierung`);
`funktion` = direktes oder indirektes Personal; `lose` wird nur geprüft, wenn die Liste `lose` angelegt ist.
