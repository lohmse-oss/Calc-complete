# Wertung des Rechenkerns: innovativ oder Excel-Nachbau? (Phase 5)

Stand 11.12.2026. Gegenstand sind `src/kalk-kern.js` (Kostenträgerrechnung, Preisbildung), `src/risiko.js` (Kipppunkte,
Tornado, Vertragsmechanik), `src/monte-carlo.js` und `src/varianten.js` (Stände, Freigabe, Richtwerte), dazu die
Übernahmen. Maßstab ist Phase 5 aus dem [Arbeitsplan](ARBEITSPLAN.md). Grundlage sind die Befunde der
[Codeanalyse](CODEANALYSE.md).

## 1. Kurzurteil

Der Kern geht in drei Punkten deutlich über die V6.1 hinaus:
- **Nachvollziehbarkeit:** Stückkosten je Preisbaustein, Überleitung, Herkunft und Übersteuerung, eingefrorene Stände mit
  Prüfsumme, vier Augen.
- **Risiko:** Kipppunkte, Tornado und Monte-Carlo mit der Vertragsmechanik des festen Angebots.
- **Vertragsmechanik:** Gleitklausel aus der Kostenstruktur, Mengenbänder, Mindestmengen, Optionszeitraum.

**Zeit- und Ressourcenlogik denken dagegen noch wie die Mappe:**
- Das Jahr ist die kleinste Zeiteinheit.
- Ressourcen (FTE, Geräte, Fläche) werden eingegeben, nicht aus Mengen abgeleitet.
- Risiko und Umlagen sind Pauschalsätze im Hundert.
- Ein Excel-Modus läuft an 41 Stellen durch den Kern.

Für ein innovatives Werkzeug fehlen vor allem:
- Saison und Anlauf
- Kapazitätsstufen jenseits des Personals
- die Rückkopplung aus der Nachkalkulation
- eine Aussage zur Chance auf den Auftrag

Bilanz über 13 Merkmale: **5 vorhanden, 4 teilweise, 4 fehlen.**

## 2. Prüfung je Merkmal

| Nr. | Merkmal | Stand | Wo / was fehlt |
|---|---|---|---|
| M1 | Treiberkette Menge → Prozess → Ressource → Kosten → Preis | **teilweise** | Menge → Ressource rechnet das Prozesszeitentool; der Kern übernimmt FTE als Zahl (`fteBrutto`). Ändert sich die Menge (Szenario, Monte-Carlo), folgen die Kosten nur über Treiber-Gewichte und Fixanteile, nicht über Prozesszeiten. Produktivität (Minuten je Einheit, Leistungsgrad) ist darum kein Risikoparameter. |
| M2 | Zeitgetriebene Prozesskostenrechnung | **teilweise** | Sie liegt im Prozesszeitentool. Die Kalkulation kennt die Prozesse nicht, nur das Ergebnis je Lohngruppe. |
| M3 | Sprungfixe Kosten, Kapazitätsstufen | **teilweise** | Personal: ganze Stufen und Mindestbesetzung in der Verteilung. Fläche, Geräte und Overhead haben keine Stufen; mehr Menge macht hier nur einen linearen Faktor oder gar nichts. |
| M4 | Saison und Monatsprofile | **fehlt** | Rechnet nur in Jahren; Monate dienen allein für Teiljahre. Spitzen (z. B. Q4) verschwinden im Jahresmittel, ebenso Spitzen-FTE, Fremdpersonal für Spitzen und Überstundenzuschläge. |
| M5 | Lernkurve im Anlauf | **fehlt** | Das Anlaufteam ist als Implementierung (Mannwochen) abgebildet. Die geringere Produktivität des Betriebs in den ersten Monaten fehlt, außer als manuell erhöhter Jahreswert. |
| M6 | Wahrscheinlichkeit statt Punktwert | **vorhanden** (Bewertung) | Monte-Carlo mit Latin Hypercube, PERT, Rangkorrelation, Ereignissen und Preisuntergrenze. Die Preisbildung nutzt aber weiter den pauschalen Risikosatz; die Simulation prüft ihn nur. |
| M7 | Preis-Mengen-Wirkung | **vorhanden** | Szenario-Mengen, Bandpreise aus Treibern, Mengenbänder und Mindestmengen in der Bewertung. |
| M8 | Chance auf den Auftrag | **fehlt** | Die Daten werden schon erfasst: Ausgang, Preisniveau und Wettbewerb (Nr. 29), Richtwerte früherer Angebote. Ein Modell „Preis ↔ Zuschlagschance“ und den erwarteten Deckungsbeitrag gibt es nicht. |
| M9 | Nachkalkulation als Rückkopplung | **teilweise** | Spannen können als Quelle „Nachkalkulation“ markiert werden; ein Urteil zum Risikosatz gibt es nur damit. Es fehlen ein Ist-Import, Soll-Ist je Preisbaustein und eine automatische Ableitung der Spannen. |
| M10 | Open Book | **vorhanden** | CBD-Tabelle im Kundenformat, Ausweis nach Selbstkosten oder Kundensätzen, Differenz in der Überleitung. |
| M11 | CO₂ je Leistung | **fehlt** | Grunddaten wären vorhanden: Geräte und Halle aus dem Lagerplaner, Verbräuche in Opex. Es fehlen Emissionsfaktoren und die Schlüsselung je Preisbaustein. |
| M12 | Stückkosten je Preisbaustein (Kostenträger) | **vorhanden** | Kein Gegenstück in der Mappe: Verteilung mit Schlüsseln, Treibern, Fixanteil; Preise aus Stückkosten. |
| M13 | Nachvollziehbarkeit und Kontrolle | **vorhanden** | Herkunft je Wert, Übersteuerung mit Begründung, Stände mit Prüfsumme, Freigabe nach vier Augen, Verlauf. |

