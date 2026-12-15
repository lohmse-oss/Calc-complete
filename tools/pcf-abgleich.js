/* Abgleich der Richtwerttabelle (src/grobkalkulation.js) mit einer Datendatei des PCF-Katalogs (Repository PCF, pcf-daten_LOG_*.js).
 * Prüft je Schritt Kennung, Sekunden und Regelfall ohne Alternative.  Aufruf: node tools/pcf-abgleich.js <pcf-daten.js> */
const fs = require('fs'), vm = require('vm');
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(process.argv[2], 'utf8'), ctx, { timeout: 5000 });
const P = ctx.window.PCF, G = require(require("path").join(__dirname, "..", "src", "grobkalkulation.js"));
const by = {}; P.taetigkeiten.forEach((t) => { by[t.id] = t; });
let f = 0, n = 0;
G.PROZESSE.forEach((p) => p.schritte.forEach((s) => { n++; const t = by[s[0]];
  if (!t) { f++; console.log('FEHLT', s[0]); return; }
  if (t.sekunden !== s[1]) { f++; console.log('SEKUNDEN', s[0], t.sekunden, s[1]); }
  if (t.fallart !== 'Regelfall' || t.alternativeZu) { f++; console.log('KEIN REGELFALL', s[0]); }
  if (t.n.slice(0, 20) !== s[3].slice(0, 20)) console.log('Name', s[0], '|', t.n, '|', s[3]);
}));
console.log(n + ' Schritte, ' + f + ' Abweichungen; Fassung ' + P.meta.fassung + ' Stand ' + P.meta.stand);
if (f) process.exit(1);
