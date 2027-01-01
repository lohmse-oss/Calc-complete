/* Risiko bei festem Angebot (src/risiko.js) und die Monte-Carlo-Simulation darauf: Vorschlag symmetrisch um den Plan, Spannen der
   Projektakte, Bewertung mit Vertragsmechanik (Gleitklausel, Mengenbänder, Mindestmengen), Ereignisse, Tornado, Kipppunkte,
   Korrelation und Urteil zum Risikosatz nur mit Spannen aus der Nachkalkulation. Grundlage ist Referenzfall A.
   Aufruf: node test/risiko-test.js */
const K = require('../src/kalk-kern.js');
const RS = require('../src/risiko.js');
const MC = require('../src/monte-carlo.js');
const S = require('../src/schema.js');
const { projekt } = require('./fall-a.js');
let fails = 0, n = 0;
const near = (ist, soll, label, tol) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-6 * Math.max(1, Math.abs(soll)) : tol);
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const J = [2028, 2029, 2030];
const summe = (a) => a.reduce((s, x) => s + x, 0);
function fallA(f) { const P = projekt(); P.preise[2].art = 'monat'; P.zielmarge = 0.08; if (f) f(P); return P; }
const basiswerte = (ps) => ps.map((p) => p.basis);
// ein Lauf mit einzelnen Parameterwerten { id: wert }, alle anderen auf dem Planwert
function laufMit(P, werte, an) {
  const B = RS.basis(P), ps = RS.parameter(P).params;
  return RS.lauf(B, ps, ps.map((p) => (p.id in (werte || {}) ? werte[p.id] : p.basis)), an || []);
}

// ── 1 Vorschlag: Spannen symmetrisch um den Planwert ──
const PA = fallA(), vor = RS.parameterVorschlag(PA);
ok(vor.every((p) => Math.abs((p.hi - p.basis) - (p.basis - p.lo)) < 1e-12 && p.modus === p.basis && p.quelle === 'vorschlag' && !RS.schief(p)),
  'Vorschlag: jede Spanne symmetrisch um den Planwert, Quelle Vorschlag');
ok(['menge.alle', 'tarif', 'personal', 'krankheit', 'inflation', 'block.miete', 'block.opex', 'capex'].every((id) => vor.some((p) => p.id === id))
  && !vor.some((p) => p.id === 'fremdsatz'), 'Vorschlag passt zu Fall A (ohne Fremdpersonal)');
const tarif = vor.find((p) => p.id === 'tarif'), kr = vor.find((p) => p.id === 'krankheit');
ok(Math.abs(tarif.lo + 0.01) < 1e-12 && Math.abs(tarif.hi - 0.01) < 1e-12 && kr.lo === PA.kalender.krankheit - 3 && kr.hi === PA.kalender.krankheit + 3, 'Tarif ±1 Pp, Krankheit ±3 Tage');
const einzeln = RS.parameterVorschlag(PA, { einzeln: true }).map((p) => p.id);
ok(einzeln.includes('menge.pb.pb1') && einzeln.includes('menge.pb.pb2') && !einzeln.includes('menge.pb.pb3'), 'Mengen einzeln nur für Bausteine mit Stückmenge');

// ── 2 Spannen der Projektakte und Grundlage des Urteils ──
const P2 = fallA((P) => { P.risiko = { parameter: [
  { id: 'menge.alle', lo: 0.85, hi: 1.15, quelle: 'nachkalkulation', stand: '2027-06' },
  { id: 'menge.pb.pb1', lo: 0.9, hi: 1.1 },
  { id: 'personal', lo: 0.98, hi: 1.2, quelle: 'nachkalkulation' }] }; });
const pr2 = RS.parameter(P2), byId = (l, id) => l.find((p) => p.id === id);
ok(!pr2.fehler.length && byId(pr2.params, 'menge.alle').lo === 0.85 && byId(pr2.params, 'menge.alle').quelle === 'nachkalkulation'
  && byId(pr2.params, 'menge.pb.pb1').quelle === 'projekt' && pr2.params.length === vor.length + 1, 'Spannen ersetzen den Vorschlag oder kommen hinzu');
ok(RS.schief(byId(pr2.params, 'personal')) && !pr2.fehler.length, 'schiefe Spanne aus der Nachkalkulation ohne Begründung zulässig');
const schiefP = (b) => RS.parameter(fallA((P) => { P.risiko = { parameter: [{ id: 'block.miete', lo: 0.95, hi: 1.15, begruendung: b }] }; }));
ok(schiefP().fehler.some((f) => /schiefe Spanne braucht eine Begründung/.test(f)) && !schiefP('Indexmiete, Anpassung erst 2029').fehler.length,
  'schiefe Spanne aus dem Projekt nur mit Begründung');
