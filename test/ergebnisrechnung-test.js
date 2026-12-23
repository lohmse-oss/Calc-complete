/* Rechengrundlagen vom 23.12.2026 (ENTSCHEIDUNGEN Nr. 6, 11, 20, 25, 60, 61, 62) gegen von Hand gerechnete Sollwerte:
   Nutzungsdauer und Restwertfälle, Zinsen auf gebundenes Kapital, Bezug der Positionen, Umlagen vom angebotenen Umsatz,
   Gross Profit und Freigabe, Saisonprofil auf Werten aus dem Prozesszeitentool. */
const K = require('../src/kalk-kern.js'), S = require('../src/schema.js');
const { projekt } = require('./fall-a.js');
let n = 0, fails = 0;
const ok = (b, was) => { n++; if (!b) { fails++; console.log('FEHLER', was); } };
const near = (a, b, was, tol = 1e-6) => ok(typeof a === 'number' && Math.abs(a - b) <= tol, was + ' ist ' + a + ' soll ' + b);
const summe = (o) => Object.values(o).reduce((a, b) => a + b, 0);

// ── 1 Investition: 60.000 €, Vertrag 48 Monate, Nutzung 72 Monate, Zins 6 % ──
const inv = (felder, eop) => {
  const P = { zeitraum: { sop: '2027-01-01', eop: eop || '2030-12-31' }, kapital: { zins: 0.06 }, saetze: { standard: {} }, preise: [], personal: [], overhead: [], positionen: [], verteilung: {},
    capex: [Object.assign({ id: 'g', name: 'Gerät', preis: 60000, menge: 1, vonJahr: 2027, zinsen: true }, felder)] };
  const R = K.rechne(P); if (R.gesperrt) throw new Error(R.fehler.join('; '));
  return Object.assign({ hinweise: R.hinweise, summe: summe(R.capex[0].kosten), z: summe(R.capex[0].zinsen), P }, { c: R.capex[0] });
};
const weiter = inv({ nutzungsdauer: 72, verwertung: 'weiter' });
near(weiter.summe, 49600, 'Weiterverwendung: 40.000 € Wertverzehr + 9.600 € Zinsen');
near(weiter.c.zinsen[2027], (60000 + 50000) / 2 * 0.06, 'Zinsen im ersten Jahr auf 55.000 € im Mittel');
near(weiter.c.restbuchwert, 20000, 'Wert am Vertragsende');
const verkauf = inv({ nutzungsdauer: 72, verwertung: 'verkauf', restwert: 15000 });
near(verkauf.summe, 45000 + (60000 + 15000) / 2 * 0.06 * 4, 'Verkauf: Anschaffungswert − Nettoerlös + Zinsen');
const keine = inv({ nutzungsdauer: 72, verwertung: 'keine' });
near(keine.summe, 60000 + 30000 * 0.06 * 4, 'keine Weiterverwendung: ganzer Wert + Zinsen');
near(inv({ bisJahr: 2030 }).summe, keine.summe, 'ältere Datei ohne Nutzungsdauer: wie keine Weiterverwendung');
near(inv({ bisJahr: 2030, restwert: 15000 }).summe, verkauf.summe, 'ältere Datei mit Restwert: wie Verkauf');
ok(!weiter.hinweise.some((h) => /Gerät/.test(h)), 'ohne Hinweis, wenn Nutzungsdauer und Fall passen');
// Referenz aus dem Entwurf (CAP-M16): Nutzung = Einsatz = 72 Monate, Zinsen gesamt 10.800 € und mit 20.000 € Restwert 14.400 €
const r0 = inv({ nutzungsdauer: 72, verwertung: 'keine' }, '2032-12-31'), r1 = inv({ nutzungsdauer: 72, verwertung: 'verkauf', restwert: 20000 }, '2032-12-31');
near(r0.z, 10800, 'Referenz Zinsen ohne Restwert'); near(r0.c.zinsen[2027], 3300, 'Referenz Jahr 1'); near(r0.c.zinsen[2032], 300, 'Referenz Jahr 6');
near(r1.z, 14400, 'Referenz Zinsen mit Restwert'); near(r1.c.zinsen[2027], 3400, 'Referenz Restwert Jahr 1'); near(r1.c.zinsen[2032], 1400, 'Referenz Restwert Jahr 6');
// Nutzung endet vor dem Vertrag: Abschreibung 24 Monate; beim Verkauf bleibt der Restwert bis zum Ende des Einsatzes gebunden
const kurz = inv({ nutzungsdauer: 24, verwertung: 'verkauf', restwert: 10000 });
near(kurz.c.jahre[2029].afa, 0, 'nach der Nutzungsdauer keine Abschreibung'); near(kurz.c.zinsen[2029], 600, 'Restwert bleibt gebunden');
ok(kurz.hinweise.some((h) => /Nutzungsdauer 24 Monate endet vor dem Einsatz/.test(h)), 'Hinweis auf Ersatz');
// angebrochenes letztes Jahr und Einsatzende
const rumpf = inv({ nutzungsdauer: 60, verwertung: 'weiter' }, '2028-06-30'), mon = rumpf.c.einsatzMonate;
near(rumpf.summe, 1000 * mon + (60000 + 60000 - 1000 * mon) / 2 * mon * 0.005, 'Rumpfjahr: anteilige Kapitalbindung');
near(inv({ nutzungsdauer: 72, verwertung: 'weiter', einsatzBisJahr: 2028 }).summe, 20000 + 50000 * 0.06 * 2, 'Einsatz nur zwei Jahre');
ok(inv({ bisJahr: 2030, verwertung: 'weiter' }).hinweise.some((h) => /Weiterverwendung ohne Nutzungsdauer/.test(h)), 'Weiterverwendung ohne Nutzungsdauer gemeldet');
ok(inv({ nutzungsdauer: 72, verwertung: 'weiter', restwert: 5000 }).hinweise.some((h) => /Restwert zählt nur/.test(h)), 'Restwert ohne Verkauf gemeldet');
ok(K.rechne(Object.assign({}, weiter.P, { capex: [Object.assign({}, weiter.P.capex[0], { verwertung: 'x' })] })).gesperrt, 'unbekannte Verwertung gesperrt');
ok(!K.rechne(weiter.P, { excel: true }).gesperrt, 'Excel-Modus rechnet auch ohne bisJahr');

