/* Ist-Kosten im Risiko (ENTSCHEIDUNGEN Nr. 102), Deckung je Preisbaustein (103), Gerätestunden (104), Bereiche (105), Kennzahlen (106).
 * Sollwerte von Hand gerechnet. */
const K = require('../src/kalk-kern.js'), RI = require('../src/risiko.js'), GV = require('../src/plan-guv.js'), UE = require('../src/uebernahme.js'), SC = require('../src/schema.js');
let n = 0, fails = 0;
const ok = (b, was) => { n++; if (!b) { fails++; console.log('FEHLER', was); } };
const near = (a, b, was, tol = 0.01) => ok(typeof a === 'number' && Math.abs(a - b) <= tol, was + ' ist ' + a + ' soll ' + b);
const js = [2027, 2028], je = (v) => ({ 2027: v, 2028: v }), kopie = (x) => JSON.parse(JSON.stringify(x));
const rechne = (P, o) => { const R = K.rechne(P, o); if (R.gesperrt) throw new Error(R.fehler.join('; ')); return R; };
const projekt = (o) => Object.assign({ zeitraum: { sop: '2027-01-01', eop: '2028-12-31' }, saetze: { standard: { gewinn: 0.1, risiko: 0.02, hv: 0.03, bu: 0.01, nl: 0.02 } }, personal: [], overhead: [], capex: [],
  positionen: [{ id: 'a', name: 'Eigen', block: 'opex', bezug: 'jahr', preisMonat: 100000, menge: 1 }, { id: 'f', name: 'Fremd', block: 'fremd', bezug: 'jahr', preisMonat: 50000, menge: 1 }],
  preise: [{ id: 'pa', name: 'Basis', art: 'stueck', mengen: je(1000) }], verteilung: { a: { anteile: { pa: 1 }, fix: 0.6 }, f: { anteile: { pa: 1 }, fix: 0 } } }, o || {});

// ── Nr. 102: Fremdleistung 50.000 € im Jahr wird 10 % teurer ──
const mitHandling = (ist) => { const P = projekt(); P.saetze.fremd = Object.assign({ handling: 0.08, begruendung: 'Vertrag' }, ist ? { istkosten: true } : {}); return P; };
const wirkung = (P) => { const B = RI.basis(P), p = [{ id: 'block.fremd', art: 'faktor', lo: 0.9, hi: 1.1 }]; return { plan: RI.lauf(B, [], [], []), hoch: RI.lauf(B, p, [1.1], []), tief: RI.lauf(B, p, [0.9], []) }; };
{
  const ohne = wirkung(mitHandling(false)), mit = wirkung(mitHandling(true)), U = rechne(mitHandling(true));
  near(rechne(mitHandling(false)).laufzeitumsatz.angebot, U.laufzeitumsatz.angebot, 'Haken ändert den Angebotspreis nicht');
  near(U.kostentraeger[0].umsatzIst, 100000 * 1.08, 'Umsatz nach Ist-Kosten = Kosten × (1 + Handling)');
  near(mit.plan.ergebnis, ohne.plan.ergebnis, 'bei Planwerten kein Ausgleich');
  near(ohne.hoch.ergebnis - ohne.plan.ergebnis, -10000, 'ohne Haken trägt das Angebot die Mehrkosten');
  const d = mit.hoch.ergebnis - mit.plan.ergebnis; ok(d > 0 && d < 800.01, 'mit Haken erstattet der Kunde die Mehrkosten samt Handling, Umlagen gehen ab: ' + d);
  near(mit.hoch.umsatz - mit.plan.umsatz, 10800, 'Erstattung 10.000 € + 8 %');
  near(mit.tief.umsatz - mit.plan.umsatz, -10800, 'geringere Kosten senken den Umsatz');
  const P = mitHandling(true); P.preise[0].preisVonHand = 200; const w = wirkung(P); near(w.plan.umsatz, 400000, 'Preis von Hand: Plan bleibt'); near(w.hoch.umsatz - w.plan.umsatz, 10800, 'Preis von Hand: Erstattung wie sonst');
  const Q = projekt(); Q.positionen[1].saetze = { handling: 0.08, istkosten: true, begruendung: 'Vertrag' }; near(rechne(Q).kostentraeger[0].umsatzIst, 108000, 'Haken je Kostenposition');
  const S = projekt(); S.saetze.fremd = { istkosten: true }; near(rechne(S).kostentraeger[0].umsatzIst, 0, 'ohne Handling keine Wirkung');
  const M = mitHandling(true), B = RI.basis(M), m = RI.lauf(B, [{ id: 'menge.gesamt', art: 'faktor', lo: 0.8, hi: 1.2 }], [0.8], []); ok(Number.isFinite(m.ergebnis), 'mit Mengenänderung rechenbar');
}
ok([].concat(RI.parameterVorschlag(projekt())).some((p) => p.id === 'block.fremd' && p.label === 'Fremdleistungen'), 'Fremdleistung steht von selbst im Risiko');

