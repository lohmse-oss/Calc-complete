/* Übernahme der Übergabe ohne Tarif (pzt-uebergabe Formatversion 2, ENTSCHEIDUNGEN Abschnitt P). Das Prozesszeitentool liefert Köpfe,
   Personenstunden, Netto-FTE, Stunden-Anteile und die Zeitstruktur des Betriebs. Brutto-FTE und Schichtzuschlag rechnet die Kalkulation.
   test/daten/pzt-uebergabe-beispiel-v2.json: dasselbe Beispielmodell wie pzt-uebergabe-beispiel.json (tools/pzt-uebergabe/erzeuge.js).
   Aufruf: node test/uebernahme-ohne-tarif-test.js */
const K = require('../src/kalk-kern.js');
const UE = require('../src/uebernahme.js');
const SC = require('../src/schema.js');
const SH = require('../src/schichthilfe.js');
const ABD = require('../src/pzt/abdeckung.js');
const { g, projekt } = require('./fall-a.js');
const U1 = require('./daten/pzt-uebergabe-beispiel.json'), U2 = require('./daten/pzt-uebergabe-beispiel-v2.json');
let fails = 0, n = 0;
const near = (ist, soll, label, tol) => { n++; const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-9 * Math.max(1, Math.abs(soll)) : tol); if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); } };
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const J = [2027, 2028, 2029];
const WERK = copy(ABD.ZUSCHLAGSWERKE['DE-IGBAU']);

function projektPzt() {
  const P = projekt();
  P.zeitraum = { sop: '2027-01-01', eop: '2029-12-31' };
  P.kalender.feiertage = 12; P.kalender.land = 'DE'; P.kalender.region = 'BY';
  P.lohn.tarif = { 6: { 2027: g('FTE_PROD!E28') }, 7: { 2027: g('FTE_PROD!E29') } };
  P.personal = []; P.verteilung = {};
  P.capex = []; P.positionen = []; P.overhead = [];
  P.preise = [
    { id: 'pb-we', name: 'Wareneingang Palette', mengen: { 2027: 38000, 2028: 40000, 2029: 42000 } },
    { id: 'pb-ko', name: 'Kommission Position', mengen: { 2027: 280000, 2028: 300000, 2029: 320000 } },
    { id: 'pb-va', name: 'Versand Palette', mengen: { 2027: 20000, 2028: 21000, 2029: 22000 } }
  ];
  return P;
}
const LG = { f1: 6, f2: 6, f3: 7 };

// --- Die Beispieldatei ist eine Übergabe ohne Tarif ---
ok(U2.format === 'pzt-uebergabe' && U2.formatVersion === 2 && UE.erkenne(U2) === 'prozesszeitentool', 'Formatversion 2 wird als Übergabe des Prozesszeitentools erkannt');
ok(!/fteBrutto|arbeitszeit|zuschlag|bruttoFaktor/i.test(JSON.stringify(U2)), 'Beispieldatei ohne Brutto-FTE, Arbeitszeit je Kopf und Zuschlag');
ok(U2.zeilen.every((z, i) => z.id === U1.zeilen[i].id && J.every((y) => Math.abs(z.abdeckungsStunden[y] - U1.zeilen[i].abdeckungsStunden[y]) < 1e-6 && Math.abs(z.fteNetto[y] - U1.zeilen[i].fteNetto[y]) < 1e-9)),
  'Personenstunden und Netto-FTE wie in der Beispieldatei der Formatversion 1');

// --- Übernahme ohne Zuschlagswerk: Bedarf aus Personenstunden, Brutto aus dem Kalender der Kalkulation ---
const A = UE.uebernimm(projektPzt(), U2, { lohngruppen: LG });
ok(!A.hinweise.some((h) => /Formatversion/.test(h)), 'Formatversion 2 gilt als bekannt (kein Hinweis auf eine neuere Version)');
ok(A.projekt.personal.length === U2.zeilen.length && A.projekt.personal.every((f) => f.bedarf === 'stunden' && f.pzt && f.quelleFte === 'prozesszeitentool' && f.fteBrutto === undefined && f.arbeitszeit === undefined),
  'je Zeile eine Funktion mit Bedarf aus Einsatzstunden, ohne Brutto-FTE und ohne Arbeitszeit je Kopf');
ok(A.projekt.personal.every((f) => { const z = U2.zeilen.find((x) => x.id === f.pzt); return J.every((y) => Math.abs(f.stunden[y] - z.abdeckungsStunden[y]) < 1e-6 && Math.abs(f.fteNetto[y] - z.fteNetto[y]) < 1e-9); }),
  'führend: Personenstunden (stunden) und Netto-FTE');
