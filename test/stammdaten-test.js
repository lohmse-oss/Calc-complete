/* Stammdaten einer Gesellschaft (src/stammdaten.js): technisch vorgesehen, in der Oberfläche abgeschaltet (OFFENE-PUNKTE.md).
   Die Werte im Test sind Beispiele, keine Stammdaten. Aufruf: node test/stammdaten-test.js */
const K = require('../src/kalk-kern.js');
const V = require('../src/varianten.js');
const SD = require('../src/stammdaten.js');
const SC = require('../src/schema.js');
const { projekt } = require('./fall-a.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => { n++; if (!(typeof ist === 'number' && Math.abs(ist - soll) <= (tol || 1e-9))) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); } };
const copy = (x) => JSON.parse(JSON.stringify(x));

// Beispieldatei (Mietnebenkosten: Gliederung wie die Referenzwerte der Vorlage V6.1, MIETE H44:J57; Summe 1,52 €/m² und Monat)
const S = {
  format: 'calc-stammdaten', formatVersion: 1, gesellschaft: { id: 'g1', name: 'Gesellschaft 1' }, stand: '2027-01',
  saetze: { standard: { gewinn: 0.05, risiko: 0.01, hv: 0.04, bu: 0.02, nl: 0.02, verhandlung: 0.03 } },
  zielmarge: 0.05, risikoschwelle: 0.2,
  lohn: { tarif: { 6: { 2028: 16.5 }, 9: 18 }, steigerungStandard: 0.03, svAG: 0.21, uvAG: 0.015 },
  kalender: { krankheit: 14, inflation: { 2028: 0.02, 2029: 0.021 } },
  kapital: { zins: 0.06 }, abruf: { ffzAuslastung: 0.45, ffzBetriebskosten: 0.2 },
  mietnebenkosten: [['Gebäudeversicherung', 0.12], ['Wasser', 0.03], ['Allgemeinstrom', 0.12], ['Heizkosten', 0.30], ['Müll', 0.05], ['Hausmeister', 0.10],
    ['Reinigung', 0.08], ['Außenpflege/Winterdienst', 0.08], ['Wartung', 0.20], ['Sicherheitsdienst', 0.15], ['Finanzierungskosten Objekt', 0.04], ['Grundsteuer', 0.25]]
    .map(([name, satz]) => ({ name, satz })),
  spannen: [{ id: 'krankheit', lo: -2, hi: 6, begruendung: 'Nachkalkulation 2024–2026' }, { id: 'tarif', lo: -0.005, hi: 0.02 }],
  historie: []
};

// ── Prüfung ──
ok(SD.pruefe(S).ok && SD.pruefe(S).fehler.length === 0, 'Beispieldatei ist gültig');
const f = (aend) => { const x = copy(S); aend(x); return SD.pruefe(x); };
ok(!f((x) => { x.format = 'calc-projekt'; }).ok, 'falsches Format');
ok(!f((x) => { x.formatVersion = 9; }).ok, 'neuere Formatversion');
ok(!f((x) => { delete x.stand; }).ok, 'ohne Stand');
ok(!f((x) => { x.gesellschaft = {}; }).ok, 'ohne Gesellschaft');
ok(f((x) => { x.zielmarge = 5; }).fehler.some((e) => /kein Anteil/.test(e)), 'Satz über 100 % (5 statt 0,05)');
ok(f((x) => { x.kalender.krankheit = -1; }).fehler.some((e) => /negativ/.test(e)), 'negative Tage');
ok(SD.pruefe(S).fehler.length === 0 && S.lohn.tarif[6][2028] > 1, 'Tarif in €/h ist kein Anteil');
ok(f((x) => { x.lohn.tarif[6] = { 'x': 16 }; }).fehler.some((e) => /kein Jahr/.test(e)), 'Jahresschlüssel geprüft');
ok(f((x) => { x.saetze.lager = {}; }).fehler.some((e) => /unbekannter Kostenblock/.test(e)), 'unbekannter Kostenblock');
ok(f((x) => { x.saetze.standard.marge = 0.1; }).fehler.some((e) => /unbekannter Satz/.test(e)), 'unbekannter Satz');
ok(f((x) => { delete x.saetze.standard.verhandlung; }).hinweise.some((h) => /nicht alle sechs/.test(h)), 'Hinweis bei unvollständigen Standardsätzen');
ok(f((x) => { x.spannen[0].hi = -3; }).fehler.some((e) => /kleiner als die obere/.test(e)), 'Spanne mit lo ≥ hi');
ok(f((x) => { x.mietnebenkosten.push({ name: 'Leer' }); }).fehler.some((e) => /Leer/.test(e)), 'Mietnebenkosten ohne Satz');
ok(f((x) => { x.historie.push({ kennzahlen: {}, ergebnis: 'super' }); }).fehler.some((e) => /unbekannt/.test(e)), 'Historie mit unbekanntem Ergebnis');
ok(!SD.pruefe(null).ok, 'kein Objekt');

// ── Anwenden: leere Felder füllen, Abweichungen melden, Spannen ergänzen ──
const P0 = projekt(); delete P0.zielmarge; delete P0.kapital.zins; P0.risiko = { parameter: [{ id: 'tarif', lo: 0, hi: 0.01, begruendung: 'Projekt' }] };
const A = SD.anwenden(P0, S);
ok(!A.gesperrt && A.projekt.zielmarge === 0.05 && A.projekt.kapital.zins === 0.06, 'leere Felder aus den Stammdaten');
ok(A.projekt.saetze.standard.gewinn === P0.saetze.standard.gewinn && A.abweichend.some((x) => x.pfad === 'saetze.standard.gewinn'), 'gesetzte Werte bleiben, Abweichung gemeldet');
ok(A.projekt.lohn.tarif[6][2028] === P0.lohn.tarif[6][2028] && A.projekt.lohn.tarif[9] === 18, 'Tarif je Lohngruppe ergänzt, vorhandene Lohngruppe bleibt');
ok(A.projekt.abruf.ffzAuslastung === 0.45, 'Auslastung für den Regiesatz');
ok(A.projekt.risiko.parameter.length === 2 && A.projekt.risiko.parameter[1].id === 'krankheit' && A.projekt.risiko.parameter[1].quelle === 'nachkalkulation' && A.projekt.risiko.parameter[1].stand === '2027-01', 'Spanne aus der Nachkalkulation ergänzt');
ok(A.projekt.risiko.parameter[0].begruendung === 'Projekt' && A.hinweise.some((h) => /Spanne tarif: im Projekt gesetzt/.test(h)), 'Spanne des Projekts bleibt');
ok(A.projekt.stammdatenStand === 'Gesellschaft 1 2027-01' && A.stand === A.projekt.stammdatenStand, 'Stand der Stammdaten vermerkt');
ok(P0.zielmarge === undefined, 'Projekt selbst bleibt unverändert');
ok(SC.pruefe(A.projekt).fehler.length === 0 && !K.rechne(A.projekt).gesperrt, 'Ergebnis ist schemakonform und rechnet');
const Au = SD.anwenden(P0, S, { ueberschreiben: true });
ok(Au.projekt.saetze.standard.gewinn === 0.05 && Au.projekt.kalender.krankheit === 14, 'überschreiben setzt alle Felder');
ok(SD.anwenden(P0, Object.assign(copy(S), { stand: '' })).gesperrt, 'ungültige Stammdaten sperren');
const ab = SD.abweichungen(A.projekt, S);
ok(ab.some((x) => x.pfad === 'saetze.standard.gewinn') && !ab.some((x) => x.pfad === 'zielmarge'), 'Abweichungen des Projekts von den Stammdaten');

// ── Vorlage aus einem Projekt ──
const Vo = SD.vorlage(projekt(), { id: 'g2', name: 'Gesellschaft 2', stand: '2027-02' });
ok(SD.pruefe(Vo).ok && Vo.saetze.standard.gewinn === projekt().saetze.standard.gewinn && Vo.lohn.svAG === projekt().lohn.svAG, 'Vorlage übernimmt die Felder des Projekts');
ok(SD.abweichungen(projekt(), Vo).length === 0, 'Projekt weicht von seiner eigenen Vorlage nicht ab');

// ── Mietnebenkosten ──
const mn = SD.mietnebenkosten(S);
near(mn.summe, 1.52, 'Summe der Referenzsätze 1,52 €/m² und Monat (V6.1 MIETE J57)');
const np = SD.nebenkostenPosition(S, 5000);
ok(np.block === 'miete' && np.preisMonat === 1.52 && np.menge === 5000 && np.inflation, 'Monatsposition Mietnebenkosten aus Fläche und Referenzsatz');
const Pn = projekt(); Pn.positionen.push(np); Pn.verteilung[np.id] = { fix: 1, anteile: { pb3: 1 } };
const Rn = K.rechne(Pn), R0 = K.rechne(projekt());
near(Rn.bloecke.miete[2029].kosten - R0.bloecke.miete[2029].kosten, 1.52 * 5000 * 12 * 1.02, 'Mietnebenkosten im Kostenblock Miete (mit Inflation)', 1e-6);
ok(SD.nebenkostenPosition({ mietnebenkosten: [] }, 100) === null, 'ohne Referenzsätze keine Position');

// ── Historie und Richtwerte ──
const st = V.friere(projekt(), { titel: 'R1', datum: '2026-12-11', bearbeiter: 'A' });
const h = SD.historieEintrag(st, { status: 'gewonnen', wettbewerbspreis: 3.6e6 });
ok(h.ergebnis === 'gewonnen' && h.wettbewerb === 3.6e6 && h.kennzahlen.marge === st.kennzahlen.marge && h.pruefsumme === st.pruefsumme, 'Historieneintrag aus Stand und Ausgang');
const H = copy(S); H.historie = [0.03, 0.05, 0.08, 0.12].map((m, i) => ({ ergebnis: i < 2 ? 'gewonnen' : 'verloren', kennzahlen: { marge: m, umlagenQuote: 0.1, personalanteil: 0.6, umsatzJeFte: 140000 } }));
ok(SD.pruefe(H).ok, 'Historie gültig');
const rw = SD.richtwerte(R0, H), rg = SD.richtwerte(R0, H, { nurGewonnen: true });
ok(rw.werte.find((w) => w.id === 'marge').anzahl === 4 && rg.werte.find((w) => w.id === 'marge').anzahl === 2, 'Richtwerte aus der Historie, wahlweise nur gewonnene');

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Stammdaten: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
