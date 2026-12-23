/* Schema der Projektakte (src/schema.js): Referenzprojekte und Übernahme bestehen ohne Befund; Fehler und Hinweise
   für Typen, Pflichtfelder, Auswahlwerte, Kennungen, Verweise, unbekannte Felder; Dateihülle mit Version; Feldreferenz aktuell.
   Aufruf: node test/schema-test.js */
const fs = require('fs');
const path = require('path');
const S = require('../src/schema.js');
const K = require('../src/kalk-kern.js');
const V = require('../src/varianten.js');
const UE = require('../src/uebernahme.js');
const { projekt } = require('./fall-a.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const kopie = (x) => JSON.parse(JSON.stringify(x));
const meldet = (P, re, art) => S.pruefe(P)[art || 'fehler'].some((m) => re.test(m));
const mit = (aend) => { const P = projekt(); aend(P); return P; };

// ── 1 Referenzprojekte ohne Befund ──
const REF = {
  'Fall A': projekt(), 'Fall B': require('./fall-b.js').projekt(), 'Fall D1': require('./fall-d.js').fall('D1').P, 'Fall D2': require('./fall-d.js').fall('D2').P,
  'Fall C (P2)': require('./daten/fall-c-projekt.json'),
  'Übernahme aus dem Prozesszeitentool': UE.uebernimm(projekt(), require('./daten/pzt-uebergabe-beispiel.json'), { lohngruppen: {} }).projekt
};
Object.keys(REF).forEach((k) => {
  const r = S.pruefe(REF[k]);
  ok(r.ok && !r.hinweise.length, k + ': ohne Fehler und Hinweise (' + r.fehler.concat(r.hinweise).join('; ') + ')');
});
const PV = projekt();
PV.varianten = [V.variante(PV, 'Zweischicht', (Q) => { Q.personal[0].fteNetto = { 2028: 6 }; })];
PV.staende = [V.friere(PV, { titel: 'Runde 1', bearbeiter: 'Vertrieb', datum: '2026-12-10' })];
PV.stammdatenStand = '2026-11';
PV.lose = [{ id: 'l1', name: 'Los 1' }, { id: 'l2', name: 'Los 2' }];
PV.preise[0].los = 'l1'; PV.preise[1].los = 'l2'; PV.capex[0].los = 'l1';
ok(S.pruefe(PV).ok && !S.pruefe(PV).hinweise.length, 'Varianten, Stände, Lose und Stammdatenstand im Schema');

// ── 2 Typen, Pflichtfelder, Auswahlwerte, Bereiche ──
ok(meldet(mit((P) => { delete P.zeitraum.sop; }), /^zeitraum\.sop: fehlt$/), 'Pflichtfeld SOP');
ok(meldet(mit((P) => { P.zeitraum.eop = '31.12.2030'; }), /zeitraum\.eop: „31\.12\.2030“ ist kein Datum/), 'Datum im Format JJJJ-MM-TT');
ok(meldet(mit((P) => { P.zeitraum.eop = '2030-02-30'; }), /ist kein Datum/), 'Datum, das es nicht gibt');
ok(meldet(mit((P) => { P.positionen[0].preisMonat = '1.200'; }), /positionen\[0\] \(Leasing Stapler\)\.preisMonat: „1\.200“ ist keine Zahl/), 'Zahl als Text mit Name der Position');
ok(meldet(mit((P) => { P.capex[0].vonJahr = 2028.5; }), /vonJahr: 2028\.5 ist keine ganze Zahl/), 'ganze Zahl');
ok(meldet(mit((P) => { P.capex[0].zinsen = 'ja'; }), /zinsen: „ja“ ist nicht ja\/nein/), 'ja/nein');
ok(meldet(mit((P) => { P.personal[0].fteNetto = { 2028: 'vier' }; }), /fteNetto\.2028: „vier“ ist keine Zahl/), 'Zahl je Jahr');
ok(meldet(mit((P) => { P.personal[0].fteNetto = { erstes: 4 }; }), /fteNetto\.erstes: Schlüssel ist kein Jahr/), 'Schlüssel je Jahr');
ok(meldet(mit((P) => { P.preise[0].mengen = 40000; }), /preise\[0\].*mengen: erwartet Zahl je Jahr/), 'Mengen nur je Jahr');
ok(meldet(mit((P) => { P.preise[0].status = 'fest'; }), /status: „fest“ ist kein erlaubter Wert \(plan, abruf, unverbindlich\)/), 'Auswahlwert Mengenstatus');
ok(meldet(mit((P) => { P.implementierung.umlage = 'jahr 1'; }), /implementierung\.umlage: „jahr 1“ ist kein erlaubter Wert/), 'Auswahlwert Umlage (der Kern rechnete still Jahr 1)');
ok(meldet(mit((P) => { P.saetze.standard.gewinn = -0.01; }), /saetze\.standard\.gewinn: -0\.01 liegt unter 0/), 'Satz nicht negativ');
ok(meldet(mit((P) => { P.saetze.opex = { gewinn: { 2029: -0.01 } }; }), /saetze\.opex\.gewinn\.2029: -0\.01 liegt unter 0/), 'Satz je Jahr nicht negativ (Nr. 26)');
ok(meldet(mit((P) => { P.saetze.fremd = { handling: -0.1 }; }), /saetze\.fremd\.handling: -0\.1 liegt unter 0/), 'Handling nicht negativ');
ok(S.pruefe(mit((P) => { P.saetze.fremd = { handling: 0.105, begruendung: 'Durchlaufposten' }; P.positionen[2].saetze = { gewinn: 0, risiko: 0, verhandlung: 0, begruendung: 'nach Vertrag' }; P.capex[0].saetze = { handling: 0.08 }; P.personal[0].saetze = { gewinn: { 2028: 0 } }; })).ok, 'Sätze je Kostenblock, je Position und je Jahr gültig');
ok(S.pruefe(mit((P) => { P.positionen[2].saetze = { marge: 0 }; })).hinweise.some((h) => /saetze\.marge: unbekanntes Feld/.test(h)), 'unbekannter Satz der Position: Hinweis');
ok(meldet(mit((P) => { P.positionen[2].saetze = { risiko: 'x' }; }), /positionen\[2\].*saetze\.risiko: „x“ ist keine Zahl/), 'Satz der Position: Zahl');
ok(meldet(mit((P) => { P.verteilung['p-lager'].fix = 1.2; }), /verteilung\.p-lager\.fix: 1\.2 liegt über 1/), 'Fixanteil höchstens 1');
ok(meldet(mit((P) => { P.angebot = { waehrung: 'USD', kurs: 0 }; }), /angebot\.kurs: muss größer als 0 sein/), 'Wechselkurs größer als 0');
ok(meldet(mit((P) => { P.saetze.lager = { gewinn: 0.05 }; }), /saetze\.lager: unbekannter Schlüssel/), 'Sätze nur für bekannte Kostenblöcke');
ok(meldet(mit((P) => { P.personal = {}; }), /^personal: ist keine Liste$/), 'Liste statt Objekt');
ok(meldet(mit((P) => { P.schichtmodelle[0].belegung = P.schichtmodelle[0].belegung.slice(0, 6); }), /belegung: erwartet 7 Zeilen mit je 24 Werten/), 'Belegung 7 × 24');
ok(meldet(mit((P) => { P.schichtmodelle[0].belegung[0][5] = -1; }), /belegung\[0\]\[5\]: -1 ist keine Zahl ≥ 0/), 'Belegung nicht negativ');
ok(S.pruefe(null).fehler[0] === 'Keine Projektakte (kein Objekt)', 'keine Projektakte');

// ── 3 Kennungen und Verweise ──
ok(meldet(mit((P) => { P.capex[1].id = 'p-lager'; }), /capex\[1\] \(Scanner\): Kennung „p-lager“ gibt es schon \(personal\[0\]\)/), 'Kennung doppelt über Listen hinweg (Verteilung wäre mehrdeutig)');
ok(meldet(mit((P) => { P.preise[2].id = 'pb1'; }), /Kennung „pb1“ gibt es schon/), 'Kennung der Preisbausteine doppelt');
ok(!meldet(mit((P) => { P.preise[0].id = 'p-lager'; P.verteilung = {}; }), /gibt es schon/), 'Preisbausteine haben einen eigenen Namensraum');
ok(meldet(mit((P) => { P.personal[0].schichtmodell = 'sm9'; }), /personal\[0\] \(Lager\)\.schichtmodell: Schichtmodell „sm9“ gibt es nicht/), 'Verweis auf ein Schichtmodell');
ok(meldet(mit((P) => { P.verteilung['op-strom'].anteile.pbx = 0.1; }), /verteilung\.op-strom\.anteile\.pbx: Preisbaustein „pbx“ gibt es nicht/), 'Verweis auf einen Preisbaustein');
ok(meldet(mit((P) => { P.verteilung.gibtsnicht = { fix: 1, anteile: { pb1: 1 } }; }), /verteilung\.gibtsnicht: Kostenposition „gibtsnicht“ gibt es nicht, wirkt nicht/, 'hinweise'), 'Verteilung ohne Kostenposition: Hinweis');
ok(S.pruefe(mit((P) => { P.verteilung.implementierung = { fix: 1, anteile: { implementierung: 1 } }; })).ok, 'Implementierung auf den eigenen Einmalpreis');
ok(meldet(mit((P) => { P.verteilung['p-lager'].anteile = { implementierung: 1 }; }), /Preisbaustein „implementierung“ gibt es nicht/), 'Einmalpreis der Implementierung nur für die Implementierung');
ok(meldet(mit((P) => { P.preise[1].bezug = { id: 'pb9', prozent: 0.5 }; }), /bezug\.id: Preisbaustein „pb9“ gibt es nicht/), 'Bezug auf einen Preisbaustein');
ok(meldet(mit((P) => { P.preise[1].bezug = { prozent: 0.5 }; }), /bezug\.id: fehlt/), 'Bezug braucht eine Kennung');
ok(meldet(mit((P) => { P.preise[1].funktion = 'oh-tl'; }), /funktion: Funktion im Personal „oh-tl“ gibt es nicht/), 'Abruf nur mit Funktion des direkten Personals');
ok(S.pruefe(mit((P) => { P.implementierung.team = [{ name: 'Teamleiter', funktion: 'oh-tl', mannwochen: 4 }]; })).ok, 'Team mit Funktion aus dem Overhead');
ok(meldet(mit((P) => { P.implementierung.team = [{ name: 'X', funktion: 'oh-xx', mannwochen: 4 }]; }), /team\[0\] \(X\)\.funktion: Funktion im direkten oder indirekten Personal „oh-xx“ gibt es nicht/), 'Team mit unbekannter Funktion');
ok(S.pruefe(mit((P) => { P.preise[0].los = 'Los Nord'; })).ok, 'ohne Liste lose: freie Bezeichnung');
ok(meldet(mit((P) => { P.lose = [{ id: 'l1' }]; P.preise[0].los = 'l2'; }), /preise\[0\].*\.los: Los „l2“ gibt es nicht/), 'mit Liste lose: Verweis geprüft');
ok(meldet(mit((P) => { P.lose = [{ id: 'l1' }]; P.positionen[0].los = 'l3'; }), /positionen\[0\].*\.los: Los „l3“ gibt es nicht/), 'Los auch an Kostenpositionen');

// ── 4 Unbekannte Felder, Felder je Herkunft und Block ──
ok(meldet(mit((P) => { P.positionen[0].vorlaufMonat = 2; }), /positionen\[0\] \(Leasing Stapler\)\.vorlaufMonat: unbekanntes Feld, wird nicht gerechnet \(gemeint: vorlaufMonate\?\)/, 'hinweise'), 'Tippfehler mit Vorschlag');
ok(meldet(mit((P) => { P.kunde = 'X'; }), /^kunde: unbekanntes Feld, wird nicht gerechnet$/, 'hinweise'), 'unbekanntes Feld ohne Vorschlag');
ok(S.pruefe(mit((P) => { P.kunde = 'X'; })).ok, 'unbekanntes Feld ist kein Fehler');
ok(meldet(mit((P) => { P.personal[0].stundensatz = 30; }), /personal\[0\] \(Lager\)\.stundensatz: wirkt nur bei herkunft fremd, wird hier nicht gerechnet/, 'hinweise'), 'Stundensatz beim Eigenpersonal: Hinweis');
ok(meldet(mit((P) => { P.personal.push({ id: 'f1', name: 'Leih', herkunft: 'fremd', lg: 6, stundensatz: 30, stunden: { 2028: 100 } }); }), /f1|Leih\)\.lg: wirkt nur bei herkunft eigen/, 'hinweise'), 'Lohngruppe beim Fremdpersonal: Hinweis');
ok(meldet(mit((P) => { P.positionen[2].art = 'leasing'; }), /positionen\[2\] \(Reinigung\)\.art: wirkt nur bei block opex/), 'Art nur bei OPEX: Fehler wie im Kern');
ok(meldet(mit((P) => { P.schichtzonen.zuschlaege = { A1: 0.1 }; }), /schichtzonen: kein Zuschlag für Zone A2, A3, B1/), 'Zone ohne Zuschlag (sonst still 0)');
ok(meldet(mit((P) => { P.angebot = { waehrung: 'Dollar', kurs: 1.1 }; }), /angebot\.waehrung: „Dollar“ ist kein ISO-Code/, 'hinweise'), 'Währung als ISO-Code');
ok(meldet(mit((P) => { P.kundenformat = { kategorien: { 'op-strom': 'Energie', 'gibts-nicht': 'X', personal: 'Personal' } }; }), /kundenformat\.kategorien\.gibts-nicht: weder Kostenposition/, 'hinweise'), 'Kategorie für unbekannte Kostenposition');
const flut = S.pruefe(mit((P) => { P.positionen.forEach((p) => { p.preisMonat = 'x'; }); P.capex.forEach((c) => { c.preis = 'x'; }); }));
ok(flut.fehler.length === 6 && /weitere Meldungen dieser Art \(Typ\) unterdrückt/.test(flut.fehler[5]), 'gleichartige Meldungen höchstens fünfmal');

