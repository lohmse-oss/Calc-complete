/* Referenzfall B gegen die Vorlage V6.1: Sonderprozesse, Implementierungsteam mit Selbstkosten, Umlage über die Laufzeit,
   fünf Schichtmodelle, OtO-Werte mit Angebotswährung, Investitionen ohne GWG. Aufruf: node test/fall-b-test.js */
const K = require('../src/kalk-kern.js');
const { g, projekt } = require('./fall-b.js');
let fails = 0, n = 0;
const near = (ist, soll, label, rel) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (rel || 1e-9) * Math.max(1, Math.abs(soll));
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const P = projekt(), R = K.rechne(P, { excel: true }), J = [2028, 2029, 2030], COL = ['E', 'F', 'G'];
const summe = (a) => a.reduce((s, x) => s + x, 0);
ok(!R.fehler.length, 'keine Eingabefehler');

// Schichtmodelle 3–5 (MO-FR 2, SO-FR 3, 24/7) und ihre Funktionen
[['sm3', 'BF'], ['sm4', 'BW'], ['sm5', 'CN']].forEach(([id, c]) => {
  near(R.schicht[id].zuschlag, g('SZ!' + c + '45'), 'Schichtzuschlag ' + R.schicht[id].name);
  near(R.schicht[id].leistungsstunden, g('SZ!' + c + '40'), 'Leistungsstunden ' + R.schicht[id].name);
});
[['p-versand', 'BF', 64], ['p-kommission', 'BW', 65], ['p-pforte', 'CN', 66]].forEach(([id, c, r]) => {
  const p = R.personal.find((x) => x.id === id);
  near(p.jahre[2028].bruttofaktor, g('SZ!' + c + '46'), 'Bruttofaktor ' + p.name);
  near(p.jahre[2028].produktivlohn, g('FTE_PROD!BX' + r), 'Produktivlohn ' + p.name + ' 2028');
  near(p.jahre[2028].agLohnStunde, g('FTE_PROD!DE' + r), 'AG-Lohn je Stunde ' + p.name + ' 2028');
});

// Sonderprozesse: Monatsbasis, über die Monate der Jahre verteilt, eigene Sätze (COCKPIT Spalte S = Standard)
J.forEach((j, i) => near(R.bloecke.sopro[j].kosten, g('MGMT!' + COL[i] + '78'), 'Sonderprozesse Kosten ' + j));
near(summe(J.map((j) => R.bloecke.sopro[j].kosten)), g('SOPRO!J34'), 'Sonderprozesse Kosten Laufzeit');
J.forEach((j, i) => near(R.bloecke.sopro[j].gewinn, g('MGMT!' + COL[i] + '79'), 'Sonderprozesse Gewinn ' + j));
J.forEach((j, i) => near(R.bloecke.sopro[j].verhandlung, g('MGMT!' + COL[i] + '82'), 'Sonderprozesse Verhandlung ' + j));

// Implementierungsteam: Selbstkosten je Stunde der Funktion, Mann-Wochen × Wochenstunden × Satz
const T = R.implementierung[0].posten.filter((x) => x.team);
near(T[0].stundensatz, g('IMP_FTE!G8'), 'Selbstkosten je Stunde Teamleiter (Overhead)');
near(T[1].stundensatz, g('IMP_FTE!G18'), 'Selbstkosten je Stunde Lager (direktes Personal)');
near(T[1].wochenstunden, g('IMP_FTE!F18'), 'Wochenstunden direktes Personal aus dem Kalender');
near(T[0].kosten + T[1].kosten, g('IMP_FTE!I65'), 'Kosten Standortteam');
near(T[2].kosten, g('IMP_FTE!I66'), 'Kosten Anlaufteam');
// Umlage über die Laufzeit (COCKPIT D24 „Laufzeit“)
J.forEach((j, i) => near(R.implementierung[0].kosten[j], g('MGMT!' + COL[i] + '89'), 'Implementierung Kosten ' + j + ' (Umlage über die Laufzeit)'));
J.forEach((j, i) => near(R.bloecke.implementierung[j].gewinn, g('MGMT!' + COL[i] + '90'), 'Implementierung Gewinn ' + j));

