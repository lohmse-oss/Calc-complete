/* Block 5a: Rechenfehler aus der Fremdeinschätzung vom 12.12.2026 (ARBEITSPLAN.md). R1 steht in test/kostentraeger-test.js,
   R2 in test/teiljahre-test.js, R4 und U12 im E2E-Test (Oberfläche). Aufruf: node test/block5a-test.js */
const K = require('../src/kalk-kern.js'), RS = require('../src/risiko.js'), S = require('../src/schema.js'), A = require('./fall-a.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => ok(typeof ist === 'number' && Math.abs(ist - soll) <= (tol || 1e-6) * Math.max(1, Math.abs(soll)), label + ' (ist ' + ist + ', soll ' + soll + ')');
const summe = (a) => a.reduce((s, x) => s + x, 0);
const R0 = K.rechne(A.projekt()), J = R0.jahre;

// ── R3: kurze Schichttage ──
{
  const P = A.projekt(), m = P.schichtmodelle[0];
  m.belegung = m.belegung.map((tag, d) => tag.map((x, t) => (d < 5 && t >= 8 && t < 11 ? 1 : 0)));   // 3 h an fünf Tagen
  const R = K.rechne(P), f = R.personal.find((x) => P.personal.find((p) => p.id === x.id).schichtmodell === m.id);
  const sm = R.schicht[m.id];
  ok(sm.schichtenWoche === 5 && Math.abs(sm.azWoche - 15) < 1e-9, 'R3: 3 h an fünf Tagen sind 5 Schichten, 15 h je Woche (' + sm.schichtenWoche + ', ' + sm.azWoche + ')');
  ok(f && f.kosten[J[0]] > 0 && f.jahre[J[0]].fteBrutto > 0, 'R3: Funktion am kurzen Modell kostet mehr als 0 € (' + (f && Math.round(f.kosten[J[0]])) + ' €)');
  const RX = K.rechne(P, { excel: true });
  ok(RX.schicht[m.id].schichtenWoche === 0 && RX.hinweise.some((h) => /keine ganze Schicht je Tag/.test(h)), 'R3: Excel-Modus rundet wie die Mappe und nennt es');
  const PL = A.projekt(); PL.schichtmodelle[0].belegung = PL.schichtmodelle[0].belegung.map((t) => t.map(() => 0));
  const RL = K.rechne(PL);
  ok(RL.gesperrt && RL.fehler.some((x) => /hat keine belegten Stunden/.test(x)), 'R3: leeres Wochenraster an einer Funktion ohne Brutto-FTE sperrt');
  const PB = JSON.parse(JSON.stringify(PL)); PB.personal.forEach((p) => { if (p.schichtmodell === PL.schichtmodelle[0].id) p.fteBrutto = 3; });
  ok(!K.rechne(PB).fehler.some((x) => /hat keine belegten Stunden/.test(x)), 'R3: mit Brutto-FTE aus der Übergabe kein Fehler');
}

// ── R5: Pflichtjahre und nicht negativ ──
{
  const fehlt = (mut, re, label) => { const P = A.projekt(); mut(P); const R = K.rechne(P); ok(R.gesperrt && R.fehler.some((x) => re.test(x)), label + ' (' + (R.fehler || []).join('; ') + ')'); };
  fehlt((P) => { delete P.capex[0].vonJahr; delete P.capex[0].bisJahr; }, /Abschreibung fehlen/, 'R5: Investition ohne Abschreibungsjahre sperrt');
  fehlt((P) => { P.preise[0].mengen[J[0]] = -100; }, /Planmenge \d{4}: darf nicht negativ/, 'R5: negative Planmenge');
  fehlt((P) => { P.personal[0].fteNetto = -2; }, /FTE: darf nicht negativ/, 'R5: negative FTE');
  fehlt((P) => { const lg = Object.keys(P.lohn.tarif)[0]; P.lohn.tarif[lg] = -15; }, /Tarif LG .*darf nicht negativ/, 'R5: negativer Tarif');
  fehlt((P) => { P.positionen[0].menge = -3; }, /Menge: darf nicht negativ/, 'R5: negative Positionsmenge');
  fehlt((P) => { P.overhead[0].fte = { [J[1]]: -1 }; }, /Indirekte Personalkosten .*FTE \d{4}: darf nicht negativ/, 'R5: negative Overhead-FTE je Jahr');
  const P = A.projekt(); P.personal[0].fteNetto = -2; delete P.capex[0].vonJahr;
  const v = S.validiere ? S.validiere(P) : S.pruefe(P);
  ok(v.fehler.some((x) => /fteNetto.*unter 0/.test(x.text || x)) && v.fehler.some((x) => /vonJahr/.test(x.text || x)), 'R5: Schema meldet negative FTE und fehlendes vonJahr (' + JSON.stringify(v.fehler).slice(0, 200) + ')');
  ok(!K.rechne(A.projekt()).gesperrt, 'R5: Referenzfall bleibt gültig');
}

// ── R6: Krankheit im Risikolauf mit Brutto-FTE aus der Übergabe ──
{
  const P = A.projekt();
  P.personal.forEach((f) => { const r = R0.personal.find((x) => x.id === f.id); if (r && f.herkunft !== 'fremd') f.fteBrutto = r.ressource[J[0]]; });
  const B = RS.basis(P), par = [RS.definition('krankheit', P)];
  const k10 = RS.lauf(B, par, [10], []).selbstkosten, k20 = RS.lauf(B, par, [20], []).selbstkosten;
  ok(k20 - k10 > 30000, 'R6: 10 → 20 Krankheitstage kosten mit Übergabe deutlich mehr (' + Math.round(k20 - k10) + ' €)');
  near(RS.lauf(B, par, [P.kalender.krankheit === undefined ? 10 : P.kalender.krankheit], []).selbstkosten, B.selbstkosten, 'R6: beim Planwert unverändert', 1e-9);
  const f0 = P.personal.find((f) => f.fteBrutto !== undefined), c = JSON.parse(B.js);
  RS.wende(c, {}, par[0], 20, B);
  const a0 = B.R0.kalender[J[0]].anwesenheit, kr0 = P.kalender.krankheit === undefined ? 10 : P.kalender.krankheit;
  near(c.personal.find((f) => f.id === f0.id).fteBrutto[J[0]], f0.fteBrutto * a0 / (a0 - (20 - kr0)), 'R6: Brutto-FTE × Anwesenheit Plan ÷ Anwesenheit im Lauf', 1e-9);
}

// ── R7: Mindestbesetzung im Mengen-Szenario ──
{
  const P = A.projekt();
  Object.keys(P.verteilung).forEach((id) => { P.verteilung[id] = { fix: 1, anteile: { pb3: 1 } }; });
  P.verteilung['p-lager'] = { treiber: { pb1: 0.05, pb2: 0.01 }, mindest: 2 };
  const R = K.rechne(P), x = R.personal[0], null0 = {};
  R.kostentraeger.forEach((p) => { null0[p.id] = {}; J.forEach((j) => { null0[p.id][j] = 0; }); });
  const RN = K.rechne(P, { mengen: null0 });
  const plan = (j) => summe(K.BLOECKE.map((b) => R.bloecke[b][j].kosten));   // alle übrigen Positionen sind fix
  const ist = summe(J.map((j) => x.kosten[j] + RN.szenario.kosten[j] - plan(j))), soll = summe(J.map((j) => x.kosten[j] * Math.min(1, 2 / x.jahre[j].fteBrutto)));
  near(ist, soll, 'R7: Menge 0 kostet die Mindestbesetzung (2 FTE × Kosten je FTE)', 1e-9);
  ok(ist <= summe(J.map((j) => x.kosten[j])) + 1e-6, 'R7: nie mehr als die Plankosten');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Block 5a: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