## 3. Wo die Struktur der V6.1 bremst

| Nr. | Excel-Erbe | Folge | Richtung |
|---|---|---|---|
| E1 | **Jahr als Zeiteinheit** (Jahresspalten) | keine Saison, kein Anlauf, Teiljahre nur anteilig | Profile auf den Jahreswerten (W2) |
| E2 | **Ressourcen als Eingabe** statt aus Mengen abgeleitet | Szenarien und Simulation skalieren Kosten pauschal; Produktivität ist kein Hebel | Prozesszeiten mit übergeben (W3) |
| E3 | **Risiko als Pauschalsatz im Hundert** | Der Satz hängt nicht vom tatsächlichen Risiko des Angebots ab. Die Simulation weiß es besser, wirkt aber nicht auf den Preis. | Satz aus der Simulation vorschlagen (W1) |
| E4 | **Umlagen (HV, BU, NL) als Prozent vom Umsatz** | Ein großes, einfaches Angebot trägt mehr Verwaltung als ein kleines, aufwendiges. So rechnet die V6.1; verursachungsgerecht ist es nicht. Ob das so bleiben soll, entscheidet das Controlling. | vorerst behalten; als Kennzahl „Umlage je FTE“ sichtbar machen |
| E5 | **Excel-Modus im Kern** (41 Verzweigungen) | mehr Prüfpfade, Gefahr von Wechselwirkungen bei Änderungen am Standardweg | nach der Pilotabnahme auslagern (W4) |
| E6 | **Kostenblöcke der Mappe als Ordnung** (8 Blöcke) | Gut für den Ausweis. Sie prägen aber auch die Oberfläche (sechs Ressourcenseiten, UX-Befund H1). | Ordnung im Ausweis behalten, Erfassung nach U5 |

## 4. Vorschläge nach Nutzen und Aufwand

Aufwand: S bis 1 Tag, M 2–4 Tage, L 1–2 Wochen; jeweils mit Tests, Schema und Oberfläche.

