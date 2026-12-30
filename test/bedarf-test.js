/* Bedarf je Funktion des eigenen Personals und Kalender je Zeile (ENTSCHEIDUNGEN Abschnitt N).
   Wege: Übernahme aus dem Prozesszeitentool (pzt), Brutto-FTE von Hand, FTE netto mit Bruttofaktor, Einsatzstunden.
   Aufruf: node test/bedarf-test.js */
const K = require('../src/kalk-kern.js'), A = require('./fall-a.js');
let fails = 0, n = 0;
const ok = (bed, label) => { n++; if (!bed) { fails++; console.log('FEHLER', label); } };
const near = (ist, soll, label, tol) => ok(typeof ist === 'number' && Math.abs(ist - soll) <= (tol || 1e-9) * Math.max(1, Math.abs(soll)), label + ' (ist ' + ist + ', soll ' + soll + ')');
const kopie = (x) => JSON.parse(JSON.stringify(x));
const basis = () => { const P = A.projekt(); P.personal = [P.personal[0]]; return P; };   // Lager: LG 6, Schichtmodell sm2, 4 FTE netto
const zeile = (R) => R.personal[0];

// ── Ableitung des Bedarfs aus vorhandenen Werten (ältere Akten) ──
ok(K.BEDARF.join() === 'pzt,brutto,netto,stunden', 'vier Wege: pzt, brutto, netto, stunden');
ok(K.bedarfVon({ fteNetto: 4 }) === 'netto' && K.bedarfVon({ fteBrutto: 5 }) === 'brutto' && K.bedarfVon({ fteBrutto: 5, pzt: 'z' }) === 'pzt' &&
  K.bedarfVon({ stunden: { 2028: 100 } }) === 'stunden' && K.bedarfVon({ fteNetto: 4, stunden: 100 }) === 'netto' && K.bedarfVon({ fteBrutto: 5, bedarf: 'netto' }) === 'netto',
  'Bedarf ohne Angabe aus den Werten, ausdrückliche Wahl geht vor');
ok(K.bedarfVon({ fteBrutto: 5, bedarf: 'brutto' }, { excel: true }) === 'netto', 'Excel-Modus rechnet immer netto wie die V6.1');

// ── Netto: unverändert wie bisher (Referenzfall) ──
const R0 = K.rechne(basis()), z0 = zeile(R0), J = R0.jahre, j0 = J[0];
ok(z0.bedarf === 'netto' && z0.quelleFte === 'bruttofaktor' && z0.jahre[j0].kalender === 'kalender', 'Referenzfall: Bedarf netto, Kalender der Kalkulation');
near(z0.jahre[j0].fteBrutto, 4 * (1 + z0.jahre[j0].bruttofaktor), 'Netto × (1 + Bruttofaktor)');
near(z0.jahre[j0].prodStunden, R0.kalender[j0].prodStunden, 'produktive Stunden aus dem Kalender');

// ── Netto ohne Schichtmodell: Leistung je Platz = Kunden-Arbeitstage × Stunden je Tag statt Brutto = Netto ──
{ const P = basis(); delete P.personal[0].schichtmodell; const z = zeile(K.rechne(P)).jahre[j0], kal = K.rechne(P).kalender[j0];
  near(z.bruttofaktor, 250 * 8 / kal.prodStunden - 1, 'ohne Schichtmodell: Bruttofaktor aus 250 Kunden-Arbeitstagen × 8 h');
  ok(z.bruttofaktor > 0.1 && z.fteBrutto > 4, 'ohne Schichtmodell: mehr Brutto- als Netto-FTE'); }

// ── Brutto von Hand: Kosten = AG-Lohn × produktive Stunden × Brutto-FTE; Gegenprobe ──
{ const P = basis(); Object.assign(P.personal[0], { bedarf: 'brutto', fteBrutto: { 2028: 5 } });
  const R = K.rechne(P), x = zeile(R), z = x.jahre[j0];
  ok(x.bedarf === 'brutto' && x.quelleFte === 'brutto' && z.fteBrutto === 5 && z.fteNetto === 4, 'Brutto von Hand: 5 Köpfe, Netto 4 bleibt zur Gegenprobe');
  near(z.kosten, z.agLohnStunde * R.kalender[j0].prodStunden * 5 * R.monate[j0] / 12, 'Kosten = AG-Lohn × produktive Stunden × Brutto-FTE');
  near(z.bruttofaktor, 0.25, 'Bruttofaktor der Gegenprobe = 5 ÷ 4 − 1');
  const erw = z.bruttofaktorErwartet;
  ok(erw > 0 && Math.abs(0.25 - erw) <= K.GEGENPROBE_TOLERANZ === !R.hinweise.some((h) => /Lager: Gegenprobe/.test(h)), 'Gegenprobe: Hinweis genau dann, wenn der Bruttofaktor mehr als 10 Prozentpunkte vom Schichtmodell abweicht');
  const P2 = kopie(P); P2.personal[0].fteBrutto = { 2028: 3.5 };
  ok(K.rechne(P2).hinweise.some((h) => /Lager: Gegenprobe .*Weniger Köpfe als besetzte Plätze/.test(h)), 'Gegenprobe: weniger Brutto- als Netto-FTE → Hinweis');
  const P3 = kopie(P); P3.personal[0].fteBrutto = { 2028: 4 * (1 + erw) };
  ok(!K.rechne(P3).hinweise.some((h) => /Gegenprobe/.test(h)), 'Gegenprobe: passender Bruttofaktor ohne Hinweis');
  const P4 = kopie(P); delete P4.personal[0].fteNetto;
  const R4 = K.rechne(P4); ok(!R4.gesperrt && zeile(R4).jahre[j0].fteNetto === null && !R4.hinweise.some((h) => /Gegenprobe/.test(h)), 'Brutto ohne Netto: rechnet, keine Gegenprobe');
  // Wie viele Tage Urlaub der Kalender nennt, ändert die Kosten je Kopf kaum: bezahlt werden alle Werktage
  const P5 = kopie(P4); P5.kalender.urlaub = 25; const k4 = zeile(R4).jahre[j0], k5 = zeile(K.rechne(P5)).jahre[j0];
  ok(Math.abs(k5.kosten / k4.kosten - 1) < 0.005, 'Brutto von Hand: 5 Urlaubstage weniger ändern die Kosten je Kopf um unter 0,5 % (' + (k5.kosten / k4.kosten - 1) + ')'); }

