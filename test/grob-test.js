/* Grobkalkulation aus Fläche, Mengen und Richtwerten (U7 b, ENTSCHEIDUNGEN Nr. 40): Richtwerttabelle gegen ihre Quellen,
   erzeugte Projektakte gegen Schema und Kern. Abgleich der Katalogzeiten mit dem PCF-Katalog: tools/pcf-abgleich.js.
   Aufruf: node test/grob-test.js */
const K = require('../src/kalk-kern.js'), SC = require('../src/schema.js'), G = require('../src/grobkalkulation.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => ok(typeof ist === 'number' && Math.abs(ist - soll) <= (tol || 1e-9) * Math.max(1, Math.abs(soll)), label + ' (ist ' + ist + ', soll ' + soll + ')');
const sum = (o) => Object.keys(o).reduce((s, k) => s + o[k], 0);
const P_ = (id) => G.PROZESSE.find((p) => p.id === id);

// ── Leistungswerte: Summe der Katalogzeiten mit Häufigkeit je Einheit ──
{
  const soll = { we: 4.75, einlagerung: 2.82, kommission: 1.00, bereitstellung: 5.15, verladung: 2.83, verpackung: 3.57 };
  Object.keys(soll).forEach((id) => near(Math.round(G.minuten(P_(id)).minuten * 100) / 100, soll[id], 'Minuten ' + id));
  near(G.minuten(P_('kommission')).minuten, (38 + 141 / 10 + 152 / 20) / 60, 'Kommissionierung: Auftrag auf 10 Positionen, Nachschub auf 20 Picks', 1e-6);
  // Wareneingang: 13 Schritte je LKW (504 s) ÷ 33 LE + 10 Schritte je LE (270 s)
  near(G.minuten(P_('we')).minuten, (504 / 33 + 270) / 60, 'Wareneingang: LKW-Schritte auf 33 LE umgelegt', 1e-6);
  near(G.minuten(P_('we'), { leJeLkw: 20 }).minuten, (504 / 20 + 270) / 60, 'Annahme LE je LKW übersteuerbar', 1e-6);
  ok(G.PROZESSE.every((p) => p.schritte.every((s) => /^TA-(IN|WH|OB)-\d\d-\d\d$/.test(s[0]) && s[1] > 0 && ['e', 'lkw', 'auftrag', 'nachschub'].indexOf(s[2]) >= 0)), 'Schritte: Kennung, Sekunden, Häufigkeit');
  const ids = [].concat(...G.PROZESSE.map((p) => p.schritte.map((s) => p.id + s[0])));
  ok(new Set(ids).size === ids.length, 'Schritte je Prozess eindeutig');
  const T = G.tabelle();
  ok(T.length === G.PROZESSE.length + Object.keys(G.ANNAHMEN).length + Object.keys(G.WERTE).length + 1 && T.every((z) => z.name && z.quelle), 'Richtwerttabelle: jede Zeile mit Name und Quelle');
}

// ── Übrige Richtwerte gegen Fall C (anonymisiert) ──
{
  const d = require('./daten/fall-c-projekt.json'), C = d.projekt || d, R = K.rechne(C), j = 2029, W = G.WERTE;
  let brutto = 0;
  R.personal.forEach((p) => { const z = p.jahre[j]; if (z && p.herkunft !== 'fremd' && typeof z.fteBrutto === 'number') brutto += z.fteBrutto; });
  const oh = R.overhead.reduce((s, o) => s + o.ressource[j], 0);
  near(Math.round(brutto / oh * 10) / 10, W.overheadJe.wert, 'Overhead: Brutto-FTE je Overhead-FTE');
  const verbr = R.positionen.filter((x) => C.positionen.some((y) => y.id === x.id && y.block === 'opex' && y.art !== 'leasing')).reduce((s, x) => s + x.kosten[j], 0);
  near(Math.round(verbr / brutto / 12), W.sachkosten.wert, 'Sachkosten je Brutto-FTE und Monat');
  const t0 = (lg) => C.lohn.tarif[lg][Object.keys(C.lohn.tarif[lg])[0]];
  near(Math.round(t0(4) * 100) / 100, W.tarifLager.wert, 'Tarif Lohngruppe 4');
  near(Math.round(t0(6) * 100) / 100, W.tarifStapler.wert, 'Tarif Lohngruppe 6');
  near(C.lohn.svAG, W.svAG.wert, 'SV Arbeitgeber', 1e-9); near(C.lohn.praemien, W.praemien.wert, 'Prämien');
  near(C.lohn.lohnnebengemeinkosten, W.lohnnebengemeinkosten.wert, 'Lohnnebengemeinkosten'); near(C.lohn.steigerungStandard, W.steigerung.wert, 'Steigerung');
  ok(C.overhead.some((o) => o.jahresgehalt === W.overheadGehalt.wert), 'Jahresgehalt Overhead');
  ok(C.positionen.some((x) => x.art === 'leasing' && x.preisMonat === W.staplerLeasing.wert), 'Leasing: größte Position');
  near(C.kalender.feiertage[j], W.feiertage.wert, 'Feiertage');
}

// ── Erzeugte Projektakte ──
const E = { name: 'Probe', kunde: 'P1', sop: '2027-01-01', eop: '2029-12-31', zielmarge: 0.08, flaeche: 5000, miete: 6.5, nebenkosten: 1.2, schichten: 2,
  mengen: { we: 40000, einlagerung: 40000, kommission: 300000, bereitstellung: 30000, verladung: 30000 } };
{
  const { projekt: P, hinweise } = G.erzeuge(E), pr = SC.pruefe(P), R = K.rechne(P), js = R.jahre;
  ok(pr.ok, 'Schema: ' + (pr.fehler || []).join('; '));
  ok(!R.gesperrt, 'Kern rechnet: ' + (R.fehler || []).join('; '));
  ok(hinweise.length === 0, 'keine Hinweise bei vollständiger Eingabe: ' + hinweise.join('; '));
  ok(P.zielmarge === 0.08 && P.kopf.name === 'Probe' && P.kopf.kunde === 'P1', 'Kopfdaten und Zielmarge');
  ok(P.preise.map((p) => p.id).join() === 'pb-we,pb-einlagerung,pb-kommission,pb-bereitstellung,pb-verladung', 'ein Preisbaustein je Prozess mit Menge, ohne Versandverpackung');
  ok(P.preise.every((p) => js.every((j) => p.mengen[j] === E.mengen[p.id.slice(3)])), 'Mengen je Jahr');
  ok(P.personal.map((p) => p.id + p.lg).join() === 'p-lager4,p-stapler6', 'Personal Lager LG 4 und Stapler LG 6');
  ok(['p-lager', 'p-stapler', 'oh-grob', 'op-stapler', 'op-sachkosten'].every((id) => [].concat(P.personal, P.overhead, P.positionen).find((x) => x.id === id).richtwert), 'erzeugte Einträge tragen das Kennzeichen Richtwert');
  ok(['mi-halle', 'mi-nebenkosten'].every((id) => { const x = P.positionen.find((y) => y.id === id); return x && !x.richtwert && x.menge === 5000; }), 'Miete und Nebenkosten: Eingaben, kein Richtwert');
  ok(P.kalender.feiertage === 10 && P.grob.feiertage === 10 && P.grob.stand === G.STAND && P.grob.schichten === 2, 'Kalender und Vermerk der Grobkalkulation');
  // Stunden: Kosten ÷ Arbeitgeberlohn je Stunde = Stunden aus Menge × Minuten (Jahre ohne Anlauf)
  const teiler = 1 - G.WERTE.verteilzeit.wert;
  ['lager', 'stapler'].forEach((f) => {
    const r = R.personal.find((x) => x.id === 'p-' + f), j = js[1];
    const h = G.PROZESSE.filter((p) => p.funktion === f && E.mengen[p.id]).reduce((s, p) => s + E.mengen[p.id] * G.minuten(p).minuten / 60 / teiler, 0);
    near(r.kosten[j] / r.jahre[j].agLohnStunde, h, 'Stunden ' + f + ' ' + j, 1e-6);
  });
  // Verteilung: Anteile je Eintrag summieren genau auf 1
  Object.keys(P.verteilung).forEach((id) => near(sum(P.verteilung[id].anteile), 1, 'Anteile ' + id, 1e-12));
  ok(P.verteilung['p-lager'].fix === 0 && P.verteilung['oh-grob'].fix === 1, 'Personal variabel, Overhead fix');
  ok(Object.keys(P.verteilung['op-stapler'].anteile).every((k) => P_(k.slice(3)).funktion === 'stapler'), 'Stapler nur auf Staplerprozesse');
  // Stapler: ein Gerät je gleichzeitig eingesetzter Fahrkraft
  ok(js.every((j) => P.positionen.find((x) => x.id === 'op-stapler').menge[j] === Math.ceil(P.personal[1].fteNetto[j] / 2 - 1e-9)), 'Stapler je Schicht aufgerundet');
  // Overhead nach Fall C
  const brutto = (j) => R.personal.reduce((s, p) => s + (p.jahre[j].fteBrutto || 0), 0);
  ok(R.personal.every((p) => js.every((j) => typeof p.jahre[j].fteBrutto === 'number')), 'Kern rechnet Brutto-FTE');
  near(P.overhead[0].fte[js[1]] * G.WERTE.overheadJe.wert, brutto(js[1]), 'Overhead-FTE aus Brutto-FTE (Jahr ohne Anlauf)', 1e-5);
  // Vermerk
  const a = G.anteil(P, R);
  ok(a && a.anteil > 0.3 && a.anteil < 0.8 && a.eintraege.length === 5, 'Anteil aus Richtwerten ' + (a && a.anteil));
  near(a.gesamt, R.jahre.reduce((s, j) => s + ['personal', 'overhead', 'positionen', 'capex'].reduce((t, l) => t + R[l].reduce((u, x) => u + (x.kosten[j] || 0), 0), 0), 0), 'Anteil: Gesamtkosten', 1e-9);
  const P2 = JSON.parse(JSON.stringify(P)); [].concat(P2.personal, P2.overhead, P2.positionen).forEach((x) => { delete x.richtwert; });
  ok(G.anteil(P2, K.rechne(P2)).anteil === 0, 'bestätigt: Anteil 0');
  ok(G.anteil(P, { gesperrt: true }) === null, 'gesperrt: kein Anteil');
}

// ── Teiljahre, Mengen je Jahr, Schichten, fehlende Angaben ──
{
  const { projekt: P } = G.erzeuge(Object.assign({}, E, { sop: '2027-07-01', eop: '2028-06-30' })), R = K.rechne(P);
  ok(!R.gesperrt && R.jahre.join() === '2027,2028', 'Teiljahre rechnen');
  ok(P.preise.find((p) => p.id === 'pb-we').mengen[2027] === 20000, 'Jahresmenge im Teiljahr anteilig');
  const Q = G.erzeuge(Object.assign({}, E, { mengen: { kommission: { 2027: 100000, 2028: 200000, 2029: 0 } } })).projekt;
  ok(Q.preise.length === 1 && Q.preise[0].mengen[2028] === 200000 && Q.personal.length === 1 && !Q.positionen.some((x) => x.id === 'op-stapler'), 'Mengen je Jahr; ohne Staplerprozess kein Stapler');
  ok(!K.rechne(Q).gesperrt, 'nur Lager rechnet');
  [1, 2, 3].forEach((s) => {
    const X = G.erzeuge(Object.assign({}, E, { schichten: s })).projekt, R3 = K.rechne(X), bel = X.schichtmodelle[0].belegung;
    const h = bel.reduce((t, d) => t + d.reduce((u, v) => u + v, 0), 0);
    ok(h === 40 * s && !R3.gesperrt, s + ' Schicht(en): ' + h + ' Stunden je Woche');
  });
  const X3 = G.erzeuge(Object.assign({}, E, { schichten: 3 })).projekt.schichtmodelle[0].belegung;
  ok(X3[0].slice(0, 6).every((v) => v === 0) && X3[5].slice(0, 6).every((v) => v === 1) && X3[5].slice(6).every((v) => v === 0) && X3[6].every((v) => v === 0), 'Nacht: Montag früh frei, Samstag 0–6 Uhr belegt');
  const leer = G.erzeuge({});
  ok(SC.pruefe(leer.projekt).ok && !K.rechne(leer.projekt).gesperrt, 'ohne Eingaben: gültige leere Akte');
  ok(leer.hinweise.some((t) => /Keine Mengen/.test(t)) && leer.hinweise.some((t) => /Keine Fläche/.test(t)), 'Hinweise ohne Mengen und Fläche');
  ok(G.erzeuge(Object.assign({}, E, { miete: 0 })).hinweise.some((t) => /Miete fehlt/.test(t)), 'Hinweis ohne Miete');
  ok(G.erzeuge(Object.assign({}, E, { eop: '2020-01-01' })).projekt.zeitraum.eop === '2029-12-31', 'Ende vor Start: Vorgabe');
  ok(G.erzeuge(Object.assign({}, E, { mengen: { we: -5, kommission: 'x' } })).projekt.preise.length === 0, 'negative und ungültige Mengen entfallen');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Grobkalkulation: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
