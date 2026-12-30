/* Übernahme aus dem Prozesszeitentool (src/uebernahme.js). Die Übergabe in test/daten/pzt-uebergabe-beispiel.json stammt aus dem
   Beispielmodell des Abdeckungsplaners im Prozessplaner (tools/pzt-uebergabe/erzeuge.js). Aufruf: node test/uebernahme-test.js */
const K = require('../src/kalk-kern.js');
const UE = require('../src/uebernahme.js');
const SC = require('../src/schema.js');
const { g, projekt } = require('./fall-a.js');
const U0 = require('./daten/pzt-uebergabe-beispiel.json');
let fails = 0, n = 0;
const near = (ist, soll, label, tol) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-9 * Math.max(1, Math.abs(soll)) : tol);
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const summe = (a) => a.reduce((s, x) => s + x, 0);
const J = [2027, 2028, 2029];
const zeile = (U, id) => U.zeilen.find((z) => z.id === id);
const pers = (R, id) => R.personal.find((f) => f.id === id);

// Referenzfall A auf die Jahre des Beispielmodells (2027–2029) gelegt; das Personal kommt aus dem Prozesszeitentool
function projektPzt() {
  const P = projekt();
  P.zeitraum = { sop: '2027-01-01', eop: '2029-12-31' };
  P.kalender.feiertage = 12;
  P.lohn.tarif = { 6: { 2027: g('FTE_PROD!E28') }, 7: { 2027: g('FTE_PROD!E29') } };
  P.personal = [];
  P.capex[0].vonJahr = 2027; P.capex[0].bisJahr = 2029; P.capex[1].vonJahr = 2027; P.capex[1].bisJahr = 2028;
  P.preise = [
    { id: 'pb-we', name: 'Wareneingang Palette', mengen: { 2027: 38000, 2028: 40000, 2029: 42000 } },
    { id: 'pb-ko', name: 'Kommission Position', mengen: { 2027: 280000, 2028: 300000, 2029: 320000 } },
    { id: 'pb-va', name: 'Versand Palette', mengen: { 2027: 20000, 2028: 21000, 2029: 22000 } },
    { id: 'pb3', name: 'Fixpauschale Monat', art: 'monat' }
  ];
  P.verteilung = {
    'oh-tl': { fix: 1, anteile: { pb3: 1 } }, 'oh-dispo': { fix: 1, anteile: { pb3: 1 } }, 'cx-it': { fix: 1, anteile: { pb3: 1 } },
    'cx-ffz': { fix: 1, anteile: { 'pb-we': 0.5, 'pb-ko': 0.5 } }, 'op-leasing': { fix: 1, anteile: { 'pb-we': 1 } },
    'op-strom': { fix: 0, anteile: { 'pb-we': 0.3, 'pb-ko': 0.7 } }, 'fr-reinigung': { fix: 1, anteile: { pb3: 1 } },
    'mi-halle': { fix: 1, anteile: { 'pb-we': 0.4, 'pb-ko': 0.4, 'pb-va': 0.2 } }, 'mi-buero': { fix: 1, anteile: { pb3: 1 } }
  };
  return P;
}
const LG = { lohngruppen: { f1: 7, f2: 6, f3: 6 } };

