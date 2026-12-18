/* Zusatzprüfung des Quellcodes mit dem AI-SLOP Detector (https://github.com/flamehaven01/AI-SLOP-Detector, MIT, läuft lokal
   und ohne Netz). Geprüft wird der Quellcode in src/, nicht dist/ und keine Übergabedateien.

   Der Detektor meldet im Bestand tausende Stellen, die hier Hausstil sind (var, == null). Deshalb zählt nicht die Gesamtzahl,
   sondern nur, was gegenüber dem festgehaltenen Stand test/slop-basis.json schlechter wird:
     1. Funktionen: Eine benannte Funktion über der Schwelle (zyklomatische Komplexität > 20) muss in der Basis stehen und darf
        nicht komplexer werden. Neue Funktionen bleiben also unter der Schwelle.
     2. Schachtelung: Die größte Schachtelungstiefe einer Datei über 4 darf nicht wachsen.
     3. Muster je Datei: lose Vergleiche, console-Ausgaben, leere Pfeilfunktionen und toter Code dürfen nicht mehr werden.
     4. Hohler Code (Prüfkandidaten des Detektors: Erfolg ohne Wirkung, ungenutzte Eingaben, verschluckte Fehler): jeder
        Kandidat wird gemeldet. Für JavaScript ist diese Prüfung beim Detektor als Versuch gekennzeichnet.
   Nicht gewertet: var (Hausstil der Quellen), die Punktzahl des Detektors (steht im Bestand bei jeder Datei gleich).

   Aufruf:  node test/slop-pruefung.js            prüft gegen die Basis (Exit 1 bei Verschlechterung)
            node test/slop-pruefung.js --basis    schreibt die Basis neu (bewusste Entscheidung, im Commit sichtbar)
            node test/slop-pruefung.js --liste    zeigt zusätzlich die 15 komplexesten Funktionen
   Braucht slop-detector im Pfad (uv tool install "ai-slop-detector[js]==3.23.1") oder uvx; fehlt beides, wird die Prüfung
   übersprungen (Exit 0, mit --streng Exit 2). Sie gehört deshalb nicht zu npm test. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');

const WURZEL = path.join(__dirname, '..'), QUELLE = 'src', BASIS = path.join(__dirname, 'slop-basis.json');
const VERSION = '3.23.1', SCHWELLE = 20, TIEFE = 4;
const MUSTER = ['js_double_equals', 'js_console_log', 'js_empty_arrow', 'js_dead_code', 'js_any_type'];
const ARG = new Set(process.argv.slice(2));

function detektor(args) {
  const opt = { cwd: WURZEL, encoding: 'utf8', maxBuffer: 256e6 };
  let r = spawnSync('slop-detector', args, opt);
  if (r.error && r.error.code === 'ENOENT') r = spawnSync('uvx', ['--from', 'ai-slop-detector[js]==' + VERSION, 'slop-detector'].concat(args), opt);
  return r;
}

// Messung: je Datei Funktionen über der Schwelle, Schachtelung, Musterzahlen, Kandidaten für hohlen Code
function messe() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slop-')), cfg = path.join(tmp, 'slop.yaml');
  fs.writeFileSync(cfg, 'advanced:\n  js_hollow_enabled: true\n');
  const v = detektor(['--version']);
  if (v.error || v.status !== 0) { fs.rmSync(tmp, { recursive: true, force: true }); return null; }
  const r = detektor([QUELLE + '/', '--js', '--read-only', '--no-history', '--json', '--config', cfg]);
  fs.rmSync(tmp, { recursive: true, force: true });
  if (r.error || !r.stdout) throw new Error('slop-detector lieferte kein Ergebnis: ' + (r.stderr || r.error || '').toString().slice(0, 400));
  const D = JSON.parse(r.stdout), M = { detektor: (v.stdout || '').trim().split(/\s+/).pop(), schwelle: SCHWELLE, dateien: {} }, hohl = [], ungemessen = [], alle = [];
  (D.js_file_results || []).forEach((x) => {
    const datei = x.file_path.split(path.sep).join('/'), e = {};
    const fn = {};
    (x.function_metrics || []).forEach((f) => {
      if (f.name === '(anonymous)') return;
      alle.push({ datei, name: f.name, k: f.complexity, zeilen: f.line_count });
      if (f.complexity > SCHWELLE) fn[f.name] = Math.max(fn[f.name] || 0, f.complexity);   // gleiche Namen in einer Datei: der höchste Wert
    });
    if (Object.keys(fn).length) e.funktionen = Object.fromEntries(Object.keys(fn).sort().map((k) => [k, fn[k]]));
    if (x.max_nesting_depth > TIEFE) e.tiefe = x.max_nesting_depth;
    const m = {};
    (x.issues || []).forEach((i) => { if (MUSTER.includes(i.pattern_id)) m[i.pattern_id] = (m[i.pattern_id] || 0) + 1; });
    if (Object.keys(m).length) e.muster = Object.fromEntries(Object.keys(m).sort().map((k) => [k, m[k]]));
    (x.semantic_findings || []).forEach((s) => hohl.push(datei + ':' + (s.line || s.start_line || '?') + ' ' + (s.rule_id || s.pattern_id || s.kind || 'Kandidat') + (s.message ? ' – ' + String(s.message).slice(0, 140) : '')));
    if ((x.semantic_coverage || {}).state && x.semantic_coverage.state !== 'MEASURED') ungemessen.push(datei);
    if (Object.keys(e).length) M.dateien[datei] = e;
  });
  M.dateien = Object.fromEntries(Object.keys(M.dateien).sort().map((k) => [k, M.dateien[k]]));
  return { M, hohl, ungemessen, alle, gesamt: (D.js_file_results || []).length };
}

function vergleiche(M, B) {
  const F = [];
  Object.keys(M.dateien).forEach((datei) => {
    const e = M.dateien[datei], b = (B.dateien || {})[datei] || {};
    Object.keys(e.funktionen || {}).forEach((name) => {
      const k = e.funktionen[name], alt = (b.funktionen || {})[name];
      if (alt === undefined) F.push(datei + ': Funktion ' + name + ' hat Komplexität ' + k + ' (Schwelle ' + SCHWELLE + ') und steht nicht in der Basis – aufteilen');
      else if (k > alt) F.push(datei + ': Funktion ' + name + ' ist komplexer geworden (' + alt + ' → ' + k + ')');
    });
    if (e.tiefe > (b.tiefe || TIEFE)) F.push(datei + ': Schachtelungstiefe ' + e.tiefe + ' (Basis ' + (b.tiefe || 'höchstens ' + TIEFE) + ')');
    Object.keys(e.muster || {}).forEach((p) => {
      const alt = (b.muster || {})[p] || 0;
      if (e.muster[p] > alt) F.push(datei + ': ' + p + ' ' + alt + ' → ' + e.muster[p]);
    });
  });
  return F;
}

const erg = messe();
if (!erg) {
  console.log('Slop-Prüfung übersprungen: slop-detector und uvx fehlen (uv tool install "ai-slop-detector[js]==' + VERSION + '").');
  process.exit(ARG.has('--streng') ? 2 : 0);
}
const { M, hohl, ungemessen, alle, gesamt } = erg;
if (ARG.has('--liste')) {
  console.log('Komplexeste Funktionen:');
  alle.sort((a, b) => b.k - a.k).slice(0, 15).forEach((f) => console.log('  ' + String(f.k).padStart(4) + '  ' + f.datei + '  ' + f.name + '  (' + f.zeilen + ' Zeilen)'));
}
if (ARG.has('--basis')) {
  fs.writeFileSync(BASIS, JSON.stringify(M, null, 1) + '\n');
  console.log('Basis geschrieben: ' + path.relative(WURZEL, BASIS) + ' (' + Object.keys(M.dateien).length + ' Dateien mit Einträgen, Detektor ' + M.detektor + ')');
  process.exit(0);
}
if (!fs.existsSync(BASIS)) { console.log('FEHLER: ' + path.relative(WURZEL, BASIS) + ' fehlt (node test/slop-pruefung.js --basis)'); process.exit(1); }
const B = JSON.parse(fs.readFileSync(BASIS, 'utf8'));
const fehler = vergleiche(M, B).concat(hohl.map((t) => 'Kandidat für hohlen Code: ' + t));
fehler.forEach((t) => console.log('FEHLER: ' + t));
if (B.detektor !== M.detektor) console.log('Hinweis: Basis mit Detektor ' + B.detektor + ' gemessen, jetzt ' + M.detektor + '; bei unerklärten Abweichungen die Basis neu schreiben.');
if (ungemessen.length) console.log('Hinweis: hohler Code nicht messbar in ' + ungemessen.length + ' Datei(en), weil sie für sich allein kein vollständiges Skript sind: ' + ungemessen.join(', '));
const ueber = alle.filter((f) => f.k > SCHWELLE).length;
console.log('\n' + gesamt + ' Dateien in ' + QUELLE + '/ · ' + alle.length + ' benannte Funktionen, davon ' + ueber + ' über der Schwelle ' + SCHWELLE + ' (Bestand) · ' + fehler.length + ' Verschlechterung' + (fehler.length === 1 ? '' : 'en'));
process.exit(fehler.length ? 1 : 0);