const falsch = RS.parameter(fallA((P) => { P.risiko = { parameter: [{ id: 'wetter', lo: 0, hi: 1 }, { id: 'tarif', lo: 0.01, hi: 0.01 },
  { id: 'capex', lo: 0.9, hi: 1.1, verteilung: 'normal' }, { id: 'inflation', lo: -0.01, hi: 0.01, quelle: 'bauchgefuehl' }] }; }));
ok(falsch.fehler.length === 4 && /Parameter unbekannt/.test(falsch.fehler[0]) && /kleiner als die obere/.test(falsch.fehler[1])
  && /Verteilung „normal“/.test(falsch.fehler[2]) && /Quelle „bauchgefuehl“/.test(falsch.fehler[3]), 'ungültige Spannen: Fehler je Fall');
ok(RS.tornado(fallA((P) => { P.risiko = { parameter: [{ id: 'wetter', lo: 0, hi: 1 }] }; })).gesperrt, 'Tornado gesperrt bei Fehlern in den Spannen');
const g0 = RS.grundlage(vor), gNK = RS.grundlage(vor.map((p) => Object.assign({}, p, { quelle: 'nachkalkulation' }))), g2 = RS.grundlage(pr2.params);
ok(!g0.kalibriert && g0.gruende[0] === vor.length + ' Spannen sind Vorschläge' && gNK.kalibriert && !g2.kalibriert
  && g2.gruende.join(', ') === (vor.length - 2) + ' Spannen sind Vorschläge, 1 Spanne ist im Projekt gesetzt', 'Grundlage: kalibriert nur mit Nachkalkulation');
ok(RS.grundlage(vor.map((p, i) => Object.assign({}, p, { quelle: 'nachkalkulation', an: i ? true : false })).concat([{ id: 'x', quelle: 'vorschlag', an: false }])).kalibriert,
  'Grundlage zählt nur verwendete Spannen');

// ── 3 Bewertung bei festem Angebot ──
const R0 = K.rechne(PA), B = RS.basis(PA), L0 = RS.lauf(B, vor, basiswerte(vor), []);
near(L0.ergebnis, R0.ueberleitung.ebita, 'ohne Schwankung: Ergebnis = EBITA des Plans', 1e-3);
near(B.ebita, R0.ueberleitung.ebita - R0.ueberleitung.risiko, 'Plan der Simulation = EBITA nach verbrauchtem Risikozuschlag', 1e-6);
near(L0.umsatz, R0.laufzeitumsatz.angebot, 'ohne Schwankung: Umsatz = Laufzeitumsatz', 1e-3);
const kt = (id) => R0.kostentraeger.find((p) => p.id === id);
const L9 = laufMit(PA, { 'menge.alle': 0.9 });
ok(J.every((j) => Math.abs(L9.szenario.mengen.pb1[j] - 0.9 * kt('pb1').mengen[j]) < 1e-9 && L9.szenario.mengen.pb3[j] === kt('pb3').mengen[j]), 'Menge −10 %: nur Bausteine mit Stückmenge');
near(L9.umsatz, R0.laufzeitumsatz.angebot - kt('pb1').umsatz - kt('pb2').umsatz + summe(['pb1', 'pb2'].map((id) => summe(J.map((j) => kt(id).preise[j] * 0.9 * kt(id).mengen[j])))),
  'Umsatz = Angebotspreise × Menge (Monatspauschale und Implementierung fest)', 1e-3);
ok(L9.selbstkosten < L0.selbstkosten && L9.ergebnis < L0.ergebnis, 'Menge −10 %: Kosten sinken weniger als der Umsatz (Fixanteile)');

// ── 4 Vertragsmechanik ──
// Gleitklausel: Der Preis folgt dem Index bei der tatsächlichen Lohnsteigerung und Inflation
const PG = fallA((P) => { P.preisregel = 'gleitklausel'; }), BG = RS.basis(PG), RG = K.rechne(PG);
ok(BG.pb.filter((p) => p.regel === 'gleitklausel').every((p) => p.I0 && p.I0[2028] === 1 && (p.festanteil < 1 ? p.I0[2029] > 1 : p.I0[2029] === 1)), 'Gleitklausel: Index des Plans je Baustein (Festanteil 100 % bleibt bei 1)');
ok(BG.pb.some((p) => p.festanteil > 0 && p.festanteil < 1), 'Gleitklausel: Festanteil je Baustein in der Risikorechnung');
const LG = laufMit(PG, { tarif: 0.01, inflation: 0.01 }), cG = JSON.parse(JSON.stringify(PG));
RS.wende(cG, {}, { id: 'tarif' }, 0.01); RS.wende(cG, {}, { id: 'inflation' }, 0.01);
const sollG = summe(BG.pb.map((p) => { const I1 = p.I0 ? K.preisIndex(cG, p.regel, p.personalanteil, p.festanteil) : null;
  return summe(J.map((j) => (p.preise[j] || 0) * (I1 ? I1[j] / p.I0[j] : 1) * p.mengen[j])); }));