// ── 1 Erste Übernahme ──
const P = projektPzt(), A = UE.uebernimm(P, U0, LG), N = A.projekt;
ok(P.personal.length === 0 && N.personal.length === 3, 'drei Funktionen übernommen, Projekt selbst unverändert');
ok(N.personal.map((f) => f.id).join() === 'pzt-f2-mo-fr-2,pzt-f1-mo-fr-2,pzt-f3-24-7' && A.zuordnung.every((z) => z.neu), 'Kennungen aus Funktion und Schichtmodell');
const f2 = N.personal[0];
ok(f2.name === 'Kommissionierer (MO-FR 2)' && f2.lg === 6 && f2.pzt === 'f2|MO-FR 2' && f2.quelleFte === 'prozesszeitentool', 'Name, Lohngruppe, Verknüpfung');
ok(N.personal[1].bereiche.join() === 'Wareneingang Halle A,Wareneingang Halle B', 'Bereiche übernommen');
const R = K.rechne(N);
ok(!R.gesperrt && R.personal.every((f) => f.quelleFte === 'prozesszeitentool'), 'Kalkulation rechnet mit Brutto-FTE aus dem Prozesszeitentool');
ok(!R.hinweise.some((h) => /Grobkalkulation/.test(h)), 'keine Grobkalkulation');
const r2 = pers(R, 'pzt-f2-mo-fr-2'), z2 = zeile(U0, 'f2|MO-FR 2');
near(r2.jahre[2028].fteBrutto, z2.fteBrutto[2028], 'Brutto-FTE wie im Prozesszeitentool');
near(r2.kosten[2028], r2.jahre[2028].agLohnStunde * r2.jahre[2028].prodStunden * z2.fteBrutto[2028], 'Kosten = AG-Lohn × produktive Stunden × Brutto-FTE');
ok(r2.bedarf === 'pzt' && r2.jahre[2028].kalender === 'prozesszeitentool' && r2.jahre[2028].prodStunden === z2.arbeitszeit[2028].anwesenheit, 'Abschnitt N: produktive Stunden je Kopf aus der Arbeitszeit der Übergabe');
ok(N.personal.every((f) => f.bedarf === 'pzt' && f.arbeitszeit && J.every((y) => f.arbeitszeit[y] && f.arbeitszeit[y].anwesenheit > 0)), 'Abschnitt N: Bedarf „pzt“ und Arbeitszeit je Jahr übernommen');
ok(!R.hinweise.some((h) => /decken die Abdeckungsstunden nicht|ohne Arbeitszeit/.test(h)), 'R15 mit der Arbeitszeit der Übergabe: Brutto-FTE decken die Abdeckungsstunden');
const r3 = pers(R, 'pzt-f3-24-7'), z3 = zeile(U0, 'f3|24/7');
near(r3.jahre[2028].schichtzuschlag, r3.jahre[2028].grundlohn * z3.zuschlagAnteil[2028], 'Schichtzuschlag je Jahr aus dem Prozesszeitentool');
ok(z3.zuschlagAnteil[2028] > 0.2 && pers(R, 'pzt-f1-mo-fr-2').jahre[2028].schichtzuschlag === 0, 'Zuschlag nur im 24/7-Betrieb');
near(r3.jahre[2028].steuerfrei, z3.zuschlagSteuerfreiAnteil[2028], 'steuerfreier Teil des Zuschlags aus dem Prozesszeitentool (§ 3b EStG)');
ok(z3.zuschlagSteuerfreiAnteil[2028] > 0.15 && z3.zuschlagSteuerfreiAnteil[2028] < z3.zuschlagAnteil[2028] && r3.jahre[2028].svFrei > 0 && !R.hinweise.some((h) => /Steuerfreier Anteil der Schichtzuschläge fehlt/.test(h)),
  'beitragsfrei ohne Hinweis, Anteil unter dem Zuschlag');
const v2 = N.verteilung['pzt-f2-mo-fr-2'];
near(v2.treiber['pb-ko'], summe(J.map((y) => 0.8 * z2.stunden[y])) / (280000 + 300000 + 320000), 'Treiber = Stunden je Einheit (Kommission)');
near(v2.treiber['pb-we'], summe(J.map((y) => 0.2 * z2.stunden[y])) / (38000 + 40000 + 42000), 'Treiber = Stunden je Einheit (Wareneingang)');
ok(v2.quelle === 'prozesszeitentool' && N.verteilung['pzt-f3-24-7'].treiber['pb-va'] > 0, 'Verteilung als Vorschlag des Prozesszeitentools');
ok(R.ueberleitung.freigabe.stufe === 'regulaer' && !R.ueberleitung.zeilen.some((x) => x.ampel === 'rot'), 'alles verteilt, keine rote Zeile');
const kom = R.kostentraeger.find((p) => p.id === 'pb-ko');
const mKo = { 2027: 280000, 2028: 300000, 2029: 320000 }, mWe = { 2027: 38000, 2028: 40000, 2029: 42000 };
const kKo = summe(J.map((y) => r2.kosten[y] * v2.treiber['pb-ko'] * mKo[y] / (v2.treiber['pb-ko'] * mKo[y] + v2.treiber['pb-we'] * mWe[y])));
near(kom.kostenarten.personal, kKo, 'Kosten der Kommissionierer über die Treiber auf die Preisbausteine', 1e-6);
near(kKo / summe(J.map((y) => r2.kosten[y])), 0.8, 'Anteil wie die Stunden im Prozesszeitentool (80 %)', 0.001);
ok(A.aenderungen.some((d) => d.pfad === 'personal[pzt-f2-mo-fr-2]' && d.alt === undefined), 'Änderungsliste nennt neue Einträge');

