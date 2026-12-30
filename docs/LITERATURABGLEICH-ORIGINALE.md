# Literaturabgleich an den Originalen

Stand: 29.12.2026 · Grundlage: Kalkulation auf `main`, Stand `9fe40c9` · Dieser Bericht ändert weder Code noch Vorgabewerte noch Entscheidungen. Alle Vorschläge sind Vorlagen für eine Entscheidung.

Neun Fachquellen zu Kostenrechnung, Controlling, Vergütung und Vertrag liegen im Volltext vor. Dieser Bericht sagt, was sie für die Kalkulation bestätigen, wo die Kalkulation von der Lehre abweicht und was neu vorgeschlagen wird. Alle Fundstellen stehen in `LITERATURABGLEICH-ORIGINALE-ANHANG.md`. Nummern wie „Nr. 6“ meinen `ENTSCHEIDUNGEN.md`, K5 bis K7 und M9 meinen `WERTUNG-RECHENKERN.md`.

## 1. Ergebnis

1. **110 Fundstellen, alle von einem zweiten Leser geprüft:** 84 bestätigt, 26 mit Berichtigung bestätigt, keine falsch. Zwei Risiken, die ein Leser den Quellen zuschrieb, sind dort nicht belegt und gestrichen (Abschnitt 7).
2. **Der Aufbau der Kalkulation deckt sich mit der Lehre.** Preisbausteine mit Treibern sind eine Prozesskostenrechnung; die Trennung in fix und variabel, der Wertverzehr von Investitionen und der Zins auf gebundenes Kapital stehen so in den Quellen.
3. **Die Zuschläge im Hundert sind eine dokumentierte Festlegung, kein Fehler.** Das Lehrbuch rechnet Verwaltung und Vertrieb als Aufschlag auf die Herstellkosten, nennt aber selbst Prozentsätze vom Umsatz als üblichen Schlüssel. Der Begriff „Selbstkosten“ ist in der Kalkulation enger als im Lehrbuch: ohne Umlagen für Verwaltung und Vertrieb.
4. **Die Nachkalkulation fehlt, und die Quellen beschreiben ihre Form.** Gleiches Schema wie im Angebot, Ist neben Soll, Abweichung getrennt nach Menge und Satz, auch für den Umsatz. Das Handbuch rät, in Stufen einzuführen und mit den Mengen zu beginnen. Das passt zu K7.
5. **Bonus und Malus stehen im Konzept, aber nicht im Rechenkern.** Die Quellen zeigen sie nur als Beispiel, ohne Höhe und Messgrößen.
6. **Die Risikobewertung behandelt Kostenerstattung wie einen Festpreis.** Die Schnellwahl „Kosten + Handling“ setzt den Risikosatz auf null, aber Tornado und Simulation rechnen für diesen Kostenblock weiter ein Kostenrisiko. Das hat der Gegenleser am Code gefunden.
7. **Keine Quelle liefert Zahlen für die Vorgabewerte.** Zuschlagssätze, Risikozuschlag, Marge, Auslastung, Anlauf, Krankheitstage und Risikospannen bleiben eigene Werte. Auch eine Formel für Preisgleitung, Regeln für Mindestmengen und Staffeln und ein Verfahren der Investitionsrechnung stehen in keinem der Texte.

## 2. Vorgehen und Aussagekraft

Je Quellengruppe hat ein Leser den Text gegen Code und Dokumentation gelesen und jede Fundstelle eingestuft: **B** = Beleg für etwas, das die Kalkulation schon tut; **K** = Berichtigung an einem Text; **N** = neu; **–** = die Quelle taugt hier nicht. Ein zweiter Leser hat jede Fundstelle unabhängig an Quelle und Code nachgeprüft.

| Art | Fundstellen | bestätigt | mit Berichtigung | falsch |
|---|---|---|---|---|
| B Beleg | 44 | 40 | 4 | 0 |
| K Berichtigung | 1 | 0 | 1 | 0 |
| N neu | 57 | 36 | 21 | 0 |
| – Quelle taugt nicht | 8 | 8 | 0 | 0 |
| Summe | 110 | 84 | 26 | 0 |

