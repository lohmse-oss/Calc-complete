/* Geräte aus dem Prozesszeitentool 3 (Block geraete der pzt-uebergabe, ENTSCHEIDUNGEN Nr. 51): Anzahl je Jahr wird
   Leasingposition oder Investition, die Einsatzstunden je Preisbaustein ergeben den Vorschlag für die Verteilung. Den Preis pflegt
   die Kalkulation. Liefert der Lagerplaner denselben Fahrzeugtyp, bleibt es bei einem Eintrag: Typ aus dem Lagerplaner, Anzahl
   aus dem Prozesszeitentool (ENTSCHEIDUNGEN Nr. 54).
   test/daten/pzt-uebergabe-beispiel-geraete.json: von der Rechenschicht des Prozesszeitentools 3 geschrieben (tools/pzt-uebergabe/erzeuge.js).
   Aufruf: node test/uebernahme-geraete-test.js */
const K = require('../src/kalk-kern.js');
const UE = require('../src/uebernahme.js');
const SC = require('../src/schema.js');
const { g, projekt } = require('./fall-a.js');
const UG = require('./daten/pzt-uebergabe-beispiel-geraete.json'), U2 = require('./daten/pzt-uebergabe-beispiel-v2.json'), ULP = require('./daten/lp-uebergabe-beispiel.json');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => ok(typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-6 : tol) * Math.max(1, Math.abs(soll)), label + ' (ist ' + ist + ', soll ' + soll + ')');
const copy = (x) => JSON.parse(JSON.stringify(x));
const LG = { q1: 6, q2: 6 };
const pos = (P, id) => (P.positionen || []).filter((x) => x.id === id)[0];
const cap = (P, id) => (P.capex || []).filter((x) => x.id === id)[0];
const mitPzt = (P) => [].concat(P.capex || [], P.positionen || []).filter((x) => x.pzt);
const hat = (r, re) => r.hinweise.some((h) => re.test(h));

function projektPzt() {
  const P = projekt();
  P.zeitraum = { sop: '2027-01-01', eop: '2029-12-31' };
  P.kalender.feiertage = 12; P.kalender.land = 'DE'; P.kalender.region = 'BY';
  P.lohn.tarif = { 6: { 2027: g('FTE_PROD!E28') } };
  P.personal = []; P.verteilung = {};
  P.capex = []; P.positionen = []; P.overhead = [];
  P.preise = [{ id: 'pb-we', name: 'Wareneingang Palette' }, { id: 'pb-ko', name: 'Kommission Position' }, { id: 'pb-va', name: 'Versand Palette' }];
  return P;
}

// --- Die Beispieldatei: Formatversion 2 mit Geräten, ohne Geldwerte ---
const ST = UG.geraete[0], SCAN = UG.geraete[1];
ok(UG.format === 'pzt-uebergabe' && UG.formatVersion === 2 && UE.erkenne(UG) === 'prozesszeitentool' && UG.geraete.length === 2, 'Beispieldatei: Übergabe ohne Tarif mit zwei Geräten (das Gerät ohne Einsatz fehlt)');
ok(ST.id === 'eq-stapler' && ST.ffzTyp === 'schubmast' && ST.anzahl[2027] === 5 && ST.anzahl[2029] === 8 && SCAN.ffzTyp === undefined && UG.mengenVariante === 'Zielmenge', 'Beispieldatei: Schubmaststapler mit Fahrzeugtyp 5 → 8, Handscanner ohne Typ, Mengenvariante');
ok(!/preis|kosten|€|tarif|fteBrutto/i.test(JSON.stringify(UG.geraete)), 'Geräteblock ohne Preise und Kosten');
{ const b = UE.bereinige(UG); ok(!b._lesehinweise && b.geraete.length === 2 && JSON.stringify(b.geraete.map((x) => [x.id, x.name, x.ffzTyp, x.anzahl, x.einsatzstunden])) === JSON.stringify(UG.geraete.map((x) => [x.id, x.name, x.ffzTyp, x.anzahl, x.einsatzstunden])) && Math.abs(b.geraete[0].anteile[2027]['pb-we'] - ST.anteile[2027]['pb-we']) < 1e-11, 'bereinige liest den Geräteblock ohne Beanstandung (Anteile auf 12 Stellen geglättet)'); }