near(LG.umsatz, sollG, 'Gleitklausel: Umsatz = Preis × Index bei simulierter Steigerung ÷ Index des Plans', 1e-3);
ok(LG.umsatz > RG.laufzeitumsatz.angebot, 'Gleitklausel: höhere Steigerung hebt den Umsatz');
const LF = laufMit(PA, { tarif: 0.01, inflation: 0.01 });
near(LF.umsatz, R0.laufzeitumsatz.angebot, 'Festpreis: Umsatz bleibt bei höherer Steigerung', 1e-3);
ok(RS.lauf(BG, vor, basiswerte(vor), []).ergebnis - LG.ergebnis < L0.ergebnis - LF.ergebnis, 'Gleitklausel trägt einen Teil des Steigerungsrisikos');
const PGf = fallA((P) => { P.preisregel = 'gleitklausel'; P.preisformel = { personalanteil: 0.6, lohnsteigerung: 0.03, inflation: 0.02 }; });
const cGf = JSON.parse(JSON.stringify(PGf)); RS.wende(cGf, {}, { id: 'tarif' }, 0.01); RS.wende(cGf, {}, { id: 'inflation' }, -0.005);
ok(Math.abs(cGf.preisformel.lohnsteigerung - 0.04) < 1e-12 && Math.abs(cGf.preisformel.inflation - 0.015) < 1e-12, 'Formelwerte der Gleitklausel folgen Tarif und Inflation');

// Mengenbänder: im Band der Planmenge der Angebotspreis, in anderen Bändern im Verhältnis der Bandpreise
const BAND = [{ von: 0.5, bis: 0.9 }, { von: 0.9, bis: 1.1 }, { von: 1.1, bis: 1.5 }];
const PB = fallA((P) => { P.preise[0].baender = BAND; }), BB = RS.basis(PB), bp = K.rechne(PB).kostentraeger.find((p) => p.id === 'pb1').baender;
ok(BB.pb.find((p) => p.id === 'pb1').bezugspreis === bp[1].preis && bp[0].preis > bp[1].preis, 'Bezugspreis ist der Bandpreis der Planmenge');
const LB1 = laufMit(PB, {}), LB95 = laufMit(PB, { 'menge.alle': 0.95 }), L95 = laufMit(PA, { 'menge.alle': 0.95 });
near(LB1.umsatz, R0.laufzeitumsatz.angebot, 'Bänder: bei Planmenge der Angebotspreis', 1e-3);
near(LB95.umsatz, L95.umsatz, 'Bänder: im Band der Planmenge keine Änderung', 1e-3);
const LB8 = laufMit(PB, { 'menge.alle': 0.8 }), L8 = laufMit(PA, { 'menge.alle': 0.8 });
near(LB8.umsatz - L8.umsatz, summe(J.map((j) => kt('pb1').preise[j] * (bp[0].preis / bp[1].preis - 1) * 0.8 * kt('pb1').mengen[j])), 'Bänder: Preis im Verhältnis der Bandpreise', 1e-3);
near(LB8.selbstkosten, L8.selbstkosten, 'Bänder ändern die Kosten nicht', 1e-6);
const LB4 = laufMit(PB, { 'menge.alle': 0.4 });
ok(LB4.baender.ausserhalb === 3 && LB4.baender.jahre === 3 && Math.abs(LB4.umsatz - laufMit(PA, { 'menge.alle': 0.4 }).umsatz) < 1e-3, 'außerhalb aller Bänder: Angebotspreis, gezählt');

// Mindestmengen: abgerechnet wird mindestens die garantierte Menge
const MIN = { 2028: 290000, 2029: 300000, 2030: 150000 };
const PM = fallA((P) => { P.preise[1].mindestmengen = MIN; }), RM = K.rechne(PM);
ok(J.every((j) => RM.kostentraeger.find((p) => p.id === 'pb2').mindestmengen[j] === MIN[j]) && RM.kostentraeger.find((p) => p.id === 'pb1').mindestmengen === null,
  'Kern gibt die Mindestmengen je Jahr aus');
