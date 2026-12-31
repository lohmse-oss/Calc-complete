/* Ergebnis der Kalkulation für die Projektmappe: Format kalk-ergebnis, Version 1 (ENTSCHEIDUNGEN Nr. 56).
 * Der Leitstand zeigt diese Werte an und rechnet sie nicht nach (Aufgabenteilung Nr. 54). Inhalt: Kopf und Laufzeit, OtO-Werte
 * p. a., Laufzeitwerte, Gewinn und Verlust je Jahr, Preise und Mengen je Preisbaustein und Jahr, Personal (FTE), Freigabestufe
 * und der Stand der übernommenen Planungen. Keine Projektakte: Tarife, Sätze und Kostenpositionen bleiben in der Kalkulation.
 * Dazu, was die Kalkulation aus der Planung rechnet (planung): Fläche und Investition des Lagerplaners, Anzahl je Fahrzeugtyp.
 * Beträge in Euro; Angebotswährung und Kurs stehen im Kopf.
 *
 *   datei (setzt die Oberfläche): Name der Arbeitsdatei in der Mappe, aus der das Ergebnis stammt (Nr. 115)
 *   opt.abgabe: Vermerk des abgegebenen Stands { stand, titel, datum, bearbeiter, pruefsumme, durch, rolle, freigegeben } (Nr. 116)
 *   ergebnis(P, R, opt) → Objekt     opt = { werkzeug, erstellt (ISO) }; R = Ergebnis von PZKALK.rechne(P), nicht gesperrt
 *   vergleichbar(d)     → d ohne erstellt, freigabe, abgabe und datei (gleicher Inhalt = keine neue Freigabe nötig)
 */