// --- Erste Übernahme: je Gerät eine Leasingposition mit Anzahl je Jahr, Verteilung aus den Einsatzstunden ---
const P0 = projektPzt();
const A = UE.uebernimm(P0, UG, { lohngruppen: LG, zeit: '2026-12-18T10:00:00.000Z', datei: 'beispiel.pzt-uebergabe.json' });
const aSt = pos(A.projekt, 'pzt-geraet-eq-stapler'), aSc = pos(A.projekt, 'pzt-geraet-eq-scanner');
ok(aSt && aSt.block === 'opex' && aSt.art === 'leasing' && aSt.name === 'Schubmaststapler' && aSt.pzt === 'eq-stapler' && aSt.ffzTyp === 'schubmast', 'Schubmaststapler: Leasingposition im Betrieb, verknüpft über die Geräte-Kennung, mit Fahrzeugtyp');
ok(JSON.stringify(aSt.menge) === JSON.stringify({ 2027: 5, 2028: 6, 2029: 8 }) && JSON.stringify(aSc.menge) === JSON.stringify({ 2027: 7, 2028: 7, 2029: 8 }) && aSc.ffzTyp === undefined, 'Menge = Anzahl je Jahr aus dem Prozesszeitentool');
ok(aSt.preisMonat === undefined && hat(A, /^Schubmaststapler: Leasingrate oder Miete je Gerät und Monat fehlt/) && hat(A, /^Handscanner: Leasingrate oder Miete/), 'kein Preis aus dem Prozesszeitentool: Hinweis, den Preis pflegt die Kalkulation');
ok(A.geraete.length === 2 && A.geraete.every((x) => x.wie === 'neu' && x.liste === 'positionen' && x.neu) && A.geraete[0].anzahl === 8 && A.geraete[0].id === aSt.id, 'Ergebnis nennt je Gerät Eintrag, Liste und Höchstwert');
const vSt = A.projekt.verteilung[aSt.id], vSc = A.projekt.verteilung[aSc.id];
ok(vSt && vSt.quelle === 'prozesszeitentool' && vSt.treiber && Object.keys(vSt.treiber).sort().join() === 'pb-va,pb-we' && vSc.treiber && Object.keys(vSc.treiber).join() === 'pb-ko', 'Verteilung: Treiber je Preisbaustein, in dem das Gerät eingesetzt ist');
near(vSt.treiber['pb-we'], 180 / 3600, 'Treiber Schubmaststapler Wareneingang = 180 s je Palette in Stunden', 1e-5);
near(vSt.treiber['pb-va'], 150 / 3600, 'Treiber Schubmaststapler Versand = 150 s je Palette', 1e-5);
near(vSc.treiber['pb-ko'], 45 / 3600, 'Treiber Handscanner Kommission = 45 s je Position', 1e-5);
ok(A.projekt.quellen.prozesszeitentool.mengenVariante === 'Zielmenge' && hat(A, /^Mengenvariante im Prozesszeitentool: Zielmenge$/), 'Mengenvariante vermerkt und genannt');
ok(SC.pruefe(A.projekt).fehler.length === 0, 'Projektakte gültig ' + JSON.stringify(SC.pruefe(A.projekt).fehler).slice(0, 300));
ok(A.projekt.personal.length === 2 && A.zuordnung.length === 2 && !mitPzt(A.projekt).some((x) => x.quelleFte), 'Funktionen wie bisher; Geräte stehen nicht im Personal');

// Der Kern rechnet: Preis × Anzahl des Jahres × 12 Monate; die Kosten folgen der Verteilung
const AP = copy(A.projekt); pos(AP, aSt.id).preisMonat = 650; pos(AP, aSc.id).preisMonat = 12;
AP.lohn.tarif[6] = { 2027: 15 };
const RA = K.rechne(AP), rSt = RA.gesperrt ? null : RA.positionen.filter((x) => x.id === aSt.id)[0];
ok(!RA.gesperrt, 'Kern rechnet mit den Geräten ' + JSON.stringify(RA.fehler || []).slice(0, 200));
if (rSt) { near(rSt.kosten[2027], 650 * 5 * 12, 'Kosten 2027 = 650 € × 5 Geräte × 12 Monate'); near(rSt.kosten[2029], 650 * 8 * 12, 'Kosten 2029 mit 8 Geräten'); }

// --- Erneute Übernahme derselben Datei ändert nichts; Preis und Name der Kalkulation bleiben ---
const AP2 = copy(AP); pos(AP2, aSt.id).name = 'Schubmaststapler 1,6 t';
const B = UE.uebernimm(AP2, UG, { lohngruppen: LG, zeit: '2026-12-18T10:00:00.000Z', datei: 'beispiel.pzt-uebergabe.json' });
ok(B.aenderungen.length === 0 && B.geraete.every((x) => x.wie === 'bestand' && !x.neu) && pos(B.projekt, aSt.id).preisMonat === 650 && pos(B.projekt, aSt.id).name === 'Schubmaststapler 1,6 t', 'gleiche Datei: keine Änderung, Preis und Name bleiben ' + JSON.stringify(B.aenderungen).slice(0, 200));
ok(!hat(B, /Leasingrate oder Miete je Gerät und Monat fehlt/), 'mit Preis kein Hinweis mehr');

