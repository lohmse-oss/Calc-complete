/* Erweiterungen aus Abschnitt 5.9 des Konzepts: Fremdpersonal, CBD-Tabelle mit Kundenformat und Open Book, Kosten bei anderen Mengen,
   Varianten, eingefrorene Stände, Richtwerte und Monte-Carlo. Grundlage ist Referenzfall A. Aufruf: node test/erweiterungen-test.js */
const K = require('../src/kalk-kern.js');
const V = require('../src/varianten.js');
const MC = require('../src/monte-carlo.js');
const { projekt } = require('./fall-a.js');
let fails = 0, n = 0;
const near = (ist, soll, label, tol) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-9 * Math.max(1, Math.abs(soll)) : tol);
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const J = [2028, 2029, 2030];
const summe = (a) => a.reduce((s, x) => s + x, 0);
const kt = (R, id) => R.kostentraeger.find((p) => p.id === id);
const cent = (v) => Math.round(v * 100 + 1e-7) / 100;
const S = K.rechne(projekt());

// ── 1 Fremdpersonal: Stundensatz des Dienstleisters × Einsatzstunden ──
function mitFremd(f, vt) {
  const P = projekt();
  P.personal.push(Object.assign({ id: 'f-leih', name: 'Leihkräfte Kommission', herkunft: 'fremd', stundensatz: 31.5, steigerung: 0.03,
    stunden: { 2028: 6000, 2029: 6200, 2030: 3100 } }, f || {}));
  P.verteilung['f-leih'] = vt || { anteile: { pb2: 1 }, fix: 0 };
  return P;
}
const RF = K.rechne(mitFremd()), fr = RF.personal.find((x) => x.id === 'f-leih');
ok(!RF.gesperrt && fr.typ === 'fremdpersonal' && fr.block === 'fremdpersonal' && fr.herkunft === 'fremd', 'Fremdpersonal: eigene Kostenart');
near(fr.kosten[2028], 31.5 * 6000, 'Fremdpersonal: Satz × Einsatzstunden');
near(fr.kosten[2029], 31.5 * 1.03 * 6200, 'Fremdpersonal: Stundensatz mit Steigerung');
ok(RF.personal[0].herkunft === 'eigen', 'Eigenpersonal bleibt bei der Lohnkette');
near(summe(J.map((j) => RF.bloecke.fremdpersonal[j].kosten)), summe(J.map((j) => fr.kosten[j])), 'GuV: Block Fremdpersonal');
near(kt(RF, 'pb2').kostenarten.fremdpersonal, summe(J.map((j) => fr.kosten[j])), 'Kostenträger: Kostenart Fremdpersonal');
ok(kt(RF, 'pb2').personalanteil > kt(S, 'pb2').personalanteil, 'Fremdpersonal zählt zum Personalanteil (Gleitklausel)');
const RF2 = K.rechne(mitFremd({ stundensatz: { 2028: 30, 2030: 33 }, steigerung: undefined, zuschlag: 0.1 }));
const fr2 = RF2.personal.find((x) => x.id === 'f-leih');
near(fr2.kosten[2029], 30 * 1.1 * 6200, 'Stundensatz je Jahr, fehlendes Jahr wie Vorjahr, mit Zuschlag');
near(fr2.kosten[2030], 33 * 1.1 * 3100, 'Stundensatz je Jahr');
ok(RF2.hinweise.some((h) => /Leihkräfte Kommission Stundensatz 2029: wie Vorjahr/.test(h)), 'Hinweis wie Vorjahr beim Stundensatz');
const RF3 = K.rechne(mitFremd({ stunden: undefined, fteBrutto: { 2028: 4 } })), fr3 = RF3.personal.find((x) => x.id === 'f-leih');
near(fr3.kosten[2028], 31.5 * 4 * RF3.kalender[2028].prodStunden, 'ohne Einsatzstunden: FTE × produktive Stunden');
near(fr3.jahre[2030].stunden, 4 * RF3.kalender[2030].prodStunden * 6 / 12, 'Teiljahr anteilig');
ok(RF3.hinweise.some((h) => /Einsatzstunden des Fremdpersonals aus FTE geschätzt: Leihkräfte/.test(h)), 'Hinweis: Einsatzstunden geschätzt');
const PFa = mitFremd(); PFa.preise.push({ id: 'ab-leih', name: 'Regiestunde Leihkraft', art: 'stunde', status: 'abruf', funktion: 'f-leih' });
PFa.saetze.fremdpersonal = { gewinn: 0.03 };
const RFa = K.rechne(PFa), sF = Object.assign({}, PFa.saetze.standard, PFa.saetze.fremdpersonal);
const gkF = summe(RFa.overhead.map((x) => summe(J.map((j) => x.kosten[j])))) / summe(RFa.personal.map((x) => summe(J.map((j) => x.kosten[j]))));
const satzF = summe(J.map((j) => K.zuschlag(RFa.personal[2].stundensatz[j] * (1 + gkF), sF).umsatzMitV * RFa.monate[j])) / RFa.laufzeitMonate;
near(kt(RFa, 'ab-leih').gemeinkosten, gkF, 'Gemeinkostenzuschlag auf eigenes und Fremdpersonal bezogen', 1e-12);
near(kt(RFa, 'ab-leih').preis, cent(satzF), 'Abruf über Fremdpersonal: Satz des Dienstleisters mit Gemeinkosten und den Sätzen des Blocks');
const dSz = (R) => R.szenario.kostentraeger.pb2.selbstkosten - kt(R, 'pb2').selbstkosten.gesamt;
const RFt = K.rechne(mitFremd({}, { treiber: { pb2: 0.02 } }), { mengen: { pb2: 0.5 } }), RFt0 = K.rechne(projekt(), { mengen: { pb2: 0.5 } });
near(dSz(RFt) - dSz(RFt0), -0.5 * summe(J.map((j) => RFt.personal[2].kosten[j])), 'Fremdpersonal mit Treiber: stetig, halbe Menge halbe Kosten', 1e-6);
function fehler(P, muster) { const R = K.rechne(P); ok(R.gesperrt && R.fehler.some((f) => muster.test(f)), 'Eingabeprüfung: ' + muster); }
fehler(mitFremd({ stundensatz: { 2029: 30 } }), /Stundensatz des Dienstleisters im Startjahr 2028 fehlt/);
fehler(mitFremd({ stunden: undefined }), /Einsatzstunden oder FTE fehlen/);
fehler(mitFremd({ herkunft: 'leih' }), /Herkunft „leih“ unbekannt/);
fehler(mitFremd({ stundensatz: '31,5' }), /„31,5“ ist keine Zahl/);