// ── 2 Erneute Übernahme: Prozesszeitentool führend, Kalkulationswerte bleiben ──
const N2 = copy(N);
N2.personal[0].lg = 7; N2.personal[0].name = 'Kommission Halle A';
N2.verteilung['pzt-f1-mo-fr-2'] = { anteile: { 'pb-we': 1 } };
N2.personal.push({ id: 'manuell', name: 'Springer', lg: 6, fteBrutto: { 2027: 1 } });
const U2 = copy(U0);
zeile(U2, 'f2|MO-FR 2').fteBrutto[2028] += 1;
U2.zeilen = U2.zeilen.filter((z) => z.id !== 'f3|24/7');
N2.verteilung['pzt-f2-mo-fr-2'].fix = 0.4;
const B = UE.uebernimm(N2, U2), NB = B.projekt;
const b2 = NB.personal.find((f) => f.id === 'pzt-f2-mo-fr-2');
near(b2.fteBrutto[2028], z2.fteBrutto[2028] + 1, 'Brutto-FTE aktualisiert');
ok(b2.lg === 7 && b2.name === 'Kommission Halle A', 'Lohngruppe und Name der Kalkulation bleiben');
ok(!NB.personal.some((f) => f.id === 'pzt-f3-24-7') && !NB.verteilung['pzt-f3-24-7'] && B.hinweise.some((h) => /Versandmitarbeiter \(24\/7\): kommt nicht mehr/.test(h)), 'nicht mehr gelieferte Funktion entfernt');
ok(NB.personal.some((f) => f.id === 'manuell'), 'Einträge ohne Verknüpfung bleiben');
ok(NB.verteilung['pzt-f1-mo-fr-2'].anteile['pb-we'] === 1 && B.hinweise.some((h) => /Staplerfahrer \(MO-FR 2\): Verteilung von Hand bleibt/.test(h)), 'Verteilung von Hand bleibt');
ok(NB.verteilung['pzt-f2-mo-fr-2'].quelle === 'prozesszeitentool', 'Vorschlag des Prozesszeitentools wird erneuert');
ok(NB.verteilung['pzt-f2-mo-fr-2'].fix === 0.4, 'Fixanteil von Hand bleibt beim Erneuern des Vorschlags');
const d = B.aenderungen.find((x) => x.pfad === 'personal[pzt-f2-mo-fr-2].fteBrutto.2028');
ok(d && d.neu - d.alt === 1, 'Änderungsliste mit alt und neu');
const C = UE.uebernimm(N2, U2, { verteilung: 'ersetzen' });
ok(C.projekt.verteilung['pzt-f1-mo-fr-2'].treiber && !C.hinweise.some((h) => /von Hand bleibt/.test(h)), 'ersetzen überschreibt auch die Verteilung von Hand');

// ── 3 Zuordnung, Fremdpersonal, Lücken ──
const P3 = projektPzt(); P3.personal = [{ id: 'kom', name: 'Kommissionierer', lg: 6 }];
const A3 = UE.uebernimm(P3, U0, { lohngruppen: { f1: 7, f3: 6 }, zuordnung: { 'f2|MO-FR 2': 'kom' } });
ok(A3.projekt.personal.length === 3 && A3.projekt.personal[0].id === 'kom' && A3.projekt.personal[0].pzt === 'f2|MO-FR 2' && !A3.zuordnung[0].neu, 'bestehenden Eintrag verknüpfen');
const A4 = UE.uebernimm(projektPzt(), U0, { lohngruppen: { f2: 6, f3: 6 }, herkunft: { f1: 'fremd' }, stundensaetze: { f1: 32 } });
const R4 = K.rechne(A4.projekt), r4 = pers(R4, 'pzt-f1-mo-fr-2'), z1 = zeile(U0, 'f1|MO-FR 2');
ok(!R4.gesperrt && r4.typ === 'fremdpersonal', 'Funktion als Fremdpersonal übernommen');
near(r4.kosten[2028], 32 * z1.abdeckungsStunden[2028], 'Fremdpersonal: Satz × Abdeckungsstunden');
const A5 = UE.uebernimm(projektPzt(), U0, { herkunft: { f1: 'fremd' } });
ok(A5.hinweise.some((h) => /Staplerfahrer \(MO-FR 2\): Stundensatz des Dienstleisters fehlt/.test(h)) && A5.hinweise.some((h) => /Kommissionierer \(MO-FR 2\): Lohngruppe fehlt/.test(h)), 'Hinweise: Satz und Lohngruppe fehlen');
const R5 = K.rechne(A5.projekt);
ok(R5.gesperrt && R5.fehler.some((f) => /Kommissionierer \(MO-FR 2\): Lohngruppe fehlt/.test(f)), 'ohne Lohngruppe sperrt die Eingabeprüfung');
const P6 = projektPzt(); P6.zeitraum.eop = '2030-06-30';
const A6 = UE.uebernimm(P6, U0, LG), R6 = K.rechne(A6.projekt);
ok(A6.hinweise.some((h) => /keine Werte für 2030/.test(h)) && R6.hinweise.some((h) => /Brutto-FTE 2030: wie Vorjahr/.test(h)), 'Jahr ohne Werte: wie Vorjahr mit Hinweis');
const P7 = projektPzt(); P7.preise[1].id = 'kom'; P7.preise[2].mengen = undefined; P7.preise[2].art = 'monat';
const A7 = UE.uebernimm(P7, U0, LG);
ok(A7.projekt.verteilung['pzt-f2-mo-fr-2'].treiber.kom > 0, 'Preisbaustein über den Namen gefunden');
ok(A7.projekt.verteilung['pzt-f3-24-7'].anteile['pb-va'] === 1 && A7.hinweise.some((h) => /ohne Mengen, Verteilung nach Stundenanteil/.test(h)), 'ohne Mengen: Anteile nach Stunden');
const U8 = copy(U0); U8.pbs.push({ id: 'pb-xx', name: 'Sonderverpackung' }); zeile(U8, 'f3|24/7').anteile = { 2028: { 'pb-xx': 1 } };
const A8 = UE.uebernimm(projektPzt(), U8, LG);
ok(A8.hinweise.some((h) => /Sonderverpackung aus dem Prozesszeitentool fehlt in der Kalkulation/.test(h)) && !A8.projekt.verteilung['pzt-f3-24-7'], 'unbekannter Preisbaustein: Hinweis, keine Verteilung');
ok(K.rechne(A8.projekt).ueberleitung.zeilen.some((x) => x.ampel === 'rot' && /Versandmitarbeiter/.test(x.text)), 'nicht verteiltes Personal ist rot');
ok(!UE.uebernimm(projektPzt(), U0, Object.assign({ verteilung: 'keine' }, LG)).projekt.verteilung['pzt-f2-mo-fr-2'], 'ohne Vorschlag für die Verteilung');
ok(UE.uebernimm(projektPzt(), {}).hinweise[0] === 'Keine Übergabe des Prozesszeitentools (zeilen fehlen)', 'leere Übergabe');

