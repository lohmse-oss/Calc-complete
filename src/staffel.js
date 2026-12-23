/* Staffelpreise eines Preisbausteins (KALK-22, ENTSCHEIDUNGEN Nr. 77). Reine Funktionen; Browser: window.PZKALKST (lädt vor dem Kern), Node: require.
 *
 *   Staffel: { art, periode, grundpreis, stufen: [{ ab, preis }] }
 *   art      gesamt      Die erreichte Stufe bestimmt den Preis für die ganze Menge der Bezugsperiode
 *            intervall   Jede Teilmenge kostet den Preis ihrer Stufe
 *            grundpreis  fester Betrag je Bezugsperiode, dazu die ganze Menge zum Preis der erreichten Stufe
 *   periode  jahr (ohne Angabe), monat oder laufzeit. Die Grenzen gelten je voller Periode; ein angebrochenes Jahr oder ein angebrochener
 *            Monat zählt anteilig, mit ihm Grenzen und Grundpreis
 *   ab       Untergrenze der Stufe; die Menge „ab“ gehört schon zur Stufe. Die Stufe endet, wo die nächste beginnt: Lücken und
 *            Überschneidungen gibt es damit nicht
 *
 *   pruefe(S)               Fehlertexte; leer, wenn die Staffel rechnen darf
 *   betrag(S, menge, o)     { betrag, stufe } einer Bezugsperiode; o.anteil = Anteil der Periode, o.preis(p) = Fortschreibung eines Preises
 *   umsatz(S, mengen, Z)    { je: { Jahr: { umsatz, stufe } }, summe } aus Mengen je Jahr
 *   grenzfaelle(S)          je Grenze die Rechnung knapp darunter, genau darauf und knapp darüber
 */
