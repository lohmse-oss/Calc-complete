/* Übernimmt den gemeinsamen Rechenbaustein des Prozesszeitentools unverändert nach src/pzt/ (Betriebszeiten, Feiertage, Schichtzuschläge).
 * Die Hilfsrechnung Schichtplan der Kalkulation rechnet damit genau wie das Prozesszeitentool. test/schichthilfe-test.js prüft, dass die Kopien
 * mit dem Stand im Nachbarordner ../Prozessplaner übereinstimmen.
 *   node tools/pzt-sync.js [--pzt <Ordner des Prozessplaners>]
 */
'use strict';
const fs = require('fs'), path = require('path');
const i = process.argv.indexOf('--pzt'), PZT = path.resolve(i > 0 ? process.argv[i + 1] : path.join(__dirname, '..', '..', 'Prozessplaner'));
const DATEIEN = ['abdeckung.js', 'arbeitsanzeige.js', 'feiertage.js', 'mappe.js', 'pruefvermerke.js', 'suite.js', 'zahl.js'];
// Bausteine der Oberfläche liegen in beiden Werkzeugen unter anderem Namen: [im Prozesszeitentool, hier]
const OBERFLAECHE = [['src/v3/app/02e-datumsfeld.js', 'src/app/02d-datumsfeld.js'], ['src/v3/app/02m-erklaerung.js', 'src/app/02e-erklaerung.js'], ['docs/OBERFLAECHE.md', 'docs/OBERFLAECHE.md']];
DATEIEN.map((f) => ['src/' + f, 'src/pzt/' + f]).concat(OBERFLAECHE).forEach(([a, f]) => {
  const von = path.join(PZT, a), nach = path.join(__dirname, '..', f);
  if (!fs.existsSync(von)) throw new Error('nicht gefunden: ' + von);
  const neu = fs.readFileSync(von, 'utf8'), alt = fs.existsSync(nach) ? fs.readFileSync(nach, 'utf8') : null;
  if (neu !== alt) { fs.writeFileSync(nach, neu); console.log('aktualisiert: ' + f); } else console.log('unverändert: ' + f);
});
module.exports = { DATEIEN };