| Kürzel | Quelle | Ausgabe | Gelesen | Fundstellen |
|---|---|---|---|---|
| S | Schönsleben, Integrales Logistikmanagement, Kapitel 15 „Vor- und Nachkalkulation und Prozesskostenrechnung“ | Springer 2011; Auflage im Auszug nicht genannt | vollständig | 15 |
| B | Becker, Prozesse in Produktion und Supply Chain optimieren, Kapitel 8 | im Auszug nicht genannt | vollständig | 8 |
| G | Gleißner/Femerling, Logistik, Kapitel 9 „Logistikcontrolling“ | im Auszug nicht genannt | vollständig | 10 |
| H | Arnold u. a. (Hrsg.), Handbuch Logistik, Kapitel D 6 „Logistik-Controlling“ | 3. Auflage 2008 | gezielt; Rest vom Gegenleser durchgesehen | 16 |
| SE | Seeck, Erfolgsfaktor Logistik, Kapitel 12 „Dienstleistereinsatz“ | im Auszug nicht genannt | vollständig | 14 |
| B9-K | Handbuch Logistik, Kapitel B 9 „Logistikdienstleistungen“ | 3. Auflage 2008 | vollständig | 16 |
| D3 | Handbuch Logistik, Kapitel D 3 „Märkte für logistische Leistungen“ | 3. Auflage 2008 | gezielt | 9 |
| GF | Gleißner/Femerling, Logistik, Kapitel 4 | im Auszug nicht genannt | gezielt | 6 |
| KL | Klug, Logistikmanagement in der Automobilindustrie, Kapitel 6 bis 11 | 1. Auflage 2010 | nur Stellen zur Kalkulation | 16 |

Was die Aussagekraft begrenzt:

- **Sicht des Auftraggebers.** Fast alle Quellen schreiben für Industrie und Handel, nicht für den Dienstleister. Gleißner/Femerling schließen das Controlling für Logistikdienstleister ausdrücklich aus (S. 244). Die Vorschläge sind deshalb Übertragungen.
- **Alter.** Die Quellen sind von 2008 bis 2011. Marktzahlen daraus taugen nur als Größenordnung.
- **Bilder fehlen.** Die Textfassungen enthalten keine Abbildungen. Zwei Aufteilungen aus Kapitel D 3 stammen nur aus Bildresten und sind nicht als Wert geführt.
- **Näher liegende Quellen liegen nicht vor.** Die Literaturlisten nennen zwei Bücher, die den Dienstleister unmittelbar meinen: Schneider (2004), Controlling für Logistikdienstleister, und Krupp (2006), Benchmarking als Controlling-Instrument für die Kontraktlogistik.

## 3. Was die Originale bestätigen

| Gegenstand in der Kalkulation | Beleg | Einschränkung |
|---|---|---|
| Kostenposition → Verteilschlüssel mit Treiber → Kosten je Preisbaustein (KONZEPT 5.1) | S: S. 798–802; B: S. 213–215; H: S. 1091–1092 | – |
| Wenige Treiber; eine Abrechnungseinheit je Preisbaustein | B: S. 214; H: S. 1091 | – |
| Fix ist, was in der betrachteten Zeit nicht von der Menge abhängt; fix gilt nur über einen begrenzten Zeitraum | S: S. 780; H: S. 1092 | – |
| Kosten eines Lagers sind überwiegend fixe Bereitschaftskosten | G: S. 262 | Sicht des Verladers |
| Umlagen für Hauptverwaltung, Geschäftsbereich und Niederlassung als Satz | S: S. 778 (Prozentsätze vom Umsatz als üblicher Schlüssel); B: S. 209, 213 | das Lehrschema selbst rechnet auf die Kosten (S: S. 785) |
| Schnellwahl „Kosten + Handling“ für Durchlaufposten | S: S. 783 (fixe Kosten der Fremdvergabe als Prozentsatz auf die Rechnungssumme) | sagt auch, was der Satz decken soll: Fracht, Annahme, Kontrolle, Verwaltung der Vergabe |
| Wertverzehr von Investitionen über die Nutzungsdauer; Zins auf gebundenes Kapital | S: S. 780; H: S. 1087; G: S. 248 | – |
| Zins als Pflichtfeld ohne Startwert | H: S. 1054–1055 (4 % bis 20 % jeweils begründbar) | dort für die Logistikkosten eines Industrieunternehmens |
| Preis je Leistung statt je Ablauf; Mengengerüst und Preisblatt des Kunden als Grundlage | SE: S. 160, 165; B9-K: S. 602 | – |
| Zielvorgaben des Kunden und Rückrechnung zum Budget | H: S. 1073–1074 (Zielkosten = Marktpreis − Zielrendite) | – |
| Abruf-Stundensatz auf Teilkosten; Walkaway | H: S. 1087 (Kosten nach der Entscheidung bemessen, die sie auslöst) | – |
| Volle Abschreibung kundeneigener Technik im Vertrag (`verwertung: 'keine'`) | KL: S. 311, 320 (Verträge über einen Modellzyklus von etwa fünf bis sieben Jahren) | Automobilindustrie |
| Simulation statt pauschalem Zuschlag | KL: S. 157 | dort für den Behälterbedarf |
| Schwelle für „gleich verteilt“; keine Nachkalkulation auf kleinster Ebene | S: S. 783, 802, 809 (je genauer verteilt wird, desto teurer die Kostenrechnung) | – |
| Plan-Ergebnisrechnung mit Erlös- und Erfolgsrechnung | H: S. 1088 (für Logistikunternehmen sind Leistungs-, Kosten-, Erlös- und Erfolgsrechnung nötig) | eine der wenigen Stellen, die den Dienstleister meint |

## 4. Abweichungen von der Lehre

