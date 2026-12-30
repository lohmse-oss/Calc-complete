/* Angebotsabgabe: Vollkosten-Stundensatz und FTE (OtO), Regiesatz der Geräte, Optionszeitraum über EOP, Freigabe nach vier Augen,
   Ausgang des Angebots. Grundlage ist Referenzfall A. Aufruf: node test/abgabe-test.js */
const K = require('../src/kalk-kern.js');
const V = require('../src/varianten.js');
const SC = require('../src/schema.js');
const { g, projekt } = require('./fall-a.js');
let fails = 0, n = 0;
const near = (ist, soll, label, tol) => {
  n++;
  const ok = typeof ist === 'number' && Math.abs(ist - soll) <= (tol === undefined ? 1e-9 * Math.max(1, Math.abs(soll)) : tol);
  if (!ok) { fails++; console.log('FEHLER', label, 'ist', ist, 'soll', soll); }
};
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const J = [2028, 2029, 2030];
const kt = (R, id) => R.kostentraeger.find((p) => p.id === id);
const S = K.rechne(projekt()), E = K.rechne(projekt(), { excel: true });

// ── 1 FTE und Vollkosten-Stundensatz (V6.1 MGMT M17, FTE_PROD V16, MGMT M24) ──
near(E.oto.fte.gesamt, g('MGMT!M17'), 'Excel-Modus: FTE gesamt im Mittel der Laufzeit wie MGMT M17', 1e-6);
near(E.oto.nettoStunden, g('FTE_PROD!V16'), 'Excel-Modus: Netto-Stunden je FTE wie FTE_PROD V16', 1e-6);
near(E.oto.vollkostenStundensatz, E.oto.angebot.umsatz / (g('MGMT!M17') * g('FTE_PROD!V16')), 'Vollkosten-Stundensatz = Angebot p. a. ÷ (FTE × Netto-Stunden)', 1e-6);
// M24 rechnet mit C24 (Angebot p. a. der Mappe); der Kern weicht dort um eine bekannte Differenz ab (offene Punkte), der Satz folgt ihr
near(E.oto.vollkostenStundensatz / g('MGMT!M24'), E.oto.angebot.umsatz / g('MGMT!C24'), 'Abweichung zu M24 nur aus dem Angebot p. a. (C24)', 1e-9);
near(E.oto.vollkostenStundensatz, g('MGMT!M24'), 'Vollkosten-Stundensatz nahe M24', 0.25);
near(S.oto.fte.gesamt, S.oto.fte.direkt + S.oto.fte.indirekt, 'FTE gesamt = direkt + indirekt');
near(S.oto.fte.indirekt, 1.5, 'Overhead im Mittel: Teamleiter 1 + Disposition 0,5');
near(S.oto.umsatzJeFte, S.oto.angebot.umsatz / S.oto.fte.gesamt, 'Umsatz je FTE und Jahr');
{ // Fremdpersonal zählt über die Einsatzstunden in FTE
  const P = projekt();
  P.personal.push({ id: 'f-leih', name: 'Leihkräfte', herkunft: 'fremd', stundensatz: 30, stunden: { 2028: 3337.6, 2029: 3337.6, 2030: 1668.8 } });
  P.verteilung['f-leih'] = { anteile: { pb2: 1 }, fix: 0 };
  const R = K.rechne(P), h = R.kalender[2028].prodStunden;
  ok(!R.gesperrt && R.oto.fte.direkt > S.oto.fte.direkt, 'Fremdpersonal erhöht die direkten FTE');
  near(R.oto.fte.direkt - S.oto.fte.direkt, (3337.6 / h * 12 + 3337.6 / R.kalender[2029].prodStunden * 12 + 1668.8 / (R.kalender[2030].prodStunden * 6 / 12) * 6) / 30, 'Fremd-FTE = Stunden ÷ Netto-Stunden der Monate im Jahr, monatsgewichtet (R2: Halbjahr 2030 mit 2 FTE)', 1e-9);
}

