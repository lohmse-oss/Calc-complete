/* Nachrechnung von Rechenkern und Übernahme an kleinen Fällen, deren Ergebnis von Hand feststeht (ENTSCHEIDUNGEN Nr. 110).
   Aufruf: node test/nachrechnung-test.js */
'use strict';
const S = '../src/', K = require(S + 'kalk-kern.js'), G = require(S + 'plan-guv.js'), RS = require(S + 'risiko.js'), PV = require(S + 'preisvorschlag.js'), RG = require(S + 'regiesaetze.js');
const SC = require(S + 'schema.js'), UE = require(S + 'uebernahme.js'), TI = require(S + 'tabellen-import.js');
let n = 0, fails = 0;
const ok = (c, t) => { n++; if (!c) { fails++; console.log('FEHLT: ' + t); } }, near = (a, b, t, e = 1e-6) => ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), t + ': ' + a + ' statt ' + b);
const kopie = (x) => JSON.parse(JSON.stringify(x));
const P = (x) => Object.assign({ zeitraum: { sop: '2028-01-01', eop: '2029-12-31' }, kalender: { feiertage: 10, urlaub: 30, krankheit: 15, freistellung: 0, stundenTag: 8, azSchicht: 8, kundenAT: 250 },
  saetze: { standard: {} }, lohn: { tarif: { 4: 20 }, svAG: 0.2, praemien: 0, lohnnebengemeinkosten: 0, steigerungStandard: 0, steigerungOverhead: 0 }, kapital: { zins: 0, wartung: 0 }, preise: [], personal: [], overhead: [], capex: [], positionen: [], verteilung: {} }, x);
const r = (Q) => { const s = SC.pruefe(Q), R = K.rechne(Q); ok(s.ok, 'Schema: ' + JSON.stringify(s.fehler)); ok(!R.gesperrt, 'rechnet: ' + JSON.stringify(R.fehler)); return R; };
const pr = (mengen, x) => [Object.assign({ id: 'a', name: 'A', mengen }, x)], eins = (id) => ({ [id]: { anteile: { a: 1 } } });

