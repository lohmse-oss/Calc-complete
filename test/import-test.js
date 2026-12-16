/* Import von Preisbausteinen und Mengen aus Excel oder CSV (src/tabellen-import.js, ENTSCHEIDUNGEN Nr. 44).
   Aufruf: node test/import-test.js */
const TI = require('../src/tabellen-import.js'), K = require('../src/kalk-kern.js'), SC = require('../src/schema.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const gleich = (ist, soll, label) => ok(JSON.stringify(ist) === JSON.stringify(soll), label + ' (ist ' + JSON.stringify(ist) + ', soll ' + JSON.stringify(soll) + ')');
const projekt = () => JSON.parse(JSON.stringify(require('./fall-a.js').projekt()));

// ── Zahlen, Abrechnungsart, Tabelle ──
{
  gleich(['1.234,5', '1,234.5', '1234,5', '40.000', '12.5', ' 3 000 ', '7', 'x', ''].map(TI.leseZahl).map((v) => (isNaN(v) ? null : v)),
    [1234.5, 1234.5, 1234.5, 40000, 12.5, 3000, 7, null, null], 'Zahlenformate deutsch und englisch');
  gleich(['Stück', 'je Palette', 'Std.', 'mtl.', 'Monatspauschale', 'p.a.', 'pauschal', 'nach Aufwand', 'Lkw'].map(TI.erkenneArt),
    ['stueck', 'stueck', 'stunde', 'monat', 'monat', 'jahr', 'einmal', 'aufwand', null], 'Abrechnungsart aus üblichen Wörtern');
  const T = TI.leseTabelle('﻿Bezeichnung;Einheit;2028;2029\r\n"Kommission; Position";Pos.;"300.000";310.000\r\n\r\n');
  gleich(T.trenner, ';', 'Trennzeichen Semikolon erkannt');
  gleich(T.zeilen, [['Bezeichnung', 'Einheit', '2028', '2029'], ['Kommission; Position', 'Pos.', '300.000', '310.000']], 'Anführungszeichen, BOM und Leerzeilen');
  gleich(TI.leseTabelle('a\tb\n1\t2').trenner, '\t', 'Tabulator aus Excel');
}

// ── Spaltenerkennung ──
{
  const z = TI.erkenneSpalten(['Pos-Nr.', 'Leistung', 'Abrechnung', 'ME', 'Menge 2028', 'Mindestmenge 2028', 'Jahr 2', 'Bemerkung'], [2028, 2029, 2030]);
  gleich(z.felder, { id: 0, name: 1, art: 2, einheit: 3 }, 'Felder an den Überschriften');
  gleich(z.jahre, { 4: 2028, 6: 2029 }, 'Jahresspalten: Jahreszahl und „Jahr n“, Mindestmengen nicht');
}

// ── Auswerten: gültige Zeilen, benannte Fehlerzeilen, Jahre außerhalb ──
{
  const P = projekt();
  const T = TI.leseTabelle([
    'Bezeichnung\tAbrechnungsart\tStatus\t2027\t2028\t2029\t2030',
    'Wareneingang Palette\tje Palette\tPlan\t5\t41.000\t43.000\t22.000',
    'Sonderleistung\tStd\tAbruf\t\t200\t\t',
    '\tStück\t\t\t1\t\t',
    'Etikettieren\tKarton\t\t\t1.000\tviele\t',
    'Lagergeld\tMonat\tirgendwie\t\t12\t12\t6',
    'Wareneingang Palette\tje Palette\t\t\t1\t\t'
  ].join('\n'));
  const A = TI.auswerten(T, TI.erkenneSpalten(T.zeilen[0], [2028, 2029, 2030]), P);
  gleich(A.bausteine.map((b) => b.name), ['Wareneingang Palette', 'Sonderleistung'], 'gültige Zeilen');
  gleich(A.bausteine[0].mengen, { 2028: 41000, 2029: 43000, 2030: 22000 }, 'Mengen je Jahr, Tausenderpunkt');
  gleich([A.bausteine[0].art, A.bausteine[1].art, A.bausteine[1].status], ['stueck', 'stunde', 'abruf'], 'Art und Status erkannt');
  gleich(A.fehler.map((f) => f.zeile), [4, 5, 6, 7], 'Fehlerzeilen mit Zeilennummer der Tabelle');
  ok(/Bezeichnung fehlt/.test(A.fehler[0].text) && /„viele“ ist keine Zahl/.test(A.fehler[1].text) && /Mengenstatus/.test(A.fehler[2].text) && /doppelt \(wie Zeile 2\)/.test(A.fehler[3].text), 'Fehler benannt: ' + A.fehler.map((f) => f.text).join(' | '));
  ok(A.hinweise.some((h) => /außerhalb der Laufzeit.*2027/.test(h)), 'Jahr außerhalb der Laufzeit als Hinweis');
  ok(!A.fehler.some((f) => /Karton/.test(f.text)), 'Karton ohne Einheitenspalte wird Einheit, nicht Fehler');
  const ohne = TI.auswerten(TI.leseTabelle('Menge 2028\n5'), TI.erkenneSpalten(['Menge 2028'], [2028]), P);
  ok(ohne.fehler.length === 1 && /Bezeichnung/.test(ohne.fehler[0].text), 'ohne Bezeichnungsspalte: ein Fehler, nichts übernommen');
}

// ── Anwenden: Ergänzen und Ersetzen; Ergebnis bleibt gültig und rechenbar ──
{
  const P = projekt(), vorher = P.preise.length;
  const T = TI.leseTabelle('Kennung;Bezeichnung;Einheit;2028;2029;2030\n;Kommission Position;Position;320000;;\npb9;Retouren;Stück;1000;1100;600');
  const A = TI.auswerten(T, TI.erkenneSpalten(T.zeilen[0], [2028, 2029, 2030]), P);
  const e = TI.anwenden(P, A, 'ergaenzen');
  gleich([e.neu, e.aktualisiert, P.preise.length], [1, 1, vorher + 1], 'Ergänzen: ein neuer, ein aktualisierter Baustein');
  const kom = P.preise.find((p) => p.name === 'Kommission Position');
  gleich([kom.id, kom.mengen[2028], kom.mengen[2029]], ['pb2', 320000, 310000], 'gleichnamiger Baustein behält Kennung und übrige Jahre');
  ok(P.preise.some((p) => p.id === 'pb9' && p.einheit === 'Stück'), 'Kennung aus der Tabelle übernommen');
  ok(SC.pruefe(P).fehler.length === 0, 'Schema nach dem Ergänzen ohne Fehler: ' + SC.pruefe(P).fehler.join('; '));
  ok(!K.rechne(P).gesperrt, 'Kern rechnet nach dem Ergänzen');

  const Q = projekt();
  const r = TI.anwenden(Q, A, 'ersetzen');
  gleich(Q.preise.map((p) => p.id), ['pb2', 'pb9'], 'Ersetzen: nur die Bausteine der Liste, gleichnamiger behält Kennung');
  gleich(r.entfernt, ['pb1', 'pb3'], 'Ersetzen meldet die entfernten Kennungen');
  gleich(Q.preise[0].mengen, { 2028: 320000 }, 'Ersetzen: Mengen nur aus der Liste');

  const D = projekt();
  const Z = TI.auswerten(TI.leseTabelle('Kennung;Bezeichnung\npb1;Doppelte Kennung'), TI.erkenneSpalten(['Kennung', 'Bezeichnung'], []), D);
  TI.anwenden(D, Z, 'ergaenzen');
  ok(D.preise.find((p) => p.id === 'pb1').name === 'Doppelte Kennung', 'gleiche Kennung aktualisiert den Baustein statt eine doppelte Kennung anzulegen');
}

{ // Doppelte Zeilen und reservierte Kennungen: Fehlerzeile statt stillem Zusammenlegen
  const lies = (t) => { const T = TI.leseTabelle(t); return TI.auswerten(T, TI.erkenneSpalten(T.zeilen[0], [2028]), projekt()); };
  let A = lies('Kennung;Bezeichnung;2028\nX1;Alpha;10\nX1;Beta;20');
  ok(A.bausteine.length === 1 && /Kennung X1 doppelt \(wie Zeile 2\)/.test(A.fehler[0].text), 'gleiche Kennung in zwei Zeilen: Fehlerzeile');
  A = lies('Kennung;Bezeichnung;2028\nY1;Gamma;10\nY2;gamma;20');
  ok(A.bausteine.length === 1 && /Bezeichnung doppelt/.test(A.fehler[0].text), 'gleiche Bezeichnung mit anderer Kennung: Fehlerzeile');
  A = lies('Kennung;Bezeichnung;2028\n__proto__;Delta;10\nconstructor;Eps;5');
  ok(!A.bausteine.length && A.fehler.length === 2 && /reserviert/.test(A.fehler[0].text), 'reservierte Kennung: Fehlerzeile');
}

{ // Fuzz: zufällige Tabellen ergeben nach dem Anwenden keinen neuen Schemafehler bei den Preisbausteinen
  let seed = 20261216; const z = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, w = (L) => L[Math.floor(z() * L.length)];
  const KOPF = ['Kennung', 'Bezeichnung', 'Abrechnungsart', 'Einheit', 'Mengenstatus', 'PCF', '2028', 'Menge 2029', 'Jahr 1', '2031', 'x'];
  const ZELLE = ['', 'pb1', 'pb2', 'X', 'x', '__proto__', 'Alpha', 'alpha', ' Beta ', '<b>', '=SUMME(A1)', 'Stück', 'Std', 'Monat', 'pauschal', 'abruf', 'plan', '1.234,5', '-3', '0', '1e9', 'abc', '12', '"a;b"'];
  const SC = require('../src/schema.js'); let schlecht = 0, beispiel = '';
  for (let i = 0; i < 400; i++) {
    const kopf = KOPF.filter(() => z() < 0.6); if (!kopf.includes('Bezeichnung')) kopf.splice(Math.floor(z() * (kopf.length + 1)), 0, 'Bezeichnung');
    const zeilen = [kopf.join(';')]; for (let r = 0, m = 1 + Math.floor(z() * 8); r < m; r++) zeilen.push(kopf.map(() => w(ZELLE)).join(';'));
    const P = projekt(), T = TI.leseTabelle(zeilen.join('\n')), A = TI.auswerten(T, TI.erkenneSpalten(T.zeilen[0], [2028, 2029, 2030, 2031]), P);
    const vor = SC.pruefe(P).fehler.length; TI.anwenden(P, A, z() < 0.5 ? 'ergaenzen' : 'ersetzen');
    const F = SC.pruefe(P).fehler.filter((f) => /preise/.test(JSON.stringify(f)));
    if (F.length > vor) { schlecht++; if (!beispiel) beispiel = zeilen.join(' / ') + ' → ' + JSON.stringify(F[0]); }
  }
  ok(!schlecht, 'Fuzz 400 Tabellen: kein Schemafehler nach dem Import' + (schlecht ? ' (' + schlecht + '×, z. B. ' + beispiel + ')' : ''));
}

console.log((fails ? 'FEHLER: ' + fails + ' von ' : 'OK: ') + n + ' Prüfungen (Import Preisbausteine)');
process.exit(fails ? 1 : 0);