// ── 2 Regiesatz der Geräte (V6.1 OPEX AI/AJ; Fall A mit COCKPIT D22 = 2 Schichten in LibreOffice neu gerechnet: 9,00 und 10,80 €/h) ──
function mitRegie(o) {
  const P = projekt();
  P.abruf = Object.assign({ ffzSchichten: 2 }, o || {});
  P.preise.push({ id: 'rg', name: 'Stapler auf Abruf', art: 'stunde', einheit: 'h', status: 'abruf', geraet: 'op-leasing' });
  return P;
}
{
  const P = mitRegie(), R = K.rechne(P), rg = R.regiesaetze.find((x) => x.id === 'op-leasing');
  ok(!R.gesperrt, 'Regiesatz: Projekt rechnet');
  near(rg.stunden, 250 * 2 * 8 * 0.4, 'Einsatzstunden = Arbeitstage × Schichten × Stunden × Auslastung (1.600 h)');
  near(rg.kostenStunde, 9, 'Regiesatz Kosten wie OPEX AI7 (9,00 €/h)', 1e-9);
  near(rg.vollkostenStunde, 10.8, 'Regiesatz Vollkosten wie OPEX AJ7 (10,80 €/h)', 1e-9);
  const p = kt(R, 'rg');
  ok(p.quelle === 'regiesatz' && !p.imLaufzeitumsatz, 'Abrufpreis aus dem Regiesatz, nicht im Laufzeitumsatz');
  const z = K.zuschlag(10.8, K.saetze(P, 'opex', 2028));
  near(p.preise[2028], Math.round(z.umsatzMitV * 100) / 100, 'Preis je Stunde = Vollkosten mit den Zuschlägen der OPEX', 1e-9);
  near(R.laufzeitumsatz.angebot, S.laufzeitumsatz.angebot, 'Laufzeitumsatz bleibt');
  const R2 = K.rechne(mitRegie({ ffzAuslastung: 0.5, ffzBetriebskosten: 0.1 })), rg2 = R2.regiesaetze.find((x) => x.id === 'op-leasing');
  near(rg2.kostenStunde, 9 * 0.4 / 0.5, 'Auslastung aus dem Projekt', 1e-9); near(rg2.vollkostenStunde, rg2.kostenStunde * 1.1, 'Betriebskosten aus dem Projekt', 1e-9);
  ok(!R.regiesaetze.some((x) => x.id === 'cx-ffz'), 'Investition ohne Abrufbaustein: kein Regiesatz in der Liste');
  const Pc = mitRegie(); Pc.preise[3].geraet = 'cx-ffz';
  const rc = K.rechne(Pc).regiesaetze.find((x) => x.id === 'cx-ffz');
  ok(rc && rc.anzahl === 2 && rc.kostenStunde > 0, 'Investition als Gerät eines Abrufbausteins hat einen Regiesatz');
  const F = mitRegie({ ffzAuslastung: 1.5 }); ok(K.rechne(F).gesperrt && K.rechne(F).fehler.some((f) => /Auslastung/.test(f)), 'Auslastung über 100 % sperrt');
  const F2 = mitRegie(); F2.preise[3].geraet = 'gibt-es-nicht'; ok(K.rechne(F2).gesperrt, 'unbekanntes Gerät sperrt');
  const F3 = mitRegie(); F3.preise[3].funktion = 'p-lager'; ok(K.rechne(F3).gesperrt, 'Funktion und Gerät zugleich sperrt');
  ok(SC.pruefe(mitRegie()).fehler.length === 0, 'Regiesatz: Projektakte schemakonform');
}

