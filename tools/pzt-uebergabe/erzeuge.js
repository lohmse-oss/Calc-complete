/* Erzeugt test/daten/pzt-uebergabe-beispiel.json aus dem Beispielmodell des Abdeckungsplaners im Prozessplaner.
   Aufruf: node tools/pzt-uebergabe/erzeuge.js <Pfad zu Prozessplaner/src> [Zieldatei]
   Das Beispielmodell bekommt Land und Region (für die Zuschläge) und Stunden je Preisbaustein, damit die Übergabe alle Felder
   enthält, die die Kalkulation übernimmt: Brutto-FTE, Abdeckungsstunden, Schichtzuschlag und dessen steuerfreier Teil je Jahr, Stunden-Anteile je Preisbaustein.
   Daneben entsteht pzt-uebergabe-beispiel-v2.json: dieselbe Planung als Übergabe ohne Tarif (Formatversion 2). */
const path = require('path');
const src = path.resolve(process.argv[2] || '../Prozessplaner/src');
const ziel = process.argv[3] || path.join(__dirname, '../../test/daten/pzt-uebergabe-beispiel.json');
const MOD = require(path.join(src, 'abdeckung-modell.js'));
const UEB = require(path.join(src, 'uebergabe.js'));

const M = MOD.beispielModell();
M.abdeckung.land = 'DE'; M.abdeckung.region = 'BY';
M.pbs = [{ id: 'pb-we', name: 'Wareneingang Palette' }, { id: 'pb-ko', name: 'Kommission Position' }, { id: 'pb-va', name: 'Versand Palette' }];
const mal = (o, f) => { const r = {}; Object.keys(o).forEach((k) => { r[k] = o[k] * f; }); return r; };
M.leistung.forEach((l) => {
  if (l.funktion === 'f1') l.pb = { 'pb-we': l.stunden };
  if (l.funktion === 'f2') l.pb = { 'pb-ko': mal(l.stunden, 0.8), 'pb-we': mal(l.stunden, 0.2) };
  if (l.funktion === 'f3') l.pb = { 'pb-va': l.stunden };
});
const R = MOD.rechneModell(M), U = UEB.uebergabe(M, R);
require('fs').writeFileSync(ziel, JSON.stringify(U, null, 1) + '\n');
console.log('geschrieben:', ziel, '–', U.zeilen.length, 'Zeilen,', U.jahre.join(', '));
// Formatversion 2 (ohne Tarif): dasselbe Modell ohne Brutto-FTE, Arbeitszeit je Kopf und Schichtzuschlag, dafür mit der Zeitstruktur
// (zeilen[].einsatz, betrieb). Die Datei steht neben der ersten; ein eigener Pfad als viertes Argument.
if (UEB.ohneTarif) {
  const ziel2 = process.argv[4] || ziel.replace(/\.json$/, '-v2.json');
  require('fs').writeFileSync(ziel2, UEB.json(UEB.ohneTarif(M, R)));
  console.log('geschrieben:', ziel2, '– Formatversion 2 (ohne Tarif)');
}