// ── 5 Varianten und Stände ──
ok(meldet(mit((P) => { P.staende = [{ id: 's1', titel: 'Runde 1' }]; }), /staende\[0\]\.eingaben: fehlt/), 'Stand ohne Eingaben');
ok(meldet(mit((P) => { const s = V.friere(P, { titel: 'A' }); P.staende = [s, kopie(s)]; }), /Kennung „stand-.*“ gibt es schon/), 'Stand doppelt');
ok(meldet(mit((P) => { P.varianten = [{ patch: {} }]; }), /varianten\[0\]\.name: fehlt/), 'Variante ohne Namen');

// ── 6 Dateihülle ──
const P0 = projekt(), D = S.datei(P0, { titel: 'Angebot Test', gespeichert: '2026-12-10T09:00:00.000Z' });
ok(D.format === 'calc-projekt' && D.formatVersion === S.VERSION && D.titel === 'Angebot Test' && D.projekt === P0, 'Hülle mit Format, Version, Titel');
const L = S.lies(JSON.stringify(D));
ok(!L.fehler.length && !L.hinweise.length && L.version === 1 && !L.migriert.length && JSON.stringify(L.projekt) === JSON.stringify(P0), 'Hülle gelesen, Projekt unverändert');
ok(L.meta.titel === 'Angebot Test' && L.meta.gespeichert === '2026-12-10T09:00:00.000Z' && L.meta.werkzeug === 'calc-complete', 'Angaben der Hülle');
const L0 = S.lies(require('./daten/fall-c-projekt.json'));
ok(!L0.fehler.length && L0.migriert.join() === '0 → 1' && /ohne Dateihülle/.test(L0.hinweise[0]), 'Projektakte ohne Hülle als Version 0');
ok(L0.projekt !== require('./daten/fall-c-projekt.json'), 'lies arbeitet auf einer Kopie');
ok(/neuer als dieses Werkzeug/.test(S.lies(Object.assign({}, D, { formatVersion: S.VERSION + 1 })).fehler[0]), 'neuere Formatversion abgelehnt');
ok(/ungültig/.test(S.lies(Object.assign({}, D, { formatVersion: '1' })).fehler[0]), 'Formatversion als Zahl');
ok(/Prozesszeitentool: mit uebernimm einlesen/.test(S.lies({ format: 'pzt-uebergabe', formatVersion: 1 }).fehler[0]), 'Übergabe des Prozesszeitentools erkannt');
ok(/kein gültiges JSON/.test(S.lies('{ kaputt').fehler[0]), 'kaputtes JSON');
ok(/keine Projektakte/.test(S.lies({ hallo: 1 }).fehler[0]), 'Objekt ohne Projektakte');
const LF = S.lies(S.datei(mit((P) => { P.zeitraum.sop = 'morgen'; })));
ok(LF.projekt && LF.fehler.some((m) => /zeitraum\.sop/.test(m)), 'lies prüft die Projektakte');