// ---------- Menge nur im ersten Jahr gilt „wie Vorjahr“, auch als Bezugsgröße
[{ 2028: 1000 }, { 2028: 1000, 2029: 1000 }].forEach((m) => {
  const R = r(P({ preise: pr(m), positionen: [{ id: 'x', name: 'V', block: 'opex', bezug: 'leistung', bezugsgroesse: 'a', preisMonat: 2, menge: 3 }], verteilung: eins('x') }));
  near(R.positionen[0].kosten[2029], 6000, 'Verbrauch 2029'); near(R.kostentraeger[0].preis, 6, 'Preis je Einheit');
  const Q = P({ preise: pr({ 2028: 1, 2029: 1 }), positionen: [{ id: 'g', name: 'Stapler', block: 'opex', art: 'leasing', preisMonat: 800, menge: m[2029] ? { 2028: 3, 2029: 3 } : { 2028: 3 } }], verteilung: eins('g'), regiesaetze: [{ id: 'g', quelle: 'g', auslastung: 0.4 }] });
  near(r(Q).regiesaetze[0].jahr[2029].vollkosten, 14.4, 'Regiesatz des Geräts 2029');
});
// ---------- Option nach einem angebrochenen Jahr: volle Jahresmenge
{
  const R = r(P({ zeitraum: { sop: '2028-01-01', eop: '2029-06-30', optionBis: '2030-12-31' }, preise: pr({ 2028: 1000, 2029: 500 }), positionen: [{ id: 'x', name: 'V', block: 'opex', bezug: 'leistung', bezugsgroesse: 'a', preisMonat: 10, menge: 1 }], verteilung: eins('x') }));
  near(R.option.jeJahr[2030].umsatz, 10000, 'Option 2030: Umsatz'); near(R.option.jeJahr[2030].selbstkosten, 10000, 'Option 2030: Kosten der vollen Menge'); near(R.option.jeJahr[2029].selbstkosten, 5000, 'Option 2029: halbes Jahr');
}
// ---------- Grundpreisstaffel: kein Grundpreis in einem Jahr ohne Menge, in Kern, Risiko und Mengenwirkung
{
  const Q = P({ preise: pr({ 2028: 1000, 2029: 0 }, { begruendung: 'x', staffel: { art: 'grundpreis', periode: 'jahr', grundpreis: 12000, stufen: [{ ab: 0, preis: 5 }] } }), positionen: [{ id: 'x', name: 'V', block: 'opex', preisMonat: 500, menge: 1 }], verteilung: eins('x') });
  const R = r(Q), d = RS.parameter(Q).params, X = RS.lauf(RS.basis(Q), d, d.map((p) => p.basis), []);
  near(R.laufzeitumsatz.angebot, 17000, 'Kern'); near(X.umsatz, 17000, 'Risiko'); near(X.ergebnis, R.ueberleitung.ebita, 'Risiko: Ergebnis'); near(PV.mengenwirkung(Q, R, 'a', Q.preise[0].staffel, [1])[0].umsatz, 17000, 'Mengenwirkung');
}
// ---------- Personal: Saisonspitze im Lohnmonitor, Fremdpersonal im Teiljahr, Pausen im Risiko
{
  const Q = P({ preise: pr({ 2028: 1000, 2029: 1000 }, { saison: [.5, 1.5, .5, 1.5, .5, 1.5, .5, 1.5, .5, 1.5, .5, 1.5] }), personal: [{ id: 'p', name: 'L', lg: 4, bedarf: 'brutto', fteBrutto: { 2028: 10, 2029: 10 } }], spitze: { art: 'fremd', stundensatz: 50 }, verteilung: eins('p') });
  const L = G.lohnkosten(Q, r(Q), 'p').je[2028].stufen; near(L.tarif, 16400 * 20, 'Lohnmonitor: Tariflohn ohne Spitze'); near(L.spitze, 4100 * 50, 'Lohnmonitor: Spitze getrennt');
  const teil = (eop, h) => r(P({ zeitraum: { sop: '2028-01-01', eop }, preise: pr({ 2028: 1000 }), personal: [{ id: 'p', name: 'Z', herkunft: 'fremd', stundensatz: 30, stunden: { 2028: h } }], massnahmen: [{ id: 'm', name: 'M', ziel: 'p', wirkung: 1000, beginn: '2028-01-01' }], verteilung: eins('p') })).personal[0].jahre[2028].stunden;
  const voll = 10000 - teil('2028-12-31', 10000), halb = 5000 - teil('2028-06-30', 5000); ok(voll > 0 && Math.abs(halb / voll - 0.5) < 0.01, 'Maßnahme mit 1.000 h im Jahr wirkt im halben Jahr halb: ' + halb + ' von ' + voll);
  const Z = P({ preise: pr({ 2028: 1000, 2029: 1000 }), personal: [{ id: 'p', name: 'L', lg: 4, bedarf: 'stunden', pzt: 'x', quelleFte: 'prozesszeitentool', stunden: { 2028: 16000, 2029: 16000 }, pausenStunden: { 2028: 1000, 2029: 1000 } }], verteilung: eins('p') }); Z.lohn.pause = 'bezahlt';
  near(RS.lauf(RS.basis(Z), RS.parameter(Z).params.filter((x) => x.id === 'personal'), [1.1], []).selbstkosten / r(Z).ueberleitung.selbstkosten, 1.1, 'Personal +10 %: bezahlte Pausen wachsen mit');
}
// ---------- Bereiche und indirektes Personal
{
  const B = P({ preise: pr({ 2028: 1000, 2029: 1000 }), personal: [{ id: 'p', name: 'L', lg: 4, bedarf: 'brutto', fteBrutto: { 2028: 10 } }], massnahmen: [{ id: 'm', name: 'M', ziel: 'p', wirkung: 1, einmalkosten: 50000 }], verteilung: eins('p') }), R = r(B);
  near(G.bereiche(B, R).reduce((a, b) => a + b.summe, 0), R.ueberleitung.selbstkosten, 'Kosten je Bereich ergeben die Selbstkosten');
  const Q = P({ preise: pr({ 2028: 1000, 2029: 1000 }), overhead: [{ id: 'o', name: 'TL', jahresgehalt: 60000, fte: { 2028: 1 } }], personal: [{ id: 'p', name: 'L', lg: 4, bedarf: 'brutto', fteBrutto: { 2028: 10 } }], verteilung: { p: { anteile: { a: 1 } }, o: { anteile: { a: 1 } } }, implementierung: { monate: 1, team: [{ name: 'TL', funktion: 'o', mannwochen: 1 }] } });
  Q.kalender.overhead = { stundenTag: 7, urlaub: 30, krankheit: 5 }; const T = r(Q); near(RG.tabelle(Q, T, 2028).zeilen[1].normal.werktag, T.implementierung[0].posten[0].stundensatz, 'Regiesatz des indirekten Personals mit eigenem Kalender', 0.01);
}
// ---------- Staffelvorschlag deckt die Kosten auch hinter der Sprungstelle; Mengenwirkung ohne Optionen
{
  const Q = P({ zeitraum: { sop: '2028-01-01', eop: '2028-12-31' }, preise: pr({ 2028: 10000 }), personal: [{ id: 'p', name: 'L', lg: 4, bedarf: 'brutto', fteBrutto: { 2028: 5 } }], verteilung: { p: { treiber: { a: 1 } } } }), R = r(Q);
  ['gesamt', 'grundpreis'].forEach((art) => { const s = PV.staffel(Q, R, 'a', { art }); [0.82, 0.95, 1.0001, 1.15, 1.2001, 1.3, 1.4001].forEach((f) => { const u = K.staffelUmsatz(Q, { staffel: s.staffel }, { 2028: 10000 * f }, null).summe, k = K.rechne(Q, { mengen: { a: f } }).szenario.selbstkosten; ok(u >= k * (1 - 1e-6), 'Staffel ' + art + ' bei ' + f + ': ' + u + ' deckt ' + k); }); });
  const O = P({ preise: pr({ 2028: 1000, 2029: 1000 }).concat({ id: 'b', name: 'B', option: true, mengen: { 2028: 1000, 2029: 1000 } }), positionen: [{ id: 'x', name: 'V', block: 'opex', preisMonat: 1000, menge: 1 }], verteilung: { x: { treiber: { a: 1, b: 1 } } } }), RO = r(O);
  const m = PV.mengenwirkung(O, RO, 'a', null, [0.5])[0], z = K.rechne(O, { mengen: { a: 0.5 } }).szenario; near(m.gp, RO.laufzeitumsatz.angebot * 0.5 - (z.selbstkosten - z.zinsenSumme - z.optionen), 'Mengenwirkung: Kosten der Option zählen nicht mit');
}
// ---------- Übernahme aus dem Prozesszeitentool
const zeile = (id, x) => Object.assign({ id, funktion: id, funktionId: id, kalkulation: id, stunden: { 2028: 3000, 2029: 3000 }, abdeckungsStunden: { 2028: 4000, 2029: 4000 }, anteile: { 2028: { p1: 1 }, 2029: { p1: 1 } } }, x);
const pzt = (x) => Object.assign({ format: 'pzt-uebergabe', formatVersion: 2, jahre: [2028, 2029], pbs: [{ id: 'p1', name: 'Eingang', bme: 'LKW', mengen: { 2028: 100, 2029: 100 } }, { id: 'p2', name: 'Versand', bme: 'Stück', mengen: { 2028: 100, 2029: 100 } }], zeilen: [] }, x);
const vert = (N, name) => N.verteilung[N.personal.filter((f) => f.pzt === name)[0].id];
{
  const U = pzt({ zeilen: [zeile('Leitung', { stunden: { 2028: 0, 2029: 0 }, anteile: { 2028: { p2: 1 }, 2029: { p2: 1 } } })] }), R = UE.uebernimm(P({}), U, { preisbausteine: { p1: 'neu', p2: 'neu' }, lohngruppen: { Leitung: 4 } });
  const v = vert(R.projekt, 'Leitung'), versand = R.projekt.preise.filter((p) => p.name === 'Versand')[0].id; ok(v && JSON.stringify(v).indexOf('"' + versand + '"') > 0, 'Leitung ohne eigene Stunden behält ihre Zuordnung: ' + JSON.stringify(v));
  const L = pzt(); delete L.pbs[1].mengen[2029]; const N = UE.uebernimm(P({}), L, { preisbausteine: { p1: 'neu', p2: 'neu' } }); ok(N.projekt.preise[1].mengen[2029] === 0 && N.hinweise.some((h) => /2029/.test(h)), 'fehlende Jahresmenge wird 0, mit Hinweis');
}
{
  const Q = P({ preise: [{ id: 'k1', name: 'WE LKW' }, { id: 'k2', name: 'WA Sendung' }] }), U = pzt({ zeilen: [zeile('Lager', { anteile: { 2028: { p1: 0.5, p2: 0.5 }, 2029: { p1: 0.5, p2: 0.5 } } })] });
  const R1 = UE.uebernimm(Q, U, { preisbausteine: { p1: 'k1', p2: 'k2' }, lohngruppen: { Lager: 4 } }), R2 = UE.uebernimm(R1.projekt, U, { lohngruppen: { Lager: 4 } });
  ok(JSON.stringify(vert(R2.projekt, 'Lager')) === JSON.stringify(vert(R1.projekt, 'Lager')), 'Zuordnung von Hand bleibt bei der nächsten Übernahme');
  const D = pzt(); D.pbs[1].name = 'eingang '; const G2 = UE.uebernimm(P({ preise: [{ id: 'k1', name: 'Eingang' }] }), D, {}); ok(G2.preisbausteine[0].preis === 'k1' && G2.preisbausteine[1].preis === null && G2.projekt.preise[0].mengen[2028] === 100, 'zweiter gleichnamiger Baustein bleibt ohne Zuordnung');
}
// ---------- Import und Datum
{
  ok(TI.leseZahl('0.500') === 0.5 && TI.leseZahl('1.500') === 1500, 'Import: „0.500“ = 0,5');
  const T = TI.leseTabelle('Bezeichnung;2028;Ist 2028\nA;1;2'); ok(TI.auswerten(T, TI.erkenneSpalten(T.zeilen[0], [2028]), P({})).hinweise.some((h) => /Mehrere Mengenspalten für 2028/.test(h)), 'Import: zwei Spalten für ein Jahr');
  const d = new Date(2026, 11, 31, 0, 30); ok(K.heute(d) === '2026-12-31', 'Datum in Ortszeit: ' + K.heute(d));
}
// ---------- Option nach angebrochenem letzten Jahr, Investition nach Vertragsende, Grobkalkulation mit drei Schichten (Nr. 111)
{
  const Z = { sop: '2028-01-01', eop: '2029-06-30', optionBis: '2030-06-30' }, m = { 2028: 1000, 2029: 500 }, zu = { c: { anteile: { a: 1 } }, e: { anteile: { a: 1 } }, m: { anteile: { a: 1 } } };
  const f = (capex) => P({ zeitraum: Z, preise: pr(m), capex: [Object.assign({ id: 'c', name: 'Regal', preis: 18000, menge: 1, vonJahr: 2028 }, capex)], verteilung: zu,
    positionen: [{ id: 'e', name: 'Umzug', block: 'sopro', bezug: 'einmalig', jahr: 2029, preisMonat: 6000, menge: 1 }, { id: 'm', name: 'Miete', block: 'miete', preisMonat: 100, menge: 1 }] });
  const A = r(f({ bisJahr: 2029 })).option.jeJahr; near(A[2029].selbstkosten, 600, 'Option 2029: Abschreibung und Umzug hat der Vertrag getragen'); near(A[2030].selbstkosten, 600, 'Option 2030: nur Miete');
  const B = r(f({ nutzungsdauer: 60, verwertung: 'weiter' })).option.jeJahr; near(B[2029].selbstkosten, 600 + 1800, 'Option 2029: Weiternutzung kostet sechs Monate Wertverzehr'); near(B[2030].selbstkosten, 600 + 1800, 'Option 2030: ebenso');
  const Q = f({ bisJahr: 2029 }); Q.personal = [{ id: 'p', name: 'L', lg: 4, bedarf: 'brutto', fteBrutto: 1 }]; Q.verteilung = Object.assign({ p: { anteile: { a: 1 } } }, zu); const ohneM = r(Q).option.jeJahr[2029].selbstkosten;
  Q.massnahmen = [{ id: 'x', name: 'M', ziel: 'p', beginn: '2029-01-01', wirkung: 0, einmalkosten: 5000 }]; const M = K.rechne(Q); ok(!M.gesperrt && Math.abs(M.option.jeJahr[2029].selbstkosten - ohneM) < 1e-6, 'Option 2029: Einmalkosten einer Maßnahme nicht noch einmal');
  const S = P({ preise: pr({ 2028: 1000, 2029: 1000 }), capex: [{ id: 'c', name: 'Regal', preis: 18000, menge: 1, vonJahr: 2031, nutzungsdauer: 60 }], verteilung: { c: { anteile: { a: 1 } } } });
  ok(r(S).hinweise.some((h) => /Regal: beginnt 2031, der Vertrag endet 2029/.test(h)), 'Investition nach Vertragsende: Hinweis');
  const G3 = require('../src/grobkalkulation.js').erzeuge({ name: 'x', sop: '2028-01-01', eop: '2028-12-31', schichten: 3, mengen: { einlagerung: 100000 } }).projekt, R3 = K.rechne(G3);
  ok(G3.positionen.filter((x) => x.id === 'op-stapler')[0].menge[2028] === 1 && R3.schicht['sm-grob'].wochen === 50 && !R3.hinweise.some((h) => /Arbeitswochen/.test(h)), 'Grobkalkulation, drei Schichten: 50 Wochen, ein Stapler');
}
console.log(fails ? fails + ' von ' + n + ' FEHLER' : 'Alle ' + n + ' Prüfungen bestanden'); process.exit(fails ? 1 : 0);