// ── Einsatzstunden: Brutto = Stunden ÷ produktive Stunden je Kopf ──
{ const P = basis(); Object.assign(P.personal[0], { bedarf: 'stunden', stunden: { 2028: 8000, 2029: 8000, 2030: 4000 } }); delete P.personal[0].fteNetto;
  const R = K.rechne(P), x = zeile(R);
  ok(!R.gesperrt && x.bedarf === 'stunden', 'Einsatzstunden: rechnet ohne FTE');
  J.forEach((j) => { const z = x.jahre[j]; near(z.fteBrutto * z.prodStunden * R.monate[j] / 12, P.personal[0].stunden[j], 'Einsatzstunden ' + j + ': Brutto-FTE × produktive Stunden × Monate/12 = Stunden', 1e-9);
    near(z.kosten, z.agLohnStunde * P.personal[0].stunden[j], 'Einsatzstunden ' + j + ': Kosten = AG-Lohn × Stunden', 1e-9); }); }

// ── Übernahme mit Arbeitszeit aus dem Prozesszeitentool: Kalender je Zeile ──
const az = (soll, anw, zr) => ({ soll: soll, anwesenheit: anw, stundenTag: 7.5, werktage: 261, tageWoche: 5, urlaub: 30, krank: 12, schulung: 0, freistellung: 0, feiertage: 8, pauschal: 0, sollZeitraum: zr ? zr * soll / anw : soll, anwesenheitZeitraum: zr || anw });
const pzt = () => { const P = basis(); Object.assign(P.personal[0], { pzt: 'f1|MO-FR 2', quelleFte: 'prozesszeitentool', fteBrutto: { 2028: 5, 2029: 5, 2030: 5 },
  arbeitszeit: { 2028: az(1957.5, 1582.5), 2029: az(1957.5, 1552.5), 2030: az(1950, 1545, 1545 * 0.5) } }); return P; };
{ const P = pzt(), R = K.rechne(P), x = zeile(R), z = x.jahre[j0];
  ok(x.bedarf === 'pzt' && z.kalender === 'prozesszeitentool' && z.prodStunden === 1582.5, 'Übernahme: produktive Stunden je Kopf aus der Übergabe (1.582,5 h)');
  near(z.quoteAbwesenheit, (1957.5 - 1582.5) / 1582.5, 'Übernahme: bezahlte Abwesenheit = (Soll − Anwesenheit) ÷ Anwesenheit');
  near(z.produktivlohn * z.prodStunden, (z.grundlohn + z.schichtzuschlag + z.praemien) * 1957.5, 'Lohnausfallprinzip: bezahlt werden alle Sollstunden je Kopf', 1e-9);
  ok(R.kalender[j0].prodStunden !== 1582.5, 'der Kalender der Kalkulation bleibt für andere Funktionen unverändert');
  const P2 = kopie(P); P2.kalender.stundenTag = 9; P2.kalender.urlaub = 20;
  near(zeile(K.rechne(P2)).jahre[j0].kosten, z.kosten, 'Übernahme: Kalender der Kalkulation (Stunden je Tag, Urlaub) wirkt nicht auf die Funktion', 1e-12);
  ok(!R.hinweise.some((h) => /ohne Arbeitszeit/.test(h)), 'Übergabe mit Arbeitszeit: kein Hinweis');
  const P3 = kopie(P); delete P3.personal[0].arbeitszeit; const R3 = K.rechne(P3);
  ok(zeile(R3).jahre[j0].kalender === 'kalender' && R3.hinweise.some((h) => /Übergabe ohne Arbeitszeit je Kopf \(ältere Datei\): Lager/.test(h)), 'ältere Übergabe ohne Arbeitszeit: Kalender der Kalkulation, Hinweis');
  const P4 = kopie(P); P4.personal[0].bedarf = 'brutto'; ok(zeile(K.rechne(P4)).jahre[j0].kalender === 'kalender', 'Bedarf „brutto“ auf einer übernommenen Zeile: Kalender der Kalkulation');
  ok(zeile(K.rechne(P, { excel: true })).jahre[j0].kalender === 'kalender', 'Excel-Modus: Kalender der Kalkulation'); }