Hier weicht die Kalkulation vom Lehrbuch ab. Beides sind Festlegungen, keine Fehler; zu tun ist nur etwas an den Texten.

| Nr | Lehrbuch | Kalkulation | Vorschlag |
|---|---|---|---|
| S1 | Herstellkosten + Verwaltung und Vertrieb als Prozentsatz darauf = Selbstkosten; Preis = Selbstkosten + Gewinn (S. 782–786) | Umsatz = Kosten ÷ (1 − Gewinn − Risiko − Umlagen), Sätze als Anteil am Umsatz (`zuschlag()`; Nr. 6, 25, 39). „Selbstkosten“ = Kosten der Kostenpositionen ohne die drei Umlagen. | Im Erklärtext und in KONZEPT 5.1 klarstellen: „Selbstkosten des Projekts, ohne Umlagen für Verwaltung und Vertrieb“. Neu: neben jedem Satz den gleichwertigen Aufschlag auf die Kosten zeigen. Aufschlag = Satz ÷ (1 − Summe der Sätze); mit Verhandlungsaufschlag v zusätzlich ÷ (1 − v). |
| S2 | Zuschlagssatz = Fixkosten der abgelaufenen Periode ÷ Bezugsgröße derselben Periode (S. 782–785) | Umlagesätze je Gesellschaft als Stammdaten; Nr. 72 teilt durch den geplanten Umsatz der Niederlassung | In der Stammdaten-Datei je Satz die Herleitung mitführen (Betrag, Bezugsgröße, Stand). Hilft OFFENE-PUNKTE 1. |

Rechenbeispiel zu S1: Kosten 100, Satz 10 %. Im Hundert ergibt das 100 ÷ 0,9 = 111,11; als Aufschlag auf die Kosten 110,00. Der gleichwertige Aufschlag ist 11,1 %.

## 5. Vorschläge

### Paket A: Erklärtexte und Pflege

Umgesetzt am 30.12.2026: S1 (nur die Klarstellung des Begriffs), S10 (als Vorschlag in OFFENE-PUNKTE.md, Abschnitte 1 und 6), S13, SE3, S3 (nur der Vermerk), B9-K16, KL8, KL14. Offen: D3-4, weil es in der Oberfläche und in der Abgabe keine Stelle für Annahmen oder Hinweise zum Angebot gibt; aus S1 die Anzeige des gleichwertigen Aufschlags, nicht beauftragt.

Umgesetzt am 30.12.2026 mit ENTSCHEIDUNGEN Nr. 102 bis 106: S3 (Einsatzstunden der Geräte), S9 (Unterdeckung aller fixen Kosten), H15 (Fremdanteil), B9-K13 (Preise gelten bis); G6, H12 zum Teil (Einheiten je FTE).

Klein, ohne Änderung an einem Rechenweg.

| Nr | Aussage der Quelle | Vorschlag | Urteil |
|---|---|---|---|
| S10 | Standardsätze werden zum Ende der Budgetperiode neu festgelegt und bleiben in der Periode möglichst unverändert (S. 778–779). | Regel für OFFENE-PUNKTE 1 und 6: Neufestlegung jährlich, dazwischen nur bei starker Abweichung. Werte der Grobkalkulation erst ab mehreren Fällen „Richtwert“ nennen, davor „Einzelfall“. | bestätigt |
| S13 | Eine gute Prozessgröße hängt eng mit den Kosten zusammen und wird im Betrieb gezählt (S. 801–802). | Erklärtext beim Anlegen eines Preisbausteins; Leistungen mit sehr ungleichem Aufwand je Einheit trennen. | bestätigt |
| SE3 | Beispiel: Die ganze Beschaffungslogistik eines Herstellers von Flugzeugmotoren wird je fertigem Motor vergütet (S. 161). | Erklärtext am Preisbaustein: Wer je Erzeugnis des Kunden abrechnet, trägt auch Änderungen im Teilemix; Fixanteil und Kipppunkt ansehen. | bestätigt |
| S3 | Kostensatz je Kapazitätsplatz aus Kosten ÷ geplanter Belastung (S. 779, 784). | Bei `ffzAuslastung` vermerken, dass die geplante Belastung gemeint ist. Die Übergabe aus dem Prozesszeitentool liefert Einsatzstunden je Gerät (`uebernahme.js` Zeile 55); diese statt des Pauschalwerts 0,4 nehmen. | bestätigt |
| B9-K16 | Wirtschaftlich arbeiten Dienstleister, die Anlagen für mehrere Kunden nutzen (S. 605). | Erklärtext bei `verwertung`: „weiter“ nur, wenn das Gerät ohne Umbau bei einem anderen Kunden einsetzbar ist. | bestätigt |
| KL8 | Ein Standort beim Hersteller bekommt dessen Schwankungen unmittelbar, ohne Ausgleich durch andere Kunden (S. 320). | Erklärtext zur Mengenspanne: bei nur einem Kunden aus dessen Abrufverhalten begründen, nicht beim Vorschlag ±10 % belassen. | bestätigt |
| KL14 | Transport- und Handhabungskosten über die Laufzeit können ein Vielfaches der Behälterinvestition ausmachen (S. 162). | Bei Preisen je Teil oder je Fahrzeug den Füllgrad (Teile je Behälter) als Annahme im Angebot nennen. | bestätigt |
| D3-4 | Logistische Leistung ist nicht lagerbar und braucht die Mitwirkung des Kunden (S. 965–966). | Im Angebot eine Liste „Annahmen zur Mitwirkung des Kunden“ (Anlieferfenster, Datenqualität, Abrufvorlauf); Abweichungen sind Grund für Nachträge. | bestätigt |