// Preisbausteine des Prozesszeitentools zuordnen oder anlegen
const P9 = projektPzt(); P9.preise = []; delete P9.verteilung;
const A9a = UE.uebernimm(P9, U0, LG);
ok(A9a.hinweise.filter((h) => /^Preisbaustein Kommission Position aus dem Prozesszeitentool fehlt/.test(h)).length === 1 && A9a.preisbausteine.every((x) => x.preis === null), 'Ohne Preisbausteine: ein Hinweis je fehlendem Baustein');
ok(A9a.projekt.verteilung === undefined && !A9a.aenderungen.some((x) => x.pfad === 'verteilung'), 'Keine leere Verteilung als Scheinänderung');
const alleNeu = {}; U0.pbs.forEach((p) => { alleNeu[p.id] = 'neu'; });
const A9 = UE.uebernimm(P9, U0, Object.assign({ preisbausteine: alleNeu }, LG));
ok(A9.projekt.preise.map((p) => p.id + ':' + p.name).join() === U0.pbs.map((p) => p.id + ':' + p.name).join() && A9.preisbausteine.every((x) => x.wie === 'neu'), 'Preisbausteine angelegt (Kennung und Name aus dem Prozesszeitentool)');
ok(A9.projekt.verteilung['pzt-f2-mo-fr-2'].anteile['pb-ko'] > 0.5 && A9.hinweise.some((h) => /^3 Preisbausteine aus dem Prozesszeitentool angelegt \(.*Kommission Position.*\): Mengen/.test(h)), 'Verteilung nach Stunden auf die neuen Bausteine');
ok(SC.pruefe(A9.projekt).fehler.length === 0 && !K.rechne(A9.projekt).gesperrt, 'Neue Preisbausteine: Projektakte gültig, Kern rechnet');
const A9b = UE.uebernimm(A9.projekt, U0, Object.assign({ preisbausteine: alleNeu }, LG));
ok(A9b.projekt.preise.length === 3 && A9b.preisbausteine.every((x) => x.wie === 'neu') && A9b.aenderungen.length === 0, 'Erneut „neu“: kein zweites Mal angelegt');
const P10 = projektPzt(); P10.preise.forEach((p, i) => { p.id = 'x' + i; p.name = 'Baustein ' + i; });
const A10 = UE.uebernimm(P10, U0, Object.assign({ preisbausteine: { 'pb-we': 'x0', 'pb-ko': 'x1' } }, LG));
ok(A10.preisbausteine.map((x) => x.wie).join() === 'zuordnung,zuordnung,' && A10.projekt.verteilung['pzt-f2-mo-fr-2'].treiber.x1 > 0, 'Zuordnung von Hand bei anderem Namen');
const A11 = UE.uebernimm(projektPzt(), U0, Object.assign({ preisbausteine: { 'pb-va': '-' } }, LG));
ok(A11.preisbausteine.find((x) => x.pzt === 'pb-va').preis === null && !A11.projekt.verteilung['pzt-f3-24-7'], '„-“: keine Zuordnung trotz gleicher Kennung');
const E = K.rechne(N, { excel: true });
ok(!E.gesperrt && pers(E, 'pzt-f3-24-7').jahre[2028].schichtzuschlag === 0, 'Excel-Modus: Schichtzuschlag nur aus dem Schichtmodell');

