# Offene Punkte

Stand 11.12.2026. Was das Tool für den Einsatz im Angebotsgeschäft noch braucht, mit Zuständigkeit und Wirkung bis zur Klärung.
Umgesetzt ist alles, was ohne Werte oder Entscheidungen Dritter ging (ENTSCHEIDUNGEN.md, Nr. 27–30). Grundsatzfragen sind dort
entschieden; hier stehen Werte, Bestätigungen, Abnahme und Betrieb.

## 1 Stammdaten je Gesellschaft (technisch vorgesehen, abgeschaltet)

Rechenkern, Dateiformat, Prüfung, Anwenden und Oberfläche sind fertig und getestet (`src/stammdaten.js`,
`src/app/09e-stammdaten.js`, `test/stammdaten-test.js`, Oberflächentest mit eingeschaltetem Schalter). In der Oberfläche ist die
Funktion abgeschaltet, bis die Werte vorliegen und jemand sie pflegt. Bis dahin trägt jedes Projekt seine Sätze selbst (Standard
aus dem Beispiel bzw. von Hand).

**Einschalten:** in `src/app/01-grundlagen.js` `FUNKTIONEN.stammdaten` auf `true` setzen, `npm run build`, `npm run test:ui`.
Dann erscheinen im Menü *Datei* „Stammdaten laden …“ und „Stammdaten-Vorlage“, in *Flächen & Miete* die Mietnebenkosten aus dem
Referenzsatz und in der *Management-Summary* die Richtwerte früherer Angebote. Ein eingefrorener Stand vermerkt den Stand der
Stammdaten.

**Ausgangspunkt für das Controlling:** *Datei › Exportieren › Stammdaten-Vorlage* (eingeschaltet) oder `PZKALKSTAMM.vorlage(projekt)` schreibt
die Werte eines Projekts im Format der Stammdaten; die Felder stehen in `src/stammdaten.js` (FELDER).

| Wert | Woher | Wirkung bis dahin |
|---|---|---|
| Standardsätze je Kostenblock (Gewinn, Risiko, HV, BU, NL, Verhandlung) | Controlling | Sätze aus dem Beispiel bzw. je Projekt |
| Zielmarge (EBITA vor kalkulatorischen Zinsen) und Schwelle der Risikoprüfung | Controlling | je Projekt; ohne Zielmarge keine Kipppunkte zur Zielmarge |
| Tarif je Lohngruppe und Jahr, Lohn- und Gehaltssteigerung, Prämien | Personal / Lohnbuchhaltung | je Projekt |
| SV-Satz Arbeitgeber, Anteil der Unfallversicherung (`lohn.uvAG`, Nr. 23), Lohnnebengemeinkosten | Lohnbuchhaltung | UV-Anteil 0: Unfallversicherung auf den steuerfreien Zuschlag wird nicht gerechnet (wenige Cent je Stunde) |
| Krankheitstage (direkt und Overhead), Urlaub, Freistellung | Lohnbuchhaltung | Standard 10 Krankheitstage ist knapp (Kassen 2025: 18,5–23,3 Fehltage je Beschäftigten, Lager darüber) |
| Beitragsbemessungsgrenze für Gehälter des Overheads | Lohnbuchhaltung | SV pauschal auf das ganze Gehalt; bei Gehältern über der Grenze sind die Kosten zu hoch |
| Kalkulatorischer Zins, Wartungssatz, GWG-Grenze, Inflation je Jahr | Controlling | je Projekt |
| Auslastung und Betriebskostenzuschlag der Flurförderzeuge für den Regiesatz (Nr. 30) | Controlling / Technik | ohne Angabe kein Regiesatz; Abrufpreise nach Stundensatz des Personals |
| Referenzsätze der Mietnebenkosten (€/m² und Monat, Gliederung wie MIETE H44:J57 der V6.1) | Immobilien / Controlling | Mietnebenkosten als eigene Monatsposition von Hand |
| Spannen der Risikoparameter aus der Nachkalkulation (Plan gegen Ist) | Controlling | symmetrische Vorschläge; die Simulation gibt **kein Urteil** zum Risikosatz |
| Historie früherer Angebote (Kennzahlen und Ausgang) | Vertrieb, aus `ergebnis` der Projektakten (`PZKALKSTAMM.historieEintrag`) | keine Richtwerte |

