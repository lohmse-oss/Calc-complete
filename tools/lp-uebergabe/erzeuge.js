/* Erzeugt die Beispielübergabe des Lagerplaners für die Tests: test/daten/lp-uebergabe-beispiel.json.
 * Grundlage ist das mittelgroße Testprojekt des Lagerplaners, gerechnet mit dessen Rechenkern in Node (ohne Browser).
 *   node tools/lp-uebergabe/erzeuge.js [Pfad zum Lagerplaner, Standard ../Lagerplaner neben diesem Repository]
 * Braucht im Lagerplaner kalkUebergabe (src/js/10b-kalk-uebergabe.js) und ladePlanung (tests/engine-node.js).
 * Der Zeitpunkt „erstellt“ ist fest, damit derselbe Stand dieselbe Datei ergibt. */
'use strict';
const fs = require('fs'), path = require('path');
const LP = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', '..', 'Lagerplaner'));
const K = require(path.join(LP, 'tests', 'engine-node.js'))();
const T = JSON.parse(fs.readFileSync(path.join(LP, 'testdaten', 'testprojekt-mittelgross.json'), 'utf8'));
const st = K.ladePlanung(T), U = JSON.parse(JSON.stringify(K.kalkUebergabe(st, K.computeModel(st))));
U.erstellt = '2026-12-10T08:00:00.000Z';
const ziel = path.join(__dirname, '..', '..', 'test', 'daten', 'lp-uebergabe-beispiel.json');
fs.writeFileSync(ziel, JSON.stringify(U, null, 1) + '\n');
console.log('geschrieben:', path.relative(process.cwd(), ziel), '·', U.flaechen.length, 'Fläche,', U.investitionen.length, 'Investitionen,', U.ffz.length, 'FFZ-Typen, CAPEX', U.summeInvestition);
