/* Import aus der Mappe V6.1 (Entscheidung Nr. 15): Die Zellauszüge der Referenzfälle A, B, D1 und D2
   (test/daten/zellen-v61-fall*.json, gelesen mit tools/v61-import/zellen.py aus den neu berechneten Mappen) werden
   importiert und gerechnet. Das Ergebnis muss den Sollwerten der Mappe entsprechen und dem von Hand gebauten Projekt.
   Dazu Sonderfälle der Mappe: gelöschte Zeilen in IMP_OPEX, abweichende Monate je Block, überschriebene Preise,
   neutrale Bezeichnungen, Aufbau V6.0. Aufruf: node test/import-test.js */
const K = require('../src/kalk-kern.js');
const IM = require('../src/import-v61.js');
const { fall } = require('./fall-d.js');
let fails = 0, n = 0;
const near = (ist, soll, label, rel) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (rel || 1e-9) * Math.max(1, Math.abs(soll));
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const summe = (a) => a.reduce((s, x) => s + x, 0);
const kopie = (x) => JSON.parse(JSON.stringify(x));
const zellen = (f) => kopie(require('./daten/zellen-v61-fall' + f + '.json'));

const HAND = { A: () => require('./fall-a.js').projekt(), B: () => require('./fall-b.js').projekt(), D1: () => fall('D1').P, D2: () => fall('D2').P };
const COL = ['E', 'F', 'G'];

Object.keys(HAND).forEach((f) => {
  const G = require('./daten/kalk-v61-fall' + f + '.json');
  const g = (k) => { if (G[k] === undefined || G[k] === null) throw new Error('Sollwert fehlt: ' + k); return +G[k]; };
  const I = IM.importiere(zellen(f));
  ok(I.version === '6.1', f + ': Aufbau V6.1 erkannt');
  ok(!I.hinweise.length, f + ': keine Hinweise beim Import (' + I.hinweise.join('; ') + ')');
  const R = K.rechne(I.projekt, { excel: true }), H = K.rechne(HAND[f](), { excel: true });
  ok(!R.fehler.length, f + ': keine Eingabefehler (' + R.fehler.join('; ') + ')');
  ok(JSON.stringify(R.jahre) === JSON.stringify(H.jahre), f + ': dieselben Projektjahre wie das Projekt von Hand');

  // gegen die Mappe: Übersicht MGMT (V6.1) und Preise
  R.jahre.forEach((j, i) => {
    const c = COL[i];
    near(summe(R.personal.map((x) => x.kosten[j])), g('MGMT!' + c + '44'), f + ' Löhne produktiv ' + j);
    near(summe(R.overhead.map((x) => x.kosten[j])), g('MGMT!' + c + '45'), f + ' Gehälter Overhead ' + j);
    near(summe(R.capex.map((x) => x.kostenMgmt[j])), g('MGMT!' + c + '52'), f + ' CAPEX Kosten ' + j);
    near(R.bloecke.opex[j].kosten, g('MGMT!' + c + '60'), f + ' OPEX Kosten ' + j);
    near(R.bloecke.fremd[j].kosten, g('MGMT!' + c + '66'), f + ' Fremdleistung Kosten ' + j);
    near(R.bloecke.miete[j].kosten, g('MGMT!' + c + '72'), f + ' Miete Kosten ' + j);
    near(R.gv[j].kostenMgmt, g('MGMT!' + c + '95'), f + ' Kosten gesamt ' + j);
    near(R.gv[j].umsatzOhneV, g('MGMT!' + c + '100'), f + ' Umsatz ohne Verhandlung ' + j);
    near(R.gv[j].umsatzMitV, g('MGMT!' + c + '101'), f + ' Umsatz mit Verhandlung ' + j);
  });
  near(R.implementierung.length ? summe(R.jahre.map((j) => R.implementierung[0].kosten[j])) : 0,
    summe(['P84', 'P85', 'P86', 'P87', 'P88'].map((k) => G['MGMT!' + k] || 0)) || g('MGMT!E89'), f + ' Implementierung Laufzeit');
  R.preise.slice(0, 3).forEach((p, i) => {
    near(p.preis, g('PREISE!S' + (6 + i)), f + ' Preis ' + (i + 1));
    near(p.preisFix, g('PREISE!T' + (6 + i)), f + ' Preis fix ' + (i + 1));
    near(p.preisVariabel, g('PREISE!U' + (6 + i)), f + ' Preis variabel ' + (i + 1));
  });

  // gegen das Projekt von Hand: alle Jahreswerte der Übersicht und alle Preise
  R.jahre.forEach((j) => Object.keys(H.gv[j]).forEach((k) => near(R.gv[j][k], H.gv[j][k], f + ' wie von Hand: ' + k + ' ' + j, 1e-10)));
  ok(R.preise.length === H.preise.length, f + ': gleich viele Preisbausteine');
  H.preise.forEach((p, i) => near(R.preise[i] && R.preise[i].preis, p.preis, f + ' wie von Hand: Preis ' + (i + 1), 1e-10));

  // Herkunft: jeder übernommene Wert nennt seine Zelle
  const ohneHerkunft = ['personal', 'overhead', 'capex', 'positionen', 'preise'].reduce((a, t) => a.concat((I.projekt[t] || []).filter((x) => !I.herkunft[t + '.' + x.id]).map((x) => x.id)), []);
  ok(I.herkunft['zeitraum.sop'] === 'COCKPIT!D16' && !ohneHerkunft.length, f + ': Herkunft je Wert (ohne: ' + ohneHerkunft.join(', ') + ')');
});