### Paket B: Fixe Kosten, Mengen und Preisuntergrenze

| Nr | Aussage der Quelle | Vorschlag | Aufwand | Urteil |
|---|---|---|---|---|
| S6, D3-5 | Variable Kosten sind die kurzfristige, volle Kosten die mittelfristige Preisuntergrenze (S: S. 781, 786). Wo Fixkosten hoch sind, wandern Preise zu den Grenzkosten (H D 3: S. 967). | Je Preisbaustein drei Marken zeigen: variable Selbstkosten je Einheit, volle Selbstkosten je Einheit, Walkaway; dazu den Deckungsbeitrag. Der variable Preisanteil wird schon gezeigt; es fehlen die Marke und der Deckungsbeitrag. Erklärtext an der Freigabe: Ein Preis zwischen variablen und vollen Kosten ist nur für Zusatzmengen auf vorhandener Kapazität zu begründen. | klein | mit Berichtigung |
| S9 | Der Fixkostensatz beruht auf einer vorhergesagten Menge; weicht sie ab, entsteht eine Abweichung aus Über- oder Unterlast (S. 794). | Die Unterdeckung bei 90, 80 und 70 % der Menge auch für alle fixen Kosten in mengenabhängigen Preisen zeigen, nicht nur für umgelegte einmalige Kosten. Rechnen über die Szenariorechnung des Kerns, weil Personal in ganzen Stufen folgt. Das ändert die Festlegung Nr. 71. | klein | mit Berichtigung |
| B2 | Mengenneutrale Kosten werden getrennt gehalten und ausgewiesen (S. 214, dort für interne Kostensätze). | Hinweis in „Zu prüfen“, wenn ein mengenabhängiger Preisbaustein einen hohen Anteil fixer Kosten trägt, mit Verweis auf Grundpreis oder Monatspauschale. Die Schwelle ist festzulegen; keine Quelle nennt eine. | klein | mit Berichtigung |
| H4 | Logistikkosten sind stark vom Menschen bestimmt; variable Kosten folgen der Beschäftigung nicht unmittelbar und nicht streng (S. 1055). | Hinweis an Mengenszenario, Bandpreisen und Preis-Mengen-Kurve. Heute folgt eigenes Personal der Menge im selben Jahr, in ganzen Stufen und nicht unter die Mindestbesetzung. Eine Eingabe „Anpassungsfrist“ wäre ein zweiter Schritt; die Quelle nennt weder Frist noch Verzögerung. | klein; Eingabe mittel | mit Berichtigung |
| G1 | Lagerkapazität (Halle, Ausstattung) verhält sich sprungfix (S. 248). | Stufe für Miet- und Leasingpositionen vorbelegen; heute folgen sie in der Vorbelegung stetig. Stützt K5. | mittel | mit Berichtigung |
| S11 | Zuschläge auf direkte Kosten belasten einfache Leistungen zu stark und aufwendige zu schwach (S. 796–798). | Hinweis in „Zu prüfen“, wenn ein großer Teil der Selbstkosten eines Preisbausteins über die Schlüssel `personal` oder `kosten` kommt. Schwelle festlegen. | mittel | bestätigt |
| B9-K4 | Systemdienstleister arbeiten mit Laufzeiten von 3 bis 10 Jahren (S. 586); Kontraktlogistik üblich ab 3 Jahren, vor allem bei eigener Investition (GF: S. 85). | Hinweis in „Zu prüfen“, wenn die Laufzeit unter 3 Jahren liegt und zugleich Investitionen ohne Weiterverwendung oder umgelegte Einmalkosten im Preis stehen. | klein | mit Berichtigung |
| G4 | Eine Pauschale je Bestellung ist verbreitet, trifft aber den Aufwand schlecht; Treiber ist die Zahl der bewegten Einheiten (S. 260–261). | Bei Preisbausteinen je Auftrag oder Sendung die Auftragsstruktur als Risikoparameter führen. Die Annahme selbst gehört in das Prozesszeitentool. | mittel | bestätigt |

### Paket C: Nachkalkulation in Stufen

Die Quellen stützen K7 und geben die Form vor. Empfohlen ist der Schnitt nach H11.

