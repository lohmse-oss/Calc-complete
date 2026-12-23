/* Offene Punkte der Kalkulation, Block 5 (ENTSCHEIDUNGEN Nr. 68 bis 75): Aufteilung einmaliger Kosten, Kosten am Vertragsende, Umlaufvermögen,
 * Plan-GuV, Lohnkostenmonitor, Zielvorgaben, NL-Vorschlag, gleiche Verteilung und Planungsannahmen. Aufruf: node test/block5c-test.js */
'use strict';
const K = require('../src/kalk-kern.js'), G = require('../src/plan-guv.js'), Z = require('../src/ziele.js'), AN = require('../src/annahmen.js'), SC = require('../src/schema.js'), A = require('./fall-a.js');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
function nah(a, b, t, d) { ok(Math.abs(a - b) <= (d || 0.01), t + ' (' + a + ' / ' + b + ')'); }
const lz = (R, je) => R.jahre.reduce((s, j) => s + (je[j] || 0), 0);

// ── Einmalige Kosten: Einmalpreis und Umlage (Nr. 71) ──
{
  const P = A.projekt(), voll = K.rechne(P), betrag = lz(voll, voll.implementierung[0].kosten);
  P.implementierung.verrechnung = 'kombination'; P.implementierung.einmalAnteil = 0.4; P.verteilung.implementierung = { fix: 1, anteile: { pb1: 1 } };
  const R = K.rechne(P), t = {}; R.implementierung.forEach((x) => { t[x.id] = lz(R, x.kosten); });
  nah(t['implementierung-einmal'], betrag * 0.4, '40 % als Einmalpreis'); nah(t.implementierung, betrag * 0.6, '60 % in den laufenden Preisen');
  nah(R.ueberleitung.selbstkosten, voll.ueberleitung.selbstkosten, 'Aufteilung ändert die Selbstkosten nicht');
  const auto = R.kostentraeger.find((p) => p.auto); nah(auto.selbstkosten.jeEinheit, betrag * 0.4, 'Einmalpreis trägt nur seinen Anteil');
  const D = G.deckung(P, R); nah(D.betrag, betrag * 0.6, 'Deckung kennt den umgelegten Betrag'); nah(D.stufen[1].unterdeckung, betrag * 0.6 * 0.2, '80 % der Menge: 20 % fehlen');
  P.preise[0].mindestmengen = {}; R.jahre.forEach((j) => { P.preise[0].mindestmengen[j] = R.kostentraeger[0].mengen[j] / 2; });
  nah(G.deckung(P, K.rechne(P)).mindestmenge, betrag * 0.6 * 0.5, 'halbe Mindestmenge: die Hälfte fehlt', 1);
  delete P.implementierung.einmalAnteil; ok(K.rechne(P).gesperrt || K.pruefe(P).fehler.length > 0 || K.pruefe(P).hinweise.length > 0, 'Kombination ohne Anteil fällt auf');
}
// ── Kosten am Vertragsende ──
{
  const P = A.projekt(); P.implementierung.abschluss = { posten: [{ name: 'Rückbau', kosten: 50000 }] };
  const R = K.rechne(P), x = R.implementierung.find((q) => q.id === 'abschluss'), js = R.jahre, letztes = js[js.length - 1];
  ok(x && x.kosten[letztes] === 50000 && js.slice(0, -1).every((j) => !x.kosten[j]), 'Kosten am Vertragsende im letzten Jahr');
  const p = R.kostentraeger.find((q) => q.id === 'abschluss'); ok(p && p.mengen[letztes] === 1 && !p.mengen[js[0]], 'Einmalpreis im letzten Jahr');
  ok(SC.pruefe(P).fehler.length === 0, 'schemakonform');
  P.implementierung.abschluss.verrechnung = 'umlage'; P.verteilung.abschluss = { fix: 1, anteile: { pb1: 0.5, pb2: 0.5 } };
  const U = K.rechne(P); ok(!U.kostentraeger.some((q) => q.id === 'abschluss') && U.ueberleitung.zeilen.every((z) => z.art === 'rundung'), 'als Umlage in den laufenden Preisen, kein eigener Preis');
}
// ── Umlaufvermögen (Nr. 73) ──
{
  const P = A.projekt(); P.kapital = { zins: 0.06, umlauf: { zahlungsziel: 60 } };
  const O = A.projekt(); O.kapital = { zins: 0.06 };
  const R = K.rechne(P), R0 = K.rechne(O);
  nah(R.laufzeitumsatz.angebot, R0.laufzeitumsatz.angebot, 'ohne „in die Preise“ bleiben die Preise'); ok(R0.umlauf === null, 'ohne Zahlungsziel keine Rechnung');
  // Geschlossene Probe: gleichmäßiger Monatsumsatz, zwei Monate offen
  const js = R.jahre, j = js[1], uJ = R.ueberleitung.margeJahr[j].umsatz; nah(R.umlauf.jahr[j].forderungen, uJ / 12 * 2, 'Forderungen = zwei Monatsumsätze', uJ / 12 * 0.1);
  nah(R.umlauf.jahr[j].zinsen, R.umlauf.jahr[j].gebunden * 0.06, 'Zinsen = gebundenes Kapital × Zins', 1);
  P.kapital.umlauf.imPreis = true; const M = K.rechne(P); nah(lz(M, M.kapitalbindung[0].kosten), M.umlauf.zinsen, 'Zinsen im Preis entsprechen der Rechnung', 1);
  ok(M.laufzeitumsatz.angebot > R.laufzeitumsatz.angebot, 'Preise steigen'); ok(G.guv(P, M).kontrollen.every((k) => k.ok), 'GuV-Kontrollen mit Umlaufvermögen');
  P.kapital.umlauf.lieferantenziel = 60; ok(K.rechne(P).umlauf.zinsen < M.umlauf.zinsen, 'Lieferantenziel entlastet');
}
// ── Plan-GuV (Nr. 75) ──
{
  const P = A.projekt(), R = K.rechne(P), g = G.guv(P, R), z = {}; g.zeilen.forEach((x) => { z[x.id] = x; });
  ok(g.kontrollen.length === 4 && g.kontrollen.every((k) => k.ok), 'vier Kontrollen stimmen');
  nah(z.umsatz.summe, R.laufzeitumsatz.angebot, 'Umsatz = Laufzeitumsatz'); nah(z.ebita.summe, R.ueberleitung.ebita, 'EBITA = Überleitung');
  R.jahre.forEach((j) => nah(z.gp.je[j], z.ebita.je[j] - z.hv.je[j] - z.bu.je[j], 'GP = EBITA + HV + BU ' + j));
  const kaputt = JSON.parse(JSON.stringify(R)); kaputt.positionen.push(kaputt.positionen[0]); ok(!G.guv(P, kaputt).kontrollen[0].ok, 'doppelte Position fällt auf');
  const fremd = JSON.parse(JSON.stringify(R)); fremd.positionen[0].typ = 'neu'; ok(!G.guv(P, fremd).kontrollen[0].ok, 'nicht zugeordnete Position fällt auf');
  P.preise[0].preisVonHand = 10; P.preise[0].begruendung = 'Test'; ok(G.guv(P, K.rechne(P)).kontrollen.every((k) => k.ok), 'Kontrollen mit Preis von Hand');
}
// ── Lohnkostenmonitor (Nr. 74) ──
[A.projekt(), require('./fall-b.js').projekt ? require('./fall-b.js').projekt() : A.projekt()].forEach((P, i) => {
  const R = K.rechne(P); if (R.gesperrt) { ok(false, 'Fall ' + i + ' gesperrt'); return; }
  R.personal.forEach((x) => {
    const L = G.lohnkosten(P, R, x.id), teile = ['tarif', 'zulage', 'schicht', 'praemien', 'abwesenheit', 'sv', 'neben', 'satz', 'zuschlag', 'spitze'], auf = ['nl', 'bu', 'hv', 'risiko', 'gewinn'];
    R.jahre.forEach((j) => {
      const s = L.je[j].stufen, sum = (a) => a.reduce((t, k) => t + (s[k] || 0), 0);
      nah(sum(teile), x.kosten[j], x.id + ' ' + j + ': Stufen ergeben die Selbstkosten'); nah(s.selbstkosten + sum(auf), x.preis[j].umsatzOhneV, x.id + ' ' + j + ': Aufschläge ergeben den Satz ohne Verhandlung');
      ok(!s.spitze || !!P.spitze || Math.abs(s.spitze) < 0.01, x.id + ' ' + j + ': kein ungeklärter Rest (' + s.spitze + ')');
      if (x.typ === 'personal' && x.jahre[j].agLohnStunde) nah(L.je[j].stunden, x.jahre[j].prodStunden * x.jahre[j].fteBrutto * R.monate[j] / 12, x.id + ' ' + j + ': Einsatzstunden', 0.5);
    });
    const std = G.lohnSicht(L, { jahr: 'lz', einheit: 'stunde' }), ant = G.lohnSicht(L, { jahr: 'lz', einheit: 'anteil' }), v = (S, id) => S.zeilen.find((q) => q.id === id);
    if (std.stunden) nah(v(std, 'verkauf').wert * std.stunden, lz(R, Object.fromEntries(R.jahre.map((j) => [j, x.preis[j].umsatzMitV]))), x.id + ': Laufzeitmittel × Stunden = Umsatz');
    nah(v(ant, 'verkauf').wert, 1, x.id + ': Verkaufssatz = 100 %', 1e-9);
  });
});
// ── Zielvorgaben (Nr. 70) ──
{
  const P = A.projekt(), R = K.rechne(P), u = R.laufzeitumsatz.angebot, p0 = R.kostentraeger[0];
  P.zielvorgaben = [{ id: 'a', art: 'budget', wert: u * 0.9, herkunft: 'kunde' }];
  ok(SC.pruefe(P).fehler.length === 0, 'Zielvorgaben schemakonform');
  const D = Z.ziele(P, R).gesamt; nah(D.luecke, -0.1 * u, 'Budget: Lücke im Umsatz', 0.5); ok(D.lueckeEbita > D.luecke && D.lueckeEbita > D.lueckeGp && D.lueckeGp > D.luecke, 'Umlagen sinken mit: Lücke EBITA kleiner als Lücke Umsatz');
  // Gegenprobe über den Kern: der Zielpreis als Preis von Hand ergibt dieselbe EBITA-Lücke
  const O = A.projekt(), ziel = p0.preis - 1; O.zielvorgaben = [{ id: 'b', art: 'einzelpreis', preisbaustein: p0.id, wert: ziel }];
  const E = Z.ziele(O, R).gesamt, H = A.projekt(); H.preise[0].preisVonHand = ziel; H.preise[0].begruendung = 'Ziel'; const RH = K.rechne(H);
  nah(RH.ueberleitung.ebita - R.ueberleitung.ebita, E.lueckeEbita, 'Einzelpreis: EBITA-Lücke wie im Kern', 1); nah(RH.ueberleitung.grossProfit - R.ueberleitung.grossProfit, E.lueckeGp, 'GP-Lücke wie im Kern', 1);
  ok(K.rechne(O).laufzeitumsatz.angebot === u, 'Zielvorgabe ändert keinen Preis');
  O.zielvorgaben = [{ id: 'c', art: 'obergrenze', preisbaustein: p0.id, wert: p0.preis + 1 }]; ok(Math.abs(Z.ziele(O, R).gesamt.luecke) < 1e-6, 'Obergrenze über dem Preis: keine Lücke');
  O.zielvorgaben = [{ id: 'c', art: 'obergrenze', preisbaustein: p0.id, wert: ziel }, { id: 'd', art: 'budget', wert: u * 0.9 }]; nah(Z.ziele(O, R).gesamt.umsatz, u * 0.9, 'Obergrenze und Budget zusammen treffen das Budget', 0.5);
}
// ── NL-Umlage (Nr. 72), gleiche Verteilung ──
{
  const P = A.projekt(), R = K.rechne(P); P.nlVorschlag = { managementkosten: 500000, umsatz: 10000000 };
  const oh = R.overhead.reduce((s, x) => s + lz(R, x.kosten), 0) / (R.laufzeitMonate / 12), D = Z.nlVorschlag(P, R);
  nah(D.satz, (500000 - oh) / 1e7, 'Vorschlag nach E10', 1e-4); P.nlVorschlag.overhead = 600000; ok(Z.nlVorschlag(P, R).satz === 0, 'nicht unter null'); delete P.nlVorschlag.umsatz; ok(Z.nlVorschlag(P, R).satz === null, 'ohne Umsatz kein Vorschlag');
  ok(Z.gleichverteilt(P, R).some((x) => x.id === 'mi-halle'), 'gleich verteilte Miete gemeldet');
  P.verteilung['mi-halle'].anteile = { pb1: 0.7, pb2: 0.3 }; ok(!Z.gleichverteilt(P, R).some((x) => x.id === 'mi-halle'), 'ungleiche Anteile nicht');
}
// ── Planungsannahmen (Nr. 69) ──
{
  const P = A.projekt(), o = () => AN.offene(P).map((a) => a.id);
  P.kalender.krankheit = 15; ok(o().indexOf('krankheit') >= 0, 'Startwert Krankheit offen');
  P.annahmen = { krankheit: { wert: 15, von: 'A', herkunft: 'Kasse', datum: '2026-12-23' } }; ok(o().indexOf('krankheit') < 0, 'bestätigt');
  P.kalender.krankheit = 14; ok(o().indexOf('krankheit') < 0, 'eigener Wert ist keine Annahme'); P.annahmen.krankheit.wert = 14; P.kalender.krankheit = 15; ok(o().indexOf('krankheit') >= 0, 'Bestätigung gilt nur für ihren Wert');
  ok(SC.pruefe(P).fehler.length === 0, 'Annahmen schemakonform');
}
// ── Herkunft der Fremdpersonalstunden (KALK-16) und Vermerk der Planung (Nr. 68) ──
{
  const P = A.projekt(), j = K.rechne(P).jahre; P.personal.push({ id: 'p-f', name: 'Leihe', herkunft: 'fremd', stundensatz: 30, stunden: Object.fromEntries(j.map((x) => [x, 100])) }); P.verteilung['p-f'] = { anteile: { pb1: 1 } };
  const x = K.rechne(P).personal.find((q) => q.id === 'p-f'); ok(x && x.quelleStunden === 'hand', 'Handeingabe heißt nicht „prozesszeitentool“ (' + (x && x.quelleStunden) + ')');
}
console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Block 5c: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
