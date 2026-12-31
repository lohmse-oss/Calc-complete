/* Import von Preisbausteinen und Mengen aus Excel oder CSV (Gestaltungsrichtlinie Massenimport, ENTSCHEIDUNGEN Nr. 44).
 * Muster: Artikellisten-Import des Lagerplaners. Einfügen aus der Zwischenablage oder CSV-Datei; Spalten werden an den Überschriften
 * erkannt und lassen sich im Dialog zuordnen; die Vorschau nennt jede Fehlerzeile; Ergänzen oder Ersetzen; ein Rückgängig-Schritt.
 * Reine Funktionen ohne Oberfläche; Browser: window.PZKALKTI, Node: require.
 *
 *   leseTabelle(text)               → { zeilen: [[Zelle]], trenner }      Tabulator, Semikolon oder Komma; Anführungszeichen
 *   FELDER                          Zielfelder [{ id, text, pflicht }] ohne die Mengenspalten
 *   erkenneSpalten(kopf, jahre)     → { felder: { Feld: Spaltenindex }, jahre: { Spaltenindex: Jahr } }
 *                                   Jahre: Überschrift mit vierstelliger Jahreszahl (z. B. „2028“, „Menge 2028“) oder „Jahr 1“ … „Jahr n“
 *                                   (relativ zum Projektbeginn); jahre ist die Jahresliste des Projekts
 *   leseZahl(t)                     deutsches und englisches Zahlenformat („1.234,5“, „1,234.5“, „1234,5“) → Zahl oder NaN
 *   erkenneArt(t)                   „Stück“, „Std“, „Monat“, „pauschal“ … → Abrechnungsart des Kerns oder null
 *   auswerten(T, zuordnung, P)      → { bausteine: [{ zeile, id?, name, art?, einheit?, status?, pcf?, mengen }], fehler: [{ zeile, text }],
 *                                       hinweise: [Text], jahre: [Jahr] }       T = leseTabelle(…); erste Zeile ist die Überschrift
 *   anwenden(P, A, modus)           modus 'ergaenzen': gleiche Kennung oder Bezeichnung → Felder und Mengen aktualisieren, sonst anhängen
 *                                   modus 'ersetzen': die Liste ersetzt alle Preisbausteine; gleichnamige behalten Kennung und übrige Felder
 *                                   → { neu, aktualisiert, entfernt: [Kennung] }   ändert P; entfernte Bausteine räumt der Aufrufer ab
 */