const LM9 = laufMit(PM, { 'menge.alle': 0.9 });
near(LM9.umsatz - L9.umsatz, summe(J.map((j) => kt('pb2').preise[j] * (MIN[j] - 0.9 * kt('pb2').mengen[j]))), 'Mindestmenge: Umsatz auf die garantierte Menge', 1e-3);
near(laufMit(PM, {}).umsatz, R0.laufzeitumsatz.angebot, 'Mindestmenge unter der Planmenge: keine Wirkung bei Plan', 1e-3);

// ── 5 Ereignisse ──
const EV = [
  { id: 'e-menge', name: 'Modellwechsel', wahrscheinlichkeit: 0.2, wirkung: 'menge', faktor: 0.8, abJahr: 2029, begruendung: 'Ankündigung des Kunden' },
  { id: 'e-anlauf', name: 'Anlauf länger', wahrscheinlichkeit: 0.3, wirkung: 'kosten', betrag: 50000, begruendung: 'Erfahrung Standort' },
  { id: 'e-personal', name: 'Leistungsgrad im Anlauf', wahrscheinlichkeit: 0.25, wirkung: 'personal', faktor: 1.2, abJahr: 2029, bisJahr: 2029 }];
const PE = fallA((P) => { P.risiko = { ereignisse: EV }; }), ev = RS.ereignisse(PE);
ok(!ev.fehler.length && ev.liste.length === 3 && ev.hinweise.length === 1 && /Leistungsgrad im Anlauf.*Begründung fehlt/.test(ev.hinweise[0]), 'Ereignisse gelesen, Hinweis ohne Begründung');
const e1 = ev.liste[0], e2 = ev.liste[1], e3 = ev.liste[2];
ok(e1.von === 2029 && e1.bis === 2030 && e1.preise.join() === 'pb1,pb2' && e2.von === 2028 && e2.bis === 2028 && e3.von === 2029 && e3.bis === 2029, 'Jahre und Bausteine ergänzt');
const fe = RS.ereignisse(fallA((P) => { P.risiko = { ereignisse: [
  { id: 'a', wahrscheinlichkeit: 0, wirkung: 'kosten', betrag: 1 }, { id: 'b', wahrscheinlichkeit: 0.1, wirkung: 'streik' },
  { id: 'c', wahrscheinlichkeit: 0.1, wirkung: 'menge' }, { id: 'd', wahrscheinlichkeit: 0.1, wirkung: 'kosten', betrag: 1, abJahr: 2031 },
  { id: 'e', wahrscheinlichkeit: 0.1, wirkung: 'menge', faktor: 0.5, preise: ['pb3'] }] }; }));
ok(fe.liste.length === 0 && fe.fehler.length === 5 && /Wahrscheinlichkeit/.test(fe.fehler[0]) && /Wirkung „streik“/.test(fe.fehler[1]) && /Faktor auf die Mengen/.test(fe.fehler[2])
  && /2031 bis 2031 liegen nicht in der Laufzeit/.test(fe.fehler[3]) && /„pb3“ hat keine Planmenge/.test(fe.fehler[4]), 'ungültige Ereignisse: Fehler je Fall');
const LE1 = laufMit(PE, {}, [e1]);
ok(LE1.szenario.mengen.pb1[2028] === kt('pb1').mengen[2028] && Math.abs(LE1.szenario.mengen.pb1[2029] - 0.8 * kt('pb1').mengen[2029]) < 1e-9
  && Math.abs(LE1.szenario.mengen.pb2[2030] - 0.8 * kt('pb2').mengen[2030]) < 1e-9, 'Mengenereignis ab 2029');
const LE1m = laufMit(PE, { 'menge.alle': 0.9 }, [e1]);
ok(Math.abs(LE1m.szenario.mengen.pb1[2029] - 0.72 * kt('pb1').mengen[2029]) < 1e-9 && Math.abs(LE1m.szenario.mengen.pb1[2028] - 0.9 * kt('pb1').mengen[2028]) < 1e-9, 'Ereignis wirkt zusätzlich zur Mengenschwankung');
near(laufMit(PE, {}, [e2]).selbstkosten - L0.selbstkosten, 50000, 'Kostenereignis: Betrag im ersten Jahr', 1e-6);
near(RS.lauf(RS.basis(PE), vor, basiswerte(vor), [Object.assign({}, e2, { bis: 2029 })]).selbstkosten - L0.selbstkosten, 100000, 'Kostenereignis über zwei Jahre', 1e-6);
const LE3 = laufMit(PE, {}, [e3]);
ok(Math.abs(LE3.szenario.kosten[2028] - L0.szenario.kosten[2028]) < 1e-6 && LE3.szenario.kosten[2029] > L0.szenario.kosten[2029] + 1000
  && Math.abs(LE3.szenario.kosten[2030] - L0.szenario.kosten[2030]) < 1e-6, 'Personalereignis nur 2029 (Werte „wie Vorjahr“ aufgelöst)');

