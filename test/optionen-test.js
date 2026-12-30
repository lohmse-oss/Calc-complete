/* Fixanteil neben Treibern (ENTSCHEIDUNGEN Nr. 91) und Optionen getrennt vom Angebot (Nr. 92), Sollwerte von Hand gerechnet. */
const K = require('../src/kalk-kern.js'), RI = require('../src/risiko.js'), GV = require('../src/plan-guv.js'), V = require('../src/varianten.js');
let n = 0, fails = 0;
const ok = (b, was) => { n++; if (!b) { fails++; console.log('FEHLER', was); } };
const near = (a, b, was, tol = 0.01) => ok(typeof a === 'number' && Math.abs(a - b) <= tol, was + ' ist ' + a + ' soll ' + b);
const js = [2027, 2028], je = (v) => ({ 2027: v, 2028: v });
// Zwei Preise mit je 1.000 Stück, Kosten 100.000 € und 20.000 € im Jahr; dazu eine geteilte Position von 10.000 € (je zur Hälfte)
const projekt = (o) => Object.assign({ zeitraum: { sop: '2027-01-01', eop: '2028-12-31' }, saetze: { standard: { gewinn: 0.1, risiko: 0.02, hv: 0.03, bu: 0.01, nl: 0.02 } }, personal: [], overhead: [], capex: [],
  positionen: [{ id: 'a', name: 'A', block: 'opex', bezug: 'jahr', preisMonat: 100000, menge: 1 }, { id: 'b', name: 'B', block: 'opex', bezug: 'jahr', preisMonat: 20000, menge: 1 }, { id: 'c', name: 'C', block: 'opex', bezug: 'jahr', preisMonat: 10000, menge: 1 }],
  preise: [{ id: 'pa', name: 'Basis', art: 'stueck', mengen: je(1000) }, { id: 'pb', name: 'Zusatz', art: 'stueck', mengen: je(1000) }],
  verteilung: { a: { anteile: { pa: 1 } }, b: { anteile: { pb: 1 } }, c: { anteile: { pa: 0.5, pb: 0.5 } } } }, o || {});
const rechne = (P, o) => { const R = K.rechne(P, o); if (R.gesperrt) throw new Error(R.fehler.join('; ')); return R; };

// ── Optionen ──
const P0 = projekt(), P1 = projekt(); P1.preise[1].option = true;
const R0 = rechne(P0), R1 = rechne(P1), U = R1.ueberleitung, O = U.optionen;
ok(R0.ueberleitung.optionen === null, 'ohne Option kein Block');
near(R0.ueberleitung.selbstkosten, 260000, 'ohne Option alle Kosten');
near(U.selbstkosten, 210000, 'Angebot ohne Kosten der Option'); near(O.selbstkosten, 50000, 'Kosten der Option');
near(U.selbstkosten + O.selbstkosten, R0.ueberleitung.selbstkosten, 'nichts geht verloren');
near(U.ebita + O.ebita, R0.ueberleitung.ebita, 'EBITA von Angebot und Option zusammen wie ohne Kennzeichen');
near(U.marge, R0.ueberleitung.marge, 'gleiche Sätze, gleiche Marge', 1e-4); near(js.reduce((s, j) => s + U.margeJahr[j].ebita, 0), U.ebita, 'Jahre ergeben die Laufzeit');
near(O.bleibt, 10000, 'halbe geteilte Position bleibt ohne Abruf'); ok(R1.hinweise.some((h) => /Optionen: 10\.000 €/.test(h)), 'Hinweis auf bleibende Kosten');
near(R1.oto.angebot.ebita, U.ebita / 2, 'Management-Summary wie die Überleitung');
const G = GV.guv(P1, R1); ok(G.kontrollen.every((k) => k.ok), 'Plan-GuV geht auf: ' + JSON.stringify(G.kontrollen.filter((k) => !k.ok)));
near(V.kennzahlen(R1).selbstkosten, 210000, 'Varianten ohne Option');
const B = RI.basis(P1), L = RI.lauf(B, [], [], []); near(B.selbstkosten, 210000, 'Risiko: Basis ohne Option'); near(L.ergebnis, U.ebita, 'Risiko: Plan gleich EBITA', 0.05);
// Zinsen einer Investition der Option zählen in keiner der beiden Rechnungen als Aufwand
const P2 = projekt(); P2.kapital = { zins: 0.06 }; P2.preise[1].option = true; P2.capex = [{ id: 'g', name: 'Gerät', preis: 24000, menge: 1, vonJahr: 2027, bisJahr: 2028, zinsen: true }]; P2.verteilung.g = { anteile: { pb: 1 } };
const R2 = rechne(P2); near(R2.ueberleitung.selbstkosten, 210000, 'Investition der Option nicht im Angebot'); near(R2.ueberleitung.optionen.selbstkosten, 74000, 'Abschreibung in der Option, ohne Zinsen');
near(R2.ueberleitung.zinsen, 0, 'Zinsen der Option nicht beim Angebot'); near(R2.ueberleitung.optionen.bleibt, 10000, 'eigene Investition entfällt ohne Abruf');
ok(GV.guv(P2, R2).kontrollen.every((k) => k.ok), 'Plan-GuV mit Zinsen geht auf');
ok(rechne(P1, { excel: true }).ueberleitung.optionen === null, 'Excel-Modus unverändert');

