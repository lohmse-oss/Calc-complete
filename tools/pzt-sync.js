/* Übernimmt den gemeinsamen Rechenbaustein des Prozesszeitentools unverändert nach src/pzt/ (Betriebszeiten, Feiertage, Schichtzuschläge).
 * Die Hilfsrechnung Schichtplan der Kalkulation rechnet damit genau wie das Prozesszeitentool. test/pzt-baustein-test.js prüft, dass die Kopien
 * mit dem Stand im Nachbarordner ../Prozessplaner übereinstimmen.
 *   node tools/pzt-sync.js [--pzt <Ordner des Prozessplaners>]
 */
'use strict';
const fs = require('fs'), path = require('path');
const i = process.argv.indexOf('--pzt'), PZT = path.resolve(i > 0 ? process.argv[i + 1] : path.join(__dirname, '..', '..', 'Prozessplaner'));
const DATEIEN = ['abdeckung.js', 'feiertage.js', 'mappe.js', 'pruefvermerke.js', 'zahl.js'];
DATEIEN.forEach((f) => {
  const von = path.join(PZT, 'src', f), nach = path.join(__dirname, '..', 'src', 'pzt', f);
  if (!fs.existsSync(von)) throw new Error('nicht gefunden: ' + von);
  const neu = fs.readFileSync(von, 'utf8'), alt = fs.existsSync(nach) ? fs.readFileSync(nach, 'utf8') : null;
  if (neu !== alt) { fs.writeFileSync(nach, neu); console.log('aktualisiert: src/pzt/' + f); } else console.log('unverändert: src/pzt/' + f);
});
module.exports = { DATEIEN };