{ // Malus (Nr. 117): Betrag je Vorfall und Anteil am Monatsumsatz
  const PM2 = fallA((P) => { P.risiko = { ereignisse: [{ id: 'm1', wahrscheinlichkeit: 0.5, wirkung: 'malus', betrag: 250, anzahl: 24, begruendung: 'Lastenheft' },
    { id: 'm2', wahrscheinlichkeit: 0.5, wirkung: 'malusAnteil', satz: 0.02, anzahl: 3, abJahr: 2029, bisJahr: 2029, begruendung: 'Lastenheft' }] }; }), em = RS.ereignisse(PM2);
  ok(!em.fehler.length && em.liste[0].von === J[0] && em.liste[0].bis === J[J.length - 1], 'Malus gilt ohne Angabe über die ganze Laufzeit');
  const L1 = laufMit(PM2, {}, [em.liste[0]]), L2 = laufMit(PM2, {}, [em.liste[1]]), mon = summe(J.map((j) => R0.monate[j]));
  near(L1.selbstkosten - L0.selbstkosten, 250 * 24 * mon / 12, 'Malus je Vorfall: Betrag × Vorfälle, angebrochene Jahre anteilig', 1e-6);
  const um29 = summe(R0.kostentraeger.filter((p) => p.imLaufzeitumsatz).map((p) => p.preise[2029] * p.mengen[2029]));
  near(L2.selbstkosten - L0.selbstkosten, 0.02 * um29 * 3 / 12, 'Malus vom Monatsumsatz: Anteil × betroffene Monate', 1e-6);
  ok(K.rechne(PM2).laufzeitumsatz.angebot === R0.laufzeitumsatz.angebot, 'Malus ändert Kosten und Preise des Angebots nicht');
  const fm = RS.ereignisse(fallA((P) => { P.risiko = { ereignisse: [{ id: 'a', wahrscheinlichkeit: 0.1, wirkung: 'malus', betrag: 1 }, { id: 'b', wahrscheinlichkeit: 0.1, wirkung: 'malusAnteil', satz: 0.1, anzahl: 13 }] }; }));
  ok(fm.fehler.length === 2 && /Vorfälle je Jahr fehlen/.test(fm.fehler[0]) && /höchstens 12/.test(fm.fehler[1]), 'Malus: fehlende Angaben gemeldet');
}

// ── 6 Tornado ──
const T = RS.tornado(PE);
ok(T.zeilen.every((z, i) => !i || T.zeilen[i - 1].wirkung >= z.wirkung) && T.zeilen[0].id === 'menge.alle', 'Tornado nach Wirkung sortiert, Menge vorn');
near(T.basis.ergebnis, L0.ergebnis, 'Tornado: Basis = Plan ohne Risikozuschlag', 1e-3);
const tm = T.zeilen.find((z) => z.id === 'menge.alle');
near(tm.ergebnisLo, laufMit(PE, { 'menge.alle': 0.9 }).ergebnis, 'Tornado: Ergebnis an der unteren Grenze', 1e-3);
const ta = T.zeilen.find((z) => z.id === 'e-anlauf');
ok(ta.typ === 'ereignis' && Math.abs(ta.ergebnisHi - ta.ergebnisLo + 50000) < 1e-3 && Math.abs(ta.erwartet + 0.3 * 50000) < 1e-3 && Math.abs(ta.wirkung - 50000) < 1e-3,
  'Tornado: Ereignis mit Wirkung bei Eintritt und Erwartungswert');
ok(T.zeilen.filter((z) => z.typ === 'parameter').length === vor.length && T.zeilen.filter((z) => z.typ === 'ereignis').length === 3, 'Tornado: alle Parameter und Ereignisse');

