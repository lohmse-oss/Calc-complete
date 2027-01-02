# Gemeinsame Oberflächenregeln der Werkzeuge

Gilt für Prozesszeitentool 3, Kalkulation, Lagerplaner und Leitstand. Führend ist die Fassung im Repository Prozessplaner; die anderen
Repositories führen sie als unveränderte Kopie. Änderungen nur dort, danach verteilen:
`node tools/oberflaeche.js --schreiben <Ordner der anderen Repositories>` (ohne `--schreiben` nur prüfen).

Wer ein Werkzeug abweichend baut, hält die Abweichung unter *Abweichungen* fest.

## Grundsätze

1. **Kein Register ohne eigene Entscheidung.** Doppelungen werden zusammengeführt. Keine Gruppe mit nur einem Eintrag, auch nicht in einer verkürzten Ansicht.
2. **Reihenfolge nach dem Arbeitsfluss:** Eingabe, Planung, Ergebnis, Analyse. Nummerierte Bereiche sind durchgehend nummeriert.
3. **Wenig Text.** Erklärungen stehen als Tooltip am Begriff, nicht als Absatz auf dem Bildschirm.
4. **Schnelle Eingabe wie in Excel:** Tabulator, Enter, Pfeiltasten, Einfügen aus der Zwischenablage, Rückgängig mit Strg+Z.
   Was schneller macht, ohne Genauigkeit zu kosten, ist erwünscht (siehe *Eingabefelder*).
5. **Ergebnis neben der Eingabe**, mit Sprung vom Ergebnis zur Stelle der Eingabe.
6. **Nur die Seite rollt senkrecht**, keine Fläche in der Seite. Ausnahme: Dialoge und lange Auswahllisten.

## Farben

| Rolle | Wert |
|---|---|
| Kopf, Leisten, Bedienung (Hauptknopf, Überschrift, Fokus, gedrückt) | `#27348A`, Schrift weiß |
| Arbeitsfläche, Karte, Feld | `#FFFFFF` |
| Schrift / zweite Schrift | `#1B1F24` / `#555A6E` |
| Tabellenkopf, Zeile unter der Maus | `#EEF0F8` |
| Gesperrtes Feld, ruhige Fläche | `#F3F4FA` |
| Gewählt, in Ordnung | `#E1E5F4` |
| Linie / Feldrand | `#D3D7E6` / `#7F87A6` |
| Akzent: aktive Station, aktiver Reiter, gewählte Zeile, Warnung | `#F29400` |
| Warnung als Schrift | `#8A5200` |
| Fehler | `#B42318`, Fläche `#FCEDEB` |
| Reihen in Grafiken, in dieser Reihenfolge | `#3A4BB8 #A15C00 #0A7FA8 #C2417F #2F7D32 #7A52C7` |

- Orange ist auf Weiß keine Schriftfarbe. Auf blauem Grund darf es auch Hauptknopf und Fokus tragen.
- Farben stehen als Custom Properties in `:root`. Der Kopf setzt dieselben Namen auf seine Werte für blauen Grund.
- Ein Schema: Die Einstellung hell oder dunkel des Systems ändert nichts. Gedruckt wird auf weißem Papier.
- Schrift hat mindestens 4,5:1 Kontrast zur Fläche. Zwei Schriftgewichte: normal und fett.
- Grafiken tragen ab fünf Reihen ein Kürzel je Reihe.

## Zustände

- Angezeigt werden die Wörter **Fehler**, **Zu prüfen**, **In Ordnung** und **Offen**, dazu **Hinweis** für Meldungen ohne Pflicht.
  Nicht „Warnung“, „Prüfbedarf“, „In Bearbeitung“, „Vollständig“ oder „Stimmt“ als Name eines Zustands.
- Jeder Zustand hat Form und Wort, nie nur eine Farbe: Fehler rot gefüllt oder ×, Zu prüfen orange Raute, In Ordnung ✓ auf blauem Tonwert,
  Hinweis Umriss, Offen gestrichelt.
- Ein leeres Pflichtfeld hat einen gestrichelten Rand, kein Sternchen. Eine Null allein ist kein Fehler.
- In Dateien und Schnittstellen bleiben die Werte rot, gelb und grün unverändert.

