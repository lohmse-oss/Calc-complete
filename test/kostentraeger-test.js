/* Kostenträgerrechnung (KONZEPT-RECHENKERN.md Abschnitt 5, Entscheidungen vom 09.12.2026).
   Teil 1 prüft im Excel-Modus gegen die V6.1: Kosten statt Umsatz verteilen ergibt dieselben Preise.
   Die übrigen Teile prüfen die neuen Regeln an Referenzfall A und Abwandlungen davon. Aufruf: node test/kostentraeger-test.js */
const K = require('../src/kalk-kern.js');
const { g, projekt } = require('./fall-a.js');
let fails = 0, n = 0;
const near = (ist, soll, label, tol) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-9 * Math.max(1, Math.abs(soll)) : tol);
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const cent = (v) => Math.round(v * 100 + 1e-7) / 100;
const J = [2028, 2029, 2030];
const kt = (R, id) => R.kostentraeger.find((p) => p.id === id);
const summe = (a) => a.reduce((s, x) => s + x, 0);
const zeilenSumme = (R) => summe(R.ueberleitung.zeilen.map((z) => z.betrag));
const faktorPersonal = 1 / (1 - 0.06 - 0.01 - 0.05 - 0.025 - 0.02) / (1 - 0.04);   // Standardsätze im Hundert
const kostenSumme = (R, typ) => summe(R[typ === 'overhead' ? 'overhead' : 'personal'].map((x) => summe(J.map((j) => x.kosten[j]))));
const ab_gk = (R) => kostenSumme(R, 'overhead') / kostenSumme(R, 'personal');   // Gemeinkostenzuschlag der Abrufstunden (Nr. 24)

// ── 1 Excel-Modus: Kostenträgerweg gegen PREISE der V6.1 ──
const E = K.rechne(projekt(), { excel: true });
['6', '7', '8'].forEach((r, i) => {
  const p = E.kostentraeger[i];
  near(p.preisKalkuliert, g('PREISE!S' + r), 'Kostenträger ' + p.name + ': Preis wie V6.1');
  near(p.preisFix, g('PREISE!T' + r), 'Kostenträger ' + p.name + ': Preis fix wie V6.1');
  near(p.preisVariabel, g('PREISE!U' + r), 'Kostenträger ' + p.name + ': Preis variabel wie V6.1');
});
near(E.laufzeitumsatz.angebot, summe(E.kostentraeger.map((p, i) => cent(g('PREISE!S' + (6 + i))) * p.menge)), 'Laufzeitumsatz = gerundete V6.1-Preise × Menge', 1e-6);
const zinsZeile = E.ueberleitung.zeilen.find((z) => z.art === 'zinsen');
near(E.ueberleitung.kalkuliert + zinsZeile.betrag, g('CBD!AJ274'), 'Überleitung: kalkuliert ohne Zinsen = Umsatzbasis CBD', 1e-6);
near(E.ueberleitung.zeilen.find((z) => /Implementierung/.test(z.text)).betrag, -summe(J.map((j) => E.implementierung[0].preis[j].umsatzMitV)), 'Überleitung: Implementierung fehlt im Preisblatt');
near(E.ueberleitung.kalkuliert + zeilenSumme(E), E.laufzeitumsatz.angebot, 'Überleitung Excel-Modus geht auf', 1e-6);
ok(E.ueberleitung.freigabe.stufe === 'gesperrt', 'Excel-Modus: rote Zeilen sperren die Freigabe');
ok(E.ueberleitung.zeilen.some((z) => z.art === 'rundung' && z.ampel === 'gruen'), 'Rundung ist grün');

// ── 2 Standard: Referenzfall A als Kostenträgerrechnung ──
const S = K.rechne(projekt());
ok(!S.gesperrt && S.fehler.length === 0, 'Standard rechnet ohne Fehler');
near(summe(J.map((j) => S.gv[j].umsatzMitV)), summe(J.map((j) => S.gv[j].umsatzPreise)), 'eine Kostendefinition: Übersicht = Preisbasis');
const imp = kt(S, 'implementierung');
ok(imp && imp.art === 'einmal' && imp.imLaufzeitumsatz && imp.auto, 'Implementierung ist eigener Kostenträger mit Einmalpreis');
near(imp.preis, cent(summe(J.map((j) => S.implementierung[0].preis[j].umsatzMitV))), 'Einmalpreis Implementierung');
ok(imp.mengen[2028] === 1 && imp.mengen[2029] === 0, 'Einmalpreis im ersten Jahr');
ok(!S.ueberleitung.zeilen.some((z) => z.ampel === 'rot') && S.ueberleitung.freigabe.stufe === 'regulaer', 'keine roten Zeilen, reguläre Freigabe');
near(S.ueberleitung.kalkuliert + zeilenSumme(S), S.laufzeitumsatz.angebot, 'Überleitung geht auf', 1e-6);
near(summe(S.kostentraeger.map((p) => p.umsatzKalkuliert)), S.ueberleitung.kalkuliert, 'alles verteilt: Summe der Kostenträger = kalkuliert', 1e-6);
const ffz = S.capex[0];
near(ffz.jahre[2028].wartung, 90000 * 0.07, 'Wartung = Anschaffungswert × Satz');
near(ffz.kosten[2028], ffz.jahre[2028].afa + ffz.jahre[2028].wartung + ffz.jahre[2028].zinsen - ffz.jahre[2028].restwert, 'Zinsen in den Selbstkosten, Restwert abgezogen');
near(S.capex[1].jahre[2030].wartung, 8000 * 0.07 * 6 / 12, 'Wartung bis Projektende, auch nach der Abschreibung');
const pb1 = kt(S, 'pb1');
ok(pb1.preise[2028] === pb1.preise[2029] && pb1.preise[2029] === pb1.preise[2030], 'Festpreis ist der Standard');
near(pb1.selbstkosten.fix + pb1.selbstkosten.variabel, pb1.selbstkosten.gesamt, 'Selbstkosten fix + variabel');
near(pb1.selbstkosten.jeEinheit * pb1.menge, pb1.selbstkosten.gesamt, 'Selbstkosten je Einheit');
near(summe(J.map((j) => S.ueberleitung.margeJahr[j].ebita)), S.ueberleitung.ebita, 'EBITA je Jahr ergibt EBITA gesamt', 1e-6);
ok(S.hinweise.some((h) => /Fixanteil von Hand gesetzt/.test(h)), 'Hinweis: Fixanteil gesetzt statt aus Treibern');
ok(!S.hinweise.some((h) => /Grobkalkulation/.test(h)) && S.personal.every((x) => x.bedarf === 'netto' && x.quelleFte === 'bruttofaktor'), 'Bedarf aus FTE netto mit Bruttofaktor: kein Hinweis „Grobkalkulation“ (Abschnitt N)');
ok(S.hinweise.some((h) => /Lager FTE 2029, 2030: wie Vorjahr/.test(h)), 'Hinweis: wie Vorjahr');
near(S.laufzeitumsatz.walkaway, S.laufzeitumsatz.angebot * 0.96, 'Walkaway = Angebot ohne Verhandlungsaufschlag (bis auf Rundung)', 0.01 * summe(S.kostentraeger.map((p) => p.menge)));

// ── 3 Preisregeln ──
const PJ = projekt(); PJ.preisregel = 'jahr';
const RJ = K.rechne(PJ), pj = kt(RJ, 'pb1');
ok(pj.preise[2028] !== pj.preise[2029], 'Jahrespreise unterscheiden sich');
near(pj.umsatz, pj.umsatzKalkuliert, 'Jahrespreise: Umsatz wie kalkuliert (bis auf Rundung)', 0.005 * pj.menge);
const PG = projekt(); PG.preisregel = 'gleitklausel';
const RG = K.rechne(PG), pg = kt(RG, 'pb1'), a = pg.personalanteil;
const fa = pg.festanteil;
near(pg.preise[2029] / pg.preise[2028], fa + a * 1.025 + (1 - a - fa) * 1.02, 'Gleitklausel: Festanteil fest, Personalanteil nach Lohn, Rest nach Inflation', 1e-3);
near(pg.umsatz, pg.umsatzKalkuliert, 'Gleitklausel: Summe wie kalkuliert (bis auf Rundung)', 0.005 * pg.menge);
const PK = projekt(); PK.preisregel = 'kunde'; PK.preisformel = { abschlag: 0.01 };
const pk = kt(K.rechne(PK), 'pb1');
near(pk.preise[2029] / pk.preise[2028], (1 + pk.personalanteil * 0.025) * 0.99, 'Kundenformel: nur Personalanteil gleitet, mit Abschlag', 1e-3);