// Arbeitstage des Kunden (Prozessplaner liefert sie je Jahr): Mittel, Abgleich und Übersteuerung wie die führenden Felder
const Uat = copy(U0); Uat.arbeitstage = { 2027: 250, 2028: 254, 2029: 252 };
const At = UE.uebernimm(projektPzt(), Uat, LG), Nat = At.projekt;
ok(Nat.kalender.kundenAT === 252 && Nat.kalender.abgleich.werte.kundenAT === 252, 'Arbeitstage: Mittel der Jahre wird übernommen und im Abgleich vermerkt');
ok(At.hinweise.some((h) => /Arbeitstage des Kunden schwanken/.test(h)), 'Arbeitstage: Hinweis, wenn sie je Jahr schwanken');
ok(At.aenderungen.some((a) => a.pfad === 'kalender.kundenAT'), 'Arbeitstage: Änderung in der Vorschau');
ok(SC.pruefe(Nat).fehler.length === 0 && !SC.pruefe(Nat).hinweise.some((h) => /kalender/.test(h)), 'Arbeitstage: Projektakte bleibt schemakonform');
const Nh = copy(Nat); Nh.kalender.kundenAT = 245; Nh.kalender.uebersteuert = { kundenAT: 'Kunde plant Betriebsruhe' };
ok(UE.uebersteuerungen(Nh).some((u) => u.liste === 'kalender' && u.feld === 'kundenAT' && u.wert === 245 && u.geliefert === 252 && u.begruendung), 'Arbeitstage: Übersteuerung wird gelistet');
const Uat2 = copy(Uat); Uat2.arbeitstage = { 2027: 251, 2028: 251, 2029: 251 };
const At2 = UE.uebernimm(Nh, Uat2, LG);
ok(At2.projekt.kalender.kundenAT === 245 && At2.konflikte.some((k) => k.feld === 'kundenAT' && k.jetzt === 251), 'Arbeitstage: Übersteuerung bleibt, neue Lieferung als Konflikt');
const At3 = UE.uebernimm(Nh, Uat2, Object.assign({ uebersteuerung: 'uebernehmen' }, LG));
ok(At3.projekt.kalender.kundenAT === 251 && !At3.projekt.kalender.uebersteuert, 'Arbeitstage: Übernehmen ersetzt die Übersteuerung');
ok(UE.uebernimm(projektPzt(), U0, LG).projekt.kalender.kundenAT === projektPzt().kalender.kundenAT, 'Arbeitstage: ohne Lieferung bleibt der Kalender');
// Rumpfjahre: Projekt 01.08.2027–31.07.2030, Arbeitstage 110 / 250 / 252 / 146 (Beispielprojekt des Prozesszeitentools)
{
  const Ur = copy(Uat); delete Ur.projekt; Ur.jahre = [2027, 2028, 2029, 2030]; Ur.arbeitstage = { 2027: 110, 2028: 250, 2029: 252, 2030: 146 };
  Ur.zeilen.forEach((z) => ['fteBrutto', 'fteNetto', 'abdeckungsStunden', 'stunden'].forEach((f) => { if (z[f]) z[f][2030] = z[f][2029]; }));
  const Pr = projektPzt(); Pr.zeitraum = { sop: '2027-08-01', eop: '2030-07-31' };
  const mit = UE.uebernimm(Pr, Object.assign(copy(Ur), { projekt: { sop: '2027-08-01', eop: '2030-07-31' } }), LG);
  ok(mit.projekt.kalender.kundenAT === 251 && mit.hinweise.some((h) => /Rumpfjahr 2027 \(110 Tage\), 2030 \(146 Tage\) geht nicht ins Mittel/.test(h)), 'Rumpfjahre mit SOP/EOP: Mittel nur der vollen Jahre (251 statt 190)');
  const ohne = UE.uebernimm(Pr, Ur, LG);
  ok(ohne.projekt.kalender.kundenAT === 251, 'Rumpfjahre ohne SOP/EOP: erstes und letztes Jahr unter 90 % gehen nicht ins Mittel (ist ' + ohne.projekt.kalender.kundenAT + ', ' + ohne.hinweise.filter((h) => /Arbeitstage/.test(h)).join(' | ') + ')');
  const kurz = UE.uebernimm(Object.assign(projektPzt(), { zeitraum: { sop: '2027-08-01', eop: '2028-03-31' } }), Object.assign(copy(Ur), { jahre: [2027, 2028], arbeitstage: { 2027: 105, 2028: 62 }, projekt: { sop: '2027-08-01', eop: '2028-03-31' } }), LG);
  ok(Math.abs(kurz.projekt.kalender.kundenAT - 249.4) < 1.5 && kurz.hinweise.some((h) => /hochgerechnet/.test(h)), 'nur Rumpfjahre: auf ein volles Jahr hochgerechnet (ist ' + kurz.projekt.kalender.kundenAT + ')');
  const anders = UE.uebernimm(projektPzt(), Object.assign(copy(Ur), { projekt: { sop: '2027-08-01', eop: '2030-07-31' } }), LG);
  ok(anders.hinweise.some((h) => /Prozesszeitentool plant mit 2027-08-01 bis 2030-07-31, die Kalkulation mit/.test(h)), 'abweichender Zeitraum: Hinweis wie beim Lagerplaner');
  const voll = UE.uebernimm(projektPzt(), Object.assign(copy(Uat), { projekt: { sop: '2027-01-01', eop: '2029-12-31' } }), LG);
  ok(!voll.hinweise.some((h) => /Rumpfjahr/.test(h)), 'volle Jahre: kein Hinweis auf Rumpfjahre');
}