Offen ist außerdem, **wer die Stammdaten pflegt und wie sie verteilt werden** (Datei je Gesellschaft mit Stand, siehe Betrieb).

**Vorschlag für die Pflegeregel** (aus dem Literaturabgleich, Punkt S10 in [LITERATURABGLEICH-ORIGINALE.md](LITERATURABGLEICH-ORIGINALE.md);
noch keine Entscheidung): Sätze einmal im Jahr neu festlegen, dazwischen nur bei starker Abweichung ändern (Schönsleben,
Integrales Logistikmanagement, 2011, S. 778–779). Werte aus früheren Angeboten erst ab mehreren Fällen „Richtwert“ nennen, davor
„Einzelfall“; das gilt für die Historie früherer Angebote und für die Richtwerttabelle der Grobkalkulation (Abschnitt 2).

## 2 Fachliche Bestätigungen

| Punkt | Wer | Stand im Tool |
|---|---|---|
| Einzelregeln der Kapitalbindung (K03-E02 des Entwurfs): Rechnungsrhythmus, Umsatzsteuer, Einbezug in den Preis | Controlling | Annahmen nach Nr. 73: Rechnung am Monatsende, ohne Umsatzsteuer, Zinsen nur auf Wunsch im Preis |
| Schwelle für „gleich verteilt“ (5 % der Selbstkosten, Nr. 68) | Kalkulation | Vorschlag des Werkzeugs |
| Regel für den Kostenausweis im Kundenformat: Selbstkosten oder Sätze des Kunden (Nr. 10) | Controlling und Recht | beide Regeln gerechnet, Wahl je Angebot, Differenz bleibt in der Überleitung |
| Preise im Optionszeitraum: Fortschreibung des letzten Vertragsjahres mit dem Index der Gleitklausel, Mengen wie im letzten Vertragsjahr (Nr. 27) | Vertrieb | so umgesetzt; abweichende Mengen je Optionsjahr lassen sich angeben |
| Rollen der Freigabe und Mindestrolle je Stufe (Nr. 28) | Geschäftsführung | regulär: Kalkulation, unter Kalkulation: Vertriebsleitung bzw. Geschäftsführung |
| Sicherheit der Preisuntergrenze (Vorschlag 90 %), Korrelation Tarif–Inflation (Vorschlag 0,5), ab welcher Wahrscheinlichkeit des Verfehlens der Risikosatz steigt (Nr. 6) | Controlling | Vorschläge im Kern |
| Eigene Abwesenheiten des Overheads (Befund B15: 11 gegen 10 Krankheitstage): gewollt oder Altlast? | Controlling | Kern folgt der V6.1 |
| Richtwerttabelle der Grobkalkulation (Nr. 40, `src/grobkalkulation.js`): Standardabläufe je Prozessart, Annahmen 10 Positionen je Auftrag und 20 Picks je Nachschub, Stapler-Leasing 1.500 € (Gerät in Fall C nicht benannt), Overhead-Quote und Sachkosten aus nur einem Fall, 10 Feiertage | Fachbereich Logistik / Controlling | vorläufig mit Quelle je Wert; erzeugte Einträge als „Richtwert“ gekennzeichnet, Anteil im Vermerk |
| Toleranz der Gegenprobe beim Bedarf je Funktion (Nr. 46): ab welchem Abstand zwischen Bruttofaktor aus Köpfen und aus Schichtmodell und Kalender ein Hinweis erscheint | Kalkulation | Vorschlag 10 Prozentpunkte (`GEGENPROBE_TOLERANZ`) |
| Miete je m² für die Grobkalkulation | Immobilien | keine Quelle (Lagerplaner-Vorgabe 0, Fall C ohne Miete): Eingabe je Angebot |

## 3 Bekannte Abweichungen zur V6.1