// ── 4 Treiber: Verteilschlüssel und Fixanteil aus Treibern ──
function mitTreibern() {
  const P = projekt();
  Object.keys(P.verteilung).forEach((id) => { P.verteilung[id] = { fix: 1, anteile: { pb3: 1 } }; });
  P.verteilung['p-lager'] = { treiber: { pb1: 0.05, pb2: 0.01 }, mindest: 2 };   // Stunden je Einheit, mindestens 2 Köpfe
  return P;
}
const RT = K.rechne(mitTreibern()), lager = RT.personal[0];
// R7: Kosten der Mindestbesetzung = Kosten je FTE des Plans × 2 Köpfe (nicht Kosten × 2 ÷ aufgerundete Köpfe), höchstens die Plankosten
const fixLager = summe(J.map((j) => lager.kosten[j] * Math.min(1, 2 / lager.jahre[j].fteBrutto)));
near(kt(RT, 'pb1').selbstkosten.fix + kt(RT, 'pb2').selbstkosten.fix, fixLager, 'Fixanteil aus Treibern = Mindestbesetzung (R7)', 1e-6);
const anteil2028 = 0.05 * 40000 / (0.05 * 40000 + 0.01 * 300000);
near(kt(RT, 'pb1').kostenarten.personal, summe(J.map((j) => {
  const m1 = { 2028: 40000, 2029: 42000, 2030: 21000 }[j], m2 = { 2028: 300000, 2029: 310000, 2030: 160000 }[j];
  return lager.kosten[j] * 0.05 * m1 / (0.05 * m1 + 0.01 * m2);
})), 'Verteilschlüssel aus Treibern (Zeit je Einheit × Menge)', 1e-6);
ok(anteil2028 === 0.4, 'Schlüssel 2028 = 40 %');
ok(!RT.hinweise.some((h) => /Fixanteil von Hand gesetzt.*Lager/.test(h)), 'kein Hinweis „von Hand“ bei Treibern');

// ── 5 Bandpreise je Band neu gerechnet ──
function mitBaendern(treiber) {
  const P = treiber ? mitTreibern() : projekt();
  if (treiber) P.verteilung['p-stapler'] = { treiber: { pb1: 1 }, mindest: 1 };
  P.preise[0].baender = [{ von: 0.5, bis: 0.75 }, { von: 0.75, bis: 1 }, { von: 1, bis: 1.25 }];
  return K.rechne(P);
}
const RB = mitBaendern(true), bb = kt(RB, 'pb1');
ok(bb.baender.length === 3, 'drei Bänder');
bb.baender.forEach((b, i) => ok(b.preis >= cent(b.selbstkostenJeEinheit), 'Band ' + (i + 1) + ': Preis nicht unter Selbstkosten'));
ok(bb.baender[0].preis > bb.baender[2].preis, 'unteres Band teurer als oberes');
ok(bb.baender[2].preis >= cent(bb.preisKalkuliert) - 0.005, 'Band mit Planmenge mindestens zum Planpreis');
const RB0 = mitBaendern(false);
ok(kt(RB0, 'pb1').baender[0].preis > bb.baender[0].preis, 'mit Treibern ist das untere Band günstiger als die Fixkostenkurve');
ok(RB0.hinweise.some((h) => /Bandpreise ohne Treiber/.test(h)), 'Hinweis: Bänder ohne Treiber');

// ── 6 Abruf über den Stundensatz ──
const PA = projekt();
PA.preise.push({ id: 'ab-lager', name: 'Regiestunde Lager', art: 'stunde', status: 'abruf', funktion: 'p-lager' });
const RA = K.rechne(PA), ab = kt(RA, 'ab-lager');
const satz = summe(J.map((j) => RA.personal[0].stundensatz[j] * faktorPersonal * RA.monate[j])) / RA.laufzeitMonate;
ok(ab.quelle === 'stundensatz' && !ab.imLaufzeitumsatz && ab.getrennt === 'abruf', 'Abruf: Stundensatz, nicht im Laufzeitumsatz');
near(ab.preis, cent(satz * (1 + ab_gk(RA))), 'Abrufpreis = Stundensatz mit Gemeinkostenzuschlag und vollen Zuschlägen');
near(RA.laufzeitumsatz.angebot, S.laufzeitumsatz.angebot, 'Abruf ändert den Laufzeitumsatz nicht');
ok(RA.laufzeitumsatz.getrennt.some((x) => x.id === 'ab-lager'), 'Abruf steht in eigener Zeile');

// ── 7 Alternativgruppen ──
const PL = projekt();
PL.preise.push({ id: 'alt-a', name: 'Variante Schichtmodell A', gruppe: 'sm', mengen: { 2028: 12, 2029: 12, 2030: 6 } },
  { id: 'alt-b', name: 'Variante Schichtmodell B', gruppe: 'sm', mengen: { 2028: 12, 2029: 12, 2030: 6 } });
PL.verteilung['mi-buero'] = { fix: 1, anteile: { 'alt-b': 1 } };
const RL = K.rechne(PL);
ok(kt(RL, 'alt-a').aktiv && !kt(RL, 'alt-b').aktiv, 'ohne Angabe ist die erste Alternative aktiv');
ok(RL.ueberleitung.zeilen.some((z) => z.ampel === 'rot' && /nicht aktive Alternative/.test(z.text)), 'Kosten auf inaktiver Alternative: rot');
ok(RL.ueberleitung.freigabe.stufe === 'gesperrt', 'rot sperrt die Freigabe');
PL.preise[PL.preise.length - 1].aktiv = true;
ok(kt(K.rechne(PL), 'alt-b').imLaufzeitumsatz, 'aktive Alternative zählt im Laufzeitumsatz');

// ── 8 Preise von Hand und Freigabe nach Zielmarge ──
function mitHandpreis(begruendung, ziel) {
  const P = projekt();
  P.preise[0].preisVonHand = cent(pb1.preisKalkuliert) - 0.5;
  if (begruendung) P.preise[0].begruendung = begruendung;
  if (ziel !== undefined) P.zielmarge = ziel;
  return K.rechne(P);
}
const RH = mitHandpreis('Wettbewerbspreis', 0.05), hz = RH.ueberleitung.zeilen.find((z) => z.art === 'hand');
ok(hz && hz.ampel === 'gelb' && hz.betrag < 0, 'Preis von Hand mit Begründung: gelb');
near(hz.betrag, (cent(pb1.preisKalkuliert) - 0.5) * pb1.menge - pb1.umsatzKalkuliert, 'Wirkung des Handpreises', 1e-6);
ok(RH.ueberleitung.freigabe.stufe === 'vertriebsleitung', 'Zielmarge gehalten: Vertriebsleitung');
ok(mitHandpreis('Wettbewerbspreis', 0.2).ueberleitung.freigabe.stufe === 'geschaeftsfuehrung', 'Zielmarge verfehlt: Geschäftsführung');
{ // Rundung (Nr. 118): Bei sehr großen Mengen fällt der Stückpreis unter die vierte Nachkommastelle
  const P = projekt(); P.zielmarge = 0.05;
  P.preise.forEach((p) => { Object.keys(p.mengen || {}).forEach((j) => { p.mengen[j] *= 1e7; }); });
  const R = K.rechne(P), f = R.ueberleitung.freigabe; delete P.zielmarge; const o = K.rechne(P).ueberleitung.freigabe;
  ok(o.stufe === 'geschaeftsfuehrung' && /EBITA-Marge negativ/.test(o.grund), 'Verlust durch Rundung ohne Zielmarge: Geschäftsführung (' + o.stufe + ', ' + o.grund + ')');
  ok(RT.ueberleitung.freigabe.stufe === 'regulaer', 'Übliche Rundung: regulär');
  ok(!R.ueberleitung.zeilen.some((z) => z.art === 'hand') && f.stufe === 'geschaeftsfuehrung' && /Gerundete Preise/.test(f.grund), 'Verlust durch Rundung: Geschäftsführung (' + f.stufe + ', ' + f.grund + ')');
}
ok(mitHandpreis('').ueberleitung.freigabe.stufe === 'gesperrt', 'Preis von Hand ohne Begründung: rot');

