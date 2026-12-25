/* Kilometer je Jahr als Bezugsgröße für Diesel und Maut (ENTSCHEIDUNGEN Nr. 90). Sollwerte von Hand gerechnet. Aufruf: node test/kilometer-test.js */
'use strict';
const K = require('../src/kalk-kern.js'), KM = require('../src/kilometer.js'), UE = require('../src/uebernahme.js'), SC = require('../src/schema.js'), A = require('./fall-a.js');
const UG = require('./daten/pzt-uebergabe-beispiel-geraete.json');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
function nah(a, b, t, d) { ok(typeof a === 'number' && Math.abs(a - b) <= (d || 1e-6), t + ': ' + a + ' statt ' + b); }
const copy = (x) => JSON.parse(JSON.stringify(x)), summe = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const J = K.zeitachse(A.projekt().zeitraum.sop, A.projekt().zeitraum.eop).jahre, PB = A.projekt().preise.map((p) => p.id), je = (v) => J.reduce((o, j) => { o[j] = v; return o; }, {});
const linie = (id, pb, km) => ({ id, name: 'Tour ' + id, preisbaustein: pb, fahrten: je(100), kilometer: typeof km === 'number' ? je(km) : km });
const mit = (fahrten, pos) => { const P = A.projekt(); P.fahrten = fahrten; P.positionen.push(Object.assign({ id: 'di', block: 'opex', art: 'verbrauch', name: 'Diesel', bezug: 'kilometer', preisMonat: 1.5, menge: 0.3 }, pos)); return P; };
const pos = (r) => r.positionen.find((x) => x.id === 'di');

