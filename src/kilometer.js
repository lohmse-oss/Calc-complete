/* Kilometer je Jahr als Bezugsgröße für Diesel, Maut und ähnliche Kosten (ENTSCHEIDUNGEN Nr. 90). Reine Funktionen;
 * Browser: window.PZKALKKM (lädt vor dem Kern), Node: require.
 *   P.fahrten = [{ id, name, preisbaustein, fahrten: { Jahr: Zahl }, kilometer: { Jahr: Zahl } }]   aus der Übergabe des Prozesszeitentools
 *   positionen[].bezug = 'kilometer', bezugsgroesse = Kennung der Verbindung; ohne Angabe zählen alle Verbindungen
 *
 *   linien(P)              Verbindungen mit Kilometern
 *   menge(P, p, j, jahre)  Kilometer der Position im Jahr; ein fehlendes Jahr gilt wie das Vorjahr
 *   folgt(P, p)            Preisbaustein, dessen Menge die Kilometer folgen; null bei mehreren oder keinem
 *   verteilung(P, p)       Vorschlag für die Verteilung: ein Preisbaustein ganz, mehrere nach Kilometern je Einheit; null ohne Preisbaustein
 *   passt(P, p)            Berechnungsart für diese Position anbieten: Es gibt Kilometer, und die Position gehört zum Fahren
 *   mangel(P, p)           Text zur fehlenden Bezugsgröße oder null
 */
(function (root) {
  'use strict';
  var QUELLE = 'prozesszeitentool';
  var FAHREN = /diesel|kraftstoff|treibstoff|benzin|sprit|adblue|hvo|maut|vignette|betank|tankkarte|lkw|sattel|trailer|auflieger|zugmaschine|shuttle|transport|spedition|fahrzeug|fahrt|reifen|kilometer|verkehr|(^|[^a-zäöü])km([^a-zäöü]|$)/i;
  function zahl(v) { return typeof v === 'number' && isFinite(v); }
  function summe(m) { return Object.keys(m || {}).reduce(function (a, j) { return a + (zahl(m[j]) ? m[j] : 0); }, 0); }
  function linien(P) { return (P.fahrten || []).filter(function (l) { return l && summe(l.kilometer) > 0; }); }
  function gewaehlt(P, p) { return linien(P).filter(function (l) { return !p.bezugsgroesse || l.id === p.bezugsgroesse; }); }
  function imJahr(l, j, jahre) {
    for (var k = jahre.indexOf(j); k >= 0; k--) if (zahl(l.kilometer[jahre[k]])) return l.kilometer[jahre[k]];
    return 0;
  }
  function menge(P, p, j, jahre) { return gewaehlt(P, p).reduce(function (a, l) { return a + imJahr(l, j, jahre); }, 0); }
  function jePreisbaustein(P, p) {
    var o = {};
    gewaehlt(P, p).forEach(function (l) { if (l.preisbaustein) o[l.preisbaustein] = (o[l.preisbaustein] || 0) + summe(l.kilometer); });
    return o;
  }
  function folgt(P, p) {
    var ids = Object.keys(jePreisbaustein(P, p));
    return ids.length === 1 && gewaehlt(P, p).every(function (l) { return l.preisbaustein; }) ? ids[0] : null;
  }
  // Menge des Preisbausteins über die Jahre, für die es Kilometer gibt
  function pbMenge(P, id) {
    var q = (P.preise || []).filter(function (x) { return x.id === id; })[0], js = {};
    linien(P).forEach(function (l) { Object.keys(l.kilometer).forEach(function (j) { js[j] = 1; }); });
    if (!q) return 0;
    return zahl(q.mengen) ? q.mengen * Object.keys(js).length : Object.keys(js).reduce(function (a, j) { return a + (zahl((q.mengen || {})[j]) ? q.mengen[j] : 0); }, 0);
  }
  function verteilung(P, p) {
    var km = jePreisbaustein(P, p), ids = Object.keys(km), ges = summe(km), v = { quelle: QUELLE }, w = {};
    if (!ids.length) return null;
    var mitMenge = ids.length > 1 && ids.every(function (id) { return pbMenge(P, id) > 0; });
    ids.forEach(function (id) { w[id] = mitMenge ? km[id] / pbMenge(P, id) : km[id] / ges; });
    v[mitMenge ? 'treiber' : 'anteile'] = w;
    return v;
  }
  // Fahrzeuge aus den Planungswerkzeugen tragen ihre Anzahl als Menge und bleiben deshalb je Monat
  function passt(P, p) {
    if (p.bezug === 'kilometer') return true;
    return p.block !== 'miete' && !p.pzt && !p.lp && FAHREN.test(p.name || '') && linien(P).length > 0;
  }
  function mangel(P, p) {
    if (!linien(P).length) return 'Kilometer fehlen (Strecke im Fahrtenrechner des Prozesszeitentools eintragen und die Übergabe übernehmen)';
    return gewaehlt(P, p).length ? null : 'Verbindung nicht mehr vorhanden (neu wählen)';
  }
  var API = { linien: linien, menge: menge, folgt: folgt, verteilung: verteilung, passt: passt, mangel: mangel, summe: summe };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKKM = API;
})(typeof window !== 'undefined' ? window : this);