// ── 2 CBD-Tabelle: Kostenträger × Kostenposition × Jahr ──
const C = S.cbd;
ok(C.regel === 'selbstkosten' && !C.festgelegt, 'ohne Kundenformat: Ausweis der Selbstkosten');
S.kostentraeger.forEach((p) => {
  const z = C.zeilen.filter((r) => r.kostentraeger === p.id);
  near(summe(z.map((r) => r.selbstkosten)), p.selbstkosten.gesamt, 'CBD ' + p.id + ': Summe Selbstkosten', 1e-6);
  near(summe(z.map((r) => r.kalkuliert)), p.umsatzKalkuliert, 'CBD ' + p.id + ': Summe kalkuliert', 1e-6);
  near(summe(z.map((r) => r.umsatz)), p.umsatz, 'CBD ' + p.id + ': Summe Umsatz = Preis × Menge', 1e-6);
});
ok(C.zeilen.every((r) => Math.abs(r.selbstkosten + r.gewinn + r.risiko + r.hv + r.bu + r.nl + r.verhandlung - r.kalkuliert) < 1e-6), 'Zeile: Selbstkosten + Zuschläge = kalkuliert');
ok(C.zeilen.every((r) => Math.abs(r.ausgewiesen.kosten - r.selbstkosten) < 1e-9 && r.differenz === 0), 'Ausweis Selbstkosten: keine Differenz');
ok(C.abgleich.every((a) => a.ok), 'Abgleich: jede Kostenart geht auf');
const lagerRes = C.zeilen.filter((r) => r.position === 'p-lager' && r.jahr === 2028);
near(summe(lagerRes.map((r) => r.ressource)), S.personal[0].jahre[2028].fteBrutto, 'Ressource: FTE auf die Kostenträger verteilt');
ok(lagerRes[0].ressourceEinheit === 'FTE' && lagerRes[0].kategorie === 'Personal', 'Ressource mit Einheit, Kategorie aus der Kostenart');
const PC0 = projekt(); delete PC0.verteilung['fr-reinigung'];
const ab0 = K.rechne(PC0).cbd.abgleich.find((a) => a.kategorie === 'Fremdleistung');
ok(!ab0.ok && ab0.differenz < 0, 'Abgleich meldet nicht zugeordnete Kosten');
function mitKundenformat(kf) { const P = projekt(); P.kundenformat = kf; return K.rechne(P); }
const RK = mitKundenformat({ kategorien: { personal: 'Personalkosten', overhead: 'Verwaltung', 'mi-buero': 'Verwaltung' }, ausweis: 'kundensaetze', saetze: { standard: 0.125, Personalkosten: 0.145 } });
const zk = RK.cbd.zeilen;
ok(zk.find((r) => r.position === 'oh-tl').kategorie === 'Verwaltung' && zk.find((r) => r.position === 'mi-buero').kategorie === 'Verwaltung' && zk.find((r) => r.position === 'mi-halle').kategorie === 'Miete', 'Kategorie: Position vor Typ vor Kostenart');
const zp = zk.find((r) => r.position === 'p-lager');
near(zp.ausgewiesen.kosten, zp.umsatz / 1.145, 'Kundensätze: ausgewiesene Kosten = Umsatzanteil / (1 + Satz)');
near(zp.differenz, zp.ausgewiesen.kosten - zp.selbstkosten, 'Differenz zu den Selbstkosten');
const kp = RK.cbd.kategorien.find((k) => k.kategorie === 'Personalkosten');
ok(kp.status === 'offen' && RK.hinweise.some((h) => /Open Book: .*ohne Begründung: Personalkosten \+/.test(h)), 'Differenz ohne Begründung: offen mit Hinweis');
const RKb = mitKundenformat({ ausweis: 'kundensaetze', saetze: { standard: 0.125 }, begruendungen: { Personal: 'Vertrag Anlage 3', Investitionen: 'x', Betriebskosten: 'x', Miete: 'x', Fremdleistung: 'x', Implementierung: 'x' } });
ok(RKb.cbd.kategorien.every((k) => k.status === 'begruendet') && !RKb.hinweise.some((h) => /Open Book/.test(h)), 'mit Begründung: kein Hinweis');
ok(mitKundenformat({ kategorien: {} }).hinweise.some((h) => /Regel für den Kostenausweis noch nicht festgelegt/.test(h)), 'Hinweis: Regel des Ausweises offen');
const PCz = projekt(); PCz.preise.push({ id: 'zus', name: 'Zusatzleistung', status: 'unverbindlich', bezug: { id: 'pb2', prozent: 0.25 }, mengen: { 2028: 1000 } });
const zz = K.rechne(PCz).cbd.zeilen.filter((r) => r.kostentraeger === 'zus');
ok(zz.length === 3 && zz.every((r) => r.kategorie === 'Ohne Kostenzuordnung' && r.umsatz > 0 && !r.imLaufzeitumsatz && r.selbstkosten === 0), 'Umsatz ohne Kosten: eigene Zeile je Jahr');
fehler(Object.assign(projekt(), { kundenformat: { ausweis: 'rueckrechnung' } }), /Regel für den Kostenausweis „rueckrechnung“ unbekannt/);
fehler(Object.assign(projekt(), { kundenformat: { ausweis: 'kundensaetze' } }), /braucht mindestens einen Satz/);