// --- Neue Anzahl aus dem Prozesszeitentool; übersteuerte Jahre bleiben und werden Konflikt ---
const UG2 = copy(UG); UG2.geraete[0].anzahl = { 2027: 5, 2028: 7, 2029: 9 };
const C = UE.uebernimm(AP, UG2, { lohngruppen: LG });
ok(JSON.stringify(pos(C.projekt, aSt.id).menge) === JSON.stringify({ 2027: 5, 2028: 7, 2029: 9 }) && C.konflikte.length === 0, 'neue Anzahl folgt dem Prozesszeitentool');
const APu = copy(AP); pos(APu, aSt.id).menge = { 2027: 5, 2028: 6, 2029: 10 }; pos(APu, aSt.id).uebersteuert = { menge: 'Reservegerät für die Spitze' };
ok(UE.uebersteuerungen(APu).some((u) => u.id === aSt.id && u.feld === 'menge' && u.quelle === 'prozesszeitentool'), 'von Hand geänderte Anzahl gilt als übersteuert (Quelle Prozesszeitentool)');
const D = UE.uebernimm(APu, UG2, { lohngruppen: LG });
ok(JSON.stringify(pos(D.projekt, aSt.id).menge) === JSON.stringify({ 2027: 5, 2028: 7, 2029: 10 }) && D.konflikte.some((k) => k.id === aSt.id && k.feld === 'menge'), 'übersteuertes Jahr bleibt und ist Konflikt, die übrigen Jahre folgen');
const D2 = UE.uebernimm(APu, UG2, { lohngruppen: LG, uebernehmen: [aSt.id + '.menge'] });
ok(JSON.stringify(pos(D2.projekt, aSt.id).menge) === JSON.stringify({ 2027: 5, 2028: 7, 2029: 9 }), 'Konflikt mit Haken: Wert des Prozesszeitentools');

// --- Kauf statt Leasing: Investition mit dem Höchstwert; ein späterer Wechsel legt den Eintrag in der anderen Liste neu an ---
const E = UE.uebernimm(P0, UG, { lohngruppen: LG, geraete: { 'eq-stapler': 'kauf' } });
const eSt = cap(E.projekt, 'pzt-geraet-eq-stapler');
ok(eSt && eSt.menge === 8 && eSt.vonJahr === 2027 && eSt.bisJahr === 2029 && eSt.zinsen === true && eSt.kategorie === 'FFZ & Fahrzeuge' && eSt.pzt === 'eq-stapler' && !pos(E.projekt, 'pzt-geraet-eq-stapler'), 'Kauf: Investition über die Laufzeit mit dem Höchstwert 8');
ok(hat(E, /^Schubmaststapler: Kauf mit dem Höchstwert 8 \(Bedarf je Jahr 5 bis 8\)/) && hat(E, /^Schubmaststapler: Kaufpreis je Gerät fehlt/) && E.geraete[0].liste === 'capex', 'Kauf: Hinweise zu Höchstwert und Preis');
ok(E.projekt.verteilung['pzt-geraet-eq-stapler'].treiber && SC.pruefe(E.projekt).fehler.length === 0, 'Kauf: Verteilung wie beim Leasing, Projektakte gültig');
const E2 = UE.uebernimm(AP, UG, { lohngruppen: LG, geraete: { 'eq-stapler': 'kauf' } });
ok(cap(E2.projekt, aSt.id) && !pos(E2.projekt, aSt.id) && cap(E2.projekt, aSt.id).preis === undefined && hat(E2, /Beschaffung geändert, als Investition neu angelegt; Preis prüfen/) && E2.projekt.verteilung[aSt.id], 'Wechsel Leasing → Kauf: gleiche Kennung in der anderen Liste, Preis neu zu pflegen, Verteilung bleibt');
const E3 = UE.uebernimm(E2.projekt, UG, { lohngruppen: LG });
ok(cap(E3.projekt, aSt.id) && !pos(E3.projekt, aSt.id), 'ohne neue Wahl bleibt die Beschaffung des Eintrags');