| Punkt | Größe | Stand |
|---|---|---|
| Angebot p. a. der Management-Sicht (MGMT C24) | Referenzfall A: Kern 1.468.141 €, Mappe 1.465.809 € (−0,16 %); der Vollkosten-Stundensatz (M24) folgt dieser Differenz (87,69 gegen 87,55 €/h) | Ursache in der Mappe nicht geklärt; Test hält die Differenz fest (`test/abgabe-test.js`) |
| Selbstkosten mit und ohne kalkulatorische Zinsen | Kennzahl am Rand mit, Überleitung und GuV ohne Zinsen (Nr. 25) | in der Management-Summary erklärt |

## 4 Abnahme

| Punkt | Wer | Was |
|---|---|---|
| Pilot | 2–3 Kalkulatoren | je ein laufendes Angebot parallel zur Mappe rechnen, Abweichungen und Bedienprobleme sammeln |
| Referenztest Preisblätter | Kalkulation | weitere Paare aus abgegebener Mappe und Kundenpreisblatt (wie die beiden bereits ausgewerteten Paare) gegen das Tool |
| Rechenkern gegen eine zweite Gesellschaft | Controlling | eine Mappe mit anderen Sätzen und Tarifen als Referenzfall |

## 5 Schnittstellen

| Punkt | Stand |
|---|---|
| Prozessplaner: Übergabe „JSON für die Kalkulation“ (PR #96) | zusammengeführt |
| Prozessplaner: Arbeitszeit und Ausfall je Kopf in der Übergabe (`arbeitszeit` je Jahr, Nr. 45) | umgesetzt und getestet, noch nicht zusammengeführt |
| Prozessplaner: Arbeitstage des Kunden in der Übergabe (`arbeitstage` je Jahr, Nr. 30) | umgesetzt und getestet, Teil von PR #96 |
| Lagerplaner: Übergabe | umgesetzt (Stufe 3) |
| PCF: Preisbaustein-Katalog als Vorlage für Preisbausteine | nicht begonnen |

## 6 Betrieb

| Punkt | Frage |
|---|---|
| Verteilung | eine HTML-Datei, offline; zentral ablegen (Teams/SharePoint) mit Versionsnummer oder als interne Web-Seite? |
| Ablage der Projektakten | `.calc.json` je Angebot; Ablageort und Namensregel festlegen, damit Historie und Nachkalkulation sie finden |
| Freigabe | Rolle wird eingetragen, nicht geprüft (keine Anmeldung). Reicht das als Sicherung gegen Versehen, oder braucht es eine zentrale Ablage mit Berechtigungen? |
| Stammdaten | wer pflegt, wie oft, wie kommt die Datei zu den Kalkulatoren (siehe 1; dort ein Vorschlag für die Pflegeregel aus dem Literaturabgleich, noch keine Entscheidung) |
| Schulung | Verfahrensanweisung auf der Startseite; Termin mit den Pilot-Kalkulatoren |

## 6a Nachweise und Werte zu Nr. 77 bis 86

| Punkt | Stand |
|---|---|
| Staffelpreise (Nr. 77) | unabhängige Referenzfälle stehen aus; die Tests sind mit eigenen Sollwerten gerechnet |
| Beitragsregelwerk (Nr. 85) | Sätze und Grenzen je Land und Gesellschaft: Lohnbuchhaltung |
| Preisindizes (Nr. 84) | Quellen und freigebende Rolle je Kostenart: Controlling |
| Zentrale Werte (Nr. 86) | erste Prüfung aller Werte mit Quelle |

## 7 Hinweise aus der Oberfläche

- Datumsfelder zeigen das Format des Browsers (in deutschen Browsern TT.MM.JJJJ).
- Der Hebel „Mengen“ unter *Varianten* ändert die Planmengen bei gleichen Kosten: Die Preise je Einheit steigen, der
  Laufzeitumsatz bleibt fast gleich. Wer weniger Menge mit weniger Personal rechnen will, setzt zusätzlich „Personalbedarf“.
  Die Wirkung bei festen Preisen zeigt *Risiko & Szenarien*.
