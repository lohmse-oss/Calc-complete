/* Übernahme aus dem Lagerplaner und Abgleich mit Übersteuerung (src/uebernahme.js, beide Werkzeuge).
   Die Übergabe in test/daten/lp-uebergabe-beispiel.json stammt aus dem mittelgroßen Testprojekt des Lagerplaners
   (tools/lp-uebergabe/erzeuge.js). Aufruf: node test/lager-test.js */
const K = require('../src/kalk-kern.js');
const UE = require('../src/uebernahme.js');
const SC = require('../src/schema.js');
const { g, projekt } = require('./fall-a.js');
const U0 = require('./daten/lp-uebergabe-beispiel.json');
// Regalteile werden ein Anlagegut (Nr. 108); der Abgleich je Feld ist an der Bodenmarkierung geprüft, das Entfernen am Rückbau
{ const m = U0.investitionen.find((x) => x.id === 'bom-marking'); U0.summeInvestition += (48 - m.preis) * m.menge + 900; m.preis = 48; m.menge = 438; U0.investitionen.push({ id: 'rueckbau', name: 'Rückbau- und Demontage-Pauschale', menge: 1, einheit: 'pauschal', preis: 900, kategorie: m.kategorie }); }
const PZT = require('./daten/pzt-uebergabe-beispiel.json');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => ok(typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-6 : tol), label + ' (ist ' + ist + ', soll ' + soll + ')');
const copy = (x) => JSON.parse(JSON.stringify(x));
const finde = (P, id) => (P.capex || []).concat(P.positionen || []).find((x) => x.id === id);
const schemaOk = (P, label) => { const r = SC.pruefe(P); ok(r.fehler.length === 0 && r.hinweise.length === 0, label + ': Schema ohne Befund ' + r.fehler.concat(r.hinweise).join('; ')); };

// ───── Erste Übernahme in Referenzfall A ─────
const P0 = projekt(), vorher = JSON.stringify(P0);
const A = UE.uebernimmLager(P0, U0, { zuordnung: { halle: 'mi-halle' }, zeit: '2026-12-10T09:00:00.000Z', datei: 'lager.json' });
const N = A.projekt;
ok(JSON.stringify(P0) === vorher, 'Projekt bleibt unverändert');
schemaOk(N, 'nach der Übernahme');
const halle = finde(N, 'mi-halle');
ok(halle.lp === 'halle' && halle.menge === 4320 && halle.preisMonat === 5.5 && halle.block === 'miete' && halle.name === 'Halle', 'Fläche: bestehende Halle verknüpft, Menge = m², Preis = Miete je m²');
ok(halle.inflation === true, 'Fläche: Inflation aus der Kalkulation bleibt');
ok(A.zuordnung.find((z) => z.lp === 'halle').neu === false, 'Zuordnung meldet die Verknüpfung');
const capexLp = N.capex.filter((c) => c.lp);
near(capexLp.reduce((s, c) => s + c.preis * c.menge, 0), U0.summeInvestition, 'Investitionen aus dem Lagerplaner = CAPEX laut Stückliste', 0.05);
ok(capexLp.map((c) => c.lp).join() === 'regalanlage,bom-marking,rueckbau', 'Regalanlage als ein Anlagegut, Bodenmarkierung und Rückbau einzeln');
const frame = finde(N, 'lp-bom-marking');
ok(frame.vonJahr === 2028 && frame.bisJahr === 2030 && frame.zinsen === true && frame.kategorie === 'Regale & Lagertechnik', 'Neue Investition: Abschreibung über die Laufzeit, mit Zinsen, Kategorie');
ok(frame.abgleich.werte.menge === frame.menge && frame.abgleich.werte.preis === 48, 'Abgleich hält die gelieferten Werte fest');
const schub = finde(N, 'lp-ffz-schubmast');
ok(schub && schub.block === 'opex' && schub.art === 'leasing' && schub.menge === 2 && schub.preisMonat === undefined, 'FFZ mit Leasing: Leasingposition, Anzahl als Menge, ohne Preis');
ok(!finde(N, 'lp-ffz-hochhub'), 'FFZ ohne Anzahl nicht angelegt');
ok(A.hinweise.some((h) => /Schubmaststapler: Leasingrate je Fahrzeug und Monat fehlt/.test(h)), 'Hinweis: Leasingrate fehlt');
ok(A.hinweise.some((h) => /Lagerplaner plant mit 2027-04-01 bis 2032-03-31/.test(h)), 'Hinweis: andere Laufzeit im Lagerplaner');
ok(A.hinweise.some((h) => /neue Kostenpositionen aus dem Lagerplaner ohne Verteilung/.test(h)), 'Hinweis: neue Positionen ohne Verteilung');
ok(A.hinweise.some((h) => /^Lagerplaner: Anzahl der Flurförderzeuge „Hochhubwagen“ fehlt/.test(h)), 'Hinweise des Lagerplaners durchgereicht');
ok(N.quellen.lagerplaner.uebernommen === '2026-12-10T09:00:00.000Z' && N.quellen.lagerplaner.datei === 'lager.json' && N.quellen.lagerplaner.preisstand === '2026-11', 'Stand der Übernahme vermerkt');
ok(A.konflikte.length === 0 && UE.uebersteuerungen(N).length === 0, 'Erste Übernahme: keine Konflikte, nichts übersteuert');
const R = K.rechne(N);
ok(!R.gesperrt, 'Kern rechnet nach der Übernahme');
ok(R.ueberleitung.zeilen.some((z) => z.art === 'nicht-verteilt' && z.ampel === 'rot'), 'Neue Kosten ohne Verteilung sind rot in der Überleitung');

