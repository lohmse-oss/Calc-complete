/* Rückrechnung von Zielvorgaben des Kunden (Target Pricing, Nr. 70), Vorschlag der NL-Umlage (Nr. 72) und gleich verteilte Kosten (Nr. 68).
 * Reine Funktionen; keine davon ändert einen Preis oder Satz. Browser: window.PZKALKZIEL, Node: require.
 *
 *   ziele(P, R)            { zeilen: je Vorgabe Zielumsatz, Lücke in Umsatz, Gross Profit und EBITA, zulässige Selbstkosten; gesamt: alle zusammen }
 *   nlVorschlag(P, R)      (lokale Managementkosten − direkt kalkulierter Overhead) ÷ geplanter Umsatz der Niederlassung
 *   gleichverteilt(P, R)   Kostenpositionen ab 5 % der Selbstkosten, die zu gleichen Teilen auf mehrere Preisbausteine gehen
 */
(function (root) {
  'use strict';
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function zahl(v) { return typeof v === 'number' && isFinite(v); }
  function lz(R, f) { return R.jahre.reduce(function (s, j) { return s + num(f(j)); }, 0); }
  function jahreLz(R) { return (R.laufzeitMonate || 0) / 12; }

  // Wirkung geänderter Preise je Preisbaustein: preis(p, j) = neuer Preis; Kosten bleiben, die Umlagen folgen dem Umsatz
  function wirkung(R, preis) {
    var d = { umsatz: 0, gp: 0, ebita: 0 };
    R.kostentraeger.forEach(function (p) {
      if (!p.imLaufzeitumsatz) return;
      R.jahre.forEach(function (j) {
        var u = (preis(p, j) - num(p.preise[j])) * num(p.mengen[j]), s = p.umlageSatz[j]; if (!u) return;
        d.umsatz += u; d.gp += u * (1 - num(s.nl)); d.ebita += u * (1 - num(s.nl) - num(s.hv) - num(s.bu));
      });
    });
    return d;
  }
  function ergebnis(R, d) {
    var U = R.ueberleitung, u = U.laufzeitumsatz + d.umsatz, e = U.ebita + d.ebita, g = U.grossProfit + d.gp;
    var uml = u - U.selbstkosten - e, margeSoll = U.marge || 0;
    // Zulässige Selbstkosten: Zielumsatz abzüglich der Umlagen und der heutigen EBITA-Marge
    var zul = u - uml - u * margeSoll;
    return { umsatz: u, luecke: d.umsatz, lueckeGp: d.gp, lueckeEbita: d.ebita, ebita: e, marge: u ? e / u : null, grossProfit: g, gpMarge: u ? g / u : null, selbstkostenZulaessig: zul, kostenziel: Math.min(0, zul - U.selbstkosten) };
  }
  function neuerPreis(v, p, j) {
    var alt = num(p.preise[j]);
    if (p.id !== v.preisbaustein) return alt;
    return v.art === 'obergrenze' ? Math.min(alt, v.wert) : v.wert;
  }
  function budgetFaktor(v, umsatz, R) { var ziel = v.zeitraum === 'jahr' ? v.wert * jahreLz(R) : v.wert; return { ziel: ziel, faktor: umsatz ? ziel / umsatz : 1 }; }
  function ziele(P, R) {
    var L = (P.zielvorgaben || []).filter(function (v) { return zahl(v.wert); }), U0 = R.ueberleitung.laufzeitumsatz, namen = {};
    R.kostentraeger.forEach(function (p) { namen[p.id] = p; });
    var einzeln = L.filter(function (v) { return v.art !== 'budget' && namen[v.preisbaustein] && namen[v.preisbaustein].imLaufzeitumsatz; }), budgets = L.filter(function (v) { return v.art === 'budget'; });
    var zeilen = einzeln.map(function (v) { var p = namen[v.preisbaustein]; return Object.assign({ id: v.id, art: v.art, name: p.name, vorgabe: v.wert, einheit: p.einheit, preis: p.preis, faktor: null }, ergebnis(R, wirkung(R, function (q, j) { return neuerPreis(v, q, j); }))); })
      .concat(budgets.map(function (v) { var b = budgetFaktor(v, U0, R); return Object.assign({ id: v.id, art: v.art, name: 'Gesamtbudget', vorgabe: b.ziel, faktor: b.faktor }, ergebnis(R, wirkung(R, function (p, j) { return num(p.preise[j]) * b.faktor; }))); }));
    // Alle Vorgaben zusammen: zuerst Einzelpreise und Obergrenzen, das engste Budget senkt dann die übrigen Preise anteilig
    var fest = {}; einzeln.forEach(function (v) { (fest[v.preisbaustein] = fest[v.preisbaustein] || []).push(v); });
    var je = function (p, j) { return (fest[p.id] || []).reduce(function (x, v) { return v.art === 'obergrenze' ? Math.min(x, v.wert) : v.wert; }, num(p.preise[j])); };
    var ziel = budgets.map(function (v) { return budgetFaktor(v, U0, R).ziel; }).sort(function (a, b) { return a - b; })[0], frei = 0, gebunden = 0;
    R.kostentraeger.forEach(function (p) { if (p.imLaufzeitumsatz) R.jahre.forEach(function (j) { var u = je(p, j) * num(p.mengen[j]); if (fest[p.id]) gebunden += u; else frei += u; }); });
    var f = ziel === undefined || gebunden + frei <= ziel || !frei ? 1 : Math.max(0, (ziel - gebunden) / frei);
    var preis = function (p, j) { return fest[p.id] ? je(p, j) : num(p.preise[j]) * f; }, G = L.length ? ergebnis(R, wirkung(R, preis)) : null;
    if (G) G.offen = ziel === undefined ? 0 : Math.max(0, G.umsatz - ziel);
    var preise = R.kostentraeger.filter(function (p) { return p.imLaufzeitumsatz; }).map(function (p) { var j0 = R.jahre.filter(function (j) { return zahl(p.preise[j]); })[0]; return { id: p.id, name: p.name, einheit: p.einheit, kalkuliert: p.preisKalkuliert, angebot: p.preis, ziel: j0 === undefined ? null : preis(p, j0), stellen: p.stellen }; });
    return { zeilen: zeilen, gesamt: G, preise: preise };
  }

  // Overhead dieser Kalkulation je Jahr (Mittel der Laufzeit); er steckt schon in den Kosten und wird deshalb abgezogen
  function overheadJahr(R) { var m = jahreLz(R); return m ? R.overhead.reduce(function (s, x) { return s + lz(R, function (j) { return x.kosten[j]; }); }, 0) / m : 0; }
  function nlVorschlag(P, R) {
    var N = P.nlVorschlag || {}, oh = zahl(N.overhead) ? N.overhead : overheadJahr(R);
    var rest = Math.max(0, num(N.managementkosten) - oh), ok = zahl(N.managementkosten) && num(N.umsatz) > 0;
    return { managementkosten: num(N.managementkosten), umsatz: num(N.umsatz), overhead: oh, overheadGerechnet: overheadJahr(R), rest: rest, satz: ok ? Math.round(rest / N.umsatz * 1e4) / 1e4 : null };
  }

  var SCHWELLE = 0.05;
  function gleichverteilt(P, R) {
    var ges = R.ueberleitung.selbstkosten, alle = [].concat(R.personal, R.overhead, R.capex, R.positionen, R.implementierung);
    return alle.map(function (x) {
      var v = (P.verteilung || {})[x.id], a = v && v.anteile && !v.treiber && v.quelle !== 'prozesszeitentool' ? Object.keys(v.anteile).map(function (k) { return num(v.anteile[k]) + num((v.korrektur || {})[k]); }).filter(function (q) { return q > 0; }) : [];
      if (a.length < 2 || Math.max.apply(null, a) - Math.min.apply(null, a) > 0.002) return null;
      var k = lz(R, function (j) { return x.kosten[j]; });
      return ges > 0 && k / ges >= SCHWELLE ? { id: x.id, name: x.name || x.id, kosten: k, anteil: k / ges, ziele: a.length } : null;
    }).filter(Boolean);
  }

  var API = { ziele: ziele, wirkung: wirkung, nlVorschlag: nlVorschlag, gleichverteilt: gleichverteilt, SCHWELLE: SCHWELLE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKZIEL = API;
})(typeof window !== 'undefined' ? window : this);