(function (root) {
  'use strict';
  var ARTEN = ['gesamt', 'intervall', 'grundpreis'], PERIODEN = ['jahr', 'monat', 'laufzeit'], EPS = 1e-9;
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function zahl(v) { return typeof v === 'number' && isFinite(v); }

  function pruefeStufen(L) {
    var f = [];
    if (!Array.isArray(L) || !L.length) return ['mindestens eine Stufe nötig'];
    L.forEach(function (s, i) {
      if (!s || !zahl(s.ab) || s.ab < 0) f.push('Stufe ' + (i + 1) + ' ohne gültige Grenze');
      else if (i === 0 && s.ab !== 0) f.push('die erste Stufe beginnt bei 0, sonst ist die Menge darunter ohne Preis');
      else if (i > 0 && L[i - 1] && !(s.ab > num(L[i - 1].ab))) f.push('Stufe ' + (i + 1) + ' beginnt nicht über der Stufe davor');
      if (!s || !zahl(s.preis) || s.preis < 0) f.push('Stufe ' + (i + 1) + ' ohne gültigen Preis');
    });
    return f;
  }
  function pruefe(S) {
    if (!S || typeof S !== 'object') return ['keine Staffel'];
    var f = [];
    if (ARTEN.indexOf(S.art) < 0) f.push('Art „' + S.art + '“ unbekannt (' + ARTEN.join(', ') + ')');
    if (S.periode !== undefined && PERIODEN.indexOf(S.periode) < 0) f.push('Bezugsperiode „' + S.periode + '“ unbekannt (' + PERIODEN.join(', ') + ')');
    if (S.art === 'grundpreis' && !(zahl(S.grundpreis) && S.grundpreis >= 0)) f.push('Grundpreis fehlt');
    return f.concat(pruefeStufen(S.stufen));
  }

  function stufeVon(S, menge, anteil) {
    var k = 0;
    S.stufen.forEach(function (s, i) { if (menge >= num(s.ab) * anteil * (1 - EPS)) k = i; });
    return k;
  }
  function intervallBetrag(S, menge, anteil, preis) {
    return S.stufen.reduce(function (summe, s, i) {
      var von = num(s.ab) * anteil, n = S.stufen[i + 1], bis = n ? num(n.ab) * anteil : Infinity;
      return summe + Math.max(0, Math.min(menge, bis) - von) * preis(num(s.preis));
    }, 0);
  }
  function gleich(p) { return p; }
  function betrag(S, menge, o) {
    var a = o && o.anteil !== undefined ? o.anteil : 1, preis = o && o.preis || gleich, k = stufeVon(S, menge, a);
    if (S.art === 'intervall') return { betrag: intervallBetrag(S, menge, a, preis), stufe: k };
    return { betrag: menge * preis(num(S.stufen[k].preis)) + (S.art === 'grundpreis' ? preis(num(S.grundpreis)) * a : 0), stufe: k };
  }

  function monatsUmsatz(S, menge, gewichte, profil, preis) {
    var w = gewichte.map(function (g, m) { return g * (profil ? num(profil[m]) : 1); }), s = w.reduce(function (a, b) { return a + b; }, 0), u = 0, stufe = 0;
    w.forEach(function (x, m) {
      if (!(gewichte[m] > 0)) return;
      var b = betrag(S, s > 0 ? menge * x / s : 0, { anteil: gewichte[m], preis: preis });
      u += b.betrag; stufe = Math.max(stufe, b.stufe);
    });
    return { umsatz: u, stufe: stufe };
  }
  // Über die Laufzeit: Bei Gesamtmenge und Grundpreis gilt die am Ende erreichte Stufe für alle Jahre, beim Intervall wächst die Menge an
  function laufzeitUmsatz(S, mengen, Z, preis) {
    var je = {}, gesamt = Z.jahre.reduce(function (s, j) { return s + num(mengen[j]); }, 0), k = stufeVon(S, gesamt, 1), bisher = 0;
    var monate = Z.jahre.reduce(function (s, j) { return s + num(Z.monate[j]); }, 0);
    Z.jahre.forEach(function (j) {
      var p = preis(j), m = num(mengen[j]);
      if (S.art === 'intervall') {
        je[j] = { umsatz: intervallBetrag(S, bisher + m, 1, p) - intervallBetrag(S, bisher, 1, p), stufe: stufeVon(S, bisher + m, 1) };
        bisher += m;
      } else je[j] = { umsatz: m * p(num(S.stufen[k].preis)) + (S.art === 'grundpreis' && monate ? p(num(S.grundpreis)) * num(Z.monate[j]) / monate : 0), stufe: k };
    });
    return je;
  }
  // Z = { jahre, monate: { Jahr: Monate }, gewichte: { Jahr: 12 Anteile der Monate im Vertrag }, saison: 12 Faktoren oder null, preis(p, Jahr) }
  function umsatz(S, mengen, Z) {
    var preis = function (j) { return Z.preis ? function (p) { return Z.preis(p, j); } : gleich; }, je = {}, summe = 0;
    if (S.periode === 'laufzeit') je = laufzeitUmsatz(S, mengen, Z, preis);
    else Z.jahre.forEach(function (j) {
      if (S.periode === 'monat') { je[j] = monatsUmsatz(S, num(mengen[j]), Z.gewichte[j], Z.saison, preis(j)); return; }
      var b = betrag(S, num(mengen[j]), { anteil: num(Z.monate[j]) / 12, preis: preis(j) });
      je[j] = { umsatz: b.betrag, stufe: b.stufe };
    });
    Z.jahre.forEach(function (j) { summe += je[j].umsatz; });
    return { je: je, summe: summe };
  }

  function grenzfaelle(S) {
    if (pruefe(S).length) return [];
    return S.stufen.slice(1).map(function (s) {
      var d = s.ab >= 10 ? 1 : s.ab / 10, f = function (m) { var b = betrag(S, m); return { menge: m, betrag: b.betrag, stufe: b.stufe, jeEinheit: m ? b.betrag / m : null }; };
      var u = f(s.ab - d), a = f(s.ab), o = f(s.ab + d);
      // Gesamtmenge: Der niedrigere Preis gilt auch für die Menge darunter, die Rechnung fällt an der Grenze
      return { ab: s.ab, unter: u, auf: a, ueber: o, sprung: a.betrag < u.betrag - 0.005 ? a.betrag - u.betrag : 0 };
    });
  }

  var API = { ARTEN: ARTEN, PERIODEN: PERIODEN, pruefe: pruefe, betrag: betrag, umsatz: umsatz, grenzfaelle: grenzfaelle };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKST = API;
})(typeof window !== 'undefined' ? window : this);
