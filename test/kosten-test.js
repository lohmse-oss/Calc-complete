/* Berechnungsarten, Fremdpersonal, indirektes Personal, Maßnahmen, Indizes, Beiträge, Werteregister (ENTSCHEIDUNGEN Nr. 80 bis 86).
 * Sollwerte von Hand gerechnet. Aufruf: node test/kosten-test.js */
'use strict';
const K = require('../src/kalk-kern.js'), KZ = require('../src/kosten-zusatz.js'), WR = require('../src/werteregister.js'), GV = require('../src/plan-guv.js'), RK = require('../src/risiko.js'), SC = require('../src/schema.js'), A = require('./fall-a.js');
let n = 0, fails = 0;
function ok(b, t) { n++; if (!b) { fails++; console.log('FEHLER: ' + t); } }
function nah(a, b, t, d) { ok(typeof a === 'number' && Math.abs(a - b) <= (d || 1e-6), t + ': ' + a + ' statt ' + b); }
const mit = (f) => { const P = A.projekt(); f(P); return P; }, R = (P, o) => { const r = K.rechne(P, o); if (r.gesperrt) throw new Error(r.fehler.join('; ')); return r; };
const pos = (r, id) => [].concat(r.personal, r.overhead, r.positionen, r.massnahmen).find((x) => x.id === id), sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const schemaOk = (P, t) => { const x = SC.pruefe(P); ok(!(x.fehler || []).length, t + ' Schema: ' + JSON.stringify(x.fehler).slice(0, 300)); };
const P0 = A.projekt(), R0 = R(P0);