// ── 3 Kosten bei anderen Mengen (Szenario) ──
const R1 = K.rechne(projekt(), { mengen: {} });
near(R1.szenario.selbstkosten, summe(J.map((j) => R1.gv[j].kosten)), 'Szenario mit Planmengen = Selbstkosten des Plans', 1e-6);
ok(S.szenario === null, 'ohne Mengen kein Szenario');
const Pf = projekt(), Rf = K.rechne(Pf, { mengen: { pb1: 0.5, pb2: { 2029: 155000 } } });
ok(Rf.szenario.mengen.pb1[2028] === 20000 && Rf.szenario.mengen.pb2[2029] === 155000 && Rf.szenario.mengen.pb2[2028] === 300000, 'Mengen als Faktor oder je Jahr');
const alleF = [].concat(Rf.personal, Rf.overhead, Rf.capex, Rf.positionen, Rf.implementierung);
const sollF = summe(alleF.map((x) => summe(J.map((j) => {
  const v = Pf.verteilung[x.id];
  if (!v || v.fix >= 1) return x.kosten[j];
  const m0 = { pb1: { 2028: 40000, 2029: 42000, 2030: 21000 }[j], pb2: { 2028: 300000, 2029: 310000, 2030: 160000 }[j] };
  const m1 = { pb1: m0.pb1 * 0.5, pb2: j === 2029 ? 155000 : m0.pb2 };
  const rel = summe(Object.keys(v.anteile).map((id) => v.anteile[id] * m1[id] / m0[id])) / summe(Object.values(v.anteile));
  return x.kosten[j] * (v.fix + (1 - v.fix) * rel);
}))));
near(Rf.szenario.selbstkosten, sollF, 'Szenario: variabler Teil folgt der Menge', 1e-6);
ok(Rf.laufzeitumsatz.angebot === S.laufzeitumsatz.angebot, 'Szenario ändert das Angebot nicht');

// ── 4 Varianten ──
const P = projekt();
const v1 = V.variante(P, 'Mehr Kommission', (Q) => { Q.preise[1].mengen = { 2028: 330000, 2029: 341000, 2030: 176000 }; });
const v2 = V.variante(P, 'Ohne Zinsen', (Q) => { const c = JSON.parse(JSON.stringify(Q)); c.capex[0].zinsen = false; return c; });
const P1 = V.projektDerVariante(P, v1);
ok(P1.preise[1].mengen[2029] === 341000 && P.preise[1].mengen[2029] === 310000, 'Variante ändert die Basis nicht');
ok(JSON.stringify(V.anwenden(P, V.diff(P, P1))) === JSON.stringify(P1), 'diff/anwenden ergibt das Projekt der Variante');
ok(V.diff(P, projekt()) === null, 'gleiche Stände: kein Patch');
const VG = V.vergleiche(P, [v1, v2]);
ok(VG.spalten.length === 3 && VG.zeilen.length === V.KENNZAHLEN.length, 'Vergleich: Basis und zwei Varianten');
near(VG.spalten[1].abweichung.laufzeitumsatz.differenz, K.rechne(P1).laufzeitumsatz.angebot - S.laufzeitumsatz.angebot, 'Abweichung zur Basis', 1e-6);
ok(VG.spalten[1].aenderungen.length === 3 && VG.spalten[1].aenderungen[1].pfad === 'preise[pb2].mengen.2029' && VG.spalten[1].aenderungen[1].alt === 310000, 'geänderte Eingaben mit Pfad, alt und neu');
ok(VG.spalten[2].aenderungen.length === 1 && VG.spalten[2].aenderungen[0].pfad === 'capex[cx-ffz].zinsen', 'Variante als zurückgegebenes Projekt');
ok(VG.spalten[1].abweichung.preise.pb2.differenz < 0, 'mehr Menge senkt den Stückpreis');
const PV = projekt(); PV.varianten = [v1];
ok(V.vergleiche(PV).spalten.length === 2 && V.unterschiede(PV, P).length === 0, 'Varianten in der Projektakte; zählen nicht als Eingabe');
const ad = V.unterschiede(P, V.projektDerVariante(P, V.variante(P, 'x', (Q) => { Q.preise.push({ id: 'neu', name: 'Neu' }); Q.positionen.splice(1, 1); })));
ok(ad.some((d) => d.pfad === 'preise[neu]' && d.alt === undefined) && ad.some((d) => d.pfad === 'positionen[op-strom]' && d.neu === undefined), 'neue und entfernte Einträge');

