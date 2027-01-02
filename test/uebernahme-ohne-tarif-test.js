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

// --- Zuschlagswerk erst nach der Übernahme (Nr. 122) ---
{
  const felder = (P) => P.personal.map((f) => [f.id, f.schichtzuschlag, f.schichtzuschlagSteuerfrei, f.abgleich.werte]), gleich = (X, Y) => JSON.stringify(felder(X)) === JSON.stringify(felder(Y));
  const S = copy(A.projekt); ok(UE.zuschlagNachziehen(S) === 0 && gleich(S, A.projekt), 'ohne Zuschlagswerk nichts zu tun');
  S.zuschlagswerk = copy(WERK); ok(UE.zuschlagNachziehen(S) > 0 && gleich(S, B.projekt), 'nachträglich gewählt: derselbe Zuschlag wie bei der Übernahme mit Zuschlagswerk');
  ok(UE.zuschlagNachziehen(S) === 0 && SC.pruefe(S).fehler.length === 0 && !UE.uebersteuerungen(S).length, 'zweiter Lauf ändert nichts, Akte gültig, nichts gilt als übersteuert');
  const fr = copy(S); fr.zuschlagswerk.nachtVon = 14; fr.zuschlagswerk.nachtBis = 22; fr.zuschlagswerk.saetze.nacht = 0.1; UE.zuschlagNachziehen(fr);
  J.forEach((y) => near(fr.personal.find((f) => f.id === fS.id).schichtzuschlag[y], 0.05, 'Zuschlag 10 % ab 14 Uhr, zwei gleiche Schichten ' + y, 1e-6));
  const hand = copy(S); hand.personal.find((f) => f.id === fV.id).schichtzuschlag = { 2027: 0.3, 2028: 0.3, 2029: 0.3 }; hand.zuschlagswerk.saetze.nacht = 0.5; UE.zuschlagNachziehen(hand);
  ok(hand.personal.find((f) => f.id === fV.id).schichtzuschlag[2027] === 0.3, 'Zuschlag von Hand bleibt');
  const nul = copy(S); Object.keys(nul.zuschlagswerk.saetze).forEach((k) => { nul.zuschlagswerk.saetze[k] = 0; }); delete nul.zuschlagswerk.sonder; UE.zuschlagNachziehen(nul); ok(gleich(nul, A.projekt), 'Zuschlagswerk ohne Sätze zählt wie keines');
  delete S.zuschlagswerk; UE.zuschlagNachziehen(S); ok(gleich(S, A.projekt), 'Zuschlagswerk entfernt: kein Zuschlag mehr');
}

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

// --- Pause (ab Prozesszeitentool 2.18, Nr. 58): Arbeitsstunden ohne Pause, Pausenstunden daneben; die Bezahlung regelt die Kalkulation ---
// test/daten/pzt-uebergabe-beispiel-pause.json: dieselbe Planung mit 30 Minuten gemeinsamer Pause je Schicht (tools/pzt-uebergabe/erzeuge.js)
const UP = require('./daten/pzt-uebergabe-beispiel-pause.json');
ok(UP.formatVersion === 2 && UP.pause && UP.pause.regel === 'gemeinsam' && UP.pause.minutenJeSchicht === 30 && UP.pause.schichtzeit === 8, 'Beispieldatei mit Pause: Regel, Minuten je Schicht und Arbeitszeit je Schicht');
ok(!/fteBrutto|arbeitszeit|zuschlag|bruttoFaktor|bezahlt|tarif|lohn/i.test(JSON.stringify(UP)), 'Beispieldatei mit Pause ohne Tarifangaben: ob die Pause bezahlt wird, steht nicht in der Übergabe');
ok(UP.zeilen.every((z) => J.every((y) => z.pausenStunden[y] > 0 && Math.abs(z.abdeckungsStunden[y] + z.pausenStunden[y] - z.anwesenheitsStunden[y]) < 1e-6)), 'je Zeile und Jahr: Arbeit + Pause = Anwesenheit');
ok(UP.zeilen.every((z) => J.every((y) => Math.abs(z.einsatz[y].reduce((a, e) => a + Object.keys(e.bloecke).reduce((b, k) => b + e.bloecke[k], 0), 0) - z.abdeckungsStunden[y]) < 1e-6)), 'Zeitstruktur trägt die Arbeitsstunden ohne Pause');
const projektPause = (art) => { const P = projektPzt(); P.zuschlagswerk = copy(WERK); if (art) P.lohn.pause = art; return P; };
const H0 = UE.uebernimm(projektPause(), UP, { lohngruppen: LG });
ok(H0.projekt.personal.length === 3 && H0.projekt.personal.every((f) => { const z = UP.zeilen.find((x) => x.id === f.pzt); return J.every((y) => Math.abs(f.stunden[y] - z.abdeckungsStunden[y]) < 1e-6 && Math.abs(f.pausenStunden[y] - z.pausenStunden[y]) < 1e-9); }),
  'übernommen: Arbeitsstunden als Einsatzstunden, Pausenstunden daneben');