// Neutrale Bezeichnungen (Testdaten aus Kundenprojekten): Namen und Einheiten ersetzt, Rechnung unverändert
{
  const I = IM.importiere(zellen('B'), { namen: false }), M = IM.importiere(zellen('B'));
  ok(I.projekt.personal.every((p, i) => p.name === 'Funktion ' + (i + 1)), 'neutrale Namen der Funktionen');
  ok(I.projekt.preise.every((p) => !p.einheit && /^Preisbaustein \d+$/.test(p.name)), 'Preise ohne Einheit, neutral benannt');
  ok(I.projekt.implementierung.team.every((t) => /^Teammitglied \d+$/.test(t.name)), 'Team neutral benannt');
  const a = K.rechne(I.projekt, { excel: true }), b = K.rechne(M.projekt, { excel: true });
  near(a.gv[2028].umsatzMitV, b.gv[2028].umsatzMitV, 'neutrale Namen ändern die Rechnung nicht', 1e-12);
}

// Gelöschte Zeilen in IMP_OPEX: Positionen ohne Verweis laufen in der Projektierungsphase nicht mit
{
  const Z = zellen('A'), V = Z._VERWEISE;
  const opexZeilen = Object.keys(V).filter((k) => /^IMP_OPEX/.test(k) && /^OPEX/.test(V[k]));
  const strom = opexZeilen.find((k) => V[k] === 'OPEX!35');
  ok(!!strom, 'Fall A: IMP_OPEX verweist auf die Verbrauchszeile OPEX!35');
  delete V[strom];
  const I = IM.importiere(Z), p = I.projekt.positionen.find((x) => x.id === 'op35');
  ok(p && p.vorlaufMonate === 0, 'Position ohne IMP-Zeile: Vorlauf 0');
  ok(I.hinweise.some((h) => /keine IMP-Zeile verweist auf 1 Positionen \(Zeilen 35\)/.test(h)), 'Hinweis auf die fehlende IMP-Zeile');
  const R = K.rechne(I.projekt, { excel: true }), R0 = K.rechne(IM.importiere(zellen('A')).projekt, { excel: true });
  const mon = I.projekt.implementierung.monate, kM = p.preisMonat * (typeof p.menge === 'object' ? p.menge[2028] : p.menge);
  near(R0.implementierung[0].kosten[2028] - R.implementierung[0].kosten[2028], kM * mon, 'Implementierung um die Monate dieser Position kleiner');
}