// ── Berechnungsarten (Nr. 80) ──
{
  const P = mit((x) => { x.positionen.push({ id: 'fo', block: 'opex', art: 'verbrauch', name: 'Folie', bezug: 'leistung', bezugsgroesse: 'pb1', preisMonat: 0.5, menge: 0.2 }, { id: 'st', block: 'opex', name: 'Strom Stapler', bezug: 'nutzung', bezugsgroesse: 'p-stapler', preisMonat: 0.3, menge: 4 },
    { id: 'in', block: 'fremd', name: 'Inventur', bezug: 'ereignis', preisMonat: 5000, menge: { 2028: 1, 2029: 2, 2030: 1 } }, { id: 'pa', block: 'fremd', name: 'Pauschale', bezug: 'pauschal', preisMonat: 30000, menge: 1 });
    x.verteilung.fo = { anteile: { pb1: 1 } }; x.verteilung.st = { anteile: { pb1: 1 } }; x.verteilung.in = { anteile: { pb3: 1 } }; x.verteilung.pa = { anteile: { pb3: 1 } }; });
  schemaOk(P, 'Berechnungsarten'); const r = R(P), fo = pos(r, 'fo'), st = pos(r, 'st'), h = (j) => r.personal[1].jahre[j].fteBrutto * r.personal[1].jahre[j].prodStunden * r.monate[j] / 12;
  nah(fo.kosten[2028], 40000 * 0.2 * 0.5, 'je Einheit'); nah(fo.ressource[2029], 8400, 'Verbrauch'); nah(fo.bezugsmenge[2028].menge, 40000, 'Bezugsmenge');
  nah(st.kosten[2030], h(2030) * 4 * 0.3, 'je Einsatzstunde'); nah(pos(r, 'in').kosten[2030], 5000, 'Ereignis im halben Jahr voll'); nah(sum(pos(r, 'pa').kosten), 30000, 'Pauschale über den Vertrag'); nah(pos(r, 'pa').kosten[2030], 6000, 'nach Monaten');
  nah(r.implementierung[0].gesamt, R0.implementierung[0].gesamt, 'kein Vorlauf vor SOP');
  const s = (f) => R(P, { mengen: { pb1: f } }).szenario.selbstkosten, ohne = (f) => R(mit(() => {}), { mengen: { pb1: f } }).szenario.selbstkosten;
  nah((s(0.5) - ohne(0.5)) - (s(1) - ohne(1)), -0.5 * sum(fo.kosten), 'Verbrauch folgt der Menge', 0.01);
  ok(K.rechne(mit((x) => { x.positionen[0].bezug = 'leistung'; })).fehler.some((t) => /Bezugsgröße fehlt/.test(t)), 'Bezugsgröße nötig');
}
// ── Fremdpersonal (Nr. 81) ──
{
  const A1 = { einsatzdauer: 7.5, pause: 0.25, rundung: 0.5, mindestdauer: 4 };
  let x = KZ.abrechnung(1500, A1, null, 12); nah(x.jeEinsatz, 8, '7,75 h auf 8 h'); nah(x.stunden, 1600, '200 Einsätze'); nah(KZ.abrechnung(300, Object.assign({}, A1, { einsatzdauer: 3 }), null, 12).stunden, 400, 'Mindestbuchung 4 h');
  x = KZ.abrechnung(1000, { mindestJahr: 2400 }, null, 6); nah(x.stunden, 1200, 'Mindestabnahme anteilig'); nah(x.auffuellung, 200, 'Auffüllung');
  nah(KZ.abrechnung(100, { zuschlaege: { nacht: 0.25, sonntag: 0.5 } }, { werktag: 50, werktagNacht: 20, sonntagNacht: 30 }, 12).zuschlagSatz, (20 * 0.25 + 30 * 0.5) / 100, 'höherer Zuschlag gilt');
  ok(KZ.abrechnung(100, {}, null, 12) === null, 'ohne Vereinbarung unverändert');
  const f = { id: 'fp', name: 'Leihkräfte', herkunft: 'fremd', stundensatz: 30, zuschlag: 0.1, stunden: { 2028: 1500, 2029: 1500, 2030: 750 } }, zu = (g) => mit((p) => { p.personal.push(Object.assign({}, f, g)); p.verteilung.fp = { anteile: { pb1: 1 }, treiber: undefined }; delete p.verteilung.fp.treiber; });
  const r0 = pos(R(zu({})), 'fp'), P = zu({ abrechnung: Object.assign({ zuschlaege: { nacht: 0.2 } }, A1), zeitarten: { 2028: { werktag: 750, werktagNacht: 750 } } }), r = R(P), y = pos(r, 'fp'); schemaOk(P, 'Fremdpersonal');
  nah(r0.kosten[2028], 1500 * 33, 'wie bisher'); nah(y.ressource[2028], 1500, 'geplante Stunden bleiben'); nah(y.kosten[2028], 1600 * 33 + 1600 * 30 * 0.1, 'abgerechnet'); nah(y.kosten[2029], 1600 * 33, 'ohne Zeitarten ohne Zuschlag'); ok(y.jahre[2029].abrechnung.ohneZeitarten, 'fehlende Zeitarten gemeldet');
  const L = GV.lohnkosten(P, r, 'fp').je[2028].stufen; nah(L.satz, 1600 * 30, 'Lohnkosten Satz'); nah(L.satz + L.zuschlag + L.spitze, y.kosten[2028], 'Lohnkosten gehen auf', 0.01);
  ok(K.rechne(zu({ abrechnung: { mindestdauer: 4 } })).fehler.some((t) => /Dauer eines Einsatzes/.test(t)), 'Dauer nötig'); nah(pos(R(P, { excel: true }), 'fp').kosten[2028], 1500 * 33, 'Excel-Modus unverändert');
  const Q = zu({ abrechnung: { mindestJahr: 1400 } }); Q.verteilung.fp = { treiber: { pb1: 1 } }; const d = R(Q, { mengen: { pb1: 0.5 } }).szenario.selbstkosten, q = R(zu({}), {}); Q.personal[2].abrechnung = undefined; const e = R(Q, { mengen: { pb1: 0.5 } }).szenario.selbstkosten;
  nah(d - e, 33 * (1400 - 750) * 2 + 33 * (700 - 375), 'Mindestabnahme hält bei halber Menge', 0.5);
}
// ── Indirektes Personal (Nr. 82) ──
{
  const P = mit((x) => { x.overhead[0].zulageFrei = 600; x.overhead[0].vertreten = true; }), r = R(P), z = pos(r, 'oh-tl').jahre[2028], c = r.kalender[2028], b = 55000 * 1.05; schemaOk(P, 'Overhead');
  const v = (c.tage - c.wochenende) / c.anwesenheit; nah(z.jeFte, (b * 1.2386 + 600) * v, 'Zulage ohne Beitrag, Vertretung', 0.01); nah(pos(r, 'oh-dispo').kosten[2028], pos(R0, 'oh-dispo').kosten[2028], 'ohne Vertretung unverändert');
  const Q = mit((x) => { x.verteilung['oh-tl'] = { schluessel: 'stunden', begruendung: 'betreute Stunden' }; x.verteilung['p-lager'] = { anteile: { pb2: 1 } }; x.verteilung['p-stapler'] = { anteile: { pb1: 1 } }; }), q = R(Q), s = q.verteilungSchluessel['oh-tl']; schemaOk(Q, 'Schlüssel');
  const h = (i) => q.personal[i].jahre[2028].fteBrutto; nah(s.summe, 1, 'ganz verteilt'); const f = (i) => q.jahre.reduce((a, j) => a + q.personal[i].jahre[j].fteBrutto * q.personal[i].jahre[j].prodStunden * q.monate[j], 0); ok(h(0) > 0, 'Bedarf'); ok(s.anteile.pb1 > 0.3 && s.anteile.pb1 < 0.4 && Math.abs(s.anteile.pb1 - f(1) / (f(0) + f(1))) < 0.01, 'nach betreuten Stunden: ' + s.anteile.pb1);
}
// ── Maßnahmen (Nr. 83) ──
{
  const m = (L) => mit((x) => { x.massnahmen = L; }), fte = (r, j) => r.personal[0].jahre[j].fteBrutto, b0 = fte(R0, 2028);
  let P = m([{ id: 'm1', name: 'Pickliste', ziel: 'p-lager', wirkung: 0.6, einmalkosten: 12000 }]), r = R(P); schemaOk(P, 'Maßnahmen');
  nah(fte(r, 2028), b0, 'unter einer Stelle sinken keine Kosten'); nah(r.personal[0].jahre[2028].massnahme.rechnerisch, 0.6, 'Wirkung bleibt sichtbar'); nah(pos(r, 'massnahmen').kosten[2028], 12000, 'Einmalkosten'); nah(sum(Object.fromEntries(r.jahre.map((j) => [j, r.gv[j].kosten]))), sum(Object.fromEntries(R0.jahre.map((j) => [j, R0.gv[j].kosten]))) + 12000, 'nur die Einmalkosten kommen dazu', 0.01);
  r = R(m([{ id: 'm1', ziel: 'p-lager', wirkung: 0.6 }, { id: 'm2', ziel: 'p-lager', wirkung: 0.5, beginn: '2028-07-01' }])); nah(fte(r, 2028), b0 - 0.5, 'zusammen eine Stelle ab Juli'); nah(fte(r, 2029), fte(R0, 2029) - 1, 'danach das ganze Jahr'); nah(r.personal[0].kosten[2029] / R0.personal[0].kosten[2029], fte(r, 2029) / fte(R0, 2029), 'Kosten folgen');
  nah(fte(R(m([{ id: 'm1', ziel: 'p-lager', wirkung: 2, imPzt: true }])), 2028), b0, 'in der Planung enthalten: kein zweiter Abzug');
  P = m([{ id: 'm1', ziel: 'p-lager', wirkung: 99 }]); P.verteilung['p-lager'].mindest = 2; nah(fte(R(P), 2028), 2, 'Mindestbesetzung hält');
  ok(K.rechne(m([{ id: 'm1', ziel: 'x', wirkung: 1 }])).fehler.length, 'unbekannte Funktion'); nah(fte(R(m([{ id: 'm1', ziel: 'p-lager', wirkung: 2 }]), { excel: true }), 2028), fte(R(P0, { excel: true }), 2028), 'Excel-Modus unverändert');
  P = m([{ id: 'm1', ziel: 'p-lager', wirkung: 1, einmalkosten: 5000 }]); r = R(P); nah(r.kostentraeger.reduce((s, p) => s + p.selbstkosten.jeEinheit * p.menge, 0), sum(Object.fromEntries(r.jahre.map((j) => [j, r.gv[j].kosten]))), 'alles verteilt', 1);
}
// ── Indizes (Nr. 84) ──
{
  const P = mit((x) => { x.indizes = [{ id: 'l', name: 'Tarifindex', werte: { 2029: 0.05, 2030: 0.04 }, quelle: 'Q', bezugsjahr: 2027 }, { id: 'e', name: 'Energie', werte: 0.1 }]; x.indexZuordnung = { lohn: 'l', overhead: 'e' }; x.positionen[4].index = 'e'; }), r = R(P); schemaOk(P, 'Indizes');
  nah(r.personal[0].jahre[2029].grundlohn / r.personal[0].jahre[2028].grundlohn, 1.05, 'Lohn nach Index'); nah(r.personal[0].jahre[2030].grundlohn / r.personal[0].jahre[2029].grundlohn, 1.04, 'zweites Jahr');
  nah(pos(r, 'oh-dispo').kosten[2029] / pos(r, 'oh-dispo').kosten[2028], 1.1, 'Overhead'); nah(pos(r, 'mi-buero').kosten[2029] / pos(r, 'mi-buero').kosten[2028], 1.1, 'einzelne Position'); nah(pos(r, 'op-strom').kosten[2029], pos(R0, 'op-strom').kosten[2029], 'andere wie bisher');
  ok(JSON.stringify(KZ.reihe({ werte: { 2029: 0.03 } }, [2028, 2029, 2030])) === '{"2028":0.03,"2029":0.03,"2030":0.03}', 'fehlende Jahre wie davor');
  const g = (x) => K.rechne(Object.assign({}, x, { preisregel: 'gleitklausel' })).kostentraeger[0]; const a = g(P), b = g(P0); nah(a.index[2029], K.preisIndex(P0, 'gleitklausel', a.personalanteil, a.festanteil)[2029], 'Preisgleitung bleibt eigene Vereinbarung'); void b;
  P.lohn.steigerung = { 6: 0.01 }; nah(R(P).personal[0].jahre[2029].grundlohn / R(P).personal[0].jahre[2028].grundlohn, 1.01, 'eigene Steigerung geht vor'); delete P.lohn.steigerung;
  P.zeitraum.optionBis = '2032-12-31'; const o = R(P).option; ok(o && !o.fehler, 'Optionszeitraum rechnet');
  const t = RK.parameter(P, {}).params.find((x) => x.id === 'tarif'); if (t) { const c = JSON.parse(JSON.stringify(P)); RK.wende(c, {}, t, 0.01); nah(c.indizes[0].werte[2029], 0.06, 'Risikoparameter wirkt auf den Index'); }
  ok(K.rechne(mit((x) => { x.indexZuordnung = { lohn: 'fehlt' }; })).fehler.length, 'unbekannter Index'); nah(R(P, { excel: true }).personal[0].jahre[2029].grundlohn, R(P0, { excel: true }).personal[0].jahre[2029].grundlohn, 'Excel-Modus unverändert');
}
// ── Beiträge (Nr. 85) ──
{
  const P = mit((x) => { x.lohn.beitraege = { land: 'DE', bestandteile: [{ name: 'A', satz: 0.1, grenzeJahr: 50000 }, { name: 'B', satz: 0.1 }, { name: 'UV', satz: 0.02, aufSteuerfrei: true }] }; }), r = R(P); schemaOk(P, 'Beiträge');
  nah(pos(r, 'oh-tl').jahre[2028].sv, 5000 + 57750 * 0.12, 'Bemessungsgrenze', 0.01); nah(pos(r, 'oh-dispo').jahre[2028].sv, 48000 * 0.22, 'unter der Grenze', 0.01); const Q = mit((x) => { x.lohn.svAG = 0.22; x.lohn.uvAG = 0.02; }); nah(r.personal[0].kosten[2028], R(Q).personal[0].kosten[2028], 'Stundenlohn mit der Summe der Sätze');
  const L = GV.lohnkosten(P, r, 'p-lager').je[2028].stufen; nah(L.spitze, 0, 'Lohnkosten kennen das Regelwerk', 0.01);
}
// ── Werteregister (Nr. 86) ──
{
  const P = A.projekt(), z = (pf, d) => WR.liste(P, d).find((x) => x.pfad === pf).zustand; ok(z('kapital.zins', '2026-12-23') === 'ohne', 'ohne Nachweis');
  WR.weiseNach(P, 'kapital.zins', { quelle: 'Treasury', von: 'A', datum: '2026-01-10', gueltigBis: '' }); ok(z('kapital.zins', '2026-12-23') === 'gueltig', 'gültig'); ok(z('kapital.zins', '2027-01-09') === 'gueltig' && z('kapital.zins', '2027-01-10') === 'faellig', 'nach einem Jahr fällig');
  P.werteregister['kapital.zins'].gueltigBis = '2026-06-30'; ok(z('kapital.zins', '2026-12-23') === 'abgelaufen', 'abgelaufen'); P.kapital.zins = 0.05; ok(z('kapital.zins', '2026-12-23') === 'geaendert', 'Wert geändert');
  const t = WR.auftrag(Object.assign(P, { kopf: { name: 'Geheimprojekt', kunde: 'Musterkunde' } }), '2026-12-23'); ok(!/Geheim|Muster|0[.,]06|saetze|gpMindest/.test(t), 'Auftrag ohne Projektdaten'); ok(/kalender.inflation/.test(t), 'Auftrag nennt die Pfade');
  const a = WR.lies(P, 'Hier: ```json\n[{"pfad":"kalender.inflation","wert":0.021,"quelle":"Amt","stand":"2026-11-01"},{"pfad":"kalender.inflation","wert":2.1,"quelle":"Amt","stand":"2026-11-01"},{"pfad":"lohn.svAG","wert":0.21,"quelle":"","stand":"2026-11-01"},{"pfad":"kopf.name","wert":1,"quelle":"x","stand":"2026-11-01"}]\n```', 'v'); ok(a.vorschlaege.length === 1 && a.fehler.length === 3, 'Antwort geprüft: ' + a.fehler.join('; '));
  P.wertVorschlaege = a.vorschlaege; schemaOk(P, 'Register'); const vor = P.kalender.inflation, u = R(P).laufzeitumsatz.angebot; ok(P.kalender.inflation === vor, 'Vorschlag wirkt nicht'); ok(!WR.gibFrei(P, 'v-1', '', '2026-12-23'), 'Freigabe braucht einen Namen'); ok(WR.gibFrei(P, 'v-1', 'Prüfer', '2026-12-23') && P.kalender.inflation === 0.021, 'nach Freigabe wirksam'); ok(R(P).laufzeitumsatz.angebot !== u, 'und in der Rechnung'); ok(z('kalender.inflation', '2026-12-23') === 'gueltig' && P.wertVorschlaege[0].vorher === vor, 'Nachweis und alter Wert'); ok(WR.lies(P, 'nichts', 'v').fehler.length === 1, 'keine Liste');
}
// Pauschale mit Menge nur in einzelnen Jahren (Nr. 94): der volle Betrag steht in diesen Jahren, nichts entfällt
{
  const fl = (menge, sop) => { const P = { format: 'kalkulation', formatVersion: 1, zeitraum: { sop: sop || '2028-01-01', eop: '2030-12-31' }, kalender: { inflation: 0 }, saetze: { standard: { gewinn: 0.05 } },
    positionen: [{ id: 'a', name: 'A', block: 'fremd', bezug: 'pauschal', preisMonat: 120000, menge }], preise: [{ id: 'p', name: 'P', art: 'stueck', mengen: { 2028: 1, 2029: 1, 2030: 1 } }], verteilung: { a: { anteile: { p: 1 } } } }, r = K.rechne(P); return r.gesperrt ? r : r.positionen[0].kosten; };
  const s = (k) => [2028, 2029, 2030].reduce((a, j) => a + (k[j] || 0), 0);
  let k = fl({ 2028: 1, 2029: 0, 2030: 0 }); ok(Math.abs(k[2028] - 120000) < 1e-6 && Math.abs(s(k) - 120000) < 1e-6, 'Menge nur im ersten Jahr: voller Betrag im ersten Jahr ' + JSON.stringify(k));
  k = fl({ 2028: 0, 2029: 1, 2030: 1 }); ok(!k[2028] && Math.abs(k[2029] - 60000) < 1e-6 && Math.abs(k[2030] - 60000) < 1e-6, 'zwei Jahre: nach Monaten verteilt');
  k = fl(1); ok(Math.abs(k[2028] - 40000) < 1e-6 && Math.abs(s(k) - 120000) < 1e-6, 'Menge in allen Jahren: wie bisher');
  k = fl({ 2028: 1, 2029: 1, 2030: 0 }, '2028-07-01'); ok(Math.abs(k[2028] - 40000) < 1e-6 && Math.abs(k[2029] - 80000) < 1e-6, 'Teiljahr zählt mit seinen Monaten');
  k = fl({ 2028: 0, 2029: 0, 2030: 0 }); ok(s(k) === 0, 'Menge überall 0: keine Kosten');
}
console.log('kosten-test: ' + (n - fails) + '/' + n + ' bestanden'); process.exit(fails ? 1 : 0);