// --- Nicht übernehmen ---
const F = UE.uebernimm(P0, UG, { lohngruppen: LG, geraete: { 'eq-scanner': '-' } });
ok(mitPzt(F.projekt).length === 1 && F.geraete[1].wie === 'aus' && !F.projekt.verteilung['pzt-geraet-eq-scanner'], 'nicht übernehmen: kein Eintrag, keine Verteilung');
const F2 = UE.uebernimm(AP, UG, { lohngruppen: LG, geraete: { 'eq-scanner': '-' } });
ok(!pos(F2.projekt, aSc.id) && !F2.projekt.verteilung[aSc.id] && hat(F2, /^Handscanner: nicht übernommen und entfernt/), 'nicht übernehmen entfernt einen früher übernommenen Eintrag samt Verteilung');

// --- Bestehende Position ohne Verknüpfung bekommt die Anzahl; ihr Preis bleibt ---
const PZ = projektPzt(); PZ.positionen.push({ id: 'op-stapler', name: 'Leasing Stapler', block: 'opex', art: 'leasing', preisMonat: 700, menge: 4 }, { id: 'mi-halle', name: 'Halle', block: 'miete', preisMonat: 5, menge: 1000 }); PZ.positionen.push({ id: 'op-strom', name: 'Strom', block: 'opex', art: 'verbrauch', preisMonat: 900, menge: 1 });
const Gz = UE.uebernimm(PZ, UG, { lohngruppen: LG, geraeteZuordnung: { 'eq-stapler': 'op-stapler', 'eq-scanner': 'mi-halle' } });
ok(pos(Gz.projekt, 'op-stapler').pzt === 'eq-stapler' && pos(Gz.projekt, 'op-stapler').preisMonat === 700 && pos(Gz.projekt, 'op-stapler').menge[2029] === 8 && Gz.geraete[0].wie === 'zuordnung' && !pos(Gz.projekt, 'pzt-geraet-eq-stapler'), 'Zuordnung: bestehende Leasingposition übernimmt die Anzahl, Preis bleibt');
ok(pos(Gz.projekt, 'mi-halle').pzt === undefined && pos(Gz.projekt, 'pzt-geraet-eq-scanner'), 'Zuordnung zu einer Miete gilt nicht: das Gerät wird neu angelegt');
ok(pos(UE.uebernimm(PZ, UG, { lohngruppen: LG, geraeteZuordnung: { 'eq-scanner': 'op-strom' } }).projekt, 'op-strom').pzt === undefined, 'Zuordnung zu einem Verbrauch gilt nicht');

// --- Gerät entfällt im Prozesszeitentool; leerer Block; Übergabe ohne Block (ältere Fassung) ---
const UG3 = copy(UG); UG3.geraete = UG3.geraete.slice(1);
const H1 = UE.uebernimm(AP, UG3, { lohngruppen: LG });
ok(!pos(H1.projekt, aSt.id) && !H1.projekt.verteilung[aSt.id] && pos(H1.projekt, aSc.id) && hat(H1, /^Schubmaststapler: kommt nicht mehr aus dem Prozesszeitentool und wurde entfernt/), 'entfallenes Gerät: Eintrag und Verteilung entfernt');
const UG4 = copy(UG); UG4.geraete = [];
ok(mitPzt(UE.uebernimm(AP, UG4, { lohngruppen: LG }).projekt).length === 0, 'leerer Geräteblock: alle Geräte entfallen');
const UG5 = copy(UG); delete UG5.geraete;
const H3 = UE.uebernimm(AP, UG5, { lohngruppen: LG });
ok(mitPzt(H3.projekt).length === 2 && hat(H3, /^Übergabe ohne Geräte \(ältere Fassung des Prozesszeitentools\): 2 Geräte aus einer früheren Übernahme bleiben unverändert/) && H3.geraete.length === 0, 'Übergabe ohne Geräteblock: Geräte bleiben, mit Hinweis');
const UG6 = copy(UG); UG6.geraete[1].anzahl = { 2027: 0, 2028: 0, 2029: 0 };
ok(!pos(UE.uebernimm(P0, UG6, { lohngruppen: LG }).projekt, 'pzt-geraet-eq-scanner'), 'Gerät ohne Bedarf wird nicht angelegt');
const I0 = UE.uebernimm(P0, U2, { lohngruppen: { f1: 6, f2: 6, f3: 6 } });
ok(I0.geraete.length === 0 && mitPzt(I0.projekt).length === 0 && !hat(I0, /Gerät/), 'Übergabe ohne Geräte in ein Projekt ohne Geräte: nichts dazu');