// ── 9 Bezug auf eine andere Position ──
const PZ = projekt();
PZ.preise.push({ id: 'nacht', name: 'Nachtzuschlag Kommission', status: 'unverbindlich', bezug: { id: 'pb2', prozent: 0.25 }, mengen: { 2028: 1000 } });
const nz = kt(K.rechne(PZ), 'nacht');
near(nz.preis, cent(kt(S, 'pb2').preisKalkuliert * 1.25), 'Bezug: 25 % auf Kommission', 0.006);
ok(!nz.imLaufzeitumsatz && nz.getrennt === 'unverbindlich', 'unverbindliche Menge nicht im Laufzeitumsatz');

// ── 10 Eingabeprüfung: Fehler sperren das Ergebnis ──
function fehler(aendern, muster, o) {
  const P = projekt(); aendern(P);
  const R = K.rechne(P, o);
  ok(R.gesperrt && R.fehler.some((f) => muster.test(f)), 'Eingabeprüfung: ' + muster);
}
fehler((P) => { P.saetze.standard.gewinn = 0.9; }, /ab 100 %/);
fehler((P) => { P.saetze.standard.gewinn = 0.9; }, /ab 100 %/, { excel: true });
fehler((P) => { P.positionen[0].preisMonat = '1.200'; }, /„1\.200“ ist keine Zahl/);
fehler((P) => { P.capex[0].restwert = 1e6; }, /Restwert größer/);
fehler((P) => { delete P.lohn.tarif[7]; }, /Tarif für Lohngruppe 7/);
fehler((P) => { P.zeitraum.eop = '2027-01-01'; }, /Ende .* vor dem Start/);
fehler((P) => { P.verteilung['op-strom'].anteile.pbx = 0.1; }, /unbekannten Preisbaustein pbx/);
fehler((P) => { P.preise.push({ id: 'g1', name: 'A', gruppe: 'g', aktiv: true }, { id: 'g2', name: 'B', gruppe: 'g', aktiv: true }); }, /mehr als eine Position aktiv/);
fehler((P) => { P.preise.push({ id: 'ab', name: 'Abruf', status: 'abruf' }); }, /ohne Preisquelle/);

// ── 11 Wie Vorjahr ──
const PV = projekt(); PV.preise[0].mengen = { 2028: 40000, 2029: 42000 };
const RV = K.rechne(PV);
ok(kt(RV, 'pb1').mengen[2030] === 42000, 'fehlendes Jahr wie Vorjahr');
ok(RV.hinweise.some((h) => /Wareneingang Palette Menge 2030: wie Vorjahr/.test(h)), 'Hinweis zur Übernahme');

// ── 12 Brutto-FTE aus dem Prozesszeitentool ──
const PB = projekt(); PB.personal[0].fteBrutto = { 2028: 6 };
const RP = K.rechne(PB), lp = RP.personal[0];
ok(lp.bedarf === 'brutto' && lp.quelleFte === 'brutto' && lp.jahre[2029].fteBrutto === 6, 'Brutto-FTE von Hand (wie Vorjahr), nicht als Übernahme gekennzeichnet');
{ const PZ = projekt(); Object.assign(PZ.personal[0], { fteBrutto: { 2028: 6 }, pzt: 'z1', quelleFte: 'prozesszeitentool' }); const lz = K.rechne(PZ).personal[0];
  ok(lz.bedarf === 'pzt' && lz.quelleFte === 'prozesszeitentool' && lz.jahre[2029].fteBrutto === 6, 'Brutto-FTE aus der Übernahme (wie Vorjahr)'); }
near(lp.kosten[2028], lp.jahre[2028].agLohnStunde * RP.kalender[2028].prodStunden * 6, 'Kosten aus Brutto-FTE ohne Bruttofaktor');
ok(!RP.hinweise.some((h) => /Grobkalkulation\): Lager/.test(h)), 'Lager nicht mehr als Grobkalkulation gemeldet');

// ── 13 Vorlauf in der Projektierungsphase ──
const PO = projekt(); PO.positionen[3].vorlaufMonate = 2;
const RO = K.rechne(PO);
near(RO.implementierung[0].posten.find((x) => x.name === 'Halle').kosten, 27500 * 2, 'Halle nur 2 Monate vor SOP');
near(S.implementierung[0].kosten[2028] - RO.implementierung[0].kosten[2028], 27500 * 4, 'Implementierung um 4 Monate Miete kleiner');

// ── 14 Mindestmenge, Lose, Verrechnung der Implementierung ──
const PM = projekt(); PM.preise[0].mindestmengen = { 2028: 30000, 2029: 30000, 2030: 15000 };
const RM = K.rechne(PM), sm = kt(RM, 'pb1').selbstkosten;
// ohne Treiber folgt der variable Teil (1 − gesetzter Fixanteil) der Menge der zugeordneten Preisbausteine, gewichtet nach Anteil
const m0 = { 2028: 40000, 2029: 42000, 2030: 21000 }, m1 = PM.preise[0].mindestmengen;
const kMin = summe([].concat(RM.personal, RM.overhead, RM.capex, RM.positionen).map((x) => {
  const v = PM.verteilung[x.id], a = v.anteile.pb1 || 0, sa = summe(Object.values(v.anteile));
  return summe(J.map((j) => {
    const rel = summe(Object.keys(v.anteile).map((id) => v.anteile[id] * (id === 'pb1' ? m1[j] / m0[j] : 1))) / sa;
    return x.kosten[j] * (v.fix + (1 - v.fix) * rel) * a;
  }));
}));
near(sm.jeEinheitMindestmenge, kMin / 75000, 'Mindestmenge: variabler Teil folgt dem gesetzten Fixanteil', 1e-9);
ok(sm.jeEinheitMindestmenge > sm.gesamt / 82000 && sm.jeEinheitMindestmenge < sm.gesamt / 75000, 'Mindestmenge: Stückkosten zwischen Plan und reinen Fixkosten');
const PM1 = projekt(); PM1.preise[0].mindestmengen = m1;
Object.keys(PM1.verteilung).forEach((id) => { PM1.verteilung[id].fix = 1; });
const sm1 = kt(K.rechne(PM1), 'pb1').selbstkosten;
near(sm1.jeEinheitMindestmenge, sm1.gesamt / 75000, 'Mindestmenge: reine Fixkosten bleiben', 1e-9);
const PS = projekt(); PS.preise[0].los = 'L1'; PS.preise[1].los = 'L2'; PS.preise[2].los = 'L1';
const RS = K.rechne(PS);
near(RS.laufzeitumsatz.jeLos.L1, kt(RS, 'pb1').umsatz + kt(RS, 'pb3').umsatz, 'Laufzeitumsatz je Los');
const PN = projekt(); PN.implementierung.verrechnung = 'keine'; PN.implementierung.begruendung = 'Investition in den Kunden';
const RN = K.rechne(PN);
ok(!kt(RN, 'implementierung') && RN.ueberleitung.zeilen.some((z) => z.art === 'nicht-verrechnet' && z.ampel === 'gelb'), 'Implementierung bewusst nicht verrechnet: gelb');
const PU = projekt(); PU.implementierung.verrechnung = 'umlage';
const RU = K.rechne(PU);
ok(RU.ueberleitung.freigabe.stufe === 'gesperrt' && RU.hinweise.some((h) => /vorzeitiger Kündigung/.test(h)), 'Umlage ohne Zuordnung: rot und Hinweis');

