/* Baut die eigenständige HTML-Datei dist/kalkulationstool.html (alles eingebettet, offline lauffähig). Muster: build.js im Prozessplaner.
 *   node build.js           bauen
 *   node build.js --check   nur prüfen, ob die eingecheckte Datei dem Build aus den Quellen entspricht (npm run verify)
 */
const fs = require('fs'), path = require('path');
const rd = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const OUT = path.join(__dirname, 'dist', 'kalkulationstool.html');

// Teildateien der Oberfläche: Die erste öffnet den gemeinsamen Gültigkeitsbereich („(function () {“), die letzte schließt ihn („})();“).
// Eine Datei, die alphabetisch nach der schließenden liegt, liefe außerhalb davon; der Build bricht dann ab.
function appTeile() {
  const dir = path.join(__dirname, 'src', 'app'), files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f)).sort();
  const istAuf = (t) => /^\s*(\/\*[\s\S]*?\*\/\s*)?\(function \(\) \{/.test(t), istZu = (t) => /\n\}\)\(\);\s*$/.test(t);
  const txt = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8'));
  if (!istAuf(txt[0])) throw new Error('src/app/' + files[0] + ' muss den Gültigkeitsbereich öffnen („(function () {“).');
  const zu = txt.map((t, i) => (istZu(t) ? i : -1)).filter((i) => i >= 0);
  if (zu.length !== 1 || zu[0] !== files.length - 1) throw new Error('Nur die letzte Teildatei darf den Gültigkeitsbereich schließen („})();“). Schließend: ' + (zu.map((i) => files[i]).join(', ') || 'keine'));
  // Alle Teile teilen einen Gültigkeitsbereich: Ein zweites „function x“ oder „var x“ auf oberster Ebene ersetzte still das erste
  // Kopien aus dem Prozesszeitentool (tools/pzt-sync.js) stehen ohne Einzug: Dort beginnt die oberste Ebene am Zeilenanfang
  const namen = {}, OBEN = /^  (?:function\s+(\w+)\s*\(|var\s+(\w+))/gm, OHNE_EINZUG = /^(?:function\s+(\w+)\s*\(|var\s+(\w+))/gm;
  txt.forEach((t, i) => { for (const m of t.matchAll(/^function\s/m.test(t) ? OHNE_EINZUG : OBEN)) { const n = m[1] || m[2]; (namen[n] = namen[n] || []).push(files[i]); } });
  const doppelt = Object.keys(namen).filter((n) => namen[n].length > 1);
  if (doppelt.length) throw new Error('Doppelte Namen im gemeinsamen Gültigkeitsbereich: ' + doppelt.map((n) => n + ' (' + namen[n].join(', ') + ')').join('; '));
  return files;
}

// Beispielprojekt: Referenzfall A aus den Tests (eine Quelle für Test und Oberfläche), als Datei mit Hülle und festem Datum,
// damit derselbe Quellstand dieselbe Datei ergibt
function beispiel() {
  const S = require('./src/schema.js'), P = require('./test/fall-a.js').projekt();
  P.kopf = { name: 'Referenzfall A', kunde: 'Beispielkunde (fiktiv)', standort: 'Musterstadt', bearbeiter: 'Kalkulation' };
  P.zielmarge = 0.08;
  return S.datei(P, { titel: P.kopf.name, gespeichert: '2026-12-10T08:00:00.000Z' });
}

function baue() {
  const version = require('./package.json').version;
  let html = rd('src/index.html');
  const parts = {
    '/*__STYLE__*/': rd('src/style.css'),
    '/*__STAFFEL__*/': safe(rd('src/staffel.js')),
    '/*__KOSTENZ__*/': safe(rd('src/kosten-zusatz.js')),
    '/*__KM__*/': safe(rd('src/kilometer.js')),
    '/*__KERN__*/': safe(rd('src/kalk-kern.js')),
    '/*__SCHEMA__*/': safe(rd('src/schema.js')),
    '/*__ANNAHMEN__*/': safe(rd('src/annahmen.js')),
    '/*__GUV__*/': safe(rd('src/plan-guv.js')),
    '/*__REGIES__*/': safe(rd('src/regiesaetze.js')),
    '/*__ZIELE__*/': safe(rd('src/ziele.js')),
    '/*__WERTE__*/': safe(rd('src/werteregister.js')),
    '/*__PREISV__*/': safe(rd('src/preisvorschlag.js')),
    '/*__VARIANTEN__*/': safe(rd('src/varianten.js')),
    '/*__LAGERA__*/': safe(rd('src/lager-auswahl.js')),
    '/*__UEBERNAHME__*/': safe(rd('src/uebernahme.js')),
    '/*__RISIKO__*/': safe(rd('src/risiko.js')),
    '/*__MC__*/': safe(rd('src/monte-carlo.js')),
    '/*__STAMMDATEN__*/': safe(rd('src/stammdaten.js')),
    '/*__GROB__*/': safe(rd('src/grobkalkulation.js')),
    '/*__ERGEBNIS__*/': safe(rd('src/ergebnis.js')),
    '/*__IMPORT__*/': safe(rd('src/tabellen-import.js')),
    '/*__PZFT__*/': safe(rd('src/pzt/feiertage.js')),
    '/*__PZABD__*/': safe(rd('src/pzt/abdeckung.js')),
    '/*__PZVERMERKE__*/': safe(rd('src/pzt/pruefvermerke.js')),
    '/*__PZARBEIT__*/': safe(rd('src/pzt/arbeitsanzeige.js')),
    '/*__PZSUITE__*/': safe(rd('src/pzt/suite.js')),
    '/*__PZMAPPE__*/': safe(rd('src/pzt/mappe.js')),
    '/*__PZZAHL__*/': safe(rd('src/pzt/zahl.js')),
    '/*__SCHICHTHILFE__*/': safe(rd('src/schichthilfe.js')),
    '/*__BEISPIEL__*/': safe(JSON.stringify(beispiel())),
    '/*__APP__*/': safe(appTeile().map((f) => rd('src/app/' + f)).join('\n'))
  };
  for (const [k, v] of Object.entries(parts)) {
    const i = html.indexOf(k);
    if (i < 0) throw new Error('Platzhalter fehlt: ' + k);
    html = html.slice(0, i) + v + html.slice(i + k.length);
  }
  return html.split('/*__VERSION__*/').join(version);
}

if (require.main === module) {
  const html = baue();
  if (process.argv.includes('--check')) {
    if (fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === html) { console.log('OK: dist/kalkulationstool.html entspricht dem Build aus den Quellen.'); process.exit(0); }
    console.error('Abweichung: dist/kalkulationstool.html passt nicht zu den Quellen. Bitte „npm run build“ ausführen und dist/ mit einchecken.');
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log('OK', OUT, (html.length / 1024).toFixed(0) + ' KB');
}
module.exports = { baue, beispiel };