// --- Preisbaustein nicht zugeordnet oder ohne Mengen ---
const J1 = UE.uebernimm(P0, UG, { lohngruppen: LG, preisbausteine: { 'pb-va': '-' } });
ok(Object.keys(J1.projekt.verteilung[aSt.id].anteile).join() === 'pb-we' && J1.projekt.verteilung[aSt.id].anteile['pb-we'] < 0.75 && hat(J1, /Preisbaustein Versand Palette aus dem Prozesszeitentool fehlt in der Kalkulation; die Stunden von .*Schubmaststapler/), 'nicht zugeordneter Preisbaustein: Stunden bleiben unverteilt, das Gerät ist genannt');
const UG7 = copy(UG); UG7.pbs.forEach((p) => { delete p.mengen; });
const J2 = UE.uebernimm(P0, UG7, { lohngruppen: LG });
near(J2.projekt.verteilung[aSt.id].anteile['pb-we'], (19000 + 20000 + 30000) / (27333.33 + 28750 + 42500), 'ohne Mengen: feste Anteile nach Einsatzstunden', 1e-5);
ok(UE.uebernimm(P0, UG, { lohngruppen: LG, verteilung: 'keine' }).projekt.verteilung === undefined || !UE.uebernimm(P0, UG, { lohngruppen: LG, verteilung: 'keine' }).projekt.verteilung[aSt.id], 'Verteilung „keine“: kein Vorschlag für Geräte');
const APh = copy(AP); APh.verteilung[aSt.id] = { anteile: { 'pb-we': 1 } };
const J3 = UE.uebernimm(APh, UG, { lohngruppen: LG });
ok(J3.projekt.verteilung[aSt.id].anteile && !J3.projekt.verteilung[aSt.id].treiber && hat(J3, /^Schubmaststapler: Verteilung von Hand bleibt/), 'Verteilung von Hand bleibt');