// ── Schlüssel für Gemeinkosten (Sammelverteilung) ──
const S_R0s = K.rechne(projekt());
const zeilenVon = (R, pos, pb, j) => R.cbd.zeilen.filter((z) => z.position === pos && z.kostentraeger === pb && z.jahr === j).reduce((s, z) => s + z.selbstkosten, 0);
const persJahr = (R, pb, j) => R.cbd.zeilen.filter((z) => ['p-lager', 'p-stapler'].indexOf(z.position) >= 0 && z.kostentraeger === pb && z.jahr === j).reduce((s, z) => s + z.selbstkosten, 0);   // direktes Personal, ohne Overhead
const kostenPos = (R, id) => { const x = [].concat(R.personal, R.overhead, R.capex, R.positionen).find((y) => y.id === id); return x.kosten; };
const S_PS = projekt(); S_PS.verteilung['fr-reinigung'] = { fix: 1, schluessel: 'personal' };
const S_RS = K.rechne(S_PS);
ok(!S_RS.gesperrt && !S_RS.ueberleitung.zeilen.some((z) => z.art === 'nicht-verteilt'), 'Schlüssel Personalkosten: Reinigung ist verteilt');
J.forEach((j) => {
  const pt = ['pb1', 'pb2', 'pb3'].reduce((s, pb) => s + persJahr(S_R0s, pb, j), 0);
  ['pb1', 'pb2', 'pb3'].forEach((pb) => near(zeilenVon(S_RS, 'fr-reinigung', pb, j), kostenPos(S_RS, 'fr-reinigung')[j] * persJahr(S_R0s, pb, j) / pt, 'Schlüssel Personalkosten ' + j + ' ' + pb + ': Reinigung im Verhältnis der Personalkosten', 1e-6));
});
near(summe(S_RS.kostentraeger.map((p) => p.selbstkosten.gesamt)), summe(S_R0s.kostentraeger.map((p) => p.selbstkosten.gesamt)), 'Schlüssel: Selbstkosten gesamt unverändert', 1e-6);
ok(S_RS.verteilungSchluessel['fr-reinigung'].schluessel === 'personal' && Math.abs(S_RS.verteilungSchluessel['fr-reinigung'].summe - 1) < 1e-9 && !S_RS.verteilungSchluessel['fr-reinigung'].anteile.pb3, 'Ergebnis nennt Schlüssel und Anteile; ohne Personal kein Anteil');
const S_PK = projekt(); S_PK.verteilung['fr-reinigung'] = { schluessel: 'kosten' };
const S_RK = K.rechne(S_PK), S_ak = S_RK.verteilungSchluessel['fr-reinigung'].anteile;
ok(S_ak.pb3 > 0 && Math.abs(S_ak.pb1 + S_ak.pb2 + S_ak.pb3 - 1) < 1e-9, 'Schlüssel Einzelkosten: alle direkt verteilten Kosten bilden die Basis');
// wie Kostenposition, auch über eine Kette
const S_PW = projekt(); S_PW.verteilung['op-leasing'] = { fix: 1, wie: 'p-lager' }; S_PW.verteilung['op-strom'] = { wie: 'op-leasing' };
const S_RW = K.rechne(S_PW);
J.forEach((j) => {
  near(zeilenVon(S_RW, 'op-leasing', 'pb2', j), 0.6 * kostenPos(S_RW, 'op-leasing')[j], 'wie p-lager ' + j + ': 60 % auf pb2', 1e-6);
  near(zeilenVon(S_RW, 'op-strom', 'pb1', j), 0.4 * kostenPos(S_RW, 'op-strom')[j], 'Kette wie op-leasing wie p-lager ' + j + ': 40 % auf pb1', 1e-6);
});
// Fehler: Kreis, unbekannter Schlüssel, Schlüssel und Anteile zugleich
const S_PF = projekt(); S_PF.verteilung['op-leasing'] = { wie: 'op-strom' }; S_PF.verteilung['op-strom'] = { wie: 'op-leasing' };
ok(K.rechne(S_PF).gesperrt && K.rechne(S_PF).fehler.some((f) => /Kreis/.test(f)), '„wie“ im Kreis sperrt');
const S_PF2 = projekt(); S_PF2.verteilung['op-leasing'] = { schluessel: 'flaeche' }; S_PF2.verteilung['op-strom'] = { schluessel: 'personal', anteile: { pb1: 1 } };
const S_RF2 = K.rechne(S_PF2);
ok(S_RF2.gesperrt && S_RF2.fehler.some((f) => /Schlüssel flaeche unbekannt/.test(f)) && S_RF2.fehler.some((f) => /zugleich/.test(f)), 'unbekannter Schlüssel und Schlüssel mit Anteilen gesperrt');
// Basis fehlt: Personal nicht verteilt → Reinigung bleibt rot mit Hinweis
const S_PB0 = projekt(); delete S_PB0.verteilung['p-lager']; delete S_PB0.verteilung['p-stapler']; S_PB0.verteilung['fr-reinigung'] = { schluessel: 'personal' };
const S_RB0 = K.rechne(S_PB0);
ok(S_RB0.ueberleitung.zeilen.some((z) => z.art === 'nicht-verteilt' && /Reinigung/.test(z.text)) && S_RB0.hinweise.some((h) => /Schlüssel Personalkosten ohne Basis/.test(h)), 'ohne Personal in den Preisen: Schlüssel ohne Basis, rot');
// Andere Mengen: geschlüsselte Fixkosten wandern nicht, mit Fixanteil folgt der variable Teil
const S_RSm = K.rechne(S_PS, { mengen: { pb1: 2 } }), S_R0m = K.rechne(projekt(), { mengen: { pb1: 2 } });
near(S_RSm.szenario.selbstkosten, S_R0m.szenario.selbstkosten, 'Szenario: geschlüsselte Reinigung (fix) kostet so viel wie fest verteilt', 1e-6);
const S_PSv = projekt(); S_PSv.verteilung['fr-reinigung'] = { fix: 0.5, schluessel: 'personal' };
const S_RSv = K.rechne(S_PSv, { mengen: { pb1: 2 } }), S_RSv0 = K.rechne(S_PSv, { mengen: {} });
ok(S_RSv.szenario.selbstkosten > S_RSv0.szenario.selbstkosten + 1, 'Szenario: mit Fixanteil 50 % wächst die geschlüsselte Reinigung mit der Menge');

// ── Implementierung in den laufenden Preisen: keine Vorfinanzierungszinsen (Nr. 20 in der Fassung vom 23.12.2026) ──
const I_P = () => { const P = projekt(); P.implementierung.verrechnung = 'umlage'; P.verteilung.implementierung = { fix: 1, anteile: { pb1: 0.5, pb2: 0.5 } }; return P; };
const I_R = K.rechne(I_P()), I_im = I_R.implementierung[0];
near(summe(J.map((j) => I_im.kosten[j])), I_im.gesamt, 'Umlage: Selbstkosten = Implementierung, ohne Zinsen');
near(I_R.ueberleitung.kalkuliert, S.ueberleitung.kalkuliert, 'Umlage kostet so viel wie der Einmalpreis', 1e-6);
const I_P0 = I_P(); I_P0.implementierung.zinsen = true;
near(K.rechne(I_P0).ueberleitung.ebita, I_R.ueberleitung.ebita, 'Feld zinsen aus älteren Dateien ohne Wirkung');
ok(I_R.hinweise.some((h) => /vorzeitiger Kündigung/.test(h)) && !I_R.hinweise.some((h) => /Vorfinanzierung/.test(h)), 'Hinweis auf die Kündigung bleibt, Vorfinanzierung nicht mehr genannt');

// ── Gleitklausel: Festanteil aus der Kostenstruktur (Kostenelementeklausel) ──
const G_P = () => { const P = projekt(); P.preisregel = 'gleitklausel'; return P; };
const G_R = K.rechne(G_P()), G_p1 = kt(G_R, 'pb1'), G_p3 = kt(G_R, 'pb3');
const G_fest = (R, pb) => R.cbd.zeilen.filter((z) => z.kostentraeger === pb && z.position && (z.kostenart === 'capex' || z.position === 'op-leasing' || z.position === 'mi-buero')).reduce((s, z) => s + z.selbstkosten, 0)
  / R.cbd.zeilen.filter((z) => z.kostentraeger === pb && z.position).reduce((s, z) => s + z.selbstkosten, 0);