| Nr | Aussage der Quelle | Vorschlag | Aufwand | Urteil |
|---|---|---|---|---|
| H11 | In Stufen einführen: erst eine Ist-Leistungsrechnung, später Plan und Ist verbunden; zu aufwendige Systeme scheitern (S. 1086, 1091). | K7 schneiden: Stufe 1 Istmengen je Preisbaustein und Monat gegen Planmengen; Stufe 2 Ist-Stunden; Stufe 3 Ist-Kosten je Kostenart. | Stufe 1 mittel | bestätigt |
| S15 | Belegt man die Kostenarten mit Budgets, die zu den erwarteten Erlösen passen, zeigt der laufende Vergleich das erwartete Ergebnis (S. 792–793). | Kleinster Schritt ohne Ist-Import: Plan-Ergebnisrechnung des eingefrorenen Vertragsstands je Kostenart und Jahr, besser je Monat, als Budget ausgeben. | mittel | mit Berichtigung |
| S7 | Die Nachkalkulation nutzt dasselbe Schema wie die Vorkalkulation, mit Ist-Spalten neben den Soll-Spalten (S. 776, 790–793). | Ist-Spalten an der Kostentabelle des Vertragsstands, gleiche Gliederung und Verteilregeln wie im Angebot. „Monatlich“ nennt das Handbuch (S. 1062), nicht Schönsleben. | groß | bestätigt |
| S8 | Abweichungen über einer Schwelle werden nach Ursachen zerlegt: Menge und Kostensatz (S. 793–794). | So anlegen, dass je Risikoparameter eine Abweichung entsteht: Menge, Leistung (Ist-Stunden ÷ Soll-Stunden bei Ist-Menge), Preis. Daraus die Spannen mit Quelle `nachkalkulation`. | groß | bestätigt |
| H9 | Muster eines Kostenstellenberichts: Bezugsgröße in Plan und Ist, je Kostenart Ist, Plan und Abweichung, getrennt variabel und fix (S. 1056). | Bericht je Preisbaustein und Monat in dieser Form. Für die Trennung nach Menge und Satz braucht es zusätzlich die Sollkosten bei Istmenge. | groß | bestätigt |
| H10 | Erlösplan = Absatzmenge × Planpreis; Kontrolle nach Erlösträger, Menge und Preis (S. 1077, 1082). | Umsatzabweichung je Preisbaustein in Mengenanteil und Preisanteil zerlegen (Staffel, Mindestmenge, Preisgleitung). | groß | bestätigt |
| H13 | Kontrolle hat zwei Teile: Gelten die Annahmen noch, und läuft die Umsetzung nach Plan (S. 1070–1071). | Liste der Annahmen des Vertragsstands mit Spalte „Ist“ (Krankheitstage, Anlaufdauer, Menge, Tarif, Inflation). Daraus entstehen Belege für Vorgabewerte und Spannen. | mittel | mit Berichtigung |

### Paket D: Vergütung, Vertrag und Risiko

