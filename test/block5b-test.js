/* Block 5b: Hinweise und Rechenhilfen aus der Fremdeinschätzung vom 12.12.2026 (ARBEITSPLAN.md), Kernteil R8–R12.
   R13 steht im Schematext, U13–U15 im E2E-Test (Oberfläche). Aufruf: node test/block5b-test.js */
const K = require('../src/kalk-kern.js'), MC = require('../src/monte-carlo.js'), A = require('./fall-a.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => ok(typeof ist === 'number' && Math.abs(ist - soll) <= (tol || 1e-9) * Math.max(1, Math.abs(soll)), label + ' (ist ' + ist + ', soll ' + soll + ')');
const R0 = K.rechne(A.projekt()), J = R0.jahre, jEnde = J[J.length - 1];

// ── R8: Abschreibung über das Vertragsende ohne Restwert ──
{
  const re = /Abschreibung bis \d{4}, der Vertrag endet/;
  ok(!R0.hinweise.some((h) => re.test(h)), 'R8: Referenzfall ohne Hinweis');
  const P = A.projekt(); P.capex[0].bisJahr = jEnde + 4; P.capex[0].restwert = 0;
  const R = K.rechne(P);
  ok(R.hinweise.some((h) => re.test(h) && h.indexOf(P.capex[0].name) >= 0), 'R8: Hinweis bei bisJahr nach dem Vertragsende ohne Restwert');
  P.capex[0].restwert = 1000;
  ok(!K.rechne(P).hinweise.some((h) => re.test(h)), 'R8: mit Restwert kein Hinweis');
}

// ── R9: Wochenstunden im Implementierungsteam aus dem Kalender ──
{
  const P = A.projekt(), oh = P.overhead[0];
  P.kalender.overhead = Object.assign({}, P.kalender.overhead, { stundenTag: 7.5 });
  P.implementierung = Object.assign({}, P.implementierung, { team: [{ name: 'Standortleitung', funktion: oh.id, mannwochen: 4 }] });
  const t = (R) => R.implementierung[0].posten.find((x) => x.name === 'Standortleitung');
  ok(t(K.rechne(P)).wochenstunden === 37.5, 'R9: Overhead im Team mit 7,5 h × 5 aus dem eigenen Kalender (' + t(K.rechne(P)).wochenstunden + ')');
  ok(t(K.rechne(P, { excel: true })).wochenstunden === 40, 'R9: Excel-Modus wie V6.1 mit 40 h');
  const P2 = JSON.parse(JSON.stringify(P)); P2.implementierung.team[0].wochenstunden = 42;
  ok(t(K.rechne(P2)).wochenstunden === 42, 'R9: Wochenstunden je Teamzeile bleiben überschreibbar');
}

// ── R10: Anlauf mit FTE aus der Übergabe ──
{
  const re = /Anlauf wirkt auch auf FTE und Stunden aus der Übergabe/;
  const P = A.projekt(); P.anlauf = { leistungsgrad: 0.8, monate: 3 };
  ok(!K.rechne(P).hinweise.some((h) => re.test(h)), 'R10: Anlauf ohne Übergabe ohne Hinweis');
  const f = P.personal.find((x) => x.herkunft !== 'fremd'); f.fteBrutto = 4;
  ok(!K.rechne(P).hinweise.some((h) => re.test(h)), 'R10: Brutto-FTE von Hand sind keine Übergabe, kein Hinweis');
  f.pzt = 'z1'; f.quelleFte = 'prozesszeitentool';
  const R0 = K.rechne(P), x0 = R0.personal.find((x) => x.id === f.id);
  ok(!R0.hinweise.some((h) => re.test(h)) && R0.hinweise.some((h) => /Anlauf wirkt nicht auf Funktionen aus dem Prozesszeitentool/.test(h) && h.indexOf(f.name) >= 0) &&
    Object.values(x0.jahre).every((z) => z.anlaufFaktor === 1), 'Abschnitt N: Anlauf wirkt ohne Schalter nicht auf die Übernahme, Hinweis nennt die Funktion');
  P.anlauf.auchPzt = true;
  const R = K.rechne(P);
  ok(R.hinweise.some((h) => re.test(h) && h.indexOf(f.name) >= 0) && Object.values(R.personal.find((x) => x.id === f.id).jahre).some((z) => z.anlaufFaktor > 1), 'R10: mit „auch auf die Übernahme“ wirkt der Anlauf, Hinweis auf doppelte Zählung');
  delete P.anlauf;
  ok(!K.rechne(P).hinweise.some((h) => re.test(h)), 'R10: Übergabe ohne Anlauf ohne Hinweis');
}

// ── R11: Sprungstellen der Stufen als Stützstellen der Bandpreise ──
{
  const P = A.projekt();
  Object.keys(P.verteilung).forEach((id) => { P.verteilung[id] = { fix: 1, anteile: { pb3: 1 } }; });
  P.verteilung['p-lager'] = { treiber: { pb1: 0.05, pb2: 0.01 } };   // Stufe 1 FTE
  const raster = []; for (let i = 0; i <= 90; i++) raster.push(0.8 + 0.45 * i / 90);
  // ein Band mit von = bis rechnet genau einen Punkt: so entsteht ein feines Raster zum Vergleich
  P.preise[0].baender = [{ von: 0.8, bis: 1.25 }].concat(raster.map((f) => ({ von: f, bis: f })));
  const b = K.rechne(P).kostentraeger.find((p) => p.id === 'pb1').baender;
  const maxRaster = Math.max(...b.slice(1).map((x) => x.preis));
  const maxFuenf = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => b[1 + Math.round(t * 90)].preis));
  ok(b[0].preis >= maxRaster, 'R11: Bandpreis mindestens das Maximum im Raster aus 91 Punkten (' + b[0].preis + ' / ' + maxRaster + ')');
  ok(maxFuenf < maxRaster, 'R11: Die fünf festen Stützstellen allein verfehlten das Maximum (' + maxFuenf + ')');
  ok(b[0].preis >= b[0].selbstkostenJeEinheit, 'R11: Bandpreis nicht unter den Selbstkosten je Einheit');
  ok([0.8, 0.9125, 1.025, 1.1375, 1.25].every((f) => Math.abs(b[0].massgeblichBei - f) > 1e-6), 'R11: maßgeblich ist eine Sprungstelle (' + b[0].massgeblichBei + ')');
}