// ── 5 Eingefrorene Stände und Export ──
const s1 = V.friere(P, { titel: 'Runde 1', datum: '2026-12-10', bearbeiter: 'Vertrieb', stammdaten: 'Stammdaten 2026-11' });
ok(s1.pruefsumme.length === 16 && s1.datum === '2026-12-10' && s1.stammdaten === 'Stammdaten 2026-11', 'Stand mit Datum, Bearbeiter, Stammdatenstand');
const umsortiert = {}; Object.keys(P).reverse().forEach((k) => { umsortiert[k] = P[k]; });
ok(V.pruefsumme(umsortiert) === s1.pruefsumme, 'Prüfsumme unabhängig von der Reihenfolge der Felder');
const ps1 = V.pruefeStand(s1);
ok(ps1.unveraendert && ps1.gleichesErgebnis, 'Stand unverändert, heutiger Kern rechnet dieselben Zahlen');
near(s1.kennzahlen.laufzeitumsatz, S.laufzeitumsatz.angebot, 'Kennzahlen im Stand');
P.preise[0].mengen[2028] = 1;
ok(V.pruefeStand(s1).unveraendert, 'Stand ist eine Kopie: spätere Änderung am Projekt wirkt nicht');
P.preise[0].mengen[2028] = 40000;
const s2 = V.friere(P1, { titel: 'Runde 2', datum: '2026-12-12' });
const vs = V.vergleicheStaende(s1, s2);
ok(vs.eingaben.length === 3 && vs.kennzahlen.laufzeitumsatz.differenz === s2.kennzahlen.laufzeitumsatz - s1.kennzahlen.laufzeitumsatz, 'Stände vergleichen ohne Kopieren');
const e1 = V.exportDaten(s1), e0 = V.exportDaten(P);
ok(!e1.entwurf && e1.vermerk === 'Stand „Runde 1“ vom 2026-12-10, Vertrieb' && e1.stand.pruefsumme === s1.pruefsumme, 'Export aus dem Stand mit Vermerk');
ok(e0.entwurf && e0.vermerk === 'Entwurf' && e0.stand === null, 'Export aus dem Arbeitsstand: Entwurf');
ok(e1.cbd.zeilen.length === S.cbd.zeilen.length && e1.preise.length === S.kostentraeger.length, 'Export enthält CBD-Tabelle und Preise');
const s3 = JSON.parse(JSON.stringify(s1)); s3.eingaben.preise[0].mengen[2028] = 1;
ok(!V.pruefeStand(s3).unveraendert && !V.pruefeStand(s3).gleichesErgebnis, 'veränderter Stand wird erkannt');
ok(V.exportDaten(s3).gesperrt && /Prüfsumme stimmt nicht/.test(V.exportDaten(s3).fehler[0]), 'kein Export aus einem veränderten Stand');
const Pkaputt = projekt(); Pkaputt.saetze.standard.gewinn = 0.95;
ok(V.friere(Pkaputt, { datum: '2026-12-10' }).gesperrt, 'mit Eingabefehlern kein Stand');

// ── 6 Richtwerte ──
const kz = V.kennzahlen(S);
near(kz.personalanteil, summe(J.map((j) => S.bloecke.personal[j].kosten)) / kz.selbstkosten, 'Kennzahl Personalanteil');
near(kz.fte, summe(J.map((j) => (S.personal[0].ressource[j] + S.personal[1].ressource[j] + 1.5) * S.monate[j])) / S.laufzeitMonate, 'Kennzahl FTE im Mittel');
const hist = [{ marge: 0.12, umlagenQuote: 0.1, personalanteil: 0.5, umsatzJeFte: 150000 }, { marge: 0.14, umlagenQuote: 0.09, personalanteil: 0.55, umsatzJeFte: 160000 },
  { kennzahlen: { marge: 0.11, umlagenQuote: 0.095, personalanteil: 0.6, umsatzJeFte: 140000 } }];