ok(H0.projekt.personal.every((f) => !('pausenStunden' in f.abgleich.werte)) && UE.uebersteuerungen(H0.projekt).length === 0, 'Pausenstunden stehen fest aus der Übergabe, ohne Übersteuerung');
ok(JSON.stringify(H0.projekt.quellen.prozesszeitentool.pause) === JSON.stringify(UP.pause), 'Pausenregelung der Planung ist am Stand der Übernahme vermerkt');
ok(H0.hinweise.some((h) => /^Pause: Das Prozesszeitentool plant 30 Minuten Pause je Schicht \(gemeinsame Pause, die Arbeit ruht\)\. .*1\.560 Pausenstunden in 2027 für 3 Funktionen\. Die Pause ist in der Kalkulation unbezahlt/.test(h)),
  'Hinweis: Pause der Planung, Pausenstunden und Behandlung in der Kalkulation ' + JSON.stringify(H0.hinweise.filter((h) => /^Pause/.test(h))));
ok(!H0.hinweise.some((h) => /^Stunden je Tag/.test(h)), 'Stunden je Tag 8 h wie die Arbeitszeit je Schicht: kein Hinweis');
ok(SC.pruefe(H0.projekt).fehler.length === 0, 'Projektakte mit Pausenstunden gültig ' + JSON.stringify(SC.pruefe(H0.projekt).fehler).slice(0, 200));
const RH0 = K.rechne(H0.projekt);
ok(!RH0.gesperrt, 'Kern rechnet mit Pausenstunden ' + JSON.stringify(RH0.fehler || []).slice(0, 200));
// unbezahlt (ohne Angabe und ausdrücklich): bezahlt werden die Arbeitsstunden
const PU = copy(H0.projekt); PU.lohn.pause = 'unbezahlt';
const RU = K.rechne(PU);
RH0.personal.forEach((p) => {
  const f = H0.projekt.personal.find((x) => x.id === p.id), u = RU.personal.find((x) => x.id === p.id);
  J.forEach((y) => {
    near(p.jahre[y].fteBrutto, f.stunden[y] / RH0.kalender[y].prodStunden, p.name + ' ' + y + ' unbezahlt: Brutto-FTE = Arbeitsstunden ÷ produktive Stunden je Kopf');
    near(p.kosten[y], p.jahre[y].agLohnStunde * f.stunden[y], p.name + ' ' + y + ' unbezahlt: Kosten = AG-Lohn × Arbeitsstunden', 1e-6);
    near(u.kosten[y], p.kosten[y], p.name + ' ' + y + ': „unbezahlt“ rechnet wie ohne Angabe');
    ok(p.jahre[y].pausenQuote === 0, p.name + ' ' + y + ' unbezahlt: keine bezahlte Pause');
  });
});
// bezahlt mit Schichtzuschlag: Köpfe wie zuvor, bezahlt werden Arbeit und Pause; der Satz des Zuschlags bleibt, steuerfrei nur die Arbeit
const PB = copy(H0.projekt); PB.lohn.pause = 'bezahlt';
ok(SC.pruefe(PB).fehler.length === 0, 'Projektakte mit bezahlter Pause gültig');
const RBz = K.rechne(PB);
ok(!RBz.gesperrt, 'Kern rechnet mit bezahlter Pause');
RBz.personal.forEach((p) => {
  const f = PB.personal.find((x) => x.id === p.id), p0 = RH0.personal.find((x) => x.id === p.id);
  J.forEach((y) => {
    const z = p.jahre[y], z0 = p0.jahre[y], q = f.pausenStunden[y] / f.stunden[y];
    near(z.fteBrutto, z0.fteBrutto, p.name + ' ' + y + ' bezahlt: Brutto-FTE unverändert (die Köpfe folgen den Arbeitsstunden)');
    near(z.pausenQuote, q, p.name + ' ' + y + ' bezahlt: Pause je Arbeitsstunde');
    near(p.kosten[y], z.agLohnStunde * (f.stunden[y] + f.pausenStunden[y]), p.name + ' ' + y + ' bezahlt: Kosten = AG-Lohn × (Arbeit + Pause)', 1e-6);
    near(p.stundensatz[y], z.agLohnStunde * (1 + q), p.name + ' ' + y + ' bezahlt: Stundensatz je Arbeitsstunde trägt die Pause');
    near(z.schichtzuschlag, z0.schichtzuschlag, p.name + ' ' + y + ' bezahlt: Schichtzuschlag je bezahlter Stunde unverändert');
    near(z.steuerfrei, z0.steuerfrei / (1 + q), p.name + ' ' + y + ' bezahlt: steuerfrei nur der Zuschlag für geleistete Arbeit');
  });
  ok(p.kosten[2027] > p0.kosten[2027] * 1.05 && p.kosten[2027] < p0.kosten[2027] * 1.08, p.name + ': bezahlte Pause von 30 Minuten kostet rund 6 % (' + ((p.kosten[2027] / p0.kosten[2027] - 1) * 100).toFixed(2) + ' %)');
});
// bezahlt ohne Schichtzuschlag: der Zuschlag gilt nur für die Arbeitsstunden
const PO = copy(H0.projekt); PO.lohn.pause = 'bezahltOhneZuschlag';
const RO = K.rechne(PO), pVo = RO.personal.find((p) => /Versand/.test(p.name)), pVb = RBz.personal.find((p) => /Versand/.test(p.name)), pV0 = RH0.personal.find((p) => /Versand/.test(p.name));
J.forEach((y) => {
  const f = PO.personal.find((x) => x.id === pVo.id), q = f.pausenStunden[y] / f.stunden[y];
  ok(pV0.jahre[y].schichtzuschlag > 0, 'Versand ' + y + ': Kontibetrieb mit Schichtzuschlag');
  near(pVo.jahre[y].schichtzuschlag, pV0.jahre[y].schichtzuschlag / (1 + q), 'Versand ' + y + ' ohne Zuschlag in der Pause: Satz je bezahlter Stunde sinkt auf den Anteil der Arbeit');
  near(pVo.jahre[y].steuerfrei, pVb.jahre[y].steuerfrei, 'Versand ' + y + ': steuerfreier Satz in beiden Fällen gleich');
  near(pVo.jahre[y].schichtzuschlag * (f.stunden[y] + f.pausenStunden[y]), pV0.jahre[y].schichtzuschlag * f.stunden[y], 'Versand ' + y + ': Summe des Schichtzuschlags wie bei unbezahlter Pause', 1e-6);
  ok(pVo.kosten[y] < pVb.kosten[y] && pVo.kosten[y] > pV0.kosten[y], 'Versand ' + y + ': Kosten zwischen unbezahlter Pause und bezahlter Pause mit Zuschlag');
});
// Hinweis nennt die Behandlung; bei abweichender Arbeitszeit je Schicht meldet die Übernahme die Stunden je Tag
const H1 = UE.uebernimm(projektPause('bezahltOhneZuschlag'), UP, { lohngruppen: LG });
ok(H1.hinweise.some((h) => /^Pause: .*Die Pause ist in der Kalkulation bezahlt \(ohne Schichtzuschlag\): Die Pausenstunden zählen zur bezahlten Zeit, die Köpfe folgen den Arbeitsstunden/.test(h)), 'Hinweis bei bezahlter Pause');
const PT = projektPause(); PT.kalender.stundenTag = 7.5;
ok(UE.uebernimm(PT, UP, { lohngruppen: LG }).hinweise.some((h) => /^Stunden je Tag: Die Kalkulation rechnet je Anwesenheitstag mit 7,5 h Arbeitszeit, das Prozesszeitentool plant 8 h Arbeitszeit je Schicht/.test(h)), 'Hinweis: Stunden je Tag weichen von der Arbeitszeit je Schicht ab');
// Übergabe ohne Pause nach einer mit Pause: Pausenstunden und Vermerk entfallen
const H2 = UE.uebernimm(PB, U2, { lohngruppen: LG });
ok(H2.projekt.personal.every((f) => f.pausenStunden === undefined) && H2.projekt.quellen.prozesszeitentool.pause.minutenJeSchicht === 0 && !H2.hinweise.some((h) => /^Pause/.test(h)), 'Übergabe ohne Pause: keine Pausenstunden, kein Hinweis');
const RH2 = K.rechne(H2.projekt);
ok(RH2.personal.every((p) => J.every((y) => p.jahre[y].pausenQuote === 0)) && H2.projekt.lohn.pause === 'bezahlt', 'ohne Pausenstunden wirkt die Einstellung nicht; sie bleibt in der Projektakte');
// Wirkung nur auf Funktionen aus den Personenstunden des Prozesszeitentools: von Hand gewählter Bedarf und Excel-Modus bleiben
const PM = copy(PB); PM.personal[0].bedarf = 'netto';
ok(K.rechne(PM).personal[0].jahre[2027].pausenQuote === 0, 'Bedarf von Hand auf netto gestellt: keine bezahlte Pause aus der Übergabe');
// Beschädigte Pausenangaben: übergangen und benannt, die Übernahme rechnet weiter
const X0 = copy(UP); X0.pause = { regel: 'irgendwie', minutenJeSchicht: -5, schichtzeit: 'acht' }; X0.zeilen[0].pausenStunden = 'x'; X0.zeilen[1].pausenStunden = { 2027: -3, 2028: 'x', 2029: 498 };
const X = UE.uebernimm(projektPause('bezahlt'), X0, { lohngruppen: LG });
ok(X.hinweise.some((h) => /teilweise unlesbar: pause\./.test(h)) && !((X.projekt.quellen || {}).prozesszeitentool || {}).pause, 'unlesbare Pausenregelung: benannt und nicht vermerkt ' + JSON.stringify(X.hinweise.filter((h) => /unlesbar/.test(h))).slice(0, 300));
ok(X.projekt.personal[0].pausenStunden === undefined && JSON.stringify(X.projekt.personal[1].pausenStunden) === '{"2029":498}', 'unlesbare Pausenstunden entfallen, lesbare Jahre bleiben');
const RX = K.rechne(X.projekt);
ok(!RX.gesperrt && SC.pruefe(X.projekt).fehler.length === 0 && RX.personal.every((p) => J.every((y) => isFinite(p.kosten[y]) && p.kosten[y] > 0)), 'beschädigte Pausenangaben: Projektakte gültig, Kern rechnet');
// Stunden je Zeitart (Nr. 67): Summe = Personenstunden, fest an der Funktion; ohne Angabe oder mit falscher Summe entfällt das Feld
const zSum = (o) => Object.values(o).reduce((a, v) => a + v, 0);
ok(UP.zeilen.every((z) => J.every((y) => Math.abs(zSum(z.zeitarten[y]) - z.abdeckungsStunden[y]) < 1e-3)) && UP.betrieb.nacht.von === 22, 'Übergabe: Summe der Zeitarten = Personenstunden');
ok(H0.projekt.personal.every((f) => J.every((y) => Math.abs(zSum(f.zeitarten[y]) - f.stunden[y]) < 1e-3)) && SC.pruefe(H0.projekt).fehler.length === 0, 'Übernahme: Zeitarten an der Funktion, Projektakte gültig');
const Z0 = copy(UP); Z0.zeilen[0].zeitarten[J[0]].werktag += 5000; delete Z0.zeilen[1].zeitarten; Z0.zeilen[2].zeitarten = 7;
const ZX = UE.uebernimm(projektPause('unbezahlt'), Z0, { lohngruppen: LG }), zf = (i) => ZX.projekt.personal.find((f) => f.pzt === UP.zeilen[i].id).zeitarten;
ok(zf(0)[J[0]] === undefined && !!zf(0)[J[1]] && zf(1) === undefined && zf(2) === undefined && ZX.hinweise.some((h) => /zeitarten/.test(h)), 'falsche Summe und unlesbare Zeitarten: übergangen und benannt, der Rest bleibt');
const R1 = K.rechne(ZX.projekt), R2 = K.rechne(UE.uebernimm(projektPause('unbezahlt'), copy(UP), { lohngruppen: LG }).projekt);
ok(R1.personal.every((p, i) => J.every((y) => p.kosten[y] === R2.personal[i].kosten[y])), 'Zeitarten ändern keine Kosten');
// Mindestbesetzung (Nr. 93): fest an der Funktion, Unlesbares entfällt, eine Übergabe ohne sie nimmt sie wieder weg; bei Planmenge gleiche Kosten
const MB = copy(UP), mf = (P, i) => P.personal.find((f) => f.pzt === UP.zeilen[i].id); MB.zeilen[0].mindestbesetzungStunden = { [J[0]]: UP.zeilen[0].abdeckungsStunden[J[0]] / 2 }; MB.zeilen[1].mindestbesetzungStunden = { [J[0]]: -5, [J[1]]: 'x' };
const MX = UE.uebernimm(projektPause('unbezahlt'), copy(MB), { lohngruppen: LG }), RM = K.rechne(MX.projekt);
ok(mf(MX.projekt, 0).mindestbesetzungStunden[J[0]] > 0 && mf(MX.projekt, 1).mindestbesetzungStunden === undefined && SC.pruefe(MX.projekt).fehler.length === 0, 'Mindestbesetzung: lesbare Stunden an der Funktion, Projektakte gültig');
near(RM.personal.find((p) => p.id === mf(MX.projekt, 0).id).mindestAnteil[J[0]], 0.5, 'Mindestbesetzung bindet die Hälfte der Stunden', 1e-6);
ok(RM.personal.every((p, i) => J.every((y) => p.kosten[y] === R2.personal[i].kosten[y])), 'Mindestbesetzung ändert die Kosten der Planmenge nicht');
ok(mf(UE.uebernimm(MX.projekt, copy(UP), {}).projekt, 0).mindestbesetzungStunden === undefined, 'neue Übergabe ohne Mindestbesetzung: Feld entfällt');
const PX = copy(PB); PX.lohn.pause = 'manchmal';
ok(K.pruefe(PX).fehler.some((t) => /Lohn Pause: „manchmal“ unbekannt/.test(t)) && SC.pruefe(PX).fehler.length > 0, 'unbekannte Angabe zur Pause: Kern und Schema melden sie');

