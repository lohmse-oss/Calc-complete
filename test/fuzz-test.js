/* Fuzz-Test des Rechenkerns: zufällig veränderte, schemagültige Projekte aus den Referenzfällen A–D.
 *   node test/fuzz-test.js [Anzahl] [Startwert]
 * Je Durchlauf 1–6 Änderungen: Zahl im Wertebereich des Schemas (0, Grenze, Vielfaches, sehr groß, sehr klein),
 * Listeneintrag entfernen, Haken umlegen, optionales Feld löschen. Geprüft wird:
 *   - der Kern wirft nie, ein gesperrtes Ergebnis nennt Fehler
 *   - ohne Sperre: keine Zahl NaN oder unendlich im ganzen Ergebnis
 *   - Laufzeitumsatz = Σ Jahre, EBITA = Umsatz − Selbstkosten − Risiko − Umlagen, Marge = EBITA ÷ Umsatz,
 *     Walkaway ≤ Angebot, Überleitung nennt denselben Umsatz
 *   - rechne(P) verändert P nicht und ist wiederholbar (gleiches Ergebnis)
 *   - Risiko: Tornado und Kipppunkte werfen nicht, Kipppunkte treffen ihre Schwelle */
const K = require('../src/kalk-kern.js'), SC = require('../src/schema.js'), RS = require('../src/risiko.js');
const N = +process.argv[2] || 600, START = +process.argv[3] || 20261211;

let seed = START;
const zufall = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const wahl = (L) => L[Math.floor(zufall() * L.length)];
const kopie = (x) => JSON.parse(JSON.stringify(x));

const BASIS = [
  ['A', require('./fall-a.js').projekt()],
  ['A-Saison', (() => { const P = require('./fall-a.js').projekt(); P.anlauf = { leistungsgrad: 0.8, monate: 3 }; P.preise[0].saison = [0.8, 0.8, 0.9, 1, 1, 1, 1, 1, 1, 1.1, 1.2, 1.4]; P.preise[1].saison = [1.2, 1, 1, 1, 0.9, 0.9, 0.9, 1, 1, 1, 1.1, 1.3]; P.spitze = { stundensatz: 38, zuschlag: 0.25, lohngruppen: { 7: { art: 'ueberstunden' } } }; return P; })()],
  ['B', require('./fall-b.js').projekt()],
  ['C', require('./daten/fall-c-projekt.json')],
  ['D1', require('./fall-d.js').fall('D1').P],
  ['D2', require('./fall-d.js').fall('D2').P]
];

// alle Blätter mit Pfad
function blaetter(o, pfad, aus) {
  if (Array.isArray(o)) o.forEach((x, i) => blaetter(x, pfad.concat(i), aus));
  else if (o && typeof o === 'object') Object.keys(o).forEach((k) => blaetter(o[k], pfad.concat(k), aus));
  else aus.push({ pfad, wert: o });
  return aus;
}
function setze(o, pfad, v) { let x = o; for (let i = 0; i < pfad.length - 1; i++) { x = x[pfad[i]]; if (!x || typeof x !== 'object') return; } if (v === undefined) { if (Array.isArray(x)) x.splice(pfad[pfad.length - 1], 1); else delete x[pfad[pfad.length - 1]]; } else x[pfad[pfad.length - 1]] = v; }
function zahlNeu(alt, d) {
  const min = d && d.min !== undefined ? d.min : -Infinity, max = d && d.max !== undefined ? d.max : Infinity;
  let v = wahl([0, alt * 2, alt * 0.5, alt * 10, alt * (0.5 + zufall()), 1e-9, 1e7, min, max, Math.round(alt) + 1, -alt]);
  if (!isFinite(v)) v = alt;
  v = Math.min(max, Math.max(min, v));
  if (d && d.groesser !== undefined && !(v > d.groesser)) v = alt;
  if (d && d.typ === 'ganz') v = Math.round(v);
  return v;
}
function veraendere(P) {
  const L = blaetter(P, [], []), was = [];
  const k = 1 + Math.floor(zufall() * 6);
  for (let i = 0; i < k; i++) {
    const b = wahl(L), d = SC.feldAn(b.pfad), art = zufall();
    if (!d) continue;
    if (typeof b.wert === 'number' && art < 0.75) { const v = zahlNeu(b.wert, d); setze(P, b.pfad, v); was.push(b.pfad.join('.') + '=' + v); }
    else if (typeof b.wert === 'boolean') { setze(P, b.pfad, !b.wert); was.push(b.pfad.join('.') + '=' + !b.wert); }
    else if (art < 0.9 && b.pfad.some((x) => typeof x === 'number')) {
      // ganzen Listeneintrag entfernen (der innerste)
      let j = b.pfad.length - 1; while (j >= 0 && typeof b.pfad[j] !== 'number') j--;
      const p = b.pfad.slice(0, j + 1); try { setze(P, p, undefined); was.push('weg ' + p.join('.')); } catch (e) { /* schon weg */ }
    } else if (!d.pflicht) { try { setze(P, b.pfad, undefined); was.push('leer ' + b.pfad.join('.')); } catch (e) { /* */ } }
  }
  return was;
}