| Nr | Aussage der Quelle | Vorschlag | Aufwand | Urteil |
|---|---|---|---|---|
| – | Bei Kostenerstattung trägt der Auftraggeber die Kosten (SE: S. 161). | Vom Gegenleser am Code gefunden: Die Risikobewertung rechnet den Umsatz immer als Angebotspreis × Menge (`risiko.js`, `lauf`). Ein Block mit „Kosten + Handling“ trägt in Tornado und Simulation weiter Kostenrisiko. Prüfen und entscheiden, ob das gewollt ist. | offen | – |
| SE4 | In einem Beispiel wird die Vergütung je Leistungseinheit durch Bonus und Malus ergänzt (S. 161). Klug nennt ein Strafpunktesystem für Behältervorgaben (S. 349). | Bonus-Malus-Regel als eigene Angabe am Angebot: Messgröße, Zielwert, Betrag je Stufe, Höchstbetrag je Jahr. In der Risikobewertung Erwartungswert und schlechtester Fall. Steht heute nur im Konzept (5.2, 5.3). | mittel | mit Berichtigung |
| SE13 | Die Erfolgsprüfung des Auftraggebers beginnt erst nach einer Karenzzeit (S. 166). | Im Angebot ansprechen: Kennzahlen und Malus erst nach dem Anlauf. Eigene Folgerung, nicht aus der Quelle. | klein | mit Berichtigung |
| KL5 | Vom Lieferanten verursachte Mehrkosten einer Notversorgung werden in der Regel voll weiterverrechnet (S. 332). | Ereignis-Vorlage „Fehler mit Folgekosten beim Kunden“ mit Eintrittswahrscheinlichkeit und Betrag bis zur Haftungsgrenze; Prüfpunkt in der Freigabe: Haftungsgrenze vereinbart? Die Quelle meint den Lieferanten; die Übertragung auf den Dienstleister ist unsicher. | mittel | mit Berichtigung |
| KL2 | In einem Großversuch verschwinden im Durchschnitt 5 % der Spezialgestelle je Jahr (S. 356). | Wenn der Dienstleister Behälter stellt oder für den Bestand haftet: Position „Ersatz für Schwund“ = Bestand × Schwundsatz × Wiederbeschaffungspreis. Der Satz ist Eingabe mit Herkunft; 5 % ist ein Einzelfall. | klein | bestätigt |
| KL1 | Nutzungsentgelt für Behälter über Mietpreise je Tag, nach freien Tagen (S. 351). | Vorlage „Behältermiete“ als Hinweis: Preisbaustein je Behältertag. | mittel | bestätigt |
| KL4, KL11 | Mehrkosten aus Ausweichverpackung und aus verletzter Reihenfolge sollen dem Verursacher zugerechnet werden (S. 166, 347–348, 396). | Vorlage mit üblichen Abrufpositionen: Umpacken, Sortierprüfung, Sonderfahrt, Umsequenzierung; je Vorgang ausgewiesen, damit der Kunde weiterbelasten kann. | klein | bestätigt |
| KL3 | Im Industriepark wird teils erst bezahlt, wenn das fertige Fahrzeug das Werk verlässt (S. 312). | Für OFFENE-PUNKTE 2: je Preisbaustein eine Verzögerung zwischen Leistung und Abrechnung in Tagen. Heute gilt ein Zahlungsziel für das ganze Angebot. | mittel | bestätigt |
| KL12 | Der Vorlauf hat einen festen Kostenanteil je Anfahrt, unabhängig von der Lademenge (S. 349–350). | Neben der Berechnungsart je Kilometer eine „je Fahrt“ anbieten, die die Fahrten aus der Übergabe nimmt. | mittel | bestätigt |
| KL10 | Ein Dienstleister, der mehrere Kunden von einem Standort bedient, gleicht Schwankungen aus (S. 232–233, 304). | Bei Geräten und Overhead ein Feld „Anteil für diesen Vertrag“ mit Begründung; dazu ein Ereignis „anderer Nutzer fällt weg“. | mittel | bestätigt |
| B9-K1 | Auftraggeber bemängeln, dass Einsparungen aus Rationalisierung und Mengenwachstum nicht weitergegeben werden (S. 582). | Den Produktivitätsabschlag je Jahr auch bei der eigenen Gleitklausel zulassen und an die bewertete Wirkung der Maßnahmen binden. | mittel | bestätigt |
| B9-K15 | Auftraggeber vergeben oft nur Teile; die Aufteilung auf Dienstleister ist Teil der Vergabestrategie (S. 602–604). | Variante „nur Los X“ als Vorlage: Preis je Los bei Einzelvergabe neben dem Preis bei Gesamtvergabe. | mittel | bestätigt |
| D3-9 | Im Ladungsverkehr wechseln Knappheit und Preisverfall (S. 962, 964). | Den Risikoparameter `block.fremd` von selbst in den Vorschlag aufnehmen, sobald der Block `fremd` Positionen hat. | klein | bestätigt |

### Paket E: Kennzahlen und Darstellung des Angebots