// --- Funktion mit neuem Schichtmodell: Eintrag, Lohngruppe und Zulage bleiben ---
{
  const eins = UE.uebernimm(projektPzt(), U2, { zeit: '2026-12-30T10:00:00.000Z', datei: 'a.json', lohngruppen: LG }).projekt;
  const U = copy(U2), z = U.zeilen.find((x) => U.zeilen.filter((y) => y.funktionId === x.funktionId).length === 1), altId = z.id;
  const p = eins.personal.find((x) => x.pzt === altId), vt = JSON.stringify(eins.verteilung[p.id]);
  p.zulage = 1.5;
  z.schichtmodell = 'Standort B'; z.id = z.funktionId + '|Standort B'; z.abdeckungsStunden[2029] = 0;
  const r = UE.uebernimm(eins, U, { zeit: '2026-12-30T11:00:00.000Z', datei: 'b.json' }), q = r.projekt.personal.find((x) => x.pzt === z.id);
  ok(q && q.id === p.id && q.lg === p.lg && q.zulage === 1.5, 'Neues Schichtmodell: Eintrag bleibt mit Lohngruppe und Zulage');
  ok(q && /\(Standort B\)$/.test(q.name), 'Name nennt das neue Schichtmodell');
  ok(vt === JSON.stringify(r.projekt.verteilung[p.id]), 'Verteilung bleibt');
  ok(r.projekt.personal.length === eins.personal.length && r.zuordnung.every((x) => !x.neu), 'Nichts neu angelegt, nichts entfernt');
  ok(r.hinweise.some((h) => /Schichtmodell im Prozesszeitentool geändert/.test(h)), 'Hinweis auf das geänderte Schichtmodell');
  // Zwei neue Zeilen derselben Funktion: nicht eindeutig, der Nutzer ordnet zu
  const V = copy(U), w = copy(z); w.schichtmodell = 'Standort C'; w.id = w.funktionId + '|Standort C'; V.zeilen.push(w);
  const zwei = UE.uebernimm(eins, V, { zeit: '2026-12-30T11:00:00.000Z', datei: 'c.json' });
  ok(zwei.zuordnung.filter((x) => x.neu).length === 2, 'Zwei neue Zeilen derselben Funktion bleiben zur Zuordnung offen');
}
// --- Jahr ohne Personenstunden: Zuschlag 0 statt Vorjahr ---
{
  const P = projektPzt(); P.zuschlagswerk = copy(WERK);
  const U = copy(U2); U.zeilen.forEach((z) => { z.abdeckungsStunden[2029] = 0; z.fteNetto[2029] = 0; if (z.einsatz) delete z.einsatz[2029]; });
  const r = UE.uebernimm(P, U, { zeit: '2026-12-30T10:00:00.000Z', datei: 'a.json', lohngruppen: LG }).projekt;
  const mit = r.personal.filter((x) => x.schichtzuschlag && typeof x.schichtzuschlag === 'object');
  ok(mit.length > 0 && mit.every((x) => x.schichtzuschlag[2029] === 0), 'Zuschlag in einem Jahr ohne Stunden ist 0');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Übernahme ohne Tarif: ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
