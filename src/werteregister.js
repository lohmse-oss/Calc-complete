/* Zentrale Werte mit Nachweis und jährlicher Prüfung (ENTSCHEIDUNGEN Nr. 86). Reine Funktionen; das heutige Datum kommt vom Aufrufer.
 * Browser: window.PZKALKWR, Node: require.
 *
 *   P.werteregister  = { Pfad: { wert, quelle, stand, gueltigBis, von, datum } }   Nachweis zum Wert, der an diesem Tag galt
 *   P.wertVorschlaege = [{ id, pfad, wert, quelle, stand, gueltigBis, begruendung, herkunft, status, von, datum }]
 *
 *   liste(P, heute)          je gesetztem zentralen Wert der Zustand: gueltig, ohne, geaendert, faellig, abgelaufen
 *   auftrag(P, heute)        Auftrag für eine KI: nur allgemeine Größen, keine Werte, Namen oder Mengen des Projekts
 *   lies(P, text, id)        Antwort der KI prüfen → { vorschlaege, fehler }; nichts davon wirkt, bevor es jemand freigibt
 *   gibFrei(P, id, von, heute), lehneAb(P, id, von, heute), weiseNach(P, pfad, e)   ändern P
 */
(function (root) {
  'use strict';
  var SD = root.PZKALKSTAMM || (typeof require !== 'undefined' ? require('./stammdaten.js') : null);
  var MONATE = 12, ART = { satz: 'Anteil, z. B. 0.025 für 2,5 %', zahl: 'Zahl', jw: 'Anteil, z. B. 0.02 für 2 %' };
  // Öffentlich belegbare Größen; Sätze und Margen der Gesellschaft gehören nicht in eine Anfrage nach außen
  var OEFFENTLICH = ['lohn.steigerungStandard', 'lohn.steigerungOverhead', 'lohn.svAG', 'lohn.uvAG', 'kalender.krankheit', 'kalender.inflation', 'kapital.zins', 'kapital.gwgGrenze'];
  function zahl(v) { return typeof v === 'number' && isFinite(v); }
  function hole(P, pfad) { return pfad.split('.').reduce(function (a, k) { return a === undefined || a === null ? undefined : a[k]; }, P); }
  function setze(P, pfad, v) { var t = pfad.split('.'), a = P; t.slice(0, -1).forEach(function (k) { a = a[k] = a[k] && typeof a[k] === 'object' ? a[k] : {}; }); a[t[t.length - 1]] = v; }
  function gleich(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function leer(v) { return v === undefined || v === null || v === '' || (typeof v === 'object' && !Object.keys(v).length); }
  function feldVon(pfad) { return SD.FELDER.filter(function (f) { return f.pfad === pfad; })[0]; }
  function istDatum(t) { return /^\d{4}-\d{2}-\d{2}$/.test(String(t || '')) && !isNaN(Date.parse(t)); }
  function monateSeit(von, bis) { var a = String(von).split('-'), b = String(bis).split('-'); return (b[0] - a[0]) * 12 + (b[1] - a[1]) - (b[2] < a[2] ? 1 : 0); }

  function zustand(e, wert, heute) {
    if (!e || !e.von || !e.quelle) return 'ohne';
    if (!gleich(e.wert, wert)) return 'geaendert';
    if (e.gueltigBis && e.gueltigBis < heute) return 'abgelaufen';
    return monateSeit(e.datum, heute) >= MONATE ? 'faellig' : 'gueltig';
  }
  function liste(P, heute) {
    var W = P.werteregister || {};
    return SD.FELDER.filter(function (f) { return !leer(hole(P, f.pfad)); }).map(function (f) {
      var wert = hole(P, f.pfad), e = W[f.pfad];
      return { pfad: f.pfad, label: f.label, art: f.art, wert: wert, nachweis: e || null, zustand: zustand(e, wert, heute) };
    });
  }
  function weiseNach(P, pfad, e) {
    (P.werteregister = P.werteregister || {})[pfad] = { wert: JSON.parse(JSON.stringify(hole(P, pfad))), quelle: e.quelle, stand: e.stand || '', gueltigBis: e.gueltigBis || '', von: e.von, datum: e.datum };
  }

  function auftrag(P, heute) {
    var land = (P.kalender || {}).land || 'DE', start = String((P.zeitraum || {}).sop || heute).slice(0, 4);
    return ['Ermittle aktuelle, öffentlich belegbare Werte für eine Dienstleistungskalkulation in der Logistik.',
      'Land: ' + land + '. Stichtag: ' + heute + '. Verwendung ab ' + start + '.', '', 'Gesucht:']
      .concat(OEFFENTLICH.map(function (p) { var f = feldVon(p); return '- ' + p + ': ' + f.label + ' (' + ART[f.art] + ')'; }),
        ['', 'Regeln:', '- Nenne je Wert eine amtliche oder anerkannte Quelle mit Adresse und Stand.', '- Lass einen Wert weg, wenn du keine belastbare Quelle hast. Schätze nicht.',
          '- Antworte nur mit einer JSON-Liste in dieser Form:', '[{"pfad": "kalender.inflation", "wert": 0.0, "quelle": "Herausgeber, Titel, Adresse", "stand": "JJJJ-MM-TT", "gueltigBis": "JJJJ-MM-TT oder leer", "begruendung": "ein Satz"}]']).join('\n');
  }
  function jsonAus(text) {
    var a = String(text).indexOf('['), b = String(text).lastIndexOf(']');
    if (a < 0 || b < a) return null;
    try { return JSON.parse(String(text).slice(a, b + 1)); } catch (e) { return null; }
  }
  function mangel(x) {
    var f = x && feldVon(x.pfad);
    if (!f || f.art === 'objekt') return 'unbekannter Wert „' + (x && x.pfad) + '“';
    if (!zahl(x.wert) || x.wert < 0) return f.label + ': keine gültige Zahl';
    if (f.art !== 'zahl' && x.wert > 1) return f.label + ': ' + x.wert + ' ist kein Anteil (2,5 % = 0.025)';
    if (typeof x.quelle !== 'string' || !x.quelle.trim()) return f.label + ': Quelle fehlt';
    return istDatum(x.stand) ? null : f.label + ': Stand der Quelle fehlt';
  }
  function lies(P, text, id) {
    var L = jsonAus(text), aus = { vorschlaege: [], fehler: [] };
    if (!Array.isArray(L)) { aus.fehler.push('Keine JSON-Liste gefunden'); return aus; }
    L.forEach(function (x, i) {
      var m = mangel(x); if (m) { aus.fehler.push(m); return; }
      aus.vorschlaege.push({ id: id + '-' + (i + 1), pfad: x.pfad, wert: x.wert, quelle: x.quelle.trim().slice(0, 400), stand: x.stand, gueltigBis: istDatum(x.gueltigBis) ? x.gueltigBis : '', begruendung: String(x.begruendung || '').slice(0, 400), herkunft: 'ki', status: 'offen' });
    });
    return aus;
  }
  function offene(P) { return (P.wertVorschlaege || []).filter(function (v) { return v.status === 'offen'; }); }
  function entscheide(P, id, status, von, heute) {
    var v = offene(P).filter(function (x) { return x.id === id; })[0]; if (!v || !von) return null;
    v.status = status; v.von = von; v.datum = heute;
    return v;
  }
  function gibFrei(P, id, von, heute) {
    var v = entscheide(P, id, 'freigegeben', von, heute); if (!v) return false;
    var alt = hole(P, v.pfad); if (!leer(alt)) v.vorher = JSON.parse(JSON.stringify(alt));
    setze(P, v.pfad, v.wert); weiseNach(P, v.pfad, { quelle: v.quelle, stand: v.stand, gueltigBis: v.gueltigBis, von: von, datum: heute });
    return true;
  }
  function lehneAb(P, id, von, heute) { return !!entscheide(P, id, 'abgelehnt', von, heute); }

  var API = { OEFFENTLICH: OEFFENTLICH, liste: liste, auftrag: auftrag, lies: lies, offene: offene, gibFrei: gibFrei, lehneAb: lehneAb, weiseNach: weiseNach };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKWR = API;
})(typeof window !== 'undefined' ? window : this);