ok(A.hinweise.some((h) => /^Übergabe ohne Tarif: 3 Funktionen rechnen den Bedarf aus den Personenstunden/.test(h)), 'Hinweis: Bedarf aus Personenstunden, Brutto nach dem Kalender der Kalkulation');
ok(A.projekt.personal.every((f) => f.schichtzuschlag === undefined) && A.hinweise.some((h) => /^Kein Zuschlagswerk gewählt: Für Versandmitarbeiter \(24\/7\) liegen Stunden/.test(h)),
  'ohne Zuschlagswerk kein Schichtzuschlag; gemeldet wird nur die Funktion mit Nacht-, Wochenend- und Feiertagsstunden');
ok(SC.pruefe(A.projekt).fehler.length === 0, 'Projektakte gültig ' + JSON.stringify(SC.pruefe(A.projekt).fehler).slice(0, 200));
const RA = K.rechne(A.projekt);
ok(!RA.gesperrt, 'Kern rechnet ' + JSON.stringify(RA.fehler || []).slice(0, 300));
RA.personal.forEach((p) => {
  const f = A.projekt.personal.find((x) => x.id === p.id);
  J.forEach((y) => {
    near(p.jahre[y].fteBrutto, f.stunden[y] / RA.kalender[y].prodStunden, p.name + ' ' + y + ': Brutto-FTE = Personenstunden ÷ produktive Stunden je Kopf');
    near(p.jahre[y].fteNetto, f.fteNetto[y], p.name + ' ' + y + ': Netto-FTE des Prozesszeitentools als Auskunft');
    near(p.jahre[y].bruttofaktor, p.jahre[y].fteBrutto / f.fteNetto[y] - 1, p.name + ' ' + y + ': Aufschlag Brutto auf Netto');
    ok(p.jahre[y].kalender === 'kalender', p.name + ' ' + y + ': Kalender der Kalkulation');
  });
  ok(p.bedarf === 'stunden' && p.jahre[2027].bruttofaktor > 0.1 && p.jahre[2027].bruttofaktor < 0.5, p.name + ': Aufschlag plausibel (' + (p.jahre[2027].bruttofaktor * 100).toFixed(1) + ' %)');
});

// --- Mit Zuschlagswerk der Kalkulation: Schichtzuschlag aus der Zeitstruktur ---
const PW = projektPzt(); PW.zuschlagswerk = copy(WERK);
const B = UE.uebernimm(PW, U2, { lohngruppen: LG }), fV = B.projekt.personal.find((f) => /Versand/.test(f.name)), fS = B.projekt.personal.find((f) => /Stapler/.test(f.name));
ok(!B.hinweise.some((h) => /Kein Zuschlagswerk/.test(h)), 'mit Zuschlagswerk kein Hinweis');
ok(fV && fV.schichtzuschlag && J.every((y) => fV.schichtzuschlag[y] > 0.15 && fV.schichtzuschlagSteuerfrei[y] > 0 && fV.schichtzuschlagSteuerfrei[y] <= fV.schichtzuschlag[y]), 'Kontibetrieb 24/7: Schichtzuschlag und steuerfreier Teil je Jahr');
ok(fS && fS.schichtzuschlag && J.every((y) => fS.schichtzuschlag[y] === 0), 'Zwei Schichten Mo–Fr 6–22 Uhr: Zuschlag 0');
// Gegenprobe über einen unabhängigen Weg: Hilfsrechnung Schichtplan mit drei Schichten Mo–So und einem Kopf je Schicht
const hr = { schichten: copy(SH.VORLAGEN.find((v) => v.id === 's24').schichten), feiertage: 'betrieb' };
const eH = SH.rechne(hr, { jahre: J, land: 'DE', region: 'BY', zuschlagswerk: WERK, von: '2027-01-01', bis: '2029-12-31' });
J.forEach((y) => { near(fV.schichtzuschlag[y], eH.jahre[y].zuschlag, 'Versand ' + y + ': Zuschlag wie die Hilfsrechnung Schichtplan', 2e-6); near(fV.schichtzuschlagSteuerfrei[y], eH.jahre[y].steuerfrei, 'Versand ' + y + ': steuerfreier Teil wie die Hilfsrechnung', 2e-6); near(fV.stunden[y], eH.jahre[y].stunden, 'Versand ' + y + ': Personenstunden wie die Hilfsrechnung', 1e-6); });
const RB = K.rechne(B.projekt), pV = RB.personal.find((p) => p.id === fV.id);
ok(!RB.gesperrt && pV.jahre[2027].schichtzuschlag > 0 && pV.jahre[2027].steuerfrei > 0, 'Kern rechnet den Schichtzuschlag in den Lohn');
ok(SC.pruefe(B.projekt).fehler.length === 0, 'Projektakte mit Zuschlag gültig');