// ── 7 Kipppunkte ──
const KP = RS.kipppunkte(PA), km = KP.zeilen.find((z) => z.id === 'menge.alle');
ok(KP.zeilen[0].id === 'menge.alle' && km.kritisch === 'unten' && km.ziel.inSpanne && !km.ziel.bereits, 'Kipppunkt Menge: kritisch nach unten, in der Spanne, zuerst genannt');
near(laufMit(PA, { 'menge.alle': km.ziel.wert }).marge, 0.08, 'Kipppunkt: Marge = Zielmarge', 1e-6);
near(km.ziel.abstand, km.ziel.wert - 1, 'Abstand beim Faktor relativ zum Plan', 1e-12);
ok(km.ziel.wert > 0.93 && km.ziel.wert < 0.945 && km.verlust.wert < km.ziel.wert, 'Fall A (pb3 als Monatspauschale): Zielmarge ab rund 94 % der Planmenge verfehlt, Verlust später');
near(laufMit(PA, { 'menge.alle': km.verlust.wert }).marge, 0, 'Kipppunkt Verlust: Marge null', 1e-6);
const ki = KP.zeilen.find((z) => z.id === 'inflation'), kk = KP.zeilen.find((z) => z.id === 'krankheit'), kp = KP.zeilen.find((z) => z.id === 'personal');
ok(ki.kritisch === 'oben' && ki.ziel.wert === null && ki.ziel.jenseits === 0.1 && !ki.ziel.inSpanne, 'Inflation: kein Kipppunkt bis +10 Pp');
ok(kp.kritisch === 'oben' && kp.ziel.wert > 1.07 && kp.ziel.wert < 1.075 && Math.abs(kk.ziel.abstand - (kk.ziel.wert - PA.kalender.krankheit)) < 1e-9, 'Personal und Krankheit: kritisch nach oben');
const KP0 = RS.kipppunkte(fallA((P) => { delete P.zielmarge; })), KP2 = RS.kipppunkte(PA, { zielmarge: 0.2 });
ok(KP0.zeilen.every((z) => z.ziel === null) && KP0.hinweise.some((h) => /Kipppunkte nur für die Gewinnschwelle/.test(h)), 'ohne Zielmarge nur die Gewinnschwelle');
ok(KP2.zeilen.filter((z) => z.ziel).every((z) => z.ziel.bereits) && KP2.hinweise.some((h) => /liegt schon unter der Ziel-EBITA-Marge/.test(h)), 'Zielmarge über der Planmarge: bereits verfehlt');
{ // Aufwand: eingeschlossene Sekante statt Halbierung (Fall A mit Zielmarge: vorher 404 Durchrechnungen, jetzt rund 120)
  let n = 0; const orig = K.rechne; K.rechne = function () { n++; return orig.apply(this, arguments); };
  try { RS.kipppunkte(PA); } finally { K.rechne = orig; }
  ok(n > 0 && n <= 160, 'Kipppunkte mit höchstens 160 Durchrechnungen (' + n + ')');
}
{ // Risikoansicht: Kipppunkte und Tornado in einem Zug, dieselben Zahlen mit weniger Durchrechnungen
  let n = 0; const orig = K.rechne, zaehle = (f) => { n = 0; K.rechne = function () { n++; return orig.apply(this, arguments); }; try { return f(); } finally { K.rechne = orig; } };
  const einzeln = zaehle(() => ({ kipppunkte: RS.kipppunkte(PA), tornado: RS.tornado(PA) })), m = n, zusammen = zaehle(() => RS.kippUndTornado(PA));
  ok(JSON.stringify(einzeln) === JSON.stringify(zusammen) && n < m, 'Kipppunkte und Tornado zusammen: gleiche Zahlen, ' + n + ' statt ' + m + ' Durchrechnungen');
}
const KPw = RS.kipppunkte(fallA((P) => { P.risiko = { parameter: [{ id: 'block.fremd', lo: 0.9, hi: 1.1 }] }; }));
ok(KPw.zeilen.find((z) => z.id === 'block.fremd').kritisch === 'oben', 'Kostenblock als zusätzlicher Parameter');