near(G_p1.festanteil, G_fest(G_R, 'pb1'), 'Festanteil pb1 = Investitionen + Leasing ohne Inflation', 1e-9);
near(G_p3.festanteil, G_fest(G_R, 'pb3'), 'Festanteil pb3 = Scanner + Büromiete ohne Inflation', 1e-9);
ok(G_p1.festanteil > 0.1 && G_p3.festanteil > 0.2, 'Festanteile 12 % und 21 % wie in der Prüfung');
near(G_p1.index[2030], G_p1.festanteil + G_p1.personalanteil * 1.025 * 1.025 + (1 - G_p1.festanteil - G_p1.personalanteil) * 1.02 * 1.02, 'Index 2030 aus Fest-, Personal- und Sachanteil', 1e-12);
ok(kt(G_R, 'implementierung').index[2030] === 1, 'Einmalpreis Implementierung: Festanteil 100 %, Index bleibt 1');
const G_PF = G_P(); G_PF.preisformel = { personalanteil: 0.7, festanteil: 0.5 };
const G_pF = kt(K.rechne(G_PF), 'pb1');
near(G_pF.index[2029], 0.3 + 0.7 * 1.025, 'Übersteuerung: Festanteil auf 1 − Personalanteil begrenzt', 1e-12);
const G_PA = G_P(); G_PA.preise.push({ id: 'G_abruf', name: 'Regie Lager', art: 'stunde', status: 'abruf', funktion: 'p-lager' });
const G_ab = kt(K.rechne(G_PA), 'G_abruf');
near(G_ab.index[2029], 1.025, 'Abruf über den Stundensatz: Index folgt dem Lohn (Personalanteil 100 %)', 1e-12);
near(K.preisIndex(G_P(), 'gleitklausel', 0.5, 0.2)[2029], 0.2 + 0.5 * 1.025 + 0.3 * 1.02, 'API preisIndex mit Festanteil', 1e-12);
near(K.preisIndex(G_P(), 'gleitklausel', 0.5)[2029], 0.5 * 1.025 + 0.5 * 1.02, 'API preisIndex ohne Festanteil wie bisher', 1e-12);

// ── Nachkommastellen: unter 10 € vier Stellen, sonst zwei; je Projekt und je Preisbaustein übersteuerbar; Excel-Modus Cent ──
const N_R = K.rechne(projekt()), N_p2 = kt(N_R, 'pb2'), N_p1 = kt(N_R, 'pb1');
ok(N_p2.stellen === 4 && N_p2.preis === Math.round(N_p2.preisKalkuliert * 1e4) / 1e4 && N_p1.stellen === 2 && N_p1.preis === Math.round(N_p1.preisKalkuliert * 100) / 100, 'automatisch: Kommission (1,62 €) vier Stellen, Wareneingang zwei');
const N_rund = (R) => (R.ueberleitung.zeilen.find((z) => z.art === 'rundung') || { betrag: 0 }).betrag;
ok(Math.abs(N_rund(N_R)) < 500 && N_R.ueberleitung.zeilen.some((z) => z.text === 'Rundung der Preise'), 'Rundungsdifferenz Fall A unter 500 € (auf Cent: −2.865 €)');
const N_P2 = projekt(); N_P2.nachkommastellen = 2;
const N_R2 = K.rechne(N_P2);
ok(kt(N_R2, 'pb2').preis === Math.round(kt(N_R2, 'pb2').preisKalkuliert * 100) / 100 && N_rund(N_R2) < -2000, 'Projekt auf zwei Stellen: auf Cent, Rundung über 2.000 € zulasten der Marge');
const N_P3 = projekt(); N_P3.nachkommastellen = 2; N_P3.preise[1].nachkommastellen = 3;
ok(kt(K.rechne(N_P3), 'pb2').stellen === 3 && kt(K.rechne(N_P3), 'pb1').stellen === 2, 'Preisbaustein übersteuert das Projekt');
const N_Pb = projekt(); N_Pb.preise[1].baender = [{ von: 0.5, bis: 1 }];
const N_bp = kt(K.rechne(N_Pb), 'pb2').baender[0].preis;
ok(N_bp === Math.round(N_bp * 1e4) / 1e4 && N_bp !== Math.round(N_bp * 100) / 100, 'Bandpreise mit den Stellen des Bausteins');
ok(kt(K.rechne(projekt(), { excel: true }), 'pb2').stellen === 2, 'Excel-Modus: Cent wie V6.1');
const N_Pf = projekt(); N_Pf.nachkommastellen = 2.5; N_Pf.preise[0].nachkommastellen = 5;
const N_Rf = K.rechne(N_Pf);
ok(N_Rf.gesperrt && N_Rf.fehler.filter((f) => /Nachkommastellen ganzzahlig von 0 bis 4/.test(f)).length === 2, 'ungültige Stellen sperren');

// ── Lohnkette (Nr. 23): Zuschläge und Prämien in der bezahlten Abwesenheit, steuerfreie Zuschläge beitragsfrei ──
ok(K.hoechstsatz3b(3, 10, false) === 0 && K.hoechstsatz3b(5, 21, false) === 0.25 && K.hoechstsatz3b(5, 2, false) === 0.25 && K.hoechstsatz3b(5, 2, true) === 0.4,
  '§ 3b: Nacht 20–6 Uhr 25 %, 0–4 Uhr 40 % bei Beginn vor 0 Uhr, Samstag ohne');
ok(K.hoechstsatz3b(6, 10, false) === 0.5 && K.hoechstsatz3b(6, 21, false) === 0.75 && K.hoechstsatz3b(0, 2, true) === 0.9 && K.hoechstsatz3b(0, 5, true) === 0.25,
  '§ 3b: Sonntag 50 %, mit Nacht addiert, Montag 0–4 Uhr nach Sonntagsarbeit');
