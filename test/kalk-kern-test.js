/* Rechenkern der Kalkulation gegen die Excel-Vorlage LOG_KALKULATIONSTOOL V6.1 (Referenzfall A).
   Die Sollwerte in test/daten/kalk-v61-fallA.json stammen aus der Vorlage V6.1, gefüllt mit genau den Eingaben unten
   und neu berechnet (Zellbezug als Schlüssel). Aufruf: node test/kalk-kern-test.js */
const K = require('../src/kalk-kern.js');
const G = require('./daten/kalk-v61-fallA.json');
let fails = 0, n = 0;
const near = (ist, soll, label, rel) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (rel || 1e-9) * Math.max(1, Math.abs(soll));
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const g = (ref) => { if (G[ref] === undefined || G[ref] === null) throw new Error('Sollwert fehlt: ' + ref); return +G[ref]; };

// Referenzfall A in der Form der neuen Projektdatei
const P = {
  zeitraum: { sop: '2028-01-01', eop: '2030-06-30' },
  kalender: { feiertage: { 2028: g('FTE_PROD!K10'), 2029: g('FTE_PROD!L10'), 2030: g('FTE_PROD!M10') }, urlaub: 30, freistellung: 0, krankheit: 10, stundenTag: 8, kundenAT: 250, azSchicht: 8, inflation: 0.02 },
  saetze: { standard: { gewinn: 0.06, risiko: 0.01, hv: 0.05, bu: 0.025, nl: 0.02, verhandlung: 0.04 }, opex: { gewinn: 0.04 }, capex: { risiko: 0.02 } },
  lohn: { tarif: { 6: { 2028: g('FTE_PROD!E28') }, 7: { 2028: g('FTE_PROD!E29') } }, steigerungStandard: 0.025, steigerungOverhead: 0.025, praemien: 0.027, svAG: 0.2386, lohnnebengemeinkosten: 0.005 },
  schichtzonen: { zonen: G._sz.zonen, zuschlaege: G._sz.zuschlaege },
  schichtmodelle: G._sz.modelle.map((m, i) => ({ id: 'sm' + (i + 1), name: m.name, belegung: m.belegung, wochenKorrektur: m.wochenKorrektur })),
  personal: [
    { id: 'p-lager', name: 'Lager', lg: 6, zulage: 0.5, schichtmodell: 'sm2', fteNetto: { 2028: 4 } },
    { id: 'p-stapler', name: 'Stapler', lg: 7, zulage: 0, schichtmodell: 'sm1', fteNetto: { 2028: 2, 2029: 3 } }
  ],
  overhead: [
    { id: 'oh-tl', name: 'Teamleiter', jahresgehalt: 55000, zuschlag: 0.05, fte: 1 },
    { id: 'oh-dispo', name: 'Disponent', jahresgehalt: 48000, zuschlag: 0, fte: 0.5 }
  ],
  implementierung: { monate: 6, umlage: 'jahr1' },
  kapital: { zins: 0.06, roce: 0, wartung: 0.07 },
  capex: [
    { id: 'cx-ffz', name: 'Schubmaststapler', kategorie: 'FFZ & Fahrzeuge', preis: 45000, menge: 2, vonJahr: 2028, bisJahr: 2030, restwert: 5000, zinsen: true },
    { id: 'cx-it', name: 'Scanner', kategorie: 'IT', preis: 800, menge: 10, vonJahr: 2028, bisJahr: 2029, zinsen: false }
  ],
  positionen: [
    { id: 'op-leasing', block: 'opex', name: 'Leasing Stapler', preisMonat: 1200, menge: 3 },
    { id: 'op-strom', block: 'opex', name: 'Strom', preisMonat: 2500, menge: 1, inflation: true },
    { id: 'fr-reinigung', block: 'fremd', name: 'Reinigung', preisMonat: 1500, menge: 1, inflation: true },
    { id: 'mi-halle', block: 'miete', name: 'Halle', preisMonat: 5000 * 5.5, menge: 1, inflation: true },
    { id: 'mi-buero', block: 'miete', name: 'Büro', preisMonat: 200 * 12, menge: 1 }
  ],
  preise: [
    { id: 'pb1', name: 'Wareneingang Palette', mengen: { 2028: 40000, 2029: 42000, 2030: 21000 } },
    { id: 'pb2', name: 'Kommission Position', mengen: { 2028: 300000, 2029: 310000, 2030: 160000 } },
    { id: 'pb3', name: 'Fixpauschale Monat', mengen: { 2028: 12, 2029: 12, 2030: 6 } }
  ],
  verteilung: {
    'oh-tl': { fix: 1, anteile: { pb3: 1 } }, 'oh-dispo': { fix: 1, anteile: { pb3: 1 } },
    'p-lager': { fix: 0.2, anteile: { pb1: 0.4, pb2: 0.6 } }, 'p-stapler': { fix: 0.5, anteile: { pb1: 1 } },
    'cx-ffz': { fix: 1, anteile: { pb1: 0.5, pb2: 0.5 } }, 'cx-it': { fix: 1, anteile: { pb3: 1 } },
    'op-leasing': { fix: 1, anteile: { pb1: 1 } }, 'op-strom': { fix: 0, anteile: { pb1: 0.3, pb2: 0.7 } },
    'fr-reinigung': { fix: 1, anteile: { pb3: 1 } }, 'mi-halle': { fix: 1, anteile: { pb1: 0.5, pb2: 0.5 } }, 'mi-buero': { fix: 1, anteile: { pb3: 1 } }
  }
};