// ── 7 Feldliste und Feldreferenz ──
const F = S.felder();
ok(F.length > 150 && F.every((f) => f.text && f.typ), 'jedes Feld mit Typ und Erklärung (' + F.length + ')');
ok(['personal[].herkunft', 'preise[].los', 'lose[].id', 'varianten[].patch', 'staende[].pruefsumme', 'implementierung.monateBlock.opex', 'verteilung.*.treiber'].every((p) => F.some((f) => f.pfad === p)), 'Los, Varianten, Stände, Eigen-/Fremdpersonal in der Feldliste');
const doku = require('../tools/schema-doku.js').doku();
ok(doku === fs.readFileSync(path.join(__dirname, '..', 'docs', 'PROJEKTAKTE.md'), 'utf8'), 'docs/PROJEKTAKTE.md passt zum Schema (sonst: node tools/schema-doku.js)');

// ── 8 Schema und Kern sind sich einig ──
// Was das Schema als Fehler meldet, sperrt auch der Kern (Stichproben), und der Kern verändert die Projektakte nicht
[(P) => { P.positionen[0].preisMonat = '1.200'; }, (P) => { P.personal[0].schichtmodell = 'sm9'; }, (P) => { P.preise[0].status = 'fest'; },
  (P) => { P.capex[1].id = 'p-lager'; }, (P) => { P.positionen[2].art = 'leasing'; }].forEach((a, i) => {
  const P = mit(a);
  ok(!S.pruefe(P).ok && (K.rechne(P).gesperrt || i === 3), 'Stichprobe ' + (i + 1) + ': Schema und Kern sperren');
});
const PR = projekt(), vor = JSON.stringify(PR); K.rechne(PR, { excel: true }); K.rechne(PR);
ok(JSON.stringify(PR) === vor, 'rechne verändert die Projektakte nicht');