// ── R12: Obergrenze des Risikosatz-Vorschlags aus den höchsten Sätzen ──
{
  const P = A.projekt(); P.saetze.personal = Object.assign({}, P.saetze.personal, { gewinn: 0.6 });   // Personal 69,5 % ohne Risiko
  const R = K.rechne(P); let s = 0; R.jahre.forEach((j) => K.BLOECKE.forEach((bl) => { s += R.bloecke[bl][j].risiko; }));
  const v = MC.risikosatzVorschlag(P, { risikopruefung: { puffer: s * 3 } });
  ok(v.satz > 0 && v.erreichbar && !/gesperrt/.test(v.grund || ''), 'R12: Vorschlag trotz hohem Gewinnsatz im Personalblock (' + JSON.stringify(v).slice(0, 120) + ')');
  ok(v.betrag >= v.ziel, 'R12: Vorschlag deckt den Betrag');
  const P2 = A.projekt(); P2.saetze.personal = Object.assign({}, P2.saetze.personal, { gewinn: 0.6, risiko: 0.02 });
  const v2 = MC.risikosatzVorschlag(P2, { risikopruefung: { puffer: s } });
  ok(v2.satz !== null && !/gesperrt/.test(v2.grund || ''), 'R12: eigener Risikosatz im Personalblock begrenzt die Obergrenze nicht (' + (v2.grund || v2.satz) + ')');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Block 5b: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