const RW = V.richtwerte(kz, hist), rm = RW.werte.find((w) => w.id === 'marge');
ok(rm.lage === 'unter' && rm.min === 0.11 && rm.median === 0.12 && rm.max === 0.14, 'Richtwert: Min, Median, Max, Lage');
ok(RW.hinweise.length === 1 && /EBITA-Marge 10,5 % liegt unter dem Bereich früherer Angebote \(11,0 % bis 14,0 %/.test(RW.hinweise[0]), 'Hinweis bei Abweichung');
ok(V.richtwerte(kz, hist.slice(0, 2)).werte.every((w) => w.lage === null), 'unter drei Angeboten kein Richtwert');

// ── 7 Monte-Carlo ──
const u = MC.lhs(50, 3, MC.rng(1));
ok([0, 1, 2].every((k) => new Set(u.map((r) => Math.floor(r[k] * 50))).size === 50), 'Latin Hypercube: ein Wert je Schicht');
const pD = { lo: 0.8, hi: 1.2, basis: 1 };
near(MC.ausU(pD, 0.5, 'dreieck'), 1, 'Dreieck: Median = Modus bei symmetrischer Spanne', 1e-12);
near(MC.ausU(pD, 0.5, 'pert'), 1, 'PERT: Median = Modus bei symmetrischer Spanne', 1e-9);
near(MC.betaVerteilung(0.3, 2, 5), 0.579825, 'Betaverteilung I(0,3; 2, 5)', 1e-6);
near(MC.ausU({ lo: 0, hi: 1, basis: 0.2 }, 0.04 / 0.2 * 0.2, 'dreieck'), 0.2 * Math.sqrt(0.2), 'Dreieck links vom Modus', 1e-12);
const PM = projekt(); PM.preise[2].art = 'monat'; PM.zielmarge = 0.08;
const par = MC.parameterVorschlag(PM);
ok(par[0].id === 'menge.alle' && par.some((p) => p.id === 'tarif') && par.some((p) => p.id === 'block.miete') && !par.some((p) => p.id === 'fremdsatz'), 'Parameter-Vorschlag passt zum Projekt');
const parNK = par.map((p) => Object.assign({}, p, { quelle: 'nachkalkulation' }));   // Urteil nur mit Spannen aus der Nachkalkulation
const m1 = MC.simuliere(PM, parNK, { n: 200, schwelle: 0.2 }), m2 = MC.simuliere(PM, parNK, { n: 200, schwelle: 0.2 }), m3 = MC.simuliere(PM, parNK, { n: 200, seed: 7 });
ok(m1.gueltig === 200 && m1.stat.ergebnis.mittel === m2.stat.ergebnis.mittel && m1.stat.ergebnis.mittel !== m3.stat.ergebnis.mittel, 'fester Startwert: wiederholbar');
const m0 = MC.simuliere(PM, [{ id: 'menge.alle', art: 'faktor', basis: 1, lo: 1, hi: 1 + 1e-12 }], { n: 3 });
near(m0.stat.ergebnis.mittel, m0.basis.ebita + m0.basis.risiko, 'ohne Streuung: Ergebnis = EBITA + Risiko (Risiko nicht als Kosten)', 1e-3);
near(m0.stat.umsatz.mittel, S.laufzeitumsatz.angebot, 'ohne Streuung: Umsatz = Laufzeitumsatz', 1e-3);
const w = m1.wahrscheinlichkeit, rp = m1.risikopruefung;
ok([w.zielVerfehlt, w.verlust, w.risikoAufgebraucht].every((x) => x >= 0 && x <= 1), 'Wahrscheinlichkeiten zwischen 0 und 1');
near(w.zielVerfehlt, m1.laeufe.Y.marge.filter((x) => x < 0.08).length / 200, 'Wahrscheinlichkeit, die Zielmarge zu verfehlen');
ok(rp.urteil === (w.zielVerfehlt <= 0.2 ? 'ausreichend' : 'anpassen') && rp.schwelle === 0.2, 'Risikoprüfung nach Schwelle');
near(rp.puffer, Math.max(0, rp.ergebnisOhneRisiko - rp.ergebnisBeiSicherheit), 'Puffer bei 90 % Sicherheit');
ok(m3.risikopruefung.urteil === null && m3.hinweise.some((h) => /Schwelle für die Risikoprüfung/.test(h)), 'ohne Schwelle kein Urteil, Hinweis');
const mv = MC.simuliere(PM, par, { n: 200, schwelle: 0.2 });
ok(mv.risikopruefung.urteil === null && mv.risikopruefung.grundlage === 'annahmen' && m1.risikopruefung.grundlage === 'nachkalkulation'
  && mv.hinweise.some((h) => /bei diesen Annahmen \(\d+ Spannen sind Vorschläge\)/.test(h)), 'Vorschlags-Spannen: kein Urteil, Ergebnis bei diesen Annahmen');
ok(m1.einfluss[0].id === 'menge.alle' && m1.einfluss[0].rho > 0.5 && Math.abs(summe(m1.einfluss.map((e) => e.anteil)) - 1) < 1e-9, 'Einfluss: Menge vorn, Anteile ergeben 100 %');
const pr1 = m1.preise.find((p) => p.id === 'pb1');
ok(pr1.preis === kt(S, 'pb1').preis && pr1.spielraum === pr1.preis - pr1.preisuntergrenze && pr1.preisuntergrenze >= cent(pr1.stat.walkaway.p50), 'Preisuntergrenze bei Sicherheit, Spielraum');
// ohne Streuung ist die Preisuntergrenze der kalkulierte Preis ohne Risikozuschlag (Nr. 95); Handpreise zählen mit
const PMh = projekt(); PMh.preise.find((p) => p.id === 'pb1').preisVonHand = 0.01; PMh.saetze.standard.risiko = 0.02;
const fest = [{ id: 'menge.alle', art: 'faktor', basis: 1, lo: 1, hi: 1 + 1e-12 }], ug = (P) => { const m = MC.simuliere(P, fest, { n: 3 }); return m.gesperrt ? null : m.preise.find((p) => p.id === 'pb1'); };
const PM0 = JSON.parse(JSON.stringify(PMh)); PM0.saetze.standard.risiko = 0; delete PM0.preise.find((p) => p.id === 'pb1').preisVonHand;
const uh = ug(PMh), u0 = ug(PM0);
ok(uh && u0 && Math.abs(uh.preisuntergrenze - u0.preisuntergrenze) < 0.011 && uh.spielraum < 0, 'Preisuntergrenze ohne Risikozuschlag, Handpreis mit Spielraum ' + JSON.stringify([uh && uh.preisuntergrenze, u0 && u0.preisuntergrenze]));
const PMf = projekt(); Object.keys(PMf.verteilung).forEach((id) => { PMf.verteilung[id].fix = 1; });
const mf = MC.simuliere(PMf, [{ id: 'menge.alle', art: 'faktor', basis: 1, lo: 0.9, hi: 1.1 }], { n: 50 });
ok(mf.stat.selbstkosten.sd < 1e-6 && mf.hinweise.some((h) => /reagieren die Kosten nicht auf die Menge/.test(h)), 'ohne Treiber und Fixanteil: Kosten fest, Hinweis');
const PMt = projekt(); PMt.verteilung['p-lager'] = { treiber: { pb1: 0.05, pb2: 0.01 }, mindest: 2 };
const mt = MC.simuliere(PMt, [{ id: 'menge.alle', art: 'faktor', basis: 1, lo: 0.7, hi: 1.3 }], { n: 50 });
ok(mt.stat.selbstkosten.sd > 0 && mt.stat.selbstkosten.min < mt.basis.selbstkosten, 'mit Treibern folgen die Kosten der Menge');
const PMx = mitFremd(); const px = MC.parameterVorschlag(PMx);
const cx = JSON.parse(JSON.stringify(PMx)), mm = {};
MC.wende(cx, mm, px.find((p) => p.id === 'fremdsatz'), 1.1); MC.wende(cx, mm, px.find((p) => p.id === 'tarif'), 0.01); MC.wende(cx, mm, px[0], 0.9);
ok(Math.abs(cx.personal[2].stundensatz - 34.65) < 1e-9 && Math.abs(cx.lohn.steigerungStandard - 0.035) < 1e-12 && mm.pb1 === 0.9 && mm.pb3 === 0.9, 'Parameter wirken auf die Projektkopie');

// ── K3 Anlaufkurve (ENTSCHEIDUNGEN Nr. 33): Leistungsgrad linear von g auf 100 % in d Monaten ──
{
const mitAnlauf = (g, d) => { const P = projekt(); P.anlauf = { leistungsgrad: g, monate: d }; return P; };
const Fa = (g, d, t) => { t = Math.min(Math.max(t, 0), d); return d / (1 - g) * Math.log((g + (1 - g) * t / d) / g) - t; };
ok(S.anlauf && S.anlauf.aktiv === false && J.every((j) => S.anlauf.faktor[j] === 1) && S.anlauf.mehrkostenSumme === 0, 'Anlauf: ohne Angabe kein Anlauf (ältere Akten)');
ok(K.ANLAUF_VORGABE.leistungsgrad === 0.8 && K.ANLAUF_VORGABE.monate === 3, 'Anlauf: Vorgabe 80 % in 3 Monaten');
const RA = K.rechne(mitAnlauf(0.8, 3)), mA0 = RA.monate[2028];
ok(!RA.gesperrt && RA.anlauf.aktiv, 'Anlauf: aktiv');
near(RA.anlauf.faktor[2028], 1 + Fa(0.8, 3, 3) / mA0, 'Anlauf: Faktor im ersten Jahr = 1 + ∫(1/L − 1) ÷ Monate');
near(RA.anlauf.mehrMonate, 3 / 0.2 * Math.log(1 / 0.8) - 3, 'Anlauf: Mehrbedarf 15 · ln 1,25 − 3 Monate');
ok(RA.anlauf.faktor[2029] === 1 && RA.anlauf.faktor[2030] === 1, 'Anlauf: Folgejahre ohne Zuschlag');
const eig = RA.personal.filter((p) => p.herkunft !== 'fremd'), eig0 = S.personal.filter((p) => p.herkunft !== 'fremd');
ok(eig.length > 0 && eig.every((p, i) => Math.abs(p.kosten[2028] - eig0[i].kosten[2028] * RA.anlauf.faktor[2028]) < 1e-6 * Math.max(1, eig0[i].kosten[2028]) && Math.abs(p.kosten[2029] - eig0[i].kosten[2029]) < 1e-6),
  'Anlauf: Personalkosten im ersten Jahr × Faktor, danach unverändert');
near(RA.anlauf.mehrkostenSumme, summe(RA.personal.map((p) => p.kosten[2028])) - summe(S.personal.map((p) => p.kosten[2028])), 'Anlauf: Mehrkosten = Differenz der Personalkosten', 1e-6);
ok(RA.laufzeitumsatz.angebot > S.laufzeitumsatz.angebot, 'Anlauf: Mehrkosten erhöhen die Preise');
const RF2 = K.rechne((() => { const P = mitFremd(); P.anlauf = { leistungsgrad: 0.8, monate: 3 }; return P; })());
near(RF2.personal.find((x) => x.id === 'f-leih').kosten[2028], 31.5 * 6000 * RF2.anlauf.faktor[2028], 'Anlauf: Fremdpersonal-Stunden × Faktor', 1e-6);
ok(!K.rechne(mitAnlauf(1, 3)).anlauf.aktiv && !K.rechne(mitAnlauf(0.8, 0)).anlauf.aktiv, 'Anlauf: 100 % oder 0 Monate heißt kein Anlauf');
ok(!K.rechne(mitAnlauf(0.8, 3), { excel: true }).anlauf.aktiv, 'Anlauf: im Excel-Modus aus (wie die Mappe)');
const RL = K.rechne(mitAnlauf(0.6, 18));
near(RL.anlauf.mehrMonate, Fa(0.6, 18, 18), 'Anlauf über ein Jahr hinaus: Mehrbedarf gesamt', 1e-9);
ok(RL.anlauf.faktor[2028] > RL.anlauf.faktor[2029] && RL.anlauf.faktor[2029] > 1 && RL.anlauf.faktor[2030] === 1, 'Anlauf über ein Jahr hinaus: zweites Jahr anteilig');
ok(K.pruefe(mitAnlauf(0, 3)).fehler.some((t) => /^Anlauf: Leistungsgrad/.test(t)) && K.pruefe(mitAnlauf(1.2, 3)).fehler.some((t) => /^Anlauf: Leistungsgrad/.test(t)) &&
  K.pruefe(mitAnlauf(0.8, -1)).fehler.some((t) => /^Anlauf: Monate/.test(t)) && !K.pruefe(mitAnlauf(0.8, 3)).fehler.length, 'Anlauf: ungültige Werte gesperrt');
const pva = MC.parameterVorschlag(mitAnlauf(0.8, 3)).find((p) => p.id === 'anlauf');
ok(pva && !MC.parameterVorschlag(projekt()).some((p) => p.id === 'anlauf') && !MC.parameterVorschlag(mitAnlauf(1, 3)).some((p) => p.id === 'anlauf'), 'Anlauf: Risikoparameter nur bei aktivem Anlauf');
const ca = mitAnlauf(0.8, 3); MC.wende(ca, {}, pva, 1.5);
ok(ca.anlauf.monate === 4.5 && ca.anlauf.leistungsgrad === 0.8, 'Anlauf: Risikoparameter streckt die Dauer');
}

// ── K2 Saisonprofile und Spitzen (ENTSCHEIDUNGEN Nr. 32) ──
{
const PROF = [0.8, 0.8, 0.9, 1, 1, 1, 1, 1, 1, 1.1, 1.2, 1.4];
const mitSaison = (f) => { const P = projekt(); P.preise.find((p) => p.id === 'pb1').saison = PROF.slice(); if (f) f(P); return P; };
const mittel = (a) => summe(a) / a.length;
// Erwartung unabhängig vom Kern: Profil je Funktion = Σ Anteil × Profil/Mittel(Monate im Vertrag) ÷ Σ Anteil, Spitze = Σ max(0, s − 1)
const profilFunktion = (P, id, monate) => {
  const a = P.verteilung[id].anteile, sa = summe(Object.values(a));
  return Array.from({ length: 12 }, (_, m) => summe(Object.keys(a).map((pb) => {
    const pr = (P.preise.find((p) => p.id === pb) || {}).saison; if (!pr) return a[pb];
    const mw = mittel(monate.map((k) => pr[k])); return a[pb] * pr[m] / mw;
  })) / sa);
};
const ueber = (s, monate) => summe(monate.map((m) => Math.max(0, s[m] - 1)));
const alle12 = [...Array(12).keys()], h1 = [0, 1, 2, 3, 4, 5];
ok(S.spitze && S.spitze.aktiv === false && S.spitze.kostenSumme === 0, 'Spitze: ohne Saisonprofil keine Spitzenrechnung (ältere Akten unverändert)');
ok(S.personal.every((p) => J.every((j) => !p.jahre[j].spitze && p.jahre[j].saisonFaktor === 1)), 'Spitze: ohne Profil Besetzung wie bisher');
const P1 = mitSaison(), R1 = K.rechne(P1);
ok(!R1.gesperrt && R1.spitze.aktiv && R1.spitze.je.length === 2, 'Spitze: aktiv, je Funktion des eigenen Personals');
const lag = R1.personal.find((x) => x.id === 'p-lager'), lag0 = S.personal.find((x) => x.id === 'p-lager'), sl = profilFunktion(P1, 'p-lager', alle12);
near(lag.jahre[2029].saisonFaktor, 1, 'Spitze: ohne Anlauf bleibt die Besetzung der Jahreswert');
near(lag.jahre[2029].fteBrutto, lag0.jahre[2029].fteBrutto, 'Spitze: Brutto-FTE unverändert');
near(lag.jahre[2029].spitze.fteMonate, lag.jahre[2029].fteBrutto * ueber(sl, alle12), 'Spitze: FTE-Monate = Brutto-FTE × Σ max(0, Profil − 1)', 1e-9);
near(lag.jahre[2029].spitze.spitzeFte, lag.jahre[2029].fteBrutto * (Math.max(...sl) - 1), 'Spitze: Spitzen-FTE im stärksten Monat', 1e-9);
near(sl[11], (0.4 * 1.4 / mittel(PROF) + 0.6) / 1, 'Spitze: Profil der Funktion nach Anteilen gemischt (pb2 ohne Profil flach)', 1e-12);
const sl30 = profilFunktion(P1, 'p-lager', h1);
near(lag.jahre[2030].spitze.fteMonate, lag.jahre[2030].fteBrutto * ueber(sl30, h1), 'Spitze: Teiljahr normiert über die Monate im Vertrag (Januar bis Juni)', 1e-9);
const h29 = lag.jahre[2029].spitze.fteMonate * R1.kalender[2029].prodStunden / 12;
near(lag.jahre[2029].spitze.stunden, h29, 'Spitze: Stunden = FTE-Monate × produktive Stunden ÷ 12');
near(lag.jahre[2029].spitze.kosten, h29 * lag.jahre[2029].agLohnStunde, 'Spitze: Fremdpersonal ohne Stundensatz mit AG-Lohn (Platzhalter)');
ok(R1.spitze.ohneSatz.length === 2 && R1.hinweise.some((h) => /^Spitze ohne Stundensatz/.test(h)), 'Spitze: fehlender Stundensatz gemeldet');
near(lag.kosten[2029], lag0.kosten[2029] + lag.jahre[2029].spitze.kosten, 'Spitze: Kosten der Funktion + Kosten der Spitze');
near(R1.spitze.kostenSumme, summe(R1.spitze.je.map((e) => e.kosten)), 'Spitze: Summe über die Funktionen');
ok(R1.laufzeitumsatz.angebot > S.laufzeitumsatz.angebot, 'Spitze: Mehrkosten erhöhen die Preise');
const R2 = K.rechne(mitSaison((P) => { P.spitze = { stundensatz: 40 }; }));
const lg2 = R2.personal.find((x) => x.id === 'p-lager');
near(lg2.jahre[2029].spitze.kosten, h29 * 40 * lg2.jahre[2029].grundlohn / lg2.jahre[2028].grundlohn, 'Spitze: Fremdpersonal zum Stundensatz, steigt wie der Tarif');
ok(!R2.spitze.ohneSatz.length, 'Spitze: mit Stundensatz kein Hinweis');
const R3 = K.rechne(mitSaison((P) => { P.spitze = { art: 'ueberstunden', zuschlag: 0.3 }; })), lg3 = R3.personal.find((x) => x.id === 'p-lager').jahre[2029];
near(lg3.spitze.kosten, h29 * (lg3.agLohnStunde + lg3.grundlohn * 0.3 * (1 + P1.lohn.svAG)), 'Spitze: Überstunden = AG-Lohn + Zuschlag auf den Grundlohn mit SV-AG');
ok(R3.spitze.ueberGrenze.some((t) => /^Stapler/.test(t)) && R3.hinweise.some((h) => /über Überstunden mehr als 20/.test(h)), 'Spitze: Überstunden über 20 % gemeldet');
const R4 = K.rechne(mitSaison((P) => { P.spitze = { stundensatz: 40, lohngruppen: { 7: { art: 'befristet' } } }; }));
const st4 = R4.personal.find((x) => x.id === 'p-stapler').jahre[2029], e4 = R4.spitze.je.find((e) => e.id === 'p-stapler');
near(st4.spitze.kosten, st4.spitze.stunden * st4.agLohnStunde, 'Spitze: befristete Einstellung zum AG-Lohn');
ok(e4.art === 'befristet' && R4.spitze.je.find((e) => e.id === 'p-lager').art === 'fremd', 'Spitze: Regel je Lohngruppe übersteuert die Vorgabe');
const RFl = K.rechne(mitSaison((P) => { P.preise.find((p) => p.id === 'pb1').saison = Array(12).fill(2); }));
ok(RFl.spitze.aktiv && RFl.spitze.kostenSumme === 0 && Math.abs(RFl.laufzeitumsatz.angebot - S.laufzeitumsatz.angebot) < 1e-6, 'Spitze: flaches Profil ohne Anlauf ändert nichts');
const RFr = K.rechne((() => { const P = mitFremd(); P.preise.find((p) => p.id === 'pb1').saison = PROF.slice(); P.verteilung['f-leih'] = { anteile: { pb1: 1 } }; return P; })());
ok(!RFr.spitze.je.some((e) => e.id === 'f-leih') && RFr.personal.find((x) => x.id === 'f-leih').kosten[2029] === RF.personal.find((x) => x.id === 'f-leih').kosten[2029], 'Spitze: Fremdpersonal folgt der Menge, keine Spitze');
ok(!K.rechne(mitSaison(), { excel: true }).spitze.aktiv, 'Spitze: im Excel-Modus aus');
// Anlauf je Monat: mit Profil zählt der Mehrbedarf der Anlaufmonate über der Besetzung als Spitze
const RAf = K.rechne(mitSaison((P) => { P.anlauf = { leistungsgrad: 0.8, monate: 3 }; P.preise.find((p) => p.id === 'pb1').saison = Array(12).fill(1); }));
const RA0 = K.rechne((() => { const P = projekt(); P.anlauf = { leistungsgrad: 0.8, monate: 3 }; return P; })());
const la = RAf.personal.find((x) => x.id === 'p-lager'), la0 = RA0.personal.find((x) => x.id === 'p-lager');
near(la.jahre[2028].saisonFaktor, 1, 'Anlauf je Monat: flaches Profil, Besetzung wie die Jahresnäherung', 1e-12);
near(la.jahre[2028].fteBrutto, la0.jahre[2028].fteBrutto, 'Anlauf je Monat: Brutto-FTE wie die Jahresnäherung', 1e-9);
const Fa = (t) => { t = Math.min(Math.max(t, 0), 3); return 3 / 0.2 * Math.log((0.8 + 0.2 * t / 3) / 0.8) - t; };
const Am = alle12.map((m) => 1 + Fa(m + 1) - Fa(m)), mA = mittel(Am);
near(la.jahre[2028].spitze.fteMonate, la.jahre[2028].fteBrutto / RAf.anlauf.faktor[2028] * summe(Am.map((a) => Math.max(0, a - mA))), 'Anlauf je Monat: Spitze aus 1 / Leistungsgrad je Monat', 1e-6);
ok(la.jahre[2029].spitze.kosten === 0 && la.jahre[2028].spitze.kosten > 0, 'Anlauf je Monat: Spitze nur in den Anlaufmonaten');
near(RAf.anlauf.mehrkostenSumme, RA0.anlauf.mehrkostenSumme, 'Anlauf je Monat: Mehrkosten des Anlaufs ohne die Spitze', 1e-6);
// Prüfung
const fe = (f) => K.pruefe(mitSaison(f)).fehler;
ok(fe((P) => { P.preise[0].saison = [1, 1]; }).some((t) => /Saisonprofil braucht 12/.test(t)) && fe((P) => { P.preise[0].saison[3] = -1; }).some((t) => /Saisonprofil braucht 12/.test(t)) &&
  fe((P) => { P.preise[0].saison = Array(12).fill(0); }).some((t) => /überall 0/.test(t)) && fe((P) => { P.spitze = { art: 'x' }; }).some((t) => /Spitzen: Regel „x“/.test(t)) &&
  fe((P) => { P.spitze = { lohngruppen: { 6: { stundensatz: -1 } } }; }).some((t) => /Spitzen LG 6: stundensatz/.test(t)) && !fe().length, 'Spitze: ungültige Profile und Regeln gesperrt');
// Risiko
const pvs = MC.parameterVorschlag(mitSaison()).find((p) => p.id === 'saison');
ok(pvs && !MC.parameterVorschlag(projekt()).some((p) => p.id === 'saison'), 'Spitze: Risikoparameter nur mit Saisonprofil');
const cs = mitSaison(); MC.wende(cs, {}, pvs, 0); const cs2 = mitSaison(); MC.wende(cs2, {}, pvs, 2);
ok(cs.preise[0].saison.every((x) => Math.abs(x - mittel(PROF)) < 1e-12) && Math.abs(cs2.preise[0].saison[11] - (mittel(PROF) + 2 * (1.4 - mittel(PROF)))) < 1e-12, 'Spitze: Risikoparameter skaliert die Ausprägung');
const cf = mitSaison((P) => { P.spitze = { stundensatz: 40 }; }); MC.wende(cf, {}, MC.parameterVorschlag(cf).find((p) => p.id === 'fremdsatz'), 1.1);
ok(Math.abs(cf.spitze.stundensatz - 44) < 1e-9, 'Spitze: Stundensatz der Spitze im Risikoparameter Fremdpersonal');
}

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Erweiterungen: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