const R = K.rechne(P, { excel: true });
const J = [2028, 2029, 2030], COL = ['E', 'F', 'G'], PCOL = ['K', 'L', 'M'];

// Zeitachse und Kalender
J.forEach((j, i) => near(R.monate[j], g('MGMT!' + COL[i] + '42'), 'Monate ' + j));
J.forEach((j, i) => {
  near(R.kalender[j].wochenende, g('FTE_PROD!' + PCOL[i] + '9'), 'Wochenendtage ' + j);
  near(R.kalender[j].prodStunden, g('FTE_PROD!' + PCOL[i] + '16'), 'Produktive Stunden ' + j);
  near(R.kalender[j].quoteBezahlteAbwesenheit, g('FTE_PROD!' + PCOL[i] + '23'), 'Quote bezahlte Abwesenheit ' + j);
});
// Schichtmodelle
near(R.schicht.sm1.zuschlag, g('SZ!X45'), 'Schichtzuschlag MO-FR 1');
near(R.schicht.sm2.zuschlag, g('SZ!AO45'), 'Schichtzuschlag SO-SA 3');
near(R.schicht.sm1.leistungsstunden, g('SZ!X40'), 'Leistungsstunden MO-FR 1');
near(R.schicht.sm2.leistungsstunden, g('SZ!AO40'), 'Leistungsstunden SO-SA 3');
near(R.personal[0].jahre[2028].bruttofaktor, g('SZ!AO46'), 'Bruttofaktor SO-SA 3');
near(R.personal[1].jahre[2028].bruttofaktor, g('SZ!X46'), 'Bruttofaktor MO-FR 1');
// Lohnkette direktes Personal
near(R.personal[0].jahre[2028].produktivlohn, g('FTE_PROD!BX62'), 'Produktivlohn Lager 2028');
near(R.personal[0].jahre[2028].agLohnStunde, g('FTE_PROD!DE62'), 'AG-Lohn je Stunde Lager 2028');
near(R.personal[1].jahre[2028].agLohnStunde, g('FTE_PROD!DE63'), 'AG-Lohn je Stunde Stapler 2028');
near(R.personal[0].jahre[2029].grundlohn, g('FTE_PROD!W62'), 'Grundlohn Lager 2029');
// MGMT: Kosten, Zuschläge, Umsatz je Jahr
J.forEach((j, i) => {
  const c = COL[i], B = R.bloecke;
  near(R.personal.reduce((s, x) => s + x.kosten[j], 0), g('MGMT!' + c + '44'), 'Löhne produktiv ' + j);
  near(R.overhead.reduce((s, x) => s + x.kosten[j], 0), g('MGMT!' + c + '45'), 'Gehälter Overhead ' + j);
  near(B.personal[j].gewinn, g('MGMT!' + c + '47'), 'Personal Gewinn ' + j);
  near(B.personal[j].verhandlung, g('MGMT!' + c + '50'), 'Personal Verhandlung ' + j);
  near(R.capex.reduce((s, x) => s + x.kostenMgmt[j], 0), g('MGMT!' + c + '52'), 'CAPEX Kosten ' + j);
  near(R.capex.reduce((s, x) => s + x.restwert[j], 0), g('MGMT!' + c + '53'), 'CAPEX Restwert ' + j);
  near(R.capex.reduce((s, x) => s + x.zinsen[j], 0), g('MGMT!' + c + '54'), 'CAPEX Zinsen ' + j);
  near(B.capex[j].gewinn, g('MGMT!' + c + '55'), 'CAPEX Gewinn ' + j);
  near(B.capex[j].verhandlung, g('MGMT!' + c + '58'), 'CAPEX Verhandlung ' + j);
  near(B.opex[j].kosten, g('MGMT!' + c + '60'), 'OPEX Kosten ' + j);
  near(B.opex[j].gewinn, g('MGMT!' + c + '61'), 'OPEX Gewinn (eigener Satz) ' + j);
  near(B.fremd[j].kosten, g('MGMT!' + c + '66'), 'Fremdleistung Kosten ' + j);
  near(B.miete[j].kosten, g('MGMT!' + c + '72'), 'Miete Kosten ' + j);
  near(R.gv[j].kostenMgmt, g('MGMT!' + c + '95'), 'Kosten gesamt ' + j);
  near(R.gv[j].umsatzOhneV, g('MGMT!' + c + '100'), 'Umsatz ohne Verhandlung ' + j);
  near(R.gv[j].umsatzMitV, g('MGMT!' + c + '101'), 'Umsatz mit Verhandlung ' + j);
});
// Implementierung (MGMT Zeilen 86–89)
near(R.implementierung[0].kosten[2028], g('MGMT!E89'), 'Implementierung Kosten 2028');
near(R.bloecke.implementierung[2028].gewinn, g('MGMT!E90'), 'Implementierung Gewinn 2028');
n++; if (!R.hinweise.some((h) => /Implementierung ist keinem Preisbaustein/.test(h))) { fails++; console.log('FEHLER Hinweis: Implementierung nicht verteilt'); }
// Verteilung und Preise
const umsatzPreise = J.reduce((s, j) => s + R.gv[j].umsatzPreise, 0);
near(umsatzPreise, g('CBD!AJ274'), 'Umsatzbasis der Verteilung (CBD Spalte AJ)');
['6', '7', '8'].forEach((r, i) => {
  near(R.preise[i].preis, g('PREISE!S' + r), 'Preis ' + R.preise[i].name);
  near(R.preise[i].preisFix, g('PREISE!T' + r), 'Preis fix ' + R.preise[i].name);
  near(R.preise[i].preisVariabel, g('PREISE!U' + r), 'Preis variabel ' + R.preise[i].name);
});
// Befund: Übersicht und Preise laufen um Zinsen + Restwert auseinander
const lz = (f) => J.reduce((s, j) => s + R.gv[j][f], 0);
near(lz('umsatzMitV') - umsatzPreise, g('MGMT!O101') - g('CBD!AJ274'), 'Lücke Übersicht ↔ Preise');
n++; if (!R.hinweise.some((h) => /über der Summe der Preise/.test(h))) { fails++; console.log('FEHLER Hinweis zur Lücke fehlt'); }

// Ohne Excel-Kompatibilität: Bruttofaktor je Jahr aus den Stunden des Jahres (nicht des stärksten Jahres)
const R2 = K.rechne(P, {});
n++; if (!(R2.personal[1].jahre[2028].bruttofaktor > R.personal[1].jahre[2028].bruttofaktor)) { fails++; console.log('FEHLER Bruttofaktor je Jahr'); }

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Kalkulationskern: alle ' + n + ' Prüfungen gegen V6.1 bestanden');
process.exit(fails ? 1 : 0);