// --- Lagerplaner liefert denselben Fahrzeugtyp: ein Eintrag; Typ aus dem Lagerplaner, Anzahl aus dem Prozesszeitentool (Nr. 54) ---
const PL = projektPzt(); PL.zeitraum = { sop: '2027-01-01', eop: '2029-12-31' };
const L1 = UE.uebernimmLager(PL, ULP, {});
const beide = (P) => [].concat(P.capex, P.positionen);
const lSt = beide(L1.projekt).filter((x) => x.lp === 'ffz-schubmast')[0];
ok(lSt && lSt.menge === 2, 'Vorbereitung: Schubmaststapler aus dem Lagerplaner mit Anzahl 2 (Startwert)');
const L2 = UE.uebernimm(L1.projekt, UG, { lohngruppen: LG });
const lNach = beide(L2.projekt).filter((x) => x.id === lSt.id)[0];
ok(beide(L2.projekt).filter((x) => /schubmast/i.test(x.name)).length === 1 && L2.geraete[0].wie === 'lagerplaner' && L2.geraete[0].lpAnzahl === 2 && L2.geraete[0].id === lSt.id && L2.geraete[1].wie === 'neu', 'gleicher Fahrzeugtyp im Lagerplaner: kein zweiter Eintrag, nur der Handscanner ist neu');
ok(lNach.lp === 'ffz-schubmast' && lNach.pzt === 'eq-stapler' && lNach.ffzTyp === 'schubmast' && JSON.stringify(lNach.menge) === '{"2027":5,"2028":6,"2029":8}', 'der Eintrag trägt beide Quellen; die Anzahl je Jahr kommt aus dem Prozesszeitentool');
ok(hat(L2, /^Schubmaststapler: Die Anzahl führt das Prozesszeitentool \(bis zu 8 gleichzeitig, der Lagerplaner nannte 2\)\. Den Fahrzeugtyp liefert der Lagerplaner, Beschaffung und Preis pflegt die Kalkulation/), 'Wechsel der führenden Quelle als Hinweis');
ok(L2.projekt.verteilung[lSt.id] && L2.projekt.verteilung[lSt.id].quelle === 'prozesszeitentool' && L2.projekt.verteilung[lSt.id].treiber['pb-we'] > 0, 'Vorschlag für die Verteilung aus den Einsatzstunden');
ok(SC.pruefe(L2.projekt).fehler.length === 0, 'Projektakte mit beiden Quellen gültig ' + JSON.stringify(SC.pruefe(L2.projekt).fehler).slice(0, 200));
const L2b = UE.uebernimm(L2.projekt, UG, { lohngruppen: LG });
ok(!L2b.hinweise.some((h) => /^Schubmaststapler/.test(h)) && L2b.geraete[0].wie === 'lagerplaner' && L2b.aenderungen.length === 0, 'erneute Übernahme derselben Übergabe: kein Hinweis, keine Änderung');
// Der Lagerplaner liefert danach wieder 2: die Anzahl bleibt beim Prozesszeitentool, die Abweichung wird gemeldet
const L2c = UE.uebernimmLager(L2.projekt, ULP, {});
ok(JSON.stringify(beide(L2c.projekt).filter((x) => x.id === lSt.id)[0].menge) === '{"2027":5,"2028":6,"2029":8}' && hat(L2c, /^Schubmaststapler: Der Lagerplaner nennt 2, die Anzahl führt das Prozesszeitentool \(8\)\. Im Lagerplaner die Übergabe des Prozesszeitentools übernehmen/), 'Lagerplaner erneut eingelesen: Anzahl bleibt, Abweichung mit dem Weg zur Angleichung');
const ULP8 = copy(ULP); ULP8.ffz[0].anzahl = 8;
ok(!hat(UE.uebernimmLager(L2.projekt, ULP8, {}), /Der Lagerplaner nennt/), 'gleiche Anzahl in beiden Werkzeugen: kein Hinweis');
// Anzahl von Hand geändert: bleibt als Übersteuerung, auch wenn das Prozesszeitentool einen anderen Wert liefert
const PH = copy(L2.projekt); beide(PH).filter((x) => x.id === lSt.id)[0].menge = 4;
const UG9 = copy(UG); UG9.geraete[0].anzahl = { 2027: 5, 2028: 6, 2029: 9 };
const LH = UE.uebernimm(PH, UG9, { lohngruppen: LG });
ok(JSON.stringify(beide(LH.projekt).filter((x) => x.id === lSt.id)[0].menge) === '{"2027":4,"2028":4,"2029":4}' && LH.konflikte.some((k) => k.id === lSt.id && k.feld === 'menge') && UE.uebersteuerungen(LH.projekt).some((u) => u.id === lSt.id && u.quelle === 'prozesszeitentool'), 'von Hand geänderte Anzahl bleibt übersteuert; die Quelle der Anzahl ist das Prozesszeitentool');
// Das Prozesszeitentool liefert das Gerät nicht mehr: der Eintrag bleibt und folgt wieder dem Lagerplaner
const UGo = copy(UG); UGo.geraete = UGo.geraete.filter((g) => g.id !== 'eq-stapler');
const LO = UE.uebernimm(L2.projekt, UGo, { lohngruppen: LG }), lOhne = beide(LO.projekt).filter((x) => x.id === lSt.id)[0];
ok(lOhne && lOhne.pzt === undefined && lOhne.lp === 'ffz-schubmast' && hat(LO, /^Schubmaststapler: kommt nicht mehr aus dem Prozesszeitentool; die Anzahl folgt wieder dem Lagerplaner/), 'Gerät entfällt im Prozesszeitentool: Eintrag des Lagerplaners bleibt');
ok(beide(UE.uebernimmLager(LO.projekt, ULP, {}).projekt).filter((x) => x.id === lSt.id)[0].menge === 2, 'danach setzt der Lagerplaner seine Anzahl wieder');
// Der Lagerplaner liefert den Typ nicht mehr: der Eintrag bleibt als Gerät des Prozesszeitentools
const ULPo = copy(ULP); ULPo.ffz = ULPo.ffz.filter((f) => f.typ !== 'schubmast');
const LQ = UE.uebernimmLager(L2.projekt, ULPo, {}), lQ = beide(LQ.projekt).filter((x) => x.id === lSt.id)[0];
ok(lQ && lQ.lp === undefined && lQ.pzt === 'eq-stapler' && hat(LQ, /^Schubmaststapler: kommt nicht mehr aus dem Lagerplaner und bleibt als Gerät des Prozesszeitentools/), 'Typ entfällt im Lagerplaner: Eintrag bleibt beim Prozesszeitentool');
// Gerät ohne Fahrzeugtyp: gleicher Name genügt
const UGn = copy(UG); delete UGn.geraete[0].ffzTyp;
ok(UE.uebernimm(L1.projekt, UGn, { lohngruppen: LG }).geraete[0].wie === 'lagerplaner', 'ohne Fahrzeugtyp ordnet der gleiche Name dem Fahrzeug des Lagerplaners zu');
// Zwei Standorte mit demselben Typ: die Anzahl je Standort bleibt beim Lagerplaner
const ULPn = copy(ULP), ULPs = copy(ULP); ULPn.projekt = Object.assign({}, ULPn.projekt, { standort: { id: 'nord', name: 'Nord' } }); ULPs.projekt = Object.assign({}, ULPs.projekt, { standort: { id: 'sued', name: 'Süd' } });
const S1 = UE.uebernimmLager(PL, ULPn, {}), S2 = UE.uebernimmLager(S1.projekt, ULPs, {});
const sFz = beide(S2.projekt).filter((x) => /ffz-schubmast$/.test(x.lp || ''));
if (sFz.length === 2) {
  const S3 = UE.uebernimm(S2.projekt, UG, { lohngruppen: LG });
  ok(S3.geraete[0].wie === 'lagerplaner' && S3.geraete[0].standorte === 2 && beide(S3.projekt).filter((x) => /ffz-schubmast$/.test(x.lp || '')).every((x) => x.menge === 2 && x.pzt === undefined) && hat(S3, /^Schubmaststapler: Das Prozesszeitentool braucht bis zu 8 gleichzeitig, die 2 Standorte des Lagerplaners nennen zusammen 4\. Bei mehreren Standorten bleibt die Anzahl je Standort beim Lagerplaner/), 'zwei Standorte: Anzahl je Standort bleibt beim Lagerplaner, Abweichung der Summe gemeldet');
} else ok(false, 'Vorbereitung zwei Standorte: ' + sFz.length + ' Einträge');

