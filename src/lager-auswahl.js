/* Auswahl aus der Übergabe des Lagerplaners (ENTSCHEIDUNGEN Nr. 107 und 108), vor der Übernahme in src/uebernahme.js.
 *
 * regalAnlage(liste)       → { liste, anlage }: Rahmen, Traversen, Zubehör, Abnahme, Montage und Zuschläge der Stückliste werden ein
 *                            Anlagegut „Regalanlage“ (Menge 1). Einzeln lägen die Teile unter der GWG-Grenze. Bodenmarkierung und
 *                            Rückbau bleiben eigene Einträge; ohne Regalrahmen bleibt alles, wie es ist.
 * altbestand(c)            früher einzeln übernommene Regalteile der Kalkulation zu dieser Position zusammenlegen
 * auswahl(c)               → { U, liste, grund(lp) }: Übergabe ohne die Positionen, die bewusst nicht übernommen werden
 * verzicht(P, U)           Vermerk „diesen Stand bewusst nicht übernehmen“ zu einer Übergabe oder null
 */
(function (root) {
  'use strict';
  var ANLAGE = 'regalanlage', NAME = 'Regalanlage', RAHMEN = 'bom-frame', OHNE_GRUND = 'ohne Angabe';
  var NEBENKOSTEN = ['montage', 'preissteigerung', 'projektnebenkosten'];

  function ok(v) { return typeof v === 'number' && isFinite(v); }
  function num(v) { return ok(v) ? v : 0; }
  function istObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function rund(v) { return Math.round(v * 100) / 100; }
  function kurz(lp) { return String(lp || '').replace(/^.*\//, ''); }   // Kennung ohne Standort
  function zahl(v) { return num(v).toLocaleString('de-DE', { maximumFractionDigits: 2 }); }
  function wert(x) { return num(x.preis) * num(x.menge); }
  function summe(L, f) { return L.reduce(function (s, x) { return s + f(x); }, 0); }

  // ───── Regal als ein Anlagegut ─────
  function istTeil(id) { return (/^bom-/.test(id) && id !== 'bom-marking') || NEBENKOSTEN.indexOf(id) >= 0; }
  function teilText(x) { return (x.name || x.id) + ': ' + (x.einheit === 'pauschal' ? '' : zahl(x.menge) + ' × ') + (ok(x.preis) && x.preis > 0 ? zahl(x.preis) + ' €' : 'ohne Preis'); }
  function regalAnlage(liste) {
    var L = Array.isArray(liste) ? liste : [], teile = L.filter(function (x) { return istTeil(x.id) && num(x.menge) > 0; });
    if (!teile.some(function (x) { return x.id === RAHMEN; })) return { liste: L, anlage: null };
    var preis = rund(summe(teile, wert)), a = { id: ANLAGE, name: NAME, menge: 1, einheit: 'pauschal', kategorie: teile[0].kategorie, teile: teile.map(teilText) };
    if (preis > 0) a.preis = preis;
    a.ohnePreis = teile.filter(function (x) { return !(x.preis > 0); }).map(function (x) { return x.name || x.id; });
    return { liste: [a].concat(L.filter(function (x) { return !istTeil(x.id); })), anlage: a };
  }

  // Werte, die der Lagerplaner zuletzt geliefert hat (ohne festgehaltene Werte gelten die der Kalkulation)
  function geliefert(e) { var w = istObj(e.abgleich) && istObj(e.abgleich.werte) ? e.abgleich.werte : e; return num(w.preis) * num(w.menge); }
  function einstellungen(e) { return JSON.stringify(['nutzungsdauer', 'verwertung', 'vonJahr', 'bisJahr', 'einsatzBisJahr', 'zinsen', 'los', 'saetze'].map(function (f) { return e[f] === undefined ? null : e[f]; })); }
  function begruendungen(teile) {
    var T = []; teile.forEach(function (e) { var u = e.uebersteuert || {}; Object.keys(u).forEach(function (f) { if (u[f] && T.indexOf(u[f]) < 0) T.push(u[f]); }); });
    return T.join('; ');
  }
  // c = { N, key(id), name(text), hinweise }. Das teuerste Teil trägt den Eintrag weiter, seine Verteilung gilt für das ganze Regal
  function altbestand(c) {
    var teile = c.N.capex.filter(function (e) { return e.lp && istTeil(kurz(e.lp)) && e.lp === c.key(kurz(e.lp)); });
    if (!teile.length || c.N.capex.some(function (e) { return e.lp === c.key(ANLAGE); })) return;
    var haupt = teile.slice().sort(function (a, b) { return wert(b) - wert(a); })[0], eigen = rund(summe(teile, wert)), alt = rund(summe(teile, geliefert)), rest = rund(summe(teile, function (e) { return num(e.restwert); }));
    var gleich = teile.every(function (e) { return einstellungen(e) === einstellungen(haupt); }), vt = c.N.verteilung || {}, grund = begruendungen(teile);
    var vtGleich = teile.every(function (e) { return JSON.stringify(vt[e.id]) === JSON.stringify(vt[haupt.id]); });
    if (!gleich || !vtGleich) c.hinweise.push(NAME + ': Die bisherigen Teile hatten verschiedene Angaben; es gelten die von „' + (haupt.name || haupt.id) + '“, bitte prüfen');
    c.N.capex = c.N.capex.filter(function (e) { return e === haupt || teile.indexOf(e) < 0; });
    teile.forEach(function (e) { if (e !== haupt) delete vt[e.id]; });
    haupt.lp = c.key(ANLAGE); haupt.name = c.name(NAME); haupt.menge = 1; haupt.preis = eigen;
    haupt.abgleich = { werte: { menge: 1, preis: alt } }; delete haupt.uebersteuert;
    if (rest > 0) haupt.restwert = rest;
    if (eigen !== alt && grund) haupt.uebersteuert = { preis: grund };
  }

  // ───── Positionen, die bewusst nicht übernommen werden ─────
  function stand(P, stId) { var q = istObj(P.quellen) && istObj(P.quellen.lagerplaner) ? P.quellen.lagerplaner : {}; return stId ? (istObj(q.standorte) && q.standorte[stId]) || {} : q; }
  function gemerkt(P, stId) { var m = {}; (stand(P, stId).ausgelassen || []).forEach(function (a) { m[a.lp] = a.grund; }); return m; }
  function flaechenPosten(x, lp) { return { lp: lp, name: x.name || x.id, art: 'flaeche', m2: num(x.m2) }; }
  function investPosten(x, lp) { return { lp: lp, name: x.name || x.id, art: 'investition', wert: rund(wert(x)) }; }
  function ffzPosten(x, lp) { return { lp: lp, name: x.name || x.id, art: 'fahrzeug', typ: x.typ || x.id, anzahl: num(x.anzahl) }; }
  // Alle Positionen der Übergabe, die etwas enthalten, in der Reihenfolge der Übergabe
  function posten(U, key) {
    return [].concat((U.flaechen || []).filter(function (x) { return x.m2 > 0; }).map(function (x) { return flaechenPosten(x, key(x.id)); }),
      (U.investitionen || []).filter(function (x) { return x.menge > 0; }).map(function (x) { return investPosten(x, key(x.id)); }),
      (U.ffz || []).filter(function (x) { return x.anzahl > 0; }).map(function (x) { return ffzPosten(x, key(x.id)); }));
  }
  // c = { N, U, o, stId, key, name, hinweise }; o.auslassen = { Kennung: Grund }, ohne Angabe gilt der Vermerk der letzten Übernahme
  function auswahl(c) {
    var aus = istObj(c.o.auslassen) ? c.o.auslassen : gemerkt(c.N, c.stId), U = {}, r = regalAnlage(c.U.investitionen);
    Object.keys(c.U).forEach(function (k) { U[k] = c.U[k]; });
    if (r.anlage) { U.investitionen = r.liste; altbestand(c); if (r.anlage.ohnePreis.length) c.hinweise.push(NAME + ': ohne Stückpreis im Lagerplaner: ' + r.anlage.ohnePreis.join(', ')); }
    function weg(lp) { return Object.prototype.hasOwnProperty.call(aus, lp); }
    var alle = posten(U, c.key), L = alle.filter(function (p) { return weg(p.lp); }).map(function (p) { p.grund = String(aus[p.lp] || '').trim() || OHNE_GRUND; return p; });
    ['flaechen', 'investitionen', 'ffz'].forEach(function (f) { if (Array.isArray(U[f])) U[f] = U[f].filter(function (x) { return !weg(c.key(x.id)); }); });
    return { U: U, posten: alle, liste: L, grund: function (lp) { var k = String(lp || '').replace(/-nk$/, ''), p = L.filter(function (x) { return x.lp === lp || x.lp === k; })[0]; return p ? p.grund : ''; } };
  }
  // Text, warum ein Eintrag aus der Kalkulation geht
  function wegText(A, lp, standort) { var g = A.grund(lp); return g ? ': bewusst nicht übernommen (' + g + ')' : ': kommt nicht mehr aus dem Lagerplaner' + standort; }

  // ───── Ganzer Stand bewusst nicht übernommen ─────
  function kennung(U) { return { zeit: istObj(U.freigabe) && typeof U.freigabe.zeit === 'string' ? U.freigabe.zeit : U.erstellt, standort: istObj(U.projekt) && istObj(U.projekt.standort) && U.projekt.standort.id || '' }; }
  function verzicht(P, U, art) {
    var k = kennung(U), L = istObj(P.quellen) && Array.isArray(P.quellen.verzicht) ? P.quellen.verzicht : [];
    return (k.zeit && L.filter(function (v) { return v.quelle === art && v.zeit === k.zeit && (v.standort || '') === k.standort; })[0]) || null;
  }
  // Vermerk setzen (grund) oder löschen (grund leer); je Werkzeug und Standort gilt nur der letzte
  function setzeVerzicht(P, U, art, grund) {
    if (!grund && !istObj(P.quellen)) return;
    var k = kennung(U), q = P.quellen = istObj(P.quellen) ? P.quellen : {}, L = (q.verzicht || []).filter(function (v) { return v.quelle !== art || (v.standort || '') !== k.standort; });
    if (grund && k.zeit) { var v = { quelle: art, zeit: k.zeit, grund: grund }; if (k.standort) v.standort = k.standort; L.push(v); }
    if (L.length) q.verzicht = L; else delete q.verzicht;
  }

  var API = { ANLAGE: ANLAGE, regalAnlage: regalAnlage, auswahl: auswahl, wegText: wegText, verzicht: verzicht, setzeVerzicht: setzeVerzicht };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PZKALKLA = API;
})(typeof window !== 'undefined' ? window : this);