// Übersicht, Verteilung und Preise
J.forEach((j, i) => {
  near(R.gv[j].kostenMgmt, g('MGMT!' + COL[i] + '95'), 'Kosten gesamt ' + j);
  near(R.gv[j].umsatzMitV, g('MGMT!' + COL[i] + '101'), 'Umsatz mit Verhandlung ' + j);
});
near(summe(J.map((j) => R.gv[j].umsatzPreise)), g('CBD!AJ274'), 'Umsatzbasis der Verteilung (CBD Spalte AJ)');
['6', '7', '8'].forEach((r, i) => {
  near(R.preise[i].preis, g('PREISE!S' + r), 'Preis ' + R.preise[i].name);
  near(R.preise[i].preisFix, g('PREISE!T' + r), 'Preis fix ' + R.preise[i].name);
});
ok(!R.hinweise.some((h) => /keinem Preisbaustein/.test(h)), 'alle Positionen verteilt, auch Sonderprozesse und Implementierung');

// OtO-Werte: Mittel je Jahr über die Laufzeit, Gross Profit mit den Standardsätzen, Investitionen ohne GWG, Leasing + Miete
const O = R.oto;
near(O.angebot.umsatz, g('MGMT!P105'), 'OtO Angebots-TO p. a.');
near(O.angebot.ebita, g('MGMT!P106'), 'OtO EBITA (Gewinn + Verhandlung) p. a.');
near(O.angebot.grossProfit, g('MGMT!P107'), 'OtO Gross Profit p. a.');
near(O.walkaway.umsatz, g('MGMT!P109'), 'OtO Walkaway p. a.');
near(O.walkaway.ebita, g('MGMT!P110'), 'OtO Walkaway EBITA p. a.');
near(O.walkaway.grossProfit, g('MGMT!P111'), 'OtO Walkaway Gross Profit p. a.');
near(O.gwgGrenze, g('CAPEX!L2'), 'GWG-Grenze der Vorlage');
near(O.invest, g('CAPEX!K58'), 'Investitionen ohne GWG (Scanner zu 800 € ist GWG)');
near(O.invest + O.gwg, g('CAPEX!K57'), 'Investitionen und GWG zusammen');
near(O.leasing, g('OtO!B27'), 'Leasing p. a. (Geräte-Leasing + Miete, ohne Verbräuche)');
// Angebotswährung USD: die V6.1 rechnet nur den Angebots-TO um (Befund B14)
near(O.inWaehrung.angebotTO, g('OtO!B19'), 'OtO Angebots-TO in USD');
near(O.inWaehrung.grossProfit, g('OtO!B21'), 'OtO Gross Profit wie V6.1 (nicht umgerechnet)');
near(O.inWaehrung.ebita, g('OtO!B23'), 'OtO EBITA wie V6.1 (nicht umgerechnet)');
near(O.inWaehrung.invest, g('OtO!B25'), 'OtO Investitionen wie V6.1 (nicht umgerechnet)');
near(O.inWaehrung.walkaway, g('OtO!B35'), 'OtO Walkaway wie V6.1 (nicht umgerechnet)');
near(O.inWaehrung.walkawayGrossProfit, g('OtO!B37'), 'OtO Walkaway Gross Profit wie V6.1');
near(O.inWaehrung.walkawayEbita, g('OtO!B39'), 'OtO Walkaway EBITA wie V6.1');
const S = K.rechne(P, {});
near(S.oto.inWaehrung.grossProfit, S.oto.angebot.grossProfit * g('OtO!D15'), 'ohne Excel-Schalter: auch Gross Profit in der Angebotswährung');
near(S.oto.inWaehrung.invest, g('CAPEX!K58') * g('OtO!D15'), 'ohne Excel-Schalter: Investitionen in der Angebotswährung');

// Eingabeprüfung der neuen Felder
const fehler = (aend) => { const Q = projekt(); aend(Q); return K.pruefe(Q).fehler.join(' | '); };
ok(/Funktion „gibt-es-nicht“/.test(fehler((Q) => { Q.implementierung.team[0].funktion = 'gibt-es-nicht'; })), 'Prüfung: Teammitglied mit unbekannter Funktion');
ok(/Wechselkurs muss größer als 0/.test(fehler((Q) => { Q.angebot.kurs = 0; })), 'Prüfung: Wechselkurs 0');
ok(/Art „leasing“ gibt es nur bei OPEX/.test(fehler((Q) => { Q.positionen.find((x) => x.block === 'miete').art = 'leasing'; })), 'Prüfung: Art nur bei OPEX');
ok(/GWG-Grenze/.test(fehler((Q) => { Q.kapital.gwgGrenze = 'hoch'; })), 'Prüfung: GWG-Grenze als Zahl');

module.exports = { R, P, near, ok, g, J, COL, summe, ende: () => {
  console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Fall B: alle ' + n + ' Prüfungen gegen V6.1 bestanden');
  process.exit(fails ? 1 : 0);
} };
if (require.main === module) module.exports.ende();
