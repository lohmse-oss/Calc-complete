/* Fuzz der Übernahme: verfälschte Übergaben des Prozesszeitentools und des Lagerplaners (Listen ohne Liste, Einträge null,
 * Texte als Zahl, Zahlen als Text, NaN, Prototyp-Schlüssel, HTML, Formeln) in Fall A und Fall C.
 *   node test/uebergabe-fuzz-test.js [Anzahl] [Startwert]
 * Geprüft wird: die Übernahme wirft nie; ein ungesperrtes Ergebnis hat keine Zahl NaN oder unendlich; das Ergebnis ist als JSON
 * speicherbar. Lohngruppen werden für alle Funktionen vorgegeben, damit der Kern rechnet und nicht wegen fehlender Lohngruppe sperrt. */
const R = require('path').join(__dirname, '..') + '/';
const K = require(R + 'src/kalk-kern.js'), SC = require(R + 'src/schema.js'), UE = require(R + 'src/uebernahme.js');
const N = +process.argv[2] || 1000; let seed = +process.argv[3] || 4711;
const z = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const wahl = (L) => L[Math.floor(z() * L.length)], kopie = (x) => JSON.parse(JSON.stringify(x));
const PZT = require(R + 'test/daten/pzt-uebergabe-beispiel.json'), LP = require(R + 'test/daten/lp-uebergabe-beispiel.json');
// Übergabe ohne Tarif (Formatversion 2): jede zweite Übergabe des Prozesszeitentools, mit Zuschlagswerk, damit die Zeitstruktur gerechnet wird
const PZT2 = require(R + 'test/daten/pzt-uebergabe-beispiel-v2.json'), WERK = require(R + 'src/pzt/abdeckung.js').ZUSCHLAGSWERKE['DE-IGBAU'];
// Übergabe mit Geräten (Prozesszeitentool 3): jede vierte Übergabe, damit auch der Block geraete verfälscht wird
const PZTG = require(R + 'test/daten/pzt-uebergabe-beispiel-geraete.json');
PZTG.fahrten = [{ id: 'f1', name: 'Werk 2', preisbaustein: 'pb-we', fahrten: { 2027: 2500, 2028: 2600 }, kilometer: { 2027: 75000, 2028: 78000 } }];   // Fahrtenrechner (Nr. 90)
const BASIS = [require(R + 'test/fall-a.js').projekt(), require(R + 'test/daten/fall-c-projekt.json')];
function knoten(o, p, aus) { aus.push({ p, v: o }); if (o && typeof o === 'object') Object.keys(o).forEach((k) => knoten(o[k], p.concat(k), aus)); return aus; }
function setze(o, p, v) { if (!p.length) return v; let x = o; for (let i = 0; i < p.length - 1; i++) x = x[p[i]]; if (v === '__weg') { Array.isArray(x) ? x.splice(p[p.length - 1], 1) : delete x[p[p.length - 1]]; } else x[p[p.length - 1]] = v; return o; }
const WERTE = [null, undefined, '__weg', 0, -1, -1e9, 1e12, NaN, '12', '1.000,5', '', 'x', true, [], {}, [null], { 2027: 'a' }, '<img src=x onerror=alert(1)>', '=HYPERLINK("x")', '__proto__', 'constructor', 2.5, 1e-12];
function mutiere(U) { const n = 1 + Math.floor(z() * 5), was = []; for (let i = 0; i < n; i++) { const L = knoten(U, [], []).filter((k) => k.p.length); if (!L.length) break; const k = wahl(L); const v = wahl(WERTE); try { U = setze(U, k.p, v === undefined ? undefined : kopie(v === '__weg' ? '__weg' : v)); } catch (e) { continue; } was.push(k.p.join('.') + '=' + JSON.stringify(v)); } return { U, was }; }
function nanSuche(o, p, aus) { if (typeof o === 'number' && !isFinite(o)) aus.push(p); else if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (aus.length > 3) break; nanSuche(o[k], p + '.' + k, aus); } return aus; }
const fehler = {}; let st = { laeufe: 0, gerechnet: 0, gesperrt: 0 };
for (let i = 0; i < N; i++) {
  const lp = z() < 0.5, v2 = !lp && i % 2 === 1, basis = v2 ? Object.assign(kopie(wahl(BASIS)), { zuschlagswerk: kopie(WERK) }) : wahl(BASIS); const { U, was } = mutiere(kopie(lp ? LP : v2 ? (i % 4 === 3 ? PZTG : PZT2) : PZT));
  st.laeufe++;
  let r;
  try { r = lp ? UE.uebernimmLager(kopie(basis), U, {}) : UE.uebernimm(kopie(basis), U, { lohngruppen: new Proxy({}, { get: (t, k) => (typeof k === 'string' ? +Object.keys(basis.lohn.tarif)[0] : undefined) }) }); }
  catch (e) { const key = (lp ? 'LP ' : 'PZT ') + e.message; (fehler[key] = fehler[key] || []).push(was.join(' | ')); continue; }
  try {
    const sch = SC.pruefe ? SC.pruefe(r.projekt) : null;
    const E = K.rechne(r.projekt);
    if (E.gesperrt || (E.fehler && E.fehler.length)) st.gesperrt++; else { st.gerechnet++; const nn = nanSuche(E, 'E', []); if (nn.length) { const key = (lp ? 'LP' : 'PZT') + ' NaN ' + nn[0].replace(/\.\d+/g, '.#'); (fehler[key] = fehler[key] || []).push(was.join(' | ')); } }
    JSON.stringify(r);
  } catch (e) { const key = (lp ? 'LP ' : 'PZT ') + 'Kern/Schema: ' + e.message; (fehler[key] = fehler[key] || []).push(was.join(' | ')); }
}
console.log('Übergabe-Fuzz: ' + st.laeufe + ' Läufe (Startwert ' + (+process.argv[3] || 4711) + '), ' + st.gerechnet + ' gerechnet, ' + st.gesperrt + ' gesperrt');
for (const [k, v] of Object.entries(fehler)) console.log('FEHLER ' + v.length + '× ' + k + '\n   z. B. ' + v.slice(0, 2).join('\n   z. B. '));
if (!Object.keys(fehler).length) console.log('Übergabe-Fuzz: keine Ausnahme, kein NaN'); else process.exit(1);
