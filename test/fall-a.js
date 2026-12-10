/* Referenzfall A in der Form der Projektdatei. Die Sollwerte in daten/kalk-v61-fallA.json stammen aus der Vorlage V6.1,
   gefüllt mit genau diesen Eingaben und neu berechnet (Zellbezug als Schlüssel). projekt() liefert jedes Mal eine frische Kopie. */
const G = require('./daten/kalk-v61-fallA.json');
const g = (ref) => { if (G[ref] === undefined || G[ref] === null) throw new Error('Sollwert fehlt: ' + ref); return +G[ref]; };
const kopie = (x) => JSON.parse(JSON.stringify(x));

function projekt() {
  return {
    zeitraum: { sop: '2028-01-01', eop: '2030-06-30' },
    kalender: { feiertage: { 2028: g('FTE_PROD!K10'), 2029: g('FTE_PROD!L10'), 2030: g('FTE_PROD!M10') }, urlaub: 30, freistellung: 0, krankheit: 10, stundenTag: 8, kundenAT: 250, azSchicht: 8, inflation: 0.02 },
    saetze: { standard: { gewinn: 0.06, risiko: 0.01, hv: 0.05, bu: 0.025, nl: 0.02, verhandlung: 0.04 }, opex: { gewinn: 0.04 }, capex: { risiko: 0.02 } },
    lohn: { tarif: { 6: { 2028: g('FTE_PROD!E28') }, 7: { 2028: g('FTE_PROD!E29') } }, steigerungStandard: 0.025, steigerungOverhead: 0.025, praemien: 0.027, svAG: 0.2386, lohnnebengemeinkosten: 0.005 },
    schichtzonen: kopie({ zonen: G._sz.zonen, zuschlaege: G._sz.zuschlaege }),
    schichtmodelle: G._sz.modelle.slice(0, 2).map((m, i) => ({ id: 'sm' + (i + 1), name: m.name, belegung: kopie(m.belegung), wochenKorrektur: m.wochenKorrektur })),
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
      { id: 'op-leasing', block: 'opex', art: 'leasing', name: 'Leasing Stapler', preisMonat: 1200, menge: 3 },
      { id: 'op-strom', block: 'opex', art: 'verbrauch', name: 'Strom', preisMonat: 2500, menge: 1, inflation: true },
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
}

module.exports = { G, g, projekt };
