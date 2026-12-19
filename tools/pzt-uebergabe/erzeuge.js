/* Erzeugt test/daten/pzt-uebergabe-beispiel.json aus dem Beispielmodell des Abdeckungsplaners im Prozessplaner.
   Aufruf: node tools/pzt-uebergabe/erzeuge.js <Pfad zu Prozessplaner/src> [Zieldatei]
   Das Beispielmodell bekommt Land und Region (für die Zuschläge) und Stunden je Preisbaustein, damit die Übergabe alle Felder
   enthält, die die Kalkulation übernimmt: Brutto-FTE, Abdeckungsstunden, Schichtzuschlag und dessen steuerfreier Teil je Jahr, Stunden-Anteile je Preisbaustein.
   Daneben entsteht pzt-uebergabe-beispiel-v2.json: dieselbe Planung als Übergabe ohne Tarif (Formatversion 2),
   pzt-uebergabe-beispiel-pause.json: dieselbe Planung mit 30 Minuten gemeinsamer Pause je Schicht, und
   pzt-uebergabe-beispiel-geraete.json: ein kleines Projekt des Prozesszeitentools 3 mit Geräten und Mengenvariante, zusammengestellt
   von dessen Rechenschicht (src/v3/herleitung.js uebergabe), wie „Übergabe speichern“ sie schreibt. */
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
  // Dieselbe Planung mit Pause (ab Prozesszeitentool 2.18): 30 Minuten je Schicht, gemeinsam genommen. Die Personenstunden sind
  // Arbeitsstunden ohne Pause, daneben stehen Pausen- und Anwesenheitsstunden je Zeile und der Block pause.
  const MP = MOD.beispielModell();
  MP.abdeckung.land = M.abdeckung.land; MP.abdeckung.region = M.abdeckung.region; MP.pbs = M.pbs;
  MP.leistung.forEach((l, i) => { if (M.leistung[i].pb) l.pb = M.leistung[i].pb; });
  MP.stamm = Object.assign({}, MP.stamm, { pausenregelung: 'gemeinsam', pauseMin: 30 });
  const UP = UEB.ohneTarif(MP, MOD.rechneModell(MP));
  if (UP.pause && UP.zeilen.some((z) => z.pausenStunden)) {
    const ziel4 = process.argv[6] || ziel.replace(/\.json$/, '-pause.json');
    require('fs').writeFileSync(ziel4, UEB.json(UP));
    console.log('geschrieben:', ziel4, '– Formatversion 2 mit Pause', JSON.stringify(UP.pause));
  }
}

// Prozesszeitentool 3 mit Geräten: drei Preisbausteine, zwei Funktionen, drei Schichten Montag bis Freitag. Der Schubmaststapler
// trägt den Fahrzeugtyp des Lagerplaners (ffzTyp), der Handscanner nicht, der Routenzug hat keinen Einsatz und fehlt in der Datei.
const v3 = path.join(src, 'v3', 'herleitung.js');
if (require('fs').existsSync(v3)) {
  const fs = require('fs'), PR = require(path.join(src, 'projekt.js')), H = require(v3), G = require(path.join(src, 'v3', 'geraete.js')), A = require(path.join(src, 'v3', 'ablauf.js')), VAR = require(path.join(src, 'v3', 'varianten.js'));
  const UAS = JSON.parse(fs.readFileSync(path.join(src, 'uas-kodes.json'), 'utf8'));
  const S = PR.migriere({}, UAS).state;
  S.stamm.projekt = 'Beispiel mit Geräten'; S.stamm.kunde = 'Musterkunde'; S.stamm.sop = '2027-01-01'; S.stamm.eop = '2029-12-31';
  S.pbs.push({ id: 'pb-we', name: 'Wareneingang Palette', bme: 'Palette', mengen: { 2027: 380000, 2028: 400000, 2029: 600000 } },
    { id: 'pb-ko', name: 'Kommission Position', bme: 'Position', mengen: { 2027: 2800000, 2028: 3000000, 2029: 3200000 } },
    { id: 'pb-va', name: 'Versand Palette', bme: 'Palette', mengen: { 2027: 200000, 2028: 210000, 2029: 300000 } });
  S.quals.push({ id: 'q1', name: 'Staplerfahrer' }, { id: 'q2', name: 'Kommissionierer' });
  S.steps.push({ id: 's1', haupt: '1 Wareneingang', teil: '1.1', schritt: 'Palette einlagern', pb: 'pb-we', qual: 'q1', zeit: 180, anzahl: 1, haeuf: 1 },
    { id: 's2', haupt: '2 Kommissionierung', teil: '2.1', schritt: 'Position greifen und scannen', pb: 'pb-ko', qual: 'q2', zeit: 45, anzahl: 1, haeuf: 1 },
    { id: 's3', haupt: '3 Versand', teil: '3.1', schritt: 'Palette verladen', pb: 'pb-va', qual: 'q1', zeit: 150, anzahl: 1, haeuf: 1 });
  const st = G.dazu(S, 'Schubmaststapler'), sc = G.dazu(S, 'Handscanner'), rz = G.dazu(S, 'Routenzug');
  st.id = 'eq-stapler'; sc.id = 'eq-scanner'; rz.id = 'eq-routenzug';   // feste Kennungen, damit die Datei bei jedem Lauf gleich ist
  st.ffzTyp = 'schubmast';
  A.geraetSetzen(S, S.steps[0], st.id); A.geraetSetzen(S, S.steps[2], st.id); A.geraetSetzen(S, S.steps[1], sc.id);
  VAR.neu(S, 'Zielmenge');
  const erg = H.rechne(S, UAS), V = H.uebergabe(S, erg);
  if (!V || erg.fehler.length) throw new Error('Prozesszeitentool 3: keine Übergabe (' + (erg.fehler || []).join('; ') + ')');
  const ziel3 = process.argv[5] || ziel.replace(/\.json$/, '-geraete.json');
  fs.writeFileSync(ziel3, UEB.json(V));
  console.log('geschrieben:', ziel3, '–', V.zeilen.length, 'Zeilen,', V.geraete.length, 'Geräte:', V.geraete.map((g) => g.name + ' ' + JSON.stringify(g.anzahl)).join(', '));
}
