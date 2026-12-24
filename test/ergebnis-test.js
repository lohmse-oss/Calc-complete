/* Ergebnis der Kalkulation für die Projektmappe (src/ergebnis.js, Format kalk-ergebnis, ENTSCHEIDUNGEN Nr. 56).
 *   node test/ergebnis-test.js [--schreiben]   --schreiben erneuert die Beispieldatei test/daten/kalk-ergebnis-beispiel.json
 * Prüft: Aufbau und Werte gegenüber dem Rechenkern, keine Projektakte, Vergleich ohne Zeitangaben, gesperrte Kalkulation,
 * Erkennung durch die Projektmappe. */
'use strict';
const fs = require('fs'), path = require('path');
const K = require('../src/kalk-kern.js'), ERG = require('../src/ergebnis.js'), M = require('../src/pzt/mappe.js');
const fall = require('./fall-a.js');
let n = 0, fails = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const nah = (a, b, t) => Math.abs(a - b) <= (t || 0.01);

const P = fall.projekt(); P.kopf = { name: 'Referenzfall A', kunde: 'Muster AG', bearbeiter: 'kt' };
P.quellen = { prozesszeitentool: { uebernommen: '2026-12-12T10:00:00.000Z', datei: 'pzt.json', freigabe: { zeit: '2026-12-12T09:00:00.000Z', von: 'ml' } } };
const R = K.rechne(P);
const d = ERG.ergebnis(P, R, { werkzeug: 'Kalkulationstool 0.3.0', erstellt: '2026-12-18T12:00:00.000Z' });