// Beschädigte Übergabe (von Hand bearbeitet, abgeschnitten): nie werfen, Unlesbares übergehen und als Hinweis nennen
const ULP = require('./daten/lp-uebergabe-beispiel.json');
const kaputtPzt = copy(U0); kaputtPzt.pbs = 'x'; kaputtPzt.hinweise = { a: 1 }; kaputtPzt.jahre.push('neunzehn');
kaputtPzt.zeilen.push(null, { funktion: 'ohne Kennung' }, copy(kaputtPzt.zeilen[0]));
kaputtPzt.zeilen[0].fteBrutto = { 2027: 'viel', 2028: kaputtPzt.zeilen[0].fteBrutto[2028] }; kaputtPzt.zeilen[1].bereiche = 'Halle'; kaputtPzt.zeilen[1].kalkulation = { x: 1 };
let Rk = null; try { Rk = UE.uebernimm(projektPzt(), kaputtPzt, LG); } catch (e) { ok(false, 'Beschädigt PZT: wirft ' + e.message); }
ok(Rk && Rk.hinweise.some((h) => /unlesbar: „pbs“ ist keine Liste/.test(h)), 'Beschädigt PZT: Liste ohne Liste wird genannt');
ok(Rk && Rk.hinweise.some((h) => /zeilen: Eintrag ohne Aufbau/.test(h)) && Rk.hinweise.some((h) => /zeilen: Eintrag ohne Kennung/.test(h)), 'Beschädigt PZT: Eintrag ohne Aufbau bzw. Kennung wird genannt');
ok(Rk && Rk.hinweise.some((h) => /Kennung .* doppelt/.test(h)), 'Beschädigt PZT: doppelte Kennung wird genannt, nicht still zusammengelegt');
ok(Rk && Rk.hinweise.some((h) => /fteBrutto: Jahreswert ohne Jahr oder Zahl/.test(h)), 'Beschädigt PZT: Jahreswert ohne Zahl wird genannt');
ok(Rk && Rk.zuordnung.length === U0.zeilen.length, 'Beschädigt PZT: alle lesbaren Zeilen werden übernommen');
ok(Rk && !K.rechne(Rk.projekt).gesperrt, 'Beschädigt PZT: das Ergebnis rechnet');
const B1 = UE.bereinige(kaputtPzt), B2 = UE.bereinige(B1);
ok(JSON.stringify(B1) === JSON.stringify(B2), 'Bereinigen ist idempotent (zweiter Aufruf ändert nichts)');
const fastGleich = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= 1e-11 * Math.max(1, Math.abs(b)) :
  a && b && typeof a === 'object' ? Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => fastGleich(a[k], b[k])) : a === b;
ok(fastGleich(UE.bereinige(U0), U0), 'Bereinigen lässt eine heile Übergabe unverändert (bis auf geglättete Rechenreste)');
ok(UE.leer({ format: 'lp-uebergabe', flaechen: [null], investitionen: 'x', ffz: [{ anzahl: 2 }] }) === true, 'Beschädigt LP: leer() wirft nicht, Einträge ohne Kennung zählen nicht');
const kaputtLp = copy(ULP); kaputtLp.ffz = 7; kaputtLp.investitionen.push(null, copy(kaputtLp.investitionen[0])); kaputtLp.investitionen[1].menge = '12';
kaputtLp.projekt = Object.assign({}, kaputtLp.projekt, { sop: '1.1.2027', name: 42 });
let Rl = null; try { Rl = UE.uebernimmLager(projekt(), kaputtLp, {}); } catch (e) { ok(false, 'Beschädigt LP: wirft ' + e.message); }
ok(Rl && Rl.hinweise.some((h) => /„ffz“ ist keine Liste/.test(h)) && Rl.hinweise.some((h) => /investitionen: Feld „menge“ ohne Zahl/.test(h)) && Rl.hinweise.some((h) => /projekt\.sop: kein Datum/.test(h)), 'Beschädigt LP: Liste, Zahl und Datum werden genannt');
ok(Rl && UE.bereinige(kaputtLp).projekt.name === '42', 'Beschädigt LP: Zahl als Name wird Text');
ok(Rl && !K.rechne(Rl.projekt).gesperrt, 'Beschädigt LP: das Ergebnis rechnet');
const lpNull = copy(ULP); lpNull.ffz.forEach((f) => { f.laufzeitMonate = null; }); lpNull.investitionen[0].preis = -48;
const Bn = UE.bereinige(lpNull);
ok(!(Bn._lesehinweise || []).some((h) => /laufzeitMonate/.test(h)) && !('laufzeitMonate' in Bn.ffz[0]), 'null = keine Angabe: still übergangen, kein Lesehinweis');
ok((Bn._lesehinweise || []).some((h) => /„preis“ negativ/.test(h)) && Bn.investitionen[0].preis === undefined, 'negativer Preis: übergangen und benannt (statt „Restwert größer als Anschaffungswert“)');