// ── 8 Monte-Carlo auf der gemeinsamen Bewertung ──
const ME = MC.simuliere(PE, null, { n: 500 }), ee = (id) => ME.ereignisse.find((e) => e.id === id);
ok(!ME.gesperrt && ee('e-menge').eingetreten === 0.2 && ee('e-anlauf').eingetreten === 0.3 && ee('e-personal').eingetreten === 0.25, 'Ereignisse treten mit ihrer Wahrscheinlichkeit ein');
ok(ee('e-menge').wirkung < 0 && ee('e-anlauf').wirkung < 0 && ME.einfluss.some((e) => e.typ === 'ereignis' && e.id === 'e-menge'), 'Ereignisse: Wirkung und Einfluss');
ok(ME.korrelationen.length === 1 && ME.korrelationen[0].a === 'tarif' && ME.korrelationen[0].rho === 0.5, 'Vorschlag: Tarif und Inflation korreliert');
const it = ME.params.findIndex((p) => p.id === 'tarif'), ii = ME.params.findIndex((p) => p.id === 'inflation');
near(MC.spearman(ME.laeufe.X[it], ME.laeufe.X[ii]), 0.5, 'Rangkorrelation der Stichprobe ≈ 0,5', 0.08);
ok(ME.risikopruefung.urteil === null && ME.risikopruefung.grundlage === 'annahmen' && ME.hinweise.some((h) => /bei diesen Annahmen/.test(h)), 'mit Vorschlägen kein Urteil');
const M0 = MC.simuliere(fallA((P) => { P.risiko = { korrelationen: [] }; }), null, { n: 200 });
ok(M0.korrelationen.length === 0 && Math.abs(MC.spearman(M0.laeufe.X[it], M0.laeufe.X[ii])) < 0.2, 'leere Liste: keine Korrelation');
const U = MC.lhs(2000, 3, MC.rng(3)), pk = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const kr1 = MC.korreliere(U, pk, [{ a: 'a', b: 'b', rho: -0.6 }]);
near(MC.spearman(U.map((r) => r[0]), U.map((r) => r[1])), -0.6, 'Gauß-Copula trifft die Rangkorrelation', 0.04);
ok(kr1.paare.length === 1 && U.every((r) => r.every((x) => x > 0 && x < 1)), 'Stichprobe bleibt in (0,1)');
const kr2 = MC.korreliere(MC.lhs(50, 3, MC.rng(4)), pk, [{ a: 'a', b: 'b', rho: 0.9 }, { a: 'b', b: 'c', rho: 0.9 }, { a: 'a', b: 'c', rho: -0.9 }]);
ok(kr2.paare.length === 0 && /nicht positiv definit/.test(kr2.hinweise[0]), 'widersprüchliche Korrelationen: nicht verwendet, Hinweis');
near(MC.normQuantil(MC.normVerteilung(1.3)), 1.3, 'Normalverteilung und Quantil', 1e-6);
const PNK = fallA((P) => { P.risiko = { parameter: RS.parameterVorschlag(P).map((p) => ({ id: p.id, lo: p.lo, hi: p.hi, quelle: 'nachkalkulation', stand: '2027-06' })) }; });
const MNK = MC.simuliere(PNK, null, { n: 300, schwelle: 0.3 });
ok(MNK.risikopruefung.grundlage === 'nachkalkulation' && MNK.risikopruefung.urteil === (MNK.wahrscheinlichkeit.zielVerfehlt <= 0.3 ? 'ausreichend' : 'anpassen'), 'Spannen aus der Nachkalkulation: Urteil');
ok(MC.simuliere(fallA((P) => { P.risiko = { ereignisse: [{ id: 'x', wahrscheinlichkeit: 2, wirkung: 'kosten', betrag: 1 }] }; }), null, { n: 10 }).gesperrt, 'Simulation gesperrt bei ungültigen Ereignissen');
const MB = MC.simuliere(PB, [{ id: 'menge.alle', art: 'faktor', basis: 1, lo: 0.3, hi: 1.7 }], { n: 100 });
ok(MB.hinweise.some((h) => /außerhalb aller Bänder/.test(h)), 'Hinweis bei Mengen außerhalb der Bänder');
const MS = MC.simuliere(PA, null, { n: 500 }), sk = RS.parameterVorschlag(PA).map((p) => Object.assign({}, p, { lo: p.basis - (p.hi - p.basis) * 0.5, hi: p.hi + (p.hi - p.basis) * 0.5 }));
ok(MC.simuliere(PA, sk, { n: 500 }).wahrscheinlichkeit.zielVerfehlt > MS.wahrscheinlichkeit.zielVerfehlt, 'nach oben schiefe Spannen erhöhen die Wahrscheinlichkeit (Vorschlag ist symmetrisch)');

// ── 9 Schema ──
const PS = fallA((P) => { P.risiko = { parameter: [{ id: 'menge.alle', lo: 0.85, hi: 1.15, quelle: 'nachkalkulation', stand: '2027-06' }], ereignisse: EV.slice(0, 2),
  korrelationen: [{ a: 'tarif', b: 'inflation', rho: 0.4 }] }; });
const sp = S.pruefe(PS);
ok(sp.ok && !sp.hinweise.length, 'Schema: Abschnitt risiko ohne Befund');
const sf = S.pruefe(fallA((P) => { P.risiko = { parameter: [{ id: 'tarif', lo: -0.01 }, { id: 'tarif', lo: -0.01, hi: 0.01 }],
  ereignisse: [{ id: 'x', wahrscheinlichkeit: 1.5, wirkung: 'streik' }, { id: 'y', wahrscheinlichkeit: 0.1, wirkung: 'kosten', betrag: 1, faktor: 2, preise: ['pb9'] }],
  korrelationen: [{ a: 'tarif', b: 'inflation', rho: 2 }] }; })).fehler.join('\n');