// Rechnen: 100.000 km × 0,3 l × 1,50 €, auch im angebrochenen Jahr ungekürzt (die Kilometer sind schon anteilig)
{
  const P = mit([linie('a', PB[0], 100000)]); P.verteilung.di = KM.verteilung(P, P.positionen.find((x) => x.id === 'di'));
  const r = K.rechne(P), x = pos(r);
  ok(!r.gesperrt, 'rechnet: ' + (r.fehler || []).join('; '));
  J.forEach((j) => { nah(x.kosten[j], 45000, 'Diesel ' + j); nah(x.bezugsmenge[j].menge, 100000, 'Kilometer ' + j); });
  ok(P.verteilung.di.anteile[PB[0]] === 1 && x.folgt === PB[0], 'ganz auf den Preisbaustein, folgt dessen Menge');
  ok(!SC.pruefe(P).fehler.length, 'Schema: ' + SC.pruefe(P).fehler.join('; '));
}
// Zwei Verbindungen: eine gewählt, alle, Jahr ohne Angabe wie Vorjahr
{
  const l2 = linie('b', PB[1] || PB[0], { [J[0]]: 40000 }), P = mit([linie('a', PB[0], 100000), l2]), x = P.positionen.find((y) => y.id === 'di');
  nah(KM.menge(P, x, J[0], J), 140000, 'alle Verbindungen'); nah(KM.menge(P, x, J[J.length - 1], J), 140000, 'fehlendes Jahr wie Vorjahr');
  if (PB.length > 1) { const v = KM.verteilung(P, x); ok(KM.folgt(P, x) === null && Object.keys(v.treiber || v.anteile).length === 2, 'mehrere Preisbausteine: nach Kilometern verteilt'); }
  x.bezugsgroesse = 'b'; nah(KM.menge(P, x, J[0], J), 40000, 'eine Verbindung');
  x.bezugsgroesse = 'weg'; ok(K.rechne(P).gesperrt && /Verbindung nicht mehr vorhanden/.test(K.rechne(P).fehler.join()), 'entfallene Verbindung sperrt');
  delete x.bezugsgroesse; delete P.fahrten; ok(/Kilometer fehlen/.test(K.rechne(P).fehler.join()), 'ohne Kilometer sperrt');
}
// Treiber: Kosten nach gefahrenen Kilometern
{
  const P = { preise: [{ id: 'p', mengen: { 2027: 1000 } }, { id: 'q', mengen: { 2027: 500 } }], fahrten: [{ id: 'a', preisbaustein: 'p', kilometer: { 2027: 30000 } }, { id: 'b', preisbaustein: 'q', kilometer: { 2027: 10000 } }] };
  ok(JSON.stringify(KM.verteilung(P, {}).treiber) === '{"p":30,"q":20}', 'Kilometer je Einheit');
}
// Angeboten nur, wo es passt
{
  const P = { fahrten: [linie('a', 'p', 5)] }, p = (name, o) => KM.passt(P, Object.assign({ name, block: 'opex' }, o));
  ['Diesel', 'Lkw-Maut', 'AdBlue', 'Shuttle Werk 2', 'Kosten je km', 'Fahrzeugreinigung'].forEach((t) => ok(p(t), 'angeboten: ' + t));
  ['Folie', 'Strom Halle', 'Büromaterial', 'Automaten', 'Neue Position', ''].forEach((t) => ok(!p(t), 'nicht angeboten: ' + t));
  ok(!p('LKW', { pzt: 'e1' }) && !p('Stellplatz LKW', { block: 'miete' }), 'nicht am Fahrzeug aus dem Prozesszeitentool, nicht bei Flächen');
  ok(!KM.passt({}, { name: 'Diesel', block: 'opex' }), 'ohne Kilometer nicht angeboten'); ok(KM.passt({}, { name: 'x', bezug: 'kilometer' }), 'gewählt bleibt sichtbar');
}
// Übernahme aus dem Prozesszeitentool
{
  const js = UG.jahre, pb = UG.pbs[0].id, U = Object.assign(copy(UG), { fahrten: [{ id: 'f1', name: 'Werk 2', preisbaustein: pb, fahrten: { [js[0]]: 2500 }, kilometer: { [js[0]]: 75000, x: 1, [js[1]]: -5 } }, { id: 'f2', name: 'Werk 3', preisbaustein: 'fremd', fahrten: { [js[0]]: 10 }, kilometer: {} }] });
  const o = { preisbausteine: { [pb]: PB[0] } }, r = UE.uebernimm(A.projekt(), U, o), N = r.projekt, h = r.hinweise.join('\n');
  ok(N.fahrten.length === 2 && N.fahrten[0].preisbaustein === PB[0] && N.fahrten[0].kilometer[js[0]] === 75000 && N.fahrten[0].kilometer[js[1]] === 0, 'Verbindungen übernommen, Jahr ohne Fahrten zählt 0');
  ok(N.fahrten[1].preisbaustein === undefined && !Object.keys(N.fahrten[1].kilometer).length, 'unbekannter Preisbaustein bleibt leer');
  ok(/negativer Jahreswert/.test(h) && /ohne Strecke, keine Kilometer: Werk 3/.test(h) && /je Kilometer rechnen/.test(h), 'Hinweise');
  ok(!SC.pruefe(N).fehler.length, 'Schema nach Übernahme');
  N.positionen.push({ id: 'di', block: 'opex', name: 'Diesel', bezug: 'kilometer', preisMonat: 1, menge: 1 }); N.verteilung.di = { quelle: 'prozesszeitentool', anteile: { weg: 1 } };
  const r2 = UE.uebernimm(N, U, o); ok(r2.projekt.verteilung.di.anteile[PB[0]] === 1 && !/je Kilometer rechnen/.test(r2.hinweise.join()), 'erneute Übernahme zieht die Verteilung nach, Hinweis nur einmal');
  N.verteilung.di = { anteile: { [PB[0]]: 0.5 } }; ok(UE.uebernimm(N, U, o).projekt.verteilung.di.anteile[PB[0]] === 0.5, 'Verteilung von Hand bleibt');
  ok(UE.uebernimm(N, UG, o).projekt.fahrten.length === 2, 'Übergabe ohne Block lässt Verbindungen stehen');
  const leer = UE.uebernimm(N, Object.assign(copy(UG), { fahrten: [] }), o); ok(!leer.projekt.fahrten && /Diesel: Kilometer fehlen/.test(leer.hinweise.join()), 'leerer Block entfernt sie und meldet die Position');
}
console.log('kilometer-test: ' + (n - fails) + '/' + n + ' bestanden'); process.exit(fails ? 1 : 0);
