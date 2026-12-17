# Rechenbaustein aus dem Prozesszeitentool

Die Dateien in diesem Ordner sind **unveränderte Kopien** aus `Prozessplaner/src/`:

| Datei | Inhalt |
|---|---|
| `abdeckung.js` | Betriebszeiten je Tag und Woche, Schichtzuschläge nach Zuschlagswerk, steuerfreier Teil nach § 3b EStG |
| `feiertage.js` | Feiertage nach Land und Region (derzeit Deutschland, Österreich, Frankreich) |

Die Hilfsrechnung Schichtplan der Kalkulation (`src/schichthilfe.js`) rechnet damit. Dieselbe Besetzung ergibt so in der
Kalkulation denselben Zuschlag wie im Prozesszeitentool.

- Nicht hier ändern, sondern im Prozesszeitentool. Danach `node tools/pzt-sync.js` ausführen.
- `test/schichthilfe-test.js` prüft, dass die Kopien mit `../Prozessplaner/src/` übereinstimmen, wenn der Ordner daneben liegt.