// ───── Zweite Übernahme ohne Änderung: nichts passiert ─────
const B = UE.uebernimmLager(N, U0, { zuordnung: { halle: 'mi-halle' }, zeit: '2026-12-10T09:00:00.000Z', datei: 'lager.json' });
ok(B.aenderungen.length === 0 && B.konflikte.length === 0, 'Gleiche Übergabe erneut: keine Änderung');
const B2 = UE.uebernimmLager(N, U0, { zuordnung: { halle: 'mi-halle' }, zeit: '2026-12-11T10:00:00.000Z', datei: 'lager.json' });
ok(B2.aenderungen.length === 1 && B2.aenderungen[0].pfad === 'quellen.lagerplaner.uebernommen', 'Später erneut: nur der Stand der Übernahme ändert sich');

// ───── Übersteuern, dann neu übernehmen ─────
const N2 = copy(N);
finde(N2, 'lp-bom-marking').preis = 50; finde(N2, 'lp-bom-marking').uebersteuert = { preis: 'Rahmenvertrag 2027' };
finde(N2, 'lp-bom-marking').name = 'Regalrahmen'; finde(N2, 'lp-bom-marking').restwert = 500; finde(N2, 'lp-bom-marking').bisJahr = 2029;
finde(N2, 'lp-ffz-schubmast').preisMonat = 650;
const U2 = copy(U0);
const ue = UE.uebersteuerungen(N2);
ok(ue.length === 1 && ue[0].id === 'lp-bom-marking' && ue[0].feld === 'preis' && ue[0].wert === 50 && ue[0].geliefert === 48 && ue[0].begruendung === 'Rahmenvertrag 2027' && ue[0].quelle === 'lagerplaner', 'Übersteuerung erkannt (Preis der Kalkulation ist nicht übersteuert)');
const C = UE.uebernimmLager(N2, U2, { zuordnung: { halle: 'mi-halle' } });
let fr = finde(C.projekt, 'lp-bom-marking');
ok(fr.preis === 50 && fr.uebersteuert.preis === 'Rahmenvertrag 2027' && C.konflikte.length === 0, 'Werkzeug unverändert: Übersteuerung bleibt ohne Konflikt');
ok(fr.name === 'Regalrahmen' && fr.restwert === 500 && fr.bisJahr === 2029, 'Felder der Kalkulation bleiben (Name, Restwert, Abschreibung)');
ok(finde(C.projekt, 'lp-ffz-schubmast').preisMonat === 650, 'Leasingrate der Kalkulation bleibt');
U2.investitionen.find((x) => x.id === 'bom-marking').preis = 52;
U2.investitionen.find((x) => x.id === 'bom-marking').menge = 180;
const D = UE.uebernimmLager(N2, U2, { zuordnung: { halle: 'mi-halle' } });
fr = finde(D.projekt, 'lp-bom-marking');
ok(fr.preis === 50 && fr.menge === 180, 'Neue Lieferung: übersteuerter Preis bleibt, Menge folgt dem Lagerplaner');
ok(D.konflikte.length === 1 && D.konflikte[0].feld === 'preis' && D.konflikte[0].kalkulation === 50 && D.konflikte[0].vorher === 48 && D.konflikte[0].jetzt === 52 && D.konflikte[0].begruendung === 'Rahmenvertrag 2027', 'Konflikt gemeldet: Kalkulation, vorher, jetzt, Begründung');
ok(fr.abgleich.werte.preis === 52 && UE.uebersteuerungen(D.projekt)[0].geliefert === 52, 'Abgleich merkt sich die neue Lieferung');
ok(D.hinweise.some((h) => /Regalrahmen: preis ist übersteuert und bleibt/.test(h)), 'Konflikt auch als Hinweis');
const E1 = UE.uebernimmLager(N2, U2, { zuordnung: { halle: 'mi-halle' }, uebernehmen: ['lp-bom-marking.preis'] });
fr = finde(E1.projekt, 'lp-bom-marking');
ok(fr.preis === 52 && !fr.uebersteuert && E1.konflikte.length === 0, 'Einzeln übernommen: Wert des Werkzeugs, Begründung entfällt');
const E2 = UE.uebernimmLager(N2, U2, { zuordnung: { halle: 'mi-halle' }, uebersteuerung: 'uebernehmen' });
ok(finde(E2.projekt, 'lp-bom-marking').preis === 52 && UE.uebersteuerungen(E2.projekt).length === 0, 'Alle übernommen: keine Übersteuerung mehr');
schemaOk(D.projekt, 'mit Übersteuerung');

// ───── Miete ohne Angabe im Lagerplaner gehört der Kalkulation ─────
const U3 = copy(U0); U3.flaechen[0].mieteM2Monat = 0;
const F = UE.uebernimmLager(projekt(), U3);
const h3 = finde(F.projekt, 'lp-halle');
ok(h3 && h3.menge === 4320 && h3.preisMonat === undefined && F.hinweise.some((h) => /Halle: Miete je m² und Monat fehlt/.test(h)), 'Ohne Miete: neue Fläche ohne Preis, Hinweis');
h3.preisMonat = 6.2;
const F2 = UE.uebernimmLager(F.projekt, U3);
ok(finde(F2.projekt, 'lp-halle').preisMonat === 6.2 && F2.konflikte.length === 0 && UE.uebersteuerungen(F2.projekt).length === 0, 'Miete der Kalkulation bleibt und gilt nicht als übersteuert');