| Nr | Aussage der Quelle | Vorschlag | Aufwand | Urteil |
|---|---|---|---|---|
| G6, H12 | Kennzahlen nach Struktur, Produktivität, Wirtschaftlichkeit und Qualität (G: S. 252–254); für ein Lager nach Potenzial, Prozess und Ergebnis (H: S. 1057). | Kennzahlenblock zur Plan-Ergebnisrechnung je Jahr aus vorhandenen Plandaten: Leistungseinheiten je FTE, Kosten je Leistungseinheit, Flächenkosten je m², Personalanteil. Wo er gezeigt wird (Kalkulation oder Leitstand), ist nach Nr. 54 zu klären. | mittel | bestätigt |
| H15 | Das Verhältnis eigener zu fremd bezogener Leistung ist eine Führungsgröße (S. 1091–1092). | Fremdleistung in der Plan-Ergebnisrechnung als eigene Zeile; Fremdanteil als Kennzahl. | klein | bestätigt |
| D3-3 | Umsatz ist kein gültiges Maß für die Größe eines Dienstleisters, wenn viel zugekauft wird (S. 964). | „Umsatz je FTE“ zusätzlich ohne die Blöcke `fremd` und `fremdpersonal` rechnen. | klein | bestätigt |
| SE1 | Der Lohnabstand zum Industrietarif wird nach Erfahrung des Verfassers oft durch Gemeinkosten und Gewinn des Dienstleisters aufgezehrt (S. 159). | Zeile „Umlagen + Risiko + Gewinn in Euro je Jahr“ neben dem Budget des Kunden. Die Rückrechnung zum Budget gibt es schon. | klein | mit Berichtigung |
| SE7 | Der billigste Bieter ist selten der günstigste; ein Angebot weit unter den anderen zeigte ein Missverständnis der Aufgabe (S. 162–163). | Hinweis in „Zu prüfen“, wenn der Laufzeitumsatz weit unter Budget oder bekanntem Wettbewerbspreis liegt. Den Hinweis gegen frühere Angebote gibt es schon. | klein | mit Berichtigung |
| B9-K10 | Der Auftraggeber vergleicht Angebote nach Investition, Betriebskosten und Preis je Leistungseinheit (S. 601–602). | In der Abgabe eine Seite „Vergleichswerte“, gegliedert wie das Preisblatt. Kein neuer Rechenweg. | klein | bestätigt |
| B9-K13 | Eine Ausschreibung dauert etwa 10 bis 12 Wochen bei einfachen Leistungen unter 5 Mio. € je Jahr, sonst mindestens 20 bis 30 Wochen (S. 602). | Am eingefrorenen Stand ein Datum „Preise gelten bis“. Das Alter der Werte wird schon geprüft. | klein | mit Berichtigung |
| B9-K7 | Der Systemdienstleister muss Einzelleistungen günstiger einkaufen als der Kunde (S. 586). | Die Summe der Zuschläge im Block `fremd` zusätzlich als Aufschlag auf die Kosten zeigen. | klein | mit Berichtigung |
| SE11, D3-1 | Die eigene Logistik des Auftraggebers soll mitbieten (SE: S. 166); Verlader erbringen mehr als die Hälfte des Logistikvolumens selbst (D 3: S. 950, Stand 2004/5). | In der Auswahl der Wettbewerber einen festen Eintrag „Eigenleistung des Kunden“. | klein | bestätigt |
| D3-8, SE12 | Kontraktlogistik wird über Beziehungen und Empfehlungen verkauft (D 3: S. 966, 968); der Preis entscheidet erst unter den Bietern, die die Qualitätsprüfung bestehen (SE: S. 166). | Für K6: je Angebot die Merkmale „Bestandskunde oder Empfehlung“ und „ausgeschlossen aus anderen Gründen“ erfassen. | klein | bestätigt |
| B6 | Gesamtkosten einer Investition, getrennt nach einmalig und wiederkehrend (S. 211). | Je Gerät Kauf und Leasing über die Vertragslaufzeit nebeneinander zeigen. Eigene Folgerung des Lesers. | mittel | mit Berichtigung |
| B7 | Aus Einsparung und Einführungsaufwand folgt der Effekt einer Maßnahme (S. 209, 217). | Je Maßnahme die Zeit bis zum Rückfluss der Einmalkosten und den Saldo über die Restlaufzeit zeigen. | klein | bestätigt |
| G7 | Kapitalrendite = Umsatzrentabilität × Kapitalumschlag (S. 258–259). | Nachrichtliche Kennzahl: EBITA ÷ mittleres gebundenes Kapital, ohne Wirkung auf den Preis. | klein | bestätigt |
| B9-K12 | Ein zugeschnittenes System bringt dem Kunden auch Kosten für Steuerung und Kontrolle (S. 602). | Hinweis für den Angebotstext: Leistungen nennen, die dem Kunden diesen Aufwand nehmen (Berichte, geprüfte Abrechnung). | klein | bestätigt |

## 6. Zahlen aus den Quellen

Keine dieser Zahlen ist ein Vorgabewert. Alle stammen aus den Jahren bis 2010.

| Größe | Wert | Quelle | Verwendbar als |
|---|---|---|---|
| Vertragslaufzeit Systemdienstleister | 3 bis 10 Jahre | B9-K: S. 586 | Größenordnung für einen Prüfhinweis |
| Vertragslaufzeit Kontraktlogistik | 3 Jahre und länger | GF: S. 85 | wie oben |
| Miet- und Lieferverträge im Industriepark | ein Modellzyklus, etwa 5 bis 7 Jahre | KL: S. 311 | Automobilindustrie |
| Dauer einer Ausschreibung | 10 bis 12 Wochen (einfach, unter 5 Mio. € je Jahr); mindestens 20 bis 30 Wochen darüber | B9-K: S. 602 | Dauer beim Auftraggeber, nicht Frist für den Bieter |
| Zins auf gebundenes Kapital | 4 % bis 20 % jeweils begründbar | H: S. 1054–1055 | Beleg dafür, dass es keinen Normwert gibt |
| Schwund von Spezialbehältern | 5 % je Jahr | KL: S. 356 | Einzelfall eines Herstellers |
| Üblicher fester Zuschlag auf den Behälterbedarf | 30 % | KL: S. 157 | Beispiel; Klug rät zur Simulation |
| Fixkostenanteil im Standard-Paketgeschäft | 80 % und mehr | D3: S. 967 | Netzgeschäft, nicht Kontraktlogistik |
| Logistikvolumen Deutschland | 170 Mrd. €, davon rund 79 Mrd. € bei Dienstleistern | D3: S. 950–951, Stand 2004/5 | veraltet |

## 7. Gestrichen oder zurückgestuft

