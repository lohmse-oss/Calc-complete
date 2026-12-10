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

## Zellauszüge für den Import

Für `test/import-test.js` liest `tools/v61-import/zellen.py` die Eingabezellen derselben neu berechneten Mappen:

```bash
python3 -I ../v61-import/zellen.py /tmp/neu/fallA_c.xlsx ../../test/daten/zellen-v61-fallA.json
```

## Fall C (Kundenmappe P2, V6.0)

Die Mappe liegt nicht im Repository. Projektakte und Sollwerte entstehen direkt aus ihr, ohne Neuberechnung: Die Sollwerte sind
die Ergebnisse, die Excel in der Mappe gespeichert hat. In die Projektakte kommen nur neutrale Bezeichnungen, keine Einheiten
und keine Texte aus der Mappe.

```bash
python3 -I ../v61-import/zellen.py P2.xlsx /tmp/zellenP2.json
node -e "const r = require('../../src/import-v61.js').importiere(require('/tmp/zellenP2.json'), { namen: false });
  require('fs').writeFileSync('../../test/daten/fall-c-projekt.json', JSON.stringify(r.projekt, null, 1) + '\n'); console.log(r.hinweise)"
python3 -I fall-c.py P2.xlsx ../../test/daten/kalk-v60-fallC.json
```

Der Zellauszug `zellenP2.json` enthält Texte der Mappe und bleibt außerhalb des Repositorys.