## Werkzeugleiste der Suite

- Ganz oben steht in allen fünf Werkzeugen derselbe Streifen (30 px, dunkles Blau `#1C2668`): links das Projekt, rechts Leitstand,
  Lagerplaner, Prozesszeitentool, Kalkulation und PCF. Das offene Werkzeug ist markiert. Unter 860 px stehen Kürzel.
- Projekt immer als **Projekt** · Kunde · Standort, ohne Angaben „Neues Projekt“. Ein Klick führt zu den Projektdaten. Kein zweites
  Mal im Kopf darunter.
- Ein Klick auf ein Werkzeug holt dessen Tab nach vorn oder öffnet einen neuen; neu geladen wird nie. Die Werkzeuge liegen mit ihrem
  üblichen Dateinamen in einem Ordner. Wer eines woanders liegen hat, öffnet es einmal selbst, dann ist der Ort bekannt.
- Baustein `src/suite.js`, Gestaltung im Block `SUITE-ANFANG` bis `SUITE-ENDE` in `src/v3/style.css`; verteilen mit
  `node tools/suite.js --schreiben <Ordner der anderen Repositories>`.

## Kopf

- Links Name des Werkzeugs; rechts Speicherstand, Suche, Hauptaktion, **Datei ▾** und **?**.
- **Genau eine Hauptaktion** je Ansicht. Alle anderen Knöpfe haben einen Rahmen oder sind Textknöpfe.
- **/** und **Strg+K** öffnen die Suche, **Strg+S** speichert.
- Umschalter zeigen ihren Zustand mit `aria-pressed`. Reine Symbolknöpfe tragen einen Namen und einen Tooltip.
- Bedienelemente sind 32 px hoch, Radius 6 px. Die Kopfzeile bleibt beim Rollen stehen.

## Navigation und lange Seiten

- Der aktive Bereich hat eine orange Markierung und `aria-current`. Bereiche zeigen ihren Zustand als Form.
- Eine Seite mit vielen Karten hat oben eine haftende Leiste: Register, daneben Sprungmarken ab drei Karten, in einer Zeile.
- Häufige Funktionen stehen offen an immer gleicher Stelle, seltene unter **⋯**.
- Die Startseite wiederholt das Menü nicht. Eine Übersicht der Schritte zeigt dort den Stand je Schritt, mit denselben Nummern wie im Menü.
- Eine Fläche, die rollt und kein Bedienelement enthält, ist mit Tab erreichbar und rollt mit den Pfeiltasten.
- Der Sprung aus einer Meldung oder der Suche öffnet das richtige Register und setzt den Fokus. Ein verdecktes Register zeigt eine Marke,
  wenn dort etwas zu prüfen ist.

## Menüs, Datei und Projektmappe

- Datei-Menü, erste Ebene: Neu, Öffnen …, Speichern | Projektmappe … | Importieren ▸, Exportieren ▸ | Beispiel laden, Hilfe. Höchstens neun Einträge.
  Was keine Dateifunktion ist, steht an seiner Stelle in der Arbeit, nicht im Datei-Menü.
- Überall gleiche Wörter: **Neu**, **Öffnen …**, **Speichern**, **Projektmappe öffnen**, **KI-Ergebnis laden …** (unter Importieren),
  **Übergabe an die Kalkulation**, Ausgaben als „… als Excel“, „… als CSV“, „… als PNG“, **Beispiel laden**, **Hilfe**.
- ↑ ↓ wandern, → öffnet eine Gruppe, ← schließt sie, Esc schließt das Menü. Es schließt auch nach der Auswahl und beim Klick daneben.
- Projektmappe: Knopf **Übernehmen …**, danach **Erneut übernehmen …**; Zustand „neu“ oder „übernommen“. Eine jüngere Fassung, die für den
  Empfänger nichts ändert, gilt als übernommen.
- Bei offener Mappe legt **Speichern** die Arbeitsdatei in den Unterordner des Werkzeugs, ebenso jede Freigabe. Überschrieben wird nie. Ohne
  Schreibzugriff lädt der Browser die Datei herunter, und die Meldung sagt es.
- Übergaben tragen Formatname und Version vorn. Neue Felder sind optional, der Empfänger ignoriert unbekannte Felder.

## Eingabefelder

- **Einheiten tippt niemand:** „7“ im Prozentfeld heißt 7 %. „7 %“, „8 h“ oder „8 Stück“ gelten auch, wenn die Einheit zum Feld passt.
  Eine andere Einheit wird abgelehnt, nie umgerechnet; das gilt auch für „%“ und „€“. In Rechnungen bleibt „%“ ein Rechenzeichen („+10 %“).
- Der erste Klick markiert den Wert eines Zahlenfelds, der zweite setzt die Schreibmarke.
- **Enter** übernimmt und geht weiter: in Tabellen eine Zeile tiefer, sonst ins nächste Eingabefeld; Umschalt+Enter zurück. Bei ungültiger
  Eingabe bleibt der Fokus im Feld.
- **Tab** hält auf Eingaben und Knöpfen, nicht auf Erklärungen. **F1** zeigt die Erklärung zum Feld, F1 blättert weiter, Esc führt zurück.
- **Datum:** „1.4.28“, „1/4/2028“, „010428“ und „1.4.“ (Jahr bleibt). Zweistellige Jahre liegen ab 2000. Kein gültiges Datum: Meldung, der alte
  Wert bleibt.
- Nach Übernahme und Neuzeichnen steht der Fokus an derselben Stelle.
- **Fehlt ist nicht 0:** Eine fehlende Angabe aus einem anderen Werkzeug heißt „fehlt“ und ist *Zu prüfen*. Bisherige Werte bleiben stehen.

## Tabellen

- **Zellen brechen nicht um.** Lange Texte enden mit „…“, der volle Text steht im Tooltip. Spaltenköpfe höchstens zweizeilig, an Wortgrenzen.
- Reicht die Breite nicht, rollt die Tabelle seitlich; die Namensspalte bleibt stehen. Zahlen stehen rechts, Einheiten im Spaltenkopf.
- Ziel ist Arbeiten bei 1.366 px Breite ohne seitliches Rollen in Ergebnissen.
- Am Zeilenende einer Eingabetabelle: **↑ ↓ ⧉ ✕**, ohne Rahmen, ✕ rot; danach höchstens ein **⋯**. Alt+↑/↓ verschiebt die Zeile, der Fokus
  bleibt auf ihr.
- Kopien stehen direkt unter dem Original, heißen „… (Kopie)“ und tragen keine Verknüpfung zu anderen Werkzeugen.
- **Einfügen aus Excel oder CSV:** Spalten an der Überschrift erkennen, Vorschau mit Zählern, Fehlerzeilen mit Nummer und Grund, ein Schritt
  in Rückgängig. Vor dem Ersetzen steht, was entfällt. Eine leere Vorlage lässt sich laden.

## Erklärungen als Tooltip

- Der Begriff ist gepunktet unterstrichen. Die Maus zeigt den Text nach kurzer Verzögerung, F1 sofort, Esc schließt.
- Der Text steht in einem weißen Kasten mit schwarzer Schrift und ist kurz: Bedeutung oder Rechenweg, keine Bedienungsanleitung.
- Kein Begriff in `<summary>`: Ein Knopf darin wäre ein verschachteltes Bedienelement.
- Sichtbar bleiben Zahlen, Zustände, Warnungen, Legenden, leere Zustände und die Schritte eines Assistenten.

## Schwebendes Feld

Für selten geänderte Werte, die viel Breite kosten, etwa Jahresreihen. Die Zelle zeigt eine Zusammenfassung mit Knopf.

- Der Knopf hat `aria-haspopup="dialog"` und `aria-expanded`. Enter, Leertaste oder Alt+↓ öffnen, der Fokus steht im ersten Feld.
- Enter oder „Fertig“ übernimmt, Esc nimmt alle Änderungen seit dem Öffnen zurück, ein Klick daneben schließt. Es ist nur ein Feld offen.
- Nicht für Werte, die bei der Hauptaufgabe jedes Mal gebraucht werden.

## Längere Arbeit

- Was länger als 0,3 s dauern kann, zeigt eine Anzeige mit bewegtem Zeichen, kurzem Text (was läuft) und Fortschritt „3 von 12“. Ist kein
  Fortschritt bekannt, steht ab 3 s die verstrichene Zeit. Kürzere Vorgänge blitzen nicht auf.
- Die Bewegung läuft weiter, während die Seite rechnet (CSS nur auf `transform` und `opacity`). Bei verringerter Bewegung wechselt die
  Helligkeit. Vorleseprogramme melden den Text einmal (`role="status"`).
- Alte Werte sind als „Wird neu berechnet“ oder „Veraltet“ gekennzeichnet. Speichern, Übergabe, Export und Druck warten auf das gültige
  Ergebnis, auch wenn währenddessen eine neue Eingabe kommt. Dafür gibt es eigene Tests.
- Rechnen im Hintergrund mit *Abbrechen* ist keine Pflicht, sondern nur dort vorgesehen, wo gemessene Wartezeiten die Arbeit stören.

## Geführter Ablauf und Abhaken

- **Nächster Schritt:** genau einer, mit Knopf. Reihenfolge: neue Stände der Mappe, Fehler, offene Arbeitsschritte, Warnungen, Freigabe.
- **Nach der Freigabe** nennt der nächste Schritt das Werkzeug, in dem es weitergeht, mit Knopf „<Werkzeug> öffnen“. Der Leitstand nennt es
  ebenso für jeden offenen Schritt.
- **Zurück im Fenster:** Mappe still nachlesen und nur melden, wenn etwas dazugekommen ist. Ein offener Dialog bleibt ungestört.
- **Alles Neue übernehmen:** die Abgleiche nacheinander („1 von 2“). *Abbrechen* beendet die Folge.
- **Abhaken:** nur Warnungen und Hinweise, mit Grund und Kürzel. Der Vermerk gilt für genau diesen Text an dieser Stelle. Abgehaktes zählt
  nicht mit und steht zugeklappt unter „Geprüft“ mit *Wieder öffnen*.
- Vorgaben zeigen vor dem Übernehmen „aktuell → neu“.

## Prüfen

- Zugänglichkeit mit axe (WCAG 2.1 AA), Bedienung nur mit der Tastatur, Ansicht bei 1.366 und 1.024 px.
- Bilder für Anleitungen entstehen aus dem Werkzeug selbst.

## Abweichungen

| Werkzeug | Abweichung |
|---|---|
| Kalkulation | Ohne Logo und Firmennamen, Schrift Arial. Umfang der Ansicht *Einfach* oder *Alles*; ausgeblendete Schritte zählen in der Nummerierung nicht mit. Bereiche als nummerierte Seitenleiste, Kennzahlen rechts; Hauptaktion *Speichern* |
| Lagerplaner | Projekt und Kunde lassen sich in der Werkzeugleiste direkt ändern. *Eingabefelder* gelten seit 24.12.2026; Tab überspringt dort auch Schieberegler neben einem Zahlenfeld und die Knöpfe zum Zurücksetzen auf den Standardwert. *Importieren* und *Exportieren* klappen im Datei-Menü als Gruppen auf; *Optimieren* steht in der Werkzeugleiste des Registers Layout. Die Bedarfsübersicht der Anfragevorlage (21 Spalten) rollt bei 1.366 px seitlich, die Bezeichnung haftet. Seitenleiste mit Gruppen. Schnellplanung ist ein eigener Eintrag erster Ebene zwischen Start und Eingabe-Assistent, mit Schrittleiste wie im Assistenten. Hauptaktion der Startseite ist der nächste Schritt; Schnellplanung und, solange er läuft, der Eingabe-Assistent stehen daneben, *Speichern* ist dort ein normaler Knopf |
| Leitstand | Reiter statt Stationen; kein Datei-Menü, Dateien stehen in der Projektmappe |
| Prozesszeitentool 3 | Stationen im Kopf statt Seitenleiste; *Als neue Planung speichern …* zusätzlich im Datei-Menü |
| PCF | In der Werkzeugleiste „Prozesskatalog für alle Projekte“, mit geladenem Ergebnis dessen Projekt. Folgt sonst nur bei Kopf und Datei-Menü: *Öffnen …*, *Speichern* (beim Pflegen), *Ergebnis laden …*, *Hilfe*; keine Projektmappe, Strg+K öffnet die Befehlspalette |