// ── R15 genau: Brutto-FTE × Anwesenheit im Zeitraum gegen die Abdeckungsstunden ──
{ const P = pzt(); P.personal[0].stunden = { 2028: 5 * 1582.5, 2029: 5 * 1552.5, 2030: 5 * 1545 * 0.5 };
  ok(!K.rechne(P).hinweise.some((h) => /decken die Abdeckungsstunden nicht/.test(h)), 'R15: Brutto-FTE decken die Abdeckungsstunden genau, auch im halben Jahr 2030');
  const P2 = kopie(P); P2.personal[0].stunden[2029] = 5 * 1552.5 * 1.02;
  ok(K.rechne(P2).hinweise.some((h) => /Lager: Die Brutto-FTE aus dem Prozesszeitentool decken die Abdeckungsstunden nicht \(2029/.test(h)), 'R15: 2 % Unterdeckung fällt mit der Arbeitszeit aus der Übergabe auf');
}

// ── Anlauf: auf die Übernahme nur mit Schalter ──
{ const P = pzt(); P.anlauf = { leistungsgrad: 0.8, monate: 3 };
  const x = zeile(K.rechne(P)); ok(x.ohneAnlauf && x.jahre[j0].anlaufFaktor === 1, 'Anlauf ohne Schalter: Faktor 1 auf der Übernahme');
  P.anlauf.auchPzt = true; ok(zeile(K.rechne(P)).jahre[j0].anlaufFaktor > 1, 'Anlauf mit „auch auf die Übernahme“: Faktor > 1');
  const Pb = basis(); Pb.anlauf = { leistungsgrad: 0.8, monate: 3 }; ok(zeile(K.rechne(Pb)).jahre[j0].anlaufFaktor > 1, 'Anlauf wirkt auf Funktionen ohne Übernahme wie bisher');
  // Mehrkosten nur aus Funktionen, auf die der Anlauf wirkt
  const Pn = pzt(); Pn.anlauf = { leistungsgrad: 0.8, monate: 3 };
  const Pm = kopie(Pn), f3 = kopie(A.projekt().personal[1]); Object.assign(f3, { bedarf: 'brutto', fteBrutto: { 2028: 3 } }); Pm.personal.push(f3);
  const Ro = K.rechne(Pn), Rm = K.rechne(Pm), zm = Rm.personal[1];
  ok(Ro.anlauf.aktiv && Ro.anlauf.mehrkostenSumme === 0, 'Anlauf ohne Schalter: keine Mehrkosten aus der Übernahme');
  ok(zm.kosten[j0] > 0 && Math.abs(Rm.anlauf.mehrkostenSumme - zm.kosten[j0] * (1 - 1 / zm.jahre[j0].anlaufFaktor)) < 1e-6, 'Anlauf gemischt: Mehrkosten nur der Funktion von Hand'); }

// ── Gemischtes Projekt: Übernahme und Brutto von Hand nebeneinander ──
{ const P = pzt(), f2 = kopie(A.projekt().personal[1]); Object.assign(f2, { bedarf: 'brutto', fteBrutto: { 2028: 3 } }); P.personal.push(f2);
  const R = K.rechne(P); ok(!R.gesperrt && R.personal.map((x) => x.bedarf).join() === 'pzt,brutto' && R.personal[1].jahre[j0].kalender === 'kalender', 'gemischt: Lager aus dem Prozesszeitentool, Stapler mit Brutto-FTE von Hand'); }

// ── Prüfung: der gewählte Weg braucht seinen Wert ──
{ const P = basis(); Object.assign(P.personal[0], { bedarf: 'brutto' });
  ok(K.rechne(P).fehler.some((f) => /Lager: Brutto-FTE fehlen/.test(f)), 'Bedarf „brutto“ ohne Brutto-FTE: Fehler');
  const P2 = basis(); Object.assign(P2.personal[0], { bedarf: 'stunden' });
  ok(K.rechne(P2).fehler.some((f) => /Lager: Einsatzstunden fehlen/.test(f)), 'Bedarf „stunden“ ohne Einsatzstunden: Fehler');
  const P3 = basis(); P3.personal[0].bedarf = 'irgendwas';
  ok(K.rechne(P3).fehler.some((f) => /Lager: Bedarf „irgendwas“ unbekannt/.test(f)), 'unbekannter Bedarf: Fehler'); }

console.log(fails ? fails + ' von ' + n + ' Prüfungen fehlgeschlagen' : 'Bedarf je Funktion: alle ' + n + ' Prüfungen bestanden');
process.exit(fails ? 1 : 0);