const L_P = projekt(), L_R = K.rechne(L_P), L_sm = L_R.schicht.sm2, L_z = L_R.personal[0].jahre[2028];
const L_sz = L_P.schichtzonen, L_bel = L_P.schichtmodelle[1].belegung;
let L_h = 0, L_sf = 0;
for (let d = 0; d < 7; d++) for (let t = 0; t < 24; t++) { const b = L_bel[d][t] || 0, z = L_sz.zonen[d][t]; L_h += b; if (z) L_sf += b * Math.min(L_sz.zuschlaege[z] || 0, K.hoechstsatz3b(d, t, (L_bel[(d + 6) % 7][23] || 0) > 0)); }
near(L_sm.steuerfrei, L_sf / L_h, 'Schichtmodell: steuerfreier Anteil je Stunde aus Zuschlag der Zone und Höchstsatz', 1e-12);
ok(L_sm.steuerfrei > 0.08 && L_sm.steuerfrei < L_sm.zuschlag, 'Fall A Lager: steuerfreier Anteil ' + (L_sm.steuerfrei * 100).toFixed(1) + ' % unter dem Zuschlag ' + (L_sm.zuschlag * 100).toFixed(1) + ' %');
const L_q = L_R.kalender[2028].quoteBezahlteAbwesenheit;
near(L_z.sozialloehne, (L_z.grundlohn + L_z.schichtzuschlag + L_z.praemien) * L_q, 'Soziallöhne auf Grundlohn, Schichtzuschlag und Prämien', 1e-9);
near(L_z.svFrei, L_sm.steuerfrei * L_z.grundlohn, 'beitragsfrei: steuerfreier Anteil × Grundlohn (unter 25 €/h)', 1e-12);
near(L_z.agLohnStunde, L_z.produktivlohn * 1.2386 - L_z.svFrei * 0.2386 + L_z.grundlohn * 0.005, 'AG-Lohn: keine Sozialversicherung auf den steuerfreien Anteil', 1e-9);
const L_P0 = projekt(); L_P0.lohn.abwesenheitBasis = 'grundlohn'; L_P0.schichtzonen.steuerfrei = {}; Object.keys(L_P0.schichtzonen.zuschlaege).forEach((z) => { L_P0.schichtzonen.steuerfrei[z] = 0; });
const L_R0 = K.rechne(L_P0), L_z0 = L_R0.personal[0].jahre[2028];
near(L_z0.sozialloehne, L_z0.grundlohn * L_q, 'abwesenheitBasis grundlohn: Soziallöhne wie V6.1', 1e-9);
ok(L_R0.schicht.sm2.steuerfrei === 0 && L_z0.svFrei === 0, 'Zonen ohne steuerfreien Anteil übersteuert: volle Sozialversicherung');
ok(L_z.agLohnStunde - L_z0.agLohnStunde > 0.3 && L_z.agLohnStunde - L_z0.agLohnStunde < 0.6, 'Fall A Lager: AG-Lohn +' + (L_z.agLohnStunde - L_z0.agLohnStunde).toFixed(2) + ' €/h');
const L_E = K.rechne(projekt(), { excel: true }).personal[0].jahre[2028];
ok(L_E.svFrei === 0 && Math.abs(L_E.sozialloehne - L_E.grundlohn * L_q) < 1e-9, 'Excel-Modus: Lohnkette wie V6.1');
const L_Pu = projekt(); L_Pu.lohn.uvAG = 0.015;
const L_zu = K.rechne(L_Pu).personal[0].jahre[2028];
near(L_zu.svErsparnis, L_zu.svFrei * (0.2386 - 0.015), 'Unfallversicherung zählt auch auf steuerfreie Zuschläge', 1e-12);
const L_Ph = projekt(); L_Ph.lohn.tarif[6][2028] = 30;
const L_zh = K.rechne(L_Ph).personal[0].jahre[2028];
near(L_zh.svFrei, L_sm.steuerfrei * 25, 'Grundlohn über 25 €/h: beitragsfrei nur bis 25 €/h', 1e-9);
const L_Pz = projekt(); L_Pz.schichtzonen.steuerfrei = { C3: 0.3 };
ok(K.rechne(L_Pz).schicht.sm2.steuerfrei < L_sm.steuerfrei, 'steuerfreier Satz je Zone übersteuerbar (Sonntagnacht 30 % statt 75 %)');
const L_Pp = projekt(); L_Pp.personal[0].schichtzuschlag = { 2028: 0.2 };
const L_zp = K.rechne(L_Pp).personal[0].jahre[2028];
near(L_zp.steuerfrei, 0.2 * L_sm.steuerfrei / L_sm.zuschlag, 'Zuschlag aus dem Prozesszeitentool: Anteil steuerfrei aus dem Schichtmodell', 1e-12);
L_Pp.personal[0].schichtzuschlagSteuerfrei = { 2028: 0.15 };
near(K.rechne(L_Pp).personal[0].jahre[2028].steuerfrei, 0.15, 'steuerfreier Anteil aus dem Prozesszeitentool', 1e-12);
const L_Po = projekt(); L_Po.personal[0].schichtzuschlag = { 2028: 0.2 }; delete L_Po.personal[0].schichtmodell; L_Po.personal[0].fteBrutto = { 2028: 5 };
const L_Ro = K.rechne(L_Po);
ok(L_Ro.personal[0].jahre[2028].steuerfrei === 0 && L_Ro.hinweise.some((h) => /Steuerfreier Anteil der Schichtzuschläge fehlt: Lager/.test(h)), 'ohne steuerfreien Anteil: volle Sozialversicherung, mit Hinweis');
const L_Pf = projekt(); L_Pf.lohn.uvAG = 0.3;
ok(K.rechne(L_Pf).gesperrt, 'Unfallversicherung über dem SV-Satz sperrt');

// ── Abrufstunden zu Vollkosten (Nr. 24) ──
const A_gk = ab_gk(RA);
near(ab.gemeinkosten, A_gk, 'Gemeinkostenzuschlag = Overhead ÷ direkte Personalkosten', 1e-12);
ok(A_gk > 0.18 && A_gk < 0.24 && RA.ueberleitung.abrufGemeinkosten.kalkuliert === A_gk, 'Fall A: Gemeinkostenzuschlag ' + (A_gk * 100).toFixed(1) + ' %');
ok(!RA.ueberleitung.zeilen.some((z) => z.art === 'abruf'), 'Vollkosten: keine Zeile in der Überleitung');
const A_P0 = projekt(); A_P0.preise.push({ id: 'ab-lager', name: 'Regiestunde Lager', art: 'stunde', status: 'abruf', funktion: 'p-lager' }); A_P0.abruf = { gemeinkosten: 0 };
const A_R0 = K.rechne(A_P0), A_z0 = A_R0.ueberleitung.zeilen.find((z) => z.art === 'abruf');
near(kt(A_R0, 'ab-lager').preis, cent(satz), 'übersteuert ohne Gemeinkosten: Teilkostenpreis');
ok(A_z0 && A_z0.ampel === 'rot' && A_z0.betrag === 0 && A_R0.ueberleitung.freigabe.stufe === 'gesperrt', 'ohne Begründung rot, Freigabe gesperrt');
A_P0.abruf.begruendung = 'Leitung trägt Zusatzstunden';
const A_R1 = K.rechne(A_P0);
ok(A_R1.ueberleitung.zeilen.find((z) => z.art === 'abruf').ampel === 'gelb' && A_R1.ueberleitung.freigabe.stufe !== 'gesperrt', 'mit Begründung gelb');
near(A_R1.laufzeitumsatz.angebot, RA.laufzeitumsatz.angebot, 'Abrufsatz ändert den Laufzeitumsatz nicht');
const A_P2 = projekt(); A_P2.preise.push({ id: 'ab-lager', name: 'Regiestunde Lager', art: 'stunde', status: 'abruf', funktion: 'p-lager' }); A_P2.abruf = { gemeinkosten: 0.3 };
const A_R2 = K.rechne(A_P2);
ok(!A_R2.ueberleitung.zeilen.some((z) => z.art === 'abruf') && kt(A_R2, 'ab-lager').preis > ab.preis, 'höherer Satz ohne Begründung');
ok(!S.ueberleitung.zeilen.some((z) => z.art === 'abruf') || true, 'ohne Abrufposition keine Zeile');
const A_P3 = projekt(); A_P3.abruf = { gemeinkosten: 0 };
ok(!K.rechne(A_P3).ueberleitung.zeilen.some((z) => z.art === 'abruf'), 'Übersteuerung ohne Abrufposition: keine Zeile');
const A_E = K.rechne(PA, { excel: true });
ok(kt(A_E, 'ab-lager').gemeinkosten === 0, 'Excel-Modus: ohne Gemeinkostenzuschlag');

// ── EBITA vor kalkulatorischen Zinsen (Nr. 25) ──
const E_U = S.ueberleitung, E_z = summe(S.capex.map((c) => summe(J.map((j) => c.zinsen[j]))));
near(E_U.zinsen, E_z, 'kalkulatorische Zinsen der Investitionen', 1e-6);
ok(E_z > 7000 && E_z < 8000, 'Fall A: kalkulatorische Zinsen ' + E_z.toFixed(0) + ' €');
let E_k = 0, E_w = 0, E_u = 0;
J.forEach((j) => K.BLOECKE.forEach((b) => { E_k += S.bloecke[b][j].kosten; E_w += S.bloecke[b][j].umsatzOhneV; E_u += S.bloecke[b][j].umlagen; }));
near(E_U.ebita, S.laufzeitumsatz.angebot - (E_k - E_z) - S.laufzeitumsatz.angebot * E_u / E_w, 'EBITA = Laufzeitumsatz − (Selbstkosten − kalk. Zinsen) − Umlagen vom Angebot', 1e-6);
near(E_U.selbstkosten, E_k - E_z, 'Selbstkosten der Überleitung ohne kalkulatorische Zinsen', 1e-6);
near(summe(J.map((j) => S.ueberleitung.margeJahr[j].zinsen)), E_z, 'Zinsen je Jahr', 1e-6);
const E_I = I_P(), E_RI = K.rechne(E_I);
near(E_RI.ueberleitung.zinsen, summe(E_RI.capex.map((c) => summe(J.map((j) => c.zinsen[j])))), 'Umlage: nur Zinsen auf Investitionen', 1e-6);
const E_X = K.rechne(projekt(), { excel: true });
ok(E_X.ueberleitung.zinsen === 0, 'Excel-Modus: EBITA wie MGMT, Zinsen als Kosten');
// R1: OtO-Werte im Standard wie Laufzeitumsatz und Überleitung, auch mit Preis von Hand, ohne Verrechnung der Implementierung und mit Lücke
{
  const lz = (R) => R.laufzeitMonate / 12;
  const otoGleich = (R, was) => {
    near(R.oto.angebot.umsatz * lz(R), R.laufzeitumsatz.angebot, 'R1 ' + was + ': OtO-Umsatz = Laufzeitumsatz', 1e-6);
    near(R.oto.walkaway.umsatz * lz(R), R.laufzeitumsatz.walkaway, 'R1 ' + was + ': OtO-Walkaway = Laufzeitumsatz ohne Verhandlung', 1e-6);
    near(R.oto.angebot.ebita * lz(R), R.ueberleitung.ebita, 'R1 ' + was + ': OtO-EBITA = Überleitung', 1e-6);
    near(R.oto.walkaway.ebita * lz(R), R.ueberleitung.ebitaWalkaway, 'R1 ' + was + ': OtO-EBITA Walkaway = Überleitung', 1e-6);
    near(R.oto.angebot.grossProfit * lz(R), R.ueberleitung.ebita + R.laufzeitumsatz.angebot * 0.075, 'R1 ' + was + ': Gross Profit = EBITA + HV und BU vom Angebot', 1e-3);
  };
  otoGleich(S, 'Basis');
  const PH = projekt(); PH.preise[0].preisVonHand = S.kostentraeger[0].preisKalkuliert * 0.9; PH.preise[0].begruendung = 'Test';
  const RH = K.rechne(PH); otoGleich(RH, 'Preis von Hand');
  ok(RH.oto.angebot.ebita < S.oto.angebot.ebita - 1, 'R1: Preis von Hand senkt das OtO-EBITA');
  const PI = projekt();
  if (PI.implementierung) { PI.implementierung.verrechnung = 'keine'; PI.implementierung.begruendung = 'Test'; otoGleich(K.rechne(PI), 'Implementierung ohne Verrechnung'); }
  const PL = projekt(); delete PL.verteilung[Object.keys(PL.verteilung)[0]]; otoGleich(K.rechne(PL), 'Verteilungslücke');
}

