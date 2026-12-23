/* Zahlenfelder: eine Leseregel und ein Rechner für alle Werkzeuge (deutsche Schreibweise).
 *
 * Lesen
 * - Das Komma trennt Dezimalstellen, Punkte trennen Tausender: „1.234,5“ = 1234,5; „30.000“ = 30000.
 * - Ohne Komma gilt ein einzelner Punkt außerhalb einer Dreiergruppe als Dezimalpunkt („1.5“, „0.500“), damit eingefügte Werte lesbar bleiben.
 * - In Mengenfeldern (menge) ist das nie so gemeint: „30.0000“ (30.000 mit angehängter 0) ist 300000. Bleibt offen, was gemeint ist
 *   („1.5“, „30.00“), nennt das Feld den Fehler, statt still einen falschen Wert zu nehmen.
 * Rechnen
 * - „12*250“, „12:4“, „(3+4)*2“, auch mit × · ÷ / und führendem „=“.
 * - „+10 %“, „-5 %“, „*1,1“, „/2“, „:2“ beziehen sich auf den bisherigen Wert. „-5“ bleibt eine negative Zahl.
 * - „=“ mit Namen darin ist eine Formel des Prozesszeitentools und keine Rechnung (Ergebnis null).
 * Anzeige
 * - Im Feld mit der Schreibmarke stehen keine Tausenderpunkte (anzeige): Anhängen und Löschen von Ziffern verschiebt sonst die Gruppen.
 *
 * Dieselbe Datei liegt in mehreren Repositorys und bleibt gleich: Prozessplaner src/zahl.js (Vorlage), Calc-complete src/pzt/zahl.js,
 * Leitstand src/js/02-zahl.js, vorgesehen für Lagerplaner src/js/.
 *
 * lesen(text, { menge })                       Zahl | null (leer oder keine Zahl)
 * rechnen(text, alt, { menge, prozent, relativ })  { wert, bezug? } | { fehler } | null (keine Rechnung)
 *                                              prozent: Feld in Prozent, „%“ in der Rechnung ist nur die Einheit
 *                                              relativ: false = „+10 %“ gilt nicht als Bezug auf den bisherigen Wert
 * feld(text, alt, opt)                         { leer } | { wert, gerechnet? } | { fehler }   Lesen und Rechnen in einem Schritt
 * anzeige(fenster, auswahl)                    Tausenderpunkte beim Betreten des Felds ausblenden, beim Verlassen wieder zeigen
 */
