/* Referenzfall C: ein Kundenprojekt (P2, Mappe V6.0, anonymisiert) als zweiter Golden-Test (Entscheidung E8).
   Projektakte: einmalig aus der Mappe übernommen, mit neutralen Bezeichnungen (test/daten/fall-c-projekt.json).
   Sollwerte: die von Excel gespeicherten Ergebnisse der Mappe (test/daten/kalk-v60-fallC.json), nur Zahlen.
   Die Übersicht MGMT liegt in V6.0 vier Zeilen höher als in V6.1 (Umsatz mit Verhandlung Zeile 97 statt 101).
   Besonderheiten: vier Projektjahre, fünf Schichtmodelle mit eigenen Betriebstagen (V6.0 kennt Befund B3 nicht),
   Projektierungsmonate für OPEX abweichend von der Projektierungsphase (IMP_OPEX!J4 = 1 statt 8) und gelöschte Zeilen in
   IMP_OPEX (acht Verbrauchspositionen ohne Vorlauf). Aufruf: node test/fall-c-test.js */
const K = require('../src/kalk-kern.js');
const P = require('./daten/fall-c-projekt.json');
const S = require('./daten/kalk-v60-fallC.json');
let fails = 0, n = 0;
const g = (k) => { if (!(k in S)) throw new Error('Sollwert fehlt: ' + k); return S[k]; };
const near = (ist, soll, label, rel) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (rel || 1e-9) * Math.max(1, Math.abs(soll));
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const summe = (a) => a.reduce((s, x) => s + x, 0);

const R = K.rechne(P, { excel: true, excelVersion: '6.0' }), J = R.jahre, COL = ['E', 'F', 'G', 'H'], B = R.bloecke;
ok(!R.fehler.length, 'keine Eingabefehler: ' + R.fehler.join('; '));
ok(J.length === 4 && J[0] === 2028, 'vier Projektjahre ab 2028');

// Übersicht MGMT je Jahr und Block (V6.0: Zeilen 39–97)
const BLOECKE = [['personal', 39], ['capex', 47], ['opex', 55], ['fremd', 61], ['miete', 67], ['sopro', 73], ['implementierung', 79]];
const zeilen = { personal: 42, capex: 48, opex: 56, fremd: 62, miete: 68, sopro: 74, implementierung: 85 };
J.forEach((j, i) => {
  const c = COL[i];
  near(summe(R.personal.map((x) => x.kosten[j])), g('MGMT!' + c + '40'), 'Löhne produktiv ' + j);
  near(summe(R.overhead.map((x) => x.kosten[j])), g('MGMT!' + c + '41'), 'Gehälter Overhead ' + j);
  BLOECKE.forEach(([b, r]) => {
    const k = b === 'capex' ? summe(R.capex.map((x) => x.kostenMgmt[j])) : B[b][j].kosten;
    near(k, g('MGMT!' + c + zeilen[b]), b + ' Kosten ' + j);
    const r0 = r + (b === 'capex' ? 4 : b === 'implementierung' ? 7 : b === 'personal' ? 4 : 2);
    near(B[b][j].gewinn, g('MGMT!' + c + r0), b + ' Gewinn ' + j);
    near(B[b][j].risiko, g('MGMT!' + c + (r0 + 1)), b + ' Risiko ' + j);
    near(B[b][j].umlagen, g('MGMT!' + c + (r0 + 2)), b + ' Umlagen ' + j);
    near(B[b][j].verhandlung, g('MGMT!' + c + (r0 + 3)), b + ' Verhandlung ' + j);
    near(B[b][j].umsatzMitV, g('MGMT!' + c + r), b + ' Umsatz mit Verhandlung ' + j);
  });
  near(summe(R.capex.map((x) => x.restwert[j])), g('MGMT!' + c + '49'), 'CAPEX Restwert ' + j);
  near(summe(R.capex.map((x) => x.zinsen[j])), g('MGMT!' + c + '50'), 'CAPEX Zinsen ' + j);
  near(R.gv[j].kostenMgmt, g('MGMT!' + c + '91'), 'Kosten gesamt ' + j);
  near(R.gv[j].gewinn, g('MGMT!' + c + '92'), 'Gewinn gesamt ' + j);
  near(R.gv[j].verhandlung, g('MGMT!' + c + '95'), 'Verhandlung gesamt ' + j);
  near(R.gv[j].umsatzOhneV, g('MGMT!' + c + '96'), 'Umsatz ohne Verhandlung ' + j);
  near(R.gv[j].umsatzMitV, g('MGMT!' + c + '97'), 'Umsatz mit Verhandlung ' + j);
});
near(summe(J.map((j) => R.gv[j].umsatzOhneV)), g('MGMT!O96'), 'Umsatz ohne Verhandlung Laufzeit');
near(summe(J.map((j) => R.gv[j].umsatzMitV)), g('MGMT!O97'), 'Umsatz mit Verhandlung Laufzeit');