// ── Nr. 103: Kosten 300.000 €, davon fix 120.000 € ──
{
  const P = projekt(), R = rechne(P), D = GV.deckungBausteine(P, R, (f) => rechne(P, { mengen: f })), z = D.zeilen[0];
  near(z.voll, 150, 'volle Kosten je Einheit'); near(z.variabel, 90, 'variable Kosten je Einheit'); near(z.fixAnteil, 0.4, 'Fixanteil'); near(z.beitrag, z.preis - 90, 'Deckungsbeitrag');
  [[0.9, 12000], [0.8, 24000], [0.7, 36000]].forEach((s, i) => { near(z.fehlt[s[0]], s[1], 'fehlt bei ' + s[0], 0.5); near(D.stufen[i].fehlt, s[1], 'Summe', 0.5); });
  P.preise[0].mindestmengen = je(850); const D2 = GV.deckungBausteine(P, rechne(P), (f) => rechne(P, { mengen: f }));
  near(D2.zeilen[0].fehlt[0.8], 24000 - 0.05 * 300000, 'Mindestmenge deckt einen Teil', 0.5); ok(D2.zeilen[0].gesichert, 'als gesichert gekennzeichnet');
  const M = projekt(); M.preise[0].art = 'monat'; M.preise[0].mengen = je(12); const D3 = GV.deckungBausteine(M, rechne(M), () => { throw new Error('kein Lauf nötig'); }); ok(!D3.zeilen[0].nachMenge && D3.stufen[0].fehlt === 0, 'Preis je Monat hängt nicht an der Menge');
}

// ── Nr. 104: Stapler 12.000 € im Jahr, 3.000 Einsatzstunden; Strom 5 kWh je Stunde zu 0,20 € ──
{
  const P = projekt({ kalender: { kundenAT: 240 } }); P.positionen.push({ id: 'g', name: 'Stapler', block: 'opex', art: 'leasing', preisMonat: 500, menge: 2 }); P.verteilung.g = { anteile: { pa: 1 } };
  const alt = rechne(P).regiesaetze[0]; ok(!alt.quelle && alt.auslastung === 0.4, 'ohne Einsatzstunden gilt die pauschale Auslastung');
  P.positionen[2].einsatzstunden = je(3000); const r = rechne(P).regiesaetze[0];
  near(r.kostenStunde, 4, 'Gerät je Stunde'); near(r.vollkostenStunde, 4.8, 'mit pauschalen Betriebskosten'); near(r.stunden, 1500, 'Stunden je Gerät'); ok(r.quelle === 'prozesszeitentool', 'Quelle benannt');
  P.positionen.push({ id: 's', name: 'Strom', block: 'opex', bezug: 'nutzung', bezugsgroesse: 'g', preisMonat: 0.2, menge: 5 }); P.verteilung.s = { anteile: { pa: 1 } };
  const R = rechne(P); near(R.positionen.find((x) => x.id === 's').kosten[2027], 3000, 'Strom = 3.000 h × 5 kWh × 0,20 €'); near(R.regiesaetze.find((x) => x.id === 'g').vollkostenStunde, 5, 'Strom ersetzt den pauschalen Zuschlag');
  delete P.positionen[2].einsatzstunden; ok(K.rechne(P).gesperrt, 'Bezug auf ein Gerät ohne Einsatzstunden wird gemeldet');
}