// ── Fixanteil neben Treibern: −10 % Menge ──
const mitFix = (fix, mindest) => { const P = projekt(); P.verteilung.a = { treiber: { pa: 0.001 } }; if (fix !== undefined) P.verteilung.a.fix = fix; if (mindest) P.verteilung.a.mindest = mindest; return P; };
const kosten = (P, f) => rechne(P, { mengen: { pa: f } }).szenario.selbstkosten - 60000;
near(kosten(mitFix(), 0.9), 180000, 'ohne Fixanteil folgt alles'); near(kosten(mitFix(1), 0.9), 200000, 'fix 100 %: nichts folgt'); near(kosten(mitFix(0.4), 0.9), 188000, 'fix 40 %: 60 % folgen');
near(kosten(mitFix(0), 0.9), 180000, 'fix 0 % wie ohne Angabe'); near(kosten(mitFix(0, 0.95), 0.9), 190000, 'Mindestbesetzung hält die Kosten'); near(kosten(mitFix(0.4), 1), 200000, 'Planmenge unverändert');
near(rechne(mitFix(0.4)).ueberleitung.ebita, rechne(mitFix()).ueberleitung.ebita, 'Fixanteil ändert das EBITA bei Planmenge nicht');
near(rechne(mitFix(0.4)).kostentraeger[0].selbstkosten.fix, 90000, 'fixe Selbstkosten: 40 % von 200.000 € und die geteilte Position');
const erg = (fix) => { const B2 = RI.basis(mitFix(fix)), p = [{ id: 'menge.alle', art: 'faktor' }]; return RI.lauf(B2, p, [0.9], []).ergebnis; };
near(erg(0) - erg(1), 20000, 'Risiko: 10 % weniger Menge trifft das Ergebnis um die fixen Kosten', 1);

// ── Mindestbesetzung aus dem Prozesszeitentool (Nr. 93): 10.000 h im Jahr zu 30 €, davon 9.500 h gebunden ──
const mitMind = (h, v) => { const P = projekt(); P.positionen = P.positionen.slice(1); P.personal = [{ id: 'f', name: 'F', herkunft: 'fremd', stundensatz: 30, steigerung: 0, stunden: je(10000) }]; if (h) P.personal[0].mindestbesetzungStunden = je(h);
  delete P.verteilung.a; P.verteilung.f = Object.assign({ quelle: 'prozesszeitentool', treiber: { pa: 10 } }, v); return P; };
near(kosten(mitMind(), 0.9), 540000, 'ohne Mindestbesetzung folgt das Personal ganz'); near(kosten(mitMind(9500), 0.9), 570000, 'Mindestbesetzung hält 95 % der Stunden');
near(kosten(mitMind(9500), 0.98), 588000, 'über der Mindestbesetzung folgt das Personal'); near(kosten(mitMind(9500, { mindest: 0 }), 0.9), 540000, 'Wert in der Verteilung geht vor');
near(rechne(mitMind(9500)).ueberleitung.ebita, rechne(mitMind()).ueberleitung.ebita, 'Planmenge unverändert'); near(rechne(mitMind(9500)).kostentraeger[0].selbstkosten.fix, 580000, 'fixe Selbstkosten enthalten die Mindestbesetzung');

console.log(fails ? fails + ' von ' + n + ' FEHLER' : 'Optionstest: ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