const befunde = [], stat = { laeufe: 0, gesperrt: 0, schemaFehler: 0, gerechnet: 0, risiko: 0 };
const nah = (a, b, tol) => Math.abs(a - b) <= tol;
function nichtEndlich(o, pfad, aus) {
  if (typeof o === 'number') { if (!isFinite(o)) aus.push(pfad); return aus; }
  if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (aus.length > 3) break; nichtEndlich(o[k], pfad + '.' + k, aus); }
  return aus;
}
function befund(fall, was, text) { if (befunde.length < 40) befunde.push(fall + ' [' + was.join(', ') + ']: ' + text); else befunde.length++; }

for (let n = 0; n < N; n++) {
  const [name, B] = wahl(BASIS), P = kopie(B), was = veraendere(P);
  stat.laeufe++;
  const sc = SC.pruefe(P); if (!sc.ok) stat.schemaFehler++;
  const vorher = JSON.stringify(P);
  let R;
  try { R = K.rechne(P); } catch (e) { befund(name, was, 'Kern wirft: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); continue; }
  if (JSON.stringify(P) !== vorher) befund(name, was, 'rechne verändert die Projektakte');
  if (R.gesperrt) { stat.gesperrt++; if (!R.fehler || !R.fehler.length) befund(name, was, 'gesperrt ohne Fehler'); continue; }
  if (!sc.ok) befund(name, was, 'Schemafehler, aber Kern rechnet: ' + sc.fehler[0]);
  stat.gerechnet++;
  const ne = nichtEndlich(R, 'R', []); if (ne.length) { befund(name, was, 'nicht endlich: ' + ne.join(', ')); continue; }
  const U = R.laufzeitumsatz.angebot, ue = R.ueberleitung, tol = 0.02 + 1e-9 * Math.abs(U);
  const sj = Object.values(R.laufzeitumsatz.jeJahr).reduce((a, b) => a + b, 0);
  if (!nah(sj, U, tol)) befund(name, was, 'Σ Jahre ' + sj + ' ≠ Laufzeitumsatz ' + U);
  if (!nah(ue.laufzeitumsatz, U, tol)) befund(name, was, 'Überleitung nennt anderen Umsatz');
  if (!nah(ue.ebita, U - ue.selbstkosten - ue.umlagen, tol)) befund(name, was, 'EBITA ≠ Umsatz − Selbstkosten − Umlagen (' + (ue.ebita - (U - ue.selbstkosten - ue.umlagen)) + ')');
  if (!nah(ue.grossProfit, ue.ebita + ue.hv + ue.bu, tol) || !nah(ue.grossProfit, U - ue.selbstkosten - ue.nl, tol)) befund(name, was, 'GP ≠ EBITA + HV + BU oder ≠ Umsatz − Selbstkosten − NL');
  if (Math.abs(U) > 1 && ue.marge !== null && !nah(ue.marge, ue.ebita / U, 1e-9)) befund(name, was, 'Marge ≠ EBITA ÷ Umsatz');
  if (R.laufzeitumsatz.walkaway > U + tol) befund(name, was, 'Walkaway ' + R.laufzeitumsatz.walkaway + ' > Angebot ' + U);
  if (JSON.stringify(K.rechne(P).laufzeitumsatz) !== JSON.stringify(R.laufzeitumsatz)) befund(name, was, 'zweite Rechnung anders');
  // Risiko in jedem 6. gerechneten Fall (teurer)
  if (stat.gerechnet % 6 === 0) {
    stat.risiko++;
    try {
      RS.tornado(P);
      const KP = RS.kipppunkte(P);
      if (!KP.gesperrt) {
        const B = RS.basis(P), ps = RS.parameter(P).params;
        KP.zeilen.forEach((z) => {
          const s = z.verlust; if (!s || s.wert === null || s.bereits) return;
          const L = RS.lauf(B, ps, ps.map((p) => (p.id === z.id ? s.wert : p.basis)), []);
          if (L && L.marge !== null && Math.abs(L.marge) > 1e-6) befund(name, was, 'Kipppunkt ' + z.id + ' trifft die Gewinnschwelle nicht (Marge ' + L.marge + ')');
        });
      }
    } catch (e) { befund(name, was, 'Risiko wirft: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
  }
}

console.log('Fuzz: ' + stat.laeufe + ' Läufe (Startwert ' + START + '), ' + stat.gerechnet + ' gerechnet, ' + stat.gesperrt + ' gesperrt, ' + stat.schemaFehler + ' mit Schemafehler, ' + stat.risiko + ' mit Risiko');
if (befunde.length) { console.log('BEFUNDE (' + befunde.length + '):\n  ' + befunde.filter(Boolean).join('\n  ')); process.exit(1); }
console.log('Fuzz: alle Invarianten gehalten');