// ───── Entfernen und Wechsel der Beschaffung ─────
const U4 = copy(U0);
U4.investitionen = U4.investitionen.filter((x) => x.id !== 'rueckbau');
U4.ffz.find((f) => f.typ === 'schubmast').beschaffung = 'kauf';
U4.ffz.find((f) => f.typ === 'ameise').anzahl = 0;
const N4 = copy(N); N4.verteilung['lp-rueckbau'] = { fix: 1, anteile: { pb3: 1 } };
const G4 = UE.uebernimmLager(N4, U4, { zuordnung: { halle: 'mi-halle' } });
ok(!finde(G4.projekt, 'lp-rueckbau') && !G4.projekt.verteilung['lp-rueckbau'] && G4.hinweise.some((h) => /Rückbau.*nicht mehr aus dem Lagerplaner/.test(h)), 'Nicht mehr geliefert: entfernt samt Verteilung');
ok(!finde(G4.projekt, 'lp-ffz-ameise'), 'Anzahl 0: entfernt');
const sm = G4.projekt.positionen.find((c) => c.lp === 'ffz-schubmast');
ok(sm && sm.menge === 2 && !G4.projekt.capex.some((p) => p.lp === 'ffz-schubmast'), 'Kauf statt Leasing im Lagerplaner: der Eintrag bleibt Leasing, die Beschaffung führt die Kalkulation (Nr. 55)');
ok(G4.hinweise.some((h) => /^Schubmaststapler: Der Lagerplaner nennt Kauf, die Beschaffung führt die Kalkulation \(Leasing oder Miete\)$/.test(h)), 'Hinweis auf die abweichende Beschaffung');
const NU = copy(U4); NU.ffz.push({ id: 'ffz-neu', typ: 'neu', name: 'Neues Fahrzeug', anzahl: 1, beschaffung: 'kauf' });
const G5 = UE.uebernimmLager(N4, NU, { zuordnung: { halle: 'mi-halle' } });
ok(G5.projekt.capex.some((c) => c.lp === 'ffz-neu' && c.kategorie === 'FFZ & Fahrzeuge') && G5.hinweise.some((h) => /Neues Fahrzeug: Kaufpreis je Fahrzeug fehlt/.test(h)), 'neues Fahrzeug: die Beschaffung des Lagerplaners gilt beim Anlegen');
const ohneLp = N4.capex.filter((c) => !c.lp).map((c) => c.id).join();
ok(G4.projekt.capex.filter((c) => !c.lp).map((c) => c.id).join() === ohneLp, 'Einträge ohne Verknüpfung bleiben unberührt');
schemaOk(G4.projekt, 'nach Entfernen und Wechsel');

// ───── Prozesszeitentool: derselbe Abgleich ─────
function projektPzt() {
  const P = projekt();
  P.zeitraum = { sop: '2027-01-01', eop: '2029-12-31' }; P.kalender.feiertage = 12;
  P.lohn.tarif = { 6: { 2027: g('FTE_PROD!E28') }, 7: { 2027: g('FTE_PROD!E29') } };
  P.personal = []; P.capex.forEach((c) => { c.vonJahr = 2027; c.bisJahr = 2029; });
  Object.keys(P.verteilung).forEach((id) => { if (!P.capex.concat(P.positionen).some((x) => x.id === id)) delete P.verteilung[id]; });
  return P;
}
const LG = { lohngruppen: { f1: 7, f2: 6, f3: 6 } };
const T1 = UE.uebernimm(projektPzt(), PZT, LG).projekt;
const f3 = T1.personal.find((f) => f.pzt === 'f3|24/7');
ok(f3.abgleich && f3.abgleich.werte.fteBrutto[2028] === f3.fteBrutto[2028], 'PZT: Abgleich hält die Brutto-FTE fest');
const T2 = copy(T1); const f3b = T2.personal.find((f) => f.pzt === 'f3|24/7');
f3b.fteBrutto[2028] = 6; f3b.uebersteuert = { fteBrutto: 'Springer für Inventur' };
ok(UE.uebersteuerungen(T2).some((u) => u.id === f3b.id && u.feld === 'fteBrutto' && u.quelle === 'prozesszeitentool'), 'PZT: übersteuerte Brutto-FTE erkannt');
const T3 = UE.uebernimm(T2, PZT, LG);
ok(T3.projekt.personal.find((f) => f.id === f3b.id).fteBrutto[2028] === 6 && T3.konflikte.length === 0, 'PZT: Lieferung unverändert, Übersteuerung bleibt');
const PZT2 = copy(PZT); PZT2.zeilen.find((z) => z.id === 'f3|24/7').fteBrutto[2028] = 5.6;
const T4 = UE.uebernimm(T2, PZT2, LG);
ok(T4.projekt.personal.find((f) => f.id === f3b.id).fteBrutto[2028] === 6 && T4.konflikte.length === 1 && T4.konflikte[0].feld === 'fteBrutto', 'PZT: neue Lieferung, Konflikt gemeldet, Übersteuerung bleibt');
const T5 = UE.uebernimm(T2, PZT2, Object.assign({ uebersteuerung: 'uebernehmen' }, LG));
ok(T5.projekt.personal.find((f) => f.id === f3b.id).fteBrutto[2028] === 5.6 && !T5.projekt.personal.find((f) => f.id === f3b.id).uebersteuert, 'PZT: alle übernommen');
// Jahreswerte gleichen sich je Jahr ab: nur das übersteuerte Jahr bleibt
const gl = (v) => +v.toPrecision(12);   // die Übernahme glättet Rechenreste auf 12 gültige Stellen
const PZT3 = copy(PZT), z3 = PZT3.zeilen.find((z) => z.id === 'f3|24/7'); z3.fteBrutto[2027] += 1; z3.fteBrutto[2029] += 1;
const T8 = UE.uebernimm(T2, PZT3, LG), f8 = T8.projekt.personal.find((f) => f.id === f3b.id);
ok(f8.fteBrutto[2027] === gl(z3.fteBrutto[2027]) && f8.fteBrutto[2029] === gl(z3.fteBrutto[2029]) && f8.fteBrutto[2028] === 6, 'PZT: Jahre ohne Übersteuerung folgen dem Werkzeug, 2028 bleibt');
ok(T8.konflikte.length === 0 && f8.uebersteuert.fteBrutto === 'Springer für Inventur' && f8.abgleich.werte.fteBrutto[2027] === gl(z3.fteBrutto[2027]), 'PZT: kein Konflikt, Begründung bleibt, Abgleich auf dem neuen Stand');
ok(T8.aenderungen.some((a) => /fteBrutto/.test(a.pfad)), 'PZT: geänderte Jahre stehen in den Änderungen');
z3.fteBrutto[2028] = 5.6;
const T9 = UE.uebernimm(T2, PZT3, LG), f9 = T9.projekt.personal.find((f) => f.id === f3b.id);
ok(T9.konflikte.length === 1 && f9.fteBrutto[2028] === 6 && f9.fteBrutto[2027] === gl(z3.fteBrutto[2027]) && T9.konflikte[0].kalkulation[2027] === gl(z3.fteBrutto[2027]), 'PZT: Konflikt nur im übersteuerten Jahr, die übrigen Jahre folgen');
const PZT4 = copy(PZT); PZT4.zeilen.find((z) => z.id === 'f3|24/7').fteBrutto[2028] = 6;
const T10 = UE.uebernimm(T2, PZT4, LG), f10 = T10.projekt.personal.find((f) => f.id === f3b.id);
ok(!f10.uebersteuert && T10.konflikte.length === 0 && UE.uebersteuerungen(T10.projekt).length === 0, 'PZT: Werkzeug liefert den übersteuerten Wert: Übersteuerung erledigt');
// Menge als Jahresreihe in der Kalkulation, Zahl im Lagerplaner
const H0 = UE.uebernimmLager(projekt(), U0, {}).projekt, H1 = copy(H0), h1 = finde(H1, 'lp-halle');
h1.menge = { 2027: h1.menge, 2029: 5000 }; h1.uebersteuert = { menge: 'Erweiterung 2029' };
const U5 = copy(U0); U5.flaechen.find((f) => f.id === 'halle').m2 += 100;
const H2 = UE.uebernimmLager(H1, U5, {}), h2 = finde(H2.projekt, 'lp-halle');
ok(h2.menge[2027] === U5.flaechen.find((f) => f.id === 'halle').m2 && h2.menge[2029] === 5000 && H2.konflikte.length === 1 && H2.konflikte[0].feld === 'menge', 'LP: Zahl gegen Jahresreihe: Startjahr folgt, 2029 bleibt mit Konflikt');
const f1 = T1.personal.find((f) => f.pzt === 'f1|MO-FR 2'), T6 = copy(T1); T6.personal.find((f) => f.id === f1.id).lg = 6; T6.personal.find((f) => f.id === f1.id).name = 'Staplerfahrer Früh';
const T7 = UE.uebernimm(T6, PZT2, LG).projekt.personal.find((f) => f.id === f1.id);
ok(T7.lg === 6 && T7.name === 'Staplerfahrer Früh' && UE.uebersteuerungen(T6).length === 0, 'PZT: Lohngruppe und Name gehören der Kalkulation');
schemaOk(T4.projekt, 'PZT mit Übersteuerung');

