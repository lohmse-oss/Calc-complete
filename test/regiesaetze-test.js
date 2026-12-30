/* Prüfungen: Regiesätze je Rolle und Tagesart (ENTSCHEIDUNGEN Nr. 109).   node test/regiesaetze-test.js */
const K = require('../src/kalk-kern.js'), RS = require('../src/regiesaetze.js'), A = require('./fall-a.js');
let n = 0, fails = 0;
const ok = (c, t) => { n++; if (!c) { fails++; console.log('FEHLT: ' + t); } }, near = (a, b, t, e = 1e-6) => ok(Math.abs(a - b) <= e, t + ': ' + a + ' statt ' + b);
const SAETZE = { nacht: 0.25, samstag: 0.25, sonntag: 0.5, feiertag: 1 };
const projekt = (f) => { const P = A.projekt(); P.zuschlagswerk = { land: 'DE', saetze: Object.assign({}, SAETZE) }; if (f) f(P); return P; };
const tab = (P, j) => { const R = K.rechne(P); ok(!R.gesperrt, 'rechnet'); return RS.tabelle(P, R, j); };

// Mo–Fr ohne Schichtzuschlag = Satz einer Abrufstunde derselben Funktion (Nr. 24)
{
  const P = projekt((X) => { X.personal[0].schicht = undefined; delete X.schichtzonen; X.preise.push({ id: 'abr', name: 'Abruf', status: 'abruf', funktion: X.personal[0].id, einheit: 'Stunde', stunden: 100 }); });
  const R = K.rechne(P), p = R.personal[0], j = R.jahre[1], z = K.zuschlag(p.stundensatz[j] * (1 + R.ueberleitung.abrufGemeinkosten.satz), K.saetze(P, p.block, j, p.saetze));
  near(p.jahre[j].schichtzuschlag, 0, 'Voraussetzung: ohne Schichtzuschlag');
  near(RS.tabelle(P, R, j).zeilen[0].normal.werktag, z.umsatzMitV, 'Mo–Fr = Abrufsatz');
}
// Zuschlag je Tagesart, von Hand: Grundlohn × Satz × (1 + SV), steuerfreier Teil ohne SV außer Unfallversicherung
{
  const P = projekt(), R = K.rechne(P), T = RS.tabelle(P, R, 2028), p = R.personal[0], L = P.lohn, gl = p.jahre[2028].grundlohn, q = 1 + (p.jahre[2028].pausenQuote || 0), gk = 1 + R.ueberleitung.abrufGemeinkosten.satz;
  const auf = (k) => K.zuschlag(k * q * gk, K.saetze(P, p.block, 2028, p.saetze)).umsatzMitV, frei = Math.min(gl, 25) * (L.svAG - (L.uvAG || 0)), N = T.zeilen[0].normal;
  near(N.samstag - N.werktag, auf(gl * 0.25 * (1 + L.svAG)), 'Samstag: voll beitragspflichtig'); near(N.nacht - N.werktag, auf(gl * 0.25 * (1 + L.svAG) - frei * 0.25), 'Nacht: 25 % beitragsfrei');
  near(N.sonntag - N.werktag, auf(gl * 0.5 * (1 + L.svAG) - frei * 0.5), 'Sonntag'); near(N.feiertag - N.werktag, auf(gl * (1 + L.svAG) - frei), 'Feiertag');
  near(T.zeilen[0].ueber.sonntag - N.sonntag, auf(gl * 0.25 * (1 + L.svAG)), 'Überstunde: 25 % kommen hinzu');
  ok(T.zeilen.length === P.personal.length + P.overhead.length && T.zeilen.some((z) => z.art === 'overhead' && z.normal.werktag > 0) && !T.fehlt.length, 'alle Rollen, auch indirektes Personal');
  const at = tab(projekt((X) => { X.zuschlagswerk.land = 'AT'; }), 2028).zeilen[0].normal; ok(at.nacht > N.nacht, 'außerhalb Deutschlands ohne § 3b');
  const m = tab(projekt((X) => { X.abruf = { ueberstunden: 0.5 }; }), 2028); near(m.zeilen[0].ueber.werktag - m.zeilen[0].normal.werktag, 2 * (T.zeilen[0].ueber.werktag - N.werktag), 'eigener Überstundenzuschlag');
  const lz = RS.tabelle(P, R, 'lz').zeilen[0].normal.werktag, je = R.jahre.map((j) => RS.tabelle(P, R, j).zeilen[0].normal.werktag), mo = R.jahre.map((j) => R.monate[j]);
  near(lz, je.reduce((s, x, i) => s + x * mo[i], 0) / mo.reduce((a, b) => a + b, 0), 'Laufzeit: Mittel nach Monaten');
}
// Fehlende Sätze bleiben offen, nicht 0 %
{
  const T = tab(projekt((X) => { delete X.zuschlagswerk.saetze.sonntag; }), 'lz'); ok(T.zeilen[0].normal.sonntag === null && T.zeilen[0].ueber.sonntag === null && T.fehlt.join() === 'Sonntag', 'fehlender Satz');
  const O = tab(projekt((X) => { delete X.zuschlagswerk; }), 'lz'); ok(O.zeilen[0].normal.werktag > 0 && O.fehlt.length === 4, 'ohne Zuschlagswerk nur Mo–Fr');
}
// Fremdpersonal: Stundensatz und Zuschläge des Dienstleisters
{
  const P = projekt((X) => { X.personal[0] = { id: X.personal[0].id, name: 'Verleih', herkunft: 'fremd', fteNetto: { 2028: 4 }, stundensatz: 30, zuschlag: 0.1, abrechnung: { zuschlaege: { nacht: 0.2, samstag: 0.3 } } }; });
  const R = K.rechne(P), p = R.personal[0], T = RS.tabelle(P, R, 2028).zeilen[0], auf = (k) => K.zuschlag(k, K.saetze(P, p.block, 2028, p.saetze)).umsatzMitV;
  near(T.normal.werktag, auf(33), 'Fremdpersonal Mo–Fr'); near(T.normal.nacht, auf(33 * 1.2), 'Fremdpersonal Nacht'); near(T.ueber.samstag, auf(33 * 1.55), 'Fremdpersonal Überstunde Samstag'); ok(T.normal.sonntag === null, 'nicht vereinbarter Satz fehlt');
}
console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Regiesätze je Rolle: alle ' + n + ' Prüfungen bestanden'); process.exit(fails ? 1 : 0);
