/* Hilfsrechnung Schichtplan (src/schichthilfe.js) und Rechenbaustein des Prozesszeitentools (src/pzt/):
 * Wochentage und Uhrzeiten lesen, Stunden je Jahr, Nachtschicht über Mitternacht, Halbstundenschicht, Gewichtung nach Köpfen,
 * steuerfreier Teil nur für Deutschland, ohne Zuschlagswerk kein Zuschlag, Teiljahre, Gleichheit der Kopien mit dem Prozesszeitentool.
 * Aufruf: node test/schichthilfe-test.js */
const fs = require('fs'), path = require('path');
const H = require('../src/schichthilfe.js'), ABD = require('../src/pzt/abdeckung.js'), SC = require('../src/schema.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => ok(typeof ist === 'number' && Math.abs(ist - soll) <= (tol || 1e-9) * Math.max(1, Math.abs(soll)), label + ' (ist ' + ist + ', soll ' + soll + ')');
const IG = H.zuschlagswerke()['DE-IGBAU'];
const nurNacht = Object.assign({}, IG, { saetze: { nacht: 0.25, samstag: 0, sonntag: 0, feiertag: 0 }, sonder: [] });
const drei = (k) => ({ schichten: [{ name: 'Früh', von: '06:00', bis: '14:00', tage: 'Mo–Fr', koepfe: k[0] }, { name: 'Spät', von: '14:00', bis: '22:00', tage: 'Mo–Fr', koepfe: k[1] }, { name: 'Nacht', von: '22:00', bis: '06:00', tage: 'So–Do', koepfe: k[2] }] });

// ── Eingaben lesen ──
ok(JSON.stringify(H.tage('Mo–Fr')) === '[0,1,2,3,4]', 'Mo–Fr');
ok(JSON.stringify(H.tage('So-Do')) === '[0,1,2,3,6]', 'So-Do über das Wochenende');
ok(JSON.stringify(H.tage('Mo, Mi, Fr')) === '[0,2,4]', 'Aufzählung');
ok(JSON.stringify(H.tage('alle')) === '[0,1,2,3,4,5,6]' && JSON.stringify(H.tage('Mo–So')) === '[0,1,2,3,4,5,6]', 'alle Tage');
ok(JSON.stringify(H.tage('Mo bis Sa')) === '[0,1,2,3,4,5]', '„bis“');
ok(H.tage('xx') === null && H.tage('') === null, 'unbekannte Tage');
ok(H.uhrzeit('06:00') === 6 && H.uhrzeit('15:30') === 15.5 && H.uhrzeit('6') === 6 && H.uhrzeit('15,5') === 15.5 && H.uhrzeit(9.5) === 9.5, 'Uhrzeiten');
ok(H.uhrzeit('25:00') === null && H.uhrzeit('abc') === null && H.uhrzeit('') === null, 'ungültige Uhrzeiten');
ok(H.pruefe({ schichten: [{ von: 'x', bis: '14:00', tage: 'Mo', koepfe: 1 }] }).length === 1, 'Prüfung meldet falschen Beginn');
ok(H.rechne({ schichten: [] }, { jahre: [2027] }).fehler.length === 1, 'ohne Schicht: Fehler');

// ── Stunden: 9,5-h-Schicht Mo–Fr in einem Jahr ohne Land (keine Feiertage) ──
{
  const e = H.rechne({ schichten: [{ von: '06:00', bis: '15:30', tage: 'Mo–Fr', koepfe: 2 }] }, { jahre: [2027] });
  ok(e.fehler.length === 0 && e.hinweise.some((x) => /Land fehlt/.test(x)) && e.hinweise.some((x) => /Kein Zuschlagswerk/.test(x)), 'Hinweise ohne Land und Zuschlagswerk');
  near(e.jahre[2027].stunden, 2 * 9.5 * 261, '2027: 261 Werktage × 9,5 h × 2 Köpfe');
  ok(e.jahre[2027].zuschlag === null && e.jahre[2027].steuerfrei === null, 'ohne Zuschlagswerk kein Zuschlag');
  near(e.wocheStunden, 2 * 9.5 * 5, 'Regelwoche');
}
// ── Feiertage: NW 2027 hat 7 Feiertage Mo–Fr; Ruhe zieht sie ab, Betrieb nicht ──
{
  const hr = { schichten: [{ von: '06:00', bis: '14:00', tage: 'Mo–Fr', koepfe: 1 }] };
  const ruhe = H.rechne(hr, { jahre: [2027], land: 'DE', region: 'NW' }), betrieb = H.rechne(Object.assign({ feiertage: 'betrieb' }, hr), { jahre: [2027], land: 'DE', region: 'NW' });
  near(ruhe.jahre[2027].stunden, 8 * (261 - 7), 'Ruhe an Feiertagen');
  near(betrieb.jahre[2027].stunden, 8 * 261, 'Betrieb an Feiertagen');
  ok(H.feiertageWerktage('DE', 'NW', 2027) === 7 && H.hatFeiertage('DE') && !H.hatFeiertage('PL'), 'Feiertage Mo–Fr aus dem Baustein');
}
// ── Nachtschicht über Mitternacht: nur Nacht 25 % → 22–6 Uhr ganz Nacht; drei gleich besetzte Schichten → 1/3 × 25 % ──
{
  const e = H.rechne(drei([1, 1, 1]), { jahre: [2027], land: 'DE', region: 'NW', zuschlagswerk: nurNacht });
  near(e.jahre[2027].zuschlag, 0.25 / 3, 'drei Schichten, eine Nacht: ein Drittel des Nachtsatzes', 0.01);
  near(e.jahre[2027].steuerfrei, e.jahre[2027].zuschlag, 'steuerfrei ≤ 25 % Nacht: ganz steuerfrei', 1e-9);
  const g = H.rechne(drei([12, 11, 5.6]), { jahre: [2027], land: 'DE', region: 'NW', zuschlagswerk: nurNacht });
  ok(g.jahre[2027].zuschlag < e.jahre[2027].zuschlag, 'weniger Köpfe in der Nacht: kleinerer gewichteter Zuschlag');
  near(g.jahre[2027].zuschlag, 0.25 * 5.6 * 8 * 5 / (12 * 8 * 5 + 11 * 8 * 5 + 5.6 * 8 * 5), 'nach Köpfen gewichtet', 0.02);
}
// ── IG BAU: Sonntag 22–24 Uhr zählt mit dem Sonntagssatz; § 3b nur für Deutschland ──
{
  const e = H.rechne(drei([1, 1, 1]), { jahre: [2027], land: 'DE', region: 'NW', zuschlagswerk: IG });
  ok(e.jahre[2027].zuschlag > 0.25 / 3, 'IG BAU: Sonntagsanteil der Nachtschicht erhöht den Zuschlag');
  ok(e.jahre[2027].steuerfrei > 0 && e.jahre[2027].steuerfrei <= e.jahre[2027].zuschlag, 'steuerfreier Teil höchstens der Zuschlag');
  const at = H.rechne(drei([1, 1, 1]), { jahre: [2027], land: 'AT', zuschlagswerk: Object.assign({}, nurNacht, { land: 'AT' }) });
  ok(at.jahre[2027].zuschlag > 0 && at.jahre[2027].steuerfrei === null && at.hinweise.some((x) => /§ 3b/.test(x)), 'Österreich: Zuschlag ja, steuerfreier Teil nein');
  // Gleicher Zuschlag wie der Baustein direkt für ein gleichwertiges Regime
  const rg = H.regimeAus({ von: '22:00', bis: '06:00', tage: 'So–Do' }, 'ruhe'), r = Object.assign({}, IG, { land: 'DE' });
  const z = ABD.zuschlagBerechnen(ABD.kategorieStunden(rg, 2027, { land: 'DE', region: 'NW' }, r), r, { s: 1 });
  const nur = H.rechne({ schichten: [{ von: '22:00', bis: '06:00', tage: 'So–Do', koepfe: 3 }] }, { jahre: [2027], land: 'DE', region: 'NW', zuschlagswerk: IG });
  near(nur.jahre[2027].zuschlag, z.aequivalent / z.stunden, 'Hilfsrechnung = Rechenbaustein des Prozesszeitentools');
}
// ── Teiljahr: Start 1.7. halbiert ungefähr die Stunden ──
{
  const hr = { schichten: [{ von: '06:00', bis: '14:00', tage: 'Mo–Fr', koepfe: 1 }] };
  const ganz = H.rechne(hr, { jahre: [2027] }).jahre[2027].stunden, halb = H.rechne(hr, { jahre: [2027], von: '2027-07-01' }).jahre[2027].stunden;
  ok(halb > 0.45 * ganz && halb < 0.55 * ganz, 'Teiljahr ab 1.7.: rund die Hälfte (' + halb + ' von ' + ganz + ')');
}
// ── Schema: neue Felder sind gültig ──
{
  const P = require('./fall-a.js').projekt();
  P.kalender.land = 'DE'; P.kalender.region = 'NW'; P.zuschlagswerk = JSON.parse(JSON.stringify(IG));
  P.personal[0].hilfsrechnung = Object.assign({ feiertage: 'ruhe', uebernommen: true }, drei([2, 2, 1]));
  const r = SC.pruefe(P);
  ok(r.ok && !r.fehler.length && !r.hinweise.length, 'Schema: Land, Zuschlagswerk und Hilfsrechnung ohne Fehler und Hinweise ' + JSON.stringify(r.fehler.concat(r.hinweise)));
  P.zuschlagswerk.kumulieren = 'irgendwie';
  ok(!SC.pruefe(P).ok || SC.pruefe(P).hinweise.length > 0, 'Schema: unbekannte Kumulierung fällt auf');
}
// ── Kopien des Rechenbausteins: gleich mit dem Prozesszeitentool, wenn es daneben liegt ──
{
  const pzt = [['..', '..'], ['..', '..', '..']].map((r) => path.join(__dirname, ...r, 'Prozessplaner', 'src')).find((d) => fs.existsSync(d)) || '';
  if (fs.existsSync(pzt)) ok(fs.readFileSync(path.join(pzt, 'v3/app/02e-datumsfeld.js'), 'utf8') === fs.readFileSync(path.join(__dirname, '..', 'src', 'app', '02d-datumsfeld.js'), 'utf8'), 'Datumsfeld ist gleich wie im Prozesszeitentool (node tools/pzt-sync.js)');
  if (fs.existsSync(pzt)) ['abdeckung.js', 'arbeitsanzeige.js', 'feiertage.js', 'mappe.js', 'pruefvermerke.js', 'zahl.js'].forEach((d) => ok(fs.readFileSync(path.join(pzt, d), 'utf8') === fs.readFileSync(path.join(__dirname, '..', 'src', 'pzt', d), 'utf8'), 'src/pzt/' + d + ' gleich dem Prozesszeitentool (node tools/pzt-sync.js)'));
  else console.log('Hinweis: Prozessplaner nicht daneben, Gleichheit der Kopien nicht geprüft');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Hilfsrechnung Schichtplan: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