// Rechenreste der Werkzeuge (Volltest 16.12.2026: Brutto-FTE 1,9999999999999964 / 2 / 1,999999999999992) sind keine Änderung
const rest = copy(U0), z0 = rest.zeilen[0], fb = z0.fteBrutto;
const glatt0 = {}; Object.keys(fb).forEach((y) => { glatt0[y] = fb[y]; });
Object.keys(fb).forEach((y, i) => { fb[y] = fb[y] * (1 + (i % 2 ? 4e-15 : -2e-15)); });
const pzR = projektPzt(), R1 = UE.uebernimm(pzR, U0, LG), R2 = UE.uebernimm(copy(R1.projekt), rest, LG);
ok(Object.keys(fb).every((y) => UE.bereinige(rest).zeilen[0].fteBrutto[y] === +glatt0[y].toPrecision(12)), 'Rechenreste: Jahreswerte auf 12 gültige Stellen geglättet');
ok(!R2.aenderungen.some((a) => /fteBrutto/.test(a.pfad)), 'Rechenreste: erneute Übernahme meldet keine geänderte Brutto-FTE (' + JSON.stringify(R2.aenderungen.filter((a) => /fteBrutto/.test(a.pfad))).slice(0, 200) + ')');
const echt = copy(U0), yE = Object.keys(echt.zeilen[0].fteBrutto)[1]; echt.zeilen[0].fteBrutto[yE] += 0.5;
ok(UE.uebernimm(copy(R1.projekt), echt, LG).aenderungen.some((a) => /fteBrutto\./.test(a.pfad)), 'Gegenprobe: eine echte Änderung der Brutto-FTE wird gemeldet');

// R15: Brutto-FTE aus dem Prozesszeitentool gegen seine Abdeckungsstunden (Volltest 16.12.2026: Brutto = Netto, keine Abwesenheit geplant)
const deckt = (U) => K.rechne(UE.uebernimm(projektPzt(), U, LG).projekt).hinweise.filter((h) => /decken die Abdeckungsstunden nicht/.test(h));
ok(deckt(U0).length === 0, 'R15: Beispielübergabe mit Abwesenheit: kein Hinweis (' + deckt(U0).join(' | ').slice(0, 200) + ')');
const ohneAbw = copy(U0); ohneAbw.zeilen.forEach((z) => { z.fteBrutto = copy(z.fteNetto); });
const h13 = deckt(ohneAbw);
ok(h13.length > 0 && /h gefordert, .* FTE × .* h produktiv = .* h, .* % zu wenig\)\. Enthält die Planung im Prozesszeitentool die Abwesenheit/.test(h13[0]), 'R15: Brutto = Netto: Hinweis mit gefordert, gedeckt und Fehlbetrag (' + (h13[0] || '').slice(0, 220) + ')');