// --- Erneute Übernahme: Übersteuerung bleibt, unveränderte Werte folgen ---
const C0 = copy(B.projekt); C0.personal.find((f) => f.id === fV.id).schichtzuschlag = { 2027: 0.3, 2028: 0.3, 2029: 0.3 };
const C = UE.uebernimm(C0, U2, { lohngruppen: LG }), fC = C.projekt.personal.find((f) => f.id === fV.id);
ok(fC.schichtzuschlag[2027] === 0.3 && UE.uebersteuerungen(C.projekt).some((u) => u.id === fV.id && u.feld === 'schichtzuschlag'), 'von Hand geänderter Schichtzuschlag bleibt und gilt als übersteuert');
ok(C.zuordnung.every((z) => !z.neu) && C.projekt.personal.length === 3, 'erneute Übernahme legt nichts doppelt an');

// --- Wechsel von Formatversion 1 auf 2 im selben Projekt ---
const D1 = UE.uebernimm(projektPzt(), U1, { lohngruppen: LG });
ok(D1.projekt.personal.every((f) => f.bedarf === 'pzt' && f.fteBrutto), 'Formatversion 1 unverändert: Bedarf aus der Übernahme mit Brutto-FTE');
const D2 = UE.uebernimm(D1.projekt, U2, { lohngruppen: LG });
ok(D2.projekt.personal.length === 3 && D2.projekt.personal.every((f) => f.bedarf === 'stunden' && f.fteBrutto === undefined && f.arbeitszeit === undefined) && D2.hinweise.some((h) => /^Bedarf von „Übernahme“ auf „Einsatzstunden“ umgestellt/.test(h)),
  'Wechsel auf die Übergabe ohne Tarif: dieselben Funktionen, Bedarf umgestellt und gemeldet');
ok(!K.rechne(D2.projekt).gesperrt, 'Kern rechnet nach dem Wechsel');
const D3 = UE.uebernimm(D2.projekt, U1, { lohngruppen: LG });
ok(D3.projekt.personal.every((f) => f.bedarf === 'stunden' && f.fteBrutto), 'zurück auf Formatversion 1: der gewählte Bedarf bleibt, Brutto-FTE stehen wieder bereit');

// --- Anlauf: Die Abdeckungsplanung gilt als vollständig, wie bei der Übernahme mit Brutto-FTE ---
const E0 = copy(A.projekt); E0.anlauf = { monate: 6, start: 0.5 };
const RE = K.rechne(E0), RE1 = (() => { const x = copy(D1.projekt); x.anlauf = { monate: 6, start: 0.5 }; return K.rechne(x); })();
ok(RE.personal.every((p) => p.ohneAnlauf === RE1.personal.find((q) => q.name === p.name).ohneAnlauf), 'Anlauf wirkt auf Funktionen der Übergabe ohne Tarif genauso wie auf die der Formatversion 1');

// --- Beschädigte Zeitstruktur: wird übergangen, die Übernahme rechnet weiter ---
const F0 = copy(U2); F0.zeilen[0].einsatz = 'x'; F0.zeilen[1].einsatz[2027] = [{ regime: '__proto__', bloecke: { a: 1 } }, null, { regime: 'gibt-es-nicht', bloecke: { a: -1, b: 'x' } }]; F0.betrieb.regime.kaputt = 5;
const PF = projektPzt(); PF.zuschlagswerk = copy(WERK);
const F = UE.uebernimm(PF, F0, { lohngruppen: LG });
ok(F.hinweise.some((h) => /teilweise unlesbar/.test(h)) && !K.rechne(F.projekt).gesperrt && SC.pruefe(F.projekt).fehler.length === 0, 'beschädigte Zeitstruktur: benannt, Projektakte gültig, Kern rechnet');
const G0 = copy(U2); delete G0.betrieb;
const G = UE.uebernimm(PF, G0, { lohngruppen: LG });
ok(G.projekt.personal.every((f) => f.bedarf === 'stunden' && f.schichtzuschlag === undefined), 'ohne Betriebszeiten: Bedarf aus Personenstunden, kein Schichtzuschlag');

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Übernahme ohne Tarif: ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