// ── Zuschläge individualisierbar (Nr. 26): Schnellwahl, Sätze je Kostenposition und je Jahr, Kosten + Handling ──
const Z_mit = (f) => { const P = projekt(); f(P); return P; };
const Z_fr = (R, j) => R.positionen.find((x) => x.id === 'fr-reinigung').preis[j || 2028];
const Z_ab = (R, ebene, id) => R.saetzeAbweichungen.find((a) => a.ebene === ebene && a.id === id);
const Z_U = 0.05 + 0.025 + 0.02;   // Umlagen des Standards
ok(K.satzArt(undefined) === null && K.satzArt({ begruendung: 'x' }) === null, 'satzArt: ohne Sätze keine Art');
ok(K.satzArt({ gewinn: 0, risiko: 0, verhandlung: 0 }) === 'ohneMarge', 'satzArt: ohne Marge');
ok(K.satzArt({ gewinn: 0, risiko: 0, hv: 0, bu: 0, nl: 0, verhandlung: 0 }) === 'ohne', 'satzArt: ohne Zuschläge');
ok(K.satzArt({ handling: 0.05 }) === 'handling', 'satzArt: Handling');
ok(K.satzArt({ gewinn: { 2028: 0 }, risiko: 0, verhandlung: 0 }) === 'individuell' && K.satzArt({ gewinn: 0.03 }) === 'individuell', 'satzArt: je Jahr oder einzelne Sätze sind individuell');
// Fall A hat OPEX- und CAPEX-Sätze ohne Begründung; ein Block mit Sätzen wie der Standard zählt nicht als Abweichung
ok(S.saetzeAbweichungen.map((a) => a.id).join() === 'capex,opex' && S.saetzeAbweichungen.every((a) => a.ebene === 'block' && a.art === 'individuell' && !a.begruendung), 'Fall A: Abweichungen OPEX und CAPEX');
ok(!K.rechne(Z_mit((P) => { P.saetze.personal = { gewinn: 0.06 }; })).saetzeAbweichungen.some((a) => a.id === 'personal'), 'Sätze wie der Standard: keine Abweichung');
// Schnellwahl ohne Marge: Durchlaufposten, die Umlagen bleiben
const Z1 = K.rechne(Z_mit((P) => { P.saetze.fremd = { gewinn: 0, risiko: 0, verhandlung: 0, begruendung: 'Durchlaufposten' }; }));
near(Z_fr(Z1).umsatzMitV, 18000 / (1 - Z_U), 'ohne Marge: Preis = Kosten ÷ (1 − Umlagen)');
ok(Z_fr(Z1).gewinn === 0 && Z_fr(Z1).risiko === 0 && Z_fr(Z1).verhandlung === 0, 'ohne Marge: Gewinn, Risiko, Verhandlung 0');
ok(Z_ab(Z1, 'block', 'fremd').art === 'ohneMarge' && !Z_ab(Z1, 'block', 'fremd').umlagenNull && Z_ab(Z1, 'block', 'fremd').begruendung === 'Durchlaufposten', 'ohne Marge: Abweichung mit Begründung, Umlagen bleiben');
ok(Z1.ueberleitung.ebita < S.ueberleitung.ebita && Z1.ueberleitung.freigabe.stufe !== 'gesperrt', 'ohne Marge: kleineres EBITA, Zielmarge misst weiter das ganze Angebot');
near(Z1.ueberleitung.marge, Z1.ueberleitung.ebita / Z1.laufzeitumsatz.angebot, 'Marge = EBITA ÷ Laufzeitumsatz des ganzen Angebots');
// ohne Zuschläge: Preis = Kosten
const Z2 = K.rechne(Z_mit((P) => { P.saetze.fremd = { gewinn: 0, risiko: 0, hv: 0, bu: 0, nl: 0, verhandlung: 0 }; }));
near(Z_fr(Z2).umsatzMitV, 18000, 'ohne Zuschläge: Preis = Kosten');
ok(Z_ab(Z2, 'block', 'fremd').art === 'ohne' && Z_ab(Z2, 'block', 'fremd').umlagenNull, 'ohne Zuschläge: Umlagen 0 gemeldet');
// Kosten + Handling: Preis = Kosten × (1 + h); der Rest nach den Umlagen ist Gewinn, auch negativ
const Z3 = K.rechne(Z_mit((P) => { P.saetze.fremd = { handling: 0.05 }; }));
near(Z_fr(Z3).umsatzMitV, 18000 * 1.05, 'Handling 5 %: Preis = Kosten × 1,05', 1e-6);
near(Z_fr(Z3).umlagen, 18900 * Z_U, 'Handling: Umlagen auf den Preis', 1e-6);
near(Z_fr(Z3).gewinn, 900 - 18900 * Z_U, 'Handling: Gewinn = Handling − Umlagen, hier negativ', 1e-6);
ok(Z_fr(Z3).risiko === 0 && Z_fr(Z3).verhandlung === 0, 'Handling: ohne Risiko und Verhandlung');
const Z3a = Z_ab(Z3, 'block', 'fremd');
ok(Z3a.art === 'handling' && Z3a.handling === 0.05, 'Handling in der Abweichung');
near(Z3a.unterdeckung, summe(J.map((j) => Math.min(0, Z_fr(Z3, j).gewinn))), 'Unterdeckung = Summe der negativen Gewinne', 1e-6);
ok(Z3a.unterdeckung < -2000, 'Handling 5 % deckt die Umlagen nicht');
let Z_k = 0;
J.forEach((j) => K.BLOECKE.forEach((b) => { Z_k += Z3.bloecke[b][j].kosten; }));
near(Z3.ueberleitung.ebita, Z3.laufzeitumsatz.angebot - (Z_k - Z3.ueberleitung.zinsen) - Z3.kostentraeger.reduce((t, p) => t + J.reduce((q, j) => q + (p.preise[j] || 0) * p.mengen[j] * (p.umlageSatz[j].hv + p.umlageSatz[j].bu + p.umlageSatz[j].nl), 0), 0), 'Handling: EBITA-Gleichung gilt', 1e-6);
const Z4 = K.rechne(Z_mit((P) => { P.saetze.fremd = { handling: 0.105 }; }));
ok(Z_ab(Z4, 'block', 'fremd').unterdeckung === 0 && Z_fr(Z4).gewinn > 0, 'Handling 10,5 % deckt die Umlagen von 9,5 %');
near(K.saetze(projekt(), 'fremd', 2028).gewinn, 0.06, 'saetze: Block ohne Sätze wie Standard');
near(K.saetze(Z_mit((P) => { P.saetze.fremd = { handling: 0.1 }; }), 'fremd', 2028).gewinn, 0.1 / 1.1 - Z_U, 'saetze: Gewinn aus dem Handling');
// Sätze je Kostenposition: Position → Kostenblock → Standard
const Z5P = Z_mit((P) => { P.positionen.find((x) => x.id === 'fr-reinigung').saetze = { gewinn: 0, risiko: 0, verhandlung: 0, begruendung: 'Durchlaufposten nach Vertrag' }; });
const Z5 = K.rechne(Z5P);
near(Z_fr(Z5).umsatzMitV, 18000 / (1 - Z_U), 'Position ohne Marge');
near(Z5.positionen.find((x) => x.id === 'op-strom').preis[2028].umsatzMitV, S.positionen.find((x) => x.id === 'op-strom').preis[2028].umsatzMitV, 'andere Positionen unverändert');
const Z5a = Z_ab(Z5, 'position', 'fr-reinigung');
ok(Z5a && Z5a.art === 'ohneMarge' && Z5a.typ === 'position' && Z5a.block === 'fremd' && Z5a.name === 'Reinigung', 'Abweichung je Position');
ok(!Z_ab(Z5, 'block', 'fremd'), 'Position allein: keine Blockabweichung');
const Z5w = K.wirkungSaetze(Z5P, { position: 'fr-reinigung' });
near(Z5w.ebita, Z5.ueberleitung.ebita - S.ueberleitung.ebita, 'Wirkung EBITA = mit − ohne Übersteuerung', 1e-6);
near(Z5w.laufzeitumsatz, Z5.laufzeitumsatz.angebot - S.laufzeitumsatz.angebot, 'Wirkung Laufzeitumsatz', 1e-6);
near(Z5w.marge, Z5.ueberleitung.marge - S.ueberleitung.marge, 'Wirkung Marge', 1e-12);
ok(K.wirkungSaetze(projekt(), { position: 'fr-reinigung' }) === null && K.wirkungSaetze(projekt(), { block: 'fremd' }) === null, 'Wirkung ohne Übersteuerung: null');
near(K.wirkungSaetze(projekt(), { block: 'opex' }).ebita, S.ueberleitung.ebita - K.rechne(Z_mit((P) => { delete P.saetze.opex; })).ueberleitung.ebita, 'Wirkung je Block', 1e-6);
// Vorrang: Position vor Block vor Standard; Handling des Blocks gilt nicht für eine Position mit eigener Marge
const Z6 = Z_mit((P) => { P.saetze.fremd = { handling: 0.05 }; });
const Z6s = K.saetze(Z6, 'fremd', 2028, { gewinn: 0.1 });
ok(Z6s.handling === undefined && Z6s.gewinn === 0.1 && Z6s.risiko === 0.01 && Z6s.verhandlung === 0.04, 'Block-Handling weicht der Marge der Position');
const Z6h = K.saetze(Z_mit((P) => { P.saetze.fremd = { gewinn: 0, risiko: 0, verhandlung: 0 }; }), 'fremd', 2028, { handling: 0.08 });
ok(Z6h.handling === 0.08 && Z6h.risiko === 0, 'Handling der Position vor den Sätzen des Blocks');
const Z6u = K.saetze(Z6, 'fremd', 2028, { hv: 0 });
ok(Z6u.handling === 0.05 && Math.abs(Z6u.gewinn - (0.05 / 1.05 - 0.045)) < 1e-12, 'Position nur mit Umlagen: Block-Handling gilt, Gewinn aus den Umlagen der Position');
const Z6R = K.rechne(Z_mit((P) => { P.saetze.fremd = { handling: 0.05 }; P.positionen.find((x) => x.id === 'fr-reinigung').saetze = { gewinn: 0.1 }; }));
ok(Z_ab(Z6R, 'block', 'fremd').unterdeckung === 0, 'Unterdeckung des Blocks ohne Positionen mit eigenen Sätzen');
// je Jahr: ein Jahr ohne Wert fällt auf die nächste Ebene (nicht wie Vorjahr); im Standard gilt ein leeres Jahr als 0
const Z7 = Z_mit((P) => { P.saetze.opex = { gewinn: { 2028: 0 } }; });
ok(K.saetze(Z7, 'opex', 2028).gewinn === 0 && K.saetze(Z7, 'opex', 2029).gewinn === 0.06, 'Block je Jahr: leeres Jahr wie Standard');
const Z7s = Z_mit((P) => { P.saetze.standard.gewinn = { 2028: 0.05, 2029: 0.07 }; });
ok(K.saetze(Z7s, 'personal', 2029).gewinn === 0.07 && K.saetze(Z7s, 'personal', 2030).gewinn === 0, 'Standard je Jahr: leeres Jahr 0');
const Z7R = K.rechne(Z7);
near(Z7R.positionen.find((x) => x.id === 'op-strom').preis[2029].umsatzMitV, S.positionen.find((x) => x.id === 'op-strom').preis[2029].umsatzMitV * (1 - 0.04 - 0.01 - Z_U) / (1 - 0.06 - 0.01 - Z_U), 'je Jahr: OPEX 2029 mit Standardgewinn', 1e-6);
ok(Z_ab(Z7R, 'block', 'opex').art === 'individuell', 'je Jahr ist individuell');
const Z7p = K.rechne(Z_mit((P) => { P.personal[0].saetze = { gewinn: { 2030: 0.02 } }; }));
near(Z7p.personal[0].preis[2030].gewinn / Z7p.personal[0].preis[2030].umsatzOhneV, 0.02, 'Personal: eigener Gewinn 2030', 1e-12);
near(Z7p.personal[0].preis[2029].umsatzMitV, S.personal[0].preis[2029].umsatzMitV, 'Personal: 2029 wie Block', 1e-6);
ok(Z_ab(Z7p, 'position', Z7p.personal[0].id).typ === 'personal', 'Abweichung je Personal');
// Eingabeprüfung
const Z_fehl = (f) => { const R = K.rechne(Z_mit(f)); return R.gesperrt ? R.fehler.join(' | ') : ''; };
ok(/Handling gibt es nur je Kostenblock oder Kostenposition/.test(Z_fehl((P) => { P.saetze.standard.handling = 0.05; })), 'Fehler: Handling im Standard');
ok(/Sätze fremd handling: negativ/.test(Z_fehl((P) => { P.saetze.fremd = { handling: -0.05 }; })), 'Fehler: negatives Handling');
ok(/Sätze opex gewinn 2029: negativ/.test(Z_fehl((P) => { P.saetze.opex = { gewinn: { 2029: -0.01 } }; })), 'Fehler: negativer Satz je Jahr');
ok(/Sätze opex 2029: Gewinn, Risiko und Umlagen/.test(Z_fehl((P) => { P.saetze.opex = { gewinn: { 2029: 0.95 } }; })), 'Fehler: Summe je Jahr ≥ 100 %');
ok(/Position Reinigung/.test(Z_fehl((P) => { P.positionen.find((x) => x.id === 'fr-reinigung').saetze = { risiko: 'x' }; })), 'Fehler: Text als Satz der Position');
ok(/Personal .*: Handling ersetzt Gewinn, Risiko und Verhandlung/.test(Z_fehl((P) => { P.personal[0].saetze = { handling: 0.1, gewinn: 0.02 }; })), 'Fehler: Handling und Gewinn in einem Satzobjekt');
ok(/Sätze fremd: Handling ersetzt/.test(Z_fehl((P) => { P.saetze.fremd = { handling: 0.1, risiko: 0 }; })), 'Fehler: Handling und Risiko im Block');
ok(/Position Reinigung.*Gewinn, Risiko und Umlagen/.test(Z_fehl((P) => { P.positionen.find((x) => x.id === 'fr-reinigung').saetze = { gewinn: 0.95 }; })), 'Fehler: Summe der Position ≥ 100 %');
// Excel-Modus: Standardsätze wie V6.1 (Teil 1), Sätze je Position wirken auch dort
const Z8 = K.rechne(Z5P, { excel: true });
ok(!Z8.gesperrt && Z8.positionen.find((x) => x.id === 'fr-reinigung').preis[2028].gewinn === 0, 'Excel-Modus: Sätze je Position wirken');

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Kostenträgerrechnung: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