// ── 3 Optionszeitraum über EOP (Nr. 27) ──
{
  const P = projekt(); P.zeitraum.optionBis = '2032-12-31';
  const R = K.rechne(P), O = R.option;
  ok(!R.gesperrt && O && O.jahre.join() === '2030,2031,2032', 'Optionsjahre: Rest von 2030, 2031, 2032');
  near(R.laufzeitumsatz.angebot, S.laufzeitumsatz.angebot, 'Option nicht im Laufzeitumsatz');
  near(R.ueberleitung.ebita, S.ueberleitung.ebita, 'Option nicht in EBITA und Freigabe');
  near(O.monate[2030], 6, 'angebrochenes Jahr: sechs Optionsmonate');
  const p1 = O.preise.find((p) => p.id === 'pb1'), k1 = kt(S, 'pb1');
  near(p1.basis, k1.preise[2030], 'Basis ist der Preis des letzten Vertragsjahres');
  near(p1.preise[2030], k1.preise[2030], 'im letzten Vertragsjahr gilt dessen Preis');
  ok(p1.preise[2031] > p1.preise[2030] && p1.preise[2032] > p1.preise[2031], 'Preise steigen mit dem Index der Gleitklausel');
  const I = K.preisIndex(Object.assign(projekt(), { zeitraum: { sop: '2028-01-01', eop: '2032-12-31' } }), 'gleitklausel', k1.personalanteil, k1.festanteil);
  near(p1.preise[2032], Math.round(k1.preise[2030] * I[2032] / I[2030] * 100) / 100, 'Fortschreibung = Preis × Index(Jahr) ÷ Index(letztes Vertragsjahr)', 1e-9);
  near(p1.mengen[2031], 21000 / 6 * 12, 'Mengen ohne Angabe: je Monat wie im letzten Vertragsjahr');
  const P2 = projekt(); P2.zeitraum.optionBis = '2032-12-31'; P2.preise[0].mengen[2031] = 30000;
  near(K.rechne(P2).option.preise.find((p) => p.id === 'pb1').mengen[2031], 30000, 'Mengen je Optionsjahr aus dem Projekt');
  near(O.umsatz, O.preise.reduce((s, p) => s + p.umsatz, 0), 'Umsatz der Option = Summe der Preisbausteine');
  ok(R.preise.some((p) => p.id === 'implementierung') && !O.preise.some((p) => p.id === 'implementierung'), 'Einmalpreis der Implementierung nicht im Optionszeitraum');
  near(O.ebita, O.umsatz - O.selbstkosten - O.umlagen, 'EBITA der Option');
  ok(O.selbstkosten > 0 && O.jeJahr[2031].selbstkosten > 2 * O.jeJahr[2030].selbstkosten * 0.9, 'Kosten der Optionsjahre aus der verlängerten Rechnung');
  ok(O.jeJahr[2031].selbstkosten < 2 * S.ueberleitung.margeJahr[2030].selbstkosten * 1.1, 'Kosten je Optionsjahr in der Größenordnung des letzten Vertragsjahres');
  ok(O.hinweise.some((h) => /Annahme Nr\. 27/.test(h)), 'Annahme als Hinweis');
  ok(K.rechne(projekt()).option === null && K.rechne(P, { excel: true }).option === null, 'ohne Option bzw. im Excel-Modus keine Optionsrechnung');
  const F = projekt(); F.zeitraum.optionBis = '2030-06-30'; ok(K.rechne(F).gesperrt, 'Option bis muss nach EOP liegen');
  ok(SC.pruefe(P).fehler.length === 0, 'Option bis: Projektakte schemakonform');
}