(function (root) {
  'use strict';
  var GRUPPEN = /^[-+]?[1-9]\d{0,2}(\.\d{3})+$/, GRUPPIERT = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/, ZAHL = /^[-+]?(\d+\.?\d*|\.\d+)$/;

  function sauber(t) { return String(t === null || t === undefined ? '' : t).replace(/[\s\u00a0\u202f€]/g, '').replace(/[−–]/g, '-'); }
  // Ein Punkt in einem Mengenfeld ohne Komma: 'tausender' | 'dezimal' | 'offen'
  function punktInMenge(s) {
    var t = s.replace(/^[-+]/, '').split('.'), ende = t[t.length - 1].length;
    if (t.length === 2 && (/^0*$/.test(t[0]) || t[0].length > 3)) return 'dezimal';   // „0.5“, „1250000.5“
    return ende >= 3 ? 'tausender' : 'offen';
  }
  function ohnePunkte(s, menge) {
    if (s.indexOf(',') >= 0) return s.lastIndexOf('.') > s.indexOf(',') ? null : s.replace(/\./g, '').replace(',', '.');
    if (s.indexOf('.') < 0) return s;
    if (GRUPPEN.test(s)) return s.replace(/\./g, '');
    if (!menge) return s;
    var art = punktInMenge(s);
    return art === 'offen' ? null : art === 'tausender' ? s.replace(/\./g, '') : s;
  }
  function lesen(text, o) {
    var s = ohnePunkte(sauber(text).replace(/%/g, ''), !!(o && o.menge));
    if (s === null || !ZAHL.test(s)) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  // ---------- Rechnen
  function rund(v) { return Math.round(v * 1e6) / 1e6; }
  var NULL = 'Teilen durch null geht nicht.';
  // Kleiner Zerteiler für + − * / und Klammern; z = { t: Text, i: Stelle, fehler, o }
  // In Prozentfeldern steht „%“ für die Einheit des Felds: „6 %+2 %“ = 8, „50 %*20 %“ = 10 (z.p: das letzte Glied trug ein %).
  function prozentNach(z, v) { z.p = z.t.charAt(z.i) === '%'; if (!z.p) return v; z.i++; return z.o.prozent ? v : v / 100; }
  function klammer(z) {
    z.i++; var v = summe(z);
    if (z.t.charAt(z.i) !== ')') { z.fehler = z.fehler || true; return 0; }
    z.i++; return prozentNach(z, v);
  }
  function glied(z) {
    var c = z.t.charAt(z.i);
    if (c === '(') return klammer(z);
    if (c === '-') { z.i++; return -glied(z); }
    if (c === '+') { z.i++; return glied(z); }
    var m = /^[\d.,]+/.exec(z.t.slice(z.i)), n = m ? lesen(m[0], z.o) : null;
    if (n === null) { z.fehler = z.fehler || true; return 0; }
    z.i += m[0].length; return prozentNach(z, n);
  }
  function produkt(z) {
    var v = glied(z), p = z.p, c, f;
    while (!z.fehler && ((c = z.t.charAt(z.i)) === '*' || c === '/')) {
      z.i++; var w = glied(z);
      if (c === '/' && !w && !z.fehler) z.fehler = NULL;
      f = z.o.prozent && p && z.p ? 100 : 1; p = p || z.p;
      v = c === '*' ? v * w / f : v / w * f;
    }
    return v;
  }
  function summe(z) {
    var v = produkt(z), c;
    while (!z.fehler && ((c = z.t.charAt(z.i)) === '+' || c === '-')) { z.i++; var w = produkt(z); v = c === '+' ? v + w : v - w; }
    return v;
  }
  function ausdruck(t, o) {
    var z = { t: t, i: 0, fehler: null, o: o }, v = summe(z);
    if (z.fehler || z.i < t.length || !isFinite(v)) return { fehler: z.fehler === NULL ? NULL : null };
    return { wert: v };
  }
  // „+10 %“ und „*1,1“: Bezug auf den bisherigen Wert; null, wenn der Text kein Bezug ist
  function bezogen(t, a, o, texte) {
    var m = o.relativ === false ? null : /^([+-])([\d.,]+)%$/.exec(t), r, faktor;
    if (m) { var p = lesen(m[2]); if (p === null) return { fehler: texte.keine }; faktor = 1 + (m[1] === '-' ? -p : p) / 100; }
    else if (/^[*/]/.test(t)) {
      r = ausdruck(t.slice(1), { prozent: false }); if (r.fehler !== undefined) return { fehler: r.fehler || texte.keine };
      if (t.charAt(0) === '/' && r.wert === 0) return { fehler: NULL };
      faktor = t.charAt(0) === '*' ? r.wert : 1 / r.wert;
    } else return null;
    return a === null ? { fehler: texte.ohne } : { wert: rund(a * faktor), bezug: true };
  }
  function rechnen(text, alt, o) {
    o = o || {};
    var roh = String(text === null || text === undefined ? '' : text).trim(), t = sauber(roh).replace(/[×·]/g, '*').replace(/[÷:]/g, '/'), gleich = t.charAt(0) === '=';
    if (gleich) { t = t.slice(1); if (!/^[\d.,+\-*/()%]+$/.test(t) || !/\d/.test(t)) return null; }
    if (!t) return null;
    var texte = { keine: '„' + roh + '“ lässt sich nicht rechnen.', ohne: 'Hier steht noch kein Wert, auf den sich „' + roh + '“ beziehen kann.' };
    var b = gleich ? null : bezogen(t, typeof alt === 'number' && isFinite(alt) ? alt : null, o, texte);
    if (b) return b;
    if (!gleich && !/[\d)%][+\-*/]|[()]/.test(t)) return null;
    var r = ausdruck(t, o);
    return r.fehler !== undefined ? { fehler: r.fehler || texte.keine } : { wert: rund(r.wert) };
  }
  function feld(text, alt, o) {
    var roh = String(text === null || text === undefined ? '' : text).trim(), r, n;
    if (!roh) return { leer: true };
    r = rechnen(roh, alt, o);
    if (r) return r.fehler ? r : { wert: r.wert, gerechnet: true };
    n = lesen(roh, o);
    if (n !== null) return { wert: n };
    if (o && o.menge && lesen(roh) !== null) return { fehler: '„' + roh + '“ ist nicht eindeutig: Dezimalstellen mit Komma, Punkte nur für Tausender (1.500).' };
    return { fehler: '„' + roh + '“ ist keine Zahl.' };
  }

  // ---------- Anzeige im Browser
  // Der Wert wechselt nur die Schreibweise: ohne Änderung steht beim Verlassen wieder derselbe Text, ein change-Ereignis entsteht nicht.
  function anzeige(fenster, auswahl) {
    fenster.addEventListener('focusin', function (e) {
      var el = e.target; if (!el || !el.matches || !el.matches(auswahl) || el.readOnly) return;
      el._zahlText = null;
      if (!GRUPPIERT.test(el.value)) return;
      var roh = el.value.replace(/\./g, '');
      el._zahlText = el.value; el._zahlRoh = roh;
      if (el.defaultValue === el.value) el.defaultValue = roh;   // Werkzeuge erkennen „unverändert“ am Vorgabewert
      el.value = roh;
    }, true);
    fenster.addEventListener('focusout', function (e) {
      var el = e.target; if (!el || !el._zahlText) return;
      if (el.defaultValue === el._zahlRoh) el.defaultValue = el._zahlText;
      if (el.value === el._zahlRoh) el.value = el._zahlText;
      el._zahlText = null;
    }, true);
  }

  var api = { lesen: lesen, rechnen: rechnen, feld: feld, anzeige: anzeige };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PZZAHL = api;
})(typeof window !== 'undefined' ? window : globalThis);