// --- Umgekehrte Reihenfolge: erst Prozesszeitentool, dann Lagerplaner. Derselbe Eintrag, die Anzahl bleibt beim Prozesszeitentool ---
const M1 = UE.uebernimmLager(AP, ULP, {});
const mSt = pos(M1.projekt, aSt.id);
ok(mSt && mSt.lp === 'ffz-schubmast' && mSt.pzt === 'eq-stapler' && JSON.stringify(mSt.menge) === '{"2027":5,"2028":6,"2029":8}' && mSt.preisMonat === 650 && hat(M1, /^Schubmaststapler: Gerät aus dem Prozesszeitentool mit dem Fahrzeugtyp des Lagerplaners verbunden; die Anzahl führt weiter das Prozesszeitentool/), 'Lagerplaner verbindet sich mit dem Gerät gleichen Typs: Anzahl und Preis bleiben');
ok(beide(M1.projekt).filter((x) => /schubmast/i.test(x.name)).length === 1 && M1.projekt.verteilung[aSt.id].quelle === 'prozesszeitentool' && hat(M1, /^Schubmaststapler: Der Lagerplaner nennt 2, die Anzahl führt das Prozesszeitentool \(8\)/), 'kein doppelter Schubmaststapler, die Verteilung bleibt, Abweichung gemeldet');
ok(pos(M1.projekt, aSc.id).pzt === 'eq-scanner', 'der Handscanner bleibt beim Prozesszeitentool');
const M2 = UE.uebernimm(M1.projekt, UG, { lohngruppen: LG });
ok(M2.geraete[0].wie === 'lagerplaner' && mitPzt(M2.projekt).length === 2 && JSON.stringify(pos(M2.projekt, aSt.id).menge) === '{"2027":5,"2028":6,"2029":8}' && M2.aenderungen.filter((a) => !/^quellen\./.test(a.pfad)).length === 0, 'erneute Übernahme aus dem Prozesszeitentool ändert nichts');
const ULPk = copy(ULP); ULPk.ffz[0].beschaffung = 'kauf'; ULPk.ffz[0].preis = 30000;
const M3 = UE.uebernimmLager(AP, ULPk, {});
ok(pos(M3.projekt, aSt.id) && pos(M3.projekt, aSt.id).lp === 'ffz-schubmast' && !M3.projekt.capex.some((x) => x.lp === 'ffz-schubmast') && hat(M3, /^Schubmaststapler: Der Lagerplaner nennt Kauf, die Beschaffung führt die Kalkulation \(Leasing oder Miete\)$/), 'Lagerplaner mit Kauf: der Eintrag bleibt Leasing, die Beschaffung führt die Kalkulation (Nr. 55)');
// Beschaffung in der Kalkulation wechseln: Leasing → Kauf mit dem Höchstwert, Verknüpfungen und Verteilung bleiben
const W = copy(M3.projekt); W.verteilung[aSt.id] = { anteile: { 'pb-we': 1 } };
const w1 = UE.wechsleBeschaffung(W, aSt.id), wc = cap(W, aSt.id);
ok(w1 && w1.liste === 'capex' && wc && !pos(W, aSt.id) && wc.menge === 8 && wc.pzt === 'eq-stapler' && wc.lp === 'ffz-schubmast' && wc.ffzTyp === 'schubmast' && wc.preis === undefined && wc.kategorie === 'FFZ & Fahrzeuge' && wc.vonJahr === 2027 && wc.bisJahr === 2029 && W.verteilung[aSt.id] && SC.pruefe(W).fehler.length === 0, 'Wechsel zu Kauf: Investition mit dem Höchstwert 8, Verknüpfungen und Verteilung bleiben, Preis neu zu pflegen');
ok(wc.abgleich.werte.menge === 8, 'Wechsel zu Kauf: der Stand des Abgleichs wird mit umgerechnet');
const W2 = UE.uebernimmLager(W, ULPk, {}), W3 = UE.uebernimm(W2.projekt, UG, { lohngruppen: LG });
ok(cap(W2.projekt, aSt.id) && cap(W3.projekt, aSt.id) && cap(W3.projekt, aSt.id).menge === 8 && !pos(W3.projekt, aSt.id) && W3.konflikte.length === 0 && !hat(W2, /Der Lagerplaner nennt Kauf/), 'danach bleibt die Investition bei beiden Übernahmen, ohne Konflikt');
const ULPl = copy(ULP); const W4 = UE.uebernimmLager(W3.projekt, ULPl, {});
ok(cap(W4.projekt, aSt.id) && hat(W4, /^Schubmaststapler: Der Lagerplaner nennt Leasing, die Beschaffung führt die Kalkulation \(Kauf\)$/), 'Lagerplaner wieder mit Leasing: die Kalkulation bleibt beim Kauf und meldet es');
const w2 = UE.wechsleBeschaffung(W, aSt.id);
ok(w2.liste === 'positionen' && pos(W, aSt.id).menge === 8 && pos(W, aSt.id).art === 'leasing' && pos(W, aSt.id).block === 'opex' && SC.pruefe(W).fehler.length === 0 && UE.wechsleBeschaffung(W, 'gibt-es-nicht') === null, 'zurück zu Leasing; unbekannte Kennung ändert nichts');