// ───── Formatversion und leere Übergabe ─────
const V2 = Object.assign(copy(U0), { formatVersion: 2 });
ok(UE.uebernimmLager(projekt(), V2, {}).hinweise.some((h) => /Formatversion 2/.test(h)) && !UE.uebernimmLager(projekt(), U0, {}).hinweise.some((h) => /Formatversion/.test(h)), 'LP: neuere Formatversion gemeldet');
ok(UE.uebernimm(projektPzt(), Object.assign(copy(PZT), { formatVersion: 3 }), LG).hinweise.some((h) => /Formatversion 3/.test(h)), 'PZT: neuere Formatversion gemeldet');
ok(UE.leer({ format: 'lp-uebergabe', formatVersion: 1 }) && UE.leer({ format: 'lp-uebergabe', ffz: [{ id: 'x', anzahl: 0 }], flaechen: [{ id: 'h', m2: 0 }] }) && !UE.leer(U0), 'LP: leere Übergabe erkannt');
ok(UE.leer({ format: 'pzt-uebergabe', jahre: [2027], zeilen: [] }) && !UE.leer(PZT) && UE.leer(null), 'PZT: leere Übergabe erkannt');

// ───── Nutzungsszenario (optional, ENTSCHEIDUNGEN Nr. 44) ─────
{
  const o = { zuordnung: { halle: 'mi-halle' }, zeit: '2026-12-16T09:00:00.000Z', datei: 'lager.json' };
  const ohne = UE.uebernimmLager(projekt(), U0, o).projekt;
  ok(!('nutzung' in ohne.quellen.lagerplaner), 'Nutzung: ohne Angabe nichts vermerkt (Übergaben ohne Szenario bleiben gültig)');
  const U1 = copy(U0); U1.projekt.nutzung = { id: 'warehouse', name: 'Warehouse / Distributionslager' };
  const A1 = UE.uebernimmLager(projekt(), U1, o);
  ok(JSON.stringify(A1.projekt.quellen.lagerplaner.nutzung) === '{"id":"warehouse","name":"Warehouse / Distributionslager"}', 'Nutzung: Szenario vermerkt');
  schemaOk(A1.projekt, 'Nutzung vermerkt');
  ok(!A1.hinweise.some((h) => /Nutzungsszenario/.test(h)), 'Nutzung: ohne Abweichung kein Hinweis');
  const U2 = copy(U0); U2.projekt.nutzung = { id: 'crossdock', name: 'Cross-Dock / Umschlag', abweichungen: ['Reichweite 9 Tage (Prämisse: höchstens 3 Tage)', 7, ''] };
  const A2 = UE.uebernimmLager(A1.projekt, U2, o);
  ok(A2.hinweise.some((h) => h === 'Nutzungsszenario im Lagerplaner geändert: Warehouse / Distributionslager → Cross-Dock / Umschlag'), 'Nutzung: Wechsel des Szenarios gemeldet');
  ok(A2.hinweise.some((h) => /„Cross-Dock \/ Umschlag“: 1 Eingabe weicht von den Prämissen ab \(Reichweite 9 Tage/.test(h)), 'Nutzung: Abweichung von den Prämissen gemeldet');
  ok(JSON.stringify(A2.projekt.quellen.lagerplaner.nutzung.abweichungen) === '["Reichweite 9 Tage (Prämisse: höchstens 3 Tage)"]', 'Nutzung: nur Texte übernommen');
  schemaOk(A2.projekt, 'Nutzung mit Abweichungen');
  const U3 = copy(U0); U3.projekt.nutzung = { name: 'ohne Kennung' };
  ok(!('nutzung' in UE.uebernimmLager(projekt(), U3, o).projekt.quellen.lagerplaner), 'Nutzung: ohne Kennung ignoriert');
}

// ───── Datei erkennen ─────
ok(UE.erkenne(U0) === 'lagerplaner' && UE.erkenne(Object.assign({ format: 'pzt-uebergabe', formatVersion: 1 }, PZT)) === 'prozesszeitentool' && UE.erkenne(PZT) === 'prozesszeitentool', 'Übergaben erkannt');
ok(UE.erkenne(SC.datei(projekt())) === null && UE.erkenne(null) === null, 'Projektakte ist keine Übergabe');
ok(UE.uebernimmLager(projekt(), {}).hinweise[0] === 'Keine Übergabe des Lagerplaners (flaechen, investitionen, ffz fehlen)', 'leere Übergabe');

// Nebenkosten, Leasing-Richtwert und Lagerbasis (Klickmessung 16.12.2026)
{
  const U = JSON.parse(JSON.stringify(U0));
  U.flaechen[0].nebenkostenM2Monat = 1.2;
  U.ffz.forEach((f) => { f.beschaffung = 'leasing'; f.preisMonat = 777; });
  U.lager = { stellplaetze: 1518, bestand: 814 };
  const Pz = projekt(); const R = UE.uebernimmLager(Pz, U, {});
  const nk = R.projekt.positionen.find((x) => x.lp === U.flaechen[0].id + '-nk');
  ok(nk && nk.block === 'miete' && nk.preisMonat === 1.2 && nk.menge === U.flaechen[0].m2, 'Nebenkosten: eigene Position je Fläche');
  const fz = R.projekt.positionen.filter((x) => x.art === 'leasing' && x.lp);
  ok(fz.length > 0 && fz.every((x) => x.preisMonat === 777 && x.richtwert === 'lagerplaner'), 'Leasing: Richtwert des Lagerplaners eingesetzt und gekennzeichnet');
  ok(R.hinweise.some((h) => /als Richtwert des Lagerplaners eingesetzt/.test(h)), 'Leasing: Hinweis auf den Richtwert');
  const P2 = JSON.parse(JSON.stringify(R.projekt)); P2.positionen.filter((x) => x.art === 'leasing' && x.lp).forEach((x) => { x.preisMonat = 1000; delete x.richtwert; });
  const U2 = JSON.parse(JSON.stringify(U)); U2.ffz.forEach((f) => { f.preisMonat = 500; });
  ok(UE.uebernimmLager(P2, U2, {}).projekt.positionen.filter((x) => x.art === 'leasing' && x.lp).every((x) => x.preisMonat === 1000 && !x.richtwert), 'Leasing: Preis der Kalkulation bleibt, Richtwert nur ohne Preis');
  ok(R.projekt.quellen.lagerplaner.lager.stellplaetze === 1518 && R.projekt.quellen.lagerplaner.lager.bestand === 814, 'Lagerbasis: vermerkt');
  ok(R.projekt.quellen.lagerplaner.lager.bestandMittel === undefined, 'Lagerbasis: ohne Spitzenfaktor kein erfundener Mittelbestand');
  const mitF = (f) => { const x = JSON.parse(JSON.stringify(U)); x.lager.spitzenfaktorBestand = f; return UE.uebernimmLager(projekt(), x, {}); };
  ok(mitF(1.2).projekt.quellen.lagerplaner.lager.bestandMittel === 678 && mitF(1.2).projekt.quellen.lagerplaner.lager.bestand === 814, 'Lagerbasis: Mittelbestand = Bestand ÷ Spitzenfaktor');
  schemaOk(mitF(1.2).projekt, 'Lagerbasis mit Mittelbestand: Projektakte nach Schema gültig');
  ok(['x', 0, 0.5].every((f) => mitF(f).projekt.quellen.lagerplaner.lager.bestandMittel === undefined && mitF(f).hinweise.some((h) => /spitzenfaktorBestand ohne Zahl ab 1/.test(h))), 'Lagerbasis: unbrauchbarer Spitzenfaktor übergangen und benannt');
  schemaOk(R.projekt, 'Lagerbasis, Nebenkosten, Richtwert: Projektakte nach Schema gültig');
  const U3 = JSON.parse(JSON.stringify(U0)); delete U3.flaechen[0].nebenkostenM2Monat; U3.flaechen[0].mieteM2Monat = 5.5;
  ok(UE.uebernimmLager(projekt(), U3, {}).hinweise.some((h) => /ohne Nebenkosten/.test(h)), 'Nebenkosten: Hinweis, wenn sie fehlen');
  const kaputt = JSON.parse(JSON.stringify(U)); kaputt.lager = { stellplaetze: 'viele', bestand: -3 }; kaputt.ffz[0].preisMonat = 'teuer';
  const Rk = UE.uebernimmLager(projekt(), kaputt, {});
  ok(!(Rk.projekt.quellen.lagerplaner.lager) && Rk.hinweise.some((h) => /lager\.stellplaetze ohne Zahl/.test(h)), 'Lagerbasis: unlesbare Werte übergangen und benannt');
  // Kauf: Kaufpreis-Richtwert des Lagerplaners nur ohne eigenen Preis
  const Uk = JSON.parse(JSON.stringify(U0)); Uk.ffz.forEach((f) => { f.beschaffung = 'kauf'; f.preis = 48000; delete f.preisMonat; });
  const Rkf = UE.uebernimmLager(projekt(), Uk, {}), cx = Rkf.projekt.capex.filter((x) => x.lp && Uk.ffz.some((f) => f.id === x.lp));
  ok(cx.length > 0 && cx.every((x) => x.preis === 48000 && x.richtwert === 'lagerplaner') && Rkf.hinweise.some((h) => /Kaufpreis 48000 € je Fahrzeug als Richtwert/.test(h)), 'Kauf: Kaufpreis-Richtwert eingesetzt und gekennzeichnet');
  schemaOk(Rkf.projekt, 'Kauf mit Richtwert: Projektakte nach Schema gültig');
  const Pk = JSON.parse(JSON.stringify(Rkf.projekt)); Pk.capex.filter((x) => x.richtwert).forEach((x) => { x.preis = 40000; delete x.richtwert; });
  ok(UE.uebernimmLager(Pk, Uk, {}).projekt.capex.filter((x) => x.lp && Uk.ffz.some((f) => f.id === x.lp)).every((x) => x.preis === 40000 && !x.richtwert), 'Kauf: Preis der Kalkulation bleibt');
}

// ───── Mehrere Standorte: je Standort eine Planungsdatei, die Übergaben addieren sich ─────
{
  const mit = (id, name, f) => { const U = copy(U0); U.projekt = Object.assign({}, U.projekt, { standort: { id, name } }); if (f) f(U); return U; };
  const UA = mit('standort-a', 'Standort A', (U) => { U.lager = { stellplaetze: 1200, bestand: 800 }; }), UB = mit('standort-b', 'Standort B', (U) => { U.flaechen[0].m2 = 2000; U.lager = { stellplaetze: 500, bestand: 300 }; });
  const RA = UE.uebernimmLager(projekt(), UA, { zeit: '2026-12-17T10:00:00.000Z', datei: 'a.json' });
  const RB = UE.uebernimmLager(RA.projekt, UB, { zeit: '2026-12-17T10:05:00.000Z', datei: 'b.json' });
  const NB = RB.projekt, lpA = (P) => P.capex.concat(P.positionen).filter((e) => e.lpStandort === 'standort-a'), lpB = (P) => P.capex.concat(P.positionen).filter((e) => e.lpStandort === 'standort-b');
  schemaOk(NB, 'Zwei Standorte');
  ok(lpA(NB).length === lpA(RA.projekt).length && lpA(NB).length > 0 && lpB(NB).length === lpA(NB).length, 'Zwei Standorte: B kommt hinzu, A bleibt vollständig');
  const hA = NB.positionen.find((e) => e.lp === 'standort-a/halle'), hB = NB.positionen.find((e) => e.lp === 'standort-b/halle');
  ok(hA && hB && hA.id !== hB.id && hA.menge === 4320 && hB.menge === 2000, 'Zwei Standorte: je eine Halle mit ihrer Fläche');
  ok(hA.name === 'Standort A · Halle' && hB.name === 'Standort B · Halle', 'Zwei Standorte: Name mit Standort');
  near(NB.capex.filter((c) => c.lp).reduce((s, c) => s + c.preis * c.menge, 0), 2 * U0.summeInvestition, 'Zwei Standorte: Investitionen addieren sich', 0.1);
  const q = NB.quellen.lagerplaner;
  ok(q.standorte['standort-a'].datei === 'a.json' && q.standorte['standort-b'].datei === 'b.json' && q.standorte['standort-b'].name === 'Standort B', 'Zwei Standorte: Stand je Standort vermerkt');
  const UB2 = JSON.parse(JSON.stringify(UB)); UB2.lager.spitzenfaktorBestand = 1.5;
  ok(q.lager.bestandMittel === undefined && UE.uebernimmLager(RA.projekt, UB2, {}).projekt.quellen.lagerplaner.lager.bestandMittel === 1000, 'Zwei Standorte: Mittelbestand als Summe, ohne Spitzenfaktor zählt der Bestand');
  ok(q.lager.stellplaetze === 1700 && q.lager.bestand === 1100, 'Zwei Standorte: Lagerbasis = Summe der Standorte');
  ok(RB.hinweise.some((h) => /2 Standorte übernommen \(Standort A, Standort B\)/.test(h)), 'Zwei Standorte: Hinweis nennt beide');
  // Erneute Übergabe von A ohne eine Investition: nur A verliert sie, B bleibt
  const weg = 'bom-marking';
  const RA2 = UE.uebernimmLager(NB, mit('standort-a', 'Standort A', (U) => { U.investitionen = U.investitionen.filter((x) => x.id !== weg); }), {});
  const N2 = RA2.projekt;
  ok(!N2.capex.some((e) => e.lp === 'standort-a/' + weg) && N2.capex.some((e) => e.lp === 'standort-b/' + weg), 'Erneute Übergabe: entfernt nur beim eigenen Standort');
  ok(RA2.hinweise.some((h) => /kommt nicht mehr aus dem Lagerplaner \(Standort A\)/.test(h)) && !RA2.hinweise.some((h) => /Standort B · .*entfernt/.test(h)), 'Erneute Übergabe: Hinweis nennt den Standort');
  ok(lpB(N2).length === lpB(NB).length, 'Erneute Übergabe: Standort B unverändert');
  // Eigene Werte der Kalkulation bleiben je Standort erhalten
  const P3 = copy(N2); P3.positionen.find((e) => e.lp === 'standort-b/halle').inflation = false;
  ok(UE.uebernimmLager(P3, UA, {}).projekt.positionen.find((e) => e.lp === 'standort-b/halle').inflation === false, 'Übergabe von A lässt Werte von B unberührt');
  // Frühere Übergabe ohne Standort: Einträge gehören zum ersten Standort, nichts wird doppelt angelegt
  const alt = UE.uebernimmLager(projekt(), U0, {}).projekt, nAlt = alt.capex.concat(alt.positionen).filter((e) => e.lp).length;
  const RU = UE.uebernimmLager(alt, UA, {}), NU = RU.projekt;
  ok(NU.capex.concat(NU.positionen).filter((e) => e.lp).length === nAlt && lpA(NU).length === nAlt, 'Ohne Standort → mit Standort: Einträge übernommen, nicht doppelt');
  ok(RU.hinweise.some((h) => /Einträge einer früheren Übergabe ohne Standort gehören jetzt zum Standort Standort A/.test(h)), 'Ohne Standort → mit Standort: Hinweis');
  ok(!RU.hinweise.some((h) => /entfernt/.test(h)), 'Ohne Standort → mit Standort: nichts entfernt');
  // Ungültige Kennung: Standort übergangen und benannt, Übergabe wie ohne Standort
  const RX = UE.uebernimmLager(projekt(), mit('Standort A!', 'X'), {});
  ok(RX.hinweise.some((h) => /projekt\.standort ohne gültige Kennung/.test(h)) && RX.projekt.positionen.some((e) => e.lp === 'halle' && !e.lpStandort), 'Ungültige Standort-Kennung übergangen');
  schemaOk(N2, 'Zwei Standorte nach erneuter Übergabe');
}

// ───── Fehlende Angaben: investitionenFehlen und ffz[].anzahlFehlt sind nicht 0 ─────
{
  const f0 = U0.ffz[0], ffzU = (x) => { const U = copy(U0); U.ffz = [Object.assign({}, f0, x)]; return U; };
  const erst = UE.uebernimmLager(projekt(), ffzU({ anzahl: 3 }), {}).projekt, geraet = (P) => P.capex.concat(P.positionen).find((e) => /ffz-/.test(e.lp || ''));
  const L = ffzU({ anzahl: 0, anzahlFehlt: true }); L.investitionen = []; L.summeInvestition = 0; L.investitionenFehlen = true;
  const R = UE.uebernimmLager(erst, L, {}), N = R.projekt, invest = (P) => P.capex.filter((e) => e.lp && !/ffz-/.test(e.lp));
  ok(invest(erst).length > 0 && invest(N).length === invest(erst).length, 'Investitionen fehlen: die bisherigen bleiben');
  ok(geraet(N) && geraet(N).menge === 3, 'Anzahl fehlt: das Fahrzeug bleibt mit 3');
  ok(R.hinweise.filter((h) => /Angabe fehlt im Lagerplaner, der bisherige Wert bleibt/.test(h)).length === invest(erst).length + 1, 'Fehlt: je Eintrag ein Hinweis');
  ok(JSON.stringify(N.quellen.lagerplaner.fehlt) === JSON.stringify({ investitionen: true, ffz: [f0.name] }), 'Fehlt: im Stand vermerkt');
  schemaOk(N, 'Fehlende Angaben');
  const leer = UE.uebernimmLager(erst, Object.assign(ffzU({ anzahl: 0 }), { investitionen: [] }), {}).projekt;
  ok(!geraet(leer) && !invest(leer).length && !leer.quellen.lagerplaner.fehlt, 'Eine 0 ohne Kennzeichen gilt als Angabe: Einträge entfallen');
}

// ───── Regal als ein Anlagegut (Nr. 108) ─────
{
  const LA = require('../src/lager-auswahl.js'), o = { zuordnung: { halle: 'mi-halle' } }, regal = N.capex.find((c) => c.lp === 'regalanlage');
  const soll = U0.investitionen.filter((x) => !['bom-marking', 'rueckbau'].includes(x.id)).reduce((s, x) => s + x.preis * x.menge, 0);
  near(regal.preis, soll, 'Regalanlage: Preis = Summe der Teile mit Montage und Zuschlägen', 0.01);
  ok(regal.menge === 1 && regal.teile.length === U0.investitionen.length - 2 && /^Rahmen.*: 168 × 48 €$/.test(regal.teile[0]), 'Regalanlage: Teile als Text');
  ok(LA.regalAnlage([{ id: 'bom-marking', menge: 5, preis: 4 }]).anlage === null, 'ohne Regalrahmen (Blocklager) keine Regalanlage');
  // GWG: Die Teile lagen einzeln unter 1.000 €, das Regal liegt darüber
  const oto = K.rechne(N).oto; ok(oto.invest >= soll, 'Regalanlage zählt als Investition, nicht als GWG');
  // Altbestand mit einzelnen Teilen: eine Position, gleiche Kosten, eigener Preis und Verteilung bleiben
  const Nalt = copy(N); Nalt.capex = Nalt.capex.filter((c) => c.lp !== 'regalanlage');
  U0.investitionen.filter((x) => !['bom-marking', 'rueckbau'].includes(x.id)).forEach((x) => Nalt.capex.push({ id: 'lp-' + x.id.toLowerCase(), name: x.name, kategorie: x.kategorie, vonJahr: 2028, bisJahr: 2030, zinsen: true, menge: x.menge, preis: x.preis, lp: x.id, abgleich: { werte: { menge: x.menge, preis: x.preis } } }));
  delete Nalt.verteilung['lp-regalanlage']; Nalt.capex.forEach((c) => { if (c.lp) Nalt.verteilung[c.id] = { fix: 1, anteile: { pb3: 1 } }; });
  const kosten = (P) => K.rechne(P).capex.reduce((s, c) => s + Object.values(c.kosten).reduce((a, b) => a + b, 0), 0);
  const M = UE.uebernimmLager(Nalt, U0, o), RM = M.projekt.capex.filter((c) => c.lp === 'regalanlage');
  ok(RM.length === 1 && !M.projekt.capex.some((c) => /bom-(frame|beam)/.test(c.lp || '')) && M.konflikte.length === 0, 'Altbestand: Teile zusammengelegt, ohne Konflikt');
  near(kosten(M.projekt), kosten(Nalt), 'Altbestand: gleiche Kosten', 0.05); ok(JSON.stringify(M.projekt.verteilung[RM[0].id]) === JSON.stringify({ fix: 1, anteile: { pb3: 1 } }), 'Altbestand: Verteilung bleibt');
  ok(Object.keys(M.projekt.verteilung).every((id) => finde(M.projekt, id) || (M.projekt.personal || []).concat(M.projekt.overhead || []).some((x) => x.id === id)), 'Altbestand: keine Verteilung ohne Eintrag'); schemaOk(M.projekt, 'Altbestand');
  const Ne = copy(Nalt), tr = Ne.capex.find((c) => c.lp === 'bom-beamPair'); tr.preis = 30; tr.uebersteuert = { preis: 'Angebot Händler' };
  const Me = UE.uebernimmLager(Ne, U0, o).projekt.capex.find((c) => c.lp === 'regalanlage');
  near(Me.preis, soll + 4 * tr.menge, 'Altbestand: eigener Preis bleibt in der Summe', 0.01); ok(Me.uebersteuert.preis === 'Angebot Händler' && UE.uebersteuerungen({ capex: [Me] }).length === 1, 'Altbestand: Begründung bleibt');
}

// ───── Auswahl je Position und Verzicht auf den Stand (Nr. 107) ─────
{
  const o = (a) => ({ zuordnung: { halle: 'mi-halle' }, auslassen: a }), KS = 'vom Kunden gestellt', erst = UE.uebernimmLager(projekt(), U0, o({ regalanlage: KS, 'ffz-schubmast': 'schon vorhanden' })), P1 = erst.projekt, q = P1.quellen.lagerplaner;
  ok(!P1.capex.some((c) => c.lp === 'regalanlage') && !P1.positionen.some((c) => c.lp === 'ffz-schubmast') && P1.capex.some((c) => c.lp === 'bom-marking'), 'ausgelassen: nicht angelegt, der Rest schon');
  ok(q.ausgelassen.length === 2 && q.ausgelassen[0].grund === KS && q.ausgelassen[0].wert > 0 && q.ausgelassen[1].typ === 'schubmast' && q.ausgelassen[1].anzahl === 2, 'ausgelassen: mit Grund und Umfang vermerkt'); schemaOk(P1, 'Auswahl');
  ok(erst.posten.length === 4 + U0.ffz.filter((f) => f.anzahl > 0).length && erst.posten.find((p) => p.lp === 'halle').m2 === 4320, 'alle Positionen stehen zur Wahl');
  const nochmal = UE.uebernimmLager(P1, U0, {}); ok(!nochmal.projekt.capex.some((c) => c.lp === 'regalanlage') && nochmal.projekt.quellen.lagerplaner.ausgelassen.length === 2, 'nächste Übernahme: Auswahl bleibt gemerkt');
  const wieder = UE.uebernimmLager(P1, U0, o({})); ok(wieder.projekt.capex.some((c) => c.lp === 'regalanlage') && !wieder.projekt.quellen.lagerplaner.ausgelassen, 'Auswahl zurückgenommen: wieder da');
  const spaeter = UE.uebernimmLager(N, U0, o({ regalanlage: KS, halle: KS })); ok(!spaeter.projekt.capex.some((c) => c.lp === 'regalanlage') && spaeter.hinweise.some((h) => /Regalanlage: bewusst nicht übernommen \(vom Kunden gestellt\) und wurde entfernt/.test(h)), 'später ausgelassen: entfernt, Hinweis nennt den Grund');
  ok(!spaeter.projekt.positionen.some((p) => /^halle/.test(p.lp || '')), 'Fläche ausgelassen: auch Nebenkosten');
  // Zwei Standorte: Auswahl je Standort
  const S = (id) => { const U = copy(U0); U.projekt.standort = { id, name: id.toUpperCase() }; return U; };
  const a = UE.uebernimmLager(projekt(), S('a'), { auslassen: { 'a/regalanlage': KS } }).projekt, b = UE.uebernimmLager(a, S('b'), {}).projekt;
  ok(b.capex.filter((c) => /regalanlage$/.test(c.lp || '')).map((c) => c.lp).join() === 'b/regalanlage' && b.quellen.lagerplaner.standorte.a.ausgelassen.length === 1 && !b.quellen.lagerplaner.ausgelassen, 'Standorte: Auswahl je Standort'); schemaOk(b, 'Auswahl je Standort');
  // Ganzer Stand
  const Uf = Object.assign(copy(U0), { freigabe: { zeit: '2026-12-20T10:00:00Z' } }), Pv = projekt();
  ok(UE.standZu(Pv, Uf) === 'neu', 'ohne Vermerk neu'); UE.setzeVerzicht(Pv, Uf, 'lagerplaner', 'Kunde stellt das Lager'); ok(UE.standZu(Pv, Uf) === 'verzicht' && UE.verzicht(Pv, Uf, 'lagerplaner').grund === 'Kunde stellt das Lager', 'Verzicht mit Grund'); schemaOk(Pv, 'Verzicht');
  ok(UE.standZu(Pv, Object.assign(copy(Uf), { freigabe: { zeit: '2026-12-21T10:00:00Z' } })) === 'neu', 'eine spätere Freigabe ist wieder neu');
  UE.setzeVerzicht(Pv, Uf, 'lagerplaner', ''); ok(!Pv.quellen.verzicht && UE.standZu(Pv, Uf) === 'neu', 'Verzicht zurückgenommen');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Übernahme aus dem Lagerplaner und Abgleich: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