ok(/risiko\.parameter\[0\]\.hi: fehlt/.test(sf) && /Kennung „tarif“ gibt es schon/.test(sf) && /wahrscheinlichkeit: 1.5 liegt über 1/.test(sf) && /„streik“ ist kein erlaubter Wert/.test(sf)
  && /faktor: wirkt nur bei wirkung menge\/personal/.test(sf) && /preise: wirkt nur bei wirkung menge/.test(sf) && /Preisbaustein „pb9“ gibt es nicht/.test(sf)
  && /rho: 2 liegt über 1/.test(sf), 'Schema: Fehler im Abschnitt risiko');

// ── 10 Risikosatz aus der Simulation (ENTSCHEIDUNGEN Nr. 31) ──
{
  const PV = fallA();
  const kal = MC.kalibriereRisikosatz(PV, { n: 500, seed: 4711 });
  ok(kal.konvergiert && kal.runden.length >= 2 && kal.runden.length <= 5, 'Kalibrierung konvergiert in 2–5 Runden (' + kal.runden.map((r) => r.satz).join(' → ') + ')');
  ok(kal.bisher === PV.saetze.standard.risiko && kal.satz > kal.bisher, 'Vorschlag liegt über dem bisherigen Satz (' + kal.satz + ')');
  ok(Math.abs(kal.satz * 1e4 - Math.round(kal.satz * 1e4)) < 1e-6, 'Vorschlag auf 0,01 % gerundet');
  ok(kal.mc.risikopruefung.pufferReicht === true, 'beim vorgeschlagenen Satz deckt der Risikobetrag den nötigen Betrag');
  const QV = JSON.parse(JSON.stringify(PV)); QV.saetze.standard.risiko = kal.satz;
  const MQ = MC.simuliere(QV, null, { n: 500, seed: 4711 });
  near(MQ.risikopruefung.puffer, kal.mc.risikopruefung.puffer, 'Simulation der letzten Runde = Simulation beim übernommenen Satz', 1e-6);
  const QU = JSON.parse(JSON.stringify(QV)); QU.saetze.standard.risiko = kal.satz - 0.0002;
  ok(MC.simuliere(QU, null, { n: 500, seed: 4711 }).risikopruefung.pufferReicht === false, '0,02 % darunter reicht der Betrag nicht (Vorschlag ist knapp)');
  const k2 = MC.kalibriereRisikosatz(QV, { n: 500, seed: 4711 });
  ok(k2.konvergiert && k2.runden.length === 1 && k2.satz === kal.satz, 'beim vorgeschlagenen Satz bestätigt die erste Runde');
  const MV = MC.simuliere(PV, null, { n: 500, seed: 4711 }), v1 = MC.risikosatzVorschlag(PV, MV);
  let sumR = 0; const RV = K.rechne(Object.assign(JSON.parse(JSON.stringify(PV)), { saetze: Object.assign({}, PV.saetze, { standard: Object.assign({}, PV.saetze.standard, { risiko: v1.satz }) }) }));
  RV.jahre.forEach((j) => K.BLOECKE.forEach((b) => { sumR += RV.bloecke[b][j].risiko; }));
  ok(sumR >= MV.risikopruefung.puffer && Math.abs(sumR - v1.betrag) < 1e-6, 'ein Schritt: Risikobetrag beim Vorschlag ≥ nötiger Betrag');
  // alle Kostenblöcke mit eigenem Risikosatz: kein Vorschlag über den Standard möglich
  const PE = fallA((P) => { K.BLOECKE.forEach((b) => { P.saetze[b] = Object.assign({}, P.saetze[b], { risiko: 0.02 }); }); });
  const vE = MC.risikosatzVorschlag(PE, MC.simuliere(PE, null, { n: 200, seed: 1 }));
  ok(vE.satz === null && vE.folgen === false, 'kein Block folgt dem Standard: kein Vorschlag (' + vE.grund + ')');
  ok(MC.risikosatzVorschlag(PV, null).satz === null, 'ohne Simulation kein Vorschlag');
  // Schema
  const PS2 = fallA((P) => { P.risiko = { vorschlag: { satz: kal.satz, bisher: 0.01, betrag: 100000, sicherheit: 0.9, laeufe: 500, seed: 4711, grundlage: 'annahmen', datum: '2026-12-11', uebernommen: false, begruendung: 'Kunde trägt Mengenrisiko' } }; });
  ok(S.pruefe(PS2).ok, 'Schema: Vorschlag mit Begründung gültig');
  ok(/vorschlag\.satz: fehlt/.test(S.pruefe(fallA((P) => { P.risiko = { vorschlag: { bisher: 0.01 } }; })).fehler.join('\n')), 'Schema: Vorschlag ohne Satz ist ein Fehler');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Risiko: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
