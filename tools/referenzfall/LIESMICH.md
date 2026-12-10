# Referenzfälle aus der Excel-Vorlage V6.1

Die Sollwerte in `test/daten/` stammen aus der echten Mappe `LOG_KALKULATIONSTOOL V6.1`, nicht aus dem Kern selbst.
Die Mappe liegt nicht im Repository; ihr Pfad wird beim Aufruf angegeben.

```bash
python3 fill.py   Vorlage_V6.1.xlsx  /tmp/fallA.xlsx A         # Eingaben eines Referenzfalls eintragen (A, B, D1, D2)
./recalc.sh       /tmp/fallA.xlsx    /tmp/neu                   # mit LibreOffice neu berechnen
python3 strip.py  /tmp/neu/fallA.xlsx /tmp/neu/fallA_c.xlsx     # verbundene Zellen entfernen (openpyxl)
python3 extract.py /tmp/neu/fallA_c.xlsx /tmp/fallA.xlsx ../../test/daten/kalk-v61-fallA.json
```

Benötigt: Python 3 mit `openpyxl`, LibreOffice (`soffice`). Von den 114.909 Zahlenzellen der unveränderten Vorlage
rechnet LibreOffice alle bis auf 190 wie Excel (Kalenderwochen-Köpfe in IMP_FTE, leere Array-Zellen); keine davon
geht in die Sollwerte ein.

Für B, D1 und D2 entsprechend mit dem Fallnamen; Ziel ist jeweils `test/daten/kalk-v61-fall<Fall>.json`. Die Eingaben stehen
identisch in `test/fall-a.js`, `test/fall-b.js` und `test/fall-d.js`. Neuer Referenzfall: in `fill.py` einen Fall ergänzen, die
Eingaben identisch in einen Test übernehmen, Sollwerte wie oben erzeugen. Bestehende Sollwerte ändern sich beim erneuten
Erzeugen nicht; `extract.py` liest nur zusätzliche Zellen.

## Fall C (Kundenmappe P2, V6.0)

Die Mappe liegt nicht im Repository. Die Sollwerte entstehen direkt aus ihr, ohne Neuberechnung: Es sind die Ergebnisse, die
Excel in der Mappe gespeichert hat.

```bash
python3 -I fall-c.py P2.xlsx ../../test/daten/kalk-v60-fallC.json
```

Die Projektakte `test/daten/fall-c-projekt.json` ist einmalig mit dem früheren Import aus der Mappe entstanden (im Repository bis Commit 2bf1c79,
`src/import-v61.js` mit `{ namen: false }`). Sie enthält nur neutrale Bezeichnungen, keine Einheiten und keine Texte aus der
Mappe. Seit Entscheidung 15 vom 10.12.2026 gibt es keinen Import aus Excel mehr; Änderungen an der Projektakte von Fall C
werden von Hand oder über eine Migration des Schemas gemacht.
