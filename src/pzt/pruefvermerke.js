/* Prüfvermerke: Warnungen und Hinweise einer Prüfung abhaken, mit Grund und Kürzel (ALLE-8). Gemeinsamer Baustein von Prozesszeitentool
 * und Kalkulationstool, ohne Oberfläche; Browser: window.PZVERMERKE, Node: require.
 * Ein Vermerk gilt für genau die Meldung, die dastand: Stufe, Text (mit seinen Zahlen) und Ort. Ändert sich ein Wert, lautet der Text
 * anders und die Meldung ist wieder offen. Kehrt der Wert zurück, gilt der Vermerk wieder. Fehler hakt das Werkzeug nicht ab.
 * Die Vermerke stehen im Projekt (Feld pruefvermerke) und gehen mit der Datei weiter.
 *
 * Meldung M = { stufe, text, ort }, Vermerk V = M + { grund, von, zeit }
 *   lies(liste)                       nur brauchbare Vermerke (Datei von außen)
 *   setze(liste, meldungen, grund, von, zeit)   neue Liste; je Meldung ein Vermerk, höchstens MAX, die ältesten entfallen
 *   loese(liste, meldung)             neue Liste ohne den Vermerk zu dieser Meldung
 *   teile(befunde, liste, meldungVon) → { offen: [befund], geprueft: [{ b: befund, v: Vermerk }] }; meldungVon(befund) → M oder null (nicht abhakbar)
 */
(function (root) {
  'use strict';
  var MAX = 500, GRUND = 200;
  function text(v) { return typeof v === 'string' ? v : ''; }
  function schluessel(m) { return JSON.stringify([text(m.stufe), text(m.text), text(m.ort)]); }
  function gueltig(v) { return !!v && typeof v === 'object' && text(v.text) !== '' && text(v.grund).trim() !== '' && isFinite(Date.parse(v.zeit)); }
  function lies(liste) { return (Array.isArray(liste) ? liste : []).filter(gueltig); }
  function setze(liste, meldungen, grund, von, zeit) {
    var neu = {}, z = (zeit || new Date()).toISOString();
    var dazu = meldungen.map(function (m) { neu[schluessel(m)] = 1; return { stufe: text(m.stufe), text: text(m.text), ort: text(m.ort), grund: text(grund).trim().slice(0, GRUND), von: text(von), zeit: z }; });
    return lies(liste).filter(function (v) { return !neu[schluessel(v)]; }).concat(dazu).slice(-MAX);
  }
  function loese(liste, meldung) { var k = schluessel(meldung); return lies(liste).filter(function (v) { return schluessel(v) !== k; }); }
  function teile(befunde, liste, meldungVon) {
    var M = Object.create(null), offen = [], geprueft = [];
    lies(liste).forEach(function (v) { M[schluessel(v)] = v; });
    befunde.forEach(function (b) { var m = meldungVon(b), v = m && M[schluessel(m)]; if (v) geprueft.push({ b: b, v: v }); else offen.push(b); });
    return { offen: offen, geprueft: geprueft };
  }
  var api = { MAX: MAX, lies: lies, setze: setze, loese: loese, teile: teile };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PZVERMERKE = api;
})(typeof window !== 'undefined' ? window : globalThis);