// ── 4 Freigabe nach vier Augen (Nr. 28) ──
{
  const P = projekt(), st = V.friere(P, { titel: 'Runde 1', datum: '2026-12-11', bearbeiter: 'A. Kalkulator' });
  ok(st.stufe === S.ueberleitung.freigabe.stufe && st.grund === S.ueberleitung.freigabe.grund, 'Stand trägt die Freigabestufe der Überleitung');
  const selbst = V.freigeben(st, { durch: ' a. kalkulator ', rolle: 'geschaeftsfuehrung' });
  ok(!selbst.ok && selbst.fehler.some((f) => /Vier Augen/.test(f)), 'Bearbeiter kann nicht selbst freigeben (auch mit anderer Schreibweise)');
  ok(!V.freigeben(st, { rolle: 'kalkulation' }).ok, 'ohne freigebende Person keine Freigabe');
  ok(!V.freigeben(st, { durch: 'B. Prüfer', rolle: 'chef' }).ok, 'unbekannte Rolle');
  ok(!V.freigeben(P, { durch: 'B. Prüfer', rolle: 'kalkulation' }).ok, 'der Arbeitsstand wird nicht freigegeben');
  const ohneB = V.friere(P, { datum: '2026-12-11' });
  ok(!V.freigeben(ohneB, { durch: 'B. Prüfer', rolle: 'kalkulation' }).ok, 'Stand ohne Bearbeiter: vier Augen nicht prüfbar');
  // Stufe je nach Überleitung: Preis von Hand unter der Kalkulation
  const Pv = projekt(); Pv.zielmarge = 0.02; Pv.preise[0].preisVonHand = Math.floor(kt(S, 'pb1').preis * 0.97 * 100) / 100; Pv.preise[0].begruendung = 'Wettbewerb';
  const sv = V.friere(Pv, { datum: '2026-12-11', bearbeiter: 'A. Kalkulator' });
  ok(sv.stufe === 'vertriebsleitung', 'Preis unter der Kalkulation bei gehaltener Zielmarge: Stufe Vertriebsleitung');
  const fk = V.freigeben(sv, { durch: 'B. Prüfer', rolle: 'kalkulation' });
  ok(!fk.ok && fk.fehler.some((f) => /Vertriebsleitung/.test(f)), 'Kalkulation reicht nicht für die Stufe Vertriebsleitung');
  const fv = V.freigeben(sv, { durch: 'C. Vertriebsleitung', rolle: 'vertriebsleitung', datum: '2026-12-12', kommentar: 'ok', annahmen: 'Urlaub und Inflation gelten bis zur Vergabe' });
  ok(fv.ok && fv.stand.freigabe.durch === 'C. Vertriebsleitung' && fv.stand.freigabe.pruefsumme === sv.pruefsumme && fv.stand.freigabe.stufe === 'vertriebsleitung', 'Vertriebsleitung gibt frei');
  ok(!sv.freigabe, 'Freigabe gibt einen neuen Stand zurück, der alte bleibt');
  ok(V.freigabeGueltig(fv.stand) && !V.freigeben(fv.stand, { durch: 'D. GF', rolle: 'geschaeftsfuehrung' }).ok, 'bereits freigegeben');
  const e = V.exportDaten(fv.stand);
  ok(e.freigegeben && /freigegeben von C\. Vertriebsleitung \(Vertriebsleitung\) am 2026-12-12$/.test(e.vermerk), 'Preisblatt trägt die Freigabe im Vermerk');
  ok(!V.exportDaten(sv).freigegeben && !/freigegeben/.test(V.exportDaten(sv).vermerk), 'ohne Freigabe kein Freigabevermerk');
  const manip = JSON.parse(JSON.stringify(fv.stand)); manip.eingaben.preise[0].preisVonHand = 1;
  ok(!V.freigabeGueltig(manip), 'nach Änderung gilt die Freigabe nicht mehr');
  // Gesperrt: rote Zeile (Preis von Hand ohne Begründung)
  const Pg = projekt(); Pg.preise[0].preisVonHand = 1;
  const sg = V.friere(Pg, { datum: '2026-12-11', bearbeiter: 'A. Kalkulator' });
  ok(sg.stufe === 'gesperrt' && !V.freigeben(sg, { durch: 'D. GF', rolle: 'geschaeftsfuehrung' }).ok, 'gesperrt gibt niemand frei, auch nicht die Geschäftsführung');
  // Nicht bestätigte Startwerte verlangen eine dokumentierte Entscheidung (Nr. 69)
  const oE = V.freigeben(st, { durch: 'B. Prüfer', rolle: 'kalkulation' });
  ok(!oE.ok && oE.fehler.length === 1 && /^Nicht bestätigte Planungsannahmen \(.*Urlaub.*Inflation/.test(oE.fehler[0]), 'offene Planungsannahmen: ohne Entscheidung keine Freigabe (' + oE.fehler + ')');
  const fr = V.freigeben(st, { durch: 'B. Prüfer', rolle: 'kalkulation', datum: '2026-12-11', annahmen: 'gelten bis zur Vergabe' });
  ok(fr.stand && fr.stand.freigabe.annahmen === 'gelten bis zur Vergabe', 'die Entscheidung steht in der Freigabe');
  ok(fr.ok && st.stufe === 'regulaer', 'regulär genügt eine zweite Person aus der Kalkulation');
  const Pa = projekt(); Pa.staende = [fr.stand];
  ok(SC.pruefe(Pa).fehler.length === 0 && !SC.pruefe(Pa).hinweise.some((h) => /unbekannt/.test(h)), 'freigegebener Stand schemakonform');
}

// ── 5 Ausgang des Angebots (Nr. 29) ──
{
  const P = projekt(), st = V.friere(P, { id: 's1', datum: '2026-12-11', bearbeiter: 'A' });
  P.staende = [st]; P.ergebnis = { status: 'verloren', datum: '2027-02-01', stand: 's1', wettbewerbspreis: 3500000, begruendung: 'Preis' };
  ok(SC.pruefe(P).fehler.length === 0, 'Ausgang schemakonform');
  ok(V.pruefsumme(V.friere(P, { datum: '2026-12-11' }).eingaben) === st.pruefsumme, 'Ausgang gehört nicht zu den Eingaben (Prüfsumme gleich)');
  const F = projekt(); F.ergebnis = { status: 'vielleicht', stand: 'x' };
  const pf = SC.pruefe(F); ok(pf.fehler.some((f) => /status/.test(f)) && pf.fehler.concat(pf.hinweise).some((f) => /Stand „x“/.test(f)), 'unbekannter Ausgang und unbekannter Stand werden gemeldet');
}

// ── 7 Freigabe „Zu prüfen“ mit Begründung (Nr. 97), Zielmarge mit Rundung (Nr. 96), lesbare Änderungen (Nr. 98) ──
{
  const P = projekt(), st = V.friere(P, { datum: '2026-12-11', bearbeiter: 'A. Kalkulator', freigabepunkte: { offen: ['Neuer Stand liegt vor'] } });
  ok(st.stufe === 'pruefen', 'offener Punkt: Stufe „Zu prüfen“ statt regulär'); ok(SC.pruefe(Object.assign(projekt(), { staende: [st] })).fehler.length === 0, 'Stand mit offenen Punkten gültig');
  const f = { durch: 'B. Prüfer', rolle: 'kalkulation', annahmen: 'gelten' }, a = V.freigeben(st, f), b = V.freigeben(st, Object.assign({ begruendung: 'Mengen unverändert' }, f));
  ok(!a.ok && /Begründung angeben/.test(a.fehler.join()), 'ohne Begründung keine Freigabe'); ok(b.ok && b.stand.freigabe.begruendung === 'Mengen unverändert', 'mit Begründung frei, keine Sperre');
  ok(V.friere(P, { datum: '2026-12-11', bearbeiter: 'A', freigabepunkte: { begruendet: [{ text: 't', grund: 'g', von: 'a' }] } }).stufe === 'regulaer', 'schon begründet: regulär');
  ok(K.haeltZiel(0.07998, 0.08) && !K.haeltZiel(0.079, 0.08) && !K.haeltZiel(0.07998, 0.08, true), 'Rundung der Preise ist kein Verfehlen, ein Zehntelpunkt schon; Excel-Modus genau');
  const Q = projekt(), id = Q.preise[0].id, m = Q.preise[0].mengen, js = Object.keys(m); js.forEach((j) => { m[j] = m[j] * 1.1 + 1; }); Q.preisuntergrenze = { preise: {} }; Q.personal[0].abgleich = { quelle: 'prozesszeitentool' };
  const L = V.fachlich(P, Q); ok(L.length === 1 && L[0].jahre.length === js.length && L[0].eintrag.id === id, 'fachliche Änderungen: Jahre in einer Zeile, Verwaltung fehlt ' + JSON.stringify(L.map((x) => x.teile)));
  ok(V.rauschen(12.345678901, 12.345678955) && !V.rauschen(100000, 100000.5) && !V.rauschen(5, 5.00001), 'Rechenreste zählen nicht, eingegebene Werte immer');
}
console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Angebotsabgabe: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
