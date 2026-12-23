/* Vorläufige Planungsannahmen (GOV-E02, ENTSCHEIDUNGEN Nr. 69): Startwerte, die das Werkzeug vorgibt und die niemand bestätigt hat.
 * Ein Startwert gilt als Annahme, solange der wirksame Wert der Vorgabe entspricht und keine Bestätigung für diesen Wert vorliegt. Ein eigener
 * Wert ist eine Eingabe und braucht keine Bestätigung. Browser: window.PZKALKAN, Node: require.
 *
 *   liste(P)       alle wirksamen Startwerte: [{ id, label, wert, vorgabe, typ, feld, herkunft, eigen, offen, bestaetigung }]
 *   offene(P)      nur die nicht bestätigten
 */
(function (root) {
  'use strict';
  var K = root.PZKALK || (typeof require !== 'undefined' ? require('./kalk-kern.js') : null);
  function gesetzt(v) { return v !== undefined && v !== null; }
  function wertAn(P, pfad) { var x = P; pfad.split('.').forEach(function (k) { x = gesetzt(x) ? x[k] : undefined; }); return x; }
  // Ein Wert je Jahr zählt als Vorgabe, wenn alle Jahre ihr entsprechen
  function einWert(v) { if (v === null || typeof v !== 'object') return v; var a = Object.keys(v).map(function (k) { return v[k]; }); return a.length && a.every(function (x) { return x === a[0]; }) ? a[0] : (a.length ? NaN : undefined); }
  function mitPersonal(P) { return (P.personal || []).length + (P.overhead || []).length > 0; }
  function mitSpitze(P) { return (P.preise || []).some(function (p) { return Array.isArray(p.saison); }) && spitzenArten(P).indexOf('ueberstunden') >= 0; }
  function spitzenArten(P) { var S = P.spitze || {}, L = S.lohngruppen || {}; return [S.art].concat(Object.keys(L).map(function (k) { return (L[k] || {}).art; })); }
  function mitRegie(P) { return (P.preise || []).some(function (p) { return p.geraet; }); }
  var STARTWERTE = [
    { id: 'krankheit', label: 'Krankheit', feld: 'kalender.krankheit', typ: 'tage', vorgabe: K.KRANK_VORGABE, herkunft: 'Krankenkassenberichte 2025, Krankenstand rund 5 %', wenn: mitPersonal },
    { id: 'urlaub', label: 'Urlaub', feld: 'kalender.urlaub', typ: 'tage', vorgabe: 30, herkunft: 'üblicher Tarifurlaub in Deutschland', wenn: mitPersonal },
    { id: 'inflation', label: 'Inflation', feld: 'kalender.inflation', typ: 'pct', vorgabe: 0.02, nurGesetzt: true, herkunft: 'Zielwert der Europäischen Zentralbank', wenn: function (P) { return (P.positionen || []).some(function (p) { return p.inflation; }); } },
    { id: 'anlaufGrad', label: 'Leistungsgrad zum Start', feld: 'anlauf.leistungsgrad', typ: 'pct', vorgabe: K.ANLAUF_VORGABE.leistungsgrad, nurGesetzt: true, herkunft: 'Vorgabe des Werkzeugs (Nr. 33)', wenn: mitPersonal },
    { id: 'anlaufMonate', label: 'Dauer des Anlaufs', feld: 'anlauf.monate', typ: 'monate', vorgabe: K.ANLAUF_VORGABE.monate, nurGesetzt: true, herkunft: 'Vorgabe des Werkzeugs (Nr. 33)', wenn: mitPersonal },
    { id: 'spitzeZuschlag', label: 'Überstundenzuschlag', feld: 'spitze.zuschlag', typ: 'pct', vorgabe: K.SPITZE_VORGABE.zuschlag, herkunft: 'übliche tarifliche Größe, Tarifvertrag prüfen', wenn: mitSpitze },
    { id: 'spitzeGrenze', label: 'Grenze für Überstunden', typ: 'pct', vorgabe: K.SPITZE_VORGABE.grenzeUeberstunden, herkunft: 'Vorgabe des Werkzeugs (Nr. 32)', wenn: mitSpitze },
    { id: 'ffzAuslastung', label: 'Auslastung der Geräte im Regiesatz', feld: 'abruf.ffzAuslastung', typ: 'pct', vorgabe: 0.4, herkunft: 'Kalkulationsmappe V6.1', wenn: mitRegie },
    { id: 'ffzBetriebskosten', label: 'Betriebskosten im Regiesatz', feld: 'abruf.ffzBetriebskosten', typ: 'pct', vorgabe: 0.2, herkunft: 'Kalkulationsmappe V6.1', wenn: mitRegie }
  ];
  function liste(P) {
    if (!P) return [];
    var A = P.annahmen || {};
    return STARTWERTE.filter(function (s) { return s.wenn(P) && !(s.nurGesetzt && !gesetzt(wertAn(P, s.feld))); }).map(function (s) {
      var v = s.feld ? einWert(wertAn(P, s.feld)) : undefined, wert = gesetzt(v) ? v : s.vorgabe, eigen = wert !== s.vorgabe, b = A[s.id];
      return { id: s.id, label: s.label, feld: s.feld, typ: s.typ, vorgabe: s.vorgabe, herkunft: s.herkunft, wert: wert, eigen: eigen, offen: !eigen && !(b && b.von && b.wert === wert), bestaetigung: !eigen && b && b.wert === wert ? b : null };
    });
  }
  function offene(P) { return liste(P).filter(function (a) { return a.offen; }); }
  var API = { liste: liste, offene: offene, STARTWERTE: STARTWERTE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKAN = API;
})(typeof window !== 'undefined' ? window : this);