// ── 2 Bezug je Monat, je Jahr, einmalig ──
const pos = (x, excel) => { const P = projekt(); P.positionen.push(Object.assign({ id: 'neu', block: 'fremd', name: 'Neu', preisMonat: 100, menge: 6 }, x)); return K.rechne(P, { excel: !!excel }).positionen.find((q) => q.id === 'neu').kosten; };
near(summe(pos({})), 100 * 6 * 30, 'je Monat: 30 Monate');
near(pos({ bezug: 'jahr' })[2028], 600, 'je Jahr: Preis × Jahresmenge, nicht das Zwölffache'); near(pos({ bezug: 'jahr' })[2030], 300, 'je Jahr: halbes Jahr anteilig');
near(summe(pos({ bezug: 'einmalig', jahr: 2029 })), 600, 'einmalig'); near(pos({ bezug: 'einmalig', jahr: 2029 })[2029], 600, 'einmalig im genannten Jahr'); near(pos({ bezug: 'einmalig' })[2028], 600, 'einmalig ohne Jahr: erstes Jahr');
near(pos({ bezug: 'einmalig', jahr: 2030, inflation: true })[2030], 600 * 1.02 * 1.02, 'einmalig mit Inflation');
const PX = projekt(); PX.positionen.push({ id: 'neu', block: 'fremd', preisMonat: 1, bezug: 'einmalig', jahr: 2040 }); ok(K.rechne(PX).gesperrt, 'Jahr außerhalb der Laufzeit gesperrt');
const vorlauf = (x) => { const P = projekt(); P.implementierung = { monate: 6 }; P.positionen = [Object.assign({ id: 'op', block: 'opex', name: 'Op', preisMonat: 1200, menge: 1 }, x)]; P.verteilung = {}; const i = K.rechne(P).implementierung[0]; return i ? i.gesamt : 0; };
near(vorlauf({}), 7200, 'Vorlauf je Monat'); near(vorlauf({ bezug: 'jahr' }), 600, 'Vorlauf je Jahr anteilig'); near(vorlauf({ bezug: 'einmalig' }), 0, 'einmalig ohne Vorlauf');