// ── Nr. 105: Bereiche ──
{
  const P = projekt(); P.kalender = { feiertage: 10 }; P.lohn = { svAG: 0.21 };
  P.personal = [{ id: 'p1', name: 'Lager', herkunft: 'fremd', stundensatz: 30, stunden: je(4000), bereiche: ['Halle A', 'Halle B'], bereichStunden: { 2027: { 'Halle A': 3000, 'Halle B': 1000 }, 2028: { 'Halle A': 2000, 'Halle B': 2000 } } }, { id: 'p2', name: 'Büro', herkunft: 'fremd', stundensatz: 40, stunden: je(1000), bereiche: ['Halle B'] }];
  P.verteilung.p1 = { anteile: { pa: 1 } }; P.verteilung.p2 = { anteile: { pa: 1 } }; P.positionen[1].los = 'Halle A';
  const R = rechne(P), B = GV.bereiche(P, R), b = (x) => B.find((y) => y.name === x); ok(B.map((x) => x.name).join('|') === 'Halle A|Halle B|', 'Bereiche sortiert, ohne Bereich zuletzt');
  near(b('Halle A').kosten[2027], 90000 + 50000, 'Halle A: drei Viertel der Stunden und die Fremdleistung'); near(b('Halle B').kosten[2028], 60000 + 40000, 'Halle B 2028'); near(b('').kosten[2027], 100000, 'ohne Bereich');
  near(B.reduce((s, x) => s + x.summe, 0), R.ueberleitung.selbstkosten, 'Summe = Selbstkosten');
  const Z = GV.kennzahlenJahre(P, R); near(Z.fte[2027], 5000 / R.kalender[2027].prodStunden, 'FTE aus Fremdstunden', 1e-9); near(B.reduce((s, x) => s + (x.fte[2027] || 0), 0), Z.fte[2027], 'FTE je Bereich ergeben die Summe', 1e-9);
  near(Z.fremdanteil[2027], 210000 / 310000, 'Fremdanteil', 1e-6); near(Z.jeFte[0].je[2027], 1000 / Z.fte[2027], 'Einheiten je FTE', 1e-6);
  const M = R.ueberleitung.margeJahr[2027]; near(Z.aufschlag[2027], M.umsatz - M.selbstkosten, 'Umlagen + Risiko + Gewinn'); near(Z.aufschlagAnteil[2027], Z.aufschlag[2027] / M.umsatz, 'Anteil', 1e-9);
}

// ── Übernahme: Stunden je Bereich und Gerätestunden ──
{
  const U = { format: 'prozesszeitentool-uebergabe', formatVersion: 2, jahre: js, pbs: [{ id: 'pa', name: 'Basis', mengen: je(1000) }],
    zeilen: [{ id: 'z1', funktionId: 'q1', funktion: 'Lager', kalkulation: 'Lager', schichtmodell: '2-Schicht', bereiche: ['A', 'B'], koepfe: je(3), fteNetto: je(3), abdeckungsStunden: je(4000), bereichStunden: { 2027: { A: 3000, B: 1000 }, 2028: { A: 1, B: 1 } }, anteile: { 2027: { pa: 1 } } }],
    geraete: [{ id: 'eq', name: 'Stapler', anzahl: je(2), einsatzstunden: je(3000), anteile: { 2027: { pa: 1 } } }] };
  const x = UE.uebernimm(projekt(), kopie(U), {}), N = x.projekt || x.P || x, f = N.personal[0], g = N.positionen.find((y) => y.pzt === 'eq');
  ok(JSON.stringify(f.bereichStunden) === '{"2027":{"A":3000,"B":1000}}', 'Stunden je Bereich übernommen, Jahr mit falscher Summe übergangen: ' + JSON.stringify(f.bereichStunden));
  ok(g && g.einsatzstunden[2027] === 3000, 'Einsatzstunden des Geräts übernommen');
  UE.wechsleBeschaffung(N, g.id); ok(N.capex[0].einsatzstunden[2028] === 3000, 'bleiben beim Wechsel auf Kauf'); ok((SC.pruefe(N).fehler || []).length === 0, 'passt zum Schema: ' + JSON.stringify(SC.pruefe(N).fehler));
}
console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Block 4: alle ' + n + ' Prüfungen bestanden'); process.exit(fails ? 1 : 0);
