/* Staffelpreise, Rundung, Preisvorschläge (ENTSCHEIDUNGEN Nr. 77 bis 79). Die Sollwerte sind von Hand gerechnet und stehen im Test;
 * unabhängige Referenzfälle stehen aus (docs/OFFENE-PUNKTE.md). Aufruf: node test/preis-test.js */
'use strict';
const K = require('../src/kalk-kern.js'), ST = require('../src/staffel.js'), PV = require('../src/preisvorschlag.js'), RK = require('../src/risiko.js'), SC = require('../src/schema.js'), A = require('./fall-a.js');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
function nah(a, b, t, d) { ok(Math.abs(a - b) <= (d || 1e-6), t + ': ' + a + ' statt ' + b); }
const stufen = [{ ab: 0, preis: 10 }, { ab: 100, preis: 8 }, { ab: 200, preis: 5 }];
const S = (art, periode, g) => Object.assign({ art, periode, stufen }, g === undefined ? {} : { grundpreis: g });

// Knapp unter, auf und über jeder Grenze, alle Arten
[['gesamt', undefined, [[99, 990], [100, 800], [101, 808], [199, 1592], [200, 1000], [201, 1005]]],
  ['intervall', undefined, [[99, 990], [100, 1000], [101, 1008], [199, 1792], [200, 1800], [201, 1805]]],
  ['grundpreis', 50, [[0, 50], [99, 1040], [100, 850], [101, 858], [199, 1642], [200, 1050], [201, 1055]]]
].forEach(([art, g, L]) => L.forEach(([m, soll]) => nah(ST.betrag(S(art, 'jahr', g), m).betrag, soll, art + ' bei ' + m)));
{
  const G = ST.grenzfaelle(S('gesamt', 'jahr')); ok(G.length === 2, 'je Grenze ein Fall'); nah(G[0].unter.betrag, 990, 'darunter'); nah(G[0].auf.betrag, 800, 'darauf'); nah(G[0].ueber.betrag, 808, 'darüber'); nah(G[0].sprung, -190, 'Rechnung fällt');
  ok(ST.grenzfaelle(S('intervall', 'jahr')).every((g) => g.sprung === 0), 'Intervall fällt nie');
}
// Angebrochene Periode: Grenzen und Grundpreis anteilig
nah(ST.betrag(S('gesamt', 'jahr'), 50, { anteil: 0.5 }).betrag, 400, 'halbes Jahr, Grenze 50');
nah(ST.betrag(S('grundpreis', 'jahr', 50), 49, { anteil: 0.5 }).betrag, 515, 'halber Grundpreis');
// Bezugsperioden: zwei Jahre, 120 und 120
{
  const voll = Array(12).fill(1), Z = { jahre: [1, 2], monate: { 1: 12, 2: 12 }, gewichte: { 1: voll, 2: voll }, saison: null }, M = { 1: 120, 2: 120 };
  nah(ST.umsatz(S('gesamt', 'jahr'), M, Z).summe, 1920, 'je Jahr');
  nah(ST.umsatz(S('gesamt', 'laufzeit'), M, Z).summe, 1200, 'über die Laufzeit gilt die Endstufe für alles');
  const I = ST.umsatz(S('intervall', 'laufzeit'), M, Z); nah(I.je[1].umsatz, 1160, 'Laufzeit Intervall, Jahr 1'); nah(I.je[2].umsatz, 840, 'Jahr 2 zählt weiter'); nah(I.summe, 2000, 'Summe');
  nah(ST.umsatz(S('grundpreis', 'laufzeit', 50), M, Z).summe, 1250, 'ein Grundpreis über die Laufzeit');
  nah(ST.umsatz(S('gesamt', 'monat'), { 1: 1200, 2: 1188 }, Z).summe, 12 * 800 + 12 * 990, 'je Monat');
  const saison = [2, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  nah(ST.umsatz(S('gesamt', 'monat'), { 1: 1200, 2: 0 }, Object.assign({}, Z, { saison })).je[1].umsatz, 1000 + 10 * 800, 'je Monat mit Saison');
  nah(ST.umsatz(S('grundpreis', 'monat', 50), { 1: 0, 2: 0 }, Z).summe, 1200, 'Grundpreis ohne Menge');
}
ok(!ST.pruefe(S('gesamt', 'jahr')).length, 'gültig');
[[{ art: 'x', stufen }, /unbekannt/], [{ art: 'gesamt', stufen: [] }, /mindestens eine/], [{ art: 'gesamt', stufen: [{ ab: 5, preis: 1 }] }, /beginnt bei 0/], [{ art: 'gesamt', stufen: [{ ab: 0, preis: 1 }, { ab: 0, preis: 1 }] }, /nicht über/],
  [{ art: 'gesamt', stufen: [{ ab: 0 }] }, /Preis/], [S('grundpreis', 'jahr'), /Grundpreis fehlt/], [S('gesamt', 'woche'), /Bezugsperiode/]].forEach(([s, re]) => ok(ST.pruefe(s).some((t) => re.test(t)), 'Prüfung ' + re));

// Im Kern
const P0 = A.projekt(), R0 = K.rechne(P0), staffel = { art: 'gesamt', periode: 'jahr', stufen: [{ ab: 0, preis: 1.8 }, { ab: 305000, preis: 1.6 }] };
const mit = (f) => { const P = A.projekt(); f(P); return P; }, kt = (R, id) => R.kostentraeger.find((p) => p.id === id);
{
  const P = mit((x) => { x.preise[1].staffel = staffel; }), R = K.rechne(P), p = kt(R, 'pb2');
  // 2030 nur ein halbes Jahr: Grenze 152.500, Menge 160.000 → untere Stufe 1,60
  nah(p.umsatz, 300000 * 1.8 + 310000 * 1.6 + 160000 * 1.6, 'Umsatz aus der Staffel', 0.01); ok(p.quelle === 'staffel' && p.staffel.je[2028].stufe === 0 && p.staffel.je[2029].stufe === 1, 'Stufe je Jahr');
  nah(R.laufzeitumsatz.angebot, R.kostentraeger.reduce((s, x) => s + x.umsatz, 0), 'Laufzeitumsatz', 0.01);
  const U = R.ueberleitung; ok(U.zeilen.some((z) => z.art === 'staffel' && z.ampel === 'rot'), 'Überleitung verlangt eine Begründung');
  { const x = SC.pruefe(P); ok(!JSON.stringify(x).match(/staffel/i), 'Schema: ' + JSON.stringify(x).slice(0, 200)); } ok(kt(K.rechne(P, { excel: true }), 'pb2').quelle === 'kalkulation', 'Excel-Modus ohne Staffel');
  P.preise[1].preisVonHand = 2; ok(K.rechne(P).fehler.some((t) => /zugleich/.test(t)), 'Staffel und Preis von Hand schließen sich aus');
  { const Q = mit((x) => { x.preise[1].staffel = staffel; }), RQ = K.rechne(Q), L = RK.lauf(RK.basis(Q), [], [], []); nah(L.umsatz, RQ.laufzeitumsatz.angebot, 'Risikolauf ohne Streuung trifft die Rechnung', 0.01); }
  const W = PV.mengenwirkung(P0, R0, 'pb2', staffel, [1, 0.9]); nah(W[1].umsatz, 270000 * 1.8 + 279000 * 1.8 + 144000 * 1.8, 'Wirkung bei 90 % Menge', 0.01);
}
{ // Gleitklausel schreibt Stufenpreise fort
  const P = mit((x) => { x.preisregel = 'gleitklausel'; x.preise[1].staffel = staffel; }), p = kt(K.rechne(P), 'pb2'); ok(p.index[2029] > 1, 'Index'); nah(p.preise[2029], Math.round(1.6 * p.index[2029] * 1e4) / 1e4, 'Stufenpreis mit Index', 1e-9);
}
// Rundung
nah(K.rundePreis(1.234, 2), 1.23, 'kaufmännisch'); nah(K.rundePreis(1.231, 2, 'auf'), 1.24, 'auf'); nah(K.rundePreis(1.239, 2, 'ab'), 1.23, 'ab'); nah(K.rundePreis(1.24, 2, 'auf'), 1.24, 'glatter Preis bleibt'); nah(K.rundePreis(1.15, 2, 'ab'), 1.15, 'auch bei Gleitkommafehler');
{
  const L = PV.rundungen(P0, R0), x = L.find((y) => y.id === 'pb1'), w = x.wahl.find((y) => y.stellen === 1 && y.rundung === 'auf');
  ok(x.wahl.filter((y) => y.aktuell).length === 1, 'heutige Rundung einmal in der Liste');
  L.forEach((y) => y.wahl.slice(0, 12).forEach((v) => { // Vorschau = Rechnung danach
    const R = K.rechne(mit((P) => { const p = P.preise.find((z) => z.id === y.id); p.nachkommastellen = v.stellen; if (v.rundung) p.rundung = v.rundung; })); nah(R.ueberleitung.laufzeitumsatz, v.umsatz, y.id + ' Umsatz ' + v.stellen + v.rundung, 0.05); nah(R.ueberleitung.grossProfit, v.gp, y.id + ' GP', 0.05);
  }));
  const P = mit((q) => { q.nachkommastellen = 2; q.zielvorgaben = [{ id: 'z', art: 'obergrenze', preisbaustein: 'pb1', wert: w.preis - 0.01 }]; }), y = PV.rundungen(P, K.rechne(P)).find((q) => q.id === 'pb1');
  ok(y.wahl.every((v) => v.stellen <= 2 && v.preis < w.preis), 'Stellen des Kunden und Obergrenze gelten');
}
{
  const P = mit((x) => { x.nachkommastellen = 2; x.preise[0].preisVonHand = { 2028: 16.4137, 2029: 16.4 }; x.preise[1].staffel = { art: 'gesamt', stufen: [{ ab: 0, preis: 1.805 }] }; }), L = PV.zuVieleStellen(P);
  ok(L.length === 2 && L[0].feld === 'preise.0.preisVonHand.2028' && L[0].gerundet === 16.41 && L[1].feld === 'preise.1.staffel.stufen.0.preis', 'zu viele Stellen gefunden'); ok(!PV.zuVieleStellen(mit((x) => { x.preise[0].preisVonHand = 16.4137; })).length, 'ohne Vorgabe kein Hinweis');
}
// Preisstruktur
{
  const P = mit((x) => { x.zielvorgaben = [{ id: 'z', art: 'obergrenze', preisbaustein: 'pb1', wert: 15 }]; }), R = K.rechne(P), D = PV.struktur(P, R), z = D.zeilen.find((y) => y.id === 'pb1');
  ok(z.vorschlag === 15 && z.grund === 'Obergrenze', 'Obergrenze gehalten'); ok(Math.abs(D.stand.umsatz - D.ziel) < 100, 'Umsatz bleibt');
  const Q = JSON.parse(JSON.stringify(P)); D.zeilen.forEach((y) => { const p = y.geaendert && Q.preise.find((v) => v.id === y.id); if (p) p.preisVonHand = y.preise; }); const RQ = K.rechne(Q); nah(RQ.ueberleitung.laufzeitumsatz, D.stand.umsatz, 'Vorschau = Rechnung danach', 0.05); nah(RQ.ueberleitung.grossProfit, D.stand.gp, 'GP danach', 0.05);
  P.zielvorgaben = [{ id: 'b', art: 'budget', wert: 3500000 }]; P.gpMindest = 0.15; const E = PV.struktur(P, K.rechne(P)); ok(E.stand.umsatz <= 3500000 && E.stand.umsatz > 3499000, 'Budget nicht überschritten'); ok(!E.stand.haeltMindest && E.umsatzMindestGp > 3500000, 'Mindest-GP verletzt und benannt');
  const nl = R0.ueberleitung.nl / R0.ueberleitung.laufzeitumsatz, u = E.umsatzMindestGp, kosten = R0.ueberleitung.laufzeitumsatz * (1 - nl) - R0.ueberleitung.grossProfit; nah((u * (1 - nl) - kosten) / u, 0.15, 'nötiger Umsatz trifft das Minimum');
  P.zielvorgaben = P.preise.map((p, i) => ({ id: 'e' + i, art: 'einzelpreis', preisbaustein: p.id, wert: 1 })); ok(PV.struktur(P, K.rechne(P)).fehlt > 1e6, 'Fehlbetrag, wenn alles fest ist');
}
{ const L = PV.jahrespreise(P0); ok(L.length === K.REGELN.length && L.filter((x) => x.aktuell).length === 1, 'jede Preisregel'); L.forEach((x) => { const R = K.rechne(mit((P) => { P.preisregel = x.regel; })); nah(x.umsatz, R.ueberleitung.laufzeitumsatz, x.regel, 0.01); }); }
// Vorgeschlagene Staffeln decken ab der Mindestmenge in jeder Periode, dicht an den Grenzen geprüft
ST.ARTEN.forEach((art) => ['jahr', 'laufzeit'].forEach((periode) => {
  const D = PV.staffel(P0, R0, 'pb2', { art, periode }), W = PV.mengenwirkung(P0, R0, 'pb2', D.staffel, [0.82, 0.9, 0.95, 1, 1.05, 1.1, 1.2]);
  ok(!ST.pruefe(D.staffel).length, art + ' gültig'); ok(D.staffel.stufen.every((s, i, L) => !i || s.preis <= L[i - 1].preis), art + ' Preise fallen'); if (periode === 'laufzeit') ok(D.mindestmenge < 770000, 'Mengen über die Laufzeit');
  W.forEach((w) => { const m = {}; m.pb2 = w.faktor; const x = K.rechne(P0, { mengen: m }).szenario.kostentraeger.pb2.umsatzKalkuliert; ok(w.umsatz >= x - 1, art + ' ' + periode + ' deckt bei ' + w.faktor + ': ' + Math.round(w.umsatz) + ' statt ' + Math.round(x)); });
}));
console.log('preis-test: ' + (n - fails) + '/' + n + ' bestanden'); process.exit(fails ? 1 : 0);
