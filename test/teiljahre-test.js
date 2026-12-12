/* Referenzfall D gegen die Vorlage V6.1: Teiljahre am Anfang und Ende (D1) und ein Projekt innerhalb eines Jahres (D2).
   Dieselben Prüfungen wie für Fall A in test/kalk-kern-test.js, je Jahr des Falls. Aufruf: node test/teiljahre-test.js */
const K = require('../src/kalk-kern.js');
const { fall } = require('./fall-d.js');
let fails = 0, n = 0;
const near = (ist, soll, label, rel) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (rel || 1e-9) * Math.max(1, Math.abs(soll));
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const COL = ['E', 'F', 'G'], PCOL = ['K', 'L', 'M'];

function vergleiche(name) {
  const { P, g, jahre: J } = fall(name), R = K.rechne(P, { excel: true }), t = name + ' ';
  ok(R.jahre.join() === J.join(), t + 'Projektjahre ' + J.join(', '));
  J.forEach((j, i) => near(R.monate[j], g('MGMT!' + COL[i] + '42'), t + 'Monate ' + j));
  J.forEach((j, i) => {
    near(R.kalender[j].prodStunden, g('FTE_PROD!' + PCOL[i] + '16'), t + 'Produktive Stunden ' + j);
    near(R.kalender[j].quoteBezahlteAbwesenheit, g('FTE_PROD!' + PCOL[i] + '23'), t + 'Quote bezahlte Abwesenheit ' + j);
  });
  near(R.personal[0].jahre[J[0]].bruttofaktor, g('SZ!AO46'), t + 'Bruttofaktor SO-SA 3');
  near(R.personal[1].jahre[J[0]].bruttofaktor, g('SZ!X46'), t + 'Bruttofaktor MO-FR 1');
  near(R.personal[0].jahre[J[0]].agLohnStunde, g('FTE_PROD!DE62'), t + 'AG-Lohn je Stunde Lager ' + J[0]);
  J.forEach((j, i) => {
    const c = COL[i], B = R.bloecke;
    near(R.personal.reduce((s, x) => s + x.kosten[j], 0), g('MGMT!' + c + '44'), t + 'Löhne produktiv ' + j);
    near(R.overhead.reduce((s, x) => s + x.kosten[j], 0), g('MGMT!' + c + '45'), t + 'Gehälter Overhead ' + j);
    near(B.personal[j].gewinn, g('MGMT!' + c + '47'), t + 'Personal Gewinn ' + j);
    near(R.capex.reduce((s, x) => s + x.kostenMgmt[j], 0), g('MGMT!' + c + '52'), t + 'CAPEX Kosten ' + j);
    near(R.capex.reduce((s, x) => s + x.restwert[j], 0), g('MGMT!' + c + '53'), t + 'CAPEX Restwert ' + j);
    near(R.capex.reduce((s, x) => s + x.zinsen[j], 0), g('MGMT!' + c + '54'), t + 'CAPEX Zinsen ' + j);
    near(B.opex[j].kosten, g('MGMT!' + c + '60'), t + 'OPEX Kosten ' + j);
    near(B.fremd[j].kosten, g('MGMT!' + c + '66'), t + 'Fremdleistung Kosten ' + j);
    near(B.miete[j].kosten, g('MGMT!' + c + '72'), t + 'Miete Kosten ' + j);
    near(R.gv[j].kostenMgmt, g('MGMT!' + c + '95'), t + 'Kosten gesamt ' + j);
    near(R.gv[j].umsatzOhneV, g('MGMT!' + c + '100'), t + 'Umsatz ohne Verhandlung ' + j);
    near(R.gv[j].umsatzMitV, g('MGMT!' + c + '101'), t + 'Umsatz mit Verhandlung ' + j);
  });
  near(R.implementierung[0].kosten[J[0]], g('MGMT!E89'), t + 'Implementierung Kosten ' + J[0]);
  near(J.reduce((s, j) => s + R.gv[j].umsatzPreise, 0), g('CBD!AJ274'), t + 'Umsatzbasis der Verteilung (CBD Spalte AJ)');
  ['6', '7', '8'].forEach((r, i) => {
    near(R.preise[i].preis, g('PREISE!S' + r), t + 'Preis ' + R.preise[i].name);
    near(R.preise[i].preisFix, g('PREISE!T' + r), t + 'Preis fix ' + R.preise[i].name);
    near(R.preise[i].preisVariabel, g('PREISE!U' + r), t + 'Preis variabel ' + R.preise[i].name);
  });
  return { P, R };
}

const { P: P1, R: R1 } = vergleiche('D1');
const { P: P2, R: R2 } = vergleiche('D2');

// Befund B13: Liegt das Projekt in einem Jahr, zählt die V6.1 die Monate bis zum 31.12. (D2: 10 statt 8).
// Ohne Excel-Schalter zählt der Kern bis zum Ende des Projekts; Monatskosten sinken im selben Verhältnis.
const S2 = K.rechne(P2, {}), S1 = K.rechne(P1, {});
near(S2.monate[2028], 8, 'D2 ohne Excel-Schalter: 01.03.–31.10.2028 sind 8 Monate');
near(R2.monate[2028], 10, 'D2 im Excel-Modus: 10 Monate wie die V6.1 (bis 31.12.)');
near(S2.overhead.reduce((s, x) => s + x.kosten[2028], 0), R2.overhead.reduce((s, x) => s + x.kosten[2028], 0) * 0.8, 'D2: Overhead für 8 statt 10 Monate');
near(S2.bloecke.miete[2028].kosten, R2.bloecke.miete[2028].kosten * 0.8, 'D2: Miete für 8 statt 10 Monate');
ok(S1.monate[2028] === R1.monate[2028] && S1.monate[2029] === R1.monate[2029] && S1.laufzeitMonate === 11, 'D1: über zwei Jahre zählen Kern und V6.1 gleich (8,5 + 2,5 = 11 Monate)');

// R2: Fremdpersonal im Teiljahr zählt mit vollen FTE (Stunden des Teiljahrs ÷ produktive Stunden derselben Monate), wie varianten.js
{
  const V = require('../src/varianten.js'), PF = JSON.parse(JSON.stringify(P1));
  PF.personal.push({ id: 'fr-test', name: 'Fremd Test', herkunft: 'fremd', fteNetto: 2, stundensatz: 30, dienstleister: 'Test' });
  const RF = K.rechne(PF, {}), RO = K.rechne(P1, {});
  ok(!RF.gesperrt, 'R2: Fall mit Fremdpersonal rechnet (' + (RF.fehler || []).join('; ') + ')');
  near(RF.oto.fte.direkt - RO.oto.fte.direkt, 2, 'R2: 2 FTE Fremdpersonal zählen im Teiljahr als 2 FTE', 1e-9);
  near(RF.oto.fte.gesamt, V.kennzahlen(RF).fte, 'R2: OtO-FTE wie die Kennzahl der Varianten', 1e-9);
}
console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Teiljahre (Fall D): alle ' + n + ' Prüfungen gegen V6.1 bestanden');
process.exit(fails ? 1 : 0);
