# Rechenbaustein aus dem Prozesszeitentool

Die Dateien in diesem Ordner sind **unveränderte Kopien** aus `Prozessplaner/src/`:

| Datei | Inhalt |
|---|---|
| `abdeckung.js` | Betriebszeiten je Tag und Woche, Schichtzuschläge nach Zuschlagswerk, steuerfreier Teil nach § 3b EStG |
| `feiertage.js` | Feiertage nach Land und Region (derzeit Deutschland, Österreich, Frankreich) |
| `mappe.js` | Projektmappe: gemeinsamer Ordner mit den freigegebenen Ständen der Werkzeuge (Ordner wählen, lesen, merken, freigeben) |
| `pruefvermerke.js` | Prüfvermerke: Meldungen abhaken mit Grund und Kürzel, wieder öffnen (Nr. 65) |
| `suite.js` | Werkzeugleiste der Logistik-Suite: Projekt und Wechsel zwischen den Werkzeugen; die Gestaltung steht in `src/style.css` zwischen `SUITE-ANFANG` und `SUITE-ENDE` |
| `zahl.js` | Zahlenfelder: Tausenderpunkte lesen, im Feld rechnen (`12*250`, `12:4`, `+10 %`) |

Die Hilfsrechnung Schichtplan der Kalkulation (`src/schichthilfe.js`) rechnet damit. Die Übernahme der Übergabe ohne Tarif
(`src/uebernahme.js`, Formatversion 2) rechnet damit den Schichtzuschlag aus der Zeitstruktur (`zuschlagAusEinsatz`). Dieselbe Besetzung ergibt so in der
Kalkulation denselben Zuschlag wie im Prozesszeitentool.

- Nicht hier ändern, sondern im Prozesszeitentool. Danach `node tools/pzt-sync.js` ausführen.
- `test/schichthilfe-test.js` prüft, dass die Kopien mit `../Prozessplaner/src/` übereinstimmen, wenn der Ordner daneben liegt.
