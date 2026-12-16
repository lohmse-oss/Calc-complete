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

console.log((fails ? 'FEHLER: ' + fails + ' von ' : 'OK: ') + n + ' Prüfungen (Import Preisbausteine)');
process.exit(fails ? 1 : 0);