(function (root) {
  'use strict';
  var ARTEN = ['stueck', 'stunde', 'monat', 'jahr', 'einmal', 'aufwand'], STATUS = ['plan', 'abruf', 'unverbindlich'];
  var FELDER = [
    { id: 'name', text: 'Bezeichnung', pflicht: true },
    { id: 'id', text: 'Kennung' },
    { id: 'pcf', text: 'Kennung im PCF-Katalog' },
    { id: 'art', text: 'Abrechnungsart' },
    { id: 'einheit', text: 'Einheit' },
    { id: 'status', text: 'Mengenstatus' }
  ];
  // Überschriften je Feld (klein, ohne Satzzeichen); die erste passende Spalte gewinnt
  var KOPF = {
    name: /^(bezeichnung|preisbaustein|leistung|position|baustein|name|beschreibung|kostentr(ae|ä)ger)\b/,
    id: /^(kennung|id|nr|nummer|pos(itions)? ?nr|baustein ?nr|schl(ue|ü)ssel)\b/,
    pcf: /^(pcf|katalog)/,
    art: /^(abrechnung(sart)?|art|preisart|abrechnungseinheit)\b/,
    einheit: /^(einheit|me|mengeneinheit|bezugsgr(oe|ö)(ss|ß)e)\b/,
    status: /^(status|mengenstatus|verbindlichkeit)\b/
  };
  function norm(t) { return String(t == null ? '' : t).trim().toLowerCase().replace(/[._:()\-\/]+/g, ' ').replace(/\s+/g, ' ').trim(); }

  function leseTabelle(text) {
    text = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    var erste = text.split('\n').filter(function (z) { return z.trim(); })[0] || '';
    var zaehl = function (c) { return erste.split(c).length - 1; };
    var trenner = zaehl('\t') ? '\t' : zaehl(';') ? ';' : zaehl(',') ? ',' : '\t';
    var zeilen = [], z = [], f = '', q = false, offen = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
      if (c === '"' && f === '') q = true;
      else if (c === trenner) { z.push(f); f = ''; }
      else if (c === '\n') { z.push(f); zeilen.push(z); z = []; f = ''; }
      else f += c;
    }
    if (q) offen = true;
    if (f !== '' || z.length) { z.push(f); zeilen.push(z); }
    zeilen = zeilen.map(function (r) { return r.map(function (x) { return x.trim(); }); }).filter(function (r) { return r.some(function (x) { return x !== ''; }); });
    return offen ? { zeilen: zeilen, trenner: trenner, offen: true } : { zeilen: zeilen, trenner: trenner };
  }

  function jahrDerSpalte(t, jahre) {
    var m = /(?:^|\D)((?:19|20)\d\d)(?:\D|$)/.exec(t);
    if (m) return +m[1];
    m = /^(?:jahr|j|lj|vertragsjahr)\s*(\d{1,2})$/.exec(norm(t));
    if (m && jahre && jahre.length && +m[1] >= 1) return jahre[0] + (+m[1]) - 1;
    return null;
  }
  function erkenneSpalten(kopf, jahre) {
    var felder = {}, js = {};
    (kopf || []).forEach(function (t, i) {
      var j = jahrDerSpalte(String(t), jahre);
      if (j !== null && !/mindest/.test(norm(t))) { js[i] = j; return; }
      var n = norm(t);
      for (var k = 0; k < FELDER.length; k++) { var id = FELDER[k].id; if (felder[id] === undefined && KOPF[id].test(n)) { felder[id] = i; return; } }
    });
    return { felder: felder, jahre: js };
  }

  // Zwei Spalten für dasselbe Jahr: Es gilt die letzte, das muss dastehen
  function doppelteJahre(js) {
    var n = {}; Object.keys(js || {}).forEach(function (i) { n[js[i]] = (n[js[i]] || 0) + 1; });
    var l = Object.keys(n).filter(function (j) { return n[j] > 1; });
    return l.length ? ['Mehrere Mengenspalten für ' + l.join(', ') + ': Es gilt jeweils die letzte Spalte. Andere Spalten oben auf „nicht übernehmen“ stellen.'] : [];
  }
  function tabelleMeldungen(T, z, letzte, fehler, hinweise) {
    doppelteJahre(z.jahre).forEach(function (t) { hinweise.push(t); });
    if (T && T.offen) fehler.push({ zeile: letzte, text: 'Ein Anführungszeichen ist nicht geschlossen; die Zeilen danach fehlen' });
  }
  function leseZahl(t) {
    var s = String(t == null ? '' : t).replace(/[\s '€]/g, '');
    if (s === '' || s === '-' || s === '–') return NaN;
    var k = s.lastIndexOf(','), p = s.lastIndexOf('.');
    if (k >= 0 && p >= 0) s = k > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (k >= 0) s = /^-?\d{1,3}(,\d{3})+$/.test(s) && s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (p >= 0 && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');   // „0.500“ ist 0,5
    return /^-?\d+(\.\d+)?$/.test(s) ? +s : NaN;
  }

  var ART_WORT = [
    [/^(je |pro )?(st(ue|ü)ck|stk|st|pal|palette|position|pos|auftrag|vorgang|einheit|le)\b/, 'stueck'],
    [/^(je |pro )?(stunde|std|h|stunden)\b/, 'stunde'],
    [/^(je |pro )?(monat|mon|mtl|monatlich|monatspauschale)\b/, 'monat'],
    [/^(je |pro )?(jahr|jahrespauschale|j(ae|ä)hrlich|p a|pa)\b/, 'jahr'],
    [/^(einmal|einmalig|pauschal|pauschale|einmalpreis)\b/, 'einmal'],
    [/^(aufwand|nach aufwand|regie|abruf)\b/, 'aufwand']
  ];
  function erkenneArt(t) {
    var n = norm(t); if (!n) return null;
    if (ARTEN.indexOf(n) >= 0) return n;
    for (var i = 0; i < ART_WORT.length; i++) if (ART_WORT[i][0].test(n)) return ART_WORT[i][1];
    return null;
  }
  function erkenneStatus(t) {
    var n = norm(t); if (!n) return null;
    if (STATUS.indexOf(n) >= 0) return n;
    if (/^(plan|planmenge|fest|verbindlich)/.test(n)) return 'plan';
    if (/^(abruf|bedarf|auf abruf)/.test(n)) return 'abruf';
    if (/^(unverbindlich|indikativ|option)/.test(n)) return 'unverbindlich';
    return null;
  }

  function auswerten(T, zuordnung, P) {
    var zeilen = (T && T.zeilen) || [], fehler = [], hinweise = [], bausteine = [], z = zuordnung || { felder: {}, jahre: {} };
    var pjahre = projektJahre(P), jsp = Object.keys(z.jahre || {}).map(Number).sort(function (a, b) { return a - b; });
    var fremd = {};
    if (z.felder.name === undefined) { fehler.push({ zeile: 1, text: 'Keine Spalte „Bezeichnung“ zugeordnet' }); return { bausteine: [], fehler: fehler, hinweise: hinweise, jahre: [] }; }
    if (!jsp.length) hinweise.push('Keine Mengenspalte erkannt: Es werden nur Bezeichnung und Merkmale übernommen.');
    tabelleMeldungen(T, z, zeilen.length, fehler, hinweise);
    var gesehen = {};
    for (var r = 1; r < zeilen.length; r++) {
      var row = zeilen[r], nr = r + 1, zelle = function (i) { return i === undefined ? '' : (row[i] || '').trim(); };
      var name = zelle(z.felder.name);
      if (!name) { if (row.some(function (x) { return x; })) fehler.push({ zeile: nr, text: 'Bezeichnung fehlt' }); continue; }
      var b = { zeile: nr, name: name, mengen: {} }, falsch = [];
      var id = zelle(z.felder.id); if (id) b.id = id;
      var pcf = zelle(z.felder.pcf); if (pcf) b.pcf = pcf;
      var einheit = zelle(z.felder.einheit); if (einheit) b.einheit = einheit;
      var at = zelle(z.felder.art);
      if (at) { var a = erkenneArt(at); if (a) b.art = a; else if (!einheit && z.felder.einheit === undefined) { b.einheit = at; b.art = 'stueck'; } else falsch.push('Abrechnungsart „' + at + '“ unbekannt'); }
      else if (einheit) { var a2 = erkenneArt(einheit); if (a2 && a2 !== 'stueck') b.art = a2; }
      var st = zelle(z.felder.status);
      if (st) { var s = erkenneStatus(st); if (s) b.status = s; else falsch.push('Mengenstatus „' + st + '“ unbekannt'); }
      jsp.forEach(function (i) {
        var t = zelle(i), j = z.jahre[i]; if (!t) return;
        var v = leseZahl(t);
        if (isNaN(v)) falsch.push('Menge ' + j + ' „' + t + '“ ist keine Zahl');
        else if (v < 0) falsch.push('Menge ' + j + ' ist negativ');
        else if (pjahre.length && pjahre.indexOf(j) < 0) fremd[j] = true;
        else b.mengen[j] = v;
      });
      if (falsch.length) { fehler.push({ zeile: nr, text: name + ': ' + falsch.join('; ') }); continue; }
      // Kennung und Bezeichnung je einmal: sonst legt Ergänzen zwei Zeilen still zu einem Baustein zusammen
      if (b.id && /^(__proto__|constructor|prototype)$/.test(b.id)) { fehler.push({ zeile: nr, text: name + ': Kennung „' + b.id + '“ ist reserviert' }); continue; }
      var sn = 'n|' + name.toLowerCase(), si = b.id ? 'i|' + b.id : null;
      if (gesehen[sn] || (si && gesehen[si])) { fehler.push({ zeile: nr, text: name + ': ' + (gesehen[sn] ? 'Bezeichnung' : 'Kennung ' + b.id) + ' doppelt (wie Zeile ' + (gesehen[sn] || gesehen[si]) + ')' }); continue; }
      gesehen[sn] = nr; if (si) gesehen[si] = nr;
      bausteine.push(b);
    }
    var fj = Object.keys(fremd);
    if (fj.length) hinweise.push('Mengen außerhalb der Laufzeit (' + (pjahre[0] || '') + '–' + (pjahre[pjahre.length - 1] || '') + ') nicht übernommen: ' + fj.join(', ') + '.');
    return { bausteine: bausteine, fehler: fehler, hinweise: hinweise, jahre: jsp.map(function (i) { return z.jahre[i]; }).filter(function (j, k, a) { return a.indexOf(j) === k; }) };
  }
  function projektJahre(P) {
    var zr = (P && P.zeitraum) || {}, a = parseInt(String(zr.sop || '').slice(0, 4), 10), e = parseInt(String(zr.eop || '').slice(0, 4), 10), out = [];
    if (a && e && e >= a && e - a < 30) for (var j = a; j <= e; j++) out.push(j);
    return out;
  }

  function finde(liste, b) {
    var i = -1;
    if (b.id) i = liste.findIndex(function (p) { return p.id === b.id; });
    if (i < 0) i = liste.findIndex(function (p) { return String(p.name || '').trim().toLowerCase() === b.name.toLowerCase(); });
    return i;
  }
  function neueId(liste) { var ids = liste.map(function (p) { return p.id; }), n = liste.length + 1; while (ids.indexOf('pb' + n) >= 0) n++; return 'pb' + n; }
  function uebertrage(p, b) {
    p.name = b.name;
    ['pcf', 'art', 'einheit', 'status'].forEach(function (f) { if (b[f] !== undefined) p[f] = b[f]; });
    if (Object.keys(b.mengen).length) { p.mengen = p.mengen || {}; Object.keys(b.mengen).forEach(function (j) { p.mengen[j] = b.mengen[j]; }); }
  }
  function anwenden(P, A, modus) {
    var alt = P.preise || [], neu = 0, akt = 0, ziel = modus === 'ersetzen' ? [] : alt.slice(), benutzt = {};
    (A.bausteine || []).forEach(function (b) {
      var i = finde(modus === 'ersetzen' ? alt : ziel, b), p;
      if (i >= 0) {
        p = modus === 'ersetzen' ? alt[i] : ziel[i];
        if (modus === 'ersetzen') { if (benutzt[p.id]) { p = null; } else { benutzt[p.id] = true; if (Object.keys(b.mengen).length) p.mengen = {}; ziel.push(p); } }
        if (p) { uebertrage(p, b); akt++; return; }
      }
      var id = b.id && !ziel.concat(alt).some(function (x) { return x.id === b.id; }) ? b.id : neueId(ziel.concat(alt));
      p = { id: id, name: b.name }; uebertrage(p, b);
      if (!Object.keys(p.mengen || {}).length) delete p.mengen;
      ziel.push(p); neu++;
    });
    var entfernt = modus === 'ersetzen' ? alt.filter(function (p) { return ziel.indexOf(p) < 0; }).map(function (p) { return p.id; }) : [];
    P.preise = ziel;
    return { neu: neu, aktualisiert: akt, entfernt: entfernt };
  }

  var API = { FELDER: FELDER, leseTabelle: leseTabelle, erkenneSpalten: erkenneSpalten, leseZahl: leseZahl, erkenneArt: erkenneArt, erkenneStatus: erkenneStatus, auswerten: auswerten, anwenden: anwenden };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKTI = API;
})(typeof window !== 'undefined' ? window : this);