// --- Mengenvariante wechselt ---
const UGv = copy(UG); UGv.mengenVariante = 'Hochlauf';
ok(hat(UE.uebernimm(A.projekt, UGv, { lohngruppen: LG, zeit: '2026-12-19T10:00:00.000Z' }), /^Mengenvariante im Prozesszeitentool geändert: Zielmenge → Hochlauf$/), 'Wechsel der Mengenvariante als Hinweis');

// --- Beschädigter Geräteblock: Unlesbares übergangen und benannt ---
const UX = copy(UG);
UX.geraete.push({ name: 'ohne Kennung', anzahl: { 2027: 1 } }, { id: 'eq-stapler', name: 'doppelt' }, 'kein Objekt', { id: 'eq-x', name: 5, ffzTyp: {}, verfuegbarkeit: 'hoch', anzahl: { 2027: -1, 2028: 'viele', abc: 3, 2029: 2 }, einsatzstunden: 'x', anteile: { 2027: { 'pb-we': -1, 'pb-ko': 1 }, x: 1 } });
const BX = UE.bereinige(UX), gx = BX.geraete.filter((x) => x.id === 'eq-x')[0];
ok(BX.geraete.length === 3 && gx.name === '5' && gx.ffzTyp === undefined && gx.verfuegbarkeit === undefined && JSON.stringify(gx.anzahl) === '{"2029":2}' && gx.einsatzstunden === undefined && JSON.stringify(gx.anteile) === '{"2027":{"pb-ko":1}}', 'bereinige: Einträge ohne Kennung, doppelte und Unlesbares übergangen');
ok(BX._lesehinweise.length >= 5 && JSON.stringify(UE.bereinige(BX)) === JSON.stringify(BX), 'bereinige benennt das Übergangene und ist idempotent');
const X = UE.uebernimm(P0, UX, { lohngruppen: LG });
ok(pos(X.projekt, 'pzt-geraet-eq-x') && pos(X.projekt, 'pzt-geraet-eq-x').menge === 2 && hat(X, /teilweise unlesbar/) && SC.pruefe(X.projekt).fehler.length === 0 && hat(X, /^5: ohne Verteilung/), 'beschädigter Block: Lesbares übernommen, Projektakte gültig, Gerät ohne Verteilung genannt');
const UY = copy(UG); UY.geraete = { eq: 1 };
const Y = UE.uebernimm(AP, UY, { lohngruppen: LG });
ok(mitPzt(Y.projekt).length === 2 && hat(Y, /„geraete“ ist keine Liste/) && hat(Y, /Übergabe ohne Geräte/), 'Geräteblock ohne Liste: wie eine Übergabe ohne Geräte, nichts entfällt');

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Übernahme der Geräte: ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