// Mengen je Preisbaustein aus dem Prozesszeitentool (optional, führend) und Lohngruppe aus der Qualifikation (Klickmessung 16.12.2026)
const mitMengen = copy(U0); mitMengen.pbs.forEach((p, i) => { p.mengen = { 2027: 1000 * (i + 1), 2028: 2000 * (i + 1), 2029: 3000 * (i + 1) }; });
const pz0 = projektPzt(); pz0.preise.forEach((q) => { delete q.mengen; });
const Rm = UE.uebernimm(pz0, mitMengen, Object.assign({ preisbausteine: Object.fromEntries(U0.pbs.map((p) => [p.id, 'neu'])) }, LG));
const pbNeu = Rm.projekt.preise.filter((q) => U0.pbs.some((p) => p.id === q.id));
ok(pbNeu.length === U0.pbs.length && pbNeu.every((q, i) => q.mengen && q.mengen[2028] === 2000 * (U0.pbs.findIndex((p) => p.id === q.id) + 1)), 'Mengen: aus dem Prozesszeitentool übernommen (' + JSON.stringify(pbNeu.map((q) => q.mengen)) + ')');
ok(Rm.aenderungen.some((a) => /^preise\[/.test(a.pfad)), 'Mengen: neue Preisbausteine als Änderung gemeldet');
const mitMengen2 = copy(mitMengen); mitMengen2.pbs[0].mengen[2028] += 1;
ok(UE.uebernimm(copy(Rm.projekt), mitMengen2, LG).aenderungen.some((a) => /^preise\[.*\]\.mengen/.test(a.pfad)), 'Mengen: geänderte Menge als Änderung gemeldet');
const ueb = copy(Rm.projekt); ueb.preise.find((q) => q.id === pbNeu[0].id).mengen[2028] = 9999;
const Rm2 = UE.uebernimm(ueb, mitMengen, LG);
ok(Rm2.projekt.preise.find((q) => q.id === pbNeu[0].id).mengen[2028] === 9999 && Rm2.konflikte.length === 0, 'Mengen: Übersteuerung der Kalkulation bleibt bei unveränderter Übergabe');
const mitLg = copy(U0); mitLg.zeilen.forEach((z) => { z.lohngruppe = '8'; });
const pzL = projektPzt(), RL = UE.uebernimm(pzL, mitLg, {});
ok(RL.projekt.personal.length > 0 && RL.projekt.personal.every((f) => f.lg === 8), 'Lohngruppe: aus der Qualifikation des Prozesszeitentools');
ok(RL.projekt.lohn.tarif[8] === 0 && RL.hinweise.some((h) => /Lohngruppe 8 im Tarif angelegt/.test(h)), 'Lohngruppe: fehlende Lohngruppe im Tarif angelegt, mit Hinweis');
ok(UE.uebernimm(projektPzt(), mitLg, { lohngruppen: { f1: 6 } }).projekt.personal.filter((f) => f.lg === 6).length > 0, 'Lohngruppe: Wahl im Dialog geht vor dem Vorschlag');
ok(SC.pruefe(RL.projekt).fehler.length === 0, 'Lohngruppe: Projektakte gültig ' + JSON.stringify(SC.pruefe(RL.projekt).fehler).slice(0, 200));

// ── Abschnitt N: Arbeitszeit je Kopf, ältere Dateien, eigene Wahl des Bedarfs ──
{
  const Ualt = copy(U0); Ualt.zeilen.forEach((z) => { delete z.arbeitszeit; });
  const Na = UE.uebernimm(projektPzt(), Ualt, LG).projekt, Ra = K.rechne(Na);
  ok(Na.personal.every((f) => f.bedarf === 'pzt' && !f.arbeitszeit) && Ra.personal.every((x) => x.jahre[2028].kalender === 'kalender'), 'ältere Übergabe ohne Arbeitszeit: Kalender der Kalkulation');
  ok(Ra.hinweise.some((h) => /Übergabe ohne Arbeitszeit je Kopf \(ältere Datei\)/.test(h)), 'ältere Übergabe: Hinweis, die Übergabe neu zu speichern');
  // erneute Übernahme mit Arbeitszeit ersetzt den Kalender; eine ältere Datei entfernt veraltete Arbeitszeit wieder
  const Nn = UE.uebernimm(Na, U0, LG).projekt; ok(Nn.personal.every((f) => f.arbeitszeit), 'erneute Übernahme mit Arbeitszeit');
  ok(UE.uebernimm(Nn, Ualt, LG).projekt.personal.every((f) => !f.arbeitszeit), 'erneute Übernahme einer älteren Datei: Arbeitszeit entfernt');
  // von Hand gewählter Bedarf bleibt bei erneuter Übernahme
  const Nh = copy(Nn); Nh.personal[0].bedarf = 'brutto';
  const Nh2 = UE.uebernimm(Nh, U0, LG).projekt; ok(Nh2.personal[0].bedarf === 'brutto' && Nh2.personal.slice(1).every((f) => f.bedarf === 'pzt'), 'eigene Wahl des Bedarfs bleibt bei erneuter Übernahme');
  ok(K.rechne(Nh2).personal[0].jahre[2028].kalender === 'kalender', 'Bedarf „brutto“: Kalender der Kalkulation');
  // beschädigte Arbeitszeit: Jahr übergangen, Rest bleibt
  const Ub = copy(U0), zb = Ub.zeilen[0]; zb.arbeitszeit[2027] = 'x'; zb.arbeitszeit[2028].anwesenheit = -5; zb.arbeitszeit[2029].soll = zb.arbeitszeit[2029].anwesenheit - 1; zb.arbeitszeit.abc = {};
  const Ab = UE.uebernimm(projektPzt(), Ub, LG), fb = Ab.projekt.personal.find((f) => f.pzt === zb.id);
  ok(!fb.arbeitszeit && Ab.hinweise.some((h) => /arbeitszeit/.test(h)), 'beschädigte Arbeitszeit: Jahre übergangen, mit Hinweis');
  ok(SC.pruefe(Nn).fehler.length === 0 && !K.rechne(Ab.projekt).gesperrt, 'Projektakte mit Arbeitszeit gültig, beschädigte Übergabe rechnet');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Übernahme aus dem Prozesszeitentool: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