// Monate je Block (IMP_OPEX!J4 überschrieben) und je Zeile (Laufzeit in Spalte G überschrieben)
{
  const Z = zellen('A'), V = Z._VERWEISE, mon = Z.COCKPIT.D15;
  Z.IMP_OPEX.J4 = 2;
  Object.keys(V).forEach((k) => { if (/^IMP_OPEX/.test(k)) { const r = k.split('!')[1]; if (Z.IMP_OPEX['G' + r]) Z.IMP_OPEX['G' + r] = 2; } });
  const zeile = Object.keys(V).find((k) => V[k] === 'OPEX!7');
  Z.IMP_OPEX['G' + zeile.split('!')[1]] = 1;
  const I = IM.importiere(Z), P = I.projekt;
  ok(mon !== 2 && P.implementierung.monateBlock && P.implementierung.monateBlock.opex === 2 && P.implementierung.monateBlock.miete === undefined,
    'Monate für OPEX abweichend übernommen, Miete wie die Projektierungsphase');
  ok(P.positionen.find((x) => x.id === 'op7').vorlaufMonate === 1, 'Laufzeit je Zeile als Vorlauf übernommen');
  const R = K.rechne(P, { excel: true }), post = R.implementierung[0].posten;
  ok(post.filter((x) => x.block === 'opex').every((x) => x.monate === (x.id === 'op7' ? 1 : 2)), 'OPEX mit 2 Monaten, Leasing-Zeile mit 1');
  ok(post.filter((x) => x.block === 'miete').every((x) => x.monate === mon), 'Miete mit den Projektierungsmonaten');
  const K2 = K.rechne(P, {});
  ok(K2.implementierung[0].posten.find((x) => x.id === 'op7').monate === 1, 'Vorlauf je Position auch ohne Excel-Schalter');
  const PF = kopie(P); PF.implementierung.monateBlock = { fremd: 2, opex: 'zwei' };
  const fe = K.pruefe(PF).fehler.join(' ');
  ok(/nur für opex und miete/.test(fe) && /Monate opex/.test(fe), 'Prüfung: Monate je Block nur für opex/miete, als Zahl');
}

// Von Hand überschriebener Preis und Aufbau V6.0
{
  const Z = zellen('A');
  Z._FORMELN = { 'PREISE!S7': '=CBD!BK3', 'PREISE!T7': '=1' }; Z.PREISE.S7 = 3.5;
  const IH = IM.importiere(Z), pb2 = IH.projekt.preise.find((p) => p.id === 'pb2');
  ok(IH.hinweise.some((h) => /PREISE!S7: Preis in der Mappe überschrieben \(=CBD!BK3\), als Preis von Hand/.test(h)), 'Hinweis auf den überschriebenen Preis');
  ok(IH.hinweise.some((h) => /PREISE!T7: .*rechnet ihn aus Kosten/.test(h)), 'Hinweis auf den überschriebenen Fixpreis');
  ok(pb2.preisVonHand === 3.5 && /von Hand gesetzt/.test(pb2.begruendung), 'als Preis von Hand mit Begründung übernommen');
  const kh = K.rechne(IH.projekt, { excel: true }).kostentraeger.find((x) => x.id === 'pb2');
  ok(kh.quelle === 'hand' && kh.preis === 3.5, 'Kostenträger rechnet mit dem Preis aus der Mappe');
  const Z0 = zellen('A');
  [84, 85, 86, 87, 88].forEach((r) => { Z0.MGMT['B' + (r - 4)] = Z0.MGMT['B' + r]; Z0.MGMT['P' + (r - 4)] = Z0.MGMT['P' + r]; delete Z0.MGMT['B' + r]; delete Z0.MGMT['P' + r]; });
  const I0 = IM.importiere(Z0);
  ok(I0.version === '6.0' && I0.hinweise.some((h) => /excelVersion „6.0“/.test(h)), 'Aufbau V6.0 erkannt und gemeldet');
}

// Fall C (Kundenmappe V6.0, anonymisiert): die Projektakte ist das Ergebnis des Imports
{
  const P = require('./daten/fall-c-projekt.json');
  ok(P.positionen.filter((p) => p.vorlaufMonate === 0).length === 8 && P.implementierung.monateBlock.opex === 1, 'Fall C: Projektierung wie in der Mappe');
  ok(!JSON.stringify(P).match(/"einheit"/), 'Fall C: keine Einheiten in der anonymisierten Akte');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Import V6.1: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