// ── Codeanalyse (Fuzz-Befunde): Schema und Kern sperren dieselben Fälle; reservierte Kennungen ──
const gesperrt = (P, re) => { const R = K.rechne(P); return R.gesperrt && R.fehler.some((f) => re.test(f)); };
for (const id of ['__proto__', 'constructor', 'prototype']) {
  const P = mit((P) => { P.personal[0].id = id; });
  ok(meldet(P, /reserviert/), 'Schema: Kennung ' + id + ' reserviert');
  ok(gesperrt(P, /reserviert/), 'Kern: Kennung ' + id + ' reserviert');
}
ok(Object.keys(Object.prototype).length === 0, 'kein Eintrag im Objektprototyp');
{ const P = mit((P) => { P.schichtzonen.zonen[0][0] = 'constructor'; });
  ok(meldet(P, /kein Zuschlag für Zone constructor/), 'Schema: Zone „constructor“ ohne Zuschlag');
  ok(gesperrt(P, /kein Zuschlag für Zone constructor/), 'Kern: Zone „constructor“ ohne Zuschlag'); }
{ const P = mit((P) => { delete P.schichtzonen.zuschlaege[Object.keys(P.schichtzonen.zuschlaege)[0]]; });
  ok(meldet(P, /kein Zuschlag für Zone/) && gesperrt(P, /kein Zuschlag für Zone/), 'Zone ohne Zuschlag: Schema und Kern sperren'); }
for (const f of ['azSchicht', 'stundenTag', 'kundenAT']) {
  const P = mit((P) => { P.kalender[f] = 0; });
  ok(meldet(P, new RegExp(f + '.*größer als 0')) && gesperrt(P, new RegExp(f + ': muss größer als 0')), 'Kalender ' + f + ' = 0: Schema und Kern sperren');
}
ok(gesperrt(mit((P) => { P.kalender.urlaub = 300; }), /übersteigen die Arbeitstage/), 'Urlaub über den Arbeitstagen: Kern sperrt');
ok(gesperrt(mit((P) => { P.capex[0].vonJahr = 2028.5; }), /keine ganze Jahreszahl/) && meldet(mit((P) => { P.capex[0].vonJahr = 2028.5; }), /ganze Zahl/), 'Jahreszahl mit Nachkomma: Schema und Kern sperren');
ok(S.feldAn('kalender.azSchicht').groesser === 0, 'feldAn kennt die Untergrenze der Schichtlänge (Eingabeprüfung)');

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Schema der Projektakte: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
