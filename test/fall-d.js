/* Referenzfall D: die Eingaben von Fall A mit Teiljahren. Die Sollwerte stammen aus der Vorlage V6.1, gefüllt mit
   tools/referenzfall/fill.py (Fall D1 bzw. D2) und neu berechnet.
   D1: 16.04.2028–15.03.2029, Teiljahre am Anfang und Ende, zusammen unter 12 Monaten.
   D2: 01.03.2028–31.10.2028, Projekt innerhalb eines Jahres. */
const { projekt: projektA } = require('./fall-a.js');

const FAELLE = {
  D1: { sop: '2028-04-16', eop: '2029-03-15', jahre: [2028, 2029], stapler: { 2028: 2, 2029: 3 }, ffz: [2028, 2029], it: [2028, 2028],
    mengen: [{ 2028: 28000, 2029: 8000 }, { 2028: 210000, 2029: 60000 }, { 2028: 8.5, 2029: 2.5 }] },
  D2: { sop: '2028-03-01', eop: '2028-10-31', jahre: [2028], stapler: { 2028: 2 }, ffz: [2028, 2028], it: [2028, 2028],
    mengen: [{ 2028: 27000 }, { 2028: 200000 }, { 2028: 8 }] }
};

function fall(name) {
  const F = FAELLE[name], G = require('./daten/kalk-v61-fall' + name + '.json');
  const g = (ref) => { if (G[ref] === undefined || G[ref] === null) throw new Error('Sollwert fehlt: ' + ref); return +G[ref]; };
  const P = projektA(), j0 = F.jahre[0];
  P.zeitraum = { sop: F.sop, eop: F.eop };
  P.kalender.feiertage = {}; F.jahre.forEach((j, i) => { P.kalender.feiertage[j] = g('FTE_PROD!' + 'KLM'[i] + '10'); });
  P.lohn.tarif = { 6: { [j0]: g('FTE_PROD!E28') }, 7: { [j0]: g('FTE_PROD!E29') } };
  P.personal[0].fteNetto = { [j0]: 4 };
  P.personal[1].fteNetto = F.stapler;
  P.capex[0].vonJahr = F.ffz[0]; P.capex[0].bisJahr = F.ffz[1];
  P.capex[1].vonJahr = F.it[0]; P.capex[1].bisJahr = F.it[1];
  P.preise.forEach((p, i) => { p.mengen = F.mengen[i]; });
  return { P, g, G, jahre: F.jahre };
}

module.exports = { FAELLE, fall };