// Implementierung: Teams, Leasing und Verbräuche der Projektierungsphase (MGMT Zeilen 80–84)
const I = R.implementierung[0].posten, kos = (f) => summe(I.filter(f).map((x) => x.kosten));
near(kos((x) => x.team === 'standort'), g('MGMT!E80'), 'Implementierung Standortteam');
near(kos((x) => x.team === 'anlauf'), g('MGMT!E81'), 'Implementierung Anlaufteam');
near(kos((x) => x.block === 'miete'), g('MGMT!E82'), 'Implementierung Mietflächen');
near(kos((x) => x.art === 'leasing'), g('MGMT!E83'), 'Implementierung Leasing (IMP_OPEX!J4 = 1 Monat)');
near(kos((x) => x.art === 'verbrauch'), g('MGMT!E84'), 'Implementierung Verbräuche (ohne die Zeilen, die IMP_OPEX nicht spiegelt)');
near(kos((x) => x.team === 'standort'), g('IMP_FTE!I65'), 'Kosten Standortteam (IMP_FTE)');
near(kos((x) => x.team === 'anlauf'), g('IMP_FTE!I66'), 'Kosten Anlaufteam (IMP_FTE)');
ok(P.positionen.filter((p) => p.vorlaufMonate === 0).length === 8, 'acht Verbrauchspositionen ohne Vorlauf (gelöschte IMP_OPEX-Zeilen)');
ok(J.slice(1).every((j) => B.implementierung[j].kosten === 0), 'Implementierung nur im ersten Jahr (Umlage Jahr 1)');

// OtO-Werte je Jahr (V6.0: MGMT Spalte P, Zeilen 101–107)
const O = R.oto;
near(O.angebot.umsatz, g('MGMT!P101'), 'OtO Angebots-TO p. a.');
near(O.angebot.ebita, g('MGMT!P102'), 'OtO EBITA p. a.');
near(O.angebot.grossProfit, g('MGMT!P103'), 'OtO Gross Profit p. a.');
near(O.walkaway.umsatz, g('MGMT!P105'), 'OtO Walkaway p. a.');
near(O.walkaway.ebita, g('MGMT!P106'), 'OtO Walkaway EBITA p. a.');
near(O.walkaway.grossProfit, g('MGMT!P107'), 'OtO Walkaway Gross Profit p. a.');

// Preise je Preisbaustein (PREISE Zeilen 6–65: M Laufzeitmenge, O Umsatz, S Ø-Preis, T fix, U variabel). Zwei Preise ohne
// Kosten hat die Mappe von Hand gesetzt (PREISE!S12, S13 verweisen auf andere Zellen): die Übersicht der Preise rechnet 0,
// der Kostenträger führt sie als Preis von Hand.
let geprueft = 0, vonHand = 0;
for (let r = 6; r <= 65; r++) {
  const pb = R.preise.find((x) => x.id === 'pb' + (r - 5));
  if (!pb || !(('PREISE!M' + r) in S)) continue;
  near(pb.menge, g('PREISE!M' + r), 'Laufzeitmenge ' + pb.name);
  near(pb.umsatz, g('PREISE!O' + r), 'Umsatz aus der Verteilung ' + pb.name, 1e-9);
  if (!g('PREISE!O' + r)) {
    vonHand++; ok(pb.preis === 0, pb.name + ': ohne Kosten Preis 0');
    const kt = R.kostentraeger.find((x) => x.id === pb.id);
    near(kt.preis, g('PREISE!S' + r), pb.name + ': Preis von Hand wie in der Mappe', 1e-9);
    ok(kt.quelle === 'hand' && /von Hand gesetzt/.test(kt.begruendung || ''), pb.name + ': Quelle Hand mit Begründung');
    continue;
  }
  geprueft++;
  near(pb.preis, g('PREISE!S' + r), 'Preis ' + pb.name);
  near(pb.preisFix, g('PREISE!T' + r), 'Preis fix ' + pb.name);
  near(pb.preisVariabel, g('PREISE!U' + r), 'Preis variabel ' + pb.name);
}
ok(geprueft === 14 && vonHand === 2, '14 Preise geprüft, 2 von Hand gesetzt (' + geprueft + ', ' + vonHand + ')');

// Gegenprobe: mit Befund B3 (V6.1) läge das Personal daneben
const R61 = K.rechne(P, { excel: true });
ok(Math.abs(R61.gv[2028].umsatzMitV - g('MGMT!E97')) > 1000, 'mit V6.1-Verhalten (B3) weicht Jahr 1 ab');

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Fall C: alle ' + n + ' Prüfungen gegen die Kundenmappe V6.0 (anonymisiert) bestanden');
process.exit(fails ? 1 : 0);