| Nr | Was der Leser vorschlug | Warum |
|---|---|---|
| SE5 | Fester Gewinnbetrag als zweite Variante bei offener Kalkulation | Auslegung des Lesers. Seeck kritisiert den prozentualen Gewinn auf offen gelegte Kosten als Fehlanreiz, schlägt aber nichts vor. „Open Book“ ist in der Kalkulation ein Kostenausweis, keine Vergütungsform. Bleibt als Rückfrage 4. |
| KL16 | Mietbindung über das Vertragsende hinaus als Risiko | Durch die Quelle nicht belegt; Klug (S. 311) sagt eher das Gegenteil. Nur nach Rückfrage 6. |
| KL9 | Fluktuation als Risikoparameter | Die Quelle nennt Lohnniveau und Lohnangleichung am Standort des Herstellers (S. 320–321), nicht Fluktuation. Übrig bleibt ein Hinweis auf Zulage und Tarifspanne. |
| S1 | Zuschläge im Hundert als Abweichung, die zu berichtigen wäre | Dokumentierte Festlegung (Nr. 6, 25, 39). Es bleibt die Klarstellung des Begriffs. |
| H4 | „Mengenänderungen wirken sofort; die Quelle nennt eine Verzögerung“ | Die Quelle nennt weder Frist noch Verzögerung. Das Szenario rechnet je Jahr, in Stufen, mit Mindestbesetzung. |
| B2 | „Fixe Kosten gehören nicht in den Satz je Einheit“ als Abweichung | Becker meint interne Kostensätze. Eine Abweichung ist nicht belegbar. |
| D3-1 | Aufteilung eigen und fremd je Marktsegment | Stammt nur aus Bildresten. |
| SE1, SE7, B9-K4, B9-K13, D3-5 | „fehlt“ | Ein Gegenstück gibt es schon; es bleibt jeweils nur der kleine Rest (Paket B und E). |

## 8. Was die Quellen nicht hergeben

- Zuschlagssätze für Verwaltung, Vertrieb, Risiko und Gewinn in Zahlen; eine Marge der Kontraktlogistik
- Auslastung, Anlaufkurve, Krankheitstage, Risikospannen
- eine Formel für Preisgleitung; Regeln für Mindestmengen und Staffeln
- Restwert, Übernahme bei Vertragsende, Personalübergang
- ein Verfahren der Investitionsrechnung (Kapitalwert, Amortisation)
- eine Vergleichsrechnung Eigenleistung gegen Fremdvergabe
- Höhe und Messgrößen für Bonus und Malus
- eine Schwelle, ab der ein Fixanteil im Stückpreis zu hoch ist

## 9. Rückfragen

1. **Nachkalkulation:** Soll K7 in den drei Stufen aus Paket C geschnitten werden, beginnend mit den Istmengen je Preisbaustein? Woher kämen die Istmengen?
2. **Kostenerstattung in der Risikobewertung:** Soll ein Block mit „Kosten + Handling“ in Tornado und Simulation ohne Kostenrisiko gerechnet werden?
3. **Bonus und Malus:** Kommen sie in Verträgen vor, und in welcher Form (Kennzahl, Stufen, Höchstbetrag)?
4. **Offene Kalkulation:** Gibt es Verträge mit Abrechnung nach Ist-Kosten? Wäre dort ein fester Gewinnbetrag statt eines Satzes ein Thema?
5. **Unterdeckung bei Mindermenge:** Soll sie für alle fixen Kosten gezeigt werden? Das ändert die Festlegung Nr. 71.
6. **Mietbindung:** Kommen Mietverträge vor, die über das Vertragsende hinaus binden?
7. **Behälter:** Stellt der Dienstleister in Projekten Behälter oder haftet er für den Bestand? Nur dann lohnen Miete und Schwund.
8. **Kennzahlenblock:** Gehört er in die Kalkulation oder in den Leitstand?
9. **Weitere Quellen:** Lassen sich Schneider (2004) und Krupp (2006) beschaffen? Sie meinen den Dienstleister unmittelbar.
10. **Reihenfolge:** Empfehlung: zuerst die Klarstellung „Selbstkosten“ und Paket A, dann die Frage zur Kostenerstattung, dann die Marken aus Paket B und Stufe 1 der Nachkalkulation.

## 10. Nebenbefunde für andere Werkzeuge

- **Prozesszeitentool:** Die Annahme zur Auftragsstruktur (Positionen je Auftrag, Anteil ganzer Paletten) bestimmt die Zeit je Einheit und gehört dorthin (G4). Mengen und Stunden für den Kennzahlenblock liegen dort führend.
- **Lagerplaner:** Lagerkapazität verhält sich sprungfix (G1); die jährliche Regalinspektion ist eine laufende Leistung (siehe Lagerplaner, `docs/LITERATURABGLEICH-ORIGINALE.md`).
- **Prozessmodell:** Tätigkeiten für Umpacken, Sortierprüfung und Umsequenzierung als Abrufpositionen (KL4, KL11) sollten dieselben Bezeichnungen tragen wie im Modell.