ok(d.format === 'kalk-ergebnis' && d.formatVersion === 1 && d.erstellt === '2026-12-18T12:00:00.000Z' && d.werkzeug === 'Kalkulationstool 0.3.0', 'Kopf: Format, Version, Zeit, Werkzeug');
ok(d.projekt.name === 'Referenzfall A' && d.projekt.kunde === 'Muster AG' && d.projekt.sop === P.zeitraum.sop && d.projekt.eop === P.zeitraum.eop && d.projekt.waehrung === 'EUR' && d.projekt.kurs === 1, 'Projekt: Kopfdaten, Laufzeit, Währung');
ok(nah(d.oto.angebot.umsatz, R.oto.angebot.umsatz) && nah(d.oto.angebot.ebita, R.oto.angebot.ebita) && nah(d.oto.walkaway.umsatz, R.oto.walkaway.umsatz) && nah(d.oto.angebot.ebitaMarge, R.oto.angebot.ebitaMarge, 1e-4), 'OtO-Werte wie der Rechenkern (Angebot und Walkaway)');
ok(nah(d.oto.invest, R.oto.invest) && nah(d.oto.leasing, R.oto.leasing) && nah(d.oto.fte.gesamt, R.oto.fte.gesamt, 1e-3) && nah(d.oto.vollkostenStundensatz, R.oto.vollkostenStundensatz), 'Investitionen, Leasing, FTE, Vollkosten-Stundensatz');
ok(nah(d.laufzeit.umsatz, R.laufzeitumsatz.angebot) && nah(d.laufzeit.ebita, R.ueberleitung.ebita) && nah(d.laufzeit.marge, R.ueberleitung.marge, 1e-4), 'Laufzeitwerte wie die Überleitung');
ok(d.jahre.length === R.jahre.length && d.jahre.every((z) => nah(z.umsatz, R.ueberleitung.margeJahr[z.jahr].umsatz) && nah(z.ebita, R.ueberleitung.margeJahr[z.jahr].ebita)), 'GuV je Jahr');
const k0 = R.kostentraeger[0], p0 = d.preise[0];
ok(d.preise.length === R.kostentraeger.filter((k) => k.aktiv !== false).length && p0.id === k0.id && R.jahre.every((j) => nah(p0.preise[j], k0.preise[j], 1e-4) && nah(p0.mengen[j] || 0, k0.mengen[j] || 0, 1e-3)), 'Preise und Mengen je Preisbaustein und Jahr');
ok(d.stufe.stufe === R.ueberleitung.freigabe.stufe && d.quellen.prozesszeitentool.freigabe.von === 'ml', 'Freigabestufe und Stand der Übernahmen');
ok(['personal', 'lohn', 'saetze', 'capex', 'positionen', 'verteilung', 'freigabe'].every((f) => d[f] === undefined), 'keine Projektakte: Personal, Tarife, Sätze, Kostenpositionen fehlen');
ok(JSON.stringify(d).length < 40000 && !/NaN|Infinity/.test(JSON.stringify(d)), 'klein und ohne ungültige Zahlen');
// Übernommene Planung: Fläche, Investition und Fahrzeuge aus den Einträgen des Lagerplaners und des Prozesszeitentools
{
  const PL = JSON.parse(JSON.stringify(P)); PL.quellen.lagerplaner = { uebernommen: '2026-12-12T10:00:00.000Z' };
  PL.capex = [{ id: 'a', name: 'Rahmen', lp: 'bom-frame', preis: 50, menge: 100 }, { id: 'b', name: 'Traverse', lp: 'bom-beam', preis: 20, menge: 200 }, { id: 'c', name: 'Eigene Anschaffung', preis: 9000, menge: 1 }, { id: 'd', name: 'Frontstapler', lp: 'ffz-front', preis: 38000, menge: 2 }];
  PL.positionen = [{ id: 'e', name: 'Halle', block: 'miete', lp: 'halle', menge: 6000 }, { id: 'f', name: 'Halle Nebenkosten', block: 'miete', lp: 'halle-nk', menge: 6000 }, { id: 'g', name: 'Büro', block: 'miete', menge: 80 },
    { id: 'h', name: 'Schubmaststapler', block: 'opex', lp: 'nord/ffz-schubmast', menge: { 2027: 4, 2028: 6 } }, { id: 'i', name: 'Schubmaststapler Süd', block: 'opex', pzt: 'x', ffzTyp: 'schubmast', menge: 1 }, { id: 'j', name: 'Handscanner', block: 'opex', pzt: 'y', menge: 30 }];
  const pl = ERG.ergebnis(PL, R).planung;
  ok(pl.flaecheM2 === 6000 && pl.investitionLager === 9000, 'Planung: Fläche ohne Nebenkosten und eigene Fläche, Investition ohne Fahrzeuge und eigene Anschaffung');
  ok(JSON.stringify(pl.fahrzeuge) === JSON.stringify([{ typ: 'front', name: 'Frontstapler', anzahl: 2 }, { typ: 'schubmast', name: 'Schubmaststapler', anzahl: 7 }]), 'Planung: höchste Anzahl je Fahrzeugtyp, Geräte ohne Typ zählen nicht');
  ok(d.planung.flaecheM2 === undefined && Array.isArray(d.planung.fahrzeuge), 'Planung ohne Lagerplaner: nur Fahrzeuge');
}
// Vergleich ohne Zeitangaben
const d2 = ERG.ergebnis(P, R, { werkzeug: 'Kalkulationstool 0.3.0', erstellt: '2026-12-19T08:00:00.000Z' });
const frei = M.mitFreigabe(d, { zeit: new Date('2026-12-18T12:00:00Z'), von: 'kt', werkzeug: 'Kalkulationstool' });
ok(ERG.vergleichbar(d) === ERG.vergleichbar(d2) && ERG.vergleichbar(frei) === ERG.vergleichbar(d2), 'gleicher Inhalt: gleich trotz anderer Zeit und Freigabe');
const P3 = JSON.parse(JSON.stringify(P)); P3.zielmarge = 0.2;
ok(ERG.vergleichbar(ERG.ergebnis(P3, K.rechne(P3), { werkzeug: 'Kalkulationstool 0.3.0' })) !== ERG.vergleichbar(d), 'geänderter Inhalt: verschieden');
// Gesperrte Kalkulation
let geworfen = false; try { ERG.ergebnis(P, { gesperrt: true, fehler: ['x'] }); } catch (e) { geworfen = /gesperrt/.test(e.message); }
ok(geworfen, 'gesperrte Kalkulation: keine Freigabe');
// Projektmappe erkennt das Format
const e = M.eintrag(frei, { pfad: 'freigaben/kalk-ergebnis-2026-12-18-130000-kt.json' });
ok(e && e.format === 'kalk-ergebnis' && e.titel === 'Ergebnis der Kalkulation' && e.von === 'kt' && e.projekt === 'Referenzfall A' && M.FORMATE['kalk-ergebnis'], 'Projektmappe erkennt das Ergebnis');

const BEISPIEL = path.join(__dirname, 'daten', 'kalk-ergebnis-beispiel.json');
if (process.argv.includes('--schreiben')) { fs.writeFileSync(BEISPIEL, JSON.stringify(frei, null, 1) + '\n'); console.log('geschrieben: ' + BEISPIEL); }
const B = JSON.parse(fs.readFileSync(BEISPIEL, 'utf8'));
ok(ERG.vergleichbar(B) === ERG.vergleichbar(d), 'Beispieldatei entspricht dem aktuellen Aufbau (sonst --schreiben)');

if (fails) { console.log(fails + ' von ' + n + ' Prüfungen fehlgeschlagen'); process.exit(1); }
console.log('Ergebnis für die Projektmappe: ' + n + ' Prüfungen bestanden');
