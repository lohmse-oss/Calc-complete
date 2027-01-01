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
 * Einheiten
 * - „8 h“ gilt, wenn das Feld Stunden erwartet. Eine Einheit, die nicht zum Feld passt, wird abgelehnt, nicht umgerechnet.
 * - „8 Stück“ gilt in jedem Mengenfeld.
 * - „8 %“ und „8 €“ werden abgelehnt, wenn das Feld eine Menge ist oder eine andere Einheit nennt. „+10 %“ bleibt der Bezug auf den
 *   bisherigen Wert, „200*50 %“ eine Rechnung.
 * Anzeige
 * - Der erste Klick in ein Feld markiert den Wert, der zweite setzt die Schreibmarke. Auch nach Tab ist der Wert markiert.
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
 *                                              opt.einheit: Beschriftung des Felds, darin steht die Einheit („in Stunden“)
 * umfeld(el)                                   Beschriftung eines Felds im Browser: aria-label, label, Spaltenkopf, Text daneben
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
    // „31.12.2028“ und „1.23.456“ sind keine Mengen: Zwischen zwei Punkten stehen immer drei Ziffern
    return ende >= 3 && t[0].length <= 3 && t.slice(1, -1).every(function (g) { return g.length === 3; }) ? 'tausender' : 'offen';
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
  // ---------- Einheiten: [Größe, Schreibweisen …]; Einheiten derselben Größe werden nie verwechselt
  var EINHEITEN = { h: ['zeit', 'h', 'std', 'stunde', 'stunden'], min: ['zeit', 'min', 'minute', 'minuten'], s: ['zeit', 's', 'sek', 'sec', 'sekunde', 'sekunden'],
    tag: ['dauer', 'tag', 'tage', 'tagen', 'at'], woche: ['dauer', 'woche', 'wochen'], monat: ['dauer', 'mon', 'monat', 'monate', 'monaten'], jahr: ['dauer', 'jahr', 'jahre', 'jahren'],
    m: ['weg', 'm', 'meter', 'metern'], cm: ['weg', 'cm'], mm: ['weg', 'mm'], km: ['weg', 'km'], m2: ['fläche', 'm²', 'm2', 'qm'], m3: ['raum', 'm³', 'm3', 'cbm'],
    kmh: ['tempo', 'km/h'], mmin: ['tempo', 'm/min'], ms: ['tempo', 'm/s'], kg: ['gewicht', 'kg'], t: ['gewicht', 't', 'tonnen'],
    stk: ['stück', 'stk', 'stck', 'stück', 'st'], fte: ['köpfe', 'fte'], ma: ['köpfe', 'ma', 'köpfe', 'pers', 'personen'] };
  var WORT = /[a-zäöüß]+[²³23]?(?:\/(?:h|min|s)(?![a-zäöüß]))?/gi;
  function einheitVon(wort) {
    var w = wort.length === 1 ? wort : wort.toLowerCase(), k;   // „m“ und „h“ nur klein: „MA M“ nennt keine Meter
    for (k in EINHEITEN) if (EINHEITEN[k].indexOf(w, 1) > 0) return k;
    return null;
  }
  // Einheiten in einer Beschriftung; was hinter „je“, „pro“ oder „/“ steht, ist der Bezug und nicht die Einheit
  function einheitenIn(text) {
    var t = String(text || '').replace(/(^|[^a-zäöüß])(je|pro)\s+[^\s,;:()]+/gi, '$1 '), L = [], m;
    WORT.lastIndex = 0;
    while ((m = WORT.exec(t))) { var k = t.charAt(m.index - 1) === '/' ? null : einheitVon(m[0]); if (k && L.indexOf(k) < 0) L.push(k); }
    return L;
  }
  function passt(k, L) { return L.indexOf(k) >= 0 && L.every(function (x) { return x === k || EINHEITEN[x][0] !== EINHEITEN[k][0]; }); }
  // „7,5 h + 0,5 h“ → „7,5+0,5“; { text } | { fehler }. Unbekannte Wörter bleiben stehen (Formel oder keine Zahl).
  function ohneEinheit(roh, beschriftung, menge) {
    var L = null, falsch = null, t = roh.replace(/([\d)])\s*([a-zäöüß]+[²³23]?(?:\/(?:h|min|s)(?![a-zäöüß]))?)\.?(?=\s*(?:[+\-−–*×·\/÷:)]|$))/gi, function (alles, z, wort) {
      var k = einheitVon(wort); if (!k) return alles;
      L = L || einheitenIn(beschriftung);
      if (!passt(k, L) && !(menge && k === 'stk')) falsch = falsch || wort;
      return z;
    });
    return falsch ? { fehler: '„' + roh + '“: Die Einheit „' + falsch + '“ passt nicht zu diesem Feld.' } : { text: t };
  }
  // „8 %“ oder „8 €“: Beschriftungen nennen diese Einheiten oft nur als Wort („Quote“, „Preis“). Abgelehnt wird
  // deshalb nur, wo das Feld erkennbar etwas anderes erwartet.
  var ZEICHEN = { '%': /%|prozent|quote|anteil|marge|zuschlag|satz|grad|rabatt|faktor|wirkung|verfügbarkeit|auslastung/i, '€': /€|eur|preis|lohn|gehalt|kosten|satz|betrag|miete|rate|wert|umsatz|budget|tarif|pauschale|zulage/i };
  function zeichenIn(roh) { return roh.indexOf('€') >= 0 ? '€' : /^[\d.,\s]+%$/.test(roh) ? '%' : ''; }   // „%“ in Rechnungen ist ein Rechenzeichen
  function falschesZeichen(roh, o) {
    var z = zeichenIn(roh), t = o.einheit, anders;
    if (!z || (z === '%' && o.prozent)) return null;
    if (o.menge) anders = !(z === '%' ? /%|prozent/i : /€|euro?(?![a-zäöüß])/i).test(t);
    else anders = !ZEICHEN[z].test(t) && (einheitenIn(t).length > 0 || ZEICHEN[z === '%' ? '€' : '%'].test(t));
    return anders ? { fehler: '„' + roh + '“: Die Einheit „' + z + '“ passt nicht zu diesem Feld.' } : null;
  }
  function feld(text, alt, o) {
    var roh = String(text === null || text === undefined ? '' : text).trim(), r, n;
    if (!roh) return { leer: true };
    if (o && o.einheit !== undefined && !/[a-zäöüß_]\d|[a-zäöüß]{2,}\s*\(/i.test(roh)) {
      r = falschesZeichen(roh, o) || ohneEinheit(roh, o.einheit, o.menge); if (r.fehler) return r;
      roh = r.text;
    }
    r = rechnen(roh, alt, o);
    if (r) return r.fehler ? r : { wert: r.wert, gerechnet: true };
    n = lesen(roh, o);
    if (n !== null) return { wert: n };
    if (o && o.menge && lesen(roh) !== null) return { fehler: '„' + roh + '“ ist nicht eindeutig: Dezimalstellen mit Komma, Punkte nur für Tausender (1.500).' };
    return { fehler: '„' + roh + '“ ist keine Zahl.' };
  }

  // ---------- Anzeige im Browser
  // Der Wert wechselt nur die Schreibweise: ohne Änderung steht beim Verlassen wieder derselbe Text, ein change-Ereignis entsteht nicht.
  function textOhneErklaerung(el) {
    if (!el) return '';
    if (el.nodeType === 3) return el.textContent;
    if (el.nodeType !== 1 || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.getAttribute('role') === 'tooltip') return '';
    return Array.prototype.map.call(el.childNodes, textOhneErklaerung).join(' ');
  }
  function spaltenkopf(el) {
    var td = el.closest('td, th'), tab = td && td.closest('table'), kopf = tab && tab.tHead && tab.tHead.rows[tab.tHead.rows.length - 1], x = 0, i, c;
    if (!kopf) return '';
    for (c = td.previousElementSibling; c; c = c.previousElementSibling) x += c.colSpan || 1;
    for (i = 0; i < kopf.cells.length; i++) { x -= kopf.cells[i].colSpan || 1; if (x < 0) return textOhneErklaerung(kopf.cells[i]); }
    return '';
  }
  function umfeld(el) {
    var T = [el.getAttribute('data-einheit') || '', el.getAttribute('aria-label') || '', spaltenkopf(el)], p = el.parentElement;
    Array.prototype.forEach.call(el.labels || [], function (l) { T.push(textOhneErklaerung(l)); });
    if (p && p.querySelectorAll('input, select').length === 1) T.push(textOhneErklaerung(p));
    return T.join(' ; ');
  }
  function markiere(el) { try { el.select(); } catch (e) { /* Feldart ohne Markierung */ } }
  // Im Feld stehen keine Tausenderpunkte; beim Verlassen ohne Änderung kommt die Anzeige zurück
  function feldOhnePunkte(el, mitMaus) {
    el._zahlText = null;
    if (!GRUPPIERT.test(el.value)) return;
    var roh = el.value.replace(/\./g, ''), ganz = el.selectionStart === 0 && el.selectionEnd === el.value.length;
    el._zahlText = el.value; el._zahlRoh = roh;
    if (el.defaultValue === el.value) el.defaultValue = roh;   // Werkzeuge erkennen „unverändert“ am Vorgabewert
    el.value = roh;
    if (ganz && !mitMaus) markiere(el);
  }
  function feldMitPunkten(el) {
    if (!el || !el._zahlText) return;
    if (el.defaultValue === el._zahlRoh) el.defaultValue = el._zahlText;
    if (el.value === el._zahlRoh) el.value = el._zahlText;
    el._zahlText = null;
  }
  function anzeige(fenster, auswahl) {
    var maus = null, frisch = null;   // frisch: Feld, das mit der Tastatur erreicht und noch nicht bearbeitet ist
    function istFeld(el) { return !!(el && el.matches && el.matches(auswahl) && !el.readOnly); }
    fenster.addEventListener('mousedown', function (e) {
      var el = e.target; maus = istFeld(el) && (el !== document.activeElement || el === frisch) ? el : null; frisch = null;
    }, true);
    fenster.addEventListener('keydown', function (e) { if (e.target === frisch) frisch = null; }, true);
    // Nur ein Klick ohne Ziehen markiert: Wer mit der Maus einen Teil auswählt, behält ihn. Nach der Tabulatortaste markiert auch der erste
    // Klick in das schon aktive Feld; sonst landet die neue Zahl mitten in der alten. Der nächste Klick setzt die Schreibmarke
    fenster.addEventListener('click', function (e) {
      var el = maus, wert = el && el.value; maus = null;
      if (!el || el !== e.target || el !== document.activeElement) return;
      if (el.selectionStart === el.selectionEnd) markiere(el);
      // Nach der Tabulatortaste ist schon alles markiert; der Browser hebt das erst nach dem Klick auf. Ist schon getippt, bleibt es dabei
      else if (el.selectionStart === 0 && el.selectionEnd === el.value.length) setTimeout(function () { if (el === document.activeElement && el.value === wert) markiere(el); }, 0);
    }, true);
    fenster.addEventListener('focusin', function (e) {
      var el = e.target; if (!istFeld(el)) return;
      frisch = maus === el ? null : el; feldOhnePunkte(el, maus === el);
    }, true);
    fenster.addEventListener('focusout', function (e) { feldMitPunkten(e.target); }, true);
  }

  var api = { lesen: lesen, rechnen: rechnen, feld: feld, umfeld: umfeld, anzeige: anzeige };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PZZAHL = api;
})(typeof window !== 'undefined' ? window : globalThis);