// ── 3 Umlagen vom angebotenen Umsatz, EBITA ohne Risikoabzug, Gross Profit ──
const R = K.rechne(projekt()), U = R.ueberleitung, L = R.laufzeitumsatz;
near(U.hv, L.angebot * 0.05, 'HV 5 % vom Angebot', 1e-3); near(U.bu, L.angebot * 0.025, 'BU 2,5 % vom Angebot', 1e-3); near(U.nl, L.angebot * 0.02, 'NL 2 % vom Angebot', 1e-3);
near(U.ebita, L.angebot * 0.905 - U.selbstkosten, 'EBITA = Umsatz − Selbstkosten − Umlagen', 1e-3);
near(U.grossProfit, U.ebita + U.hv + U.bu, 'GP = EBITA + HV + BU'); near(U.grossProfit, L.angebot - U.selbstkosten - U.nl, 'GP = Umsatz − Selbstkosten − NL', 1e-3);
near(U.gpMarge, U.grossProfit / L.angebot, 'GP-Marge vom Angebotsumsatz'); near(U.gpMargeWalkaway, U.grossProfitWalkaway / L.walkaway, 'GP-Marge im Walkaway');
near(summe(Object.fromEntries(R.jahre.map((j) => [j, U.margeJahr[j].grossProfit]))), U.grossProfit, 'GP je Jahr ergibt GP der Laufzeit', 1e-3);
near(R.oto.angebot.gpMarge, U.gpMarge, 'OtO nennt dieselbe GP-Marge', 1e-9);
// Preis von Hand: Umlagen folgen dem Umsatz
const hand = (f, extra) => { const P = Object.assign(projekt(), extra); const p = P.preise[0]; p.preisVonHand = R.kostentraeger[0].preis * f; p.begruendung = 'Wettbewerb'; return K.rechne(P); };
const H = hand(0.9), dU = L.angebot - H.laufzeitumsatz.angebot;
near(U.umlagen - H.ueberleitung.umlagen, dU * 0.095, 'Nachlass senkt die Umlagen mit', 1e-3); near(U.ebita - H.ueberleitung.ebita, dU * 0.905, 'Nachlass trifft das EBITA ohne die Umlagen', 1e-3);

// ── 4 Freigabe ──
near(U.risikoQuote, U.risiko / L.angebot, 'Risikoanteil am Umsatz');
const HZ = hand(0.97, { zielmarge: 0.08 });
near(HZ.ueberleitung.zielWirksam, 0.08 + HZ.ueberleitung.risikoQuote, 'Zielmarge + Risikoanteil');
ok(HZ.ueberleitung.freigabe.stufe === (HZ.ueberleitung.marge >= HZ.ueberleitung.zielWirksam ? 'vertriebsleitung' : 'geschaeftsfuehrung'), 'Stufe folgt der wirksamen Zielmarge');
const gp = (min) => K.rechne(Object.assign(projekt(), { gpMindest: min })).ueberleitung;
ok(gp(U.gpMargeWalkaway - 0.001).freigabe.stufe === 'regulaer', 'Walkaway über dem Mindestwert: regulär');
ok(gp(U.gpMargeWalkaway + 0.001).freigabe.stufe === 'geschaeftsfuehrung' && /GP-Marge unter dem Mindestwert/.test(gp(U.gpMargeWalkaway + 0.001).freigabe.grund), 'Walkaway darunter: Geschäftsführung');
ok(!K.rechne(Object.assign(projekt(), { gpMindest: 0.9 }), { excel: true }).ueberleitung.gpUnterschritten, 'Excel-Modus prüft die GP-Marge nicht');

// ── 5 Saisonprofil auf Werten aus dem Prozesszeitentool ──
const sais = (auch) => { const P = projekt(); P.preise[0].saison = [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 3];
  P.personal[1] = Object.assign(P.personal[1], { bedarf: 'pzt', fteBrutto: { 2028: 3, 2029: 3, 2030: 3 }, pzt: 'f1' }); if (auch) P.spitze = { auchPzt: true }; return K.rechne(P); };
const s0 = sais(false), s1 = sais(true), st = (Q) => Q.spitze.je.find((e) => e.id === 'p-stapler').kosten;
near(st(s0), 0, 'Übernahme: keine zweite Spitze'); ok(st(s1) > 0, 'auf Wunsch wirkt das Profil');
ok(s0.spitze.je.find((e) => e.id === 'p-lager').kosten > 0, 'eigene Eingaben behalten ihre Spitze');
ok(s0.hinweise.some((h) => /Saisonprofil wirkt nicht auf .*Stapler/.test(h)) && s1.hinweise.some((h) => /zählt die Spitze doppelt/.test(h)), 'beide Fälle gemeldet');

// ── 6 Projektakte nimmt die neuen Felder an ──
const PS = projekt(); PS.gpMindest = 0.1; PS.spitze = { auchPzt: true }; Object.assign(PS.capex[0], { nutzungsdauer: 72, verwertung: 'weiter' }); delete PS.capex[0].bisJahr; Object.assign(PS.positionen[0], { bezug: 'einmalig', jahr: 2028 });
const sp = S.pruefe(PS); ok(!sp.fehler.length && !(sp.hinweise || []).some((h) => /gpMindest|nutzungsdauer|verwertung|bezug|auchPzt|bisJahr/.test(h)), 'Schema: ' + JSON.stringify(sp).slice(0, 300));

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Ergebnisrechnung: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
