/* Referenzfall B: Fall A, dazu drei Funktionen in den Schichtmodellen 3–5 (MO-FR 2, SO-FR 3, 24/7), Sonderprozesse,
   ein Implementierungsteam (Standortteam aus Overhead und direktem Personal, Anlaufteam mit festem Satz), Umlage der
   Implementierung über die Laufzeit, Angebotswährung USD und eine Verteilung aller neuen Positionen.
   Die Sollwerte stammen aus der Vorlage V6.1, gefüllt mit tools/referenzfall/fill.py (Fall B) und neu berechnet. */
const { projekt: projektA } = require('./fall-a.js');
const G = require('./daten/kalk-v61-fallB.json');
const g = (ref) => { if (G[ref] === undefined || G[ref] === null) throw new Error('Sollwert fehlt: ' + ref); return +G[ref]; };

function projekt() {
  const P = projektA();
  P.schichtmodelle = G._sz.modelle.map((m, i) => ({ id: 'sm' + (i + 1), name: m.name, belegung: JSON.parse(JSON.stringify(m.belegung)), wochenKorrektur: m.wochenKorrektur }));
  P.personal.push(
    { id: 'p-versand', name: 'Versand', lg: 6, zulage: 0, schichtmodell: 'sm3', fteNetto: { 2028: 3 } },
    { id: 'p-kommission', name: 'Kommission', lg: 6, zulage: 0.3, schichtmodell: 'sm4', fteNetto: { 2028: 5 } },
    { id: 'p-pforte', name: 'Pforte', lg: 7, zulage: 0, schichtmodell: 'sm5', fteNetto: { 2028: 1.2 } });
  P.positionen.push(
    { id: 'sp-inventur', block: 'sopro', name: 'Inventur', preisMonat: 1800, menge: 1 },
    { id: 'sp-zert', block: 'sopro', name: 'Zertifizierung', preisMonat: 250, menge: 2 });
  P.implementierung = { monate: 6, umlage: 'laufzeit', team: [
    { name: 'Teamleiter', funktion: 'oh-tl', mannwochen: 4, wochenstunden: 40 },
    { name: 'Lager', funktion: 'p-lager', mannwochen: 4 },
    { name: 'Projektleitung', mannwochen: 3, wochenstunden: 40, stundensatz: (701.5 + 189.9) / 8 }] };
  P.kalender.overhead = { krankheit: 11 };   // FTE_OH!G13 der Vorlage
  P.angebot = { waehrung: 'USD', kurs: g('OtO!D15') };
  Object.assign(P.verteilung, {
    'p-versand': { fix: 0.3, anteile: { pb1: 0.5, pb2: 0.5 } }, 'p-kommission': { fix: 0, anteile: { pb2: 1 } }, 'p-pforte': { fix: 1, anteile: { pb3: 1 } },
    'sp-inventur': { fix: 1, anteile: { pb3: 1 } }, 'sp-zert': { fix: 0.5, anteile: { pb1: 1 } }, implementierung: { fix: 1, anteile: { pb3: 1 } } });
  return P;
}

module.exports = { G, g, projekt };