| Nr. | Vorschlag | Merkmal | Nutzen | Aufwand | Voraussetzung |
|---|---|---|---|---|---|
| K1 | **Risikosatz aus der Simulation vorschlagen:** der Satz, bei dem die Zielmarge mit der gewählten Sicherheit erreicht wird. Der Nutzer übernimmt ihn oder begründet die Abweichung. | M6, E3 | hoch | M | keine (Simulation und Preisuntergrenze sind da) |
| K2 | **Saisonprofil je Preisbaustein:** 12 Monatsfaktoren. Daraus folgen Spitzen-FTE und Mehrkosten der Spitze (Fremdpersonal oder Überstunden nach Regel), während die Jahresrechnung bleibt. | M4, E1 | hoch | M | Regel für Spitzen (Fremdpersonal oder Überstunden) |
| K3 | **Anlaufkurve:** Leistungsgrad je Monat ab Start (Vorschlag 70 % → 100 % in 6 Monaten), wirkt auf die FTE des ersten Jahres; Parameter im Risiko. | M5 | mittel | S (Jahresnäherung) / M (mit K2) | – |
| K4 | **Prozesszeiten in der Übergabe:** Minuten je Einheit und Leistungsgrad je Lohngruppe aus dem Prozesszeitentool. Bei Mengenänderung leitet der Kern die FTE neu ab; Produktivität wird Risikoparameter. | M1, M2, E2 | hoch | L | Erweiterung der Übergabe im Prozessplaner (PR #96) |
| K5 | **Kapazitätsstufen für Geräte und Fläche:** Kapazität je Gerät bzw. Lagerplatz aus dem Lagerplaner; über der Kapazität greift die nächste Stufe, auch in Szenarien und Simulation. | M3 | mittel | M | Kapazitäten in der Lagerplaner-Übergabe |
| K6 | **Chance auf den Auftrag:** aus Ausgängen und Preisniveau früherer Angebote eine Zuschlagskurve; erwarteter Deckungsbeitrag = Chance × Ergebnis über das Preisniveau, mit Empfehlung. | M8 | hoch | M | etwa 30 erfasste Ausgänge; vorher nur Richtwerte |
| K7 | **Nachkalkulation:** Ist-Import (Stunden, Mengen, Kosten je Monat und Preisbaustein), Soll-Ist; Spannen für Risiko und Simulation daraus. | M9 | hoch | L | Schnittstelle zur Ist-Erfassung klären |
| K8 | **CO₂ je Leistung:** Energie der Geräte und Halle sowie Verbräuche aus Opex × Emissionsfaktor, über die Verteilung je Preisbaustein, im Angebot ausweisbar. | M11 | mittel (Ausschreibungen fragen zunehmend danach) | M | Emissionsfaktoren in den Stammdaten |
| K9 | **Excel-Modus auslagern:** Abgleich mit der V6.1 als eigenes Abnahmemodul. Der Standardweg verliert 41 Verzweigungen; die Golden-Tests bleiben. | E5 | mittel (Wartung) | M | Pilotabnahme abgeschlossen |

## 5. Entscheidungsvorlagen

### W1 Risikosatz

| Option | Inhalt | Folge |
|---|---|---|
| A | pauschaler Satz bleibt, Simulation prüft (heute) | einfach; der Satz bleibt Gewohnheit |
| **B** | Simulation schlägt den Satz vor; Übernahme per Klick, Abweichung mit Begründung im Stand | Risiko wird angebotsbezogen, der Mensch entscheidet; das Urteil „ausreichend/anpassen“ bleibt an die Nachkalkulation gebunden |
| C | Satz automatisch aus der Simulation | konsequent, aber abhängig von Spannen, die heute meist Annahmen sind |

**Empfehlung B** (K1).

### W2 Zeitauflösung

| Option | Inhalt | Folge |
|---|---|---|
| A | nur Jahre (heute) | Saison und Anlauf unsichtbar |
| **B** | Monatsprofile als Faktoren auf den Jahreswerten; Kern rechnet Spitzen und ihre Mehrkosten, Ausweis bleibt je Jahr | Saison und Anlauf werden sichtbar; geringer Umbau, Excel-Abnahme unberührt |
| C | Kern rechnet vollständig je Monat | genaueste Lösung, großer Umbau (Zeitachse, Kalender, alle Blöcke), Ausweis muss wieder verdichten |

**Empfehlung B** (K2, K3).

### W3 Herkunft der Ressourcen

| Option | Inhalt | Folge |
|---|---|---|
| A | FTE bleiben Eingabe aus dem Prozesszeitentool (heute) | Szenarien skalieren pauschal |
| **B** | Übergabe enthält Prozesszeiten und Leistungsgrad; der Kern leitet FTE bei anderen Mengen neu ab, Planwert bleibt der des Prozesszeitentools | echte Treiberkette in Szenarien, Simulation und Kipppunkten; Änderung an zwei Werkzeugen |
| C | Kalkulation rechnet Prozesszeiten selbst | doppelt zum Prozesszeitentool, nein |

**Empfehlung B** (K4), nach Zusammenführung von PR #96.

### W4 Excel-Modus

| Option | Inhalt | Folge |
|---|---|---|
| A | bleibt im Kern (heute) | jeder Eingriff am Standardweg prüft beide Pfade |
| **B** | nach der Pilotabnahme in ein Abnahmemodul auslagern; Golden-Tests laufen weiter | einfacherer Kern; Abgleich mit Mappen bleibt möglich |
| C | entfernen | kein Abgleich mehr mit alten Mappen, nein |

**Empfehlung B** (K9), Zeitpunkt nach dem Pilot (OFFENE-PUNKTE 4).

## 6. Fahrplan (Vorschlag)

| Schritt | Inhalt | warum jetzt |
|---|---|---|
| 1 | K1 Risikosatz aus der Simulation, K3 Anlauf als Jahresnäherung | nutzt Vorhandenes, sichtbarer Gewinn im Pilot |
| 2 | K2 Saisonprofile | größter fachlicher Abstand zur Mappe, ohne den Kern umzubauen |
| 3 | K4 Prozesszeiten, K5 Kapazitätsstufen | macht Szenarien und Simulation zu echten Treibermodellen; braucht die Partnerwerkzeuge |
| 4 | K7 Nachkalkulation, danach K6 Zuschlagschance | braucht Ist-Daten und Historie, schließt den Kreis |
| 5 | K8 CO₂, K9 Excel-Modus auslagern | nach Bedarf der Ausschreibungen bzw. nach der Abnahme |