(function (root) {
  'use strict';
  var FORMAT = 'kalk-ergebnis', VERSION = 1;

  function zahl(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function rund(v, n) { v = zahl(v); if (v === null) return null; var f = Math.pow(10, n === undefined ? 2 : n); return Math.round(v * f) / f; }
  function jeJahr(m, jahre, n) { var o = {}; jahre.forEach(function (j) { if (m && zahl(m[j]) !== null) o[j] = rund(m[j], n); }); return o; }
  function kopie(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function werte(w) { return { umsatz: rund(w.umsatz), grossProfit: rund(w.grossProfit), ebita: rund(w.ebita), ebitaMarge: rund(w.ebitaMarge, 4), gpMarge: rund(w.gpMarge, 4) }; }

  function kopf(P, R) {
    var k = P.kopf || {}, Z = P.zeitraum || {}, A = P.angebot || {}, o = {};
    ['name', 'kunde', 'standort', 'nummer', 'kennung', 'bearbeiter'].forEach(function (f) { if (typeof k[f] === 'string' && k[f]) o[f] = k[f]; });
    o.sop = Z.sop; o.eop = Z.eop; o.laufzeitMonate = rund(R.laufzeitMonate, 1);
    o.preisregel = P.preisregel || 'festpreis'; o.waehrung = A.waehrung || 'EUR'; o.kurs = zahl(A.kurs) || 1;
    if (zahl(P.zielmarge) !== null) o.zielmarge = P.zielmarge;
    if (zahl(P.zielmarge) !== null) o.zielmargeWirksam = rund(R.ueberleitung.zielWirksam, 4);
    if (zahl(P.gpMindest) !== null) o.gpMindest = P.gpMindest;
    return o;
  }
  function oto(O) {
    return { angebot: werte(O.angebot), walkaway: werte(O.walkaway), invest: rund(O.invest), gwg: rund(O.gwg), leasing: rund(O.leasing),
      fte: { direkt: rund(O.fte.direkt, 3), indirekt: rund(O.fte.indirekt, 3), gesamt: rund(O.fte.gesamt, 3) },
      nettoStunden: rund(O.nettoStunden, 1), umsatzJeFte: rund(O.umsatzJeFte), vollkostenStundensatz: rund(O.vollkostenStundensatz) };
  }
  function laufzeit(R) {
    var U = R.ueberleitung;
    return { umsatz: rund(R.laufzeitumsatz.angebot), umsatzWalkaway: rund(R.laufzeitumsatz.walkaway), selbstkosten: rund(U.selbstkosten),
      risiko: rund(U.risiko), umlagen: rund(U.umlagen), ebita: rund(U.ebita), marge: rund(U.marge, 4), grossProfit: rund(U.grossProfit), gpMarge: rund(U.gpMarge, 4) };
  }
  function jahre(R) {
    return R.jahre.map(function (j) {
      var m = R.ueberleitung.margeJahr[j] || {};
      return { jahr: j, monate: rund(R.monate[j], 2), umsatz: rund(m.umsatz), selbstkosten: rund(m.selbstkosten), risiko: rund(m.risiko), umlagen: rund(m.umlagen), ebita: rund(m.ebita), marge: rund(m.marge, 4), grossProfit: rund(m.grossProfit), gpMarge: rund(m.gpMarge, 4) };
    });
  }
  function nurSachkosten(k) { return !!k.selbstkosten && k.selbstkosten.gesamt > 0 && k.personalanteil === 0; }
  function preise(R) {
    return (R.kostentraeger || []).filter(function (k) { return k.aktiv !== false; }).map(function (k) {
      var p = { id: k.id, name: k.name || k.id, preise: jeJahr(k.preise, R.jahre, 4), mengen: jeJahr(k.mengen, R.jahre, 3), umsatz: rund(k.umsatz) };
      if (k.einheit) p.einheit = k.einheit;
      if (k.option) p.option = true;
      if (nurSachkosten(k)) p.ohnePersonal = true;   // Fremdleistung oder Pauschale: braucht keine Prozesszeit
      if (k.imLaufzeitumsatz === false) p.imLaufzeitumsatz = false;
      return p;
    });
  }

  // ---------- Übernommene Planung: was die Kalkulation davon rechnet, damit der Leitstand es mit Lagerplaner und Prozesszeitentool vergleicht
  function hoechster(m) { return zahl(m) !== null ? m : Object.keys(m || {}).reduce(function (x, j) { return Math.max(x, zahl(m[j]) || 0); }, 0); }
  function ffzTyp(e) { var m = /(?:^|\/)ffz-([^/]+)$/.exec(e.lp || ''); return e.ffzTyp || (m ? m[1] : ''); }
  function fahrzeuge(L) {
    var T = {};
    L.forEach(function (e) { var t = ffzTyp(e); if (!t) return; T[t] = T[t] || { typ: t, name: e.name || t, anzahl: 0 }; T[t].anzahl += hoechster(e.menge); });
    return Object.keys(T).sort().map(function (t) { T[t].anzahl = rund(T[t].anzahl); return T[t]; });
  }
  function planung(P) {
    var q = P.quellen || {}, C = P.capex || [], M = P.positionen || [], o = {};
    if (q.lagerplaner) {
      o.flaecheM2 = rund(M.filter(function (e) { return e.lp && e.block === 'miete' && !/-nk$/.test(e.lp); }).reduce(function (s, e) { return s + hoechster(e.menge); }, 0));   // -nk: Nebenkosten derselben Fläche
      o.investitionLager = rund(C.filter(function (e) { return e.lp && !ffzTyp(e); }).reduce(function (s, e) { return s + (zahl(e.preis) || 0) * hoechster(e.menge); }, 0));
    }
    if (q.lagerplaner || q.prozesszeitentool) o.fahrzeuge = fahrzeuge(C.concat(M));
    return Object.keys(o).length ? o : null;
  }

  function ergebnis(P, R, opt) {
    opt = opt || {};
    if (!P || !R || R.gesperrt) throw new Error('Die Kalkulation ist gesperrt; erst die roten Prüfungen beheben');
    var d = { format: FORMAT, formatVersion: VERSION, erstellt: opt.erstellt || new Date().toISOString() };
    if (opt.werkzeug) d.werkzeug = opt.werkzeug;
    if (opt.abgabe) d.abgabe = opt.abgabe;
    d.projekt = kopf(P, R);
    d.stufe = { stufe: R.ueberleitung.freigabe.stufe, grund: R.ueberleitung.freigabe.grund + (opt.begruendung ? '; ' + opt.begruendung : '') };
    d.oto = oto(R.oto);
    d.laufzeit = laufzeit(R);
    d.jahre = jahre(R);
    d.preise = preise(R);
    var pl = planung(P); if (pl) d.planung = pl;
    if (P.quellen && Object.keys(P.quellen).length) d.quellen = kopie(P.quellen);
    return d;
  }
  function vergleichbar(d) {
    var o = {}; Object.keys(d || {}).forEach(function (k) { if (k !== 'erstellt' && k !== 'freigabe' && k !== 'abgabe' && k !== 'datei') o[k] = d[k]; });
    return JSON.stringify(o);
  }

  var API = { FORMAT: FORMAT, VERSION: VERSION, ergebnis: ergebnis, vergleichbar: vergleichbar };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKERG = API;
})(typeof window !== 'undefined' ? window : this);
